#!/usr/bin/env python3
"""
Build the Loopless Thai GPS glyph catalog (src/data/glyphs.json) and QA contact sheets
by matching 32 unique Thai codepoints against real OpenStreetMap polylines in Thailand.

Coordinate & Fidelity Convention (strictly 1:1 with Esri World Imagery):
  1. Every [lat, lng] coordinate is projected to Web Mercator meters (EPSG:3857):
       mx = R * radians(lng)
       my = R * ln(tan(pi/4 + radians(lat)/2))
  2. Converted to Y-down screen space centered on the window centroid:
       sx = mx - mx_center
       sy = -(my - my_center)
  3. Rotated clockwise in screen space by rotation_deg (matches CSS transform: rotate(deg)):
       rx = sx * cos(theta) - sy * sin(theta)
       ry = sx * sin(theta) + sy * cos(theta)
  4. Mapped into viewBox="0 0 100 120" using a SINGLE uniform isotropic scale factor
     and translation ONLY. Zero non-uniform stretching. Zero mirroring/reflection.
"""

from __future__ import annotations

import datetime as dt
import json
import math
import pathlib
import sys
import time
from typing import Any

import numpy as np
from PIL import Image, ImageDraw, ImageFont

# ---------------------------------------------------------------------------
# Paths & Constants
# ---------------------------------------------------------------------------

ROOT = pathlib.Path(__file__).resolve().parent.parent
POLYLINES_PATH = ROOT / "data" / "processed" / "polylines.json"
OUTPUT_JSON_PATH = ROOT / "src" / "data" / "glyphs.json"
QA_DIR = ROOT / "data" / "qa"

EARTH_R = 6378137.0
VIEWBOX_W = 100.0
VIEWBOX_H = 120.0
RESAMPLE_N = 28
# 12 discrete rotation angles (30 deg steps); 0 deg (North-up) is prioritized during ranking.
ROTATION_ANGLES_DEG = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
NORTH_UP_RANK_BONUS = 6.0

# Multi-scale candidate window lengths in Web Mercator meters.
WINDOW_SCALES_M = [350.0, 550.0, 900.0, 1450.0, 2300.0, 3700.0, 6000.0, 9800.0, 16000.0, 26000.0, 42000.0]

PILOT_WORDS = [
    {
        "thai": "ไป",
        "english": "GO",
        "region": "All",
        "tagline": "Verb 'to go' — manifesto of motion across Thailand",
    },
    {
        "thai": "กรุงเทพมหานคร",
        "english": "Krung Thep (Bangkok)",
        "region": "Central",
        "tagline": "Chao Phraya oxbows & Amphawa khlongs",
    },
    {
        "thai": "เชียงใหม่",
        "english": "Chiang Mai",
        "region": "North",
        "tagline": "Doi Inthanon ridges & northern switchbacks",
    },
    {
        "thai": "ภูเก็ต",
        "english": "Phuket",
        "region": "South",
        "tagline": "Andaman bays & coastal peninsulas",
    },
    {
        "thai": "สงขลา",
        "english": "Songkhla",
        "region": "South",
        "tagline": "Songkhla Lake spit & Gulf shoreline",
    },
    {
        "thai": "นครศรีธรรมราช",
        "english": "Nakhon Si Thammarat",
        "region": "South",
        "tagline": "Southern rivers & coastal arcs",
    },
    {
        "thai": "สุราษฎร์ธานี",
        "english": "Surat Thani",
        "region": "South",
        "tagline": "Tapi delta & eastern Gulf bends",
    },
    {
        "thai": "น่าน",
        "english": "Nan",
        "region": "North",
        "tagline": "Nan mountain road hairpins",
    },
    {
        "thai": "ตรัง",
        "english": "Trang",
        "region": "South",
        "tagline": "Trang coast islands & river meanders",
    },
]

# ---------------------------------------------------------------------------
# Loopless Thai Reference Skeletons (viewBox 0 0 100 120)
# ---------------------------------------------------------------------------
# Each entry defines:
#   name_en: English transliteration / name
#   category: consonant | leading_vowel | following_vowel | above_mark | below_mark
#   advance_width: typographic horizontal advance inside 100-unit em space
#   anchor_top: [x, y] anchor for above-base marks
#   anchor_bottom: [x, y] anchor for below-base vowels
#   target_box: [x_min, y_min, x_max, y_max] for uniform isotropic placement
#   align_y: 'bottom' | 'top' | 'center'
#   straight: True for minimal straight-stem marks (เ, ่)
#   max_turn_ratio: optional soft cap ratio for overly wiggly segments
#   skeleton: ordered single-stroke polyline [[x, y], ...]

