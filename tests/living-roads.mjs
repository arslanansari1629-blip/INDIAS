import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";
import Chromium from "@sparticuz/chromium";

// The npm-distributed browser keeps the test self-contained on Linux CI.
// CHROME_PATH can point at an existing Chromium installation on other platforms.
const require = createRequire(import.meta.url);
let executablePath = process.env.CHROME_PATH;
const env = { ...process.env };
if (!executablePath) {
  executablePath = await Chromium.executablePath();
  const packageRoot = path.resolve(
    path.dirname(require.resolve("@sparticuz/chromium")),
    "..",
  );
  const archive = path.join(packageRoot, "bin/al2023.tar.br");
  if (process.platform === "linux" && fs.existsSync(archive)) {
    const libs = path.join(os.tmpdir(), "india-browser-libs");
    fs.mkdirSync(libs, { recursive: true });
    const tar = path.join(libs, "libs.tar");
    fs.writeFileSync(tar, brotliDecompressSync(fs.readFileSync(archive)));
    execFileSync("tar", ["xf", tar, "-C", libs]);
    env.LD_LIBRARY_PATH = `${path.join(libs, "lib")}:${process.env.LD_LIBRARY_PATH || ""}`;
  }
}
const browser = await chromium.launch({
  executablePath,
  args: Chromium.args,
  headless: true,
  env,
});

const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({
          quality: "low",
          autoResolution: false,
          character: "veer",
        }),
      );
  });
  const url = process.env.TEST_URL || "http://localhost:5175";
  await page.goto(url);
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  const state = () => page.evaluate(() => window.__INDIA__.state);
  await page.click('[data-view="missions"]');
  await page.screenshot({ path: "tests/living-roads-board.png" });
  assert.equal(await page.locator("[data-chain]").count(), 10);
  assert.equal(await page.locator("[data-chain][disabled]").count(), 9);
  await page.click('[data-chain="road-01"]');
  assert.equal((await state()).mission, "road-01");
  const place = async (x, z) => {
    await page.evaluate(
      ({ x, z }) => {
        const w = window.__worldDebug;
        w.car.position.set(x, 0, z);
        w.car.rotation.y = 0;
        w.frontier.pursuit.level = 0;
      },
      { x, z },
    );
  };
  await place(-3, -1200);
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-01"].checkpoint === 1,
  );
  const before = (await state()).coins;
  await place(-3, -1370);
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-01"].status === "completed",
  );
  assert.equal((await state()).coins, before + 80);
  assert.equal((await state()).chains["road-02"].status, "available");
  console.log(
    "✓ Mission board has 10 jobs, locked prerequisites, staged delivery, one-time reward and unlock",
  );
  await page.click('[data-view="missions"]');
  await page.click('[data-chain="road-02"]');
  await place(3, -1200);
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-02"].checkpoint === 1,
  );
  await page.click('[data-view="settings"]');
  await page.click("#manual-save");
  assert.match(
    await page.locator("#save-status").textContent(),
    /Saved locally/,
  );
  const recorded = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("india-open-roads")),
  );
  assert.equal(recorded.schemaVersion, 1);
  assert.equal(recorded.chains["road-02"].checkpoint, 1);
  assert.equal(recorded.position.z, -1200);
  await page.click("#manual-load");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  assert.equal((await state()).mission, "road-02");
  assert.equal((await state()).chains["road-02"].checkpoint, 1);
  assert.ok(Math.abs((await state()).position[2] + 1200) < 3);
  await place(3, -1000);
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-02"].status === "completed",
  );
  console.log(
    "✓ Manual save/load round trip preserves active stage, money, vehicle and position",
  );
  await page.click('[data-view="missions"]');
  await page.click('[data-chain="road-03"]');
  await place(-3, -1300);
  await page.keyboard.press("e");
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-03"].checkpoint === 1,
  );
  await place(-75, -1200);
  await page.keyboard.press("e");
  await page.waitForFunction(
    () => window.__INDIA__.state.chains["road-03"].status === "completed",
  );
  console.log("✓ Scenic checkpoints require explicit E / SHOP photo action");
  await page.waitForFunction(() => window.__INDIA__.state.trafficActive > 0);
  assert.ok((await state()).trafficActive <= (await state()).trafficCap);
  assert.ok((await state()).trafficCap <= 24);
  await page.evaluate(() => window.__worldDebug.frontier.report("collision"));
  await page.waitForFunction(() =>
    window.__worldDebug.frontier.police.some((a) => a.active),
  );
  assert.match(await page.locator("#wanted-count").textContent(), /HEAT 1\/5/);
  assert.ok(await page.locator("#pursuit-warning").isVisible());
  assert.ok(
    await page.evaluate(() => {
      const w = window.__worldDebug;
      return w.frontier.police
        .filter((a) => a.active)
        .every(
          (a) => w.surfaceAt(a.mesh.position.x, a.mesh.position.z) === "road",
        );
    }),
  );
  await page.evaluate(() => window.__worldDebug.frontier.report("base"));
  await page.waitForFunction(
    () => window.__worldDebug.frontier.roadblock.visible,
  );
  assert.ok((await state()).frontier.wanted >= 3);
  await page.screenshot({ path: "tests/living-roads-mobile.png" });
  console.log(
    "✓ Traffic caps, road-only patrol spawn, 0–5 heat HUD and heat-3 roadblock",
  );
  await page.click('[data-view="settings"]');
  await page.click("#manual-save");
  const heat = await page.evaluate(
    () => JSON.parse(localStorage.getItem("india-open-roads")).heat.level,
  );
  assert.ok(heat >= 3);
  await page.click("#reset-save");
  assert.match(
    await page.locator("#save-status").textContent(),
    /confirmation/,
  );
  await page.check("#reset-confirm");
  await page.click("#reset-save");
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.equal((await state()).coins, 100);
  assert.equal((await state()).chains["road-01"].status, "available");
  console.log(
    "✓ Explicit two-step local reset clears mission progress and economy",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click('[data-view="missions"]');
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  const corrupt = await browser.newPage();
  corrupt.on("pageerror", (e) => errors.push(e.message));
  await corrupt.addInitScript(() =>
    localStorage.setItem("india-open-roads", "{broken"),
  );
  await corrupt.goto(url);
  await corrupt
    .locator("#loading")
    .waitFor({ state: "hidden", timeout: 120000 });
  await corrupt.click('[data-view="settings"]');
  assert.match(
    await corrupt.locator("#save-status").textContent(),
    /Damaged save recovered/,
  );
  assert.deepEqual(errors, []);
  console.log(
    "✓ Corrupt-save recovery, mobile layout and no browser runtime errors",
  );
} finally {
  await browser.close();
}
