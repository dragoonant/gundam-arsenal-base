export type Side = 'player' | 'enemy';

export type RoleType = 'annihilation' | 'suppression' | 'defense';

export type MsCombatType = 'melee' | 'mobile' | 'ranged';

export type TerrainType = 'ground' | 'space' | 'desert' | 'water';

export type AptitudeGrade = 'S' | 'A' | 'B' | 'C';

export type Rarity = 'C' | 'R' | 'M' | 'P' | 'U';

export type LanguageMode = 'bi' | 'jp' | 'en';

export type LayoutMode = 'auto' | 'desktop' | 'vertical' | 'horizontal';

export type AIDifficulty = 'novice' | 'pilot' | 'ace' | 'newtype';

export type StructureKind = 'base_left' | 'base_right' | 'ship';

export type AbilityKind =
  | 'concentrated_fire'
  | 'combo_strike'
  | 'pierce_beam'
  | 'area_blast'
  | 'map_barrage'
  | 'teleport_strike'
  | 'stun_strike'
  | 'dispel_strike'
  | 'taunt_guard'
  | 'self_buff'
  | 'ally_heal'
  | 'summon_drones'
  | 'barrier_shield'
  | 'stealth_deploy'
  | 'focus_order'
  | 'debuff_pulse'
  | 'undying_will'
  | 'berserk_mode';

export interface MsAbilityDef {
  id: string;
  kind: AbilityKind;
  nameJp: string;
  nameEn: string;
  descEn: string;
  cost: number; // 0 = auto on deploy
  cooldown: number; // seconds (30 or 60)
  range: number; // 1..5, 0 = self/map-wide
  powerMult?: number;
  radius?: number;
  duration?: number;
  autoOnDeploy?: boolean;
  needsPoint?: boolean;
}

export type SpShape = 'single_melee' | 'single_ranged' | 'line' | 'aoe_target' | 'aoe_self';

export interface SpAttackDef {
  nameJp: string;
  nameEn: string;
  cost: number; // 2..3 SP segments
  power: number; // e.g. 2900..4400
  shape: SpShape;
  range: number; // 1..5
  bonusEffect?: 'transform' | 'stun' | 'heal' | 'buff_atk' | 'pierce_guard';
  partnerMsId?: string;
  partnerSpNameJp?: string;
  partnerSpNameEn?: string;
  partnerPower?: number;
}

export interface MobileSuitCard {
  id: string;
  cardNo: string;
  nameJp: string;
  nameEn: string;
  seriesId: string;
  seriesJp: string;
  seriesEn: string;
  rarity: Rarity;
  cost: number;
  combatType: MsCombatType;
  mobility: number;
  ranged: number;
  melee: number;
  hp: number;
  mainWeaponKind: 'melee' | 'ranged';
  mainWeaponRange: number; // 1..5
  hasShield: boolean;
  aptitude: Record<TerrainType, AptitudeGrade>;
  sp: SpAttackDef;
  ability: MsAbilityDef | null;
  links: [string, string];
  signaturePilotId?: string;
  accentColor: string;
  silhouette: 'gundam' | 'zaku' | 'wing' | 'heavy' | 'funnel' | 'brawler' | 'sniper' | 'aerial';
}

export type PilotSkillTrigger =
  | 'on_deploy'
  | 'on_lock_unit'
  | 'on_lock_base'
  | 'on_kill'
  | 'hp_below_50'
  | 'on_ability'
  | 'on_sp'
  | 'periodic_30s'
  | 'on_ally_retreat'
  | 'same_target_ally'
  | 'on_relocate';

export interface PilotSkillDef {
  id: string;
  nameJp: string;
  nameEn: string;
  trigger: PilotSkillTrigger;
  descEn: string;
  cooldown: number;
  duration: number;
  statTarget: 'all' | 'ranged' | 'melee' | 'mobility' | 'spPower' | 'dmgReduce' | 'repairCut' | 'enemyAtkDown' | 'rushFill';
  tier: 'small' | 'medium' | 'large';
  value?: number; // e.g. repair seconds cut or rush fill
  oncePerSortie?: boolean;
}

export interface PilotCard {
  id: string;
  cardNo: string;
  nameJp: string;
  nameEn: string;
  seriesId: string;
  seriesJp: string;
  seriesEn: string;
  rarity: Rarity;
  cost: number;
  role: RoleType;
  mobility: number;
  ranged: number;
  melee: number;
  hp: number;
  skill: PilotSkillDef;
  links: [string, string];
  signatureMsId?: string;
  accentColor: string;
}

export interface LinkAbilityDef {
  id: string;
  nameJp: string;
  nameEn: string;
  category: 'series' | 'trait' | 'squad';
  threshold: number;
  stat: 'all' | 'mobility' | 'ranged' | 'melee' | 'hp' | 'spPower' | 'rushBoost';
  tier: 'small' | 'medium';
  descEn: string;
}

export interface ActiveLink {
  linkId: string;
  count: number;
  memberSlots: number[]; // unit slots 0..4 that benefit
}

