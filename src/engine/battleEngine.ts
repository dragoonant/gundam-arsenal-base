import { getStageById } from '../data/decks';
import { computeActiveLinks, getLinkById } from '../data/links';
import { getMsById } from '../data/mobileSuits';
import { getPilotById } from '../data/pilots';
import { getTacticsById } from '../data/tactics';
import {
  ActiveBuff,
  BattleEvent,
  BattleEventKind,
  Command,
  CommandRejection,
  DeckConfig,
  GameState,
  PilotSkillTrigger,
  Side,
  SideState,
  StructureState,
  TimingGrade,
  UnitState,
} from '../types/game';
import {
  areBothBasesStanding,
  BASE_MAX_HP,
  canActivateSquadRush,
  canDeployUnit,
  canRelocateDefender,
  canUseAbility,
  canUsePartnerSp,
  canUseSp,
  canUseTactics,
  clamp,
  DEFENSE_ENGAGE_RADIUS,
  DEFENSE_ZONE_RADIUS,
  dist2D,
  DT,
  enemyOf,
  evaluateTimingCursor,
  findNearestStructureForDefense,
  getEffectiveStats,
  getForceGauge,
  getRoleMultiplier,
  getStructure,
  getUnitDisplayNames,
  isInApron,
  isStructureDefended,
  laneOfX,
  RELOCATE_COST,
  sameSpace,
  SHIP_MAX_HP,
} from './query';
import { createRng, nextFloat } from './rng';

export interface CreateGameOptions {
  seed: number;
  playerDeck: DeckConfig;
  enemyDeck: DeckConfig;
  stageId: string;
  startingTime?: number;
  startingCost?: number;
  startingSp?: number;
  startingRushGauge?: number;
  enableMapEvent?: boolean;
  drillId?: string | null;
  fastMode?: boolean;
}

function makeStructures(side: Side): StructureState[] {
  const isPlayer = side === 'player';
  const baseY = isPlayer ? 30 : 70;
  const shipY = isPlayer ? 8 : 92;
  return [
    {
      id: `${side}_base_left`,
      side,
      kind: 'base_left',
      lane: 0,
      x: 25,
      y: baseY,
      hp: BASE_MAX_HP,
      maxHp: BASE_MAX_HP,
      destroyed: false,
      turretCooldown: 0,
      shieldRemaining: 0,
    },
    {
      id: `${side}_base_right`,
      side,
      kind: 'base_right',
      lane: 1,
      x: 75,
      y: baseY,
      hp: BASE_MAX_HP,
      maxHp: BASE_MAX_HP,
      destroyed: false,
      turretCooldown: 0,
      shieldRemaining: 0,
    },
    {
      id: `${side}_ship`,
      side,
      kind: 'ship',
      lane: -1,
      x: 50,
      y: shipY,
      hp: SHIP_MAX_HP,
      maxHp: SHIP_MAX_HP,
      destroyed: false,
      turretCooldown: 0,
      shieldRemaining: 0,
    },
  ];
}

function makeSideUnits(side: Side, deck: DeckConfig, activeLinks: ReturnType<typeof computeActiveLinks>): UnitState[] {
  return deck.units.map((slot, slotIndex) => {
    const ms = getMsById(slot.msId)!;
    const pilot = getPilotById(slot.pilotId)!;
    let hpMult = 1.0;
    for (const al of activeLinks) {
      if (!al.memberSlots.includes(slotIndex)) continue;
      const def = getLinkById(al.linkId);
      if (def?.stat === 'hp') hpMult *= def.tier === 'medium' ? 1.2 : 1.1;
    }
    const maxHp = Math.round((ms.hp + pilot.hp) * 2.2 * hpMult);
    return {
      uid: `${side}_u${slotIndex}`,
      side,
      slotIndex,
      msId: ms.id,
      pilotId: pilot.id,
      role: pilot.role,
      combatType: ms.combatType,
      status: 'ready',
      lane: slotIndex % 2 === 0 ? 0 : 1,
      x: side === 'player' ? 25 : 75,
      y: side === 'player' ? 12 : 88,
      facing: side === 'player' ? -Math.PI / 2 : Math.PI / 2,
      hp: maxHp,
      maxHp,
      baseMobility: ms.mobility + pilot.mobility,
      baseRanged: ms.ranged + pilot.ranged,
      baseMelee: ms.melee + pilot.melee,
      deployCost: ms.cost + pilot.cost,
      deployTimer: 0,
      repairRemaining: 0,
      repairMax: 30,
      attackCooldown: 0,
      abilityCooldown: 0,
      pilotSkillCooldown: 0,
      pilotSkillUsedThisSortie: false,
      partnerSpUsedThisSortie: false,
      transformed: false,
      periodicTimer: 0,
      flinchRemaining: 0,
      stunRemaining: 0,
      stealthRemaining: 0,
      tauntRemaining: 0,
      weaponBreakRemaining: 0,
      undyingRemaining: 0,
      undyingAvailable: ms.ability?.kind === 'undying_will',
      berserkActive: false,
      barrierHp: 0,
      focusTargetUid: null,
      focusRemaining: 0,
      targetType: 'none',
      targetId: null,
      guardedStructureId: null,
      relocatingToStructureId: null,
      lastAttackTick: -999,
      lastHitTick: -999,
      buffs: [],
    };
  });
}

function makeSideState(side: Side, deck: DeckConfig, startCost: number, startSp: number, startRush: number): SideState {
  const activeLinks = computeActiveLinks(deck);
  const hasSquadLinkBonus = activeLinks.some((a) => a.linkId === 'link_squad_rush');
  return {
    side,
    deckId: deck.id,
    cost: startCost,
    maxCost: 25,
    sp: startSp,
    maxSp: 5,
    earlyDeployClaimed: false,
    mainTacticsId: deck.mainTacticsId,
    subTacticsId: deck.subTacticsId,
    mainTacticsUsed: false,
    subTacticsUsed: false,
    spRegenBoostRemaining: 0,
    squadRushGauge: startRush,
    squadRushActiveRemaining: 0,
    squadRushUsed: false,
    squadSpAvailable: false,
    hasSquadLinkBonus,
    beatLevel: 0,
    beatBuffRemaining: 0,
    activeLinks,
    deploysCount: 0,
    kills: 0,
    structureDamage: 0,
    spUsed: 0,
    perfectTimings: 0,
    abilitiesUsed: 0,
    relocatesUsed: 0,
  };
}

function emit(
  state: GameState,
  kind: BattleEventKind,
  side: Side,
  headlineJp: string,
  headlineEn: string,
  detailEn: string,
  extra?: Partial<BattleEvent>
): void {
  const ev: BattleEvent = {
    seq: state.nextEventSeq++,
    tick: state.tick,
    timeRemaining: Math.round(state.timeRemaining * 10) / 10,
    kind,
    side,
    headlineJp,
    headlineEn,
    detailEn,
    ...extra,
  };
  state.events.push(ev);
  if (state.events.length > 260) {
    state.events.splice(0, state.events.length - 260);
  }
}

export function createGameState(options: CreateGameOptions): GameState {
  const stage = getStageById(options.stageId);
  const rng = createRng(options.seed);
  const startTime = options.startingTime ?? 180;
  const startCost = options.startingCost ?? 15;
  const startSp = options.startingSp ?? 0;
  const startRush = options.startingRushGauge ?? 0;

  const pSide = makeSideState('player', options.playerDeck, startCost, startSp, startRush);
  const eSide = makeSideState('enemy', options.enemyDeck, startCost, startSp, 0);

  const structures = [...makeStructures('player'), ...makeStructures('enemy')];
  const units = [
    ...makeSideUnits('player', options.playerDeck, pSide.activeLinks),
    ...makeSideUnits('enemy', options.enemyDeck, eSide.activeLinks),
  ];

  const state: GameState = {
    version: 1,
    seed: options.seed,
    rng,
    tick: 0,
    timeRemaining: startTime,
    maxTime: 180,
    stageId: stage.id,
    terrain: stage.terrain,
    climaxBoost: startTime <= 60,
    finished: false,
    winner: null,
    winReason: null,
    sides: { player: pSide, enemy: eSide },
    structures,
    units,
    drones: [],
    spDuel: null,
    events: [],
    nextEventSeq: 1,
    nextDroneSeq: 1,
    drillId: options.drillId ?? null,
    fastMode: Boolean(options.fastMode),
  };

  // Optional FIELD-6 Map Event (15% chance when enabled)
  if (options.enableMapEvent && nextFloat(state.rng) < 0.15) {
    const laneKind = nextFloat(state.rng) < 0.5 ? 'base_left' : 'base_right';
    for (const s of state.structures) {
      if (s.kind === laneKind) {
        s.hp = Math.round(s.maxHp * 0.5);
      }
    }
    emit(
      state,
      'map_event',
      'player',
      'マップイベント発生！',
      'MAP EVENT: PRE-DAMAGED BASES',
      `${laneKind === 'base_left' ? 'Left' : 'Right'} Bases start at 50% HP on both sides!`,
      { announce: true }
    );
  }

  emit(
    state,
    'match_start',
    'player',
    '作戦開始！',
    'SORTIE COMMENCE!',
    `Stage: ${stage.nameEn} (${stage.terrain.toUpperCase()}). Deploy within counts 180–175 for +2 Early-Deploy Cost!`,
    { announce: false }
  );

  return state;
}

function addBuff(unit: UnitState, buff: ActiveBuff): void {
  // Active Barrier grants debuff immunity (COMBAT-5)
  if (buff.kind === 'blue' && unit.barrierHp > 0) return;
  unit.buffs.push(buff);
}

function addRushGauge(state: GameState, side: Side, amount: number): void {
  const s = state.sides[side];
  if (s.squadRushUsed || s.squadRushActiveRemaining > 0) return;
  const mult = s.hasSquadLinkBonus ? 1.35 : 1.0;
  s.squadRushGauge = Math.min(100, s.squadRushGauge + amount * mult);
}

