"""Generate BML-003, the companion review and a self-contained offline edition."""
import argparse
from io import BytesIO
from pathlib import Path
import json
import re
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / 'site'
BASE = 'https://bioimago.eu/'
LAB = SITE / 'methods-lab'
BML = LAB / 'bml-003'
SHARED = LAB / 'bml-002'
REVIEW = SITE / 'perspectives/masking-and-local-registration.html'
VERSION = '1.0.3'
ARCHIVE = 'BML-003-v' + VERSION
ASSETS = ['mask-displacement.png', 'fit-and-test.png']
ART = 'registration.webp'
SCRIPTS = ['hybrid.js', 'registration-inputs.js', 'registration.js', 'registration-ui.js', 'study.js', 'studio.js']
LAB_URL = BASE + 'methods-lab/bml-003/'
REVIEW_URL = BASE + REVIEW.relative_to(SITE).as_posix()
ALT = 'A synthetic peak moves three samples. Its mean inside the fixed mask falls from 0.679 to 0.213.'
DESCRIPTION = ('Align landmarks in hybrid portraits. Change a fitting mask and test registration on independent targets. Interactive image registration experiments with source code.',
               'How masks and local registration change conclusions in fMRI, PET/CT, biopsy, radiotherapy, microscopy and cryo-EM. Evidence, failure modes and validation checks.')


def read(name):
    return (HERE / name).read_text(encoding='utf-8').strip()


def body(article, offline):
    if article:
        content = read('review.html')
        links = content.split('<h2>In this review</h2>')[1].split('</aside>')[0]
        content = content.replace('@CONTENTS@', links)
        content = content.replace('@ART@', '' if offline else '../assets/depth/')
        if offline:
            content = content.replace('href="../', 'href="' + BASE)
        prefix = '' if offline else '../methods-lab/bml-003/'
        return (content.replace('@ASSET@', prefix).replace('@RUN@', 'index.html' if offline else prefix)
                .replace('@ARCHIVE@', ('README.txt' if offline else prefix + ARCHIVE + '.zip')))
    kit = ('<a href="README.txt">Offline edition · Read me</a>' if offline else
           f'<a download href="{ARCHIVE}.zip">Lab, review and source · ZIP ↓</a>')
    return (read('lesson.html').replace('@EDITOR@', read('editor.html')).replace('@LOCAL@', read('local.html'))
            .replace('@LAB@', BASE + 'methods-lab/' if offline else '../')
            .replace('@ESSAY@', 'review.html' if offline else '../../' + REVIEW.relative_to(SITE).as_posix())
            .replace('@KIT@', kit))


