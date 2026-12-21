# [Bioimago](https://bioimago.eu/)

Mauro Maiorca edits this independent collection of research news, practical resources and commentary on bioimage analysis, microscopy and cryo-EM.

- [Research news](https://bioimago.eu/news/) and [RSS feed](https://bioimago.eu/feed.xml)
- [Grants, fellowships and access to imaging facilities](https://bioimago.eu/funding/)
- [Validation study worksheet](https://bioimago.eu/methods/validation-worksheet.html)
- [Dice coefficient and object counts in Python](https://bioimago.eu/software/equal-dice.html)
- [Cryo-EM map quality and local resolution](https://bioimago.eu/perspectives/cryo-em-map-quality.html)
- [Editorial approach and image credits](https://bioimago.eu/about/)

## Publishing

GitHub Pages publishes the contents of `site/` on changes to that directory on `main`. Preview the site with `python3 -m http.server 8000 --bind 127.0.0.1 --directory site`. Use the directory URL for each section and keep page titles, descriptions, sharing metadata and structured data in sync.

After editing public pages, run `python3 tools/discovery.py` from a Git checkout with Python 3.9 or later. Commit the updated sitemap and feed with the pages. Run `python3 tools/discovery.py --check` to verify the generated files. Use a full checkout so Git can supply each page's last modification date. The RSS feed follows the news archive in editorial order.

Keep the public Google verification HTML file and the IndexNow verification text file at the site root. They are excluded from the sitemap. Preserve the existing indexing exclusions.
