"""Verify the Vercel build at the domain root, without Vite middleware."""
import json
import os
import runpy
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

accounts = '--accounts' in sys.argv
folder = '.test-results/account' if accounts else 'dist-vercel'

headers = json.loads(Path('vercel.json').read_text())['headers'][0]['headers']

class StaticSite(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=folder, **kwargs)

    def end_headers(self):
        for header in headers:
            key, value = header['key'], header['value']
            if key == 'Content-Security-Policy':
                if '--report' in sys.argv:
                    key += '-Report-Only'
                if accounts:
                    value = value.replace('https://aoqtufdrhryndprupgxc.supabase.co', 'https://gamelog-test.invalid')
            self.send_header(key, value)
        super().end_headers()

    def log_message(self, *args):
        pass

assert (Path(folder) / 'index.html').exists(), 'Run npm run build:vercel first'
with ThreadingHTTPServer(('127.0.0.1', 0), StaticSite) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    os.environ['GAMELOG_URL'] = f'http://127.0.0.1:{server.server_port}/'
    try:
        paths = ['tests/seo.py', 'tests/security.py']
        if '--security' not in sys.argv:
            paths.extend(['tests/explore.py', 'tests/flows.py', 'tests/profile.py', 'tests/catalog.py'])
        for path in (['tests/accounts.py'] if accounts else paths):
            runpy.run_path(path, run_name='__main__')
    finally:
        server.shutdown()
