import type { GlyphCatalog } from '../types/glyph';
import { hexToRgba, isLightHex } from '../data/palettes';
import {
  computeInterlacedChars,
  layoutThaiWord,
  type LayerMode,
  type PlacedGlyph,
} from './thaiLayout';
import { getSourceLabel, type DataSourceFilter, type WayTypeFilter } from '../data/sources';

export type ExportFormat = 'png-1-1' | 'png-9-16' | 'png-4-5';

export interface ExportSpec {
  id: ExportFormat;
  label: string;
  width: number;
  height: number;
  ratio: string;
}

export const EXPORT_SPECS: Record<ExportFormat, ExportSpec> = {
  'png-1-1': { id: 'png-1-1', label: 'PNG 1:1', width: 2160, height: 2160, ratio: '1:1' },
  'png-9-16': { id: 'png-9-16', label: 'PNG 9:16', width: 1440, height: 2560, ratio: '9:16' },
  'png-4-5': { id: 'png-4-5', label: 'PNG 4:5', width: 1800, height: 2250, ratio: '4:5' },
};

export interface ExportParams {
  format: ExportFormat;
  thaiText: string;
  englishText: string;
  catalog: GlyphCatalog;
  terrain: string;
  backgroundPhotoUrl?: string | null;
  photoDim?: number;
  route: string;
  titleColor?: string | null;
  titleScale?: number;
  titleOffsetY?: number;
  stroke: number;
  flow: number;
  turbulence: number;
  sourceFilter: DataSourceFilter;
  wayTypeFilter: WayTypeFilter;
  variantOverrides: Record<string, number>;
  layerMode: LayerMode;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load background image: ${src}`));
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  w: number,
  h: number,
) {
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = w / h;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;
  if (srcRatio > dstRatio) {
    sw = img.naturalHeight * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / dstRatio;
    sy = (img.naturalHeight - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
}

function uniqueTelemetryGlyphs(glyphs: PlacedGlyph[]): PlacedGlyph[] {
  const seen = new Set<string>();
  const out: PlacedGlyph[] = [];
  for (const g of glyphs) {
    const key = `${g.char}-${g.variantIndex}`;
    if (!seen.has(key)) {
      seen.add(key);
      out.push(g);
    }
  }
  return out;
}

/**
 * Generates and triggers download of an HD PNG poster combining:
 * - Layer 1: Thai GPS movement strokes
 * - Layer 2: Interlaced Space Grotesk English wordmark
 * - Layer 3: Automatic Martian Mono DMS telemetry ledger + OSM/Esri credits
 */
export async function exportCompositionPng(params: ExportParams): Promise<void> {
  const spec = EXPORT_SPECS[params.format];
  const { width: w, height: h } = spec;

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Could not initialize 2D canvas context');
  }

  const hasPhoto = Boolean(params.backgroundPhotoUrl);
  const lightTerrain = !hasPhoto && isLightHex(params.terrain);
  const fgText = lightTerrain ? '#141816' : '#F4F5F0';
  const effectiveTitleColor = params.titleColor ?? fgText;
  const titleScalePct = params.titleScale ?? 100;
  const titleOffsetYUnits = params.titleOffsetY ?? 0;
  const mutedColor = hexToRgba(fgText, hasPhoto ? 0.72 : 0.56);

  // 1. Background terrain or curated/uploaded photo
  ctx.fillStyle = params.terrain;
  ctx.fillRect(0, 0, w, h);

  if (params.backgroundPhotoUrl) {
    const img = await loadImage(params.backgroundPhotoUrl);
    drawCoverImage(ctx, img, w, h);
    const dim = Math.max(0, Math.min(75, params.photoDim ?? 28)) / 100;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, `rgba(8, 12, 10, ${Math.min(0.85, dim + 0.08).toFixed(2)})`);
    grad.addColorStop(0.45, `rgba(8, 12, 10, ${dim.toFixed(2)})`);
    grad.addColorStop(0.75, `rgba(8, 12, 10, ${Math.min(0.86, dim + 0.24).toFixed(2)})`);
    grad.addColorStop(1, `rgba(8, 12, 10, ${Math.min(0.92, dim + 0.42).toFixed(2)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  const pad = Math.round(w * 0.06);
  const headerY = Math.round(h * 0.068);

  // Top minimal header
  ctx.save();
  ctx.fillStyle = params.route;
  ctx.font = `600 ${Math.round(w * 0.022)}px "Noto Sans Thai", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText('ไป', pad, headerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = mutedColor;
  ctx.font = `400 ${Math.round(w * 0.0115)}px "Martian Mono", monospace`;
  const modeTag = getSourceLabel(params.sourceFilter, false).toUpperCase();
  ctx.fillText(`${modeTag}  ·  ${spec.ratio}`, w - pad, headerY);
  ctx.restore();

  // Compute Thai layout
  const layout = layoutThaiWord(params.thaiText, params.catalog, {
    flow: params.flow,
    turbulence: params.turbulence,
    sourceFilter: params.sourceFilter,
    wayTypeFilter: params.wayTypeFilter,
    variantOverrides: params.variantOverrides,
  });

  // Composition stage area (reserving bottom room for Layer 3 telemetry ledger)
  const stageTop = Math.round(h * 0.14);
  const ledgerHeight = Math.round(h * (params.format === 'png-9-16' ? 0.25 : 0.23));
  const stageBottom = h - ledgerHeight - Math.round(h * 0.03);
  const stageH = stageBottom - stageTop;
  const stageW = w - pad * 2;
  const stageCenterX = w / 2;
  const stageCenterY = stageTop + stageH * (params.layerMode === 'stacked' ? 0.43 : 0.5);

  const vb = layout.contentBounds;
  const enTrimmed = params.englishText.trim().toUpperCase();
  const enCenterX = vb.x + vb.width / 2;
  const visualMidY = vb.y + vb.height / 2;
  const opticalBaseY = Math.round(visualMidY * 0.45 + layout.englishBandY * 0.55);
  const enCenterY = opticalBaseY + titleOffsetYUnits;
  const LETTER_SPACING_EM = 0.04;
  const baseEnSize = 48;
  const probe = computeInterlacedChars(enTrimmed, baseEnSize, LETTER_SPACING_EM, enCenterX, enCenterY, layout.glyphs);
  const maxEnAllowed = Math.max(vb.width * 1.18, 240);
  const baseFit =
    enTrimmed && probe.totalWidth > maxEnAllowed
      ? Math.max(24, Math.min(50, (maxEnAllowed / probe.totalWidth) * baseEnSize))
      : Math.min(50, baseEnSize);
  const enFontUnits = Math.max(16, Math.min(82, baseFit * (titleScalePct / 100)));
  const interlaced = !enTrimmed
    ? probe
    : computeInterlacedChars(enTrimmed, enFontUnits, LETTER_SPACING_EM, enCenterX, enCenterY, layout.glyphs);

  const effectiveW =
    enTrimmed && (params.layerMode === 'interlaced' || params.layerMode === 'overlay')
      ? Math.max(vb.width, interlaced.totalWidth + 68)
      : vb.width;

  const targetMaxW = stageW * 0.86;
  const targetMaxH = stageH * 0.62;
  const scale = Math.min(targetMaxW / Math.max(80, effectiveW), targetMaxH / Math.max(60, vb.height));
  const tx = stageCenterX - enCenterX * scale;
  const ty = stageCenterY - (vb.y + vb.height / 2) * scale;
  const thaiStrokeUnits = Math.max(2.2, params.stroke * 0.42);

  const drawStackedEnglishLayer = (yCenter: number, alpha: number, fontSizeFactor: number) => {
    if (!enTrimmed) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = effectiveTitleColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const maxEnW = w * 0.84;
    let fontSize = Math.round(Math.min(w * fontSizeFactor, stageH * 0.22) * (titleScalePct / 100));
    ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    const measured = ctx.measureText(enTrimmed).width;
    if (measured > maxEnW) {
      fontSize = Math.max(36, Math.floor((fontSize * maxEnW) / measured));
      ctx.font = `700 ${fontSize}px "Space Grotesk", sans-serif`;
    }
    ctx.fillText(enTrimmed, w / 2, yCenter + titleOffsetYUnits * 4);
    ctx.restore();
  };

  // Unified 3-layer flush weave matching TypeStudio.tsx (BELÉM style, 100% solid, zero halo)
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(scale, scale);

  const drawInterlacedPass = (targetLayer: 'back' | 'front') => {
    if (!enTrimmed) return;
    ctx.save();
    ctx.font = `700 ${enFontUnits}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = effectiveTitleColor;
    ctx.globalAlpha = 1;
    for (const item of interlaced.chars) {
      if (item.layer === targetLayer && item.char.trim().length > 0) {
        ctx.fillText(item.char, item.x, enCenterY);
      }
    }
    ctx.restore();
  };

  // Overlay mode places faint English BEHIND all Thai strokes
  if (params.layerMode === 'overlay' && enTrimmed) {
    ctx.save();
    ctx.font = `700 ${enFontUnits}px "Space Grotesk", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = effectiveTitleColor;
    ctx.fillText(enTrimmed, enCenterX, enCenterY);
    ctx.restore();
  }

  // Layer 1 (BACK): Indivisible English letters behind continuous Thai strokes
  if (params.layerMode === 'interlaced') {
    drawInterlacedPass('back');
  }

  // Layer 2 (MIDDLE): ALL Thai GPS strokes — 100% intact, unbroken
  ctx.strokeStyle = params.route;
  ctx.lineWidth = thaiStrokeUnits;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (layout.glyphs.length > 0) {
    for (const g of layout.glyphs) {
      if (g.pathD) {
        ctx.stroke(new Path2D(g.pathD));
      }
    }
  }

  // Layer 3 (FRONT): Alternating indivisible English letters in front of Thai strokes
  if (params.layerMode === 'interlaced') {
    drawInterlacedPass('front');
  }
  ctx.restore();

  // Fallback Thai typography if catalog is not yet populated
  if (layout.glyphs.length === 0 && params.thaiText.trim()) {
    ctx.save();
    ctx.fillStyle = params.route;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontSize = Math.round(Math.min(w * 0.24, stageH * 0.42));
    ctx.font = `500 ${fontSize}px "Noto Sans Thai", sans-serif`;
    ctx.fillText(params.thaiText, w / 2, stageCenterY);
    ctx.restore();
  }

  // If stacked, place English cleanly below Thai
  if (params.layerMode === 'stacked') {
    drawStackedEnglishLayer(stageCenterY + Math.min(stageH * 0.34, 290), 0.96, 0.088);
  }

  // Layer 3: Automatic GPS Telemetry Ledger
  const ledgerTop = h - ledgerHeight;
  ctx.save();
  ctx.strokeStyle = hexToRgba(params.route, 0.28);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(pad, ledgerTop);
  ctx.lineTo(w - pad, ledgerTop);
  ctx.stroke();

  const items = uniqueTelemetryGlyphs(layout.glyphs).slice(0, params.format === 'png-9-16' ? 8 : 9);
  const cols = params.format === 'png-9-16' ? 2 : 3;
  const colW = (w - pad * 2) / cols;
  const rowH = Math.round(h * 0.044);

  const labelSize = Math.round(w * 0.0115);
  const metaSize = Math.round(w * 0.0098);

  items.forEach((g, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const ix = pad + col * colW;
    const iy = ledgerTop + Math.round(h * 0.036) + row * rowH;

    ctx.fillStyle = params.route;
    ctx.font = `500 ${labelSize}px "Martian Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillText(`[${g.char}-${g.variantIndex}] ${g.variant.feature_name}`, ix, iy, colW - 28);

    ctx.fillStyle = mutedColor;
    ctx.font = `400 ${metaSize}px "Martian Mono", monospace`;
    ctx.fillText(
      `${g.variant.dms_lat}  ${g.variant.dms_lng}  ·  ${g.variant.length_km.toFixed(1)} km`,
      ix,
      iy + labelSize + 8,
      colW - 28,
    );
  });

  if (items.length === 0) {
    ctx.fillStyle = mutedColor;
    ctx.font = `400 ${metaSize}px "Martian Mono", monospace`;
    ctx.textBaseline = 'top';
    ctx.fillText(
      'THAILAND MOVEMENT TYPE  ·  SATELLITE-VERIFIED EPSG:3857  ·  OSM ODbL',
      pad,
      ledgerTop + Math.round(h * 0.04),
    );
  }

  // Bottom attribution strip
  const creditY = h - Math.round(h * 0.032);
  ctx.fillStyle = mutedColor;
  ctx.font = `400 ${Math.round(w * 0.0095)}px "Martian Mono", monospace`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(
    `${params.catalog.meta.osm_attribution}  ·  ${params.catalog.meta.satellite_attribution}`,
    pad,
    creditY,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = params.route;
  ctx.fillText('FREE PERSONAL & SOCIAL USE  ·  PAI TYPE V1', w - pad, creditY);
  ctx.restore();

  // Trigger download
  const slug = (params.englishText || 'specimen')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'specimen';

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) throw new Error('PNG encoding failed');

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `pai-type-${slug}-${spec.ratio.replace(':', 'x')}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
