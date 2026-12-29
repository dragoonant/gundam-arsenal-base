import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const AUDIO_URL = 'http://127.0.0.1:7890';
const root = process.cwd();
const outDir = path.join(root, 'public', 'audio');
const tmpDir = path.join(root, 'tools', 'out', 'audio-raw');

const SFX_SPECS = [
  { id: 'deploy-1', sec: 1.5, prompt: 'heavy mecha hydraulic catapult launch with sharp thruster ignition whoosh and metallic clamp release, punchy sci-fi arcade sound' },
  { id: 'deploy-2', sec: 1.5, prompt: 'armored mecha booster ignition and rapid mechanical deployment lock-in, crisp punchy sci-fi sound effect' },
  { id: 'beam-1', sec: 1.0, prompt: 'crisp high-energy sci-fi laser beam rifle shot, sharp bright transient pew with short plasma tail' },
  { id: 'beam-2', sec: 1.0, prompt: 'twin pulse plasma cannon discharge, snappy futuristic mecha energy weapon shot, short clean decay' },
  { id: 'beam-3', sec: 1.0, prompt: 'heavy charged particle beam rifle blast, sharp high-tech sci-fi laser firing impact' },
  { id: 'saber-1', sec: 1.2, prompt: 'luminous energy beam sword slash whoosh and hot plasma clash spark, crisp sci-fi melee strike' },
  { id: 'saber-2', sec: 1.2, prompt: 'high-frequency energy blade sweep cutting through steel armor with electric crackle' },
  { id: 'explosion-1', sec: 2.0, prompt: 'massive metallic mecha reactor explosion, punchy deep sub boom with crisp shrapnel debris burst' },
  { id: 'explosion-2', sec: 2.0, prompt: 'heavy sci-fi battleship turret detonation, sharp fiery blast shockwave and metal rumble' },
  { id: 'ability-1', sec: 1.5, prompt: 'futuristic tactical computer lock-on chime followed by high-tech energy surge powerup' },
  { id: 'ability-2', sec: 1.5, prompt: 'armored mecha thruster overdrive activation with rising turbine whine and electronic ping' },
  { id: 'sp_launch-1', sec: 2.2, prompt: 'dramatic sci-fi super weapon charge-up siren and resonant power core ignition burst' },
  { id: 'sp_perfect-1', sec: 1.2, prompt: 'bright triumphant crystal arcade timing lock chime, sparkling golden synth bell hit' },
  { id: 'tactics-1', sec: 1.5, prompt: 'military orbital command bridge tactical order confirmation beep and digital sweep' },
  { id: 'relocate-1', sec: 1.4, prompt: 'fast vernier thruster lateral jet dash across space, quick pressurized booster whoosh' },
  { id: 'rush-1', sec: 2.2, prompt: 'explosive sci-fi overdrive squad rush activation fanfare with rising turbine roar and bright chime' },
  { id: 'climax-1', sec: 2.2, prompt: 'urgent futuristic cockpit red-alert klaxon double pulse with dramatic bass drop' },
  { id: 'ui_click-1', sec: 0.6, prompt: 'crisp metallic holographic touchscreen tactical button tap click, clean sci-fi UI' },
  { id: 'ui_click-2', sec: 0.6, prompt: 'snappy futuristic arcade card scanner confirmation beep, subtle clean chime' },
];

