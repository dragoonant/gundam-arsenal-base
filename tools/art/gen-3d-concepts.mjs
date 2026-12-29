import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const FLUX_URL = 'http://127.0.0.1:7880';
const root = process.cwd();
const conceptsDir = path.join(root, 'tools', 'out', '3d-concepts');
const envDir = path.join(root, 'public', 'art', 'env');
const sheetsDir = path.join(root, 'tools', 'out', 'sheets');

// Rule 23 compliant: zero banned words. Clean full-body standing figure on pure white background for Hunyuan3D cutout & mesh generation.
const MS_3D_TAIL =
  'full-body standing armored mecha mobile suit in dynamic heroic combat stance, tall realistic 18-meter proportions, sharp mechanical armor plates, matte metallic paint with panel lines and glowing optics, centered with wide empty margin on every side, isolated on a plain pure solid white background, studio even lighting, no cast floor shadow, no stand, no base, no text, no watermark';

const STRUCT_3D_TAIL =
  'highly detailed sci-fi military installation miniature asset viewed from 3/4 isometric angle, crisp metallic hull armor plating and glowing tactical lights, centered with wide empty margin on every side, isolated on a plain pure solid white background, even studio lighting, no floor shadow, no text, no watermark';

export const CONCEPT_3D_SPECS = [
  // 16 Iconic 3D Mobile Suit Chassis Models
  {
    id: 'ms_rx78_2',
    kind: 'ms',
    prompt: `classic white cobalt-blue crimson-red and yellow armored heroic mobile suit with golden V-crest holding a dark beam rifle in right hand and white red-trimmed shield on left arm, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_char_zaku',
    kind: 'ms',
    prompt: `crimson red and dark maroon mono-eye commander mobile suit with commander horn crest, spiked right shoulder armor, curved power cables, and glowing orange heat axe in right hand, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_guncannon',
    kind: 'ms',
    prompt: `scarlet red and grey heavy armored artillery mobile suit with twin silver shoulder-mounted long cannons and heavy rifle in right hand, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_gouf_custom',
    kind: 'ms',
    prompt: `cobalt-blue and navy armored close-combat mono-eye mobile suit with curved horn, spiked shoulders, large forearm rotary gatling shield on left arm, and metallic saber in right hand, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_nu_gundam',
    kind: 'ms',
    prompt: `tall pearl-white and midnight-navy flagship mobile suit with asymmetric stacked white-and-gold fin funnel wings fanned behind left shoulder, beam rifle in right hand and white shield on left arm, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_sazabi',
    kind: 'ms',
    prompt: `massive glossy crimson-red heavy commander mobile suit with gold trim, broad flared shoulder and waist skirt armor, red shield on left arm, and glowing emerald beam tomahawk in right hand, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_unicorn',
    kind: 'ms',
    prompt: `pure white armored mobile suit with glowing luminous crimson-pink crystal seams exposed along chest shoulders and legs, golden twin head crest, heavy white beam magnum rifle and red-glowing shield, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_strike_freedom',
    kind: 'ms',
    prompt: `majestic white midnight-blue and gleaming gold-jointed mobile suit with eight wide dark-blue and gold wing blades spread behind its back, holding dual sleek blue-and-white beam rifles, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_destiny',
    kind: 'ms',
    prompt: `sharp light-grey crimson-red and dark-blue armored mobile suit with sweeping black-and-red flight wings spread wide, gripping an oversized metallic anti-ship greatsword across its chest, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_00_raiser',
    kind: 'ms',
    prompt: `sleek white royal-blue and red twin-drive mobile suit with dual winged shoulder thruster binders, glowing emerald chest condenser, holding twin blue-and-silver sword rifles, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_dynames',
    kind: 'ms',
    prompt: `forest-green and white precision sniper mobile suit wearing dual full-length armored green shoulder mantle shields and aiming a long emerald-accented sniper rifle, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_wing_zero',
    kind: 'ms',
    prompt: `heroic white cobalt-blue and gold mobile suit with four huge sculpted white angel-feather mechanical wings spread wide behind its shoulders, holding a massive twin-barreled buster rifle, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_deathscythe',
    kind: 'ms',
    prompt: `midnight-black charcoal and white stealth mobile suit with wide jagged bat-wing armored cloak wings spread behind it, gripping a long glowing emerald twin-beam scythe, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_barbatos_rex',
    kind: 'ms',
    prompt: `ferocious white yellow dark-grey and crimson mechanical beast-frame mobile suit with oversized yellow-clawed forearms, sharp golden horn crest, and a gigantic spiked iron war mace in right hand, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_aerial_rebuild',
    kind: 'ms',
    prompt: `sleek pearl-white indigo-blue and cyan armored mobile suit with glowing luminous sky-blue chest shell lines, blue winged flight pack, long combined beam rifle and segmented blue-white shield, ${MS_3D_TAIL}`,
  },
  {
    id: 'ms_god_gundam',
    kind: 'ms',
    prompt: `dynamic martial-arts white crimson-red and blue mobile suit with folded golden circular energy-ring emitter on its back, armored gauntlets, and fiery glowing orange right fist raised, ${MS_3D_TAIL}`,
  },

  // 4 Iconic 3D Structure Models (Allied & Enemy Bases + Battleships)
  {
    id: 'struct_base_ally',
    kind: 'structure',
    prompt: `futuristic white and steel-blue hexagonal military fortress command base with armored bunker walls, twin dual-barrel defensive laser turrets, central glowing cyan radar dome spire, ${STRUCT_3D_TAIL}`,
  },
  {
    id: 'struct_base_enemy',
    kind: 'structure',
    prompt: `imposing dark charcoal and crimson-red armored orbital fortress bastion with angular steel armor plates, heavy defensive plasma cannons, and glowing red command core tower, ${STRUCT_3D_TAIL}`,
  },
  {
    id: 'struct_ship_ally',
    kind: 'structure',
    prompt: `heroic white cobalt-blue and red sci-fi assault carrier space battleship with twin forward mobile suit launch catapult decks, tall central armored bridge tower, glowing cyan thrusters, ${STRUCT_3D_TAIL}`,
  },
  {
    id: 'struct_ship_enemy',
    kind: 'structure',
    prompt: `sleek dark olive-grey and crimson heavy space cruiser battleship with elongated armored prow, twin underside engine pods, dorsal mega particle turrets, and glowing red command bridge, ${STRUCT_3D_TAIL}`,
  },
];

