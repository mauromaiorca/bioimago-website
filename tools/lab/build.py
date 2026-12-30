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
# The four exercises share one archived kit. Until it has an entry in zenodo/releases.json
# each exercise keeps its own ZIP on the site.
VERSION = '1.0.0'
KIT = 'BML-000-v' + VERSION + '.zip'
RELEASE = registry.release('BML-000', VERSION)
TITLE = 'Core methods in bioimage analysis'
LABEL = 'BML-000 · Core methods in bioimage analysis'
SUMMARY = ('Four short exercises on core methods in bioimage analysis. Separate two objects with a threshold, '
           'classify twelve synthetic images, compute a 3 × 3 convolution by hand and filter an image in '
           'Fourier space.')
KEYWORDS = ['bioimage analysis', 'image segmentation', 'thresholding', 'image classification',
            'precision and recall', 'convolution', 'Fourier analysis', 'low-pass filter', 'interactive lesson']
SOURCE = re.compile(r'<a class="source-down"[^>]*>[^<]+</a>')


def assemble(topic):
    page = (LAB / topic / 'index.html').read_text(encoding="utf-8")
    main = page[page.index('<main '):page.index('</main>')+7]
    main = SOURCE.sub('<span>Offline edition</span>', main)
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

The images and labels are deterministic teaching examples created for
BioImago. No experimental data are included. OpenAI ChatGPT and Codex
assisted with drafting, implementation and testing. models.js contains
the numerical methods. practical.js connects them to the controls.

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
    return page.replace(f'{ORIGIN}methods-lab/{topic}/bioimago-{topic}.zip', registry.file_url(RELEASE, KIT)).encode()


def kit():
    """One archive with the four exercises, each in a folder that runs on its own."""
    files = {f'{topic}/{name}': blob for topic in TOPICS for name, blob in assemble(topic).items()}
    files['LICENSE-MIT.txt'] = (LAB / 'bml-001/LICENSE-MIT.txt').read_bytes()
    files['CITATION.cff'] = registry.cff(TITLE, SUMMARY, RELEASE, KEYWORDS, ORIGIN + 'methods-lab/')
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
</main></body></html>
""".encode()
    every = f"\nAll versions · {registry.DOI}{RELEASE['concept_doi']}" if RELEASE.get('concept_doi') else ''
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

The images and labels are deterministic teaching examples created for BioImago. No experimental data
are included. AI assisted with drafting, coding and testing. This resource has not undergone external
peer review.

Text, original diagrams and synthetic data © 2026 Mauro Maiorca, CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Credit the curator and BioImago, link the licence and indicate changes.
Code is distributed under the MIT licence in LICENSE-MIT.txt.

## How to cite

{registry.cite_text(TITLE, RELEASE)}{every}
CITATION.cff carries the same record for reference managers.
""".encode()
    return files


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--kit', action='store_true', help='write the kit of the archived release to dist/kits')
    args = parser.parse_args()
    if args.kit:
        if not RELEASE:
            raise SystemExit(f'No archived release of BML-000 v{VERSION} in {registry.REGISTER}')
        print(json.dumps(registry.write_kit(KIT, kit(), RELEASE)))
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
