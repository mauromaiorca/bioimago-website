"""Generate BML-003, the companion review and a self-contained offline edition."""
import argparse
from pathlib import Path
import json
import re
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'zenodo'))
import registry

SITE = HERE.parents[1] / 'site'
BASE = 'https://bioimago.eu/'
LAB = SITE / 'methods-lab'
BML = LAB / 'bml-003'
SHARED = LAB / 'bml-002'
REVIEW = SITE / 'perspectives/masking-and-local-registration.html'
# The release this build refers to. None while the site serves the kit; then 1.2.1 is its last version.
RELEASE = registry.target('BML-003', kit=bool({'--kit','--digest'} & set(sys.argv)))
VERSION = RELEASE['version'] if RELEASE else '1.2.1'
# The sentence on AI tools comes from the record files. The review states the editor's part itself.
AI = registry.ai_statement('BML-003')
ARCHIVE = 'BML-003-v' + VERSION
LABEL = 'BML-003 · Image registration'
ASSETS = ['mask-displacement.png', 'fit-and-test.png']
ART = 'registration.webp'
MRI = ['mri/data.js','mri/model.js','mri/viewer.js']
MRI_FILES = ['mri/mri.css','mri/landmarks.csv','mri/distances.csv','mri/SOURCES.txt',
             'mri/LICENCE-FSL.txt','mri/LICENCE-MNI.txt','mri/NOTICE-6.txt','mri/NOTICE-09.txt']
MRI_FILES.extend(f'mri/{key}-{plane}.png' for key in ('6','09') for plane in ('coronal','axial','sagittal'))
SCRIPTS = ['hybrid.js', 'registration-inputs.js', 'registration.js', 'registration-ui.js', 'study.js'] + MRI + ['studio.js']
LAB_URL = BASE + 'methods-lab/bml-003/'
REVIEW_URL = BASE + REVIEW.relative_to(SITE).as_posix()
ALT = 'A synthetic peak moves three samples. Its mean inside the fixed mask falls from 0.679 to 0.213.'
DESCRIPTION = ('Test image registration on independent targets. Compare four people’s marks of the same landmark on brain MRI and see how their choices affect training labels.',
               'How masks and local registration change conclusions in fMRI, PET/CT, biopsy, radiotherapy, microscopy and cryo-EM. Evidence, failure modes and validation checks.')


def read(name):
    return (HERE / name).read_text(encoding='utf-8').strip()


def overview():
    rows = registry.row(LABEL, RELEASE) if RELEASE else (
        f'<div class="download-row"><strong>{LABEL}</strong><a class="source-down" download '
        f'href="bml-003/{ARCHIVE}.zip">Lab, review and source (ZIP) ↓</a></div>')
    return registry.overview((LAB / 'index.html').read_text(encoding='utf-8'), 'BML-003', rows).encode()


def body(article, offline):
    if article:
        content = read('review.html').replace('@AI@', registry.ai_use('BML-003'))
        links = content.split('<h2>In this review</h2>')[1].split('</aside>')[0]
        content = content.replace('@CONTENTS@', links)
        content = content.replace('@ART@', '' if offline else '../assets/depth/')
        if offline:
            content = content.replace('href="../', 'href="' + BASE)
        prefix = '' if offline else '../methods-lab/bml-003/'
        target = ('README.txt' if offline else registry.doi_url(RELEASE) if RELEASE else
                  prefix + ARCHIVE + '.zip')
        return (content.replace('@ASSET@', prefix).replace('@RUN@', 'index.html' if offline else prefix)
                .replace('@ARCHIVE@', target))
    kit = ('<a href="README.txt">Offline edition · Read me</a>' if offline else
           registry.kit_link(RELEASE) if RELEASE else
           f'<a download href="{ARCHIVE}.zip">Lab, review and source · ZIP ↓</a>')
    page = read('lesson.html').replace('@VERSION@', VERSION).replace('@AI@', AI)
    page = page.replace('@MRI@', read('mri.html').replace('@MRIKIT@', kit))
    if RELEASE:
        # The closing line keeps the link and gains the citation of the archived release.
        page = page.replace('@KIT@', kit, 1).replace('@KIT@', kit + '</p>' + registry.cite_html(RELEASE)[:-4])
    return (page.replace('@EDITOR@', read('editor.html')).replace('@LOCAL@', read('local.html'))
            .replace('@LAB@', BASE + 'methods-lab/' if offline else '../')
            .replace('@ESSAY@', 'review.html' if offline else '../../' + REVIEW.relative_to(SITE).as_posix())
            .replace('@KIT@', kit))


