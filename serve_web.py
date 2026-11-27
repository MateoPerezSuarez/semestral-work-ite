"""Serve the web app (the ``web/`` folder) on http://localhost:3000.

Uses only the Python standard library, so no Node.js or npx is needed.
Run ``python serve_web.py`` from the project folder and stop it with Ctrl+C.
"""

import functools
import http.server
import webbrowser
from pathlib import Path

PORT = 3000
WEB_DIR = Path(__file__).resolve().parent / "web"


class Handler(http.server.SimpleHTTPRequestHandler):
    """Static file handler that always serves .js as JavaScript and never caches."""

    # Some Windows computers register .js as text/plain, which breaks
    # <script type="module">, so the type is set here explicitly.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html",
    }

    def end_headers(self):
        """Add a no-cache header, like ``http-server -c-1``."""
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main():
    """Start the server and open the app in the default browser."""
    handler = functools.partial(Handler, directory=str(WEB_DIR))
    with http.server.ThreadingHTTPServer(("localhost", PORT), handler) as server:
        url = f"http://localhost:{PORT}"
        print(f"Erasmus Budget web app running at {url} (Ctrl+C to stop)")
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            print("\nServer stopped.")


if __name__ == "__main__":
    main()
