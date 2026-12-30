"""Register of archived BioImago Lab releases, shared by the lesson builders.

A lesson whose current version has an entry in zenodo/releases.json is served
from Zenodo: its pages link the DOI and its kit is written to dist/kits/.
A lesson without an entry keeps the ZIP that the site serves.
Standard library only.
"""
import hashlib
import io
import json
import os
from html import escape
from pathlib import Path
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
REGISTER = Path(os.environ.get('BIOIMAGO_RELEASES') or ROOT / 'zenodo/releases.json')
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


def release(key, version):
    """Return the archived release of this version, or None while the site serves the kit."""
    record = load()['records'].get(key, {})
    for item in record.get('releases', []):
        if item['version'] == version:
            return dict(item, key=key, concept_doi=record.get('concept_doi'))
    return None


def latest(key):
    """The most recent archived release of a record, or None."""
    record = load()['records'].get(key, {})
    items = record.get('releases', [])
    return dict(items[-1], key=key, concept_doi=record.get('concept_doi')) if items else None


def archived():
    return any(record.get('releases') for record in load()['records'].values())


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


def _sentence(title):
    return title if title[-1] in '?!.' else title + '.'


def cite_text(title, rel):
    return (f"Maiorca, M. (curator, {rel['date'][:4]}). {_sentence(title)} BioImago Methods Lab, {rel['key']}, "
            f"version {rel['version']}. Zenodo. {doi_url(rel)}")


def _doi_link(doi):
    """A DOI link that may break after each slash on a narrow screen. The copied text stays whole."""
    prefix, suffix = doi.split('/', 1)
    return f'<a href="{DOI}{doi}">{DOI}<wbr>{prefix}/<wbr>{suffix}</a>'


def cite_html(title, rel, tag='p'):
    """One paragraph with the citation, the DOI and the scope of the archived release."""
    every = f' All versions · {_doi_link(rel["concept_doi"])}.' if rel.get('concept_doi') else ''
    return (f'<{tag} id="cite">Cite as · Maiorca, M. (curator, {rel["date"][:4]}). <cite>{escape(_sentence(title))}</cite> '
            f'BioImago Methods Lab, {rel["key"]}, version {rel["version"]}. Zenodo. '
            f'{_doi_link(rel["doi"])}.{every} Corrections made online after '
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
        part.update(url=file_url(rel, name), version=rel['version'])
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


def readme(text, rel, title):
    """Date a plain-text README and add the citation of the archived release."""
    lines = text.split('\n')
    for index, line in enumerate(lines[:4]):
        if line.startswith('Version '):
            lines[index] = f"Version {rel['version']} · {long_date(rel['date'])} · Mauro Maiorca (curator)"
            break
    else:
        raise ValueError('README has no version line')
    text = '\n'.join(lines).rstrip('\n')
    every = f"\nAll versions · {DOI}{rel['concept_doi']}" if rel.get('concept_doi') else ''
    return (text + f"\n\nHow to cite\n-----------\n{cite_text(title, rel)}{every}\n"
            "CITATION.cff carries the same record for reference managers.\n")


def cff(title, abstract, rel, keywords, url):
    """Citation File Format 1.2.0 record for one archived release."""
    def quote(value):
        return json.dumps(value, ensure_ascii=False)
    lines = ['cff-version: 1.2.0',
             'message: "Please cite the DOI of the version you used."',
             'type: dataset',
             f'title: {quote(title + " (BioImago Methods Lab, " + rel["key"] + ")")}',
             f'abstract: {quote(abstract)}',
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


def digest(files):
    """Hash of the kit contents, independent of ZIP compression."""
    listing = ''.join(hashlib.sha256(blob).hexdigest() + '  ' + name + '\n' for name, blob in sorted(files.items()))
    return hashlib.sha256(listing.encode()).hexdigest()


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
    data = pack(name, files, rel['date'])
    KITS.mkdir(parents=True, exist_ok=True)
    (KITS / name).write_bytes(data)
    facts = {'record': rel['key'], 'version': rel['version'], 'kit': name, 'bytes': len(data),
             'files': len(files), 'sha256': hashlib.sha256(data).hexdigest(), 'content_sha256': digest(files)}
    (KITS / (name[:-4] + '.json')).write_text(json.dumps(facts, indent=2) + '\n', encoding='utf-8')
    return facts


def clear(folder, pattern, check):
    """An archived lesson keeps no ZIP on the site. Remove them, or report them when checking."""
    stale = sorted(folder.glob(pattern))
    if check and stale:
        raise SystemExit('Archived lesson still has ZIP files on the site: ' + ', '.join(p.name for p in stale))
    for path in stale:
        path.unlink()
