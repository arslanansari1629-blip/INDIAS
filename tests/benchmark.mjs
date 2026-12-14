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

const results = [];
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(180000);
  await page.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({
        quality: "low",
        autoResolution: false,
        frameTarget: 60,
      }),
    ),
  );
  await page.goto(process.env.TEST_URL || "http://localhost:5174");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  for (const quality of ["low", "medium"]) {
    await page.click('[data-view="settings"]');
    await page.locator("#quality").selectOption(quality);
    await page.click("#modal-close");
    await page.evaluate(() => {
      const w = window.__worldDebug;
      w.renderer.setPixelRatio(1);
      w.basePixelRatio = 1;
      w.resize();
      w.camera.position.set(-4, 4.6, -1126);
      w.camera.lookAt(-4, 1.3, -1146);
    });
    const result = await page.evaluate(async (quality) => {
      const w = window.__worldDebug;
      const wait = (n) =>
        new Promise((resolve) => {
          let count = 0;
          function tick() {
            if (++count >= n) resolve();
            else requestAnimationFrame(tick);
          }
          requestAnimationFrame(tick);
        });
      await wait(10);
      const cpu = { render: [], animate: [], frontier: [] },
        restore = [];
      for (const [obj, key, name] of [
        [w, "render", "render"],
        [w, "animate", "animate"],
        [w.frontier, "update", "frontier"],
      ]) {
        const old = obj[key];
        obj[key] = function (...args) {
          const start = performance.now();
          const value = old.apply(this, args);
          cpu[name].push(performance.now() - start);
          return value;
        };
        restore.push(() => (obj[key] = old));
      }
      const intervals = [];
      let previous = performance.now();
      await new Promise((resolve) => {
        function tick(now) {
          intervals.push(now - previous);
          previous = now;
          if (intervals.length >= 30) resolve();
          else requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
      });
      restore.forEach((f) => f());
      const median = (arr) =>
          [...arr].sort((a, b) => a - b)[Math.floor(arr.length / 2)],
        p95 = (arr) =>
          [...arr].sort((a, b) => a - b)[Math.floor((arr.length - 1) * 0.95)];
      let nodes = 0,
        meshes = 0;
      w.scene.traverse((o) => {
        nodes++;
        if (o.isMesh) meshes++;
      });
      return {
        quality,
        viewport: [innerWidth, innerHeight],
        buffer: w.renderer
          .getDrawingBufferSize(w.forwardVector)
          .toArray()
          .slice(0, 2),
        medianFrameMs: median(intervals),
        p95FrameMs: p95(intervals),
        medianRenderSubmitMs: median(cpu.render),
        medianWorldUpdateMs: median(cpu.animate),
        medianFrontierMs: median(cpu.frontier),
        drawCalls: w.renderer.info.render.calls,
        triangles: w.renderer.info.render.triangles,
        nodes,
        meshes,
        meshDetail: w.car.userData.meshDetail || null,
      };
    }, quality);
    results.push(result);
    console.log(JSON.stringify(result));
  }
  const output = {
    note: "Software Chromium/SwiftShader in this sandbox, 844x390 landscape, stationary Jaipur spawn, adaptive resolution disabled, pixel ratio forced to 1, 10 warmup RAFs + 30 sample RAFs. Not a physical phone FPS claim.",
    results,
  };
  if (process.env.BENCH_OUTPUT)
    fs.writeFileSync(
      process.env.BENCH_OUTPUT,
      JSON.stringify(output, null, 2) + "\n",
    );
} finally {
  await browser.close();
}
