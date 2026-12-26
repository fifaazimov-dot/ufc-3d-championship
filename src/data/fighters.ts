export type FighterId =
  | 'jon_jones'
  | 'islam_makhachev'
  | 'alex_pereira'
  | 'khabib_nurmagomedov'
  | 'ilia_topuria'
  | 'shavkat_rakhmonov'
  | 'khamzat_chimaev'
  | 'max_holloway'
  | 'conor_mcgregor'
  | 'sean_omalley'
  | 'charles_oliveira';

export type StanceType = 'orthodox' | 'southpaw' | 'switch';
export type HairStyle =
  | 'bald'
  | 'short_dagestani'
  | 'buzz'
  | 'papakha'
  | 'styled_fade'
  | 'fringe'
  | 'short_taper'
  | 'ginger_fade'
  | 'rainbow_braids'
  | 'blonde_crop';

export type BeardStyle =
  | 'full_short'
  | 'dagestani_chinstrap'
  | 'clean'
  | 'heavy_chechen'
  | 'goatee'
  | 'notorious_ginger'
  | 'mustache_goatee'
  | 'stubble_trim';

export type TattooTheme =
  | 'jones'
  | 'none'
  | 'pereira'
  | 'topuria'
  | 'holloway'
  | 'mcgregor'
  | 'omalley'
  | 'oliveira';

export type AIProfile = 'grappler' | 'striker' | 'balanced' | 'volume' | 'pressure';

export interface FighterBio {
  heightCm: number;
  weightKg: number;
  age: number;
  totalFights: number;
  reachCm: number;
}

export interface FighterAppearance {
  skinTone: string;
  skinShadow: string;
  hairColor: string;
  beardColor: string;
  eyeColor: string;
  browStyle: 'fierce' | 'straight_thick' | 'arched' | 'sharp';
  hairStyle: HairStyle;
  beardStyle: BeardStyle;
  tattooTheme: TattooTheme;
  shortsColor: string;
  shortsTrim: string;
  shortsText: string;
  rashguardPrimary: string;
  rashguardSecondary: string;
  heightScale: number;
  muscleScale: number;
  shoulderWidth: number;
  hasCauliflowerEar?: boolean;
  hasLipScar?: boolean;
  hasPapakha?: boolean;
}

export interface FighterData {
  id: FighterId;
  rank: number;
  name: string;
  chantWord: string;
  nickname: string;
  rating: number;
  boostedFrom?: number;
  countryCode: string;
  countryNameUz: string;
  countryNameEn: string;
  weightClass: string;
  record: string;
  badge: string;
  accentColor: string;
  glowColor: string;
  stance: StanceType;
  aiProfile: AIProfile;
  bio: FighterBio;
  stats: {
    striking: number;
    grappling: number;
    stamina: number;
    health: number;
  };
  signatureMove: {
    nameEn: string;
    nameUz: string;
    descUz: string;
    type: 'strike' | 'kick' | 'grappleslam' | 'combo';
    damage: number;
  };
  appearance: FighterAppearance;
}

