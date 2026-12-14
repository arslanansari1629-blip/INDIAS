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
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.addInitScript(
    () =>
      !localStorage.getItem("india-open-roads") &&
      localStorage.setItem(
        "india-open-roads",
        JSON.stringify({
          quality: "low",
          character: "veer",
          wallet: { coins: 5000, owned: [], claims: [] },
          frameTarget: 60,
        }),
      ),
  );
  await page.goto(url);
  await page.locator("#loading").waitFor({ state: "hidden", timeout: 120000 });
  await page.click("#start-btn");
  const snapshot = () => page.evaluate(() => window.__INDIA__.state);
  assert.equal((await snapshot()).worldLength, 50000);
  assert.ok((await snapshot()).frontier.originalHuman);
  assert.equal(
    await page.evaluate(
      () => window.__worldDebug.expansion.mountains.children.length,
    ),
    0,
  );
  await page.keyboard.press("p");
  await page.click('[data-service="airport"]');
  assert.ok((await snapshot()).position[2] > 7000);
  await page.click('[data-view="garage"]');
  for (let i = 1; i <= 12; i++) {
    await page.click(`[data-vehicle="plane-${i}"]`);
    assert.equal((await snapshot()).vehicle, `plane-${i}`);
    assert.ok(
      await page.evaluate(() => window.__worldDebug.car.userData.aircraft),
    );
  }
  await page.click('[data-vehicle="plane-1"]');
  await page.click("#modal-close");
  await page.screenshot({ path: "tests/frontier-aircraft.png" });
  await page.keyboard.down("q");
  await page.waitForTimeout(700);
  assert.equal((await snapshot()).position[1], 0);
  await page.keyboard.down("w");
  await page.waitForFunction(
    () => window.__INDIA__.state.position[1] > 8,
    {},
    { timeout: 120000 },
  );
  await page.keyboard.up("q");
  await page.keyboard.up("w");
  const airborne = await snapshot();
  assert.ok(airborne.speed >= 30);
  await page.keyboard.press("f");
  assert.ok((await snapshot()).inCar);
  await page.keyboard.press("p");
  await page.click('[data-service="hospital"]');
  assert.equal((await snapshot()).modal, "phone");
  await page.click("#modal-close");
  // Position-only fixture for landing; controls continue to run real simulation.
  await page.evaluate(() => (window.__worldDebug.car.position.y = 1));
  await page.keyboard.down("z");
  await page.keyboard.down(" ");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.speed < 0.2 &&
      window.__INDIA__.state.position[1] === 0,
    {},
    { timeout: 90000 },
  );
  await page.keyboard.up("z");
  await page.keyboard.up(" ");
  console.log(
    "✓ Twelve aircraft board from airport; takeoff needs speed, flight and airborne exit/travel guards work",
  );
  await page.keyboard.press("p");
  await page.click('[data-service="dock"]');
  await page.click('[data-view="garage"]');
  await page.click('[data-vehicle="boat"]');
  await page.click("#modal-close");
  const boatStart = (await snapshot()).position[2];
  await page.keyboard.down("w");
  await page.waitForFunction(
    (z) => window.__INDIA__.state.position[2] < z - 3,
    boatStart,
    { timeout: 60000 },
  );
  await page.keyboard.up("w");
  await page.keyboard.down(" ");
  await page.waitForFunction(() => window.__INDIA__.state.speed < 0.1);
  await page.keyboard.up(" ");
  await page.evaluate(() => (window.__worldDebug.car.position.x = 612));
  await page.keyboard.down("a");
  await page.keyboard.down("w");
  await page.waitForTimeout(1500);
  await page.keyboard.up("a");
  await page.keyboard.up("w");
  assert.ok((await snapshot()).position[0] >= 611.4);
  await page.keyboard.down(" ");
  await page.waitForFunction(() => window.__INDIA__.state.speed < 0.1);
  await page.keyboard.up(" ");
  await page.evaluate(() => window.__worldDebug.car.position.set(650, 0, 4200));
  await page.keyboard.press("f");
  assert.equal((await snapshot()).inCar, false);
  assert.equal((await snapshot()).position[0], 600);
  console.log(
    "✓ Boat moves on shader water, cannot drive onto banks, exits safely at the club dock",
  );
  await page.keyboard.press("p");
  await page.click('[data-service="hospital"]');
  await page.screenshot({ path: "tests/frontier-hospital.png" });
  await page.keyboard.press("e");
  assert.match(
    await page.locator("#toast").textContent(),
    /treatment complete/,
  );
  assert.ok(
    await page.evaluate(
      () => window.__worldDebug.frontier.heightAt(360, 500) > 0,
    ),
  );
  await page.click('[data-view="settings"]');
  assert.equal(await page.locator("#character-select").inputValue(), "veer");
  await page.locator("#quality").selectOption("medium");
  await page.click("#modal-close");
  await page.waitForTimeout(1500);
  assert.ok((await snapshot()).frontier.oakTrees > 0);
  assert.ok((await snapshot()).frontier.oakTrees <= 32);
  console.log(
    "✓ Original character, oak instancing, solid hospital and free treatment work",
  );
  await page.evaluate(() => {
    const w = window.__worldDebug,
      s = w.shops.find((s) => s.id === "jaipur-equipment");
    w.player.position.set(s.entranceX, 0, s.z);
    w.updateStreaming(w.player.position, true);
  });
  await page.keyboard.press("e");
  await page.click('[data-view="equipment"]');
  assert.equal(await page.locator(".equipment-card").count(), 20);
  await page.click('[data-equipment-page="4"]');
  await page.click('[data-buy="stun-100"]');
  assert.ok((await snapshot()).owned.includes("stun-100"));
  assert.equal((await snapshot()).frontier.selectedEquipment, "stun-100");
  assert.ok(
    await page.evaluate(
      () =>
        window.__worldDebug.player.getObjectByName("Original sci-fi stun prop")
          ?.userData.equipment === "stun-100",
    ),
  );
  await page.click("#modal-close");
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("low");
  await page.click("#modal-close");
  // Trigger a real successful hit rather than mutating pursuit state.
  await page.evaluate(() => {
    const w = window.__worldDebug;
    w.player.position.set(-4, 0, -1140);
    w.player.rotation.y = 0;
    w.updateStreaming(w.player.position, true);
    const actor = w.pedestrians[0];
    actor.mesh.position.set(-4, 0, -1142);
    actor.mesh.visible = true;
    actor.direction = 0;
    actor.mesh.userData.stunRemaining = 0;
    // Teleporting the fixture can leave the 350 ms actor budget on the old area.
    // Wait for actual simulation visibility before issuing the real attack input.
    w.actorBudgetClock = 1;
  });
  await page.waitForFunction(() => {
    const w = window.__worldDebug,
      actor = w.pedestrians[0];
    return (
      actor.mesh.visible &&
      w.activePedestrians.has(actor.mesh) &&
      actor.mesh.position.distanceTo(w.player.position) < 3
    );
  });
  await page.keyboard.press("k");
  await page.waitForFunction(
    () => window.__INDIA__.state.frontier.wanted > 0,
    {},
    { timeout: 15000 },
  );
  await page.keyboard.press("p");
  await page.click('[data-service="airport"]');
  assert.equal((await snapshot()).modal, "phone");
  await page.click("#modal-close");
  const coins = (await snapshot()).coins;
  await page.evaluate(() => {
    const w = window.__worldDebug;
    for (const p of w.frontier.police) {
      p.active = true;
      p.mesh.position.copy(w.player.position);
    }
  });
  await page
    .waitForFunction(
      () => window.__INDIA__.state.frontier.wanted === 0,
      {},
      { timeout: 180000 },
    )
    .catch(async (e) => {
      console.log(await snapshot());
      console.log(
        await page.evaluate(() => window.__worldDebug.frontier.pursuit),
      );
      throw e;
    });
  assert.ok((await snapshot()).coins <= coins);
  console.log(
    "✓ Catalogue paging/purchase/equipping, pursuit trigger, travel guard and patrol capture work",
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("high");
  await page.click("#modal-close");
  await page.waitForTimeout(1500);
  assert.equal(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
    false,
  );
  await page.screenshot({ path: "tests/frontier-mobile.png" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  assert.equal((await snapshot()).frontier.selectedEquipment, "stun-100");
  assert.ok((await snapshot()).frontier.originalHuman);
  await page.click("#start-btn");
  await page.keyboard.press("p");
  await page.locator("#phone-scale").selectOption("local");
  assert.equal(await page.locator("#phone-scale").inputValue(), "local");
  console.log(
    "✓ Original character and selected equipment survive reload; local follow-player phone scale responds",
  );
  assert.deepEqual(errors, []);
  console.log(
    "✓ Landscape bounds and water/oak/PBR shaders compile across all tiers without runtime errors",
  );
} finally {
  await browser.close();
}
