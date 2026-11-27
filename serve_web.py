"""Serve the web app (``web/``) on http://localhost:3000."""

import functools
import http.server
import webbrowser
from pathlib import Path

PORT = 3000
WEB_DIR = Path(__file__).resolve().parent / "web"


class Handler(http.server.SimpleHTTPRequestHandler):
    """Static file handler with fixed MIME types and no caching."""

    # Windows may map .js to text/plain, which breaks ES modules.
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".css": "text/css",
        ".html": "text/html",
    }

    def end_headers(self):
        """Add a no-cache header."""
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
