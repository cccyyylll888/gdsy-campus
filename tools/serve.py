"""A read-only local preview. Serve only the packed viewer, on this computer."""

from pathlib import Path
from urllib.parse import urlsplit
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import re
import sys

SITE = Path(__file__).resolve().parents[1] / ".build/site"
PUBLIC = re.compile(
    r"^/(?:index\.html|version\.json|assets/[a-f0-9]{22}\.(?:bin|webp|css|js|svg))?$"
)


class Viewer(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(SITE), **kwargs)

    def do_GET(self):
        if self.valid():
            super().do_GET()

    def do_HEAD(self):
        if self.valid():
            super().do_HEAD()

    def log_message(self, fmt, *args):
        pass

    def valid(self):
        path = urlsplit(self.path).path
        if not PUBLIC.fullmatch(path):
            self.send_error(404)
            return False
        target = SITE / (path.lstrip("/") or "index.html")
        if not target.is_file() or target.resolve() != target:
            self.send_error(404)
            return False
        return True

    def end_headers(self):
        self.send_header(
            "Cache-Control",
            "public,max-age=31536000,immutable"
            if self.path.startswith("/assets/")
            else "no-store",
        )
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        super().end_headers()

    def guess_type(self, path):
        return {
            ".js": "text/javascript; charset=utf-8",
            ".json": "application/json",
            ".webp": "image/webp",
            ".svg": "image/svg+xml",
            ".css": "text/css; charset=utf-8",
        }.get(Path(path).suffix, super().guess_type(path))


def server(port=8186):
    return ThreadingHTTPServer(("127.0.0.1", port), Viewer)


if __name__ == "__main__":
    if not (SITE / "index.html").is_file():
        sys.exit("Run python tools/build.py first.")
    with server() as http:
        print("http://127.0.0.1:8186/", flush=True)
        http.serve_forever()
