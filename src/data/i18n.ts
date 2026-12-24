export type UILang = 'en' | 'th';

export interface UIStrings {
  nav: {
    studio: string;
    destinations: string;
    atlas: string;
    system: string;
    license: string;
  };
  dock: {
    word: string;
    preset: string;
    thaiPlaceholder: string;
    englishPlaceholder: string;
    shuffle: string;
    geometry: string;
    stroke: string;
    flow: string;
    turbulence: string;
    current: string;
    region: string;
    source: string;
    regionsTab: string;
    provincesTab: string;
    allWays: string;
    roadsOnly: string;
    waterOnly: string;
    allShort: string;
    northShort: string;
    centralShort: string;
    southShort: string;
    color: string;
    route: string;
    terrain: string;
    colorsTab: string;
    photosTab: string;
    uploadPhoto: string;
    photoDim: string;
    clearPhoto: string;
    title: string;
    titleAuto: string;
    titleSize: string;
    titleY: string;
    reset: string;
    layer: string;
    satellite: string;
    export: string;
    save: string;
    svgLocked: string;
  };
  presetCategories: {
    cities: string;
    verbs: string;
    regions: string;
    landmarks: string;
  };
  layerModes: {
    interlaced: string;
    overlay: string;
    stacked: string;
    thai: string;
  };
  studio: {
    hoverHint: string;
    clickCycleHint: string;
    satelliteProofTitle: string;
    trueNorth: string;
    glyphOrientation: string;
    skeletonOverlay: string;
    openOsm: string;
    matchScore: string;
    length: string;
    dragHint: string;
    copyCoords: string;
    copiedCoords: string;
    nextRoute: string;
    aboutWay: string;
    regionNote: string;
    nearbyWiki: string;
    openWiki: string;
    openMaps: string;
    loadingWiki: string;
    wayTypes: {
      road: string;
      river: string;
      khlong: string;
    };
    catalogPendingTitle: string;
    catalogPendingBody: string;
  };
  gallery: {
    eyebrow: string;
    title: string;
    subtitle: string;
    loadInStudio: string;
    points: string;
    glyphs: string;
  };
  atlas: {
    eyebrow: string;
    title: string;
    subtitle: string;
    allRegions: string;
    allCategories: string;
    consonants: string;
    vowelsMarks: string;
    showReference: string;
    satelliteProof: string;
    variant: string;
    emptyState: string;
    north: string;
    isan: string;
    central: string;
    south: string;
  };
  system: {
    eyebrow: string;
    title: string;
    subtitle: string;
    layersTitle: string;
    anatomyTitle: string;
    palettesTitle: string;
    palettesHint: string;
    apply: string;
    copied: string;
    typeScaleTitle: string;
    methodologyTitle: string;
    methodologyBody: string;
    northDesc: string;
    isanDesc: string;
    centralDesc: string;
    southDesc: string;
    layer1Title: string;
    layer1Body: string;
    layer2Title: string;
    layer2Body: string;
    layer3Title: string;
    layer3Body: string;
  };
  license: {
    title: string;
    badge: string;
    body: string;
    svgNote: string;
    commercialTitle: string;
    commercialBody: string;
    attributionTitle: string;
    close: string;
    continuePng: string;
  };
  footer: {
    tagline: string;
    rights: string;
  };
}

