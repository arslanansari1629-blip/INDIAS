import { createHash } from "node:crypto";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  createLocomotion,
  stepLocomotion,
  turnToward,
  FrameBudget,
} from "../src/gameplay.js";
import { SpatialGrid, geoIndex } from "../src/spatial.js";
import { loadCityDistrict } from "../src/city-data.js";
import {
  geoSurfaceAt,
  geoCollides,
  intersectsBuilding,
  segmentDistance,
} from "../src/geodata.js";
import fs from "node:fs";
test("character accelerates smoothly, limits diagonal speed and settles into idle", () => {
  const s = createLocomotion();
  stepLocomotion(s, { x: 1, z: 1 }, 1 / 60);
  assert.ok(Math.hypot(s.vx, s.vz) > 0 && Math.hypot(s.vx, s.vz) < 1);
  for (let i = 0; i < 180; i++) stepLocomotion(s, { x: 1, z: 1 }, 1 / 60);
  assert.ok(Math.abs(Math.hypot(s.vx, s.vz) - 3) < 0.001);
  for (let i = 0; i < 120; i++) stepLocomotion(s, {}, 1 / 60);
  assert.equal(s.vx, 0);
  assert.equal(s.vz, 0);
});
test("sprinting consumes stamina, exhausts without lockup, then recovers", () => {
  const s = createLocomotion();
  for (let i = 0; i < 300; i++)
    stepLocomotion(s, { z: -1, sprint: true }, 1 / 60);
  assert.ok(s.sprinting);
  assert.ok(s.stamina < 0.5);
  assert.ok(Math.hypot(s.vx, s.vz) > 5.9);
  for (let i = 0; i < 240; i++)
    stepLocomotion(s, { z: -1, sprint: true }, 1 / 60);
  assert.ok(s.stamina >= 0 && s.stamina < 0.2);
  for (let i = 0; i < 600; i++) stepLocomotion(s, {}, 1 / 60);
  assert.equal(s.stamina, 1);
  assert.equal(s.recovery, 0);
});
test("turning follows shortest arc across the ±pi seam", () => {
  const t = turnToward(Math.PI - 0.1, -Math.PI + 0.1, 10, 0.016);
  assert.ok(t > Math.PI - 0.1 && t < Math.PI + 0.1);
});
test("adaptive scale uses hysteresis, stays bounded, and ignores invalid/very long stalls", () => {
  const b = new FrameBudget();
  for (let i = 0; i < 800; i++) b.sample(0.04);
  assert.ok(b.scale <= 0.7 && b.scale >= 0.6);
  const reduced = b.scale;
  for (let i = 0; i < 80; i++) b.sample(0.0167);
  assert.equal(b.scale, reduced);
  for (let i = 0; i < 1500; i++) b.sample(0.008);
  assert.ok(b.scale > reduced && b.scale <= 1);
  const before = b.scale;
  for (const invalid of [NaN, -1, 0, 3, Infinity]) b.sample(invalid);
  assert.equal(b.scale, before);
  b.reset();
  assert.equal(b.scale, 1);
});
test("spatial grid handles negative cells and conservative radius overlap without duplicates", () => {
  const g = new SpatialGrid(10),
    a = { id: 1 },
    b = { id: 2 };
  g.add(a, -12, -12, 12, 12).add(b, 20, 20, 25, 25);
  assert.deepEqual(g.query(-1, -1), [a]);
  assert.equal(g.query(10, 10, 25).length, 2);
  assert.equal(g.query(100, 100).length, 0);
});
test("indexed Delhi surface/collision results match brute force across 625 probes", async () => {
  const d = await loadCityDistrict("delhi", {
    fetcher: async (url) => new Response(fs.readFileSync("public" + url)),
  });
  const grid = geoIndex(d);
  for (let x = -600; x <= 600; x += 50)
    for (let z = -600; z <= 600; z += 50) {
      const bruteCollision = d.buildings.some((b) =>
        intersectsBuilding(x, z, b, 0.4),
      );
      assert.equal(geoCollides(d, x, z, 0.4), bruteCollision);
      const onRoad = d.roads.some((road) =>
        road.points.some(
          (b, i) =>
            i && segmentDistance(x, z, road.points[i - 1], b) <= road.width / 2,
        ),
      );
      const water = d.waters.some((w) => intersectsBuilding(x, z, w));
      assert.equal(
        geoSurfaceAt(d, x, z),
        onRoad ? "road" : water ? "water" : "offroad",
      );
    }
  const count = grid.buildings.query(d.spawn.x, d.spawn.z, 1.35).length;
  assert.ok(count < d.buildings.length / 4);
  console.log(
    `Delhi spawn broad phase: ${count}/${d.buildings.length} building candidates (exact predicates retained).`,
  );
});
test("optimized hero car reduces triangle count while retaining wheel nodes and PBR materials", () => {
  const record = JSON.parse(fs.readFileSync("public/models/lod-manifest.json"));
  const bytes = fs.readFileSync(record.output);
  const gltf = JSON.parse(
    bytes.subarray(20, 20 + bytes.readUInt32LE(12)).toString(),
  );
  const triangles = gltf.meshes.reduce(
    (n, mesh) =>
      n +
      mesh.primitives.reduce(
        (m, p) =>
          m +
          (p.indices === undefined ? 0 : gltf.accessors[p.indices].count / 3),
        0,
      ),
    0,
  );
  assert.equal(triangles, record.triangles);
  assert.ok(triangles < record.sourceTriangles * 0.42);
  assert.equal(bytes.length, record.bytes);
  assert.equal(createHash("sha256").update(bytes).digest("hex"), record.sha256);
  assert.ok(bytes.length < 8 * 1024 * 1024);
  assert.equal(gltf.materials.length, 29);
  for (const wheel of [
    "WheelFrontL",
    "WheelFrontR",
    "WheelRearL",
    "WheelRearR",
  ])
    assert.ok(gltf.nodes.some((n) => n.name === wheel));
  assert.ok(gltf.images.length > 0);
});

