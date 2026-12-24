import type { GlyphCatalog, GlyphCategory, GlyphEntry, GlyphVariant, ThaiRegion } from '../types/glyph';

export type RegionFilter = 'All' | ThaiRegion;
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
  /** Alternating foreground sub-paths rendered OVER the English layer in interlaced mode */
  overPassPaths: string[];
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
  regionFilter: RegionFilter;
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

/** Selects active variant index honoring regionFilter and user click overrides. */
export function resolveVariant(
  entry: GlyphEntry,
  regionFilter: RegionFilter,
  overrideIndex?: number,
): { variant: GlyphVariant; index: number } {
  const variants = entry.variants;
  if (!variants.length) {
    return {
      index: 0,
      variant: {
        id: `${entry.char}-0`,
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

  if (regionFilter !== 'All') {
    const matchIdx = variants.findIndex((v) => v.region === regionFilter);
    if (matchIdx >= 0) {
      return { variant: variants[matchIdx], index: matchIdx };
    }
  }

  return { variant: variants[0], index: 0 };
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

/**
 * Samples the exact same Catmull-Rom cubic Bezier curve generated by
 * pointsToSvgPath(), resampled by arc length for accurate over/under splits.
 */
function sampleSmoothCurve(points: Point2D[], flowPct: number, targetSamples = 48): Point2D[] {
  if (points.length <= 2) return points;

  const tension = Math.max(0, Math.min(1, flowPct / 100));
  const raw: Point2D[] = [points[0]];

  if (tension <= 0.01) {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        raw.push({
          x: a.x + (b.x - a.x) * t,
          y: a.y + (b.y - a.y) * t,
        });
      }
    }
  } else {
    const k = (1 / 6) * tension * 1.2;
    const steps = 8;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[Math.max(0, i - 1)];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[Math.min(points.length - 1, i + 2)];

      const cp1x = p1.x + (p2.x - p0.x) * k;
      const cp1y = p1.y + (p2.y - p0.y) * k;
      const cp2x = p2.x - (p3.x - p1.x) * k;
      const cp2y = p2.y - (p3.y - p1.y) * k;

      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const mt = 1 - t;
        raw.push({
          x:
            mt * mt * mt * p1.x +
            3 * mt * mt * t * cp1x +
            3 * mt * t * t * cp2x +
            t * t * t * p2.x,
          y:
            mt * mt * mt * p1.y +
            3 * mt * mt * t * cp1y +
            3 * mt * t * t * cp2y +
            t * t * t * p2.y,
        });
      }
    }
  }

  // Resample uniformly by cumulative arc length
  const cumLen: number[] = [0];
  for (let i = 1; i < raw.length; i++) {
    cumLen.push(cumLen[i - 1] + Math.hypot(raw[i].x - raw[i - 1].x, raw[i].y - raw[i - 1].y));
  }
  const totalLen = cumLen[cumLen.length - 1];
  if (totalLen <= 0.001) return raw;

  const resampled: Point2D[] = [];
  let cursor = 0;
  for (let s = 0; s < targetSamples; s++) {
    const target = (s / (targetSamples - 1)) * totalLen;
    while (cursor < cumLen.length - 2 && cumLen[cursor + 1] < target) {
      cursor++;
    }
    const segLen = cumLen[cursor + 1] - cumLen[cursor] || 1;
    const localT = (target - cumLen[cursor]) / segLen;
    const a = raw[cursor];
    const b = raw[cursor + 1];
    resampled.push({
      x: a.x + (b.x - a.x) * localT,
      y: a.y + (b.y - a.y) * localT,
    });
  }
  return resampled;
}

function polylineToSvgPath(points: Point2D[]): string {
  if (!points.length) return '';
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
  }
  return d;
}

/**
 * Splits a Thai glyph stroke at its natural vertical extrema (top arches or
 * bottom bends farthest from the English text band) so OVER/UNDER transitions
 * weave cleanly around the English letterforms.
 */
