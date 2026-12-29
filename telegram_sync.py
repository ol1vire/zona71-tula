from __future__ import annotations

import html
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

CHANNEL_USERNAME = "Tula_Zona71"
CHANNEL_BASE_URL = f"https://t.me/s/{CHANNEL_USERNAME}"
USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36"
)

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
TG_ASSETS_DIR = ROOT_DIR / "assets" / "tg"
CATALOG_JSON_PATH = DATA_DIR / "catalog.json"

SOLD_PATTERNS = [
    r"\bпродан[аоы]?\b",
    r"нет\s+в\s+наличии",
    r"\bснят[оа]?\s+с\s+продажи\b",
    r"❌",
]

SKIP_PATTERNS = [
    r"channel photo updated",
    r"доброе\s+утро",
    r"спокойной\s+ночи",
    r"запускаем\s+акцию",
]

# Объявления магазина. Проверяются только у постов без цены.
ANNOUNCEMENT_PATTERNS = [
    r"\bпраздник",
    r"\bс\s+новым\s+годом\b",
    r"\b(?:график|режим)\s+работы\b",
    r"\b(?:не\s+)?работаем\b",
    r"\bотдыхаем\b",
    r"\bвыходн(?:ой|ые|ых)\b",
    r"\bрозыгрыш",
    r"\bконкурс",
]

CATEGORY_RULES: list[tuple[str, list[str]]] = [
    ("Зарядки и аксессуары", [
        r"\bблок\s+питания\b", r"\bблок\s*\+\s*шнур\b", r"\bзарядк[аи]\b",
        r"\bбеспроводная\s+зарядк", r"\bкабель\b", r"\bшнур\b", r"\bчехол\b",
        r"\bстекл[оа]\b", r"\bmagsafe\b", r"\bpower\s*bank\b", r"\bповербанк\b", r"\bадаптер\b",
    ]),
    ("Очки", [
        r"\bочки\b", r"\bray[\s-]*ban\b", r"\bmeta\s+gen\b", r"\bсмарт[\s-]*очки\b",
    ]),
    ("Часы", [
        r"\bapple\s+watch\b", r"\bwatch\b", r"\bчасы\b", r"\bсмарт[\s-]*часы\b",
        r"\bнабор\s+6\s*в\s*1\b",
    ]),
    ("Колонки", [
        r"\bjbl\b", r"\bколонк[аи]\b", r"\bmarshall\b", r"\byandex\s+станц",
        r"\bалиса\b", r"\bflip\s*\d\b", r"\bcharge\s*\d\b", r"\bgo\s*\d\b",
    ]),
    ("Наушники", [
        r"\bairpods\b", r"\bнаушник[иа]\b", r"\bpods\b", r"\bbuds\b", r"\bгарнитур",
    ]),
    ("Ноутбуки и планшеты", [
        r"\bipad\b", r"\bmacbook\b", r"\bноутбук\b", r"\bпланшет\b", r"\bmatebook\b",
        r"\bpad\b", r"\btab\b",
    ]),
    ("Телефоны", [
        r"\biphone\b", r"\bайфон\b", r"\bpixel\b", r"\bsamsung\b", r"\bgalaxy\b",
        r"\bxiaomi\b", r"\bredmi\s+(?:note|a\d|c\d|\d)", r"\bpoco\b", r"\brealme\b",
        r"\binfinix\b", r"\bhonor\b", r"\btecno\b", r"\bhuawei\s+(?:p|mate|nova)",
        r"\boneplus\b", r"\bnothing\s+phone\b", r"\baction\s+\d+", r"\bсмартфон\b",
    ]),
]


class SyncError(RuntimeError):
    """Каталог не удалось получить целиком, сохранять его нельзя."""


def _http_get(url: str, timeout: int = 20) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return resp.read()


def _fetch_channel_page(url: str, attempts: int = 3) -> str:
    error: Exception | None = None
    for attempt in range(attempts):
        if attempt:
            time.sleep(2 * attempt)
        try:
            page = _http_get(url, timeout=20).decode("utf-8", errors="ignore")
            # Есть на любой странице ленты, даже пустой; нет на заглушках и ошибках.
            if "tgme_channel_history" in page:
                return page
            error = SyncError("в ответе нет ленты канала")
        except Exception as exc:
            error = exc
    raise SyncError(f"Telegram не ответил ({url}): {error}")


