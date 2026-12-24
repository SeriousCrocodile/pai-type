import type { GlyphCatalog, GlyphCategory, GlyphEntry, GlyphVariant } from '../types/glyph';
import type { DataSourceFilter, WayTypeFilter } from '../data/sources';

export type LayerMode = 'interlaced' | 'overlay' | 'stacked' | 'thai';

export interface Point2D {
  x: number;
  y: number;
}

export interface PlacedGlyph {
  key: string; // e.g. "0-ป"
  index: number; // position in rendered sequence
  char: string;
  entry: GlyphEntry;
  variant: GlyphVariant;
  variantIndex: number;
  category: GlyphCategory;
  // Coordinate frame inside layout SVG viewBox
  x: number;
  y: number;
  width: number;
  height: number;
  // Final transformed points & SVG path
  points: Point2D[];
  pathD: string;
  referencePathD: string;
  // Tight bbox of actual stroke points for hover reticle
  bbox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  startPoint: Point2D;
  endPoint: Point2D;
  isMissingFallback?: boolean;
}

export interface ThaiLayoutResult {
  glyphs: PlacedGlyph[];
  missingChars: string[];
  viewBox: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  contentBounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  baselineY: number;
  englishBandY: number;
  totalPoints: number;
}

export interface LayoutOptions {
  flow: number; // 0..100 Catmull-Rom smoothing
  turbulence: number; // 0..100 deterministic seeded displacement
  sourceFilter: DataSourceFilter;
  wayTypeFilter?: WayTypeFilter;
  variantOverrides: Record<string, number>; // char or index key -> variant index
  seed?: number;
}

// Unicode sets for Thai script positioning
const LEADING_VOWELS = new Set(['เ', 'แ', 'โ', 'ใ', 'ไ']);
const FOLLOWING_VOWELS = new Set(['า', 'ะ', 'ำ', 'ๅ']);
const ABOVE_VOWELS = new Set(['ั', 'ิ', 'ี', 'ึ', 'ื', 'ํ']);
const ABOVE_TONES_SIGNS = new Set(['็', '่', '้', '๊', '๋', '์']);
const BELOW_VOWELS = new Set(['ุ', 'ู', 'ฺ']);

const BASELINE_Y = 92;
const ENGLISH_BAND_Y = 64;
const VIEWBOX_W = 100;
const VIEWBOX_H = 120;

export function classifyThaiChar(char: string, entry?: GlyphEntry): GlyphCategory {
  if (entry?.category) return entry.category;
  if (LEADING_VOWELS.has(char)) return 'leading_vowel';
  if (FOLLOWING_VOWELS.has(char)) return 'following_vowel';
  if (ABOVE_VOWELS.has(char) || ABOVE_TONES_SIGNS.has(char)) return 'above_mark';
  if (BELOW_VOWELS.has(char)) return 'below_mark';
  return 'consonant';
}

export function isToneOrSign(char: string): boolean {
  return ABOVE_TONES_SIGNS.has(char);
}

/** Deterministic PRNG (Mulberry32) so turbulence is stable and jitter-free. */
function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Normalizes raw points_norm into [0..1] x [0..1] range regardless of whether
 * the GIS pipeline emitted [0..1], [0..100], or arbitrary positive canvas coords.
 */
export function detectCoordScale(points: [number, number][]): number {
  if (!points.length) return 1;
  let maxAbs = 0;
  for (const [x, y] of points) {
    maxAbs = Math.max(maxAbs, Math.abs(x), Math.abs(y));
  }
  if (maxAbs <= 1.5) return 1;
  if (maxAbs <= 150) return 100;
  return maxAbs;
}

