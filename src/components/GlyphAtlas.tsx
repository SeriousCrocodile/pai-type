import React, { useMemo, useState } from 'react';
import { Eye, Satellite } from 'lucide-react';
import type { GlyphCatalog, GlyphEntry, ThaiRegion } from '../types/glyph';
import { layoutSingleGlyph } from '../engine/thaiLayout';
import { hexToRgba, isLightHex } from '../data/palettes';
import type { UIStrings } from '../data/i18n';

interface GlyphAtlasProps {
  catalog: GlyphCatalog;
  routeColor: string;
  terrainColor: string;
  onInspectSatellite: (entry: GlyphEntry, variantIndex: number) => void;
  t: UIStrings;
}

type CategoryFilter = 'all' | 'consonants' | 'marks';

export const GlyphAtlas: React.FC<GlyphAtlasProps> = ({
  catalog,
  routeColor,
  terrainColor,
  onInspectSatellite,
  t,
}) => {
  const [regionFilter, setRegionFilter] = useState<'All' | ThaiRegion>('All');
  const [categoryFilter, setCategoryFilter] = useState<CategoryFilter>('all');
  const [showReference, setShowReference] = useState(false);
  const [cardVariantIdx, setCardVariantIdx] = useState<Record<string, number>>({});

  const light = isLightHex(terrainColor);
  const fg = light ? '#141816' : '#F4F5F0';
  const cardBg = light ? 'rgba(20,24,22,0.03)' : 'rgba(255,255,255,0.025)';

  const entries = useMemo(() => {
    return Object.values(catalog.glyphs).filter((entry) => {
      const catOk =
        categoryFilter === 'all'
          ? true
          : categoryFilter === 'consonants'
            ? entry.category === 'consonant'
            : entry.category !== 'consonant';

      const regionOk =
        regionFilter === 'All'
          ? true
          : entry.variants.some((v) => v.region === regionFilter);

      return catOk && regionOk;
    });
  }, [catalog.glyphs, regionFilter, categoryFilter]);

  const totalCount = Object.keys(catalog.glyphs).length;

  return (
    <section
      id="atlas"
      className="border-t px-4 py-24 sm:px-8 sm:py-28"
      style={{
        backgroundColor: terrainColor,
        borderColor: hexToRgba(routeColor, 0.14),
        color: fg,
      }}
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-10 flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p
              className="font-mono text-[10.5px] font-medium tracking-[0.16em]"
              style={{ color: routeColor }}
            >
              {t.atlas.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              {totalCount} {t.atlas.title}
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-relaxed opacity-65">{t.atlas.subtitle}</p>
          </div>

          {/* Filter Bar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Region filter */}
            <div
              className="inline-flex rounded-full border p-0.5"
              style={{ borderColor: hexToRgba(routeColor, 0.22) }}
            >
              {(['All', 'North', 'Isan', 'Central', 'South'] as const).map((r) => {
                const active = regionFilter === r;
                const label =
                  r === 'All'
                    ? t.atlas.allRegions
                    : r === 'North'
                      ? t.atlas.north
                      : r === 'Isan'
                        ? t.atlas.isan
                        : r === 'Central'
                          ? t.atlas.central
                          : t.atlas.south;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRegionFilter(r)}
                    className="cursor-pointer rounded-full px-3 py-1 font-mono text-[9.5px] font-medium transition"
                    style={{
                      backgroundColor: active ? routeColor : 'transparent',
                      color: active ? '#111613' : fg,
                      opacity: active ? 1 : 0.7,
                    }}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Category filter */}
            <div
              className="inline-flex rounded-full border p-0.5"
              style={{ borderColor: hexToRgba(fg, 0.16) }}
            >
              {(
                [
                  { id: 'all', label: t.atlas.allCategories },
                  { id: 'consonants', label: t.atlas.consonants },
                  { id: 'marks', label: t.atlas.vowelsMarks },
                ] as const
              ).map((cat) => {
                const active = categoryFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    className="cursor-pointer rounded-full px-3 py-1 font-mono text-[9.5px] font-medium transition"
                    style={{
                      backgroundColor: active ? fg : 'transparent',
                      color: active ? terrainColor : fg,
                      opacity: active ? 1 : 0.7,
                    }}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Reference Skeleton overlay toggle */}
            <button
              type="button"
              onClick={() => setShowReference((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 font-mono text-[9.5px] font-medium transition"
              style={{
                borderColor: showReference ? routeColor : hexToRgba(fg, 0.2),
                backgroundColor: showReference ? hexToRgba(routeColor, 0.14) : 'transparent',
                color: showReference ? routeColor : fg,
              }}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>{t.atlas.showReference}</span>
            </button>
          </div>
        </div>

        {/* Grid */}
        {entries.length === 0 ? (
          <div
            className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-20 text-center"
            style={{ borderColor: hexToRgba(routeColor, 0.28) }}
          >
            <p className="font-thai text-5xl opacity-40" style={{ color: routeColor }}>
              ก ข ค ง จ
            </p>
            <p className="mt-4 max-w-md font-mono text-xs opacity-65">
              {totalCount === 0 ? t.atlas.emptyState : 'No glyphs match this filter.'}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4">
            {entries.map((entry) => {
              const preferredIdx =
                cardVariantIdx[entry.char] ??
                (regionFilter !== 'All'
                  ? Math.max(
                      0,
                      entry.variants.findIndex((v) => v.region === regionFilter),
                    )
                  : 0);

              const { variant, pathD, referencePathD } = layoutSingleGlyph(entry, preferredIdx, {
                flow: 15,
                turbulence: 0,
              });

              return (
                <article
                  key={entry.char}
                  className="flex flex-col justify-between rounded-2xl border p-4 transition hover:border-opacity-70"
                  style={{
                    backgroundColor: cardBg,
                    borderColor: hexToRgba(routeColor, 0.16),
                  }}
                >
                  {/* Top row */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-thai text-lg font-semibold leading-none">
                          {entry.char}
                        </span>
                        <span className="text-xs font-medium opacity-85">{entry.name_en}</span>
                      </div>
                      <p className="mt-0.5 font-mono text-[9px] opacity-45">{entry.codepoint}</p>
                    </div>
                    <span
                      className="rounded-full px-2 py-0.5 font-mono text-[8.5px] font-medium"
                      style={{
                        backgroundColor: hexToRgba(routeColor, 0.14),
                        color: routeColor,
                      }}
                    >
                      {variant.region}
                    </span>
                  </div>

                  {/* Live SVG Glyph */}
                  <div className="relative my-4 flex h-36 items-center justify-center">
                    <svg viewBox="0 0 100 120" className="h-full w-full">
                      {showReference && referencePathD && (
                        <path
                          d={referencePathD}
                          fill="none"
                          stroke={light ? '#1A1C19' : '#FFFFFF'}
                          strokeWidth={7}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeDasharray="3 4"
                          opacity={0.28}
                        />
                      )}
                      <path
                        d={pathD}
                        fill="none"
                        stroke={routeColor}
                        strokeWidth={7.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  {/* Variant dots + Metadata */}
                  <div className="space-y-2.5 border-t pt-3" style={{ borderColor: hexToRgba(fg, 0.1) }}>
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={preferredIdx}
                        onChange={(e) =>
                          setCardVariantIdx((prev) => ({
                            ...prev,
                            [entry.char]: Number(e.target.value),
                          }))
                        }
                        aria-label={`Select hub variant for ${entry.name_en}`}
                        className="max-w-[78%] cursor-pointer truncate rounded-md border px-1.5 py-0.5 font-mono text-[8.5px] outline-none"
                        style={{
                          borderColor: hexToRgba(fg, 0.16),
                          backgroundColor: hexToRgba(fg, 0.06),
                          color: fg,
                        }}
                      >
                        {entry.variants.map((v, vi) => (
                          <option
                            key={v.id}
                            value={vi}
                            style={{ backgroundColor: '#121815', color: '#F4F5F0' }}
                          >
                            {`${v.region[0]} · ${v.source_id ? v.source_id.replace(/-/g, ' ') : v.province} (${Math.round(v.match_score)}%)`}
                          </option>
                        ))}
                      </select>
                      <span className="shrink-0 font-mono text-[9.5px] font-medium" style={{ color: routeColor }}>
                        {variant.match_score > 0 ? `${Math.round(variant.match_score)}%` : '—'}
                      </span>
                    </div>

                    <div className="leading-snug">
                      <p className="truncate text-xs font-medium">{variant.feature_name}</p>
                      <p className="font-mono text-[9px] opacity-50">
                        {variant.dms_lat} · {variant.dms_lng}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onInspectSatellite(entry, preferredIdx)}
                      className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl border py-1.5 font-mono text-[9.5px] font-medium transition hover:opacity-100"
                      style={{
                        borderColor: hexToRgba(routeColor, 0.34),
                        backgroundColor: hexToRgba(routeColor, 0.08),
                        color: routeColor,
                      }}
                    >
                      <Satellite className="h-3.5 w-3.5" />
                      <span>{t.atlas.satelliteProof}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
