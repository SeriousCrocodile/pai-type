#!/usr/bin/env python3
"""Fetch and curate 9 royalty-free landscape Thailand photos from Wikimedia Commons."""

from __future__ import annotations

import io
import json
import re
import time
from pathlib import Path
from typing import Any

import requests
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "photos"
QA_DIR = ROOT / "data" / "qa"
MANIFEST_PATH = QA_DIR / "photos_manifest.json"
CONTACT_SHEET_PATH = QA_DIR / "photos_contact_sheet.png"

API_URL = "https://commons.wikimedia.org/w/api.php"
HEADERS = {
    "User-Agent": "PaiTypePhotoFinder/1.0 (https://github.com/SeriousCrocodile/pai-type)"
}

ALLOWED_LICENSES = (
    "cc0",
    "cc-by",
    "cc by",
    "public domain",
    "pd-",
    "pd ",
)

BAD_TITLE_TERMS = (
    "map",
    "logo",
    "flag",
    "icon",
    "coat of arms",
    "diagram",
    "chart",
    "plan",
    "banner",
    "poster",
    "stamp",
    "seal",
    "route",
    "locator",
    "svg",
    "sign",
    "plaque",
    "ticket",
    "book",
    "document",
    "portrait",
    "selfie",
    "wiki",
    "logo",
    "screenshot",
    "collage",
    "montage",
    "food",
    "dish",
    "meal",
    "statue closeup",
    "painting",
    "drawing",
    "illustration",
)

GOOD_HINT_TERMS = (
    "landscape",
    "sunset",
    "sunrise",
    "river",
    "valley",
    "mountain",
    "mountains",
    "mist",
    "fog",
    "bay",
    "view",
    "aerial",
    "skyline",
    "dawn",
    "dusk",
    "panorama",
    "coast",
    "sea",
    "bridge",
    "lake",
    "canal",
    "forest",
    "hills",
    "water",
    "rice",
    "temple",
    "wat arun",
    "islands",
    "karst",
    "beach",
)

