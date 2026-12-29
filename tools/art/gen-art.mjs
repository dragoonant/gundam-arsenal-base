import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { getAllArtItems } from './subjects.mjs';

const FLUX_URL = 'http://127.0.0.1:7880';
const root = process.cwd();
const publicDir = path.join(root, 'public');
const sheetsDir = path.join(root, 'tools', 'out', 'sheets');
const manifestPath = path.join(publicDir, 'art', 'manifest.json');

const args = process.argv.slice(2);
const pilotOnly = args.includes('--pilot');
const force = args.includes('--force');
const onlyArgIdx = args.indexOf('--only');
const onlyIds = onlyArgIdx >= 0 ? new Set(args[onlyArgIdx + 1].split(',')) : null;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateOne(item, seed) {
  const res = await fetch(`${FLUX_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'klein',
      prompt: item.prompt,
      aspect: item.aspect,
      megapixels: item.megapixels,
      batch: 1,
      seed,
    }),
  });
  if (!res.ok) throw new Error(`Flux POST failed (${res.status}): ${await res.text()}`);
  const { id } = await res.json();

  for (let i = 0; i < 180; i++) {
    await sleep(1000);
    const poll = await fetch(`${FLUX_URL}/api/jobs/${id}`);
    if (!poll.ok) continue;
    const job = await poll.json();
    if (job.status === 'done' && job.images?.length > 0) {
      const imgRes = await fetch(`${FLUX_URL}/files/${id}/${job.images[0]}`);
      if (!imgRes.ok) throw new Error(`Flux file fetch failed: ${imgRes.status}`);
      return Buffer.from(await imgRes.arrayBuffer());
    }
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw new Error(`Flux job ${id} ${job.status}: ${job.error || ''}`);
    }
  }
  throw new Error(`Flux job ${id} timed out`);
}

async function processAndSave(rawBuf, item) {
  const meta = await sharp(rawBuf).metadata();
  const w = meta.width || 1024;
  const h = meta.height || 768;
  const trimX = Math.round(w * (item.trimPct || 0.03));
  const trimY = Math.round(h * (item.trimPct || 0.03));

  const outFull = path.join(publicDir, item.outRel);
  fs.mkdirSync(path.dirname(outFull), { recursive: true });

  await sharp(rawBuf)
    .extract({
      left: trimX,
      top: trimY,
      width: Math.max(64, w - trimX * 2),
      height: Math.max(64, h - trimY * 2),
    })
    .resize(item.width, item.height, { fit: 'cover', position: 'centre' })
    .webp({ quality: 84 })
    .toFile(outFull);
}

async function buildContactSheet(sheetItems, outPath) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const cols = 4;
  const rows = Math.ceil(sheetItems.length / cols);
  const cellW = 256;
  const cellH = 192;
  const composites = [];

  for (let i = 0; i < sheetItems.length; i++) {
    const it = sheetItems[i];
    const full = path.join(publicDir, it.outRel);
    if (!fs.existsSync(full)) continue;
    const thumb = await sharp(full).resize(cellW, cellH, { fit: 'cover' }).png().toBuffer();
    composites.push({
      input: thumb,
      left: (i % cols) * cellW,
      top: Math.floor(i / cols) * cellH,
    });
  }

  await sharp({
    create: {
      width: cols * cellW,
      height: Math.max(1, rows) * cellH,
      channels: 4,
      background: { r: 8, g: 16, b: 28, alpha: 1 },
    },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

function writeManifest(allItems) {
  const assets = {};
  for (const it of allItems) {
    const full = path.join(publicDir, it.outRel);
    if (fs.existsSync(full)) {
      assets[it.id] = it.outRel;
    }
  }
  fs.mkdirSync(path.dirname(manifestPath), { recursive: true });
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), count: Object.keys(assets).length, assets }, null, 2) + '\n'
  );
}

async function main() {
  // Check Flux Studio status & keep model resident for batch
  const stRes = await fetch(`${FLUX_URL}/api/status`);
  if (!stRes.ok) throw new Error(`Flux Studio not reachable at ${FLUX_URL}`);
  await fetch(`${FLUX_URL}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ freeAfter: false }),
  });

  const allItems = getAllArtItems();
  let targets = allItems;
  if (pilotOnly) {
    const pilotSet = new Set(['ms_strike_freedom', 'pl_kira_destiny', 'tact_main_assault', 'stage_orbital_space']);
    targets = allItems.filter((i) => pilotSet.has(i.id));
  } else if (onlyIds) {
    targets = allItems.filter((i) => onlyIds.has(i.id));
  }

  console.log(`Generating ${targets.length} Flux Studio assets (pilot=${pilotOnly}, force=${force})...`);
  let done = 0;
  for (let idx = 0; idx < targets.length; idx++) {
    const item = targets[idx];
    const outFull = path.join(publicDir, item.outRel);
    if (!force && fs.existsSync(outFull) && fs.statSync(outFull).size > 1024) {
      done++;
      continue;
    }
    const seed = 42000 + idx * 137;
    const t0 = Date.now();
    const raw = await generateOne(item, seed);
    await processAndSave(raw, item);
    done++;
    console.log(`[${done}/${targets.length}] ${item.id} -> ${item.outRel} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    if (done % 10 === 0) writeManifest(allItems);
  }

  writeManifest(allItems);

  if (pilotOnly) {
    const pilotSheet = path.join(sheetsDir, 'pilot-4-sheet.png');
    await buildContactSheet(targets, pilotSheet);
    console.log(`Pilot contact sheet written: ${pilotSheet}`);
  } else {
    for (let i = 0; i < targets.length; i += 16) {
      const chunk = targets.slice(i, i + 16);
      const sheetNum = Math.floor(i / 16) + 1;
      const outSheet = path.join(sheetsDir, `batch-${String(sheetNum).padStart(2, '0')}.png`);
      await buildContactSheet(chunk, outSheet);
    }
    console.log(`All contact sheets written in ${sheetsDir}`);
  }
}

main().catch((err) => {
  console.error('gen-art ERROR:', err);
  process.exit(1);
});
