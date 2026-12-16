"""Local dev server: like `python -m http.server`, but tells the browser to re-check every file on each load
(Cache-Control: no-cache), so edited or swapped images and JSON show up on a normal reload.

It also keeps your progress in a file: GET / PUT /__progress read and write local/progress.json (git-ignored).
The app writes it on every save and, at startup, keeps whichever copy (browser or file) has the newer "savedAt".
Before the first write of each day the previous file is copied to local/backups/progress-YYYY-MM-DD.json.

Usage (from the project root): python scripts/serve.py [port]   (default 8600). Listens on 127.0.0.1 only."""
import datetime
import http.server
import json
import os
import shutil
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LOCAL = os.environ.get('ASGARD_LOCAL_DIR') or os.path.join(ROOT, 'local')   # the tests point this at a temp folder
PROGRESS = os.path.join(LOCAL, 'progress.json')
ENDPOINT = '/__progress'
MAX_BYTES = 20 * 1024 * 1024


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT, **kwargs)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def _is_endpoint(self):
        return self.path.split('?')[0].endswith(ENDPOINT)

    def _reply(self, code, body=b'', ctype='application/json'):
        self.send_response(code)
        self.send_header('X-Progress-File', '1')   # tells the app it can sync to the file
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self._is_endpoint():
            return super().do_GET()
        if not os.path.exists(PROGRESS):
            return self._reply(404, b'{}')
        with open(PROGRESS, 'rb') as f:
            self._reply(200, f.read())

    def do_PUT(self):
        if not self._is_endpoint():
            return self._reply(405, b'{"error":"method not allowed"}')
        n = int(self.headers.get('Content-Length') or 0)
        if not 0 < n <= MAX_BYTES:
            return self._reply(413, b'{"error":"empty or too large"}')
        body = self.rfile.read(n)
        try:
            data = json.loads(body)
            assert isinstance(data, dict) and isinstance(data.get('settings'), dict)
        except Exception:
            return self._reply(400, b'{"error":"not a progress object"}')
        os.makedirs(os.path.join(LOCAL, 'backups'), exist_ok=True)
        backup = os.path.join(LOCAL, 'backups', f'progress-{datetime.date.today().isoformat()}.json')
        if os.path.exists(PROGRESS) and not os.path.exists(backup):
            shutil.copy2(PROGRESS, backup)
        fd, tmp = tempfile.mkstemp(dir=LOCAL, suffix='.tmp')   # write then rename: never a half-written file
        with os.fdopen(fd, 'wb') as f:
            f.write(body)
        os.replace(tmp, PROGRESS)
        self._reply(204)

    def handle(self):
        try:
            super().handle()
        except (ConnectionAbortedError, ConnectionResetError, BrokenPipeError):
            pass   # the browser closed the tab or cancelled a download: nothing to do

    def log_message(self, fmt, *args):
        if self._is_endpoint() and self.command == 'PUT':
            return   # one per save: too chatty
        super().log_message(fmt, *args)


class Server(http.server.ThreadingHTTPServer):
    # The default backlog (5) refuses connections when the page asks for its ~40 modules and data files at once
    # (a refused module stops the app from starting); several browser tabs or test workers make that likely.
    request_queue_size = 128
    daemon_threads = True


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8600
    print(f'Serving at http://localhost:{port}/  (Ctrl+C to stop) · progress file: {PROGRESS}')
    Server(('127.0.0.1', port), Handler).serve_forever()
