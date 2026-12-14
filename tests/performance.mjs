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
  page.on("console", (m) => {
    if (m.type() === "error" && /Shader|WebGLProgram|VALIDATE/.test(m.text()))
      errors.push(m.text());
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({
          quality: "low",
          autoResolution: false,
          paint: "#304f64",
        }),
      );
  });
  const requests = [];
  page.on("request", (r) => {
    if (/concept-car/.test(r.url())) requests.push(r.url());
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5174");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.waitForFunction(() => window.__worldDebug.metrics.drawCalls > 0);
  await page.waitForFunction(
    () => window.__worldDebug.nature.stats.importedTrees > 0,
  );
  assert.ok(requests.some((r) => r.endsWith("concept-car-mobile.glb")));
  assert.ok(!requests.some((r) => r.endsWith("concept-car-lod.glb")));
  assert.ok(!requests.some((r) => r.endsWith("/concept-car.glb")));
  // Allow the spawn camera and streaming visibility budgets to settle (same warmup as benchmark).
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let n = 0;
        const tick = () =>
          ++n >= 12 ? resolve() : requestAnimationFrame(tick);
        requestAnimationFrame(tick);
      }),
  );
  const low = await page.evaluate(() => {
    const w = window.__worldDebug;
    w.render();
    return {
      calls: w.metrics.drawCalls,
      triangles: w.metrics.triangles,
      mesh: w.car.userData.meshDetail,
      wheels: w.car.userData.wheels.length,
      proxy: [...w.chunks.values()].every(
        (c) => c.proxy.visible && !c.detailed.visible,
      ),
      paint: w.car.userData.paints[0].color.getHexString(),
    };
  });
  assert.ok(low.calls < 150, JSON.stringify(low));
  assert.ok(low.triangles < 115000, JSON.stringify(low));
  assert.equal(low.mesh, "mobile");
  assert.equal(low.wheels, 4);
  assert.ok(low.proxy);
  assert.equal(low.paint, "304f64");
  console.log(
    "✓ Mobile-first asset loading, <150 draw calls / <115k triangles, batched wheel pivots and saved paint",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("medium");
  await page.click("#modal-close");
  await page.waitForFunction(
    () => window.__worldDebug.car.userData.meshDetail === "full",
  );
  assert.ok(requests.some((r) => r.endsWith("concept-car-lod.glb")));
  assert.equal(
    await page.evaluate(() => window.__worldDebug.renderer.shadowMap.enabled),
    false,
  );
  const before = await page.evaluate(() => ({
    p: window.__worldDebug.car.position.toArray(),
    coins: window.__INDIA__.state.coins,
    paint: window.__worldDebug.car.userData.paints[0].color.getHexString(),
  }));
  await page.click("#boost-button");
  await page.waitForFunction(
    () => window.__worldDebug.car.userData.meshDetail === "mobile",
  );
  const after = await page.evaluate(() => ({
    p: window.__worldDebug.car.position.toArray(),
    coins: window.__INDIA__.state.coins,
    paint: window.__worldDebug.car.userData.paints[0].color.getHexString(),
  }));
  assert.deepEqual(after, before);
  console.log(
    "✓ Full mesh loads lazily; FPS Boost preserves location, coins and paint while restoring cheap geometry",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("high");
  await page.locator("#adaptive-resolution").check();
  const requested = await page.evaluate(
    () => JSON.parse(localStorage.getItem("india-open-roads")).quality,
  );
  assert.equal(requested, "high");
  await page.evaluate(() => {
    const w = window.__worldDebug;
    for (let i = 0; i < 65; i++) w.updateFrameBudget(0.1, true);
  });
  assert.equal(await page.evaluate(() => window.__worldDebug.boostLevel), 2);
  assert.equal(await page.evaluate(() => window.__worldDebug.quality), "low");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("india-open-roads")).quality,
    ),
    "high",
  );
  // Rendering tier is allowed to adapt, not the user's saved preference.
  await page.click("#modal-close");
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.__INDIA__.state.speed > 1);
  await page.keyboard.up("w");
  await page.keyboard.press("Escape");
  const paused = await page.evaluate(() => window.__INDIA__.state.position);
  await page.waitForTimeout(300);
  assert.deepEqual(
    await page.evaluate(() => window.__INDIA__.state.position),
    paused,
  );
  await page.keyboard.press("Escape");
  await page.click("#boost-button");
  await page.keyboard.down(" ");
  await page.waitForFunction(
    () => Math.abs(window.__INDIA__.state.speed) < 0.1,
  );
  await page.keyboard.up(" ");
  await page.setViewportSize({ width: 390, height: 844 });
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  assert.ok(await page.locator("#boost-button").isVisible());
  await page.setViewportSize({ width: 844, height: 390 });
  await page.screenshot({ path: "tests/performance-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "✓ Automatic workload degradation, preference preservation, acceleration, pause and portrait/landscape boost UI",
  );
  await page.close();
  const fallback = await browser.newPage();
  fallback.setDefaultTimeout(120000);
  fallback.on("pageerror", (e) => errors.push(e.message));
  await fallback.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await fallback.route("**/models/concept-car-mobile.glb", (r) =>
    r.fulfill({ status: 404, body: "Missing mobile car" }),
  );
  await fallback.goto(process.env.TEST_URL || "http://localhost:5174");
  await fallback.locator("#loading").waitFor({ state: "hidden" });
  await fallback.click("#start-btn");
  assert.ok(await fallback.evaluate(() => window.__INDIA__.state.started));
  assert.deepEqual(errors, []);
  console.log("✓ Missing mobile asset keeps a playable procedural fallback");
} finally {
  await browser.close();
}
