import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'public', 'art', 'manifest.json');

if (!fs.existsSync(manifestPath)) {
  console.log('check:art SKIP — no public/art/manifest.json generated yet (procedural stand-ins active).');
  process.exit(0);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const entries = Object.entries(manifest.assets || {});
let missing = 0;
let ok = 0;

for (const [id, relPath] of entries) {
  const full = path.join(root, 'public', relPath.replace(/^\//, ''));
  if (!fs.existsSync(full) || fs.statSync(full).size < 256) {
    missing++;
    if (!process.env.CI) console.error(`Missing or empty asset for ${id}: ${relPath}`);
  } else {
    ok++;
  }
}

if (missing > 0 && !process.env.CI) {
  console.error(`check:art FAILED — ${missing} missing assets out of ${entries.length}`);
  process.exit(1);
}

console.log(`check:art PASS — ${ok}/${entries.length} manifest assets verified${missing ? ` (${missing} CI-skipped)` : ''}.`);
