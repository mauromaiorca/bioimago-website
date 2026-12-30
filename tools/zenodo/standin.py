#!/usr/bin/env python3
"""A local stand-in for the part of the Zenodo API that release.py uses.

It rehearses the script without an account. It keeps drafts in memory, hands out
test DOIs under 10.5072 and answers in the shape of the InvenioRDM API described at
https://inveniordm.docs.cern.ch/reference/rest_api_drafts_records/. It is not Zenodo
and shows nothing about how Zenodo itself behaves.

    python3 tools/zenodo/standin.py 8799
    export ZENODO_HOST=http://127.0.0.1:8799 ZENODO_STANDIN_TOKEN=rehearsal
    python3 tools/zenodo/release.py --sandbox start BML-000 1.0.0 --api

POST /api/records/{id}/draft/actions/publish plays the person who presses Publish.
release.py never sends that request.
"""
import hashlib
import json
import re
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer

RECORDS = {}
COUNTER = [9100000]
TYPES = {'lesson', 'software', 'dataset', 'other'}
RIGHTS = {'cc-by-4.0', 'mit'}
RELATIONS = set('cites compiles continues describes documents hasmetadata haspart hasversion iscitedby '
                'iscompiledby iscontinuedby isderivedfrom isdescribedby isdocumentedby isidenticalto '
                'ismetadatafor isnewversionof isobsoletedby isoriginalformof ispartof ispreviousversionof '
                'ispublishedin isreferencedby isrequiredby isreviewedby issourceof issupplementto '
                'issupplementedby isvariantformof isversionof obsoletes references requires reviews'.split())
ROLES = {'editor', 'datacurator', 'producer', 'researcher', 'projectleader', 'other'}
NOTES = {'abstract', 'methods', 'notes', 'other', 'series-information', 'table-of-contents', 'technical-info'}
LANGUAGES = {'javascript', 'html', 'css', 'python'}