export const I18N: Record<UILang, UIStrings> = {
  en: {
    nav: {
      studio: 'Studio',
      destinations: 'Destinations',
      atlas: 'Atlas',
      system: 'System',
      license: 'License',
    },
    dock: {
      word: 'WORD',
      preset: 'Preset',
      thaiPlaceholder: 'Thai word…',
      englishPlaceholder: 'ENGLISH',
      shuffle: 'Shuffle variants',
      geometry: 'GEOMETRY',
      stroke: 'STROKE',
      flow: 'FLOW',
      turbulence: 'TURB',
      current: 'CURRENT',
      region: 'REGION',
      source: 'SOURCE',
      regionsTab: 'Regions',
      provincesTab: 'Provinces & Cities',
      allWays: 'All Ways',
      roadsOnly: 'Roads',
      waterOnly: 'Rivers & Khlongs',
      allShort: 'ALL',
      northShort: 'N',
      centralShort: 'C',
      southShort: 'S',
      color: 'COLOR',
      route: 'ROUTE',
      terrain: 'TERRAIN',
      colorsTab: 'Colors',
      photosTab: 'Photos',
      uploadPhoto: 'Upload photo',
      photoDim: 'Dim',
      clearPhoto: 'Clear',
      title: 'TITLE',
      titleAuto: 'Auto',
      titleSize: 'SIZE',
      titleY: 'POS Y',
      reset: 'Reset',
      layer: 'LAYER',
      satellite: 'SATELLITE',
      export: 'EXPORT',
      save: 'SAVE',
      svgLocked: 'SVG 🔒',
    },
    presetCategories: {
      cities: 'Cities',
      verbs: 'Verbs',
      regions: 'Regions',
      landmarks: 'Landmarks',
    },
    layerModes: {
      interlaced: 'Interlaced',
      overlay: 'Overlay',
      stacked: 'Stacked',
      thai: 'Thai',
    },
    studio: {
      hoverHint: 'Hover any glyph for GPS telemetry · Click to cycle regional variant',
      clickCycleHint: 'Click to cycle variant',
      satelliteProofTitle: '1:1 Satellite Proof',
      trueNorth: 'True North',
      glyphOrientation: 'Glyph Axis',
      skeletonOverlay: 'Ref Skeleton',
      openOsm: 'OpenStreetMap',
      matchScore: 'Match',
      length: 'Span',
      dragHint: 'Drag header to move · Double-click to reset',
      copyCoords: 'Copy',
      copiedCoords: 'Copied',
      nextRoute: 'Next route',
      aboutWay: 'About this place',
      regionNote: 'Region & travel',
      nearbyWiki: 'Nearby on Wikipedia',
      openWiki: 'Wikipedia',
      openMaps: 'Google Maps',
      loadingWiki: 'Loading Wikipedia summary…',
      wayTypes: {
        road: 'Road',
        river: 'River',
        khlong: 'Khlong / Canal',
      },
      catalogPendingTitle: 'Awaiting OSM Glyph Catalog',
      catalogPendingBody:
        'src/data/glyphs.json currently contains 0 traced glyphs. Displaying loopless Thai reference preview until Wave 2 populates satellite-verified paths.',
    },
    gallery: {
      eyebrow: '01 · PILOT DESTINATIONS',
      title: 'Nine coordinates of Thailand',
      subtitle:
        'Every word is assembled live from real OpenStreetMap roads, rivers, and khlongs across Thailand — click any specimen to inspect and remix in the Studio.',
      loadInStudio: 'Open in Studio',
      points: 'pts',
      glyphs: 'glyphs',
    },
    atlas: {
      eyebrow: '02 · SPECIMEN ATLAS',
      title: 'Satellite-traced Thai glyphs',
      subtitle:
        'Filter by geographic region or script category. Toggle the loopless reference skeleton to audit every glyph against its real-world geometry.',
      allRegions: 'All Regions',
      allCategories: 'All Glyphs',
      consonants: 'Consonants',
      vowelsMarks: 'Vowels & Marks',
      showReference: 'Reference Skeleton',
      satelliteProof: 'Satellite Proof',
      variant: 'Variant',
      emptyState: 'Glyph catalog is being generated. Traced specimens will appear here automatically.',
      north: 'North',
      isan: 'Isan',
      central: 'Central',
      south: 'South',
    },
    system: {
      eyebrow: '03 · DESIGN SYSTEM & METHODOLOGY',
      title: 'Cartography translated into letterforms',
      subtitle:
        'Strict 1:1 Web Mercator (EPSG:3857) projection without non-uniform distortion or mirroring. Every stroke retains the exact curvature of Thailand.',
      layersTitle: 'Geographic Layer System',
      anatomyTitle: 'Bilingual Interlacing Anatomy',
      palettesTitle: 'Thailand Geographic Palettes',
      palettesHint: 'Click any token to apply to the live Studio, or copy its HEX values.',
      apply: 'Applied',
      copied: 'Copied',
      typeScaleTitle: 'Typography Scale',
      methodologyTitle: 'Strict 1:1 Satellite-Fidelity Standard',
      methodologyBody:
        'Each glyph variant is selected by sliding along real OpenStreetMap road, river, and khlong centerlines across 13 Thai province/city hubs — zero coastlines, zero stretching, zero mirroring.',
      northDesc: 'Highland switchbacks across Chiang Mai, Pai & Nan plus the Ping and Nan rivers.',
      isanDesc: 'Mekong, Chi & Mun river bends paired with Khorat Plateau highways.',
      centralDesc: 'Chao Phraya, Tha Chin & Mae Klong rivers and dense khlong canals.',
      southDesc: 'Phuket mountain roads, U-Taphao & Pak Phanang rivers, and southern transit routes.',
      layer1Title: 'Layer 01 · Thai GPS Movement',
      layer1Body: 'Loopless Thai skeleton traced 1:1 from satellite-verified geographic segments.',
      layer2Title: 'Layer 02 · Geometric English',
      layer2Body: 'Space Grotesk uppercase interlaced across the Thai movement rhythm.',
      layer3Title: 'Layer 03 · DMS Telemetry Ledger',
      layer3Body: 'Martian Mono metadata anchoring every glyph to latitude, longitude, and span.',
    },
    license: {
      title: 'PAI TYPE (ไป) — V1 License',
      badge: 'FREE PERSONAL & NON-COMMERCIAL',
      body: 'All Rights Reserved — Free for Personal & Non-Commercial Social Use. Commercial, Print, and Brand Licensing available on request.',
      svgNote: 'Clean editable SVG vector masters are reserved for licensed commercial partners. Export high-resolution PNG compositions (up to 2160×2160) free for personal & social sharing.',
      commercialTitle: 'Commercial, Print & Brand Licensing',
      commercialBody:
        'Custom destination commissions, print editions, wayfinding systems, and full vector SVG/OTF font files are licensed directly by request.',
      attributionTitle: 'Geographic Data & Satellite Attribution',
      close: 'Close',
      continuePng: 'Export Free HD PNG',
    },
    footer: {
      tagline: 'Thailand Movement Type Design System — traced 1:1 from real landscapes.',
      rights: 'All Rights Reserved — Free for Personal & Non-Commercial Social Use.',
    },
  },
  th: {
    nav: {
      studio: 'สตูดิโอ',
      destinations: 'ปลายทาง',
      atlas: 'แอตลาส',
      system: 'ระบบ',
      license: 'ลิขสิทธิ์',
    },
    dock: {
      word: 'คำ',
      preset: 'คำตัวอย่าง',
      thaiPlaceholder: 'พิมพ์ภาษาไทย…',
      englishPlaceholder: 'ENGLISH',
      shuffle: 'สุ่มสายทาง',
      geometry: 'เรขาคณิต',
      stroke: 'เส้น',
      flow: 'ความลื่น',
      turbulence: 'ความสั่น',
      current: 'กระแส',
      region: 'ภูมิภาค',
      source: 'แหล่งข้อมูล',
      regionsTab: 'ภูมิภาค',
      provincesTab: 'จังหวัดและเมือง',
      allWays: 'ทุกเส้นทาง',
      roadsOnly: 'ถนน',
      waterOnly: 'แม่น้ำและคลอง',
      allShort: 'ทั้งหมด',
      northShort: 'เหนือ',
      centralShort: 'กลาง',
      southShort: 'ใต้',
      color: 'สี',
      route: 'เส้นทาง',
      terrain: 'ภูมิประเทศ',
      colorsTab: 'สี',
      photosTab: 'ภาพถ่าย',
      uploadPhoto: 'อัปโหลดภาพ',
      photoDim: 'ความมืด',
      clearPhoto: 'ล้าง',
      title: 'ชื่อเรื่อง',
      titleAuto: 'อัตโนมัติ',
      titleSize: 'ขนาด',
      titleY: 'แกน Y',
      reset: 'รีเซ็ต',
      layer: 'เลเยอร์',
      satellite: 'ดาวเทียม',
      export: 'ส่งออก',
      save: 'บันทึก',
      svgLocked: 'SVG 🔒',
    },
    presetCategories: {
      cities: 'เมือง',
      verbs: 'กริยา',
      regions: 'ภูมิภาค',
      landmarks: 'แลนด์มาร์ก',
    },
    layerModes: {
      interlaced: 'สานสลับ',
      overlay: 'ซ้อนทับ',
      stacked: 'แยกชั้น',
      thai: 'ไทย',
    },
    studio: {
      hoverHint: 'ชี้ตัวอักษรเพื่อดูพิกัด GPS · คลิกเพื่อสลับเส้นทางภูมิภาค',
      clickCycleHint: 'คลิกเพื่อสลับเส้นทาง',
      satelliteProofTitle: 'พิสูจน์ดาวเทียม 1:1',
      trueNorth: 'ทิศเหนือจริง',
      glyphOrientation: 'แกนตัวอักษร',
      skeletonOverlay: 'โครงอ้างอิง',
      openOsm: 'OpenStreetMap',
      matchScore: 'ความแม่นยำ',
      length: 'ระยะทาง',
      dragHint: 'ลากแถบด้านบนเพื่อย้าย · ดับเบิลคลิกเพื่อรีเซ็ต',
      copyCoords: 'คัดลอก',
      copiedCoords: 'คัดลอกแล้ว',
      nextRoute: 'เปลี่ยนเส้นทาง',
      aboutWay: 'ข้อมูลสถานที่',
      regionNote: 'ภูมิภาคและการเดินทาง',
      nearbyWiki: 'สถานที่ใกล้เคียง',
      openWiki: 'วิกิพีเดีย',
      openMaps: 'กูเกิลแมปส์',
      loadingWiki: 'กำลังโหลดข้อมูลวิกิพีเดีย…',
      wayTypes: {
        road: 'ถนน',
        river: 'แม่น้ำ',
        khlong: 'คลอง',
      },
      catalogPendingTitle: 'รอข้อมูลแผนที่อักขระ OSM',
      catalogPendingBody:
        'src/data/glyphs.json ยังไม่มีข้อมูลเส้นทางที่สกัดแล้ว แสดงตัวอักษรไทยไร้หัวอ้างอิงชั่วคราว',
    },
    gallery: {
      eyebrow: '01 · ปลายทางนำร่อง',
      title: 'เก้าพิกัดแห่งประเทศไทย',
      subtitle: 'ทุกคำประกอบสดจากถนน แม่น้ำ คลอง และชายฝั่งจริงจาก OpenStreetMap คลิกเพื่อเปิดทดลองในสตูดิโอ',
      loadInStudio: 'เปิดในสตูดิโอ',
      points: 'จุด',
      glyphs: 'ตัวอักษร',
    },
    atlas: {
      eyebrow: '02 · แอตลาสอักขระ',
      title: 'อักขระไทยจากพิกัดดาวเทียม',
      subtitle: 'กรองตามภูมิภาคหรือหมวดอักขระ เปิดโครงอ้างอิงไร้หัวเพื่อตรวจสอบความตรงกับภูมิประเทศจริง',
      allRegions: 'ทุกภูมิภาค',
      allCategories: 'ทั้งหมด',
      consonants: 'พยัญชนะ',
      vowelsMarks: 'สระและวรรณยุกต์',
      showReference: 'โครงอ้างอิง',
      satelliteProof: 'พิสูจน์ดาวเทียม',
      variant: 'สายทาง',
      emptyState: 'กำลังสร้างข้อมูลอักขระ ข้อมูลจะปรากฏโดยอัตโนมัติ',
      north: 'เหนือ',
      isan: 'อีสาน',
      central: 'กลาง',
      south: 'ใต้',
    },
    system: {
      eyebrow: '03 · ระบบการออกแบบและวิธีการ',
      title: 'แผนที่ที่แปลเป็นรูปอักขระ',
      subtitle: 'ใช้การฉายแผนที่ EPSG:3857 แบบ 1:1 ไม่บิดเบือน ไม่กลับด้าน คงเส้นโค้งจริงของประเทศไทย',
      layersTitle: 'ระบบ 3 ชั้นภูมิประเทศ',
      anatomyTitle: 'โครงสร้างการสานอักษรสองภาษา',
      palettesTitle: 'ชุดสีภูมิประเทศประเทศไทย',
      palettesHint: 'คลิกเพื่อนำไปใช้ในสตูดิโอ หรือคัดลอกรหัส HEX',
      apply: 'ใช้งานแล้ว',
      copied: 'คัดลอกแล้ว',
      typeScaleTitle: 'ลำดับขนาดอักษร',
      methodologyTitle: 'มาตรฐานความแม่นยำดาวเทียม 1:1',
      methodologyBody:
        'ทุกรูปแบบอักขระถูกสกัดจากเส้นกึ่งกลางถนน แม่น้ำ คลอง และชายฝั่งจริงจาก OpenStreetMap หมุนและย่อขยายอย่างสม่ำเสมอในระบบ EPSG:3857',
      northDesc: 'โค้งเขาสูงในเชียงใหม่ ปาย และน่าน พร้อมแม่น้ำปิงและแม่น้ำน่าน',
      isanDesc: 'คุ้งแม่น้ำโขง ชี และมูล รวมถึงทางหลวงภาคอีสาน',
      centralDesc: 'แม่น้ำเจ้าพระยา ท่าจีน แม่กลอง และโครงข่ายคลอง',
      southDesc: 'ถนนภูเขาภูเก็ต คลองอู่ตะเภา แม่น้ำปากพนัง และทางหลวงภาคใต้',
      layer1Title: 'ชั้น 01 · เส้นทาง GPS ภาษาไทย',
      layer1Body: 'อักษรไทยไร้หัวที่ถอดจากเส้นทางจริง 1:1',
      layer2Title: 'ชั้น 02 · ภาษาอังกฤษเรขาคณิต',
      layer2Body: 'Space Grotesk พิมพ์ใหญ่ที่สานรับจังหวะการเคลื่อนที่ของอักษรไทย',
      layer3Title: 'ชั้น 03 · ตารางพิกัด DMS',
      layer3Body: 'ข้อมูล Martian Mono ระบุละติจูด ลองจิจูด และระยะทางของแต่ละอักขระ',
    },
    license: {
      title: 'PAI TYPE (ไป) — สัญญาอนุญาต V1',
      badge: 'ฟรีสำหรับใช้งานส่วนตัวและไม่เชิงพาณิชย์',
      body: 'All Rights Reserved — Free for Personal & Non-Commercial Social Use. Commercial, Print, and Brand Licensing available on request.',
      svgNote: 'ไฟล์เวกเตอร์ SVG สงวนไว้สำหรับการใช้งานเชิงพาณิชย์ที่ได้รับอนุญาต ส่งออก PNG ความละเอียดสูงได้ฟรีสำหรับการใช้งานส่วนตัว',
      commercialTitle: 'การใช้งานเชิงพาณิชย์ สิ่งพิมพ์ และแบรนด์',
      commercialBody: 'ติดต่อขอรับสิทธิ์สำหรับงานสั่งทำพิเศษ สิ่งพิมพ์ ป้ายนำทาง และไฟล์ฟอนต์เต็มรูปแบบ',
      attributionTitle: 'การอ้างอิงข้อมูลแผนที่และภาพดาวเทียม',
      close: 'ปิด',
      continuePng: 'ส่งออก PNG ฟรี',
    },
    footer: {
      tagline: 'ระบบออกแบบตัวอักษรแห่งการเคลื่อนที่ของประเทศไทย — ถอดแบบ 1:1 จากภูมิประเทศจริง',
      rights: 'All Rights Reserved — Free for Personal & Non-Commercial Social Use.',
    },
  },
};
