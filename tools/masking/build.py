"""Build the BML-002 lesson, linked essay and standalone archive. Requires Node.js."""
import argparse
from pathlib import Path
import json
import re
import subprocess
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'zenodo'))
import registry

SITE = HERE.parents[1] / 'site'
BASE = 'https://bioimago.eu/'
LAB = SITE / 'methods-lab'
BML = LAB / 'bml-002'
ESSAY = SITE / 'perspectives/masking-and-fourier-correlation.html'
LESSON = BASE + 'methods-lab/bml-002/'
ARTICLE = BASE + ESSAY.relative_to(SITE).as_posix()
VERSION = '1.8.3'
ARCHIVE = 'BML-002-v' + VERSION + '.zip'
# None while the site serves the kit. An entry in zenodo/releases.json moves it to Zenodo.
RELEASE = registry.release('BML-002', VERSION)
LABEL = 'BML-002 · Image formation, context, and masking'
KEYWORDS = ['bioimage analysis', 'image formation', 'sampling', 'point spread function', 'contrast transfer function',
            'missing wedge', 'cryo-electron tomography', 'cryo-EM', 'median filter', 'intensity histogram',
            'masking', 'mathematical morphology', 'soft-edged mask', 'Fourier ring correlation',
            'Fourier shell correlation', 'hybrid images', 'validation', 'interactive lesson']
CHART = 'masking-fsc.png'
ALT = 'Simulated FSC under three masking conditions. At shell 6, FSC rises from @FSC_RAW@ unmasked to @FSC_HARD@ with a hard mask and falls to @FSC_SOFT@ with a soft mask.'
COVER = 'emd41230-sections.png'
ART = 'apoferritin.webp'
COVER_ALT = 'Central sections from apoferritin half-map 1, EMD-41230, with a spherical mask. BioImago analysis of data from Aiyer et al.'
SCRIPTS = '''<link rel="stylesheet" href="masking.css">
<script defer src="math.js"></script>
<script defer src="reference-fields.js"></script>
<script defer src="acquisition.js"></script>
<script defer src="lab.js"></script>'''


def data():
    code = """const m=require('./math.js');
    console.log(JSON.stringify(m.experiment(m.model,m.model,{dim:3,depth:6,sd:.08,seed:42})))"""
    return json.loads(subprocess.check_output(['node', '-e', code], cwd=BML, text=True))


def motivation(prefix, essay_url):
    return ((HERE / 'motivation.html').read_text(encoding='utf-8').strip()
            .replace('@LESSON@', prefix).replace('@ESSAY@', essay_url))


def overview():
    page = (LAB / 'index.html').read_text(encoding='utf-8')
    start, end = '<!-- BML-002 motivation -->', '<!-- /BML-002 motivation -->'
    note = motivation('bml-002/', '../' + ESSAY.relative_to(SITE).as_posix())
    page = page[:page.index(start)+len(start)] + '\n' + note + '\n' + page[page.index(end):]
    rows = registry.row(LABEL, RELEASE) if RELEASE else (
        f'<div class="download-row"><strong>{LABEL}</strong><a class="source-down" download '
        f'href="bml-002/{ARCHIVE}">Lab, essay and source (ZIP) ↓</a></div>')
    return registry.overview(page, 'BML-002', rows).encode()


def heading():
    return re.search('<h1>(.*?)</h1>', (HERE / 'lab.html').read_text(encoding='utf-8'))[1]


def summary():
    return re.search('<h1>.*?</h1>\n<p>(.*?)</p>', (HERE / 'lab.html').read_text(encoding='utf-8'), re.S)[1]


def control_values(text,values):
    for tag,key in [('RAW','raw'),('HARD','weighted'),('SOFT','soft')]:
        number = format(values[key][5]['value'],'.3f').replace('-', '−')
        text = text.replace('@FSC_'+tag+'@', number)
    return text


def lesson(offline):
    kit = ('<a href="README.txt">Offline edition · Read me</a>' if offline else
           registry.kit_link(RELEASE) if RELEASE else f'<a download href="{ARCHIVE}">Lab and source · ZIP ↓</a>')
    page = (HERE / 'lab.html').read_text(encoding='utf-8').replace('@VERSION@', VERSION)
    if RELEASE:
        # The header keeps the link. The closing note carries the citation of the archived release.
        page = page.replace('@KIT@', kit, 1).replace('@KIT@', registry.cite_html(heading(), RELEASE))
    return (page.replace('@MOTIVATION@', motivation('', '@ESSAY@'))
            .replace('@LAB@', BASE + 'methods-lab/' if offline else '../')
            .replace('@ESSAY@', 'essay.html' if offline else '../../' + ESSAY.relative_to(SITE).as_posix())
            .replace('@KIT@', kit))


