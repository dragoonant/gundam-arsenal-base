import { getLinkById } from '../data/links';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import {
  AptitudeGrade,
  GameState,
  RoleType,
  Side,
  StructureKind,
  StructureState,
  TacticsSlot,
  TimingGrade,
  UnitState,
} from '../types/game';

export const DT = 0.1;
export const FIELD_W = 100;
export const FIELD_H = 100;
export const RANGE_UNIT = 7.5;
export const DEFENSE_ZONE_RADIUS = 10;
export const DEFENSE_ENGAGE_RADIUS = 27;
export const RELOCATE_COST = 3;
export const BASE_MAX_HP = 4200;
export const SHIP_MAX_HP = 5600;

export const APTITUDE_MULT: Record<AptitudeGrade, number> = {
  S: 1.1,
  A: 1.05,
  B: 1.0,
  C: 0.95,
};

export function enemyOf(side: Side): Side {
  return side === 'player' ? 'enemy' : 'player';
}

export function dist2D(ax: number, ay: number, bx: number, by: number): number {
  const dx = ax - bx;
  const dy = ay - by;
  return Math.sqrt(dx * dx + dy * dy);
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function isInApron(y: number): boolean {
  return y < 22 || y > 78;
}

export function sameSpace(ax: number, ay: number, bx: number, by: number): boolean {
  if (ay < 22 && by < 22) return true;
  if (ay > 78 && by > 78) return true;
  return laneOfX(ax) === laneOfX(bx);
}

export function laneOfX(x: number): 0 | 1 {
  return x < 50 ? 0 : 1;
}

export function getSideStructures(state: GameState, side: Side): StructureState[] {
  return state.structures.filter((s) => s.side === side);
}

export function getStructure(state: GameState, side: Side, kind: StructureKind): StructureState | undefined {
  return state.structures.find((s) => s.side === side && s.kind === kind);
}

export function getForceGauge(state: GameState, side: Side): number {
  const baseL = getStructure(state, side, 'base_left');
  const baseR = getStructure(state, side, 'base_right');
  const ship = getStructure(state, side, 'ship');
  const pctL = baseL && !baseL.destroyed ? (baseL.hp / baseL.maxHp) * 30 : 0;
  const pctR = baseR && !baseR.destroyed ? (baseR.hp / baseR.maxHp) * 30 : 0;
  const pctS = ship && !ship.destroyed ? (ship.hp / ship.maxHp) * 40 : 0;
  return Math.max(0, Math.min(100, Math.round((pctL + pctR + pctS) * 10) / 10));
}

export function isStructureDefended(state: GameState, structure: StructureState): boolean {
  if (structure.destroyed) return false;
  return state.units.some(
    (u) =>
      u.side === structure.side &&
      u.status === 'active' &&
      u.role === 'defense' &&
      u.stunRemaining <= 0 &&
      u.relocatingToStructureId === null &&
      u.guardedStructureId === structure.id &&
      dist2D(u.x, u.y, structure.x, structure.y) <= DEFENSE_ZONE_RADIUS + 1.5
  );
}

export function areBothBasesStanding(state: GameState, side: Side): boolean {
  const baseL = getStructure(state, side, 'base_left');
  const baseR = getStructure(state, side, 'base_right');
  return Boolean(baseL && !baseL.destroyed && baseR && !baseR.destroyed);
}

export interface EffectiveStats {
  mobility: number;
  ranged: number;
  melee: number;
  spPowerMult: number;
  dmgTakenMult: number;
  atkSpeedMult: number;
  weaponRange: number;
}

export function getEffectiveStats(state: GameState, unit: UnitState): EffectiveStats {
  const ms = getMsById(unit.msId);
  const sideState = state.sides[unit.side];
  const terrainMult = ms ? APTITUDE_MULT[ms.aptitude[state.terrain]] : 1.0;

  let mobMult = terrainMult;
  let rngMult = terrainMult;
  let melMult = terrainMult;
  let spMult = 1.0;
  let dmgTakenMult = 1.0;
  let atkSpeedMult = 1.0;

  // Active Link Abilities (multiplicative, uncapped per LINK-2)
  for (const activeLink of sideState.activeLinks) {
    if (!activeLink.memberSlots.includes(unit.slotIndex)) continue;
    const def = getLinkById(activeLink.linkId);
    if (!def) continue;
    const bonus = def.tier === 'medium' ? 1.2 : 1.1;
    if (def.stat === 'all') {
      mobMult *= bonus;
      rngMult *= bonus;
      melMult *= bonus;
    } else if (def.stat === 'mobility') mobMult *= bonus;
    else if (def.stat === 'ranged') rngMult *= bonus;
    else if (def.stat === 'melee') melMult *= bonus;
    else if (def.stat === 'spPower') spMult *= bonus;
    else if (def.stat === 'rushBoost') {
      mobMult *= 1.1;
      rngMult *= 1.1;
      melMult *= 1.1;
    }
  }

  // Squad Rush active team x1.20
  if (sideState.squadRushActiveRemaining > 0) {
    mobMult *= 1.2;
    rngMult *= 1.2;
    melMult *= 1.2;
    spMult *= 1.15;
  }

  // Echoes Beat Level aura (+10% attack/defense for 20s on rise)
  if (sideState.beatBuffRemaining > 0) {
    rngMult *= 1.1;
    melMult *= 1.1;
    dmgTakenMult *= 0.9;
  }

  // Berserk mode (Trans-Am / Alaya-Vijnana)
  if (unit.berserkActive) {
    mobMult *= 1.25;
    rngMult *= 1.35;
    melMult *= 1.35;
  }

  // Transform SP bonus
  if (unit.transformed) {
    mobMult *= 1.15;
    rngMult *= 1.15;
    melMult *= 1.15;
  }

  // Timed Buffs / Debuffs
  for (const b of unit.buffs) {
    if (b.stat === 'mobility') mobMult *= b.mult;
    else if (b.stat === 'ranged') rngMult *= b.mult;
    else if (b.stat === 'melee') melMult *= b.mult;
    else if (b.stat === 'spPower') spMult *= b.mult;
    else if (b.stat === 'dmgTaken') dmgTakenMult *= b.mult;
    else if (b.stat === 'atkSpeed') atkSpeedMult *= b.mult;
  }

  const baseRange = ms ? ms.mainWeaponRange : 2;
  const effectiveRange = unit.weaponBreakRemaining > 0 ? Math.max(1, baseRange - 2) : baseRange;

  return {
    mobility: Math.round(unit.baseMobility * mobMult),
    ranged: Math.round(unit.baseRanged * rngMult),
    melee: Math.round(unit.baseMelee * melMult),
    spPowerMult: spMult,
    dmgTakenMult: Math.max(0.25, dmgTakenMult),
    atkSpeedMult: Math.max(0.5, atkSpeedMult),
    weaponRange: effectiveRange * RANGE_UNIT,
  };
}

export function getRoleMultiplier(
  attackerRole: RoleType,
  targetKind: 'unit' | 'structure',
  targetRole?: RoleType
): number {
  if (targetKind === 'structure') {
    return attackerRole === 'suppression' ? 1.7 : 1.0;
  }
  if (!targetRole) return 1.0;
  if (attackerRole === 'annihilation' && targetRole === 'defense') return 2.0;
  if (attackerRole === 'defense' && targetRole === 'suppression') return 2.0;
  if (attackerRole === 'defense' && targetRole === 'annihilation') return 0.7;
  if (attackerRole === 'suppression' && targetRole === 'defense') return 0.7;
  return 1.0;
}

export function getLegalDeployBounds(
  state: GameState,
  side: Side,
  lane: 0 | 1
): { minY: number; maxY: number } {
  const opp = enemyOf(side);
  const oppBase = getStructure(state, opp, lane === 0 ? 'base_left' : 'base_right');
  const oppBaseDown = Boolean(oppBase?.destroyed);

  if (side === 'player') {
    return { minY: 10, maxY: oppBaseDown ? 68 : 48 };
  }
  return { minY: oppBaseDown ? 32 : 52, maxY: 90 };
}

export function canDeployUnit(
  state: GameState,
  side: Side,
  slotIndex: number,
  x: number,
  y: number
): { ok: boolean; reasonJp: string; reasonEn: string } {
  if (state.finished) return { ok: false, reasonJp: '試合終了', reasonEn: 'Match finished' };
  if (state.spDuel?.active) return { ok: false, reasonJp: '戦術技演出中', reasonEn: 'SP duel active' };
  const unit = state.units.find((u) => u.side === side && u.slotIndex === slotIndex);
  if (!unit) return { ok: false, reasonJp: 'ユニット不明', reasonEn: 'Unit not found' };
  if (unit.status !== 'ready') {
    return {
      ok: false,
      reasonJp: unit.status === 'repairing' ? '修理中' : '出撃中',
      reasonEn: unit.status === 'repairing' ? `Repairing (${Math.ceil(unit.repairRemaining)}s)` : 'Already deployed',
    };
  }
  if (state.sides[side].cost < unit.deployCost) {
    return {
      ok: false,
      reasonJp: `コスト不足 (必要 ${unit.deployCost})`,
      reasonEn: `Need ${unit.deployCost} Cost (have ${Math.floor(state.sides[side].cost)})`,
    };
  }
  const lane = laneOfX(x);
  const bounds = getLegalDeployBounds(state, side, lane);
  if (x < 4 || x > 96 || y < bounds.minY || y > bounds.maxY) {
    return { ok: false, reasonJp: '出撃エリア外', reasonEn: 'Outside legal deployment zone' };
  }
  return { ok: true, reasonJp: '', reasonEn: '' };
}

export function findNearestStructureForDefense(
  state: GameState,
  side: Side,
  x: number,
  y: number
): StructureState | undefined {
  const standing = getSideStructures(state, side).filter((s) => !s.destroyed);
  if (standing.length === 0) return undefined;
  let best = standing[0];
  let bestD = dist2D(x, y, best.x, best.y);
  for (let i = 1; i < standing.length; i++) {
    const d = dist2D(x, y, standing[i].x, standing[i].y);
    if (d < bestD) {
      bestD = d;
      best = standing[i];
    }
  }
  return best;
}

export function previewDeployLock(
  state: GameState,
  side: Side,
  slotIndex: number,
  x: number,
  y: number
): { targetType: 'unit' | 'structure' | 'none'; targetId: string | null; targetX: number; targetY: number } {
  const unit = state.units.find((u) => u.side === side && u.slotIndex === slotIndex);
  if (!unit) return { targetType: 'none', targetId: null, targetX: x, targetY: y };
  const lane = laneOfX(x);
  const opp = enemyOf(side);

  if (unit.role === 'defense') {
    const guard = findNearestStructureForDefense(state, side, x, y);
    if (guard) return { targetType: 'structure', targetId: guard.id, targetX: guard.x, targetY: guard.y };
    return { targetType: 'none', targetId: null, targetX: x, targetY: y };
  }

  if (unit.role === 'annihilation') {
    const enemies = state.units.filter(
      (e) =>
        e.side === opp &&
        e.status === 'active' &&
        e.stealthRemaining <= 0 &&
        !e.relocatingToStructureId &&
        sameSpace(x, y, e.x, e.y)
    );
    if (enemies.length > 0) {
      let best = enemies[0];
      let bestD = dist2D(x, y, best.x, best.y);
      for (const e of enemies) {
        const d = dist2D(x, y, e.x, e.y);
        if (d < bestD) {
          bestD = d;
          best = e;
        }
      }
      return { targetType: 'unit', targetId: best.uid, targetX: best.x, targetY: best.y };
    }
  }

  // Suppression or Annihilation with clear lane -> nearest standing enemy structure in lane or ship
  const laneBase = getStructure(state, opp, lane === 0 ? 'base_left' : 'base_right');
  if (laneBase && !laneBase.destroyed) {
    return { targetType: 'structure', targetId: laneBase.id, targetX: laneBase.x, targetY: laneBase.y };
  }
  const ship = getStructure(state, opp, 'ship');
  if (ship && !ship.destroyed) {
    return { targetType: 'structure', targetId: ship.id, targetX: ship.x, targetY: ship.y };
  }
  return { targetType: 'none', targetId: null, targetX: x, targetY: y };
}

export function canUseAbility(
  state: GameState,
  side: Side,
  slotIndex: number
): { ok: boolean; reasonJp: string; reasonEn: string } {
  if (state.finished || state.spDuel?.active) return { ok: false, reasonJp: '発動不可', reasonEn: 'Unavailable right now' };
  const unit = state.units.find((u) => u.side === side && u.slotIndex === slotIndex);
  if (!unit || unit.status !== 'active') return { ok: false, reasonJp: '未出撃', reasonEn: 'Unit not active' };
  if (unit.stunRemaining > 0) return { ok: false, reasonJp: 'スタン中', reasonEn: 'Unit is stunned' };
  const ms = getMsById(unit.msId);
  if (!ms?.ability || ms.ability.autoOnDeploy) {
    return { ok: false, reasonJp: '手動アビリティなし', reasonEn: 'No manual MS Ability' };
  }
  if (unit.abilityCooldown > 0) {
    return {
      ok: false,
      reasonJp: `クールタイム ${Math.ceil(unit.abilityCooldown)}s`,
      reasonEn: `Cooldown ${Math.ceil(unit.abilityCooldown)}s`,
    };
  }
  if (state.sides[side].cost < ms.ability.cost) {
    return {
      ok: false,
      reasonJp: `コスト不足 (${ms.ability.cost})`,
      reasonEn: `Need ${ms.ability.cost} Cost`,
    };
  }
  if (ms.ability.kind === 'summon_drones') {
    const ownDrones = state.drones.filter((d) => d.side === side).length;
    if (ownDrones >= 3) {
      return { ok: false, reasonJp: '増援上限 (3機)', reasonEn: 'Max 3 drones active' };
    }
  }
  if (ms.ability.kind === 'focus_order' && unit.targetType !== 'unit') {
    return { ok: false, reasonJp: '敵MSをロック必須', reasonEn: 'Must lock an enemy unit' };
  }
  const needsTarget = !['self_buff', 'ally_heal', 'summon_drones', 'barrier_shield', 'taunt_guard', 'map_barrage', 'teleport_strike'].includes(ms.ability.kind);
  if (needsTarget) {
    if (!unit.targetId || unit.targetType === 'none') {
      return { ok: false, reasonJp: 'ロックオン対象なし', reasonEn: 'No locked target' };
    }
    let tx = unit.x;
    let ty = unit.y;
    if (unit.targetType === 'unit') {
      const t = state.units.find((u) => u.uid === unit.targetId && u.status === 'active');
      if (!t) return { ok: false, reasonJp: '対象消失', reasonEn: 'Target lost' };
      tx = t.x;
      ty = t.y;
    } else {
      const s = state.structures.find((st) => st.id === unit.targetId && !st.destroyed);
      if (!s) return { ok: false, reasonJp: '対象破壊済', reasonEn: 'Target destroyed' };
      tx = s.x;
      ty = s.y;
    }
    const maxAbilRange = Math.max(16, ms.ability.range * RANGE_UNIT + 5);
    if (dist2D(unit.x, unit.y, tx, ty) > maxAbilRange) {
      return { ok: false, reasonJp: 'アビリティ射程外', reasonEn: 'Target out of ability range' };
    }
  }
  return { ok: true, reasonJp: '', reasonEn: '' };
}

export function canUsePartnerSp(state: GameState, unit: UnitState): boolean {
  const ms = getMsById(unit.msId);
  if (!ms?.sp.partnerMsId || unit.partnerSpUsedThisSortie) return false;
  return state.units.some(
    (ally) => ally.side === unit.side && ally.status === 'active' && ally.msId === ms.sp.partnerMsId
  );
}

export function canUseSp(
  state: GameState,
  side: Side,
  slotIndex: number,
  options?: { usePartner?: boolean; useResonance?: boolean; useSquadSp?: boolean }
): { ok: boolean; spCost: number; reasonJp: string; reasonEn: string } {
  if (state.finished || state.spDuel?.active) {
    return { ok: false, spCost: 2, reasonJp: '発動不可', reasonEn: 'Unavailable right now' };
  }
  const unit = state.units.find((u) => u.side === side && u.slotIndex === slotIndex);
  if (!unit || unit.status !== 'active') {
    return { ok: false, spCost: 2, reasonJp: '未出撃', reasonEn: 'Unit not active' };
  }
  if (unit.stunRemaining > 0) {
    return { ok: false, spCost: 2, reasonJp: 'スタン中', reasonEn: 'Unit is stunned' };
  }
  const ms = getMsById(unit.msId);
  if (!ms) return { ok: false, spCost: 2, reasonJp: 'MS不明', reasonEn: 'MS missing' };

  const sideState = state.sides[side];
  const isSquadSp = Boolean(options?.useSquadSp && sideState.squadRushActiveRemaining > 0 && sideState.squadSpAvailable);
  const isPartner = Boolean(options?.usePartner && canUsePartnerSp(state, unit));
  const spCost = isSquadSp ? 3 : isPartner ? Math.max(3, ms.sp.cost) : ms.sp.cost;

  if (options?.useResonance && sideState.beatLevel < 2) {
    return { ok: false, spCost, reasonJp: 'ビートLv2以上必要', reasonEn: 'Requires Beat Level 2+' };
  }
  if (sideState.sp < spCost) {
    return {
      ok: false,
      spCost,
      reasonJp: `SP不足 (必要 ${spCost})`,
      reasonEn: `Need ${spCost} SP (have ${sideState.sp.toFixed(1)})`,
    };
  }
  if (!unit.targetId || unit.targetType === 'none') {
    return { ok: false, spCost, reasonJp: '対象なし', reasonEn: 'No locked target' };
  }

  // Range check for SP
  let tx = unit.x;
  let ty = unit.y;
  if (unit.targetType === 'unit') {
    const t = state.units.find((u) => u.uid === unit.targetId && u.status === 'active');
    if (!t) return { ok: false, spCost, reasonJp: '対象消失', reasonEn: 'Target lost' };
    tx = t.x;
    ty = t.y;
  } else {
    const s = state.structures.find((st) => st.id === unit.targetId && !st.destroyed);
    if (!s) return { ok: false, spCost, reasonJp: '対象消失', reasonEn: 'Target destroyed' };
    tx = s.x;
    ty = s.y;
  }
  const spRange = Math.max(22, ms.sp.range * RANGE_UNIT + 8);
  if (dist2D(unit.x, unit.y, tx, ty) > spRange) {
    return { ok: false, spCost, reasonJp: '射程外', reasonEn: 'Target out of SP range' };
  }

  return { ok: true, spCost, reasonJp: '', reasonEn: '' };
}

export function canRelocateDefender(
  state: GameState,
  side: Side,
  slotIndex: number,
  targetStructureKind: StructureKind
): { ok: boolean; reasonJp: string; reasonEn: string } {
  if (state.finished || state.spDuel?.active) return { ok: false, reasonJp: '移動不可', reasonEn: 'Unavailable' };
  const unit = state.units.find((u) => u.side === side && u.slotIndex === slotIndex);
  if (!unit || unit.status !== 'active') return { ok: false, reasonJp: '未出撃', reasonEn: 'Unit not active' };
  if (unit.role !== 'defense') return { ok: false, reasonJp: '防衛専用', reasonEn: 'Defense role only' };
  if (unit.stunRemaining > 0) return { ok: false, reasonJp: 'スタン中', reasonEn: 'Unit is stunned' };
  if (state.sides[side].cost < RELOCATE_COST) {
    return { ok: false, reasonJp: `コスト不足 (${RELOCATE_COST})`, reasonEn: `Need ${RELOCATE_COST} Cost` };
  }
  const dest = getStructure(state, side, targetStructureKind);
  if (!dest || dest.destroyed) return { ok: false, reasonJp: '拠点破壊済', reasonEn: 'Structure destroyed' };
  if (unit.guardedStructureId === dest.id && unit.relocatingToStructureId === null) {
    return { ok: false, reasonJp: '既に防衛中', reasonEn: 'Already guarding this structure' };
  }
  return { ok: true, reasonJp: '', reasonEn: '' };
}

export function canUseTactics(
  state: GameState,
  side: Side,
  slot: TacticsSlot
): { ok: boolean; reasonJp: string; reasonEn: string } {
  if (state.finished || state.spDuel?.active) return { ok: false, reasonJp: '発動不可', reasonEn: 'Unavailable' };
  const s = state.sides[side];
  const used = slot === 'main' ? s.mainTacticsUsed : s.subTacticsUsed;
  if (used) return { ok: false, reasonJp: '使用済', reasonEn: 'Already used' };
  const id = slot === 'main' ? s.mainTacticsId : s.subTacticsId;
  const card = getTacticsById(id);
  if (!card) return { ok: false, reasonJp: '作戦なし', reasonEn: 'Missing tactics card' };
  if (card.effectKind === 'repair_cut_all') {
    const anyRep = state.units.some((u) => u.side === side && u.status === 'repairing');
    if (!anyRep) return { ok: false, reasonJp: '修理中ユニットなし', reasonEn: 'No repairing units' };
  } else if (
    card.effectKind === 'team_atk_buff' ||
    card.effectKind === 'focus_blitz' ||
    card.effectKind === 'quick_recall'
  ) {
    const anyAct = state.units.some((u) => u.side === side && u.status === 'active');
    if (!anyAct) return { ok: false, reasonJp: '出撃中ユニットなし', reasonEn: 'No active allied units' };
  } else if (card.effectKind === 'enemy_atk_debuff') {
    const anyEnemy = state.units.some((u) => u.side === enemyOf(side) && u.status === 'active');
    if (!anyEnemy) return { ok: false, reasonJp: '敵ユニットなし', reasonEn: 'No active enemy units' };
  }
  return { ok: true, reasonJp: '', reasonEn: '' };
}

export function canActivateSquadRush(
  state: GameState,
  side: Side
): { ok: boolean; reasonJp: string; reasonEn: string } {
  if (state.finished || state.spDuel?.active) return { ok: false, reasonJp: '発動不可', reasonEn: 'Unavailable' };
  const s = state.sides[side];
  if (s.squadRushUsed) return { ok: false, reasonJp: '発動済', reasonEn: 'Already used this match' };
  if (s.squadRushGauge < 100) {
    return {
      ok: false,
      reasonJp: `ゲージ ${Math.floor(s.squadRushGauge)}%`,
      reasonEn: `Gauge at ${Math.floor(s.squadRushGauge)}%`,
    };
  }
  return { ok: true, reasonJp: '', reasonEn: '' };
}

export function evaluateTimingCursor(cursorPos: number): TimingGrade {
  // Center 0.50 is dead-center PERFECT zone
  const d = Math.abs(cursorPos - 0.5);
  if (d <= 0.11) return 'perfect';
  if (d <= 0.24) return 'good';
  return 'miss';
}

export function getUnitDisplayNames(unit: UnitState): {
  msJp: string;
  msEn: string;
  pilotJp: string;
  pilotEn: string;
} {
  const ms = getMsById(unit.msId);
  const pilot = getPilotById(unit.pilotId);
  return {
    msJp: ms?.nameJp ?? unit.msId,
    msEn: ms?.nameEn ?? unit.msId,
    pilotJp: pilot?.nameJp ?? unit.pilotId,
    pilotEn: pilot?.nameEn ?? unit.pilotId,
  };
}
