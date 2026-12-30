"""Build or verify the four downloadable HTML exercises, using only the standard library."""
from argparse import ArgumentParser
from io import BytesIO
import json
from pathlib import Path
import re
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools/zenodo'))
import registry

SITE = ROOT / 'site'
LAB = SITE / 'methods-lab'
ORIGIN = "https://bioimago.eu/"
TOPICS = ('image-segmentation', 'image-classification', 'image-processing', 'fourier-analysis')
NAMES = ('Image segmentation', 'Image classification', 'Convolution', 'Fourier analysis')
# The four exercises share one archived kit, BML-000. Until it has a published release in
# zenodo/releases.json each exercise keeps its own unversioned ZIP on the site.
RELEASE = registry.target('BML-000', kit=bool({'--kit','--digest'} & set(sys.argv)))
VERSION = RELEASE['version'] if RELEASE else None
KIT = f'BML-000-v{VERSION}.zip'
LABEL = 'BML-000 · Core methods in bioimage analysis'
SOURCE = re.compile(r'<a class="source-down"[^>]*>[^<]+</a>')
# The sentence on AI tools comes from the record files. The four hand-edited pages must carry it.
AI = registry.ai_statement('BML-000')
CITE = re.compile(r'\n<p class="scope" id="cite">.*?</p>', re.S)


def assemble(topic):
    page = (LAB / topic / 'index.html').read_text(encoding="utf-8")
    registry.stated('BML-000', page, f'site/methods-lab/{topic}/index.html')
    main = page[page.index('<main '):page.index('</main>')+7]
    main = CITE.sub('', SOURCE.sub('<span>Offline edition</span>', main))
    main = main.replace('href="../../', 'href="'+ORIGIN)
    html = page[:page.index('<meta name="theme-color"')] + '''<meta name="robots" content="noindex">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="journal.css">
<link rel="stylesheet" href="practice.css">
<script defer src="models.js"></script>
<script defer src="practical.js"></script>
</head>
<body class="edition">
''' + main + "\n</body>\n</html>\n"
    if re.search(r'(src="https?://|\.zip"|href="\.\./)', html):
        raise ValueError(f'Check offline links in {topic}')
    # Local system fonts keep the exercise small and independent of font loading policies.
    css = (SITE/'styles.css').read_text(encoding='utf-8')
    css = css[css.index(':root {'):]
    files = {'index.html':html.encode(), 'styles.css':css.encode(),
             'journal.css':(SITE/'journal.css').read_bytes().split(b'\n/* Editorial notes and contacts */',1)[0]}
    for name in ('practice.css','models.js','practical.js'):
        files[name] = (LAB/name).read_bytes()
    title = re.search(r'<h1>(.*?)</h1>',page)[1]
    note = registry.wrapped('The images and labels are deterministic teaching examples created for BioImago. '
                            f'No experimental data are included. {AI} models.js contains the numerical methods. '
                            'practical.js connects them to the controls.', 70)
    files['README.txt'] = f"""BioImago Methods Lab (BML)
{title}

Extract all files into the same folder and open index.html in a modern
browser with JavaScript enabled. The exercise works without a server.
Links to other lessons and literature require internet access.

Use the controls to explore the examples. Reset restores the initial
settings. Save CSV exports the current results. Array indices start at
zero. Image coordinates increase rightwards and downwards. In the Fourier
example spatial and spectral columns describe different grids. The DC
coefficient is at the centre of the spectral grid.

{note}

Online exercise
{ORIGIN}methods-lab/{topic}/
""".encode()
    return files


def overview():
    rows = registry.row(LABEL, RELEASE) if RELEASE else ''.join(
        f'<div class="download-row"><strong>{name}</strong><a class="source-down" download '
        f'href="../methods-lab/{topic}/bioimago-{topic}.zip">Offline exercise and source (ZIP) ↓</a></div>'
        for topic, name in zip(TOPICS, NAMES))
    return registry.overview((LAB / 'index.html').read_text(encoding='utf-8'), 'BML-000', rows).encode()


def published(topic):
    """The hand-edited exercise page with its link to the archived kit."""
    page = (LAB / topic / 'index.html').read_text(encoding='utf-8')
    if len(SOURCE.findall(page)) != 1:
        raise ValueError(f'Expected one kit link in {topic}')
    page = SOURCE.sub(lambda _: registry.kit_link(RELEASE, 'source-down'), page)
    # The structured data name the archived kit, whatever address they held before.
    block = re.search(r'<script type="application/ld\+json">(.*?)</script>', page, re.S)
    meta = json.loads(block[1])
    meta['hasPart'].update(url=registry.file_url(RELEASE, KIT), identifier=registry.doi_url(RELEASE),
                           version=RELEASE['version'])
    page = page[:block.start(1)] + json.dumps(meta, ensure_ascii=False, indent=2) + page[block.end(1):]
    page = CITE.sub('', page)
    if page.count('<p class="scope">') != 1:
        raise ValueError(f'Expected one closing note in {topic}')
    close = page.index('</p>', page.index('<p class="scope">')) + 4
    cite = registry.cite_html(RELEASE).replace('<p id="cite">', '<p class="scope" id="cite">')
    return (page[:close] + '\n' + cite + page[close:]).encode()