function triggerPilotSkill(state: GameState, unit: UnitState, trigger: PilotSkillTrigger): void {
  if (unit.status !== 'active') return;
  const pilot = getPilotById(unit.pilotId);
  if (!pilot || pilot.skill.trigger !== trigger) return;
  const sk = pilot.skill;
  if (sk.oncePerSortie && unit.pilotSkillUsedThisSortie) return;
  if (unit.pilotSkillCooldown > 0) return;
  // Cap permanent periodic_30s stacks at 3 (per pilot skill spec)
  if (sk.trigger === 'periodic_30s' && sk.duration < 0) {
    const existingStacks = unit.buffs.filter((b) => b.kind === 'purple' && b.sourceNameEn === sk.nameEn && b.stat === 'ranged').length;
    if (existingStacks >= 3) return;
  }

  unit.pilotSkillCooldown = sk.cooldown;
  unit.pilotSkillUsedThisSortie = true;

  const mult = sk.tier === 'large' ? 1.28 : sk.tier === 'medium' ? 1.2 : 1.1;
  const kind: ActiveBuff['kind'] = sk.duration < 0 ? 'purple' : 'red';

  if (sk.statTarget === 'all') {
    addBuff(unit, { id: `${sk.id}_m_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'mobility', mult, remaining: sk.duration });
    addBuff(unit, { id: `${sk.id}_r_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'ranged', mult, remaining: sk.duration });
    addBuff(unit, { id: `${sk.id}_k_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'melee', mult, remaining: sk.duration });
  } else if (sk.statTarget === 'ranged' || sk.statTarget === 'melee' || sk.statTarget === 'mobility' || sk.statTarget === 'spPower') {
    addBuff(unit, { id: `${sk.id}_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: sk.statTarget, mult, remaining: sk.duration });
  } else if (sk.statTarget === 'dmgReduce') {
    const redMult = sk.tier === 'large' ? 0.7 : sk.tier === 'medium' ? 0.78 : 0.85;
    addBuff(unit, { id: `${sk.id}_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'dmgTaken', mult: redMult, remaining: sk.duration });
  } else if (sk.statTarget === 'repairCut') {
    unit.repairMax = Math.max(12, unit.repairMax - (sk.value ?? 5));
  } else if (sk.statTarget === 'enemyAtkDown') {
    const opp = enemyOf(unit.side);
    const debuff = sk.tier === 'medium' ? 0.85 : 0.9;
    for (const e of state.units) {
      if (e.side === opp && e.status === 'active') {
        addBuff(e, { id: `${sk.id}_r_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind: 'blue', stat: 'ranged', mult: debuff, remaining: sk.duration });
        addBuff(e, { id: `${sk.id}_m_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind: 'blue', stat: 'melee', mult: debuff, remaining: sk.duration });
      }
    }
  } else if (sk.statTarget === 'rushFill') {
    addRushGauge(state, unit.side, sk.value ?? 10);
    addBuff(unit, { id: `${sk.id}_r_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'ranged', mult: 1.15, remaining: sk.duration });
    addBuff(unit, { id: `${sk.id}_m_${state.tick}`, sourceNameJp: sk.nameJp, sourceNameEn: sk.nameEn, kind, stat: 'melee', mult: 1.15, remaining: sk.duration });
  }

  const names = getUnitDisplayNames(unit);
  emit(
    state,
    'pilot_skill',
    unit.side,
    `PLスキル発動：${sk.nameJp}`,
    `PILOT SKILL: ${sk.nameEn}`,
    `${names.pilotEn} (${names.msEn}) — ${sk.descEn}`,
    {
      sourceUid: unit.uid,
      sourceMsId: unit.msId,
      sourcePilotId: unit.pilotId,
      sourceX: unit.x,
      sourceY: unit.y,
      announce: unit.side === 'player',
    }
  );
}

function applyDamageToUnit(
  state: GameState,
  attackerSide: Side,
  attackerUid: string | undefined,
  attackerRole: UnitState['role'] | null,
  target: UnitState,
  rawDamage: number,
  options?: { isSp?: boolean; isMelee?: boolean; pierceGuard?: boolean; forceCrit?: boolean; addRepairSec?: number }
): { dealt: number; guarded: boolean; dodged: boolean; crit: boolean; destroyed: boolean } {
  if (target.status !== 'active') return { dealt: 0, guarded: false, dodged: false, crit: false, destroyed: false };

  const targetMs = getMsById(target.msId);
  const targetEff = getEffectiveStats(state, target);
  let dmg = rawDamage;

  // Dodge roll (not for SP attacks)
  if (!options?.isSp && !target.berserkActive && target.stunRemaining <= 0) {
    let dodgeChance = clamp((targetEff.mobility - 220) / 2600, 0.03, 0.18);
    if (target.combatType === 'mobile' && !options?.isMelee) dodgeChance += 0.06;
    if (nextFloat(state.rng) < dodgeChance) {
      return { dealt: 0, guarded: false, dodged: true, crit: false, destroyed: false };
    }
  }

  // Role multiplier
  const roleMult = attackerRole ? getRoleMultiplier(attackerRole, 'unit', target.role) : 1.0;

  // Crit roll (ignores negative role mult 0.7)
  const crit = Boolean(options?.forceCrit || nextFloat(state.rng) < 0.08);
  const effectiveRoleMult = crit && roleMult < 1 ? 1.0 : roleMult;
  dmg *= effectiveRoleMult * (crit ? 1.5 : 1.0);

  // Guard roll (disabled while stunned, berserk, or pierceGuard)
  let guarded = false;
  if (!options?.pierceGuard && !target.berserkActive && target.stunRemaining <= 0) {
    const hasShield = Boolean(targetMs?.hasShield);
    const guardChance = hasShield ? 0.28 : 0.12;
    if (nextFloat(state.rng) < guardChance) {
      guarded = true;
      dmg *= hasShield ? 0.3 : 0.7;
    }
  }

  dmg *= targetEff.dmgTakenMult;
  let finalDmg = Math.max(12, Math.round(dmg));

  // Stealth breaks on taking damage
  if (target.stealthRemaining > 0) target.stealthRemaining = 0;

  // Barrier absorbs damage first
  if (target.barrierHp > 0) {
    const absorbed = Math.min(target.barrierHp, finalDmg);
    target.barrierHp -= absorbed;
    finalDmg -= absorbed;
  }

  const prevHpPct = target.hp / target.maxHp;
  target.hp -= finalDmg;
  target.lastHitTick = state.tick;

  // Flinch (unless Squad Rush flinch immunity)
  if (state.sides[target.side].squadRushActiveRemaining <= 0 && !options?.isSp) {
    target.flinchRemaining = Math.max(target.flinchRemaining, options?.isMelee ? 0.4 : 0.2);
  }

  // Undying Will check
  if (target.hp <= 0 && (target.undyingRemaining > 0 || target.undyingAvailable)) {
    if (target.undyingAvailable && target.undyingRemaining <= 0) {
      target.undyingAvailable = false;
      target.undyingRemaining = 5.0;
    }
    target.hp = 1;
    return { dealt: finalDmg, guarded, dodged: false, crit, destroyed: false };
  }

  // Below 50% HP pilot skill trigger
  if (prevHpPct > 0.5 && target.hp > 0 && target.hp / target.maxHp <= 0.5) {
    triggerPilotSkill(state, target, 'hp_below_50');
  }

  if (target.hp <= 0) {
    target.hp = 0;
    target.status = 'repairing';
    const extraRepair = (target.berserkActive ? 8 : 0) + (options?.addRepairSec ?? 0);
    target.repairRemaining = target.repairMax + extraRepair;
    target.targetId = null;
    target.targetType = 'none';
    target.guardedStructureId = null;
    target.relocatingToStructureId = null;
    target.berserkActive = false;
    target.transformed = false;
    target.buffs = [];
    target.barrierHp = 0;
    target.stealthRemaining = 0;
    target.tauntRemaining = 0;
    target.stunRemaining = 0;

    state.sides[attackerSide].kills += 1;
    addRushGauge(state, attackerSide, 12);

    const names = getUnitDisplayNames(target);
    emit(
      state,
      'unit_destroyed',
      attackerSide,
      `撃破！${names.msJp}`,
      `UNIT DESTROYED: ${names.msEn}`,
      `${names.msEn} (${names.pilotEn}) retreats for ${Math.ceil(target.repairRemaining)}s Repair.`,
      {
        sourceUid: attackerUid,
        targetId: target.uid,
        targetX: target.x,
        targetY: target.y,
        sourceMsId: target.msId,
        announce: true,
      }
    );

    // Trigger attacker on_kill
    if (attackerUid) {
      const killer = state.units.find((u) => u.uid === attackerUid && u.status === 'active');
      if (killer) triggerPilotSkill(state, killer, 'on_kill');
    }

    // Trigger allies' on_ally_retreat
    for (const ally of state.units) {
      if (ally.side === target.side && ally.status === 'active' && ally.uid !== target.uid) {
        triggerPilotSkill(state, ally, 'on_ally_retreat');
      }
    }

    // Clear enemy locks pointing to this destroyed unit
    for (const u of state.units) {
      if (u.targetId === target.uid) {
        u.targetId = null;
        u.targetType = 'none';
      }
    }

    return { dealt: finalDmg, guarded, dodged: false, crit, destroyed: true };
  }

  return { dealt: finalDmg, guarded, dodged: false, crit, destroyed: false };
}

