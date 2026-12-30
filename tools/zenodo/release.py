#!/usr/bin/env python3
"""Prepare, record and check the archived releases of the BioImago Methods Lab on Zenodo.

A person publishes each record on zenodo.org. This script never does. It keeps
zenodo/releases.json, runs the lesson builders, writes what a Zenodo record needs
into dist/zenodo/ and compares a published record with the kit that was built here.

    release.py status
    release.py start BML-002 1.9.0 --doi 10.5281/zenodo.1234567   DOI reserved in the web form
    release.py start BML-002 1.9.0 --api                          or let the script open the draft
    release.py build BML-002                                      kit, README and Zenodo fields
    release.py upload BML-002                                     optional, sends them to the draft
    release.py confirm BML-002                                    after publishing on zenodo.org
    release.py verify BML-002 [--remote]                          do the sources still give this kit?
    release.py abandon BML-002                                    forget a draft

--sandbox rehearses on sandbox.zenodo.org with its own register and never changes the site.
Standard library only. `start --api` and `upload` read a token from ZENODO_TOKEN
(ZENODO_SANDBOX_TOKEN with --sandbox). Give the token the scope deposit:write only:
without deposit:actions it cannot publish. RELEASING.md describes the procedure.

ZENODO_HOST points the script at tools/zenodo/standin.py for a rehearsal without an
account. It then expects test DOIs and reads its token from ZENODO_STANDIN_TOKEN, so
that a real token is only ever sent to the service it belongs to.
"""
import argparse
import datetime
import hashlib
import html
import io
import json
import os
import re
import shutil
import subprocess
import sys
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECORDS = ROOT / 'zenodo/records'
KEYS = ('BML-000', 'BML-001', 'BML-002', 'BML-003')
AGENT = 'bioimago-lab-release/1.0 (+https://bioimago.eu/methods-lab/)'
RDM = 'application/vnd.inveniordm.v1+json'
PAGES = ('tools/lab/build.py', 'tools/validation/build.py', 'tools/masking/build.py',
         'tools/registration/build.py', 'tools/discovery.py')
CHECKS = PAGES + ('tools/funding/build.py',)
# The numerical check of each lesson. BML-001, BML-002 and BML-003 carry theirs in the kit as verify.cjs.
NUMBERS = {'BML-000': 'tools/lab/check.cjs', 'BML-001': 'tools/validation/check.cjs',
           'BML-002': 'tools/masking/verify.cjs', 'BML-003': 'tools/registration/verify.cjs'}
# A sentence on AI assistance with text and code, as the lessons word it. Pictures are another matter.
# A person is not a tool: "Claude Shannon" and "Albert Claude" are left alone.
AI_WORDS = re.compile(r'ChatGPT|Codex|Anthropic|(?<!Albert )\bClaude\b(?! [A-Z][a-z])|AI assisted|[Gg]enerative AI')
MONTHS = ('January February March April May June July August '
          'September October November December').split()


