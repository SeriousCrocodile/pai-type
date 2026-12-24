import type { GlyphVariant, ThaiRegion } from '../types/glyph';

export interface ProvinceGuide {
  name: string;
  thaiName: string;
  region: ThaiRegion;
  tagline: string;
  travelNote: string;
  wikiTitle: string;
}

export interface FeatureGuide {
  match: RegExp;
  summary: string;
  wikiTitle?: string;
}

export interface ResolvedGeoGuide {
  provinceGuide: ProvinceGuide;
  waySummary: string;
  primaryWikiTitle: string;
  primaryWikiKind: 'feature' | 'province';
  provinceWikiTitle: string;
  googleMapsUrl: string;
  wikiUrl: string;
}

export const PROVINCE_GUIDES: Record<string, ProvinceGuide> = {
  Bangkok: {
    name: 'Bangkok',
    thaiName: 'กรุงเทพมหานคร',
    region: 'Central',
    tagline: 'River capital · Historic Rattanakosin & Thonburi khlongs',
    travelNote:
      'Built around the tidal lower Chao Phraya, Bangkok grew as a canal city where longtail boats link royal temples, markets, and quiet Thonburi neighborhoods.',
    wikiTitle: 'Bangkok',
  },
  'Chiang Mai': {
    name: 'Chiang Mai',
    thaiName: 'เชียงใหม่',
    region: 'North',
    tagline: 'Lanna capital · Mist ridges & Ping River valley',
    travelNote:
      'Surrounded by Thailand’s highest mountains including Doi Inthanon, Chiang Mai pairs walled old-town temples with winding highland roads toward Pai and Mae Hong Son.',
    wikiTitle: 'Chiang_Mai_province',
  },
  'Mae Hong Son': {
    name: 'Mae Hong Son',
    thaiName: 'แม่ฮ่องสอน',
    region: 'North',
    tagline: 'Highland loop · Cloud forests & Shan valley towns',
    travelNote:
      'Tucked against the Myanmar border, Mae Hong Son links Pai’s canyon valley and fog-draped passes along one of Southeast Asia’s most sinuous mountain loops.',
    wikiTitle: 'Mae_Hong_Son_province',
  },
  Nan: {
    name: 'Nan',
    thaiName: 'น่าน',
    region: 'North',
    tagline: 'Quiet northern valley · Sky-ridge highways & murals',
    travelNote:
      'Famous for Wat Phumin’s Lanna murals and emerald rice valleys, Nan’s eastern border hides dramatic switchback ridge roads climbing past Phu Kha and Bo Kluea.',
    wikiTitle: 'Nan_province',
  },
  Loei: {
    name: 'Loei',
    thaiName: 'เลย',
    region: 'Isan',
    tagline: 'Upper Mekong frontier · Cool plateaus & river towns',
    travelNote:
      'One of Isan’s coolest provinces, Loei stretches along the Mekong at Chiang Khan—known for wooden riverside houses, morning alms, and misty karst peaks.',
    wikiTitle: 'Loei_province',
  },
  'Nong Khai': {
    name: 'Nong Khai',
    thaiName: 'หนองคาย',
    region: 'Isan',
    tagline: 'Mekong riverfront · Thai–Lao Friendship gateway',
    travelNote:
      'Perched directly on the wide curving Mekong opposite Vientiane, Nong Khai blends relaxed riverside promenades, Indochine shophouses, and historic temples.',
    wikiTitle: 'Nong_Khai_province',
  },
  'Khon Kaen': {
    name: 'Khon Kaen',
    thaiName: 'ขอนแก่น',
    region: 'Isan',
    tagline: 'Central Isan hub · Chi & Phong river plains',
    travelNote:
      'A cultural and university crossroads of the Khorat Plateau, Khon Kaen anchors the Chi River basin with silk weaving villages, lakes, and prehistoric sites.',
    wikiTitle: 'Khon_Kaen_province',
  },
  'Maha Sarakham': {
    name: 'Maha Sarakham',
    thaiName: 'มหาสารคาม',
    region: 'Isan',
    tagline: 'Heart of Isan · Chi floodplain & weaving towns',
    travelNote:
      'Known as the education center of Isan, Maha Sarakham sits on flat fertile plains along the winding Chi River between Khon Kaen and Roi Et.',
    wikiTitle: 'Maha_Sarakham_province',
  },
  'Ubon Ratchathani': {
    name: 'Ubon Ratchathani',
    thaiName: 'อุบลราชธานี',
    region: 'Isan',
    tagline: 'Far eastern Isan · Mun–Mekong confluence',
    travelNote:
      'Where Thailand greets the sunrise first, Ubon spans the meandering Mun River east to Pha Taem cliff paintings and the carved sandstone rapids of Sam Phan Bok.',
    wikiTitle: 'Ubon_Ratchathani_province',
  },
  'Phra Nakhon Si Ayutthaya': {
    name: 'Phra Nakhon Si Ayutthaya',
    thaiName: 'พระนครศรีอยุธยา',
    region: 'Central',
    tagline: 'Ancient island capital · Three-river confluence',
    travelNote:
      'Founded in 1351 on an island ringed by the Chao Phraya, Pa Sak, and Lopburi rivers, Ayutthaya’s brick prangs and canal moats form a UNESCO World Heritage site.',
    wikiTitle: 'Phra_Nakhon_Si_Ayutthaya_province',
  },
  Nonthaburi: {
    name: 'Nonthaburi',
    thaiName: 'นนทบุรี',
    region: 'Central',
    tagline: 'Orchard river bends · Ko Kret pottery island',
    travelNote:
      'Immediately upriver from Bangkok, Nonthaburi preserves lush durian orchards, wooden canals, and the car-free Mon pottery island of Ko Kret inside a Chao Phraya meander.',
    wikiTitle: 'Nonthaburi_province',
  },
  'Pathum Thani': {
    name: 'Pathum Thani',
    thaiName: 'ปทุมธานี',
    region: 'Central',
    tagline: 'Lotus plains · Northern Chao Phraya irrigation grid',
    travelNote:
      'Spanning fertile lowlands just north of Bangkok, Pathum Thani is crossed by straight historic canals and sweeping bends of the Chao Phraya River.',
    wikiTitle: 'Pathum_Thani_province',
  },
  'Samut Prakan': {
    name: 'Samut Prakan',
    thaiName: 'สมุทรปราการ',
    region: 'Central',
    tagline: 'Lower Chao Phraya estuary · Gulf of Thailand gateway',
    travelNote:
      'Where the Chao Phraya meets the Gulf of Thailand, Samut Prakan shelters the green Bang Krachao oxbow peninsula, mangrove sanctuaries, and historic river forts.',
    wikiTitle: 'Samut_Prakan_province',
  },
  'Samut Sakhon': {
    name: 'Samut Sakhon',
    thaiName: 'สมุทรสาคร',
    region: 'Central',
    tagline: 'Tha Chin delta · Salt pans & Mahachai seafood port',
    travelNote:
      'Anchored by the Mahachai fishing harbor at the Tha Chin river mouth, Samut Sakhon is lined with tidal khlongs, coastal salt fields, and the famous trackside market.',
    wikiTitle: 'Samut_Sakhon_province',
  },
  'Samut Songkhram': {
    name: 'Samut Songkhram',
    thaiName: 'สมุทรสงคราม',
    region: 'Central',
    tagline: 'Mae Klong delta · Floating markets & orchard canals',
    travelNote:
      'Thailand’s smallest province weaves hundreds of shaded coconut-palm canals off the Mae Klong River, linking Amphawa’s wooden boardwalks and firefly boat rides.',
    wikiTitle: 'Samut_Songkhram_province',
  },
  Phuket: {
    name: 'Phuket',
    thaiName: 'ภูเก็ต',
    region: 'South',
    tagline: 'Andaman island · Granite hills & Sino-Portuguese old town',
    travelNote:
      'Connected to the mainland by bridge, Phuket combines steep rainforest passes linking Patong and Kata bays with colorful Sino-Portuguese shophouses in Phuket Town.',
    wikiTitle: 'Phuket_province',
  },
  Songkhla: {
    name: 'Songkhla',
    thaiName: 'สงขลา',
    region: 'South',
    tagline: 'Lagoon peninsula · Hat Yai hub & Songkhla old town',
    travelNote:
      'Home to southern Thailand’s largest commercial city, Hat Yai, and the historic lakeside port of Songkhla overlooking a vast coastal lagoon bordering the Gulf of Thailand.',
    wikiTitle: 'Songkhla_province',
  },
  'Nakhon Si Thammarat': {
    name: 'Nakhon Si Thammarat',
    thaiName: 'นครศรีธรรมราช',
    region: 'South',
    tagline: 'Ancient peninsular kingdom · Khao Luang & Pak Phanang',
    travelNote:
      'Backed by the misty Khao Luang mountain range, Nakhon Si Thammarat is rich in Buddhist heritage, shadow-puppet traditions, and wide Gulf-bound river basins.',
    wikiTitle: 'Nakhon_Si_Thammarat_province',
  },
  'Surat Thani': {
    name: 'Surat Thani',
    thaiName: 'สุราษฎร์ธานี',
    region: 'South',
    tagline: 'Tapi River basin · Limestone karst & island gateway',
    travelNote:
      'Southern Thailand’s largest province runs from the rainforest limestone towers of Khao Sok along the Tapi River out to ferries serving Ko Samui, Ko Phangan, and Ko Tao.',
    wikiTitle: 'Surat_Thani_province',
  },
  Krabi: {
    name: 'Krabi',
    thaiName: 'กระบี่',
    region: 'South',
    tagline: 'Andaman karst coast · Mangrove estuary & cliffs',
    travelNote:
      'Framed by vertical limestone cliffs and dense coastal mangroves, Krabi’s tidal river opens directly onto the emerald islands of the Andaman Sea.',
    wikiTitle: 'Krabi_province',
  },
  Trang: {
    name: 'Trang',
    thaiName: 'ตรัง',
    region: 'South',
    tagline: 'Slow-food southern coast · Trang River & sea caves',
    travelNote:
      'Less crowded than its Andaman neighbors, Trang is prized for dim sum breakfasts, Trang River wetlands, rubber-shaded rural lanes, and sea-cave islands.',
    wikiTitle: 'Trang_province',
  },
};

