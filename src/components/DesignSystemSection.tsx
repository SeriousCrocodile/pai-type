import React, { useState } from 'react';
import { Check, Copy, Compass, Layers, MapPin, ShieldCheck } from 'lucide-react';
import { THAI_PALETTES, hexToRgba, isLightHex, type ThaiPalette } from '../data/palettes';
import type { UIStrings } from '../data/i18n';

interface DesignSystemSectionProps {
  routeColor: string;
  terrainColor: string;
  onApplyPalette: (palette: ThaiPalette) => void;
  t: UIStrings;
}

export const DesignSystemSection: React.FC<DesignSystemSectionProps> = ({
  routeColor,
  terrainColor,
  onApplyPalette,
  t,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const light = isLightHex(terrainColor);
  const fg = light ? '#141816' : '#F4F5F0';
  const cardBg = light ? 'rgba(20,24,22,0.03)' : 'rgba(255,255,255,0.025)';

  const handleCopyHex = (palette: ThaiPalette, e: React.MouseEvent) => {
    e.stopPropagation();
    const snippet = `terrain: ${palette.terrain} / route: ${palette.route}`;
    navigator.clipboard?.writeText(snippet).catch(() => {});
    setCopiedId(palette.id);
    window.setTimeout(() => setCopiedId((prev) => (prev === palette.id ? null : prev)), 1600);
  };

  return (
    <section
      id="system"
      className="border-t px-4 py-24 sm:px-8 sm:py-28"
      style={{
        backgroundColor: terrainColor,
        borderColor: hexToRgba(routeColor, 0.14),
        color: fg,
      }}
    >
      <div className="mx-auto max-w-[1440px] space-y-20">
        {/* Heading */}
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p
              className="font-mono text-[10.5px] font-medium tracking-[0.16em]"
              style={{ color: routeColor }}
            >
              {t.system.eyebrow}
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-5xl">
              {t.system.title}
            </h2>
          </div>
          <p className="max-w-lg text-sm leading-relaxed opacity-65">{t.system.subtitle}</p>
        </div>

        {/* 1. Four Thai Geographic Movement Regions */}
        <div>
          <h3 className="mb-6 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] opacity-65">
            <MapPin className="h-3.5 w-3.5" style={{ color: routeColor }} />
            {t.system.layersTitle}
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                tag: 'NORTH · 18°–20°N',
                title: 'Highland Switchbacks',
                desc: t.system.northDesc,
                path: 'M12 68 C26 68 22 46 44 46 C62 46 58 26 84 26 C98 26 102 40 120 34',
              },
              {
                tag: 'ISAN · 15°–18°N',
                title: 'Mekong, Chi & Mun',
                desc: t.system.isanDesc,
                path: 'M10 58 C28 24 54 68 78 36 C96 14 114 48 130 28',
              },
              {
                tag: 'CENTRAL · 13°–15°N',
                title: 'Meanders & Khlongs',
                desc: t.system.centralDesc,
                path: 'M12 46 C34 18 52 74 74 42 C92 16 104 64 128 38',
              },
              {
                tag: 'SOUTH · 6°–10°N',
                title: 'Passes & Island Canals',
                desc: t.system.southDesc,
                path: 'M10 62 C30 56 38 22 64 26 C88 30 96 54 128 48',
              },
            ].map((item) => (
              <div
                key={item.tag}
                className="flex flex-col justify-between rounded-2xl border p-6"
                style={{
                  backgroundColor: cardBg,
                  borderColor: hexToRgba(routeColor, 0.16),
                }}
              >
                <span className="font-mono text-[9.5px] opacity-55">{item.tag}</span>
                <svg viewBox="0 0 140 84" className="my-6 h-20 w-full">
                  <path
                    d={item.path}
                    fill="none"
                    stroke={routeColor}
                    strokeWidth={5.5}
                    strokeLinecap="round"
                  />
                </svg>
                <div>
                  <h4 className="text-lg font-semibold tracking-tight">{item.title}</h4>
                  <p className="mt-1.5 text-xs leading-relaxed opacity-65">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Bilingual Interlacing Anatomy */}
        <div>
          <h3 className="mb-6 flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em] opacity-65">
            <Layers className="h-3.5 w-3.5" style={{ color: routeColor }} />
            {t.system.anatomyTitle}
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {[
              {
                num: '01',
                title: t.system.layer1Title,
                body: t.system.layer1Body,
                sample: (
                  <span className="font-thai text-4xl font-light" style={{ color: routeColor }}>
                    ไป
                  </span>
                ),
              },
              {
                num: '02',
                title: t.system.layer2Title,
                body: t.system.layer2Body,
                sample: (
                  <span className="font-display text-4xl font-bold tracking-[0.14em]">PAI</span>
                ),
              },
              {
                num: '03',
                title: t.system.layer3Title,
                body: t.system.layer3Body,
                sample: (
                  <span className="font-mono text-xs leading-tight opacity-85" style={{ color: routeColor }}>
                    19°21&apos;42&quot;N
                    <br />
                    98°26&apos;15&quot;E
                  </span>
                ),
              },
            ].map((layer) => (
              <div
                key={layer.num}
                className="flex flex-col gap-4 rounded-2xl border p-6"
                style={{
                  backgroundColor: cardBg,
                  borderColor: hexToRgba(fg, 0.14),
                }}
              >
                <div className="flex h-20 items-center justify-between border-b pb-4" style={{ borderColor: hexToRgba(fg, 0.1) }}>
                  {layer.sample}
                  <span className="font-mono text-[11px] opacity-35">L{layer.num}</span>
                </div>
                <div>
                  <h4 className="text-sm font-semibold">{layer.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed opacity-65">{layer.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Interactive 16 Thailand Geographic Palettes */}
        <div>
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.14em] opacity-65">
              {t.system.palettesTitle} ({THAI_PALETTES.length})
            </h3>
            <p className="text-xs opacity-55">{t.system.palettesHint}</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {THAI_PALETTES.map((pal) => {
              const active =
                terrainColor.toLowerCase() === pal.terrain.toLowerCase() &&
                routeColor.toLowerCase() === pal.route.toLowerCase();
              const isCopied = copiedId === pal.id;

              return (
                <div
                  key={pal.id}
                  onClick={() => onApplyPalette(pal)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onApplyPalette(pal);
                    }
                  }}
                  className="group cursor-pointer overflow-hidden rounded-xl border transition-all duration-200 hover:-translate-y-0.5"
                  style={{
                    borderColor: active ? routeColor : hexToRgba(fg, 0.14),
                    boxShadow: active ? `0 0 0 1px ${routeColor}` : 'none',
                  }}
                >
                  {/* Visual swatch preview */}
                  <div
                    className="relative flex h-20 items-center justify-between px-4"
                    style={{ backgroundColor: pal.terrain }}
                  >
                    <svg viewBox="0 0 80 34" className="h-7 w-16">
                      <path
                        d="M4 26 C18 8 34 30 50 12 C62 2 68 24 76 14"
                        fill="none"
                        stroke={pal.route}
                        strokeWidth={4.5}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span
                      className="font-thai text-xl font-medium"
                      style={{ color: pal.route }}
                    >
                      ไป
                    </span>
                  </div>

                  {/* Token info */}
                  <div
                    className="flex items-center justify-between gap-2 px-3 py-2.5"
                    style={{ backgroundColor: cardBg }}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold">
                        {pal.name}{' '}
                        {active && (
                          <span className="ml-1 font-mono text-[8.5px]" style={{ color: routeColor }}>
                            • {t.system.apply}
                          </span>
                        )}
                      </p>
                      <p className="font-mono text-[9px] opacity-55">
                        {pal.terrain} / {pal.route}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => handleCopyHex(pal, e)}
                      className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition hover:opacity-100"
                      style={{
                        borderColor: hexToRgba(fg, 0.16),
                        color: isCopied ? routeColor : fg,
                      }}
                      title="Copy HEX pair"
                      aria-label={`Copy ${pal.name} hex codes`}
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5 opacity-70" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 4. Type Scale + 5. Strict 1:1 Methodology */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div
            className="rounded-2xl border p-6 lg:col-span-6"
            style={{
              backgroundColor: cardBg,
              borderColor: hexToRgba(fg, 0.14),
            }}
          >
            <h3 className="mb-5 font-mono text-[11px] font-medium uppercase tracking-[0.14em] opacity-65">
              {t.system.typeScaleTitle}
            </h3>
            <div className="space-y-4">
              <div className="flex items-baseline justify-between border-b pb-3" style={{ borderColor: hexToRgba(fg, 0.1) }}>
                <span className="font-display text-3xl font-bold tracking-tight">Space Grotesk</span>
                <span className="font-mono text-[9.5px] opacity-55">Display / Interlace</span>
              </div>
              <div className="flex items-baseline justify-between border-b pb-3" style={{ borderColor: hexToRgba(fg, 0.1) }}>
                <span className="font-mono text-lg font-medium" style={{ color: routeColor }}>
                  13°41&apos;13&quot;N
                </span>
                <span className="font-mono text-[9.5px] opacity-55">Martian Mono / Telemetry</span>
              </div>
              <div className="flex items-baseline justify-between">
                <span className="font-thai text-2xl font-normal">ไป เที่ยว เมือง ไทย</span>
                <span className="font-mono text-[9.5px] opacity-55">Noto Sans Thai / UI &amp; Ref</span>
              </div>
            </div>
          </div>

          <div
            className="flex flex-col justify-between rounded-2xl border p-6 lg:col-span-6"
            style={{
              backgroundColor: cardBg,
              borderColor: hexToRgba(routeColor, 0.24),
            }}
          >
            <div>
              <h3
                className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.14em]"
                style={{ color: routeColor }}
              >
                <Compass className="h-3.5 w-3.5" />
                {t.system.methodologyTitle}
              </h3>
              <p className="mt-4 text-sm leading-relaxed opacity-75">
                {t.system.methodologyBody}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-2 font-mono text-[9.5px]">
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1"
                style={{ backgroundColor: hexToRgba(routeColor, 0.14), color: routeColor }}
              >
                <ShieldCheck className="h-3 w-3" /> Zero Non-Uniform Stretch
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1"
                style={{ backgroundColor: hexToRgba(routeColor, 0.14), color: routeColor }}
              >
                Zero Mirroring
              </span>
              <span
                className="inline-flex items-center gap-1 rounded-full px-3 py-1"
                style={{ backgroundColor: hexToRgba(routeColor, 0.14), color: routeColor }}
              >
                OSM ODbL + Esri Verified
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
