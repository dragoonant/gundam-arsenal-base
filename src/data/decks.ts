import { ChallengeDef, DeckConfig, RoleType, StageDef } from '../types/game';
import { getMsById } from './mobileSuits';
import { getPilotById } from './pilots';
import { getTacticsById } from './tactics';

export const ARCADE_STAGES: StageDef[] = [
  {
    id: 'stage_orbital_space',
    nameJp: '軌道宙域・ア・バオア・クー',
    nameEn: 'Orbital Sector: A Baoa Qu',
    terrain: 'space',
    descEn: 'Zero-G space arena. Space-S mobile suits gain +10% Mobility & Attack.',
    bgTint: '#060c1a',
    gridColor: 'rgba(56, 226, 255, 0.14)',
  },
  {
    id: 'stage_jaburo_ground',
    nameJp: '地上基地・ジャブロー',
    nameEn: 'Ground Base: Jaburo',
    terrain: 'ground',
    descEn: 'Standard terrestrial proving ground. Ground-S suits excel in lane duels.',
    bgTint: '#081713',
    gridColor: 'rgba(34, 229, 139, 0.14)',
  },
  {
    id: 'stage_torrington_desert',
    nameJp: '砂漠戦線・トリントン',
    nameEn: 'Desert Front: Torrington',
    terrain: 'desert',
    descEn: 'Arid dunes favoring hover & IBO frames with Desert-S aptitude.',
    bgTint: '#1b1307',
    gridColor: 'rgba(255, 183, 3, 0.15)',
  },
  {
    id: 'stage_belfast_water',
    nameJp: '港湾基地・ベルファスト',
    nameEn: 'Harbor Base: Belfast',
    terrain: 'water',
    descEn: 'Coastal naval sector where Water-C suits suffer a -5% penalty.',
    bgTint: '#051520',
    gridColor: 'rgba(6, 182, 212, 0.16)',
  },
];

export const STAGE_MAP: Record<string, StageDef> = Object.fromEntries(
  ARCADE_STAGES.map((s) => [s.id, s])
);

export function getStageById(id: string): StageDef {
  return STAGE_MAP[id] ?? ARCADE_STAGES[0];
}