export type TacticsSlot = 'main' | 'sub';

export type TacticsEffectKind =
  | 'repair_cut_all'
  | 'strip_enemy_buffs_sp'
  | 'team_heal_sp'
  | 'sp_regen_boost'
  | 'cost_sp_surge'
  | 'team_atk_buff'
  | 'instant_cost'
  | 'structure_shield'
  | 'enemy_atk_debuff'
  | 'quick_recall'
  | 'cleanse_sp'
  | 'focus_blitz';

export interface TacticsCard {
  id: string;
  slot: TacticsSlot;
  nameJp: string;
  nameEn: string;
  descEn: string;
  effectKind: TacticsEffectKind;
  duration?: number;
  accentColor: string;
}

export interface DeckUnitSlot {
  msId: string;
  pilotId: string;
}

export interface DeckConfig {
  id: string;
  nameJp: string;
  nameEn: string;
  archetypeTag: string; // e.g. '2-2-1 Balanced'
  descEn: string;
  units: [DeckUnitSlot, DeckUnitSlot, DeckUnitSlot, DeckUnitSlot, DeckUnitSlot];
  mainTacticsId: string;
  subTacticsId: string;
}

export interface StageDef {
  id: string;
  nameJp: string;
  nameEn: string;
  terrain: TerrainType;
  descEn: string;
  bgTint: string;
  gridColor: string;
}