def render(article=False, offline=False):
    content = body(article, offline)
    title = re.search('<h1>(.*?)</h1>', content)[1]
    prefix = '' if offline else '../methods-lab/bml-002/' if article else '../bml-002/'
    review_css = 'review.css' if offline else '../methods-lab/bml-003/review.css'
    styles = [prefix + 'article.css', review_css] if article else [prefix + 'masking.css', 'registration.css']
    scripts = [] if article else [prefix + 'math.js'] + SCRIPTS
    tag = '' if offline else '?v=' + VERSION
    extra = ''.join(f'<link rel="stylesheet" href="{name}{tag}">\n' for name in styles)
    extra += ''.join(f'<script defer src="{name}{tag}"></script>\n' for name in scripts)
    if offline:
        return f'''<!doctype html>
<html lang="en-GB"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | BioImago</title>
<meta name="robots" content="noindex">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="journal.css">
{extra}</head><body class="edition">
<header class="shell journal-bar"><strong>BioImago Methods Lab</strong><span>BML-003 · Offline edition</span></header>
{content}
</body></html>
'''
    source = REVIEW.with_name('masking-and-fourier-correlation.html') if article else SHARED / 'index.html'
    template = source.read_text(encoding='utf-8')
    url = REVIEW_URL if article else LAB_URL
    data, crumbs = [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>', template, re.S)]
    head = template[:template.index('<meta property="og:image"')]
    head = head.replace(data['url'], url).replace(data['name'], title).replace(data['description'], DESCRIPTION[article])
    image = BASE+'assets/depth/registration.jpg' if article else LAB_URL + ASSETS[0]
    alt = 'AI-generated illustration. Blue and amber cortical outlines diverge away from a selected region.' if article else ALT
    head += f'''<meta property="og:image" content="{image}">
<meta property="og:image:width" content="{1672 if article else 1200}">
<meta property="og:image:height" content="{941 if article else 675}">
<meta property="og:image:alt" content="{alt}">
<meta name="twitter:card" content="summary_large_image">
'''
    refs = re.findall(r'href="(https://(?:doi.org|pubmed.ncbi.nlm.nih.gov|pmc.ncbi.nlm.nih.gov|www.nature.com|www.frontiersin.org|tc.copernicus.org|iopscience.iop.org)/[^"]+)"', content)
    data.update({'@id':url + ('#article' if article else '#lesson'), 'url':url, 'name':title,
                 'image':image, 'description':DESCRIPTION[article], 'citation':list(dict.fromkeys(refs)),
                 'dateModified':'2026-12-24', 'datePublished':'2026-12-22'})
    if article:
        data.update(headline=title, mainEntityOfPage=url)
    else:
        data['hasPart'].update(url=LAB_URL+ARCHIVE+'.zip', version=VERSION, license=LAB_URL+'LICENSE-MIT.txt')
        data.update(version=VERSION, teaches=['Image registration', 'Hybrid images', 'Cost function masking',
                                              'Landmark displacement', 'Target registration error'])
    crumbs['itemListElement'][-1].update(item=url, name=title)
    for obj in [data, crumbs]:
        head += '<script type="application/ld+json">'+json.dumps(obj, ensure_ascii=False, indent=2)+'</script>\n'
    head += template[template.index('<link rel="icon"'):template.index('journal.css">')+len('journal.css">')]+'\n'
    shell = template[template.index('</head>'):template.index('<main ')]
    return head+extra+shell+content+'\n'+template[template.index('<footer '):]


def archive(licence):
    css = (SITE/'styles.css').read_text(encoding='utf-8')
    files = {'index.html':render(offline=True).encode(), 'review.html':render(True, True).encode(),
             'styles.css':css[css.index(':root {'):].encode(), 'journal.css':(SITE/'journal.css').read_bytes(),
             'README.txt':(HERE/'README.txt').read_bytes(), 'LICENSE-MIT.txt':licence}
    for path in [SHARED/'math.js', SHARED/'masking.css', SHARED/'article.css', HERE/'figures.cjs', HERE/'verify.cjs']:
        files[path.name] = path.read_bytes()
    for name in SCRIPTS + ASSETS + ['registration.css', 'review.css']:
        files[name] = (BML/name).read_bytes()
    files[ART] = (SITE/'assets/depth'/ART).read_bytes()
    buffer = BytesIO()
    with ZipFile(buffer, 'w') as package:
        for name, blob in sorted(files.items()):
            info = ZipInfo(ARCHIVE+'/'+name, (2026,12,24,0,0,0))
            info.external_attr = 0o100644 << 16
            package.writestr(info, blob, compress_type=ZIP_DEFLATED, compresslevel=9)
    return buffer.getvalue()


def build(check):
    licence = (SHARED/'LICENSE-MIT.txt').read_bytes()
    outputs = {BML/'index.html':render().encode(), REVIEW:render(True).encode(),
               BML/'LICENSE-MIT.txt':licence, BML/(ARCHIVE+'.zip'):archive(licence)}
    for dest, blob in outputs.items():
        if check:
            if not dest.is_file() or dest.read_bytes()!=blob:
                raise SystemExit('Out of date: '+str(dest))
        else:
            dest.write_bytes(blob)
    print('BML-003 · lesson, critical review, code and archive '+('verified' if check else 'written'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    build(parser.parse_args().check)