test("adaptive resolution can recover on a display capped at 60 Hz", () => {
  const b = new FrameBudget();
  for (let i = 0; i < 800; i++) b.sample(0.04);
  assert.ok(b.scale < 1);
  for (let i = 0; i < 4200; i++) b.sample(1 / 60);
  assert.equal(b.scale, 1);
});

test("driving inputs ramp progressively and reverse steering without a discontinuity", async () => {
  const { stepDriving } = await import("../src/gameplay.js");
  const s = { throttle: 0, steering: 0 };
  stepDriving(s, 1, 1, 1 / 60);
  assert.ok(s.throttle > 0 && s.throttle < 0.2);
  assert.ok(s.steering > 0 && s.steering < 0.2);
  for (let i = 0; i < 120; i++) stepDriving(s, 1, 1, 1 / 60);
  const before = s.steering;
  stepDriving(s, -1, -1, 1 / 60);
  assert.ok(s.steering < before && s.steering > 0);
  for (let i = 0; i < 120; i++) stepDriving(s, 0, 0, 1 / 60);
  assert.equal(s.throttle, 0);
  assert.equal(s.steering, 0);
});
test("swept collision stops before a thin obstacle and waypoint detects crossings", async () => {
  const { sweepMove, reachedWaypoint } = await import("../src/gameplay.js");
  const block = (x, z, r) => Math.abs(z - 5) < 0.05 + r;
  const move = sweepMove(0, 0, 0, 10, 1, block);
  assert.ok(move.blocked && move.z < 4.05);
  assert.deepEqual(sweepMove(0, 0, 5, 0, 1, block), {
    x: 5,
    z: 0,
    blocked: false,
  });
  assert.ok(reachedWaypoint(0, 0, 0, 30, { x: 0, z: 15 }, 2));
  assert.equal(reachedWaypoint(8, 0, 8, 30, { x: 0, z: 15 }, 2), false);
});
test("mission records reject malformed saves, clamp checkpoint and normalize angle", async () => {
  const { validateMissionSave } = await import("../src/gameplay.js");
  const m = [{ id: "tour" }];
  for (const v of [
    null,
    {},
    { id: "wrong", x: 0, z: 0, heading: 0 },
    { id: "tour", x: Infinity, z: 0, heading: 0 },
    { id: "tour", x: 0, z: 30000, heading: 0 },
  ])
    assert.equal(validateMissionSave(v, m, 8), null);
  assert.equal(
    validateMissionSave(
      { id: "tour", x: 4, z: 24000, heading: 0, carZ: 23900 },
      m,
      8,
    ).carZ,
    23900,
  );
  const v = validateMissionSave(
    {
      id: "tour",
      x: 4,
      z: -3550,
      heading: Math.PI * 9,
      checkpoint: 99,
      inCar: false,
    },
    m,
    8,
  );
  assert.equal(v.checkpoint, 7);
  assert.equal(v.inCar, false);
  assert.ok(Math.abs(v.heading) <= Math.PI);
});
test("fictional profiles have independent permanent outfits and migrate legacy shirt saves", async () => {
  const { createProfile, residentIdentity } =
    await import("../src/characters.js");
  const p = createProfile({ outfit: "#123456" });
  assert.equal(p.wardrobes.aanya.shirt, "#123456");
  p.wardrobes.aanya.shirt = "#ffffff";
  assert.notEqual(p.wardrobes.meera.shirt, "#ffffff");
  const saved = createProfile({ character: "meera", wardrobes: p.wardrobes });
  assert.equal(saved.active, "meera");
  assert.equal(saved.wardrobes.aanya.shirt, "#ffffff");
  assert.equal(
    createProfile({
      character: "bad",
      wardrobes: { aanya: { shirt: "<script>" } },
    }).active,
    "aanya",
  );
  assert.deepEqual(
    residentIdentity("jaipur", 3),
    residentIdentity("jaipur", 3),
  );
  assert.notEqual(
    residentIdentity("jaipur", 3).id,
    residentIdentity("delhi", 3).id,
  );
});
