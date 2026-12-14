import * as THREE from "three";
import { batchRigidModel } from "./engine.js";

export const pbr = (color, roughness = 0.65, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });
export function modelKit(root = new THREE.Group()) {
  const sources = new Set();
  const mesh = (geometry, material, x = 0, y = 0, z = 0, parent = root) => {
    sources.add(geometry);
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.userData.ownedMaterial = !material.userData.surface;
    m.castShadow = m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, x, y, z, material, parent) =>
    mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  const oval = (rx, ry, rz, x, y, z, material, parent) => {
    const m = mesh(
      new THREE.SphereGeometry(1, 12, 8),
      material,
      x,
      y,
      z,
      parent,
    );
    m.scale.set(rx, ry, rz);
    return m;
  };
  const cylinder = (r, h, x, y, z, material, parent) =>
    mesh(new THREE.CylinderGeometry(r, r, h, 12), material, x, y, z, parent);
  const panel = (points, thickness, y, material) => {
    const shape = new THREE.Shape(
      points.map(([x, z]) => new THREE.Vector2(x, -z)),
    );
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: thickness,
      bevelEnabled: false,
    });
    g.rotateX(-Math.PI / 2);
    return mesh(g, material, 0, y, 0);
  };
  const finish = (pivots = []) => {
    // Mesh pivots (aircraft tires/exhaust) must remain attached, not get baked
    // into the root and leave animation pointing at detached source objects.
    const retained = pivots
      .filter((p) => p.isMesh)
      .map((p) => ({ mesh: p, parent: p.parent }));
    const liveGeometry = new Set(retained.map((p) => p.mesh.geometry));
    retained.forEach((p) => p.mesh.removeFromParent());
    batchRigidModel(
      root,
      pivots.filter((p) => !p.isMesh),
    );
    retained.forEach((p) => p.parent.add(p.mesh));
    sources.forEach((g) => {
      if (!liveGeometry.has(g)) g.dispose();
    });
    return root;
  };
  return { root, mesh, box, oval, cylinder, panel, finish };
}
