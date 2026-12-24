#!/usr/bin/env python3
"""Extract real Thai movement corridors from OpenStreetMap Overpass API.

Queries 16 corridors across 4 regions (North, Isan, Central, South) and 13
province/city hubs in Thailand, caches raw Overpass JSON responses under
data/raw_osm/, stitches adjacent OSM ways into continuous polylines (roads,
rivers, and khlongs only — ZERO coastlines), computes haversine length and
sinuosity, and writes data/processed/polylines.json.
"""

from __future__ import annotations

import argparse
from collections import Counter, defaultdict
from datetime import datetime, timezone
import json
import math
from pathlib import Path
import re
import sys
import time
from typing import Any

import requests

ROOT_DIR = Path(__file__).resolve().parent.parent
RAW_OSM_DIR = ROOT_DIR / "data" / "raw_osm"
PROCESSED_PATH = ROOT_DIR / "data" / "processed" / "polylines.json"

OVERPASS_ENDPOINTS = [
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
    "https://overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
]

HTTP_HEADERS = {
    "User-Agent": "PaiTypeGIS/1.0 (https://github.com/SeriousCrocodile/pai-type)",
    "Accept": "application/json",
}

RATE_LIMIT_SECONDS = 1.5
STITCH_TOLERANCE_DEG = 0.00025
GRID_CELL_DEG = 0.0005
MIN_VERTICES = 8
MIN_LENGTH_KM = 0.25
MAX_VERTICES = 1200
SPLIT_OVERLAP_VERTICES = 100

THAI_LAT_MIN = 5.5
THAI_LAT_MAX = 20.5
THAI_LNG_MIN = 97.3
THAI_LNG_MAX = 105.7

# Known Lao-side rivers inside border bboxes (central_mekong, isan_ubon).
LAO_RIVER_EXCLUSIONS = (
    "nam ngum",
    "nam sang",
    "namlay",
    "nam lay",
    "nam ton",
    "nam suong",
    "nam khem",
    "nam sai khao",
    "nam lik",
    "nam ngiep",
    "nam xan",
    "nam mak",
    "se don",
    "sedon",
    "xe don",
    "xedon",
    "se done",
    "se bang",
    "xe bang",
    "houay ",
    "huay bang",
)
LAO_SCRIPT_RE = re.compile(r"[\u0e80-\u0eff]")

VALID_FEATURE_TYPES = ("road", "river", "khlong")
REGIONS_ORDER = ("North", "Isan", "Central", "South")
SOURCE_IDS_ORDER = (
    "chiang-mai-pai",
    "nan",
    "mekong-loei",
    "khon-kaen",
    "ubon",
    "bangkok",
    "samut-sakhon",
    "ayutthaya",
    "phuket",
    "hat-yai-songkhla",
    "nakhon-si-thammarat",
    "surat-thani",
    "krabi-trang",
)

EARTH_RADIUS_KM = 6371.0088

