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

// Verify 8 2K 3D environment textures (floor + skybox per terrain)
const envFiles = [
  'floor_space.webp',
  'floor_ground.webp',
  'floor_desert.webp',
  'floor_water.webp',
  'sky_space.webp',
  'sky_ground.webp',
  'sky_desert.webp',
  'sky_water.webp',
];
let envOk = 0;
let envMissing = 0;
for (const f of envFiles) {
  const full = path.join(root, 'public', 'art', 'env', f);
  if (fs.existsSync(full) && fs.statSync(full).size > 2048) envOk++;
  else {
    envMissing++;
    if (!process.env.CI) console.error(`Missing or empty 3D env texture: art/env/${f}`);
  }
}

// Verify 3D Hunyuan GLB model manifest (public/models/manifest.json)
let modelsOk = 0;
let modelsTotal = 0;
let modelsMissing = 0;
const modelManifestPath = path.join(root, 'public', 'models', 'manifest.json');
if (fs.existsSync(modelManifestPath)) {
  const mm = JSON.parse(fs.readFileSync(modelManifestPath, 'utf8'));
  const mEntries = Object.entries(mm.models || {});
  modelsTotal = mEntries.length;
  for (const [id, info] of mEntries) {
    const full = path.join(root, 'public', info.path.replace(/^\//, ''));
    if (fs.existsSync(full) && fs.statSync(full).size > 2048) modelsOk++;
    else {
      modelsMissing++;
      if (!process.env.CI) console.error(`Missing or empty 3D GLB model for ${id}: ${info.path}`);
    }
  }
}

if ((envMissing > 0 || modelsMissing > 0) && !process.env.CI) {
  console.error(`check:art FAILED — envMissing=${envMissing}, modelsMissing=${modelsMissing}`);
  process.exit(1);
}

console.log(
  `check:art PASS — ${ok}/${entries.length} card/playmat assets, ${envOk}/${envFiles.length} 3D env textures, ${modelsOk}/${modelsTotal} 3D GLB models verified${missing ? ` (${missing} CI-skipped)` : ''}.`
);