export const META_DECKS: DeckConfig[] = [
  {
    id: 'deck_seed_sq_221',
    nameJp: 'SEED FREEDOM 2-2-1 SQリンク',
    nameEn: 'SEED Freedom 2-2-1 SQ-Link',
    archetypeTag: '2-2-1 Balanced SQ',
    descEn: 'Tournament-standard 2 Annihilation / 2 Suppression / 1 Defense shell with Strike Freedom + Infinite Justice Unite SP & rapid Squad Rush.',
    units: [
      { msId: 'ms_strike_freedom', pilotId: 'pl_kira_destiny' },
      { msId: 'ms_freedom', pilotId: 'pl_kira_seed' },
      { msId: 'ms_destiny', pilotId: 'pl_shinn' },
      { msId: 'ms_force_impulse', pilotId: 'pl_lunamaria' },
      { msId: 'ms_infinite_justice', pilotId: 'pl_athrun_destiny' },
    ],
    mainTacticsId: 'tact_main_cost_surge',
    subTacticsId: 'tact_sub_fortress_shield',
  },
  {
    id: 'deck_uc_cca_221',
    nameJp: '宇宙世紀 ニュータイプ 2-2-1',
    nameEn: 'Universal Century Newtype 2-2-1',
    archetypeTag: '2-2-1 Control SQ',
    descEn: 'Nu Gundam & Sazabi Psychoframe Unite SP core backed by Unicorn NT-D, Char’s Zaku II blitz, and Marida’s Kshatriya fortress defense.',
    units: [
      { msId: 'ms_nu_gundam', pilotId: 'pl_amuro_cca' },
      { msId: 'ms_sazabi', pilotId: 'pl_char_cca' },
      { msId: 'ms_xi_gundam', pilotId: 'pl_hathaway' },
      { msId: 'ms_char_zaku', pilotId: 'pl_char_0079' },
      { msId: 'ms_kshatriya', pilotId: 'pl_marida' },
    ],
    mainTacticsId: 'tact_main_sp_overclock',
    subTacticsId: 'tact_sub_emergency_cost',
  },
  {
    id: 'deck_00_wing_311',
    nameJp: '00＆W 殲滅制圧 3-1-1',
    nameEn: '00 & Wing 3-1-1 Aggro',
    archetypeTag: '3-1-1 Hunter Pressure',
    descEn: '3 Annihilation hunters clear enemy Defenders rapidly so Wing Zero can melt Bases uncontested, anchored by Dynames sniper Defense.',
    units: [
      { msId: 'ms_00_raiser', pilotId: 'pl_setsuna' },
      { msId: 'ms_epyon', pilotId: 'pl_milliardo' },
      { msId: 'ms_exia', pilotId: 'pl_graham' },
      { msId: 'ms_wing_zero', pilotId: 'pl_heero' },
      { msId: 'ms_dynames', pilotId: 'pl_lockon' },
    ],
    mainTacticsId: 'tact_main_assault',
    subTacticsId: 'tact_sub_focus_blitz',
  },
  {
    id: 'deck_ibo_rush_131',
    nameJp: '鉄血＆G 制圧ラッシュ 1-3-1',
    nameEn: 'IBO & G-Gundam 1-3-1 Base Rush',
    archetypeTag: '1-3-1 Double-Lane Rush',
    descEn: 'Classic Japanese arcade split-lane Suppression rush (3 Suppressors force the lone enemy Defender to guess left or right!).',
    units: [
      { msId: 'ms_barbatos_rex', pilotId: 'pl_mikazuki' },
      { msId: 'ms_bael', pilotId: 'pl_mcgillis' },
      { msId: 'ms_master_gundam', pilotId: 'pl_master_asia' },
      { msId: 'ms_deathscythe', pilotId: 'pl_duo' },
      { msId: 'ms_gusion_rebake', pilotId: 'pl_akihiro' },
    ],
    mainTacticsId: 'tact_main_repair',
    subTacticsId: 'tact_sub_emergency_cost',
  },
  {
    id: 'deck_wfm_fortress_212',
    nameJp: '水星の魔女 2防衛コントロール 2-1-2',
    nameEn: 'Witch from Mercury 2-1-2 Fortress',
    archetypeTag: '2-1-2 Twin Defense',
    descEn: 'Locks down BOTH lanes simultaneously with Elan + Chuchu Defense while Aerial Rebuild & Calibarn dominate with GUND-BITs & SP chains.',
    units: [
      { msId: 'ms_aerial_rebuild', pilotId: 'pl_suletta' },
      { msId: 'ms_calibarn', pilotId: 'pl_banagher' },
      { msId: 'ms_darilbalde', pilotId: 'pl_guel' },
      { msId: 'ms_pharact', pilotId: 'pl_elan' },
      { msId: 'ms_chuchu_demi', pilotId: 'pl_chuchu' },
    ],
    mainTacticsId: 'tact_main_supply',
    subTacticsId: 'tact_sub_jamming',
  },
  {
    id: 'deck_0079_classic_221',
    nameJp: '一年戦争 クラシック 2-2-1',
    nameEn: 'One Year War Starter 2-2-1',
    archetypeTag: '2-2-1 Beginner Friendly',
    descEn: 'Low-cost, forgiving UC 0079 deck with RX-78-2 + Guncannon Unite SP, Gouf Custom Stun, and fast redeploy tempo — ideal for first matches.',
    units: [
      { msId: 'ms_rx78_2', pilotId: 'pl_amuro_0079' },
      { msId: 'ms_gouf_custom', pilotId: 'pl_norris' },
      { msId: 'ms_char_zaku', pilotId: 'pl_char_0079' },
      { msId: 'ms_gm_sniper2', pilotId: 'pl_sayla' },
      { msId: 'ms_guncannon', pilotId: 'pl_kai' },
    ],
    mainTacticsId: 'tact_main_repair',
    subTacticsId: 'tact_sub_fortress_shield',
  },
];

export function getDeckById(id: string): DeckConfig {
  return META_DECKS.find((d) => d.id === id) ?? META_DECKS[0];
}

export function getRoleRatio(deck: DeckConfig): {
  annihilation: number;
  suppression: number;
  defense: number;
  shorthand: string;
} {
  const counts: Record<RoleType, number> = { annihilation: 0, suppression: 0, defense: 0 };
  for (const slot of deck.units) {
    const p = getPilotById(slot.pilotId);
    if (p) counts[p.role] += 1;
  }
  return {
    ...counts,
    shorthand: `${counts.annihilation}-${counts.suppression}-${counts.defense}`,
  };
}