def kit():
    """One archive with the four exercises, each in a folder that runs on its own."""
    about = registry.describe('BML-000')
    TITLE, SUMMARY = about['short_title'], about['summary']
    files = {f'{topic}/{name}': blob for topic in TOPICS for name, blob in assemble(topic).items()}
    files['LICENSE-MIT.txt'] = (LAB / 'bml-001/LICENSE-MIT.txt').read_bytes()
    files['CITATION.cff'] = registry.cff(RELEASE, ORIGIN + 'methods-lab/')
    links = ''.join(f'<li><a href="{topic}/index.html">{name}</a></li>\n' for topic, name in zip(TOPICS, NAMES))
    files['index.html'] = f"""<!doctype html>
<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{TITLE} | BioImago</title><meta name="robots" content="noindex">
<link rel="stylesheet" href="{TOPICS[0]}/styles.css"><link rel="stylesheet" href="{TOPICS[0]}/journal.css">
</head><body class="edition"><main class="shell"><h1>{TITLE}</h1>
<p>{SUMMARY}</p>
<ul>
{links}</ul>
<p>BioImago Methods Lab · BML-000 · version {VERSION} · Offline edition. See README.md.</p>
<p>Cite as · {registry.cite_line(RELEASE)}</p>
</main></body></html>
""".encode()
    every = f"\nAll versions · {registry.DOI}{RELEASE['concept_doi']}" if RELEASE.get('concept_doi') else ''
    note = registry.wrapped('The images and labels are deterministic teaching examples created for BioImago. '
                            f'No experimental data are included. {AI} This resource has not undergone external '
                            'peer review.', 103)
    files['README.md'] = f"""# {TITLE}

BioImago Methods Lab, BML-000, version {VERSION} ({registry.long_date(RELEASE['date'])}). Curated by Mauro Maiorca.
{ORIGIN}methods-lab/
Archived release · {registry.doi_url(RELEASE)}

{SUMMARY}

Extract the entire folder and open index.html in a modern browser with JavaScript enabled.
Each exercise runs without a server. Links to other lessons and to the literature need internet access.

1. Image segmentation in image-segmentation/index.html. Separate two objects with a threshold.
2. Image classification in image-classification/index.html. Which images contain a compact spot?
3. Convolution in image-processing/index.html. What does a convolution change?
4. Fourier analysis in fourier-analysis/index.html. Which frequencies survive the filter?

Every folder holds the page, the styles and the two scripts it needs. models.js contains the numerical
methods and practical.js connects them to the controls. The README.txt in each folder describes the
conventions for indices, coordinates and CSV export.

{note}

Text, original diagrams and synthetic data © 2026 Mauro Maiorca, CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Credit the {registry.part()} and BioImago, link the licence and indicate changes.
Code is distributed under the MIT licence in LICENSE-MIT.txt.

## How to cite

{registry.cite_text(RELEASE)}{every}
CITATION.cff carries the same record for reference managers.
SHA256SUMS lists the SHA-256 checksum of every file in this kit.
""".encode()
    files['SHA256SUMS'] = registry.sums(files)
    return files


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--kit', action='store_true', help='write the kit of the draft or latest release to dist/kits')
    parser.add_argument('--digest', action='store_true', help='print the content checksum of the kit as the sources stand')
    args = parser.parse_args()
    if args.kit or args.digest:
        if not RELEASE:
            raise SystemExit(f'BML-000 has no published release in {registry.REGISTER}')
        print(json.dumps(registry.write_kit(KIT, kit(), RELEASE) if args.kit else registry.facts(KIT, kit(), RELEASE)))
        return
    outputs = {LAB / 'index.html': overview()}
    if RELEASE:
        outputs.update({LAB / topic / 'index.html': published(topic) for topic in TOPICS})
    for path, contents in outputs.items():
        if args.check:
            if path.read_bytes() != contents:
                raise SystemExit(f'Needs rebuilding: {path.relative_to(ROOT)}')
        else:
            path.write_bytes(contents)
    if RELEASE:
        for topic in TOPICS:
            registry.clear(LAB / topic, 'bioimago-*.zip', args.check)
        print(f'Four exercises · kit v{VERSION} archived at {registry.doi_url(RELEASE)}')
        return
    for topic in TOPICS:
        path = LAB/topic/f'bioimago-{topic}.zip'
        files = assemble(topic)
        if args.check:
            with ZipFile(path) as archive:
                if set(archive.namelist()) != set(files) or any(
                        archive.read(k) != v for k,v in files.items()):
                    raise SystemExit(f'Stale download for {topic}')
        else:
            data = BytesIO()
            with ZipFile(data,'w') as archive:
                for name,contents in files.items():
                    entry=ZipInfo(name,(2026,12,21,0,0,0))
                    entry.external_attr=0o100644 << 16
                    archive.writestr(entry,contents,compress_type=ZIP_DEFLATED)
            path.write_bytes(data.getvalue())
        print(path.relative_to(ROOT))


if __name__ == '__main__':
    main()
