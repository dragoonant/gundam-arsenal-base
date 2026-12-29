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

  // 2. Desktop 1280x720 Live 3D Mid-Battle Cabinet (Commander View)
  await page.getByTestId('start-battle-btn').click();
  await page.mouse.move(10, 10);
  await page.waitForTimeout(1800);
  await page.evaluate(() => {
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 });
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 26, y: 28 });
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 1, x: 74, y: 38 });
    window.__gab?.advance(7);
  });
  await page.waitForTimeout(300);
  // Dismiss any Rule 40 effect popup so the 3D arena is 100% unobstructed
  const skipBtn = page.getByRole('button', { name: 'Skip All' });
  if (await skipBtn.isVisible().catch(() => false)) {
    await skipBtn.click();
  }
  await page.mouse.move(10, 10);
  await page.waitForTimeout(500);
  const stats = await page.evaluate(() => window.__gab?.get3dStats?.() ?? null);
  console.log('3D Commander Capture Stats:', stats);
  await page.screenshot({ path: path.join(outDir, '02-desktop-cabinet-3d.png') });

  // 3. Desktop 1280x720 Dramatic 3D Dynamic / Close-Up Angle
  await page.evaluate(() => {
    window.__gab?.setCameraPreset('dynamic');
    window.__gab?.advance(2);
  });
  await page.waitForTimeout(250);
  const fxOverlay = page.getByTestId('effect-announcement-overlay');
  for (let i = 0; i < 4; i++) {
    if (await skipBtn.isVisible().catch(() => false)) {
      await skipBtn.click();
    } else if (await fxOverlay.isVisible().catch(() => false)) {
      await fxOverlay.click();
    } else {
      break;
    }
    await page.waitForTimeout(150);
  }
  await page.mouse.move(10, 10);
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(outDir, '03-desktop-3d-dynamic.png') });

  // 4. Phone Portrait 390x844 3D Cabinet
  const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const mpage = await mctx.newPage();
  await mpage.goto(url, { waitUntil: 'networkidle' });
  await mpage.getByTestId('start-battle-btn').tap();
  await mpage.waitForTimeout(1800);
  await mpage.evaluate(() => {
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 42 });
    window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 25, y: 28 });
    window.__gab?.advance(5);
  });
  await mpage.waitForTimeout(250);
  const mSkip = mpage.getByRole('button', { name: 'Skip All' });
  if (await mSkip.isVisible().catch(() => false)) {
    await mSkip.tap();
  }
  await mpage.waitForTimeout(500);
  await mpage.screenshot({ path: path.join(outDir, '04-phone-cabinet-3d.png') });

  await mctx.close();
  await browser.close();
  console.log('Captured 4 verification screenshots in', outDir);
} finally {
  srv.kill();
}
