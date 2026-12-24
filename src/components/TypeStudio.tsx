import React, { useMemo, useState } from 'react';
import { ExternalLink, Maximize2, X } from 'lucide-react';
import type { GlyphCatalog, GlyphEntry } from '../types/glyph';
import {
  layoutThaiWord,
  type LayerMode,
  type PlacedGlyph,
  type RegionFilter,
} from '../engine/thaiLayout';
import { hexToRgba, isLightHex } from '../data/palettes';
import type { UIStrings } from '../data/i18n';
import { SatelliteView } from './SatelliteView';

interface TypeStudioProps {
  catalog: GlyphCatalog;
  thaiText: string;
  englishText: string;
  terrainColor: string;
  routeColor: string;
  stroke: number;
  flow: number;
  turbulence: number;
  currentOn: boolean;
  regionFilter: RegionFilter;
  variantOverrides: Record<string, number>;
  layerMode: LayerMode;
  shuffleSeed: number;
  onCycleGlyphVariant: (glyph: PlacedGlyph) => void;
  satelliteOpen: boolean;
  onCloseSatellite: () => void;
  selectedGlyphKey: string | null;
  onSelectGlyphKey: (key: string) => void;
  onOpenSatelliteModal: (entry: GlyphEntry, variantIdx: number) => void;
  dock?: React.ReactNode;
  t: UIStrings;
}