// 8 High-Res 2K Environment Textures (4 Ground Deck Tiles + 4 Panoramic Horizon Skyboxes)
export const ENV_TEXTURE_SPECS = [
  {
    id: 'floor_space',
    aspect: '1:1',
    megapixels: 2,
    width: 1024,
    height: 1024,
    prompt: 'top-down orthographic seamless sci-fi metallic orbital space platform deck plating, dark slate blue titanium hull panels with subtle glowing cyan circuit lines, rivets, weathered industrial floor texture, flat even lighting, no perspective, wordless, no text, full-bleed',
  },
  {
    id: 'floor_ground',
    aspect: '1:1',
    megapixels: 2,
    width: 1024,
    height: 1024,
    prompt: 'top-down orthographic seamless military proving ground terrain texture, mossy dark concrete airstrip slabs blended with lush emerald jungle earth and rocky riverbanks, flat even lighting, no cast shadows, no perspective, wordless, no text, full-bleed',
  },
  {
    id: 'floor_desert',
    aspect: '1:1',
    megapixels: 2,
    width: 1024,
    height: 1024,
    prompt: 'top-down orthographic seamless arid golden-ochre desert battlefield ground texture, wind-swept sand dunes with cracked sandstone bedrock and faint armored tread tracks, flat even lighting, no cast shadows, no perspective, wordless, no text, full-bleed',
  },
  {
    id: 'floor_water',
    aspect: '1:1',
    megapixels: 2,
    width: 1024,
    height: 1024,
    prompt: 'top-down orthographic seamless deep sapphire twilight ocean surface texture with crisp dark steel naval pier grating accents and subtle white foam ripples, flat even lighting, no perspective, wordless, no text, full-bleed',
  },
  {
    id: 'sky_space',
    aspect: '16:9',
    megapixels: 2,
    width: 1440,
    height: 810,
    prompt: 'epic high-budget Japanese mecha anime panoramic space skybox backdrop, glowing blue curved Earth horizon on left, massive rotating orbital space colony cylinder and asteroid fortress in deep starry indigo nebula, dramatic sunlit rim glow, wordless, no text, full-bleed',
  },
  {
    id: 'sky_ground',
    aspect: '16:9',
    megapixels: 2,
    width: 1440,
    height: 810,
    prompt: 'epic high-budget Japanese mecha anime panoramic tropical canyon horizon backdrop, towering misty emerald cliffs, distant sunlit waterfalls and dramatic cumulus clouds under crisp blue sky, atmospheric depth, wordless, no text, full-bleed',
  },
  {
    id: 'sky_desert',
    aspect: '16:9',
    megapixels: 2,
    width: 1440,
    height: 810,
    prompt: 'epic high-budget Japanese mecha anime panoramic desert horizon backdrop, towering red-gold sandstone mesas under blazing amber sunset sky, distant dust plumes and warm atmospheric haze, wordless, no text, full-bleed',
  },
  {
    id: 'sky_water',
    aspect: '16:9',
    megapixels: 2,
    width: 1440,
    height: 810,
    prompt: 'epic high-budget Japanese mecha anime panoramic twilight coastal harbor horizon backdrop, deep indigo sunset sky with glowing orange horizon clouds, distant naval fortress cranes and glowing harbor beacons across dark sea, wordless, no text, full-bleed',
  },
];

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function generateFlux(prompt, aspect, megapixels, seed) {
  const res = await fetch(`${FLUX_URL}/api/jobs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'klein',
      prompt,
      aspect,
      megapixels,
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

async function makeContactSheet(files, outPath, cols = 4, cellW = 256, cellH = 256) {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  const rows = Math.ceil(files.length / cols);
  const composites = [];
  for (let i = 0; i < files.length; i++) {
    if (!fs.existsSync(files[i])) continue;
    const buf = await sharp(files[i]).resize(cellW, cellH, { fit: 'contain', background: { r: 245, g: 245, b: 245, alpha: 1 } }).png().toBuffer();
    composites.push({ input: buf, left: (i % cols) * cellW, top: Math.floor(i / cols) * cellH });
  }
  await sharp({
    create: { width: cols * cellW, height: Math.max(1, rows) * cellH, channels: 4, background: { r: 16, g: 24, b: 36, alpha: 1 } },
  })
    .composite(composites)
    .png()
    .toFile(outPath);
}

async function main() {
  const force = process.argv.includes('--force');
  fs.mkdirSync(conceptsDir, { recursive: true });
  fs.mkdirSync(envDir, { recursive: true });

  const st = await fetch(`${FLUX_URL}/api/status`);
  if (!st.ok) throw new Error('Flux Studio not reachable on 7880');
  await fetch(`${FLUX_URL}/api/settings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ freeAfter: false }),
  });

  console.log(`Generating ${CONCEPT_3D_SPECS.length} clean 3D concept PNGs...`);
  const conceptFiles = [];
  for (let i = 0; i < CONCEPT_3D_SPECS.length; i++) {
    const spec = CONCEPT_3D_SPECS[i];
    const outPng = path.join(conceptsDir, `${spec.id}.png`);
    conceptFiles.push(outPng);
    if (!force && fs.existsSync(outPng) && fs.statSync(outPng).size > 4096) continue;
    const t0 = Date.now();
    const raw = await generateFlux(spec.prompt, '1:1', 1, 88000 + i * 211);
    await sharp(raw).resize(1024, 1024, { fit: 'cover' }).png().toFile(outPng);
    console.log(`[3D Concept ${i + 1}/${CONCEPT_3D_SPECS.length}] ${spec.id}.png (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }

  await makeContactSheet(conceptFiles, path.join(sheetsDir, '3d-concepts-sheet.png'), 5, 220, 220);

  console.log(`Generating ${ENV_TEXTURE_SPECS.length} 2K stage floor & skybox textures...`);
  const envFiles = [];
  for (let i = 0; i < ENV_TEXTURE_SPECS.length; i++) {
    const spec = ENV_TEXTURE_SPECS[i];
    const outWebp = path.join(envDir, `${spec.id}.webp`);
    envFiles.push(outWebp);
    if (!force && fs.existsSync(outWebp) && fs.statSync(outWebp).size > 4096) continue;
    const t0 = Date.now();
    const raw = await generateFlux(spec.prompt, spec.aspect, spec.megapixels, 94000 + i * 317);
    await sharp(raw).resize(spec.width, spec.height, { fit: 'cover' }).webp({ quality: 86 }).toFile(outWebp);
    console.log(`[Env ${i + 1}/${ENV_TEXTURE_SPECS.length}] ${spec.id}.webp (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  }

  await makeContactSheet(envFiles, path.join(sheetsDir, '3d-env-sheet.png'), 4, 280, 180);
  console.log('Done! Contact sheets saved to tools/out/sheets/3d-concepts-sheet.png and 3d-env-sheet.png');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('gen-3d-concepts ERROR:', err);
    process.exit(1);
  });
}
