"""Verify the Vercel build at the domain root, without Vite middleware."""
import os
import runpy
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

accounts = '--accounts' in sys.argv
folder = '.test-results/account' if accounts else 'dist-vercel'

class StaticSite(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=folder, **kwargs)

    def log_message(self, *args):
        pass

assert (Path(folder) / 'index.html').exists(), 'Run npm run build:vercel first'
with ThreadingHTTPServer(('127.0.0.1', 0), StaticSite) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    os.environ['GAMELOG_URL'] = f'http://127.0.0.1:{server.server_port}/'
    try:
        for path in (['tests/accounts.py'] if accounts else ['tests/explore.py', 'tests/flows.py']):
            runpy.run_path(path, run_name='__main__')
    finally:
        server.shutdown()
