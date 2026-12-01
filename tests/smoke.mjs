import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { brotliDecompressSync } from 'node:zlib';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { chromium } from '@playwright/test';
import Chromium from '@sparticuz/chromium';

// The npm-distributed browser keeps the test self-contained on Linux CI.
// CHROME_PATH can point at an existing Chromium installation on other platforms.
const require = createRequire(import.meta.url);
let executablePath = process.env.CHROME_PATH;
const env = { ...process.env };
if (!executablePath) {
  executablePath = await Chromium.executablePath();
  const packageRoot = path.resolve(path.dirname(require.resolve('@sparticuz/chromium')), '..');
  const archive = path.join(packageRoot, 'bin/al2023.tar.br');
  if (process.platform === 'linux' && fs.existsSync(archive)) {
    const libs = path.join(os.tmpdir(), 'india-browser-libs');
    fs.mkdirSync(libs, { recursive: true });
    const tar = path.join(libs, 'libs.tar');
    fs.writeFileSync(tar, brotliDecompressSync(fs.readFileSync(archive)));
    execFileSync('tar', ['xf', tar, '-C', libs]);
    env.LD_LIBRARY_PATH = `${path.join(libs, 'lib')}:${process.env.LD_LIBRARY_PATH || ''}`;
  }
}
const browser = await chromium.launch({ executablePath, args: Chromium.args, headless: true, env });
const errors = [];
let checks = 0;
function check(value, message) { assert.ok(value, message); checks++; console.log(`✓ ${message}`); }
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.on('pageerror', e => errors.push(e.message));
  await page.goto(process.env.TEST_URL || 'http://localhost:5173');
  await page.waitForFunction(() => window.__INDIA__?.state.drawCalls > 0);
  await page.locator('#loading').waitFor({ state: 'hidden' });
  const snapshot = () => page.evaluate(() => window.__INDIA__.state);
  check((await snapshot()).region === 'jaipur', '3D world starts in Jaipur');
  if (process.env.SCREENSHOTS) await page.screenshot({ path: 'tests/desktop.png', timeout: 90000 });

  await page.click('[data-view="settings"]');
  await page.selectOption('#quality', 'low');
  await page.selectOption('#time', 'night');
  check(await page.locator('#clock').textContent() === '21:18', 'Time of day updates the world HUD');
  await page.selectOption('#time', 'golden');
  await page.click('#modal-close');
  await page.click('#start-btn');
  check((await snapshot()).started, 'Start button enters gameplay');

  await page.keyboard.press('f');
  check(!(await snapshot()).inCar, 'Player can exit the vehicle');
  const before = (await snapshot()).position;
  await page.keyboard.down('w');
  await page.waitForFunction(before => {const p=window.__INDIA__.state.position;return Math.hypot(p[0]-before[0],p[2]-before[2])>.3;}, before);
  await page.keyboard.up('w');
  const after = (await snapshot()).position;
  check(Math.hypot(after[0] - before[0], after[2] - before[2]) > 0.15, 'Walking controls move the character');
  await page.keyboard.press('f');
  check((await snapshot()).inCar, 'Player can re-enter their vehicle');

  await page.keyboard.press('Escape');
  check((await snapshot()).paused, 'Escape pauses gameplay');
  await page.keyboard.press('Escape');
  check(!(await snapshot()).paused, 'Escape resumes gameplay');

  await page.click('[data-view="garage"]');
  await page.click('[data-vehicle="rickshaw"]');
  check((await snapshot()).vehicle === 'rickshaw', 'Garage swaps to the rickshaw');
  await page.click('[data-vehicle="safari"]');
  await page.click('#modal-close');
  await page.keyboard.down('w');
  await page.waitForFunction(() => Math.abs(window.__INDIA__.state.speed) > 0.2);
  await page.keyboard.up('w');
  check(Math.abs((await snapshot()).speed) > 0.1, 'Driving controls accelerate the selected vehicle');

  await page.click('[data-view="map"]');
  check(await page.locator('.region-row').count() === 7, 'India map has seven interactive destinations');
  for (const id of ['mumbai', 'delhi', 'goa', 'ladakh', 'varanasi', 'bengaluru', 'jaipur']) {
    if (!(await snapshot()).modal) await page.click('[data-view="map"]');
    await page.click(`.region-row[data-travel="${id}"]`);
    check((await snapshot()).region === id, `${id} travel generates its 3D neighborhood`);
  }

  await page.click('[data-view="missions"]');
  await page.click('[data-mission="pink-city"]');
  check((await snapshot()).mission === 'pink-city', 'Mission creates an active tracked objective');
  await page.click('#cancel-mission');
  check((await snapshot()).mission === null, 'Active mission can be abandoned');
  // Test objective proximity through the development-only world handle, not a production cheat.
  await page.click('[data-view="missions"]');
  await page.click('[data-mission="chai"]');
  await page.keyboard.press('f');
  await page.evaluate(() => window.__worldDebug.player.position.copy(window.__worldDebug.marker.position));
  await page.waitForFunction(() => window.__INDIA__.state.completed.includes('chai'));
  check((await snapshot()).completed.includes('chai'), 'On-foot mission completes at its waypoint');
  await page.reload();
  await page.waitForFunction(() => window.__INDIA__?.state.drawCalls > 0);
  check((await snapshot()).completed.includes('chai'), 'Mission progress persists after reload');

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  mobile.on('pageerror', e => errors.push(e.message));
  await mobile.goto(process.env.TEST_URL || 'http://localhost:5173');
  await mobile.locator('#loading').waitFor({ state: 'hidden' });
  if (process.env.SCREENSHOTS) await mobile.screenshot({ path: 'tests/mobile.png', fullPage: true, timeout: 90000 });
  check(await mobile.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'Mobile layout has no horizontal overflow');
  await mobile.click('#start-btn');
  check(await mobile.locator('#touch-controls').isVisible(), 'Touch controls appear for mobile play');
  await mobile.click('[data-view="map"]');
  if (process.env.SCREENSHOTS) await mobile.screenshot({ path: 'tests/mobile-map.png', fullPage: true, timeout: 90000 });
  check(await mobile.locator('.region-row').count() === 7, 'Mobile map exposes all destinations');
  check(errors.length === 0, `No browser runtime errors (${errors.join(', ') || 'clean'})`);
  console.log(`\n${checks} smoke checks passed.`);
} finally {
  await browser.close();
}