def problems(body):
    """Reject what the documented vocabularies would not accept."""
    meta, found = body.get('metadata') or {}, []
    if (meta.get('resource_type') or {}).get('id') not in TYPES:
        found.append('resource_type')
    if not meta.get('title'):
        found.append('title')
    for person in meta.get('creators') or [{}]:
        who = person.get('person_or_org') or {}
        if not who.get('family_name') or who.get('type') != 'personal':
            found.append('creators')
        if person.get('role') and person['role'].get('id') not in ROLES:
            found.append('creators:role')
    found += ['rights:' + str(item.get('id')) for item in meta.get('rights') or [] if item.get('id') not in RIGHTS]
    for link in meta.get('related_identifiers') or []:
        if (link.get('relation_type') or {}).get('id') not in RELATIONS or link.get('scheme') not in ('doi', 'url'):
            found.append('related_identifiers:' + str(link.get('identifier')))
    found += ['additional_descriptions:' + str((item.get('type') or {}).get('id'))
              for item in meta.get('additional_descriptions') or [] if (item.get('type') or {}).get('id') not in NOTES]
    found += ['code:programmingLanguage:' + str(item.get('id'))
              for item in (body.get('custom_fields') or {}).get('code:programmingLanguage') or []
              if item.get('id') not in LANGUAGES]
    return found


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        sys.stderr.write('  stand-in · ' + args[0] % args[1:] + '\n')

    def send(self, code, body=None, raw=None):
        payload = raw if raw is not None else json.dumps(body if body is not None else {}).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/octet-stream' if raw is not None else 'application/json')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def received(self):
        return self.rfile.read(int(self.headers.get('Content-Length') or 0))

    def shown(self, key):
        item = RECORDS[key]
        host = 'http://' + self.headers.get('Host', '127.0.0.1')
        entries = {name: {'key': name, 'size': len(blob), 'checksum': 'md5:' + hashlib.md5(blob).hexdigest()}
                   for name, blob in item['files'].items() if blob is not None}
        parent = {'id': item['parent']}
        if item['published']:
            parent['pids'] = {'doi': {'identifier': '10.5072/zenodo.' + item['parent']}}
        return {'id': key, 'is_draft': not item['published'], 'is_published': item['published'],
                'status': 'published' if item['published'] else 'draft', 'created': '2027-01-15T10:00:00+00:00',
                'pids': item['pids'], 'parent': parent, 'metadata': item['metadata'],
                'custom_fields': item['custom_fields'], 'access': item['access'],
                'files': {'enabled': True, 'default_preview': item['preview'], 'entries': entries, 'count': len(entries)},
                'versions': {'index': item['index'], 'is_latest': True},
                'links': {'self_html': f'{host}/records/{key}'}}

    def handle_request(self, method):
        path = self.path.split('?')[0].rstrip('/')
        body = self.received()
        public = method == 'GET' and re.fullmatch(r'/api/records/\d+(/files/[^/]+/content)?', path)
        if not public and len(self.headers.get('Authorization', '')) < 8:
            return self.send(401, {'message': 'A token is needed'})
        if method == 'POST' and path == '/api/records':
            data = json.loads(body)
            if problems(data):
                return self.send(400, {'message': 'Not accepted', 'errors': problems(data)})
            COUNTER[0] += 2
            key = str(COUNTER[0])
            RECORDS[key] = {'parent': str(COUNTER[0] - 1), 'index': 1, 'published': False, 'pids': {}, 'files': {},
                            'preview': None, 'metadata': data['metadata'],
                            'custom_fields': data.get('custom_fields') or {}, 'access': data.get('access') or {}}
            return self.send(201, self.shown(key))
        found = re.fullmatch(r'/api/records/(\d+)(/.*)?', path)
        if not found or found[1] not in RECORDS:
            return self.send(404, {'message': 'Not found'})
        key, rest = found[1], found[2] or ''
        item = RECORDS[key]
        if method == 'GET' and rest == '':
            return self.send(200, self.shown(key)) if item['published'] else self.send(404, {'message': 'Not published'})
        content = re.fullmatch(r'/files/([^/]+)/content', rest)
        if method == 'GET' and content:
            blob = item['files'].get(content[1]) if item['published'] else None
            return self.send(200, raw=blob) if blob is not None else self.send(404, {'message': 'Not found'})
        if method == 'POST' and rest == '/versions':
            if not item['published']:
                return self.send(400, {'message': 'Publish the record before making a new version'})
            COUNTER[0] += 1
            new = str(COUNTER[0])
            meta = {name: value for name, value in item['metadata'].items() if name not in ('publication_date', 'version')}
            RECORDS[new] = dict(item, index=item['index'] + 1, published=False, pids={}, files={}, preview=None, metadata=meta)
            return self.send(201, self.shown(new))
        if item['published']:
            return self.send(403, {'message': 'Published records are not edited in this stand-in'})
        if rest == '/draft' and method == 'GET':
            return self.send(200, self.shown(key))
        if rest == '/draft' and method == 'PUT':
            data = json.loads(body)
            if problems(data):
                return self.send(400, {'message': 'Not accepted', 'errors': problems(data)})
            preview = (data.get('files') or {}).get('default_preview')
            if preview and item['files'].get(preview) is None:
                return self.send(400, {'message': f'{preview} is not a file of this draft'})
            # A request that leaves the identifiers out drops a reserved DOI.
            item.update(metadata=data['metadata'], custom_fields=data.get('custom_fields') or {},
                        access=data.get('access') or {}, preview=preview, pids=data.get('pids') or {})
            return self.send(200, self.shown(key))
        if rest == '/draft/pids/doi' and method == 'POST':
            item['pids'] = {'doi': {'identifier': '10.5072/zenodo.' + key, 'provider': 'datacite'}}
            return self.send(201, self.shown(key))
        if rest == '/draft/files' and method == 'GET':
            return self.send(200, {'enabled': True, 'entries': list(self.shown(key)['files']['entries'].values())})
        if rest == '/draft/files' and method == 'POST':
            names = [entry['key'] for entry in json.loads(body)]
            if any(name in item['files'] for name in names):
                return self.send(400, {'message': 'A file with this name is already there'})
            item['files'].update({name: None for name in names})
            return self.send(201, {'entries': [{'key': name} for name in names]})
        part = re.fullmatch(r'/draft/files/([^/]+)(/content|/commit)?', rest)
        if part and part[1] in item['files']:
            if method == 'PUT' and part[2] == '/content':
                item.setdefault('pending', {})[part[1]] = body
                return self.send(200, {'key': part[1], 'status': 'pending'})
            if method == 'POST' and part[2] == '/commit':
                item['files'][part[1]] = item.get('pending', {}).pop(part[1], b'')
                return self.send(200, self.shown(key)['files']['entries'][part[1]])
            if method == 'DELETE' and not part[2]:
                del item['files'][part[1]]
                return self.send(204)
        if rest == '/draft/actions/publish' and method == 'POST':
            ready = [blob for blob in item['files'].values() if blob is not None]
            if not ready or not item['metadata'].get('publication_date') or not item['metadata'].get('version'):
                return self.send(400, {'message': 'A record needs a file, a publication date and a version'})
            item['pids'] = item['pids'] or {'doi': {'identifier': '10.5072/zenodo.' + key}}
            item['published'] = True
            return self.send(202, self.shown(key))
        return self.send(404, {'message': f'{method} {path} is not part of this stand-in'})

    def do_GET(self):
        self.handle_request('GET')

    def do_POST(self):
        self.handle_request('POST')

    def do_PUT(self):
        self.handle_request('PUT')

    def do_DELETE(self):
        self.handle_request('DELETE')


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8799
    print(f'Stand-in for the Zenodo API on http://127.0.0.1:{port} · not Zenodo', flush=True)
    HTTPServer(('127.0.0.1', port), Handler).serve_forever()