export function validateDeck(deck: DeckConfig): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (deck.units.length !== 5) errors.push('Deck must contain exactly 5 MS + Pilot pairs.');
  const seenMs = new Set<string>();
  const seenPilot = new Set<string>();
  deck.units.forEach((slot, idx) => {
    const ms = getMsById(slot.msId);
    const pilot = getPilotById(slot.pilotId);
    if (!ms) errors.push(`Slot ${idx + 1}: Unknown MS ${slot.msId}`);
    if (!pilot) errors.push(`Slot ${idx + 1}: Unknown Pilot ${slot.pilotId}`);
    if (seenMs.has(slot.msId)) errors.push(`Duplicate MS in deck: ${slot.msId}`);
    if (seenPilot.has(slot.pilotId)) errors.push(`Duplicate Pilot in deck: ${slot.pilotId}`);
    seenMs.add(slot.msId);
    seenPilot.add(slot.pilotId);
  });
  const main = getTacticsById(deck.mainTacticsId);
  const sub = getTacticsById(deck.subTacticsId);
  if (!main || main.slot !== 'main') errors.push('Invalid Main Tactics card.');
  if (!sub || sub.slot !== 'sub') errors.push('Invalid Sub Tactics card.');
  return { valid: errors.length === 0, errors };
}

export const CHALLENGE_SCENARIOS: ChallengeDef[] = [
  {
    id: 'ch_1_oyw',
    stars: 1,
    titleJp: '★1 一年戦争・ジャブロー防衛戦',
    titleEn: '★1 OYW: Jaburo Defense Line',
    descEn: 'Face the classic White Base 2-2-1 unit on Ground terrain. Practice early deploy and guarding your Bases.',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_jaburo_ground',
    difficulty: 'novice',
    bonusObjectiveEn: 'Keep both allied Bases standing.',
    rewardTickets: 2,
  },
  {
    id: 'ch_2_wfm',
    stars: 2,
    titleJp: '★2 水星の魔女・ツイン防衛突破',
    titleEn: '★2 WfM: Breaking Twin Defense',
    descEn: 'Two defenders lock both lanes! Use Annihilation (殲滅) units for ×2.0 damage to open a breach.',
    enemyDeckId: 'deck_wfm_fortress_212',
    stageId: 'stage_orbital_space',
    difficulty: 'pilot',
    bonusObjectiveEn: 'Destroy at least 1 enemy Base.',
    rewardTickets: 3,
  },
  {
    id: 'ch_3_ibo',
    stars: 3,
    titleJp: '★3 鉄血1-3-1・両面制圧ラッシュ',
    titleEn: '★3 IBO 1-3-1 Split-Lane Blitz',
    descEn: 'Three Suppressors assault both lanes at once! Master Cost-3 Defender Relocation (拠点移動) to save your Bases.',
    enemyDeckId: 'deck_ibo_rush_131',
    stageId: 'stage_torrington_desert',
    difficulty: 'pilot',
    bonusObjectiveEn: 'Relocate a Defender at least twice.',
    rewardTickets: 4,
  },
  {
    id: 'ch_4_00_wing',
    stars: 4,
    titleJp: '★4 00＆W・殲滅エース討伐',
    titleEn: '★4 00 & Wing Ace Intercept',
    descEn: 'High-pressure 3-1-1 Ace AI with Trans-Am 00 Raiser and Wing Zero SP sweeps.',
    enemyDeckId: 'deck_00_wing_311',
    stageId: 'stage_orbital_space',
    difficulty: 'ace',
    bonusObjectiveEn: 'Land a Perfect SP Timing Boost or Guard.',
    rewardTickets: 5,
  },
  {
    id: 'ch_5_seed_newtype',
    stars: 5,
    titleJp: '★5 全国大会決勝・SEED FREEDOM',
    titleEn: '★5 National Final: SEED Freedom SQ',
    descEn: 'Newtype-tier AI wielding Strike Freedom + Infinite Justice Unite SP, Squad Rush, and Beat Level chains.',
    enemyDeckId: 'deck_seed_sq_221',
    stageId: 'stage_orbital_space',
    difficulty: 'newtype',
    bonusObjectiveEn: 'Sink the enemy Battleship before 0 counts.',
    rewardTickets: 8,
  },
];
