"""Build or verify the four downloadable HTML exercises, using only the standard library."""
from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'site'
LAB = SITE / 'methods-lab'
ORIGIN = "https://bioimago.eu/"
TOPICS = ('image-segmentation', 'image-classification', 'image-processing', 'fourier-analysis')


def assemble(topic):
    page = (LAB / topic / 'index.html').read_text(encoding="utf-8")
    main = page[page.index('<main '):page.index('</main>')+7]
    main = re.sub(r'<a class="source-down" download [^>]+>[^<]+</a>',
                  '<span>Offline edition</span>', main)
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


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    args = parser.parse_args()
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
