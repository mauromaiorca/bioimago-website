"""Register of archived BioImago Lab releases, shared by the lesson builders.

zenodo/releases.json is the only place where the version of an archived lesson
is written. A lesson with a published release is served from Zenodo: its pages
cite the DOI of the latest published release and its kit is written to
dist/kits/. A lesson without one keeps the ZIP that the site serves, so a draft
on Zenodo changes nothing on the site until it is published and confirmed.
Standard library only.
"""
import hashlib
import io
import json
import os
import textwrap
from html import escape
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
REGISTER = Path(os.environ.get('BIOIMAGO_RELEASES') or ROOT / 'zenodo/releases.json')
RECORDS = ROOT / 'zenodo/records'
DIST = Path(os.environ.get('BIOIMAGO_DIST') or ROOT / 'dist')
KITS = DIST / 'kits'
DOI = 'https://doi.org/'
ORCID = '0000-0001-8329-6967'
REPOSITORY = 'https://github.com/mauromaiorca/bioimago-website'
MONTHS = ('January February March April May June July August '
          'September October November December').split()
LEGACY_HEAD = ('<div class="title-row"><h2>Download software</h2></div><p class="subtitle">These exercises are made '
               'by BioImago. Extract a ZIP and open its index.html in your browser. The source code and examples '
               'are included.</p>')
ARCHIVE_HEAD = ('<div class="title-row"><h2>Offline kits and citation</h2></div><p class="subtitle">Each lesson is '
                'archived on Zenodo under a DOI. Download the kit, extract it and open its index.html in your '
                'browser. The source code and examples are included. Cite the DOI of the version you used.</p>')
LEGACY_LINK = '<a href="#downloads">Download software ↓</a>'
ARCHIVE_LINK = '<a href="#downloads">Offline kits and citation ↓</a>'


def load():
    return json.loads(REGISTER.read_text(encoding='utf-8'))


def describe(key):
    """The descriptor of a record: the title, summary and keywords that Zenodo and the kit share."""
    return json.loads((RECORDS / (key.lower() + '.json')).read_text(encoding='utf-8'))


def _named(record, status):
    return [item for item in record.get('releases', []) if item.get('status') == status]


def target(key, kit=False):
    """The release that a build refers to.

    Pages cite the latest published release. None means that the site still serves the kit.
    A kit build takes the open draft when there is one, otherwise the latest published release.
    """
    record = load()['records'].get(key, {})
    drafts, published = _named(record, 'draft'), _named(record, 'published')
    if len(drafts) > 1:
        raise SystemExit(f'{key} has more than one draft in {REGISTER}')
    chosen = (drafts or published[-1:]) if kit else published[-1:]
    if kit and not chosen:
        raise SystemExit(f'{key} has no draft and no published release in {REGISTER}')
    if not chosen:
        return None
    # A kit names the all-versions DOI only if it was known when the kit was built: the first
    # release cannot, and rebuilding it later must give the same files.
    every = chosen[-1].get('kit_concept_doi') if kit else record.get('concept_doi')
    return dict(chosen[-1], key=key, concept_doi=every)


def latest(key):
    """The most recent published release of a record, or None."""
    return target(key)


def archived():
    return any(_named(record, 'published') for record in load()['records'].values())


def cited(links):
    """The works a page cites: its outside links, without the DOIs of the Lab's own records."""
    own = set()
    for record in load()['records'].values():
        own.update(DOI + item['doi'] for item in record.get('releases', []) if item.get('doi'))
        if record.get('concept_doi'):
            own.add(DOI + record['concept_doi'])
    return [link for link in dict.fromkeys(links) if link not in own]


def long_date(iso):
    year, month, day = map(int, iso.split('-'))
    return f'{day} {MONTHS[month - 1]} {year}'


def stamp(iso):
    year, month, day = map(int, iso.split('-'))
    return (year, month, day, 0, 0, 0)


def doi_url(rel):
    return DOI + rel['doi']


def file_url(rel, name):
    return rel['record'].rstrip('/') + '/files/' + name


def common():
    return json.loads((RECORDS / 'common.json').read_text(encoding='utf-8'))


def credit(rel):
    """The name and year that open a citation, with the word that describes the curator's part."""
    person = common()['creator']
    word = person.get('credit')
    year = rel['date'][:4]
    return f"{person['family_name']}, {person['given_name'][0]}. ({word + ', ' if word else ''}{year})."