TARGETS: list[dict[str, Any]] = [
    {
        "id": "pai",
        "name": "Pai",
        "region": "North",
        "defaultDim": 32,
        "queries": [
            "Pai canyon Thailand",
            "Pai Mae Hong Son valley",
            "Pai Thailand sunset mountains",
            "Mae Hong Son mist mountains Thailand",
        ],
        "preferred_titles": [],
    },
    {
        "id": "chiang-mai",
        "name": "Chiang Mai",
        "region": "North",
        "defaultDim": 34,
        "queries": [
            "Doi Inthanon View mountains Thailand",
            "Chiang Mai mountains sunrise mist",
            "Doi Suthep Chiang Mai view",
        ],
        "preferred_titles": [
            "File:Doi Inthanon, View of the mountains, Thailand.jpg",
        ],
    },
    {
        "id": "nan",
        "name": "Nan",
        "region": "North",
        "defaultDim": 30,
        "queries": [
            "Nan province Thailand mountains",
            "Doi Samer Dao Nan Thailand",
            "Pua Nan Thailand rice fields",
            "Bo Kluea Nan Thailand",
        ],
        "preferred_titles": [],
    },
    {
        "id": "bangkok",
        "name": "Bangkok",
        "region": "Central",
        "defaultDim": 36,
        "queries": [
            "Wat Arun Chao Phraya sunset",
            "Bangkok skyline river twilight",
            "Chao Phraya river Bangkok view",
        ],
        "preferred_titles": [
            "File:Wat Arun Temple Of Dawn (121412175).jpeg",
            "File:Wat Arun Ratchawararam and the Royal Barge Procession.jpg",
        ],
    },
    {
        "id": "mekong",
        "name": "Mekong",
        "region": "Isan",
        "defaultDim": 30,
        "queries": [
            "Mekong river Thailand sunset",
            "Mekong river Nong Khai",
            "Mekong river Chiang Khan",
            "Mekong river Nakhon Phanom",
            "Sam Phan Bok Ubon Ratchathani",
        ],
        "preferred_titles": [],
    },
    {
        "id": "samut-sakhon",
        "name": "Samut Sakhon",
        "region": "Central",
        "defaultDim": 32,
        "queries": [
            "Samut Sakhon river boats",
            "Samut Sakhon Thailand",
            "Tha Chin river Thailand",
            "Mae Klong river Samut Songkhram",
            "Salt pan Samut Sakhon Thailand",
        ],
        "preferred_titles": [],
    },
    {
        "id": "phuket",
        "name": "Phuket",
        "region": "South",
        "defaultDim": 34,
        "queries": [
            "Phuket landscape Thailand",
            "Promthep Cape Phuket sunset",
            "Karon Beach Phuket sunset",
            "Phuket view bay Thailand",
        ],
        "preferred_titles": [
            "File:Phuket, Thailand December 2021 - Landscape.jpg",
            "File:Sunset at Karon Beach, Phuket, Thailand 4.JPG",
        ],
    },
    {
        "id": "krabi",
        "name": "Krabi",
        "region": "South",
        "defaultDim": 30,
        "queries": [
            "Phang Nga Bay river Thailand",
            "Koh Yao Noi Phang Nga Bay sunrise",
            "Railay Beach Krabi Thailand",
            "Krabi limestone cliffs sea",
        ],
        "preferred_titles": [
            "File:Sunrise, Koh Yao Noi (island), Phang Nga Bay, Thailand.jpg",
            "File:Phang Nga Bay, River, Thailand.jpg",
        ],
    },
    {
        "id": "songkhla",
        "name": "Songkhla",
        "region": "South",
        "defaultDim": 32,
        "queries": [
            "Songkhla Lake Thailand",
            "Thale Noi lake Phatthalung sunrise",
            "Songkhla beach Thailand sunset",
            "Hat Yai Songkhla view",
            "Samila beach Songkhla",
        ],
        "preferred_titles": [],
    },
]


def strip_html(text: str) -> str:
    return re.sub(r"<[^>]+>", "", text or "").strip()


def normalize_license(meta: dict[str, Any]) -> str | None:
    lic = meta.get("LicenseShortName", {}).get("value", "").strip()
    if not lic:
        lic = meta.get("UsageTerms", {}).get("value", "").strip()
    low = lic.lower()
    if any(tok in low for tok in ("noncommercial", "nc-", " nc", "noderiv", "-nd", "fair use")):
        return None
    if any(tok in low for tok in ALLOWED_LICENSES):
        return lic
    return None


def score_candidate(title: str, info: dict[str, Any], preferred: set[str]) -> float | None:
    if info.get("mime") != "image/jpeg":
        return None
    w = int(info.get("width") or 0)
    h = int(info.get("height") or 0)
    if w < 1200 or h < 700:
        return None
    ratio = w / h
    if ratio < 1.25 or ratio > 2.25:
        return None

    low_title = title.lower()
    if any(bad in low_title for bad in BAD_TITLE_TERMS):
        return None

    meta = info.get("extmetadata") or {}
    lic = normalize_license(meta)
    if not lic:
        return None

    desc = strip_html(meta.get("ImageDescription", {}).get("value", "")).lower()
    hay = f"{low_title} {desc}"
    if any(bad in hay for bad in ("collage", "map of", "locator map", "watermark", "screenshot", "infographic")):
        return None

    score = 0.0
    if title in preferred:
        score += 100.0
    # Ideal landscape framing around 1.45-1.65 (3:2 to 16:10)
    score += max(0.0, 20.0 - abs(ratio - 1.52) * 30.0)
    # Resolution bonus
    if w >= 2000:
        score += 10.0
    if w >= 3000:
        score += 5.0
    # Editorial mood bonus
    for term in GOOD_HINT_TERMS:
        if term in hay:
            score += 4.0
    if "sunset" in hay or "sunrise" in hay or "dawn" in hay or "mist" in hay or "aerial" in hay:
        score += 8.0
    if "cc0" in lic.lower() or "public domain" in lic.lower():
        score += 4.0
    elif "cc by 4" in lic.lower() or "cc by 3" in lic.lower() or "cc by 2" in lic.lower():
        score += 3.0
    return score


