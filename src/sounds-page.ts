import { AUDIO_MANIFEST, MusicTrack, SfxKind, soundEngine } from './audio/soundEngine';

const container = document.getElementById('audio-list');

if (container) {
  for (const [kind, urls] of Object.entries(AUDIO_MANIFEST.sfx) as Array<[SfxKind, string[]]>) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<strong>SFX: ${kind}</strong><div class="meta">${urls.length} take(s): ${urls.join(', ')}</div>`;
    const btn = document.createElement('button');
    btn.textContent = `Play ${kind}`;
    btn.addEventListener('click', () => soundEngine.playSfx(kind));
    card.appendChild(btn);
    container.appendChild(card);
  }

  for (const [track, url] of Object.entries(AUDIO_MANIFEST.music) as Array<[MusicTrack, string]>) {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `<strong>MUSIC: ${track}</strong><div class="meta">${url}</div>`;
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '8px';
    const playBtn = document.createElement('button');
    playBtn.textContent = `Play ${track}`;
    playBtn.addEventListener('click', () => void soundEngine.playMusic(track));
    const stopBtn = document.createElement('button');
    stopBtn.textContent = 'Stop';
    stopBtn.style.background = '#334155';
    stopBtn.style.color = '#f8fafc';
    stopBtn.addEventListener('click', () => soundEngine.stopMusic());
    row.appendChild(playBtn);
    row.appendChild(stopBtn);
    card.appendChild(row);
    container.appendChild(card);
  }
}
