# [Bioimago](https://bioimago.eu/)

Mauro Maiorca edits this independent collection of research news, practical resources and commentary on bioimage analysis, microscopy and cryo-EM.

- [Research news](https://bioimago.eu/news/) and [RSS feed](https://bioimago.eu/feed.xml)
- [Grants, fellowships and access to imaging facilities](https://bioimago.eu/funding/)
- [Bioimago Methods Lab](https://bioimago.eu/methods-lab/) and [BML-001, the interactive Dice lesson](https://bioimago.eu/methods-lab/bml-001/)
- [Validation study worksheet](https://bioimago.eu/methods/validation-worksheet.html)
- [Dice coefficient and object counts in Python](https://bioimago.eu/software/equal-dice.html)
- [Cryo-EM map quality and local resolution](https://bioimago.eu/perspectives/cryo-em-map-quality.html)
- [Editorial approach and image credits](https://bioimago.eu/about/)

## Publishing

GitHub Pages publishes the contents of `site/` on changes to that directory on `main`. Preview the site with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`. Use the directory URL for each section and keep page titles, descriptions, sharing metadata and structured data in sync.

After editing public pages, run `python3 tools/discovery.py` from a Git checkout with Python 3.9 or later. Commit the updated sitemap and feed with the pages. Run `python3 tools/discovery.py --check` to verify the generated files. Use a full checkout so Git can supply each page's last modification date. The RSS feed follows the news archive in editorial order.

Keep the public Google verification HTML file and the IndexNow verification text file at the site root. They are excluded from the sitemap. Preserve the existing indexing exclusions.

## Maintaining BML-001

Edit the published lesson in `site/methods-lab/bml-001/` and the section page and styles in `site/methods-lab/`. The archive sources in `methods-lab/BML-001/` are assembled together with `site/assets/equal_dice_example.py` and the web lesson. File paths in those teaching notes refer to the extracted release. Run the scripts from the extracted archive.

Build from the repository root with `python3 tools/bml001/package.py --test`. This uses a temporary folder, checks all 459,459 masks with two independent algorithms, tests the JavaScript against the data with Node.js 18+, and writes the ZIP and standalone distribution table. Add `--pdf` to regenerate the worksheet from `tools/bml001/workbook.py` using ReportLab and FontTools. The offline exercise itself requires only a browser.

When releasing a changed edition, update the version, date, archive name, citation and licensing information consistently across the lesson, scripts, worksheet and metadata. Preserve previously cited releases. The BML-001 teaching content and synthetic data are available under CC BY 4.0, and the BML-001 code under [MIT](site/methods-lab/bml-001/LICENSE-MIT.txt). See [scope and credits](methods-lab/BML-001/RIGHTS.md).