def render(article=False, offline=False):
    content = body(article, offline)
    title = re.search('<h1>(.*?)</h1>', content)[1]
    prefix = '' if offline else '../methods-lab/bml-002/' if article else '../bml-002/'
    review_css = 'review.css' if offline else '../methods-lab/bml-003/review.css'
    styles = [prefix + 'article.css', review_css] if article else [prefix + 'masking.css', 'registration.css', 'mri/mri.css']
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
    # The template is a page of BML-002. Its archive identifiers do not belong here.
    for name in ('identifier', 'sameAs'):
        data.pop(name, None)
    if isinstance(data.get('hasPart'), dict):
        data['hasPart'].pop('identifier', None)
    data.update({'@id':url + ('#article' if article else '#lesson'), 'url':url, 'name':title,
                 'image':image, 'description':DESCRIPTION[article], 'citation':registry.cited(refs),
                 'dateModified':'2026-12-31', 'datePublished':'2026-12-22'})
    if article:
        data.update(headline=title, mainEntityOfPage=url)
    else:
        data['hasPart'].update(url=LAB_URL+ARCHIVE+'.zip', version=VERSION, license=LAB_URL+'LICENSE-MIT.txt')
        data['hasPart']['programmingLanguage'] = ['JavaScript', 'Python']
        data.update(usageInfo=LAB_URL+'#mri-sources', version=VERSION, teaches=['Image registration', 'Hybrid images', 'Cost function masking',
                                              'Landmark displacement', 'Target registration error',
                                              'Brain MRI', 'Inter-rater variability', 'Training labels'])
        if RELEASE:
            registry.jsonld(data, RELEASE, ARCHIVE + '.zip')
    crumbs['itemListElement'][-1].update(item=url, name=title)
    for obj in [data, crumbs]:
        head += '<script type="application/ld+json">'+json.dumps(obj, ensure_ascii=False, indent=2)+'</script>\n'
    head += template[template.index('<link rel="icon"'):template.index('journal.css">')+len('journal.css">')]+'\n'
    shell = template[template.index('</head>'):template.index('<main ')]
    return head+extra+shell+content+'\n'+template[template.index('<footer '):]


def archive(licence):
    css = (SITE/'styles.css').read_text(encoding='utf-8')
    readme = (HERE/'README.txt').read_text(encoding='utf-8')
    if readme.count('\n@AI@\n') != 1:
        raise ValueError('README.txt needs one line that holds @AI@')
    files = {'index.html':render(offline=True).encode(), 'review.html':render(True, True).encode(),
             'styles.css':css[css.index(':root {'):].encode(), 'journal.css':(SITE/'journal.css').read_bytes(),
             'README.txt':readme.replace('@AI@', registry.wrapped(AI)).encode(), 'LICENSE-MIT.txt':licence}
    for path in [SHARED/'math.js', SHARED/'masking.css', SHARED/'article.css', HERE/'figures.cjs', HERE/'verify.cjs']:
        files[path.name] = path.read_bytes()
    for name in SCRIPTS + ASSETS + MRI_FILES + ['registration.css', 'review.css']:
        files[name] = (BML/name).read_bytes()
    for name in ['mri/prepare.py','mri/inputs.json']:
        files[name] = (HERE / name).read_bytes()
    files[ART] = (SITE/'assets/depth'/ART).read_bytes()
    if RELEASE:
        readme = files['README.txt'].decode('utf-8')
        source = 'registration parameters are in the BML-002 v1.8.1 archive.'
        prompts = 'generation for BioImago. The original prompts are included in BML-002.\n'
        if readme.count(source) != 1 or readme.count(prompts) != 1:
            raise ValueError('Check the release notes in README.txt')
        # The DOI of BML-002 known when this release was started, kept in the register.
        shared = (RELEASE.get('companions') or {}).get('BML-002')
        where = 'registration parameters are in the BML-002 kit.'
        if shared:
            where += '\n' + registry.DOI + shared
        readme = readme.replace(source, where).replace(
            prompts, prompts + 'The opening picture of review.html, registration.webp, is an AI-generated\n'
            'illustration made for BioImago.\n')
        files['README.txt'] = registry.readme(readme, RELEASE).encode()
        files['CITATION.cff'] = registry.cff(RELEASE, LAB_URL)
    return files


def build(check, kit, digest=False):
    licence = (SHARED/'LICENSE-MIT.txt').read_bytes()
    files = archive(licence)
    if RELEASE:
        files['SHA256SUMS'] = registry.sums(files)
    if kit or digest:
        if not RELEASE:
            raise SystemExit(f'BML-003 has no published release in {registry.REGISTER}')
        print(json.dumps(registry.write_kit(ARCHIVE + '.zip', files, RELEASE) if kit
                         else registry.facts(ARCHIVE + '.zip', files, RELEASE)))
        return
    outputs = {LAB/'index.html':overview(), BML/'index.html':render().encode(), REVIEW:render(True).encode(),
               BML/'LICENSE-MIT.txt':licence}
    if not RELEASE:
        outputs[BML/(ARCHIVE+'.zip')] = registry.pack(ARCHIVE + '.zip', files, '2026-12-31')
    for dest, blob in outputs.items():
        if check:
            if not dest.is_file() or dest.read_bytes()!=blob:
                raise SystemExit('Out of date: '+str(dest))
        else:
            dest.write_bytes(blob)
    if RELEASE:
        registry.clear(BML, 'BML-003-v*.zip', check)
    print('BML-003 · lesson, critical review and code '+('verified' if check else 'written')+
          (f' · kit v{VERSION} archived at {registry.doi_url(RELEASE)}' if RELEASE else ' · ZIP on the site'))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--kit', action='store_true', help='write the kit of the draft or latest release to dist/kits')
    parser.add_argument('--digest', action='store_true', help='print the content checksum of the kit as the sources stand')
    args = parser.parse_args()
    build(args.check, args.kit, args.digest)
