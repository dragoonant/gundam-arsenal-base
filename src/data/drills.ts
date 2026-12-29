import { DrillDef } from '../types/game';

export const DOJO_DRILLS: DrillDef[] = [
  {
    id: 'drill_0_anatomy_tour',
    number: 1,
    titleJp: '基礎①：カード構成＆2レーン戦場ツアー',
    titleEn: 'Lesson 1: Card Anatomy & 2-Lane Cabinet Tour',
    subtitleEn:
      'Visual primer before live play: inspect MS vs Pilot cards, Role icons (殲滅/制圧/防衛), Link tags, and every zone of the real Japanese arcade monitor.',
    lessonType: 'anatomy_tour',
    playerDeckId: 'deck_0079_classic_221',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_orbital_space',
    startingTime: 180,
    startingCost: 15,
    startingSp: 2,
    aiDifficulty: 'passive',
    tips: [
      {
        jp: 'MSカード＋パイロットカード＝1つの出撃ユニット（計5組）',
        en: 'Every deck pairs 5 Mobile Suits + 5 Pilots on the 5-Bay Card Reader, plus 1 Main & 1 Sub Tactics card.',
      },
      {
        jp: '戦力ゲージは左拠点30%・右拠点30%・戦艦40%',
        en: 'Force Gauge is Left Base (30%) + Right Base (30%) + Battleship (40%). Sinking the Battleship wins instantly!',
      },
    ],
    objectives: [],
  },
  {
    id: 'drill_1_sortie_early',
    number: 2,
    titleJp: '基礎②：出撃と「先制出撃 +2コスト」',
    titleEn: 'Drill 2: Card Reader Sortie & Early-Deploy +2',
    subtitleEn:
      'Drag a unit pair from the 5-Bay Card Reader onto the 2-lane map within the first 5 counts (180–175) to claim the real arcade +2 Cost bonus.',
    lessonType: 'live_drill',
    playerDeckId: 'deck_0079_classic_221',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_jaburo_ground',
    startingTime: 180,
    startingCost: 15,
    startingSp: 1,
    aiDifficulty: 'passive',
    tips: [
      {
        jp: '残り175カウントまでに最初の1機を出撃させるとコスト+2！',
        en: 'Drag any card from the bottom 5-Bay Card Reader onto the battlefield before count 175 for the +2 Early-Deploy Bonus (先制出撃).',
      },
      {
        jp: 'ドロップ位置によって最初のロックオン相手が変わる',
        en: 'Watch the glowing Lock-On Tether line while dragging — your drop lane decides which target your unit engages.',
      },
    ],
    objectives: [
      {
        id: 'obj_early',
        metric: 'early_deploy',
        labelJp: '先制出撃ボーナス (+2コスト) を獲得',
        labelEn: 'Claim the Early-Deploy +2 Cost bonus (counts 180–175)',
        target: 1,
      },
      {
        id: 'obj_deploy2',
        metric: 'deploy',
        labelJp: '2機を戦場に出撃させる',
        labelEn: 'Deploy 2 units onto the 2-lane field',
        target: 2,
      },
    ],
  },
  {
    id: 'drill_2_defender_relocate',
    number: 3,
    titleJp: '戦術③：防衛の「×0.2軽減」と拠点移動（コスト3）',
    titleEn: 'Drill 3: Defense ×0.2 Aura & Cost-3 Relocate',
    subtitleEn:
      'An enemy Suppressor is charging your Right Base! Station your Defense (防衛) unit, then swipe sideways (or tap 拠点移動) to jump lanes and block the threat.',
    lessonType: 'live_drill',
    playerDeckId: 'deck_0079_classic_221',
    enemyDeckId: 'deck_ibo_rush_131',
    stageId: 'stage_jaburo_ground',
    startingTime: 140,
    startingCost: 18,
    startingSp: 2,
    aiDifficulty: 'novice',
    tips: [
      {
        jp: '防衛(緑)が防衛エリア内にいる間、拠点ダメージは0.2倍になる',
        en: 'While your green Defense (防衛) unit stands in a Base’s Defense Circle, that Base takes only ×0.20 damage!',
      },
      {
        jp: '防衛カードを横スワイプ（または拠点移動ボタン）でコスト3移動！',
        en: 'Swipe your active Defense unit sideways (or press Relocate / R) to move it to the other Base for 3 Cost and break enemy locks.',
      },
    ],
    presetActions: [
      { side: 'player', slotIndex: 4, x: 25, y: 30 },
      { side: 'enemy', slotIndex: 1, x: 75, y: 62 },
    ],
    objectives: [
      {
        id: 'obj_relocate',
        metric: 'defender_relocate',
        labelJp: '防衛ユニットを「拠点移動」させる',
        labelEn: 'Relocate your Defense unit to another Base (Cost 3)',
        target: 1,
      },
      {
        id: 'obj_kill',
        metric: 'kill',
        labelJp: '敵制圧ユニットを撃破する',
        labelEn: 'Destroy an enemy unit with Defense ×2.0 advantage',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_3_ms_ability',
    number: 4,
    titleJp: '戦術④：MSアビリティ（上スワイプ発動）',
    titleEn: 'Drill 4: MS Abilities (Swipe UP on Cabinet)',
    subtitleEn:
      'MS Abilities share the same Cost gauge as Deployments! Swipe UP on an active unit (or press Q / tap MSアビリティ) to turn a duel.',
    lessonType: 'live_drill',
    playerDeckId: 'deck_seed_sq_221',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_orbital_space',
    startingTime: 130,
    startingCost: 20,
    startingSp: 2,
    aiDifficulty: 'novice',
    tips: [
      {
        jp: '出撃中のユニットを上にスワイプで「MSアビリティ」発動！',
        en: 'Swipe UP on an active unit card (or click the cyan MS ABILITY button / press Q) to unleash DRAGOONs, Full Burst, or Dispel Strike.',
      },
      {
        jp: 'アビリティは出撃コストを消費するので残コストに注意',
        en: 'Every MS Ability spends shared Deploy Cost (2–6) and enters a 30–60s cooldown.',
      },
    ],
    presetActions: [
      { side: 'player', slotIndex: 0, x: 26, y: 38 },
      { side: 'enemy', slotIndex: 0, x: 26, y: 58 },
    ],
    objectives: [
      {
        id: 'obj_abil',
        metric: 'ability_used',
        labelJp: 'MSアビリティを発動する',
        labelEn: 'Activate an MS Ability (Swipe UP)',
        target: 1,
      },
      {
        id: 'obj_kill_abil',
        metric: 'kill',
        labelJp: '敵ユニットを撃破する',
        labelEn: 'Destroy an enemy unit',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_4_sp_timing',
    number: 5,
    titleJp: '必殺⑤：戦術技（下スワイプ）＆タイミングバー',
    titleEn: 'Drill 5: SP Special Attack (Swipe DOWN) & Timing Bar',
    subtitleEn:
      'Swipe DOWN on an active unit to spend SP, then nail the golden PERFECT zone (×1.30 damage) on the arcade Timing Bar — and raise Beat Level!',
    lessonType: 'live_drill',
    playerDeckId: 'deck_uc_cca_221',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_orbital_space',
    startingTime: 120,
    startingCost: 22,
    startingSp: 4,
    aiDifficulty: 'novice',
    tips: [
      {
        jp: '出撃中カードを下にスワイプで「戦術技 (SP)」発動！',
        en: 'Swipe DOWN on an active unit (or tap 戦術技 SP / press Space) once its target is in SP range.',
      },
      {
        jp: '中央のゴールドゾーンでタップ／Spaceを押すとPERFECT (×1.3倍)！',
        en: 'Tap anywhere or press Space when the oscillating bar hits the center gold zone for PERFECT (×1.30) and +1 Beat Level!',
      },
    ],
    presetActions: [
      { side: 'player', slotIndex: 0, x: 25, y: 40 },
      { side: 'player', slotIndex: 1, x: 30, y: 35 },
      { side: 'enemy', slotIndex: 0, x: 26, y: 56 },
    ],
    objectives: [
      {
        id: 'obj_sp',
        metric: 'sp_used',
        labelJp: '戦術技 (SP) を発動する',
        labelEn: 'Fire an SP Special Attack (Swipe DOWN)',
        target: 1,
      },
      {
        id: 'obj_perf',
        metric: 'perfect_timing',
        labelJp: 'タイミングバーでPERFECTを出す',
        labelEn: 'Hit PERFECT on the Timing Bar (or complete SP)',
        target: 1,
      },
    ],
  },
  {
    id: 'drill_5_tactics_rush',
    number: 6,
    titleJp: '極意⑥：作戦カード・SQUAD RUSH・拠点破壊',
    titleEn: 'Drill 6: Tactics Cards, Squad Rush & Base Siege',
    subtitleEn:
      'Combine your free Main/Sub Tactics Cards (作戦カード) with a full 100% SQUAD RUSH (+12 Cost, ×2 SP, +20% stats) to shatter an enemy Base!',
    lessonType: 'live_drill',
    playerDeckId: 'deck_seed_sq_221',
    enemyDeckId: 'deck_0079_classic_221',
    stageId: 'stage_orbital_space',
    startingTime: 75,
    startingCost: 22,
    startingSp: 3,
    startingRushGauge: 100,
    aiDifficulty: 'novice',
    tips: [
      {
        jp: 'SQUAD RUSH発動でコスト+12・上限35・SP回復2倍・全機1.2倍！',
        en: 'Press the glowing purple SQUAD RUSH button for +12 immediate Cost, 35 Cost cap, ×2 SP regen, and +20% team stats for 30s!',
      },
      {
        jp: '作戦カード(メイン/サブ)はコスト0で各1回発動できる',
        en: 'Tap a Main or Sub Tactics Card (作戦カード) for free instant Cost, Barrier, or Repair cuts, then push a Base down!',
      },
    ],
    presetActions: [
      { side: 'player', slotIndex: 2, x: 25, y: 44 },
      { side: 'player', slotIndex: 0, x: 28, y: 38 },
      { side: 'enemy', slotIndex: 4, x: 75, y: 70 },
    ],
    objectives: [
      {
        id: 'obj_rush',
        metric: 'squad_rush',
        labelJp: 'SQUAD RUSHを発動する',
        labelEn: 'Activate SQUAD RUSH at 100%',
        target: 1,
      },
      {
        id: 'obj_tact',
        metric: 'tactics_used',
        labelJp: '作戦カードを使用する',
        labelEn: 'Activate a Tactics Card (作戦カード)',
        target: 1,
      },
      {
        id: 'obj_base',
        metric: 'base_destroyed',
        labelJp: '敵拠点を1つ破壊する',
        labelEn: 'Destroy an enemy Base (30% Force Gauge)',
        target: 1,
      },
    ],
  },
];

export function getDrillById(id: string): DrillDef | undefined {
  return DOJO_DRILLS.find((d) => d.id === id);
}
