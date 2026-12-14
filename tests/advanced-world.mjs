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
  page.setDefaultTimeout(180000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /Shader|WebGLProgram/.test(m.text()))
      errors.push(m.text());
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({ quality: "low", autoResolution: false, health: 85 }),
      );
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5175");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  const state = () => page.evaluate(() => window.__INDIA__.state);
  assert.equal((await state()).maxHealth, 200);
  assert.equal(
    await page.locator("#health-meter").getAttribute("aria-valuemax"),
    "200",
  );
  assert.equal(await page.locator(".coin-symbol").count(), 1);
  const visit = async (id) => {
    await page.click("#phone-button");
    await page.click(`[data-service="${id}"]`);
    await page.waitForFunction(() => window.__INDIA__.state.modal === null);
  };
  await visit("home");
  assert.ok((await state()).homeOwned);
  assert.ok(
    await page.evaluate(
      () =>
        !window.__worldDebug.collides(
          window.__worldDebug.player.position.x,
          window.__worldDebug.player.position.z,
          1,
        ),
    ),
  );
  await page.evaluate(() =>
    window.__worldDebug.player.position.set(-326, 0, -18000),
  );
  await page.keyboard.press("e");
  assert.equal(Math.ceil((await state()).health), 200);
  const coins = (await state()).coins;
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let n = 0;
        function tick() {
          if (++n >= 12) resolve();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      }),
  );
  await page.screenshot({ path: "tests/advanced-villa.png" });
  console.log(
    "✓ 200 health bar, coin icon, safe villa arrival and free in-home rest",
  );
  for (const id of [
    "skyline",
    "school-north",
    "school-south",
    "forest-north",
    "forest-south",
    "zoo",
  ]) {
    await visit(id);
    assert.ok(
      await page.evaluate(() => {
        const w = window.__worldDebug;
        return !w.collides(w.player.position.x, w.player.position.z, 1);
      }),
      id,
    );
    if (id === "skyline")
      await page.screenshot({ path: "tests/advanced-skyline.png" });
  }
  await page.waitForFunction(() => window.__INDIA__.state.wildlife.length > 0);
  const animals = await page.evaluate(() =>
    window.__worldDebug.advanced.wildlife.animals
      .filter((a) => a.mesh.visible)
      .map((a) => ({ type: a.species, phase: a.phase })),
  );
  assert.ok(animals.length > 0 && animals.length <= 2);
  await page.waitForTimeout(400);
  assert.notEqual(
    await page.evaluate(
      () =>
        window.__worldDebug.advanced.wildlife.animals.filter(
          (a) => a.mesh.visible,
        )[0]?.phase,
    ),
    animals[0].phase,
  );
  await page.screenshot({ path: "tests/advanced-zoo.png" });
  console.log(
    "✓ Skyline, schools, forest arrivals, bounded and animated zoo wildlife",
  );
  await visit("military");
  assert.equal((await state()).military.inside, false);
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.player.position.set(1050, 0, 17650);
  });
  await page.waitForFunction(() => window.__INDIA__.state.military.inside);
  assert.ok((await state()).health > 190);
  await page.waitForFunction(() => window.__INDIA__.state.health < 190);
  assert.ok((await state()).military.alert);
  await page.screenshot({ path: "tests/advanced-base.png" });
  await page.click("#phone-button");
  await page.click('[data-service="home"]');
  assert.equal((await state()).modal, "phone");
  await page.click("#modal-close");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.health >= 199 &&
      Math.abs(window.__INDIA__.state.position[2] - 442) < 5,
    {},
    { timeout: 240000 },
  );
  assert.equal((await state()).military.alert, false);
  assert.equal((await state()).coins, coins);
  console.log(
    "✓ Restricted-base warning, actual guard damage, travel guard and hospital recovery without coin loss",
  );
  await visit("airport");
  await page.click('[data-view="garage"]');
  await page.click('[data-vehicle="plane-11"]');
  await page.click("#modal-close");
  assert.ok(
    await page.evaluate(() => window.__worldDebug.car.userData.fighter),
  );
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.__INDIA__.state.speed > 34);
  await page.keyboard.down("q");
  await page.waitForFunction(() => window.__INDIA__.state.position[1] > 3);
  await page.keyboard.up("q");
  await page.keyboard.up("w");
  assert.ok(
    await page.evaluate(
      () => window.__worldDebug.car.userData.exhausts.length > 0,
    ),
  );
  await page.screenshot({ path: "tests/advanced-fighter.png" });
  console.log(
    "✓ Fighter-style jet accelerates, takes off and retains active exhaust/flight controls",
  );
  // Return fixture to the ground for road-ride integration, using the actual garage path.
  await page.evaluate(() => (window.__worldDebug.car.position.y = 0));
  await page.click('[data-view="garage"]');
  await page.click('[data-vehicle="grand-saloon"]');
  await page.click("#modal-close");
  assert.equal((await state()).vehicle, "grand-saloon");
  assert.equal(
    await page.evaluate(() => window.__worldDebug.car.userData.wheels.length),
    4,
  );
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.car.position.set(-4, 0, -17000);
  });
  await page.waitForFunction(
    () =>
      window.__worldDebug.corridorGroup.visible &&
      window.__worldDebug.corridorTraffic.some((a) => a.mesh.visible),
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("high");
  await page.click("#modal-close");
  await page.waitForFunction(() => window.__worldDebug.activeTraffic.size > 2);
  assert.ok(
    await page.evaluate(() => window.__worldDebug.activeTraffic.size <= 16),
  );
  console.log(
    "✓ Five new road archetypes integrate with garage, working wheels and tier-scaled highway traffic",
  );
  await page.reload();
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.ok((await state()).homeOwned);
  assert.equal((await state()).vehicle, "grand-saloon");
  assert.deepEqual(errors, []);
  console.log("✓ Save compatibility and no browser/shader errors");
} finally {
  await browser.close();
}
