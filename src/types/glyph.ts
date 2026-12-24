export type ThaiRegion = 'North' | 'Isan' | 'Central' | 'South';
export type FeatureType = 'road' | 'river' | 'khlong';
export type GlyphCategory =
  | 'consonant'
  | 'leading_vowel'
  | 'following_vowel'
  | 'above_mark'
  | 'below_mark';

export interface GlyphVariant {
  id: string;
  source_id: string;
  feature_name: string;
  feature_type: FeatureType;
  province: string;
  region: ThaiRegion;
  osm_id: number;
  osm_url: string;
  lat: number;
  lng: number;
  dms_lat: string;
  dms_lng: string;
  bbox: [number, number, number, number]; // [minLat, minLng, maxLat, maxLng]
  rotation_deg: number;
  length_km: number;
  match_score: number;
  svg_path: string;
  points_norm: [number, number][];
  geo_points: [number, number][];
}

export interface GlyphEntry {
  char: string;
  codepoint: string;
  name_en: string;
  category: GlyphCategory;
  advance_width: number;
  anchor_top: [number, number];
  anchor_bottom: [number, number];
  reference_path: string;
  variants: GlyphVariant[];
}

export interface PilotWord {
  thai: string;
  english: string;
  region: ThaiRegion | 'All';
  tagline: string;
}

export interface GlyphCatalog {
  meta: {
    project: string;
    version: string;
    generated_at: string;
    osm_attribution: string;
    satellite_attribution: string;
    pilot_words: PilotWord[];
    stats: {
      total_glyphs: number;
      total_variants: number;
      regions: Record<ThaiRegion, number>;
      sources?: Record<string, number>;
    };
  };
  glyphs: Record<string, GlyphEntry>;
}
