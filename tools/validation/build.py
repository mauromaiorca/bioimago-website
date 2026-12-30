"""Generate the three BML-001 routes and the self-contained teaching archive."""
import argparse
import hashlib
import json
import re
import sys
import zipfile
from html import escape as e
from itertools import groupby
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'zenodo'))
import registry
from cases import cases, categories, pitfalls
from catalogue import games
from scenes import scene

ROOT=Path(__file__).resolve().parents[2]
SITE=ROOT/'site'
WEB=SITE/'methods-lab/bml-001'
DOMAIN='https://bioimago.eu/'
BASE=DOMAIN+'methods-lab/bml-001/'
# The release this build refers to. None while the site serves the kit; then 2.2.6 is its last version.
RELEASE=registry.target('BML-001',kit=bool({'--kit','--digest'} & set(sys.argv)))
VERSION=RELEASE['version'] if RELEASE else '2.2.6'
ZIP=f'BML-001-v{VERSION}.zip'
BIB=f'BML-001-v{VERSION}.bib'
OFFLINE={'games':'','cases':'cases/','pitfalls':'pitfalls/'}
LEGACY='BML-001-v1.0.0.zip'
# The first edition is a build input. Its copy outside site/ stays when the ZIP files leave the site.
FIRST=ROOT/'methods-lab/BML-001/legacy'/LEGACY
LABEL='BML-001 · Choosing validation metrics'
TEMPLATE=(WEB/'equal-dice/index.html').read_text(encoding='utf-8')
# The sentence on AI tools comes from the record files. FIRST_AI is the one the first edition carried.
AI=registry.ai_statement('BML-001')
FIRST_AI=b'OpenAI ChatGPT and Codex assisted with the examples, text, programming and computational checks.'
REFERENCE='https://doi.org/10.1038/s41592-023-02151-z'
PITFALLS='https://doi.org/10.1038/s41592-023-02150-0'
MOTIVATION=Path(__file__).with_name('motivation.html').read_text(encoding='utf-8').strip()
CITATIONS=list(dict.fromkeys([REFERENCE,PITFALLS]+re.findall(r'href="(https://[^"]+)"',MOTIVATION)))
PAGES={
    'games':('metrics/','Learn metrics interactively','Learn metrics interactively',
        'Learn image analysis metrics interactively',
        'Edit masks, rankings and probabilities to compare accuracy, sensitivity, specificity, precision, Dice, IoU, Hausdorff distance, panoptic quality and more.',
        'Edit a prediction and compare two measures on the same data. Explore 30 metrics for masks, objects, rankings and probabilities.'),
    'cases':('','Ten research cases','Ten research cases',
        'Choosing image analysis validation metrics',
        'Choose a task, output and validation metric for classification, detection or segmentation in ten interactive cases spanning microscopy, MRI, CT and OCT.',
        'Which metric fits the question? Choose what to predict, how to produce it and how to measure success across four image analysis tasks.'),
    'pitfalls':('pitfalls/','Validation pitfalls','Validation pitfalls',
        'Validation pitfalls in bioimage analysis',
        'Test five validation pitfalls around task definition, small structures, prevalence, patient-level aggregation and segmentation thresholds.',
        'Test different objectives on the same data. Changing the unit of analysis or the cost of an error can change which model you would choose.')
}
LEGEND='''<div class="mx-key" id="key"><span><i class="mx-pixel hit"></i>TP · hit</span><span><i class="mx-pixel miss"></i>FN · miss</span><span><i class="mx-pixel extra"></i>FP · extra</span><span><i class="mx-pixel none"></i>TN · background</span></div>'''


