"""Verify the Pages build under a repository path, without Vite middleware."""
import os
import runpy
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

class Pages(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory='dist-pages', **kwargs)

    def do_GET(self):
        if not self.path.startswith('/Gamelist/'):
            self.send_error(404)
            return
        self.path = self.path[len('/Gamelist'):]
        super().do_GET()

    def log_message(self, *args):
        pass

assert Path('dist-pages/index.html').exists(), 'Run npm run build:pages first'
with ThreadingHTTPServer(('127.0.0.1', 0), Pages) as server:
    threading.Thread(target=server.serve_forever, daemon=True).start()
    os.environ['GAMELOG_URL'] = f'http://127.0.0.1:{server.server_port}/Gamelist/'
    try:
        for path in ['tests/explore.py', 'tests/flows.py']:
            runpy.run_path(path, run_name='__main__')
    finally:
        server.shutdown()
