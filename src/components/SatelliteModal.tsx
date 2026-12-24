import React, { useEffect, useState } from 'react';
import { X, MapPin, Compass, Ruler, Award } from 'lucide-react';
import type { GlyphEntry } from '../types/glyph';
import { SatelliteView } from './SatelliteView';
import type { UIStrings } from '../data/i18n';

interface SatelliteModalProps {
  entry: GlyphEntry | null;
  initialVariantIndex?: number;
  routeColor: string;
  onClose: () => void;
  t: UIStrings;
}

export const SatelliteModal: React.FC<SatelliteModalProps> = ({
  entry,
  initialVariantIndex = 0,
  routeColor,
  onClose,
  t,
}) => {
  const [variantIdx, setVariantIdx] = useState(initialVariantIndex);

  useEffect(() => {
    setVariantIdx(initialVariantIndex);
  }, [entry, initialVariantIndex]);

  useEffect(() => {
    if (!entry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [entry, onClose]);

  if (!entry) return null;
  const activeVariant = entry.variants[variantIdx] ?? entry.variants[0];
  if (!activeVariant) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`${entry.char} ${t.studio.satelliteProofTitle}`}
    >
      <div
        className="pai-modal-in relative w-full max-w-[820px] overflow-hidden rounded-2xl border border-white/15 bg-[#0F1713] text-[#F4F5F0] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-5 py-4">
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
                <span className="font-mono text-[10px] text-white/50">{entry.codepoint}</span>
              </div>
              <p className="font-mono text-[10.5px] text-white/60">
                {t.studio.satelliteProofTitle} · EPSG:3857 Web Mercator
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

        {/* Body */}
        <div className="grid grid-cols-1 gap-5 p-5 md:grid-cols-12">
          <div className="md:col-span-7">
            <SatelliteView
              variant={activeVariant}
              referencePath={entry.reference_path}
              routeColor={routeColor}
              size={440}
              t={t}
            />
          </div>

          <div className="flex flex-col justify-between gap-4 md:col-span-5">
            <div className="space-y-4">
              {/* Variant Switcher (all real province/city hubs) */}
              {entry.variants.length > 1 && (
                <div>
                  <p className="mb-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-white/50">
                    {t.atlas.variant} ({entry.variants.length})
                  </p>
                  <div className="flex max-h-36 flex-wrap gap-1.5 overflow-y-auto pr-1">
                    {entry.variants.map((v, idx) => {
                      const active = idx === variantIdx;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setVariantIdx(idx)}
                          className="cursor-pointer rounded-lg border px-2 py-1 font-mono text-[9.5px] transition"
                          style={{
                            borderColor: active ? routeColor : 'rgba(255,255,255,0.12)',
                            backgroundColor: active ? `${routeColor}20` : 'rgba(255,255,255,0.04)',
                            color: active ? routeColor : 'rgba(255,255,255,0.72)',
                          }}
                        >
                          {v.source_id ? v.source_id.replace(/-/g, ' ') : `${idx} · ${v.region}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Feature card */}
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5">
                <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-white/45">
                  {activeVariant.feature_type} · {activeVariant.region}
                </p>
                <p className="mt-1 text-base font-semibold text-white">
                  {activeVariant.feature_name}
                </p>
                <p className="mt-0.5 text-xs text-white/65">{activeVariant.province}, Thailand</p>

                <dl className="mt-3.5 grid grid-cols-2 gap-3 border-t border-white/10 pt-3 font-mono text-[10px]">
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <MapPin className="h-3 w-3" /> Lat / Lng
                    </dt>
                    <dd className="mt-0.5 text-white/90">{activeVariant.dms_lat}</dd>
                    <dd className="text-white/90">{activeVariant.dms_lng}</dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <Ruler className="h-3 w-3" /> {t.studio.length}
                    </dt>
                    <dd className="mt-0.5 text-white/90">
                      {activeVariant.length_km.toFixed(2)} km
                    </dd>
                  </div>
                  <div>
                    <dt className="flex items-center gap-1 text-white/45">
                      <Compass className="h-3 w-3" /> Bearing
                    </dt>
                    <dd className="mt-0.5 text-white/90">
                      {activeVariant.rotation_deg.toFixed(1)}°
                    </dd>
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
            </div>

            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3 font-mono text-[9.5px] leading-relaxed text-white/55">
              OSM ID: <span className="text-white/80">{activeVariant.osm_id || '—'}</span> · ©
              OpenStreetMap contributors (ODbL) · Satellite tiles via Esri World Imagery.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
