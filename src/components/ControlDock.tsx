import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Download, Lock, Satellite, Shuffle } from 'lucide-react';
import type { PilotWord } from '../types/glyph';
import type { LayerMode, RegionFilter } from '../engine/thaiLayout';
import type { ExportFormat } from '../engine/exportEngine';
import { ROUTE_SWATCHES, TERRAIN_SWATCHES } from '../data/palettes';
import type { UIStrings } from '../data/i18n';

export type ExportChoice = ExportFormat | 'svg-locked';

interface ControlDockProps {
  thaiText: string;
  englishText: string;
  onThaiChange: (v: string) => void;
  onEnglishChange: (v: string) => void;
  pilotWords: PilotWord[];
  onSelectPreset: (word: PilotWord) => void;
  onShuffleVariants: () => void;
  stroke: number;
  onStrokeChange: (v: number) => void;
  flow: number;
  onFlowChange: (v: number) => void;
  turbulence: number;
  onTurbulenceChange: (v: number) => void;
  currentOn: boolean;
  onToggleCurrent: () => void;
  streamOn: boolean;
  onToggleStream: () => void;
  regionFilter: RegionFilter;
  onRegionChange: (r: RegionFilter) => void;
  routeColor: string;
  terrainColor: string;
  onRouteColorChange: (hex: string) => void;
  onTerrainColorChange: (hex: string) => void;
  layerMode: LayerMode;
  onLayerModeChange: (m: LayerMode) => void;
  satelliteOpen: boolean;
  onToggleSatellite: () => void;
  exportChoice: ExportChoice;
  onExportChoiceChange: (c: ExportChoice) => void;
  onSaveExport: () => void;
  isExporting: boolean;
  t: UIStrings;
}

const REGION_OPTIONS: { value: RegionFilter; key: 'allShort' | 'northShort' | 'centralShort' | 'southShort' }[] = [
  { value: 'All', key: 'allShort' },
  { value: 'North', key: 'northShort' },
  { value: 'Central', key: 'centralShort' },
  { value: 'South', key: 'southShort' },
];

const LAYER_ORDER: LayerMode[] = ['interlaced', 'overlay', 'stacked', 'thai'];

function sliderBackground(value: number, min: number, max: number): string {
  const pct = ((value - min) / (max - min)) * 100;
  return `linear-gradient(to right, #1A1C19 0%, #1A1C19 ${pct}%, #D8DBD5 ${pct}%, #D8DBD5 100%)`;
}

