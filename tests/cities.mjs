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
    viewport: { width: 1100, height: 820 },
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
  await page.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.click('[data-view="cities"]');
  assert.equal(await page.locator("#city-results [data-city]").count(), 8);
  console.log("✓ Real city catalogue exposes eight installed districts");
  await page.locator("#city-search").fill("Delhi");
  assert.equal(await page.locator("#city-results [data-city]").count(), 1);
  await page.screenshot({ path: "test-results/city-catalogue.png" });
  await page.click('#city-results [data-city="delhi"]');
  await page.waitForFunction(
    () => window.__INDIA__.state.geoMap?.cityId === "delhi",
  );
  let state = await page.evaluate(() => window.__INDIA__.state);
  assert.equal(state.geoMap.buildings, 457);
  assert.equal(state.geoMap.roads, 1056);
  assert.ok(await page.locator("#city-attribution").isVisible());
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      ),
  );
  await page.screenshot({ path: "test-results/real-delhi.png" });
  console.log(
    "✓ Delhi loads 1,056 road lines and 457 footprint-based 3D buildings",
  );
  // Development-only geometry controls validate integration, not just parsed numbers.
  const collision = await page.evaluate(() => {
    const w = window.__worldDebug,
      d = w.customMap,
      b = d.extent;
    return {
      spawn: w.collides(d.spawn.x, d.spawn.z, 1.35),
      outside: w.collides(b.maxX + 5, 0, 1),
      geometry: (() => {
        const meshes = [];
        w.importedGroup.traverse((n) => {
          if (n.isMesh && !n.userData.facadeDetail) meshes.push(n);
        });
        return meshes;
      })()
        .filter((n) => n.isMesh)
        .map((n) => ({
          vertices: n.geometry.attributes.position.count,
          height: n.geometry.boundingBox?.max.y,
        })),
      hidden:
        w.static.visible === false &&
        [...w.chunks.values()].every((c) => !c.group.visible),
    };
  });
  assert.equal(collision.spawn, false);
  assert.equal(collision.outside, true);
  assert.ok(collision.hidden);
  assert.ok(collision.geometry.reduce((sum, g) => sum + g.vertices, 0) > 10000);
  console.log(
    "✓ Real district bounds, safe spawn, batched meshes and fictional-scene hiding agree",
  );
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => window.__INDIA__.state.humanAnimation === "walk",
  );
  await page.keyboard.up("w");
  await page.click('[data-view="map"]');
  await page.locator("#geo-overview").waitFor();
  assert.ok(
    (await page.locator("#modal-content").textContent()).includes(
      "Delhi district",
    ),
  );
  await page.click('#modal-content [data-view="cities"]');
  await page.locator("#city-search").fill("Mumbai");
  await page.click('#city-results [data-city="mumbai"]');
  await page.waitForFunction(
    () => window.__INDIA__.state.geoMap?.cityId === "mumbai",
  );
  assert.equal(
    (await page.evaluate(() => window.__INDIA__.state)).geoMap.buildings,
    0,
  );
  console.log(
    "✓ Mumbai switches to actual archived road geometry without invented footprints",
  );
  await page.click('[data-view="cities"]');
  await page.locator("#city-search").fill("Jaipur");
  await page.route("**/cities/jaipur.geojson", (r) =>
    r.fulfill({ status: 404, body: "Simulated missing data" }),
  );
  await page.click('#city-results [data-city="jaipur"]');
  await page.waitForFunction(() =>
    document
      .querySelector("#city-load-status")
      .textContent.includes("unavailable"),
  );
  assert.equal(
    (await page.evaluate(() => window.__INDIA__.state)).geoMap.cityId,
    "mumbai",
  );
  console.log("✓ Failed city downloads preserve the previous playable map");
  await page.unroute("**/cities/jaipur.geojson");
  // A late response must not teleport a user who closed the catalogue.
  let release;
  const gate = new Promise((r) => (release = r));
  await page.route("**/cities/jaipur.geojson", async (r) => {
    await gate;
    await r.continue().catch(() => {});
  });
  await page.click('#city-results [data-city="jaipur"]');
  await page.click("#modal-close");
  release();
  assert.equal(
    (await page.evaluate(() => window.__INDIA__.state)).geoMap.cityId,
    "mumbai",
  );
  console.log("✓ Closing the catalogue cancels pending travel");
  await page.click('[data-view="cities"]');
  await page.locator("#city-scope").selectOption("archive");
  await page.locator("#city-search").fill("Surat");
  assert.equal(await page.locator("#city-results [data-city]").count(), 0);
  assert.match(
    await page.locator("#city-results").textContent(),
    /NOT INSTALLED/,
  );
  console.log("✓ Archive-only cities are clearly not presented as playable");
  await page.click("#clear-geo");
  assert.equal(
    (await page.evaluate(() => window.__INDIA__.state)).geoMap,
    null,
  );
  assert.ok(!(await page.locator("#city-attribution").isVisible()));
  console.log("✓ Original continuous fifty-kilometre corridor restores");
  assert.deepEqual(errors, []);
  await page.close();
  const mobile = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.setDefaultTimeout(120000);
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low" }),
    ),
  );
  await mobile.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await mobile.locator("#loading").waitFor({ state: "hidden" });
  await mobile.click('[data-view="cities"]');
  assert.ok(
    await mobile.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  assert.equal(await mobile.locator("#city-results [data-city]").count(), 8);
  await mobile.screenshot({ path: "test-results/cities-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "✓ Mobile city catalogue fits without overflow; no browser runtime errors",
  );
} finally {
  await browser.close();
}
