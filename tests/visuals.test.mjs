import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  createWaterMaterial,
  addArchitectureDetails,
  visualBudget,
} from "../src/visuals.js";
import { createOriginalHuman } from "../src/frontier.js";
import { CharacterLobby } from "../src/lobby.js";

const block = (offset = 0) => ({
  height: 12,
  rings: [
    [
      { x: offset, z: 0 },
      { x: offset + 20, z: 0 },
      { x: offset + 20, z: 18 },
      { x: offset, z: 18 },
      { x: offset, z: 0 },
    ],
  ],
});
test("mapped architectural detail uses three bounded instanced batches without mutating real footprints", () => {
  const data = { buildings: [block(), block(40), block(80)] };
  const original = JSON.stringify(data);
  const panes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial(),
    0,
  );
  addArchitectureDetails(panes, data);
  assert.equal(JSON.stringify(data), original);
  assert.equal(panes.children.length, 3);
  assert.ok(panes.userData.architecture.frames > 0);
  assert.equal(panes.userData.architecture.doors, 3);
  assert.equal(panes.userData.architecture.tanks, 1);
  for (const mesh of panes.children) {
    assert.ok(
      mesh.isInstancedMesh &&
        mesh.userData.facadeDetail &&
        mesh.userData.ownedMaterial,
    );
    assert.ok(mesh.boundingSphere.radius < 150);
  }
});
test("architectural instance limits bound dense/long-edge imported maps", () => {
  const data = {
    buildings: Array.from({ length: 1000 }, (_, i) => block(i * 25)),
  };
  const root = addArchitectureDetails(new THREE.Group(), data);
  assert.ok(root.userData.architecture.frames <= 16000);
  assert.ok(root.userData.architecture.doors <= 512);
  assert.ok(root.userData.architecture.tanks <= 512);
});
test("dielectric water shares animation and quality uniforms and distinguishes mapped / channel shaders", () => {
  const time = { value: 42 };
  const river = createWaterMaterial(time, true),
    mapped = createWaterMaterial(time);
  assert.equal(river.metalness, 0.02);
  assert.notEqual(
    river.customProgramCacheKey(),
    mapped.customProgramCacheKey(),
  );
  const shader = {
    uniforms: {},
    vertexShader: "#include <begin_vertex>",
    fragmentShader:
      "#include <color_fragment>\n#include <normal_fragment_maps>",
  };
  river.onBeforeCompile(shader);
  assert.equal(shader.uniforms.riverTime, time);
  assert.equal(shader.uniforms.visualBudget, visualBudget);
  assert.match(shader.fragmentShader, /mat3\(viewMatrix\)/);
  assert.match(shader.fragmentShader, /float foam/);
});
test("lobby uses supplied renderer and restores shadow/exposure state after its sole render pass", () => {
  let renders = 0;
  const renderer = {
    shadowMap: { enabled: true },
    toneMappingExposure: 0.7,
    getSize: (v) => v.set(844, 334),
    render: () => renders++,
  };
  const world = { renderer, scene: new THREE.Scene(), disposeGroup: () => {} };
  const lobby = new CharacterLobby(world);
  lobby.setCharacter(
    { id: "veer", body: "original" },
    { shirt: "#407b86", trousers: "#293944" },
  );
  lobby.render(0.03, 4);
  assert.equal(renders, 1);
  assert.equal(renderer.shadowMap.enabled, true);
  assert.equal(renderer.toneMappingExposure, 0.7);
  assert.equal(lobby.character.userData.lobbyIdentity, "veer");
  assert.ok(lobby.camera.view.offsetX < 0);
  assert.ok(lobby.character.userData.original);
});
test("defined authored character retains four independently animated limbs and owned fabric", () => {
  const human = createOriginalHuman();
  assert.equal(human.userData.arms.length, 2);
  assert.equal(human.userData.legs.length, 2);
  let meshes = 0,
    triangles = 0;
  human.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      triangles +=
        (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
      assert.ok(o.userData.ownedMaterial);
    }
  });
  assert.ok(meshes < 40);
  assert.ok(triangles < 45000);
});
