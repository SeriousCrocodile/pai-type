import { useCallback, useEffect, useState } from 'react';
import rawCatalog from './data/glyphs.json';
import type { GlyphCatalog, GlyphEntry, PilotWord } from './types/glyph';
import { PRESETS, type PresetItem } from './data/presets';
import { TERRAIN_PHOTOS, type TerrainPhoto } from './data/photos';
import type { DataSourceFilter, WayTypeFilter } from './data/sources';
import { DEFAULT_PALETTE, type ThaiPalette } from './data/palettes';
import { I18N, type UILang } from './data/i18n';
import { filterVariantIndices, type LayerMode, type PlacedGlyph } from './engine/thaiLayout';
import { exportCompositionPng } from './engine/exportEngine';
import { NavBar } from './components/NavBar';
import { TypeStudio, type BackgroundPhotoState } from './components/TypeStudio';
import { ControlDock, type ExportChoice } from './components/ControlDock';
import { DestinationsGallery } from './components/DestinationsGallery';
import { GlyphAtlas } from './components/GlyphAtlas';
import { DesignSystemSection } from './components/DesignSystemSection';
import { SatelliteModal } from './components/SatelliteModal';
import { LicenseModal } from './components/LicenseModal';
import { Footer } from './components/Footer';

const catalog = rawCatalog as unknown as GlyphCatalog;