def essay(offline, values):
    if [round(values[k][5]['value'], 3) for k in ('raw', 'weighted', 'soft')] != [-.015, .934, .171]:
        raise ValueError('Check the 16³ example against the article')
    page = control_values((HERE / 'essay.html').read_text(encoding='utf-8'), values)
    if offline:
        page = page.replace('href="../', 'href="' + BASE)
    page = page.replace('@ART@', '' if offline else '../assets/depth/')
    lab = 'index.html' if offline else '../methods-lab/bml-002/'
    return (page.replace('@ASSET@', '' if offline else lab).replace('@RUN@', lab+'#correlation')
            .replace('@INSPECT@', lab+'#inspection').replace('@START@',lab+'#context')
            .replace('@ALT@', control_values(ALT, values))
            .replace('@CHART@', CHART if offline else lab+CHART))


def render(main, is_lab, offline):
    if is_lab:
        main = control_values(main, data())
    title = re.search('<h1>(.*?)</h1>', main)[1]
    description = ('Which details survive sampling, blur and masking? Test hybrid images, cryo-ET reconstruction and Fourier correlation, then check for shortcuts in AI validation.'
                   if is_lab else 'Compare cryo-EM half-maps with JANAS. Inspect apoferritin map histograms, apply hard and soft masks and assess the change in Fourier shell correlation.')
    styles = SCRIPTS if is_lab else '<link rel="stylesheet" href="'+('' if offline else '../methods-lab/bml-002/')+'article.css">'
    if is_lab:
        styles += '\n<link rel="stylesheet" href="'+('' if offline else '../bml-001/')+'motivation.css">'
    if offline:
        return f'''<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} | BioImago</title>
<meta name="robots" content="noindex">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="journal.css">
{styles}
</head>
<body class="edition">
<header class="shell journal-bar"><strong>BioImago Methods Lab</strong><span>BML-002 · Offline edition</span></header>
{main}</body>
</html>
'''
    if is_lab:
        # Keep the source divider and its downloads in sync with the hybrid grids.
        main = re.sub(r'((?:src|href)="[\w-]+\.png)"', rf'\1?v={VERSION}"', main)
        styles = styles.replace('.css"', f'.css?v={VERSION}"').replace('.js"', f'.js?v={VERSION}"')
    # Reuse journal navigation and author metadata for both pages.
    src = LAB / 'image-classification/index.html' if is_lab else ESSAY.with_name('cryo-em-map-quality.html')
    template = src.read_text(encoding='utf-8')
    url = LESSON if is_lab else ARTICLE
    meta, crumbs = [json.loads(v) for v in re.findall(r'<script type="application/ld\+json">(.*?)</script>', template, re.S)]
    head = template.split('<script type="application/ld+json">')[0]
    head = head.replace(meta['name'], title).replace(meta['url'], url).replace(meta['description'], description)
    image = LESSON+COVER if is_lab else BASE+'assets/depth/apoferritin.jpg'
    alt = COVER_ALT if is_lab else 'AI-generated illustration. A translucent mask around a cutaway of the apoferritin cage.'
    head = re.sub(r'<meta property="og:image".*?<meta name="twitter:card"',
                  f'''<meta property="og:image" content="{image}">
<meta property="og:image:width" content="{1200 if is_lab else 1672}">
<meta property="og:image:height" content="{675 if is_lab else 941}">
<meta property="og:image:alt" content="{alt}">
<meta name="twitter:card"''', head, flags=re.S)
    meta.update({'@id':url+('#lesson' if is_lab else '#article'), 'name':title, 'url':url,
                 'image':image, 'description':description, 'datePublished':'2026-12-22',
                 'dateModified':'2026-12-29' if is_lab else '2026-12-24', 'license':'https://creativecommons.org/licenses/by/4.0/',
                 'citation':list(dict.fromkeys(re.findall(r'href="(https://(?:doi.org|pubmed.ncbi.nlm.nih.gov|pmc.ncbi.nlm.nih.gov|scikit-image.org)/[^"]+)"', main)))})
    if is_lab:
        meta['hasPart'].update(url=LESSON+ARCHIVE, license=LESSON+'LICENSE-MIT.txt', version=VERSION)
        meta.update(version=VERSION, teaches=['Sampling and image formation','Figure and ground','Ambiguous figures','Hybrid images and spatial frequencies','Limited-angle reconstruction','Intensity histograms','Median filtering','Contrast inversion','Spatial calibration','Masking','Mathematical morphology','Mask edge tapering','Missing wedge in electron tomography','Fourier correlation'])
        if RELEASE:
            registry.jsonld(meta, RELEASE, ARCHIVE)
    else:
        meta.update(headline=title, mainEntityOfPage=url)
        meta['citation'].extend(['https://www.ebi.ac.uk/emdb/EMD-41230', 'https://zenodo.org/records/21294706'])
    crumbs['itemListElement'][-1].update(item=url, name=title)
    for obj in [meta, crumbs]:
        head += '<script type="application/ld+json">'+json.dumps(obj, ensure_ascii=False, indent=2)+'</script>\n'
    head += template[template.index('<link rel="icon"'):template.index('journal.css">')+len('journal.css">')]+'\n'
    if styles:
        head += styles+'\n'
    return head+template[template.index('</head>'):template.index('<main ')]+main+template[template.index('<footer '):]


