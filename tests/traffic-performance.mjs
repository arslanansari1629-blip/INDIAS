import { REGIONS } from "../src/world.js";
import { buildRoadGraph } from "../src/road-graph.js";
import { LivingTraffic, trafficBudget } from "../src/living-traffic.js";
import { performance } from "node:perf_hooks";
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

const report = {
  environment:
    "Sandbox Chromium / software WebGL; not a physical phone benchmark",
  scenarios: [],
};
const quantile = (a, q) =>
  [...a].sort((a, b) => a - b)[
    Math.min(a.length - 1, Math.floor(a.length * q))
  ];
const graph = buildRoadGraph(REGIONS);
for (const [quality, mobile] of [
  ["low", true],
  ["high", true],
  ["high", false],
]) {
  const core = new LivingTraffic(graph),
    budget = trafficBudget(quality, mobile),
    samples = [];
  let max = 0;
  for (let i = 0; i < 1500; i++) {
    const start = performance.now();
    core.update(0.05, i * 0.05, { x: 0, z: -1200, y: 0 }, budget);
    const cost = performance.now() - start;
    if (i > 200) samples.push(cost);
    max = Math.max(max, core.active.length);
    assert.ok(core.active.length <= budget.cap);
  }
  report.scenarios.push({
    quality,
    mobile,
    cap: budget.cap,
    peakActive: max,
    cpuP50Ms: quantile(samples, 0.5),
    cpuP95Ms: quantile(samples, 0.95),
  });
}
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(120000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() =>
    localStorage.setItem(
      "india-open-roads",
      JSON.stringify({
        quality: "low",
        autoResolution: false,
        character: "veer",
      }),
    ),
  );
  await page.goto(process.env.TEST_URL || "http://localhost:5175");
  await page.locator("#loading").waitFor({ state: "hidden" });
  await page.click("#start-btn");
  await page.waitForFunction(
    () => window.__worldDebug.livingTraffic.core.active.length >= 3,
  );
  await page.keyboard.press("Escape");
  const measured = await page.evaluate(async () => {
    const w = window.__worldDebug,
      p = w.car.position;
    let time = 200;
    const sample = (a, q) =>
      [...a].sort((a, b) => a - b)[Math.floor(a.length * q)];
    const costs = [];
    w.frontier.pursuit.level = 3;
    w.frontier.pursuit.timer = 25;
    for (let i = 0; i < 300; i++) {
      const start = performance.now();
      time += 0.05;
      w.livingTraffic.update(0.05, time, p, w);
      w.frontier.update(0.05, time, p, w, {
        speed: 20,
        heading: 0,
        wind: true,
        vegetation: true,
      });
      if (i > 50) costs.push(performance.now() - start);
    }
    w.render();
    const stress = {
      drawCalls: w.renderer.info.render.calls,
      triangles: w.renderer.info.render.triangles,
      active: w.livingTraffic.core.active.length,
      patrols: w.frontier.police.filter((a) => a.active).length,
      blocks: Number(w.frontier.roadblock.visible),
    };
    const frames = [];
    for (let i = 0; i < 12; i++) {
      const start = performance.now();
      await new Promise(requestAnimationFrame);
      frames.push(performance.now() - start);
    }
    return {
      trafficAndFrontierCpuP50Ms: sample(costs, 0.5),
      trafficAndFrontierCpuP95Ms: sample(costs, 0.95),
      rafP50Ms: sample(frames, 0.5),
      rafP95Ms: sample(frames, 0.95),
      ...stress,
    };
  });
  assert.ok(measured.active <= 4);
  assert.ok(measured.patrols <= 1 && measured.patrols > 0);
  assert.ok(measured.drawCalls < 200, JSON.stringify(measured));
  assert.ok(measured.triangles < 160000, JSON.stringify(measured));
  assert.ok(Number.isFinite(measured.trafficAndFrontierCpuP95Ms));
  assert.deepEqual(errors, []);
  report.lowEndPursuit = measured;
  fs.mkdirSync(".cache", { recursive: true });
  fs.writeFileSync(
    ".cache/traffic-report014.json",
    JSON.stringify(report, null, 2),
  );
  console.log(JSON.stringify(report, null, 2));
  console.log(
    "✓ Low-end traffic + heat-3 pursuit respects pools, patrol and rendering budgets",
  );
} finally {
  await browser.close();
}
