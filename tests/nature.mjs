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
const url = process.env.TEST_URL || "http://localhost:5174";
try {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(150000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Shader Error|VALIDATE_STATUS|WebGLProgram/.test(m.text())
    )
      errors.push(m.text());
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.nature.status === "ready" &&
      window.__INDIA__.state.nature.importedTrees > 0,
  );
  assert.ok(
    (await page.evaluate(() => window.__INDIA__.state.nature.importedTrees)) <=
      4,
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("high");
  await page.click("#modal-close");
  await page.waitForFunction(
    () => window.__INDIA__.state.nature.importedTrees > 4,
  );
  assert.ok(
    (await page.evaluate(() => window.__INDIA__.state.nature.importedTrees)) <=
      20,
  );
  // Force a rendered frame after the new shader tier is compiled.
  await page.waitForFunction(() => window.__INDIA__.state.drawCalls > 0);
  console.log(
    "✓ Imported PBR tree variants render with low/high proximity caps and no shader errors",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("low");
  await page.locator("#vegetation").uncheck();
  await page.locator("#wind").uncheck();
  await page.click("#modal-close");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.nature.importedTrees === 0 &&
      window.__INDIA__.state.nature.wind === 0 &&
      window.__INDIA__.state.nature.proceduralTrees > 0,
  );
  await page.click('[data-view="settings"]');
  await page.locator("#vegetation").check();
  await page.locator("#wind").check();
  await page.locator("#weather").selectOption("rain");
  await page.click("#modal-close");
  await page.waitForFunction(() => window.__INDIA__.state.nature.wind > 0);
  await page.locator('[data-key="f"]').click();
  await page.waitForFunction(
    () =>
      !window.__INDIA__.state.inCar &&
      window.__INDIA__.state.nature.clothPoints === 45,
  );
  if (await page.evaluate(() => !!window.__worldDebug)) {
    const before = await page.evaluate(() =>
      Array.from(
        window.__worldDebug.nature.clothMesh.geometry.attributes.position.array,
      ),
    );
    await page.waitForFunction(
      (old) =>
        Array.from(
          window.__worldDebug.nature.clothMesh.geometry.attributes.position
            .array,
        ).some((v, i) => Math.abs(v - old[i]) > 0.0001),
      before,
    );
  }
  console.log(
    "✓ Detail/wind toggles retain procedural fallback; rain gusts and 45-point cloth update",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#cloth").uncheck();
  await page.click("#modal-close");
  await page.waitForFunction(
    () => window.__INDIA__.state.nature.clothPoints === 0,
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("india-open-roads")).cloth,
    ),
    false,
  );
  // Real multi-touch through Chromium, not synthetic pointer capture.
  const cdp = await page.context().newCDPSession(page);
  const r = await page.locator("#touch-stick").boundingBox();
  const cx = r.x + r.width / 2,
    cy = r.y + r.height / 2;
  const touch = (type, touchPoints) =>
    cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
  await touch("touchStart", [{ x: cx, y: cy, id: 1 }]);
  await touch("touchMove", [{ x: cx + 22, y: cy - 22, id: 1 }]);
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.touch.x > 0.1 &&
      window.__INDIA__.state.touch.z < -0.1,
  );
  const partial = await page.evaluate(() =>
    Math.hypot(window.__INDIA__.state.touch.x, window.__INDIA__.state.touch.z),
  );
  assert.ok(partial < 0.8);
  const canvasPoint = await page.evaluate(() => {
    for (let y = 180; y < 430; y += 30)
      for (let x = 180; x < innerWidth - 40; x += 30)
        if (document.elementFromPoint(x, y)?.id === "game-canvas")
          return { x, y };
    throw Error("No unobstructed camera surface");
  });
  const orbit = await page.evaluate(() => window.__INDIA__.state.cameraOrbit);
  await touch("touchStart", [
    { x: cx + 22, y: cy - 22, id: 1 },
    { ...canvasPoint, id: 2 },
  ]);
  await touch("touchMove", [
    { x: cx + 22, y: cy - 22, id: 1 },
    { x: canvasPoint.x + 32, y: canvasPoint.y + 12, id: 2 },
  ]);
  await page.waitForFunction(
    (old) => Math.abs(window.__INDIA__.state.cameraOrbit - old) > 0.05,
    orbit,
  );
  assert.ok(await page.evaluate(() => window.__INDIA__.state.touch.x > 0.1));
  await touch("touchCancel", []);
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.touch.x === 0 &&
      window.__INDIA__.state.touch.z === 0,
  );
  console.log(
    "✓ Partial analog movement and simultaneous second-finger camera work; touchcancel releases input",
  );
  await touch("touchStart", [{ x: cx, y: cy - 40, id: 1 }]);
  await page.waitForFunction(() => window.__INDIA__.state.touch.z < -0.5);
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  await page.waitForFunction(
    () => window.__INDIA__.state.paused && window.__INDIA__.state.touch.z === 0,
  );
  await touch("touchCancel", []);
  await page.click("#resume-btn");
  await page.waitForFunction(() => !window.__INDIA__.state.paused);
  await page.click("#touch-pause");
  await page.waitForFunction(() => window.__INDIA__.state.paused);
  await page.click("#touch-pause");
  await page.waitForFunction(() => !window.__INDIA__.state.paused);
  await page.click('[data-view="settings"]');
  assert.equal(await page.locator("#touch-controls").isVisible(), false);
  await page.click("#modal-close");
  await page.locator('[data-key="camera"]').click();
  assert.equal(await page.evaluate(() => window.__INDIA__.state.cameraMode), 1);
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  await page.screenshot({ path: "tests/nature-mobile.png", timeout: 90000 });
  await page.setViewportSize({ width: 844, height: 390 });
  const landscape = await page.locator("#touch-stick").boundingBox();
  assert.ok(
    landscape.x >= 0 &&
      landscape.y >= 0 &&
      landscape.y + landscape.height <= 390,
  );
  await page.screenshot({ path: "tests/nature-landscape.png", timeout: 90000 });
  console.log(
    "✓ Focus loss, touch pause/resume, menu reset, camera button and portrait/landscape layout pass",
  );
  await page.close();
  const fallback = await browser.newPage({
    viewport: { width: 800, height: 700 },
  });
  fallback.setDefaultTimeout(150000);
  fallback.on("pageerror", (e) => errors.push(e.message));
  await fallback.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await fallback.route("**/nature/pine-sapling.glb", (route) =>
    route.fulfill({ status: 404, body: "Simulated missing tree" }),
  );
  await fallback.goto(url, { waitUntil: "domcontentloaded" });
  await fallback.locator("#loading").waitFor({ state: "hidden" });
  await fallback.click("#start-btn");
  await fallback.waitForFunction(
    () =>
      window.__INDIA__.state.nature.status === "fallback" &&
      window.__INDIA__.state.nature.proceduralTrees > 0,
  );
  await fallback.click('[data-view="settings"]');
  assert.match(
    await fallback.locator('label[for="vegetation"]').textContent(),
    /unavailable.*fallback/i,
  );
  await fallback.close();
  assert.deepEqual(errors, []);
  console.log(
    "✓ Missing tree download falls back cleanly without blocking gameplay; zero browser/shader errors",
  );
} finally {
  await browser.close();
}
