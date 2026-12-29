import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';

const outDir = path.join(process.cwd(), 'tools', 'out', 'screenshots');
fs.mkdirSync(outDir, { recursive: true });

const port = 4189;
const npxCmd = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const srv = spawn(npxCmd, ['vite', 'preview', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
  stdio: 'ignore',
  shell: process.platform === 'win32',
});

async function waitUp(url) {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview server did not start');
}

try {
  const url = `http://127.0.0.1:${port}/`;
  await waitUp(url);
  const browser = await chromium.launch();

  // 1. Desktop 1280x720 Lobby
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(outDir, '01-desktop-lobby.png') });

  // 2. Desktop 1280x720 Mid-Battle Cabinet
  await page.getByTestId('start-battle-btn').click();
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 });
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 25, y: 30 });
    window.__gab?.advance(6);
  });
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(outDir, '02-desktop-cabinet.png') });

  // 3. Phone Portrait 390x844 Cabinet
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto(url, { waitUntil: 'networkidle' });
  await mpage.getByTestId('start-battle-btn').tap();
  await mpage.waitForTimeout(300);
  await mpage.evaluate(() => {
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 42 });
    window.__gab?.advance(4);
  });
  await mpage.waitForTimeout(300);
  await mpage.screenshot({ path: path.join(outDir, '03-phone-cabinet.png') });

  await mctx.close();
  await browser.close();
  console.log('Captured 3 verification screenshots in', outDir);
} finally {
  srv.kill();
}
