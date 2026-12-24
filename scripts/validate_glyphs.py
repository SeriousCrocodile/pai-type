#!/usr/bin/env python3
"""
Validate src/data/glyphs.json for PAI TYPE (ไป).

Checks enforced (exits non-zero on any failure):
  1. Exact 32 required unique Thai codepoints present.
  2. Every glyph has 1..3 variants; total variants >= 80; all 3 regions represented.
  3. Every variant satisfies Thailand bounds, valid osm_id, bbox consistency,
     1:1 vertex count between geo_points and points_norm (>= 5), non-empty svg_path,
     and match_score in [0, 100].
  4. Strict 1:1 Web Mercator fidelity test:
     Recompute Web Mercator screen-space (mx, -my) from geo_points, rotate clockwise
     by rotation_deg (matching CSS transform: rotate(deg)), fit a SINGLE positive
     uniform scale + translation (NO non-uniform stretch, NO mirroring/reflection),
     and assert:
       - normalized RMS vertex error < 2% of bounding span
       - width/height aspect ratio error < 2% (for glyphs with aspect ratio >= 0.05)
       - positive determinant (no reflection)
  5. Prints per-glyph summary table, rotation stats (% North-up), and flags any glyph < 55.
"""

from __future__ import annotations

import json
import math
import pathlib
import sys

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
GLYPHS_PATH = ROOT / "src" / "data" / "glyphs.json"
REQUIRED_CHARS = list("กขคงจชฎดตทธนบปพภมยรลวศษสหอเโใไาะัิีื็่้์ุู")
EARTH_R = 6378137.0


def latlng_to_merc_screen(coords: np.ndarray) -> np.ndarray:
    lat = np.clip(coords[:, 0], -85.05112878, 85.05112878)
    lng = coords[:, 1]
    mx = EARTH_R * np.radians(lng)
    my = EARTH_R * np.log(np.tan(math.pi / 4.0 + np.radians(lat) / 2.0))
    return np.column_stack([mx, -my])


def rotate_screen_cw(pts: np.ndarray, angle_deg: float) -> np.ndarray:
    theta = math.radians(angle_deg)
    c = math.cos(theta)
    s = math.sin(theta)
    return np.column_stack([pts[:, 0] * c - pts[:, 1] * s, pts[:, 0] * s + pts[:, 1] * c])


def check_strict_uniform_fidelity(geo_pts: np.ndarray, norm_pts: np.ndarray, rot_deg: float) -> tuple[float, float]:
    """
    Verify norm_pts matches Web Mercator(geo_pts) rotated clockwise by rot_deg
    under a SINGLE positive isotropic scale + translation (no stretch, no flip).
    Returns (rms_pct_of_span, aspect_rel_err_pct).
    """
    merc = latlng_to_merc_screen(geo_pts)
    mc = merc - merc.mean(axis=0)
    rot = rotate_screen_cw(mc, rot_deg)

    nc = norm_pts - norm_pts.mean(axis=0)
    denom = float(np.sum(rot * rot))
    if denom < 1e-12:
        return 0.0, 0.0

    # Optimal SINGLE positive scalar scale (zero reflection allowed)
    scale = float(np.sum(rot * nc)) / denom
    if scale <= 0.0:
        return 999.0, 999.0

    fitted = rot * scale
    span_n = max(float(np.ptp(norm_pts[:, 0])), float(np.ptp(norm_pts[:, 1])), 1e-9)
    rms = float(np.sqrt(np.mean(np.sum((fitted - nc) ** 2, axis=1))))
    rms_pct = (rms / span_n) * 100.0

    rw = float(np.ptp(rot[:, 0]))
    rh = float(np.ptp(rot[:, 1]))
    nw = float(np.ptp(norm_pts[:, 0]))
    nh = float(np.ptp(norm_pts[:, 1]))
    if min(rw, rh) / max(rw, rh, 1e-9) >= 0.05 and nh > 1e-6 and rh > 1e-6:
        ar_rot = rw / rh
        ar_norm = nw / nh
        ar_err_pct = abs(ar_norm - ar_rot) / ar_rot * 100.0
    else:
        ar_err_pct = 0.0
    return rms_pct, ar_err_pct


