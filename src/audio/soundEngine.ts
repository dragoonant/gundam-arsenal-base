// Multi-take Web Audio + seamless equal-power crossfade music engine (Rules 9, 35)
// Loads real Audio Studio MP3s from ./audio/ when present, with crisp procedural fallbacks.

export type SfxKind =
  | 'deploy'
  | 'beam'
  | 'saber'
  | 'explosion'
  | 'ability'
  | 'sp_launch'
  | 'sp_perfect'
  | 'tactics'
  | 'relocate'
  | 'rush'
  | 'climax'
  | 'ui_click';

export type MusicTrack = 'title' | 'battle' | 'climax' | 'victory' | 'defeat';

export const AUDIO_MANIFEST: {
  sfx: Record<SfxKind, string[]>;
  music: Record<MusicTrack, string>;
} = {
  sfx: {
    deploy: ['./audio/sfx/deploy-1.mp3', './audio/sfx/deploy-2.mp3'],
    beam: ['./audio/sfx/beam-1.mp3', './audio/sfx/beam-2.mp3', './audio/sfx/beam-3.mp3'],
    saber: ['./audio/sfx/saber-1.mp3', './audio/sfx/saber-2.mp3'],
    explosion: ['./audio/sfx/explosion-1.mp3', './audio/sfx/explosion-2.mp3'],
    ability: ['./audio/sfx/ability-1.mp3', './audio/sfx/ability-2.mp3'],
    sp_launch: ['./audio/sfx/sp_launch-1.mp3'],
    sp_perfect: ['./audio/sfx/sp_perfect-1.mp3'],
    tactics: ['./audio/sfx/tactics-1.mp3'],
    relocate: ['./audio/sfx/relocate-1.mp3'],
    rush: ['./audio/sfx/rush-1.mp3'],
    climax: ['./audio/sfx/climax-1.mp3'],
    ui_click: ['./audio/sfx/ui_click-1.mp3', './audio/sfx/ui_click-2.mp3'],
  },
  music: {
    title: './audio/music/title.mp3',
    battle: './audio/music/battle.mp3',
    climax: './audio/music/climax.mp3',
    victory: './audio/music/victory.mp3',
    defeat: './audio/music/defeat.mp3',
  },
};

class ArsenalSoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private buffers = new Map<string, AudioBuffer | null>();
  private lastTakeIndex = new Map<SfxKind, number>();
  private lastPlayTime = new Map<SfxKind, number>();
  private musicSource: AudioBufferSourceNode | null = null;
  private musicGain: GainNode | null = null;
  private currentTrack: MusicTrack | null = null;
  private loadToken = 0;

  constructor() {
    if (typeof window !== 'undefined') {
      const unlock = () => {
        void this.wake();
      };
      window.addEventListener('pointerup', unlock, { passive: true });
      window.addEventListener('touchend', unlock, { passive: true });
      window.addEventListener('click', unlock, { passive: true });
    }
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(m ? 0 : 0.28, this.ctx.currentTime, 0.08);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public async wake(): Promise<AudioContext | null> {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        // iOS awaits next user gesture
      }
    }
    return this.ctx;
  }

  private async loadBuffer(url: string, bakeLoop = false): Promise<AudioBuffer | null> {
    if (this.buffers.has(url)) return this.buffers.get(url) ?? null;
    const ctx = await this.wake();
    if (!ctx) return null;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        this.buffers.set(url, null);
        return null;
      }
      const arr = await res.arrayBuffer();
      const decoded = await ctx.decodeAudioData(arr);
      const finalBuf = bakeLoop ? this.bakeCrossfadeLoop(ctx, decoded, 2.5) : decoded;
      this.buffers.set(url, finalBuf);
      return finalBuf;
    } catch {
      this.buffers.set(url, null);
      return null;
    }
  }

  private bakeCrossfadeLoop(ctx: AudioContext, buf: AudioBuffer, fadeSec: number): AudioBuffer {
    const sr = buf.sampleRate;
    const ch = buf.numberOfChannels;
    // Trim leading/trailing near-silence
    const data0 = buf.getChannelData(0);
    let start = 0;
    let end = buf.length - 1;
    while (start < end && Math.abs(data0[start]) < 0.008) start++;
    while (end > start && Math.abs(data0[end]) < 0.008) end--;
    const len = end - start + 1;
    const fadeSamples = Math.min(Math.floor(fadeSec * sr), Math.floor(len * 0.25));
    if (len < sr * 4 || fadeSamples < 256) return buf;

    const outLen = len - fadeSamples;
    const out = ctx.createBuffer(ch, outLen, sr);
    for (let c = 0; c < ch; c++) {
      const src = buf.getChannelData(c);
      const dst = out.getChannelData(c);
      for (let i = 0; i < outLen; i++) {
        dst[i] = src[start + i];
      }
      for (let i = 0; i < fadeSamples; i++) {
        const t = i / fadeSamples;
        const headGain = Math.sin(t * Math.PI * 0.5);
        const tailGain = Math.cos(t * Math.PI * 0.5);
        dst[i] = src[start + i] * headGain + src[start + outLen + i] * tailGain;
      }
    }
    return out;
  }

  public async playMusic(track: MusicTrack): Promise<void> {
    if (this.currentTrack === track && this.musicSource) return;
    this.currentTrack = track;
    const token = ++this.loadToken;
    const ctx = await this.wake();
    if (!ctx) return;

    const url = AUDIO_MANIFEST.music[track];
    const loop = track === 'title' || track === 'battle' || track === 'climax';
    const buf = await this.loadBuffer(url, loop);
    if (token !== this.loadToken) return;

    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // already stopped
      }
      this.musicSource = null;
    }
    if (!buf) return;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.28;
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start(0);
    this.musicSource = src;
    this.musicGain = gain;
  }

  public stopMusic(): void {
    this.currentTrack = null;
    this.loadToken++;
    if (this.musicSource) {
      try {
        this.musicSource.stop();
      } catch {
        // ignore
      }
      this.musicSource = null;
    }
  }

  public playSfx(kind: SfxKind): void {
    if (this.muted) return;
    const now = performance.now();
    const minGap = kind === 'beam' || kind === 'saber' ? 140 : 75;
    if (now - (this.lastPlayTime.get(kind) ?? 0) < minGap) return;
    this.lastPlayTime.set(kind, now);

    const list = AUDIO_MANIFEST.sfx[kind];
    let idx = 0;
    if (list.length > 1) {
      const prev = this.lastTakeIndex.get(kind) ?? -1;
      idx = Math.floor(Math.random() * list.length);
      if (idx === prev) idx = (idx + 1) % list.length;
    }
    this.lastTakeIndex.set(kind, idx);
    const url = list[idx];

    void this.playSfxBufferOrSynth(url, kind);
  }

  private async playSfxBufferOrSynth(url: string, kind: SfxKind): Promise<void> {
    const ctx = await this.wake();
    if (!ctx || this.muted) return;

    const buf = await this.loadBuffer(url, false);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const gain = ctx.createGain();
      gain.gain.value = 0.45;
      src.connect(gain);
      gain.connect(ctx.destination);
      src.start(0);
      return;
    }

    // Crisp Web Audio tactical UI / combat fallback before Audio Studio MP3s are generated
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (kind === 'beam') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1180, t);
      osc.frequency.exponentialRampToValueAtTime(280, t + 0.12);
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.start(t);
      osc.stop(t + 0.14);
    } else if (kind === 'saber') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(540, t);
      osc.frequency.exponentialRampToValueAtTime(190, t + 0.14);
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.start(t);
      osc.stop(t + 0.16);
    } else if (kind === 'explosion') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, t);
      osc.frequency.exponentialRampToValueAtTime(34, t + 0.34);
      gain.gain.setValueAtTime(0.18, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.start(t);
      osc.stop(t + 0.38);
    } else if (kind === 'sp_launch' || kind === 'rush' || kind === 'climax') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(330, t);
      osc.frequency.exponentialRampToValueAtTime(880, t + 0.28);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.start(t);
      osc.stop(t + 0.34);
    } else if (kind === 'sp_perfect') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(660, t);
      osc.frequency.setValueAtTime(990, t + 0.06);
      osc.frequency.setValueAtTime(1320, t + 0.12);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.start(t);
      osc.stop(t + 0.3);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(kind === 'deploy' ? 520 : 680, t);
      osc.frequency.exponentialRampToValueAtTime(kind === 'deploy' ? 780 : 480, t + 0.09);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
      osc.start(t);
      osc.stop(t + 0.11);
    }
  }
}

export const soundEngine = new ArsenalSoundEngine();
