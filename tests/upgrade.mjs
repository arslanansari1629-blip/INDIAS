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
    viewport: { width: 1000, height: 800 },
  });
  page.setDefaultTimeout(150000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({ quality: "low" }),
      );
  });
  const originalRequests = [];
  page.on("request", (request) => {
    if (request.url().endsWith("/models/concept-car.glb"))
      originalRequests.push(request.url());
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.models.carDetail),
    "optimized",
  );
  assert.equal(originalRequests.length, 0);
  await page.click("#start-btn");
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  await page.keyboard.down("Shift");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.sprinting && window.__INDIA__.state.stamina < 0.98,
  );
  await page.keyboard.up("w");
  await page.keyboard.up("Shift");
  await page.waitForFunction(
    () => window.__INDIA__.state.humanAnimation === "idle",
  );
  assert.ok(await page.locator("#stamina-hud").isVisible());
  console.log(
    "✓ Smoothed character movement, sprint stamina and authored idle transition work",
  );
  await page.click('[data-view="settings"]');
  await page.route("**/models/concept-car.glb", (route) =>
    route.fulfill({ status: 404, body: "Simulated unavailable original" }),
  );
  await page.locator("#car-detail").selectOption("original");
  await page.waitForFunction(() =>
    document.querySelector("#toast")?.textContent.includes("download failed"),
  );
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.models.carDetail),
    "optimized",
  );
  await page.unroute("**/models/concept-car.glb");
  await page.locator("#car-detail").selectOption("original");
  await page.waitForFunction(
    () => window.__INDIA__.state.models.carDetail === "original",
  );
  assert.equal(
    await page.evaluate(() => window.__worldDebug.car.userData.wheels.length),
    4,
  );
  await page.locator("#car-detail").selectOption("optimized");
  await page.waitForFunction(
    () => window.__INDIA__.state.models.carDetail === "optimized",
  );
  console.log(
    "✓ Optimized car is the default; lazy original switching and download fallback preserve wheel animation",
  );
  await page.locator("#performance-stats").check();
  await page.locator("#adaptive-resolution").uncheck();
  await page.locator("#outfit-color").fill("#526a85");
  await page.locator("#outfit-color").dispatchEvent("change");
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.outfit),
    "#526a85",
  );
  assert.ok(
    await page.evaluate(() => {
      let found = false;
      window.__worldDebug.player.traverse((n) => {
        if (
          n.material?.name === "T-shirt" &&
          n.material.color.getHexString() === "526a85"
        )
          found = true;
      });
      return found;
    }),
  );
  console.log(
    "✓ Outfit recolours the actual skinned mesh; adaptive/stats settings respond",
  );
  await page.click("#modal-close");
  await page.waitForFunction(
    () =>
      !document
        .querySelector("#performance-panel")
        .classList.contains("hidden"),
  );
  await page.screenshot({ path: "test-results/upgraded-character.png" });
  await page.click('[data-view="missions"]');
  await page.locator(".passport").waitFor();
  assert.ok((await page.locator(".passport").textContent()).includes("1/7"));
  await page.click("#modal-close");
  await page.click('[data-view="cities"]');
  await page.click('#city-results [data-city="delhi"]');
  await page.waitForFunction(
    () => window.__INDIA__.state.geoMap?.cityId === "delhi",
  );
  assert.ok(await page.evaluate(() => window.__INDIA__.state.cityTiles > 10));
  assert.ok(
    await page.evaluate(
      () =>
        window.__worldDebug.cityWindows.count > 0 &&
        !window.__worldDebug.cityWindows.visible,
    ),
  );
  console.log(
    "✓ Delhi uses spatial mesh tiles; decorative windows are omitted in Performance mode",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("medium");
  assert.ok(
    await page.evaluate(
      () =>
        window.__worldDebug.sky.visible &&
        window.__worldDebug.cityWindows.visible,
    ),
  );
  await page.locator("#facade-detail").uncheck();
  assert.equal(
    await page.evaluate(() => window.__worldDebug.cityWindows.visible),
    false,
  );
  await page.locator("#facade-detail").check();
  await page.locator("#time").selectOption("noon");
  await page.click("#modal-close");
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.screenshot({
    path: "test-results/upgraded-delhi.png",
    timeout: 150000,
  });
  console.log(
    "✓ Analytic daylight and instanced schematic facades render in Balanced mode",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#time").selectOption("night");
  assert.equal(
    await page.evaluate(() => window.__worldDebug.sky.visible),
    false,
  );
  await page.locator("#quality").selectOption("low");
  await page.click("#modal-close");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  const state = await page.evaluate(() => window.__INDIA__.state);
  assert.equal(state.outfit, "#526a85");
  assert.equal(state.autoResolution, false);
  assert.ok(
    state.visited.includes("jaipur") && state.visitedCities.includes("delhi"),
  );
  console.log(
    "✓ Outfit, performance preferences and separate explorer passports survive reload",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
