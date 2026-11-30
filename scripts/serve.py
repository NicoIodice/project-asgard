"""Local dev server: like `python -m http.server`, but tells the browser to re-check every file on each load
(Cache-Control: no-cache), so edited or swapped images and JSON show up on a normal reload.
Usage (from the project root): python scripts/serve.py [port]   (default 8600)"""
import http.server
import sys


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 8600
print(f'Serving at http://localhost:{port}/  (Ctrl+C to stop)')
http.server.ThreadingHTTPServer(('127.0.0.1', port), NoCacheHandler).serve_forever()
