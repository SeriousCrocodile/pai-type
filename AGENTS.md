# AGENTS.md — PAI TYPE (`ไป`)

## Scope & Architecture
- **100% client-side static web app** (Vite + React + TypeScript + Tailwind CSS v4) deployed to GitHub Pages under base path `/pai-type/`.
- **Single source of truth for glyphs:** `src/data/glyphs.json`, conforming strictly to `src/types/glyph.ts`.
- **Zero backend / zero live Overpass calls in production:** All OpenStreetMap geometries are extracted, stitched, matched, and validated offline via `scripts/`.

## Non-Negotiable Constraints
1. **Real GPS Data Only:** Every glyph variant MUST come from a verified OpenStreetMap `way` inside Thailand (`5.5 <= lat <= 20.5`, `97.3 <= lng <= 105.7`). Never synthesize or fabricate coordinates, feature names, or OSM IDs.
2. **Strict 1:1 Satellite Fidelity:** Projection from `[lat, lng]` to SVG `viewBox="0 0 100 120"` uses Web Mercator (`EPSG:3857`) with **uniform isotropic scaling** and **zero mirroring**. Rotations are explicitly recorded in `rotation_deg` and applied identically to the Esri World Imagery proof overlay.
3. **Default Turbulence = 0%:** The studio defaults to `turbulence = 0` so the rendered stroke matches its satellite proof out of the box.
4. **Export Gating (V1):** Free HD PNG export (`1:1`, `9:16`, `4:5`) with DMS telemetry ledger. Vector SVG export remains locked behind the V1 License modal.
5. **Language Rule:** All source code, identifiers, comments, documentation, JSON metadata, and git commits are strictly English. Thai script is used exclusively for actual Thai words/glyphs and optional `TH` UI localization.

## Verification Commands
```bash
/Users/seriouscrocodile/Serious-AI/.venv/bin/python scripts/validate_glyphs.py
pnpm run typecheck && pnpm run build
```
