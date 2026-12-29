import { getMsById } from '../data/mobileSuits';
import { AIDifficulty, Command, GameState, Side, StructureKind } from '../types/game';
import {
  canActivateSquadRush,
  canDeployUnit,
  canRelocateDefender,
  canUseAbility,
  canUsePartnerSp,
  canUseSp,
  canUseTactics,
  dist2D,
  enemyOf,
  getLegalDeployBounds,
  getStructure,
} from '../engine/query';

export function decideAiCommands(
  state: GameState,
  side: Side,
  difficulty: AIDifficulty | 'passive'
): Command[] {
  if (state.finished) return [];
  if (difficulty === 'passive') return [];

  const cmds: Command[] = [];

  // 1. Handle active SP Timing Duel (always respond when cursor enters target band)
  if (state.spDuel?.active) {
    const duel = state.spDuel;
    const isAttacker = duel.casterSide === side;
    const alreadyLocked = isAttacker ? duel.attackerLocked : duel.defenderLocked;
    if (!alreadyLocked) {
      const targetThreshold =
        difficulty === 'newtype' ? 0.08 : difficulty === 'ace' ? 0.14 : difficulty === 'pilot' ? 0.22 : 0.35;
      const distToCenter = Math.abs(duel.cursorPos - 0.5);
      if (distToCenter <= targetThreshold || duel.elapsed >= 1.25) {
        cmds.push({ type: 'LOCK_SP_TIMING', side });
      }
    }
    return cmds;
  }

  // Throttle AI decision ticks by difficulty
  const interval =
    difficulty === 'newtype' ? 2 : difficulty === 'ace' ? 6 : difficulty === 'pilot' ? 12 : 22;
  if (state.tick % interval !== (side === 'enemy' ? 1 : 0)) return cmds;

  const s = state.sides[side];
  const opp = enemyOf(side);
  const myUnits = state.units.filter((u) => u.side === side);
  const activeEnemies = state.units.filter((u) => u.side === opp && u.status === 'active' && u.stealthRemaining <= 0);

  // 2. Activate Squad Rush immediately when 100% (Ace/Newtype; Pilot waits slightly)
  if ((difficulty === 'ace' || difficulty === 'newtype' || (difficulty === 'pilot' && state.timeRemaining < 100)) && canActivateSquadRush(state, side).ok) {
    cmds.push({ type: 'ACTIVATE_SQUAD_RUSH', side });
  }

  // 3. Tactics Cards (Pilot+)
  if (difficulty !== 'novice') {
    const repairingCount = myUnits.filter((u) => u.status === 'repairing' && u.repairRemaining > 12).length;
    const activeCount = myUnits.filter((u) => u.status === 'active').length;
    if (canUseTactics(state, side, 'main').ok) {
      const shouldFireMain =
        (state.timeRemaining <= 95 && activeCount >= 2) ||
        (repairingCount >= 2 && s.mainTacticsId === 'tact_main_repair') ||
        (state.climaxBoost && activeCount >= 1);
      if (shouldFireMain) cmds.push({ type: 'USE_TACTICS', side, slot: 'main' });
    }
    if (canUseTactics(state, side, 'sub').ok) {
      const baseUnderThreat = state.structures.some(
        (st) => st.side === side && !st.destroyed && st.hp / st.maxHp < 0.72
      );
      if (baseUnderThreat || (state.climaxBoost && s.cost < 10)) {
        cmds.push({ type: 'USE_TACTICS', side, slot: 'sub' });
      }
    }
  }

  // 4. Defender Relocation (Pilot+): jump to undefended base under Suppressor threat!
  if (difficulty !== 'novice' && s.cost >= 3) {
    const activeDefenders = myUnits.filter(
      (u) => u.status === 'active' && u.role === 'defense' && !u.relocatingToStructureId
    );
    for (const def of activeDefenders) {
      const leftBase = getStructure(state, side, 'base_left');
      const rightBase = getStructure(state, side, 'base_right');
      const ship = getStructure(state, side, 'ship');

      const threatAt = (stKind: StructureKind): number => {
        const st = stKind === 'base_left' ? leftBase : stKind === 'base_right' ? rightBase : ship;
        if (!st || st.destroyed) return 0;
        return activeEnemies.filter(
          (e) => dist2D(st.x, st.y, e.x, e.y) <= 28 && (e.role === 'suppression' || st.kind === 'ship')
        ).length;
      };

      const currentKind: StructureKind =
        def.guardedStructureId?.endsWith('base_left')
          ? 'base_left'
          : def.guardedStructureId?.endsWith('base_right')
          ? 'base_right'
          : 'ship';
      const curThreat = threatAt(currentKind);
      if (curThreat === 0) {
        const candidates: StructureKind[] = ['ship', 'base_left', 'base_right'];
        for (const cand of candidates) {
          if (cand !== currentKind && threatAt(cand) > 0 && canRelocateDefender(state, side, def.slotIndex, cand).ok) {
            cmds.push({ type: 'RELOCATE_DEFENDER', side, slotIndex: def.slotIndex, targetStructureKind: cand });
            break;
          }
        }
      }
    }
  }

  // 5. SP Special Attacks (prioritize Unite SP, Squad SP, Resonance SP, or high-value targets)
  if (s.sp >= 2) {
    for (const u of myUnits) {
      if (u.status !== 'active') continue;
      // Avoid wasting SP on lone Defenders on Ace/Newtype unless lethal
      if ((difficulty === 'ace' || difficulty === 'newtype') && u.role === 'defense' && s.sp < 3.5) continue;

      const wantSquad = s.squadRushActiveRemaining > 0 && s.squadSpAvailable;
      const wantPartner = canUsePartnerSp(state, u);
      const wantRes = s.beatLevel >= 2 && (difficulty === 'ace' || difficulty === 'newtype');

      if (wantSquad && canUseSp(state, side, u.slotIndex, { useSquadSp: true }).ok) {
        cmds.push({ type: 'USE_SP', side, slotIndex: u.slotIndex, useSquadSp: true });
        return cmds;
      }
      if (wantPartner && canUseSp(state, side, u.slotIndex, { usePartner: true }).ok) {
        cmds.push({ type: 'USE_SP', side, slotIndex: u.slotIndex, usePartner: true });
        return cmds;
      }
      if (canUseSp(state, side, u.slotIndex, { useResonance: wantRes }).ok) {
        cmds.push({ type: 'USE_SP', side, slotIndex: u.slotIndex, useResonance: wantRes });
        return cmds;
      }
    }
  }

  // 6. MS Abilities (keep enough cost reserve so we still deploy)
  const readyUnits = myUnits.filter((u) => u.status === 'ready');
  const activeUnits = myUnits.filter((u) => u.status === 'active');
  if (activeUnits.length >= 2 || s.cost >= 11) {
    for (const u of activeUnits) {
      if (!canUseAbility(state, side, u.slotIndex).ok) continue;
      const ms = getMsById(u.msId);
      if (!ms?.ability) continue;
      if (difficulty === 'novice' && Math.floor(state.tick / interval) % 3 !== 0) continue;

      let targetX = u.x;
      let targetY = u.y;
      if (ms.ability.needsPoint) {
        const oppBase = getStructure(state, opp, u.lane === 0 ? 'base_left' : 'base_right');
        const foe = activeEnemies[0];
        if (foe) {
          targetX = foe.x;
          targetY = foe.y;
        } else if (oppBase && !oppBase.destroyed) {
          targetX = oppBase.x;
          targetY = oppBase.y;
        }
      }
      cmds.push({ type: 'USE_ABILITY', side, slotIndex: u.slotIndex, targetX, targetY });
      break;
    }
  }

  // 7. Deploy Ready Units (tactical lane & role assignment)
  if (readyUnits.length > 0) {
    // Score each ready unit
    const leftEnemySuppressors = activeEnemies.filter((e) => e.lane === 0 && e.role === 'suppression').length;
    const rightEnemySuppressors = activeEnemies.filter((e) => e.lane === 1 && e.role === 'suppression').length;
    const leftEnemyDefenders = activeEnemies.filter((e) => e.lane === 0 && e.role === 'defense').length;
    const rightEnemyDefenders = activeEnemies.filter((e) => e.lane === 1 && e.role === 'defense').length;

    const sorted = [...readyUnits].sort((a, b) => {
      // Early-deploy bonus: pick affordable unit immediately!
      if (!s.earlyDeployClaimed && state.timeRemaining >= 175.5) {
        return a.deployCost - b.deployCost;
      }
      // Newtype prioritizes Defense immediately when enemy Suppressor is active, and Annihilation against enemy Defense
      if (difficulty === 'newtype' || difficulty === 'ace') {
        if (leftEnemySuppressors + rightEnemySuppressors > 0 && activeUnits.every((x) => x.role !== 'defense')) {
          if (a.role === 'defense' && b.role !== 'defense') return -1;
          if (b.role === 'defense' && a.role !== 'defense') return 1;
        }
        if (leftEnemyDefenders + rightEnemyDefenders > 0) {
          if (a.role === 'annihilation' && b.role !== 'annihilation') return -1;
          if (b.role === 'annihilation' && a.role !== 'annihilation') return 1;
        }
      } else if (leftEnemySuppressors + rightEnemySuppressors > 0) {
        if (a.role === 'defense' && b.role !== 'defense') return -1;
        if (b.role === 'defense' && a.role !== 'defense') return 1;
      }
      // Balance active roles
      const aActiveSame = activeUnits.filter((x) => x.role === a.role).length;
      const bActiveSame = activeUnits.filter((x) => x.role === b.role).length;
      if (aActiveSame !== bActiveSame) return aActiveSame - bActiveSame;
      return a.deployCost - b.deployCost;
    });

    const pick = sorted[0];
    if (s.cost >= pick.deployCost) {
      let lane: 0 | 1 = pick.slotIndex % 2 === 0 ? 0 : 1;
      if (pick.role === 'defense') {
        if (leftEnemySuppressors > rightEnemySuppressors) lane = 0;
        else if (rightEnemySuppressors > leftEnemySuppressors) lane = 1;
      } else if (pick.role === 'suppression') {
        // Attack the lane WITHOUT an enemy defender (classic arcade mind-game!)
        if (difficulty !== 'novice') {
          if (leftEnemyDefenders < rightEnemyDefenders) lane = 0;
          else if (rightEnemyDefenders < leftEnemyDefenders) lane = 1;
        }
      } else if (pick.role === 'annihilation') {
        // Hunt enemy defenders or clustered enemies
        if (leftEnemyDefenders > rightEnemyDefenders) lane = 0;
        else if (rightEnemyDefenders > leftEnemyDefenders) lane = 1;
      }

      const bounds = getLegalDeployBounds(state, side, lane);
      const x = lane === 0 ? 25 + ((pick.slotIndex * 3) % 10) - 4 : 75 + ((pick.slotIndex * 3) % 10) - 4;
      let y = side === 'player' ? bounds.maxY - 6 : bounds.minY + 6;
      if (pick.role === 'defense') {
        y = side === 'player' ? 30 : 70;
      }
      if (canDeployUnit(state, side, pick.slotIndex, x, y).ok) {
        cmds.push({ type: 'DEPLOY_UNIT', side, slotIndex: pick.slotIndex, x, y });
      }
    }
  }

  return cmds;
}
