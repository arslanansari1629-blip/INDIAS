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
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  const url = process.env.TEST_URL || "http://localhost:4173";
  await page.goto(url);
  await page.locator("#loading").waitFor({ state: "hidden" });
  const state = await page.evaluate(() => window.__INDIA__.state);
  assert.ok(
    state.importedCar && state.importedHuman,
    "Both local models must load in production",
  );
  assert.equal(
    await page.evaluate(() => typeof window.__worldDebug),
    "undefined",
    "Production must omit development mutation controls",
  );
  console.log(
    "✓ Production loads both GLBs and omits the development mutation handle.",
  );
  await page.click('[data-view="cities"]');
  await page.click('#city-results [data-city="delhi"]');
  await page.waitForFunction(
    () => window.__INDIA__.state.geoMap?.cityId === "delhi",
  );
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.geoMap.buildings),
    457,
  );
  console.log(
    "✓ Production serves checksum-verified city data and renders the Delhi district.",
  );
  await page.close();
  const fallback = await browser.newPage({
    viewport: { width: 900, height: 700 },
  });
  fallback.setDefaultTimeout(90000);
  fallback.on("pageerror", (error) => errors.push(error.message));
  await fallback.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await fallback.route(/\/(?:models|realism)\/[^/]+\.glb$/, (route) =>
    route.fulfill({ status: 404, body: "Simulated missing model" }),
  );
  await fallback.route(/\/realism\/.*\.(webp|hdr)$/, (route) =>
    route.fulfill({ status: 404, body: "Simulated missing texture" }),
  );
  await fallback.goto(url);
  await fallback.locator("#loading").waitFor({ state: "hidden" });
  await fallback.waitForFunction(
    () =>
      window.__INDIA__.state.surfaces.failed === 18 &&
      window.__INDIA__.state.lighting === "generated-fallback",
  );
  const snapshot = await fallback.evaluate(() => window.__INDIA__.state);
  assert.equal(snapshot.models.car, "fallback");
  assert.equal(snapshot.models.human, "fallback");
  assert.match(
    await fallback.locator("#model-status").textContent(),
    /FALLBACK/,
  );
  await fallback.click("#start-btn");
  assert.ok(await fallback.evaluate(() => window.__INDIA__.state.started));
  console.log(
    "✓ Missing assets fall back safely; Start remains clickable at 900 × 700.",
  );
  assert.deepEqual(errors, []);
  console.log(
    "✓ Production and fallback flows have no browser runtime errors.",
  );
} finally {
  await browser.close();
}
