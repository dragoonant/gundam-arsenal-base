import { decideAiCommands } from '../src/ai/tacticalAi';
import { ARCADE_STAGES, META_DECKS } from '../src/data/decks';
import { createGameState, step } from '../src/engine/battleEngine';
import { AIDifficulty } from '../src/types/game';

function runMatchup(tierA: AIDifficulty, tierB: AIDifficulty, games: number) {
  let winsA = 0;
  let winsB = 0;
  let draws = 0;

  for (let g = 0; g < games; g++) {
    // Pair by Math.floor(g / 2) and alternate seats (KB gotcha)
    const pairIdx = Math.floor(g / 2);
    const deck1 = META_DECKS[pairIdx % META_DECKS.length];
    const deck2 = META_DECKS[(pairIdx + 2) % META_DECKS.length];
    const aIsPlayer = g % 2 === 0;

    let state = createGameState({
      seed: 5000 + pairIdx * 97 + (aIsPlayer ? 1 : 2),
      playerDeck: aIsPlayer ? deck1 : deck2,
      enemyDeck: aIsPlayer ? deck2 : deck1,
      stageId: ARCADE_STAGES[pairIdx % ARCADE_STAGES.length].id,
      fastMode: true,
    });

    let ticks = 0;
    while (!state.finished && ticks < 2400) {
      const cmds = [
        ...decideAiCommands(state, 'player', aIsPlayer ? tierA : tierB),
        ...decideAiCommands(state, 'enemy', aIsPlayer ? tierB : tierA),
      ];
      state = step(state, cmds).state;
      ticks++;
    }

    if (state.winner === 'draw' || !state.winner) draws++;
    else if ((state.winner === 'player' && aIsPlayer) || (state.winner === 'enemy' && !aIsPlayer)) winsA++;
    else winsB++;
  }
  const pct = ((winsA / games) * 100).toFixed(1);
  console.log(`${tierA} vs ${tierB} (${games} mirrored games): ${winsA}W-${winsB}L-${draws}D (${pct}%)`);
  return { winsA, winsB, draws };
}

const r1 = runMatchup('newtype', 'novice', 16);
const r2 = runMatchup('ace', 'novice', 16);
const r3 = runMatchup('newtype', 'pilot', 12);

if (r1.winsA < 13) {
  console.error(`AI bench gate failed: Newtype should dominate Novice (>= 13/16), got ${r1.winsA}/16`);
  process.exit(1);
}
if (r2.winsA < 12) {
  console.error(`AI bench gate failed: Ace should beat Novice (>= 12/16), got ${r2.winsA}/16`);
  process.exit(1);
}
console.log(`ai:bench PASS (Newtype vs Pilot: ${r3.winsA}W-${r3.winsB}L-${r3.draws}D)`);
