export type MoveCategory = 'punch' | 'kick' | 'elbow_knee' | 'grapple' | 'defense_special';
export type HitZone = 'head' | 'body' | 'legs' | 'takedown' | 'submission' | 'counter';

export interface MoveDefinition {
  key: string;
  id: string;
  nameEn: string;
  nameUz: string;
  category: MoveCategory;
  zone: HitZone;
  damage: number;
  staminaCost: number;
  staminaDrain: number;
  range: number;
  windupMs: number;
  activeMs: number;
  recoveryMs: number;
  knockback: number;
  breaksGuard?: boolean;
  evadeFrames?: boolean;
  isTakedown?: boolean;
  isSubmission?: boolean;
  isMultiHit?: number;
  adrenalineGain: number;
  animType:
    | 'jab'
    | 'cross'
    | 'left_hook'
    | 'elbow'
    | 'calf_kick'
    | 'head_kick'
    | 'double_leg'
    | 'guillotine'
    | 'signature';
}

export const KEYBOARD_MOVES: Record<string, MoveDefinition> = {
  J: {
    key: 'J',
    id: 'jab',
    nameEn: 'Jab',
    nameUz: 'Tezkor Jeb',
    category: 'punch',
    zone: 'head',
    damage: 9,
    staminaCost: 6,
    staminaDrain: 5,
    range: 2.0,
    windupMs: 75,
    activeMs: 85,
    recoveryMs: 110,
    knockback: 0.16,
    adrenalineGain: 7,
    animType: 'jab',
  },
  K: {
    key: 'K',
    id: 'cross',
    nameEn: 'Power Cross',
    nameUz: 'Kuchli Kross',
    category: 'punch',
    zone: 'head',
    damage: 15,
    staminaCost: 11,
    staminaDrain: 9,
    range: 2.15,
    windupMs: 120,
    activeMs: 100,
    recoveryMs: 170,
    knockback: 0.4,
    adrenalineGain: 11,
    animType: 'cross',
  },
  L: {
    key: 'L',
    id: 'left_hook',
    nameEn: 'Left Hook',
    nameUz: 'Chap Xuk',
    category: 'punch',
    zone: 'head',
    damage: 17,
    staminaCost: 12,
    staminaDrain: 10,
    range: 1.9,
    windupMs: 130,
    activeMs: 100,
    recoveryMs: 185,
    knockback: 0.45,
    adrenalineGain: 12,
    animType: 'left_hook',
  },
  U: {
    key: 'U',
    id: 'elbow',
    nameEn: 'Elbow / Knee',
    nameUz: 'Tirsak Zarba',
    category: 'elbow_knee',
    zone: 'head',
    damage: 18,
    staminaCost: 14,
    staminaDrain: 11,
    range: 1.75,
    windupMs: 135,
    activeMs: 105,
    recoveryMs: 205,
    knockback: 0.38,
    breaksGuard: true,
    adrenalineGain: 13,
    animType: 'elbow',
  },
  I: {
    key: 'I',
    id: 'calf_kick',
    nameEn: 'Calf Kick',
    nameUz: 'Pastki Tepki',
    category: 'kick',
    zone: 'legs',
    damage: 13,
    staminaCost: 10,
    staminaDrain: 10,
    range: 2.25,
    windupMs: 135,
    activeMs: 100,
    recoveryMs: 180,
    knockback: 0.22,
    adrenalineGain: 9,
    animType: 'calf_kick',
  },
  O: {
    key: 'O',
    id: 'head_kick',
    nameEn: 'Head Kick',
    nameUz: 'Yuqori Tepki',
    category: 'kick',
    zone: 'head',
    damage: 24,
    staminaCost: 18,
    staminaDrain: 14,
    range: 2.42,
    windupMs: 215,
    activeMs: 130,
    recoveryMs: 270,
    knockback: 0.78,
    breaksGuard: true,
    adrenalineGain: 16,
    animType: 'head_kick',
  },
  P: {
    key: 'P',
    id: 'double_leg',
    nameEn: 'Takedown',
    nameUz: 'Yerga Yiqitish',
    category: 'grapple',
    zone: 'takedown',
    damage: 14,
    staminaCost: 18,
    staminaDrain: 16,
    range: 2.3,
    windupMs: 200,
    activeMs: 190,
    recoveryMs: 290,
    knockback: 0.55,
    isTakedown: true,
    adrenalineGain: 14,
    animType: 'double_leg',
  },
  H: {
    key: 'H',
    id: 'guillotine',
    nameEn: 'Choke Hold',
    nameUz: "Bo'g'ish Usuli",
    category: 'grapple',
    zone: 'submission',
    damage: 21,
    staminaCost: 19,
    staminaDrain: 18,
    range: 1.9,
    windupMs: 190,
    activeMs: 220,
    recoveryMs: 290,
    knockback: 0.15,
    isSubmission: true,
    adrenalineGain: 15,
    animType: 'guillotine',
  },
  Z: {
    key: 'Z',
    id: 'signature',
    nameEn: 'Finisher',
    nameUz: 'Maxsus Usul',
    category: 'defense_special',
    zone: 'head',
    damage: 35,
    staminaCost: 22,
    staminaDrain: 20,
    range: 2.55,
    windupMs: 210,
    activeMs: 240,
    recoveryMs: 300,
    knockback: 1.0,
    breaksGuard: true,
    adrenalineGain: 0,
    animType: 'signature',
  },
};

export const CORE_MOVE_KEYS = ['J', 'K', 'L', 'U', 'I', 'O', 'P', 'H', 'Z'];
