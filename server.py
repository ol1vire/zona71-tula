from __future__ import annotations

import json
import os
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from telegram_sync import CATALOG_JSON_PATH, sync_telegram_catalog

ROOT_DIR = Path(__file__).resolve().parent
PORT = int(os.environ.get("PORT", "8091"))
CACHE_TTL_SECONDS = 600

_lock = threading.Lock()
_last_sync_ts = 0.0
_cached_payload: dict | None = None


def _load_initial_cache() -> None:
    global _cached_payload, _last_sync_ts
    if CATALOG_JSON_PATH.exists():
        try:
            _cached_payload = json.loads(CATALOG_JSON_PATH.read_text(encoding="utf-8"))
            _last_sync_ts = CATALOG_JSON_PATH.stat().st_mtime
        except Exception:
            _cached_payload = None


def _refresh_catalog_async() -> None:
    def _worker() -> None:
        global _cached_payload, _last_sync_ts
        with _lock:
            try:
                _cached_payload = sync_telegram_catalog()
                _last_sync_ts = time.time()
            except Exception as exc:
                print(f"[server] sync error: {exc}")

    threading.Thread(target=_worker, daemon=True).start()


def get_catalog(force: bool = False) -> dict:
    global _cached_payload, _last_sync_ts
    now = time.time()

    if force or _cached_payload is None:
        with _lock:
            _cached_payload = sync_telegram_catalog()
            _last_sync_ts = time.time()
            return _cached_payload

    if now - _last_sync_ts > CACHE_TTL_SECONDS:
        _refresh_catalog_async()

    return _cached_payload


class Zona71Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT_DIR), **kwargs)

    def _send_json(self, data: dict, status: int = 200) -> None:
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/favicon.ico":
            self.send_response(302)
            self.send_header("Location", "/favicon.svg")
            self.end_headers()
            return
        if parsed.path == "/api/catalog":
            try:
                payload = get_catalog(force=False)
                self._send_json(payload, 200)
            except Exception as exc:
                self._send_json({"error": str(exc)}, 500)
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/catalog/refresh":
            try:
                payload = get_catalog(force=True)
                self._send_json(payload, 200)
            except Exception as exc:
                self._send_json({"error": str(exc)}, 500)
            return
        self.send_error(404, "Not Found")


if __name__ == "__main__":
    _load_initial_cache()
    if _cached_payload is None:
        get_catalog(force=True)
    else:
        _refresh_catalog_async()

    server = ThreadingHTTPServer(("0.0.0.0", PORT), Zona71Handler)
    print(f"Zona 71 running at http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