export interface RngState {
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface ActiveBuff {
  id: string;
  sourceNameJp: string;
  sourceNameEn: string;
  kind: 'red' | 'blue' | 'purple'; // red=buff, blue=debuff, purple=permanent
  stat: 'mobility' | 'ranged' | 'melee' | 'spPower' | 'dmgTaken' | 'atkSpeed';
  mult: number;
  remaining: number; // -1 for permanent
}

export interface StructureState {
  id: string;
  side: Side;
  kind: StructureKind;
  lane: 0 | 1 | -1; // -1 for ship
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  destroyed: boolean;
  turretCooldown: number;
  shieldRemaining: number; // from Fortress Shield tactics
}

export interface UnitState {
  uid: string;
  side: Side;
  slotIndex: number; // 0..4
  msId: string;
  pilotId: string;
  role: RoleType;
  combatType: MsCombatType;
  status: 'ready' | 'deploying' | 'active' | 'repairing';
  lane: 0 | 1;
  x: number;
  y: number;
  facing: number; // radians
  hp: number;
  maxHp: number;
  baseMobility: number;
  baseRanged: number;
  baseMelee: number;
  deployCost: number;
  deployTimer: number;
  repairRemaining: number;
  repairMax: number;
  attackCooldown: number;
  abilityCooldown: number;
  pilotSkillCooldown: number;
  pilotSkillUsedThisSortie: boolean;
  partnerSpUsedThisSortie: boolean;
  transformed: boolean;
  periodicTimer: number;
  flinchRemaining: number;
  stunRemaining: number;
  stealthRemaining: number;
  tauntRemaining: number;
  weaponBreakRemaining: number;
  undyingRemaining: number;
  undyingAvailable: boolean;
  berserkActive: boolean;
  barrierHp: number;
  focusTargetUid: string | null;
  focusRemaining: number;
  targetType: 'none' | 'unit' | 'structure';
  targetId: string | null;
  // Defender-specific state
  guardedStructureId: string | null;
  relocatingToStructureId: string | null;
  // Visual animation state (read-only by renderer, deterministic)
  lastAttackTick: number;
  lastHitTick: number;
  buffs: ActiveBuff[];
}

export interface DroneState {
  uid: string;
  side: Side;
  ownerUid: string;
  lane: 0 | 1;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  remaining: number;
  attackCooldown: number;
}

export type TimingGrade = 'perfect' | 'good' | 'miss';

export interface SpDuelState {
  active: boolean;
  casterUid: string;
  casterSide: Side;
  targetType: 'unit' | 'structure';
  targetId: string;
  spNameJp: string;
  spNameEn: string;
  isPartnerSp: boolean;
  isSquadSp: boolean;
  resonanceLevel: number; // 0..3
  power: number;
  shape: SpShape;
  elapsed: number; // 0..1.6s
  duration: number; // 1.6s
  cursorPos: number; // 0..1 oscillating
  attackerLocked: boolean;
  attackerGrade: TimingGrade;
  defenderLocked: boolean;
  defenderGrade: TimingGrade;
}

export interface SideState {
  side: Side;
  deckId: string;
  cost: number;
  maxCost: number;
  sp: number;
  maxSp: number;
  earlyDeployClaimed: boolean;
  mainTacticsId: string;
  subTacticsId: string;
  mainTacticsUsed: boolean;
  subTacticsUsed: boolean;
  spRegenBoostRemaining: number;
  squadRushGauge: number; // 0..100
  squadRushActiveRemaining: number; // 0..30s
  squadRushUsed: boolean;
  squadSpAvailable: boolean;
  hasSquadLinkBonus: boolean;
  beatLevel: number; // 0..3
  beatBuffRemaining: number;
  activeLinks: ActiveLink[];
  // Match stats
  deploysCount: number;
  kills: number;
  structureDamage: number;
  spUsed: number;
  perfectTimings: number;
  abilitiesUsed: number;
  relocatesUsed: number;
}

export type BattleEventKind =
  | 'match_start'
  | 'deploy'
  | 'early_deploy_bonus'
  | 'attack'
  | 'damage'
  | 'guard'
  | 'dodge'
  | 'crit'
  | 'unit_destroyed'
  | 'unit_repaired'
  | 'structure_damage'
  | 'base_destroyed'
  | 'ability_used'
  | 'pilot_skill'
  | 'sp_start'
  | 'sp_resolve'
  | 'tactics_used'
  | 'defender_relocate'
  | 'climax_boost'
  | 'squad_rush'
  | 'beat_level_up'
  | 'map_event'
  | 'match_end';

export interface BattleEvent {
  seq: number;
  tick: number;
  timeRemaining: number;
  kind: BattleEventKind;
  side: Side;
  sourceUid?: string;
  sourceMsId?: string;
  sourcePilotId?: string;
  sourceX?: number;
  sourceY?: number;
  targetId?: string;
  targetX?: number;
  targetY?: number;
  headlineJp: string;
  headlineEn: string;
  detailEn: string;
  amount?: number;
  announce?: boolean; // true for Rule 40 FIFO banner announcements
}

export type Command =
  | { type: 'DEPLOY_UNIT'; side: Side; slotIndex: number; x: number; y: number }
  | { type: 'USE_ABILITY'; side: Side; slotIndex: number; targetX?: number; targetY?: number }
  | { type: 'USE_SP'; side: Side; slotIndex: number; usePartner?: boolean; useResonance?: boolean; useSquadSp?: boolean }
  | { type: 'LOCK_SP_TIMING'; side: Side }
  | { type: 'RELOCATE_DEFENDER'; side: Side; slotIndex: number; targetStructureKind: StructureKind }
  | { type: 'USE_TACTICS'; side: Side; slot: TacticsSlot }
  | { type: 'ACTIVATE_SQUAD_RUSH'; side: Side };

export interface CommandRejection {
  commandType: Command['type'];
  side: Side;
  reasonJp: string;
  reasonEn: string;
}

export interface GameState {
  version: number;
  seed: number;
  rng: RngState;
  tick: number;
  timeRemaining: number;
  maxTime: number;
  stageId: string;
  terrain: TerrainType;
  climaxBoost: boolean;
  finished: boolean;
  winner: Side | 'draw' | null;
  winReason: 'ship_destroyed' | 'force_gauge' | 'draw' | null;
  sides: Record<Side, SideState>;
  structures: StructureState[];
  units: UnitState[];
  drones: DroneState[];
  spDuel: SpDuelState | null;
  events: BattleEvent[];
  nextEventSeq: number;
  nextDroneSeq: number;
  // Replay & Drill support
  drillId: string | null;
  fastMode: boolean;
}

export interface DrillObjective {
  id: string;
  metric:
    | 'deploy'
    | 'early_deploy'
    | 'defender_relocate'
    | 'ability_used'
    | 'sp_used'
    | 'perfect_timing'
    | 'tactics_used'
    | 'squad_rush'
    | 'base_destroyed'
    | 'kill';
  labelJp: string;
  labelEn: string;
  target: number;
}

export interface DrillDef {
  id: string;
  number: number;
  titleJp: string;
  titleEn: string;
  subtitleEn: string;
  lessonType: 'anatomy_tour' | 'live_drill';
  playerDeckId: string;
  enemyDeckId: string;
  stageId: string;
  startingTime: number;
  startingCost: number;
  startingSp: number;
  startingRushGauge?: number;
  aiDifficulty: AIDifficulty | 'passive';
  tips: Array<{ jp: string; en: string }>;
  objectives: DrillObjective[];
  presetActions?: Array<{ side: Side; slotIndex: number; x: number; y: number }>;
}

export interface ChallengeDef {
  id: string;
  stars: number;
  titleJp: string;
  titleEn: string;
  descEn: string;
  enemyDeckId: string;
  stageId: string;
  difficulty: AIDifficulty;
  bonusObjectiveEn: string;
  rewardTickets: number;
}

export interface ReplayFrame {
  tick: number;
  commands: Command[];
}

export interface SaveEnvelope {
  game: 'gundam-arsenal-base';
  version: number;
  savedAt: string;
  setup: {
    playerDeck: DeckConfig;
    enemyDeck: DeckConfig;
    stageId: string;
    difficulty: AIDifficulty;
    mode: 'free' | 'rank' | 'challenge' | 'drill';
    drillId: string | null;
    challengeId: string | null;
  };
  seed: number;
  commandLog: ReplayFrame[];
  snapshot: GameState;
}
