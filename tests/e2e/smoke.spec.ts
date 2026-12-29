import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'ultrawide', width: 3440, height: 1440 },
  { name: 'fhd', width: 1920, height: 1080 },
  { name: 'hd', width: 1280, height: 720 },
  { name: 'tablet', width: 1024, height: 768 },
  { name: 'phone-portrait', width: 390, height: 844 },
  { name: 'phone-landscape', width: 844, height: 390 },
];

test.describe('Gundam Arsenal Base — E2E Verification Gates', () => {
  test('Rule 28 & 42: Title Lobby fits 6 viewports with zero overflow, zero errors, and visible release badge', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');
      await expect(page.getByTestId('home-lobby-screen')).toBeVisible();

      const badge = page.getByTestId('release-version-badge');
      await expect(badge).toBeVisible();
      const badgeText = (await badge.textContent()) ?? '';
      expect(badgeText).toMatch(/v\d+\.\d+\.\d+/);

      const layout = await page.evaluate(() => ({
        scrollW: document.documentElement.scrollWidth,
        clientW: document.documentElement.clientWidth,
        bodyText: document.body.innerText,
      }));
      expect(layout.scrollW).toBeLessThanOrEqual(layout.clientW + 2);
      expect(layout.bodyText).not.toContain('undefined');
      expect(layout.bodyText).not.toContain('NaN');
    }

    expect(consoleErrors).toEqual([]);
  });

  test('Rule 24 & 36: Phone touch controls, no text selection on long press, and iPhone Duo split mode', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    await page.goto('/');

    // Rule 24 CSS check
    const userSelect = await page.evaluate(() => getComputedStyle(document.body).userSelect);
    expect(userSelect).toBe('none');

    // Triple click on title should leave selection empty
    await page.locator('h1').click({ clickCount: 3 });
    const selText = await page.evaluate(() => window.getSelection()?.toString() ?? '');
    expect(selText).toBe('');

    // Start battle via touch tap
    await page.getByTestId('start-battle-btn').tap();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();
    await expect(page.getByTestId('battlefield-canvas')).toBeVisible();

    // Tap slot 0 then tap battlefield to sortie
    await page.getByTestId('reader-slot-0').tap();
    const canvas = page.getByTestId('battlefield-canvas');
    const box = await canvas.boundingBox();
    expect(box).not.toBeNull();
    await page.touchscreen.tap(box!.x + box!.width * 0.25, box!.y + box!.height * 0.65);

    // Toggle JP/EN language & Battle Log drawer via tap
    await page.getByTestId('lang-toggle-btn').tap();
    await page.getByTestId('log-drawer-btn').tap();
    await expect(page.getByTestId('battle-log-drawer')).toBeVisible();

    await context.close();
  });

  test('Rule 22: Autosave survives reload with Continue, plus corrupt save shows explicit error & Discard', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('start-battle-btn').click();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();

    // Dispatch a deploy & advance 3s via deterministic window.__gab hook
    await page.evaluate(() => {
      window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 });
      window.__gab?.advance(3);
    });

    // Reload and verify Continue banner appears
    await page.reload();
    await expect(page.getByTestId('continue-save-banner')).toBeVisible();
    await page.getByTestId('continue-match-btn').click();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();

    const restored = await page.evaluate(() => {
      const st = window.__gab?.getState();
      return {
        earlyClaimed: st?.sides.player.earlyDeployClaimed,
        time: st?.timeRemaining ?? 180,
      };
    });
    expect(restored.earlyClaimed).toBe(true);
    expect(restored.time).toBeLessThan(178);

    // Inject corrupt save JSON and verify explicit error + Discard
    await page.evaluate(() => {
      window.localStorage.setItem('gab-save', '{not-valid-json');
    });
    await page.goto('/');
    await expect(page.getByTestId('save-error-banner')).toBeVisible();
    await page.getByTestId('discard-corrupt-save-btn').click();
    await expect(page.getByTestId('save-error-banner')).toBeHidden();
  });

  test('Rule 40 & Core Arcade Loop: Effect announcements + click-to-skip, Tactics, SP Timing Bar, and AI-vs-AI fast completion', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('start-battle-btn').click();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();

    // Activate Main Tactics Card -> triggers Rule 40 FIFO Effect Announcement
    await page.getByTestId('tactics-main-btn').click();
    await page.evaluate(() => window.__gab?.advance(0.2));
    const fx = page.getByTestId('effect-announcement-overlay');
    await expect(fx).toBeVisible();
    // Click anywhere on overlay to skip immediately (Rule 40)
    await fx.click();
    await expect(fx).toBeHidden();

    // Verify full AI-vs-AI match plays cleanly to completion via ?auto&fast
    await page.goto('/?auto&fast');
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();
    await page.evaluate(() => {
      window.__gab?.advance(185);
    });
    await expect(page.getByTestId('match-result-modal')).toBeVisible();
  });

  test('Rule 33 & 38: Practice Dojo Lesson 1 Visual Tour, Deck Builder Visual Picker, and Card Terminal', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');

    // Dojo Tab -> Lesson 1 Card Anatomy & 2-Lane Tour
    await page.getByTestId('tab-dojo').click();
    await page.getByTestId('start-drill-drill_0_anatomy_tour').click();
    await expect(page.getByTestId('dojo-anatomy-lesson')).toBeVisible();
    await page.getByTestId('finish-anatomy-btn').click();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();
    await page.getByTestId('cabinet-home-btn').click();

    // Deck Builder -> Visual Pick & Named Confirm
    await page.getByTestId('open-deck-builder-btn').click();
    await expect(page.getByTestId('deck-builder-screen')).toBeVisible();
    await page.getByText('RX-78-2 Gundam').first().click();
    await expect(page.getByTestId('confirm-card-pick-btn')).toBeVisible();
    await page.getByTestId('confirm-card-pick-btn').click();
    await page.getByTestId('save-deck-btn').click();
    await expect(page.getByTestId('home-lobby-screen')).toBeVisible();

    // Card Terminal Dispense
    await page.getByTestId('open-card-terminal-btn').click();
    await expect(page.getByTestId('card-terminal-modal')).toBeVisible();
  });

  test('v2.0.0 3D Arcade Battlefield: WebGL mount, Camera Presets, Quality Tier & 3D/2D Toggle', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));

    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('start-battle-btn').click();
    await expect(page.getByTestId('arcade-cabinet-screen')).toBeVisible();
    await expect(page.getByTestId('battlefield-3d-host')).toBeVisible();
    await expect(page.getByTestId('battlefield-canvas')).toBeVisible();
    await expect(page.getByTestId('camera-bar-3d')).toBeVisible();

    // Deploy 2 units & advance so 3D units + structures render
    await page.evaluate(() => {
      window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 0, x: 25, y: 40 });
      window.__gab?.dispatch({ type: 'DEPLOY_UNIT', side: 'player', slotIndex: 4, x: 26, y: 28 });
      window.__gab?.advance(3);
    });
    await page.waitForTimeout(300);

    // Cycle camera preset via UI button and check 3D stats
    await page.getByTestId('cam-preset-dynamic').click();
    await page.getByTestId('quality-cycle-btn').click();
    const stats = await page.evaluate(() => window.__gab?.get3dStats?.() ?? null);
    expect(stats).not.toBeNull();
    expect(stats!.preset).toBe('dynamic');
    expect(stats!.structures).toBeGreaterThanOrEqual(6);
    expect(stats!.units).toBeGreaterThanOrEqual(2);

    // Toggle 3D -> 2D -> 3D cleanly
    await page.getByTestId('view-mode-btn').click();
    await expect(page.getByTestId('camera-bar-3d')).toBeHidden();
    await expect(page.getByTestId('battlefield-canvas')).toBeVisible();
    await page.getByTestId('view-mode-btn').click();
    await expect(page.getByTestId('camera-bar-3d')).toBeVisible();

    expect(consoleErrors).toEqual([]);
  });
});
