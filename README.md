# PAI TYPE (`ไป`) — Thailand Movement Type

A generative **Loopless Thai** typography system and interactive web design system built from **real OpenStreetMap GPS geometry** across Thailand — inspired by *Igaratipo* (Amazônia / FutureBrand, 2026) and reframed around the Thai concept of movement and travel (`ไป` = to go).

**Live Site:** https://seriouscrocodile.github.io/pai-type/

---

## Core Design Principles

- **Zero Touristic Clichés:** No temples, tuk-tuks, or elephants. Only physical geography that moves people across Thailand:
  - **North:** Highland switchbacks & mountain roads (Highway 1095 Chiang Mai → Pai → Mae Hong Son, Nan highland routes, Doi Inthanon).
  - **Central:** Meandering rivers & historic khlong networks (Chao Phraya & Bang Krachao oxbow, Amphawa / Mae Klong khlongs, Mekong River).
  - **South:** Coastlines, lagoons & mangrove channels (Songkhla Lake, Krabi & Phang Nga limestone bays, Trang mangroves, Phuket headlands, Tapi River delta).
- **Strict 1:1 Satellite Fidelity:** Every glyph variant is matched from a real OpenStreetMap `way` projected in Web Mercator (`EPSG:3857`) using **uniform isotropic scaling only** — zero non-uniform stretching and zero mirroring — so the stroke matches **Esri World Imagery** satellite photos pixel-for-pixel.
- **Interlaced Bilingual System:**
  1. **Layer 1 (Geography):** Loopless Thai glyph strokes derived from real GPS coordinates.
  2. **Layer 2 (International):** Geometric uppercase English wordmark (`Space Grotesk`) woven with the Thai baseline.
  3. **Layer 3 (Telemetry):** Automatic `Martian Mono` DMS coordinates, physical length (`km`), region tag, and direct OpenStreetMap way link.

---

## Pilot Corpus (9 Words → 32 Unique Thai Codepoints)

`ไป` · `กรุงเทพมหานคร` · `เชียงใหม่` · `ภูเก็ต` · `สงขลา` · `นครศรีธรรมราช` · `สุราษฎร์ธานี` · `น่าน` · `ตรัง`

- **21 Consonants:** `ก ข ค ง ช ฎ ต ท ธ น ป พ ภ ม ย ร ล ศ ษ ส ห`
- **3 Leading Vowels:** `เ ใ ไ`
- **1 Following Vowel:** `า`
- **5 Above-Base Marks:** `ั ี ็ ่ ์`
- **2 Below-Base Vowels:** `ุ ู`

---

## Project Structure

```text
pai-type/
├── scripts/
│   ├── extract_geo.py       # Overpass API extractor + endpoint/oneway stitcher
│   ├── build_glyphs.py      # Isotropic EPSG:3857 sliding-window matcher + QA generator
│   └── validate_glyphs.py   # Schema, Thailand bounds & 1:1 aspect-ratio verifier
├── data/
│   ├── raw_osm/             # Cached Overpass JSON responses (gitignored)
│   ├── processed/           # Stitched real polylines (polylines.json)
│   └── qa/                  # Contact sheets & pilot word previews
├── src/
│   ├── types/glyph.ts       # Shared TypeScript data contract
│   ├── data/                # glyphs.json, Thailand palettes, EN/TH i18n
│   ├── engine/              # thaiLayout.ts, satelliteTiles.ts, exportEngine.ts
│   └── components/          # TypeStudio, ControlDock, GlyphAtlas, SatelliteModal, etc.
└── .github/workflows/
    └── deploy.yml           # Automated GitHub Pages deployment
```

---

## Local Development

```bash
# Install frontend dependencies
pnpm install

# Run development server
pnpm dev

# Typecheck & production build
pnpm run typecheck && pnpm run build
```

### Rebuilding Geographic Data & Glyphs

Using the local Python virtual environment (`requests`, `numpy`, `scipy`, `PIL`):

```bash
/Users/seriouscrocodile/Serious-AI/.venv/bin/python scripts/extract_geo.py
/Users/seriouscrocodile/Serious-AI/.venv/bin/python scripts/build_glyphs.py
/Users/seriouscrocodile/Serious-AI/.venv/bin/python scripts/validate_glyphs.py
```

---

## License & Attribution

- **Typography & Tool (V1):** *All Rights Reserved — Free for Personal & Non-Commercial Social Use. Commercial, Print, and Brand Licensing available on request.*
- **Geographic Vectors:** © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (`ODbL`).
- **Satellite Imagery:** Esri World Imagery.