def fetch_pages_by_titles(titles: list[str]) -> list[dict[str, Any]]:
    if not titles:
        return []
    params = {
        "action": "query",
        "format": "json",
        "titles": "|".join(titles),
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": 1600,
    }
    resp = requests.get(API_URL, params=params, headers=HEADERS, timeout=25)
    resp.raise_for_status()
    pages = resp.json().get("query", {}).get("pages", {})
    return list(pages.values())


def search_commons(query: str, limit: int = 12) -> list[dict[str, Any]]:
    params = {
        "action": "query",
        "format": "json",
        "generator": "search",
        "gsrnamespace": 6,
        "gsrsearch": query,
        "gsrlimit": limit,
        "prop": "imageinfo",
        "iiprop": "url|size|mime|extmetadata",
        "iiurlwidth": 1600,
    }
    resp = requests.get(API_URL, params=params, headers=HEADERS, timeout=25)
    resp.raise_for_status()
    pages = resp.json().get("query", {}).get("pages", {})
    return list(pages.values())


def download_and_save(url: str, out_path: Path) -> tuple[int, int, int]:
    resp = requests.get(url, headers=HEADERS, timeout=40)
    resp.raise_for_status()
    img = Image.open(io.BytesIO(resp.content)).convert("RGB")
    if img.width > 1600:
        new_h = round(img.height * (1600 / img.width))
        img = img.resize((1600, new_h), Image.Resampling.LANCZOS)
    img.save(out_path, format="JPEG", quality=82, optimize=True, progressive=True)
    size_kb = round(out_path.stat().st_size / 1024)
    return img.width, img.height, size_kb


def build_contact_sheet(records: list[dict[str, Any]]) -> None:
    cols, rows = 3, 3
    cell_w, cell_h = 640, 420
    pad = 16
    sheet_w = cols * cell_w + (cols + 1) * pad
    sheet_h = rows * cell_h + (rows + 1) * pad
    sheet = Image.new("RGB", (sheet_w, sheet_h), (12, 16, 14))
    draw = ImageDraw.Draw(sheet)

    try:
        font = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 22)
        small = ImageFont.truetype("/System/Library/Fonts/Helvetica.ttc", 15)
    except OSError:
        font = ImageFont.load_default()
        small = ImageFont.load_default()

    for idx, rec in enumerate(records[:9]):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (cell_w + pad)
        y0 = pad + r * (cell_h + pad)
        img_path = OUT_DIR / f"{rec['id']}.jpg"
        if img_path.exists():
            im = Image.open(img_path).convert("RGB")
            # Cover crop to cell_w x (cell_h - 60)
            tw, th = cell_w, cell_h - 56
            src_ratio = im.width / im.height
            dst_ratio = tw / th
            if src_ratio > dst_ratio:
                crop_w = int(im.height * dst_ratio)
                left = (im.width - crop_w) // 2
                im = im.crop((left, 0, left + crop_w, im.height))
            else:
                crop_h = int(im.width / dst_ratio)
                top = (im.height - crop_h) // 2
                im = im.crop((0, top, im.width, top + crop_h))
            im = im.resize((tw, th), Image.Resampling.LANCZOS)
            sheet.paste(im, (x0, y0))
        else:
            draw.rectangle([x0, y0, x0 + cell_w, y0 + cell_h - 56], fill=(40, 20, 20))

        draw.rectangle([x0, y0 + cell_h - 56, x0 + cell_w, y0 + cell_h], fill=(20, 26, 22))
        label = f"{rec['name']} ({rec['region']})  |  {rec['width']}x{rec['height']}  {rec['sizeKb']}KB"
        sub = f"{rec['license']}  ·  {rec['credit'][:46]}"
        draw.text((x0 + 12, y0 + cell_h - 50), label, fill=(244, 245, 240), font=font)
        draw.text((x0 + 12, y0 + cell_h - 24), sub, fill=(170, 185, 175), font=small)

    sheet.save(CONTACT_SHEET_PATH, format="PNG")