def byline():
    """The name as a README shows it, with the word for the curator's part when there is one."""
    person = common()['creator']
    word = person.get('credit')
    return f"{person['given_name']} {person['family_name']}" + (f' ({word})' if word else '')


def part():
    """The word a licence note uses for the person to credit."""
    return common()['creator'].get('credit') or 'author'


def ai_statement(key):
    """What a lesson says about AI tools. Its Zenodo record, its pages and its kit use these words."""
    shared = common()
    tools = f" ({shared['ai_tools']})" if shared.get('ai_tools') else ''
    return shared['ai_statement'].format(tools=tools, parts=describe(key)['ai_parts'])


def ai_use(key):
    """The first sentence of that statement, for an article that states the editor's part itself."""
    return ai_statement(key).split('. ', 1)[0] + '.'


def stated(key, text, where):
    """Stop when a hand-edited page or file words the use of AI tools differently from the record."""
    if ai_statement(key) not in ' '.join(text.split()):
        raise ValueError(f'{where} does not carry the sentence on AI tools of {key} from zenodo/records')


def wrapped(text, width=79):
    """A paragraph of a plain-text README."""
    return textwrap.fill(text, width, break_long_words=False, break_on_hyphens=False)


def cite_text(rel):
    """The citation of an archived release."""
    return (f"{credit(rel)} {describe(rel['key'])['title']}, "
            f"version {rel['version']}. Zenodo. {doi_url(rel)}")


def _doi_link(doi):
    """A DOI link that may break after each slash on a narrow screen. The copied text stays whole."""
    prefix, suffix = doi.split('/', 1)
    return f'<a href="{DOI}{doi}">{DOI}<wbr>{prefix}/<wbr>{suffix}</a>'


def cite_line(rel):
    """The same citation as HTML, with the DOI as a link."""
    return (f'{credit(rel)} <cite>{escape(describe(rel["key"])["title"])}</cite>, '
            f'version {rel["version"]}. Zenodo. {_doi_link(rel["doi"])}.')


def cite_html(rel, tag='p'):
    """One paragraph with the citation, the DOI and the scope of the archived release."""
    every = f' All versions · {_doi_link(rel["concept_doi"])}.' if rel.get('concept_doi') else ''
    return (f'<{tag} id="cite">Cite as · {cite_line(rel)}{every} Corrections made online after '
            f'{long_date(rel["date"])} enter the next archived release.</{tag}>')


def kit_link(rel, cls=''):
    attr = f' class="{cls}"' if cls else ''
    return f'<a{attr} href="{doi_url(rel)}">Offline kit v{rel["version"]} and citation · Zenodo ↗</a>'


def row(label, rel, extra=''):
    """One line of the Lab overview for an archived lesson."""
    return (f'<div class="download-row"><strong>{label}</strong><div><a class="source-down" href="{doi_url(rel)}">'
            f'Kit v{rel["version"]} · doi:{rel["doi"]} ↗</a>{extra}</div></div>')


def jsonld(meta, rel, name):
    """Point the structured data of a lesson at its archived release."""
    known = meta.get('identifier')
    meta['identifier'] = [known, doi_url(rel)] if isinstance(known, str) else doi_url(rel)
    meta['sameAs'] = doi_url(rel)
    meta['version'] = rel['version']
    meta['dateModified'] = rel['date']
    part = meta.get('hasPart')
    if isinstance(part, dict):
        part.update(url=file_url(rel, name), identifier=doi_url(rel), version=rel['version'])
    return meta


def block(page, name, html):
    start, end = f'<!-- {name} -->', f'<!-- /{name} -->'
    if page.count(start) != 1 or page.count(end) != 1:
        raise ValueError(f'Missing {name} markers')
    return page[:page.index(start) + len(start)] + html + page[page.index(end):]


def overview(page, key, rows):
    """Write one lesson's rows in the Lab overview and keep the section heading in step."""
    page = block(page, key + ' kit', rows)
    page = block(page, 'kits heading', ARCHIVE_HEAD if archived() else LEGACY_HEAD)
    return block(page, 'kits link', ARCHIVE_LINK if archived() else LEGACY_LINK)


