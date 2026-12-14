import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createStudioStage, createStudioHuman } from "../src/lobby-stage.js";
import { studioRig, updateLobbyPose } from "../src/lobby-poses.js";
import { bindLobbyOrbit, LOBBY_POSES } from "../src/lobby-controls.js";

function stats(root) {
  let triangles = 0,
    meshes = 0;
  root.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      triangles +=
        (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    }
  });
  return { triangles, meshes };
}
test("studio stage is six material batches, original geometry and separate from the game scene", () => {
  const stage = createStudioStage(),
    s = stats(stage);
  assert.equal(s.meshes, 6);
  assert.ok(s.triangles < 25000);
  assert.ok(stage.userData.studioOnly);
  assert.equal(stage.parent, null);
});
test("defined studio character owns wrist/elbow/knee/head joints and recolourable materials", () => {
  const model = createStudioHuman(),
    d = model.userData,
    s = stats(model);
  assert.equal(d.forearms.length, 2);
  assert.equal(d.knees.length, 2);
  assert.equal(d.hands.length, 2);
  assert.ok(s.meshes < 65 && s.triangles < 100000);
  assert.equal(d.forearms[0].parent, d.arms[0]);
  assert.equal(d.hands[0].parent, d.forearms[0]);
  const bounds = new THREE.Box3().setFromObject(model);
  assert.ok(bounds.min.y >= -0.02 && bounds.max.y < 2);
  const materials = new Set();
  model.traverse((o) => {
    if (o.isMesh) {
      materials.add(o.material.name);
      assert.ok(o.userData.ownedMaterial);
    }
  });
  assert.ok(materials.has("T-shirt") && materials.has("short"));
});
test("six distinct studio gestures do not accumulate rotations or alter other characters", () => {
  const model = createStudioHuman(),
    other = createStudioHuman(),
    rig = studioRig(model);
  const untouched = other.userData.arms[1].quaternion.clone(),
    poses = new Set();
  for (const pose of LOBBY_POSES) {
    updateLobbyPose(model, rig, 0.03, 4, pose.id);
    poses.add(
      rig.arms[1].quaternion
        .toArray()
        .map((x) => x.toFixed(4))
        .join(","),
    );
  }
  assert.equal(poses.size, 6);
  updateLobbyPose(model, rig, 0.03, 4, "salute");
  const first = rig.forearms[1].quaternion.clone();
  for (let i = 0; i < 100; i++) updateLobbyPose(model, rig, 0.03, 4, "salute");
  assert.ok(first.angleTo(rig.forearms[1].quaternion) < 1e-6);
  assert.ok(untouched.equals(other.userData.arms[1].quaternion));
});
class Surface extends EventTarget {
  captures = new Set();
  classList = { add() {}, remove() {} };
  setPointerCapture(id) {
    this.captures.add(id);
  }
  hasPointerCapture(id) {
    return this.captures.has(id);
  }
  releasePointerCapture(id) {
    this.captures.delete(id);
  }
  send(type, data = {}) {
    const e = new Event(type, { cancelable: true });
    for (const [k, v] of Object.entries(data))
      Object.defineProperty(e, k, { value: v });
    this.dispatchEvent(e);
    return e;
  }
}
test("orbit handles pointer capture, pinch, cancellation, bounds and mode switches", () => {
  const surface = new Surface(),
    lobby = { angle: 0, zoom: 1, tilt: 0, spin: 0 };
  let allowed = true;
  const control = bindLobbyOrbit(surface, lobby, () => allowed);
  const p = (id, x, y = 0) => ({
    pointerId: id,
    clientX: x,
    clientY: y,
    pointerType: "touch",
  });
  surface.send("pointerdown", p(1, 0));
  surface.send("pointermove", p(1, 80, 10));
  assert.ok(lobby.angle > 0.6);
  assert.ok(lobby.tilt > 0);
  assert.equal(control.pointerCount, 1);
  surface.send("pointerdown", p(2, 160));
  surface.send("pointermove", p(2, 240));
  assert.ok(lobby.zoom < 1 && lobby.zoom >= 0.65);
  surface.send("pointercancel", p(1, 80));
  surface.send("pointercancel", p(2, 240));
  assert.equal(control.pointerCount, 0);
  assert.equal(lobby.spin, 0);
  assert.equal(lobby.dragging, false);
  surface.send("pointerdown", p(3, 0));
  allowed = false;
  surface.send("pointermove", p(3, 20));
  assert.equal(control.pointerCount, 0);
  allowed = true;
  surface.send("keydown", { key: "Home" });
  assert.equal(lobby.zoom, 1);
  assert.equal(lobby.angle, 0.2);
});
test("reduced motion disables the inertial fling, while keyboard and wheel remain bounded", () => {
  const surface = new Surface(),
    lobby = { angle: 0, zoom: 1, tilt: 0, spin: 0 };
  bindLobbyOrbit(surface, lobby, () => true, true);
  surface.send("pointerdown", { pointerId: 1, clientX: 0, clientY: 0 });
  surface.send("pointermove", { pointerId: 1, clientX: 100, clientY: 0 });
  assert.equal(lobby.spin, 0);
  surface.send("pointerup", { pointerId: 1 });
  surface.send("wheel", { deltaY: -10000 });
  assert.equal(lobby.zoom, 0.65);
  surface.send("wheel", { deltaY: 10000 });
  assert.equal(lobby.zoom, 1.3);
});