/** Applies deterministic normal-vector displacement along polyline vertices. */
export function applyTurbulence(
  points: Point2D[],
  turbulencePct: number,
  seed: number,
  amplitudeMax = 4.2,
): Point2D[] {
  if (turbulencePct <= 0.01 || points.length < 3) return points;
  const amp = (turbulencePct / 100) * amplitudeMax;
  const rng = seededRandom(seed);
  const out: Point2D[] = [points[0]];

  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    const next = points[i + 1];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy) || 1;
    // Unit normal perpendicular to local tangent
    const nx = -dy / len;
    const ny = dx / len;
    // Smooth harmonic + seeded micro displacement
    const phase = (rng() * 2 - 1) * 0.75 + Math.sin(i * 1.45 + seed * 0.01) * 0.45;
    out.push({
      x: curr.x + nx * phase * amp,
      y: curr.y + ny * phase * amp,
    });
  }

  out.push(points[points.length - 1]);
  return out;
}

/**
 * Converts a polyline to either straight segments (flow = 0) or a smooth
 * Catmull-Rom → Cubic Bezier SVG path string (flow = 0..100%).
 */
export function pointsToSvgPath(points: Point2D[], flowPct: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  }

  const tension = Math.max(0, Math.min(1, flowPct / 100));
  if (tension <= 0.01 || points.length === 2) {
    let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
    }
    return d;
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  // Factor scales Catmull-Rom tangents cleanly (1/6 is canonical smooth curve)
  const k = (1 / 6) * tension * 1.2;

  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) * k;
    const cp1y = p1.y + (p2.y - p0.y) * k;
    const cp2x = p2.x - (p3.x - p1.x) * k;
    const cp2y = p2.y - (p3.y - p1.y) * k;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

/** Returns candidate variant indices matching active sourceFilter and wayTypeFilter. */
export function filterVariantIndices(
  entry: GlyphEntry,
  sourceFilter: DataSourceFilter,
  wayTypeFilter: WayTypeFilter = 'all',
): number[] {
  const variants = entry.variants;
  if (!variants.length) return [];

  let sourceMatched: number[] = [];
  if (sourceFilter === 'All') {
    sourceMatched = variants.map((_, i) => i);
  } else if (sourceFilter.startsWith('region:')) {
    const reg = sourceFilter.slice(7);
    sourceMatched = variants
      .map((v, i) => (v.region === reg ? i : -1))
      .filter((i) => i >= 0);
  } else {
    sourceMatched = variants
      .map((v, i) => (v.source_id === sourceFilter ? i : -1))
      .filter((i) => i >= 0);
  }

  if (!sourceMatched.length) {
    sourceMatched = variants.map((_, i) => i);
  }

  if (wayTypeFilter === 'all') return sourceMatched;

  const wayMatched = sourceMatched.filter((idx) => {
    const ft = variants[idx].feature_type;
    return wayTypeFilter === 'road' ? ft === 'road' : ft === 'river' || ft === 'khlong';
  });

  if (wayMatched.length > 0) return wayMatched;

  // Fallback across all sources if active hub lacks requested way type for this glyph
  const globalWayMatched = variants
    .map((v, i) => {
      const ok =
        wayTypeFilter === 'road'
          ? v.feature_type === 'road'
          : v.feature_type === 'river' || v.feature_type === 'khlong';
      return ok ? i : -1;
    })
    .filter((i) => i >= 0);

  return globalWayMatched.length > 0 ? sourceMatched : sourceMatched;
}

/** Selects active variant index honoring sourceFilter, wayTypeFilter, and user click overrides. */
export function resolveVariant(
  entry: GlyphEntry,
  sourceFilter: DataSourceFilter,
  wayTypeFilter: WayTypeFilter = 'all',
  overrideIndex?: number,
): { variant: GlyphVariant; index: number } {
  const variants = entry.variants;
  if (!variants.length) {
    return {
      index: 0,
      variant: {
        id: `${entry.char}-0`,
        source_id: 'bangkok',
        feature_name: entry.name_en,
        feature_type: 'road',
        province: 'Thailand',
        region: 'Central',
        osm_id: 0,
        osm_url: 'https://www.openstreetmap.org',
        lat: 13.7563,
        lng: 100.5018,
        dms_lat: `13°45'23"N`,
        dms_lng: `100°30'06"E`,
        bbox: [13.74, 100.49, 13.77, 100.52],
        rotation_deg: 0,
        length_km: 1.0,
        match_score: 0,
        svg_path: entry.reference_path,
        points_norm: [],
        geo_points: [],
      },
    };
  }

  if (typeof overrideIndex === 'number') {
    const idx = ((overrideIndex % variants.length) + variants.length) % variants.length;
    return { variant: variants[idx], index: idx };
  }

  const pool = filterVariantIndices(entry, sourceFilter, wayTypeFilter);
  const chosenIdx = pool[0] ?? 0;
  return { variant: variants[chosenIdx], index: chosenIdx };
}

