export interface ThaiPalette {
  id: string;
  name: string;
  nameTh: string;
  region: 'North' | 'Isan' | 'Central' | 'South' | 'All';
  terrain: string;
  route: string;
  note: string;
}

export const THAI_PALETTES: ThaiPalette[] = [
  {
    id: 'pai-forest',
    name: 'Pai Forest',
    nameTh: 'ป่าปาย',
    region: 'North',
    terrain: '#12261E',
    route: '#C6E600',
    note: 'Default canopy green & vivid chartreuse route line',
  },
  {
    id: 'andaman-deep',
    name: 'Andaman Deep',
    nameTh: 'ทะเลอันดามัน',
    region: 'South',
    terrain: '#09232E',
    route: '#4CE0D2',
    note: 'Deep Andaman trench & bioluminescent reef turquoise',
  },
  {
    id: 'chao-phraya-silt',
    name: 'Chao Phraya Silt',
    nameTh: 'เจ้าพระยา',
    region: 'Central',
    terrain: '#241F18',
    route: '#E8B84B',
    note: 'Alluvial river earth & golden temple reflection',
  },
  {
    id: 'route-1095-asphalt',
    name: 'Route 1095 Asphalt',
    nameTh: 'ถนน 1095',
    region: 'North',
    terrain: '#1B1D20',
    route: '#FF6B2B',
    note: 'Highland wet tarmac & highway reflector amber',
  },
  {
    id: 'nan-mist',
    name: 'Nan Mist',
    nameTh: 'หมอกน่าน',
    region: 'North',
    terrain: '#1E2A2F',
    route: '#D8F2E4',
    note: 'Dawn ridge slate & cool valley fog',
  },
  {
    id: 'sukhothai-laterite',
    name: 'Sukhothai Laterite',
    nameTh: 'ศิลาแลงสุโขทัย',
    region: 'Central',
    terrain: '#341A16',
    route: '#F3D299',
    note: 'Ancient red laterite stone & sandstone ochre',
  },
  {
    id: 'songkhla-lagoon',
    name: 'Songkhla Lagoon',
    nameTh: 'ทะเลสาบสงขลา',
    region: 'South',
    terrain: '#132833',
    route: '#98E86C',
    note: 'Brackish dual-sea water & mangrove sprout',
  },
  {
    id: 'mekong-ochre',
    name: 'Mekong Ochre',
    nameTh: 'โขงสีทอง',
    region: 'Isan',
    terrain: '#F0E6D2',
    route: '#7A2E14',
    note: 'Sun-bleached rice paper & terracotta riverbed',
  },
  {
    id: 'trang-mangrove',
    name: 'Trang Mangrove',
    nameTh: 'ป่าชายเลนตรัง',
    region: 'South',
    terrain: '#0E1F1A',
    route: '#7FE5B8',
    note: 'Estuary mudflat shadow & tidewater mint',
  },
  {
    id: 'chiang-mai-dusk',
    name: 'Chiang Mai Dusk',
    nameTh: 'เชียงใหม่พลบค่ำ',
    region: 'North',
    terrain: '#23192D',
    route: '#FF9E64',
    note: 'Doi Suthep twilight plum & lantern glow',
  },
  {
    id: 'phuket-coral',
    name: 'Phuket Coral',
    nameTh: 'ปะการังภูเก็ต',
    region: 'South',
    terrain: '#F5EFE6',
    route: '#E84A3C',
    note: 'Warm limestone sand & coral headland vermilion',
  },
  {
    id: 'ayutthaya-brick',
    name: 'Ayutthaya Brick',
    nameTh: 'อิฐอยุธยา',
    region: 'Central',
    terrain: '#5B2219',
    route: '#FCE8B2',
    note: 'Fired kiln brick & pale lotus cream',
  },
  {
    id: 'krabi-karst',
    name: 'Krabi Karst',
    nameTh: 'ผาหินกระบี่',
    region: 'South',
    terrain: '#1E2421',
    route: '#8CF078',
    note: 'Wet limestone cliff & cliffside jungle moss',
  },
  {
    id: 'khlong-midnight',
    name: 'Khlong Midnight',
    nameTh: 'คลองรัตติกาล',
    region: 'Central',
    terrain: '#0B1320',
    route: '#66A3FF',
    note: 'Bangkok canal night & electric transit cobalt',
  },
  {
    id: 'doi-inthanon-lichen',
    name: 'Inthanon Lichen',
    nameTh: 'อินทนนท์',
    region: 'North',
    terrain: '#2A3326',
    route: '#F2EC6A',
    note: 'Cloud-forest bark & high-altitude sulphur lichen',
  },
  {
    id: 'samui-chalk',
    name: 'Samui Chalk',
    nameTh: 'สมุยชอล์ก',
    region: 'South',
    terrain: '#EBF2EE',
    route: '#0F3D3E',
    note: 'Morning sea mist & deep headland teal',
  },
];

export const DEFAULT_PALETTE = THAI_PALETTES[0];

export const ROUTE_SWATCHES: string[] = [
  '#C6E600',
  '#4CE0D2',
  '#E8B84B',
  '#FF6B2B',
  '#F3D299',
  '#98E86C',
  '#7FE5B8',
  '#FF9E64',
  '#E84A3C',
  '#66A3FF',
  '#D8F2E4',
  '#F2EC6A',
  '#7A2E14',
  '#0F3D3E',
  '#FFFFFF',
  '#141816',
];

export const TERRAIN_SWATCHES: string[] = [
  '#12261E',
  '#09232E',
  '#241F18',
  '#1B1D20',
  '#1E2A2F',
  '#341A16',
  '#132833',
  '#0E1F1A',
  '#23192D',
  '#5B2219',
  '#0B1320',
  '#2A3326',
  '#F0E6D2',
  '#F5EFE6',
  '#EBF2EE',
  '#FFFFFF',
];

export const TITLE_SWATCHES: string[] = [
  '#FFFFFF',
  '#F4F5F0',
  '#F4DE9D',
  '#FFF0A6',
  '#C6E600',
  '#F2B705',
  '#FF6B4A',
  '#72E8FF',
  '#E0B8E3',
  '#8E3B2E',
  '#12261E',
  '#141816',
];

/** Returns perceived luminance [0..1] for any #RRGGBB hex string. */
export function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 0.1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const toLin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
}

export function isLightHex(hex: string): boolean {
  return hexLuminance(hex) > 0.52;
}

export function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(255,255,255,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
