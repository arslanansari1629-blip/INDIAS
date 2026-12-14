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
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /Shader|WebGLProgram/.test(m.text()))
      errors.push(m.text());
  });
  await page.goto(process.env.TEST_URL || "http://localhost:5175");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.locator("#lobby-character").selectOption("veer");
  await page.locator("#lobby-pose-select").selectOption("wave");
  await page.waitForFunction(() => window.__lobbyDebug.pose === "wave");
  await page.screenshot({ path: "tests/studio-landscape.png" });
  const stage = await page.evaluate(() => {
    const l = window.__lobbyDebug;
    let stageTriangles = 0,
      meshes = 0;
    l.stage.traverse((o) => {
      if (o.isMesh) {
        meshes++;
        stageTriangles +=
          (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
      }
    });
    return { stageTriangles, meshes, detail: l.character.userData.studioOnly };
  });
  assert.ok(stage.detail && stage.meshes < 10 && stage.stageTriangles < 50000);
  for (const id of ["veer", "aanya", "arjun"]) {
    await page.locator("#lobby-character").selectOption(id);
    for (const pose of ["idle", "hero", "wave", "salute", "think", "emote"]) {
      await page.locator("#lobby-pose-select").selectOption(pose);
      await page.waitForFunction(
        (pose) => window.__lobbyDebug.pose === pose,
        pose,
      );
      assert.ok(
        await page.evaluate(() => {
          const l = window.__lobbyDebug;
          l.render(0.03, 4);
          return l.rig.arms.every(
            (a) => a && a.quaternion.toArray().every(Number.isFinite),
          );
        }),
        id +
          " / " +
          pose +
          " " +
          JSON.stringify(
            await page.evaluate(() => {
              const names = [];
              window.__lobbyDebug.character.traverse((o) => {
                if (o.isBone) names.push(o.name);
              });
              return names;
            }),
          ),
      );
    }
  }
  await page.locator("#lobby-character").selectOption("veer");
  await page.locator("#lobby-pose-select").selectOption("hero");
  console.log(
    "✓ Detailed studio geometry is bounded; all six gestures work on original, female and male rigs",
  );
  const zone = page.locator("#lobby-orbit-zone"),
    box = await zone.boundingBox();
  const x = Math.round(box.x + box.width * 0.5),
    y = Math.round(box.y + box.height * 0.55);
  const client = await page.context().newCDPSession(page);
  const before = await page.evaluate(() => window.__lobbyDebug.angle);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: x - 50, y, id: 1 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + 40, y: y + 20, id: 1 }],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  assert.ok(
    Math.abs((await page.evaluate(() => window.__lobbyDebug.angle)) - before) >
      0.4,
  );
  assert.equal(
    await page.evaluate(() => window.__lobbyDebug.orbit.pointerCount),
    0,
  );
  await page.click("#lobby-reset");
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: x - 40, y, id: 1 },
      { x: x + 40, y, id: 2 },
    ],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { x: x - 80, y, id: 1 },
      { x: x + 80, y, id: 2 },
    ],
  });
  assert.ok(await page.evaluate(() => window.__lobbyDebug.zoom < 0.95));
  await client.send("Input.dispatchTouchEvent", {
    type: "touchCancel",
    touchPoints: [],
  });
  assert.equal(
    await page.evaluate(() => window.__lobbyDebug.orbit.pointerCount),
    0,
  );
  await page.click("#lobby-reset");
  await zone.focus();
  await page.keyboard.press("ArrowRight");
  assert.ok(await page.evaluate(() => window.__lobbyDebug.angle > 0.3));
  await page.locator("#lobby-light").selectOption("noir");
  assert.equal(await page.evaluate(() => window.__lobbyDebug.theme), "noir");
  console.log(
    "✓ Native touch rotation, pinch zoom, cancellation, reset, keyboard alternatives and lighting themes",
  );
  for (const view of [
    { width: 844, height: 390 },
    { width: 667, height: 375 },
    { width: 390, height: 844 },
  ]) {
    await page.setViewportSize(view);
    for (const selector of [
      "#start-btn",
      "#lobby-pose-select",
      "#lobby-turn-left",
      "#lobby-light",
    ]) {
      const b = await page.locator(selector).boundingBox();
      assert.ok(
        b &&
          b.x >= 0 &&
          b.y >= 0 &&
          b.x + b.width <= view.width + 1 &&
          b.y + b.height <= view.height + 1,
        selector + " " + JSON.stringify(b),
      );
    }
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    );
  }
  await page.screenshot({ path: "tests/studio-portrait.png" });
  await page.click("#start-btn");
  const position = await page.evaluate(() => window.__INDIA__.state.position);
  await page.click('[data-view="lobby"]');
  await page.locator("#lobby-pose-select").selectOption("wave");
  await page.waitForTimeout(250);
  assert.deepEqual(
    await page.evaluate(() => window.__INDIA__.state.position),
    position,
  );
  assert.equal(
    await page.evaluate(() => window.__lobbyDebug.orbit.pointerCount),
    0,
  );
  await page.click("#start-btn");
  assert.equal(await page.evaluate(() => window.__INDIA__.state.lobby), false);
  assert.deepEqual(errors, []);
  console.log(
    "✓ Landscape + portrait controls fit; returning to lobby isolates input and preserves position; no shader/runtime errors",
  );
} finally {
  await browser.close();
}
