import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { createHash } from "node:crypto";
import { sampleWind, ClothStrip } from "../src/environment.js";
import { joystickAxes, bindTouch } from "../src/touch.js";

test("wind is deterministic, spatially smooth, stronger in rain and zero when disabled", () => {
  const a = sampleWind(12, 40, -1200),
    b = sampleWind(12, 40, -1200);
  assert.deepEqual(a, b);
  assert.ok(Math.abs(a.speed - sampleWind(12.01, 40.01, -1200).speed) < 0.02);
  assert.ok(sampleWind(12, 40, -1200, 1, true).speed > a.speed);
  assert.equal(sampleWind(12, 40, -1200, 0, true).speed, 0);
  for (let t = 0; t < 100; t += 0.1) {
    const w = sampleWind(t, 20, 30, 1, true);
    assert.ok(w.speed >= 0 && w.speed <= 7.1);
  }
});
test("cloth pins stay fixed, responds to wind and long frame stalls cannot explode", () => {
  const cloth = new ClothStrip(),
    initial = structuredClone(cloth.points);
  assert.equal(cloth.points.length, 45);
  for (let i = 0; i < 2400; i++)
    cloth.step(
      i % 40 === 0 ? 5 : 1 / 60,
      sampleWind(i / 60, 0, 0, 1, true),
      i / 60,
      6,
      4,
    );
  for (let i = 0; i < 5; i++) assert.deepEqual(cloth.points[i], initial[i]);
  for (const p of cloth.points) {
    assert.ok(Number.isFinite(p.x + p.y + p.z));
    assert.ok(
      Math.abs(p.x) <= 0.65 &&
        p.y >= 0.4 &&
        p.y <= 1.55 &&
        p.z >= 0.16 &&
        p.z <= 0.85,
    );
  }
  assert.ok(cloth.points.some((p, i) => Math.abs(p.z - initial[i].z) > 0.02));
  for (const c of cloth.constraints) {
    const a = cloth.points[c.a],
      b = cloth.points[c.b];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < c.length * 1.5);
  }
});
test("analog stick has radial deadzone, partial motion and unit-length diagonals", () => {
  assert.deepEqual(joystickAxes(2, 2), { x: 0, z: 0 });
  const small = joystickAxes(16, -16);
  assert.ok(small.x > 0 && small.z < 0 && Math.hypot(small.x, small.z) < 0.6);
  assert.ok(
    Math.abs(Math.hypot(...Object.values(joystickAxes(300, 300))) - 1) < 1e-10,
  );
  assert.deepEqual(joystickAxes(0, 0), { x: 0, z: 0 });
});
class Target extends EventTarget {
  constructor(key) {
    super();
    this.dataset = { key };
    this.style = {};
  }
  setPointerCapture() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, width: 120, height: 120 };
  }
  fire(type, id, x = 60, y = 60) {
    const e = new Event(type, { cancelable: true });
    Object.assign(e, { pointerId: id, clientX: x, clientY: y });
    this.dispatchEvent(e);
  }
}
test("independent touch pointers release safely on cancellation, lost capture and menu reset", () => {
  const stick = new Target(),
    knob = new Target(),
    canvas = new Target(),
    run = new Target("shift"),
    action = new Target("f");
  let allowed = true,
    looks = 0,
    actions = 0;
  const touch = bindTouch({
    stick,
    knob,
    canvas,
    buttons: [run, action],
    allowed: () => allowed,
    onLook: () => looks++,
    onAction: () => actions++,
  });
  stick.fire("pointerdown", 1, 90, 30);
  assert.ok(touch.state.x > 0);
  stick.fire("pointerdown", 2, 0, 0);
  stick.fire("pointerup", 2);
  assert.ok(touch.state.x > 0);
  canvas.fire("pointerdown", 3);
  canvas.fire("pointermove", 4, 90, 30);
  assert.equal(looks, 0);
  canvas.fire("pointermove", 3, 90, 30);
  assert.equal(looks, 1);
  run.fire("pointerdown", 5);
  run.fire("pointerdown", 6);
  run.fire("pointerup", 5);
  assert.ok(touch.has("shift"));
  run.fire("lostpointercapture", 6);
  assert.ok(!touch.has("shift"));
  action.fire("pointerdown", 7);
  assert.equal(actions, 1);
  stick.fire("pointercancel", 1);
  assert.equal(touch.state.x, 0);
  stick.fire("pointerdown", 8, 90, 30);
  run.fire("pointerdown", 9);
  touch.reset();
  assert.equal(touch.state.z, 0);
  assert.ok(!touch.has("shift"));
  allowed = false;
  stick.fire("pointerdown", 10, 90, 30);
  action.fire("pointerdown", 11);
  assert.equal(touch.state.x, 0);
  assert.equal(actions, 1);
});
test("licensed tree derivative matches provenance and retains 3 PBR alpha-masked variants", () => {
  const manifest = JSON.parse(fs.readFileSync("public/nature/manifest.json")),
    b = fs.readFileSync(`public${manifest.path}`);
  assert.equal(b.length, manifest.bytes);
  assert.equal(createHash("sha256").update(b).digest("hex"), manifest.sha256);
  assert.ok(b.length < 3 * 1024 * 1024);
  const g = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  let triangles = 0;
  for (const mesh of g.meshes)
    for (const p of mesh.primitives)
      triangles += g.accessors[p.indices].count / 3;
  assert.equal(triangles, manifest.triangles);
  assert.ok(triangles < manifest.sourceTriangles * 0.09);
  assert.equal(g.scenes[0].nodes.length, 3);
  assert.ok(
    g.materials.some(
      (m) => m.alphaMode === "MASK" && m.pbrMetallicRoughness.baseColorTexture,
    ),
  );
  assert.ok(
    g.materials.every(
      (m) => m.pbrMetallicRoughness.metallicRoughnessTexture && m.normalTexture,
    ),
  );
  assert.equal(manifest.license, "CC0-1.0");
  assert.equal(
    JSON.parse(fs.readFileSync("public/nature/sources.json")).length,
    8,
  );
});

test("authored groves use bounded instanced fallback pools and stable solid trunks", async () => {
  const THREE = await import("three");
  const { NatureSystem } = await import("../src/nature.js");
  const nature = new NatureSystem(new THREE.Scene());
  nature.plantGroves();
  nature.status = "fallback";
  nature.update(0.31, 1, new THREE.Vector3(-30, 0, -1164));
  assert.equal(nature.stats.importedTrees, 0);
  assert.ok(nature.stats.proceduralTrees > 0);
  assert.equal(nature.fallbacks[0].count, nature.stats.proceduralTrees);
  assert.ok(nature.slots.length <= 108);
  const p = nature.slots[0].position;
  assert.ok(nature.collides(p.x, p.z, 0.3));
  assert.equal(nature.collides(0, -1200, 0.3), false);
  nature.enabled = false;
  nature.update(0.31, 2, new THREE.Vector3(-30, 0, -1164));
  assert.equal(nature.group.visible, true);
  assert.ok(nature.fallbacks[0].count > 0);
  nature.update(0.31, 3, new THREE.Vector3(-30, 0, -1164), { customMap: true });
  assert.equal(nature.group.visible, false);
  assert.equal(nature.fallbacks[0].count, 0);
});