def _write_atomic(path: Path, data: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_name(path.name + ".part")
    try:
        tmp.write_bytes(data)
        os.replace(tmp, path)
    finally:
        tmp.unlink(missing_ok=True)


def _is_sold(text: str) -> bool:
    low = text.lower()
    head = "\n".join(low.splitlines()[:3])
    for pat in SOLD_PATTERNS:
        if re.search(pat, head, re.I):
            return True
    if re.search(r"\bпродан[аоы]?\b", low, re.I):
        return True
    return False


def _should_skip(text: str, has_media: bool) -> bool:
    if not text.strip() or not has_media:
        return True
    low = text.lower()
    for pat in SKIP_PATTERNS:
        if re.search(pat, low, re.I):
            return True
    return False


def _is_announcement(title: str, text: str, has_price: bool) -> bool:
    """Пост без цены считается товаром, только если товар назван в заголовке."""
    if has_price:
        return False
    if any(re.search(pat, text, re.I) for pat in ANNOUNCEMENT_PATTERNS):
        return True
    return not any(
        re.search(pat, title, re.I) for _, patterns in CATEGORY_RULES for pat in patterns
    )


def _detect_category(title: str, full_text: str) -> str:
    title_low = title.lower()
    for category, patterns in CATEGORY_RULES:
        for pat in patterns:
            if re.search(pat, title_low, re.I):
                return category
    full_low = full_text.lower()
    for category, patterns in CATEGORY_RULES:
        for pat in patterns:
            if re.search(pat, full_low, re.I):
                return category
    return "Другие гаджеты"


def _format_rub(num_str: str) -> str:
    digits = re.sub(r"\D", "", num_str)
    if not digits:
        return ""
    val = int(digits)
    return f"{val:,}".replace(",", " ") + " ₽"


def _parse_prices(text: str) -> tuple[str | None, str | None, int | None]:
    regular_price = None
    channel_price = None
    numeric_best = None

    m_chan = re.search(r"цена\s+для\s+канала\s*[:\-–]?\s*([\d\s]{3,10})", text, re.I)
    if m_chan:
        channel_price = _format_rub(m_chan.group(1))
        digits = re.sub(r"\D", "", m_chan.group(1))
        if digits:
            numeric_best = int(digits)

    m_reg = re.search(r"(?:^|\n)\s*цена\s*[:\-–]\s*([\d\s]{3,10})", text, re.I)
    if m_reg:
        regular_price = _format_rub(m_reg.group(1))
        digits = re.sub(r"\D", "", m_reg.group(1))
        if digits and numeric_best is None:
            numeric_best = int(digits)

    if not regular_price and not channel_price:
        m_any = re.search(r"([\d]{1,3}(?:[\s\u00a0]\d{3})+|\d{4,6})\s*(?:₽|руб|р\.)", text, re.I)
        if m_any:
            regular_price = _format_rub(m_any.group(1))
            digits = re.sub(r"\D", "", m_any.group(1))
            if digits:
                numeric_best = int(digits)

    return regular_price, channel_price, numeric_best


def _extract_title_and_bullets(text: str) -> tuple[str, list[str], str]:
    raw_lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
    title = ""
    bullets: list[str] = []
    desc_lines: list[str] = []

    for ln in raw_lines:
        clean_status = re.sub(r"^в\s+наличии\s*✅?\s*$", "", ln, flags=re.I).strip()
        if not clean_status:
            continue

        if not title:
            title = re.sub(r"\s*в\s+наличии\s*✅?\s*", " ", ln, flags=re.I).strip(" :-—–")
            continue

        if re.match(r"^(?:цена|цена\s+для\s+канала)\b", ln, re.I):
            continue

        if ln[0] in ("✅", "🪛", "•", "🔹", "🔸", "⚡", "👓", "🎁", "-", "—"):
            cleaned_bullet = ln.lstrip("•-— ").strip()
            if cleaned_bullet:
                bullets.append(cleaned_bullet)
        else:
            desc_lines.append(ln)

    if not title and raw_lines:
        title = raw_lines[0][:90]

    description = " ".join(desc_lines).strip()
    if not description and bullets:
        description = " · ".join([re.sub(r"^[^\wА-Яа-яЁё0-9]+", "", b).strip() for b in bullets[:3]])

    return title, bullets[:6], description


def _download_media(url: str, post_id: int, idx: int, ext: str = "jpg") -> str:
    # Ссылки Telegram меняются при каждой загрузке, поэтому в имени только номер поста.
    filename = f"tg_{post_id}_{idx}.{ext}"
    local_path = TG_ASSETS_DIR / filename
    min_size = 5000 if ext == "mp4" else 1000
    if not local_path.exists() or local_path.stat().st_size < min_size:
        try:
            raw = _http_get(url, timeout=20)
            if len(raw) < min_size:
                return url
            _write_atomic(local_path, raw)
        except Exception:
            return url
    return f"assets/tg/{filename}"


def _remove_unused_media(items: list[dict[str, Any]]) -> None:
    """Удаляет файлы постов, которых больше нет в каталоге, и старые дубли."""
    used = {Path(m["src"]).name for it in items for m in it["media"]}
    for path in TG_ASSETS_DIR.glob("tg_*"):
        if path.name in used:
            continue
        try:
            path.unlink()
        except OSError as exc:  # на Windows файл может быть открыт посетителем
            print(f"[telegram_sync] {path.name}: {exc}")


def _extract_media_from_chunk(chunk: str) -> tuple[list[str], list[str]]:
    photo_blocks = re.findall(
        r'tgme_widget_message_photo_wrap[^>]*style="[^"]*background-image:url\(\'([^\']+)\'\)',
        chunk,
        re.S,
    )
    video_urls = re.findall(r'<video[^>]+src="([^"]+)"', chunk, re.S)
    video_thumbs = re.findall(
        r'tgme_widget_message_video_thumb[^>]*style="[^"]*background-image:url\(\'([^\']+)\'\)',
        chunk,
        re.S,
    )
    photos = list(dict.fromkeys([u for u in photo_blocks if "telesco.pe" in u or "cdn" in u]))
    videos = list(dict.fromkeys([u for u in video_urls if "telesco.pe" in u or "cdn" in u]))
    if not photos and not videos and video_thumbs:
        photos = list(dict.fromkeys([u for u in video_thumbs if "telesco.pe" in u or "cdn" in u]))
    return photos, videos


def sync_telegram_catalog(max_pages: int = 12, max_photos_per_item: int = 8) -> dict[str, Any]:
    seen_ids: set[int] = set()
    items: list[dict[str, Any]] = []
    promo_banner: str | None = None
    before: int | None = None

    for _ in range(max_pages):
        url = f"{CHANNEL_BASE_URL}?before={before}" if before else CHANNEL_BASE_URL
        page_html = _fetch_channel_page(url)

        chunks = page_html.split("tgme_widget_message_wrap")[1:]
        if not chunks:
            break

        min_id: int | None = None
        for chunk in chunks:
            post_m = re.search(rf'data-post="{CHANNEL_USERNAME}/(\d+)"', chunk)
            if not post_m:
                continue
            pid = int(post_m.group(1))
            if min_id is None or pid < min_id:
                min_id = pid
            if pid in seen_ids:
                continue
            seen_ids.add(pid)

            date_m = re.search(r'datetime="([^"]+)"', chunk)
            dt_iso = date_m.group(1) if date_m else ""

            text_m = re.search(r"tgme_widget_message_text[^>]*>(.*?)</div>", chunk, re.S)
            raw_text = re.sub(r"<br\s*/?>", "\n", text_m.group(1)) if text_m else ""
            text = html.unescape(re.sub(r"<[^>]+>", "", raw_text)).strip()

            if not promo_banner and re.search(r"акци[яю]|дарим\s+защитное\s+стекло", text, re.I):
                lines = [ln.strip() for ln in text.splitlines() if ln.strip()]
                if lines:
                    promo_banner = " — ".join(lines[:2])

            raw_photos, raw_videos = _extract_media_from_chunk(chunk)
            if _should_skip(text, bool(raw_photos or raw_videos)):
                continue
            if _is_sold(text):
                continue

            title, bullets, description = _extract_title_and_bullets(text)
            reg_price, chan_price, price_num = _parse_prices(text)
            if _is_announcement(title, text, bool(reg_price or chan_price)):
                continue
            category = _detect_category(title, text)

            media_entries: list[dict[str, str]] = []
            for idx, u in enumerate(raw_photos[:max_photos_per_item]):
                local_src = _download_media(u, pid, idx, "jpg")
                media_entries.append({"type": "image", "src": local_src})

            for idx, u in enumerate(raw_videos[:2]):
                local_src = _download_media(u, pid, idx, "mp4")
                media_entries.append({"type": "video", "src": local_src})

            if not media_entries:
                continue

            photo_list = [m["src"] for m in media_entries if m["type"] == "image"]
            first_media = media_entries[0]

            items.append({
                "id": pid,
                "postUrl": f"https://t.me/{CHANNEL_USERNAME}/{pid}",
                "date": dt_iso[:10] if dt_iso else "",
                "category": category,
                "title": title,
                "description": description,
                "bullets": bullets,
                "price": reg_price,
                "channelPrice": chan_price,
                "priceNumeric": price_num,
                "media": media_entries,
                "photos": photo_list,
                "image": first_media["src"],
                "mediaType": first_media["type"],
                "inStock": True,
            })

        if min_id is None or min_id == before:
            break
        before = min_id

    if not items:
        raise SyncError("в канале не найдено ни одного товара")

    items.sort(key=lambda x: x["id"], reverse=True)

    preferred_order = [
        "Телефоны",
        "Часы",
        "Колонки",
        "Наушники",
        "Очки",
        "Ноутбуки и планшеты",
        "Зарядки и аксессуары",
        "Другие гаджеты",
    ]
    cat_counts: dict[str, int] = {}
    for it in items:
        cat_counts[it["category"]] = cat_counts.get(it["category"], 0) + 1

    categories = [
        {"name": cat, "count": cat_counts[cat]}
        for cat in preferred_order
        if cat in cat_counts
    ]

    payload = {
        "source": f"https://t.me/{CHANNEL_USERNAME}",
        "updatedAt": datetime.now(timezone.utc).isoformat(),
        "totalInStock": len(items),
        "promoBanner": promo_banner,
        "categories": categories,
        "items": items,
    }

    _write_atomic(CATALOG_JSON_PATH, json.dumps(payload, ensure_ascii=False, indent=2).encode("utf-8"))
    _remove_unused_media(items)
    return payload


if __name__ == "__main__":
    t0 = time.time()
    result = sync_telegram_catalog()
    print(f"Synced {result['totalInStock']} items in {time.time() - t0:.1f}s: {result['categories']}")
