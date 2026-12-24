import { useEffect, useState } from 'react';
import type { GlyphVariant } from '../types/glyph';

export interface WikiSummary {
  title: string;
  description?: string;
  extract: string;
  thumbnailUrl?: string;
  pageUrl: string;
}

export interface NearbyLandmark {
  title: string;
  distKm: number;
  pageUrl: string;
}

const summaryCache = new Map<string, WikiSummary | null>();
const nearbyCache = new Map<string, NearbyLandmark[]>();

interface WikiRestResponse {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  thumbnail?: { source?: string };
  content_urls?: { desktop?: { page?: string } };
}

interface GeoSearchItem {
  title: string;
  dist: number;
}

export async function fetchWikiSummary(
  wikiTitle: string,
  signal?: AbortSignal,
): Promise<WikiSummary | null> {
  if (summaryCache.has(wikiTitle)) {
    return summaryCache.get(wikiTitle) ?? null;
  }

  try {
    const res = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiTitle)}`,
      {
        signal,
        headers: { Accept: 'application/json' },
      },
    );
    if (!res.ok) {
      summaryCache.set(wikiTitle, null);
      return null;
    }
    const data = (await res.json()) as WikiRestResponse;
    if (!data.extract || data.type === 'disambiguation') {
      summaryCache.set(wikiTitle, null);
      return null;
    }
    const result: WikiSummary = {
      title: data.title || wikiTitle.replace(/_/g, ' '),
      description: data.description,
      extract: data.extract,
      thumbnailUrl: data.thumbnail?.source,
      pageUrl:
        data.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiTitle)}`,
    };
    summaryCache.set(wikiTitle, result);
    return result;
  } catch (err) {
    if ((err as DOMException)?.name === 'AbortError') throw err;
    return null;
  }
}

export async function fetchNearbyWikiLandmarks(
  lat: number,
  lng: number,
  excludeTitle?: string,
  signal?: AbortSignal,
): Promise<NearbyLandmark[]> {
  const key = `${lat.toFixed(3)},${lng.toFixed(3)}|${(excludeTitle ?? '').toLowerCase()}`;
  if (nearbyCache.has(key)) {
    return nearbyCache.get(key) ?? [];
  }

  try {
    const url =
      `https://en.wikipedia.org/w/api.php?action=query&list=geosearch` +
      `&gscoord=${lat.toFixed(4)}|${lng.toFixed(4)}` +
      `&gsradius=10000&gslimit=8&format=json&origin=*`;
    const res = await fetch(url, { signal });
    if (!res.ok) {
      nearbyCache.set(key, []);
      return [];
    }
    const data = (await res.json()) as { query?: { geosearch?: GeoSearchItem[] } };
    const raw = data.query?.geosearch ?? [];
    const excludeNorm = (excludeTitle ?? '').replace(/_/g, ' ').toLowerCase();

    const filtered = raw.filter((item) => item.title.toLowerCase() !== excludeNorm);
    const nonAdmin = filtered.filter((item) => !/\b(district|amphoe|tambon|subdistrict|province)\b/i.test(item.title));
    const pool = nonAdmin.length >= 2 ? nonAdmin : filtered;

    const landmarks: NearbyLandmark[] = pool.slice(0, 3).map((item) => ({
      title: item.title,
      distKm: Math.round(item.dist / 100) / 10,
      pageUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`,
    }));
    nearbyCache.set(key, landmarks);
    return landmarks;
  } catch (err) {
    if ((err as DOMException)?.name === 'AbortError') throw err;
    return [];
  }
}

export function useGeoWiki(
  variant: GlyphVariant | null,
  primaryWikiTitle: string | null,
): {
  summary: WikiSummary | null;
  nearby: NearbyLandmark[];
  loading: boolean;
} {
  const [state, setState] = useState<{
    key: string;
    summary: WikiSummary | null;
    nearby: NearbyLandmark[];
    loading: boolean;
  }>({ key: '', summary: null, nearby: [], loading: false });

  const reqKey = variant && primaryWikiTitle ? `${variant.id}|${primaryWikiTitle}` : '';

  useEffect(() => {
    if (!variant || !primaryWikiTitle || !reqKey) {
      setState({ key: '', summary: null, nearby: [], loading: false });
      return;
    }

    const controller = new AbortController();
    setState((prev) =>
      prev.key === reqKey ? prev : { key: reqKey, summary: null, nearby: [], loading: true },
    );

    Promise.all([
      fetchWikiSummary(primaryWikiTitle, controller.signal),
      fetchNearbyWikiLandmarks(variant.lat, variant.lng, primaryWikiTitle, controller.signal),
    ])
      .then(([summary, nearby]) => {
        if (controller.signal.aborted) return;
        setState({ key: reqKey, summary, nearby, loading: false });
      })
      .catch((err) => {
        if ((err as DOMException)?.name === 'AbortError') return;
        setState({ key: reqKey, summary: null, nearby: [], loading: false });
      });

    return () => controller.abort();
  }, [reqKey, variant, primaryWikiTitle]);

  return {
    summary: state.key === reqKey ? state.summary : null,
    nearby: state.key === reqKey ? state.nearby : [],
    loading: state.key === reqKey ? state.loading : Boolean(reqKey),
  };
}
