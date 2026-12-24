import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  ExternalLink,
  GripHorizontal,
  MapPin,
  Maximize2,
  RefreshCw,
  Route,
  Waves,
  X,
} from 'lucide-react';
import type { GlyphEntry } from '../types/glyph';
import type { PlacedGlyph } from '../engine/thaiLayout';
import type { UIStrings } from '../data/i18n';
import { resolveGeoGuide } from '../data/geoGuide';
import { useGeoWiki } from '../engine/wikiClient';
import { SatelliteView } from './SatelliteView';

interface SatellitePanelProps {
  glyphs: PlacedGlyph[];
  activeGlyph: PlacedGlyph;
  routeColor: string;
  onSelectGlyphKey: (key: string) => void;
  onCycleGlyphVariant: (glyph: PlacedGlyph) => void;
  onExpandModal: (entry: GlyphEntry, variantIdx: number) => void;
  onClose: () => void;
  t: UIStrings;
}

const PANEL_WIDTH = 356;

function clampPosition(x: number, y: number, elWidth: number) {
  const maxX = Math.max(8, window.innerWidth - elWidth - 8);
  const maxY = Math.max(68, window.innerHeight - 104);
  return {
    x: Math.min(maxX, Math.max(8, x)),
    y: Math.min(maxY, Math.max(68, y)),
  };
}

