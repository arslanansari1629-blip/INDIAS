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
    viewport: { width: 1100, height: 800 },
  });
  page.setDefaultTimeout(150000);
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
        JSON.stringify({ quality: "low" }),
      );
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5174", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.click('[data-view="settings"]');
  await page.locator("#character-select").selectOption("meera");
  async function color(id, value) {
    await page.locator(id).evaluate((el, value) => {
      el.value = value;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
  }
  await color("#outfit-color", "#336699");
  await color("#trouser-color", "#283858");
  await color("#scarf-color", "#e1bb77");
  await page.locator("#character-select").selectOption("tara");
  assert.notEqual(await page.locator("#outfit-color").inputValue(), "#336699");
  await page.locator("#character-select").selectOption("meera");
  assert.equal(await page.locator("#outfit-color").inputValue(), "#336699");
  await page.locator("#quality").selectOption("medium");
  await page.click("#modal-close");
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  const wardrobe = await page.evaluate(() => {
    const colors = {};
    window.__worldDebug.player.traverse((o) => {
      if (["T-shirt", "short"].includes(o.material?.name))
        colors[o.material.name] = o.material.color.getHexString();
    });
    return {
      ...colors,
      scarf: window.__worldDebug.nature.clothMesh.material.color.getHexString(),
    };
  });
  assert.equal(wardrobe["T-shirt"], "336699");
  assert.equal(wardrobe.short, "283858");
  assert.equal(wardrobe.scarf, "e1bb77");
  await page.screenshot({
    path: "tests/character-wardrobe.png",
    timeout: 90000,
  });
  const residents = await page.evaluate(() =>
    window.__worldDebug.pedestrians.map((p) => p.mesh.userData.identity),
  );
  assert.ok(residents.every((r) => r.id && r.name && r.shirt));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  const identity = await page.evaluate(() => window.__INDIA__.state.character);
  assert.equal(identity.id, "meera");
  assert.equal(identity.wardrobe.shirt, "#336699");
  assert.equal(identity.wardrobe.trousers, "#283858");
  assert.equal(identity.wardrobe.scarf, "#e1bb77");
  assert.deepEqual(
    await page.evaluate(() =>
      window.__worldDebug.pedestrians.map((p) => p.mesh.userData.identity),
    ),
    residents,
  );
  console.log(
    "✓ Three fictional identities have independent saved wardrobes; actual shirt/short/scarf colours and resident names persist",
  );
  await page.click("#start-btn");
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="expedition"]');
  await page.evaluate(() =>
    window.__worldDebug.car.position.copy(window.__worldDebug.marker.position),
  );
  await page.waitForFunction(
    () => window.__INDIA__.state.expeditionCheckpoint === 1,
  );
  const checkpoint = await page.evaluate(
    () => JSON.parse(localStorage.getItem("india-open-roads")).missionSave,
  );
  assert.equal(checkpoint.id, "expedition");
  assert.equal(checkpoint.checkpoint, 1);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click('[data-view="missions"]');
  assert.match(
    await page
      .locator('.mission-card [data-mission="expedition"]')
      .textContent(),
    /RESUME/,
  );
  await page.click('.mission-card [data-mission="expedition"]');
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.expeditionCheckpoint),
    1,
  );
  assert.equal(
    await page.evaluate(() => window.__INDIA__.state.mission),
    "expedition",
  );
  assert.ok(
    Math.abs(
      (await page.evaluate(() => window.__INDIA__.state.position))[2] -
        checkpoint.z,
    ) < 2,
  );
  await page.click("#cancel-mission");
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("india-open-roads")).missionSave,
    ),
    null,
  );
  console.log(
    "✓ Active expedition checkpoint/position survives reload, resumes explicitly and clears on abandon",
  );
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="chai"]');
  await page.keyboard.press("f");
  await page.waitForFunction(() => !window.__INDIA__.state.inCar);
  const parked = await page.evaluate(() =>
    window.__worldDebug.car.position.toArray(),
  );
  await page.click('[data-view="settings"]');
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="chai"]');
  assert.equal(await page.evaluate(() => window.__INDIA__.state.inCar), false);
  const restored = await page.evaluate(() => ({
    car: window.__worldDebug.car.position.toArray(),
    separation: window.__worldDebug.car.position.distanceTo(
      window.__worldDebug.player.position,
    ),
  }));
  assert.ok(
    Math.abs(restored.car[0] - parked[0]) < 0.01 &&
      Math.abs(restored.car[2] - parked[2]) < 0.01,
  );
  assert.ok(restored.separation >= 2);
  await page.evaluate(() =>
    window.__worldDebug.player.position.copy(
      window.__worldDebug.marker.position,
    ),
  );
  await page.waitForFunction(() =>
    window.__INDIA__.state.completed.includes("chai"),
  );
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("india-open-roads")).missionSave,
    ),
    null,
  );
  await page.click('[data-view="missions"]');
  await page.click('.mission-card [data-mission="chai"]');
  await page.evaluate(() =>
    window.__worldDebug.player.position.copy(
      window.__worldDebug.marker.position,
    ),
  );
  await page.waitForFunction(() =>
    document.querySelector("#toast").textContent.includes("XP already earned"),
  );
  assert.equal(
    (await page.evaluate(() => window.__INDIA__.state.completed)).filter(
      (id) => id === "chai",
    ).length,
    1,
  );
  console.log(
    "✓ On-foot resume preserves the parked car; completion clears saves and replay does not duplicate XP",
  );
  await page.click('[data-view="map"]');
  await page.click('.region-row[data-travel="jaipur"]');
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      window.__INDIA__.state.driving.throttle > 0.8 &&
      window.__INDIA__.state.speed > 1,
  );
  await page.keyboard.up("w");
  await page.waitForFunction(
    () => window.__INDIA__.state.driving.throttle === 0,
  );
  await page.click('[data-view="settings"]');
  await page.locator("#quality").selectOption("high");
  await page.click("#modal-close");
  await page.waitForFunction(() => window.__INDIA__.state.drawCalls > 0);
  assert.deepEqual(errors, []);
  console.log(
    "✓ Smoothed drive inputs release cleanly; macro surfaces and woven clothing compile across quality tiers without browser/shader errors",
  );
} finally {
  await browser.close();
}