export const ControlDock: React.FC<ControlDockProps> = ({
  thaiText,
  englishText,
  onThaiChange,
  onEnglishChange,
  pilotWords,
  onSelectPreset,
  onShuffleVariants,
  stroke,
  onStrokeChange,
  flow,
  onFlowChange,
  turbulence,
  onTurbulenceChange,
  currentOn,
  onToggleCurrent,
  streamOn,
  onToggleStream,
  regionFilter,
  onRegionChange,
  routeColor,
  terrainColor,
  onRouteColorChange,
  onTerrainColorChange,
  layerMode,
  onLayerModeChange,
  satelliteOpen,
  onToggleSatellite,
  exportChoice,
  onExportChoiceChange,
  onSaveExport,
  isExporting,
  t,
}) => {
  const [openPopover, setOpenPopover] = useState<'preset' | 'route' | 'terrain' | null>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<{ left: number; bottom: number } | null>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  const togglePopover = (kind: 'preset' | 'route' | 'terrain', e: React.MouseEvent<HTMLButtonElement>) => {
    if (openPopover === kind) {
      setOpenPopover(null);
      setPopoverAnchor(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setPopoverAnchor({
      left: Math.max(12, Math.min(window.innerWidth - 236, rect.left + rect.width / 2)),
      bottom: window.innerHeight - rect.top + 12,
    });
    setOpenPopover(kind);
  };

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (dockRef.current && !dockRef.current.contains(e.target as Node)) {
        setOpenPopover(null);
        setPopoverAnchor(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const pillClass =
    'flex shrink-0 items-center gap-2.5 rounded-2xl border border-black/10 bg-white/95 px-3 py-2 text-[#1A1C19] shadow-[0_14px_38px_rgba(0,0,0,0.32)] backdrop-blur-xl';

  return (
    <div
      ref={dockRef}
      className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-5 sm:px-6"
    >
      <div className="no-scrollbar pointer-events-auto flex max-w-full items-stretch justify-start gap-2 overflow-x-auto overflow-y-visible pb-1 pt-1 xl:justify-center">
        {/* Pill 1: WORD */}
        <div className={`${pillClass} relative`}>
          <div className="flex flex-col">
            <span className="font-mono text-[8.5px] font-medium uppercase tracking-[0.12em] text-black/45">
              {t.dock.word}
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => togglePopover('preset', e)}
                  className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border border-black/12 bg-[#F4F5F2] px-2 font-mono text-[9.5px] font-medium text-[#1A1C19] transition hover:bg-[#E8EAE5]"
                  aria-label={t.dock.preset}
                >
                  <span>{t.dock.preset}</span>
                  <ChevronDown className="h-3 w-3 opacity-60" />
                </button>
              </div>

              <input
                type="text"
                value={thaiText}
                onChange={(e) => onThaiChange(e.target.value)}
                placeholder={t.dock.thaiPlaceholder}
                className="h-7 w-24 rounded-lg border border-black/12 bg-[#F7F8F5] px-2 font-thai text-xs font-medium text-[#1A1C19] outline-none focus:border-black/40"
              />
              <input
                type="text"
                value={englishText}
                onChange={(e) => onEnglishChange(e.target.value)}
                placeholder={t.dock.englishPlaceholder}
                className="h-7 w-28 rounded-lg border border-black/12 bg-[#F7F8F5] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[#1A1C19] outline-none focus:border-black/40"
              />
              <button
                type="button"
                onClick={onShuffleVariants}
                title={t.dock.shuffle}
                aria-label={t.dock.shuffle}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border border-black/12 bg-[#F4F5F2] text-[#1A1C19] transition hover:bg-[#1A1C19] hover:text-white"
              >
                <Shuffle className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Pill 2: GEOMETRY */}
        <div className={pillClass}>
          {/* Sliders */}
          <div className="flex items-center gap-3">
            <label className="flex w-[66px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-black/50">
                <span>{t.dock.stroke}</span>
                <span className="text-black/80">{stroke}</span>
              </span>
              <input
                type="range"
                min={4}
                max={28}
                step={1}
                value={stroke}
                onChange={(e) => onStrokeChange(Number(e.target.value))}
                className="pai-slider w-full"
                style={{ background: sliderBackground(stroke, 4, 28) }}
              />
            </label>

            <label className="flex w-[66px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-black/50">
                <span>{t.dock.flow}</span>
                <span className="text-black/80">{flow}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={flow}
                onChange={(e) => onFlowChange(Number(e.target.value))}
                className="pai-slider w-full"
                style={{ background: sliderBackground(flow, 0, 100) }}
              />
            </label>

            <label className="flex w-[66px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.08em] text-black/50">
                <span>{t.dock.turbulence}</span>
                <span className="text-black/80">{turbulence}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={turbulence}
                onChange={(e) => onTurbulenceChange(Number(e.target.value))}
                className="pai-slider w-full"
                style={{ background: sliderBackground(turbulence, 0, 100) }}
              />
            </label>
          </div>

          <span className="h-7 w-px bg-black/10" aria-hidden="true" />

          {/* Current & Stream toggles */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleCurrent}
              className={`h-7 cursor-pointer rounded-full px-2.5 font-mono text-[8.5px] font-medium tracking-[0.08em] transition ${
                currentOn
                  ? 'bg-[#1A1C19] text-white'
                  : 'border border-black/12 bg-[#F4F5F2] text-black/65 hover:text-black'
              }`}
            >
              {t.dock.current}
            </button>
            <button
              type="button"
              onClick={onToggleStream}
              className={`h-7 cursor-pointer rounded-full px-2.5 font-mono text-[8.5px] font-medium tracking-[0.08em] transition ${
                streamOn
                  ? 'bg-[#1A1C19] text-white'
                  : 'border border-black/12 bg-[#F4F5F2] text-black/65 hover:text-black'
              }`}
            >
              {t.dock.stream}
            </button>
          </div>

          <span className="h-7 w-px bg-black/10" aria-hidden="true" />

          {/* Region Segmented Pill */}
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[8px] font-medium uppercase tracking-[0.1em] text-black/45">
              {t.dock.region}
            </span>
            <div className="flex items-center rounded-lg bg-[#F1F3EE] p-0.5">
              {REGION_OPTIONS.map((opt) => {
                const active = regionFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onRegionChange(opt.value)}
                    className={`cursor-pointer rounded-md px-1.5 py-0.5 font-mono text-[8.5px] font-semibold transition ${
                      active ? 'bg-[#1A1C19] text-white shadow-sm' : 'text-black/55 hover:text-black'
                    }`}
                  >
                    {t.dock[opt.key]}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Pill 3: COLOR & PROOF */}
        <div className={`${pillClass} relative`}>
          {/* Route swatch */}
          <div className="relative flex flex-col items-center gap-0.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-black/45">
              {t.dock.route}
            </span>
            <button
              type="button"
              onClick={(e) => togglePopover('route', e)}
              className="h-6 w-6 cursor-pointer rounded-full border-2 border-black/15 shadow-inner transition hover:scale-110"
              style={{ backgroundColor: routeColor }}
              aria-label={t.dock.route}
            />
          </div>

          {/* Terrain swatch */}
          <div className="relative flex flex-col items-center gap-0.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-black/45">
              {t.dock.terrain}
            </span>
            <button
              type="button"
              onClick={(e) => togglePopover('terrain', e)}
              className="h-6 w-6 cursor-pointer rounded-full border-2 border-black/15 shadow-inner transition hover:scale-110"
              style={{ backgroundColor: terrainColor }}
              aria-label={t.dock.terrain}
            />
          </div>

          <span className="h-7 w-px bg-black/10" aria-hidden="true" />

          {/* Layer cycle */}
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.08em] text-black/45">
              {t.dock.layer}
            </span>
            <button
              type="button"
              onClick={() => {
                const idx = LAYER_ORDER.indexOf(layerMode);
                onLayerModeChange(LAYER_ORDER[(idx + 1) % LAYER_ORDER.length]);
              }}
              className="h-6 cursor-pointer rounded-md border border-black/12 bg-[#F4F5F2] px-2 font-mono text-[9px] font-medium text-[#1A1C19] transition hover:bg-[#E7E9E4]"
            >
              {t.layerModes[layerMode]}
            </button>
          </div>

          {/* Satellite proof toggle */}
          <button
            type="button"
            onClick={onToggleSatellite}
            className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-xl px-2.5 font-mono text-[9px] font-semibold tracking-[0.06em] transition ${
              satelliteOpen
                ? 'bg-[#1A1C19] text-white'
                : 'border border-black/12 bg-[#F4F5F2] text-[#1A1C19] hover:bg-[#E7E9E4]'
            }`}
          >
            <Satellite className="h-3.5 w-3.5" />
            <span>{t.dock.satellite}</span>
          </button>
        </div>

        {/* Pill 4: EXPORT */}
        <div className={pillClass}>
          <div className="relative flex flex-col gap-0.5">
            <span className="font-mono text-[8px] uppercase tracking-[0.1em] text-black/45">
              {t.dock.export}
            </span>
            <select
              value={exportChoice}
              onChange={(e) => onExportChoiceChange(e.target.value as ExportChoice)}
              className="h-7 cursor-pointer rounded-lg border border-black/12 bg-[#F4F5F2] px-2 font-mono text-[9.5px] font-medium text-[#1A1C19] outline-none"
              aria-label={t.dock.export}
            >
              <option value="png-1-1">PNG 1:1</option>
              <option value="png-9-16">PNG 9:16</option>
              <option value="png-4-5">PNG 4:5</option>
              <option value="svg-locked">{t.dock.svgLocked}</option>
            </select>
          </div>

          <button
            type="button"
            onClick={onSaveExport}
            disabled={isExporting}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-[#1A1C19] px-3.5 font-mono text-[10px] font-semibold tracking-[0.08em] text-white transition hover:bg-black disabled:opacity-50"
          >
            {exportChoice === 'svg-locked' ? (
              <Lock className="h-3.5 w-3.5" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{isExporting ? '...' : t.dock.save}</span>
          </button>
        </div>
      </div>

      {/* Fixed-positioned popovers rendered outside overflow-x-auto to prevent clipping */}
      {openPopover === 'preset' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-56 rounded-xl border border-black/10 bg-white p-1.5 shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 236, popoverAnchor.left - 32))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          {pilotWords.map((pw) => (
            <button
              key={pw.thai}
              type="button"
              onClick={() => {
                onSelectPreset(pw);
                setOpenPopover(null);
                setPopoverAnchor(null);
              }}
              className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition hover:bg-[#F2F4EF]"
            >
              <span className="font-thai text-sm font-medium text-[#1A1C19]">{pw.thai}</span>
              <span className="font-mono text-[9px] text-black/50">{pw.english}</span>
            </button>
          ))}
        </div>
      )}

      {openPopover === 'route' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 grid w-44 grid-cols-4 gap-1.5 rounded-xl border border-black/10 bg-white p-2.5 shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 188, popoverAnchor.left - 88))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          {ROUTE_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                onRouteColorChange(hex);
                setOpenPopover(null);
                setPopoverAnchor(null);
              }}
              className={`h-7 w-7 cursor-pointer rounded-full border transition hover:scale-110 ${
                routeColor.toLowerCase() === hex.toLowerCase()
                  ? 'ring-2 ring-[#1A1C19] ring-offset-1'
                  : 'border-black/15'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
              aria-label={hex}
            />
          ))}
        </div>
      )}

      {openPopover === 'terrain' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 grid w-44 grid-cols-4 gap-1.5 rounded-xl border border-black/10 bg-white p-2.5 shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 188, popoverAnchor.left - 88))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          {TERRAIN_SWATCHES.map((hex) => (
            <button
              key={hex}
              type="button"
              onClick={() => {
                onTerrainColorChange(hex);
                setOpenPopover(null);
                setPopoverAnchor(null);
              }}
              className={`h-7 w-7 cursor-pointer rounded-full border transition hover:scale-110 ${
                terrainColor.toLowerCase() === hex.toLowerCase()
                  ? 'ring-2 ring-[#1A1C19] ring-offset-1'
                  : 'border-black/15'
              }`}
              style={{ backgroundColor: hex }}
              title={hex}
              aria-label={hex}
            />
          ))}
        </div>
      )}
    </div>
  );
};