GLYPH_DEFS: dict[str, dict[str, Any]] = {
    # --- 21 Consonants ---
    "ก": {
        "name_en": "Ko Kai",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 92], [24, 60], [33, 52], [24, 44],
            [36, 38], [58, 38], [72, 46], [74, 60], [74, 92],
        ],
    },
    "ข": {
        "name_en": "Kho Khai",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [20, 46], [30, 38], [40, 48], [30, 62], [28, 78],
            [36, 90], [52, 92], [68, 86], [74, 72], [74, 38],
        ],
    },
    "ค": {
        "name_en": "Kho Khwai",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [32, 92], [24, 72], [24, 54], [34, 42], [52, 38],
            [68, 44], [75, 58], [75, 92],
        ],
    },
    "ง": {
        "name_en": "Ngo Ngu",
        "category": "consonant",
        "advance_width": 56,
        "anchor_top": [46, 31],
        "anchor_bottom": [52, 95],
        "target_box": [22, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [42, 40], [60, 44], [70, 56], [70, 74], [60, 88],
            [44, 92], [30, 82], [26, 68],
        ],
    },
    "ช": {
        "name_en": "Cho Chang",
        "category": "consonant",
        "advance_width": 70,
        "anchor_top": [50, 30],
        "anchor_bottom": [56, 95],
        "target_box": [18, 30, 86, 92],
        "align_y": "bottom",
        "skeleton": [
            [20, 44], [32, 40], [38, 48], [28, 60], [28, 78],
            [36, 90], [54, 92], [68, 86], [72, 72], [72, 44], [85, 30],
        ],
    },
    "ฎ": {
        "name_en": "Do Chada",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [48, 30],
        "anchor_bottom": [54, 114],
        "target_box": [18, 36, 78, 112],
        "align_y": "top",
        "skeleton": [
            [18, 86], [30, 86], [28, 56], [34, 48], [26, 42],
            [40, 36], [58, 36], [68, 44], [68, 102], [60, 112], [46, 110],
        ],
    },
    "ต": {
        "name_en": "To Tao",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [22, 92], [22, 54], [30, 46], [26, 39], [39, 38],
            [49, 50], [59, 38], [72, 42], [76, 54], [76, 92],
        ],
    },
    "ท": {
        "name_en": "Tho Thahan",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [23, 92], [23, 40], [32, 62], [46, 40], [62, 38],
            [73, 48], [75, 64], [75, 92],
        ],
    },
    "ธ": {
        "name_en": "Tho Thong",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [72, 40], [38, 40], [26, 46], [26, 60], [38, 66],
            [62, 66], [74, 74], [72, 86], [58, 92], [34, 92], [24, 84],
        ],
    },
    "น": {
        "name_en": "No Nu",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [48, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 40], [24, 80], [32, 92], [48, 92], [64, 80],
            [74, 62], [74, 40],
        ],
    },
    "ป": {
        "name_en": "Po Pla",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [46, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 12, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [22, 40], [22, 78], [32, 92], [54, 92], [68, 82],
            [72, 68], [72, 12],
        ],
    },
    "พ": {
        "name_en": "Pho Phan",
        "category": "consonant",
        "advance_width": 72,
        "anchor_top": [50, 31],
        "anchor_bottom": [58, 95],
        "target_box": [14, 38, 84, 92],
        "align_y": "bottom",
        "skeleton": [
            [16, 40], [28, 92], [48, 46], [68, 92], [80, 40],
        ],
    },
    "ภ": {
        "name_en": "Pho Samphao",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [26, 92], [20, 74], [34, 62], [24, 48], [38, 38],
            [58, 38], [72, 46], [75, 58], [75, 92],
        ],
    },
    "ม": {
        "name_en": "Mo Ma",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [58, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [22, 38], [22, 91], [36, 66], [48, 86], [62, 92],
            [74, 82], [75, 38],
        ],
    },
    "ย": {
        "name_en": "Yo Yak",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [28, 40], [46, 42], [44, 56], [26, 64], [26, 80],
            [38, 92], [60, 92], [74, 82], [74, 40],
        ],
    },
    "ร": {
        "name_en": "Ro Ruea",
        "category": "consonant",
        "advance_width": 62,
        "anchor_top": [48, 31],
        "anchor_bottom": [54, 95],
        "target_box": [20, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [68, 42], [50, 38], [32, 44], [30, 56], [48, 63],
            [68, 70], [70, 84], [54, 92], [30, 90], [22, 82],
        ],
    },
    "ล": {
        "name_en": "Lo Ling",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 78], [38, 92], [58, 86], [42, 64], [26, 56],
            [32, 42], [52, 38], [70, 46], [74, 60], [74, 92],
        ],
    },
    "ศ": {
        "name_en": "So Sala",
        "category": "consonant",
        "advance_width": 70,
        "anchor_top": [50, 30],
        "anchor_bottom": [56, 95],
        "target_box": [18, 30, 86, 92],
        "align_y": "bottom",
        "skeleton": [
            [28, 92], [24, 62], [30, 44], [48, 38], [66, 44],
            [72, 54], [85, 30], [73, 56], [73, 92],
        ],
    },
    "ษ": {
        "name_en": "So Rusi",
        "category": "consonant",
        "advance_width": 72,
        "anchor_top": [48, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 86, 92],
        "align_y": "bottom",
        "skeleton": [
            [22, 40], [22, 80], [32, 92], [58, 92], [70, 80],
            [70, 58], [84, 58], [70, 54], [70, 40],
        ],
    },
    "ส": {
        "name_en": "So Suea",
        "category": "consonant",
        "advance_width": 70,
        "anchor_top": [50, 30],
        "anchor_bottom": [56, 95],
        "target_box": [18, 30, 86, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 78], [38, 92], [58, 86], [42, 64], [26, 56],
            [32, 42], [52, 38], [68, 46], [85, 30], [72, 54], [72, 92],
        ],
    },
    "ห": {
        "name_en": "Ho Hip",
        "category": "consonant",
        "advance_width": 68,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 80, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 40], [24, 92], [38, 66], [56, 56], [70, 62],
            [75, 76], [75, 92],
        ],
    },

    # --- 3 Leading Vowels ---
    "เ": {
        "name_en": "Sara E",
        "category": "leading_vowel",
        "advance_width": 32,
        "anchor_top": [50, 34],
        "anchor_bottom": [50, 95],
        "target_box": [38, 40, 62, 92],
        "align_y": "bottom",
        "straight": True,
        "skeleton": [
            [49, 40], [49, 64], [50, 82], [52, 92],
        ],
    },
    "ใ": {
        "name_en": "Sara Ai Maimuan",
        "category": "leading_vowel",
        "advance_width": 48,
        "anchor_top": [44, 8],
        "anchor_bottom": [46, 95],
        "target_box": [22, 12, 64, 92],
        "align_y": "bottom",
        "skeleton": [
            [44, 92], [44, 62], [46, 40], [58, 24], [56, 14], [42, 12], [28, 18],
        ],
    },
    "ไ": {
        "name_en": "Sara Ai Maimalai",
        "category": "leading_vowel",
        "advance_width": 46,
        "anchor_top": [42, 8],
        "anchor_bottom": [46, 95],
        "target_box": [20, 12, 64, 92],
        "align_y": "bottom",
        "skeleton": [
            [44, 92], [44, 62], [44, 34], [52, 20], [60, 14], [42, 14], [22, 14],
        ],
    },

    # --- 1 Following Vowel ---
    "า": {
        "name_en": "Sara Aa",
        "category": "following_vowel",
        "advance_width": 46,
        "anchor_top": [48, 32],
        "anchor_bottom": [58, 95],
        "target_box": [28, 40, 72, 92],
        "align_y": "bottom",
        "skeleton": [
            [30, 44], [46, 38], [62, 42], [68, 54], [68, 92],
        ],
    },

    # --- 5 Above-Base Marks (advance_width = 0) ---
    "ั": {
        "name_en": "Mai Han-Akat",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 12],
        "anchor_bottom": [50, 34],
        "target_box": [30, 16, 74, 33],
        "align_y": "center",
        "skeleton": [
            [32, 22], [36, 31], [50, 32], [64, 26], [70, 17],
        ],
    },
    "ี": {
        "name_en": "Sara Ii",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 12],
        "anchor_bottom": [50, 34],
        "target_box": [28, 16, 74, 33],
        "align_y": "center",
        "skeleton": [
            [30, 30], [50, 30], [64, 28], [68, 22], [68, 16],
        ],
    },
    "็": {
        "name_en": "Maitaikhu",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 12],
        "anchor_bottom": [50, 34],
        "target_box": [30, 15, 72, 33],
        "align_y": "center",
        "skeleton": [
            [34, 28], [40, 17], [54, 15], [64, 22], [58, 31], [68, 30],
        ],
    },
    "่": {
        "name_en": "Mai Ek",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 12],
        "anchor_bottom": [50, 34],
        "target_box": [44, 15, 56, 33],
        "align_y": "center",
        "straight": True,
        "skeleton": [
            [50, 15], [49, 24], [51, 33],
        ],
    },
    "์": {
        "name_en": "Thanthakhat",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 10],
        "anchor_bottom": [50, 34],
        "target_box": [34, 14, 72, 32],
        "align_y": "center",
        "skeleton": [
            [36, 28], [50, 29], [56, 21], [68, 15],
        ],
    },

    # --- 2 Below-Base Vowels (advance_width = 0) ---
    "ุ": {
        "name_en": "Sara U",
        "category": "below_mark",
        "advance_width": 0,
        "anchor_top": [56, 96],
        "anchor_bottom": [56, 118],
        "target_box": [46, 98, 66, 116],
        "align_y": "center",
        "skeleton": [
            [60, 98], [60, 111], [52, 115],
        ],
    },
    "ู": {
        "name_en": "Sara Uu",
        "category": "below_mark",
        "advance_width": 0,
        "anchor_top": [56, 96],
        "anchor_bottom": [56, 118],
        "target_box": [44, 98, 76, 116],
        "align_y": "center",
        "skeleton": [
            [48, 99], [48, 112], [58, 115], [68, 110], [68, 99], [76, 100],
        ],
    },

    # --- 10 Additional Consonants, Vowels & Tone Mark (Extended Preset Corpus) ---
    "จ": {
        "name_en": "Cho Chan",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [20, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [26, 54], [44, 38], [66, 40], [74, 58], [70, 82], [50, 92], [26, 86],
        ],
    },
    "ด": {
        "name_en": "Do Dek",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [46, 60], [28, 72], [24, 90], [24, 54], [38, 38], [62, 38], [74, 54], [74, 92],
        ],
    },
    "บ": {
        "name_en": "Bo Baimai",
        "category": "consonant",
        "advance_width": 64,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 38], [24, 82], [34, 92], [64, 92], [74, 82], [74, 38],
        ],
    },
    "ว": {
        "name_en": "Wo Waen",
        "category": "consonant",
        "advance_width": 58,
        "anchor_top": [48, 31],
        "anchor_bottom": [52, 95],
        "target_box": [18, 38, 76, 92],
        "align_y": "bottom",
        "skeleton": [
            [30, 42], [52, 38], [70, 48], [74, 68], [64, 88], [36, 92], [22, 86],
        ],
    },
    "อ": {
        "name_en": "O Ang",
        "category": "consonant",
        "advance_width": 66,
        "anchor_top": [50, 31],
        "anchor_bottom": [56, 95],
        "target_box": [18, 38, 78, 92],
        "align_y": "bottom",
        "skeleton": [
            [24, 38], [24, 82], [36, 92], [64, 92], [74, 78], [72, 52], [54, 40], [36, 44],
        ],
    },
    "ะ": {
        "name_en": "Sara A",
        "category": "following_vowel",
        "advance_width": 48,
        "anchor_top": [48, 38],
        "anchor_bottom": [48, 92],
        "target_box": [24, 46, 72, 88],
        "align_y": "center",
        "skeleton": [
            [26, 50], [52, 46], [68, 54], [54, 64], [30, 68], [58, 72], [70, 82], [44, 88], [26, 84],
        ],
    },
    "ิ": {
        "name_en": "Sara I",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 12],
        "anchor_bottom": [50, 34],
        "target_box": [26, 17, 74, 33],
        "align_y": "center",
        "skeleton": [
            [72, 32], [28, 32], [32, 22], [52, 17], [70, 22],
        ],
    },
    "ื": {
        "name_en": "Sara Uee",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 10],
        "anchor_bottom": [50, 34],
        "target_box": [26, 13, 74, 33],
        "align_y": "center",
        "skeleton": [
            [28, 32], [60, 32], [60, 16], [68, 28], [74, 14],
        ],
    },
    "โ": {
        "name_en": "Sara O",
        "category": "leading_vowel",
        "advance_width": 46,
        "anchor_top": [46, 8],
        "anchor_bottom": [48, 95],
        "target_box": [22, 12, 66, 92],
        "align_y": "bottom",
        "skeleton": [
            [48, 92], [48, 62], [46, 36], [30, 22], [42, 13], [58, 13], [66, 16],
        ],
    },
    "้": {
        "name_en": "Mai Tho",
        "category": "above_mark",
        "advance_width": 0,
        "anchor_top": [50, 10],
        "anchor_bottom": [50, 34],
        "target_box": [32, 13, 72, 32],
        "align_y": "center",
        "skeleton": [
            [34, 24], [46, 16], [56, 28], [68, 16], [72, 13],
        ],
    },
}

