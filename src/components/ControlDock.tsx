import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Download, Lock, MapPin, RotateCcw, Satellite, Shuffle, Upload, X } from 'lucide-react';
import type { TerrainPhoto } from '../data/photos';
import type { BackgroundPhotoState } from './TypeStudio';
import {
  PRESET_CATEGORIES,
  type PresetCategory,
  type PresetItem,
} from '../data/presets';
import {
  getSourceLabel,
  REGION_BADGE_MAP,
  REGION_OPTIONS_META,
  SOURCE_HUBS,
  type DataSourceFilter,
  type WayTypeFilter,
} from '../data/sources';
import type { LayerMode } from '../engine/thaiLayout';
import type { ExportFormat } from '../engine/exportEngine';
import {
  isLightHex,
  ROUTE_SWATCHES,
  TERRAIN_SWATCHES,
  TITLE_SWATCHES,
} from '../data/palettes';
import type { UIStrings } from '../data/i18n';

export type ExportChoice = ExportFormat | 'svg-locked';

interface ControlDockProps {
  thaiText: string;
  englishText: string;
  onThaiChange: (v: string) => void;
  onEnglishChange: (v: string) => void;
  presets: PresetItem[];
  onSelectPreset: (item: PresetItem) => void;
  onShuffleVariants: () => void;
  stroke: number;
  onStrokeChange: (v: number) => void;
  flow: number;
  onFlowChange: (v: number) => void;
  turbulence: number;
  onTurbulenceChange: (v: number) => void;
  currentOn: boolean;
  onToggleCurrent: () => void;
  sourceFilter: DataSourceFilter;
  wayTypeFilter: WayTypeFilter;
  onSourceChange: (s: DataSourceFilter) => void;
  onWayTypeChange: (w: WayTypeFilter) => void;
  routeColor: string;
  terrainColor: string;
  photos: TerrainPhoto[];
  backgroundPhoto: BackgroundPhotoState | null;
  photoDim: number;
  onSelectPhoto: (photo: TerrainPhoto) => void;
  onUploadPhoto: (file: File) => void;
  onClearPhoto: () => void;
  onPhotoDimChange: (v: number) => void;
  titleColor: string | null;
  titleScale: number;
  titleOffsetY: number;
  onRouteColorChange: (hex: string) => void;
  onTerrainColorChange: (hex: string) => void;
  onTitleColorChange: (hex: string | null) => void;
  onTitleScaleChange: (v: number) => void;
  onTitleOffsetYChange: (v: number) => void;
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

const LAYER_ORDER: LayerMode[] = ['interlaced', 'overlay', 'stacked', 'thai'];

function sliderBackground(value: number, min: number, max: number): string {
  const pct = ((value - min) / (max - min)) * 100;
  return `linear-gradient(to right, #1A1C19 0%, #1A1C19 ${pct}%, #D8DBD5 ${pct}%, #D8DBD5 100%)`;
}

type PopoverKind = 'preset' | 'source' | 'route' | 'terrain' | 'title' | 'titleType' | null;

export const ControlDock: React.FC<ControlDockProps> = ({
  thaiText,
  englishText,
  onThaiChange,
  onEnglishChange,
  presets,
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
  sourceFilter,
  wayTypeFilter,
  onSourceChange,
  onWayTypeChange,
  routeColor,
  terrainColor,
  photos,
  backgroundPhoto,
  photoDim,
  onSelectPhoto,
  onUploadPhoto,
  onClearPhoto,
  onPhotoDimChange,
  titleColor,
  titleScale,
  titleOffsetY,
  onRouteColorChange,
  onTerrainColorChange,
  onTitleColorChange,
  onTitleScaleChange,
  onTitleOffsetYChange,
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
  const [openPopover, setOpenPopover] = useState<PopoverKind>(null);
  const [popoverAnchor, setPopoverAnchor] = useState<{ left: number; bottom: number } | null>(null);
  const [activeCategory, setActiveCategory] = useState<PresetCategory>('cities');
  const [sourceTab, setSourceTab] = useState<'regions' | 'hubs'>('hubs');
  const [terrainTab, setTerrainTab] = useState<'colors' | 'photos'>('photos');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);

  const effectiveTitleColor = titleColor ?? (isLightHex(terrainColor) ? '#141816' : '#F4F5F0');
  const hasCustomTitleType = titleScale !== 100 || titleOffsetY !== 0;

  const filteredPresets = useMemo(
    () => presets.filter((p) => p.category === activeCategory),
    [presets, activeCategory],
  );

  const togglePopover = (kind: Exclude<PopoverKind, null>, e: React.MouseEvent<HTMLButtonElement>) => {
    if (openPopover === kind) {
      setOpenPopover(null);
      setPopoverAnchor(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    setPopoverAnchor({
      left: rect.left + rect.width / 2,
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
    'flex shrink-0 items-center gap-2 rounded-2xl border border-black/10 bg-white/95 px-2.5 py-2 text-[#1A1C19] shadow-[0_14px_38px_rgba(0,0,0,0.32)] backdrop-blur-xl sm:px-3';

  return (
    <div
      ref={dockRef}
      className="pointer-events-none absolute inset-x-0 bottom-4 z-30 flex justify-center px-3 sm:bottom-5 sm:px-4"
    >
      <div className="no-scrollbar pointer-events-auto flex max-w-full items-stretch justify-start gap-1.5 overflow-x-auto overflow-y-visible pb-1 pt-1 xl:justify-center sm:gap-2">
        {/* Pill 1: WORD */}
        <div className={`${pillClass} relative`}>
          <div className="flex flex-col">
            <span className="font-mono text-[8px] font-medium uppercase tracking-[0.12em] text-black/45">
              {t.dock.word}
            </span>
            <div className="mt-0.5 flex items-center gap-1.5">
              <button
                type="button"
                onClick={(e) => togglePopover('preset', e)}
                className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-lg border px-2 font-mono text-[9.5px] font-medium transition ${
                  openPopover === 'preset'
                    ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                    : 'border-black/12 bg-[#F4F5F2] text-[#1A1C19] hover:bg-[#E8EAE5]'
                }`}
                aria-label={t.dock.preset}
              >
                <span>{t.dock.preset}</span>
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>

              <input
                type="text"
                value={thaiText}
                onChange={(e) => onThaiChange(e.target.value)}
                placeholder={t.dock.thaiPlaceholder}
                className="h-7 w-20 rounded-lg border border-black/12 bg-[#F7F8F5] px-2 font-thai text-xs font-medium text-[#1A1C19] outline-none focus:border-black/40 sm:w-22"
              />
              <input
                type="text"
                value={englishText}
                onChange={(e) => onEnglishChange(e.target.value)}
                placeholder={t.dock.englishPlaceholder}
                className="h-7 w-24 rounded-lg border border-black/12 bg-[#F7F8F5] px-2 font-mono text-[10px] font-medium uppercase tracking-[0.04em] text-[#1A1C19] outline-none focus:border-black/40 sm:w-26"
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
          <div className="flex items-center gap-2.5">
            <label className="flex w-[58px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.06em] text-black/50">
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

            <label className="flex w-[58px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.06em] text-black/50">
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

            <label className="flex w-[58px] flex-col gap-1">
              <span className="flex justify-between font-mono text-[8px] font-medium uppercase tracking-[0.06em] text-black/50">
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

          <button
            type="button"
            onClick={onToggleCurrent}
            className={`h-7 cursor-pointer rounded-full px-2 font-mono text-[8.5px] font-medium tracking-[0.06em] transition ${
              currentOn
                ? 'bg-[#1A1C19] text-white'
                : 'border border-black/12 bg-[#F4F5F2] text-black/65 hover:text-black'
            }`}
          >
            {t.dock.current}
          </button>

          <span className="h-7 w-px bg-black/10" aria-hidden="true" />

          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[7.5px] font-medium uppercase tracking-[0.1em] text-black/45">
              {t.dock.source}
            </span>
            <button
              type="button"
              onClick={(e) => togglePopover('source', e)}
              className={`inline-flex h-7 max-w-[116px] cursor-pointer items-center gap-1 rounded-lg border px-2 font-mono text-[9px] font-semibold transition ${
                openPopover === 'source' || sourceFilter !== 'All' || wayTypeFilter !== 'all'
                  ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                  : 'border-black/12 bg-[#F4F5F2] text-[#1A1C19] hover:bg-[#E8EAE5]'
              }`}
              aria-label={t.dock.source}
            >
              <MapPin className="h-3 w-3 shrink-0 opacity-80" />
              <span className="truncate">{getSourceLabel(sourceFilter, true)}</span>
              <ChevronDown className="h-3 w-3 shrink-0 opacity-70" />
            </button>
          </div>
        </div>

        {/* Pill 3: COLOR, TITLE & PROOF */}
        <div className={`${pillClass} relative`}>
          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-black/45">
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

          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-black/45">
              {t.dock.terrain}
            </span>
            <button
              type="button"
              onClick={(e) => togglePopover('terrain', e)}
              className="h-6 w-6 cursor-pointer overflow-hidden rounded-full border-2 border-black/15 shadow-inner transition hover:scale-110"
              style={{ backgroundColor: terrainColor }}
              title={backgroundPhoto ? backgroundPhoto.label : terrainColor}
              aria-label={t.dock.terrain}
            >
              {backgroundPhoto && (
                <img
                  src={backgroundPhoto.url}
                  alt={backgroundPhoto.label}
                  className="h-full w-full object-cover"
                />
              )}
            </button>
          </div>

          <div className="flex flex-col items-center gap-0.5">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-black/45">
              {t.dock.title}
            </span>
            <button
              type="button"
              onClick={(e) => togglePopover('title', e)}
              className={`h-6 w-6 cursor-pointer rounded-full border-2 shadow-inner transition hover:scale-110 ${
                titleColor ? 'border-black/25' : 'border-dashed border-black/35'
              }`}
              style={{ backgroundColor: effectiveTitleColor }}
              title={titleColor ?? t.dock.titleAuto}
              aria-label={t.dock.title}
            />
          </div>

          <span className="h-7 w-px bg-black/10" aria-hidden="true" />

          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.06em] text-black/45">
              {t.dock.layer}
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  const idx = LAYER_ORDER.indexOf(layerMode);
                  onLayerModeChange(LAYER_ORDER[(idx + 1) % LAYER_ORDER.length]);
                }}
                className="h-6 cursor-pointer rounded-md border border-black/12 bg-[#F4F5F2] px-2 font-mono text-[8.5px] font-medium text-[#1A1C19] transition hover:bg-[#E7E9E4]"
              >
                {t.layerModes[layerMode]}
              </button>
              <button
                type="button"
                onClick={(e) => togglePopover('titleType', e)}
                title={`${t.dock.titleSize} / ${t.dock.titleY}`}
                aria-label="Title size and vertical position"
                className={`h-6 cursor-pointer rounded-md border px-1.5 font-display text-[10px] font-bold transition ${
                  openPopover === 'titleType' || hasCustomTitleType
                    ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                    : 'border-black/12 bg-[#F4F5F2] text-[#1A1C19] hover:bg-[#E7E9E4]'
                }`}
              >
                Aa
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={onToggleSatellite}
            className={`inline-flex h-8 cursor-pointer items-center gap-1 rounded-xl px-2 font-mono text-[8.5px] font-semibold tracking-[0.05em] transition ${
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
          <div className="flex flex-col gap-0.5">
            <span className="font-mono text-[7.5px] uppercase tracking-[0.1em] text-black/45">
              {t.dock.export}
            </span>
            <select
              value={exportChoice}
              onChange={(e) => onExportChoiceChange(e.target.value as ExportChoice)}
              className="h-7 cursor-pointer rounded-lg border border-black/12 bg-[#F4F5F2] px-1.5 font-mono text-[9px] font-medium text-[#1A1C19] outline-none"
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
            className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-xl bg-[#1A1C19] px-3 font-mono text-[9.5px] font-semibold tracking-[0.06em] text-white transition hover:bg-black disabled:opacity-50"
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

      {/* Categorized Preset Menu Popover */}
      {openPopover === 'preset' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-[min(396px,calc(100vw-24px))] rounded-2xl border border-black/10 bg-white p-2.5 shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 408, popoverAnchor.left - 56))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          {/* Category Segmented Tabs */}
          <div className="mb-2 grid grid-cols-4 gap-1 rounded-xl bg-[#F1F3EE] p-1">
            {PRESET_CATEGORIES.map((cat) => {
              const active = activeCategory === cat;
              const count = presets.filter((p) => p.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setActiveCategory(cat)}
                  className={`cursor-pointer rounded-lg px-1.5 py-1 font-mono text-[9px] font-semibold transition ${
                    active ? 'bg-[#1A1C19] text-white shadow-sm' : 'text-black/60 hover:text-black'
                  }`}
                >
                  {t.presetCategories[cat]}
                  <span className={`ml-1 text-[8px] ${active ? 'text-white/65' : 'text-black/35'}`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* 2-Column Scrollable Preset Grid */}
          <div className="grid max-h-[268px] grid-cols-2 gap-1 overflow-y-auto pr-0.5">
            {filteredPresets.map((item) => {
              const isSelected = thaiText === item.thai && englishText.toUpperCase() === item.english;
              const regionBadge = item.region === 'All' ? 'ALL' : item.region[0];
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelectPreset(item);
                    setOpenPopover(null);
                    setPopoverAnchor(null);
                  }}
                  className={`flex cursor-pointer flex-col items-start rounded-xl border px-2.5 py-2 text-left transition ${
                    isSelected
                      ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                      : 'border-black/8 bg-[#F8F9F6] text-[#1A1C19] hover:border-black/25 hover:bg-[#EFF2EC]'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="font-thai text-sm font-semibold leading-tight truncate">
                      {item.thai}
                    </span>
                    <span
                      className={`shrink-0 rounded px-1 py-0.5 font-mono text-[7.5px] font-semibold ${
                        isSelected ? 'bg-white/15 text-white/85' : 'bg-black/8 text-black/50'
                      }`}
                    >
                      {regionBadge}
                    </span>
                  </div>
                  <span
                    className={`mt-0.5 font-mono text-[9px] font-medium tracking-[0.04em] truncate w-full ${
                      isSelected ? 'text-white/80' : 'text-black/55'
                    }`}
                  >
                    {item.english}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Geographic Data Source Popover (4 Regions + 13 Province/City Hubs + Way Type Filter) */}
      {openPopover === 'source' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-[min(416px,calc(100vw-24px))] rounded-2xl border border-black/10 bg-white p-2.5 text-[#1A1C19] shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 428, popoverAnchor.left - 208))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          {/* Tabs: Regions vs Provinces & Cities */}
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3EE] p-1">
            <button
              type="button"
              onClick={() => setSourceTab('regions')}
              className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[9.5px] font-semibold transition ${
                sourceTab === 'regions' ? 'bg-[#1A1C19] text-white shadow-sm' : 'text-black/60 hover:text-black'
              }`}
            >
              {t.dock.regionsTab} <span className="opacity-60">5</span>
            </button>
            <button
              type="button"
              onClick={() => setSourceTab('hubs')}
              className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[9.5px] font-semibold transition ${
                sourceTab === 'hubs' ? 'bg-[#1A1C19] text-white shadow-sm' : 'text-black/60 hover:text-black'
              }`}
            >
              {t.dock.provincesTab} <span className="opacity-60">{SOURCE_HUBS.length}</span>
            </button>
          </div>

          {/* Way Type Filter: All Ways / Roads / Rivers & Khlongs */}
          <div className="mb-2 flex items-center gap-1 rounded-lg bg-[#F6F7F4] p-1">
            {(
              [
                { id: 'all', label: t.dock.allWays },
                { id: 'road', label: t.dock.roadsOnly },
                { id: 'water', label: t.dock.waterOnly },
              ] as const
            ).map((wt) => {
              const active = wayTypeFilter === wt.id;
              return (
                <button
                  key={wt.id}
                  type="button"
                  onClick={() => onWayTypeChange(wt.id)}
                  className={`flex-1 cursor-pointer rounded-md px-2 py-1 font-mono text-[8.5px] font-semibold transition ${
                    active ? 'bg-[#1A1C19] text-white' : 'text-black/55 hover:text-black'
                  }`}
                >
                  {wt.label}
                </button>
              );
            })}
          </div>

          {sourceTab === 'regions' ? (
            <div className="grid grid-cols-1 gap-1">
              {REGION_OPTIONS_META.map((opt) => {
                const active = sourceFilter === opt.filter;
                return (
                  <button
                    key={opt.filter}
                    type="button"
                    onClick={() => {
                      onSourceChange(opt.filter);
                      setOpenPopover(null);
                      setPopoverAnchor(null);
                    }}
                    className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                      active
                        ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                        : 'border-black/8 bg-[#F8F9F6] text-[#1A1C19] hover:border-black/25 hover:bg-[#EFF2EC]'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold leading-tight">{opt.label}</p>
                      <p
                        className={`mt-0.5 text-[10px] leading-snug ${
                          active ? 'text-white/75' : 'text-black/55'
                        }`}
                      >
                        {opt.description}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[8px] font-bold ${
                        active ? 'bg-white/15 text-white' : 'bg-black/8 text-black/55'
                      }`}
                    >
                      {opt.badge}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid max-h-[268px] grid-cols-2 gap-1 overflow-y-auto pr-0.5">
              {SOURCE_HUBS.map((hub) => {
                const active = sourceFilter === hub.id;
                return (
                  <button
                    key={hub.id}
                    type="button"
                    onClick={() => {
                      onSourceChange(hub.id);
                      setOpenPopover(null);
                      setPopoverAnchor(null);
                    }}
                    className={`flex cursor-pointer flex-col items-start rounded-xl border px-2.5 py-2 text-left transition ${
                      active
                        ? 'border-[#1A1C19] bg-[#1A1C19] text-white'
                        : 'border-black/8 bg-[#F8F9F6] text-[#1A1C19] hover:border-black/25 hover:bg-[#EFF2EC]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-semibold leading-tight">
                        {hub.name}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1 py-0.5 font-mono text-[7.5px] font-bold ${
                          active ? 'bg-white/15 text-white' : 'bg-black/8 text-black/50'
                        }`}
                      >
                        {REGION_BADGE_MAP[hub.region]}
                      </span>
                    </div>
                    <span
                      className={`mt-0.5 w-full truncate font-mono text-[8px] ${
                        active ? 'text-white/75' : 'text-black/50'
                      }`}
                    >
                      {hub.province}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Route Color Popover */}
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

      {/* Terrain Color & Photo Library Popover */}
      {openPopover === 'terrain' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-[min(360px,calc(100vw-24px))] rounded-2xl border border-black/10 bg-white p-2.5 text-[#1A1C19] shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 372, popoverAnchor.left - 180))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          <div className="mb-2.5 grid grid-cols-2 gap-1 rounded-xl bg-[#F1F3EE] p-1">
            <button
              type="button"
              onClick={() => setTerrainTab('colors')}
              className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[9.5px] font-semibold transition ${
                terrainTab === 'colors'
                  ? 'bg-[#1A1C19] text-white shadow-sm'
                  : 'text-black/60 hover:text-black'
              }`}
            >
              {t.dock.colorsTab}
            </button>
            <button
              type="button"
              onClick={() => setTerrainTab('photos')}
              className={`cursor-pointer rounded-lg px-2 py-1 font-mono text-[9.5px] font-semibold transition ${
                terrainTab === 'photos'
                  ? 'bg-[#1A1C19] text-white shadow-sm'
                  : 'text-black/60 hover:text-black'
              }`}
            >
              {t.dock.photosTab} <span className="opacity-60">{photos.length}</span>
            </button>
          </div>

          {terrainTab === 'colors' ? (
            <div className="grid grid-cols-4 gap-2 p-1">
              {TERRAIN_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => {
                    onTerrainColorChange(hex);
                    setOpenPopover(null);
                    setPopoverAnchor(null);
                  }}
                  className={`h-8 w-full cursor-pointer rounded-lg border transition hover:scale-105 ${
                    !backgroundPhoto && terrainColor.toLowerCase() === hex.toLowerCase()
                      ? 'ring-2 ring-[#1A1C19] ring-offset-1'
                      : 'border-black/15'
                  }`}
                  style={{ backgroundColor: hex }}
                  title={hex}
                  aria-label={hex}
                />
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="grid grid-cols-3 gap-1.5">
                {photos.map((photo) => {
                  const active = backgroundPhoto?.id === photo.id;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onClick={() => onSelectPhoto(photo)}
                      className={`group relative aspect-[3/2] cursor-pointer overflow-hidden rounded-lg border text-left transition ${
                        active
                          ? 'border-[#1A1C19] ring-2 ring-[#1A1C19] ring-offset-1'
                          : 'border-black/10 hover:border-black/35'
                      }`}
                      title={`${photo.name} — ${photo.credit} (${photo.license})`}
                    >
                      <img
                        src={photo.url}
                        alt={photo.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                      <span className="absolute right-1.5 bottom-1 left-1.5 truncate font-mono text-[8.5px] font-medium text-white">
                        {photo.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    onUploadPhoto(file);
                    e.target.value = '';
                  }
                }}
              />

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-black/12 bg-[#F4F5F2] px-2.5 font-mono text-[9px] font-semibold text-[#1A1C19] transition hover:bg-[#1A1C19] hover:text-white"
                >
                  <Upload className="h-3 w-3" />
                  <span>{t.dock.uploadPhoto}</span>
                </button>
                {backgroundPhoto && (
                  <button
                    type="button"
                    onClick={onClearPhoto}
                    className="inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded-lg border border-black/12 bg-white px-2.5 font-mono text-[9px] font-medium text-black/70 transition hover:border-black/30 hover:text-black"
                  >
                    <X className="h-3 w-3" />
                    <span>{t.dock.clearPhoto}</span>
                  </button>
                )}
              </div>

              {backgroundPhoto && (
                <label className="flex flex-col gap-1 border-t border-black/8 pt-2">
                  <span className="flex justify-between font-mono text-[8.5px] font-medium uppercase tracking-[0.08em] text-black/55">
                    <span>{t.dock.photoDim}</span>
                    <span className="text-black/90">{photoDim}%</span>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={75}
                    step={1}
                    value={photoDim}
                    onChange={(e) => onPhotoDimChange(Number(e.target.value))}
                    className="pai-slider w-full"
                    style={{ background: sliderBackground(photoDim, 0, 75) }}
                  />
                </label>
              )}
            </div>
          )}
        </div>
      )}

      {/* Title Color Popover */}
      {openPopover === 'title' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-44 rounded-xl border border-black/10 bg-white p-2.5 shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 188, popoverAnchor.left - 88))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <span className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.08em] text-black/50">
              {t.dock.title}
            </span>
            <button
              type="button"
              onClick={() => {
                onTitleColorChange(null);
                setOpenPopover(null);
                setPopoverAnchor(null);
              }}
              className={`cursor-pointer rounded-md px-2 py-0.5 font-mono text-[8.5px] font-semibold transition ${
                titleColor === null
                  ? 'bg-[#1A1C19] text-white'
                  : 'bg-[#F1F3EE] text-black/65 hover:text-black'
              }`}
            >
              {t.dock.titleAuto}
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {TITLE_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  onTitleColorChange(hex);
                  setOpenPopover(null);
                  setPopoverAnchor(null);
                }}
                className={`h-7 w-7 cursor-pointer rounded-full border transition hover:scale-110 ${
                  titleColor?.toLowerCase() === hex.toLowerCase()
                    ? 'ring-2 ring-[#1A1C19] ring-offset-1'
                    : 'border-black/15'
                }`}
                style={{ backgroundColor: hex }}
                title={hex}
                aria-label={hex}
              />
            ))}
          </div>
        </div>
      )}

      {/* Title Size & Vertical Offset Popover (Aa) */}
      {openPopover === 'titleType' && popoverAnchor && (
        <div
          className="pai-modal-in pointer-events-auto fixed z-50 w-56 rounded-xl border border-black/10 bg-white p-3 text-[#1A1C19] shadow-2xl"
          style={{
            left: `${Math.max(12, Math.min(window.innerWidth - 236, popoverAnchor.left - 112))}px`,
            bottom: `${popoverAnchor.bottom}px`,
          }}
        >
          <div className="mb-2.5 flex items-center justify-between">
            <span className="font-mono text-[8.5px] font-semibold uppercase tracking-[0.1em] text-black/55">
              {t.dock.title} · Aa
            </span>
            <button
              type="button"
              onClick={() => {
                onTitleScaleChange(100);
                onTitleOffsetYChange(0);
              }}
              className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-[#F1F3EE] px-1.5 py-0.5 font-mono text-[8.5px] font-medium text-black/70 transition hover:bg-[#E4E7E0] hover:text-black"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>{t.dock.reset}</span>
            </button>
          </div>

          <div className="space-y-3">
            <label className="flex flex-col gap-1.5">
              <span className="flex justify-between font-mono text-[8.5px] font-medium uppercase tracking-[0.08em] text-black/55">
                <span>{t.dock.titleSize}</span>
                <span className="text-black/90">{titleScale}%</span>
              </span>
              <input
                type="range"
                min={60}
                max={150}
                step={2}
                value={titleScale}
                onChange={(e) => onTitleScaleChange(Number(e.target.value))}
                className="pai-slider w-full"
                style={{ background: sliderBackground(titleScale, 60, 150) }}
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="flex justify-between font-mono text-[8.5px] font-medium uppercase tracking-[0.08em] text-black/55">
                <span>{t.dock.titleY}</span>
                <span className="text-black/90">
                  {titleOffsetY > 0 ? `+${titleOffsetY}` : titleOffsetY}
                </span>
              </span>
              <input
                type="range"
                min={-28}
                max={28}
                step={1}
                value={titleOffsetY}
                onChange={(e) => onTitleOffsetYChange(Number(e.target.value))}
                className="pai-slider w-full"
                style={{ background: sliderBackground(titleOffsetY, -28, 28) }}
              />
            </label>
          </div>
        </div>
      )}
    </div>
  );
};
