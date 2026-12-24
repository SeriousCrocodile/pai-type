export interface TerrainPhoto {
  id: string;
  name: string;
  region: 'North' | 'Isan' | 'Central' | 'South';
  url: string;
  credit: string;
  license: string;
  sourceUrl: string;
  defaultDim: number;
}

const photoUrl = (id: string) => `${import.meta.env.BASE_URL}photos/${id}.jpg`;

export const TERRAIN_PHOTOS: TerrainPhoto[] = [
  {
    id: 'pai',
    name: 'Pai',
    region: 'North',
    url: photoUrl('pai'),
    credit: 'WizardofWisdom',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Mae_Hong_Son_%E2%80%93_Low-Hanging_Clouds_After_Rain.jpg',
    defaultDim: 32,
  },
  {
    id: 'chiang-mai',
    name: 'Chiang Mai',
    region: 'North',
    url: photoUrl('chiang-mai'),
    credit: 'Vyacheslav Argenberg',
    license: 'CC BY 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Doi_Inthanon,_View_of_the_mountains,_Thailand.jpg',
    defaultDim: 34,
  },
  {
    id: 'nan',
    name: 'Nan',
    region: 'North',
    url: photoUrl('nan'),
    credit: 'BerryJ',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Morning_at_Tham_Sakoen.jpg',
    defaultDim: 30,
  },
  {
    id: 'bangkok',
    name: 'Bangkok',
    region: 'Central',
    url: photoUrl('bangkok'),
    credit: 'Fernando Garcia',
    license: 'CC BY 3.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Wat_Arun_Temple_Of_Dawn_(121412175).jpeg',
    defaultDim: 36,
  },
  {
    id: 'mekong',
    name: 'Mekong',
    region: 'Isan',
    url: photoUrl('mekong'),
    credit: 'Iamnexstep',
    license: 'CC BY-SA 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:The_Living_Stone_of_Isan.jpg',
    defaultDim: 30,
  },
  {
    id: 'samut-sakhon',
    name: 'Samut Sakhon',
    region: 'Central',
    url: photoUrl('samut-sakhon'),
    credit: 'Tigeroma',
    license: 'CC BY-SA 4.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Fishing_hut_in_the_delta_of_Mae_Klong_River_in_Thailand_P2131441.jpg',
    defaultDim: 32,
  },
  {
    id: 'phuket',
    name: 'Phuket',
    region: 'South',
    url: photoUrl('phuket'),
    credit: 'Sharon Hahn Darlin',
    license: 'CC BY 2.0',
    sourceUrl:
      'https://commons.wikimedia.org/wiki/File:Phuket,_Thailand_December_2021_-_Landscape.jpg',
    defaultDim: 34,
  },
  {
    id: 'krabi',
    name: 'Krabi',
    region: 'South',
    url: photoUrl('krabi'),
    credit: 'Vyacheslav Argenberg',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Phang_Nga_Bay,_River,_Thailand.jpg',
    defaultDim: 30,
  },
  {
    id: 'songkhla',
    name: 'Songkhla',
    region: 'South',
    url: photoUrl('songkhla'),
    credit: 'Vyacheslav Argenberg',
    license: 'CC BY 4.0',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Thale_Noi_(lake),_Phatthalung,_Thailand.jpg',
    defaultDim: 32,
  },
];
