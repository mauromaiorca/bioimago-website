"""Rebuild or check BioImago's public sitemap and research news RSS feed."""
import argparse
import re
import subprocess
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin

ROOT = Path(__file__).resolve().parents[1]
SITE = ROOT / 'site'
BASE = 'https://bioimago.eu/'
IMAGES = 'http://www.google.com/schemas/sitemap-image/1.1'
ATOM = 'http://www.w3.org/2005/Atom'
ET.register_namespace('image', IMAGES)
ET.register_namespace('atom', ATOM)


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.path = path
        relative = path.relative_to(SITE).as_posix()
        self.url = BASE + (relative.removesuffix('index.html') if path.name == 'index.html' else relative)
        self.meta = {}
        self.canonicals = []
        self.images = []
        self.stories = []
        self.feed(path.read_text(encoding='utf-8'))
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'meta':
            self.meta[a.get('property', a.get('name'))] = a.get('content', '')
        elif tag == 'link' and a.get('rel') == 'canonical':
            self.canonicals.append(a['href'])
        elif tag == 'img' and 'feature-art' not in a.get('class', '').split():
            # Feature art is illustrative. Prefer the actual figures and micrographs.
            self.images.append(urljoin(self.url, a['src']))
        elif tag == 'a' and 'news-feature-link' in a.get('class', '').split():
            self.stories.append(urljoin(self.url, a['href']))


def modified(path):
    """Use each page's own Git history, never a site-wide build timestamp."""
    name = path.relative_to(ROOT).as_posix()

    def git(*args):
        return subprocess.check_output(['git', *args, '--', name], cwd=ROOT, text=True).strip()

    if git('status', '--porcelain'):
        return datetime.now(timezone.utc).date().isoformat()
    return git('log', '-1', '--format=%cs')


def public_pages():
    pages = {}
    for path in SITE.rglob('*.html'):
        if re.fullmatch(r'google[0-9a-f]+\.html', path.name):
            continue
        page = Page(path)
        if 'noindex' in page.meta.get('robots', '').lower():
            continue
        if page.canonicals != [page.url] or page.url.startswith(BASE + 'mauro/'):
            raise ValueError(f'Check canonical URL and visibility of {path}')
        pages[page.url] = page
    return dict(sorted(pages.items()))


def sitemap(pages):
    root = ET.Element('urlset', xmlns='http://www.sitemaps.org/schemas/sitemap/0.9')
    for url, page in pages.items():
        entry = ET.SubElement(root, 'url')
        ET.SubElement(entry, 'loc').text = url
        date = modified(page.path)
        if date:
            ET.SubElement(entry, 'lastmod').text = date
        for image in dict.fromkeys(page.images):
            ref = ET.SubElement(entry, f'{{{IMAGES}}}image')
            ET.SubElement(ref, f'{{{IMAGES}}}loc').text = image
    return root


def rss(pages):
    root = ET.Element('rss', version='2.0')
    channel = ET.SubElement(root, 'channel')
    news = pages[BASE + 'news/']
    ET.SubElement(channel, 'title').text = 'BioImago research news'
    ET.SubElement(channel, 'link').text = news.url
    ET.SubElement(channel, 'description').text = news.meta['description']
    ET.SubElement(channel, 'language').text = 'en-GB'
    ET.SubElement(channel, f'{{{ATOM}}}link', rel='self', type='application/rss+xml',
                  href=BASE + 'feed.xml')
    # Archive order is editorial. Paper dates on cards are not the publication
    # dates of the BioImago commentaries. Use stable permalinks as RSS IDs.
    if not news.stories:
        raise ValueError('No news stories found')
    for url in dict.fromkeys(news.stories):
        page = pages[url]
        item = ET.SubElement(channel, 'item')
        ET.SubElement(item, 'title').text = page.meta['og:title'].removesuffix(' | BioImago')
        ET.SubElement(item, 'link').text = url
        ET.SubElement(item, 'guid', isPermaLink='true').text = url
        ET.SubElement(item, 'description').text = page.meta['description']
    return root


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='fail on stale XML without writing')
    args = parser.parse_args()
    pages = public_pages()
    feed = rss(pages)
    for name, root in [('sitemap.xml', sitemap(pages)), ('feed.xml', feed)]:
        ET.indent(root)
        data = ET.tostring(root, encoding='utf-8', xml_declaration=True) + b'\n'
        path = SITE / name
        if args.check:
            if not path.exists() or path.read_bytes() != data:
                raise SystemExit(f'Stale {name}. Run python3 tools/discovery.py')
        else:
            path.write_bytes(data)
    print(f'{len(pages)} public pages, {len(feed.findall("./channel/item"))} RSS items')


if __name__ == '__main__':
    main()