function applyDamageToStructure(
  state: GameState,
  attackerSide: Side,
  attackerRole: UnitState['role'] | null,
  structure: StructureState,
  rawDamage: number,
  sourceUid?: string
): { dealt: number; destroyed: boolean } {
  if (structure.destroyed) return { dealt: 0, destroyed: false };

  let dmg = rawDamage;
  if (attackerRole) dmg *= getRoleMultiplier(attackerRole, 'structure');

  // Defender x0.20 Aura (ROLE-3)
  if (isStructureDefended(state, structure)) {
    dmg *= 0.2;
  }

  // Battleship protection while both allied Bases stand (FIELD-4)
  if (structure.kind === 'ship' && areBothBasesStanding(state, structure.side)) {
    dmg *= 0.25;
  }

  // Fortress Barrier Tactics (-65%)
  if (structure.shieldRemaining > 0) {
    dmg *= 0.35;
  }

  const finalDmg = Math.max(8, Math.round(dmg));
  structure.hp = Math.max(0, structure.hp - finalDmg);
  state.sides[attackerSide].structureDamage += finalDmg;

  emit(
    state,
    'structure_damage',
    attackerSide,
    structure.kind === 'ship' ? '戦艦ダメージ' : '拠点ダメージ',
    structure.kind === 'ship' ? 'BATTLESHIP HIT' : 'BASE HIT',
    `${structure.side.toUpperCase()} ${structure.kind.replace('_', ' ')} took ${finalDmg} damage (${Math.round((structure.hp / structure.maxHp) * 100)}% HP left).`,
    {
      sourceUid,
      targetId: structure.id,
      targetX: structure.x,
      targetY: structure.y,
      amount: finalDmg,
    }
  );

  // Check Climax Boost trigger: Battleship <= 50% HP
  if (!state.climaxBoost && structure.kind === 'ship' && structure.hp / structure.maxHp <= 0.5) {
    activateClimaxBoost(state, 'Battleship reached 50% HP!');
  }

  if (structure.hp <= 0) {
    structure.destroyed = true;
    addRushGauge(state, attackerSide, 16);

    if (structure.kind === 'ship') {
      state.finished = true;
      state.winner = attackerSide;
      state.winReason = 'ship_destroyed';
      emit(
        state,
        'match_end',
        attackerSide,
        attackerSide === 'player' ? '戦艦撃沈・勝利！' : '味方戦艦撃沈・敗北',
        attackerSide === 'player' ? 'VICTORY — BATTLESHIP SUNK!' : 'DEFEAT — BATTLESHIP LOST',
        `${attackerSide === 'player' ? 'Player' : 'Enemy'} sank the opposing Battleship!`,
        { targetId: structure.id, targetX: structure.x, targetY: structure.y, announce: true }
      );
      return { dealt: finalDmg, destroyed: true };
    } else {
      emit(
        state,
        'base_destroyed',
        attackerSide,
        '拠点破壊！',
        'BASE DESTROYED! (-30% FORCE)',
        `${structure.side === 'enemy' ? 'Enemy' : 'Allied'} ${structure.kind === 'base_left' ? 'Left' : 'Right'} Base fell! Deployment zone expanded.`,
        { targetId: structure.id, targetX: structure.x, targetY: structure.y, announce: true }
      );

      // Re-assign any defender guarding OR relocating to the destroyed base to its allied Battleship
      const alliedShip = getStructure(state, structure.side, 'ship');
      for (const u of state.units) {
        if ((u.guardedStructureId === structure.id || u.relocatingToStructureId === structure.id) && alliedShip && !alliedShip.destroyed) {
          u.guardedStructureId = alliedShip.id;
          u.relocatingToStructureId = alliedShip.id;
        }
        if (u.targetId === structure.id) {
          u.targetId = null;
          u.targetType = 'none';
        }
      }

      // Check Climax Boost trigger: both bases on one side destroyed
      const baseL = getStructure(state, structure.side, 'base_left');
      const baseR = getStructure(state, structure.side, 'base_right');
      if (!state.climaxBoost && baseL?.destroyed && baseR?.destroyed) {
        activateClimaxBoost(state, `Both ${structure.side} Bases destroyed!`);
      }
      return { dealt: finalDmg, destroyed: true };
    }
  }

  return { dealt: finalDmg, destroyed: false };
}

function activateClimaxBoost(state: GameState, reasonEn: string): void {
  if (state.climaxBoost) return;
  state.climaxBoost = true;
  emit(
    state,
    'climax_boost',
    'player',
    'クライマックスブースト発動！',
    'CLIMAX BOOST ACTIVATED!',
    `${reasonEn} Cost regeneration accelerated to +1 per 2.0s for both sides!`,
    { announce: true }
  );
}

function resolveSpDuel(state: GameState): void {
  const duel = state.spDuel;
  if (!duel || !duel.active) return;

  const caster = state.units.find((u) => u.uid === duel.casterUid);
  if (!caster || caster.status !== 'active') {
    state.spDuel = null;
    return;
  }
  const ms = getMsById(caster.msId);
  const eff = getEffectiveStats(state, caster);

  const atkMult: Record<TimingGrade, number> = { perfect: 1.3, good: 1.1, miss: 1.0 };
  const defMult: Record<TimingGrade, number> = { perfect: 0.7, good: 0.9, miss: 1.0 };
  const resMult = duel.resonanceLevel >= 3 ? 1.45 : duel.resonanceLevel === 2 ? 1.25 : 1.0;

  if (duel.attackerGrade === 'perfect') state.sides[duel.casterSide].perfectTimings += 1;
  if (duel.defenderGrade === 'perfect') state.sides[enemyOf(duel.casterSide)].perfectTimings += 1;

  const baseSpDmg =
    duel.power *
    0.11 *
    atkMult[duel.attackerGrade] *
    defMult[duel.defenderGrade] *
    eff.spPowerMult *
    resMult;

  const opp = enemyOf(duel.casterSide);
  let targetX = caster.x;
  let targetY = caster.y;
  let totalDealt = 0;

  const applyHit = (tx: number, ty: number) => {
    targetX = tx;
    targetY = ty;
    if (duel.shape === 'aoe_target' || duel.shape === 'aoe_self') {
      const cx = duel.shape === 'aoe_self' ? caster.x : tx;
      const cy = duel.shape === 'aoe_self' ? caster.y : ty;
      for (const e of state.units) {
        if (e.side === opp && e.status === 'active' && dist2D(cx, cy, e.x, e.y) <= 18) {
          const r = applyDamageToUnit(state, duel.casterSide, caster.uid, caster.role, e, baseSpDmg * 0.92, {
            isSp: true,
            pierceGuard: ms?.sp.bonusEffect === 'pierce_guard',
          });
          totalDealt += r.dealt;
          if (ms?.sp.bonusEffect === 'stun' && e.status === 'active' && e.barrierHp <= 0) e.stunRemaining = Math.max(e.stunRemaining, 3.5);
        }
      }
      for (const st of state.structures) {
        if (st.side === opp && !st.destroyed && dist2D(cx, cy, st.x, st.y) <= 18) {
          const r = applyDamageToStructure(state, duel.casterSide, caster.role, st, baseSpDmg * 0.85, caster.uid);
          totalDealt += r.dealt;
        }
      }
    } else if (duel.shape === 'line') {
      const dx = tx - caster.x;
      const dy = ty - caster.y;
      const rawLen = Math.hypot(dx, dy);
      const ux = rawLen > 0.001 ? dx / rawLen : 0;
      const uy = rawLen > 0.001 ? dy / rawLen : duel.casterSide === 'player' ? 1 : -1;
      for (const e of state.units) {
        if (e.side !== opp || e.status !== 'active') continue;
        const proj = (e.x - caster.x) * ux + (e.y - caster.y) * uy;
        const perp = Math.abs((e.x - caster.x) * -uy + (e.y - caster.y) * ux);
        if (proj >= 0 && proj <= 48 && perp <= 10) {
          const r = applyDamageToUnit(state, duel.casterSide, caster.uid, caster.role, e, baseSpDmg, {
            isSp: true,
            pierceGuard: ms?.sp.bonusEffect === 'pierce_guard',
          });
          totalDealt += r.dealt;
        }
      }
      for (const st of state.structures) {
        if (st.side !== opp || st.destroyed) continue;
        const proj = (st.x - caster.x) * ux + (st.y - caster.y) * uy;
        const perp = Math.abs((st.x - caster.x) * -uy + (st.y - caster.y) * ux);
        if (proj >= 0 && proj <= 48 && perp <= 12) {
          const r = applyDamageToStructure(state, duel.casterSide, caster.role, st, baseSpDmg * 0.9, caster.uid);
          totalDealt += r.dealt;
        }
      }
    } else {
      // Single target
      if (duel.targetType === 'unit') {
        const t = state.units.find((u) => u.uid === duel.targetId && u.status === 'active');
        if (t) {
          const r = applyDamageToUnit(state, duel.casterSide, caster.uid, caster.role, t, baseSpDmg, {
            isSp: true,
            pierceGuard: ms?.sp.bonusEffect === 'pierce_guard',
          });
          totalDealt += r.dealt;
          if (ms?.sp.bonusEffect === 'stun' && t.status === 'active' && t.barrierHp <= 0) t.stunRemaining = Math.max(t.stunRemaining, 3.5);
        }
      } else {
        const s = state.structures.find((st) => st.id === duel.targetId && !st.destroyed);
        if (s) {
          const r = applyDamageToStructure(state, duel.casterSide, caster.role, s, baseSpDmg, caster.uid);
          totalDealt += r.dealt;
        }
      }
    }
  };

  if (duel.targetType === 'unit') {
    const t = state.units.find((u) => u.uid === duel.targetId);
    applyHit(t?.x ?? caster.x, t?.y ?? caster.y);
  } else {
    const s = state.structures.find((st) => st.id === duel.targetId);
    applyHit(s?.x ?? caster.x, s?.y ?? caster.y);
  }

  // If SP sank the Battleship, end cleanly without emitting post-match beat/skill events
  if (state.finished) {
    state.spDuel = null;
    return;
  }

  // SP bonus self-effects
  if (ms?.sp.bonusEffect === 'transform') caster.transformed = true;
  if (ms?.sp.bonusEffect === 'heal') caster.hp = Math.min(caster.maxHp, caster.hp + Math.round(caster.maxHp * 0.25));
  if (ms?.sp.bonusEffect === 'buff_atk') {
    addBuff(caster, { id: `sp_buff_r_${state.tick}`, sourceNameJp: duel.spNameJp, sourceNameEn: duel.spNameEn, kind: 'red', stat: 'ranged', mult: 1.2, remaining: 20 });
    addBuff(caster, { id: `sp_buff_m_${state.tick}`, sourceNameJp: duel.spNameJp, sourceNameEn: duel.spNameEn, kind: 'red', stat: 'melee', mult: 1.2, remaining: 20 });
  }

  const sideState = state.sides[duel.casterSide];
  sideState.spUsed += 1;
  addRushGauge(state, duel.casterSide, 10);

  const names = getUnitDisplayNames(caster);
  emit(
    state,
    'sp_resolve',
    duel.casterSide,
    `${duel.spNameJp} 命中！`,
    `${duel.spNameEn} — ${totalDealt} DMG!`,
    `${names.msEn} (${duel.attackerGrade.toUpperCase()} vs ${duel.defenderGrade.toUpperCase()} Guard)${duel.isPartnerSp ? ' [UNITE SP]' : ''}${duel.isSquadSp ? ' [SQUAD SP]' : ''}${duel.resonanceLevel >= 2 ? ` [RESONANCE Lv.${duel.resonanceLevel}]` : ''}.`,
    {
      sourceUid: caster.uid,
      sourceMsId: caster.msId,
      sourcePilotId: caster.pilotId,
      sourceX: caster.x,
      sourceY: caster.y,
      targetId: duel.targetId,
      targetX,
      targetY,
      amount: totalDealt,
      announce: true,
    }
  );

  // Echoes Beat Level (BEAT-1): raise unless spent on Resonance SP
  if (duel.resonanceLevel >= 2) {
    sideState.beatLevel = 0;
  } else if (sideState.beatLevel < 3) {
    sideState.beatLevel += 1;
    sideState.cost = Math.min(sideState.maxCost, sideState.cost + 3);
    sideState.sp = Math.min(sideState.maxSp, sideState.sp + 0.2);
    sideState.beatBuffRemaining = 20;
    emit(
      state,
      'beat_level_up',
      duel.casterSide,
      `ビートレベル UP! Lv.${sideState.beatLevel}`,
      `ECHOES BEAT LEVEL ${sideState.beatLevel}!`,
      `+3 Cost, +0.2 SP, and +10% team Attack/Defense aura for 20s!`,
      { sourceUid: caster.uid, sourceMsId: caster.msId, announce: duel.casterSide === 'player' }
    );
  }

  triggerPilotSkill(state, caster, 'on_sp');
  state.spDuel = null;
}

