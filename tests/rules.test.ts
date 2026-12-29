import { describe, expect, it } from 'vitest';
import { decideAiCommands } from '../src/ai/tacticalAi';
import { getDeckById, META_DECKS, validateDeck } from '../src/data/decks';
import { computeActiveLinks } from '../src/data/links';
import { createGameState, step } from '../src/engine/battleEngine';
import { canDeployUnit, canUseAbility, canUsePartnerSp, canUseTactics, evaluateTimingCursor, getEffectiveStats, getForceGauge, getLegalDeployBounds, getRoleMultiplier, getStructure, isStructureDefended } from '../src/engine/query';
import { DOJO_DRILLS } from '../src/data/drills';

describe('Gundam Arsenal Base 1:1 Rules Engine', () => {
  it('ARCH-1 & ARCH-2: deterministic plain-JSON state and exact seeded replay', () => {
    const deckA = getDeckById('deck_seed_sq_221');
    const deckB = getDeckById('deck_uc_cca_221');

    let s1 = createGameState({ seed: 4242, playerDeck: deckA, enemyDeck: deckB, stageId: 'stage_orbital_space', fastMode: true });
    let s2 = createGameState({ seed: 4242, playerDeck: deckA, enemyDeck: deckB, stageId: 'stage_orbital_space', fastMode: true });

    expect(JSON.parse(JSON.stringify(s1))).toEqual(s1);

    for (let i = 0; i < 200; i++) {
      const c1 = [...decideAiCommands(s1, 'player', 'ace'), ...decideAiCommands(s1, 'enemy', 'ace')];
      const c2 = [...decideAiCommands(s2, 'player', 'ace'), ...decideAiCommands(s2, 'enemy', 'ace')];
      s1 = step(s1, c1).state;
      s2 = step(s2, c2).state;
    }

    expect(s1.tick).toBe(s2.tick);
    expect(s1.sides.player.cost).toBe(s2.sides.player.cost);
    expect(getForceGauge(s1, 'player')).toBe(getForceGauge(s2, 'player'));
    expect(getForceGauge(s1, 'enemy')).toBe(getForceGauge(s2, 'enemy'));
  });

  it('DECK-1 & LINK-1..2: all 6 meta decks validate and activate Link Abilities', () => {
    for (const d of META_DECKS) {
      expect(validateDeck(d).valid).toBe(true);
      const links = computeActiveLinks(d);
      expect(links.length).toBeGreaterThanOrEqual(2);
    }
    const seedDeck = getDeckById('deck_seed_sq_221');
    const links = computeActiveLinks(seedDeck);
    expect(links.some((l) => l.linkId === 'link_seed')).toBe(true);
    expect(links.some((l) => l.linkId === 'link_squad_rush')).toBe(true);
  });

  it('COST-1..3: starts at 15 cost, +2 Early-Deploy bonus within 180..175, regens +1 per 2.4s', () => {
    const deck = getDeckById('deck_0079_classic_221');
    let state = createGameState({ seed: 101, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground' });
    expect(state.timeRemaining).toBe(180);
    expect(state.sides.player.cost).toBe(15);

    const slot0Cost = state.units.find((u) => u.side === 'player' && u.slotIndex === 0)!.deployCost;
    state = step(state, [{ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 }]).state;
    expect(state.sides.player.earlyDeployClaimed).toBe(true);
    // 15 - slot0Cost + 2 + 1 tick of regen (~0.0417)
    expect(state.sides.player.cost).toBeCloseTo(15 - slot0Cost + 2 + 0.1 / 2.4, 2);

    // Advance 24 ticks (2.4s) -> +1.0 cost
    const beforeCost = state.sides.player.cost;
    for (let i = 0; i < 24; i++) state = step(state).state;
    expect(state.sides.player.cost - beforeCost).toBeCloseTo(1.0, 2);
  });

  it('ROLE-1: exact asymmetric role multipliers', () => {
    expect(getRoleMultiplier('annihilation', 'unit', 'defense')).toBe(2.0);
    expect(getRoleMultiplier('defense', 'unit', 'suppression')).toBe(2.0);
    expect(getRoleMultiplier('defense', 'unit', 'annihilation')).toBe(0.7);
    expect(getRoleMultiplier('suppression', 'unit', 'defense')).toBe(0.7);
    expect(getRoleMultiplier('suppression', 'structure')).toBe(1.7);
    expect(getRoleMultiplier('annihilation', 'unit', 'suppression')).toBe(1.0);
  });

  it('ROLE-3 & ROLE-4: Defender x0.20 aura protects Base and drops instantly on Cost-3 Relocation + breaks enemy locks', () => {
    const deck = getDeckById('deck_0079_classic_221');
    let state = createGameState({ seed: 202, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground', startingCost: 20 });

    // Slot 4 is Guncannon + Kai (Defense)
    state = step(state, [
      { type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 25, y: 30 },
      { type: 'DEPLOY_UNIT', side: 'enemy', slotIndex: 0, x: 25, y: 55 },
    ]).state;

    const leftBase = getStructure(state, 'player', 'base_left')!;
    expect(isStructureDefended(state, leftBase)).toBe(true);

    // Let enemy Annihilation unit lock onto our Defender
    const enemyHunter = state.units.find((u) => u.side === 'enemy' && u.slotIndex === 0)!;
    const playerDef = state.units.find((u) => u.side === 'player' && u.slotIndex === 4)!;
    expect(enemyHunter.targetId).toBe(playerDef.uid);

    // Relocate Defender to Right Base (Cost 3)
    const costBefore = state.sides.player.cost;
    state = step(state, [{ type: 'RELOCATE_DEFENDER', side: 'player', slotIndex: 4, targetStructureKind: 'base_right' }]).state;

    expect(state.sides.player.cost).toBeLessThan(costBefore - 2.5);
    expect(isStructureDefended(state, getStructure(state, 'player', 'base_left')!)).toBe(false);
    // Lock-drop trick verified!
    const enemyHunterAfter = state.units.find((u) => u.side === 'enemy' && u.slotIndex === 0)!;
    expect(enemyHunterAfter.targetId).not.toBe(playerDef.uid);
  });

  it('FIELD-2 & FIELD-5: 30/30/40 Force Gauge & dynamic deploy zone expansion on Base destruction', () => {
    const deck = getDeckById('deck_0079_classic_221');
    const state = createGameState({ seed: 303, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground' });
    expect(getForceGauge(state, 'enemy')).toBe(100);
    expect(getLegalDeployBounds(state, 'player', 0).maxY).toBe(48);

    // Simulate enemy Left Base destroyed
    const eLeft = getStructure(state, 'enemy', 'base_left')!;
    eLeft.hp = 0;
    eLeft.destroyed = true;
    expect(getForceGauge(state, 'enemy')).toBe(70);
    expect(getLegalDeployBounds(state, 'player', 0).maxY).toBe(68);
    expect(canDeployUnit(state, 'player', 0, 25, 62).ok).toBe(true);
    expect(canDeployUnit(state, 'player', 0, 75, 62).ok).toBe(false);
  });

  it('ABIL-1 & ABIL-3: Manual MS Ability spends shared Cost and enters cooldown', () => {
    const deck = getDeckById('deck_seed_sq_221');
    let state = createGameState({ seed: 404, playerDeck: deck, enemyDeck: deck, stageId: 'stage_orbital_space', startingCost: 22 });

    // Slot 0 = Strike Freedom (summon_drones, Cost 3)
    state = step(state, [{ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 }]).state;
    const costBefore = state.sides.player.cost;
    state = step(state, [{ type: 'USE_ABILITY', side: 'player', slotIndex: 0 }]).state;

    expect(state.drones.length).toBe(1);
    expect(state.sides.player.cost).toBeLessThan(costBefore - 2.5);
    expect(state.units.find((u) => u.side === 'player' && u.slotIndex === 0)!.abilityCooldown).toBeGreaterThan(28);
  });

  it('SP-1..5 & BEAT-1..2: Interactive Timing Bar Duel, Unite SP, and Echoes Beat Level', () => {
    const deck = getDeckById('deck_seed_sq_221');
    let state = createGameState({
      seed: 505,
      playerDeck: deck,
      enemyDeck: deck,
      stageId: 'stage_orbital_space',
      startingCost: 25,
      startingSp: 5,
    });

    // Deploy Strike Freedom (slot 0) + Infinite Justice (slot 4) -> unlocks Unite SP!
    state = step(state, [
      { type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 44 },
      { type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 25, y: 30 },
      { type: 'DEPLOY_UNIT', side: 'enemy', slotIndex: 0, x: 25, y: 55 },
    ]).state;

    const sf = state.units.find((u) => u.side === 'player' && u.slotIndex === 0)!;
    expect(canUsePartnerSp(state, sf)).toBe(true);

    // Fire Unite SP (pauses battlefield & opens interactive Timing Bar)
    state = step(state, [{ type: 'USE_SP', side: 'player', slotIndex: 0, usePartner: true }]).state;
    expect(state.spDuel?.active).toBe(true);
    expect(state.spDuel?.isPartnerSp).toBe(true);

    const timeFrozen = state.timeRemaining;
    // Step until cursor hits center PERFECT zone
    for (let i = 0; i < 6; i++) {
      state = step(state).state;
      if (state.spDuel && evaluateTimingCursor(state.spDuel.cursorPos) === 'perfect') break;
    }
    expect(state.timeRemaining).toBe(timeFrozen); // Paused during timing duel

    // Lock both sides
    state = step(state, [
      { type: 'LOCK_SP_TIMING', side: 'player' },
      { type: 'LOCK_SP_TIMING', side: 'enemy' },
    ]).state;

    expect(state.spDuel).toBeNull();
    expect(state.sides.player.spUsed).toBe(1);
    expect(state.sides.player.beatLevel).toBe(1);
    expect(state.sides.player.beatBuffRemaining).toBeGreaterThan(15);
  });

  it('TACT-1, RUSH-1..2 & CLIMAX-1..2: Tactics Cards, Squad Rush 35-cap, and Climax Boost at 60s', () => {
    const deck = getDeckById('deck_seed_sq_221');
    let state = createGameState({
      seed: 606,
      playerDeck: deck,
      enemyDeck: deck,
      stageId: 'stage_orbital_space',
      startingTime: 60.5,
      startingCost: 15,
      startingRushGauge: 100,
    });

    // Activate Main Tactics (Vanguard Cost Surge: +6 Cost, +1 SP)
    state = step(state, [{ type: 'USE_TACTICS', side: 'player', slot: 'main' }]).state;
    expect(state.sides.player.mainTacticsUsed).toBe(true);
    expect(state.sides.player.cost).toBeGreaterThanOrEqual(21);
    expect(state.sides.player.sp).toBeGreaterThanOrEqual(1);

    // Activate Squad Rush -> maxCost 35, +12 Cost, 30s active, Squad SP ready
    state = step(state, [{ type: 'ACTIVATE_SQUAD_RUSH', side: 'player' }]).state;
    expect(state.sides.player.maxCost).toBe(35);
    expect(state.sides.player.squadRushActiveRemaining).toBeGreaterThan(29);
    expect(state.sides.player.squadSpAvailable).toBe(true);

    // Step past 60s -> Climax Boost activates
    for (let i = 0; i < 8; i++) state = step(state).state;
    expect(state.climaxBoost).toBe(true);

    // Verify stats include Squad Rush +1.2x
    const unit = state.units.find((u) => u.side === 'player' && u.slotIndex === 0)!;
    const eff = getEffectiveStats(state, unit);
    expect(eff.ranged).toBeGreaterThan(unit.baseRanged * 1.15);
  });

  it('WIN-1: destroying enemy Battleship wins the match immediately', () => {
    const deck = getDeckById('deck_0079_classic_221');
    let state = createGameState({ seed: 707, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground', startingCost: 25, startingSp: 5, fastMode: true });

    // Lower enemy bases & ship so a single SP finishes the Battleship
    const eL = getStructure(state, 'enemy', 'base_left')!;
    const eR = getStructure(state, 'enemy', 'base_right')!;
    const eShip = getStructure(state, 'enemy', 'ship')!;
    eL.hp = 0;
    eL.destroyed = true;
    eR.hp = 0;
    eR.destroyed = true;
    eShip.hp = 50;

    state = step(state, [{ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 2, x: 50, y: 66 }]).state;
    for (let i = 0; i < 60 && !state.finished; i++) {
      state = step(state).state;
    }
    expect(state.finished).toBe(true);
    expect(state.winner).toBe('player');
    expect(state.winReason).toBe('ship_destroyed');
  });

  it('AUDIT-REG-1: Drills 5 & 6 preset units all deploy cleanly with sufficient startingCost', () => {
    for (const id of ['drill_4_sp_timing', 'drill_5_tactics_rush']) {
      const dr = DOJO_DRILLS.find((d) => d.id === id)!;
      let state = createGameState({
        seed: 808,
        playerDeck: getDeckById(dr.playerDeckId),
        enemyDeck: getDeckById(dr.enemyDeckId),
        stageId: dr.stageId,
        startingTime: dr.startingTime,
        startingCost: dr.startingCost,
        startingSp: dr.startingSp,
        drillId: dr.id,
      });
      const cmds = (dr.presetActions ?? []).map((a) => ({
        type: 'DEPLOY_UNIT' as const,
        side: a.side,
        slotIndex: a.slotIndex,
        x: a.x,
        y: a.y,
      }));
      const res = step(state, cmds);
      expect(res.rejections).toEqual([]);
      const activePlayers = res.state.units.filter((u) => u.side === 'player' && u.status === 'active');
      expect(activePlayers.length).toBe(2);
    }
  });

  it('AUDIT-REG-2: Short-range MS Ability respects weapon range, and Defender mid-relocation redirects to Ship if target Base falls', () => {
    const deck = getDeckById('deck_0079_classic_221');
    let state = createGameState({ seed: 909, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground', startingCost: 25 });

    // Slot 0 = RX-78-2 (combo_strike, range 2 -> maxAbilRange = 20). Place enemy far away at y=86
    state = step(state, [
      { type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 24 },
      { type: 'DEPLOY_UNIT', side: 'enemy', slotIndex: 0, x: 25, y: 86 },
      { type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 25, y: 30 },
    ]).state;
    expect(canUseAbility(state, 'player', 0).ok).toBe(false);

    // Relocate Defender to Right Base, then destroy Right Base mid-flight -> redirects to Battleship!
    state = step(state, [{ type: 'RELOCATE_DEFENDER', side: 'player', slotIndex: 4, targetStructureKind: 'base_right' }]).state;
    const pRight = getStructure(state, 'player', 'base_right')!;
    pRight.hp = 0;
    pRight.destroyed = true;
    state = step(state).state;
    const def = state.units.find((u) => u.side === 'player' && u.slotIndex === 4)!;
    expect(def.relocatingToStructureId).toBe('player_ship');
  });

  it('AUDIT-REG-3: Tactics cards refuse no-op activation when zero valid targets exist', () => {
    const deck = getDeckById('deck_0079_classic_221'); // Main = Emergency Overhaul (repair_cut_all)
    const state = createGameState({ seed: 910, playerDeck: deck, enemyDeck: deck, stageId: 'stage_jaburo_ground' });
    expect(canUseTactics(state, 'player', 'main').ok).toBe(false);
  });
});
