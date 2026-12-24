import type { GlyphVariant } from '../types/glyph';

const TILE_SIZE = 256;
const MIN_ZOOM = 8;
const MAX_ZOOM = 18;

export interface SatelliteTilePlacement {
  url: string;
  x: number;
  y: number;
  size: number;
  tileX: number;
  tileY: number;
  z: number;
}

export interface SatelliteProjection {
  zoom: number;
  centerLat: number;
  centerLng: number;
  viewportSize: number;
  tiles: SatelliteTilePlacement[];
  /** Projected SVG polyline coordinates in true-north Web Mercator viewport px */
  polylinePoints: string;
  points: { x: number; y: number }[];
  /** Bearing angle for reference rotation */
  rotationDeg: number;
  /** Meters per pixel at the selected zoom & latitude */
  metersPerPixel: number;
}

/** Ensures a [a, b] coordinate pair is [lat, lng] for Thailand bounds. */
function normalizeLatLng(pair: [number, number]): [number, number] {
  const [a, b] = pair;
  // Thailand spans lat ~5..21, lng ~97..106. If first value > 50, swap from [lng, lat].
  if (Math.abs(a) > 50 && Math.abs(b) <= 50) {
    return [b, a];
  }
  return [a, b];
}

/** Exact Web Mercator (EPSG:3857) projection to global pixel coordinates. */
export function latLngToWorldPx(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const scale = TILE_SIZE * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((clampedLat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function getEffectiveBBox(variant: GlyphVariant): [number, number, number, number] {
  if (
    Array.isArray(variant.bbox) &&
    variant.bbox.length === 4 &&
    Math.abs(variant.bbox[2] - variant.bbox[0]) + Math.abs(variant.bbox[3] - variant.bbox[1]) > 0.0001
  ) {
    const [minLat, minLng, maxLat, maxLng] = variant.bbox;
    // Guard against accidentally swapped bbox
    if (Math.abs(minLat) > 50) {
      return [minLng, minLat, maxLng, maxLat];
    }
    return [minLat, minLng, maxLat, maxLng];
  }

  if (variant.geo_points && variant.geo_points.length > 0) {
    let minLat = Infinity;
    let minLng = Infinity;
    let maxLat = -Infinity;
    let maxLng = -Infinity;
    for (const pair of variant.geo_points) {
      const [lat, lng] = normalizeLatLng(pair);
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
    }
    return [minLat, minLng, maxLat, maxLng];
  }

  const delta = 0.01;
  return [variant.lat - delta, variant.lng - delta, variant.lat + delta, variant.lng + delta];
}

/**
 * Picks optimal Esri World Imagery zoom so the feature spans ~62% of the
 * square viewport with crisp geographic context around it.
 */
function pickOptimalZoom(
  minLat: number,
  minLng: number,
  maxLat: number,
  maxLng: number,
  viewportSize: number,
): number {
  const targetSpan = viewportSize * 0.62;
  for (let z = MAX_ZOOM; z >= MIN_ZOOM; z--) {
    const sw = latLngToWorldPx(minLat, minLng, z);
    const ne = latLngToWorldPx(maxLat, maxLng, z);
    const spanX = Math.abs(ne.x - sw.x);
    const spanY = Math.abs(sw.y - ne.y);
    if (Math.max(spanX, spanY) <= targetSpan) {
      return z;
    }
  }
  return MIN_ZOOM;
}

/** Builds Esri World Imagery tile URL for a given z/x/y coordinate. */
export function esriTileUrl(z: number, x: number, y: number): string {
  return `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;
}

/**
 * Computes full Web Mercator projection of a GlyphVariant for 1:1 satellite proof.
 * When `rotateToGlyph` is true, tile mosaic is expanded slightly so CSS rotation
 * around the center reveals no blank corners.
 */
export function buildSatelliteProjection(
  variant: GlyphVariant,
  viewportSize = 360,
  extraTileMargin = 1,
): SatelliteProjection {
  const [minLat, minLng, maxLat, maxLng] = getEffectiveBBox(variant);
  const centerLat = (minLat + maxLat) / 2;
  const centerLng = (minLng + maxLng) / 2;
  const zoom = pickOptimalZoom(minLat, minLng, maxLat, maxLng, viewportSize);

  const centerWorld = latLngToWorldPx(centerLat, centerLng, zoom);
  const half = viewportSize / 2;

  const worldLeft = centerWorld.x - half;
  const worldTop = centerWorld.y - half;
  const worldRight = centerWorld.x + half;
  const worldBottom = centerWorld.y + half;

  const maxTileIdx = Math.pow(2, zoom) - 1;
  const minTX = Math.max(0, Math.floor(worldLeft / TILE_SIZE) - extraTileMargin);
  const maxTX = Math.min(maxTileIdx, Math.floor(worldRight / TILE_SIZE) + extraTileMargin);
  const minTY = Math.max(0, Math.floor(worldTop / TILE_SIZE) - extraTileMargin);
  const maxTY = Math.min(maxTileIdx, Math.floor(worldBottom / TILE_SIZE) + extraTileMargin);

  const tiles: SatelliteTilePlacement[] = [];
  for (let ty = minTY; ty <= maxTY; ty++) {
    for (let tx = minTX; tx <= maxTX; tx++) {
      tiles.push({
        url: esriTileUrl(zoom, tx, ty),
        x: tx * TILE_SIZE - worldLeft,
        y: ty * TILE_SIZE - worldTop,
        size: TILE_SIZE,
        tileX: tx,
        tileY: ty,
        z: zoom,
      });
    }
  }

  const points: { x: number; y: number }[] = (variant.geo_points || []).map((pair) => {
    const [lat, lng] = normalizeLatLng(pair);
    const wp = latLngToWorldPx(lat, lng, zoom);
    return {
      x: wp.x - worldLeft,
      y: wp.y - worldTop,
    };
  });

  const polylinePoints = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  const metersPerPixel =
    (156543.03392 * Math.cos((centerLat * Math.PI) / 180)) / Math.pow(2, zoom);

  return {
    zoom,
    centerLat,
    centerLng,
    viewportSize,
    tiles,
    polylinePoints,
    points,
    rotationDeg: variant.rotation_deg || 0,
    metersPerPixel,
  };
}
