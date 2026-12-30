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
REFRESH_COOLDOWN_SECONDS = 300  # не чаще одной загрузки из Telegram за это время
EMPTY_RETRY_SECONDS = 30  # то же, пока каталога ещё нет совсем

# Наружу отдаётся только перечисленное здесь.
PUBLIC_FILES = {
    "index.html",
    "styles.css",
    "script.js",
    "js/data.js",
    "favicon.svg",
    "robots.txt",
    "sitemap.xml",
    "data/catalog.json",
}
PUBLIC_MEDIA_DIRS = {"assets/real", "assets/tg"}
PUBLIC_MEDIA_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".svg", ".mp4"}

_lock = threading.Lock()
_last_sync_ts = 0.0
_last_attempt: float | None = None
_cached_payload: dict | None = None


def _load_initial_cache() -> None:
    global _cached_payload, _last_sync_ts
    try:
        payload = json.loads(CATALOG_JSON_PATH.read_text(encoding="utf-8"))
        if payload.get("items"):
            _cached_payload = payload
            _last_sync_ts = CATALOG_JSON_PATH.stat().st_mtime
    except Exception as exc:
        print(f"[server] no saved catalog: {exc}")


def _sync_allowed() -> bool:
    cooldown = EMPTY_RETRY_SECONDS if _cached_payload is None else REFRESH_COOLDOWN_SECONDS
    return _last_attempt is None or time.monotonic() - _last_attempt >= cooldown


def _sync() -> None:
    """Загружает каталог, если пауза прошла. При ошибке остаются прежние данные."""
    global _cached_payload, _last_sync_ts, _last_attempt
    with _lock:
        # Пока ждали блокировку, каталог мог обновить другой запрос.
        if not _sync_allowed():
            return
        try:
            _cached_payload = sync_telegram_catalog()
            _last_sync_ts = time.time()
        except Exception as exc:
            print(f"[server] sync error: {exc}")
        finally:
            _last_attempt = time.monotonic()


def _refresh_catalog_async() -> None:
    if _sync_allowed() and not _lock.locked():
        threading.Thread(target=_sync, daemon=True).start()


def get_catalog(force: bool = False) -> dict | None:
    if force or _cached_payload is None:
        _sync()
    elif time.time() - _last_sync_ts > CACHE_TTL_SECONDS:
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

    def _send_catalog(self, force: bool) -> None:
        payload = get_catalog(force=force)
        if payload is None:
            self._send_json({"error": "Каталог временно недоступен"}, 503)
        else:
            self._send_json(payload)

    def _is_public(self) -> bool:
        try:
            rel = Path(self.translate_path(self.path)).relative_to(ROOT_DIR)
        except ValueError:
            return False
        name = rel.as_posix()
        return (
            name == "."
            or name in PUBLIC_FILES
            or (
                rel.parent.as_posix() in PUBLIC_MEDIA_DIRS
                and rel.suffix.lower() in PUBLIC_MEDIA_EXTENSIONS
            )
        )

    def send_head(self):
        # Через send_head проходят и GET, и HEAD.
        if not self._is_public():
            self.send_error(404, "Not Found")
            return None
        return super().send_head()

    def do_GET(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/favicon.ico":
            self.send_response(302)
            self.send_header("Location", "/assets/real/logo.svg")
            self.end_headers()
            return
        if parsed.path == "/api/catalog":
            self._send_catalog(force=False)
            return
        super().do_GET()

    def do_POST(self) -> None:
        parsed = urlparse(self.path)
        if parsed.path == "/api/catalog/refresh":
            self._send_catalog(force=True)
            return
        self.send_error(404, "Not Found")


if __name__ == "__main__":
    _load_initial_cache()
    _refresh_catalog_async()

    server = ThreadingHTTPServer(("0.0.0.0", PORT), Zona71Handler)
    print(f"Zona 71 running at http://localhost:{PORT}")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()
