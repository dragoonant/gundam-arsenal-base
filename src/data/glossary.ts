export interface GlossaryEntry {
  key: string;
  jp: string;
  en: string;
  descEn: string;
  color: string;
}

export const GLOSSARY: Record<string, GlossaryEntry> = {
  annihilation: {
    key: 'annihilation',
    jp: '殲滅',
    en: 'Annihilation',
    descEn: 'Hunts enemy MS first (×2.0 vs Defense). Only attacks Bases/Ship when no enemy unit is lockable in its lane.',
    color: '#ff4d6d',
  },
  suppression: {
    key: 'suppression',
    jp: '制圧',
    en: 'Suppression',
    descEn: 'Ignores enemy units and marches directly to destroy Bases & Battleship (×1.7 damage to structures).',
    color: '#ffb703',
  },
  defense: {
    key: 'defense',
    jp: '防衛',
    en: 'Defense',
    descEn: 'Guards an allied Base or Ship (×0.20 damage aura while stationed). Swipe sideways to Relocate for 3 Cost.',
    color: '#22e58b',
  },
  melee: {
    key: 'melee',
    jp: '近距離',
    en: 'Close-Range MS',
    descEn: 'High melee strike damage and longer hit flinch; charges directly into melee range.',
    color: '#ff6b6b',
  },
  mobile: {
    key: 'mobile',
    jp: '機動',
    en: 'Mobile MS',
    descEn: 'High mobility with improved dodge chance against ranged fire and rapid lane movement.',
    color: '#38e2ff',
  },
  ranged: {
    key: 'ranged',
    jp: '遠距離',
    en: 'Ranged MS',
    descEn: 'Long weapon range (3–5); kites melee pursuers backwards while firing.',
    color: '#a78bfa',
  },
  shield: {
    key: 'shield',
    jp: 'シールド',
    en: 'Shield Equipped',
    descEn: 'Higher Guard trigger chance (28%) and stronger Guard mitigation (×0.30 damage taken instead of ×0.70).',
    color: '#38bdf8',
  },
  sp: {
    key: 'sp',
    jp: '戦術技 (SP)',
    en: 'SP Special Attack',
    descEn: 'Swipe DOWN on an active unit to spend 2–3 SP and launch an interactive Timing Bar duel (Attack ×1.3 vs Guard ×0.7).',
    color: '#b56bff',
  },
  partner_sp: {
    key: 'partner_sp',
    jp: '連携戦術技',
    en: 'Unite / Partner SP',
    descEn: 'When the designated partner MS is also deployed, fires a boosted dual-unit Special once per sortie.',
    color: '#f472b6',
  },
  squad_rush: {
    key: 'squad_rush',
    jp: 'SQUAD RUSH',
    en: 'Squad Rush',
    descEn: 'Once per match at 100% gauge: +12 Cost, 35 Cost cap, ×2 SP regen, +20% team stats, flinch immunity & Squad SP for 30s.',
    color: '#c084fc',
  },
  beat_level: {
    key: 'beat_level',
    jp: 'ビートレベル',
    en: 'Echoes Beat Level',
    descEn: 'Every SP fired raises Beat Level (max Lv.3), granting +3 Cost, +0.2 SP, and a 20s +10% team buff. Spend Lv.2–3 for Resonance SP.',
    color: '#f59e0b',
  },
  climax_boost: {
    key: 'climax_boost',
    jp: 'クライマックスブースト',
    en: 'Climax Boost',
    descEn: 'Activates at 60s left, Battleship ≤50% HP, or both Bases down. Accelerates Cost regen to +1 per 2.0s.',
    color: '#ff6b2b',
  },
  early_deploy: {
    key: 'early_deploy',
    jp: '先制出撃',
    en: 'Early-Deploy Bonus',
    descEn: 'Deploy your first unit during counts 180–175 to gain +2 bonus Deploy Cost.',
    color: '#2de2e6',
  },
};
