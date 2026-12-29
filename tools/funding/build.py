#!/usr/bin/env python3
"""Rebuild the Funding registry from site/funding/opportunities.json.

The JSON file is the single source. This script rewrites the registry rows,
the region and pathway filters and the record count in site/funding/index.html,
the CSV and calendar downloads, and the short selection on the home page.

    python3 -B tools/funding/build.py
    python3 -B tools/funding/build.py --check

Standard library only.
"""
from datetime import date, timedelta
from html import escape as esc
from pathlib import Path
import csv, io, json, re, sys

ROOT = Path(__file__).resolve().parents[2]
SITE = ROOT / 'site'
FUND = SITE / 'funding'
STATUS = {'open': 'Open at review', 'upcoming': 'Upcoming / scheduled', 'rolling': 'Rolling / ongoing',
          'watch': 'Watchlist · date unconfirmed', 'results': 'Award results', 'closed': 'Closed round'}
FIELDS = ['reviewed', 'id', 'title', 'funder', 'region', 'pathway', 'status', 'opening', 'deadlines',
          'terms', 'support', 'eligibility', 'relevance', 'url']
HOME_ITEMS = 8  # rendered; the page shows the first four that are still ahead


def load():
    data = json.loads((FUND / 'opportunities.json').read_text(encoding='utf-8'))
    checked, records = data['reviewed'], data['records']
    date.fromisoformat(checked)
    ids = [r['id'] for r in records]
    assert len(ids) == len(set(ids)), 'duplicate id'
    for r in records:
        assert set(r) == set(FIELDS), (r['id'], set(r) ^ set(FIELDS))
        assert r['status'] in STATUS, r['id']
        assert re.fullmatch(r'[a-z0-9-]+', r['id']), r['id']
        assert r['url'].startswith('https://'), r['id']
        assert r['deadlines'] == sorted(r['deadlines']), r['id']
        for d in r['deadlines'] + [r['reviewed']] + ([r['opening']] if r['opening'] else []):
            date.fromisoformat(d)
        assert r['reviewed'] <= checked, r['id']
    return checked, records


def fmt(x):
    return date.fromisoformat(x).strftime('%d %b %Y').lstrip('0')


def sortkey(checked):
    def key(x):
        future = [d for d in x['deadlines'] if d >= checked]
        return (x['status'] == 'closed', not future, min(future, default='9999-12-31'), x['title'])
    return key


def row(x, checked):
    ds = x['deadlines']
    future = [d for d in ds if d >= checked]
    primary = min(future, default=max(ds, default=''))
    url = esc(x['url'], quote=True)
    if primary:
        date_html = f'<time datetime="{primary}">{fmt(primary)}</time>'
    elif x['status'] == 'rolling':
        date_html = '<span class="no-date">Any time</span>'
    else:
        date_html = '<span class="no-date">No fixed date</span>'
    all_dates = ' · '.join(fmt(d) for d in ds) if ds else 'No confirmed application deadline'
    note = 'Next date' if future else ('Past date' if primary else 'Timing')
    opening = fmt(x['opening']) if x['opening'] else 'See official source'
    return f'''<article class="fund-row" id="{x['id']}" data-id="{x['id']}" data-status="{x['status']}" data-region="{esc(x['region'], quote=True)}" data-pathway="{esc(x['pathway'], quote=True)}" data-dates="{','.join(ds)}" data-opening="{esc(x['opening'], quote=True)}" data-reviewed="{x['reviewed']}">
  <div class="fund-date"><span class="fund-date-label">{note}</span><strong class="fund-date-value">{date_html}</strong><span class="fund-relative"></span></div>
  <div class="fund-content"><div class="fund-meta"><span class="fund-status {x['status']}">{STATUS[x['status']]}</span><span>{esc(x['pathway'])}</span><span>{esc(x['region'])}</span><span class="fund-reviewed">Reviewed <time datetime="{x['reviewed']}">{fmt(x['reviewed'])}</time></span></div>
  <h3><a href="{url}">{esc(x['title'])}</a></h3><p class="fund-funder">{esc(x['funder'])}</p>
  <p class="fund-relevance">{esc(x['relevance'])}</p>
  <details class="fund-detail"><summary>Eligibility, support &amp; dates</summary>
  <dl><div><dt>Eligibility</dt><dd>{esc(x['eligibility'])}</dd></div><div><dt>Funding / support</dt><dd>{esc(x['support'])}</dd></div><div><dt>Opening</dt><dd>{opening}</dd></div><div><dt>Application dates</dt><dd>{esc(all_dates)}. {esc(x['terms'])}</dd></div></dl>
  <div class="fund-source"><a href="{url}">Provider’s notice ↗</a><span>Reviewed {fmt(x['reviewed'])}</span><button class="copy-link" data-copy="{x['id']}" type="button" hidden>Copy item link</button></div></details>
  </div>
  <a class="fund-direct" href="{url}">Official source <span aria-hidden="true">↗</span></a>
</article>'''


def options(values):
    return ''.join(f'<option value="{esc(v, quote=True)}">{esc(v)}</option>' for v in sorted(values))


def once(pattern, repl, text, flags=0):
    out, n = re.subn(pattern, lambda m: repl, text, count=1, flags=flags)
    assert n == 1, pattern
    return out