/**
 * Splits a Thai string into grapheme clusters where each cluster has a base
 * consonant (or standalone vowel) plus optional stacked above/below marks.
 */
interface ThaiCluster {
  baseChar: string;
  baseIdx: number;
  aboveVowels: { char: string; idx: number }[];
  aboveTones: { char: string; idx: number }[];
  belowVowels: { char: string; idx: number }[];
}

function segmentThaiClusters(text: string, catalog: GlyphCatalog): ThaiCluster[] {
  const chars = Array.from(text);
  const clusters: ThaiCluster[] = [];

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === ' ') {
      clusters.push({
        baseChar: ' ',
        baseIdx: i,
        aboveVowels: [],
        aboveTones: [],
        belowVowels: [],
      });
      continue;
    }

    const entry = catalog.glyphs[ch];
    const cat = classifyThaiChar(ch, entry);

    if (cat === 'above_mark' && clusters.length > 0 && clusters[clusters.length - 1].baseChar !== ' ') {
      const target = clusters[clusters.length - 1];
      if (isToneOrSign(ch)) {
        target.aboveTones.push({ char: ch, idx: i });
      } else {
        target.aboveVowels.push({ char: ch, idx: i });
      }
      continue;
    }

    if (cat === 'below_mark' && clusters.length > 0 && clusters[clusters.length - 1].baseChar !== ' ') {
      clusters[clusters.length - 1].belowVowels.push({ char: ch, idx: i });
      continue;
    }

    clusters.push({
      baseChar: ch,
      baseIdx: i,
      aboveVowels: [],
      aboveTones: [],
      belowVowels: [],
    });
  }

  return clusters;
}

function computePointsBBox(points: Point2D[], fallback: { x: number; y: number; width: number; height: number }) {
  if (!points.length) return fallback;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    x: minX,
    y: minY,
    width: Math.max(12, maxX - minX),
    height: Math.max(12, maxY - minY),
  };
}

export interface InterlacedChar {
  char: string;
  layer: 'back' | 'front';
  /** Left X coordinate in SVG viewBox units */
  x: number;
  width: number;
}

let cachedMeasureCanvas: HTMLCanvasElement | null = null;

function measureCharWidth(ch: string, fontSize: number): number {
  if (typeof document !== 'undefined') {
    if (!cachedMeasureCanvas) {
      cachedMeasureCanvas = document.createElement('canvas');
    }
    const ctx = cachedMeasureCanvas.getContext('2d');
    if (ctx) {
      ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
      return ctx.measureText(ch).width;
    }
  }
  if (ch === ' ') return fontSize * 0.28;
  if (ch === 'I' || ch === '/') return fontSize * 0.34;
  if (ch === 'M' || ch === 'W') return fontSize * 0.86;
  return fontSize * 0.64;
}

/**
 * Exact 2D segment vs axis-aligned bounding box (AABB) intersection test
 * (Liang-Barsky clipping) so vertical strokes with endpoints outside the
 * English letter box are always detected as overlapping.
 */
function segmentIntersectsBox(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = bx - ax;
  const dy = by - ay;

  const checks: [number, number][] = [
    [-dx, ax - minX],
    [dx, maxX - ax],
    [-dy, ay - minY],
    [dy, maxY - ay],
  ];

  for (const [p, q] of checks) {
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) {
        if (r > t1) return false;
        if (r > t0) t0 = r;
      } else {
        if (r < t0) return false;
        if (r < t1) t1 = r;
      }
    }
  }
  return t0 <= t1;
}