REQUIRED_ORDER = list("กขคงจชฎดตทธนบปพภมยรลวศษสหอเโใไาะัิีื็่้์ุู")
assert set(GLYPH_DEFS.keys()) == set(REQUIRED_ORDER), "Glyph definition mismatch!"

# ---------------------------------------------------------------------------
# Geometry & Projection Helpers
# ---------------------------------------------------------------------------


def latlng_to_merc_screen(coords: np.ndarray) -> np.ndarray:
    """Convert (N, 2) [lat, lng] array to Web Mercator screen-space meters (x, -y)."""
    lat = np.clip(coords[:, 0], -85.05112878, 85.05112878)
    lng = coords[:, 1]
    mx = EARTH_R * np.radians(lng)
    my = EARTH_R * np.log(np.tan(math.pi / 4.0 + np.radians(lat) / 2.0))
    return np.column_stack([mx, -my])


def haversine_length_km(geo_points: np.ndarray) -> float:
    """Exact haversine arc length in km for (N, 2) [lat, lng] points."""
    if len(geo_points) < 2:
        return 0.0
    r_km = 6371.0088
    lat1 = np.radians(geo_points[:-1, 0])
    lng1 = np.radians(geo_points[:-1, 1])
    lat2 = np.radians(geo_points[1:, 0])
    lng2 = np.radians(geo_points[1:, 1])
    dlat = lat2 - lat1
    dlng = lng2 - lng1
    a = np.sin(dlat / 2.0) ** 2 + np.cos(lat1) * np.cos(lat2) * np.sin(dlng / 2.0) ** 2
    c = 2.0 * np.arctan2(np.sqrt(a), np.sqrt(np.clip(1.0 - a, 0.0, 1.0)))
    return float(np.sum(r_km * c))


def format_dms(deg: float, is_lat: bool) -> str:
    hemi = ("N" if deg >= 0 else "S") if is_lat else ("E" if deg >= 0 else "W")
    val = abs(deg)
    d = int(val)
    rem = (val - d) * 60.0
    m = int(rem)
    s = int(round((rem - m) * 60.0))
    if s == 60:
        s = 0
        m += 1
    if m == 60:
        m = 0
        d += 1
    return f"{d}°{m:02d}'{s:02d}\"{hemi}"


def cum_arc_length(pts: np.ndarray) -> np.ndarray:
    if len(pts) == 0:
        return np.array([], dtype=np.float64)
    diffs = np.diff(pts, axis=0)
    seg = np.hypot(diffs[:, 0], diffs[:, 1])
    return np.concatenate([[0.0], np.cumsum(seg)])


def resample_polyline(pts: np.ndarray, cum: np.ndarray, s_start: float, s_end: float, n: int) -> np.ndarray:
    """Uniformly resample polyline sub-interval [s_start, s_end] to n points."""
    ts = np.linspace(s_start, s_end, n)
    xs = np.interp(ts, cum, pts[:, 0])
    ys = np.interp(ts, cum, pts[:, 1])
    return np.column_stack([xs, ys])


def slice_sub_polyline(
    geo: np.ndarray, merc: np.ndarray, cum: np.ndarray, s_start: float, s_end: float
) -> tuple[np.ndarray, np.ndarray]:
    """Slice exact sub-polyline [s_start, s_end], linearly interpolating only the two endpoints."""
    total = cum[-1]
    s_start = max(0.0, float(s_start))
    s_end = min(float(total), float(s_end))

    def interp_point(arr: np.ndarray, s_val: float) -> np.ndarray:
        idx = int(np.searchsorted(cum, s_val, side="right")) - 1
        idx = max(0, min(idx, len(cum) - 2))
        s0, s1 = cum[idx], cum[idx + 1]
        t = 0.0 if s1 <= s0 else (s_val - s0) / (s1 - s0)
        return arr[idx] * (1.0 - t) + arr[idx + 1] * t

    i_lo = int(np.searchsorted(cum, s_start, side="right"))
    i_hi = int(np.searchsorted(cum, s_end, side="left")) - 1

    geo_parts = [interp_point(geo, s_start)[None, :]]
    merc_parts = [interp_point(merc, s_start)[None, :]]
    if i_hi >= i_lo:
        geo_parts.append(geo[i_lo : i_hi + 1])
        merc_parts.append(merc[i_lo : i_hi + 1])
    geo_parts.append(interp_point(geo, s_end)[None, :])
    merc_parts.append(interp_point(merc, s_end)[None, :])

    g_out = np.vstack(geo_parts)
    m_out = np.vstack(merc_parts)
    # Deduplicate consecutive identical points
    keep = np.ones(len(m_out), dtype=bool)
    diffs = np.hypot(np.diff(m_out[:, 0]), np.diff(m_out[:, 1]))
    keep[1:] = diffs > 1e-4
    return g_out[keep], m_out[keep]


def rdp_indices(pts: np.ndarray, epsilon: float) -> list[int]:
    """Iterative Ramer-Douglas-Peucker simplification returning kept vertex indices."""
    n = len(pts)
    if n <= 2:
        return list(range(n))
    keep = np.zeros(n, dtype=bool)
    keep[0] = True
    keep[-1] = True
    stack = [(0, n - 1)]
    while stack:
        lo, hi = stack.pop()
        if hi <= lo + 1:
            continue
        a = pts[lo]
        b = pts[hi]
        ab = b - a
        ab_len = math.hypot(ab[0], ab[1])
        sub = pts[lo + 1 : hi]
        if ab_len < 1e-12:
            dists = np.hypot(sub[:, 0] - a[0], sub[:, 1] - a[1])
        else:
            dists = np.abs(ab[0] * (a[1] - sub[:, 1]) - ab[1] * (a[0] - sub[:, 0])) / ab_len
        rel_idx = int(np.argmax(dists))
        max_d = float(dists[rel_idx])
        if max_d > epsilon:
            idx = lo + 1 + rel_idx
            keep[idx] = True
            stack.append((lo, idx))
            stack.append((idx, hi))
    return [int(i) for i in np.where(keep)[0]]


def simplify_matched_pair(
    geo_sub: np.ndarray,
    merc_sub: np.ndarray,
    rotation_deg: float,
    min_pts: int = 8,
    max_pts: int = 44,
    target_pts: int = 28,
) -> tuple[np.ndarray, np.ndarray]:
    """Simplify geo_sub and merc_sub synchronously while keeping crisp glyph geometry."""
    n = len(merc_sub)
    if n <= max_pts and n <= target_pts:
        return geo_sub, merc_sub

    rot = rotate_screen_cw(merc_sub - merc_sub.mean(axis=0), rotation_deg)
    span = max(float(np.ptp(rot[:, 0])), float(np.ptp(rot[:, 1])), 1e-9)

    lo_eps = 0.0
    hi_eps = span * 0.15
    best_idx = rdp_indices(rot, span * 0.012)
    if len(best_idx) > max_pts or len(best_idx) < min(min_pts, n):
        for _ in range(18):
            mid = 0.5 * (lo_eps + hi_eps)
            idxs = rdp_indices(rot, mid)
            if len(idxs) > target_pts:
                lo_eps = mid
            else:
                hi_eps = mid
            best_idx = idxs
            if min_pts <= len(idxs) <= max_pts and abs(len(idxs) - target_pts) <= 6:
                break
        if len(best_idx) > max_pts:
            # Hard uniform subsample while retaining endpoints
            pick = np.linspace(0, len(best_idx) - 1, max_pts).round().astype(int)
            best_idx = [best_idx[i] for i in pick]
        elif len(best_idx) < min(min_pts, n):
            # Take slightly denser uniform indices
            pick = np.linspace(0, n - 1, min(min_pts, n)).round().astype(int)
            best_idx = sorted(set(int(i) for i in pick))
    return geo_sub[best_idx], merc_sub[best_idx]


