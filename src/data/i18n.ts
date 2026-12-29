import { LanguageMode, MsCombatType, Rarity, RoleType, TerrainType } from '../types/game';

export function bi(jp: string, en: string, lang: LanguageMode): string {
  if (lang === 'jp') return jp;
  if (lang === 'en') return en;
  return `${jp} ${en}`;
}

export const ROLE_META: Record<
  RoleType,
  {
    jp: string;
    shortJp: string;
    en: string;
    color: string;
    bg: string;
    border: string;
    descEn: string;
    strongAgainst: string;
    weakAgainst: string;
  }
> = {
  annihilation: {
    jp: '殲滅',
    shortJp: '殲',
    en: 'Annihilation',
    color: '#ff4d6d',
    bg: 'rgba(255, 59, 92, 0.18)',
    border: '#ff3b5c',
    descEn: 'Locks enemy units first (×2.0 vs Defense). Hits bases only when the lane is clear.',
    strongAgainst: 'Defense (防衛) ×2.0',
    weakAgainst: 'None (1.0 vs Suppression)',
  },
  suppression: {
    jp: '制圧',
    shortJp: '制',
    en: 'Suppression',
    color: '#ffb703',
    bg: 'rgba(255, 183, 3, 0.18)',
    border: '#ffb703',
    descEn: 'Ignores enemy units and marches straight at Bases/Ship (×1.7 structure damage).',
    strongAgainst: 'Bases & Ship (拠点/戦艦) ×1.7',
    weakAgainst: 'Defense (防衛) ×0.7',
  },
  defense: {
    jp: '防衛',
    shortJp: '防',
    en: 'Defense',
    color: '#22e58b',
    bg: 'rgba(34, 229, 139, 0.18)',
    border: '#22e58b',
    descEn: 'Guards an allied Base/Ship (×0.20 damage aura while stationed). Swipe sideways to Relocate (Cost 3).',
    strongAgainst: 'Suppression (制圧) ×2.0',
    weakAgainst: 'Annihilation (殲滅) ×0.7',
  },
};

export const COMBAT_TYPE_META: Record<
  MsCombatType,
  { jp: string; en: string; color: string; descEn: string }
> = {
  melee: {
    jp: '近距離',
    en: 'Close',
    color: '#ff6b6b',
    descEn: 'High melee burst and longer flinch; dashes aggressively to engage.',
  },
  mobile: {
    jp: '機動',
    en: 'Mobile',
    color: '#38e2ff',
    descEn: 'High mobility, elevated dodge rate against ranged fire, rapid repositioning.',
  },
  ranged: {
    jp: '遠距離',
    en: 'Ranged',
    color: '#a78bfa',
    descEn: 'Long reach (Range 3–5), kites melee pursuers backwards across the lane.',
  },
};

export const TERRAIN_META: Record<
  TerrainType,
  { jp: string; en: string; color: string }
> = {
  ground: { jp: '地上', en: 'Ground', color: '#84cc16' },
  space: { jp: '宇宙', en: 'Space', color: '#818cf8' },
  desert: { jp: '砂漠', en: 'Desert', color: '#f59e0b' },
  water: { jp: '水中', en: 'Water', color: '#06b6d4' },
};

export const RARITY_META: Record<
  Rarity,
  { label: string; color: string; glow: string }
> = {
  C: { label: 'C', color: '#94a3b8', glow: 'rgba(148,163,184,0.25)' },
  R: { label: 'R', color: '#38bdf8', glow: 'rgba(56,189,248,0.35)' },
  M: { label: 'M', color: '#c084fc', glow: 'rgba(192,132,252,0.4)' },
  P: { label: 'P', color: '#fbbf24', glow: 'rgba(251,191,36,0.45)' },
  U: { label: 'U', color: '#ff4d8d', glow: 'rgba(255,77,141,0.55)' },
};

export const CABINET_LABELS = {
  sortie: { jp: '出撃', en: 'SORTIE' },
  ability: { jp: 'MSアビリティ', en: 'MS ABILITY' },
  spAttack: { jp: '戦術技', en: 'SP ATTACK' },
  uniteSp: { jp: '連携戦術技', en: 'UNITE SP' },
  resonanceSp: { jp: 'レゾナンスSP', en: 'RESONANCE SP' },
  squadSp: { jp: 'SQUAD SP', en: 'SQUAD SP' },
  relocate: { jp: '拠点移動', en: 'RELOCATE' },
  tactics: { jp: '作戦カード', en: 'TACTICS' },
  mainTactics: { jp: 'メイン作戦', en: 'MAIN' },
  subTactics: { jp: 'サブ作戦', en: 'SUB' },
  cost: { jp: 'コスト', en: 'COST' },
  spGauge: { jp: 'SPゲージ', en: 'SP GAUGE' },
  forceGauge: { jp: '戦力ゲージ', en: 'FORCE GAUGE' },
  climaxBoost: { jp: 'クライマックスブースト', en: 'CLIMAX BOOST' },
  squadRush: { jp: 'SQUAD RUSH', en: 'SQUAD RUSH' },
  beatLevel: { jp: 'ビートレベル', en: 'BEAT LV' },
  repair: { jp: '修理中', en: 'REPAIR' },
  ready: { jp: '出撃可能', en: 'READY' },
  active: { jp: '出撃中', en: 'ACTIVE' },
  leftBase: { jp: '左拠点', en: 'LEFT BASE' },
  rightBase: { jp: '右拠点', en: 'RIGHT BASE' },
  battleship: { jp: '戦艦', en: 'BATTLESHIP' },
  linkAbility: { jp: 'リンクアビリティ', en: 'LINK ABILITY' },
  attackBoost: { jp: '攻撃ブースト', en: 'ATTACK BOOST' },
  defenseGuard: { jp: '防御ガード', en: 'DEFENSE GUARD' },
} as const;