const MUSIC_SPECS = [
  {
    id: 'title',
    duration: 45,
    prompt: 'heroic Japanese mecha anime orchestral rock title theme, soaring brass fanfare, driving electric guitar riffs, energetic percussion, futuristic synth arpeggios, looping, no vocals',
  },
  {
    id: 'battle',
    duration: 50,
    prompt: 'high-energy Japanese arcade mecha battle soundtrack, fast 142 BPM orchestral synth rock, urgent strings, punchy slap bass, heroic trumpet melody, looping, no vocals',
  },
  {
    id: 'climax',
    duration: 45,
    prompt: 'intense dramatic final-minute mecha anime climax battle theme, 158 BPM double-time drums, soaring electric guitar solo, urgent brass stabs, adrenaline rush, looping, no vocals',
  },
  {
    id: 'victory',
    duration: 24,
    prompt: 'triumphant Japanese mecha anime mission victory fanfare, bright heroic brass horns, celebratory strings, uplifting snare roll, no vocals',
  },
  {
    id: 'defeat',
    duration: 20,
    prompt: 'somber noble sci-fi mecha anime defeat theme, slow minor brass chords, soft atmospheric synth pad, quiet reflective ending, no vocals',
  },
];

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function runAudioJob(body) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(`${AUDIO_URL}/api/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Audio Studio POST failed (${res.status}): ${await res.text()}`);
    const { id } = await res.json();

    for (let i = 0; i < 240; i++) {
      await sleep(1500);
      const poll = await fetch(`${AUDIO_URL}/api/jobs/${id}`);
      if (!poll.ok) continue;
      const job = await poll.json();
      if (job.status === 'done' && job.audios?.length > 0) {
        const fileRes = await fetch(`${AUDIO_URL}/files/${id}/${job.audios[0]}`);
        if (!fileRes.ok) throw new Error(`Audio file fetch failed: ${fileRes.status}`);
        return Buffer.from(await fileRes.arrayBuffer());
      }
      if (job.status === 'failed' || job.status === 'cancelled') {
        console.warn(`Audio job ${id} failed (attempt ${attempt}): ${job.error || ''}`);
        break;
      }
    }
    await sleep(2500);
    body = { ...body, seed: (body.seed || 1000) + attempt * 997 };
  }
  throw new Error('Audio job failed after 3 attempts');
}

function levelToMp3(rawFlacPath, outMp3Path, targetLufs, isSfx) {
  fs.mkdirSync(path.dirname(outMp3Path), { recursive: true });
  const af = isSfx
    ? `aresample=48000,pan=mono|c0=0.5*c0+0.5*c1,loudnorm=I=${targetLufs}:TP=-1.5:LRA=11`
    : `aresample=48000,loudnorm=I=${targetLufs}:TP=-1.0:LRA=9`;
  const res = spawnSync(
    'ffmpeg',
    ['-y', '-i', rawFlacPath, '-af', af, '-c:a', 'libmp3lame', '-b:a', isSfx ? '128k' : '160k', outMp3Path],
    { stdio: 'pipe' }
  );
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed for ${outMp3Path}: ${res.stderr?.toString()}`);
  }
}

async function main() {
  const stRes = await fetch(`${AUDIO_URL}/api/status`);
  if (!stRes.ok) throw new Error(`Audio Studio not reachable at ${AUDIO_URL}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  console.log(`Generating ${SFX_SPECS.length} SFX takes via Audio Studio (sa3-sfx)...`);
  for (let i = 0; i < SFX_SPECS.length; i++) {
    const sp = SFX_SPECS[i];
    const mp3Path = path.join(outDir, 'sfx', `${sp.id}.mp3`);
    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 1024) {
      continue;
    }
    const rawBuf = await runAudioJob({
      mode: 'sfx',
      model: 'sa3-sfx',
      prompt: sp.prompt,
      seconds: sp.sec,
      batch: 1,
      tidy: true,
      seed: 7000 + i * 313,
    });
    const rawPath = path.join(tmpDir, `${sp.id}.flac`);
    fs.writeFileSync(rawPath, rawBuf);
    levelToMp3(rawPath, mp3Path, -18, true);
    console.log(`[SFX ${i + 1}/${SFX_SPECS.length}] ${sp.id}.mp3`);
  }

  console.log(`Generating ${MUSIC_SPECS.length} Music tracks via Audio Studio (ace-flash)...`);
  for (let i = 0; i < MUSIC_SPECS.length; i++) {
    const tr = MUSIC_SPECS[i];
    const mp3Path = path.join(outDir, 'music', `${tr.id}.mp3`);
    if (fs.existsSync(mp3Path) && fs.statSync(mp3Path).size > 4096) {
      continue;
    }
    const rawBuf = await runAudioJob({
      mode: 'music',
      model: 'ace-flash',
      prompt: tr.prompt,
      lyrics: '[Instrumental]',
      duration: tr.duration,
      batch: 1,
      level: true,
      seed: 9100 + i * 421,
    });
    const rawPath = path.join(tmpDir, `${tr.id}.flac`);
    fs.writeFileSync(rawPath, rawBuf);
    levelToMp3(rawPath, mp3Path, -16, false);
    console.log(`[MUSIC ${i + 1}/${MUSIC_SPECS.length}] ${tr.id}.mp3`);
  }

  console.log('Audio Studio generation & loudness levelling complete (not yet verified by ear on sounds.html).');
}

main().catch((err) => {
  console.error('gen-audio ERROR:', err);
  process.exit(1);
});
