import { ARCADE_STAGES, CHALLENGE_SCENARIOS, META_DECKS, validateDeck } from '../src/data/decks';
import { DOJO_DRILLS } from '../src/data/drills';
import { LINK_MAP } from '../src/data/links';
import { MOBILE_SUITS, MS_MAP } from '../src/data/mobileSuits';
import { PILOT_MAP, PILOTS } from '../src/data/pilots';
import { TACTICS_CARDS } from '../src/data/tactics';

const errors: string[] = [];

if (MOBILE_SUITS.length < 48) errors.push(`Expected >= 48 MS, got ${MOBILE_SUITS.length}`);
if (PILOTS.length < 48) errors.push(`Expected >= 48 Pilots, got ${PILOTS.length}`);
if (TACTICS_CARDS.length < 12) errors.push(`Expected >= 12 Tactics, got ${TACTICS_CARDS.length}`);
if (META_DECKS.length < 6) errors.push(`Expected >= 6 Meta Decks, got ${META_DECKS.length}`);

const msIds = new Set<string>();
for (const ms of MOBILE_SUITS) {
  if (msIds.has(ms.id)) errors.push(`Duplicate MS id: ${ms.id}`);
  msIds.add(ms.id);
  for (const l of ms.links) {
    if (!LINK_MAP[l]) errors.push(`MS ${ms.id} references unknown link: ${l}`);
  }
  if (ms.sp.partnerMsId && !MS_MAP[ms.sp.partnerMsId]) {
    errors.push(`MS ${ms.id} references unknown partnerMsId: ${ms.sp.partnerMsId}`);
  }
  if (ms.signaturePilotId && !PILOT_MAP[ms.signaturePilotId]) {
    errors.push(`MS ${ms.id} references unknown signaturePilotId: ${ms.signaturePilotId}`);
  }
  if (ms.cost < 1 || ms.cost > 9) errors.push(`MS ${ms.id} cost out of range: ${ms.cost}`);
}

const pilotIds = new Set<string>();
for (const pl of PILOTS) {
  if (pilotIds.has(pl.id)) errors.push(`Duplicate Pilot id: ${pl.id}`);
  pilotIds.add(pl.id);
  for (const l of pl.links) {
    if (!LINK_MAP[l]) errors.push(`Pilot ${pl.id} references unknown link: ${l}`);
  }
  if (pl.signatureMsId && !MS_MAP[pl.signatureMsId]) {
    errors.push(`Pilot ${pl.id} references unknown signatureMsId: ${pl.signatureMsId}`);
  }
  if (pl.cost < 1 || pl.cost > 7) errors.push(`Pilot ${pl.id} cost out of range: ${pl.cost}`);
}

for (const deck of META_DECKS) {
  const res = validateDeck(deck);
  if (!res.valid) errors.push(`Deck ${deck.id} invalid: ${res.errors.join('; ')}`);
}

for (const drill of DOJO_DRILLS) {
  if (!META_DECKS.some((d) => d.id === drill.playerDeckId)) errors.push(`Drill ${drill.id} bad playerDeckId`);
  if (!META_DECKS.some((d) => d.id === drill.enemyDeckId)) errors.push(`Drill ${drill.id} bad enemyDeckId`);
  if (!ARCADE_STAGES.some((s) => s.id === drill.stageId)) errors.push(`Drill ${drill.id} bad stageId`);
}

for (const ch of CHALLENGE_SCENARIOS) {
  if (!META_DECKS.some((d) => d.id === ch.enemyDeckId)) errors.push(`Challenge ${ch.id} bad enemyDeckId`);
  if (!ARCADE_STAGES.some((s) => s.id === ch.stageId)) errors.push(`Challenge ${ch.id} bad stageId`);
}

if (errors.length > 0) {
  console.error('DATA VALIDATION FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(
  `validate:data PASS — ${MOBILE_SUITS.length} MS, ${PILOTS.length} Pilots, ${Object.keys(LINK_MAP).length} Links, ${TACTICS_CARDS.length} Tactics, ${META_DECKS.length} Meta Decks, ${DOJO_DRILLS.length} Drills, ${CHALLENGE_SCENARIOS.length} Challenges.`
);
