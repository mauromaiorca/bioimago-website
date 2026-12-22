"""Rebuild the public BML-001 release. Only the optional PDF step uses nonstandard modules."""
import argparse
import hashlib
from pathlib import Path
import re
from shutil import copyfile
import subprocess
import sys
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / "site"
WEB = SITE / "methods-lab/bml-001"
SRC = ROOT / "methods-lab/BML-001"
ID = "BML-001-v1.0.0"
PDF = "BML-001-workbook.pdf"
HERE = Path(__file__).resolve().parent


def offline(out):
    base = (SITE/"styles.css").read_text(encoding="utf-8").split(".skip {",1)[0]
    base = re.sub(r', url\("[^"]+\.ttf"\) format\("truetype"\)', '', base)
    base += """
.section-label {font:700 .72rem/1.4 var(--sans);text-transform:uppercase;letter-spacing:.085em;color:var(--accent)}
.breadcrumb {font-size:.82rem;color:var(--muted);padding:19px 0 0}
@media(max-width:1050px) {.shell {width:calc(100% - 56px)}}
@media(max-width:820px) {.shell {width:calc(100% - 38px)}}
@media(max-width:570px) {.shell {width:calc(100% - 28px)}}
@media(prefers-reduced-motion:reduce) {html {scroll-behavior:auto}}
"""
    (out/"base.css").write_text(base,encoding="utf-8")
    page = (WEB/"equal-dice/index.html").read_text(encoding="utf-8")
    lesson = page[page.index('<main '):page.index('</main>')]
    lesson = re.sub(r'<div class="breadcrumb">.*?</div>',
                   '<div class="breadcrumb">Bioimago Methods Lab / BML-001 / Offline edition</div>',lesson)
    # Paths in the original article now start one level deeper than the v1 assets.
    lesson = re.sub(r'((?:href|src)=")\.\./',r'\1',lesson)
    lesson = lesson.replace('../../assets/mask-example.png','assets/mask-example.png')
    lesson = lesson.replace('href="../../assets/equal_dice_example.py"', 'href="equal_dice_example.py"')
    lesson = lesson.replace('href="python/"', 'href="https://bioimago.eu/methods-lab/bml-001/python/"')
    lesson = lesson.replace('href="../../','href="https://bioimago.eu/')
    lesson = lesson.replace('href="../','href="https://bioimago.eu/methods-lab/')
    lesson = re.sub(r'<a href="BML-001-[^"]+\.zip" download>offline package</a>', 'offline package', lesson)
    lesson = lesson.replace("Download the offline package, extract it and run", "Run")
    lesson = re.sub(r'<a href="BML-001-[^"]+\.zip" download>[^<]*</a>',
                    '<a href="examples.csv" download>Example scores (CSV) ↓</a>',lesson)
    page = page[:page.index('<meta name="theme-color"')] + """<meta name="robots" content="noindex">
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="lab.css">
<script defer src="dice.js"></script>
</head>
<body>
""" + lesson + "</main>\n</body>\n</html>\n"
    (out/"index.html").write_text(page,encoding="utf-8")
    for href in re.findall(r'(?:href|src)="(.*?)"',page)+re.findall(r'url\("(.*?)"\)',base):
        if not href.startswith(('https://','#')) and not (out/href).is_file():
            raise ValueError(f"Missing file in offline lesson {href}")
    if re.search(r'(?:src=|url\()"https?:',page+base):
        raise ValueError("An external asset would require a network request")


def build(out, pdf, test):
    (out/'assets/fonts').mkdir(parents=True)
    for name in ['manrope','source-serif']:
        for ext in ['.woff2','-OFL.txt']:
            item='assets/fonts/'+name+ext
            copyfile(SITE/item,out/item)
    copyfile(SITE/'assets/mask-example.png',out/'assets/mask-example.png')
    copyfile(SITE/'assets/equal_dice_example.py',out/'equal_dice_example.py')
    for item in ["explore_counts.py","verify.py","README.md","RIGHTS.md","WORKSHEET.md","SOLUTIONS.md"]:
        copyfile(SRC/item,out/item)
    for item in ["explore_counts.py","verify.py"]:
        subprocess.run([sys.executable,"-B",str(out/item)],check=True)
    if pdf:
        subprocess.run([sys.executable,"-B",str(HERE/"workbook.py"),str(out)],check=True)
    for file in ("dice.js",PDF,"BML-001.bib","LICENSE-MIT.txt"):
        copyfile(WEB/file,out/file)
    copyfile(WEB.parent/'lab.css',out/'lab.css')
    offline(out)
    if test:
        subprocess.run(["node",str(HERE/"check.cjs"),str(out)],check=True)
    manifest = "".join(hashlib.sha256(file.read_bytes()).hexdigest()+"  "+file.relative_to(out).as_posix()+"\n"
                       for file in sorted(out.rglob("*")) if file.is_file())
    (out/"SHA256SUMS").write_text(manifest,encoding="utf-8")
    copyfile(out/"distribution.csv",WEB/"distribution.csv")
    with zipfile.ZipFile(WEB/(ID+".zip"),"w") as archive:
        for path in sorted(out.rglob("*")):
            if path.is_file():
                entry=zipfile.ZipInfo(ID+"/"+path.relative_to(out).as_posix(), (2026,12,21,0,0,0))
                entry.external_attr=0o100644 << 16
                archive.writestr(entry,path.read_bytes(),compress_type=zipfile.ZIP_DEFLATED)
    print("Release written to",WEB)


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    parser.add_argument("--pdf", action="store_true", help="Regenerate PDF with ReportLab and FontTools")
    parser.add_argument("--test", action="store_true", help="Check JavaScript against the data with Node.js")
    args=parser.parse_args()
    with tempfile.TemporaryDirectory() as temp:
        build(Path(temp),args.pdf,args.test)
