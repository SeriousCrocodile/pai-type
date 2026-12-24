import React, { useMemo, useState } from 'react';
import { Compass, ExternalLink, Layers, RotateCw } from 'lucide-react';
import type { GlyphVariant } from '../types/glyph';
import { buildSatelliteProjection } from '../engine/satelliteTiles';
import type { UIStrings } from '../data/i18n';

interface SatelliteViewProps {
  variant: GlyphVariant;
  referencePath?: string;
  routeColor: string;
  size?: number;
  compact?: boolean;
  t: UIStrings;
}

/**
 * 1:1 Web Mercator (EPSG:3857) Esri World Imagery proof component.
 * Projects the exact `geo_points` polyline right over real satellite tiles
 * with a compass North arrow reflecting `rotation_deg` and optional
 * Reference vs GPS skeleton comparison overlay.
 */
export const SatelliteView: React.FC<SatelliteViewProps> = ({
  variant,
  referencePath,
  routeColor,
  size = 320,
  compact = false,
  t,
}) => {
  const [alignToGlyph, setAlignToGlyph] = useState(false);
  const [showRefSkeleton, setShowRefSkeleton] = useState(false);
  const [failedTiles, setFailedTiles] = useState<Record<string, boolean>>({});

  const projection = useMemo(() => {
    return buildSatelliteProjection(variant, size, 2);
  }, [variant, size]);

  // Expand SVG viewport by 1.5x so rotating up to 45° diagonals shows ZERO dark corners
  const pad = size * 0.25;
  const fullView = size * 1.5;

  // build_glyphs.py rotates screen-space (Y-down) clockwise by +rotation_deg,
  // which matches CSS rotate(+rotation_deg deg) directly.
  const rotationCss = alignToGlyph ? `rotate(${projection.rotationDeg}deg)` : 'rotate(0deg)';
  const northArrowDeg = alignToGlyph ? projection.rotationDeg : 0;

  return (
    <div className="flex flex-col gap-2.5">
      <div
        className="relative overflow-hidden rounded-xl border border-white/15 bg-[#0B1410]"
        style={{ width: '100%', aspectRatio: '1 / 1' }}
      >
        {/* Subtle grid fallback beneath tiles */}
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
          }}
        />

        {/* Rotatable Web Mercator tile mosaic + exact geo_points overlay */}
        <div
          className="absolute origin-center transition-transform duration-500 ease-out"
          style={{
            inset: '-25%',
            width: '150%',
            height: '150%',
            transform: rotationCss,
          }}
        >
          <svg
            viewBox={`${-pad} ${-pad} ${fullView} ${fullView}`}
            className="h-full w-full"
            preserveAspectRatio="xMidYMid slice"
          >
            {/* Real Esri World Imagery tiles positioned in exact EPSG:3857 px */}
            {projection.tiles.map((tile) => {
              const key = `${tile.z}-${tile.tileX}-${tile.tileY}`;
              if (failedTiles[key]) return null;
              return (
                <image
                  key={key}
                  href={tile.url}
                  x={tile.x}
                  y={tile.y}
                  width={tile.size + 1}
                  height={tile.size + 1}
                  preserveAspectRatio="none"
                  onError={() =>
                    setFailedTiles((prev) => ({
                      ...prev,
                      [key]: true,
                    }))
                  }
                />
              );
            })}

            {/* Slight contrast vignette for polyline legibility */}
            <rect
              x={-pad}
              y={-pad}
              width={fullView}
              height={fullView}
              fill="rgba(8, 16, 12, 0.18)"
            />

            {/* Exact 1:1 GPS polyline projected from geo_points */}
            {projection.polylinePoints && (
              <>
                <polyline
                  points={projection.polylinePoints}
                  fill="none"
                  stroke="rgba(0,0,0,0.68)"
                  strokeWidth={compact ? 8 : 9.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <polyline
                  points={projection.polylinePoints}
                  fill="none"
                  stroke={routeColor}
                  strokeWidth={compact ? 4 : 5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {/* Start & end beacons */}
                {projection.points.length > 0 && (
                  <>
                    <circle
                      cx={projection.points[0].x}
                      cy={projection.points[0].y}
                      r={4.5}
                      fill={routeColor}
                      stroke="#0B1410"
                      strokeWidth={2}
                    />
                    <circle
                      cx={projection.points[projection.points.length - 1].x}
                      cy={projection.points[projection.points.length - 1].y}
                      r={4.5}
                      fill="#FFFFFF"
                      stroke="#0B1410"
                      strokeWidth={2}
                    />
                  </>
                )}
              </>
            )}
          </svg>
        </div>

        {/* Optional Reference vs GPS skeleton comparison overlay */}
        {showRefSkeleton && referencePath && (
          <svg
            viewBox="0 0 100 120"
            className="pointer-events-none absolute inset-[14%] h-[72%] w-[72%] opacity-85"
            preserveAspectRatio="xMidYMid meet"
          >
            <path
              d={referencePath}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="4.2"
              strokeDasharray="4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Top-left DMS + zoom badge */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 flex flex-col gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-black/70 px-2 py-0.5 font-mono text-[9.5px] font-medium text-white backdrop-blur-sm">
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: routeColor }}
            />
            z{projection.zoom} · {variant.dms_lat} {variant.dms_lng}
          </span>
        </div>

        {/* Top-right Compass North Arrow */}
        <div
          className="pointer-events-none absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white backdrop-blur-sm"
          title={`Rotation: ${projection.rotationDeg.toFixed(1)}°`}
        >
          <div
            className="flex flex-col items-center transition-transform duration-500"
            style={{ transform: `rotate(${northArrowDeg}deg)` }}
          >
            <Compass className="h-3.5 w-3.5" style={{ color: routeColor }} />
            <span className="font-mono text-[6.5px] font-semibold leading-none">N</span>
          </div>
        </div>

        {/* Bottom-left match score & length badges */}
        <div className="pointer-events-none absolute bottom-2.5 left-2.5 flex items-center gap-1.5">
          <span className="rounded-md bg-black/70 px-2 py-0.5 font-mono text-[9.5px] text-white backdrop-blur-sm">
            {t.studio.matchScore}{' '}
            <strong style={{ color: routeColor }}>
              {variant.match_score > 0 ? `${Math.round(variant.match_score)}%` : '—'}
            </strong>
          </span>
          <span className="rounded-md bg-black/70 px-2 py-0.5 font-mono text-[9.5px] text-white/85 backdrop-blur-sm">
            {variant.length_km.toFixed(2)} km
          </span>
        </div>

        {/* Bottom-right Esri credit */}
        <div className="pointer-events-none absolute right-2 bottom-2 rounded bg-black/60 px-1.5 py-0.5 font-mono text-[7.5px] text-white/65">
          Esri World Imagery
        </div>
      </div>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAlignToGlyph((v) => !v)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-white/15 bg-white/8 px-2.5 py-1 font-mono text-[9.5px] text-white/90 transition hover:bg-white/16"
          >
            <RotateCw className="h-3 w-3" />
            <span>
              {alignToGlyph ? t.studio.glyphOrientation : t.studio.trueNorth} (
              {projection.rotationDeg.toFixed(0)}°)
            </span>
          </button>

          {referencePath && (
            <button
              type="button"
              onClick={() => setShowRefSkeleton((v) => !v)}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-[9.5px] transition"
              style={{
                borderColor: showRefSkeleton ? routeColor : 'rgba(255,255,255,0.15)',
                backgroundColor: showRefSkeleton ? `${routeColor}22` : 'rgba(255,255,255,0.08)',
                color: showRefSkeleton ? routeColor : 'rgba(255,255,255,0.9)',
              }}
            >
              <Layers className="h-3 w-3" />
              <span>{t.studio.skeletonOverlay}</span>
            </button>
          )}
        </div>

        <a
          href={variant.osm_url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-mono text-[10px] underline-offset-4 hover:underline"
          style={{ color: routeColor }}
        >
          <span>{t.studio.openOsm}</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
};