CORRIDORS: list[dict[str, Any]] = [
    # North — chiang-mai-pai
    {
        "id": "north_r1095",
        "source_id": "chiang-mai-pai",
        "region": "North",
        "bbox": (19.05, 98.05, 19.55, 98.95),
        "query_body": (
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "road": "Highway 1095 Mountain Road",
            "river": "Pai River",
            "khlong": "Pai Channel",
        },
        "priority_refs": ("1095",),
    },
    {
        "id": "north_inthanon",
        "source_id": "chiang-mai-pai",
        "region": "North",
        "bbox": (18.42, 98.45, 18.75, 98.95),
        "query_body": (
            'way["highway"~"^(primary|secondary)$"]({bbox});'
            'way["waterway"="river"]({bbox});'
        ),
        "defaults": {
            "road": "Doi Inthanon Route 1009",
            "river": "Ping River",
            "khlong": "Chiang Mai Canal",
        },
        "priority_refs": ("1009", "108"),
    },
    # North — nan
    {
        "id": "north_nan_roads",
        "source_id": "nan",
        "region": "North",
        "bbox": (18.80, 100.65, 19.45, 101.30),
        "query_body": (
            'way["highway"~"^(primary|secondary|tertiary)$"]({bbox});'
        ),
        "defaults": {
            "road": "Nan Highland Road",
            "river": "Nan River",
            "khlong": "Nan Irrigation Canal",
        },
        "priority_refs": ("3", "1081", "1148", "1256"),
    },
    {
        "id": "north_nan_river",
        "source_id": "nan",
        "region": "North",
        "bbox": (18.65, 100.65, 19.35, 101.05),
        "query_body": (
            'way["waterway"="river"]({bbox});'
        ),
        "defaults": {
            "road": "Nan Riverside Road",
            "river": "Nan River",
            "khlong": "Nan Irrigation Canal",
        },
        "priority_refs": (),
    },
    # Isan — mekong-loei
    {
        "id": "central_mekong",
        "source_id": "mekong-loei",
        "region": "Isan",
        "bbox": (17.75, 101.40, 18.25, 102.85),
        "query_body": (
            'way["waterway"="river"]({bbox});'
        ),
        "defaults": {
            "river": "Mekong River",
            "khlong": "Mekong Tributary Channel",
            "road": "Mekong Riverside Road",
        },
        "priority_refs": (),
    },
    {
        "id": "isan_loei_roads",
        "source_id": "mekong-loei",
        "region": "Isan",
        "bbox": (17.45, 101.40, 18.10, 102.20),
        "query_body": (
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "road": "Loei Highway",
            "river": "Loei River",
            "khlong": "Loei Canal",
        },
        "priority_refs": ("201", "211", "203"),
    },
    # Isan — khon-kaen
    {
        "id": "isan_khon_kaen",
        "source_id": "khon-kaen",
        "region": "Isan",
        "bbox": (16.15, 102.45, 16.75, 103.15),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Chi River",
            "khlong": "Khon Kaen Canal",
            "road": "Khon Kaen Highway",
        },
        "priority_refs": ("2", "12", "208"),
    },
    # Isan — ubon
    {
        "id": "isan_ubon",
        "source_id": "ubon",
        "region": "Isan",
        "bbox": (15.05, 104.55, 15.55, 105.55),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Mun River",
            "khlong": "Ubon Canal",
            "road": "Ubon Ratchathani Highway",
        },
        "priority_refs": ("24", "226", "217"),
    },
    # Central — bangkok
    {
        "id": "central_chao_phraya",
        "source_id": "bangkok",
        "region": "Central",
        "bbox": (13.55, 100.45, 14.35, 100.68),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
        ),
        "max_centroid_lat": 14.08,
        "defaults": {
            "river": "Chao Phraya River",
            "khlong": "Bang Krachao Khlong",
            "road": "Chao Phraya Road",
        },
        "priority_refs": (),
    },
    # Central — samut-sakhon
    {
        "id": "central_amphawa_khlongs",
        "source_id": "samut-sakhon",
        "region": "Central",
        "bbox": (13.38, 99.90, 13.76, 100.45),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]["name"]({bbox});'
        ),
        "defaults": {
            "river": "Mae Klong River",
            "khlong": "Amphawa Khlong",
            "road": "Amphawa Road",
        },
        "priority_refs": (),
    },
    {
        "id": "central_samut_sakhon",
        "source_id": "samut-sakhon",
        "region": "Central",
        "bbox": (13.45, 100.05, 13.75, 100.42),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary|tertiary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Tha Chin River",
            "khlong": "Samut Sakhon Khlong",
            "road": "Samut Sakhon Road",
        },
        "priority_refs": ("35", "3091", "3097"),
    },
    # Central — ayutthaya
    {
        "id": "central_ayutthaya",
        "source_id": "ayutthaya",
        "region": "Central",
        "bbox": (14.18, 100.38, 14.55, 100.78),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Pa Sak River",
            "khlong": "Ayutthaya Khlong",
            "road": "Ayutthaya Highway",
        },
        "priority_refs": ("32", "309", "347"),
    },
    # South — phuket
    {
        "id": "south_phuket_ways",
        "source_id": "phuket",
        "region": "South",
        "bbox": (7.76, 98.26, 8.18, 98.43),
        "query_body": (
            'way["highway"~"^(primary|secondary|tertiary)$"]({bbox});'
            'way["waterway"~"^(river|canal|stream)$"]({bbox});'
        ),
        "defaults": {
            "road": "Phuket Road",
            "river": "Phuket River",
            "khlong": "Phuket Canal",
        },
        "priority_refs": ("402", "4020", "4024", "4025", "4027", "4028", "4030"),
    },
    # South — hat-yai-songkhla
    {
        "id": "south_hatyai_songkhla",
        "source_id": "hat-yai-songkhla",
        "region": "South",
        "bbox": (6.85, 100.28, 7.30, 100.68),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary|tertiary)$"]({bbox});'
        ),
        "defaults": {
            "river": "U-Taphao Canal",
            "khlong": "U-Taphao Canal",
            "road": "Hat Yai Road",
        },
        "priority_refs": ("4", "43", "407", "408", "414"),
    },
    # South — nakhon-si-thammarat
    {
        "id": "south_nakhon_ways",
        "source_id": "nakhon-si-thammarat",
        "region": "South",
        "bbox": (8.20, 99.65, 8.75, 100.20),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary|tertiary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Pak Phanang River",
            "khlong": "Nakhon Si Thammarat Khlong",
            "road": "Nakhon Si Thammarat Road",
        },
        "priority_refs": ("401", "403", "408", "4013"),
    },
    # South — surat-thani
    {
        "id": "south_surat_ways",
        "source_id": "surat-thani",
        "region": "South",
        "bbox": (8.80, 98.75, 9.30, 99.55),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Tapi River",
            "khlong": "Surat Thani Khlong",
            "road": "Surat Thani Highway",
        },
        "priority_refs": ("41", "401", "417", "420"),
    },
    # South — krabi-trang
    {
        "id": "south_krabi_trang_ways",
        "source_id": "krabi-trang",
        "region": "South",
        "bbox": (7.30, 98.80, 8.25, 99.75),
        "query_body": (
            'way["waterway"~"^(river|canal)$"]({bbox});'
            'way["highway"~"^(trunk|primary|secondary)$"]({bbox});'
        ),
        "defaults": {
            "river": "Trang River",
            "khlong": "Krabi Khlong",
            "road": "Andaman Highway 4",
        },
        "priority_refs": ("4", "403", "404", "419"),
    },
]


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Return great-circle distance in kilometers between two WGS84 points."""
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = (
        math.sin(dphi / 2.0) ** 2
        + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2.0) ** 2
    )
    return 2.0 * EARTH_RADIUS_KM * math.asin(min(1.0, math.sqrt(a)))


def polyline_length_km(coords: list[list[float]]) -> float:
    """Return total arc length in kilometers for [lat, lng] coordinates."""
    if len(coords) < 2:
        return 0.0
    total = 0.0
    for i in range(1, len(coords)):
        total += haversine_km(
            coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]
        )
    return total


def compute_sinuosity(coords: list[list[float]], length_km: float) -> float:
    """Return sinuosity ratio (arc length / chord distance), capped for loops."""
    if len(coords) < 2 or length_km <= 0.0:
        return 1.0
    chord_km = haversine_km(coords[0][0], coords[0][1], coords[-1][0], coords[-1][1])
    if chord_km < 0.02:
        return 50.0
    return min(50.0, max(1.0, length_km / chord_km))


def in_thailand_bounds(lat: float, lng: float) -> bool:
    """Check whether a coordinate falls inside the Thailand bounding box."""
    return THAI_LAT_MIN <= lat <= THAI_LAT_MAX and THAI_LNG_MIN <= lng <= THAI_LNG_MAX


def build_overpass_query(corridor: dict[str, Any]) -> str:
    """Build an Overpass QL query string for the given corridor config."""
    south, west, north, east = corridor["bbox"]
    bbox_str = f"{south:.4f},{west:.4f},{north:.4f},{east:.4f}"
    body = corridor["query_body"].format(bbox=bbox_str)
    return f"[out:json][timeout:45];({body});out geom;"


def fetch_overpass(query: str, corridor_id: str) -> dict[str, Any]:
    """Fetch Overpass JSON with endpoint fallback and exponential backoff."""
    last_error: Exception | None = None
    for attempt in range(3):
        for endpoint in OVERPASS_ENDPOINTS:
            try:
                resp = requests.post(
                    endpoint,
                    data={"data": query},
                    headers=HTTP_HEADERS,
                    timeout=65,
                )
                if resp.status_code in (429, 500, 502, 503, 504):
                    wait = 2.0 * (attempt + 1)
                    print(
                        f"  [warn] {corridor_id}: HTTP {resp.status_code} from "
                        f"{endpoint}, retrying in {wait:.1f}s...",
                        flush=True,
                    )
                    last_error = RuntimeError(
                        f"HTTP {resp.status_code} from {endpoint}"
                    )
                    time.sleep(wait)
                    continue
                resp.raise_for_status()
                payload = resp.json()
                if "elements" not in payload:
                    raise ValueError(f"Malformed Overpass response from {endpoint}")
                remark = payload.get("remark")
                if remark and "runtime error" in str(remark).lower():
                    raise RuntimeError(f"Overpass runtime error: {remark}")
                print(
                    f"  [ok] {corridor_id}: {len(payload['elements'])} raw elements "
                    f"via {endpoint}",
                    flush=True,
                )
                return payload
            except Exception as exc:
                last_error = exc
                print(
                    f"  [warn] {corridor_id}: {endpoint} failed ({exc})",
                    flush=True,
                )
                time.sleep(1.5 * (attempt + 1))
    raise RuntimeError(
        f"All Overpass endpoints failed for {corridor_id}: {last_error}"
    )


def load_or_fetch_corridor(
    corridor: dict[str, Any], refresh: bool, did_live_fetch: list[bool]
) -> dict[str, Any]:
    """Load corridor raw OSM JSON from disk cache or query Overpass API."""
    RAW_OSM_DIR.mkdir(parents=True, exist_ok=True)
    cache_path = RAW_OSM_DIR / f"{corridor['id']}.json"
    if cache_path.exists() and not refresh:
        with cache_path.open("r", encoding="utf-8") as fh:
            data = json.load(fh)
        if isinstance(data, dict) and "elements" in data:
            print(
                f"  [cache] {corridor['id']}: {len(data['elements'])} elements "
                f"from {cache_path.name}",
                flush=True,
            )
            return data

    if did_live_fetch[0]:
        time.sleep(RATE_LIMIT_SECONDS)
    query = build_overpass_query(corridor)
    data = fetch_overpass(query, corridor["id"])
    did_live_fetch[0] = True
    with cache_path.open("w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False)
    return data


def clean_text(value: str | None) -> str:
    """Normalize whitespace in an OSM tag value."""
    if not value:
        return ""
    return re.sub(r"\s+", " ", str(value)).strip()


def contains_khlong_keyword(text: str) -> bool:
    """Detect Khlong/canal terms in English or Thai names."""
    low = text.lower()
    return any(tok in low for tok in ("khlong", "klong", "canal")) or ("คลอง" in text)


def classify_feature_type(tags: dict[str, Any]) -> str | None:
    """Map OSM tags into one of road, river, khlong (strictly excluding coastlines)."""
    if tags.get("natural") == "coastline":
        return None
    waterway = tags.get("waterway", "")
    name_blob = " ".join(
        filter(None, [tags.get("name:en"), tags.get("name"), tags.get("alt_name")])
    )
    if waterway == "canal":
        return "khlong"
    if waterway:
        if contains_khlong_keyword(name_blob):
            return "khlong"
        return "river"
    if tags.get("highway"):
        return "road"
    return None


def format_ref_label(ref: str, feature_type: str) -> str:
    """Format an OSM ref tag into a clean English highway/route label."""
    primary = re.split(r"[;,]", ref)[0].strip()
    if not primary:
        return ""
    if feature_type == "road":
        if primary.isdigit():
            return f"Highway {primary}"
        if primary.upper().startswith("AH"):
            return f"Asian Highway {primary[2:].strip()}"
        return f"Route {primary}"
    return primary


def resolve_feature_name(
    tags: dict[str, Any],
    feature_type: str,
    corridor: dict[str, Any],
) -> str:
    """Build a non-empty human-readable feature name preferring English."""
    name_en = clean_text(tags.get("name:en"))
    ref = clean_text(tags.get("ref"))
    name_local = clean_text(tags.get("name"))

    # Filter out placeholder strings.
    for candidate_bad in ("unnamed", "none", "unknown", "n/a", "-"):
        if name_en.lower() == candidate_bad:
            name_en = ""
        if name_local.lower() == candidate_bad:
            name_local = ""

    primary_ref = re.split(r"[;,]", ref)[0].strip() if ref else ""

    if name_en:
        if (
            feature_type == "road"
            and primary_ref
            and primary_ref not in name_en
        ):
            return f"Highway {primary_ref} ({name_en})"
        return name_en

    if ref:
        label = format_ref_label(ref, feature_type)
        if label:
            return label

    if name_local:
        if (
            feature_type == "road"
            and primary_ref
            and primary_ref not in name_local
        ):
            return f"Highway {primary_ref} ({name_local})"
        return name_local

    return ""


def fallback_feature_name(
    corridor: dict[str, Any], feature_type: str, lat: float, lng: float
) -> str:
    """Return a geographically accurate default name for unnamed ways."""
    cid = corridor["id"]
    if cid == "central_chao_phraya" and feature_type == "khlong":
        if 13.66 <= lat <= 13.71 and 100.53 <= lng <= 100.60:
            return "Bang Krachao Khlong"
        return f"{infer_province(cid, lat, lng)} Khlong"
    if cid == "south_krabi_trang_ways":
        if feature_type == "river":
            return "Krabi River" if lng < 99.18 else "Trang River"
        if feature_type == "khlong":
            return "Krabi Khlong" if lng < 99.18 else "Trang Khlong"
    if cid == "central_samut_sakhon" and feature_type == "khlong":
        if lng < 100.28:
            return "Samut Sakhon Khlong"
        return "Krathum Baen Khlong"
    if cid == "south_hatyai_songkhla":
        if feature_type == "khlong" and lat >= 7.12:
            return "Songkhla Khlong"
        if feature_type == "road" and lat >= 7.12:
            return "Songkhla Road"
    if cid == "isan_ubon" and feature_type == "river":
        return "Mun River"
    return corridor["defaults"].get(feature_type, "Thai Movement Corridor")


def normalize_corridor_name(corridor_id: str, feature_type: str, name: str) -> str:
    """Normalize minor OSM naming inconsistencies across stitched segments."""
    if corridor_id == "central_mekong" and feature_type == "river":
        if name.strip().lower() == "mekong":
            return "Mekong River"
    if corridor_id == "isan_ubon" and feature_type == "river":
        if name.strip().lower() == "mekong":
            return "Mekong River"
    return name


def is_lao_side_river(corridor_id: str, tags: dict[str, Any], name: str) -> bool:
    """Exclude clearly Lao-side features falling inside border bboxes."""
    if corridor_id not in ("central_mekong", "isan_loei_roads", "isan_ubon"):
        return False
    blob = " ".join(
        filter(None, [name, clean_text(tags.get("name")), clean_text(tags.get("name:en"))])
    )
    if LAO_SCRIPT_RE.search(blob):
        return True
    if corridor_id in ("central_mekong", "isan_ubon"):
        low = blob.lower()
        return any(tok in low for tok in LAO_RIVER_EXCLUSIONS)
    return False


def junction_cos_angle(
    prev_pt: list[float],
    junction_a: list[float],
    junction_b: list[float],
    next_pt: list[float],
) -> float:
    """Cosine of turning angle between incoming vector and outgoing vector.

    Returns +1.0 for straight continuation, 0.0 for 90 deg, -1.0 for 180 deg U-turn.
    """
    v1x = junction_a[1] - prev_pt[1]
    v1y = junction_a[0] - prev_pt[0]
    v2x = next_pt[1] - junction_b[1]
    v2y = next_pt[0] - junction_b[0]
    m1 = math.hypot(v1x, v1y)
    m2 = math.hypot(v2x, v2y)
    if m1 < 1e-12 or m2 < 1e-12:
        return 1.0
    return (v1x * v2x + v1y * v2y) / (m1 * m2)


def normalize_name_key(name: str) -> str:
    """Return a canonical lowercase key for stitching ways with the same name."""
    return re.sub(r"[^a-z0-9\u0e00-\u0e7f]+", " ", name.lower()).strip()


def infer_province(corridor_id: str, lat: float, lng: float) -> str:
    """Infer Thai province from corridor and centroid coordinates."""
    if corridor_id == "north_r1095":
        return "Mae Hong Son" if lng < 98.62 else "Chiang Mai"
    if corridor_id in ("north_nan_roads", "north_nan_river"):
        return "Nan"
    if corridor_id == "north_inthanon":
        return "Chiang Mai"
    if corridor_id == "central_mekong":
        return "Loei" if lng < 102.18 else "Nong Khai"
    if corridor_id == "isan_loei_roads":
        return "Loei" if lng < 102.05 else "Nong Bua Lamphu"
    if corridor_id == "isan_khon_kaen":
        return "Khon Kaen" if lng < 103.0 else "Maha Sarakham"
    if corridor_id == "isan_ubon":
        return "Ubon Ratchathani"
    if corridor_id == "central_chao_phraya":
        if lat >= 14.15:
            return "Ayutthaya"
        if lat >= 13.94:
            return "Pathum Thani"
        if lat >= 13.82:
            return "Nonthaburi"
        if lat >= 13.68:
            return "Bangkok"
        return "Samut Prakan"
    if corridor_id == "central_amphawa_khlongs":
        if lng < 100.06:
            return "Samut Songkhram"
        if lng < 100.32:
            return "Samut Sakhon"
        return "Bangkok"
    if corridor_id == "central_samut_sakhon":
        if lng < 100.08:
            return "Samut Songkhram"
        if lng < 100.34:
            return "Samut Sakhon"
        return "Bangkok"
    if corridor_id == "central_ayutthaya":
        return "Phra Nakhon Si Ayutthaya"
    if corridor_id == "south_phuket_ways":
        return "Phuket"
    if corridor_id == "south_hatyai_songkhla":
        return "Songkhla"
    if corridor_id == "south_nakhon_ways":
        return "Nakhon Si Thammarat"
    if corridor_id == "south_surat_ways":
        return "Surat Thani"
    if corridor_id == "south_krabi_trang_ways":
        return "Krabi" if lng < 99.18 else "Trang"
    return "Thailand"


def extract_valid_runs(geometry: list[dict[str, Any]]) -> list[list[list[float]]]:
    """Split an OSM way geometry into contiguous runs strictly inside Thailand."""
    runs: list[list[list[float]]] = []
    current: list[list[float]] = []
    for pt in geometry:
        lat = pt.get("lat")
        lon = pt.get("lon")
        if lat is None or lon is None:
            continue
        if not in_thailand_bounds(float(lat), float(lon)):
            if len(current) >= 2:
                runs.append(current)
            current = []
            continue
        coord = [float(lat), float(lon)]
        if current and abs(current[-1][0] - coord[0]) < 1e-8 and abs(current[-1][1] - coord[1]) < 1e-8:
            continue
        current.append(coord)
    if len(current) >= 2:
        runs.append(current)
    return runs


def endpoint_dist_deg(a: list[float], b: list[float]) -> float:
    """Return Euclidean distance in degrees (fast check for stitching)."""
    return math.hypot(a[0] - b[0], a[1] - b[1])


def grid_key(pt: list[float]) -> tuple[int, int]:
    """Return spatial hash bucket key for a coordinate."""
    return (int(math.floor(pt[0] / GRID_CELL_DEG)), int(math.floor(pt[1] / GRID_CELL_DEG)))


def join_coords(a: list[list[float]], b: list[list[float]]) -> list[list[float]]:
    """Concatenate chain b onto chain a, dropping duplicate junction point."""
    if not a:
        return list(b)
    if not b:
        return list(a)
    if endpoint_dist_deg(a[-1], b[0]) < 1e-5:
        return a + b[1:]
    return a + b


def stitch_group(
    ways: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """Stitch adjacent ways sharing endpoints within STITCH_TOLERANCE_DEG.

    Respects oneway directionality and rejects U-turn carriageway folds on roads.
    Preserves the primary osm_id of the longest constituent way.
    """
    chains: dict[int, dict[str, Any]] = {}
    buckets: dict[tuple[int, int], set[int]] = defaultdict(set)

    def register(cid: int) -> None:
        coords = chains[cid]["coords"]
        buckets[grid_key(coords[0])].add(cid)
        buckets[grid_key(coords[-1])].add(cid)

    def unregister(cid: int) -> None:
        coords = chains[cid]["coords"]
        for k in (grid_key(coords[0]), grid_key(coords[-1])):
            s = buckets.get(k)
            if s:
                s.discard(cid)
                if not s:
                    del buckets[k]

    def can_join(
        first: dict[str, Any],
        second: dict[str, Any],
        attach_to_tail: bool,
        other_end: str,
    ) -> tuple[bool, float]:
        """Validate directionality and junction angle before joining."""
        is_road = first["feature_type"] == "road"
        any_oneway = first["oneway"] or second["oneway"]
        if any_oneway:
            # Never reverse oneway carriageways; allow tail->head or head<-tail only.
            if attach_to_tail and other_end != "head":
                return False, -1.0
            if not attach_to_tail and other_end != "tail":
                return False, -1.0

        fc = first["coords"]
        sc = second["coords"]
        if attach_to_tail:
            # first tail -> second (head or reversed tail)
            if other_end == "head":
                cos_ang = junction_cos_angle(fc[-2], fc[-1], sc[0], sc[1])
            else:
                cos_ang = junction_cos_angle(fc[-2], fc[-1], sc[-1], sc[-2])
        else:
            # second (tail or reversed head) -> first head
            if other_end == "tail":
                cos_ang = junction_cos_angle(sc[-2], sc[-1], fc[0], fc[1])
            else:
                cos_ang = junction_cos_angle(sc[1], sc[0], fc[0], fc[1])

        if is_road and cos_ang < -0.5:
            # Reject sharp >120 deg junction folds (prevents dual-carriageway loops).
            return False, cos_ang
        return True, cos_ang

    def find_neighbor(
        cid: int, attach_to_tail: bool
    ) -> tuple[int, str, float] | None:
        first = chains[cid]
        target_pt = first["coords"][-1] if attach_to_tail else first["coords"][0]
        gx, gy = grid_key(target_pt)
        best: tuple[int, str, tuple[float, float]] | None = None
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for other_cid in buckets.get((gx + dx, gy + dy), ()):
                    if other_cid == cid or other_cid not in chains:
                        continue
                    second = chains[other_cid]
                    oc = second["coords"]
                    for end_kind, pt in (("head", oc[0]), ("tail", oc[-1])):
                        dist = endpoint_dist_deg(target_pt, pt)
                        if dist > STITCH_TOLERANCE_DEG:
                            continue
                        ok, cos_ang = can_join(first, second, attach_to_tail, end_kind)
                        if not ok:
                            continue
                        # Prefer straightest continuation, then closest endpoint.
                        rank = (cos_ang, -dist)
                        if best is None or rank > best[2]:
                            best = (other_cid, end_kind, rank)
        if best is None:
            return None
        return best[0], best[1], -best[2][1]

    for idx, way in enumerate(ways):
        chains[idx] = {
            "coords": list(way["coords"]),
            "primary_osm_id": way["osm_id"],
            "primary_len_km": way["length_km"],
            "feature_name": way["feature_name"],
            "feature_type": way["feature_type"],
            "is_priority": way["is_priority"],
            "oneway": way["oneway"],
        }
        register(idx)

    active_ids = list(chains.keys())
    for cid in active_ids:
        if cid not in chains:
            continue
        merged_any = True
        while merged_any and cid in chains:
            merged_any = False
            # Try extending from tail.
            hit = find_neighbor(cid, attach_to_tail=True)
            if hit is not None:
                other_cid, end_kind, _ = hit
                unregister(cid)
                unregister(other_cid)
                a = chains[cid]
                b = chains.pop(other_cid)
                b_coords = b["coords"] if end_kind == "head" else list(reversed(b["coords"]))
                a["coords"] = join_coords(a["coords"], b_coords)
                if b["primary_len_km"] > a["primary_len_km"]:
                    a["primary_osm_id"] = b["primary_osm_id"]
                    a["primary_len_km"] = b["primary_len_km"]
                a["is_priority"] = a["is_priority"] or b["is_priority"]
                a["oneway"] = a["oneway"] or b["oneway"]
                register(cid)
                merged_any = True
                continue

            # Try extending from head.
            hit = find_neighbor(cid, attach_to_tail=False)
            if hit is not None:
                other_cid, end_kind, _ = hit
                unregister(cid)
                unregister(other_cid)
                a = chains[cid]
                b = chains.pop(other_cid)
                b_coords = b["coords"] if end_kind == "tail" else list(reversed(b["coords"]))
                a["coords"] = join_coords(b_coords, a["coords"])
                if b["primary_len_km"] > a["primary_len_km"]:
                    a["primary_osm_id"] = b["primary_osm_id"]
                    a["primary_len_km"] = b["primary_len_km"]
                a["is_priority"] = a["is_priority"] or b["is_priority"]
                a["oneway"] = a["oneway"] or b["oneway"]
                register(cid)
                merged_any = True

    return list(chains.values())


def split_long_polyline(coords: list[list[float]]) -> list[list[list[float]]]:
    """Split polylines exceeding MAX_VERTICES with slight overlap."""
    if len(coords) <= MAX_VERTICES:
        return [coords]
    chunks: list[list[list[float]]] = []
    step = MAX_VERTICES - SPLIT_OVERLAP_VERTICES
    start = 0
    while start < len(coords):
        end = min(start + MAX_VERTICES, len(coords))
        chunk = coords[start:end]
        if len(chunk) >= MIN_VERTICES:
            chunks.append(chunk)
        if end == len(coords):
            break
        start += step
    return chunks


def process_corridor(corridor: dict[str, Any], raw_data: dict[str, Any]) -> list[dict[str, Any]]:
    """Convert raw Overpass JSON for one corridor into filtered stitched polylines."""
    corridor_id = corridor["id"]
    source_id = corridor["source_id"]
    region = corridor["region"]
    max_centroid_lat = corridor.get("max_centroid_lat")
    priority_refs = set(corridor.get("priority_refs", ()))

    groups: dict[tuple[str, str], list[dict[str, Any]]] = defaultdict(list)

    for el in raw_data.get("elements", []):
        if el.get("type") != "way":
            continue
        geom = el.get("geometry")
        if not geom or len(geom) < 2:
            continue
        tags = el.get("tags", {}) or {}
        if tags.get("natural") == "coastline":
            continue
        feature_type = classify_feature_type(tags)
        if feature_type is None or feature_type not in VALID_FEATURE_TYPES:
            continue
        raw_name = resolve_feature_name(tags, feature_type, corridor)
        raw_name = normalize_corridor_name(corridor_id, feature_type, raw_name)
        if is_lao_side_river(corridor_id, tags, raw_name):
            continue

        oneway_tag = str(tags.get("oneway", "")).strip().lower()
        is_oneway = feature_type == "road" and oneway_tag in ("yes", "1", "true", "-1")

        ref_tokens = {tok.strip() for tok in re.split(r"[;,]", str(tags.get("ref", ""))) if tok.strip()}
        is_priority = bool(priority_refs & ref_tokens)
        osm_id = int(el["id"])

        for run in extract_valid_runs(geom):
            if is_oneway and oneway_tag == "-1":
                run = list(reversed(run))
            mid = run[len(run) // 2]
            feature_name = raw_name or fallback_feature_name(corridor, feature_type, mid[0], mid[1])
            norm_key = normalize_name_key(feature_name)
            seg_len = polyline_length_km(run)
            groups[(feature_type, norm_key)].append(
                {
                    "osm_id": osm_id,
                    "coords": run,
                    "length_km": seg_len,
                    "feature_name": feature_name,
                    "feature_type": feature_type,
                    "is_priority": is_priority,
                    "oneway": is_oneway,
                }
            )

    candidates: list[dict[str, Any]] = []
    for ways in groups.values():
        stitched = stitch_group(ways)
        for chain in stitched:
            for chunk in split_long_polyline(chain["coords"]):
                if len(chunk) < MIN_VERTICES:
                    continue
                # Double-check all coordinates strictly inside Thailand bounds.
                if not all(in_thailand_bounds(pt[0], pt[1]) for pt in chunk):
                    continue
                if max_centroid_lat is not None:
                    centroid_lat = sum(pt[0] for pt in chunk) / len(chunk)
                    if centroid_lat > max_centroid_lat:
                        continue
                length_km = polyline_length_km(chunk)
                if length_km < MIN_LENGTH_KM:
                    continue
                sinuosity = compute_sinuosity(chunk, length_km)
                mid = chunk[len(chunk) // 2]
                province = infer_province(corridor_id, mid[0], mid[1])
                candidates.append(
                    {
                        "osm_id": chain["primary_osm_id"],
                        "corridor": corridor_id,
                        "source_id": source_id,
                        "feature_name": chain["feature_name"],
                        "feature_type": chain["feature_type"],
                        "province": province,
                        "region": region,
                        "length_km": round(length_km, 3),
                        "sinuosity": round(sinuosity, 3),
                        "coords": [[round(pt[0], 6), round(pt[1], 6)] for pt in chunk],
                        "_score": (10.0 if chain["is_priority"] else 1.0)
                        * length_km
                        * min(sinuosity, 6.0),
                    }
                )

    candidates.sort(key=lambda item: item["_score"], reverse=True)
    results: list[dict[str, Any]] = []
    for idx, item in enumerate(candidates, start=1):
        item.pop("_score", None)
        results.append(
            {
                "id": f"{corridor_id}_{idx:03d}",
                **item,
            }
        )
    return results


def parse_args() -> argparse.Namespace:
    """Parse CLI arguments."""
    parser = argparse.ArgumentParser(
        description="Extract Thai movement corridors from OSM Overpass API."
    )
    parser.add_argument(
        "--refresh",
        action="store_true",
        help="Re-query Overpass API even when cached JSON exists.",
    )
    return parser.parse_args()


def main() -> int:
    """Run extraction, stitching, validation, and output serialization."""
    args = parse_args()
    PROCESSED_PATH.parent.mkdir(parents=True, exist_ok=True)

    all_polylines: list[dict[str, Any]] = []
    by_region: Counter[str] = Counter()
    by_source: Counter[str] = Counter()
    by_corridor: Counter[str] = Counter()
    by_type: Counter[str] = Counter()
    did_live_fetch = [False]

    print(f"Extracting {len(CORRIDORS)} Thai corridors across {len(SOURCE_IDS_ORDER)} hubs...", flush=True)
    for corridor in CORRIDORS:
        raw_data = load_or_fetch_corridor(corridor, args.refresh, did_live_fetch)
        corridor_polylines = process_corridor(corridor, raw_data)
        all_polylines.extend(corridor_polylines)
        by_region[corridor["region"]] += len(corridor_polylines)
        by_source[corridor["source_id"]] += len(corridor_polylines)
        by_corridor[corridor["id"]] += len(corridor_polylines)
        for pl in corridor_polylines:
            by_type[pl["feature_type"]] += 1
        print(
            f"  [stitched] {corridor['id']} ({corridor['region']}/{corridor['source_id']}): "
            f"{len(corridor_polylines)} polylines",
            flush=True,
        )

    # Final integrity assertions.
    coastline_count = sum(1 for p in all_polylines if p["feature_type"] == "coastline")
    invalid_types = [p["feature_type"] for p in all_polylines if p["feature_type"] not in VALID_FEATURE_TYPES]
    unnamed_count = sum(
        1 for p in all_polylines if not p["feature_name"] or p["feature_name"].strip().lower() == "unnamed"
    )
    oob_count = sum(
        1
        for p in all_polylines
        if not all(in_thailand_bounds(pt[0], pt[1]) for pt in p["coords"])
    )
    assert coastline_count == 0, f"Found {coastline_count} coastline polylines — forbidden!"
    assert not invalid_types, f"Found invalid feature types: {set(invalid_types)}"
    assert unnamed_count == 0, f"Found {unnamed_count} unnamed polylines"
    assert oob_count == 0, f"Found {oob_count} polylines with out-of-bounds coords"

    output = {
        "meta": {
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "source": "OpenStreetMap Overpass API",
            "total_polylines": len(all_polylines),
            "by_region": {r: by_region.get(r, 0) for r in REGIONS_ORDER},
            "by_source": {s: by_source.get(s, 0) for s in SOURCE_IDS_ORDER},
            "by_corridor": {c["id"]: by_corridor.get(c["id"], 0) for c in CORRIDORS},
            "by_feature_type": dict(sorted(by_type.items())),
        },
        "polylines": all_polylines,
    }

    with PROCESSED_PATH.open("w", encoding="utf-8") as fh:
        json.dump(output, fh, ensure_ascii=False, separators=(",", ":"))

    size_mb = PROCESSED_PATH.stat().st_size / (1024 * 1024)
    print("\n=== EXTRACTION SUMMARY ===", flush=True)
    print(f"Output: {PROCESSED_PATH} ({size_mb:.2f} MB)", flush=True)
    print(f"Total polylines: {len(all_polylines)}", flush=True)
    print(f"By region: {output['meta']['by_region']}", flush=True)
    print(f"By feature_type: {output['meta']['by_feature_type']}", flush=True)
    print("By source_id (13 hubs):", flush=True)
    for sid, cnt in output["meta"]["by_source"].items():
        curved_cnt = sum(1 for p in all_polylines if p["source_id"] == sid and p["sinuosity"] >= 1.15)
        print(f"  - {sid}: {cnt} total ({curved_cnt} with sin >= 1.15)", flush=True)
    print("By corridor:", flush=True)
    for cid, cnt in output["meta"]["by_corridor"].items():
        print(f"  - {cid}: {cnt}", flush=True)

    print("\nTop curved polylines (sinuosity >= 1.5, length >= 2 km):", flush=True)
    curved = [p for p in all_polylines if p["sinuosity"] >= 1.5 and p["length_km"] >= 2.0]
    curved.sort(key=lambda p: (p["sinuosity"] * math.log1p(p["length_km"])), reverse=True)
    for p in curved[:15]:
        print(
            f"  - {p['id']} | osm:{p['osm_id']} | {p['region']}/{p['source_id']} | {p['feature_type']} | "
            f"{p['feature_name']} | len={p['length_km']:.2f}km | sin={p['sinuosity']:.2f} | "
            f"pts={len(p['coords'])}",
            flush=True,
        )

    print("\nLandmark checks:", flush=True)
    landmark_terms = (
        "1095",
        "nan river",
        "mekong",
        "chi river",
        "mun river",
        "chao phraya",
        "bang krachao",
        "tha chin",
        "pa sak",
        "phuket",
        "u-taphao",
        "pak phanang",
        "tapi",
        "trang",
        "krabi",
    )
    for term in landmark_terms:
        matches = [p for p in all_polylines if term in p["feature_name"].lower() or term in p["corridor"].lower()]
        sample = matches[0] if matches else None
        if sample:
            print(
                f"  - '{term}': {len(matches)} matches (sample: {sample['id']} osm:{sample['osm_id']} "
                f"{sample['feature_name']!r}, {sample['length_km']:.2f}km, sin={sample['sinuosity']:.2f})",
                flush=True,
            )
        else:
            print(f"  - '{term}': 0 matches [MISSING]", flush=True)

    return 0


if __name__ == "__main__":
    sys.exit(main())