const FEATURE_GUIDES: FeatureGuide[] = [
  {
    match: /chao phraya/i,
    summary:
      'Thailand’s principal river flowing 372 km south from the Ping–Nan confluence through Ayutthaya, Bangkok, and Samut Prakan into the Gulf of Thailand.',
    wikiTitle: 'Chao_Phraya_River',
  },
  {
    match: /\bping river\b/i,
    summary:
      'A major northern tributary of the Chao Phraya rising in Chiang Dao’s mountains and winding straight through the heart of Chiang Mai.',
    wikiTitle: 'Ping_River',
  },
  {
    match: /\bnan river\b/i,
    summary:
      'Originating in the highlands of Nan province near the Lao border, the Nan River supplies roughly half the annual flow of the Chao Phraya.',
    wikiTitle: 'Nan_River',
  },
  {
    match: /mekong/i,
    summary:
      'Southeast Asia’s longest river, forming the wide natural border between Thailand’s Isan plateau and Laos past Loei, Nong Khai, and Ubon Ratchathani.',
    wikiTitle: 'Mekong',
  },
  {
    match: /\bmun river\b/i,
    summary:
      'Isan’s longest river, crossing the southern Khorat Plateau through Ubon Ratchathani before joining the Mekong at Khong Chiam.',
    wikiTitle: 'Mun_River',
  },
  {
    match: /\bchi river\b/i,
    summary:
      'A sinuous 765 km waterway looping through central Isan—past Khon Kaen and Maha Sarakham—before feeding the Mun River.',
    wikiTitle: 'Chi_River',
  },
  {
    match: /phong river/i,
    summary:
      'A northern tributary of the Chi River draining the Phu Kradueng highlands and Ubol Ratana reservoir across Khon Kaen province.',
  },
  {
    match: /pa sak/i,
    summary:
      'A central Thai river descending from Phetchabun’s hills to meet the Chao Phraya beside the historic island city of Ayutthaya.',
    wikiTitle: 'Pa_Sak_River',
  },
  {
    match: /tha chin/i,
    summary:
      'The western distributary of the Chao Phraya delta, emptying into the Gulf of Thailand through Samut Sakhon’s seafood port and salt flats.',
    wikiTitle: 'Tha_Chin_River',
  },
  {
    match: /mae klong/i,
    summary:
      'A major western river winding through Kanchanaburi and Ratchaburi before splitting into Amphawa’s orchard canals and entering the Gulf at Samut Songkhram.',
    wikiTitle: 'Mae_Klong',
  },
  {
    match: /tapi river/i,
    summary:
      'The longest river in southern Thailand (230 km), collecting rainfall from the interior mountains before draining into Bandon Bay at Surat Thani.',
    wikiTitle: 'Tapi_River,_Thailand',
  },
  {
    match: /trang river/i,
    summary:
      'A coastal waterway rising in the Banthat hills and meandering past Trang town through tidal mangroves toward the Andaman Sea.',
    wikiTitle: 'Trang_River',
  },
  {
    match: /krabi river/i,
    summary:
      'A broad mangrove-lined tidal river threading past Krabi town’s iconic limestone towers directly into the Andaman Sea.',
    wikiTitle: 'Krabi_River',
  },
  {
    match: /pak phanang/i,
    summary:
      'A broad Gulf-side river basin in Nakhon Si Thammarat known for coastal agriculture, mangrove wetlands, and traditional wooden sluiceways.',
    wikiTitle: 'Pak_Phanang_district',
  },
  {
    match: /u-taphao/i,
    summary:
      'The main urban river-canal corridor flowing northward through Hat Yai into Songkhla Lake.',
  },
  {
    match: /\b1095\b/,
    summary:
      'The legendary mountain highway linking Chiang Mai, Pai, and Mae Hong Son—famous for its hundreds of tight alpine hairpin bends.',
    wikiTitle: 'Thailand_Route_1095',
  },
  {
    match: /\b1009\b/,
    summary:
      'The steep scenic ascent climbing into Doi Inthanon National Park toward Thailand’s highest peak (2,565 m).',
    wikiTitle: 'Doi_Inthanon',
  },
  {
    match: /\b1081\b/,
    summary:
      'One of northern Thailand’s most scenic ridge roads, twisting between Pua, Bo Kluea, and misty karst peaks across Nan province.',
  },
  {
    match: /\b230\b/,
    summary:
      'Khon Kaen’s orbital ring highway linking major Isan transit arteries around the regional capital.',
  },
  {
    match: /\b1265\b/,
    summary:
      'A remote highland spur road winding through forested hills between Pai and Mae Hong Son’s western valleys.',
  },
  {
    match: /nimit circle/i,
    summary:
      'A historic traffic roundabout linking Phuket Old Town’s Sino-Portuguese avenues with routes toward the island’s south coast.',
  },
  {
    match: /คลอง|khlong|canal/i,
    summary:
      'Part of Thailand’s historic khlong network—man-made canals dug for irrigation, drainage, flood control, and everyday boat transport.',
    wikiTitle: 'Khlong',
  },
];

