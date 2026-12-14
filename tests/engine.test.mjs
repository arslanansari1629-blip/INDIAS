import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import * as THREE from "three";
import {
  batchRigidModel,
  createTownProxy,
  WorkloadGovernor,
  FrameTelemetry,
} from "../src/engine.js";

test("rigid material batching cuts draw objects without losing pivot transforms or disposing source buffers", () => {
  const root = new THREE.Group(),
    wheel = new THREE.Group(),
    material = new THREE.MeshStandardMaterial();
  root.rotation.y = 0.7;
  wheel.position.set(2, 1, 0);
  root.add(wheel);
  const source = new THREE.BoxGeometry();
  let disposed = 0;
  source.addEventListener("dispose", () => disposed++);
  for (let i = 0; i < 10; i++) {
    const m = new THREE.Mesh(source, material);
    m.position.set(i / 10, 0, 0);
    (i < 5 ? root : wheel).add(m);
  }
  root.updateMatrixWorld(true);
  const before = new THREE.Box3().setFromObject(root);
  batchRigidModel(root, [wheel]);
  root.updateMatrixWorld(true);
  const after = new THREE.Box3().setFromObject(root);
  assert.ok(before.min.distanceTo(after.min) < 1e-6);
  assert.ok(before.max.distanceTo(after.max) < 1e-6);
  let count = 0;
  root.traverse((o) => {
    if (o.isMesh) {
      count++;
      assert.equal(o.userData.sharedAsset, false);
    }
  });
  assert.equal(count, 2);
  assert.equal(disposed, 0);
  wheel.rotation.x = 0.5;
  root.updateMatrixWorld(true);
  assert.notDeepEqual(
    new THREE.Box3().setFromObject(root).max.toArray(),
    after.max.toArray(),
  );
});
test("town proxy has three draws and retains every building footprint/height in world coordinates", () => {
  const buildings = [
    { x: 30, z: -1200, w: 20, d: 25, h: 18 },
    { x: -90, z: -1300, w: 22, d: 20, h: 10 },
  ];
  const p = createTownProxy(buildings, {
    z: -1200,
    color: "#b8785e",
    accent: "#edd2a3",
  });
  assert.equal(p.children.length, 3);
  const walls = new THREE.Box3().setFromObject(p.children[0]);
  for (const c of buildings) {
    assert.ok(walls.containsPoint(new THREE.Vector3(c.x, c.h / 2, c.z)));
    assert.ok(walls.max.y >= c.h);
  }
  assert.ok(p.children[0].geometry.attributes.color);
  assert.ok(p.children[0].geometry.attributes.position.count < 200);
});
test("governor reacts to 10 FPS in seconds, has cooldown and slowly recovers without mutating preferences", () => {
  const g = new WorkloadGovernor();
  for (let i = 0; i < 14; i++) g.sample(0.1);
  assert.equal(g.level, 1);
  for (let i = 0; i < 35; i++) g.sample(0.1);
  assert.equal(g.level, 2);
  for (let i = 0; i < 60; i++) g.sample(1 / 60);
  assert.equal(g.level, 2);
  for (let i = 0; i < 1600; i++) g.sample(1 / 60);
  assert.equal(g.level, 0);
  for (const v of [NaN, 0, -1, Infinity, 12]) g.sample(v);
  assert.equal(g.level, 0);
  g.reset();
  assert.equal(g.level, 0);
});
test("telemetry reports actual slow rendered cadence and resets across menu/visibility gaps", () => {
  const t = new FrameTelemetry();
  for (let i = 0; i < 15; i++) t.rendered(100 + i * 100, 2);
  assert.equal(t.snapshot().renderFPS, 10);
  assert.equal(t.snapshot().p95Ms, 100);
  assert.equal(t.snapshot().submitMs, 2);
  t.reset();
  assert.equal(t.snapshot().renderFPS, 0);
  t.rendered(99999, 1);
  t.rendered(100099, 1);
  assert.equal(t.snapshot().renderFPS, 10);
});
test("mobile car derivative retains legal source identity, wheel nodes and small texture/geometry budgets", () => {
  const m = JSON.parse(fs.readFileSync("public/models/performance.json"));
  const b = fs.readFileSync(m.output),
    j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)));
  assert.equal(b.length, m.bytes);
  assert.equal(crypto.createHash("sha256").update(b).digest("hex"), m.sha256);
  let triangles = 0;
  for (const mesh of j.meshes)
    for (const p of mesh.primitives)
      triangles += j.accessors[p.indices ?? p.attributes.POSITION].count / 3;
  assert.equal(triangles, m.triangles);
  assert.ok(triangles < 27000);
  assert.ok(b.length < 2100000);
  for (const name of ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"])
    assert.ok(j.nodes.some((n) => n.name === name));
  assert.equal(m.license, "CC-BY-4.0");
});