function handleCommand(state: GameState, cmd: Command): CommandRejection | null {
  if (cmd.type === 'LOCK_SP_TIMING') {
    const duel = state.spDuel;
    if (!duel || !duel.active) return null;
    const grade = evaluateTimingCursor(duel.cursorPos);
    if (cmd.side === duel.casterSide && !duel.attackerLocked) {
      duel.attackerLocked = true;
      duel.attackerGrade = grade;
    } else if (cmd.side !== duel.casterSide && !duel.defenderLocked) {
      duel.defenderLocked = true;
      duel.defenderGrade = grade;
    }
    if (duel.attackerLocked && duel.defenderLocked) {
      resolveSpDuel(state);
    }
    return null;
  }

  if (cmd.type === 'DEPLOY_UNIT') {
    const check = canDeployUnit(state, cmd.side, cmd.slotIndex, cmd.x, cmd.y);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const unit = state.units.find((u) => u.side === cmd.side && u.slotIndex === cmd.slotIndex)!;
    const sideState = state.sides[cmd.side];
    sideState.cost = Math.max(0, sideState.cost - unit.deployCost);

    // COST-3 Early-Deploy Bonus (+2 Cost in counts 180..175)
    if (!sideState.earlyDeployClaimed && state.timeRemaining >= 175.0) {
      sideState.earlyDeployClaimed = true;
      sideState.cost = Math.min(sideState.maxCost, sideState.cost + 2);
      emit(
        state,
        'early_deploy_bonus',
        cmd.side,
        '先制出撃ボーナス +2コスト！',
        'EARLY-DEPLOY BONUS: +2 COST!',
        `${cmd.side === 'player' ? 'Player' : 'Enemy'} deployed within counts 180–175.`,
        { sourceUid: unit.uid, sourceMsId: unit.msId, announce: cmd.side === 'player' }
      );
    }

    unit.status = 'active';
    unit.hp = unit.maxHp;
    unit.repairMax = 30;
    unit.x = clamp(cmd.x, 6, 94);
    unit.y = clamp(cmd.y, 10, 90);
    unit.lane = laneOfX(unit.x);
    unit.facing = cmd.side === 'player' ? -Math.PI / 2 : Math.PI / 2;
    unit.attackCooldown = 0.6;
    unit.abilityCooldown = 0;
    unit.pilotSkillCooldown = 0;
    unit.pilotSkillUsedThisSortie = false;
    unit.partnerSpUsedThisSortie = false;
    unit.transformed = false;
    unit.periodicTimer = 0;
    unit.flinchRemaining = 0;
    unit.stunRemaining = 0;
    unit.stealthRemaining = 0;
    unit.tauntRemaining = 0;
    unit.weaponBreakRemaining = 0;
    unit.undyingRemaining = 0;
    unit.berserkActive = false;
    unit.focusTargetUid = null;
    unit.focusRemaining = 0;
    unit.buffs = [];
    unit.barrierHp = 0;
    sideState.deploysCount += 1;

    const ms = getMsById(unit.msId);
    unit.undyingAvailable = ms?.ability?.kind === 'undying_will';

    if (unit.role === 'defense') {
      const guard = findNearestStructureForDefense(state, cmd.side, unit.x, unit.y);
      if (guard) {
        unit.guardedStructureId = guard.id;
        unit.relocatingToStructureId = null;
        unit.x = guard.x + (cmd.side === 'player' ? 0 : 0);
        unit.y = guard.y + (cmd.side === 'player' ? 5 : -5);
        unit.lane = guard.lane === -1 ? laneOfX(unit.x) : guard.lane;
      }
    }

    const names = getUnitDisplayNames(unit);
    emit(
      state,
      'deploy',
      cmd.side,
      `出撃：${names.msJp}`,
      `SORTIE: ${names.msEn}`,
      `${names.pilotEn} deploys ${names.msEn} in ${unit.lane === 0 ? 'Left' : 'Right'} Lane (Cost ${unit.deployCost}).`,
      { sourceUid: unit.uid, sourceMsId: unit.msId, sourcePilotId: unit.pilotId, sourceX: unit.x, sourceY: unit.y }
    );

    // Auto-on-deploy MS Abilities (ABIL-2)
    if (ms?.ability?.autoOnDeploy) {
      if (ms.ability.kind === 'stealth_deploy') {
        unit.stealthRemaining = ms.ability.duration ?? 20;
      } else if (ms.ability.kind === 'berserk_mode') {
        unit.berserkActive = true;
      } else if (ms.ability.kind === 'debuff_pulse') {
        const opp = enemyOf(cmd.side);
        for (const e of state.units) {
          if (e.side === opp && e.status === 'active' && dist2D(unit.x, unit.y, e.x, e.y) <= 30) {
            addBuff(e, { id: `dp_r_${state.tick}`, sourceNameJp: ms.ability.nameJp, sourceNameEn: ms.ability.nameEn, kind: 'blue', stat: 'ranged', mult: 0.85, remaining: ms.ability.duration ?? 20 });
            addBuff(e, { id: `dp_m_${state.tick}`, sourceNameJp: ms.ability.nameJp, sourceNameEn: ms.ability.nameEn, kind: 'blue', stat: 'melee', mult: 0.85, remaining: ms.ability.duration ?? 20 });
          }
        }
      }
      emit(
        state,
        'ability_used',
        cmd.side,
        `MSアビリティ：${ms.ability.nameJp}`,
        `AUTO ABILITY: ${ms.ability.nameEn}`,
        `${names.msEn} — ${ms.ability.descEn}`,
        { sourceUid: unit.uid, sourceMsId: unit.msId, sourceX: unit.x, sourceY: unit.y, announce: true }
      );
    }

    triggerPilotSkill(state, unit, 'on_deploy');
    assignTarget(state, unit);
    return null;
  }

  if (cmd.type === 'RELOCATE_DEFENDER') {
    const check = canRelocateDefender(state, cmd.side, cmd.slotIndex, cmd.targetStructureKind);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const unit = state.units.find((u) => u.side === cmd.side && u.slotIndex === cmd.slotIndex)!;
    const dest = getStructure(state, cmd.side, cmd.targetStructureKind)!;
    state.sides[cmd.side].cost = Math.max(0, state.sides[cmd.side].cost - RELOCATE_COST);
    state.sides[cmd.side].relocatesUsed += 1;
    unit.relocatingToStructureId = dest.id;
    unit.guardedStructureId = null; // Drops x0.20 aura immediately (ROLE-3)
    unit.targetId = null;
    unit.targetType = 'none';

    // Lock-drop trick (ROLE-4): enemy units locked onto this defender drop lock!
    for (const e of state.units) {
      if (e.side === enemyOf(cmd.side) && e.targetId === unit.uid) {
        e.targetId = null;
        e.targetType = 'none';
      }
    }

    const names = getUnitDisplayNames(unit);
    emit(
      state,
      'defender_relocate',
      cmd.side,
      `拠点移動：${names.msJp}`,
      `DEFENDER RELOCATE: ${names.msEn}`,
      `Relocating to ${cmd.targetStructureKind.replace('_', ' ')} (Cost ${RELOCATE_COST}) — enemy locks broken!`,
      {
        sourceUid: unit.uid,
        sourceMsId: unit.msId,
        sourceX: unit.x,
        sourceY: unit.y,
        targetId: dest.id,
        targetX: dest.x,
        targetY: dest.y,
        announce: true,
      }
    );

    triggerPilotSkill(state, unit, 'on_relocate');
    return null;
  }

  if (cmd.type === 'USE_ABILITY') {
    const check = canUseAbility(state, cmd.side, cmd.slotIndex);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const unit = state.units.find((u) => u.side === cmd.side && u.slotIndex === cmd.slotIndex)!;
    const ms = getMsById(unit.msId)!;
    const ab = ms.ability!;
    const eff = getEffectiveStats(state, unit);
    const names = getUnitDisplayNames(unit);

    state.sides[cmd.side].cost = Math.max(0, state.sides[cmd.side].cost - ab.cost);
    state.sides[cmd.side].abilitiesUsed += 1;
    unit.abilityCooldown = ab.cooldown;
    addRushGauge(state, cmd.side, 8);

    const opp = enemyOf(cmd.side);
    const atkStat = ms.mainWeaponKind === 'melee' ? eff.melee : eff.ranged;
    const baseDmg = atkStat * 0.34 * (ab.powerMult ?? 1.5);

    let tx = cmd.targetX ?? unit.x;
    let ty = cmd.targetY ?? unit.y;
    const hasExplicitPoint = cmd.targetX !== undefined && cmd.targetY !== undefined;
    if (!hasExplicitPoint) {
      if (unit.targetType === 'unit') {
        const t = state.units.find((u) => u.uid === unit.targetId && u.status === 'active');
        if (t) {
          tx = t.x;
          ty = t.y;
        }
      } else if (unit.targetType === 'structure') {
        const s = state.structures.find((st) => st.id === unit.targetId && !st.destroyed);
        if (s) {
          tx = s.x;
          ty = s.y;
        }
      } else if (ab.needsPoint) {
        const oppBase = getStructure(state, opp, unit.lane === 0 ? 'base_left' : 'base_right') ?? getStructure(state, opp, 'ship');
        if (oppBase && !oppBase.destroyed) {
          tx = oppBase.x;
          ty = oppBase.y;
        }
      }
    }

    switch (ab.kind) {
      case 'concentrated_fire':
      case 'combo_strike':
      case 'stun_strike':
      case 'dispel_strike': {
        if (unit.targetType === 'unit') {
          const t = state.units.find((u) => u.uid === unit.targetId && u.status === 'active');
          if (t) {
            applyDamageToUnit(state, cmd.side, unit.uid, unit.role, t, baseDmg, {
              isMelee: ab.kind === 'combo_strike',
            });
            if (t.status === 'active') {
              if (ab.kind === 'stun_strike' && t.barrierHp <= 0) t.stunRemaining = Math.max(t.stunRemaining, ab.duration ?? 4);
              if (ab.kind === 'dispel_strike') t.buffs = t.buffs.filter((b) => b.kind !== 'red');
              if (ab.kind === 'concentrated_fire') {
                addBuff(t, { id: `cf_deb_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'blue', stat: 'mobility', mult: 0.8, remaining: ab.duration ?? 15 });
              }
            }
          }
        } else if (unit.targetType === 'structure') {
          const s = state.structures.find((st) => st.id === unit.targetId && !st.destroyed);
          if (s) applyDamageToStructure(state, cmd.side, unit.role, s, baseDmg, unit.uid);
        }
        break;
      }
      case 'pierce_beam': {
        const dx = tx - unit.x;
        const dy = ty - unit.y;
        const rawLen = Math.hypot(dx, dy);
        const ux = rawLen > 0.001 ? dx / rawLen : 0;
        const uy = rawLen > 0.001 ? dy / rawLen : cmd.side === 'player' ? 1 : -1;
        for (const e of state.units) {
          if (e.side !== opp || e.status !== 'active') continue;
          const proj = (e.x - unit.x) * ux + (e.y - unit.y) * uy;
          const perp = Math.abs((e.x - unit.x) * -uy + (e.y - unit.y) * ux);
          if (proj >= 0 && proj <= 44 && perp <= 9) {
            applyDamageToUnit(state, cmd.side, unit.uid, unit.role, e, baseDmg);
          }
        }
        for (const st of state.structures) {
          if (st.side !== opp || st.destroyed) continue;
          const proj = (st.x - unit.x) * ux + (st.y - unit.y) * uy;
          const perp = Math.abs((st.x - unit.x) * -uy + (st.y - unit.y) * ux);
          if (proj >= 0 && proj <= 44 && perp <= 11) {
            applyDamageToStructure(state, cmd.side, unit.role, st, baseDmg * 0.85, unit.uid);
          }
        }
        break;
      }
      case 'area_blast':
      case 'map_barrage': {
        const rad = ab.radius ?? 16;
        for (const e of state.units) {
          if (e.side === opp && e.status === 'active' && dist2D(tx, ty, e.x, e.y) <= rad) {
            applyDamageToUnit(state, cmd.side, unit.uid, unit.role, e, baseDmg);
          }
        }
        for (const st of state.structures) {
          if (st.side === opp && !st.destroyed && dist2D(tx, ty, st.x, st.y) <= rad) {
            applyDamageToStructure(state, cmd.side, unit.role, st, baseDmg * 0.85, unit.uid);
          }
        }
        break;
      }
      case 'teleport_strike': {
        unit.x = clamp(tx, 8, 92);
        unit.y = clamp(ty, 14, 86);
        unit.lane = laneOfX(unit.x);
        unit.guardedStructureId = null;
        unit.relocatingToStructureId = null;
        const rad = ab.radius ?? 15;
        for (const e of state.units) {
          if (e.side === opp && e.status === 'active' && dist2D(unit.x, unit.y, e.x, e.y) <= rad) {
            applyDamageToUnit(state, cmd.side, unit.uid, unit.role, e, baseDmg, { isMelee: true });
          }
        }
        for (const st of state.structures) {
          if (st.side === opp && !st.destroyed && dist2D(unit.x, unit.y, st.x, st.y) <= rad) {
            applyDamageToStructure(state, cmd.side, unit.role, st, baseDmg * 0.85, unit.uid);
          }
        }
        break;
      }
      case 'self_buff': {
        const dur = ab.duration ?? 25;
        addBuff(unit, { id: `sb_mob_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'mobility', mult: 1.25, remaining: dur });
        addBuff(unit, { id: `sb_mel_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'melee', mult: 1.25, remaining: dur });
        addBuff(unit, { id: `sb_rng_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'ranged', mult: 1.25, remaining: dur });
        break;
      }
      case 'taunt_guard': {
        const dur = ab.duration ?? 25;
        unit.tauntRemaining = dur;
        addBuff(unit, { id: `tg_dmg_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'dmgTaken', mult: 0.72, remaining: dur });
        for (const e of state.units) {
          if (e.side === opp && e.status === 'active' && dist2D(unit.x, unit.y, e.x, e.y) <= 28) {
            e.targetType = 'unit';
            e.targetId = unit.uid;
          }
        }
        break;
      }
      case 'ally_heal': {
        const rad = ab.radius ?? 24;
        for (const ally of state.units) {
          if (ally.side === cmd.side && ally.status === 'active' && dist2D(unit.x, unit.y, ally.x, ally.y) <= rad) {
            ally.hp = Math.min(ally.maxHp, ally.hp + Math.round(ally.maxHp * 0.32));
          }
        }
        break;
      }
      case 'barrier_shield': {
        unit.barrierHp = Math.max(unit.barrierHp, Math.round(unit.maxHp * 0.35));
        unit.buffs = unit.buffs.filter((b) => b.kind !== 'blue');
        break;
      }
      case 'summon_drones': {
        const ownDrones = state.drones.filter((d) => d.side === cmd.side);
        if (ownDrones.length < 3) {
          state.drones.push({
            uid: `dr_${state.nextDroneSeq++}`,
            side: cmd.side,
            ownerUid: unit.uid,
            lane: unit.lane,
            x: clamp(unit.x + (unit.lane === 0 ? 4 : -4), 6, 94),
            y: clamp(unit.y + (cmd.side === 'player' ? 5 : -5), 10, 90),
            hp: 420,
            maxHp: 420,
            remaining: 25,
            attackCooldown: 0.5,
          });
        }
        break;
      }
      case 'focus_order': {
        if (unit.targetType === 'unit' && unit.targetId) {
          const t = state.units.find((u) => u.uid === unit.targetId && u.status === 'active');
          if (t) {
            applyDamageToUnit(state, cmd.side, unit.uid, unit.role, t, baseDmg);
            if (t.status === 'active' && t.barrierHp <= 0) t.stunRemaining = Math.max(t.stunRemaining, 2.5);
            for (const ally of state.units) {
              if (ally.side === cmd.side && ally.status === 'active' && ally.lane === t.lane) {
                ally.focusTargetUid = t.uid;
                ally.focusRemaining = ab.duration ?? 15;
                ally.targetType = 'unit';
                ally.targetId = t.uid;
                addBuff(ally, { id: `foc_r_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'ranged', mult: 1.15, remaining: ab.duration ?? 15 });
                addBuff(ally, { id: `foc_m_${state.tick}`, sourceNameJp: ab.nameJp, sourceNameEn: ab.nameEn, kind: 'red', stat: 'melee', mult: 1.15, remaining: ab.duration ?? 15 });
              }
            }
          }
        }
        break;
      }
      default:
        break;
    }

    emit(
      state,
      'ability_used',
      cmd.side,
      `MSアビリティ：${ab.nameJp}`,
      `MS ABILITY: ${ab.nameEn}`,
      `${names.msEn} activated ${ab.nameEn} (Cost ${ab.cost}) — ${ab.descEn}`,
      {
        sourceUid: unit.uid,
        sourceMsId: unit.msId,
        sourcePilotId: unit.pilotId,
        sourceX: unit.x,
        sourceY: unit.y,
        targetId: unit.targetId ?? undefined,
        targetX: tx,
        targetY: ty,
        announce: true,
      }
    );

    triggerPilotSkill(state, unit, 'on_ability');
    return null;
  }

  if (cmd.type === 'USE_SP') {
    const check = canUseSp(state, cmd.side, cmd.slotIndex, cmd);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const unit = state.units.find((u) => u.side === cmd.side && u.slotIndex === cmd.slotIndex)!;
    const ms = getMsById(unit.msId)!;
    const sideState = state.sides[cmd.side];

    const isSquadSp = Boolean(cmd.useSquadSp && sideState.squadRushActiveRemaining > 0 && sideState.squadSpAvailable);
    const isPartner = Boolean(!isSquadSp && cmd.usePartner && canUsePartnerSp(state, unit));
    const resLv = cmd.useResonance && sideState.beatLevel >= 2 ? sideState.beatLevel : 0;

    sideState.sp = Math.max(0, sideState.sp - check.spCost);
    if (isPartner) unit.partnerSpUsedThisSortie = true;
    if (isSquadSp) sideState.squadSpAvailable = false;

    const spNameJp = isSquadSp
      ? `SQUAD SP・${ms.sp.nameJp}`
      : isPartner && ms.sp.partnerSpNameJp
      ? ms.sp.partnerSpNameJp
      : ms.sp.nameJp;
    const spNameEn = isSquadSp
      ? `SQUAD SP: ${ms.sp.nameEn}`
      : isPartner && ms.sp.partnerSpNameEn
      ? ms.sp.partnerSpNameEn
      : ms.sp.nameEn;
    const power = isSquadSp
      ? 5500
      : isPartner && ms.sp.partnerPower
      ? ms.sp.partnerPower
      : ms.sp.power;

    state.spDuel = {
      active: true,
      casterUid: unit.uid,
      casterSide: cmd.side,
      targetType: unit.targetType === 'structure' ? 'structure' : 'unit',
      targetId: unit.targetId!,
      spNameJp,
      spNameEn,
      isPartnerSp: isPartner,
      isSquadSp,
      resonanceLevel: resLv,
      power,
      shape: ms.sp.shape,
      elapsed: 0,
      duration: 1.8,
      cursorPos: 0.05,
      attackerLocked: false,
      attackerGrade: 'miss',
      defenderLocked: false,
      defenderGrade: 'miss',
    };

    const names = getUnitDisplayNames(unit);
    emit(
      state,
      'sp_start',
      cmd.side,
      `戦術技発動：${spNameJp}`,
      `SP ACTIVATED: ${spNameEn}`,
      `${names.msEn} launches ${spNameEn} (SP -${check.spCost})! Hit the Timing Bar!`,
      {
        sourceUid: unit.uid,
        sourceMsId: unit.msId,
        sourcePilotId: unit.pilotId,
        sourceX: unit.x,
        sourceY: unit.y,
        targetId: unit.targetId ?? undefined,
        announce: false,
      }
    );

    if (state.fastMode) {
      state.spDuel.attackerLocked = true;
      state.spDuel.defenderLocked = true;
      state.spDuel.attackerGrade = nextFloat(state.rng) < 0.45 ? 'perfect' : 'good';
      state.spDuel.defenderGrade = nextFloat(state.rng) < 0.35 ? 'good' : 'miss';
      resolveSpDuel(state);
    }

    return null;
  }

  if (cmd.type === 'USE_TACTICS') {
    const check = canUseTactics(state, cmd.side, cmd.slot);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const s = state.sides[cmd.side];
    const id = cmd.slot === 'main' ? s.mainTacticsId : s.subTacticsId;
    const card = getTacticsById(id)!;
    if (cmd.slot === 'main') s.mainTacticsUsed = true;
    else s.subTacticsUsed = true;

    const opp = enemyOf(cmd.side);

    switch (card.effectKind) {
      case 'repair_cut_all':
        for (const u of state.units) {
          if (u.side === cmd.side && u.status === 'repairing') {
            u.repairRemaining = Math.max(0, u.repairRemaining - 25);
          }
        }
        break;
      case 'strip_enemy_buffs_sp':
        for (const e of state.units) {
          if (e.side === opp) e.buffs = e.buffs.filter((b) => b.kind !== 'red');
        }
        s.sp = Math.min(s.maxSp, s.sp + 1.0);
        break;
      case 'team_heal_sp':
        for (const u of state.units) {
          if (u.side === cmd.side && u.status === 'active') {
            u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.35));
          }
        }
        s.sp = Math.min(s.maxSp, s.sp + 1.0);
        break;
      case 'sp_regen_boost':
        s.spRegenBoostRemaining = card.duration ?? 45;
        break;
      case 'cost_sp_surge':
        s.cost = Math.min(s.maxCost, s.cost + 6);
        s.sp = Math.min(s.maxSp, s.sp + 1.0);
        break;
      case 'team_atk_buff':
        for (const u of state.units) {
          if (u.side === cmd.side && u.status === 'active') {
            addBuff(u, { id: `ta_r_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'red', stat: 'ranged', mult: 1.25, remaining: card.duration ?? 20 });
            addBuff(u, { id: `ta_m_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'red', stat: 'melee', mult: 1.25, remaining: card.duration ?? 20 });
          }
        }
        break;
      case 'instant_cost':
        s.cost = Math.min(s.maxCost, s.cost + 5);
        break;
      case 'structure_shield':
        for (const st of state.structures) {
          if (st.side === cmd.side && !st.destroyed) st.shieldRemaining = card.duration ?? 12;
        }
        break;
      case 'enemy_atk_debuff':
        for (const e of state.units) {
          if (e.side === opp && e.status === 'active') {
            addBuff(e, { id: `jam_r_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'blue', stat: 'ranged', mult: 0.7, remaining: card.duration ?? 15 });
            addBuff(e, { id: `jam_m_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'blue', stat: 'melee', mult: 0.7, remaining: card.duration ?? 15 });
          }
        }
        break;
      case 'quick_recall': {
        const activeAllies = state.units.filter((u) => u.side === cmd.side && u.status === 'active');
        if (activeAllies.length > 0) {
          activeAllies.sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp);
          const low = activeAllies[0];
          low.status = 'ready';
          low.hp = low.maxHp;
          low.targetId = null;
          low.targetType = 'none';
          low.guardedStructureId = null;
          low.relocatingToStructureId = null;
          low.berserkActive = false;
          low.transformed = false;
          low.stunRemaining = 0;
          low.tauntRemaining = 0;
          low.stealthRemaining = 0;
          low.weaponBreakRemaining = 0;
          low.undyingRemaining = 0;
          low.focusTargetUid = null;
          low.focusRemaining = 0;
          low.barrierHp = 0;
          low.buffs = [];
          for (const e of state.units) {
            if (e.targetId === low.uid) {
              e.targetId = null;
              e.targetType = 'none';
            }
          }
        }
        s.cost = Math.min(s.maxCost, s.cost + 2);
        break;
      }
      case 'cleanse_sp':
        for (const u of state.units) {
          if (u.side === cmd.side && u.status === 'active') {
            u.buffs = u.buffs.filter((b) => b.kind !== 'blue');
            u.stunRemaining = 0;
          }
        }
        s.sp = Math.min(s.maxSp, s.sp + 0.5);
        break;
      case 'focus_blitz':
        for (const u of state.units) {
          if (u.side === cmd.side && u.status === 'active') {
            addBuff(u, { id: `fb_mob_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'red', stat: 'mobility', mult: 1.15, remaining: card.duration ?? 15 });
            addBuff(u, { id: `fb_r_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'red', stat: 'ranged', mult: 1.15, remaining: card.duration ?? 15 });
            addBuff(u, { id: `fb_m_${state.tick}`, sourceNameJp: card.nameJp, sourceNameEn: card.nameEn, kind: 'red', stat: 'melee', mult: 1.15, remaining: card.duration ?? 15 });
          }
        }
        break;
    }

    emit(
      state,
      'tactics_used',
      cmd.side,
      `作戦カード発動：${card.nameJp}`,
      `TACTICS CARD: ${card.nameEn}`,
      card.descEn,
      { announce: true }
    );
    return null;
  }

  if (cmd.type === 'ACTIVATE_SQUAD_RUSH') {
    const check = canActivateSquadRush(state, cmd.side);
    if (!check.ok) return { commandType: cmd.type, side: cmd.side, reasonJp: check.reasonJp, reasonEn: check.reasonEn };

    const s = state.sides[cmd.side];
    s.squadRushUsed = true;
    s.squadRushGauge = 0;
    s.squadRushActiveRemaining = 30.0;
    s.maxCost = 35;
    s.cost = Math.min(35, s.cost + 12);
    s.squadSpAvailable = true;

    emit(
      state,
      'squad_rush',
      cmd.side,
      'SQUAD RUSH 発動！！',
      'SQUAD RUSH ACTIVATED!!',
      '+12 Cost, 35 Cost Cap, ×2 SP Regen, +20% Team Stats, Flinch Immunity & SQUAD SP unlocked for 30s!',
      { announce: true }
    );
    return null;
  }

  return null;
}

