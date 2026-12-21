# [Bioimago](https://bioimago.eu/)

Mauro Maiorca curates Bioimago, an independent publication covering biological imaging. The main navigation is Home, News, Funding, In Depth, Bioimago Lab and About.

- [Research news](https://bioimago.eu/news/) and [RSS feed](https://bioimago.eu/feed.xml)
- [Grants, fellowships and access to imaging facilities](https://bioimago.eu/funding/)
- [In Depth](https://bioimago.eu/perspectives/) for essays on specific measurement problems
- [BioImago Methods Lab (BML)](https://bioimago.eu/methods-lab/) and [BML-001, the interactive Dice lesson](https://bioimago.eu/methods-lab/bml-001/)
- [Validation study worksheet](https://bioimago.eu/methods-lab/validation-worksheet/)
- [Dice coefficient and object counts in Python](https://bioimago.eu/methods-lab/bml-001/python/)
- [Cryo-EM map quality and local resolution](https://bioimago.eu/perspectives/cryo-em-map-quality.html)
- [Editorial approach and image credits](https://bioimago.eu/about/)

## Publishing

GitHub Pages publishes the contents of `site/` on changes to that directory on `main`. Preview the site with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`. Use the directory URL for each section and keep page titles, descriptions, sharing metadata and structured data in sync.

After editing public pages, run `python3 tools/discovery.py` from a Git checkout with Python 3.9 or later. Commit the updated sitemap and feed with the pages. Run `python3 tools/discovery.py --check` to verify the generated files. Use a full checkout so Git can supply each page's last modification date. The RSS feed follows the news archive in editorial order.

Keep the public Google verification HTML file and the IndexNow verification text file at the site root. They are excluded from the sitemap. Preserve the existing indexing exclusions.

## Editorial structure and lab checks

News separates the source paper and authors from the editorial analysis and proposed tests. Include the DOI, the scope of the reading, and a distinct credit for each figure. Cover illustrations remain separate from scientific diagrams. News links in the archive populate the RSS feed. The In Depth essays retain their established URLs. The earlier Images, Methods, Resources and Software pages are compatibility redirects. Leave them outside the sitemap.

The teaching topics are under site/methods-lab. Shared calculations are in models.js and interaction logic is in practical.js. For changes to a topic, the shared styles or the scripts, rebuild the four self-contained downloads and check them from the repository root.

~~~sh
node tools/lab/check.cjs
python3 tools/lab/build.py
python3 tools/lab/build.py --check
python3 tools/discovery.py
python3 tools/discovery.py --check
~~~

The separate BML-001 v1.0.0 ZIP, worksheet, data and citation remain the versioned teaching release.

## Maintaining BML-001

Edit the published lesson in `site/methods-lab/bml-001/` and the section page and styles in `site/methods-lab/`. The archive sources in `methods-lab/BML-001/` are assembled together with `site/assets/equal_dice_example.py` and the web lesson. File paths in those teaching notes refer to the extracted release. Run the scripts from the extracted archive.

Build from the repository root with `python3 tools/bml001/package.py --test`. This uses a temporary folder, checks all 459,459 masks with two independent algorithms, tests the JavaScript against the data with Node.js 18+, and writes the ZIP and standalone distribution table. Add `--pdf` to regenerate the worksheet from `tools/bml001/workbook.py` using ReportLab and FontTools. The offline exercise itself requires only a browser.

When releasing a changed edition, update the version, date, archive name, citation and licensing information consistently across the lesson, scripts, worksheet and metadata. Preserve previously cited releases. The BML-001 teaching content and synthetic data are available under CC BY 4.0, and the BML-001 code under [MIT](site/methods-lab/bml-001/LICENSE-MIT.txt). See [scope and credits](methods-lab/BML-001/RIGHTS.md).
