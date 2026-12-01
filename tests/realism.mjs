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
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await page.goto(process.env.TEST_URL || "http://localhost:5174");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.surfaces.ready === 18 &&
      window.__INDIA__.state.lighting === "photographic-hdri",
  );
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.models.cliff),
    "ready",
  );
  console.log(
    "✓ 18 surface maps, HDR lighting and compressed cliff GLB load locally",
  );
  await page.click("#start-btn");
  await page.click('[data-view="settings"]');
  const fixture = {
    type: "FeatureCollection",
    features: [
      {
        type: "Feature",
        properties: { highway: "residential" },
        geometry: {
          type: "LineString",
          coordinates: [
            [80.94, 26.84],
            [80.94, 26.85],
          ],
        },
      },
      {
        type: "Feature",
        properties: { building: "yes", height: 12 },
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [80.9403, 26.844],
              [80.9406, 26.844],
              [80.9406, 26.8443],
              [80.9403, 26.8443],
              [80.9403, 26.844],
            ],
          ],
        },
      },
    ],
  };
  await page.locator("#geo-file").setInputFiles({
    name: "local-streets.geojson",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(fixture)),
  });
  await page.waitForFunction(() => window.__INDIA__.state.geoMap?.roads === 1);
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.geoMap.buildings),
    1,
  );
  console.log(
    "✓ WGS84 GeoJSON imports roads and building footprints through Settings",
  );
  await page.locator("#geo-file").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await page.waitForFunction(() =>
    document
      .querySelector("#geo-feedback")
      .textContent.includes("FeatureCollection"),
  );
  assert.ok(await page.evaluate(() => window.__INDIA__.state.geoMap));
  console.log("✓ Invalid imports preserve the previous playable map");
  await page.click("#modal-close");
  await page.click('[data-view="map"]');
  await page.locator("#geo-overview").waitFor();
  await page.screenshot({ path: "test-results/imported-map.png" });
  await page.click("#clear-geo");
  assert.equal(await page.evaluate(() => window.__INDIA__.state.geoMap), null);
  console.log("✓ Real-data overview renders and composite world restores");
  await page.locator("#modal-backdrop").waitFor({ state: "hidden" });
  await page.screenshot({ path: "test-results/realism-desktop.png" });
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => window.__INDIA__.state.humanAnimation === "walk",
  );
  await page.keyboard.up("w");
  await page.waitForFunction(
    () => window.__INDIA__.state.humanAnimation === "idle",
  );
  console.log("✓ Civilian transitions from walking back to authored idle");
  assert.deepEqual(errors, []);
  console.log("✓ No browser runtime errors");
} finally {
  await browser.close();
}
