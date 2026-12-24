import type { ThaiRegion } from '../types/glyph';

export type SourceHubId =
  | 'chiang-mai-pai'
  | 'nan'
  | 'mekong-loei'
  | 'khon-kaen'
  | 'ubon'
  | 'bangkok'
  | 'samut-sakhon'
  | 'ayutthaya'
  | 'phuket'
  | 'hat-yai-songkhla'
  | 'nakhon-si-thammarat'
  | 'surat-thani'
  | 'krabi-trang';

export type DataSourceFilter =
  | 'All'
  | 'region:North'
  | 'region:Isan'
  | 'region:Central'
  | 'region:South'
  | SourceHubId;

export type WayTypeFilter = 'all' | 'road' | 'water';

export interface RegionOption {
  filter: DataSourceFilter;
  id: 'All' | ThaiRegion;
  label: string;
  shortLabel: string;
  badge: string;
  description: string;
}

export interface SourceHub {
  id: SourceHubId;
  name: string;
  shortName: string;
  province: string;
  region: ThaiRegion;
  description: string;
}

export const REGION_OPTIONS_META: RegionOption[] = [
  {
    filter: 'All',
    id: 'All',
    label: 'All Thailand',
    shortLabel: 'All TH',
    badge: 'ALL',
    description: 'Best matching real roads, rivers & khlongs nationwide.',
  },
  {
    filter: 'region:North',
    id: 'North',
    label: 'North',
    shortLabel: 'North',
    badge: 'N',
    description: 'Highland switchbacks (Route 1095, Nan, Inthanon) & Ping/Nan rivers.',
  },
  {
    filter: 'region:Isan',
    id: 'Isan',
    label: 'Isan',
    shortLabel: 'Isan',
    badge: 'I',
    description: 'Mekong, Chi & Mun rivers plus Khorat Plateau highway corridors.',
  },
  {
    filter: 'region:Central',
    id: 'Central',
    label: 'Central',
    shortLabel: 'Central',
    badge: 'C',
    description: 'Chao Phraya, Tha Chin & Mae Klong rivers and dense khlong networks.',
  },
  {
    filter: 'region:South',
    id: 'South',
    label: 'South',
    shortLabel: 'South',
    badge: 'S',
    description: 'Peninsular mountain roads, U-Taphao & Pak Phanang rivers and canals.',
  },
];

export const SOURCE_HUBS: SourceHub[] = [
  // North (2)
  {
    id: 'chiang-mai-pai',
    name: 'Chiang Mai & Pai',
    shortName: 'Chiang Mai',
    province: 'Chiang Mai · Mae Hong Son',
    region: 'North',
    description: 'Route 1095 switchbacks, Doi Inthanon & Ping River',
  },
  {
    id: 'nan',
    name: 'Nan',
    shortName: 'Nan',
    province: 'Nan',
    region: 'North',
    description: 'Highland sky-ridge roads & Nan River bends',
  },
  // Isan (3)
  {
    id: 'mekong-loei',
    name: 'Nong Khai & Loei',
    shortName: 'Mekong',
    province: 'Loei · Nong Khai',
    region: 'Isan',
    description: 'Mekong River mainstem, Loei River & border routes',
  },
  {
    id: 'khon-kaen',
    name: 'Khon Kaen',
    shortName: 'Khon Kaen',
    province: 'Khon Kaen',
    region: 'Isan',
    description: 'Chi & Phong rivers and Mittraphap corridors',
  },
  {
    id: 'ubon',
    name: 'Ubon Ratchathani',
    shortName: 'Ubon',
    province: 'Ubon Ratchathani',
    region: 'Isan',
    description: 'Mun River meanders & eastern Isan highways',
  },
  // Central (3)
  {
    id: 'bangkok',
    name: 'Bangkok & Thonburi',
    shortName: 'Bangkok',
    province: 'Bangkok · Samut Prakan',
    region: 'Central',
    description: 'Chao Phraya oxbow (Bang Krachao) & Thonburi khlongs',
  },
  {
    id: 'samut-sakhon',
    name: 'Samut Sakhon & Mae Klong',
    shortName: 'Samut Sakhon',
    province: 'Samut Sakhon · Samut Songkhram',
    region: 'Central',
    description: 'Tha Chin & Mae Klong rivers, Mahachai & Amphawa khlongs',
  },
  {
    id: 'ayutthaya',
    name: 'Ayutthaya',
    shortName: 'Ayutthaya',
    province: 'Phra Nakhon Si Ayutthaya',
    region: 'Central',
    description: 'Pa Sak, Lopburi & Chao Phraya confluence waterways',
  },
  // South (5)
  {
    id: 'phuket',
    name: 'Phuket',
    shortName: 'Phuket',
    province: 'Phuket',
    region: 'South',
    description: 'Patong & Kata hillside roads and island canals',
  },
  {
    id: 'hat-yai-songkhla',
    name: 'Hat Yai & Songkhla',
    shortName: 'Hat Yai',
    province: 'Songkhla',
    region: 'South',
    description: 'U-Taphao Canal, Hat Yai roads & Songkhla khlongs',
  },
  {
    id: 'nakhon-si-thammarat',
    name: 'Nakhon Si Thammarat',
    shortName: 'Nakhon Si',
    province: 'Nakhon Si Thammarat',
    region: 'South',
    description: 'Pak Phanang River, Khao Luang roads & canals',
  },
  {
    id: 'surat-thani',
    name: 'Surat Thani',
    shortName: 'Surat Thani',
    province: 'Surat Thani',
    region: 'South',
    description: 'Tapi & Phum Duang rivers and Route 401 mountain pass',
  },
  {
    id: 'krabi-trang',
    name: 'Krabi & Trang',
    shortName: 'Krabi / Trang',
    province: 'Krabi · Trang',
    region: 'South',
    description: 'Trang & Krabi rivers, inland canals & Route 4 corridors',
  },
];

export const REGION_BADGE_MAP: Record<ThaiRegion, string> = {
  North: 'N',
  Isan: 'I',
  Central: 'C',
  South: 'S',
};

export function getSourceLabel(filter: DataSourceFilter, short = false): string {
  if (filter === 'All') return short ? 'All TH' : 'All Thailand';
  if (filter.startsWith('region:')) {
    const r = filter.slice(7);
    return short ? r : `${r} Region`;
  }
  const hub = SOURCE_HUBS.find((h) => h.id === filter);
  return hub ? (short ? hub.shortName : hub.name) : filter;
}