def rotate_screen_cw(pts: np.ndarray, angle_deg: float) -> np.ndarray:
    """Rotate Y-down screen-space points clockwise by angle_deg."""
    theta = math.radians(angle_deg)
    c = math.cos(theta)
    s = math.sin(theta)
    x = pts[:, 0]
    y = pts[:, 1]
    return np.column_stack([x * c - y * s, x * s + y * c])


def normalize_for_match(pts: np.ndarray) -> tuple[np.ndarray, np.ndarray, float]:
    """Center and isotropically RMS-normalize points; return (P_norm, T_unit, total_turn_rad)."""
    centered = pts - pts.mean(axis=0)
    rms = float(np.sqrt(np.mean(np.sum(centered * centered, axis=1))))
    if rms < 1e-12:
        rms = 1.0
    p_norm = centered / rms
    diffs = np.diff(p_norm, axis=0)
    lens = np.hypot(diffs[:, 0], diffs[:, 1])
    lens = np.where(lens < 1e-12, 1.0, lens)
    t_unit = diffs / lens[:, None]
    # Total absolute turning angle
    dots = np.clip(np.sum(t_unit[:-1] * t_unit[1:], axis=1), -1.0, 1.0)
    turn = float(np.sum(np.arccos(dots)))
    return p_norm, t_unit, turn


def total_turn_batch(t_unit: np.ndarray) -> np.ndarray:
    """Compute total absolute turning angle for (M, N-1, 2) unit tangent arrays."""
    dots = np.clip(np.sum(t_unit[:, :-1, :] * t_unit[:, 1:, :], axis=2), -1.0, 1.0)
    return np.sum(np.arccos(dots), axis=1)


def map_merc_to_viewbox(
    merc_pts: np.ndarray,
    rotation_deg: float,
    target_box: tuple[float, float, float, float],
    align_y: str = "bottom",
) -> np.ndarray:
    """
    Strictly uniform isotropic mapping from Web Mercator screen-space (mx, -my)
    rotated clockwise by rotation_deg into target_box = (x0, y0, x1, y1).
    NO non-uniform stretch. NO reflection.
    """
    center = merc_pts.mean(axis=0)
    rot = rotate_screen_cw(merc_pts - center, rotation_deg)
    min_xy = rot.min(axis=0)
    max_xy = rot.max(axis=0)
    w = max(float(max_xy[0] - min_xy[0]), 1e-9)
    h = max(float(max_xy[1] - min_xy[1]), 1e-9)

    bx0, by0, bx1, by1 = target_box
    bw = bx1 - bx0
    bh = by1 - by0
    scale = min(bw / w, bh / h)

    sw = w * scale
    sh = h * scale
    tx = bx0 + 0.5 * (bw - sw) - min_xy[0] * scale
    if align_y == "bottom":
        ty = by1 - sh - min_xy[1] * scale
    elif align_y == "top":
        ty = by0 - min_xy[1] * scale
    else:
        ty = by0 + 0.5 * (bh - sh) - min_xy[1] * scale

    return np.column_stack([rot[:, 0] * scale + tx, rot[:, 1] * scale + ty])


def points_to_svg_path(pts: np.ndarray) -> str:
    if len(pts) == 0:
        return ""
    cmds = [f"M {pts[0, 0]:.1f},{pts[0, 1]:.1f}"]
    for p in pts[1:]:
        cmds.append(f"L {p[0]:.1f},{p[1]:.1f}")
    return " ".join(cmds)


# ---------------------------------------------------------------------------
# Candidate Window Bank Builder
# ---------------------------------------------------------------------------