def encoded(obj):
    return json.dumps(obj,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')


def link(key, label):
    return f'<a data-jump="{key}" href="#{key}">{e(label)} →</a>'


def metadata(mode,up):
    path,tab,heading,title,desc,intro=PAGES[mode]
    url=BASE+path
    name=title+' | BioImago Lab'
    tags=re.findall(r'<script type="application/ld\+json">(.*?)</script>',TEMPLATE,re.S)
    meta,crumbs=map(json.loads,tags)
    for k in ('encoding','timeRequired','teaches'):
        meta.pop(k)
    meta.update({'@id':url+'#lesson','url':url,'name':title,'description':desc,'version':VERSION,
                 'dateModified':'2026-12-30','datePublished':'2026-12-22','citation':CITATIONS,
                 'learningResourceType':'Interactive exercise','teaches':intro})
    meta['hasPart']['url']=BASE+ZIP
    if RELEASE:
        registry.jsonld(meta,RELEASE,ZIP)
    crumbs['itemListElement'].pop()
    if path:
        crumbs['itemListElement'].append({'@type':'ListItem','position':4,'name':tab,'item':url})
    if mode=='cases':
        meta['datePublished']='2026-12-21'
    head=TEMPLATE.split('<script type="application/ld+json">')[0]
    head=head.replace(BASE+'equal-dice/',url).replace(re.search('<title>(.*?)</title>',head)[1],e(name))
    head=head.replace(re.search('name="description" content="(.*?)"',head)[1],e(desc))
    return head+''.join(f'<script type="application/ld+json">{encoded(t)}</script>\n' for t in (meta,crumbs))+f'<link rel="icon" type="image/png" href="{up}assets/favicon.png">'


def controls(mode,items):
    n=sum(len(item['aims']) for item in items) if mode=='pitfalls' else len(items)
    label,unit={'cases':('Case','cases complete'),'games':('Metric','solved'),
                'pitfalls':('Experiment','endpoints solved')}[mode]
    if mode=='games':
        status=f'<span id="progress" role="status" hidden>0 of {n} {unit}</span><button id="mode-switch" type="button">Try a challenge</button>'
    else:
        status=f'<span id="progress" role="status">0 of {n} {unit}</span>'
    options=''
    for group,rows in groupby(items,key=lambda r:r.get('group')):
        if group:options+=f'<optgroup label="{e(group)}">'
        for r in rows:
            text=r.get('name') or r['modality']+' · '+r['title']
            options+=f'<option value="{r["id"]}">{e(text)}</option>'
        if group:options+='</optgroup>'
    anchors=''.join(f'<i id="{r["id"]}"></i>' for r in items)
    return f'''<div class="mx-anchors" aria-hidden="true">{anchors}</div>
<p id="requires-scripts">Enable JavaScript for the interactive examples. The notes and worked examples below are also available without it.</p>
<section class="mx-player" id="player" aria-label="{label} controls and results" data-mode="{mode}" hidden>
<div class="mx-bar"><label for="activity">{label}</label><select id="activity">{options}</select>
<div class="mx-page"><button id="back" aria-label="Previous {label.lower()}">←</button><span id="position"></span><button id="ahead" aria-label="Next {label.lower()}">→</button></div>
{status}</div>'''


def case_page(paths,lab):
    body='''<div class="mx-case">
<article class="mx-brief"><div id="modality" class="eyebrow"></div><h2 id="case-title"></h2>
<figure><div id="illustration"></div><figcaption>BioImago · synthetic schematic</figcaption></figure>
<p id="brief"></p></article>
<div class="mx-answer"><div id="question"></div><button id="again" class="mx-quiet">Restart case</button></div></div></section>'''
    body+=''.join(scene(c['id']) for c in cases)
    body+='''<section class="mx-notes"><div class="eyebrow">Choosing the task</div><h2>What is one observation?</h2>
<p>A single field can support four different questions. Is a cell present? Where are the cells? What fraction of the field do they occupy? How large is each cell? Each question needs a different reference annotation.</p>
<div class="mx-four">'''
    for (name,definition),annotation in zip(categories,('Image label','Point or box per object','Foreground mask','Labelled instances')):
        body+=f'<div><h3>{name}</h3><p>{definition}</p><strong>{annotation}</strong></div>'
    body+='''</div><h3>How to go from intensities to a mask</h3>
<p>For a foreground area, threshold the intensity or a class probability on the tissue region. For touching objects, a single foreground label will merge neighbours. Separate them with markers and a watershed, then check whether each label corresponds to one reference object. A centre detector may be sufficient for localisation alone.</p>'''
    body+=f'''<h3>Where errors enter a study</h3>
<p>Counting foci with a pixel score can answer the wrong question. Measuring small structures by overlap alone can exaggerate a slight boundary shift. Averaging over every field can give one specimen most of the weight. These are separate choices about the task, the metric and its application.</p>
<div class="mx-actions"><a href="{paths['pitfalls']}">Test those three choices →</a><a href="{lab}image-segmentation/">Segment an image →</a>
<a href="{paths['pitfalls']}#threshold">Choose a threshold →</a><a href="{paths['games']}#detect">Test object matching →</a></div></section>
<section class="mx-notes" id="case-index"><div class="eyebrow">Case index</div><h2>Ten research questions</h2>
<p>Each case has one best-supported plan among the options for the stated endpoint. Other designs can be defensible under different assumptions. Expand a case for the worked solution.</p><div class="mx-directory">'''
    for c in cases:
        body+=f'''<details><summary><span>{e(c['modality'])}</span>{e(c['title'])}</summary>
<p>{e(c['question'])}</p><p><b>{categories[c['category']][0]}.</b> {e(c['why'])}</p>
<p>{e(c['outputs'][0][0])} {e(c['outputs'][0][1])}</p>
<p><b>{e(c['metrics'][0][0])}.</b> {e(c['metrics'][0][1])} {e(c['closer'])}</p>
{link(c['id'],'Play this case')}</details>'''
    return body+'</div></section>',dict(cases=cases,categories=categories,metricURL=paths['games'])


def metric_page(paths,lab):
    body=f'''<div class="mx-game"><div class="mx-work">
<div id="mask-game">
<div id="example-wrap" class="mx-example"><label for="example">Example</label>
<select id="example"><option value="suggested">Suggested for this metric</option>
<option value="rare">One rare positive</option><option value="mixed">Missed and extra pixels</option>
<option value="bridge">Two objects joined by a bridge</option><option value="shift">One-pixel shift</option>
<option value="outliers">Two distant outliers</option></select></div>
<div class="mx-pair"><figure><figcaption>Reference <span id="ref-count"></span></figcaption><div id="reference" role="img" class="mx-grid"></div></figure>
<figure><figcaption>Edit prediction <span id="area-text"></span></figcaption><div id="prediction" role="group" aria-label="Editable predicted pixels" aria-describedby="editing" class="mx-grid"></div></figure></div>
{LEGEND}
<p class="mx-sub" id="editing">Toggle a pixel in the prediction, or use the arrow keys and Space. The reference stays fixed as you edit.</p>
<div class="mx-matrix"><table><caption>Pixel confusion matrix</caption><thead><tr><th scope="col">Reference</th><th scope="col">Predicted +</th><th scope="col">Predicted −</th></tr></thead>
<tbody><tr><th scope="row">Positive</th><td class="hit">TP <b id="mx-tp"></b></td><td class="miss">FN <b id="mx-fn"></b></td></tr>
<tr><th scope="row">Negative</th><td class="extra">FP <b id="mx-fp"></b></td><td class="none">TN <b id="mx-tn"></b></td></tr></tbody></table>
<div><button id="clear">Clear mask</button><button id="match">Copy reference</button></div></div></div>
<div id="score-game" hidden><h3>Image scores</h3><p>Each image has a fixed label. Adjust the estimated probability of a positive label from 0.01 to 0.99.</p>
<div id="sliders"></div><h3>Highest score first</h3><div id="order"></div><p class="mx-sub">Tied scores count together. A change to a probability can leave the entire ranking intact.</p></div>
<div id="candidate-game" hidden><h3>Four scans, five targets</h3><p class="mx-sub">Scans 1–3 contain A and B, C and D, and E respectively. Scan 4 is negative. The first accepted candidate per target earns a hit. A dash marks an unmatched location.</p>
<label class="mx-range"><span>Confidence threshold</span><b id="cut-value"></b><input type="range" min="0" max="100" step="1" id="cutoff"></label>
<table><thead><tr><th>Scan</th><th>Target</th><th>Score</th><th>Decision</th></tr></thead><tbody id="calls"></tbody></table></div><figure id="plot" hidden></figure></div>
<div class="mx-challenge"><div class="eyebrow" id="metric-family"></div><h2 id="metric-title"></h2>
<p id="meaning"></p><p id="formula" class="mx-formula"></p>
<div id="target" hidden><p id="goal"></p><p id="limit" class="mx-sub"></p></div>
<div class="mx-numbers"><div><strong id="value"></strong><p id="detail"></p></div>
<div id="live-comparison"><label for="compare">Compare with</label><select id="compare"></select>
<strong id="compare-value"></strong><p id="compare-formula"></p></div><dl id="comparison" hidden></dl></div>
<div class="mx-actions"><button class="mx-primary" id="test" hidden>Check answer</button><button class="mx-primary" id="next-challenge" hidden>Next metric →</button><button id="undo">Undo</button><button id="reset">Reset</button></div>
<p id="notice" role="status" hidden></p><span id="spoken" class="mx-sr" aria-live="polite"></span>
<details id="hint" hidden><summary>Show a hint</summary><p id="tip"></p></details>
<p><strong>When to use it</strong> <span id="use"></span></p><p><strong>Watch for</strong> <span id="pitfall"></span></p>
<a id="dice-link" href="{paths['legacy']}">Equal Dice, different object counts →</a></div></div></section>
<section class="mx-notes"><div class="eyebrow">Reading the numbers</div><h2>What enters the calculation?</h2>
<p>Define the positive class and the unit first. The confusion matrix counts pixels. Select a different example or change the comparison metric to investigate the same prediction from another angle. On a field with one positive pixel out of 100, a completely blank prediction gets 99 decisions right and misses the only target. Accuracy is 0.99, sensitivity is zero and precision has no denominator.</p>
<div class="mx-four"><div><h3>TP · true positive</h3><p>A reference positive correctly identified.</p></div><div><h3>FN · false negative</h3><p>A reference positive missed by the prediction.</p></div><div><h3>FP · false positive</h3><p>A negative unit incorrectly called positive.</p></div><div><h3>TN · true negative</h3><p>A reference negative correctly rejected.</p></div></div>
<p>Sensitivity and recall name the same rate for a given positive class. Precision asks the reverse question, starting with positive predictions. Dice is a familiar foreground overlap score in semantic segmentation, equivalent to binary F1 for the same units. The same four pixel counts can conceal a shifted boundary or a pair of merged cells.</p>
<div class="mx-actions"><a href="{paths['pitfalls']}#category">Compare pixels with objects →</a><a href="{paths['pitfalls']}#prevalence">Change prevalence →</a><a href="{paths['legacy']}">Try the original six masks →</a></div></section>
<section class="mx-notes" id="directory"><div class="eyebrow">Metric reference</div><h2>Which quantity matters?</h2>
<p>This teaching selection covers hard decisions, geometry, objects, rankings and probabilities. Several entries are mathematically related. Choose a metric to explore its formula and behaviour. For a guided exercise, select <b>Try a challenge</b>.</p>'''
    for group,rows in groupby(games,key=lambda r:r['group']):
        body+=f'<div class="mx-family"><h3>{e(group)}</h3><div class="mx-directory">'
        for g in rows:
            body+=f'''<details><summary>{e(g['name'])}</summary><p class="mx-formula">{e(g['formula'])}</p>
<p>{e(g['meaning'])}</p><p><b>Use</b> · {e(g['use'])}</p><p><b>Pitfall</b> · {e(g['pitfall'])}</p>
{link(g['id'],'Try this metric')}</details>'''
        body+='</div></div>'
    body+='''</section><section class="mx-notes"><h2>Implementation notes</h2>
<p><b>Grids and precision.</b> Each mask has 100 square pixels. Optional challenges use unrounded values and count edits relative to the starting prediction. A zero denominator displays as undefined, including the zero false-positive rate case for LR+ where the extended ratio can be infinite. Empty contours have no distance here. Define how you will report empty cases in a study.</p>
<p><b>Surface measures.</b> Sample the midpoint of each exposed unit edge, including the outer frame. Compute the nearest Euclidean distance in pixels in both directions. HD takes the maximum. HD95 takes the larger of the two nearest-rank 95th percentiles. ASSD pools both distance lists. Surface Dice counts samples at distance ≤ 1 px across both lists. Physical voxel spacing and surface weighting matter in real volumes.</p>
<p><b>Instances.</b> Each four-connected component supplies one label. Object F1 uses a maximum-cardinality one-to-one pairing of centroids within one pixel. Single-class panoptic quality uses strict IoU &gt; 0.5. The confusion matrix always describes pixels. For free-response detection the set of possible background locations has no natural negative count.</p>
<p><b>Scores.</b> ROC AUC gives a tied pair half credit. Average precision groups tied scores and uses increments of recall without interpolation. Brier and natural-log loss use eight binary outcomes. A change in the ordering need not improve probability calibration.</p></section>'''
    return body,dict(games=games)


def pitfalls_page(paths,lab):
    body=f'''<div class="mx-pit"><div class="mx-work"><h2 id="pit-title"></h2><p id="pit-brief"></p>
<div id="pit-content"></div>{LEGEND}</div>
<div class="mx-answer"><label class="eyebrow" for="aim">Study objective</label><select id="aim"></select>
<label class="mx-range" id="param-wrap"><span id="param-label"></span><b id="param-value"></b><input type="range" id="parameter" step="1"></label>
<h3 id="decision"></h3><div id="quiz" class="mx-options"></div><p id="pit-note" role="status" hidden></p>
<div class="mx-actions"><button class="mx-primary" id="pit-next" hidden>Next experiment →</button><button class="mx-quiet" id="again">Restart experiment</button></div></div></div></section>
<section class="mx-notes" id="pit-index"><div class="eyebrow">Three sources of error</div><h2>Where can a comparison go wrong?</h2>
<p>A score can be computed correctly and still answer the wrong question. Repeat each experiment, changing the intended use before you choose again.</p>
<div class="mx-directory">'''
    notes=[
        'Four foci each contribute one detection opportunity. Perfectly tracing the largest yields 49 of 52 reference pixels but just one of four hits. A centre detector and a pixel labeller can rank the same outputs in opposite orders.',
        'A shift of one pixel removes a third of the width of a 3 × 3 square and an eighth of an 8 × 8 square. The same displacement has different overlap costs. If a boundary tolerance is meaningful, justify it independently in physical units.',
        'At 1% prevalence the detector flags 90 of 100 positive fields and 495 of 9,900 negatives. Its 95% specificity coexists with a precision of just 90/585, about 15.4%. At 20% prevalence, precision rises to 1,800/2,200, or 81.8%, with both class-conditional rates fixed.',
        'With 12 fields from P1, averaging 14 fields gives A 0.876 and B 0.791. Weighting each patient equally gives A 0.640 and B 0.760. Report which population is being averaged and keep each patient together when resampling.',
        'On this development image a threshold of 45 recovers seven positives with four extras. At 68 it recovers four with one extra. Predefine the operating constraint and assess the frozen procedure on independent data.'
    ]
    for item,note in zip(pitfalls,notes):
        body+=f'<details><summary>{e(item["name"])}</summary><p>{e(item["description"])}</p><p>{note}</p>{link(item["id"],"Compare objectives")}</details>'
    body+=f'''</div></section><section class="mx-notes"><h2>Before comparing models</h2>
<p><b>Define the target.</b> Decide whether a missed object, a misplaced boundary or a biased area estimate would change the scientific conclusion. State the annotation unit, agreement tolerance and treatment of ambiguous regions.</p>
<p><b>Write down the protocol.</b> Fix the matching rule, score threshold, empty-case policy and averaging unit before evaluation. Report the number of independent observations. Quantify uncertainty at that level and check results across sizes and acquisition settings.</p>
<div class="mx-actions"><a href="{lab}validation-worksheet/">Plan a validation study →</a><a href="{paths['games']}#nsd">Explore a surface tolerance →</a></div></section>'''
    return body,pitfalls


def endmatter(paths,offline):
    file=paths['root']
    companion = '' if offline else f'<p><a href="{file}../bml-002/#mask">BML-002 · Draw a mask and test its effect on Fourier correlation →</a></p>'
    downloads=('The extracted folder includes the code, the synthetic examples and the original experiment. See README.md for verification instructions.' if offline else
               registry.kit_link(RELEASE,'mx-primary') if RELEASE else
               f'<a class="mx-primary" download href="{file+ZIP}">Download BML-001 v{VERSION} · ZIP ↓</a>')
    cite=(registry.cite_html(RELEASE) if RELEASE else
          f'<p id="cite">Mauro Maiorca (curator). <cite>Choosing image analysis validation metrics</cite>. BioImago Methods Lab, BML-001, version {VERSION} (2026). <a href="{file}{BIB}" download>BibTeX</a>.</p>')
    return f'''<section class="mx-notes mx-source" id="downloads"><div><div class="eyebrow"><span class="brand-case">BioImago Methods Lab</span> · BML-001</div>
<h2>Use the lab offline</h2><p>Explore 30 metrics, work through ten research cases and investigate five validation pitfalls in your browser. Extract the archive and open <code>index.html</code>. Progress lasts until you leave the page. A verification script and worked solutions are included.</p>{downloads}
<p><a id="original" href="{paths['legacy']}">Original experiment · Equal Dice, different object counts →</a></p>{companion}
{cite}
<p>BioImago text, diagrams and synthetic data are available under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The <a href="{file}LICENSE-MIT.txt">MIT licence</a> covers the code. {e(AI)} The cases are fictional teaching examples.</p></div>
<div><div class="eyebrow">External literature and implementations</div><h2>Further reading</h2>
<p>Maier-Hein L, Reinke A, Godau P et al. <a href="{REFERENCE}">Metrics reloaded: recommendations for image analysis validation</a>. <em>Nature Methods</em> 21, 195–212 (2024). <a href="https://www.nature.com/articles/s41592-023-02151-z/figures/1">Figure 1</a> motivates the distinction between four problem categories.</p>
<p>Reinke A, Tizabi MD, Baumgartner M et al. <a href="{PITFALLS}">Understanding metric-related pitfalls in image analysis validation</a>. <em>Nature Methods</em> 21, 182–194 (2024).</p>
<p>Compare the <a href="https://metrics-reloaded.dkfz.de/metric-library">Metrics Reloaded metric library</a>, <a href="https://scikit-learn.org/stable/modules/model_evaluation.html">scikit-learn evaluation guide</a>, <a href="https://github.com/google-deepmind/surface-distance">DeepMind surface distance code</a> and the <a href="https://openaccess.thecvf.com/content_CVPR_2019/papers/Kirillov_Panoptic_Segmentation_CVPR_2019_paper.pdf">panoptic segmentation paper</a>.</p>
<p>BioImago designed the problems, thresholds and scoring conventions for these exercises. The papers provide the scientific context. This is an independent teaching resource.</p></div></section>'''


def page(mode,offline=False):
    path,tab,heading,title,desc,intro=PAGES[mode]
    if offline:path=OFFLINE[mode]
    root='../' if path else ''
    up=root+'../../'
    lab=DOMAIN+'methods-lab/' if offline else root+'../'
    ext='index.html' if offline else ''
    paths={key:(root+(OFFLINE[key] if offline else p[0])+ext or './') for key,p in PAGES.items()}
    paths.update(root=root,legacy=root+'equal-dice/'+ext)
    if offline:
        head=f'<!doctype html>\n<html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{title} | BioImago Lab</title>'
        header=f'<header class="shell journal-bar"><strong>BioImago Methods Lab</strong><span>BML-001 · Offline edition</span></header>'
        footer=''
        up=root
    else:
        head=metadata(mode,up)
        header=re.search(r'<header class="journal-head">.*?</header>',TEMPLATE,re.S)[0].replace('../../../',up)
        footer=re.search(r'<footer class="journal-foot shell">.*?</footer>',TEMPLATE,re.S)[0].replace('../../../',up)
    tabs=''
    for number,(key,p) in enumerate(PAGES.items(),1):
        current=' aria-current="page"' if key==mode else ''
        tabs+=f'<a href="{paths[key]}"{current}><b>{number:02d}</b> {p[1]}</a>'
    index_link={'cases':('case-index','Case index'),'games':('directory','All formulas'),'pitfalls':('pit-index','Worked examples')}[mode]

    items={'cases':cases,'games':games,'pitfalls':pitfalls}[mode]
    content,data={'cases':case_page,'games':metric_page,'pitfalls':pitfalls_page}[mode](paths,lab)
    return f'''{head}
<link rel="stylesheet" href="{up}styles.css"><link rel="stylesheet" href="{up}journal.css">
<link rel="stylesheet" href="{root}validation.css">
<link rel="stylesheet" href="{root}motivation.css">
<script defer src="{root}measure.js"></script><script defer src="{root}play.js"></script>
</head>
<body class="edition"><a href="#main" class="skip">Skip to content</a>
{header}
<main id="main" class="shell mx">
<header class="mx-head"><div class="eyebrow"><a href="{lab}"><span class="brand-case">BioImago Lab</span></a> &nbsp; / &nbsp; BML-001 &nbsp; · &nbsp; Image analysis validation</div>
<h1>{heading}</h1><p>{intro}</p></header>
{MOTIVATION.format(pitfalls=paths['pitfalls'])}
<div class="mx-links"><nav class="mx-tabs" aria-label="BML-001">{tabs}</nav>
<div class="mx-tools"><a href="#{index_link[0]}">{index_link[1]} ↓</a><a href="#downloads">Offline kit ↓</a></div></div>
{controls(mode,items)}
{content}
{endmatter(paths,offline)}
</main>{footer}
<script id="lab-data" type="application/json">{encoded(data)}</script>
</body></html>
'''


def lab_index():
    """Only update the shared reading and the current kit link in the hand-edited Lab index."""
    page=(WEB.parent/'index.html').read_text(encoding='utf-8')
    start='<!-- BML-001 motivation -->'
    end='<!-- /BML-001 motivation -->'
    if page.count(start)!=1 or page.count(end)!=1:
        raise ValueError('Missing BML-001 motivation markers in Lab index')
    reading=MOTIVATION.format(pitfalls='bml-001/pitfalls/')
    page=page[:page.index(start)+len(start)]+'\n'+reading+'\n'+page[page.index(end):]
    first=('' if RELEASE else '<a class="source-down" download href="../methods-lab/bml-001/BML-001-v1.0.0.zip">Lab, data and Python (ZIP) ↓</a>')
    rows=(registry.row(LABEL,RELEASE) if RELEASE else
          f'<div class="download-row"><strong>{LABEL}</strong><a class="source-down" download href="bml-001/{ZIP}">Interactive lab and source (ZIP) ↓</a></div>')
    rows+=('<div class="download-row"><strong><a href="bml-001/equal-dice/">Original experiment · Equal Dice, different object counts</a></strong><div>'
           +first+'<a class="source-down" download href="../assets/equal_dice_example.py">Python script ↓</a>'
           '<a class="source-down" download href="../methods-lab/bml-001/BML-001-workbook.pdf">Worksheet (PDF) ↓</a></div></div>')
    return registry.overview(page,'BML-001',rows)


FIRST_CITE='''<p>Maiorca, M. (curator, 2026). <em>Equal Dice, different object counts.</em> BioImago Methods Lab, BML-001, v1.0.0.</p>
      <a href="https://bioimago.eu/methods-lab/bml-001/equal-dice/">Permanent lesson URL</a>
      <a href="../BML-001.bib" download>Download BibTeX ↓</a>'''


FIRST_PACKAGE=('Download the <a href="../BML-001-v1.0.0.zip" download>offline package</a>, extract it and run '
               '<code>python3 explore_counts.py</code> from its directory')


def original():
    """The hand-edited first lesson. Its link to the offline package and its citation follow the archived release."""
    registry.stated('BML-001',TEMPLATE,'site/methods-lab/bml-001/equal-dice/index.html')
    link=(f'<a href="{registry.doi_url(RELEASE)}">Offline lab, data and Python · in the BML-001 kit ↗</a>' if RELEASE else
          '<a href="../BML-001-v1.0.0.zip" download>Offline lab, data and Python ↓</a>')
    cite=FIRST_CITE
    if RELEASE:
        cite=(f'<p>This first edition, v1.0.0, is archived inside the BML-001 kit as the folder equal-dice. Cite the kit.</p>\n'
              f'      <p>{registry.cite_line(RELEASE)}</p>\n'
              '      <a href="https://bioimago.eu/methods-lab/bml-001/equal-dice/">Permanent lesson URL</a>')
    page=registry.block(registry.block(TEMPLATE,'BML-001 kit',link),'BML-001 cite',cite)
    if not RELEASE:
        return registry.block(page,'BML-001 package',FIRST_PACKAGE)
    page=registry.block(page,'BML-001 package',
                        f'Download the <a href="{registry.doi_url(RELEASE)}">BML-001 kit</a>, extract it and run '
                        '<code>python3 explore_counts.py</code> from its <code>equal-dice</code> folder')
    # The address of the kit, whether it still points to the site or to an earlier archived version.
    return re.sub(r'https?://[^"\s]+/BML-001-v[0-9.]+\.zip',lambda _:registry.file_url(RELEASE,ZIP),page)


def bibtex():
    year=RELEASE['date'][:4]
    person=registry.common()['creator']
    return f"""@misc{{BioImagoBML001v{VERSION.replace('.','')},
  {'editor' if person.get('role')=='editor' else 'author':<12} = {{Maiorca, Mauro}},
  title        = {{{{{registry.describe('BML-001')['title']}}}}},
  publisher    = {{Zenodo}},
  year         = {{{year}}},
  version      = {{{VERSION}}},
  doi          = {{{RELEASE['doi']}}},
  url          = {{{registry.doi_url(RELEASE)}}},
  note         = {{Interactive lesson, curated by Mauro Maiorca}}
}}
""".encode()


def checksums(files):
    return ''.join(hashlib.sha256(v).hexdigest()+'  '+k+'\n' for k,v in sorted(files.items())).encode()


def archive():
    files={folder+'index.html':page(k,True).encode() for k,folder in OFFLINE.items()}
    for name in ['validation.css','motivation.css','play.js','measure.js','LICENSE-MIT.txt']:
        files[name]=(WEB/name).read_bytes()
    files[BIB]=bibtex() if RELEASE else (WEB/BIB).read_bytes()
    for name in ['styles.css','journal.css']:
        files[name]=re.sub(rb', url\("[^"]+\.ttf"\) format\("truetype"\)',b'',(SITE/name).read_bytes())
    # Pages for editorial content are outside the versioned teaching release.
    files['journal.css']=files['journal.css'].split(b'\n/* Editorial notes and contacts */',1)[0]
    # Leave the original release intact. Refresh the attribution and the sentence on AI tools in the bundled copy.
    lesson={}
    with zipfile.ZipFile(FIRST) as old:
        for name in old.namelist():
            file=name.split('/',1)[1]
            if not file or file=='SHA256SUMS':continue
            lesson[file]=old.read(name)
            if file.startswith('assets/fonts/'):files[file]=lesson[file]
    lesson['index.html']=lesson['index.html'].replace(b'Bioimago',b'BioImago')
    if lesson['index.html'].count(FIRST_AI)!=1:
        raise ValueError('Check the sentence on AI tools in the first edition of BML-001')
    lesson['index.html']=lesson['index.html'].replace(FIRST_AI,AI.encode())
    for file in ['BML-001-workbook.pdf','BML-001.bib']:
        lesson[file]=(WEB/file).read_bytes()
    for file in ['README.md','RIGHTS.md','explore_counts.py']:
        lesson[file]=(ROOT/'methods-lab/BML-001'/file).read_bytes()
    registry.stated('BML-001',lesson['README.md'].decode('utf-8'),'methods-lab/BML-001/README.md')
    lesson['SHA256SUMS']=checksums(lesson)
    note=registry.wrapped('The teaching conventions, example tolerances and case solutions are BioImago choices. '
                          f'{AI} Inspect the implementation notes before reuse.',100)
    files.update({'equal-dice/'+name:data for name,data in lesson.items()})
    files['verify.cjs']=Path(__file__).with_name('check.cjs').read_bytes()
    files['exercises.json']=json.dumps(dict(cases=cases,categories=categories,games=games,pitfalls=pitfalls),
                                        ensure_ascii=False,indent=2).encode()
    files['README.md']=f"""# Choosing image analysis validation metrics

BioImago Methods Lab, BML-001, version {VERSION} (2026). Curated by Mauro Maiorca.
{BASE}

Extract the entire folder and open index.html in a modern browser with JavaScript enabled.
No installation, external assets or connection are needed for the exercises. Links to the literature
and other BioImago lessons need internet access. Progress is kept only on the current page.

Open the Motivation section on any of the three pages for examples of how context shapes training,
inference, prompt design and validation. The synthetic examples are independent of the cited studies.

1. Learn metrics interactively in index.html. Edit examples and compare two metrics on the same data.
   Select Try a challenge for an optional exercise. Back to exploration restores your edits.
2. Ten research cases in cases/index.html. Choose the task, output and validation plan.
3. Validation pitfalls in pitfalls/index.html. Test five experiments with thirteen objectives in total.

## Source and verification

* equal-dice/index.html opens the original six-mask experiment with its v1 worksheet and Python scripts.
  This copy updates the spelling of BioImago and the sentence on AI tools, and includes fresh checksums.
  The v1.0.0 archive is unchanged. The worksheet PDF keeps its earlier sentence, which names the tools
  used for the first edition.
* measure.js implements the calculations. play.js controls the exercises.
* exercises.json contains the synthetic briefs, answers and challenge criteria.
* Optionally run `node verify.cjs` with Node.js 18+ to check all 30 solutions, the parameter ranges,
  and numerical edge cases. No third-party packages are needed.

{note}
See the linked studies at {REFERENCE} and {PITFALLS} for the scientific context.

Text, original diagrams and synthetic data © 2026 Mauro Maiorca, CC BY 4.0.
https://creativecommons.org/licenses/by/4.0/
Credit the {registry.part()} and BioImago, link the licence and indicate changes. See {BIB}.
Code is distributed under the MIT licence in LICENSE-MIT.txt. Font licences are in assets/fonts.
The first edition includes its own notices in equal-dice/RIGHTS.md. Third-party works retain their licences.
""".encode()
    if RELEASE:
        text=files['README.md'].decode('utf-8')
        dated=f'version {VERSION} (2026). Curated by Mauro Maiorca.\n{BASE}\n'
        if text.count(dated)!=1:
            raise ValueError('Check the release lines of the BML-001 README')
        every=f"\nAll versions · {registry.DOI}{RELEASE['concept_doi']}" if RELEASE.get('concept_doi') else ''
        text=text.replace(dated,f"version {VERSION} ({registry.long_date(RELEASE['date'])}). Curated by Mauro Maiorca.\n{BASE}\n"
                          f"Archived release · {registry.doi_url(RELEASE)}\n")
        text+=(f"\n## How to cite\n\n{registry.cite_text(RELEASE)}{every}\nCITATION.cff and {BIB} carry the same record for reference managers.\n"
               "SHA256SUMS lists the SHA-256 checksum of every file in this kit.\n")
        files['README.md']=text.encode()
        files['CITATION.cff']=registry.cff(RELEASE,BASE)
    files['SHA256SUMS']=checksums(files)
    return files


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--check',action='store_true')
    parser.add_argument('--kit',action='store_true',help='write the kit of the draft or latest release to dist/kits')
    parser.add_argument('--digest',action='store_true',help='print the content checksum of the kit as the sources stand')
    args=parser.parse_args()
    if args.kit or args.digest:
        if not RELEASE:
            raise SystemExit(f'BML-001 has no published release in {registry.REGISTER}')
        print(json.dumps(registry.write_kit(ZIP,archive(),RELEASE) if args.kit else registry.facts(ZIP,archive(),RELEASE)))
        raise SystemExit
    outputs={WEB/p[0]/'index.html':page(k).encode() for k,p in PAGES.items()}
    outputs[WEB.parent/'index.html']=lab_index().encode()
    outputs[WEB/'equal-dice/index.html']=original().encode()
    if not RELEASE:
        outputs[WEB/ZIP]=registry.pack(ZIP,archive(),'2026-12-30',None)
    for f,contents in outputs.items():
        if args.check:
            if not f.exists() or f.read_bytes()!=contents:
                raise SystemExit('Needs rebuilding: '+str(f))
        else:
            f.parent.mkdir(parents=True,exist_ok=True)
            f.write_bytes(contents)
    if RELEASE:
        registry.clear(WEB,'BML-001-v*.zip',args.check)
        registry.clear(WEB,'BML-001-v2*.bib',args.check)
    print(f'{len(cases)} cases, {len(games)} interactive metrics, {len(pitfalls)} experiments, '+
          (f'kit v{VERSION} archived at {registry.doi_url(RELEASE)}' if RELEASE else 'offline kit OK'))
