import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Compass,
  Copy,
  ExternalLink,
  MapPin,
  Route,
  Ruler,
  Waves,
  X,
} from 'lucide-react';
import type { GlyphEntry } from '../types/glyph';
import { SOURCE_HUBS } from '../data/sources';
import { resolveGeoGuide } from '../data/geoGuide';
import { useGeoWiki } from '../engine/wikiClient';
import { SatelliteView } from './SatelliteView';
import type { UIStrings } from '../data/i18n';

interface SatelliteModalProps {
  entry: GlyphEntry | null;
  initialVariantIndex?: number;
  routeColor: string;
  onClose: () => void;
  t: UIStrings;
}

const HUB_SHORT_NAME_MAP = new Map<string, string>(SOURCE_HUBS.map((h) => [h.id, h.shortName]));

export const SatelliteModal: React.FC<SatelliteModalProps> = ({
  entry,
  initialVariantIndex = 0,
  routeColor,
  onClose,
  t,
}) => {
  const [variantIdx, setVariantIdx] = useState(initialVariantIndex);
  const [copiedCoords, setCopiedCoords] = useState(false);

  useEffect(() => {
    setVariantIdx(initialVariantIndex);
    setCopiedCoords(false);
  }, [entry, initialVariantIndex]);

  useEffect(() => {
    if (!entry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onClose]);

  const activeVariant = entry ? (entry.variants[variantIdx] ?? entry.variants[0] ?? null) : null;
  const guide = useMemo(() => (activeVariant ? resolveGeoGuide(activeVariant) : null), [activeVariant]);
  const { summary, nearby, loading } = useGeoWiki(activeVariant, guide?.primaryWikiTitle ?? null);

  if (!entry || !activeVariant || !guide) return null;

  const WayIcon = activeVariant.feature_type === 'road' ? Route : Waves;
  const wayLabel = t.studio.wayTypes[activeVariant.feature_type];

  const handleCopyCoords = async () => {
    const text = `${activeVariant.dms_lat} ${activeVariant.dms_lng} (${activeVariant.lat.toFixed(6)}, ${activeVariant.lng.toFixed(6)})`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      window.setTimeout(() => setCopiedCoords(false), 1800);
    } catch {
      // Ignore if clipboard API unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${entry.char} ${t.studio.satelliteProofTitle}`}
    >
      <div
        className="pai-modal-in relative flex max-h-[90vh] w-full max-w-[920px] flex-col overflow-hidden rounded-2xl border border-white/15 bg-[#0C1410] text-[#F4F5F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 items-center justify-center rounded-xl font-thai text-2xl font-medium"
              style={{
                backgroundColor: `${routeColor}1A`,
                color: routeColor,
                border: `1px solid ${routeColor}44`,
              }}
            >
              {entry.char}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-semibold tracking-tight">{entry.name_en}</h3>
                <span className="font-mono text-[10px] text-white/45">{entry.codepoint}</span>
              </div>
              <p className="inline-flex items-center gap-1.5 font-mono text-[10px] text-white/55">
                <WayIcon className="h-3 w-3" style={{ color: routeColor }} />
                <span>{wayLabel}</span>
                <span>·</span>
                <span>{t.studio.satelliteProofTitle}</span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-white/15 text-white/75 transition hover:bg-white/10 hover:text-white"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="grid flex-1 grid-cols-1 gap-5 overflow-y-auto p-5 select-text md:grid-cols-12">
          <div className="md:col-span-6">
            <SatelliteView
              variant={activeVariant}
              referencePath={entry.reference_path}
              routeColor={routeColor}
              size={440}
              t={t}
            />
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-6">
            <div className="space-y-3.5">
              {/* Variant Switcher with clean hub labels */}
              {entry.variants.length > 1 && (
                <div>
                  <p className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.12em] text-white/45">
                    {t.atlas.variant} ({entry.variants.length})
                  </p>
                  <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {entry.variants.map((v, idx) => {
                      const active = idx === variantIdx;
                      const label = v.source_id
                        ? (HUB_SHORT_NAME_MAP.get(v.source_id) ?? v.source_id.replace(/-/g, ' '))
                        : v.region;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => {
                            setVariantIdx(idx);
                            setCopiedCoords(false);
                          }}
                          className="cursor-pointer rounded-lg border px-2 py-1 font-mono text-[9.5px] transition"
                          style={{
                            borderColor: active ? routeColor : 'rgba(255,255,255,0.12)',
                            backgroundColor: active ? `${routeColor}20` : 'rgba(255,255,255,0.04)',
                            color: active ? routeColor : 'rgba(255,255,255,0.72)',
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Place & Telemetry Header Card */}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="inline-flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-[0.1em] text-white/50">
                      <WayIcon className="h-3 w-3" style={{ color: routeColor }} />
                      {wayLabel} · {activeVariant.region}
                    </p>
                    <h4 className="mt-1 text-lg font-semibold leading-snug text-white">
                      {activeVariant.feature_name}
                    </h4>
                    <p className="mt-0.5 text-xs text-white/80">
                      {guide.provinceGuide.name}
                      {guide.provinceGuide.thaiName ? (
                        <span className="ml-1.5 font-thai text-xs text-white/55">
                          {guide.provinceGuide.thaiName}
                        </span>
                      ) : null}
                    </p>
                    <p className="mt-1 text-[11px] text-white/55">{guide.provinceGuide.tagline}</p>
                  </div>

                  <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-2.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.06em] text-white/75">
                    {activeVariant.region}
                  </span>
                </div>

                <dl className="mt-3.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 font-mono text-[10px]">
                  <div className="col-span-2 sm:col-span-1">
                    <dt className="flex items-center gap-1 text-white/45">
                      <MapPin className="h-3 w-3" /> Lat / Lng
                    </dt>
                    <dd className="mt-1">
                      <button
                        type="button"
                        onClick={handleCopyCoords}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-white/12 bg-white/[0.05] px-2 py-1 text-[9.5px] text-white/90 transition hover:bg-white/[0.12]"
                      >
                        <span>
                          {activeVariant.dms_lat} {activeVariant.dms_lng}
                        </span>
                        {copiedCoords ? (
                          <Check className="h-3 w-3" style={{ color: routeColor }} />
                        ) : (
                          <Copy className="h-3 w-3 text-white/45" />
                        )}
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <Ruler className="h-3 w-3" /> {t.studio.length}
                    </dt>
                    <dd className="mt-1 text-white/90">{activeVariant.length_km.toFixed(2)} km</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <Compass className="h-3 w-3" /> Bearing
                    </dt>
                    <dd className="mt-0.5 text-white/90">{activeVariant.rotation_deg.toFixed(1)}°</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <Award className="h-3 w-3" /> {t.studio.matchScore}
                    </dt>
                    <dd className="mt-0.5 font-semibold" style={{ color: routeColor }}>
                      {activeVariant.match_score > 0
                        ? `${Math.round(activeVariant.match_score)}%`
                        : 'Pending'}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Wiki & Travel Field Dossier Card */}
              <div className="space-y-3 rounded-xl border border-white/10 bg-white/[0.04] p-4">
                <div className="space-y-1">
                  <p className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-white/45">
                    {t.studio.aboutWay}
                  </p>
                  <p className="text-xs leading-relaxed text-white/85">{guide.waySummary}</p>
                </div>

                {loading ? (
                  <p className="border-t border-white/8 pt-2.5 font-mono text-[10px] text-white/45">
                    {t.studio.loadingWiki}
                  </p>
                ) : summary ? (
                  <div className="space-y-2.5 border-t border-white/8 pt-3">
                    <div className="flex items-start gap-3">
                      {summary.thumbnailUrl && (
                        <img
                          src={summary.thumbnailUrl}
                          alt={summary.title}
                          className="h-20 w-20 shrink-0 rounded-lg border border-white/10 object-cover"
                          loading="lazy"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-mono text-[9px] font-semibold uppercase tracking-[0.06em] text-white/55">
                          {summary.title}
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-white/75">
                          {summary.extract}
                        </p>
                      </div>
                    </div>
                    {guide.primaryWikiKind === 'feature' && (
                      <p className="border-t border-white/8 pt-2.5 text-[11px] leading-relaxed text-white/60">
                        <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-white/40">
                          {t.studio.regionNote} ·{' '}
                        </span>
                        {guide.provinceGuide.travelNote}
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="border-t border-white/8 pt-2.5 text-[11px] leading-relaxed text-white/65">
                    {guide.provinceGuide.travelNote}
                  </p>
                )}

                {nearby.length > 0 && (
                  <div className="space-y-1.5 border-t border-white/8 pt-2.5">
                    <p className="font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-white/45">
                      {t.studio.nearbyWiki}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {nearby.map((place) => (
                        <a
                          key={place.title}
                          href={place.pageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[10.5px] text-white/80 transition hover:border-white/25 hover:bg-white/[0.1] hover:text-white"
                        >
                          <span>{place.title}</span>
                          <span className="font-mono text-[9px] text-white/45">
                            {place.distKm} km
                          </span>
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Footer links & attribution */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/[0.02] p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                <a
                  href={summary?.pageUrl || guide.wikiUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium hover:underline"
                  style={{ color: routeColor }}
                >
                  <span>{t.studio.openWiki}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>

                <div className="flex items-center gap-3 text-white/65">
                  <a
                    href={guide.googleMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-white"
                  >
                    <span>{t.studio.openMaps}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                  <a
                    href={activeVariant.osm_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 transition hover:text-white"
                  >
                    <span>{t.studio.openOsm}</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
              <p className="border-t border-white/8 pt-2 font-mono text-[9px] leading-relaxed text-white/45">
                OSM ID: <span className="text-white/75">{activeVariant.osm_id || '—'}</span> · ©
                OpenStreetMap contributors (ODbL) · Esri World Imagery · Wikipedia summaries.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