export const SatellitePanel: React.FC<SatellitePanelProps> = ({
  glyphs,
  activeGlyph,
  routeColor,
  onSelectGlyphKey,
  onCycleGlyphVariant,
  onExpandModal,
  onClose,
  t,
}) => {
  const panelRef = useRef<HTMLElement>(null);
  const dragOffsetRef = useRef<{ dx: number; dy: number } | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [copiedCoords, setCopiedCoords] = useState(false);

  const variant = activeGlyph.variant;
  const guide = useMemo(() => resolveGeoGuide(variant), [variant]);
  const { summary, nearby, loading } = useGeoWiki(variant, guide.primaryWikiTitle);

  useEffect(() => {
    setCopiedCoords(false);
  }, [variant.id]);

  // Keep dragged panel clamped inside viewport on window resize
  useEffect(() => {
    const onResize = () => {
      setPos((prev) => {
        if (!prev) return null;
        const width = panelRef.current?.offsetWidth ?? PANEL_WIDTH;
        return clampPosition(prev.x, prev.y, width);
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Global pointer tracking for smooth header dragging
  useEffect(() => {
    if (!isDragging) return;

    const onPointerMove = (e: PointerEvent) => {
      const off = dragOffsetRef.current;
      if (!off) return;
      const width = panelRef.current?.offsetWidth ?? PANEL_WIDTH;
      setPos(clampPosition(e.clientX - off.dx, e.clientY - off.dy, width));
    };

    const onPointerUp = () => {
      dragOffsetRef.current = null;
      setIsDragging(false);
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDragging]);

  const handleHeaderPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragOffsetRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
    };
    setPos(clampPosition(rect.left, rect.top, rect.width));
    setIsDragging(true);
  };

  const handleCopyCoords = async () => {
    const text = `${variant.dms_lat} ${variant.dms_lng} (${variant.lat.toFixed(6)}, ${variant.lng.toFixed(6)})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const WayIcon = variant.feature_type === 'road' ? Route : Waves;
  const wayLabel = t.studio.wayTypes[variant.feature_type];

  const panelStyle: React.CSSProperties = pos
    ? { left: `${pos.x}px`, top: `${pos.y}px`, width: `${Math.min(PANEL_WIDTH, window.innerWidth - 16)}px` }
    : { top: '76px', right: '20px', width: `${PANEL_WIDTH}px`, maxWidth: 'calc(100vw - 16px)' };

  return (
    <aside
      ref={panelRef}
      style={panelStyle}
      className="pai-modal-in fixed z-30 flex max-h-[calc(100vh-152px)] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C1410]/94 text-[#F4F5F0] shadow-[0_24px_64px_rgba(0,0,0,0.55)] backdrop-blur-2xl"
      aria-label={`${activeGlyph.char} ${t.studio.satelliteProofTitle}`}
    >
      {/* Draggable Header Bar */}
      <div
        onPointerDown={handleHeaderPointerDown}
        onDoubleClick={() => setPos(null)}
        title={t.studio.dragHint}
        className={`flex shrink-0 select-none items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5 ${
          isDragging ? 'cursor-grabbing bg-white/[0.06]' : 'cursor-grab hover:bg-white/[0.03]'
        }`}
      >
        <div className="flex min-w-0 items-center gap-2">
          <GripHorizontal className="h-3.5 w-3.5 shrink-0 text-white/35" />
          <span
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-thai text-base font-semibold"
            style={{
              backgroundColor: `${routeColor}22`,
              color: routeColor,
              border: `1px solid ${routeColor}44`,
            }}
          >
            {activeGlyph.char}
          </span>
          <div className="min-w-0">
            <span
              className="inline-flex items-center gap-1 font-mono text-[9px] font-medium uppercase tracking-[0.08em]"
              style={{ color: routeColor }}
            >
              <WayIcon className="h-2.5 w-2.5 shrink-0" />
              {wayLabel}
            </span>
            <p className="truncate font-mono text-[9.5px] text-white/55">
              {guide.provinceGuide.name} · {variant.region}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {activeGlyph.entry.variants.length > 1 && (
            <button
              type="button"
              onClick={() => onCycleGlyphVariant(activeGlyph)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
              title={t.studio.nextRoute}
              aria-label={t.studio.nextRoute}
            >
              <RefreshCw className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onExpandModal(activeGlyph.entry, activeGlyph.variantIndex)}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
            title="Expand field dossier"
            aria-label="Expand field dossier"
          >
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-white/60 transition hover:bg-white/10 hover:text-white"
            aria-label="Close satellite proof panel"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* In-panel glyph selector chips (prevents chasing hover targets on canvas) */}
      {glyphs.length > 1 && (
        <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto border-b border-white/8 bg-white/[0.02] px-3 py-1.5">
          {glyphs.map((g) => {
            const selected = g.key === activeGlyph.key;
            return (
              <button
                key={g.key}
                type="button"
                onClick={() => onSelectGlyphKey(g.key)}
                className="flex h-6 min-w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-md border px-2 font-thai text-xs font-medium transition"
                style={{
                  borderColor: selected ? routeColor : 'rgba(255,255,255,0.12)',
                  backgroundColor: selected ? `${routeColor}24` : 'rgba(255,255,255,0.03)',
                  color: selected ? routeColor : 'rgba(255,255,255,0.72)',
                }}
              >
                {g.char}
              </button>
            );
          })}
        </div>
      )}

      {/* Scrollable, fully selectable editorial dossier */}
      <div className="flex-1 space-y-3 overflow-y-auto p-3.5 select-text">
        <SatelliteView
          variant={variant}
          referencePath={activeGlyph.referencePathD}
          routeColor={routeColor}
          size={324}
          compact
          t={t}
        />

        {/* Editorial Place & Location Header */}
        <div className="space-y-1.5">
          <div className="flex items-start justify-between gap-2">
            <h3 className="text-[15px] font-semibold leading-snug text-white">
              {variant.feature_name}
            </h3>
            <span className="mt-0.5 shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 font-mono text-[8.5px] font-medium uppercase tracking-[0.06em] text-white/75">
              {variant.region}
            </span>
          </div>

          <p className="text-xs text-white/80">
            {guide.provinceGuide.name}
            {guide.provinceGuide.thaiName ? (
              <span className="ml-1.5 font-thai text-[11.5px] text-white/55">
                {guide.provinceGuide.thaiName}
              </span>
            ) : null}
          </p>

          <p className="text-[11px] leading-snug text-white/55">{guide.provinceGuide.tagline}</p>

          {/* Copyable DMS coordinate chip */}
          <div className="flex flex-wrap items-center gap-1.5 pt-1">
            <button
              type="button"
              onClick={handleCopyCoords}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.05] px-2 py-1 font-mono text-[9.5px] text-white/85 transition hover:border-white/25 hover:bg-white/[0.1]"
              title={t.studio.copyCoords}
            >
              <MapPin className="h-2.5 w-2.5 shrink-0" style={{ color: routeColor }} />
              <span>
                {variant.dms_lat} {variant.dms_lng}
              </span>
              {copiedCoords ? (
                <span className="inline-flex items-center gap-0.5 text-[8.5px]" style={{ color: routeColor }}>
                  <Check className="h-2.5 w-2.5" />
                  {t.studio.copiedCoords}
                </span>
              ) : (
                <Copy className="h-2.5 w-2.5 text-white/45" />
              )}
            </button>
          </div>
        </div>

        {/* Wiki & Travel Field Card */}
        <div className="space-y-2.5 rounded-xl border border-white/10 bg-white/[0.04] p-3">
          <div className="space-y-1">
            <p className="font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-white/45">
              {t.studio.aboutWay}
            </p>
            <p className="text-[11.5px] leading-relaxed text-white/85">{guide.waySummary}</p>
          </div>

          {loading ? (
            <p className="border-t border-white/8 pt-2 font-mono text-[9.5px] text-white/45">
              {t.studio.loadingWiki}
            </p>
          ) : summary ? (
            <div className="space-y-2 border-t border-white/8 pt-2.5">
              <div className="flex items-start gap-2.5">
                {summary.thumbnailUrl && (
                  <img
                    src={summary.thumbnailUrl}
                    alt={summary.title}
                    className="h-14 w-14 shrink-0 rounded-lg border border-white/10 object-cover"
                    loading="lazy"
                  />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate font-mono text-[8.5px] font-semibold uppercase tracking-[0.06em] text-white/55">
                    {summary.title}
                  </p>
                  <p className="mt-0.5 line-clamp-4 text-[11px] leading-relaxed text-white/75">
                    {summary.extract}
                  </p>
                </div>
              </div>
              {guide.primaryWikiKind === 'feature' && (
                <p className="border-t border-white/8 pt-2 text-[10.5px] leading-relaxed text-white/60">
                  <span className="font-mono text-[8.5px] uppercase tracking-[0.08em] text-white/40">
                    {t.studio.regionNote} ·{' '}
                  </span>
                  {guide.provinceGuide.travelNote}
                </p>
              )}
            </div>
          ) : (
            <p className="border-t border-white/8 pt-2 text-[10.5px] leading-relaxed text-white/65">
              {guide.provinceGuide.travelNote}
            </p>
          )}

          {/* Nearby Wikipedia Landmarks */}
          {nearby.length > 0 && (
            <div className="space-y-1.5 border-t border-white/8 pt-2.5">
              <p className="font-mono text-[8.5px] font-medium uppercase tracking-[0.1em] text-white/45">
                {t.studio.nearbyWiki}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {nearby.map((place) => (
                  <a
                    key={place.title}
                    href={place.pageUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-full items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] text-white/75 transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                  >
                    <span className="truncate">{place.title}</span>
                    <span className="shrink-0 font-mono text-[8.5px] text-white/45">
                      {place.distKm} km
                    </span>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer External Links */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2.5 font-mono text-[9.5px]">
          <a
            href={summary?.pageUrl || guide.wikiUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium hover:underline"
            style={{ color: routeColor }}
          >
            <span>{t.studio.openWiki}</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>

          <div className="flex items-center gap-3 text-white/60">
            <a
              href={guide.googleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition hover:text-white"
            >
              <span>{t.studio.openMaps}</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
            <a
              href={variant.osm_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 transition hover:text-white"
            >
              <span>OSM</span>
              <ExternalLink className="h-2.5 w-2.5" />
            </a>
          </div>
        </div>
      </div>
    </aside>
  );
};
