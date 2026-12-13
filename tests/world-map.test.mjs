import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {
  WORLD_BOUNDS,
  inWorldBounds,
  routeKilometres,
  surfaceAt,
  nearestRegion,
} from "../src/world-map.js";
const regions = [-3550, -2400, -1200, 0, 1200, 2400, 3550].map((z, i) => ({
  id: i,
  z,
}));
test("metric world is exactly 50 km long and 3 km wide", () => {
  assert.equal(WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ, 50000);
  assert.equal(WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX, 3000);
  assert.equal((WORLD_BOUNDS.length * WORLD_BOUNDS.width) / 1e6, 150);
  assert.equal(routeKilometres(-25000), 0);
  assert.equal(routeKilometres(25000), 50);
  assert.equal(routeKilometres(-1200), 23.8);
  assert.equal(routeKilometres(29000), 50);
});
test("the main road and coastal route have no surface gaps over 50 km", () => {
  for (let z = -25000; z <= 25000; z += 2) {
    assert.equal(surfaceAt(-4, z, regions), "road");
    assert.equal(surfaceAt(-720, z, regions), "road");
  }
});
test("river crossings, off-road surfaces and world boundaries agree", () => {
  assert.equal(surfaceAt(650, 0, regions), "road");
  assert.equal(surfaceAt(650, 100, regions), "water");
  assert.equal(surfaceAt(350, 350, regions), "offroad");
  assert.ok(inWorldBounds(0, 24998, 1.35));
  assert.ok(!inWorldBounds(0, 25000, 1.35));
  assert.ok(!inWorldBounds(1501, 0));
});
test("nearest-region names change at actual continuous-route midpoints", () => {
  assert.equal(nearestRegion(regions, -3000).z, -3550);
  assert.equal(nearestRegion(regions, -2900).z, -2400);
  assert.equal(nearestRegion(regions, 700).z, 1200);
});
for (const model of JSON.parse(
  fs.readFileSync("public/models/manifest.json", "utf8"),
)) {
  test(`${model.id} is a bundled, checksum-verified glTF below 25 MiB`, () => {
    const bytes = fs.readFileSync(model.output);
    assert.equal(bytes.subarray(0, 4).toString(), "glTF");
    assert.equal(bytes.length, model.bytes);
    assert.ok(bytes.length < 25 * 1024 * 1024);
    assert.equal(
      crypto.createHash("sha256").update(bytes).digest("hex"),
      model.sha256,
    );
    const json = JSON.parse(
      bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
    );
    if (model.id === "human") {
      assert.ok(json.skins.length);
      assert.ok(json.animations.length);
      assert.ok(json.images.length);
    }
    if (model.id === "concept-car") {
      assert.ok(json.materials.length > 10);
      assert.ok(json.nodes.some((n) => n.name === "WheelFrontL"));
      assert.ok(json.images.length);
    }
  });
}
test("attribution and license texts are included in deployed public files", () => {
  const credits = fs.readFileSync("public/ASSET_CREDITS.md", "utf8");
  assert.match(credits, /Eric Chadwick/);
  assert.match(credits, /Cesium/);
  assert.match(credits, /CC BY 4.0/);
  for (const name of [
    "CC-BY-4.0.txt",
    "LicenseRef-LegalMark-Cesium.txt",
    "LicenseRef-LegalMark-Khronos.txt",
  ])
    assert.ok(fs.statSync(`public/licenses/${name}`).size > 100);
});