def pick_photo(target: dict[str, Any], used_titles: set[str]) -> dict[str, Any] | None:
    preferred = set(target.get("preferred_titles") or [])
    candidates: list[tuple[float, str, dict[str, Any]]] = []

    if preferred:
        try:
            for page in fetch_pages_by_titles(list(preferred)):
                title = page.get("title", "")
                if title in used_titles:
                    continue
                infos = page.get("imageinfo") or []
                if not infos:
                    continue
                sc = score_candidate(title, infos[0], preferred)
                if sc is not None:
                    candidates.append((sc, title, infos[0]))
        except Exception as exc:
            print(f"  WARN preferred lookup failed for {target['id']}: {exc}")

    for q in target["queries"]:
        try:
            pages = search_commons(q, limit=12)
            for page in pages:
                title = page.get("title", "")
                if title in used_titles:
                    continue
                infos = page.get("imageinfo") or []
                if not infos:
                    continue
                sc = score_candidate(title, infos[0], preferred)
                if sc is not None:
                    candidates.append((sc, title, infos[0]))
            time.sleep(0.35)
        except Exception as exc:
            print(f"  WARN search '{q}' failed: {exc}")

    if not candidates:
        return None

    # Deduplicate by title keeping highest score
    best_by_title: dict[str, tuple[float, dict[str, Any]]] = {}
    for sc, title, info in candidates:
        if title not in best_by_title or sc > best_by_title[title][0]:
            best_by_title[title] = (sc, info)

    ranked = sorted(best_by_title.items(), key=lambda kv: kv[1][0], reverse=True)
    for title, (sc, info) in ranked[:5]:
        dl_url = info.get("thumburl") or info.get("url")
        if not dl_url:
            continue
        meta = info.get("extmetadata") or {}
        artist = strip_html(meta.get("Artist", {}).get("value", "")) or "Wikimedia Commons"
        artist = re.sub(r"\s+", " ", artist)
        if len(artist) > 52:
            artist = artist[:49].rstrip() + "..."
        lic = normalize_license(meta) or "CC"
        out_path = OUT_DIR / f"{target['id']}.jpg"
        try:
            w, h, size_kb = download_and_save(dl_url, out_path)
            used_titles.add(title)
            return {
                "id": target["id"],
                "name": target["name"],
                "region": target["region"],
                "defaultDim": target["defaultDim"],
                "title": title,
                "credit": artist,
                "license": lic,
                "sourceUrl": info.get("descriptionurl", ""),
                "width": w,
                "height": h,
                "sizeKb": size_kb,
                "score": round(sc, 1),
            }
        except Exception as exc:
            print(f"  WARN download failed for {title}: {exc}")
            continue
    return None


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    QA_DIR.mkdir(parents=True, exist_ok=True)
    used_titles: set[str] = set()
    records: list[dict[str, Any]] = []

    for target in TARGETS:
        print(f"Fetching {target['id']} ({target['name']})...")
        rec = pick_photo(target, used_titles)
        if rec:
            print(
                f"  OK  {rec['title']}  ({rec['width']}x{rec['height']}, {rec['sizeKb']}KB, {rec['license']}, score={rec['score']})"
            )
            records.append(rec)
        else:
            print(f"  FAIL no suitable photo found for {target['id']}")

    MANIFEST_PATH.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    build_contact_sheet(records)
    print(f"\nSaved {len(records)}/{len(TARGETS)} photos to {OUT_DIR}")
    print(f"Contact sheet: {CONTACT_SHEET_PATH}")


if __name__ == "__main__":
    main()