/**
 * Assigns each indivisible English character to either the 'back' layer
 * (Thai GPS stroke passes OVER) or the 'front' layer (English letter passes OVER).
 * Overlapping letters strictly alternate so every word weaves cleanly like BELÉM,
 * with zero mid-stroke slicing and zero dark halos.
 */
export function computeInterlacedChars(
  englishText: string,
  fontSize: number,
  letterSpacingEm: number,
  centerX: number,
  centerY: number,
  glyphs: PlacedGlyph[],
): { chars: InterlacedChar[]; totalWidth: number; startX: number } {
  const rawChars = Array.from(englishText);
  if (!rawChars.length) {
    return { chars: [], totalWidth: 0, startX: centerX };
  }

  const spacingPx = fontSize * letterSpacingEm;
  const widths = rawChars.map((ch) => measureCharWidth(ch, fontSize));
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, rawChars.length - 1) * spacingPx;
  const startX = centerX - totalWidth / 2;

  const enTop = centerY - fontSize * 0.42;
  const enBottom = centerY + fontSize * 0.42;

  let cursorX = startX;
  let overlapCounter = 0;
  const chars: InterlacedChar[] = [];

  for (let i = 0; i < rawChars.length; i++) {
    const ch = rawChars[i];
    const w = widths[i];
    const minX = cursorX - 2;
    const maxX = cursorX + w + 2;
    const minY = enTop - 2;
    const maxY = enBottom + 2;

    let layer: 'back' | 'front' = 'back';

    if (ch.trim().length > 0 && glyphs.length > 0) {
      let overlaps = false;
      for (let gi = 0; gi < glyphs.length && !overlaps; gi++) {
        const g = glyphs[gi];
        // Quick glyph bbox rejection
        if (
          g.bbox.x + g.bbox.width < minX ||
          g.bbox.x > maxX ||
          g.bbox.y + g.bbox.height < minY ||
          g.bbox.y > maxY
        ) {
          continue;
        }
        const pts = g.points;
        if (pts.length === 1) {
          overlaps = pts[0].x >= minX && pts[0].x <= maxX && pts[0].y >= minY && pts[0].y <= maxY;
        } else {
          for (let pi = 0; pi < pts.length - 1; pi++) {
            const a = pts[pi];
            const b = pts[pi + 1];
            if (segmentIntersectsBox(a.x, a.y, b.x, b.y, minX, minY, maxX, maxY)) {
              overlaps = true;
              break;
            }
          }
        }
      }

      if (overlaps) {
        // Strictly alternate every overlapping letter: back -> front -> back -> front
        layer = overlapCounter % 2 === 0 ? 'back' : 'front';
        overlapCounter++;
      }
    }

    chars.push({ char: ch, layer, x: cursorX, width: w });
    cursorX += w + spacingPx;
  }

  return { chars, totalWidth, startX };
}

function buildPlacedGlyph(
  char: string,
  idx: number,
  entry: GlyphEntry,
  offsetX: number,
  offsetY: number,
  options: LayoutOptions,
): PlacedGlyph {
  const override = options.variantOverrides[`${idx}-${char}`] ?? options.variantOverrides[char];
  const { variant, index: variantIndex } = resolveVariant(
    entry,
    options.sourceFilter,
    options.wayTypeFilter ?? 'all',
    override,
  );

  // STRICT 1:1 translation inside native viewBox="0 0 100 120" — zero non-uniform stretch!
  const rawPoints: Point2D[] = variant.points_norm.map(([nx, ny]) => ({
    x: offsetX + nx,
    y: offsetY + ny,
  }));

  const turbSeed = hashString(`${variant.id}-${idx}-${options.seed ?? 7}`);
  const points = applyTurbulence(rawPoints, options.turbulence, turbSeed, 4.5);
  const category = classifyThaiChar(char, entry);
  const pathD = points.length > 0 ? pointsToSvgPath(points, options.flow) : variant.svg_path || '';

  const fallbackBox = { x: offsetX + 16, y: offsetY + 32, width: 68, height: 60 };
  const bbox = computePointsBBox(points, fallbackBox);
  const startPoint = points[0] ?? { x: offsetX + 20, y: offsetY + 60 };
  const endPoint = points[points.length - 1] ?? { x: offsetX + 80, y: offsetY + 60 };

  return {
    key: `${idx}-${char}`,
    index: idx,
    char,
    entry,
    variant,
    variantIndex,
    category,
    x: offsetX,
    y: offsetY,
    width: VIEWBOX_W,
    height: VIEWBOX_H,
    points,
    pathD,
    referencePathD: entry.reference_path || '',
    bbox,
    startPoint,
    endPoint,
  };
}