def archive(values, licence):
    css = (SITE/'styles.css').read_text(encoding='utf-8')
    files = {'index.html':render(lesson(True), True, True).encode(),
             'essay.html':render(essay(True, values), False, True).encode(),
             'styles.css':css[css.index(':root {'):].encode(), 'journal.css':(SITE/'journal.css').read_bytes(),
             'LICENSE-MIT.txt':licence, 'verify.cjs':(HERE/'verify.cjs').read_bytes(),
             'README.txt':(HERE/'README.txt').read_bytes()}
    prompts = (HERE/'stimuli/PROMPTS.md').read_text(encoding='utf-8')
    if RELEASE:
        notice = "AI assisted with drafting, coding and testing. BioImago's original text and"
        old = ('is available in the [version 1.6.0 archive]'
               '(https://bioimago.eu/methods-lab/bml-002/BML-002-v1.6.0.zip).')
        readme = files['README.txt'].decode('utf-8')
        if readme.count(notice) != 1 or prompts.count(old) != 1:
            raise ValueError('Check the release notes in README.txt and stimuli/PROMPTS.md')
        readme = readme.replace(notice, 'The opening picture of essay.html, apoferritin.webp, is an AI-generated\n'
                                'illustration made for BioImago.\n\n' + notice)
        files['README.txt'] = registry.readme(readme, RELEASE, heading()).encode()
        files['CITATION.cff'] = registry.cff(heading(), summary(), RELEASE, KEYWORDS, LESSON)
        # Every source image travels with the archived kit. Earlier ZIP files leave the site.
        files['stimuli/dog.png'] = (HERE/'stimuli/dog.png').read_bytes()
        prompts = prompts.replace(old, 'is included in this folder.')
    files['maps.py'] = (HERE/'maps.py').read_bytes()
    files[ART] = (SITE/'assets/depth'/ART).read_bytes()
    files['motivation.css'] = (LAB/'bml-001/motivation.css').read_bytes()
    files['sample-references.cjs'] = (HERE/'sample-references.cjs').read_bytes()
    files['portrait-registration.cjs'] = (HERE/'portrait-registration.cjs').read_bytes()
    for name in ['cat.png','dog-small.png']:
        files['stimuli/'+name] = (HERE/'stimuli'/name).read_bytes()
    files['stimuli/PROMPTS.md'] = prompts.encode()
    for name in ['math.js','reference-fields.js','rubin-vase-field.svg','duck-rabbit.png','einstein-1921.png','monroe-1954.png','cat-tabby.png','dog-labrador.png',
                 'acquisition.js','lab.js','masking.css','article.css','apply_mask.py',CHART,
                 COVER,'emd41230-profile.png','emd41230-histogram.png','emd41230-fsc.png',
                 'emd41230-histogram.csv','emd41230-fsc.csv','emd41230-radii.csv']:
        files[name] = (BML/name).read_bytes()
    return files


def build(check, kit):
    values = data()
    licence = (LAB/'bml-001/LICENSE-MIT.txt').read_bytes()
    files = archive(values, licence)
    if kit:
        if not RELEASE:
            raise SystemExit(f'No archived release of BML-002 v{VERSION} in {registry.REGISTER}')
        print(json.dumps(registry.write_kit(ARCHIVE, files, RELEASE)))
        return
    outputs = {LAB/'index.html':overview(), BML/'index.html':render(lesson(False), True, False).encode(),
               ESSAY:render(essay(False,values),False,False).encode(), BML/'LICENSE-MIT.txt':licence}
    if not RELEASE:
        outputs[BML/ARCHIVE] = registry.pack(ARCHIVE, files, '2026-12-29')
    for dest, content in outputs.items():
        if check:
            if not dest.exists() or dest.read_bytes()!=content:
                raise SystemExit('Out of date: '+str(dest))
        else:
            dest.write_bytes(content)
    if RELEASE:
        registry.clear(BML, 'BML-002-v*.zip', check)
    print('BML-002 lab, essay and licence '+('verified' if check else 'written')+
          (f' · kit v{VERSION} archived at {registry.doi_url(RELEASE)}' if RELEASE else ' · ZIP on the site'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--kit', action='store_true', help='write the kit of the archived release to dist/kits')
    args = parser.parse_args()
    build(args.check, args.kit)
