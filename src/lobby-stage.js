import * as THREE from "three";
import { batchRigidModel } from "./engine.js";
import { addFabricDetail } from "./materials.js";

// Original studio-only geometry. None of this is installed in the driving scene.
function workshop(root) {
  const sources = new Set();
  const put = (geometry, material, x, y, z, parent = root) => {
    sources.add(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.userData.ownedMaterial = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w, h, d, x, y, z, material, parent) =>
    put(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  const oval = (rx, ry, rz, x, y, z, material, parent) => {
    const mesh = put(
      new THREE.SphereGeometry(1, 24, 16),
      material,
      x,
      y,
      z,
      parent,
    );
    mesh.scale.set(rx, ry, rz);
    return mesh;
  };
  const finish = (pivots = []) => {
    batchRigidModel(root, pivots);
    sources.forEach((g) => g.dispose());
  };
  return { put, box, oval, finish };
}
const mat = (color, roughness = 0.65, metalness = 0) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness });

export function createStudioStage() {
  const root = new THREE.Group();
  root.name = "Original landscape explorer atelier";
  const { put, box, oval, finish } = workshop(root);
  const stone = mat(0x203d42, 0.72),
    dark = mat(0x12262e, 0.8),
    brass = mat(0xa88d5d, 0.32, 0.65);
  const light = new THREE.MeshBasicMaterial({ color: 0xe7c591 });
  const blue = mat(0x456675, 0.9),
    foliage = mat(0x3d6655, 0.9);
  // Architectural floor and double concentric inlaid plinth.
  box(22, 0.16, 18, 0, -0.24, 1, stone);
  for (let i = -5; i <= 5; i++) {
    box(0.008, 0.006, 16, i * 1.4, -0.151, 1, brass);
    box(18, 0.006, 0.008, 0, -0.15, i * 1.4, brass);
  }
  put(new THREE.CylinderGeometry(1.18, 1.3, 0.13, 64), dark, 0, -0.065, 0);
  for (const radius of [1.15, 1.27]) {
    const ring = put(
      new THREE.TorusGeometry(radius, 0.012, 8, 96),
      radius < 1.2 ? light : brass,
      0,
      0.003,
      0,
    );
    ring.rotation.x = -Math.PI / 2;
  }
  for (let i = 0; i < 40; i++) {
    const a = (i * Math.PI) / 20;
    const tick = box(
      0.012,
      0.009,
      i % 5 ? 0.04 : 0.09,
      Math.sin(a) * 1.21,
      0.004,
      Math.cos(a) * 1.21,
      brass,
    );
    tick.rotation.y = a;
  }
  // Panoramic gallery wall: mullions, recessed panels and softly lit ribs.
  box(16, 4.5, 0.22, 0, 1.9, 4.8, dark);
  for (let x = -7; x <= 7; x += 1.4) {
    box(0.045, 4, 0.18, x, 1.8, 4.55, brass);
    box(0.018, 3.1, 0.025, x + 0.08, 1.8, 4.43, light);
    box(1.22, 2.75, 0.05, x + 0.7, 2, 4.48, blue);
    // Original skyline relief; not a representation of a real city.
    for (let j = 0; j < 4; j++) {
      const h = 0.22 + ((j * 7 + Math.round(x * 5) + 80) % 5) * 0.13;
      box(0.22, h, 0.08, x + 0.23 + j * 0.27, 0.75 + h / 2, 4.38, dark);
    }
  }
  box(16, 0.045, 0.18, 0, 0.65, 4.35, brass);
  box(16, 0.045, 0.18, 0, 3.45, 4.35, brass);
  // Three portal frames provide depth behind the subject, without postprocessing.
  for (const x of [-3.2, 0, 3.2]) {
    for (const side of [-1, 1])
      box(0.07, 3.3, 0.1, x + side * 1.25, 1.5, 2.7, brass);
    box(2.57, 0.07, 0.1, x, 3.15, 2.7, brass);
  }
  for (const x of [-2.3, 2.3]) {
    put(new THREE.CylinderGeometry(0.28, 0.2, 0.42, 20), brass, x, 0.06, 1.25);
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4;
      const leaf = oval(
        0.075,
        0.42,
        0.055,
        x + Math.sin(a) * 0.16,
        0.55 + (i % 3) * 0.09,
        1.25 + Math.cos(a) * 0.16,
        foliage,
      );
      leaf.rotation.z = Math.sin(a) * 0.45;
    }
  }
  // Equipment gallery, intentionally set back from the turntable.
  for (const x of [-3.3, 3.3]) {
    box(0.7, 0.07, 0.8, x, 0.13, 1.6, brass);
    box(0.62, 0.6, 0.72, x, 0.45, 1.6, dark);
    box(0.76, 0.045, 0.84, x, 0.78, 1.6, brass);
    box(0.32, 0.32, 0.24, x, 0.96, 1.6, stone);
    box(0.13, 0.1, 0.025, x, 1.03, 1.46, light);
  }
  finish();
  root.userData.studioOnly = true;
  return root;
}