def page(doc, checked, records):
    rows = sorted(records, key=sortkey(checked))
    doc = once(r'(?<=<section class="fund-list" id="funding-list" aria-label="Funding registry">).*?(?=<p id="fund-empty")',
               '\n'.join(row(x, checked) for x in rows), doc, re.S)
    doc = once(r'(?<=<option value="">All regions</option>).*?(?=</select>)', options({x['region'] for x in rows}), doc)
    doc = once(r'(?<=<option value="">All pathways</option>).*?(?=</select>)', options({x['pathway'] for x in rows}), doc)
    doc = once(r'<time id="fund-review-date" datetime="[^"]*">[^<]*</time>',
               f'<time id="fund-review-date" datetime="{checked}">{fmt(checked)}</time>', doc)
    doc = once(r'\d+ selected records', f'{len(rows)} selected records', doc)
    return doc


def table(checked, records):
    out = io.StringIO()
    w = csv.DictWriter(out, fieldnames=FIELDS, lineterminator='\r\n')
    w.writeheader()
    for x in sorted(records, key=sortkey(checked)):
        w.writerow(dict(x, deadlines='; '.join(x['deadlines'])))
    return ('\ufeff' + out.getvalue()).encode('utf-8')


def ics_escape(s):
    return s.replace('\\', '\\\\').replace(';', '\\;').replace(',', '\\,').replace('\n', '\\n')


def fold(line):
    out, cur = [], ''
    for ch in line:
        if len((cur + ch).encode('utf-8')) > 75:
            out.append(cur)
            cur = ' ' + ch
        else:
            cur += ch
    out.append(cur)
    return '\r\n'.join(out)


def calendar(checked, records):
    lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bioimago.eu//Funding dates//EN', 'CALSCALE:GREGORIAN',
             'METHOD:PUBLISH', 'X-WR-CALNAME:BioImago funding dates']
    for x in records:
        if x['status'] not in ('open', 'upcoming'):
            continue
        for d in x['deadlines']:
            if d < checked:
                continue
            ds = d.replace('-', '')
            after = (date.fromisoformat(d) + timedelta(days=1)).strftime('%Y%m%d')
            # The UID domain is historical. Keep it so that calendars update earlier entries.
            lines += ['BEGIN:VEVENT', f'UID:{x["id"]}-{ds}@bioimmagini.it', f'DTSTAMP:{checked.replace("-", "")}T000000Z',
                      f'DTSTART;VALUE=DATE:{ds}', f'DTEND;VALUE=DATE:{after}',
                      'SUMMARY:' + ics_escape(x['title'] + ' – deadline or milestone'),
                      'DESCRIPTION:' + ics_escape('Calendar-date reminder only; confirm actual deadline time and status on official source. Source review ' + x['reviewed'] + '. ' + x['terms']),
                      f'URL:{x["url"]}', 'END:VEVENT']
    lines.append('END:VCALENDAR')
    return ('\r\n'.join(fold(l) for l in lines) + '\r\n').encode('utf-8')


def home(doc, checked, records):
    """The nearest dates among open and scheduled records, for the home page."""
    ahead = []
    for x in records:
        if x['status'] in ('open', 'upcoming'):
            future = [d for d in x['deadlines'] if d >= checked]
            if future:
                ahead.append((min(future), x['title'], x))
    ahead.sort(key=lambda t: t[:2])
    items = ''.join(
        f'<li data-date="{d}"><time datetime="{d}">{fmt(d)}</time><div><div class="eyebrow">{esc(x["pathway"])}</div>'
        f'<h3><a href="./funding/#{x["id"]}">{esc(x["title"])}</a></h3>'
        f'<p>{esc(x["funder"])} · {esc(x["region"])} · {"Open" if x["status"] == "open" else "Scheduled"} at review</p></div></li>'
        for d, _, x in ahead[:HOME_ITEMS])
    block = f'''<!-- funding:start (generated by tools/funding/build.py) -->
<section class="fund-next" aria-labelledby="fund-next-heading">
<div class="title-row"><h2 id="fund-next-heading">Funding &amp; opportunities</h2><a class="go" href="./funding/">All {len(records)} records <span aria-hidden="true">→</span></a></div>
<p class="subtitle">The nearest dates among grants, fellowships, scientific posts, industry collaboration, leadership roles and access to research infrastructures. Registry reviewed on <time datetime="{checked}">{fmt(checked)}</time>. Confirm each date with the provider.</p>
<ol class="fund-next-list">{items}</ol>
</section>
<!-- funding:end -->'''
    return once(r'<!-- funding:start.*?<!-- funding:end -->', block, doc, re.S)


def main():
    check = '--check' in sys.argv[1:]
    checked, records = load()
    index = FUND / 'index.html'
    front = SITE / 'index.html'
    wanted = {
        index: page(index.read_text(encoding='utf-8'), checked, records).encode('utf-8'),
        FUND / 'opportunities.csv': table(checked, records),
        FUND / 'deadlines.ics': calendar(checked, records),
        front: home(front.read_text(encoding='utf-8'), checked, records).encode('utf-8'),
    }
    stale = [p for p, b in wanted.items() if p.read_bytes() != b]
    if check:
        if stale:
            sys.exit('Out of date: ' + ', '.join(str(p.relative_to(ROOT)) for p in stale))
        print(len(records), 'records. Registry page, CSV, calendar and home selection are current.')
        return
    for p in stale:
        p.write_bytes(wanted[p])
    print(len(records), 'records ·', wanted[FUND / 'deadlines.ics'].count(b'BEGIN:VEVENT'), 'calendar reminders ·',
          'updated', ', '.join(p.name for p in stale) or 'nothing')


if __name__ == '__main__':
    main()