export const TypeStudio: React.FC<TypeStudioProps> = ({
  catalog,
  thaiText,
  englishText,
  terrainColor,
  routeColor,
  stroke,
  flow,
  turbulence,
  currentOn,
  regionFilter,
  variantOverrides,
  layerMode,
  shuffleSeed,
  onCycleGlyphVariant,
  satelliteOpen,
  onCloseSatellite,
  selectedGlyphKey,
  onSelectGlyphKey,
  onOpenSatelliteModal,
  dock,
  t,
}) => {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const layout = useMemo(
    () =>
      layoutThaiWord(thaiText, catalog, {
        flow,
        turbulence,
        regionFilter,
        variantOverrides,
        seed: shuffleSeed,
      }),
    [thaiText, catalog, flow, turbulence, regionFilter, variantOverrides, shuffleSeed],
  );

  const hoveredGlyph = useMemo(
    () => layout.glyphs.find((g) => g.key === hoveredKey) ?? null,
    [layout.glyphs, hoveredKey],
  );

  const proofGlyph = useMemo(() => {
    if (hoveredGlyph) return hoveredGlyph;
    if (selectedGlyphKey) {
      const found = layout.glyphs.find((g) => g.key === selectedGlyphKey);
      if (found) return found;
    }
    return layout.glyphs[0] ?? null;
  }, [hoveredGlyph, selectedGlyphKey, layout.glyphs]);

  const lightTerrain = isLightHex(terrainColor);
  const fgText = lightTerrain ? '#141816' : '#F4F5F0';
  const catalogEmpty = Object.keys(catalog.glyphs).length === 0;

  const enTrimmed = englishText.trim().toUpperCase();

  // Dynamic Thai fallback sizing when glyphs.json is empty
  const thaiFallbackSize = useMemo(() => {
    const len = Math.max(2, Array.from(thaiText.trim()).length);
    if (len <= 2) return 'clamp(7rem, 22vw, 17rem)';
    if (len <= 6) return 'clamp(4.5rem, 13vw, 10.5rem)';
    return 'clamp(3rem, 8.5vw, 7rem)';
  }, [thaiText]);

  const { viewBox, contentBounds } = layout;

  // Unified SVG English metrics for true physical OVER/UNDER interlacing
  const enCenterX = contentBounds.x + contentBounds.width / 2;
  const enCenterY = layout.englishBandY;
  const enMetrics = useMemo(() => {
    if (!enTrimmed) return { fontSize: 44, estWidth: 0 };
    const base = 44;
    const estBase = enTrimmed.length * base * 0.72;
    const maxAllowed = Math.max(contentBounds.width * 1.15, 220);
    const fontSize =
      estBase > maxAllowed ? Math.max(22, Math.min(46, (maxAllowed / estBase) * base)) : Math.min(46, base);
    return {
      fontSize,
      estWidth: enTrimmed.length * fontSize * 0.72,
    };
  }, [enTrimmed, contentBounds.width]);

  // Expand SVG viewBox horizontally if English wordmark is wider than short Thai words (e.g. ไป + PAI / GO)
  const effectiveViewBox = useMemo(() => {
    if (!enTrimmed || (layerMode !== 'interlaced' && layerMode !== 'overlay')) {
      return viewBox;
    }
    const minW = Math.max(viewBox.width, enMetrics.estWidth + 64);
    if (minW <= viewBox.width) return viewBox;
    return {
      x: enCenterX - minW / 2,
      y: viewBox.y,
      width: minW,
      height: viewBox.height,
    };
  }, [viewBox, enTrimmed, layerMode, enMetrics.estWidth, enCenterX]);

  const strokeScaled = Math.max(2.2, stroke * 0.42);
  const labelSize = Math.max(4.6, Math.min(7.2, effectiveViewBox.height * 0.036));
  const subLabelSize = Math.max(4.1, Math.min(6.4, effectiveViewBox.height * 0.031));

  return (
    <section
      id="studio"
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden transition-colors duration-500"
      style={{ backgroundColor: terrainColor, color: fgText }}
    >
      {/* Ultra-subtle topographic graticule background (keeps 75%+ pure negative space) */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage: `linear-gradient(to right, ${hexToRgba(routeColor, lightTerrain ? 0.06 : 0.045)} 1px, transparent 1px), linear-gradient(to bottom, ${hexToRgba(routeColor, lightTerrain ? 0.06 : 0.045)} 1px, transparent 1px)`,
          backgroundSize: '120px 120px',
        }}
      />

      {/* Corner cartographic crosshair ticks */}
      <div className="pointer-events-none absolute inset-6 hidden sm:block">
        <span
          className="absolute top-12 left-0 font-mono text-[9.5px] opacity-40"
          style={{ color: routeColor }}
        >
          18°04&apos;N · 98°26&apos;E
        </span>
        <span
          className="absolute top-12 right-0 font-mono text-[9.5px] opacity-40"
          style={{ color: routeColor }}
        >
          EPSG:3857 · 1:1
        </span>
      </div>

      {/* Main interactive stage */}
      <div className="relative z-10 flex w-full flex-1 flex-col items-center justify-center px-4 pb-28 pt-20 sm:px-8">
        <div
          className={`relative flex w-full max-w-[1380px] flex-col items-center justify-center ${
            layerMode === 'stacked' ? 'gap-4' : ''
          }`}
        >
          {/* Layer 1–4 unified SVG canvas (true OVER/UNDER bilingual interlacing) */}
          {layout.glyphs.length > 0 ? (
            <svg
              viewBox={`${effectiveViewBox.x} ${effectiveViewBox.y} ${effectiveViewBox.width} ${effectiveViewBox.height}`}
              className="relative z-10 w-full max-h-[62vh] overflow-visible"
              style={{ minHeight: '220px' }}
              role="img"
              aria-label={`PAI TYPE composition for ${thaiText}`}
            >
              {/* Overlay mode places faint English BEHIND all Thai strokes */}
              {enTrimmed && layerMode === 'overlay' && (
                <text
                  x={enCenterX}
                  y={enCenterY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={fgText}
                  fillOpacity={0.18}
                  style={{
                    fontFamily: '"Space Grotesk", sans-serif',
                    fontWeight: 700,
                    fontSize: `${enMetrics.fontSize}px`,
                    letterSpacing: '0.09em',
                    userSelect: 'none',
                  }}
                >
                  {enTrimmed}
                </text>
              )}

              {/* Layer 1: Full Under-Layer Thai GPS strokes */}
              <g className="pointer-events-none">
                {layout.glyphs.map((g) => {
                  const isHovered = hoveredKey === g.key;
                  return (
                    <React.Fragment key={`under-${g.key}`}>
                      <path
                        d={g.pathD}
                        fill="none"
                        stroke={routeColor}
                        strokeWidth={isHovered ? strokeScaled + 1.0 : strokeScaled}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="transition-[stroke-width] duration-150"
                      />
                      {currentOn && (
                        <path
                          d={g.pathD}
                          fill="none"
                          stroke={fgText}
                          strokeWidth={Math.max(1.0, strokeScaled * 0.32)}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="10 18"
                          className="pai-current-anim"
                          opacity={0.85}
                        />
                      )}
                    </React.Fragment>
                  );
                })}
              </g>

              {/* Layer 2: Interlaced English wordmark (passes IN FRONT of under-layer Thai with crisp knockout halo) */}
              {enTrimmed && layerMode === 'interlaced' && (
                <text
                  x={enCenterX}
                  y={enCenterY}
                  textAnchor="middle"
                  dominantBaseline="central"
                  fill={fgText}
                  fillOpacity={0.94}
                  stroke={terrainColor}
                  strokeWidth={Math.max(2.0, strokeScaled * 0.45)}
                  strokeLinejoin="round"
                  style={{
                    fontFamily: '"Space Grotesk", sans-serif',
                    fontWeight: 700,
                    fontSize: `${enMetrics.fontSize}px`,
                    letterSpacing: '0.09em',
                    paintOrder: 'stroke fill',
                    userSelect: 'none',
                    pointerEvents: 'none',
                  }}
                >
                  {enTrimmed}
                </text>
              )}

              {/* Layer 3: Foreground Over-Layer Thai segments (weave cleanly IN FRONT of English letters) */}
              {layerMode === 'interlaced' && (
                <g className="pointer-events-none">
                  {layout.glyphs.map((g) => {
                    const isHovered = hoveredKey === g.key;
                    return g.overPassPaths.map((subD, si) => (
                      <React.Fragment key={`over-${g.key}-${si}`}>
                        <path
                          d={subD}
                          fill="none"
                          stroke={terrainColor}
                          strokeWidth={strokeScaled + 3.0}
                          strokeLinecap="butt"
                          strokeLinejoin="round"
                          opacity={0.96}
                        />
                        <path
                          d={subD}
                          fill="none"
                          stroke={routeColor}
                          strokeWidth={isHovered ? strokeScaled + 1.0 : strokeScaled}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="transition-[stroke-width] duration-150"
                        />
                        {currentOn && (
                          <path
                            d={subD}
                            fill="none"
                            stroke={fgText}
                            strokeWidth={Math.max(1.0, strokeScaled * 0.32)}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray="10 18"
                            className="pai-current-anim"
                            opacity={0.85}
                          />
                        )}
                      </React.Fragment>
                    ));
                  })}
                </g>
              )}

              {/* Layer 4: Interactive Hitboxes & Hover GPS Reticles on top of everything */}
              {layout.glyphs.map((g) => {
                const isHovered = hoveredKey === g.key;
                const isSelected = selectedGlyphKey === g.key && satelliteOpen;
                const pad = Math.max(5, stroke * 0.45);

                return (
                  <g
                    key={`hit-${g.key}`}
                    className="cursor-pointer"
                    onMouseEnter={() => {
                      setHoveredKey(g.key);
                      onSelectGlyphKey(g.key);
                    }}
                    onMouseLeave={() => setHoveredKey(null)}
                    onClick={() => {
                      onSelectGlyphKey(g.key);
                      onCycleGlyphVariant(g);
                    }}
                  >
                    <rect
                      x={g.bbox.x - pad}
                      y={g.bbox.y - pad}
                      width={g.bbox.width + pad * 2}
                      height={g.bbox.height + pad * 2}
                      fill="transparent"
                    />

                    {(isHovered || isSelected) && (
                      <g className="pai-reticle pointer-events-none">
                        <rect
                          x={g.bbox.x - pad}
                          y={g.bbox.y - pad}
                          width={g.bbox.width + pad * 2}
                          height={g.bbox.height + pad * 2}
                          rx={4}
                          fill={hexToRgba(routeColor, 0.06)}
                          stroke={routeColor}
                          strokeWidth={0.95}
                        />
                        <text
                          x={g.bbox.x - pad}
                          y={g.bbox.y - pad - 4}
                          fill={routeColor}
                          style={{
                            fontFamily: '"Martian Mono", monospace',
                            fontSize: `${labelSize}px`,
                            letterSpacing: '0.01em',
                          }}
                        >
                          {`[${g.char}-${g.variantIndex}] ${g.variant.dms_lat} ${g.variant.dms_lng} · ${g.variant.length_km.toFixed(1)} km`}
                        </text>
                        <text
                          x={g.bbox.x - pad}
                          y={g.bbox.y + g.bbox.height + pad + subLabelSize + 2.5}
                          fill={fgText}
                          opacity={0.92}
                          style={{
                            fontFamily: '"Martian Mono", monospace',
                            fontSize: `${subLabelSize}px`,
                          }}
                        >
                          {`${g.variant.feature_name} · ${g.variant.province} (${g.variant.region})`}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>
          ) : (
            /* Graceful bootstrap fallback before Wave 2 populates glyphs.json */
            <div className="relative z-10 flex flex-col items-center justify-center py-6 text-center">
              <div
                className="select-none font-thai font-light leading-none tracking-[0.04em]"
                style={{ fontSize: thaiFallbackSize, color: routeColor }}
              >
                {thaiText || 'ไป'}
              </div>
              {catalogEmpty && (
                <div
                  className="mt-6 max-w-md rounded-xl border px-4 py-2.5 font-mono text-[10px] leading-relaxed opacity-80"
                  style={{
                    borderColor: hexToRgba(routeColor, 0.28),
                    backgroundColor: hexToRgba(terrainColor, 0.6),
                  }}
                >
                  <strong style={{ color: routeColor }}>{t.studio.catalogPendingTitle}</strong> —{' '}
                  {t.studio.catalogPendingBody}
                </div>
              )}
            </div>
          )}

          {/* Stacked English row */}
          {enTrimmed && layerMode === 'stacked' && (
            <div
              className="z-10 select-none text-center font-display font-bold tracking-[0.16em]"
              style={{
                fontSize: 'clamp(1.8rem, 4.8vw, 4.2rem)',
                color: fgText,
              }}
            >
              {enTrimmed}
            </div>
          )}
        </div>

        {/* Subtle interactive affordance note */}
        <p className="mt-8 font-mono text-[9.5px] tracking-[0.06em] opacity-45">
          {t.studio.hoverHint}
          {layout.totalPoints > 0 ? `  ·  ${layout.totalPoints} GPS pts` : ''}
        </p>
      </div>

      {/* Collapsible Floating Satellite Proof Panel */}
      {satelliteOpen && proofGlyph && (
        <aside className="pai-modal-in fixed top-20 right-4 z-30 w-[300px] overflow-hidden rounded-2xl border border-white/15 bg-[#0E1713]/95 p-3.5 text-[#F4F5F0] shadow-2xl backdrop-blur-xl sm:right-6 sm:w-[328px]">
          <div className="mb-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span
                className="flex h-6 w-6 items-center justify-center rounded-md font-thai text-sm font-semibold"
                style={{
                  backgroundColor: `${routeColor}22`,
                  color: routeColor,
                }}
              >
                {proofGlyph.char}
              </span>
              <div className="leading-tight">
                <p className="font-mono text-[9px] uppercase tracking-[0.1em] text-white/50">
                  {t.studio.satelliteProofTitle}
                </p>
                <p className="text-xs font-medium text-white truncate max-w-[170px]">
                  {proofGlyph.variant.feature_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onOpenSatelliteModal(proofGlyph.entry, proofGlyph.variantIndex)}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white"
                title="Expand proof modal"
                aria-label="Expand proof modal"
              >
                <Maximize2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={onCloseSatellite}
                className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-white/60 transition hover:bg-white/10 hover:text-white"
                aria-label="Close satellite proof panel"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <SatelliteView
            variant={proofGlyph.variant}
            referencePath={proofGlyph.referencePathD}
            routeColor={routeColor}
            size={300}
            compact
            t={t}
          />

          <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[9.5px] text-white/60">
            <span>
              {proofGlyph.variant.province} · {proofGlyph.variant.region}
            </span>
            <a
              href={proofGlyph.variant.osm_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
              style={{ color: routeColor }}
            >
              <span>OSM</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </aside>
      )}

      {dock}
    </section>
  );
};