def build_candidate_bank(polylines: list[dict[str, Any]]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """Generate multi-scale sliding-window candidates across all real OSM polylines."""
    t0 = time.time()
    meta_records: list[dict[str, Any]] = []
    poly_cache: list[dict[str, Any]] = []
    p_chunks: list[np.ndarray] = []
    t_chunks: list[np.ndarray] = []
    sinu_list: list[float] = []
    len_list: list[float] = []
    region_code_list: list[int] = []  # 0=North, 1=Isan, 2=Central, 3=South
    source_code_list: list[int] = []
    region_map = {"North": 0, "Isan": 1, "Central": 2, "South": 3}
    source_ids_order = [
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
    ]
    source_map = {sid: i for i, sid in enumerate(source_ids_order)}

    for p_idx, poly in enumerate(polylines):
        ftype = str(poly.get("feature_type") or "road")
        if ftype == "coastline":
            continue
        raw_coords = np.asarray(poly["coords"], dtype=np.float64)
        if len(raw_coords) < 5:
            continue
        merc = latlng_to_merc_screen(raw_coords)
        cum = cum_arc_length(merc)
        total_m = float(cum[-1])
        if total_m < 180.0:
            continue

        sid = str(poly.get("source_id") or "bangkok")
        if sid not in source_map:
            continue

        poly_cache.append({
            "osm_id": int(poly["osm_id"]),
            "source_id": sid,
            "feature_name": str(poly.get("feature_name") or "Unnamed Way"),
            "feature_type": ftype,
            "province": str(poly.get("province") or "Thailand"),
            "region": str(poly.get("region") or "Central"),
            "geo": raw_coords,
            "merc": merc,
            "cum": cum,
            "total_m": total_m,
        })
        c_idx = len(poly_cache) - 1
        r_code = region_map.get(poly_cache[c_idx]["region"], 2)
        s_code = source_map[sid]

        # Build windows across multiple physical scales so khlongs, hairpins & grand oxbows compete.
        windows: list[tuple[float, float]] = [(0.0, total_m)]
        # Also include mid-length fractions for shorter high-detail polylines
        for w_len in WINDOW_SCALES_M:
            if w_len > total_m * 0.96:
                continue
            if w_len < total_m * 0.08:
                # Skip ultra-tiny windows on gigantic rivers if stride explosion would occur
                continue
            n_fit = total_m / w_len
            max_slides = 18 if r_code == 0 else (10 if r_code == 1 else 6)
            stride = max(w_len * 0.35, (total_m - w_len) / max(1, max_slides - 1))
            s = 0.0
            count = 0
            while s + w_len <= total_m + 1e-6 and count < max_slides:
                windows.append((s, min(total_m, s + w_len)))
                s += stride
                count += 1
        # Extra dense local sliding windows on North roads (only 163 polylines, huge curve density!)
        if r_code == 0 and total_m >= 500.0:
            for w_len in [300.0, 500.0, 800.0, 1250.0, 2000.0]:
                if w_len > total_m * 0.95:
                    continue
                max_slides = 26
                stride = max(w_len * 0.25, (total_m - w_len) / max(1, max_slides - 1))
                s = 0.0
                count = 0
                while s + w_len <= total_m + 1e-6 and count < max_slides:
                    windows.append((s, min(total_m, s + w_len)))
                    s += stride
                    count += 1

        # Deduplicate nearly identical (start, end)
        seen_w: set[tuple[int, int]] = set()
        uniq_w: list[tuple[float, float]] = []
        for s0, s1 in windows:
            key = (int(round(s0 / 25.0)), int(round(s1 / 25.0)))
            if key not in seen_w and s1 - s0 >= 180.0:
                seen_w.add(key)
                uniq_w.append((s0, s1))

        if not uniq_w:
            continue

        # Resample all windows of this polyline in a batch
        m_w = len(uniq_w)
        pts_batch = np.empty((m_w, RESAMPLE_N, 2), dtype=np.float32)
        for i, (s0, s1) in enumerate(uniq_w):
            rp = resample_polyline(merc, cum, s0, s1, RESAMPLE_N)
            pts_batch[i] = rp.astype(np.float32)
            # Window sinuosity = arc length / chord length
            chord = float(np.hypot(rp[-1, 0] - rp[0, 0], rp[-1, 1] - rp[0, 1]))
            sinu = (s1 - s0) / max(chord, 1.0)
            sinu_list.append(sinu)
            len_list.append(s1 - s0)
            region_code_list.append(r_code)
            source_code_list.append(s_code)
            meta_records.append({
                "poly_idx": c_idx,
                "s0": s0,
                "s1": s1,
                "center_s": 0.5 * (s0 + s1),
            })

        # Center and isotropically RMS-normalize
        centered = pts_batch - pts_batch.mean(axis=1, keepdims=True)
        rms = np.sqrt(np.mean(np.sum(centered * centered, axis=2), axis=1))
        rms = np.where(rms < 1e-6, 1.0, rms)
        p_norm = centered / rms[:, None, None]

        diffs = np.diff(p_norm, axis=1)
        dlens = np.hypot(diffs[:, :, 0], diffs[:, :, 1])
        dlens = np.where(dlens < 1e-6, 1.0, dlens)
        t_unit = diffs / dlens[:, :, None]

        p_chunks.append(p_norm)
        t_chunks.append(t_unit)

    P = np.concatenate(p_chunks, axis=0)  # (M, N, 2) float32
    T = np.concatenate(t_chunks, axis=0)  # (M, N-1, 2) float32
    turns = total_turn_batch(T).astype(np.float32)
    sinu_arr = np.asarray(sinu_list, dtype=np.float32)
    len_arr = np.asarray(len_list, dtype=np.float32)
    reg_arr = np.asarray(region_code_list, dtype=np.int8)
    src_arr = np.asarray(source_code_list, dtype=np.int8)

    # Precompute center [lat, lng] roughly for spatial de-duplication
    centers_lat = np.empty(len(meta_records), dtype=np.float32)
    centers_lng = np.empty(len(meta_records), dtype=np.float32)
    osm_ids = np.empty(len(meta_records), dtype=np.int64)
    for i, mr in enumerate(meta_records):
        pc = poly_cache[mr["poly_idx"]]
        osm_ids[i] = pc["osm_id"]
        cs = mr["center_s"]
        centers_lat[i] = float(np.interp(cs, pc["cum"], pc["geo"][:, 0]))
        centers_lng[i] = float(np.interp(cs, pc["cum"], pc["geo"][:, 1]))

    elapsed = time.time() - t0
    print(
        f"[bank] Built {len(meta_records):,} real OSM windows from {len(poly_cache):,} polylines "
        f"(North={int((reg_arr==0).sum()):,}, Isan={int((reg_arr==1).sum()):,}, "
        f"Central={int((reg_arr==2).sum()):,}, South={int((reg_arr==3).sum()):,}) in {elapsed:.2f}s"
    )
    bank = {
        "P": P,
        "T": T,
        "turns": turns,
        "sinu": sinu_arr,
        "len_m": len_arr,
        "region": reg_arr,
        "source": src_arr,
        "source_ids": source_ids_order,
        "osm_id": osm_ids,
        "center_lat": centers_lat,
        "center_lng": centers_lng,
        "meta": meta_records,
    }
    return bank, poly_cache


# ---------------------------------------------------------------------------
# Vectorized Shape Scorer
# ---------------------------------------------------------------------------


def score_glyph_against_bank(
    ch: str,
    gdef: dict[str, Any],
    bank: dict[str, Any],
    cos_angles: np.ndarray,
    sin_angles: np.ndarray,
) -> tuple[np.ndarray, np.ndarray, np.ndarray, np.ndarray]:
    """
    Score all candidate windows in bank against glyph ch across both traversal directions
    and all discrete rotation angles using strict isotropic similarity (zero stretch, zero flip).

    Returns per-window best arrays: (true_score, rank_score, best_angle_deg, best_reversed)
    """
    skel = np.asarray(gdef["skeleton"], dtype=np.float64)
    skel_cum = cum_arc_length(skel)
    skel_r = resample_polyline(skel, skel_cum, 0.0, float(skel_cum[-1]), RESAMPLE_N)
    r_p, r_t, r_turn = normalize_for_match(skel_r)
    r_p = r_p.astype(np.float32)
    r_t = r_t.astype(np.float32)

    P = bank["P"]
    T = bank["T"]
    M = P.shape[0]
    turns = bank["turns"]
    sinu = bank["sinu"]
    is_straight = bool(gdef.get("straight", False))

    # Flat inner products across (M, N*2) for fast BLAS dot/cross computation
    # inner(theta) = cos(theta) * dot + sin(theta) * cross
    N = RESAMPLE_N
    Nm1 = N - 1

    best_rank = np.full(M, -1e9, dtype=np.float32)
    best_true = np.zeros(M, dtype=np.float32)
    best_angle = np.zeros(M, dtype=np.int16)
    best_rev = np.zeros(M, dtype=bool)

    # Smoothness penalty comparing turning complexity to reference skeleton
    turn_diff = np.abs(turns - r_turn)
    if is_straight:
        # Straight vertical marks (เ, ่): strongly reward clean gentle curvature, reject wild curves
        turn_pen = np.clip(turns * 18.0, 0.0, 45.0)
        sinu_pen = np.clip((sinu - 1.09) * 140.0, 0.0, 35.0)
        # Prefer slight organic bend over sterile 2-point laser straight lines
        too_flat_pen = np.where(sinu < 1.003, 5.0, 0.0).astype(np.float32)
        base_pen = turn_pen + sinu_pen + too_flat_pen
    else:
        # Curved glyphs: penalize overly noisy/scribbly segments compared to clean reference skeleton
        excess_turn = np.maximum(0.0, turns - max(r_turn * 1.35, r_turn + 1.0))
        base_pen = np.clip(excess_turn * 5.2 + turn_diff * 1.4, 0.0, 32.0)

    # Slight preference against ultra-tiny (<300 m) noisy fragments unless genuinely needed
    len_pen = np.where(bank["len_m"] < 280.0, 2.0, 0.0).astype(np.float32)
    # Mild filter: straight lines shouldn't score high for curved glyphs
    if not is_straight:
        skel_chord = float(np.hypot(skel_r[-1, 0] - skel_r[0, 0], skel_r[-1, 1] - skel_r[0, 1]))
        skel_sinu = float(skel_cum[-1]) / max(skel_chord, 1.0)
        if skel_sinu > 1.35:
            len_pen = len_pen + np.where(sinu < 1.12, 18.0, 0.0).astype(np.float32)

    for rev in (False, True):
        if rev:
            # Reverse traversal: P_rev = P[:, ::-1, :], T_rev = -T[:, ::-1, :]
            rp_dir = r_p[::-1]
            rt_dir = -r_t[::-1]
        else:
            rp_dir = r_p
            rt_dir = r_t

        # Dot and cross: shape (M,)
        dot_p = np.tensordot(P, rp_dir, axes=([1, 2], [0, 1])) / float(N)
        cross_p = (
            np.tensordot(P[:, :, 0], rp_dir[:, 1], axes=([1], [0]))
            - np.tensordot(P[:, :, 1], rp_dir[:, 0], axes=([1], [0]))
        ) / float(N)

        dot_t = np.tensordot(T, rt_dir, axes=([1, 2], [0, 1])) / float(Nm1)
        cross_t = (
            np.tensordot(T[:, :, 0], rt_dir[:, 1], axes=([1], [0]))
            - np.tensordot(T[:, :, 1], rt_dir[:, 0], axes=([1], [0]))
        ) / float(Nm1)

        # Broadcast over all 12 angles: shape (12, M)
        inner_p = cos_angles[:, None] * dot_p[None, :] + sin_angles[:, None] * cross_p[None, :]
        inner_t = cos_angles[:, None] * dot_t[None, :] + sin_angles[:, None] * cross_t[None, :]

        # Normalized isotropic RMS error in [0, 2]
        rms_err = np.sqrt(np.maximum(0.0, 2.0 - 2.0 * inner_p))
        # Position similarity score in [0, 100]: rms_err=0 -> 100, rms_err=0.5 -> ~67, rms_err=1.0 -> ~33
        pos_score = np.clip(100.0 * (1.0 - rms_err / 1.35), 0.0, 100.0)
        # Tangent direction correlation in [0, 100]
        tan_score = np.clip(50.0 * (inner_t + 1.0), 0.0, 100.0)
        # Endpoint alignment boost (keeps opening/closing tips faithful)
        p0 = P[:, 0, :]
        p1 = P[:, -1, :]
        if is_straight:
            raw_true = 0.45 * pos_score + 0.55 * tan_score - base_pen[None, :] - len_pen[None, :]
        else:
            raw_true = 0.58 * pos_score + 0.42 * tan_score - base_pen[None, :] - len_pen[None, :]
        raw_true = np.clip(raw_true, 0.0, 100.0)

        # Add North-up bonus ONLY for ranking selection (reported score stays honest!)
        bonus = np.zeros((len(ROTATION_ANGLES_DEG), 1), dtype=np.float32)
        bonus[0, 0] = NORTH_UP_RANK_BONUS
        rank_mat = raw_true + bonus

        idx_a = np.argmax(rank_mat, axis=0)
        cand_rank = rank_mat[idx_a, np.arange(M)]
        cand_true = raw_true[idx_a, np.arange(M)]
        cand_ang = np.asarray(ROTATION_ANGLES_DEG, dtype=np.int16)[idx_a]

        improve = cand_rank > best_rank
        best_rank = np.where(improve, cand_rank, best_rank)
        best_true = np.where(improve, cand_true, best_true)
        best_angle = np.where(improve, cand_ang, best_angle)
        best_rev = np.where(improve, rev, best_rev)

    # --- Stage 2: Exact multi-criteria re-ranking on top candidates per region ---
    # Enforces exact rotated bounding-box aspect ratio (keeps glyphs tall & proportional)
    # and endpoint closeness while preserving 100% strict isotropic Mercator scaling.
    if not is_straight:
        skel_c = skel_r - skel_r.mean(axis=0)
        ref_w = max(float(np.ptp(skel_c[:, 0])), 1e-6)
        ref_h = max(float(np.ptp(skel_c[:, 1])), 1e-6)
        ref_ar = ref_w / ref_h
        ref_rms = float(np.sqrt(np.mean(np.sum(skel_c * skel_c, axis=1))))
        ref_end_gap = float(np.hypot(skel_c[-1, 0] - skel_c[0, 0], skel_c[-1, 1] - skel_c[0, 1])) / max(ref_rms, 1e-6)

        src_arr = bank["source"]
        stage2_idxs: list[int] = []
        for s_code in range(len(bank["source_ids"])):
            smask = np.where(src_arr == s_code)[0]
            if len(smask) == 0:
                continue
            top_k = min(650, len(smask))
            part = np.argpartition(-best_rank[smask], top_k - 1)[:top_k]
            stage2_idxs.extend(smask[part].tolist())
        # Initialize final scores low outside stage 2 so stage 2 winners always lead
        final_true = best_true * 0.65
        final_rank = best_rank * 0.65
        s2 = np.asarray(stage2_idxs, dtype=np.int64)
        s2_p = P[s2]  # (K, N, 2)
        s2_ang = best_angle[s2].astype(np.float32)
        s2_rev = best_rev[s2]
        # Reverse points where matched reversed
        s2_p = np.where(s2_rev[:, None, None], s2_p[:, ::-1, :], s2_p)
        th = np.radians(s2_ang)
        ct = np.cos(th)[:, None]
        st = np.sin(th)[:, None]
        rx = s2_p[:, :, 0] * ct - s2_p[:, :, 1] * st
        ry = s2_p[:, :, 0] * st + s2_p[:, :, 1] * ct
        cw = np.maximum(rx.max(axis=1) - rx.min(axis=1), 1e-4)
        ch_h = np.maximum(ry.max(axis=1) - ry.min(axis=1), 1e-4)
        cand_ar = cw / ch_h
        ar_err = np.abs(np.log(cand_ar / ref_ar))
        ar_pen = np.clip(ar_err * 22.0, 0.0, 28.0)

        # Endpoint distance error (normalized)
        ep0_d = np.hypot(rx[:, 0] - r_p[0, 0], ry[:, 0] - r_p[0, 1])
        ep1_d = np.hypot(rx[:, -1] - r_p[-1, 0], ry[:, -1] - r_p[-1, 1])
        ep_pen = np.clip((ep0_d + ep1_d) * 5.0, 0.0, 14.0)

        # Subtle vertical dominance check: ensure glyphs fill target height well
        # Compare candidate height/max-span vs reference height/max-span
        cand_fill = ch_h / np.maximum(cw, ch_h)
        ref_fill = ref_h / max(ref_w, ref_h)
        fill_pen = np.clip(np.abs(cand_fill - ref_fill) * 18.0, 0.0, 12.0)

        s2_true = np.clip(best_true[s2] - 0.55 * ar_pen - 0.45 * ep_pen - 0.35 * fill_pen, 0.0, 100.0)
        s2_bonus = np.where(best_angle[s2] == 0, NORTH_UP_RANK_BONUS, 0.0).astype(np.float32)
        final_true[s2] = s2_true
        final_rank[s2] = s2_true + s2_bonus
        return final_true, final_rank, best_angle, best_rev

    return best_true, best_rank, best_angle, best_rev


# ---------------------------------------------------------------------------
# Diverse Variant Selection
# ---------------------------------------------------------------------------


def select_diverse_variants(
    ch: str,
    gdef: dict[str, Any],
    bank: dict[str, Any],
    poly_cache: list[dict[str, Any]],
    true_scores: np.ndarray,
    rank_scores: np.ndarray,
    angles: np.ndarray,
    revs: np.ndarray,
    global_osm_usage: dict[int, int],
    max_variants: int = 3,
) -> list[dict[str, Any]]:
    """
    Pick up to 3 distinct variants prioritizing 1 North + 1 Central + 1 South
    regional diversity while avoiding overlapping windows and excessive OSM reuse.
    """
    reg_arr = bank["region"]
    osm_ids = bank["osm_id"]
    c_lat = bank["center_lat"]
    c_lng = bank["center_lng"]
    meta = bank["meta"]

    # Adjust selection rank so each glyph showcases a unique Thailand location
    # (prevent two glyphs from picking the exact same OSM feature window).
    usage_penalty = np.zeros(len(true_scores), dtype=np.float32)
    for oid, cnt in global_osm_usage.items():
        if cnt >= 1:
            usage_penalty += np.where(osm_ids == oid, min(20.0, cnt * 8.0), 0.0)
    adj_rank = rank_scores - usage_penalty

    chosen_idxs: list[int] = []

    def is_distinct(idx: int) -> bool:
        oid = int(osm_ids[idx])
        lat = float(c_lat[idx])
        lng = float(c_lng[idx])
        for prev in chosen_idxs:
            if int(osm_ids[prev]) == oid:
                # Same OSM way: reject if window centers are close
                d_km = math.hypot((lat - float(c_lat[prev])) * 111.0, (lng - float(c_lng[prev])) * 105.0)
                if d_km < 2.0:
                    return False
                # Also prefer different OSM ways for variants of the same glyph
                return False
            d_km = math.hypot((lat - float(c_lat[prev])) * 111.0, (lng - float(c_lng[prev])) * 105.0)
            if d_km < 0.8:
                return False
        return True

    # Step 1: pick the single best candidate from EACH of the 13 province/city hubs!
    src_arr = bank["source"]
    num_sources = len(bank["source_ids"])
    for s_code in range(num_sources):
        mask = np.where(src_arr == s_code)[0]
        if len(mask) == 0:
            continue
        order = mask[np.argsort(-adj_rank[mask])]
        picked_for_hub = False
        for cand_i in order[:80]:
            idx = int(cand_i)
            if is_distinct(idx):
                chosen_idxs.append(idx)
                picked_for_hub = True
                break
        if not picked_for_hub and len(order) > 0:
            chosen_idxs.append(int(order[0]))

    # Sort final variants: strongest rank_score first (respecting North-up preference!)
    chosen_idxs.sort(key=lambda idx: -float(adj_rank[idx]))

    variants: list[dict[str, Any]] = []
    target_box = tuple(gdef["target_box"])
    align_y = str(gdef["align_y"])
    code_hex = f"{ord(ch):04X}"

    for v_num, idx in enumerate(chosen_idxs, start=1):
        mr = meta[idx]
        pc = poly_cache[mr["poly_idx"]]
        geo_sub, merc_sub = slice_sub_polyline(pc["geo"], pc["merc"], pc["cum"], mr["s0"], mr["s1"])
        rot_deg = int(angles[idx])
        is_rev = bool(revs[idx])
        if is_rev:
            geo_sub = geo_sub[::-1].copy()
            merc_sub = merc_sub[::-1].copy()

        # Simplify synchronously while keeping exact 1:1 vertex correspondence
        min_v = 5 if bool(gdef.get("straight", False)) else 12
        max_v = 20 if bool(gdef.get("straight", False)) else 42
        targ_v = 10 if bool(gdef.get("straight", False)) else 26
        geo_simp, merc_simp = simplify_matched_pair(
            geo_sub, merc_sub, float(rot_deg), min_pts=min_v, max_pts=max_v, target_pts=targ_v
        )

        # Ensure >= 5 vertices (interpolate midpoint if a very short OSM segment had 3-4)
        while len(geo_simp) < 5 and len(geo_simp) >= 2:
            new_g = [geo_simp[0]]
            new_m = [merc_simp[0]]
            for k in range(len(geo_simp) - 1):
                new_g.append(0.5 * (geo_simp[k] + geo_simp[k + 1]))
                new_m.append(0.5 * (merc_simp[k] + merc_simp[k + 1]))
                new_g.append(geo_simp[k + 1])
                new_m.append(merc_simp[k + 1])
            geo_simp = np.asarray(new_g, dtype=np.float64)
            merc_simp = np.asarray(new_m, dtype=np.float64)

        pts_norm = map_merc_to_viewbox(merc_simp, float(rot_deg), target_box, align_y=align_y)
        svg_path = points_to_svg_path(pts_norm)

        min_lat = float(geo_simp[:, 0].min())
        max_lat = float(geo_simp[:, 0].max())
        min_lng = float(geo_simp[:, 1].min())
        max_lng = float(geo_simp[:, 1].max())
        mid_lat = float(geo_simp[:, 0].mean())
        mid_lng = float(geo_simp[:, 1].mean())
        length_km = haversine_length_km(geo_simp)
        oid = pc["osm_id"]
        global_osm_usage[oid] = global_osm_usage.get(oid, 0) + 1

        variants.append({
            "id": f"U+{code_hex}-{pc['source_id']}",
            "source_id": pc["source_id"],
            "feature_name": pc["feature_name"],
            "feature_type": pc["feature_type"],
            "province": pc["province"],
            "region": pc["region"],
            "osm_id": oid,
            "osm_url": f"https://www.openstreetmap.org/way/{oid}",
            "lat": round(mid_lat, 5),
            "lng": round(mid_lng, 5),
            "dms_lat": format_dms(mid_lat, True),
            "dms_lng": format_dms(mid_lng, False),
            "bbox": [round(min_lat, 5), round(min_lng, 5), round(max_lat, 5), round(max_lng, 5)],
            "rotation_deg": rot_deg,
            "length_km": round(length_km, 3),
            "match_score": round(float(true_scores[idx]), 1),
            "svg_path": svg_path,
            "points_norm": [[round(float(p[0]), 2), round(float(p[1]), 2)] for p in pts_norm],
            "geo_points": [[round(float(g[0]), 6), round(float(g[1]), 6)] for g in geo_simp],
        })

    return variants


# ---------------------------------------------------------------------------
# QA Contact Sheets (PIL)
# ---------------------------------------------------------------------------


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    # SukhumvitSet.ttc supports both Latin and Thai scripts cleanly (no missing-glyph tofu boxes).
    sukh = pathlib.Path("/System/Library/Fonts/Supplemental/SukhumvitSet.ttc")
    if sukh.exists():
        try:
            return ImageFont.truetype(str(sukh), size=size, index=(5 if bold else 2))
        except Exception:
            pass
    candidates = [
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/SFNSMono.ttf",
        "/System/Library/Fonts/Supplemental/Arial.ttf",
    ]
    for path in candidates:
        p = pathlib.Path(path)
        if p.exists():
            try:
                return ImageFont.truetype(str(p), size=size, index=(1 if bold and path.endswith(".ttc") else 0))
            except Exception:
                try:
                    return ImageFont.truetype(str(p), size=size)
                except Exception:
                    continue
    return ImageFont.load_default()


def draw_dashed_polyline(
    draw: ImageDraw.ImageDraw,
    pts: list[tuple[float, float]],
    fill: tuple[int, int, int],
    width: int = 2,
    dash: float = 5.0,
    gap: float = 4.0,
) -> None:
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        seg = math.hypot(x1 - x0, y1 - y0)
        if seg < 1e-6:
            continue
        dx, dy = (x1 - x0) / seg, (y1 - y0) / seg
        pos = 0.0
        while pos < seg:
            end = min(seg, pos + dash)
            draw.line(
                [(x0 + dx * pos, y0 + dy * pos), (x0 + dx * end, y0 + dy * end)],
                fill=fill,
                width=width,
            )
            pos += dash + gap


def render_contact_sheet(catalog: dict[str, Any], out_path: pathlib.Path) -> None:
    cols, rows = 7, 6
    cell_w, cell_h = 220, 265
    margin = 28
    header_h = 74
    W = margin * 2 + cols * cell_w
    H = margin * 2 + header_h + rows * cell_h

    bg = (18, 38, 30)  # #12261E dark forest
    card_bg = (24, 48, 38)
    card_border = (48, 78, 66)
    ref_color = (120, 145, 134)
    gps_color = (198, 230, 0)  # #C6E600 chartreuse
    text_hi = (236, 245, 240)
    text_lo = (158, 184, 173)
    warn_col = (255, 140, 82)

    img = Image.new("RGB", (W, H), bg)
    draw = ImageDraw.Draw(img)

    f_title = load_font(28, bold=True)
    f_sub = load_font(15, bold=False)
    f_name = load_font(15, bold=True)
    f_meta = load_font(12, bold=False)
    f_tiny = load_font(11, bold=False)

    stats = catalog["meta"]["stats"]
    draw.text(
        (margin, margin),
        "PAI TYPE  —  Loopless Thai GPS Glyph Contact Sheet (42 Unique Codepoints)",
        fill=text_hi,
        font=f_title,
    )
    draw.text(
        (margin, margin + 38),
        f"Strict 1:1 Web Mercator (Zero Coastlines)  |  "
        f"{stats['total_variants']} variants  |  N:{stats['regions']['North']}  I:{stats['regions'].get('Isan', 0)}  C:{stats['regions']['Central']}  S:{stats['regions']['South']}",
        fill=text_lo,
        font=f_sub,
    )

    glyphs = catalog["glyphs"]
    for idx, ch in enumerate(REQUIRED_ORDER):
        g = glyphs[ch]
        r, c = divmod(idx, cols)
        x0 = margin + c * cell_w + 5
        y0 = margin + header_h + r * cell_h + 5
        cw = cell_w - 10
        ch_h = cell_h - 10
        draw.rounded_rectangle([x0, y0, x0 + cw, y0 + ch_h], radius=8, fill=card_bg, outline=card_border, width=1)

        # Drawing frame for viewBox 0..100 x 0..120
        box_scale = 1.48
        ox = x0 + (cw - 100.0 * box_scale) * 0.5
        oy = y0 + 10.0

        # Subtle baseline (y=92) and consonant top (y=38) guides
        by_base = oy + 92.0 * box_scale
        by_top = oy + 38.0 * box_scale
        draw.line([(ox + 10, by_base), (ox + 100 * box_scale - 10, by_base)], fill=(42, 68, 58), width=1)
        draw.line([(ox + 10, by_top), (ox + 100 * box_scale - 10, by_top)], fill=(38, 60, 52), width=1)

        # Reference skeleton (dashed grey)
        ref_pts = [(ox + p[0] * box_scale, oy + p[1] * box_scale) for p in GLYPH_DEFS[ch]["skeleton"]]
        draw_dashed_polyline(draw, ref_pts, fill=ref_color, width=2, dash=5, gap=4)

        # Matched GPS stroke (best variant, bright chartreuse)
        v = g["variants"][0]
        gps_pts = [(ox + p[0] * box_scale, oy + p[1] * box_scale) for p in v["points_norm"]]
        if len(gps_pts) >= 2:
            draw.line(gps_pts, fill=gps_color, width=5, joint="curve")
            for p in gps_pts:
                draw.ellipse([p[0] - 2.2, p[1] - 2.2, p[0] + 2.2, p[1] + 2.2], fill=gps_color)
            # Mark start point subtly
            draw.ellipse([gps_pts[0][0] - 4, gps_pts[0][1] - 4, gps_pts[0][0] + 4, gps_pts[0][1] + 4], outline=(255, 255, 255), width=2)

        # Labels
        score_col = warn_col if v["match_score"] < 55.0 else gps_color
        ly = y0 + int(120 * box_scale) + 12
        draw.text((x0 + 10, ly), f"{g['name_en']} ({g['codepoint']})", fill=text_hi, font=f_name)
        draw.text(
            (x0 + 10, ly + 20),
            f"score {v['match_score']:.1f}  |  {v['region']}  |  {v['rotation_deg']}°",
            fill=score_col,
            font=f_meta,
        )
        fname = v["feature_name"]
        if len(fname) > 28:
            fname = fname[:26] + "…"
        draw.text((x0 + 10, ly + 37), f"{fname} ({v['length_km']:.1f} km)", fill=text_lo, font=f_tiny)

        # Secondary variants compact strip
        if len(g["variants"]) > 1:
            others = "  ·  ".join(
                f"{ov['region'][0]}:{ov['match_score']:.0f}/{ov['rotation_deg']}°" for ov in g["variants"][1:]
            )
            draw.text((x0 + 10, ly + 52), f"alt: {others}", fill=(120, 148, 136), font=f_tiny)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path)
    print(f"[qa] Saved contact sheet: {out_path}")