def readme(text, rel):
    """Date a plain-text README and add the citation of the archived release."""
    lines = text.split('\n')
    for index, line in enumerate(lines[:4]):
        if line.startswith('Version '):
            lines[index] = f"Version {rel['version']} · {long_date(rel['date'])} · {byline()}"
            break
    else:
        raise ValueError('README has no version line')
    text = '\n'.join(lines).rstrip('\n')
    every = f"\nAll versions · {DOI}{rel['concept_doi']}" if rel.get('concept_doi') else ''
    return (text + f"\n\nHow to cite\n-----------\n{cite_text(rel)}{every}\n"
            "CITATION.cff carries the same record for reference managers.\n"
            "SHA256SUMS lists the SHA-256 checksum of every file in this kit.\n")


def cff(rel, url):
    """Citation File Format 1.2.0 record for one archived release.

    The format knows two types, software and dataset. A lesson kit is filed as a dataset.
    """
    def quote(value):
        return json.dumps(value, ensure_ascii=False)
    about = describe(rel['key'])
    keywords = about['keywords']
    lines = ['cff-version: 1.2.0',
             'message: "Please cite the DOI of the version you used."',
             'type: dataset',
             f'title: {quote(about["title"])}',
             f'abstract: {quote(about["summary"])}',
             'authors:',
             '  - family-names: Maiorca',
             '    given-names: Mauro',
             f'    orcid: "https://orcid.org/{ORCID}"',
             f'version: {quote(rel["version"])}',
             f'date-released: {quote(rel["date"])}',
             f'doi: {rel["doi"]}',
             f'url: {quote(url)}',
             f'repository-code: {quote(REPOSITORY)}',
             'license:', '  - CC-BY-4.0', '  - MIT',
             'keywords:'] + [f'  - {quote(word)}' for word in keywords]
    if rel.get('concept_doi'):
        lines += ['identifiers:', '  - type: doi', f'    value: {rel["concept_doi"]}',
                  '    description: "All versions of this lesson"']
    return ('\n'.join(lines) + '\n').encode()


def sums(files):
    """The SHA256SUMS file of a kit, in the format that shasum -c reads."""
    return ''.join(hashlib.sha256(blob).hexdigest() + '  ' + name + '\n'
                   for name, blob in sorted(files.items()) if name != 'SHA256SUMS').encode()


def digest(files):
    """Checksum of the kit contents: the SHA-256 of its SHA256SUMS file.

    It identifies the release whatever ZIP library packed it.
    """
    return hashlib.sha256(sums(files)).hexdigest()


def facts(name, files, rel, listing=True):
    found = {'record': rel['key'], 'version': rel['version'], 'kit': name, 'files': len(files),
             'content_sha256': digest(files)}
    if listing:
        found['listing'] = sums(files).decode()
    return found


def pack(name, files, date, level=9):
    """Deterministic ZIP with one top folder named after the archive."""
    buffer = io.BytesIO()
    with ZipFile(buffer, 'w') as package:
        for key, blob in sorted(files.items()):
            info = ZipInfo(name[:-4] + '/' + key, stamp(date))
            info.external_attr = 0o100644 << 16
            package.writestr(info, blob, compress_type=ZIP_DEFLATED, compresslevel=level)
    return buffer.getvalue()


def write_kit(name, files, rel):
    """Write the kit of an archived release to dist/kits with its checksums."""
    if files.get('SHA256SUMS') != sums(files):
        raise ValueError(f'{name} needs a current SHA256SUMS file')
    data = pack(name, files, rel['date'])
    KITS.mkdir(parents=True, exist_ok=True)
    (KITS / name).write_bytes(data)
    found = dict(facts(name, files, rel, listing=False), bytes=len(data), sha256=hashlib.sha256(data).hexdigest(),
                 md5=hashlib.md5(data).hexdigest())
    (KITS / (name[:-4] + '.json')).write_text(json.dumps(found, indent=2) + '\n', encoding='utf-8')
    return found


def clear(folder, pattern, check):
    """An archived lesson keeps no ZIP on the site. Remove them, or report them when checking."""
    stale = sorted(folder.glob(pattern))
    if check and stale:
        raise SystemExit('Archived lesson still has ZIP files on the site: ' + ', '.join(p.name for p in stale))
    for path in stale:
        path.unlink()