/**
 * Main Thai Movement Type layout engine.
 * Positions consonants, inline leading/following vowels, stacked above vowels
 * + lifted tone marks, and below vowels with clean tracking and telemetry boxes.
 */
export function layoutThaiWord(
  text: string,
  catalog: GlyphCatalog,
  options: LayoutOptions,
): ThaiLayoutResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      glyphs: [],
      missingChars: [],
      viewBox: { x: -40, y: -10, width: 220, height: 140 },
      contentBounds: { x: 0, y: 0, width: 140, height: 100 },
      baselineY: BASELINE_Y,
      englishBandY: ENGLISH_BAND_Y,
      totalPoints: 0,
    };
  }

  const clusters = segmentThaiClusters(trimmed, catalog);
  const placed: PlacedGlyph[] = [];
  const missingChars: string[] = [];

  let cursorX = 0;
  const tracking = 11;

  for (const cluster of clusters) {
    if (cluster.baseChar === ' ') {
      cursorX += 38;
      continue;
    }

    const baseEntry = catalog.glyphs[cluster.baseChar];
    if (!baseEntry) {
      // Native support for Sara Ae (แ, U+0E41): render as two real Sara E (เ) stems
      // using distinct OSM variants with tight inter-stem kerning.
      if (cluster.baseChar === 'แ' && catalog.glyphs['เ']) {
        const eEntry = catalog.glyphs['เ'];
        const stemW = 20;
        const g1 = buildPlacedGlyph(
          'เ',
          cluster.baseIdx * 100 + 1,
          eEntry,
          cursorX - (VIEWBOX_W - stemW) / 2,
          0,
          {
            ...options,
            variantOverrides: {
              ...options.variantOverrides,
              [`${cluster.baseIdx * 100 + 1}-เ`]: 0,
            },
          },
        );
        const g2 = buildPlacedGlyph(
          'เ',
          cluster.baseIdx * 100 + 2,
          eEntry,
          cursorX + stemW - (VIEWBOX_W - stemW) / 2,
          0,
          {
            ...options,
            variantOverrides: {
              ...options.variantOverrides,
              [`${cluster.baseIdx * 100 + 2}-เ`]: eEntry.variants.length > 1 ? 1 : 0,
            },
          },
        );
        placed.push(g1, g2);
        cursorX += stemW * 2 + 8;
        continue;
      }

      missingChars.push(cluster.baseChar);
      cursorX += 56;
      continue;
    }

    const cat = classifyThaiChar(cluster.baseChar, baseEntry);
    const advW =
      baseEntry.advance_width && baseEntry.advance_width > 0
        ? baseEntry.advance_width
        : cat === 'leading_vowel'
          ? 42
          : cat === 'following_vowel'
            ? 46
            : 64;

    // Position base glyph centered on its advance box inside native 100x120 coordinates
    const glyphOffsetX = cursorX - (VIEWBOX_W - advW) / 2;
    const baseGlyph = buildPlacedGlyph(
      cluster.baseChar,
      cluster.baseIdx,
      baseEntry,
      glyphOffsetX,
      0,
      options,
    );
    placed.push(baseGlyph);

    // Real anchor coordinates in viewBox="0 0 100 120" units
    const baseTopX = glyphOffsetX + (baseEntry.anchor_top?.[0] ?? 50);
    const baseBotX = glyphOffsetX + (baseEntry.anchor_bottom?.[0] ?? 56);

    // Stack above-base vowels first, then lift tone/sign marks cleanly above them
    let aboveLiftY = 0;
    for (const av of cluster.aboveVowels) {
      const avEntry = catalog.glyphs[av.char];
      if (!avEntry) {
        missingChars.push(av.char);
        continue;
      }
      const markCenterX = avEntry.anchor_top?.[0] ?? 50;
      const mx = baseTopX - markCenterX;
      placed.push(buildPlacedGlyph(av.char, av.idx, avEntry, mx, -aboveLiftY, options));
      aboveLiftY += 22;
    }

    for (const at of cluster.aboveTones) {
      const atEntry = catalog.glyphs[at.char];
      if (!atEntry) {
        missingChars.push(at.char);
        continue;
      }
      const markCenterX = atEntry.anchor_top?.[0] ?? 50;
      const mx = baseTopX - markCenterX;
      placed.push(buildPlacedGlyph(at.char, at.idx, atEntry, mx, -aboveLiftY, options));
      aboveLiftY += 21;
    }

    let belowDropY = 0;
    for (const bv of cluster.belowVowels) {
      const bvEntry = catalog.glyphs[bv.char];
      if (!bvEntry) {
        missingChars.push(bv.char);
        continue;
      }
      const markCenterX = bvEntry.anchor_bottom?.[0] ?? 56;
      const mx = baseBotX - markCenterX;
      placed.push(buildPlacedGlyph(bv.char, bv.idx, bvEntry, mx, belowDropY, options));
      belowDropY += 22;
    }

    cursorX += advW + tracking;
  }

  // Compute tight overall bounds
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let totalPoints = 0;

  for (const g of placed) {
    totalPoints += g.points.length;
    minX = Math.min(minX, g.bbox.x);
    minY = Math.min(minY, g.bbox.y);
    maxX = Math.max(maxX, g.bbox.x + g.bbox.width);
    maxY = Math.max(maxY, g.bbox.y + g.bbox.height);
  }

  if (!placed.length) {
    minX = 0;
    minY = 0;
    maxX = 160;
    maxY = 100;
  }

  const contentBounds = {
    x: minX,
    y: minY,
    width: Math.max(60, maxX - minX),
    height: Math.max(60, maxY - minY),
  };

  const padX = Math.max(36, contentBounds.width * 0.1);
  const padTop = 36;
  const padBottom = 34;

  const viewBox = {
    x: contentBounds.x - padX,
    y: contentBounds.y - padTop,
    width: contentBounds.width + padX * 2,
    height: contentBounds.height + padTop + padBottom,
  };

  return {
    glyphs: placed,
    missingChars: Array.from(new Set(missingChars)),
    viewBox,
    contentBounds,
    baselineY: BASELINE_Y,
    englishBandY: ENGLISH_BAND_Y,
    totalPoints,
  };
}

/**
 * Helper to transform a single glyph entry inside its native 100x120 viewBox
 * (strict 1:1 uniform scale) for Atlas cards and thumbnails.
 */
export function layoutSingleGlyph(
  entry: GlyphEntry,
  variantIndex: number,
  options: { flow?: number; turbulence?: number } = {},
): {
  variant: GlyphVariant;
  pathD: string;
  referencePathD: string;
  points: Point2D[];
} {
  const { variant } = resolveVariant(entry, 'All', 'all', variantIndex);
  const rawPoints: Point2D[] = variant.points_norm.map(([nx, ny]) => ({
    x: nx,
    y: ny,
  }));

  const points = applyTurbulence(rawPoints, options.turbulence ?? 0, hashString(variant.id), 3.4);
  const pathD = points.length > 0 ? pointsToSvgPath(points, options.flow ?? 15) : variant.svg_path || '';

  return {
    variant,
    pathD,
    referencePathD: entry.reference_path || '',
    points,
  };
}
