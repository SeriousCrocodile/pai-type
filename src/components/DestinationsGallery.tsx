import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import type { GlyphCatalog, PilotWord } from '../types/glyph';
import { layoutThaiWord } from '../engine/thaiLayout';
import { hexToRgba, isLightHex } from '../data/palettes';
import type { UIStrings } from '../data/i18n';

interface DestinationsGalleryProps {
  catalog: GlyphCatalog;
  routeColor: string;
  terrainColor: string;
  onSelectDestination: (word: PilotWord) => void;
  t: UIStrings;
}

export const DestinationsGallery: React.FC<DestinationsGalleryProps> = ({
  catalog,
  routeColor,
  terrainColor,
  onSelectDestination,
  t,
}) => {
  const light = isLightHex(terrainColor);
  const fg = light ? '#141816' : '#F4F5F0';
  const cardBg = light ? 'rgba(20,24,22,0.03)' : 'rgba(255,255,255,0.025)';

  return (
    <section
      id="destinations"
      className="border-t px-4 py-24 sm:px-8 sm:py-28"
      style={{
        backgroundColor: terrainColor,
        borderColor: hexToRgba(routeColor, 0.14),
        color: fg,
      }}
    >
      <div className="mx-auto max-w-[1440px]">
        <div className="mb-14 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p
              className="font-mono text-[10.5px] font-medium tracking-[0.16em]"
              style={{ color: routeColor }}
            >
              {t.gallery.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              {t.gallery.title}
            </h2>
          </div>
          <p className="max-w-md text-sm leading-relaxed opacity-65">{t.gallery.subtitle}</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {catalog.meta.pilot_words.map((pw, idx) => {
            const layout = layoutThaiWord(pw.thai, catalog, {
              flow: 15,
              turbulence: 0,
              sourceFilter: pw.region === 'All' ? 'All' : `region:${pw.region}`,
              wayTypeFilter: 'all',
              variantOverrides: {},
            });
            const hasGlyphs = layout.glyphs.length > 0;

            return (
              <button
                key={pw.thai}
                type="button"
                onClick={() => {
                  onSelectDestination(pw);
                  document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border p-5 text-left transition-all duration-300 hover:-translate-y-0.5"
                style={{
                  backgroundColor: cardBg,
                  borderColor: hexToRgba(routeColor, 0.18),
                }}
              >
                {/* Top metadata row */}
                <div className="flex items-center justify-between font-mono text-[9.5px] opacity-60">
                  <span>
                    0{idx + 1} · {pw.region.toUpperCase()}
                  </span>
                  <span className="inline-flex items-center gap-1 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style={{ color: routeColor }}>
                    {t.gallery.loadInStudio}
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </div>

                {/* Live specimen canvas */}
                <div className="relative my-8 flex h-36 w-full items-center justify-center">
                  {/* Interlaced subtle English layer */}
                  <span
                    className="pointer-events-none absolute inset-0 flex select-none items-center justify-center text-center font-display text-2xl font-bold tracking-[0.14em] opacity-[0.13] sm:text-3xl"
                    style={{ color: fg }}
                  >
                    {pw.english}
                  </span>

                  {hasGlyphs ? (
                    <svg
                      viewBox={`${layout.viewBox.x} ${layout.viewBox.y} ${layout.viewBox.width} ${layout.viewBox.height}`}
                      className="relative z-10 h-full w-full"
                    >
                      {layout.glyphs.map((g) => (
                        <path
                          key={g.key}
                          d={g.pathD}
                          fill="none"
                          stroke={routeColor}
                          strokeWidth={5.2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      ))}
                    </svg>
                  ) : (
                    <span
                      className="relative z-10 font-thai text-4xl font-light tracking-wide"
                      style={{ color: routeColor }}
                    >
                      {pw.thai}
                    </span>
                  )}
                </div>

                {/* Bottom info */}
                <div className="space-y-1.5 border-t pt-3.5" style={{ borderColor: hexToRgba(fg, 0.1) }}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-base font-semibold tracking-tight">{pw.english}</h3>
                    <span className="font-mono text-[9.5px] opacity-55">
                      {hasGlyphs
                        ? `${layout.glyphs.length} ${t.gallery.glyphs} · ${layout.totalPoints} ${t.gallery.points}`
                        : `${Array.from(pw.thai).length} ${t.gallery.glyphs}`}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed opacity-60">{pw.tagline}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