export function App() {
  const [lang, setLang] = useState<UILang>('en');
  const t = I18N[lang];

  // Composition state (default: ไป = GO verb, distinct from ปาย = PAI city)
  const [thaiText, setThaiText] = useState<string>('ไป');
  const [englishText, setEnglishText] = useState<string>('GO');
  const [terrainColor, setTerrainColor] = useState<string>(DEFAULT_PALETTE.terrain);
  const [backgroundPhoto, setBackgroundPhoto] = useState<BackgroundPhotoState | null>(null);
  const [photoDim, setPhotoDim] = useState<number>(28);
  const [routeColor, setRouteColor] = useState<string>(DEFAULT_PALETTE.route);
  const [titleColor, setTitleColor] = useState<string | null>(null);
  const [titleScale, setTitleScale] = useState<number>(100);
  const [titleOffsetY, setTitleOffsetY] = useState<number>(0);

  // Geometry controls (strict 1:1 satellite fidelity: turbulence defaults to 0%)
  const [stroke, setStroke] = useState<number>(11);
  const [flow, setFlow] = useState<number>(15);
  const [turbulence, setTurbulence] = useState<number>(0);
  const [currentOn, setCurrentOn] = useState<boolean>(false);
  const [sourceFilter, setSourceFilter] = useState<DataSourceFilter>('All');
  const [wayTypeFilter, setWayTypeFilter] = useState<WayTypeFilter>('all');
  const [layerMode, setLayerMode] = useState<LayerMode>('interlaced');
  const [variantOverrides, setVariantOverrides] = useState<Record<string, number>>({});
  const [shuffleSeed, setShuffleSeed] = useState<number>(7);

  // Proof & Export UI state
  const [satelliteOpen, setSatelliteOpen] = useState<boolean>(false);
  const [selectedGlyphKey, setSelectedGlyphKey] = useState<string | null>(null);
  const [exportChoice, setExportChoice] = useState<ExportChoice>('png-1-1');
  const [isExporting, setIsExporting] = useState<boolean>(false);

  // Modals
  const [modalEntry, setModalEntry] = useState<{ entry: GlyphEntry; idx: number } | null>(null);
  const [licenseOpen, setLicenseOpen] = useState<boolean>(false);
  const [licenseTriggeredBySvg, setLicenseTriggeredBySvg] = useState<boolean>(false);

  // Keep CSS variables aligned with active palette
  useEffect(() => {
    document.documentElement.style.setProperty('--studio-terrain', terrainColor);
    document.documentElement.style.setProperty('--studio-route', routeColor);
  }, [terrainColor, routeColor]);

  const handleSelectPreset = useCallback((word: PilotWord | PresetItem) => {
    setThaiText(word.thai);
    setEnglishText(word.english);
    if ('defaultSource' in word && word.defaultSource) {
      setSourceFilter(word.defaultSource);
    } else {
      setSourceFilter(word.region === 'All' ? 'All' : `region:${word.region}`);
    }
    setVariantOverrides({});
    setSelectedGlyphKey(null);
  }, []);

  const handleShuffleVariants = useCallback(() => {
    const next: Record<string, number> = {};
    const chars = Array.from(thaiText);
    chars.forEach((ch, idx) => {
      const entry = catalog.glyphs[ch];
      if (!entry || entry.variants.length <= 1) return;
      const pool = filterVariantIndices(entry, sourceFilter, wayTypeFilter);
      const pickPool = pool.length > 1 ? pool : entry.variants.map((_, i) => i);
      next[`${idx}-${ch}`] = pickPool[Math.floor(Math.random() * pickPool.length)];
    });
    setVariantOverrides(next);
    setShuffleSeed((s) => s + 1);
  }, [thaiText, sourceFilter, wayTypeFilter]);

  const handleCycleGlyphVariant = useCallback(
    (glyph: PlacedGlyph) => {
      const total = glyph.entry.variants.length;
      if (total <= 1) return;
      const pool = filterVariantIndices(glyph.entry, sourceFilter, wayTypeFilter);
      if (pool.length > 1) {
        const pos = pool.indexOf(glyph.variantIndex);
        const nextIdx = pool[(pos + 1) % pool.length];
        setVariantOverrides((prev) => ({
          ...prev,
          [glyph.key]: nextIdx,
        }));
      } else {
        setVariantOverrides((prev) => ({
          ...prev,
          [glyph.key]: (glyph.variantIndex + 1) % total,
        }));
      }
    },
    [sourceFilter, wayTypeFilter],
  );

  const handleApplyPalette = useCallback((pal: ThaiPalette) => {
    setTerrainColor(pal.terrain);
    setRouteColor(pal.route);
    setBackgroundPhoto(null);
  }, []);

  const handleSelectPhoto = useCallback((photo: TerrainPhoto) => {
    setBackgroundPhoto({
      id: photo.id,
      url: photo.url,
      label: photo.name,
      credit: `${photo.credit} (${photo.license})`,
      sourceUrl: photo.sourceUrl,
      isCustom: false,
    });
    setPhotoDim(photo.defaultDim);
  }, []);

  const handleUploadPhoto = useCallback((file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') return;
      const cleanLabel = file.name.replace(/\.[^.]+$/, '') || 'Custom photo';
      setBackgroundPhoto({
        url: reader.result,
        label: cleanLabel,
        isCustom: true,
      });
      setPhotoDim(28);
    };
    reader.readAsDataURL(file);
  }, []);

  const runPngExport = useCallback(
    async (format: 'png-1-1' | 'png-9-16' | 'png-4-5') => {
      setIsExporting(true);
      try {
        await exportCompositionPng({
          format,
          thaiText,
          englishText,
          catalog,
          terrain: terrainColor,
          backgroundPhotoUrl: backgroundPhoto?.url ?? null,
          photoDim,
          route: routeColor,
          titleColor,
          titleScale,
          titleOffsetY,
          stroke,
          flow,
          turbulence,
          sourceFilter,
          wayTypeFilter,
          variantOverrides,
          layerMode,
        });
      } catch (err) {
        console.error('Export failed:', err);
      } finally {
        setIsExporting(false);
      }
    },
    [
      thaiText,
      englishText,
      terrainColor,
      backgroundPhoto,
      photoDim,
      routeColor,
      titleColor,
      titleScale,
      titleOffsetY,
      stroke,
      flow,
      turbulence,
      sourceFilter,
      wayTypeFilter,
      variantOverrides,
      layerMode,
    ],
  );

  const handleExportChoiceChange = useCallback((choice: ExportChoice) => {
    setExportChoice(choice);
    if (choice === 'svg-locked') {
      setLicenseTriggeredBySvg(true);
      setLicenseOpen(true);
    }
  }, []);

  const handleSaveExport = useCallback(() => {
    if (exportChoice === 'svg-locked') {
      setLicenseTriggeredBySvg(true);
      setLicenseOpen(true);
      return;
    }
    void runPngExport(exportChoice);
  }, [exportChoice, runPngExport]);

  return (
    <div className="min-h-screen w-full" style={{ backgroundColor: terrainColor }}>
      <NavBar
        routeColor={routeColor}
        terrainColor={terrainColor}
        lang={lang}
        onToggleLang={() => setLang((l) => (l === 'en' ? 'th' : 'en'))}
        onOpenLicense={() => {
          setLicenseTriggeredBySvg(false);
          setLicenseOpen(true);
        }}
        t={t}
      />

      <main>
        <TypeStudio
          catalog={catalog}
          thaiText={thaiText}
          englishText={englishText}
          terrainColor={terrainColor}
          backgroundPhoto={backgroundPhoto}
          photoDim={photoDim}
          routeColor={routeColor}
          titleColor={titleColor}
          titleScale={titleScale}
          titleOffsetY={titleOffsetY}
          stroke={stroke}
          flow={flow}
          turbulence={turbulence}
          currentOn={currentOn}
          sourceFilter={sourceFilter}
          wayTypeFilter={wayTypeFilter}
          variantOverrides={variantOverrides}
          layerMode={layerMode}
          shuffleSeed={shuffleSeed}
          onCycleGlyphVariant={handleCycleGlyphVariant}
          satelliteOpen={satelliteOpen}
          onCloseSatellite={() => setSatelliteOpen(false)}
          selectedGlyphKey={selectedGlyphKey}
          onSelectGlyphKey={setSelectedGlyphKey}
          onOpenSatelliteModal={(entry, idx) => setModalEntry({ entry, idx })}
          dock={
            <ControlDock
              thaiText={thaiText}
              englishText={englishText}
              onThaiChange={setThaiText}
              onEnglishChange={setEnglishText}
              presets={PRESETS}
              onSelectPreset={handleSelectPreset}
              onShuffleVariants={handleShuffleVariants}
              stroke={stroke}
              onStrokeChange={setStroke}
              flow={flow}
              onFlowChange={setFlow}
              turbulence={turbulence}
              onTurbulenceChange={setTurbulence}
              currentOn={currentOn}
              onToggleCurrent={() => setCurrentOn((v) => !v)}
              sourceFilter={sourceFilter}
              wayTypeFilter={wayTypeFilter}
              onSourceChange={(s) => {
                setSourceFilter(s);
                setVariantOverrides({});
              }}
              onWayTypeChange={(w) => {
                setWayTypeFilter(w);
                setVariantOverrides({});
              }}
              routeColor={routeColor}
              terrainColor={terrainColor}
              titleColor={titleColor}
              titleScale={titleScale}
              titleOffsetY={titleOffsetY}
              onRouteColorChange={setRouteColor}
              onTerrainColorChange={(hex) => {
                setTerrainColor(hex);
                setBackgroundPhoto(null);
              }}
              photos={TERRAIN_PHOTOS}
              backgroundPhoto={backgroundPhoto}
              photoDim={photoDim}
              onSelectPhoto={handleSelectPhoto}
              onUploadPhoto={handleUploadPhoto}
              onClearPhoto={() => setBackgroundPhoto(null)}
              onPhotoDimChange={setPhotoDim}
              onTitleColorChange={setTitleColor}
              onTitleScaleChange={setTitleScale}
              onTitleOffsetYChange={setTitleOffsetY}
              layerMode={layerMode}
              onLayerModeChange={setLayerMode}
              satelliteOpen={satelliteOpen}
              onToggleSatellite={() => setSatelliteOpen((v) => !v)}
              exportChoice={exportChoice}
              onExportChoiceChange={handleExportChoiceChange}
              onSaveExport={handleSaveExport}
              isExporting={isExporting}
              t={t}
            />
          }
          t={t}
        />

        <DestinationsGallery
          catalog={catalog}
          routeColor={routeColor}
          terrainColor={terrainColor}
          onSelectDestination={handleSelectPreset}
          t={t}
        />

        <GlyphAtlas
          catalog={catalog}
          routeColor={routeColor}
          terrainColor={terrainColor}
          onInspectSatellite={(entry, idx) => setModalEntry({ entry, idx })}
          t={t}
        />

        <DesignSystemSection
          routeColor={routeColor}
          terrainColor={terrainColor}
          onApplyPalette={handleApplyPalette}
          t={t}
        />
      </main>

      <Footer
        routeColor={routeColor}
        terrainColor={terrainColor}
        onOpenLicense={() => {
          setLicenseTriggeredBySvg(false);
          setLicenseOpen(true);
        }}
        t={t}
      />

      <SatelliteModal
        entry={modalEntry?.entry ?? null}
        initialVariantIndex={modalEntry?.idx ?? 0}
        routeColor={routeColor}
        onClose={() => setModalEntry(null)}
        t={t}
      />

      <LicenseModal
        open={licenseOpen}
        triggeredBySvg={licenseTriggeredBySvg}
        routeColor={routeColor}
        onClose={() => setLicenseOpen(false)}
        onExportPngFallback={() => {
          setExportChoice('png-1-1');
          void runPngExport('png-1-1');
        }}
        t={t}
      />
    </div>
  );
}

export default App;