class Service:
    """Zenodo itself, or its sandbox with a separate register and output folder."""

    def __init__(self, sandbox):
        self.sandbox = sandbox
        self.standin = bool(os.environ.get('ZENODO_HOST'))
        self.host = (os.environ.get('ZENODO_HOST') or
                     ('https://sandbox.zenodo.org' if sandbox else 'https://zenodo.org')).rstrip('/')
        self.prefix = '10.5072' if sandbox or self.standin else '10.5281'
        self.register = ROOT / ('zenodo/sandbox-releases.json' if sandbox else 'zenodo/releases.json')
        self.dist = ROOT / ('dist/sandbox' if sandbox else 'dist')
        self.secret = ('ZENODO_STANDIN_TOKEN' if self.standin else
                       'ZENODO_SANDBOX_TOKEN' if sandbox else 'ZENODO_TOKEN')
        self.name = ('the local stand-in' if self.standin else
                     'the Zenodo sandbox' if sandbox else 'Zenodo')
        self.flag = ' --sandbox' if sandbox else ''
        if self.standin:
            print(f'Rehearsal against {self.host} · this is not Zenodo and its DOIs are not real\n')

    def environment(self):
        return dict(os.environ, BIOIMAGO_RELEASES=str(self.register), BIOIMAGO_DIST=str(self.dist))

    def load(self):
        if not self.register.exists():
            if not self.sandbox:
                raise SystemExit(f'Missing {self.register}')
            self.save({'schema': 1, 'note': 'Rehearsals on sandbox.zenodo.org. Test DOIs only. Not part of the repository.',
                       'records': {key: {'concept_doi': None, 'releases': []} for key in KEYS}})
        return json.loads(self.register.read_text(encoding='utf-8'))

    def save(self, data):
        self.register.write_text(json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


def fail(message):
    raise SystemExit('Stopped · ' + message)


def read(name):
    return json.loads((RECORDS / name).read_text(encoding='utf-8'))


def describe(key):
    if key not in KEYS:
        fail(f'{key} is not one of {", ".join(KEYS)}')
    return read(key.lower() + '.json')


def number(version):
    if not re.fullmatch(r'\d+\.\d+\.\d+', version):
        fail(f'Write the version as three numbers, such as 1.9.0, not {version}')
    return tuple(map(int, version.split('.')))


def long_date(iso):
    year, month, day = map(int, iso.split('-'))
    return f'{day} {MONTHS[month - 1]} {year}'


def record_id(doi):
    found = re.fullmatch(r'10\.\d{4,5}/zenodo\.(\d+)', doi)
    if not found:
        fail(f'{doi} is not a Zenodo DOI such as 10.5281/zenodo.1234567')
    return found[1]


def named(record, status):
    return [item for item in record['releases'] if item.get('status') == status]


def draft_of(data, key):
    drafts = named(data['records'][key], 'draft')
    if len(drafts) != 1:
        fail(f'{key} has {len(drafts)} drafts in the register. `start` opens one.')
    return drafts[0]


def git(*words):
    done = subprocess.run(['git', *words], cwd=ROOT, capture_output=True, text=True)
    return done.stdout.strip() if done.returncode == 0 else None


def builder(service, key, *flags):
    """Run a lesson builder and return what it printed."""
    command = [sys.executable, '-B', describe(key)['builder'] if key in KEYS else key, *flags]
    done = subprocess.run(command, cwd=ROOT, env=service.environment(), capture_output=True, text=True)
    if done.returncode:
        fail(f'{" ".join(command[2:])} failed\n{done.stdout}{done.stderr}')
    return done.stdout


def recompute(keys):
    """Run the numerical checks of these lessons with Node.js. Returns a note when Node.js is missing."""
    if not shutil.which('node'):
        return 'node is not installed here, so the numerical checks of the lessons were not run'
    for key in keys:
        done = subprocess.run(['node', NUMBERS[key]], cwd=ROOT, capture_output=True, text=True)
        if done.returncode:
            fail(f'node {NUMBERS[key]} failed\n{done.stdout}{done.stderr}')
    return None


def ai_sentences(kit):
    """Every sentence in a kit that describes AI assistance with text or code, with the files that hold it."""
    found = {}
    with zipfile.ZipFile(kit) as package:
        for name in sorted(package.namelist()):
            if not name.lower().endswith(('.html', '.md', '.txt')):
                continue
            text = package.read(name).decode('utf-8', 'replace')
            if not AI_WORDS.search(text):
                continue
            if name.lower().endswith('.html'):
                text = html.unescape(re.sub(r'<[^>]+>', ' ', re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>', ' ', text)))
            text = re.sub(r'\s+', ' ', text)
            for hit in AI_WORDS.finditer(text):
                start = max(text.rfind(mark, 0, hit.start()) for mark in ('. ', '· ', '? ', ': ')) + 2
                end = text.find('.', hit.end())
                sentence = text[start:end + 1 if end >= 0 else len(text)].strip()
                files = found.setdefault(sentence, [])
                if name.split('/', 1)[-1] not in files:
                    files.append(name.split('/', 1)[-1])
    return found


def unread(kit):
    """The files of a kit that this script cannot read. Their wording on AI tools is not compared."""
    with zipfile.ZipFile(kit) as package:
        return [name.split('/', 1)[-1] for name in sorted(package.namelist()) if name.lower().endswith('.pdf')]


# ---------------------------------------------------------------- what Zenodo receives

def cited(about):
    """Works that the lesson pages cite, as they stand in the structured data of those pages."""
    found = []
    for page in about['cited_in']:
        text = (ROOT / page).read_text(encoding='utf-8')
        block = re.search(r'<script type="application/ld\+json">(.*?)</script>', text, re.S)
        for item in (json.loads(block[1]).get('citation') or []) if block else []:
            url = item if isinstance(item, str) else item.get('url') or item.get('@id')
            if url and url not in found and not url.startswith('https://bioimago.eu/'):
                found.append(url)
    return found


# Addresses that carry the DOI of the work they show. Every other address stays a URL.
DOI_IN_URL = (r'https?://(?:dx\.)?doi\.org/(10\..+)',
              r'https://www\.frontiersin\.org/(?:journals/[^/]+/)?articles/(10\.3389/[^/]+)(?:/full)?',
              r'https://iopscience\.iop\.org/article/(10\.\d{4,5}/.+)',
              r'https://journals\.plos\.org/[a-z]+/article\?id=(10\.1371/.+)')


def identifier(url):
    for pattern in DOI_IN_URL:
        doi = re.fullmatch(pattern, url)
        if doi:
            return {'identifier': doi[1], 'scheme': 'doi'}
    nature = re.fullmatch(r'https://www\.nature\.com/articles/([A-Za-z0-9.-]+)', url)
    if nature:
        return {'identifier': '10.1038/' + nature[1], 'scheme': 'doi'}
    record = re.fullmatch(r'https?://zenodo\.org/records?/(\d+)/?', url)
    if record:
        return {'identifier': '10.5281/zenodo.' + record[1], 'scheme': 'doi'}
    known = read('identifiers.json')['doi'].get(url)
    if known:
        return {'identifier': known, 'scheme': 'doi'}
    return {'identifier': url, 'scheme': 'url'}


def own(data):
    """Every DOI in the register. A record does not list the Lab's own archives among the works it cites."""
    found = set()
    for record in data['records'].values():
        found.update(item['doi'] for item in record['releases'] if item.get('doi'))
        found.add(record.get('concept_doi'))
    return found - {None}


def related(about, entry, common, skip=()):
    links = [{'identifier': url, 'scheme': 'url', 'relation_type': {'id': 'isvariantformof'},
              'resource_type': {'id': 'lesson'}} for url in about['online']]
    links.append({'identifier': f"{common['repository']}/tree/{entry['tag']}", 'scheme': 'url',
                  'relation_type': {'id': 'isderivedfrom'}, 'resource_type': {'id': 'software'}})
    # A lesson that builds on another one cites the DOI that its own kit names.
    links += [{'identifier': doi, 'scheme': 'doi', 'relation_type': {'id': 'cites'}, 'resource_type': {'id': 'lesson'}}
              for doi in (entry.get('companions') or {}).values() if doi]
    for url in cited(about):
        link = identifier(url)
        if link['identifier'] not in skip and link not in [dict(identifier=item['identifier'], scheme=item['scheme']) for item in links]:
            links.append(dict(link, relation_type={'id': 'cites'}))
    return links


def ai_statement(about, common):
    tools = f" ({common['ai_tools']})" if common.get('ai_tools') else ''
    return common['ai_statement'].format(tools=tools, parts=about['ai_parts'])


def ai_note(about, common):
    parts = [about['contribution']] if about.get('contribution') else []
    parts.append(ai_statement(about, common))
    if about.get('ai_images'):
        parts.append(about['ai_images'])
    parts.append(common['review_statement'])
    return ' '.join(parts)


def byline(common):
    person = common['creator']
    return f"{person['given_name']} {person['family_name']}" + (f" ({person['credit']})" if person.get('credit') else '')


def citation(about, entry, common):
    person = common['creator']
    word = person.get('credit')
    return (f"{person['family_name']}, {person['given_name'][0]}. ({word + ', ' if word else ''}{entry['date'][:4]}). "
            f"{about['title']}, version {entry['version']}. Zenodo. https://doi.org/{entry['doi']}")


def description(about, entry, common):
    e = html.escape
    online = ' and '.join(f'<a href="{e(url)}">{e(url)}</a>' for url in about['online'])
    items = lambda rows: '<ul>' + ''.join(f'<li>{e(row)}</li>' for row in rows) + '</ul>'
    head = lambda text: f'<p><strong>{e(text)}</strong></p>'
    use = common['use'] + (' ' + about['checks'] if about.get('checks') else '')
    return ''.join([
        f'<p>{e(about["summary"])}</p>',
        f'<p>This record archives version {e(entry["version"])} of an interactive lesson of the '
        f'<a href="{e(common["site"])}">{e(common["series"])}</a>. The lesson runs in a web browser. '
        f'The online edition is at {online}. {e(common["living_edition"])}</p>',
        head('What the lesson covers'), items(about['covers']),
        head('Files'),
        f'<p><strong>{e(entry["kit"])}</strong> is the offline edition of the lesson. README.md describes this record.</p>',
        items(about['contents']),
        head('How to use it'), f'<p>{e(use)}</p>',
        head('Material and licences'), f'<p>{e(common["licence_statement"])}</p>', items(about['material']),
        head('Authorship and use of AI tools'), f'<p>{e(ai_note(about, common))}</p>'])


def technical(entry, common):
    e = html.escape
    tree = f"{common['repository']}/tree/{entry['tag']}"
    return (f'<p>Built from tag <a href="{e(tree)}">{e(entry["tag"])}</a> of the source repository. '
            f'SHA-256 of {e(entry["kit"])}: {entry["sha256"]}. Content checksum, the SHA-256 of the '
            f'SHA256SUMS file inside the kit: {entry["content_sha256"]}.</p>')


def open_points(about, common):
    """What only the curator can supply. Zenodo expects it in the description of a record."""
    found = []
    if not about.get('contribution'):
        found.append(f"{about['key']} has no sentence on the curator's own contribution (zenodo/records/{about['key'].lower()}.json)")
    if not common.get('ai_tools'):
        found.append('the AI tools are not named (ai_tools in zenodo/records/common.json)')
    return found


def creator(common):
    person = common['creator']
    made = {'person_or_org': {'type': 'personal', 'given_name': person['given_name'],
                              'family_name': person['family_name'],
                              'identifiers': [{'scheme': 'orcid', 'identifier': person['orcid']}]}}
    place = person.get('affiliation')
    if place:
        made['affiliations'] = [place if isinstance(place, dict) else {'name': place}]
    if person.get('role'):
        made['role'] = {'id': person['role']}
    return made


def metadata(about, entry, common, built=True, skip=()):
    """The record in the form of the InvenioRDM API that Zenodo runs."""
    fields = {
        'resource_type': {'id': 'lesson'},
        'title': about['title'],
        'publication_date': entry['date'],
        'version': entry['version'],
        'creators': [creator(common)],
        'publisher': 'Zenodo',
        'languages': [{'id': common['language']}],
        'rights': [{'id': name} for name in common['rights']],
        'subjects': [{'subject': word} for word in about['keywords']],
        'related_identifiers': related(about, entry, common, skip),
    }
    if built:
        fields['description'] = description(about, entry, common)
        fields['additional_descriptions'] = [
            {'description': technical(entry, common), 'type': {'id': 'technical-info'}},
            {'description': f'<p>{html.escape(about["history"])}</p>', 'type': {'id': 'notes'}}]
    else:
        fields['description'] = f'<p>{html.escape(about["summary"])}</p>'
    return {'access': {'record': 'public', 'files': 'public'},
            'metadata': fields,
            'custom_fields': {'code:codeRepository': common['repository'],
                              'code:programmingLanguage': [{'id': name} for name in about['languages']],
                              'code:developmentStatus': {'id': common['development_status']}}}


def readme(about, entry, common, service):
    rows = lambda items: '\n'.join('- ' + item for item in items)
    # A list, because rendered Markdown joins consecutive lines into one paragraph.
    every = f"\n- All versions · https://doi.org/{entry['kit_concept_doi']}" if entry.get('kit_concept_doi') else ''
    use = common['use'] + (' ' + about['checks'] if about.get('checks') else '')
    size = entry['bytes'] / 1e6
    return f"""# {about['title']}

- Version {entry['version']} · {long_date(entry['date'])} · {byline(common)} · https://orcid.org/{common['creator']['orcid']}
- This version · https://doi.org/{entry['doi']}{every}

{about['summary']}

## How to use it

Download `{entry['kit']}` ({size:.1f} MB, {entry['files']} files). {use}

## What the lesson covers

{rows(about['covers'])}

## Inside the kit

{rows(about['contents'])}

## Online edition

{rows(about['online'])}

{common['living_edition']}

## Source and checksums

Built from tag `{entry['tag']}` of {common['repository']}

- SHA-256 of `{entry['kit']}` · `{entry['sha256']}`
- Content checksum · `{entry['content_sha256']}`

The content checksum is the SHA-256 of the SHA256SUMS file inside the kit. That file lists the
checksum of every other file, so `shasum -a 256 -c SHA256SUMS` checks an extracted kit.

## Material and licences

{common['licence_statement']}

{rows(about['material'])}

## Authorship and use of AI tools

{ai_note(about, common)}

## How to cite

{citation(about, entry, common)}
"""


def fields(about, entry, common, service, skip=()):
    """The same record as a sheet to follow in the Zenodo upload form."""
    links = related(about, entry, common, skip)
    table = '\n'.join(f"| {link['relation_type']['id']} | {link['identifier']} | {link['scheme']} | "
                      f"{link.get('resource_type', {}).get('id', '')} |" for link in links)
    person = common['creator']
    place = person.get('affiliation') or 'none'
    return f"""# {about['key']} v{entry['version']} · fields for the Zenodo upload form

Open the draft: {service.host}/uploads/{record_id(entry['doi'])}
The DOI shown in the form must be **{entry['doi']}**. If it differs, stop: the kit was built for this DOI.

| Field | Value |
|---|---|
| Files | Upload `{entry['kit']}` and `README.md` from this folder. Tick **Preview** on README.md. |
| Community | {common['community']} |
| Resource type | Lesson |
| Title | {about['title']} |
| Publication date | {entry['date']} |
| Creators | {person['family_name']}, {person['given_name']} · ORCID {person['orcid']} · role: {person.get('role') or 'none'} · affiliation: {place} |
| Description | Open `description.html` from this folder in a browser, select all, copy and paste. |
| Licences | Creative Commons Attribution 4.0 International, and MIT License |
| Keywords | {'; '.join(about['keywords'])} |
| Languages | English |
| Version | {entry['version']} |
| Publisher | Zenodo |
| Additional description · Technical info | {re.sub('<[^>]+>', '', technical(entry, common))} |
| Additional description · Notes | {about['history']} |
| Software · Repository URL | {common['repository']} |
| Software · Programming language | {', '.join(about['languages'])} |
| Software · Development status | {common['development_status']} |
| Visibility | Public |

## Related works

Enter the first {len(about['online']) + 1} by hand. The works with the relation `cites` are optional in the
form; `release.py upload` sends all of them.

| Relation | Identifier | Scheme | Resource type |
|---|---|---|---|
{table}

Do not add an "is part of" relation: DataCite does not send such a DOI to ORCID.

## Before the Publish button

- Use **Preview** and read the record as a visitor will.
- Publish. Then run `python3 tools/zenodo/release.py confirm {about['key']}`.
"""


# ---------------------------------------------------------------- talking to Zenodo

class Halt(urllib.request.HTTPRedirectHandler):
    """A request that carries the token is never sent on to another address."""

    def redirect_request(self, *args, **kwargs):
        return None


def call(service, method, path, body=None, data=None, token=False, raw=False, absent=False):
    url = path if path.startswith('http') else service.host + path
    headers = {'User-Agent': AGENT, 'Accept': '*/*' if raw else RDM}
    opener = urllib.request.build_opener()
    if token:
        secret = os.environ.get(service.secret)
        if not secret:
            fail(f'Set {service.secret} in your own terminal first. The script never stores it.')
        if not url.startswith(service.host + '/'):
            fail(f'Refusing to send the token to {url}')
        headers['Authorization'] = 'Bearer ' + secret
        opener = urllib.request.build_opener(Halt)
    if body is not None:
        data = json.dumps(body).encode()
        headers['Content-Type'] = 'application/json'
    elif data is not None:
        headers['Content-Type'] = 'application/octet-stream'
    request = urllib.request.Request(url, data=data, method=method, headers=headers)
    try:
        with opener.open(request, timeout=300) as answer:
            payload = answer.read()
    except urllib.error.HTTPError as error:
        if absent and error.code == 404:
            return None
        fail(f'{method} {url} answered {error.code}\n{error.read()[:800].decode("utf-8", "replace")}')
    except urllib.error.URLError as error:
        fail(f'{method} {url} could not be reached · {error.reason}')
    return payload if raw else (json.loads(payload) if payload else {})


def published_record(service, entry, saved=None):
    if saved:
        try:
            return current_form(json.loads(Path(saved).read_text(encoding='utf-8')))
        except (OSError, ValueError) as error:
            fail(f'{saved} could not be read as a saved record · {error}')
    return call(service, 'GET', f"/api/records/{record_id(entry['doi'])}", absent=True)


def current_form(record):
    """A browser that opens /api/records/NUMBER receives Zenodo's older JSON form. The fields
    that `confirm` reads are brought into the current one. The older form names one licence
    only, so it is marked and the licences are not compared."""
    if not isinstance(record, dict) or 'pids' in record or 'conceptrecid' not in record:
        return record
    meta = record.get('metadata') or {}
    kind = meta.get('resource_type') or {}
    return {
        'older_form': True,
        'is_published': record.get('state') == 'done',
        'pids': {'doi': {'identifier': record.get('doi')}},
        'parent': {'pids': {'doi': {'identifier': record.get('conceptdoi')}}},
        'created': record.get('created'),
        'links': {'self_html': (record.get('links') or {}).get('self_html')},
        'files': {'entries': {item.get('key'): item for item in record.get('files') or []}},
        'metadata': {
            'version': meta.get('version'),
            'publication_date': meta.get('publication_date'),
            'resource_type': {'id': '-'.join(filter(None, (kind.get('type'), kind.get('subtype'))))},
            'creators': [{'person_or_org': {'identifiers': [{'scheme': 'orcid', 'identifier': person['orcid']}]
                                            if person.get('orcid') else []}}
                         for person in meta.get('creators') or []],
            'related_identifiers': [{'relation_type': {'id': (link.get('relation') or '').lower()}}
                                    for link in meta.get('related_identifiers') or []]},
    }


def claimed(meta):
    """The Zenodo numbers by which the structured data of a page identify the page and its kit.
    Works that the page cites are left out: a lesson may cite another."""
    parts = meta.get('hasPart') or []
    texts = [meta.get(name) for name in ('identifier', 'sameAs')]
    for part in parts if isinstance(parts, list) else [parts]:
        if isinstance(part, dict):
            texts += [part.get(name) for name in ('identifier', 'sameAs', 'url')]
    text = json.dumps(texts)
    return sorted(set(re.findall(r'zenodo\.(\d+)', text)) | set(re.findall(r'/records/(\d+)', text)))


def page_faults(data):
    """Three things that a release must never leave on the site: a link to a file that is gone,
    the DOI of an archived version that is no longer the latest, and a lesson page whose structured
    data identify it with the DOI of another lesson. The builders reuse each other's pages as templates."""
    old, theirs = {}, {}
    for key, record in data['records'].items():
        for item in named(record, 'published')[:-1]:
            old[record_id(item['doi'])] = f"{key} v{item['version']}"
        for doi in [item.get('doi') for item in record['releases']] + [record.get('concept_doi')]:
            if doi:
                theirs[record_id(doi)] = key
    homes = [(ROOT / 'site' / url.split('://', 1)[1].split('/', 1)[1].strip('/'), key)
             for key in KEYS for url in describe(key)['online']]
    pages = {ROOT / name: key for key in KEYS for name in describe(key)['cited_in']}
    found = []
    for page in sorted((ROOT / 'site').rglob('*.html')):
        text = page.read_text(encoding='utf-8', errors='replace')
        name = page.relative_to(ROOT).as_posix()
        for link in sorted(set(re.findall(r'(?:href|src)="([^":#?]+\.(?:zip|bib|pdf|csv|py|txt))"', text))):
            if not (page.parent / link).resolve().exists():
                found.append(f'{name} links to {link}, which is not on the site')
        for number in sorted(set(re.findall(r'zenodo\.(\d+)', text)) | set(re.findall(r'/records/(\d+)', text))):
            if number in old:
                found.append(f'{name} still names {old[number]} (zenodo.{number})')
        owner = pages.get(page) or next((key for folder, key in homes if folder in page.parents), None)
        for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', text, re.S) if owner else ():
            try:
                meta = json.loads(block)
            except ValueError:
                continue
            for number in claimed(meta) if isinstance(meta, dict) else ():
                if theirs.get(number, owner) != owner:
                    found.append(f'{name} is a page of {owner}, and its structured data identify it '
                                 f'with the DOI of {theirs[number]} (zenodo.{number})')
    return found


# ---------------------------------------------------------------- commands

def status(service, args):
    data = service.load()
    print(f'Register · {service.register.relative_to(ROOT)} · {service.name}\n')
    for key in KEYS:
        record = data['records'][key]
        published, drafts = named(record, 'published'), named(record, 'draft')
        zips = len(list((ROOT / 'site/methods-lab').glob(
            '*/bioimago-*.zip' if key == 'BML-000' else f'{key.lower()}/{key}-v*.zip')))
        print(key, '·', describe(key)['short_title'])
        if published:
            last = published[-1]
            print(f"  published  v{last['version']} · {last['date']} · https://doi.org/{last['doi']}")
            if record.get('concept_doi'):
                print(f"  all versions  https://doi.org/{record['concept_doi']}")
            if not service.sandbox:
                there = git('rev-parse', '-q', '--verify', 'refs/tags/' + last['tag'])
                print(f"  tag        {last['tag']} · " + ('present' if there else 'MISSING · the record on Zenodo points to it'))
            if not drafts:
                now = json.loads(builder(service, key, '--digest'))
                same = now['content_sha256'] == last['content_sha256']
                print('  sources    ' + ('give the archived kit' if same else
                                         'have changed since this release · `verify` names the files'))
        else:
            print('  published  nothing yet · the site serves the kit')
        for item in drafts:
            built = 'kit built' if item.get('sha256') else 'kit not built yet'
            print(f"  draft      v{item['version']} · {item['date']} · {item['doi']} · {built}")
        print(f'  ZIP files on the site · {zips}\n')
    faults = [] if service.sandbox else page_faults(data)
    print('Pages · ' + ('no missing file, no outdated DOI and no DOI of another lesson' if not faults else f'{len(faults)} to fix'))
    for line in faults:
        print('  -', line)


def start(service, args):
    data, about, common = service.load(), describe(args.key), read('common.json')
    record = data['records'][args.key]
    published = named(record, 'published')
    if named(record, 'draft'):
        fail(f'{args.key} already has a draft. Finish it with `confirm` or drop it with `abandon`.')
    if any(item['version'] == args.version for item in record['releases']):
        fail(f'{args.key} v{args.version} is already in the register')
    if published and number(args.version) <= number(published[-1]['version']):
        fail(f"v{args.version} is not later than the published v{published[-1]['version']}")
    number(args.version)
    date = args.date or datetime.date.today().isoformat()
    datetime.date.fromisoformat(date)
    if not service.sandbox and git('status', '--porcelain') != '':
        fail('Commit your changes first. A release is built from committed sources, '
             'and its commit holds the release alone.')
    entry = {'version': args.version, 'date': date, 'doi': None, 'record': None, 'status': 'draft',
             'tag': f'{args.key.lower()}-v{args.version}', 'kit_concept_doi': record.get('concept_doi')}
    # A kit that names another lesson keeps the DOI known today, so that it can be rebuilt later.
    if about.get('companions'):
        entry['companions'] = {}
        for other in about['companions']:
            out = named(data['records'][other], 'published')
            if not out:
                fail(f'The kit of {args.key} names {other}, which has no published release yet. Release {other} first.')
            entry['companions'][other] = data['records'][other].get('concept_doi') or out[-1]['doi']
    if args.api:
        if published:
            made = call(service, 'POST', f"/api/records/{record_id(published[-1]['doi'])}/versions", token=True)
        else:
            made = call(service, 'POST', '/api/records',
                        body=dict(metadata(about, dict(entry, doi='pending'), common, built=False, skip=own(data)),
                                  files={'enabled': True}), token=True)
        reserved = call(service, 'POST', f"/api/records/{made['id']}/draft/pids/doi", token=True)
        entry['doi'] = reserved['pids']['doi']['identifier']
    elif args.doi:
        entry['doi'] = args.doi
    else:
        fail('Give the DOI reserved in the Zenodo form with --doi, or use --api')
    if not entry['doi'].startswith(service.prefix + '/'):
        fail(f"{entry['doi']} does not belong to {service.name} (prefix {service.prefix}). "
             + ('Remove --sandbox for a real DOI.' if service.sandbox else 'Add --sandbox for a test DOI.'))
    if any(entry['doi'] in (item.get('doi'), other.get('concept_doi'))
           for other in data['records'].values() for item in other['releases']):
        fail(f"{entry['doi']} is already in the register")
    entry['record'] = f"{service.host}/records/{record_id(entry['doi'])}"
    record['releases'].append(entry)
    service.save(data)
    print(f"{args.key} v{args.version} · draft registered with DOI {entry['doi']}\n"
          f"Draft · {service.host}/uploads/{record_id(entry['doi'])}\n"
          f"Next · python3 tools/zenodo/release.py{service.flag} build {args.key}")


def build(service, args):
    data, about, common = service.load(), describe(args.key), read('common.json')
    entry = draft_of(data, args.key)
    missing = recompute([args.key])
    found = json.loads(builder(service, args.key, '--kit'))
    if found['version'] != entry['version']:
        fail(f"The builder made v{found['version']}, the draft is v{entry['version']}")
    entry.update(kit=found['kit'], files=found['files'], bytes=found['bytes'], sha256=found['sha256'],
                 md5=found['md5'], content_sha256=found['content_sha256'])
    service.save(data)
    folder = service.dist / 'zenodo' / f"{args.key}-v{entry['version']}"
    if folder.exists():
        shutil.rmtree(folder)
    folder.mkdir(parents=True)
    shutil.copyfile(service.dist / 'kits' / entry['kit'], folder / entry['kit'])
    (folder / 'README.md').write_text(readme(about, entry, common, service), encoding='utf-8')
    (folder / 'description.html').write_text(
        '<!doctype html><meta charset="utf-8"><title>Description</title>\n' + description(about, entry, common) + '\n',
        encoding='utf-8')
    (folder / 'metadata.json').write_text(
        json.dumps(metadata(about, entry, common, skip=own(data)), indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
    (folder / 'FIELDS.md').write_text(fields(about, entry, common, service, own(data)), encoding='utf-8')
    for line in open_points(about, common):
        print('  to settle before publishing ·', line)
    said = ai_statement(about, common)
    stated = {sentence: files for sentence, files in ai_sentences(service.dist / 'kits' / entry['kit']).items()
              if sentence not in said}
    if stated:
        print(f"  to settle before publishing · the record says \"{said}\" "
              f"The kit words the use of AI tools differently, in {len(stated)} sentence{'s' if len(stated) > 1 else ''}:")
        for sentence, files in stated.items():
            print(f'      "{sentence}" · {len(files)} file{"s" if len(files) > 1 else ""}: '
                  + ', '.join(files[:4]) + (' …' if len(files) > 4 else ''))
    for name in unread(service.dist / 'kits' / entry['kit']):
        print(f'  to read yourself · {name} is a PDF. Its wording on AI tools was not compared with the record.')
    if missing:
        print('  note ·', missing)
    print(f"{args.key} v{entry['version']} · {entry['kit']} · {entry['bytes']:,} bytes · {entry['files']} files\n"
          f"  SHA-256           {entry['sha256']}\n  content checksum  {entry['content_sha256']}\n"
          f"Folder for Zenodo · {folder.relative_to(ROOT)}\n"
          f"Upload README.md and the ZIP file, fill the form from FIELDS.md (or run `upload`), preview, publish.\n"
          f"Then · python3 tools/zenodo/release.py{service.flag} confirm {args.key}")


def upload(service, args):
    data, about, common = service.load(), describe(args.key), read('common.json')
    entry = draft_of(data, args.key)
    if not entry.get('sha256'):
        fail('Run `build` first')
    folder = service.dist / 'zenodo' / f"{args.key}-v{entry['version']}"
    base = f"/api/records/{record_id(entry['doi'])}/draft"
    draft = call(service, 'GET', base, token=True)
    if draft.get('is_published'):
        fail('This record is already published. Nothing was sent.')
    reserved = (draft.get('pids') or {}).get('doi', {}).get('identifier')
    if reserved != entry['doi']:
        fail(f"The draft holds DOI {reserved}, the kit was built for {entry['doi']}")
    held = {item['key'] for item in call(service, 'GET', base + '/files', token=True).get('entries', [])}
    for name in ('README.md', entry['kit']):
        blob = (folder / name).read_bytes()
        if name in held:
            call(service, 'DELETE', f'{base}/files/{name}', token=True)
        call(service, 'POST', base + '/files', body=[{'key': name}], token=True)
        call(service, 'PUT', f'{base}/files/{name}/content', data=blob, token=True)
        call(service, 'POST', f'{base}/files/{name}/commit', token=True)
        print(f'  sent {name} · {len(blob):,} bytes')
    arrived = {item['key']: item for item in call(service, 'GET', base + '/files', token=True).get('entries', [])}
    for name in ('README.md', entry['kit']):
        expected = 'md5:' + hashlib.md5((folder / name).read_bytes()).hexdigest()
        if arrived.get(name, {}).get('checksum') != expected:
            fail(f"{name} is on the draft with checksum {arrived.get(name, {}).get('checksum')}, expected {expected}")
    print('  both files are on the draft with the expected checksums')
    # The descriptive fields are replaced by the ones made here. The identifiers go back as they
    # were read, so that the reserved DOI stays on the draft.
    body = dict(metadata(about, entry, common, skip=own(data)), pids=draft.get('pids') or {},
                files={'enabled': True, 'default_preview': 'README.md'})
    saved = call(service, 'PUT', base, body=body, token=True)
    if (saved.get('pids') or {}).get('doi', {}).get('identifier') != entry['doi']:
        again = call(service, 'POST', base + '/pids/doi', token=True)
        kept = (again.get('pids') or {}).get('doi', {}).get('identifier')
        if kept != entry['doi']:
            fail(f"The draft now holds DOI {kept}, the kit was built for {entry['doi']}. Do not publish it.")
    print(f"Draft updated, not published · {service.host}/uploads/{record_id(entry['doi'])}\n"
          f"Add the community {common['community']} in the form, preview the record and publish it yourself.\n"
          f"Then · python3 tools/zenodo/release.py{service.flag} confirm {args.key}")


def confirm(service, args):
    data, common = service.load(), read('common.json')
    entry = draft_of(data, args.key)
    if not entry.get('sha256'):
        fail('Run `build` first')
    record = published_record(service, entry, args.record_json)
    problems, notes = [], []
    if not isinstance(record, dict) or not record.get('is_published'):
        fail(f"{args.record_json} does not hold a published record. In the browser, open "
             f"{service.host}/api/records/{record_id(entry['doi'])} and save what it shows."
             if args.record_json else
             f"The record is not published yet · {service.host}/uploads/{record_id(entry['doi'])}")
    meta, files = record.get('metadata', {}), (record.get('files') or {}).get('entries') or {}
    doi = (record.get('pids') or {}).get('doi', {}).get('identifier')
    if doi != entry['doi']:
        problems.append(f"DOI on Zenodo {doi}, in the register {entry['doi']}")
    if meta.get('version') != entry['version']:
        problems.append(f"version on Zenodo {meta.get('version')!r}, in the register {entry['version']!r}")
    kit = files.get(entry['kit'])
    if not kit:
        problems.append(f"{entry['kit']} is not among the files: {', '.join(files) or 'none'}")
    elif kit.get('checksum') != 'md5:' + entry['md5'] or kit.get('size') != entry['bytes']:
        problems.append(f"{entry['kit']} on Zenodo is not the kit built here "
                        f"({kit.get('checksum')}, {kit.get('size')} bytes; here md5:{entry['md5']}, {entry['bytes']} bytes)")
    if (meta.get('resource_type') or {}).get('id') != 'lesson':
        notes.append(f"resource type is {(meta.get('resource_type') or {}).get('id')}, expected lesson")
    if meta.get('publication_date') != entry['date']:
        notes.append(f"publication date on Zenodo {meta.get('publication_date')}, in the kit {entry['date']}")
    if 'README.md' not in files:
        notes.append('README.md is not among the files')
    rights = {item.get('id') for item in meta.get('rights') or []}
    if record.get('older_form'):
        notes.append('read from a saved file in the older form, which names one licence only: licences not compared')
    elif not set(common['rights']) <= rights:
        notes.append(f"licences on Zenodo: {', '.join(sorted(filter(None, rights))) or 'none'}")
    people = meta.get('creators') or [{}]
    if not any(item.get('scheme') == 'orcid' for item in people[0].get('person_or_org', {}).get('identifiers', [])):
        notes.append('the first creator has no ORCID iD: DataCite cannot send the record to ORCID')
    if any((link.get('relation_type') or {}).get('id') == 'ispartof' for link in meta.get('related_identifiers') or []):
        notes.append('an "is part of" relation is present: DataCite does not send such a DOI to ORCID')
    now = json.loads(builder(service, args.key, '--digest'))
    if now['content_sha256'] != entry['content_sha256']:
        problems.append('the sources no longer give the kit that was built: something changed after `build`')
    if problems:
        fail('The published record does not match.\n  - ' + '\n  - '.join(problems) +
             '\nNothing was changed here. For a limited time after publication Zenodo lets the owner replace the files of a record.')
    every = ((record.get('parent') or {}).get('pids') or {}).get('doi', {}).get('identifier')
    if every:
        data['records'][args.key]['concept_doi'] = every
    else:
        notes.append('Zenodo did not return the all-versions DOI. Add it to the register by hand as concept_doi.')
    before = service.register.read_bytes()
    entry.update(status='published', published=(record.get('created') or '')[:10] or None,
                 record=(record.get('links') or {}).get('self_html') or entry['record'])
    service.save(data)
    print(f"{args.key} v{entry['version']} · published record matches the kit · https://doi.org/{entry['doi']}")
    if every:
        print(f'  all versions · https://doi.org/{every}')
    for note in notes:
        print('  note ·', note)
    if service.sandbox:
        print('Rehearsal complete. The site was not touched.')
        return
    try:
        for script in PAGES:
            builder(service, script)
        for script in CHECKS:
            builder(service, script, '--check')
        faults = page_faults(data)
        if faults:
            fail('The pages were rebuilt, but:\n  - ' + '\n  - '.join(faults))
        missing = recompute(KEYS)
    except BaseException:
        # The record is published, but nothing here is finished. Leave the release as a draft, so
        # that `confirm` can run again once the cause is corrected.
        service.register.write_bytes(before)
        print(f"The register was put back: {args.key} v{entry['version']} is a draft here again. "
              f"Correct what is named below and run `confirm` again. `git status` shows the pages rebuilt so far.",
              file=sys.stderr)
        raise
    if missing:
        print('  note ·', missing)
    print(f"""The pages now cite the DOI and the checks pass. To finish, in this order:

  git add -A
  git commit -m "Archive {args.key} v{entry['version']} on Zenodo (doi:{entry['doi']})"
  git tag -a {entry['tag']} -m "{args.key} v{entry['version']} · doi:{entry['doi']}"
  git push origin main {entry['tag']}

The tag must name the commit made above: the record on Zenodo points to it.""")


def verify(service, args):
    data = service.load()
    record = data['records'][args.key]
    published = named(record, 'published')
    if not published:
        fail(f'{args.key} has no published release')
    if named(record, 'draft'):
        fail(f'{args.key} has an open draft. `verify` compares the sources with a published release.')
    last = published[-1]
    now = json.loads(builder(service, args.key, '--digest'))
    held = None
    local = service.dist / 'kits' / last['kit']
    if args.remote:
        blob = call(service, 'GET', f"/api/records/{record_id(last['doi'])}/files/{last['kit']}/content", raw=True)
        print(f"Downloaded {last['kit']} · {len(blob):,} bytes")
        if hashlib.sha256(blob).hexdigest() != last['sha256']:
            fail(f"The file on Zenodo has SHA-256 {hashlib.sha256(blob).hexdigest()}, the register {last['sha256']}")
        print('  SHA-256 equals the register')
    elif local.exists():
        blob = local.read_bytes()
    else:
        blob = None
    if blob:
        with zipfile.ZipFile(io.BytesIO(blob)) as archive:
            top = last['kit'][:-4] + '/'
            held = archive.read(top + 'SHA256SUMS').decode()
            wrong = [line.split('  ', 1)[1] for line in held.splitlines()
                     if hashlib.sha256(archive.read(top + line.split('  ', 1)[1])).hexdigest() != line.split('  ', 1)[0]]
        if wrong or hashlib.sha256(held.encode()).hexdigest() != last['content_sha256']:
            fail(f'The kit does not match its own checksums: {", ".join(wrong) or "SHA256SUMS"}')
        print(f"  every file in {last['kit']} matches SHA256SUMS, and its checksum equals the register")
    if now['content_sha256'] == last['content_sha256']:
        print(f"{args.key} v{last['version']} · the sources give exactly the archived kit")
        return
    print(f"{args.key} v{last['version']} · the sources have changed since the release of {last['date']}")
    if held:
        before = dict(reversed(line.split('  ', 1)) for line in held.splitlines())
        after = dict(reversed(line.split('  ', 1)) for line in now['listing'].splitlines())
        for name in sorted(set(before) | set(after)):
            if before.get(name) != after.get(name):
                print('  ' + ('changed' if name in before and name in after else 'removed' if name in before else 'added'), name)
    else:
        print(f"  Add --remote, or keep {local.relative_to(ROOT)}, to see which files differ.")
    print('The online lesson may differ from the archive. A new release brings them together.')


def abandon(service, args):
    data = service.load()
    entry = draft_of(data, args.key)
    data['records'][args.key]['releases'].remove(entry)
    service.save(data)
    print(f"{args.key} v{entry['version']} · draft removed from the register.\n"
          f"The draft on {service.name} is untouched. Delete it there if it is no longer wanted: "
          f"{service.host}/uploads/{record_id(entry['doi'])}\nA reserved DOI that is never published is never registered.")


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--sandbox', action='store_true', help='rehearse on sandbox.zenodo.org')
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('status')
    begin = commands.add_parser('start')
    begin.add_argument('key')
    begin.add_argument('version')
    begin.add_argument('--doi', help='the DOI reserved in the Zenodo upload form')
    begin.add_argument('--api', action='store_true', help='open the draft and reserve the DOI with a token')
    begin.add_argument('--date', help='publication date, YYYY-MM-DD; today if omitted')
    for name in ('build', 'upload', 'abandon'):
        commands.add_parser(name).add_argument('key')
    done = commands.add_parser('confirm')
    done.add_argument('key')
    done.add_argument('--record-json', help='read the published record from a file saved from /api/records/NUMBER')
    check = commands.add_parser('verify')
    check.add_argument('key')
    check.add_argument('--remote', action='store_true', help='download the kit from Zenodo and check it too')
    args = parser.parse_args()
    if getattr(args, 'key', None) and args.key not in KEYS:
        fail(f'{args.key} is not one of {", ".join(KEYS)}')
    globals()[args.command](Service(args.sandbox), args)


if __name__ == '__main__':
    main()
