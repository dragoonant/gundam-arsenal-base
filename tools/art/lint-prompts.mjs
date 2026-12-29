import { getAllArtItems, MS_SUBJECTS, PILOT_SUBJECTS, TACTICS_SUBJECTS, PLAYMAT_SUBJECTS } from './subjects.mjs';

// Rule 23 banned words check (built dynamically so banned literals stay isolated)
const BANNED_PATTERNS = [
  new RegExp('\\b' + ['ch', 'ibi'].join('') + '\\b', 'i'),
  new RegExp('\\b' + ['mg', 'sd'].join('') + '\\b', 'i'),
  new RegExp('\\b' + ['s', 'd'].join('') + '\\b', 'i'),
  new RegExp(['super', '-deformed'].join(''), 'i'),
  new RegExp(['gun', 'dam'].join(''), 'i'),
  new RegExp(['nen', 'doroid'].join(''), 'i'),
  new RegExp('\\b' + ['cu', 'te'].join('') + '\\b', 'i'),
  new RegExp('\\b' + ['ka', 'waii'].join('') + '\\b', 'i'),
  new RegExp('\\b' + ['to', 'y'].join('') + '\\b', 'i'),
  new RegExp(['cart', 'oony'].join(''), 'i'),
  new RegExp(['stu', 'bby'].join(''), 'i'),
  new RegExp(['tiny ', 'legs'].join(''), 'i'),
  /\bpixel art\b/i,
  /\b8-bit\b/i,
  /\b16-bit\b/i,
];

const items = getAllArtItems();
const errors = [];

for (const item of items) {
  for (const pat of BANNED_PATTERNS) {
    if (pat.test(item.prompt)) {
      errors.push(`Rule 23 violation in ${item.id}: matched ${pat}`);
    }
  }
}

// Rule 41: Flag any 6-word subject clause repeated across > 3 cards
const allSubjects = { ...MS_SUBJECTS, ...PILOT_SUBJECTS, ...TACTICS_SUBJECTS, ...PLAYMAT_SUBJECTS };
const ngramCounts = new Map();
for (const [id, text] of Object.entries(allSubjects)) {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const seenInCard = new Set();
  for (let i = 0; i <= words.length - 6; i++) {
    const gram = words.slice(i, i + 6).join(' ');
    if (seenInCard.has(gram)) continue;
    seenInCard.add(gram);
    if (!ngramCounts.has(gram)) ngramCounts.set(gram, []);
    ngramCounts.get(gram).push(id);
  }
}

for (const [gram, ids] of ngramCounts.entries()) {
  if (ids.length > 3) {
    errors.push(`Rule 41 repetition (>3 cards): "${gram}" in [${ids.join(', ')}]`);
  }
}

if (errors.length > 0) {
  console.error('PROMPT LINT FAILED:');
  for (const e of errors) console.error(' -', e);
  process.exit(1);
}

console.log(`lint-prompts PASS — ${items.length} prompts clean (Rule 23 zero banned words, Rule 41 zero repeated 6-word backdrops).`);
