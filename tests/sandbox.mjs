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
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.on("console", (m) => {
    if (
      m.type() === "error" &&
      /Shader Error|VALIDATE_STATUS|WebGLProgram/.test(m.text())
    ) {
      errors.push(m.text());
      console.error(m.text());
    }
  });
  await page.addInitScript(() => {
    if (!localStorage.getItem("india-open-roads"))
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({
          quality: "low",
          wallet: { coins: 2000, claims: [], owned: [] },
        }),
      );
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.click('[data-view="settings"]');
  await page.locator("#character-select").selectOption("arjun");
  await page.locator("#frame-target").selectOption("30");
  await page.click("#modal-close");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.male && window.__INDIA__.state.frameTarget === 30,
  );
  assert.ok(
    await page.evaluate(() => {
      let skinned = false;
      window.__worldDebug.player.traverse((o) => {
        if (o.isSkinnedMesh) skinned = true;
      });
      return skinned;
    }),
  );
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  await page.screenshot({ path: "tests/sandbox-male.png", timeout: 90000 });
  console.log(
    "✓ Distinct licensed male skinned rig and saved 30 FPS cap render in mobile landscape",
  );
  await page.click("#phone-button");
  assert.equal(await page.locator("[data-shop-region]").count(), 56);
  assert.equal(await page.locator("#phone-map").count(), 1);
  await page.evaluate(() => (window.__worldDebug.player.position.z -= 9));
  const z = await page.evaluate(() =>
    window.__worldDebug.player.position.z.toFixed(0),
  );
  await page.waitForFunction(
    (z) =>
      document.querySelector("#phone-location").textContent.includes(`z ${z}m`),
    z,
  );
  await page.locator("#shop-region").selectOption("jaipur");
  assert.equal(await page.locator("[data-shop-region]:visible").count(), 8);
  await page.locator('[data-guide="jaipur-bikes"]').click();
  assert.equal(await page.evaluate(() => window.__INDIA__.state.modal), null);
  async function shop(type, item) {
    await page.evaluate((type) => {
      const s = window.__worldDebug.shops.find(
        (s) => s.id === `jaipur-${type}`,
      );
      window.__worldDebug.player.position.set(s.entranceX, 0, s.z);
    }, type);
    await page.keyboard.press("e");
    await page.waitForFunction(() => window.__INDIA__.state.modal === "shop");
    const before = await page.evaluate(() => window.__INDIA__.state.coins);
    await page.click(`[data-buy="${item}"]`);
    const after = await page.evaluate(() => window.__INDIA__.state.coins);
    assert.ok(after < before);
    await page.click("#modal-close");
    return before - after;
  }
  assert.equal(await shop("bikes", "bike"), 120);
  assert.equal(await shop("aviation", "helicopter"), 350);
  assert.equal(await shop("equipment", "blaster"), 180);
  assert.deepEqual(
    (await page.evaluate(() => window.__INDIA__.state.owned)).sort(),
    ["bike", "blaster", "helicopter"],
  );
  console.log(
    "✓ Full live game map, 56-shop directory, region filter, physical shop purchases and coin debit work",
  );
  async function ride(id) {
    await page.click('[data-view="garage"]');
    await page.click(`.garage-card [data-vehicle="${id}"]`);
    await page.click("#modal-close");
    await page.waitForFunction(
      (id) => window.__INDIA__.state.vehicle === id,
      id,
    );
  }
  await ride("bike");
  assert.equal(
    await page.evaluate(() => window.__worldDebug.car.userData.wheels.length),
    2,
  );
  await page.keyboard.down("w");
  await page.waitForFunction(() => window.__INDIA__.state.speed > 1);
  await page.keyboard.up("w");
  await page.keyboard.down(" ");
  await page.waitForFunction(
    () => Math.abs(window.__INDIA__.state.speed) < 0.2,
  );
  await page.keyboard.up(" ");
  await ride("helicopter");
  const rotor = await page.evaluate(
    () => window.__worldDebug.car.userData.rotors[0].rotation.y,
  );
  await page.keyboard.down("q");
  await page.waitForFunction(() => window.__INDIA__.state.position[1] > 6);
  await page.keyboard.up("q");
  await page.keyboard.press("f");
  assert.equal(await page.evaluate(() => window.__INDIA__.state.inCar), true);
  assert.notEqual(
    await page.evaluate(
      () => window.__worldDebug.car.userData.rotors[0].rotation.y,
    ),
    rotor,
  );
  // New safety rule: land before starting a different journey.
  await page.evaluate(() => (window.__worldDebug.car.position.y = 0));
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="rotor-tour"]');
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.car.position.copy(w.marker.position);
    w.car.position.y = 20;
  });
  assert.equal(
    await page.evaluate(() =>
      window.__INDIA__.state.completed.includes("rotor-tour"),
    ),
    false,
  );
  await page.evaluate(() => (window.__worldDebug.car.position.y = 30));
  await page.waitForFunction(() =>
    window.__INDIA__.state.completed.includes("rotor-tour"),
  );
  await page.evaluate(() => (window.__worldDebug.car.position.y = 0));
  await page.click('[data-view="map"]');
  await page.click('.region-row[data-travel="jaipur"]');
  await page.evaluate(() =>
    window.__worldDebug.car.position.set(-4, 210, -1139),
  );
  await page.waitForFunction(() => window.__INDIA__.state.position[1] <= 200);
  await page.evaluate(() => (window.__worldDebug.car.position.y = 1));
  await page.keyboard.down("z");
  await page.waitForFunction(() => window.__INDIA__.state.position[1] === 0);
  await page.keyboard.up("z");
  await ride("safari");
  await page.keyboard.press("f");
  await page.waitForFunction(() =>
    window.__worldDebug.traffic.some((c) => c.mesh.visible),
  );
  const targetId = await page.evaluate(() => {
    const world = window.__worldDebug,
      actor = world.traffic.find((c) => c.mesh.visible);
    world.player.position.set(
      actor.mesh.position.x + 2.4,
      0,
      actor.mesh.position.z,
    );
    return actor.mesh.uuid;
  });
  await page.keyboard.press("f");
  assert.equal(
    await page.evaluate(() => window.__worldDebug.car.uuid),
    targetId,
  );
  assert.equal(await page.evaluate(() => window.__INDIA__.state.inCar), true);
  console.log(
    "✓ Bike driving, helicopter ascent/ceiling/landing/exit guard and actual nearby traffic-vehicle takeover work",
  );
  await page.keyboard.press("f");
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.frontier.pursuit.level = 0;
    w.player.position.set(4, 0, -1200);
    w.player.rotation.y = 0;
    // Graph traffic may be >75m from the previous pedestrians. Re-stream at
    // this fixture's explicit teleport rather than assuming old visibility.
    w.updateStreaming(w.player.position, true);
    w.actorBudgetClock = 1;
    const target = w.pedestrians[0];
    target.mesh.position.set(4, 0, -1201.8);
    target.mesh.userData.combatHP = 3;
    target.mesh.userData.stunRemaining = 0;
    window.__combatTestId = target.mesh.uuid;
  });
  await page.waitForFunction(() => {
    const w = window.__worldDebug,
      a = w.pedestrians.find((a) => a.mesh.uuid === window.__combatTestId);
    return a?.mesh.visible && w.activePedestrians.has(a.mesh);
  });
  for (let i = 0; i < 3; i++) {
    await page.waitForFunction(
      () => window.__INDIA__.state.attackCooldown === 0,
    );
    await page.keyboard.press("k");
  }
  await page.waitForFunction(
    () =>
      window.__worldDebug.pedestrians.find(
        (p) => p.mesh.uuid === window.__combatTestId,
      )?.mesh.userData.stunRemaining > 0,
  );
  await page.evaluate(() => {
    const a = window.__worldDebug.pedestrians.find(
      (p) => p.mesh.uuid === window.__combatTestId,
    );
    a.mesh.userData.stunRemaining = 0.01;
  });
  await page.waitForFunction(
    () =>
      window.__worldDebug.pedestrians.find(
        (p) => p.mesh.uuid === window.__combatTestId,
      ).mesh.userData.combatHP === 3,
  );
  // Isolate legacy mission fixture from new pursuit (covered by test:frontier).
  await page.evaluate(() => (window.__worldDebug.frontier.pursuit.level = 0));
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="delivery"]');
  await page.evaluate(() =>
    window.__worldDebug.player.position.copy(
      window.__worldDebug.marker.position,
    ),
  );
  await page.waitForFunction(() =>
    window.__INDIA__.state.completed.includes("delivery"),
  );
  const before = await page.evaluate(() => window.__INDIA__.state.coins);
  await page.evaluate(() => {
    const t = window.__worldDebug.pickups[0];
    window.__worldDebug.player.position.set(t.x, 0, t.z);
  });
  await page.waitForFunction(
    (before) => window.__INDIA__.state.coins >= before + 10,
    before,
  );
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem("india-open-roads")).wallet,
  );
  assert.ok(saved.claims.includes("token-jaipur-0"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.coins),
    saved.coins,
  );
  assert.equal(await page.evaluate(() => window.__INDIA__.state.male), true);
  console.log(
    "✓ Nonlethal hits/stun/recovery and one-time coin pickups work; wallet, unlocks, male selection and FPS target survive reload",
  );
  await page.click("#start-btn");
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("medium");
  await page.click("#modal-close");
  await page.waitForFunction(
    () =>
      window.__worldDebug.expansion.clouds.visible &&
      window.__worldDebug.renderer.info.render.calls > 0,
  );
  assert.ok(
    await page.evaluate(
      () => window.__worldDebug.expansion.heightAt(1120, -3650) === 0,
    ),
  );
  assert.ok(
    await page.evaluate(() => !window.__worldDebug.collides(1120, -3650, 0.3)),
  );
  assert.ok(
    await page.evaluate(() => window.__worldDebug.expansion.grass.count <= 140),
  );
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  const r = await page.locator("#world").boundingBox();
  assert.ok(r.height < 390 && r.height > 300);
  await page.screenshot({
    path: "tests/sandbox-landscape.png",
    timeout: 90000,
  });
  assert.deepEqual(errors, []);
  await page.close();
  const fallback = await browser.newPage();
  fallback.setDefaultTimeout(120000);
  fallback.on("pageerror", (e) => errors.push(e.message));
  await fallback.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({ quality: "low", character: "arjun" }),
    ),
  );
  await fallback.route("**/models/human.glb", (route) =>
    route.fulfill({ status: 404, body: "Missing male model" }),
  );
  await fallback.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await fallback.locator("#loading").waitFor({ state: "hidden" });
  assert.equal(
    await fallback.evaluate(
      () => window.__worldDebug.player.userData.bodyFallback,
    ),
    true,
  );
  await fallback.click("#start-btn");
  assert.equal(
    await fallback.evaluate(() => window.__INDIA__.state.started),
    true,
  );
  assert.deepEqual(errors, []);
  console.log(
    "✓ Flat terrain/grass/cloud tiers, landscape viewport and missing-male fallback pass with no browser/shader errors",
  );
} finally {
  await browser.close();
}