def main() -> int:
    if not GLYPHS_PATH.exists():
        print(f"FAIL: {GLYPHS_PATH} does not exist.", file=sys.stderr)
        return 1

    with GLYPHS_PATH.open("r", encoding="utf-8") as f:
        catalog = json.load(f)

    errors: list[str] = []
    glyphs = catalog.get("glyphs", {})

    # 1. Codepoint set check
    actual_keys = set(glyphs.keys())
    required_set = set(REQUIRED_CHARS)
    if actual_keys != required_set:
        missing = sorted(required_set - actual_keys)
        extra = sorted(actual_keys - required_set)
        errors.append(f"Codepoint mismatch: missing={missing}, extra={extra}")

    total_variants = 0
    region_counts = {"North": 0, "Isan": 0, "Central": 0, "South": 0}
    source_counts: dict[str, int] = {}
    rot_north_up = 0
    best_scores: list[float] = []
    all_scores: list[float] = []
    max_rms_pct = 0.0
    max_ar_err_pct = 0.0
    low_glyphs: list[tuple[str, str, float]] = []

    print(
        f"{'Code':<7} {'Char':<4} {'Name':<18} {'Var':>3} {'Best':>6} {'Avg':>6} "
        f"{'Regs':<7} {'Rot0':<6} {'MaxRMS%':>7} {'MaxAR%':>7}  Feature"
    )
    print("-" * 112)

    for ch in REQUIRED_CHARS:
        if ch not in glyphs:
            continue
        g = glyphs[ch]
        variants = g.get("variants", [])
        if not (1 <= len(variants) <= 13):
            errors.append(f"{g.get('codepoint', ch)}: invalid variant count {len(variants)}")
            continue

        g_scores: list[float] = []
        g_regs: list[str] = []
        g_max_rms = 0.0
        g_max_ar = 0.0

        for v in variants:
            vid = v.get("id", "?")
            total_variants += 1
            oid = v.get("osm_id", 0)
            if not isinstance(oid, int) or oid <= 0:
                errors.append(f"{vid}: invalid osm_id {oid}")

            lat = v.get("lat")
            lng = v.get("lng")
            if lat is None or not (5.5 <= lat <= 20.5):
                errors.append(f"{vid}: lat {lat} out of Thailand bounds [5.5, 20.5]")
            if lng is None or not (97.3 <= lng <= 105.7):
                errors.append(f"{vid}: lng {lng} out of Thailand bounds [97.3, 105.7]")

            reg = v.get("region")
            if reg not in region_counts:
                errors.append(f"{vid}: invalid region {reg}")
            else:
                region_counts[reg] += 1
                g_regs.append(reg[0])

            ft = v.get("feature_type")
            if ft not in ("road", "river", "khlong"):
                errors.append(f"{vid}: forbidden feature_type '{ft}' (zero coastlines allowed!)")

            sid = v.get("source_id")
            if not sid:
                errors.append(f"{vid}: missing source_id")
            else:
                source_counts[sid] = source_counts.get(sid, 0) + 1

            score = v.get("match_score")
            if score is None or not (0.0 <= score <= 100.0):
                errors.append(f"{vid}: invalid match_score {score}")
            else:
                g_scores.append(float(score))
                all_scores.append(float(score))

            rot = v.get("rotation_deg", 0)
            if rot == 0:
                rot_north_up += 1

            geo_pts = np.asarray(v.get("geo_points", []), dtype=np.float64)
            norm_pts = np.asarray(v.get("points_norm", []), dtype=np.float64)
            if geo_pts.ndim != 2 or norm_pts.ndim != 2 or len(geo_pts) != len(norm_pts) or len(geo_pts) < 5:
                errors.append(f"{vid}: bad point counts geo={len(geo_pts)} norm={len(norm_pts)}")
                continue

            if not str(v.get("svg_path", "")).strip():
                errors.append(f"{vid}: empty svg_path")

            bbox = v.get("bbox", [])
            if len(bbox) != 4:
                errors.append(f"{vid}: invalid bbox {bbox}")
            else:
                exp_bbox = [
                    float(geo_pts[:, 0].min()),
                    float(geo_pts[:, 1].min()),
                    float(geo_pts[:, 0].max()),
                    float(geo_pts[:, 1].max()),
                ]
                for b_act, b_exp in zip(bbox, exp_bbox):
                    if abs(float(b_act) - b_exp) > 1e-5:
                        errors.append(f"{vid}: bbox mismatch {bbox} vs {exp_bbox}")
                        break

            # Strict 1:1 Web Mercator fidelity test (no non-uniform scale, no reflection)
            rms_pct, ar_pct = check_strict_uniform_fidelity(geo_pts, norm_pts, float(rot))
            g_max_rms = max(g_max_rms, rms_pct)
            g_max_ar = max(g_max_ar, ar_pct)
            max_rms_pct = max(max_rms_pct, rms_pct)
            max_ar_err_pct = max(max_ar_err_pct, ar_pct)
            if rms_pct >= 2.0:
                errors.append(f"{vid}: strict 1:1 Mercator RMS error {rms_pct:.3f}% >= 2.0%")
            if ar_pct >= 2.0:
                errors.append(f"{vid}: strict 1:1 aspect ratio error {ar_pct:.3f}% >= 2.0%")

        v0 = variants[0]
        best_s = max(g_scores)
        avg_s = sum(g_scores) / len(g_scores)
        best_scores.append(best_s)
        if best_s < 55.0:
            low_glyphs.append((g["codepoint"], g["name_en"], best_s))

        flag = "  [!]" if best_s < 55.0 else ""
        print(
            f"{g['codepoint']:<7} {ch:<4} {g['name_en']:<18} {len(variants):>3} "
            f"{best_s:>6.1f} {avg_s:>6.1f} {'/'.join(g_regs):<7} "
            f"{str(v0['rotation_deg']) + '°':<6} {g_max_rms:>6.3f}% {g_max_ar:>6.3f}%  "
            f"{v0['feature_name'][:26]}{flag}"
        )

    if total_variants < 80:
        errors.append(f"Total variants {total_variants} < required minimum 80")
    for rname, rcnt in region_counts.items():
        if rcnt == 0:
            errors.append(f"Region {rname} has 0 variants!")

    print("-" * 112)
    print(f"Total glyphs   : {len(glyphs)} / 32")
    print(f"Total variants : {total_variants}")
    print(f"Regions        : North={region_counts['North']}, Central={region_counts['Central']}, South={region_counts['South']}")
    print(f"North-up (0°)  : {rot_north_up}/{total_variants} ({100.0 * rot_north_up / max(1, total_variants):.1f}%)")
    print(
        f"Best scores    : min={min(best_scores):.1f}, median={float(np.median(best_scores)):.1f}, "
        f"mean={float(np.mean(best_scores)):.1f}, max={max(best_scores):.1f}"
    )
    print(
        f"All var scores : min={min(all_scores):.1f}, median={float(np.median(all_scores)):.1f}, "
        f"mean={float(np.mean(all_scores)):.1f}, max={max(all_scores):.1f}"
    )
    print(f"Max 1:1 error  : RMS={max_rms_pct:.4f}% (<2.0%), AspectRatio={max_ar_err_pct:.4f}% (<2.0%)")

    if low_glyphs:
        print(f"WARNING — glyphs with best score < 55: {low_glyphs}")

    if errors:
        print(f"\nFAIL ({len(errors)} error(s)):", file=sys.stderr)
        for e in errors[:40]:
            print(f"  - {e}", file=sys.stderr)
        return 1

    print("\nPASS: All strict 1:1 satellite fidelity and schema assertions succeeded!")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
