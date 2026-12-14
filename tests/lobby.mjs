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
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(180000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /Shader|WebGLProgram|VALIDATE/.test(m.text()))
      errors.push(m.text());
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({ quality: "low", autoResolution: false }),
      );
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5175");
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.ok((await page.evaluate(() => window.__INDIA__.state)).lobby);
  assert.equal(await page.locator("canvas").count(), 2); // shared game canvas + minimap, not another renderer
  await page.locator("#lobby-character").selectOption("veer");
  await page.locator("#lobby-shirt").fill("#407b86");
  await page.locator("#lobby-turn-right").click();
  await page.locator("#lobby-pose").click();
  await page.waitForFunction(
    () => window.__lobbyDebug.character.userData.lobbyIdentity === "veer",
  );
  const angle = await page.evaluate(() => window.__lobbyDebug.angle);
  assert.ok(angle > 0.3);
  await page.screenshot({ path: "tests/lobby-desktop.png" });
  console.log(
    "✓ Shared-renderer 3D lobby: character, wardrobe, rotation and pose controls",
  );
  await page.click("#start-btn");
  await page.waitForFunction(() => !window.__INDIA__.state.lobby);
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.__INDIA__.state.speed > 1);
  await page.keyboard.up("w");
  await page.click('[data-view="lobby"]');
  const parked = await page.evaluate(() => ({
    p: window.__INDIA__.state.position,
    coins: window.__INDIA__.state.coins,
  }));
  await page.waitForTimeout(700);
  assert.deepEqual(
    await page.evaluate(() => ({
      p: window.__INDIA__.state.position,
      coins: window.__INDIA__.state.coins,
    })),
    parked,
  );
  await page.locator("#lobby-character").selectOption("arjun");
  await page.locator("#lobby-character").selectOption("aanya");
  await page.locator("#lobby-character").selectOption("veer");
  await page.click("#start-btn");
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.lobbyCharacter),
    "veer",
  );
  assert.ok(
    await page.evaluate(() => window.__worldDebug.player.userData.original),
  );
  console.log(
    "✓ Returning to lobby suspends gameplay and preserves wallet/location; character switches safely",
  );
  await page.click('[data-view="lobby"]');
  await page.reload();
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.equal(await page.locator("#lobby-character").inputValue(), "veer");
  assert.equal(await page.locator("#lobby-shirt").inputValue(), "#407b86");
  await page.locator("#lobby-graphics").selectOption("medium");
  await page.locator(".lobby-map-link").click();
  await page.click('[data-city="delhi"]');
  await page.waitForFunction(
    () => window.__INDIA__.state.geoMap?.cityId === "delhi",
  );
  assert.equal(await page.evaluate(() => window.__INDIA__.state.lobby), false);
  const detail = await page.evaluate(
    () => window.__worldDebug.cityWindows.userData.architecture,
  );
  assert.ok(detail.frames > 0 && detail.doors > 0 && detail.tanks > 0);
  assert.ok(await page.evaluate(() => window.__worldDebug.cityWindows.visible));
  await page.screenshot({ path: "tests/architecture-delhi.png" });
  console.log(
    "✓ Lobby real-district entry; mapped footprints with bounded instanced architectural details",
  );
  // Ensure water and upgraded material shaders actually compile near the authored channel.
  await page.click('[data-view="cities"]');
  await page.click("#clear-geo");
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.car.position.set(600, 0, 4200);
    w.camera.position.set(610, 5, 4210);
    w.camera.lookAt(650, 0, 4200);
    w.setQuality("high");
    w.frontier.waterTime.value = 4;
    w.frontier.group.visible = true;
    w.renderer.compile(w.scene, w.camera);
  });
  const waterPng = await page.evaluate(() => {
    const w = window.__worldDebug;
    w.frontier.group.visible = true;
    w.camera.position.set(604, 12, 4208);
    w.camera.lookAt(650, 0, 4190);
    w.renderer.render(w.scene, w.camera);
    return w.canvas.toDataURL("image/png").split(",")[1];
  });
  fs.writeFileSync("tests/water-upgrade.png", Buffer.from(waterPng, "base64"));
  assert.equal(
    await page.evaluate(
      () => window.__worldDebug.frontier.waterMaterial.metalness,
    ),
    0.02,
  );
  assert.ok(errors.length === 0, errors.join("\n"));
  console.log("✓ Water / land / road PBR shaders compile without WebGL errors");
  // Release the high-detail desktop WebGL scene before the mobile fixture.
  // Both contexts competing for software WebGL can stall asset initialization.
  await page.close();
  const mobile = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  mobile.setDefaultTimeout(180000);
  mobile.on("pageerror", (e) => errors.push(e.message));
  await mobile.goto(process.env.TEST_URL || "http://localhost:5175");
  await mobile.locator("#loading").waitFor({ state: "hidden" });
  const assertVisible = async () => {
    const box = await mobile.locator("#start-btn").boundingBox();
    const view = mobile.viewportSize();
    assert.ok(
      box &&
        box.x >= 0 &&
        box.x + box.width <= view.width + 1 &&
        box.y >= 0 &&
        box.y + box.height <= view.height + 1,
    );
    assert.ok(
      await mobile.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
    await mobile.locator("#start-btn").scrollIntoViewIfNeeded();
    await mobile.screenshot({ path: `tests/lobby-mobile-${view.width}.png` });
  };
  await assertVisible();
  await mobile.locator("#lobby-turn-left").click();
  await mobile.setViewportSize({ width: 390, height: 844 });
  await assertVisible();
  await mobile.locator("#lobby-character").selectOption("veer");
  await mobile.click("#start-btn");
  assert.ok(await mobile.evaluate(() => window.__INDIA__.state.started));
  assert.deepEqual(errors, []);
  console.log(
    "✓ Mobile portrait/landscape lobby controls and entering gameplay; persistence; no runtime errors",
  );
} finally {
  await browser.close();
}