function assignTarget(state: GameState, unit: UnitState): void {
  if (unit.status !== 'active') return;
  const opp = enemyOf(unit.side);
  const prevTargetId = unit.targetId;
  const prevTargetType = unit.targetType;

  // Focus Fire override
  if (unit.focusTargetUid && unit.focusRemaining > 0) {
    const ft = state.units.find((u) => u.uid === unit.focusTargetUid && u.status === 'active' && u.stealthRemaining <= 0);
    if (ft) {
      unit.targetType = 'unit';
      unit.targetId = ft.uid;
      return;
    }
    unit.focusTargetUid = null;
  }

  // Taunt override (ROLE-2)
  const taunters = state.units.filter(
    (e) =>
      e.side === opp &&
      e.status === 'active' &&
      e.tauntRemaining > 0 &&
      e.stealthRemaining <= 0 &&
      sameSpace(unit.x, unit.y, e.x, e.y) &&
      dist2D(unit.x, unit.y, e.x, e.y) <= 28
  );
  if (taunters.length > 0) {
    unit.targetType = 'unit';
    unit.targetId = taunters[0].uid;
    return;
  }

  // Validate existing target
  if (unit.targetType === 'unit' && unit.targetId) {
    const t = state.units.find(
      (u) => u.uid === unit.targetId && u.status === 'active' && u.stealthRemaining <= 0 && !u.relocatingToStructureId
    );
    const sameSpaceMatch = t && sameSpace(unit.x, unit.y, t.x, t.y);
    if (t && sameSpaceMatch && unit.role !== 'suppression') {
      if (unit.role === 'defense' && unit.guardedStructureId) {
        const gs = state.structures.find((s) => s.id === unit.guardedStructureId);
        if (gs && dist2D(gs.x, gs.y, t.x, t.y) <= DEFENSE_ENGAGE_RADIUS + 4) return;
      } else {
        return;
      }
    }
    unit.targetId = null;
    unit.targetType = 'none';
  } else if (unit.targetType === 'structure' && unit.targetId) {
    const st = state.structures.find((s) => s.id === unit.targetId && !s.destroyed);
    if (st) {
      // Annihilation switches off structure if an enemy unit appears in lane!
      if (unit.role === 'annihilation') {
        const threat = state.units.find(
          (e) =>
            e.side === opp &&
            e.status === 'active' &&
            e.stealthRemaining <= 0 &&
            !e.relocatingToStructureId &&
            sameSpace(unit.x, unit.y, e.x, e.y)
        );
        if (!threat) return;
      } else {
        return;
      }
    }
    unit.targetId = null;
    unit.targetType = 'none';
  }

  // Acquire new target based on Role
  if (unit.role === 'defense') {
    if (unit.relocatingToStructureId) return;
    const gs = state.structures.find((s) => s.id === unit.guardedStructureId && !s.destroyed);
    if (!gs) return;
    const nearby = state.units.filter(
      (e) =>
        e.side === opp &&
        e.status === 'active' &&
        e.stealthRemaining <= 0 &&
        dist2D(gs.x, gs.y, e.x, e.y) <= DEFENSE_ENGAGE_RADIUS
    );
    if (nearby.length > 0) {
      // Prioritize Suppression units first, then closest
      nearby.sort((a, b) => {
        if (a.role === 'suppression' && b.role !== 'suppression') return -1;
        if (b.role === 'suppression' && a.role !== 'suppression') return 1;
        return dist2D(unit.x, unit.y, a.x, a.y) - dist2D(unit.x, unit.y, b.x, b.y);
      });
      unit.targetType = 'unit';
      unit.targetId = nearby[0].uid;
    }
  } else if (unit.role === 'annihilation') {
    const enemies = state.units.filter(
      (e) =>
        e.side === opp &&
        e.status === 'active' &&
        e.stealthRemaining <= 0 &&
        !e.relocatingToStructureId &&
        sameSpace(unit.x, unit.y, e.x, e.y)
    );
    if (enemies.length > 0) {
      enemies.sort((a, b) => dist2D(unit.x, unit.y, a.x, a.y) - dist2D(unit.x, unit.y, b.x, b.y));
      unit.targetType = 'unit';
      unit.targetId = enemies[0].uid;
    } else {
      const laneBase = getStructure(state, opp, unit.lane === 0 ? 'base_left' : 'base_right');
      if (laneBase && !laneBase.destroyed) {
        unit.targetType = 'structure';
        unit.targetId = laneBase.id;
      } else {
        const ship = getStructure(state, opp, 'ship');
        if (ship && !ship.destroyed) {
          unit.targetType = 'structure';
          unit.targetId = ship.id;
        }
      }
    }
  } else if (unit.role === 'suppression') {
    const laneBase = getStructure(state, opp, unit.lane === 0 ? 'base_left' : 'base_right');
    if (laneBase && !laneBase.destroyed) {
      unit.targetType = 'structure';
      unit.targetId = laneBase.id;
    } else {
      const ship = getStructure(state, opp, 'ship');
      if (ship && !ship.destroyed) {
        unit.targetType = 'structure';
        unit.targetId = ship.id;
      }
    }
  }

  // Pilot lock triggers when acquiring a fresh target
  if (unit.targetId && (unit.targetId !== prevTargetId || unit.targetType !== prevTargetType)) {
    addRushGauge(state, unit.side, 4);
    if (unit.targetType === 'unit') {
      triggerPilotSkill(state, unit, 'on_lock_unit');
      const allySharing = state.units.some(
        (a) => a.side === unit.side && a.status === 'active' && a.uid !== unit.uid && a.targetId === unit.targetId
      );
      if (allySharing) triggerPilotSkill(state, unit, 'same_target_ally');
    } else if (unit.targetType === 'structure') {
      triggerPilotSkill(state, unit, 'on_lock_base');
    }
  }
}