export const FIGHTERS: FighterData[] = [
  {
    id: 'jon_jones',
    rank: 1,
    name: 'JON JONES',
    chantWord: 'JONES',
    nickname: '"BONES"',
    rating: 99,
    countryCode: 'US',
    countryNameUz: 'AQSH',
    countryNameEn: 'USA',
    weightClass: 'HEAVYWEIGHT',
    record: '28-1-0 (1 NC)',
    badge: 'GOAT • CHAMPION',
    accentColor: '#dc2626',
    glowColor: 'rgba(220, 38, 38, 0.5)',
    stance: 'orthodox',
    aiProfile: 'balanced',
    bio: { heightCm: 193, weightKg: 112, age: 39, totalFights: 30, reachCm: 215 },
    stats: { striking: 97, grappling: 99, stamina: 96, health: 98 },
    signatureMove: {
      nameEn: 'Bones Spinning Hellbow',
      nameUz: 'Aylanma Tirsak + Tizza Zarbasi',
      descUz: 'Jon Jonesning afsonaviy aylanma tirsak va uzoq masofali zarba kombinatsiyasi',
      type: 'combo',
      damage: 54,
    },
    appearance: {
      skinTone: '#5e3a27',
      skinShadow: '#3d2214',
      hairColor: '#151210',
      beardColor: '#161412',
      eyeColor: '#22150e',
      browStyle: 'fierce',
      hairStyle: 'bald',
      beardStyle: 'full_short',
      tattooTheme: 'jones',
      shortsColor: '#121318',
      shortsTrim: '#e5b842',
      shortsText: 'JONES',
      rashguardPrimary: '#141418',
      rashguardSecondary: '#dc2626',
      heightScale: 1.08,
      muscleScale: 1.1,
      shoulderWidth: 1.08,
    },
  },
  {
    id: 'islam_makhachev',
    rank: 2,
    name: 'ISLAM MAKHACHEV',
    chantWord: 'ISLAM',
    nickname: 'LIGHTWEIGHT CHAMPION',
    rating: 98,
    countryCode: 'RU',
    countryNameUz: 'Rossiya',
    countryNameEn: 'Russia',
    weightClass: 'LIGHTWEIGHT',
    record: '26-1-0',
    badge: 'P4P #1 • CHAMPION',
    accentColor: '#d4af37',
    glowColor: 'rgba(212, 175, 55, 0.5)',
    stance: 'southpaw',
    aiProfile: 'grappler',
    bio: { heightCm: 178, weightKg: 70, age: 35, totalFights: 27, reachCm: 179 },
    stats: { striking: 94, grappling: 99, stamina: 98, health: 97 },
    signatureMove: {
      nameEn: "Sambo Hip Toss & D'Arce",
      nameUz: 'Sambo Tashlash va Bo‘g‘ish Usuli',
      descUz: "Raqibni yerga yiqitib, kuchli bo'g'ish (submission) bosimi",
      type: 'grappleslam',
      damage: 52,
    },
    appearance: {
      skinTone: '#cfa081',
      skinShadow: '#a37155',
      hairColor: '#1d1815',
      beardColor: '#191411',
      eyeColor: '#2a1c13',
      browStyle: 'straight_thick',
      hairStyle: 'short_dagestani',
      beardStyle: 'dagestani_chinstrap',
      tattooTheme: 'none',
      shortsColor: '#16171c',
      shortsTrim: '#d4af37',
      shortsText: 'MAKHACHEV',
      rashguardPrimary: '#16181f',
      rashguardSecondary: '#d4af37',
      heightScale: 0.99,
      muscleScale: 1.0,
      shoulderWidth: 1.01,
      hasCauliflowerEar: true,
    },
  },
  {
    id: 'alex_pereira',
    rank: 3,
    name: 'ALEX PEREIRA',
    chantWord: 'POATAN',
    nickname: '"POATAN"',
    rating: 97,
    countryCode: 'BR',
    countryNameUz: 'Braziliya',
    countryNameEn: 'Brazil',
    weightClass: 'LIGHT HEAVYWEIGHT',
    record: '12-2-0',
    badge: 'CHAMPION • KO ARTIST',
    accentColor: '#16a34a',
    glowColor: 'rgba(22, 163, 74, 0.5)',
    stance: 'orthodox',
    aiProfile: 'striker',
    bio: { heightCm: 193, weightKg: 93, age: 39, totalFights: 14, reachCm: 201 },
    stats: { striking: 99, grappling: 88, stamina: 95, health: 96 },
    signatureMove: {
      nameEn: 'CHAMA! Left Hook',
      nameUz: 'CHAMA! Qotil Chap Xuk Zarbasi',
      descUz: 'Poatanning bir zarbada nokaut qiluvchi chap xuk va boldir tepkisi',
      type: 'strike',
      damage: 58,
    },
    appearance: {
      skinTone: '#bd8761',
      skinShadow: '#8d5d3d',
      hairColor: '#221f1d',
      beardColor: '#221f1d',
      eyeColor: '#261810',
      browStyle: 'fierce',
      hairStyle: 'buzz',
      beardStyle: 'clean',
      tattooTheme: 'pereira',
      shortsColor: '#c9a227',
      shortsTrim: '#141414',
      shortsText: 'POATAN',
      rashguardPrimary: '#166534',
      rashguardSecondary: '#facc15',
      heightScale: 1.07,
      muscleScale: 1.06,
      shoulderWidth: 1.06,
    },
  },
  {
    id: 'khabib_nurmagomedov',
    rank: 4,
    name: 'KHABIB NURMAGOMEDOV',
    chantWord: 'KHABIB',
    nickname: '"THE EAGLE"',
    rating: 99,
    countryCode: 'RU',
    countryNameUz: 'Rossiya',
    countryNameEn: 'Russia',
    weightClass: 'LIGHTWEIGHT LEGEND',
    record: '29-0-0',
    badge: 'UNDEFEATED LEGEND',
    accentColor: '#eab308',
    glowColor: 'rgba(234, 179, 8, 0.52)',
    stance: 'orthodox',
    aiProfile: 'grappler',
    bio: { heightCm: 178, weightKg: 70, age: 38, totalFights: 29, reachCm: 178 },
    stats: { striking: 90, grappling: 100, stamina: 100, health: 98 },
    signatureMove: {
      nameEn: 'Eagle Flying Smash',
      nameUz: 'Burgut Sakrashi va Parter Bosimi',
      descUz: 'Afsonaviy uchib tushadigan zarba va parterda to‘liq nazorat',
      type: 'grappleslam',
      damage: 55,
    },
    appearance: {
      skinTone: '#cb9a79',
      skinShadow: '#9e6f51',
      hairColor: '#1d1815',
      beardColor: '#191411',
      eyeColor: '#271a12',
      browStyle: 'straight_thick',
      hairStyle: 'papakha',
      beardStyle: 'dagestani_chinstrap',
      tattooTheme: 'none',
      shortsColor: '#17171a',
      shortsTrim: '#e5e7eb',
      shortsText: 'KHABIB',
      rashguardPrimary: '#18181b',
      rashguardSecondary: '#eab308',
      heightScale: 0.99,
      muscleScale: 1.03,
      shoulderWidth: 1.02,
      hasCauliflowerEar: true,
      hasPapakha: true,
    },
  },
  {
    id: 'ilia_topuria',
    rank: 5,
    name: 'ILIA TOPURIA',
    chantWord: 'TOPURIA',
    nickname: '"EL MATADOR"',
    rating: 96,
    countryCode: 'ES',
    countryNameUz: 'Ispaniya',
    countryNameEn: 'Spain',
    weightClass: 'FEATHERWEIGHT',
    record: '16-0-0',
    badge: 'CHAMPION • UNDEFEATED',
    accentColor: '#2563eb',
    glowColor: 'rgba(37, 99, 235, 0.5)',
    stance: 'orthodox',
    aiProfile: 'striker',
    bio: { heightCm: 170, weightKg: 66, age: 29, totalFights: 16, reachCm: 175 },
    stats: { striking: 97, grappling: 93, stamina: 95, health: 96 },
    signatureMove: {
      nameEn: 'El Matador Boxing Blitz',
      nameUz: 'El Matador Tezkor Boks Seriyasi',
      descUz: 'Korpus va jag‘ga beriladigan chaqmoqdek tez boks seriyasi',
      type: 'combo',
      damage: 53,
    },
    appearance: {
      skinTone: '#cf9b7a',
      skinShadow: '#a06e50',
      hairColor: '#191614',
      beardColor: '#1a1715',
      eyeColor: '#2c1d13',
      browStyle: 'sharp',
      hairStyle: 'styled_fade',
      beardStyle: 'full_short',
      tattooTheme: 'topuria',
      shortsColor: '#d4a11e',
      shortsTrim: '#141414',
      shortsText: 'TOPURIA',
      rashguardPrimary: '#991b1b',
      rashguardSecondary: '#facc15',
      heightScale: 0.94,
      muscleScale: 0.97,
      shoulderWidth: 0.99,
    },
  },
  {
    id: 'shavkat_rakhmonov',
    rank: 6,
    name: 'SHAVKAT RAKHMONOV',
    chantWord: 'SHAVKAT',
    nickname: '"NOMAD"',
    rating: 96,
    countryCode: 'KZ',
    countryNameUz: 'Qozog‘iston',
    countryNameEn: 'Kazakhstan',
    weightClass: 'WELTERWEIGHT',
    record: '18-0-0',
    badge: 'UNDEFEATED FINISHER',
    accentColor: '#ef4444',
    glowColor: 'rgba(239, 68, 68, 0.5)',
    stance: 'orthodox',
    aiProfile: 'pressure',
    bio: { heightCm: 185, weightKg: 77, age: 32, totalFights: 18, reachCm: 196 },
    stats: { striking: 94, grappling: 96, stamina: 96, health: 95 },
    signatureMove: {
      nameEn: 'Nomad Spinning Kick',
      nameUz: 'Ko‘chmanchi Aylanma Tepkisi',
      descUz: 'Uzoqdan kuchli aylanma tepki va bo‘g‘ishga o‘tish',
      type: 'kick',
      damage: 53,
    },
    appearance: {
      skinTone: '#d3a581',
      skinShadow: '#a87856',
      hairColor: '#191614',
      beardColor: '#191614',
      eyeColor: '#1e1510',
      browStyle: 'sharp',
      hairStyle: 'fringe',
      beardStyle: 'clean',
      tattooTheme: 'none',
      shortsColor: '#1a2744',
      shortsTrim: '#38bdf8',
      shortsText: 'NOMAD',
      rashguardPrimary: '#0284c7',
      rashguardSecondary: '#facc15',
      heightScale: 1.03,
      muscleScale: 0.96,
      shoulderWidth: 0.99,
    },
  },
  {
    id: 'khamzat_chimaev',
    rank: 7,
    name: 'KHAMZAT CHIMAEV',
    chantWord: 'KHAMZAT',
    nickname: '"BORZ"',
    rating: 95,
    countryCode: 'CE',
    countryNameUz: 'Checheniston',
    countryNameEn: 'Chechnya',
    weightClass: 'MIDDLEWEIGHT',
    record: '14-0-0',
    badge: 'UNDEFEATED BEAST',
    accentColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    stance: 'orthodox',
    aiProfile: 'pressure',
    bio: { heightCm: 188, weightKg: 84, age: 32, totalFights: 14, reachCm: 191 },
    stats: { striking: 93, grappling: 98, stamina: 94, health: 94 },
    signatureMove: {
      nameEn: 'Borz Slam & Smash',
      nameUz: 'Bo‘ri Shiddatli Takedown Zarbasi',
      descUz: 'Birinchi soniyadan raqibni ko‘tarib yerga urish va bosim',
      type: 'grappleslam',
      damage: 54,
    },
    appearance: {
      skinTone: '#cda07e',
      skinShadow: '#9e7253',
      hairColor: '#231e1b',
      beardColor: '#14110f',
      eyeColor: '#281911',
      browStyle: 'fierce',
      hairStyle: 'buzz',
      beardStyle: 'heavy_chechen',
      tattooTheme: 'none',
      shortsColor: '#16161a',
      shortsTrim: '#d4af37',
      shortsText: 'BORZ',
      rashguardPrimary: '#14532d',
      rashguardSecondary: '#e5e7eb',
      heightScale: 1.04,
      muscleScale: 1.02,
      shoulderWidth: 1.04,
      hasLipScar: true,
      hasCauliflowerEar: true,
    },
  },
  {
    id: 'max_holloway',
    rank: 8,
    name: 'MAX HOLLOWAY',
    chantWord: 'HOLLOWAY',
    nickname: '"BLESSED"',
    rating: 95,
    countryCode: 'HI',
    countryNameUz: 'Gavayi',
    countryNameEn: 'Hawaii',
    weightClass: 'FEATHERWEIGHT / BMF',
    record: '26-7-0',
    badge: 'BMF CHAMPION',
    accentColor: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.5)',
    stance: 'orthodox',
    aiProfile: 'volume',
    bio: { heightCm: 180, weightKg: 66, age: 35, totalFights: 33, reachCm: 175 },
    stats: { striking: 98, grappling: 88, stamina: 99, health: 98 },
    signatureMove: {
      nameEn: 'BMF 5-Strike Flurry',
      nameUz: 'BMF Markazda Zarba Bo‘roni',
      descUz: 'Max Hollowayning mashhur oxirgi soniya to‘xtovsiz boks bo‘roni',
      type: 'combo',
      damage: 53,
    },
    appearance: {
      skinTone: '#b9825d',
      skinShadow: '#8c5a3a',
      hairColor: '#181513',
      beardColor: '#181513',
      eyeColor: '#251912',
      browStyle: 'sharp',
      hairStyle: 'short_taper',
      beardStyle: 'goatee',
      tattooTheme: 'holloway',
      shortsColor: '#4b5563',
      shortsTrim: '#dc2626',
      shortsText: 'BLESSED',
      rashguardPrimary: '#374151',
      rashguardSecondary: '#ef4444',
      heightScale: 1.0,
      muscleScale: 0.92,
      shoulderWidth: 0.97,
    },
  },
  {
    id: 'conor_mcgregor',
    rank: 9,
    name: 'CONOR MCGREGOR',
    chantWord: 'CONOR',
    nickname: '"THE NOTORIOUS"',
    rating: 98,
    boostedFrom: 93,
    countryCode: 'IE',
    countryNameUz: 'Irlandiya',
    countryNameEn: 'Ireland',
    weightClass: 'LIGHTWEIGHT / FEATHERWEIGHT',
    record: '22-6-0',
    badge: 'DOUBLE CHAMP LEGEND',
    accentColor: '#10b981',
    glowColor: 'rgba(16, 185, 129, 0.55)',
    stance: 'southpaw',
    aiProfile: 'striker',
    bio: { heightCm: 175, weightKg: 70, age: 38, totalFights: 28, reachCm: 188 },
    stats: { striking: 99, grappling: 91, stamina: 96, health: 96 },
    signatureMove: {
      nameEn: 'Notorious Celtic Left Cross',
      nameUz: 'Afsonaviy Chap Qo‘l Nokaut Zarbasi',
      descUz: '98 Reytingli Konor Makgregorning aniq va halokatli chap kross zarbasi!',
      type: 'strike',
      damage: 58,
    },
    appearance: {
      skinTone: '#e2b59a',
      skinShadow: '#bc8c71',
      hairColor: '#8d4c26',
      beardColor: '#9c4e22',
      eyeColor: '#2d6ec8',
      browStyle: 'arched',
      hairStyle: 'ginger_fade',
      beardStyle: 'notorious_ginger',
      tattooTheme: 'mcgregor',
      shortsColor: '#136b3b',
      shortsTrim: '#eab308',
      shortsText: 'MCGREGOR',
      rashguardPrimary: '#14532d',
      rashguardSecondary: '#eab308',
      heightScale: 0.97,
      muscleScale: 0.99,
      shoulderWidth: 1.04,
    },
  },
  {
    id: 'sean_omalley',
    rank: 10,
    name: "SEAN O'MALLEY",
    chantWord: 'SUGAR',
    nickname: '"SUGAR"',
    rating: 94,
    countryCode: 'US',
    countryNameUz: 'AQSH',
    countryNameEn: 'USA',
    weightClass: 'BANTAMWEIGHT',
    record: '18-2-0',
    badge: 'STRIKING MASTER',
    accentColor: '#a855f7',
    glowColor: 'rgba(168, 85, 247, 0.5)',
    stance: 'switch',
    aiProfile: 'striker',
    bio: { heightCm: 180, weightKg: 61, age: 32, totalFights: 21, reachCm: 183 },
    stats: { striking: 98, grappling: 86, stamina: 95, health: 93 },
    signatureMove: {
      nameEn: 'Sugar Sniper Straight',
      nameUz: 'Suga Snayper Zarba va Tepki',
      descUz: 'Uzoq masofadan chaqmoqdek tez snayper zarba va aylanma tepki',
      type: 'strike',
      damage: 52,
    },
    appearance: {
      skinTone: '#e2b89f',
      skinShadow: '#bc9077',
      hairColor: '#ec4899',
      beardColor: '#5a4332',
      eyeColor: '#4e5d3a',
      browStyle: 'arched',
      hairStyle: 'rainbow_braids',
      beardStyle: 'mustache_goatee',
      tattooTheme: 'omalley',
      shortsColor: '#7f1d1d',
      shortsTrim: '#ec4899',
      shortsText: 'SUGAR',
      rashguardPrimary: '#581c87',
      rashguardSecondary: '#ec4899',
      heightScale: 1.0,
      muscleScale: 0.85,
      shoulderWidth: 0.93,
    },
  },
  {
    id: 'charles_oliveira',
    rank: 11,
    name: 'CHARLES OLIVEIRA',
    chantWord: 'OLIVEIRA',
    nickname: '"DO BRONX"',
    rating: 97,
    countryCode: 'BR',
    countryNameUz: 'Braziliya',
    countryNameEn: 'Brazil',
    weightClass: 'LIGHTWEIGHT',
    record: '34-10-0 (1 NC)',
    badge: 'SUBMISSION KING • CHAMP',
    accentColor: '#eab308',
    glowColor: 'rgba(234, 179, 8, 0.55)',
    stance: 'orthodox',
    aiProfile: 'balanced',
    bio: { heightCm: 178, weightKg: 70, age: 37, totalFights: 45, reachCm: 188 },
    stats: { striking: 95, grappling: 99, stamina: 96, health: 95 },
    signatureMove: {
      nameEn: 'Do Bronx Knee & Triangle',
      nameUz: 'Do Bronx Tizza + Bo‘g‘ish Usuli',
      descUz: 'Charles Oliveiraning halokatli Tailand tizza zarbasi va rekord darajadagi bo‘g‘ish usuli!',
      type: 'grappleslam',
      damage: 56,
    },
    appearance: {
      skinTone: '#c38f68',
      skinShadow: '#936442',
      hairColor: '#f3d86b',
      beardColor: '#261f1a',
      eyeColor: '#4a7a96',
      browStyle: 'sharp',
      hairStyle: 'blonde_crop',
      beardStyle: 'stubble_trim',
      tattooTheme: 'oliveira',
      shortsColor: '#ca9a17',
      shortsTrim: '#15803d',
      shortsText: 'DO BRONX',
      rashguardPrimary: '#15803d',
      rashguardSecondary: '#facc15',
      heightScale: 0.99,
      muscleScale: 0.98,
      shoulderWidth: 1.0,
    },
  },
];

export function getFighterById(id: FighterId): FighterData {
  return FIGHTERS.find((f) => f.id === id) ?? FIGHTERS[0];
}
