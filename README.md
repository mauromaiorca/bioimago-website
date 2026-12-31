# [BioImago](https://bioimago.eu/)

Independent writing on biological imaging and analysis.

[Mauro Maiorca](https://bioimago.eu/editor/) edits BioImago. The main navigation is Home, News, Funding, In Depth, BioImago Lab and About. The editor profile is linked from About and the article bylines. The home page lists the nearest funding dates.

- [Research news](https://bioimago.eu/news/) and [RSS feed](https://bioimago.eu/feed.xml)
- [Grants, fellowships and access to imaging facilities](https://bioimago.eu/funding/)
- [In Depth](https://bioimago.eu/perspectives/) for essays on specific measurement problems
- [BioImago Methods Lab (BML)](https://bioimago.eu/methods-lab/)
- BML-001 · [01 Learn metrics interactively](https://bioimago.eu/methods-lab/bml-001/metrics/) · [02 Ten research cases](https://bioimago.eu/methods-lab/bml-001/) · [03 Validation pitfalls](https://bioimago.eu/methods-lab/bml-001/pitfalls/)
- BML-002 · [Image formation, context, and masking](https://bioimago.eu/methods-lab/bml-002/) · [FSC essay](https://bioimago.eu/perspectives/masking-and-fourier-correlation.html)
- [Original Dice lesson](https://bioimago.eu/methods-lab/bml-001/equal-dice/)
- [Validation study worksheet](https://bioimago.eu/methods-lab/validation-worksheet/)
- [Dice coefficient and object counts in Python](https://bioimago.eu/methods-lab/bml-001/python/)
- [Cryo-EM map quality and local resolution](https://bioimago.eu/perspectives/cryo-em-map-quality.html)
- [Editorial approach and image credits](https://bioimago.eu/about/)

## Publishing

GitHub Pages publishes the contents of `site/` on changes to that directory on `main`. Preview the site with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`. Use the directory URL for each section and keep page titles, descriptions, sharing metadata and structured data in sync.

After editing public pages, run `python3 tools/discovery.py` from a Git checkout with Python 3.9 or later. Commit the updated sitemap and feed with the pages. Run `python3 tools/discovery.py --check` to verify the generated files. Use a full checkout so Git can supply each page's last modification date. The RSS feed follows the news archive in editorial order.

Keep the public Google verification HTML file and the IndexNow verification text file at the site root. They are excluded from the sitemap. Preserve the existing indexing exclusions.

## Funding registry

`site/funding/opportunities.json` is the single source for the registry. Edit a record there, set its `reviewed` date only after reading the provider's notice, and set the top-level `reviewed` date to the day of the review. Then rebuild the registry page, the CSV, the calendar and the home page selection.

~~~sh
python3 -B tools/funding/build.py
python3 -B tools/funding/build.py --check
~~~

The home page shows the four nearest dates among open and scheduled records. `site/funding/next.js` drops dates that have passed since the review.

## Archived releases on Zenodo

`zenodo/releases.json` is the register of archived Lab releases. While a lesson has no published release there, the builders write its ZIP into `site/` as the sections below describe. Once a release is published on Zenodo and confirmed, the builders take the version of that lesson from the register, cite its DOI on the pages and write the kit to `dist/kits/` only. [RELEASING.md](RELEASING.md) gives the procedure. `tools/zenodo/release.py` keeps the register and `zenodo/records/` holds the text of each record.

The sentence on AI tools of a lesson is written once, in `zenodo/records/`: `ai_statement` and `ai_tools` in `common.json`, `ai_parts` in the record file of the lesson. The builders write it into the lesson pages, the BML-002 essay, the BML-003 review and the README files of the kits. The four exercise pages, the first BML-001 lesson and `methods-lab/BML-001/README.md` are edited by hand, and the builders stop when one of them words it differently. The About page is edited by hand. The worksheet PDF of the first BML-001 edition keeps its own sentence, written by `tools/bml001/workbook.py`.

## Editorial structure and lab checks

News separates the source paper and authors from the editorial analysis and proposed tests. Include the DOI, the scope of the reading, and a distinct credit for each figure. Home, News and In Depth use labelled editorial illustrations. Keep the technical diagram sources in site/assets/diagrams. Place a discreet byline linked to Editor just before the reading record, state relevant interests and record dated substantive changes. Confirm human review only when the editor has checked that article. News links in the archive populate the RSS feed. The In Depth essays retain their established URLs. The earlier Images, Methods, Resources and Software pages are compatibility redirects. Leave them outside the sitemap.

The teaching topics are under site/methods-lab. Shared calculations are in models.js and interaction logic is in practical.js. For changes to a topic, the shared styles or the scripts, rebuild the four self-contained downloads and check them from the repository root.

~~~sh
node tools/lab/check.cjs
python3 tools/lab/build.py
python3 tools/lab/build.py --check
python3 tools/discovery.py
python3 tools/discovery.py --check
~~~

## Maintaining BML-002

Edit the templates in `tools/masking/` and the JavaScript and CSS in `site/methods-lab/bml-002/`. The build reuses site navigation and checks the original control with Node.js. The synthetic figure is produced by tools/masking/plot.py. For the real data, follow the commands in the essay, then run tools/masking/maps.py from the analysis directory with Matplotlib, NumPy and mrcfile. Copy the derived EMD-41230 figures and CSVs into the BML-002 directory. Keep source volumes outside the site and preserve earlier archives.

~~~sh
node tools/masking/verify.cjs
python3 -B tools/masking/build.py
python3 -B tools/masking/build.py --check
python3 tools/discovery.py
python3 tools/discovery.py --check
~~~

For the sampling regression test, run `node tools/masking/check-sampling.cjs` with `linkedom` 0.18.12 available to Node. Pass the extracted kit directory as an optional argument to test the offline edition. The lesson itself has no runtime dependencies.

## Maintaining BML-003

Edit the templates and builder under `tools/registration/` and browser files under `site/methods-lab/bml-003/`. The fourth experiment opens at [Compare MRI landmarks](https://bioimago.eu/methods-lab/bml-003/#mri). The [training note](https://bioimago.eu/methods-lab/bml-003/#training) is part of the same lesson. The normal build uses the committed MRI sections, point coordinates and tables. It needs no network access or image packages.

~~~sh
python3 -B tools/registration/build.py
python3 -B tools/registration/build.py --check
node tools/registration/verify.cjs
python3 -B tools/discovery.py
python3 -B tools/discovery.py --check
~~~

For interaction checks use `node tools/registration/check-interaction.cjs` with `linkedom` 0.18.12 installed. Pass the extracted kit directory to repeat the checks offline. For image reproduction see [MRI sources and licences](site/methods-lab/bml-003/mri/SOURCES.txt) and [input manifest](tools/registration/mri/inputs.json). The original volumes stay outside the repository. Preserve all notices in the kit. The FSL template sections are for non-commercial use only.

## Maintaining BML-001 version 2.2

The interactive metrics, casebook and pitfalls are generated by `tools/validation/build.py`. Change the case and metric definitions in `cases.py` and `catalogue.py`, or the synthetic schematics in `scenes.py` alongside them. The generator takes the navigation, footer and metadata template from the original lesson. The runtime files `measure.js`, `play.js` and `validation.css` are in `site/methods-lab/bml-001/`.

~~~sh
python3 -B tools/validation/build.py
node tools/validation/check.cjs
python3 -B tools/validation/build.py --check
python3 tools/discovery.py
python3 tools/discovery.py --check
~~~

Exploration is the default. Each metric retains separate working states for exploration and its optional challenge while the page is open. The online casebook retains the established BML-001 URL. In the 2.2 series, index.html opens the interactive metrics and cases/index.html opens the casebook. Earlier releases and citations remain at their original URLs.

Edit the shared Motivation text in `tools/validation/motivation.html`. The build inserts the disclosure into the Lab overview and each BML-001 page, including the offline edition. Leave the marker comments in `site/methods-lab/index.html` in place. The overview keeps its other hand-edited content.

The numerical checks exercise a solution within budget for each of the 30 optional challenges. They include tests for matching, threshold ranges, ties, empty cases, prevalence and averaging. The v2 archive includes the three routes, source, full exercise data, citations, licences, checksums and a copy of the original offline lesson with updated BioImago attribution and fresh checksums. The scientific references motivate the task categories and pitfalls. The examples, thresholds and scoring conventions are teaching choices.

## Original BML-001 experiment

The separate BML-001 v1.0.0 ZIP, worksheet, data and citation remain available at their original paths. The original article now lives in `site/methods-lab/bml-001/equal-dice/`.

The archive sources in `methods-lab/BML-001/` are assembled together with `site/assets/equal_dice_example.py` and the web lesson. File paths in those teaching notes refer to the extracted release. Run the scripts from the extracted archive.

To test a rebuild of the first edition, use a temporary checkout and run `python3 tools/bml001/package.py --test` there. This command rewrites the archive in that checkout. This uses a temporary folder, checks all 459,459 masks with two independent algorithms, tests the JavaScript against the data with Node.js 18+, and writes the ZIP and standalone distribution table. Add `--pdf` to regenerate the worksheet from `tools/bml001/workbook.py` using ReportLab and FontTools. The offline exercise itself requires only a browser.

When releasing a changed edition, update the version, date, archive name, citation and licensing information consistently across the lesson, scripts, worksheet and metadata. Preserve previously cited releases. The BML-001 teaching content and synthetic data are available under CC BY 4.0, and the BML-001 code under [MIT](site/methods-lab/bml-001/LICENSE-MIT.txt). See [scope and credits](methods-lab/BML-001/RIGHTS.md).
