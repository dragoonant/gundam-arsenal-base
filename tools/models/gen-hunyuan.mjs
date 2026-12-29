import fs from 'node:fs';
import path from 'node:path';
import { CONCEPT_3D_SPECS } from '../art/gen-3d-concepts.mjs';
import { optimizeGlb } from './optimize-glb.mjs';

const HUNYUAN_URL = 'http://127.0.0.1:7860';
const root = process.cwd();
const conceptsDir = path.join(root, 'tools', 'out', '3d-concepts');
const rawDir = path.join(root, 'tools', 'out', 'glb-raw');
const publicModelsDir = path.join(root, 'public', 'models');
const manifestPath = path.join(publicModelsDir, 'manifest.json');

const args = process.argv.slice(2);
const force = args.includes('--force');
const onlyIdx = args.indexOf('--only');
const onlyIds = onlyIdx >= 0 ? new Set(args[onlyIdx + 1].split(',')) : null;

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function writeManifest() {
  const models = {};
  for (const spec of CONCEPT_3D_SPECS) {
    const rel = `models/${spec.kind}/${spec.id}.glb`;
    const full = path.join(root, 'public', rel);
    if (fs.existsSync(full) && fs.statSync(full).size > 2048) {
      models[spec.id] = {
        path: rel,
        kind: spec.kind,
        bytes: fs.statSync(full).size,
      };
    }
  }
  fs.mkdirSync(publicModelsDir, { recursive: true });
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ generatedAt: new Date().toISOString(), count: Object.keys(models).length, models }, null, 2) + '\n'
  );
}

async function generateOneGlb(spec, idx) {
  const pngPath = path.join(conceptsDir, `${spec.id}.png`);
  if (!fs.existsSync(pngPath)) {
    throw new Error(`Missing 3D concept PNG: ${pngPath}`);
  }
  const b64 = fs.readFileSync(pngPath).toString('base64');

  const res = await fetch(`${HUNYUAN_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mode: 'image',
      name: spec.id,
      image: b64,
      params: {
        texture: true,
        removeBg: true,
        octree: 256,
        steps: 30,
        faceCount: spec.kind === 'ms' ? 14000 : 10000,
        texRes: 1024,
        cutBase: false,
        seed: 55000 + idx * 173,
      },
    }),
  });
  if (!res.ok) throw new Error(`Hunyuan POST failed (${res.status}): ${await res.text()}`);
  const { id } = await res.json();

  for (let i = 0; i < 360; i++) {
    await sleep(2000);
    const poll = await fetch(`${HUNYUAN_URL}/api/jobs/${id}`);
    if (!poll.ok) continue;
    const job = await poll.json();
    if (job.status === 'completed') {
      const targetFile = job.files?.includes('textured.glb')
        ? 'textured.glb'
        : job.files?.find((f) => f.endsWith('.glb'));
      if (!targetFile) throw new Error(`Job ${id} completed with no GLB files: ${JSON.stringify(job.files)}`);
      const fRes = await fetch(`${HUNYUAN_URL}/api/jobs/${id}/files/${targetFile}`);
      if (!fRes.ok) throw new Error(`GLB download failed (${fRes.status})`);
      return Buffer.from(await fRes.arrayBuffer());
    }
    if (job.status === 'failed' || job.status === 'cancelled') {
      throw new Error(`Hunyuan job ${id} (${spec.id}) ${job.status}: ${job.error || ''}`);
    }
  }
  throw new Error(`Hunyuan job ${id} (${spec.id}) timed out`);
}

async function main() {
  const st = await fetch(`${HUNYUAN_URL}/api/local`);
  if (!st.ok) throw new Error(`Hunyuan Studio not reachable at ${HUNYUAN_URL}`);
  fs.mkdirSync(rawDir, { recursive: true });

  const targets = onlyIds ? CONCEPT_3D_SPECS.filter((s) => onlyIds.has(s.id)) : CONCEPT_3D_SPECS;
  console.log(`Generating & optimizing ${targets.length} Hunyuan3D GLB models sequentially...`);

  let okCount = 0;
  for (let i = 0; i < targets.length; i++) {
    const spec = targets[i];
    const outPath = path.join(publicModelsDir, spec.kind, `${spec.id}.glb`);
    if (!force && fs.existsSync(outPath) && fs.statSync(outPath).size > 2048) {
      okCount++;
      console.log(`[${i + 1}/${targets.length}] ${spec.id} already exists (${Math.round(fs.statSync(outPath).size / 1024)} KB)`);
      continue;
    }

    const t0 = Date.now();
    try {
      const rawBuf = await generateOneGlb(spec, i);
      const rawPath = path.join(rawDir, `${spec.id}.glb`);
      fs.writeFileSync(rawPath, rawBuf);
      const optBytes = await optimizeGlb(rawPath, outPath, {
        targetHeight: 1.0,
        texSize: 512,
      });
      okCount++;
      writeManifest();
      console.log(
        `[${i + 1}/${targets.length}] ${spec.id} -> ${Math.round(rawBuf.length / 1024)}KB raw -> ${Math.round(
          optBytes / 1024
        )}KB meshopt WebP (${((Date.now() - t0) / 1000).toFixed(1)}s)`
      );
    } catch (err) {
      console.error(`[${i + 1}/${targets.length}] FAILED ${spec.id}:`, err.message);
    }
  }

  writeManifest();
  console.log(`Hunyuan3D batch finished: ${okCount}/${targets.length} GLBs ready in public/models/.`);
  if (okCount < targets.length) process.exit(1);
}

main().catch((err) => {
  console.error('gen-hunyuan ERROR:', err);
  process.exit(1);
});