function buildOverPassPaths(
  points: Point2D[],
  flowPct: number,
  category: GlyphCategory,
  clusterIdx: number,
  enMidY = ENGLISH_BAND_Y,
): string[] {
  if (!points.length) return [];

  // Diacritics sit cleanly above/below the English band — always render OVER
  if (category === 'above_mark' || category === 'below_mark') {
    return [pointsToSvgPath(points, flowPct)];
  }

  const dense = sampleSmoothCurve(points, flowPct, 48);
  if (dense.length < 6) {
    return clusterIdx % 2 === 0 ? [pointsToSvgPath(points, flowPct)] : [];
  }

  // Compute cumulative arc length and bounding height
  let minY = Infinity;
  let maxY = -Infinity;
  const cumLen: number[] = [0];
  for (let i = 0; i < dense.length; i++) {
    if (dense[i].y < minY) minY = dense[i].y;
    if (dense[i].y > maxY) maxY = dense[i].y;
    if (i > 0) {
      cumLen.push(cumLen[i - 1] + Math.hypot(dense[i].x - dense[i - 1].x, dense[i].y - dense[i - 1].y));
    }
  }
  const totalArc = cumLen[cumLen.length - 1] || 1;
  const normT = cumLen.map((l) => l / totalArc);
  const spanH = Math.max(12, maxY - minY);

  // Count substantial vertical direction reversals
  let turns = 0;
  let prevDir = 0;
  let anchorY = dense[0].y;
  for (let i = 1; i < dense.length; i++) {
    const dy = dense[i].y - anchorY;
    if (Math.abs(dy) >= 12) {
      const dir = dy > 0 ? 1 : -1;
      if (prevDir !== 0 && dir !== prevDir) {
        turns++;
      }
      prevDir = dir;
      anchorY = dense[i].y;
    }
  }

  const useThree = turns >= 2 || totalArc / spanH > 2.9;

  const findExtremum = (tMin: number, tMax: number): number => {
    let bestIdx = Math.floor(((tMin + tMax) / 2) * (dense.length - 1));
    let bestDist = -1;
    for (let i = 1; i < dense.length - 1; i++) {
      if (normT[i] >= tMin && normT[i] <= tMax) {
        const dist = Math.abs(dense[i].y - enMidY);
        if (dist > bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
    }
    return bestIdx;
  };

  const splits = useThree
    ? [findExtremum(0.22, 0.44), findExtremum(0.56, 0.78)].sort((a, b) => a - b)
    : [findExtremum(0.34, 0.66)];

  const boundaries = [0, ...splits, dense.length - 1];
  const overPaths: string[] = [];

  for (let s = 0; s < boundaries.length - 1; s++) {
    const start = boundaries[s];
    const end = boundaries[s + 1];
    if (end <= start) continue;
    // Alternate OVER / UNDER per segment AND offset by cluster index so adjacent glyphs weave rhythmically
    const isOver = (s + clusterIdx) % 2 === 0;
    if (isOver) {
      const slice = dense.slice(start, end + 1);
      if (slice.length >= 2) {
        overPaths.push(polylineToSvgPath(slice));
      }
    }
  }

  return overPaths;
}

function buildPlacedGlyph(
  char: string,
  idx: number,
  entry: GlyphEntry,
  offsetX: number,
  offsetY: number,
  clusterIdx: number,
  options: LayoutOptions,
): PlacedGlyph {
  const override = options.variantOverrides[`${idx}-${char}`] ?? options.variantOverrides[char];
  const { variant, index: variantIndex } = resolveVariant(entry, options.regionFilter, override);

  // STRICT 1:1 translation inside native viewBox="0 0 100 120" — zero non-uniform stretch!
  const rawPoints: Point2D[] = variant.points_norm.map(([nx, ny]) => ({
    x: offsetX + nx,
    y: offsetY + ny,
  }));

  const turbSeed = hashString(`${variant.id}-${idx}-${options.seed ?? 7}`);
  const points = applyTurbulence(rawPoints, options.turbulence, turbSeed, 4.5);
  const category = classifyThaiChar(char, entry);
  const pathD = points.length > 0 ? pointsToSvgPath(points, options.flow) : variant.svg_path || '';
  const overPassPaths =
    points.length > 0
      ? buildOverPassPaths(points, options.flow, category, clusterIdx, ENGLISH_BAND_Y)
      : [];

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
    overPassPaths,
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
  let baseClusterIndex = 0;
  const tracking = 11;

  for (const cluster of clusters) {
    if (cluster.baseChar === ' ') {
      cursorX += 38;
      continue;
    }

    const baseEntry = catalog.glyphs[cluster.baseChar];
    if (!baseEntry) {
      missingChars.push(cluster.baseChar);
      cursorX += 56;
      baseClusterIndex++;
      continue;
    }

    const currentClusterIdx = baseClusterIndex;
    baseClusterIndex++;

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
      currentClusterIdx,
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
      placed.push(
        buildPlacedGlyph(av.char, av.idx, avEntry, mx, -aboveLiftY, currentClusterIdx, options),
      );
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
      placed.push(
        buildPlacedGlyph(at.char, at.idx, atEntry, mx, -aboveLiftY, currentClusterIdx, options),
      );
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
      placed.push(
        buildPlacedGlyph(bv.char, bv.idx, bvEntry, mx, belowDropY, currentClusterIdx, options),
      );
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
  const { variant } = resolveVariant(entry, 'All', variantIndex);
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