def is_above_vowel(ch: str) -> bool:
    return ch in "ัี็"


def is_tone_or_thanthakhat(ch: str) -> bool:
    return ch in "่์"


def is_below_vowel(ch: str) -> bool:
    return ch in "ุู"


def render_pilot_words_preview(catalog: dict[str, Any], out_path: pathlib.Path) -> None:
    glyphs = catalog["glyphs"]
    W = 1520
    row_h = 156
    header_h = 84
    margin = 40
    H = margin * 2 + header_h + len(PILOT_WORDS) * row_h

    bg = (18, 38, 30)
    row_alt = (23, 47, 37)
    gps_color = (198, 230, 0)
    gps_glow = (95, 118, 18)
    text_hi = (236, 245, 240)
    text_lo = (158, 184, 173)
    guide_col = (44, 72, 60)

    img = Image.new("RGB", (W, H), bg)
    draw = ImageDraw.Draw(img)

    f_title = load_font(28, bold=True)
    f_sub = load_font(15, bold=False)
    f_word = load_font(20, bold=True)
    f_meta = load_font(13, bold=False)

    draw.text((margin, margin), "PAI TYPE  —  9 Pilot Words Rendered in Real Thailand GPS Strokes", fill=text_hi, font=f_title)
    draw.text(
        (margin, margin + 38),
        "Every glyph is an unmodified, uniformly scaled, unmirrored OSM polyline fragment (variant 1 per character)",
        fill=text_lo,
        font=f_sub,
    )

    scale = 0.92
    for wi, pw in enumerate(PILOT_WORDS):
        y_top = margin + header_h + wi * row_h
        if wi % 2 == 1:
            draw.rounded_rectangle([margin, y_top, W - margin, y_top + row_h - 8], radius=10, fill=row_alt)

        # Left label column
        draw.text((margin + 20, y_top + 38), pw["english"], fill=text_hi, font=f_word)
        draw.text((margin + 20, y_top + 68), f"{pw['region']}  ·  {pw['tagline']}", fill=text_lo, font=f_meta)

        # Baseline guide
        ox_start = margin + 360
        oy = y_top + 20
        draw.line([(ox_start, oy + 92 * scale), (W - margin - 24, oy + 92 * scale)], fill=guide_col, width=1)
        draw.line([(ox_start, oy + 38 * scale), (W - margin - 24, oy + 38 * scale)], fill=(34, 56, 47), width=1)

        # Grapheme cluster placement
        thai = pw["thai"]
        cursor_x = 0.0
        last_base_x = 0.0
        last_base_char = ""
        has_above_vowel = False

        # Compute word total width slightly more loosely if tall
        for ch in thai:
            g = glyphs[ch]
            v = g["variants"][0]
            pts = v["points_norm"]
            if is_above_vowel(ch) or is_tone_or_thanthakhat(ch):
                base_g = glyphs[last_base_char] if last_base_char else g
                ax, ay = base_g["anchor_top"]
                dx = last_base_x + (ax - 50.0)
                dy = (ay - 30.0)
                if is_tone_or_thanthakhat(ch) and has_above_vowel:
                    dy -= 16.0
                if is_above_vowel(ch):
                    has_above_vowel = True
                draw_pts = [(ox_start + (p[0] + dx) * scale, oy + (p[1] + dy) * scale) for p in pts]
            elif is_below_vowel(ch):
                base_g = glyphs[last_base_char] if last_base_char else g
                ax, ay = base_g["anchor_bottom"]
                dx = last_base_x + (ax - 56.0)
                dy = (ay - 96.0)
                draw_pts = [(ox_start + (p[0] + dx) * scale, oy + (p[1] + dy) * scale) for p in pts]
            else:
                draw_pts = [(ox_start + (p[0] + cursor_x) * scale, oy + p[1] * scale) for p in pts]
                last_base_x = cursor_x
                last_base_char = ch
                has_above_vowel = False
                cursor_x += float(g["advance_width"]) + 6.0

            if len(draw_pts) >= 2:
                draw.line(draw_pts, fill=gps_glow, width=8, joint="curve")
                draw.line(draw_pts, fill=gps_color, width=4, joint="curve")

        # Small summary on far right
        word_scores = [glyphs[c]["variants"][0]["match_score"] for c in thai]
        avg_s = sum(word_scores) / len(word_scores)
        draw.text(
            (W - margin - 130, y_top + 54),
            f"avg {avg_s:.1f}",
            fill=gps_color if avg_s >= 60 else (255, 165, 92),
            font=f_meta,
        )

    out_path.parent.mkdir(parents=True, exist_ok=True)
    img.save(out_path)
    print(f"[qa] Saved pilot words preview: {out_path}")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main() -> int:
    t_start = time.time()
    if not POLYLINES_PATH.exists():
        print(f"ERROR: Missing {POLYLINES_PATH}", file=sys.stderr)
        return 1

    with POLYLINES_PATH.open("r", encoding="utf-8") as f:
        data = json.load(f)
    polylines = data["polylines"]
    print(f"[load] Loaded {len(polylines):,} polylines from {POLYLINES_PATH.name}")

    bank, poly_cache = build_candidate_bank(polylines)

    cos_angles = np.asarray([math.cos(math.radians(a)) for a in ROTATION_ANGLES_DEG], dtype=np.float32)
    sin_angles = np.asarray([math.sin(math.radians(a)) for a in ROTATION_ANGLES_DEG], dtype=np.float32)

    glyphs_out: dict[str, Any] = {}
    global_osm_usage: dict[int, int] = {}
    region_counts = {"North": 0, "Isan": 0, "Central": 0, "South": 0}
    source_counts: dict[str, int] = {sid: 0 for sid in bank["source_ids"]}
    total_variants = 0
    best_scores: list[float] = []

    print("\n[match] Scoring 42 Loopless Thai glyphs across 13 hubs (0 coastlines, strict 1:1 Mercator)...")
    for ch in REQUIRED_ORDER:
        gdef = GLYPH_DEFS[ch]
        true_s, rank_s, angs, revs = score_glyph_against_bank(ch, gdef, bank, cos_angles, sin_angles)
        variants = select_diverse_variants(
            ch, gdef, bank, poly_cache, true_s, rank_s, angs, revs, global_osm_usage, max_variants=13
        )
        for v in variants:
            region_counts[v["region"]] += 1
            source_counts[v["source_id"]] = source_counts.get(v["source_id"], 0) + 1
        total_variants += len(variants)
        best_scores.append(variants[0]["match_score"])

        ref_svg = points_to_svg_path(np.asarray(gdef["skeleton"], dtype=np.float64))
        glyphs_out[ch] = {
            "char": ch,
            "codepoint": f"U+{ord(ch):04X}",
            "name_en": gdef["name_en"],
            "category": gdef["category"],
            "advance_width": gdef["advance_width"],
            "anchor_top": gdef["anchor_top"],
            "anchor_bottom": gdef["anchor_bottom"],
            "reference_path": ref_svg,
            "variants": variants,
        }
        v0 = variants[0]
        regs = "/".join(v["region"][0] for v in variants)
        print(
            f"  U+{ord(ch):04X} {gdef['name_en']:<18}  best={v0['match_score']:5.1f}  "
            f"rot={v0['rotation_deg']:3d}°  regs={regs:<5}  {v0['feature_name'][:32]}"
        )

    catalog = {
        "meta": {
            "project": "PAI TYPE (ไป)",
            "version": "2.0.0",
            "generated_at": dt.datetime.now(dt.timezone.utc).isoformat(),
            "osm_attribution": "© OpenStreetMap contributors (ODbL)",
            "satellite_attribution": "Tiles © Esri — Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community",
            "pilot_words": PILOT_WORDS,
            "stats": {
                "total_glyphs": len(glyphs_out),
                "total_variants": total_variants,
                "regions": region_counts,
                "sources": source_counts,
            },
        },
        "glyphs": glyphs_out,
    }

    OUTPUT_JSON_PATH.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT_JSON_PATH.open("w", encoding="utf-8") as f:
        json.dump(catalog, f, ensure_ascii=False, separators=(",", ":"))
    print(f"\n[save] Wrote {OUTPUT_JSON_PATH} ({OUTPUT_JSON_PATH.stat().st_size / 1024:.1f} KB)")

    render_contact_sheet(catalog, QA_DIR / "glyph_contact_sheet.png")
    render_pilot_words_preview(catalog, QA_DIR / "pilot_words_preview.png")

    elapsed = time.time() - t_start
    print(
        f"[done] 42 glyphs, {total_variants} variants, regions={region_counts}, "
        f"best score min={min(best_scores):.1f} med={float(np.median(best_scores)):.1f} "
        f"max={max(best_scores):.1f} mean={float(np.mean(best_scores)):.1f}  ({elapsed:.1f}s)"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