export function createStudioHuman() {
  const root = new THREE.Group();
  root.name = "Veer · original studio articulated model";
  const { put, box, oval, finish } = workshop(root);
  const skin = mat(0xb47c58, 0.62),
    hair = mat(0x20262a, 0.85),
    lips = mat(0x775047, 0.75);
  const shirt = mat(0x496d79, 0.88),
    trousers = mat(0x293944, 0.92),
    trim = mat(0xb7ad97, 0.7);
  shirt.name = "T-shirt";
  trousers.name = "short";
  addFabricDetail(shirt);
  addFabricDetail(trousers);
  const boot = mat(0x302e2d, 0.8),
    metal = mat(0xb8b4a0, 0.28, 0.7),
    lens = mat(0x1a333c, 0.17, 0.3);
  const pivots = [];
  const joint = (name, x, y, z, parent = root) => {
    const g = new THREE.Group();
    g.name = name;
    g.position.set(x, y, z);
    parent.add(g);
    pivots.push(g);
    return g;
  };
  const torso = joint("Studio torso", 0, 0.98, 0);
  const shape = [
    [0.17, 0],
    [0.175, 0.09],
    [0.185, 0.24],
    [0.215, 0.39],
    [0.21, 0.47],
    [0.12, 0.51],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  put(new THREE.LatheGeometry(shape, 32), shirt, 0, 0, 0, torso);
  oval(0.18, 0.11, 0.135, 0, 0.98, 0, trousers);
  // Chest placket, two stitched pockets, collar, buttons and a small original badge.
  box(0.014, 0.36, 0.012, 0, 0.27, -0.188, trim, torso);
  for (const side of [-1, 1]) {
    box(0.1, 0.09, 0.014, side * 0.108, 0.32, -0.174, shirt, torso);
    box(0.105, 0.009, 0.018, side * 0.108, 0.36, -0.184, trim, torso);
    const collar = box(
      0.085,
      0.025,
      0.09,
      side * 0.07,
      0.49,
      -0.065,
      trim,
      torso,
    );
    collar.rotation.z = side * 0.22;
  }
  for (let i = 0; i < 4; i++)
    oval(0.009, 0.009, 0.008, 0, 0.15 + i * 0.065, -0.2, metal, torso);
  box(0.035, 0.026, 0.018, -0.11, 0.39, -0.182, metal, torso);
  box(0.34, 0.035, 0.255, 0, 1.005, 0, boot);
  box(0.046, 0.04, 0.02, 0, 1.005, -0.139, metal);
  oval(0.065, 0.075, 0.065, 0, 0.54, 0, skin, torso);
  const head = joint("Studio head", 0, 1.69, 0);
  oval(0.137, 0.185, 0.14, 0, 0, 0, skin, head);
  oval(0.13, 0.075, 0.115, 0, -0.1, -0.025, skin, head);
  oval(0.14, 0.055, 0.14, 0, 0.145, 0.02, hair, head);
  for (const side of [-1, 1]) {
    oval(0.024, 0.042, 0.024, side * 0.139, -0.008, 0, skin, head);
    oval(0.011, 0.027, 0.013, side * 0.153, -0.008, -0.005, lips, head);
    box(0.098, 0.047, 0.016, side * 0.061, 0.036, -0.131, lens, head);
    box(0.107, 0.007, 0.02, side * 0.061, 0.062, -0.14, metal, head);
    box(0.008, 0.009, 0.13, side * 0.115, 0.047, -0.065, metal, head);
    // Jaw and cheek definition are geometry, not a facial scan.
    oval(0.044, 0.03, 0.025, side * 0.075, -0.04, -0.103, skin, head);
  }
  box(0.027, 0.008, 0.022, 0, 0.04, -0.147, metal, head);
  oval(0.027, 0.048, 0.034, 0, -0.009, -0.139, skin, head);
  box(0.058, 0.008, 0.012, 0, -0.088, -0.128, lips, head);
  oval(0.03, 0.009, 0.01, 0, -0.098, -0.121, skin, head);
  const arms = [],
    forearms = [],
    hands = [],
    legs = [],
    knees = [];
  for (const side of [-1, 1]) {
    const arm = joint(`Studio arm ${side}`, side * 0.235, 1.42, 0);
    oval(0.073, 0.145, 0.078, 0, -0.12, 0, shirt, arm);
    oval(0.055, 0.045, 0.06, 0, -0.255, 0, trim, arm);
    const elbow = joint(`Studio elbow ${side}`, 0, -0.27, 0, arm);
    oval(0.052, 0.13, 0.052, 0, -0.11, 0, skin, elbow);
    const hand = joint(`Studio hand ${side}`, 0, -0.255, 0, elbow);
    oval(0.043, 0.06, 0.026, 0, -0.025, -0.008, skin, hand);
    for (let finger = 0; finger < 4; finger++) {
      oval(
        0.009,
        0.03,
        0.011,
        (finger - 1.5) * 0.019,
        -0.095,
        -0.01,
        skin,
        hand,
      );
      oval(
        0.009,
        0.017,
        0.01,
        (finger - 1.5) * 0.019,
        -0.131,
        -0.018,
        skin,
        hand,
      );
    }
    const thumb = oval(
      0.014,
      0.035,
      0.014,
      -side * 0.05,
      -0.035,
      -0.015,
      skin,
      hand,
    );
    thumb.rotation.z = -side * 0.6;
    if (side === -1) {
      box(0.108, 0.032, 0.07, 0, -0.21, 0, boot, elbow);
      box(0.06, 0.04, 0.018, 0, -0.21, -0.045, metal, elbow);
    }
    arms.push(arm);
    forearms.push(elbow);
    hands.push(hand);
    const leg = joint(`Studio leg ${side}`, side * 0.095, 0.98, 0);
    oval(0.085, 0.21, 0.09, 0, -0.18, 0, trousers, leg);
    const knee = joint(`Studio knee ${side}`, 0, -0.4, 0, leg);
    oval(0.066, 0.21, 0.07, 0, -0.17, 0.005, trousers, knee);
    oval(0.073, 0.075, 0.15, 0, -0.44, -0.05, boot, knee);
    oval(0.076, 0.017, 0.153, 0, -0.505, -0.05, hair, knee);
    for (let i = 0; i < 4; i++)
      box(0.085, 0.009, 0.011, 0, -0.365 - i * 0.02, -0.14, trim, knee);
    legs.push(leg);
    knees.push(knee);
  }
  finish(pivots);
  root.userData = {
    original: true,
    studioOnly: true,
    body: "original",
    arms,
    forearms,
    hands,
    legs,
    knees,
    head,
    torso,
  };
  return root;
}