export function step(
  prevState: GameState,
  commands: Command[] = []
): { state: GameState; rejections: CommandRejection[] } {
  const state: GameState = JSON.parse(JSON.stringify(prevState));
  const rejections: CommandRejection[] = [];

  if (state.finished) return { state, rejections };

  // Process commands first
  for (const cmd of commands) {
    const rej = handleCommand(state, cmd);
    if (rej) rejections.push(rej);
  }

  if (state.finished) return { state, rejections };

  // If SP Timing Duel is active, battlefield pauses while bar oscillates (RULING: SP-PAUSE)
  if (state.spDuel?.active) {
    state.tick += 1;
    const duel = state.spDuel;
    duel.elapsed = Math.round((duel.elapsed + DT) * 100) / 100;
    // Smooth triangle wave oscillation 0 -> 1 -> 0 over 0.9s
    const cycle = (duel.elapsed / 0.85) % 2;
    duel.cursorPos = cycle <= 1 ? cycle : 2 - cycle;

    if (duel.elapsed >= duel.duration) {
      if (!duel.attackerLocked) {
        duel.attackerLocked = true;
        duel.attackerGrade = 'miss';
      }
      if (!duel.defenderLocked) {
        duel.defenderLocked = true;
        duel.defenderGrade = 'miss';
      }
      resolveSpDuel(state);
    }
    return { state, rejections };
  }

  // Advance simulation clock
  state.tick += 1;
  state.timeRemaining = Math.max(0, Math.round((state.timeRemaining - DT) * 100) / 100);

  // Check Climax Boost at 60s left (CLIMAX-1)
  if (!state.climaxBoost && state.timeRemaining <= 60.0) {
    activateClimaxBoost(state, '60 counts remaining!');
  }

  // Update both Sides' gauges & timers
  for (const side of ['player', 'enemy'] as Side[]) {
    const s = state.sides[side];

    // Squad Rush active timer
    if (s.squadRushActiveRemaining > 0) {
      s.squadRushActiveRemaining = Math.max(0, s.squadRushActiveRemaining - DT);
      if (s.squadRushActiveRemaining <= 0) {
        s.maxCost = 25;
        s.cost = Math.min(25, s.cost);
        s.squadSpAvailable = false;
      }
    } else if (!s.squadRushUsed) {
      addRushGauge(state, side, 0.9 * DT);
    }

    // Cost regen: 1 / 2.4s base, 1 / 2.0s Climax, 1 / 1.7s Squad Rush
    const costPerSec =
      s.squadRushActiveRemaining > 0 ? 1 / 1.7 : state.climaxBoost ? 1 / 2.0 : 1 / 2.4;
    s.cost = Math.min(s.maxCost, s.cost + costPerSec * DT);

    // SP regen: 1 / 20s base, x2 during SP Overclock or Squad Rush
    let spMult = 1.0;
    if (s.spRegenBoostRemaining > 0) {
      s.spRegenBoostRemaining = Math.max(0, s.spRegenBoostRemaining - DT);
      spMult *= 2.0;
    }
    if (s.squadRushActiveRemaining > 0) spMult *= 2.0;
    s.sp = Math.min(s.maxSp, s.sp + (1 / 20.0) * spMult * DT);

    if (s.beatBuffRemaining > 0) {
      s.beatBuffRemaining = Math.max(0, s.beatBuffRemaining - DT);
    }
  }

  // Update Structures (turrets & shield timers)
  for (const st of state.structures) {
    if (st.destroyed) continue;
    if (st.shieldRemaining > 0) st.shieldRemaining = Math.max(0, st.shieldRemaining - DT);
    if (st.turretCooldown > 0) st.turretCooldown = Math.max(0, st.turretCooldown - DT);

    if (st.turretCooldown <= 0) {
      const opp = enemyOf(st.side);
      const tRange = st.kind === 'ship' ? 23 : 19;
      const target = state.units.find(
        (e) => e.side === opp && e.status === 'active' && e.stealthRemaining <= 0 && dist2D(st.x, st.y, e.x, e.y) <= tRange
      );
      if (target) {
        st.turretCooldown = 2.0;
        applyDamageToUnit(state, st.side, undefined, null, target, st.kind === 'ship' ? 95 : 70);
      }
    }
  }

  // Update Units
  for (const u of state.units) {
    if (u.status === 'repairing') {
      u.repairRemaining = Math.max(0, u.repairRemaining - DT);
      if (u.repairRemaining <= 0) {
        u.status = 'ready';
        u.hp = u.maxHp;
        const names = getUnitDisplayNames(u);
        emit(
          state,
          'unit_repaired',
          u.side,
          `修理完了：${names.msJp}`,
          `REPAIR COMPLETE: ${names.msEn}`,
          `${names.msEn} is ready to sortie again!`,
          { sourceUid: u.uid, sourceMsId: u.msId }
        );
      }
      continue;
    }
    if (u.status !== 'active') continue;

    // Tick timers & buffs
    if (u.attackCooldown > 0) u.attackCooldown = Math.max(0, u.attackCooldown - DT);
    if (u.abilityCooldown > 0) u.abilityCooldown = Math.max(0, u.abilityCooldown - DT);
    if (u.pilotSkillCooldown > 0) u.pilotSkillCooldown = Math.max(0, u.pilotSkillCooldown - DT);
    if (u.flinchRemaining > 0) u.flinchRemaining = Math.max(0, u.flinchRemaining - DT);
    if (u.stunRemaining > 0) u.stunRemaining = Math.max(0, u.stunRemaining - DT);
    if (u.stealthRemaining > 0) u.stealthRemaining = Math.max(0, u.stealthRemaining - DT);
    if (u.tauntRemaining > 0) u.tauntRemaining = Math.max(0, u.tauntRemaining - DT);
    if (u.weaponBreakRemaining > 0) u.weaponBreakRemaining = Math.max(0, u.weaponBreakRemaining - DT);
    if (u.undyingRemaining > 0) u.undyingRemaining = Math.max(0, u.undyingRemaining - DT);
    if (u.focusRemaining > 0) {
      u.focusRemaining = Math.max(0, u.focusRemaining - DT);
      if (u.focusRemaining <= 0) u.focusTargetUid = null;
    }

    u.buffs = u.buffs.filter((b) => {
      if (b.remaining < 0) return true; // permanent purple buff
      b.remaining -= DT;
      return b.remaining > 0;
    });

    // Periodic 30s pilot skill
    u.periodicTimer += DT;
    if (u.periodicTimer >= 30) {
      u.periodicTimer = 0;
      triggerPilotSkill(state, u, 'periodic_30s');
    }

    if (u.stunRemaining > 0 || u.flinchRemaining > 0) continue;

    const eff = getEffectiveStats(state, u);
    const speed = clamp(eff.mobility * 0.013, 3.2, 11.5); // field units/s

    // Defender Relocation movement
    if (u.role === 'defense' && u.relocatingToStructureId) {
      const dest = state.structures.find((s) => s.id === u.relocatingToStructureId && !s.destroyed);
      if (!dest) {
        const ship = getStructure(state, u.side, 'ship');
        if (ship && !ship.destroyed) {
          u.relocatingToStructureId = ship.id;
        } else {
          u.relocatingToStructureId = null;
        }
      } else {
        const destX = dest.x;
        const destY = dest.y + (u.side === 'player' ? 4 : -4);
        const dx = destX - u.x;
        const dy = destY - u.y;
        const d = Math.hypot(dx, dy);
        if (d <= speed * DT + 1.0) {
          u.x = destX;
          u.y = destY;
          u.guardedStructureId = dest.id;
          u.relocatingToStructureId = null;
          u.lane = dest.lane === -1 ? laneOfX(u.x) : dest.lane;
        } else {
          u.x += (dx / d) * speed * 1.35 * DT;
          u.y += (dy / d) * speed * 1.35 * DT;
          u.facing = Math.atan2(dy, dx);
          u.lane = laneOfX(u.x);
        }
        continue;
      }
    }

    assignTarget(state, u);

    // Move & Engage
    let tx: number | null = null;
    let ty: number | null = null;
    let targetUnit: UnitState | undefined;
    let targetStruct: StructureState | undefined;

    if (u.targetType === 'unit' && u.targetId) {
      targetUnit = state.units.find((e) => e.uid === u.targetId && e.status === 'active');
      if (targetUnit) {
        tx = targetUnit.x;
        ty = targetUnit.y;
      }
    } else if (u.targetType === 'structure' && u.targetId) {
      targetStruct = state.structures.find((s) => s.id === u.targetId && !s.destroyed);
      if (targetStruct) {
        tx = targetStruct.x;
        ty = targetStruct.y;
      }
    }

    if (tx !== null && ty !== null) {
      const dx = tx - u.x;
      const dy = ty - u.y;
      const d = Math.hypot(dx, dy);
      u.facing = Math.atan2(dy, dx);

      const ms = getMsById(u.msId);
      const inRange = d <= eff.weaponRange;

      if (!inRange) {
        // Defense unit stays inside Defense Zone radius around its structure!
        if (u.role === 'defense' && u.guardedStructureId) {
          const gs = state.structures.find((s) => s.id === u.guardedStructureId);
          if (gs) {
            const nx = u.x + (dx / Math.max(0.01, d)) * speed * DT;
            const ny = u.y + (dy / Math.max(0.01, d)) * speed * DT;
            if (dist2D(gs.x, gs.y, nx, ny) <= DEFENSE_ZONE_RADIUS - 1) {
              u.x = nx;
              u.y = ny;
            }
          }
        } else {
          const stepX = (dx / Math.max(0.01, d)) * speed * DT;
          const stepY = (dy / Math.max(0.01, d)) * speed * DT;
          let nx = clamp(u.x + stepX, 6, 94);
          const ny = clamp(u.y + stepY, 8, 92);
          // Enforce FIELD-3 center lane divider outside Battleship Aprons; update lane freely inside Apron
          if (!isInApron(ny)) {
            if (u.lane === 0) nx = Math.min(46, nx);
            else nx = Math.max(54, nx);
          } else {
            u.lane = laneOfX(nx);
          }
          u.x = nx;
          u.y = ny;
        }
      } else {
        // Ranged kiting against melee pursuers (COMBAT-1)
        if (
          u.role !== 'defense' &&
          ms &&
          ms.mainWeaponRange >= 3 &&
          targetUnit &&
          targetUnit.combatType === 'melee' &&
          d < eff.weaponRange * 0.6
        ) {
          const backY = u.side === 'player' ? -1 : 1;
          u.y = clamp(u.y + backY * speed * 0.45 * DT, 10, 90);
        }

        // Fire normal attack when cooldown ready
        if (u.attackCooldown <= 0) {
          const baseInterval = ms?.mainWeaponKind === 'melee' ? 1.25 : 1.45;
          u.attackCooldown = baseInterval / eff.atkSpeedMult;
          u.lastAttackTick = state.tick;
          if (u.stealthRemaining > 0) u.stealthRemaining = 0;

          const stat = ms?.mainWeaponKind === 'melee' ? eff.melee : eff.ranged;
          const rawDmg = stat * 0.24;

          if (targetUnit) {
            const res = applyDamageToUnit(state, u.side, u.uid, u.role, targetUnit, rawDmg, {
              isMelee: ms?.mainWeaponKind === 'melee',
            });
            emit(
              state,
              res.dodged ? 'dodge' : res.guarded ? 'guard' : res.crit ? 'crit' : 'attack',
              u.side,
              res.dodged ? '回避' : res.guarded ? 'ガード' : res.crit ? 'クリティカル！' : '攻撃',
              res.dodged ? 'DODGE' : res.guarded ? 'GUARD' : res.crit ? 'CRITICAL!' : 'ATTACK',
              `${getUnitDisplayNames(u).msEn} -> ${getUnitDisplayNames(targetUnit).msEn}: ${res.dealt} dmg`,
              {
                sourceUid: u.uid,
                sourceX: u.x,
                sourceY: u.y,
                targetId: targetUnit.uid,
                targetX: targetUnit.x,
                targetY: targetUnit.y,
                amount: res.dealt,
              }
            );
          } else if (targetStruct) {
            applyDamageToStructure(state, u.side, u.role, targetStruct, rawDmg, u.uid);
          }
        }
      }
    } else if (u.role === 'defense' && u.guardedStructureId) {
      // Gently return inside guarded structure's Defense Zone
      const gs = state.structures.find((s) => s.id === u.guardedStructureId && !s.destroyed);
      if (gs) {
        const homeX = gs.x;
        const homeY = gs.y + (u.side === 'player' ? 4 : -4);
        const d = dist2D(u.x, u.y, homeX, homeY);
        if (d > 1.5) {
          u.x += ((homeX - u.x) / d) * speed * DT;
          u.y += ((homeY - u.y) / d) * speed * DT;
        }
      }
    }
  }

  // Update Escort Drones
  state.drones = state.drones.filter((dr) => {
    dr.remaining -= DT;
    if (dr.remaining <= 0 || dr.hp <= 0) return false;
    if (dr.attackCooldown > 0) dr.attackCooldown -= DT;
    const owner = state.units.find((u) => u.uid === dr.ownerUid && u.status === 'active');
    if (owner) {
      dr.x += (owner.x + (dr.lane === 0 ? 5 : -5) - dr.x) * 0.1;
      dr.y += (owner.y + (dr.side === 'player' ? 4 : -4) - dr.y) * 0.1;
    }
    if (dr.attackCooldown <= 0) {
      const opp = enemyOf(dr.side);
      const foe = state.units.find(
        (e) => e.side === opp && e.status === 'active' && e.stealthRemaining <= 0 && dist2D(dr.x, dr.y, e.x, e.y) <= 24
      );
      if (foe) {
        dr.attackCooldown = 1.6;
        applyDamageToUnit(state, dr.side, dr.ownerUid, null, foe, 68);
      }
    }
    return true;
  });

  // Check Time-Up Victory (WIN-2)
  if (!state.finished && state.timeRemaining <= 0) {
    state.finished = true;
    const pGauge = getForceGauge(state, 'player');
    const eGauge = getForceGauge(state, 'enemy');
    if (Math.abs(pGauge - eGauge) < 0.05) {
      state.winner = 'draw';
      state.winReason = 'draw';
    } else if (pGauge > eGauge) {
      state.winner = 'player';
      state.winReason = 'force_gauge';
    } else {
      state.winner = 'enemy';
      state.winReason = 'force_gauge';
    }
    emit(
      state,
      'match_end',
      state.winner === 'enemy' ? 'enemy' : 'player',
      state.winner === 'player' ? '作戦完了・勝利！' : state.winner === 'enemy' ? 'タイムアップ・敗北' : '引き分け',
      state.winner === 'player'
        ? `VICTORY (${pGauge}% vs ${eGauge}%)`
        : state.winner === 'enemy'
        ? `DEFEAT (${pGauge}% vs ${eGauge}%)`
        : `DRAW (${pGauge}% vs ${eGauge}%)`,
      `Final Force Gauge — Player ${pGauge}% vs Enemy ${eGauge}%.`,
      { announce: true }
    );
  }

  return { state, rejections };
}