function fallbackProvinceGuide(variant: GlyphVariant): ProvinceGuide {
  return {
    name: variant.province,
    thaiName: '',
    region: variant.region,
    tagline: `${variant.region} Thailand · ${variant.feature_type} corridor`,
    travelNote: `Traced directly from OpenStreetMap centerlines across ${variant.province} in ${variant.region} Thailand.`,
    wikiTitle: 'Thailand',
  };
}

function defaultWaySummary(variant: GlyphVariant, province: ProvinceGuide): string {
  if (variant.feature_type === 'khlong') {
    return `A mapped canal (khlong) in ${province.name} serving local water drainage, irrigation, and neighborhood circulation.`;
  }
  if (variant.feature_type === 'river') {
    return `A real waterway segment running through ${province.name}, shaping the ${province.region} landscape and historic settlements.`;
  }
  return `A mapped road alignment tracing the terrain of ${province.name} in ${province.region} Thailand.`;
}

export function resolveGeoGuide(variant: GlyphVariant): ResolvedGeoGuide {
  const provinceGuide = PROVINCE_GUIDES[variant.province] ?? fallbackProvinceGuide(variant);
  const matchedFeature = FEATURE_GUIDES.find((f) => f.match.test(variant.feature_name));

  const primaryWikiTitle = matchedFeature?.wikiTitle ?? provinceGuide.wikiTitle;
  const primaryWikiKind = matchedFeature?.wikiTitle ? 'feature' : 'province';
  const waySummary = matchedFeature?.summary ?? defaultWaySummary(variant, provinceGuide);

  return {
    provinceGuide,
    waySummary,
    primaryWikiTitle,
    primaryWikiKind,
    provinceWikiTitle: provinceGuide.wikiTitle,
    googleMapsUrl: `https://www.google.com/maps?q=${variant.lat.toFixed(6)},${variant.lng.toFixed(6)}`,
    wikiUrl: `https://en.wikipedia.org/wiki/${encodeURIComponent(primaryWikiTitle)}`,
  };
}
