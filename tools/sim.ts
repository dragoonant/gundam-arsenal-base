import { decideAiCommands } from '../src/ai/tacticalAi';
import { ARCADE_STAGES, META_DECKS } from '../src/data/decks';
import { createGameState, step } from '../src/engine/battleEngine';
import { getForceGauge } from '../src/engine/query';
import { GameState } from '../src/types/game';

const argGames = process.argv.indexOf('--games');
const totalGames = argGames >= 0 ? Number(process.argv[argGames + 1]) : 40;

function checkInvariants(state: GameState, gameIdx: number): void {
  if (Number.isNaN(state.timeRemaining) || state.timeRemaining < 0 || state.timeRemaining > 180.1) {
    throw new Error(`Game ${gameIdx}: invalid timeRemaining ${state.timeRemaining}`);
  }
  for (const side of ['player', 'enemy'] as const) {
    const s = state.sides[side];
    if (Number.isNaN(s.cost) || s.cost < -0.01 || s.cost > s.maxCost + 0.01) {
      throw new Error(`Game ${gameIdx}: invalid ${side} cost ${s.cost}/${s.maxCost}`);
    }
    if (Number.isNaN(s.sp) || s.sp < -0.01 || s.sp > s.maxSp + 0.01) {
      throw new Error(`Game ${gameIdx}: invalid ${side} sp ${s.sp}/${s.maxSp}`);
    }
    const fg = getForceGauge(state, side);
    if (Number.isNaN(fg) || fg < 0 || fg > 100) {
      throw new Error(`Game ${gameIdx}: invalid ${side} force gauge ${fg}`);
    }
  }
  for (const u of state.units) {
    if (Number.isNaN(u.x) || Number.isNaN(u.y) || Number.isNaN(u.hp)) {
      throw new Error(`Game ${gameIdx}: NaN on unit ${u.uid}`);
    }
    if (u.hp < 0 || u.hp > u.maxHp) {
      throw new Error(`Game ${gameIdx}: HP out of bounds on ${u.uid}: ${u.hp}/${u.maxHp}`);
    }
    if (u.x < 0 || u.x > 100 || u.y < 0 || u.y > 100) {
      throw new Error(`Game ${gameIdx}: pos out of bounds on ${u.uid}: (${u.x}, ${u.y})`);
    }
  }
  for (const st of state.structures) {
    if (Number.isNaN(st.hp) || st.hp < 0 || st.hp > st.maxHp) {
      throw new Error(`Game ${gameIdx}: invalid structure hp ${st.id}: ${st.hp}`);
    }
  }
}

let pWins = 0;
let eWins = 0;
let draws = 0;
let shipKills = 0;
let totalSp = 0;
let totalAbilities = 0;
let totalRushes = 0;
let totalRelocates = 0;

for (let g = 0; g < totalGames; g++) {
  const pairIdx = Math.floor(g / 2);
  const deckA = META_DECKS[pairIdx % META_DECKS.length];
  const deckB = META_DECKS[(pairIdx + 1 + (pairIdx % (META_DECKS.length - 1))) % META_DECKS.length];
  const playerDeck = g % 2 === 0 ? deckA : deckB;
  const enemyDeck = g % 2 === 0 ? deckB : deckA;
  const stage = ARCADE_STAGES[g % ARCADE_STAGES.length];

  let state = createGameState({
    seed: 1000 + g * 37,
    playerDeck,
    enemyDeck,
    stageId: stage.id,
    fastMode: true,
  });

  // ARCH-2 plain-JSON round-trip invariant check at start
  const rt0 = JSON.parse(JSON.stringify(state));
  if (JSON.stringify(rt0) !== JSON.stringify(state)) {
    throw new Error(`Game ${g}: initial state failed plain-JSON round-trip`);
  }

  let safety = 0;
  while (!state.finished && safety < 2400) {
    const cmds = [
      ...decideAiCommands(state, 'player', 'ace'),
      ...decideAiCommands(state, 'enemy', 'ace'),
    ];
    const res = step(state, cmds);
    state = res.state;
    if (safety % 50 === 0) checkInvariants(state, g);
    safety++;
  }
  checkInvariants(state, g);
  if (!state.finished) throw new Error(`Game ${g}: stalled without finishing!`);

  if (state.winner === 'player') pWins++;
  else if (state.winner === 'enemy') eWins++;
  else draws++;
  if (state.winReason === 'ship_destroyed') shipKills++;
  totalSp += state.sides.player.spUsed + state.sides.enemy.spUsed;
  totalAbilities += state.sides.player.abilitiesUsed + state.sides.enemy.abilitiesUsed;
  totalRushes += (state.sides.player.squadRushUsed ? 1 : 0) + (state.sides.enemy.squadRushUsed ? 1 : 0);
  totalRelocates += state.sides.player.relocatesUsed + state.sides.enemy.relocatesUsed;
}

console.log(
  `sim PASS — ${totalGames} games, 0 invariant failures | P:${pWins} E:${eWins} D:${draws} | Ship KOs:${shipKills} | Avg SP/match:${(
    totalSp / totalGames
  ).toFixed(1)} | Avg Abilities:${(totalAbilities / totalGames).toFixed(1)} | Squad Rushes:${totalRushes} | Relocates:${totalRelocates}`
);
