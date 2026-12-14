import { AdvancedWorld } from "./advanced-world.js";
import { ROAD_VEHICLES, createRoadVehicle } from "./road-vehicles.js";
import {
  addArchitectureDetails,
  createWaterMaterial,
  visualBudget,
} from "./visuals.js";
import { createTownProxy, WorkloadGovernor, FrameTelemetry } from "./engine.js";
import {
  Frontier,
  AIRCRAFT,
  BOAT,
  isAircraft,
  createAircraft,
  createBoat,
  createOriginalHuman,
} from "./frontier.js";
import { createArcadeVehicle, ExpansionScenery } from "./expansion.js";
import { buildShops, makePickups } from "./sandbox.js";
import { residentIdentity } from "./characters.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { geoCollides, geoSurfaceAt } from "./geodata.js";
import { Sky } from "three/addons/objects/Sky.js";
import { NatureSystem } from "./nature.js";
import { FrameBudget } from "./gameplay.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import {
  surfaceMaterial,
  setSurfaceQuality,
  metricBoxUV,
} from "./materials.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  createImportedCar,
  createImportedHuman,
  createImportedMale,
  animateHuman,
  setHumanOutfit,
  modelStatus,
  loadCarDetail,
} from "./assets.js";
import {
  WORLD_BOUNDS,
  nearestRegion,
  inWorldBounds,
  surfaceAt,
} from "./world-map.js";
export { WORLD_BOUNDS } from "./world-map.js";

export const REGIONS = [
  {
    id: "jaipur",
    name: "Jaipur",
    native: "जयपुर",
    state: "Rajasthan",
    tagline: "The Pink City",
    color: "#bd8069",
    accent: "#e4a37a",
    lat: 26.92,
    lon: 75.82,
    temp: 32,
    coord: "26°55′ N · 75°49′ E",
    x: 0,
    z: -1200,
  },
  {
    id: "mumbai",
    name: "Mumbai",
    native: "मुंबई",
    state: "Maharashtra",
    tagline: "The city that never stops",
    color: "#b7a78a",
    accent: "#e4ca98",
    lat: 19.08,
    lon: 72.88,
    temp: 29,
    coord: "19°04′ N · 72°52′ E",
    x: 0,
    z: 1200,
  },
  {
    id: "delhi",
    name: "New Delhi",
    native: "नई दिल्ली",
    state: "Delhi",
    tagline: "Old soul. New energy.",
    color: "#b48e75",
    accent: "#deb893",
    lat: 28.61,
    lon: 77.21,
    temp: 28,
    coord: "28°36′ N · 77°12′ E",
    x: 0,
    z: -2400,
  },
  {
    id: "goa",
    name: "Goa",
    native: "गोवा",
    state: "Goa",
    tagline: "A slower kind of adventure",
    color: "#d4be8d",
    accent: "#f0dfba",
    lat: 15.49,
    lon: 73.83,
    temp: 30,
    coord: "15°29′ N · 73°49′ E",
    x: 0,
    z: 2400,
  },
  {
    id: "ladakh",
    name: "Ladakh",
    native: "लद्दाख",
    state: "Ladakh",
    tagline: "Above the ordinary",
    color: "#a8a391",
    accent: "#ded9c5",
    lat: 34.15,
    lon: 77.58,
    temp: 8,
    coord: "34°09′ N · 77°34′ E",
    x: 0,
    z: -3550,
  },
  {
    id: "varanasi",
    name: "Varanasi",
    native: "वाराणसी",
    state: "Uttar Pradesh",
    tagline: "Timeless by the Ganges",
    color: "#b5906d",
    accent: "#e9bf7d",
    lat: 25.32,
    lon: 82.97,
    temp: 29,
    coord: "25°19′ N · 82°58′ E",
    x: 0,
    z: 0,
  },
  {
    id: "bengaluru",
    name: "Bengaluru",
    native: "ಬೆಂಗಳೂರು",
    state: "Karnataka",
    tagline: "The garden city",
    color: "#9aaf96",
    accent: "#d2dbc0",
    lat: 12.97,
    lon: 77.59,
    temp: 24,
    coord: "12°58′ N · 77°35′ E",
    x: 0,
    z: 3550,
  },
];
export const VEHICLES = [
  {
    id: "safari",
    name: "Concept GT",
    type: "Imported PBR bodywork. A proper grand tourer.",
    color: 0xca593c,
    maxSpeed: 58.3,
    acceleration: 13,
    handling: 1.45,
    label: "IMPORTED GLB · PBR",
    speed: 210,
    grip: "92%",
  },
  {
    id: "ambassador",
    name: "Ambassador",
    type: "An icon of the Indian open road.",
    color: 0xf0e9d0,
    maxSpeed: 27,
    acceleration: 8,
    handling: 1.7,
    label: "THE CLASSIC",
    speed: 102,
    grip: "84%",
  },
  {
    id: "rickshaw",
    name: "Auto Rickshaw",
    type: "Three wheels. Endless possibilities.",
    color: 0xe7b743,
    maxSpeed: 18,
    acceleration: 9,
    handling: 2.5,
    label: "LOCAL LEGEND",
    speed: 68,
    grip: "96%",
  },
  {
    id: "bike",
    name: "Roadster Bike",
    type: "Original procedural 3D motorcycle · arcade riding.",
    color: 0xb54832,
    maxSpeed: 40,
    acceleration: 12,
    handling: 2,
    label: "PROCEDURAL BIKE",
    speed: 144,
    grip: "88%",
  },
  {
    id: "helicopter",
    name: "Rotor Helicopter",
    type: "Original procedural 3D helicopter · arcade flight, not a scan.",
    color: 0xe0a44b,
    maxSpeed: 38,
    acceleration: 9,
    handling: 1.1,
    label: "PROCEDURAL HELICOPTER",
    speed: 137,
    grip: "FLIGHT",
  },
  ...ROAD_VEHICLES,
  ...AIRCRAFT,
  BOAT,
];
const UP = new THREE.Vector3(0, 1, 0);
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const mats = {};
function material(color, options = {}) {
  const key = String(color) + JSON.stringify(options);
  return (mats[key] ||= new THREE.MeshStandardMaterial({
    color,
    roughness: 0.87,
    ...options,
  }));
}
function box(parent, w, h, d, x, y, z, mat, shadow = true) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    typeof mat === "object" ? mat : material(mat),
  );
  if (m.material.userData.surface)
    metricBoxUV(m.geometry, m.material.userData.tileMetres);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function cylinder(parent, r1, r2, h, x, y, z, mat, sides = 10) {
  const m = new THREE.Mesh(
    new THREE.CylinderGeometry(r1, r2, h, sides),
    typeof mat === "object" ? mat : material(mat),
  );
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function sphere(parent, r, x, y, z, mat, scale) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(r, 8, 6),
    typeof mat === "object" ? mat : material(mat),
  );
  m.position.set(x, y, z);
  if (scale) m.scale.set(...scale);
  m.castShadow = true;
  parent.add(m);
  return m;
}
function sign(
  parent,
  text,
  w,
  h,
  x,
  y,
  z,
  color = "#e4c78e",
  bg = "#425143",
  rotation = 0,
) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 112);
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `600 ${text.length > 16 ? 31 : 40}px Arial`;
  ctx.fillText(text, 256, 65, 470);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
  );
  m.position.set(x, y, z);
  m.rotation.y = rotation;
  m.material.userData.isSign = true;
  parent.add(m);
  return m;
}
function batch(group, excluded = new Set()) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert();
  const batches = new Map(),
    remove = [];
  group.traverse((object) => {
    if (
      !object.isMesh ||
      object.material.userData.isSign ||
      excluded.has(object)
    )
      return;
    const key = object.material.uuid;
    if (!batches.has(key))
      batches.set(key, { material: object.material, geometries: [] });
    const geometry = object.geometry.clone();
    geometry.applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld),
    );
    batches.get(key).geometries.push(geometry);
    remove.push(object);
  });
  remove.forEach((object) => {
    object.removeFromParent();
    object.geometry.dispose();
  });
  for (const entry of batches.values()) {
    const geometry = mergeGeometries(entry.geometries, false);
    entry.geometries.forEach((item) => item.dispose());
    if (!geometry) continue;
    const mesh = new THREE.Mesh(geometry, entry.material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
export function createCar(
  type = "safari",
  overrideColor,
  allowImported = true,
  meshDetail = "full",
) {
  if (ROAD_VEHICLES.some((v) => v.id === type))
    return createRoadVehicle(type, overrideColor);
  if (isAircraft(type))
    return createAircraft(AIRCRAFT.findIndex((a) => a.id === type));
  if (type === "boat") return createBoat();
  if (type === "bike" || type === "helicopter")
    return createArcadeVehicle(type);
  const imported =
    allowImported && type === "safari"
      ? createImportedCar(overrideColor ?? 0xca593c, meshDetail)
      : null;
  if (imported) return imported;
  const data = VEHICLES.find((v) => v.id === type) || VEHICLES[0],
    g = new THREE.Group(),
    body = material(overrideColor ?? data.color, {
      roughness: 0.42,
      metalness: 0.3,
    }),
    glass = material(0x20393a, { roughness: 0.19, metalness: 0.45 }),
    rubber = material(0x202523),
    chrome = material(0xafa994, { metalness: 0.75, roughness: 0.3 });
  const wheels = [];
  if (type === "rickshaw") {
    box(g, 1.55, 0.45, 2.7, 0, 0.7, 0, 0x3b6543);
    box(g, 1.6, 0.9, 1.5, 0, 1.3, 0.5, 0x326342);
    box(g, 1.65, 0.15, 2.1, 0, 2.12, 0.2, 0xe6b74b);
    box(g, 1.45, 0.75, 0.06, 0, 1.6, -0.82, glass);
    box(g, 1.6, 0.7, 0.55, 0, 1.05, -1.05, body);
    [-0.73, 0.73].forEach((x) => box(g, 0.08, 0.95, 0.1, x, 1.6, -0.8, chrome));
    [
      [0, -1.1],
      [-0.85, 0.8],
      [0.85, 0.8],
    ].forEach(([x, z]) => {
      let wheel = cylinder(g, 0.31, 0.31, 0.18, x, 0.4, z, rubber, 12);
      wheel.rotation.z = Math.PI / 2;
      wheels.push(wheel);
    });
  } else {
    box(g, 2.1, 0.65, 4.15, 0, 0.93, 0, body);
    box(g, 2.05, 0.35, 1.3, 0, 1.3, -1.4, body);
    box(g, 1.93, 1.03, 2.22, 0, 1.73, 0.22, body);
    box(g, 1.98, 0.16, 2.42, 0, 2.28, 0.18, body);
    box(g, 1.72, 0.75, 0.03, 0, 1.78, -0.91, glass);
    box(g, 1.7, 0.7, 0.035, 0, 1.78, 1.36, glass);
    [-1, 1].forEach((side) => {
      [-0.39, 0.7].forEach((z) =>
        box(g, 0.025, 0.72, 0.87, side * 0.98, 1.8, z, glass),
      );
      box(g, 0.03, 0.83, 0.08, side, 1.79, 0.17, body);
      box(g, 0.09, 0.08, 0.23, side * 1.08, 1.28, 0.49, chrome);
      box(g, 0.12, 0.25, 0.35, side * 1.14, 1.65, -0.8, body);
      [-1.3, 1.3].forEach((z) => {
        const w = cylinder(
          g,
          0.47,
          0.47,
          0.32,
          side * 1.04,
          0.55,
          z,
          rubber,
          16,
        );
        w.rotation.z = Math.PI / 2;
        wheels.push(w);
        const rim = cylinder(
          g,
          0.24,
          0.24,
          0.34,
          side * 1.05,
          0.55,
          z,
          chrome,
          10,
        );
        rim.rotation.z = Math.PI / 2;
      });
    });
    box(g, 2.16, 0.23, 0.21, 0, 0.64, -2.14, chrome);
    box(g, 2.16, 0.22, 0.22, 0, 0.65, 2.13, chrome);
    box(g, 0.85, 0.38, 0.03, 0, 1.02, -2.1, rubber);
    for (let i = -3; i <= 3; i++)
      box(g, 0.055, 0.32, 0.035, i * 0.105, 1.02, -2.13, chrome);
    [-0.76, 0.76].forEach((x) => {
      box(
        g,
        0.4,
        0.28,
        0.04,
        x,
        1.06,
        -2.115,
        material(0xffedbb, { emissive: 0xffd886, emissiveIntensity: 0.5 }),
      );
      box(g, 0.27, 0.33, 0.05, x, 1.03, 2.1, 0x8f3e2c);
    });
    box(g, 0.65, 0.14, 0.025, 0, 0.76, 2.26, 0xe1dec1);
    if (type === "safari") {
      box(g, 1.6, 0.1, 1.9, 0, 2.45, 0.2, rubber);
      [-0.78, 0.78].forEach((x) =>
        box(g, 0.08, 0.14, 2.3, x, 2.47, 0.2, chrome),
      );
      const spare = cylinder(g, 0.45, 0.45, 0.27, 0, 1.24, 2.25, rubber, 14);
      spare.rotation.x = Math.PI / 2;
    } else {
      g.scale.set(1, 0.88, 1.08);
      box(g, 0.5, 0.17, 0.38, 0, 2.46, -0.1, 0xc19c51);
    }
  }
  batch(g, new Set(wheels));
  g.userData.wheels = wheels;
  g.userData.vehicleType = type;
  return g;
}
function createHuman(random, index) {
  const imported = createImportedHuman(random() * 3, index);
  if (imported) return imported;
  const g = new THREE.Group(),
    skins = [0x9b6847, 0x875b3c, 0xb78156, 0xc58f65],
    shirts = [
      0xe5cd9e, 0xaf7653, 0x526d75, 0xbebbae, 0x8d4c49, 0xdb9959, 0x708366,
      0xd9b677,
    ],
    skin = skins[index % 4],
    shirt = shirts[index % 8],
    pants = [0x343e37, 0x5b5c51, 0x424c58][index % 3];
  cylinder(g, 0.19, 0.15, 0.55, 0, 1.16, 0, shirt, 7);
  sphere(g, 0.17, 0, 1.61, 0, skin, [0.85, 1.1, 0.9]);
  sphere(g, 0.17, 0, 1.69, 0.025, 0x282a22, [0.88, 0.6, 0.9]);
  const legs = [],
    arms = [];
  [-1, 1].forEach((s) => {
    const leg = new THREE.Group();
    leg.position.set(s * 0.105, 0.9, 0);
    cylinder(leg, 0.075, 0.065, 0.72, 0, -0.35, 0, pants, 6);
    box(leg, 0.14, 0.1, 0.28, 0, -0.75, -0.045, 0x383b30);
    g.add(leg);
    legs.push(leg);
    const arm = new THREE.Group();
    arm.position.set(s * 0.24, 1.39, 0);
    cylinder(arm, 0.062, 0.05, 0.48, 0, -0.21, 0, shirt, 6);
    sphere(arm, 0.06, 0, -0.49, 0, skin);
    g.add(arm);
    arms.push(arm);
  });
  if (index % 5 === 0) {
    const drape = box(
      g,
      0.42,
      0.65,
      0.34,
      0,
      0.9,
      0.03,
      shirts[(index + 3) % 8],
    );
    drape.rotation.z = 0.1;
  }
  const outfitMaterial = (object, name) => {
    object.material = object.material.clone();
    object.material.name = name;
    object.userData.ownedMaterial = true;
  };
  outfitMaterial(g.children[0], "T-shirt");
  for (const arm of arms) outfitMaterial(arm.children[0], "T-shirt");
  for (const leg of legs) outfitMaterial(leg.children[0], "short");
  g.userData = { legs, arms, phase: random() * 6.28 };
  return g;
}
function palm(group, x, z, height, random) {
  const trunk = material(0x746f45);
  cylinder(group, 0.18, 0.37, height, x, height / 2, z, trunk, 7);
  const crown = new THREE.Group();
  crown.position.set(x, height, z);
  group.add(crown);
  for (let i = 0; i < 8; i++) {
    const leaf = new THREE.Mesh(
      new THREE.ConeGeometry(0.65, 5.3, 4, 1),
      material([0x465c37, 0x5c703c, 0x687c45][i % 3]),
    );
    leaf.geometry.translate(0, 2.4, 0);
    leaf.rotation.set(0.9 + random() * 0.5, (i * Math.PI) / 4, 0.4);
    leaf.castShadow = true;
    crown.add(leaf);
  }
  sphere(group, 0.65, x, height - 0.15, z, 0x52613a, [1, 0.65, 1]);
}
function broadTree(group, x, z, h, random) {
  cylinder(group, 0.2, 0.34, h * 0.65, x, h * 0.32, z, 0x6a6245, 7);
  for (let j = 0; j < 4; j++)
    sphere(
      group,
      h * (0.29 + random() * 0.08),
      x + (random() - 0.5) * h * 0.55,
      h * 0.66 + random() * h * 0.25,
      z + (random() - 0.5) * h * 0.4,
      [0x5c6e3e, 0x657e46, 0x72844e][j % 3],
      [1, 0.85, 1],
    );
}
function building(parent, x, z, w, d, h, region, random, colliders) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  parent.add(g);
  const base = new THREE.Color(region.color);
  base.offsetHSL(
    (random() - 0.5) * 0.05,
    (random() - 0.5) * 0.08,
    (random() - 0.5) * 0.15,
  );
  const facade = surfaceMaterial(
      random() > 0.82 ? "brick" : "plaster",
      base.getHex(),
    ),
    trim = material(region.accent),
    dark = material(0x40514a),
    ledge = material(0xc8b493);
  box(g, w, h, d, 0, h / 2, 0, facade);
  box(g, w + 0.5, 0.35, d + 0.45, 0, h - 0.25, 0, trim);
  box(g, w + 0.2, 0.28, d + 0.2, 0, 3.6, 0, trim);
  box(g, w + 0.25, 0.4, d + 0.3, 0, 0.4, 0, ledge);
  box(g, w + 0.25, 0.65, 0.3, 0, h + 0.22, -d / 2, trim);
  box(g, w + 0.25, 0.65, 0.3, 0, h + 0.22, d / 2, trim);
  const floors = Math.floor((h - 1) / 3.2),
    cols = Math.max(2, Math.floor(w / 3.1));
  for (let floor = 1; floor <= floors; floor++)
    for (let c = 0; c < cols; c++) {
      const xx = -w / 2 + ((c + 0.5) * w) / cols,
        yy = floor * 3.05 + 1;
      box(g, 1.23, 1.9, 0.2, xx, yy, d / 2 + 0.1, trim);
      box(g, 0.88, 1.55, 0.23, xx, yy - 0.04, d / 2 + 0.22, dark);
      box(g, 0.09, 1.6, 0.04, xx, yy - 0.03, d / 2 + 0.36, trim);
      if (
        region.id === "jaipur" ||
        region.id === "delhi" ||
        region.id === "varanasi"
      ) {
        const arch = new THREE.Mesh(
          new THREE.SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2),
          trim,
        );
        arch.position.set(xx, yy + 0.94, d / 2 + 0.1);
        arch.scale.z = 0.28;
        g.add(arch);
      }
      if (c % 2 === 0 && floor === 2) {
        box(g, 1.8, 0.13, 0.8, xx, yy - 1, d / 2 + 0.45, ledge);
        box(g, 1.8, 0.45, 0.1, xx, yy - 0.72, d / 2 + 0.8, trim);
      }
    }
  for (let side of [-1, 1])
    for (let floor = 1; floor <= floors; floor++)
      for (let c = 0; c < Math.floor(d / 3.5); c++)
        box(
          g,
          0.08,
          1.5,
          0.9,
          side * (w / 2 + 0.05),
          floor * 3.05 + 1,
          -d / 2 + 2 + c * 3.3,
          dark,
        );
  // Ground-floor shutters and shaded shop fronts.
  for (let c = 0; c < cols; c++) {
    const xx = -w / 2 + ((c + 0.5) * w) / cols;
    box(
      g,
      w / cols - 0.55,
      2.6,
      0.14,
      xx,
      1.8,
      d / 2 + 0.06,
      c % 3 === 0 ? 0x5c6a55 : 0x556464,
    );
    for (let s = 0; s < 6; s++)
      box(
        g,
        w / cols - 0.65,
        0.035,
        0.06,
        xx,
        0.8 + s * 0.37,
        d / 2 + 0.15,
        0x819080,
      );
  }
  if (random() > 0.25) {
    const awning = box(
      g,
      w - 0.4,
      0.12,
      2.4,
      0,
      3.55,
      d / 2 + 0.95,
      [0x6c7c5c, 0xc29661, 0xc2b79b, 0x8d5b43][Math.floor(random() * 4)],
    );
    awning.rotation.x = 0.15;
    [-w / 2 + 0.5, w / 2 - 0.5].forEach((xx) =>
      cylinder(g, 0.035, 0.035, 3, xx, 1.7, d / 2 + 2, 0x716b52, 5),
    );
  }
  if (random() > 0.7)
    cylinder(g, 1, 1, 1.8, w * 0.2, h + 1, -d * 0.15, 0x566359, 10);
  if (random() > 0.6) {
    box(g, 2, 0.7, 1.5, -w * 0.25, h + 0.4, 0, 0xc4bda0);
    box(g, 0.1, 3, 0.1, -w * 0.25, h + 2, 0, 0x7b806b);
  }
  colliders.push({ x, z, w: w + 0.7, d: d + 0.7, h });
  return g;
}
function palace(group, region, colliders) {
  const g = new THREE.Group();
  g.position.set(34, 0, -45);
  g.rotation.y = -0.11;
  group.add(g);
  const pink = surfaceMaterial("plaster", 0xcc8d70),
    trim = material(0xe7bf8d),
    window = material(0x645d43);
  box(g, 32, 23, 10, 0, 11.5, 0, pink);
  box(g, 34, 1, 12, 0, 0.6, 0, trim);
  for (let f = 0; f < 5; f++) {
    const width = 32 - f * 2.9,
      y = 4.5 + f * 4.1;
    box(g, width + 0.8, 0.28, 10.7, 0, y - 1.5, 0.2, trim);
    for (let j = 0; j < 9 - f; j++) {
      const x = (j - (8 - f) / 2) * 3.3;
      box(g, 2.15, 3.25, 0.95, x, y, 5.4, pink);
      box(g, 1, 1.5, 0.08, x, y + 0.15, 5.91, window);
      const arch = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2),
        trim,
      );
      arch.scale.z = 0.22;
      arch.position.set(x, y + 0.9, 5.93);
      g.add(arch);
      box(g, 2.6, 0.23, 1.5, x, y - 1.4, 5.6, trim);
      cylinder(g, 0, 1.25, 1.15, x, y + 2.1, 5.4, trim, 8);
    }
  }
  for (let x of [-15, 15]) {
    cylinder(g, 1.75, 1.9, 25, x, 12.5, 4.6, pink, 10);
    cylinder(g, 0, 2.3, 2.7, x, 26, 4.6, trim, 10);
    sphere(g, 0.3, x, 27.5, 4.6, trim);
  }
  sign(
    g,
    "HAWA MAHAL · THE PALACE OF WINDS",
    20,
    1.3,
    0,
    3.1,
    6.1,
    "#f3d2a1",
    "#775a43",
  );
  colliders.push({ x: 34 + region.x, z: -45 + region.z, w: 38, d: 14, h: 20 });
}
function createDistrict(region, roadMaterial) {
  const random = rng(138 + REGIONS.indexOf(region) * 723),
    group = new THREE.Group(),
    ox = region.x,
    oz = region.z;
  const colliders = [],
    pedestrians = [],
    traffic = [];
  // Keep district geometry in world space so collision and navigation agree.
  const district = new THREE.Group();
  district.position.set(ox, 0, oz);
  group.add(district);
  const desert = region.id === "ladakh";
  const groundMat = material(
    desert ? 0x9b9a7f : region.id === "goa" ? 0xa8ac78 : 0x9c9c70,
  );

  // A cross-connected, driveable local street grid.
  const roads = [-144, -72, 0, 72, 144],
    asphalt = roadMaterial,
    walk = surfaceMaterial("paving", 0xc3baa4),
    line = material(0xdad3a9);
  for (let r of roads) {
    box(district, 19, 0.08, 520, r, 0.015, 0, asphalt, false);
    box(district, 520, 0.085, 19, 0, 0.017, r, asphalt, false);
    for (let side of [-1, 1]) {
      box(district, 3, 0.26, 370, r + side * 11, 0.12, 0, walk);
      box(district, 370, 0.27, 3, 0, 0.12, r + side * 11, walk);
      for (let c = -180; c < 185; c += 3) {
        if (roads.some((v) => Math.abs(c - v) < 12)) continue;
        box(
          district,
          0.22,
          0.32,
          1.4,
          r + side * 9.65,
          0.18,
          c,
          Math.round(c / 3) % 2 === 0 ? 0xddd9bd : 0x777e63,
        );
      }
    }
    for (let t = -250; t < 250; t += 10) {
      if (!roads.some((v) => Math.abs(t - v) < 12)) {
        box(district, 0.12, 0.012, 4, r, 0.066, t, line, false);
        box(district, 4, 0.012, 0.12, t, 0.071, r, line, false);
      }
    }
  }
  // Zebra crossings on the central boulevard.
  for (let cross of [-72, 0, 72])
    for (let j = 0; j < 7; j++) {
      box(
        district,
        1.3,
        0.016,
        3,
        -7 + j * 2.1,
        0.085,
        cross + 13,
        0xcecdb4,
        false,
      );
      box(
        district,
        1.3,
        0.016,
        3,
        -7 + j * 2.1,
        0.085,
        cross - 13,
        0xcecdb4,
        false,
      );
    }
  const shopNames =
    region.id === "jaipur"
      ? [
          "PINK CITY TEXTILES",
          "CHAI & CONVERSATION",
          "RAJASTHAN HANDICRAFTS",
          "THE SPICE HOUSE",
          "GULAB SWEETS",
        ]
      : [
          "THE CORNER CHAI",
          "LOCAL STORIES",
          "INDIAN COFFEE HOUSE",
          "FRESH & LOCAL",
          "THE TRAVELLER",
        ];
  let shopIndex = 0;
  for (let bx = -2; bx < 2; bx++)
    for (let bz = -2; bz < 2; bz++) {
      const cx = bx * 72 + 36,
        cz = bz * 72 + 36;
      // A pocket garden makes the boulevard breathe.
      if (bx === -1 && bz === 0) {
        box(district, 42, 0.2, 41, cx, 0.16, cz, 0x869665);
        for (let i = 0; i < (region.id === "jaipur" ? 0 : 7); i++)
          broadTree(
            district,
            cx + (random() - 0.5) * 33,
            cz + (random() - 0.5) * 31,
            6 + random() * 4,
            random,
          );
        box(district, 32, 0.12, 2.2, cx, 0.3, cz, 0xc5b995);
        cylinder(district, 3.5, 4, 0.6, cx, 0.5, cz, 0xc1b594, 24);
        cylinder(district, 3.2, 3.2, 0.04, cx, 0.83, cz, 0x748f85, 24);
        continue;
      }
      for (let sub = 0; sub < 4; sub++) {
        const x = cx + (sub % 2 ? 13 : -13),
          z = cz + (sub > 1 ? 14 : -14),
          w = 19 + random() * 4,
          d = 20 + random() * 5;
        if (
          region.id === "jaipur" &&
          Math.abs(x - 34) < 25 &&
          Math.abs(z + 45) < 25
        )
          continue;
        const h = desert
          ? 6 + random() * 7
          : region.id === "mumbai"
            ? 13 + random() * 27
            : 8 + random() * 11;
        const b = building(district, x, z, w, d, h, region, random, colliders);
        if (sub < 2) {
          sign(
            b,
            shopNames[shopIndex++ % shopNames.length],
            w - 2,
            1.05,
            0,
            3.1,
            d / 2 + 2.2,
            "#eee0b8",
            ["#59634b", "#6d5340", "#876a4a"][sub % 3],
          );
        }
        if (region.id === "goa" && random() > 0.4) {
          const roof = new THREE.Mesh(
            new THREE.ConeGeometry(w * 0.77, 4, 4),
            material(0xa65e3f),
          );
          roof.rotation.y = Math.PI / 4;
          roof.position.set(0, h + 2, 0);
          roof.scale.z = d / w;
          b.add(roof);
        }
      }
    }
  // Correct collision coordinates after district positioning.
  colliders.forEach((c) => {
    c.x += ox;
    c.z += oz;
  });
  if (region.id === "jaipur") palace(district, region, colliders);
  for (let z = -170; z <= 170; z += 26)
    for (let x of [-14, 14]) {
      if (roads.some((r) => Math.abs(z - r) < 15)) continue;
      if (
        region.id === "goa" ||
        region.id === "mumbai" ||
        region.id === "jaipur"
      )
        palm(district, x, z, 8 + random() * 4, random);
      else broadTree(district, x, z, 6 + random() * 5, random);
      const poleZ = z + 8;
      cylinder(district, 0.07, 0.12, 7, x * 1.04, 3.5, poleZ, 0x515e50, 7);
      const lamp = box(district, 1.2, 0.12, 0.4, x * 0.99, 7, poleZ, 0x444f44);
      box(
        district,
        0.65,
        0.05,
        0.28,
        x * 0.99,
        6.92,
        poleZ,
        material(0xf4df9a, { emissive: 0xf4cf7a, emissiveIntensity: 0.7 }),
      );
    }
  for (let i = 0; i < 60; i++) {
    const x = (random() - 0.5) * 800,
      z = (random() - 0.5) * 800;
    if ((Math.abs(x) < 175 && Math.abs(z) < 175) || Math.abs(x) < 20) continue;
    if (!desert) broadTree(district, x, z, 5 + random() * 9, random);
  }
  // Stalls, crates, benches, banners, and small street details.
  for (let z of [-108, -32, 34, 110]) {
    for (let x of [-16.5, 16.5]) {
      box(district, 0.55, 1.2, 0.6, x, 0.75, z, 0x49604a);
      box(district, 0.64, 0.12, 0.67, x, 1.4, z, 0x748060);
      box(
        district,
        2.9,
        0.12,
        0.6,
        x + Math.sign(x) * 2,
        0.65,
        z + 4,
        0x766e4d,
      );
      [-1, 1].forEach((s) =>
        box(
          district,
          0.1,
          0.6,
          0.5,
          x + Math.sign(x) * 2 + s,
          0.3,
          z + 4,
          0x53614e,
        ),
      );
    }
  }
  for (let z of [-35, 90]) {
    box(district, 3, 0.12, 1.5, 17, 1.1, z, 0x8c7045);
    box(district, 3.8, 0.12, 2.7, 17, 3, z, 0xc9a265);
    [-1, 1].forEach((s) =>
      cylinder(
        district,
        0.05,
        0.05,
        3,
        17 + s * 1.5,
        1.5,
        z + 0.6,
        0x6e6a4a,
        6,
      ),
    );
    for (let i = 0; i < 12; i++)
      sphere(
        district,
        0.18,
        16 + random() * 2,
        1.35,
        z + (random() - 0.5),
        i % 2 ? 0xc3873f : 0x819547,
      );
  }
  // Overhead festive pennants.
  for (let z of [-17, -90])
    for (let i = 0; i < 18; i++) {
      const flag = new THREE.Mesh(
        new THREE.ConeGeometry(0.5, 1.2, 3),
        material([0xd4b06e, 0xb96d4e, 0x819166, 0xddd4ab][i % 4]),
      );
      flag.position.set(
        -14 + i * 1.65,
        8 + Math.sin((i / 17) * Math.PI) * -1.4,
        z,
      );
      flag.rotation.z = Math.PI;
      district.add(flag);
    }
  batch(group);
  const detailed = new THREE.Group();
  detailed.name = "Detailed town";
  for (const child of [...group.children]) detailed.add(child);
  group.add(detailed);
  const proxy = createTownProxy(colliders, region);
  proxy.visible = false;
  group.add(proxy);
  for (let i = 0; i < 18; i++) {
    const mesh = createHuman(random, i);
    mesh.userData.identity = residentIdentity(region.id, i);
    setHumanOutfit(
      mesh,
      mesh.userData.identity.shirt,
      mesh.userData.identity.trousers,
    );
    const lane = i % 2 ? -12.6 : 12.6;
    mesh.position.set(ox + lane, 0, oz + (random() - 0.5) * 300);
    mesh.rotation.y = i % 2 ? 0 : Math.PI;
    group.add(mesh);
    pedestrians.push({
      mesh,
      originZ: oz,
      lane: ox + lane,
      speed: 0.5 + random() * 0.55,
      direction: i % 2 ? -1 : 1,
    });
  }
  for (let i = 0; i < 16; i++) {
    const mesh = createCar(
      i % 6 === 0
        ? "rickshaw"
        : i % 6 === 1
          ? "ambassador"
          : ROAD_VEHICLES[(i - 2 + ROAD_VEHICLES.length) % ROAD_VEHICLES.length]
              .id,
      [0xd6c9a5, 0x657e73, 0xb9b4a3, 0x9e7554][i % 4],
      false,
    );
    const direction = i % 2 ? 1 : -1;
    const initialZ = -240 + i * 32;
    mesh.position.set(
      ox + (direction === 1 ? 4.4 : -4.4),
      0,
      oz + (Math.abs(initialZ - 61) < 24 ? -20 : initialZ),
    );
    mesh.rotation.y = direction === 1 ? Math.PI : 0;
    group.add(mesh);
    traffic.push({ mesh, originZ: oz, direction, speed: 3 + random() * 4 });
  }
  return { group, detailed, proxy, colliders, pedestrians, traffic, region };
}

function spatialBatch(group, size = 180) {
  const tiles = new Map();
  for (const mesh of [...group.children]) {
    if (!mesh.isMesh) continue;
    mesh.geometry.computeBoundingBox();
    const center = mesh.geometry.boundingBox
      .getCenter(new THREE.Vector3())
      .add(mesh.position);
    const key = `${Math.floor(center.x / size)}:${Math.floor(center.z / size)}`;
    if (!tiles.has(key)) {
      const tile = new THREE.Group();
      tiles.set(key, tile);
      group.add(tile);
    }
    tiles.get(key).add(mesh);
  }
  for (const tile of tiles.values()) batch(tile);
  return tiles.size;
}
function contactShadow(width, length) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d");
  const gradient = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
  gradient.addColorStop(0, "rgba(0,0,0,.55)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas),
    mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width, length),
      new THREE.MeshBasicMaterial({
        map: texture,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      }),
    );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.095;
  mesh.renderOrder = 1;
  return mesh;
}
function facadeWindows(data) {
  const transforms = [],
    dummy = new THREE.Object3D();
  for (const building of data.buildings) {
    const ring = building.rings[0];
    for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1],
        b = ring[i],
        dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz);
      if (length < 3.8) continue;
      // Double-sided thin panes straddle the footprint edge without assuming ring winding.
      const count = Math.floor(length / 3.8),
        floors = Math.min(8, Math.floor((building.height - 1) / 3.1));
      for (let floor = 0; floor < floors; floor++)
        for (let j = 0; j < count; j++) {
          if (transforms.length >= 8000) break;
          const t = (j + 0.5) / count;
          dummy.position.set(a.x + dx * t, 2.1 + floor * 3.1, a.z + dz * t);
          dummy.rotation.set(0, Math.atan2(-dz, dx), 0);
          dummy.updateMatrix();
          transforms.push(dummy.matrix.clone());
        }
    }
  }
  const geometry = new THREE.BoxGeometry(1.15, 1.4, 0.09),
    mat = new THREE.MeshStandardMaterial({
      color: 0x31454d,
      roughness: 0.38,
      metalness: 0.2,
    });
  const mesh = new THREE.InstancedMesh(geometry, mat, transforms.length);
  transforms.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.userData.ownedMaterial = true;
  mesh.userData.facadeDetail = true;
  mesh.computeBoundingSphere();
  return addArchitectureDetails(mesh, data);
}
export class World {
  constructor(canvas) {
    this.canvas = canvas;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb7ced5);
    this.scene.fog = new THREE.Fog(0xc6ccba, 180, 1100);
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: !matchMedia("(pointer:coarse)").matches,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(48, 1, 0.1, 2200);
    this.frameBudget = new FrameBudget();
    this.governor = new WorkloadGovernor();
    this.telemetry = new FrameTelemetry();
    this.requestedQuality = "high";
    this.boostLevel = 0;
    this.autoResolution = true;
    this.resolutionScale = 1;
    this.metrics = {
      frameMs: 16.67,
      fps: 60,
      drawCalls: 0,
      triangles: 0,
      scale: 1,
      samples: 0,
    };
    this.sky = new Sky();
    this.sky.scale.setScalar(1800);
    this.sky.material.depthWrite = false;
    this.scene.add(this.sky);
    this.sunDirection = new THREE.Vector3(-0.65, 0.35, -0.67).normalize();
    this.sky.material.uniforms.turbidity.value = 5;
    this.sky.material.uniforms.rayleigh.value = 1.6;
    this.sky.material.uniforms.mieCoefficient.value = 0.005;
    this.sky.material.uniforms.mieDirectionalG.value = 0.8;
    this.forwardVector = new THREE.Vector3();
    this.facadeDetail = true;
    this.ambient = new THREE.HemisphereLight(0xd8e6f2, 0x6b6a4a, 2.1);
    this.scene.add(this.ambient);
    this.sun = new THREE.DirectionalLight(0xffd49b, 3.2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, {
      left: -115,
      right: 115,
      top: 115,
      bottom: -115,
      far: 400,
    });
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.04;
    this.scene.add(this.sun, this.sun.target);
    const pmrem = new THREE.PMREMGenerator(this.renderer),
      room = new RoomEnvironment();
    this.environment = pmrem.fromScene(room, 0.04);
    this.scene.environment = this.environment.texture;
    room.dispose();
    pmrem.dispose();
    this.static = new THREE.Group();
    this.scene.add(this.static);
    this.scenery = [];
    this.chunks = new Map();
    this.colliders = [];
    this.pedestrians = [];
    this.traffic = [];
    this.region = REGIONS[0];
    this.quality = "high";
    this.time = "golden";
    this.weather = "clear";
    this.materialDefaults = new WeakMap();
    this.trafficEnabled = true;
    this.vehicle = "safari";
    this.streamClock = 0;
    this.rainTime = 0;
    this.car = createCar();
    this.player = createHuman(rng(10), 2);
    this.player.visible = false;
    this.scene.add(this.car, this.player);
    this.carContact = contactShadow(3.2, 6);
    this.humanContact = contactShadow(0.95, 0.95);
    this.scene.add(this.carContact, this.humanContact);
    this.marker = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3, 0.1, 8, 40),
      new THREE.MeshBasicMaterial({ color: 0xffd28a }),
    );
    ring.rotation.x = -Math.PI / 2;
    this.marker.add(ring);
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 70, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffce85,
        transparent: true,
        opacity: 0.5,
      }),
    );
    beam.position.y = 35;
    this.marker.add(beam);
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ color: 0xffcc80 }),
    );
    diamond.position.y = 6;
    this.marker.add(diamond);
    this.marker.visible = false;
    this.scene.add(this.marker);
    this.headlights = [];
    for (const side of [-1, 1]) {
      const light = new THREE.SpotLight(0xffe6b0, 0, 85, 0.38, 0.5, 1.2);
      light.userData.side = side;
      this.scene.add(light, light.target);
      this.headlights.push(light);
    }
    this.buildLandscape();
    this.nature = new NatureSystem(this.scene);
    this.nature.plantGroves();
    this.nature.attachCloth(this.player);
    this.nature.load();
    this.shops = buildShops(REGIONS);
    this.pickups = makePickups(REGIONS);
    this.expansion = new ExpansionScenery(this.scene, this.shops, this.pickups);
    this.frontier = new Frontier(this.scene, this.shops);
    this.advanced = new AdvancedWorld(this.scene);
    this.corridorGroup = new THREE.Group();
    this.corridorGroup.visible = false;
    this.scene.add(this.corridorGroup);
    this.corridorTraffic = Array.from({ length: 16 }, (_, i) => {
      const mesh = createRoadVehicle(
        ROAD_VEHICLES[i % ROAD_VEHICLES.length].id,
      );
      mesh.position.set(i % 2 ? 4.4 : -4.4, 0, 15000 + i * 32);
      this.corridorGroup.add(mesh);
      return {
        mesh,
        originZ: 15000,
        direction: i % 2 ? 1 : -1,
        speed: 7 + (i % 5),
        corridor: true,
      };
    });
    this.buildRain();
    this.loadRegion(REGIONS[0]);
    this.resize();
  }
  disposeGroup(group) {
    const textures = new Set(),
      skeletons = new Set();
    group.traverse((object) => {
      if (object.userData.mixer) {
        object.userData.mixer.stopAllAction();
        object.userData.mixer.uncacheRoot(object.userData.mixer.getRoot());
      }
      if (!object.isMesh) return;
      if (
        object.isSkinnedMesh &&
        object.skeleton &&
        !skeletons.has(object.skeleton)
      ) {
        skeletons.add(object.skeleton);
        object.skeleton.dispose();
      }
      if (object.isInstancedMesh) object.dispose();
      if (!object.userData.sharedAsset) object.geometry.dispose();
      if (object.userData.ownedMaterial) object.material.dispose();
      if (!object.userData.sharedAsset && object.material.userData.isSign) {
        textures.add(object.material.map);
        object.material.dispose();
      }
    });
    textures.forEach((texture) => texture.dispose());
    group.clear();
  }
  buildLandscape() {
    const random = rng(8890),
      g = this.static;
    this.roadMaterial = surfaceMaterial("asphalt", 0xc6c6bf);
    for (let z = WORLD_BOUNDS.minZ + 250; z < WORLD_BOUNDS.maxZ; z += 500) {
      const region = nearestRegion(REGIONS, z),
        color =
          region.id === "ladakh"
            ? 0xb1a389
            : region.id === "jaipur"
              ? 0xb2aa7a
              : region.id === "goa"
                ? 0x8c9e64
                : 0x82965d;
      box(
        g,
        3000,
        0.5,
        500,
        0,
        -0.4,
        z,
        surfaceMaterial(region.id === "ladakh" ? "rock" : "grass", color),
        false,
      );
    }
    box(
      g,
      19,
      0.08,
      WORLD_BOUNDS.length,
      0,
      0.015,
      0,
      this.roadMaterial,
      false,
    );
    box(
      g,
      16,
      0.08,
      WORLD_BOUNDS.length,
      -720,
      0.015,
      0,
      this.roadMaterial,
      false,
    );
    for (const r of REGIONS) {
      box(g, 3000, 0.08, 19, 0, 0.02, r.z, this.roadMaterial, false);
    }
    this.roadDashes = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.13, 0.012, 5),
      material(0xe3d9b1),
      192,
    );
    this.roadDashes.frustumCulled = false;
    this.roadDashes.count = 0;
    this.roadDashCell = null;
    this.roadDummy = new THREE.Object3D();
    this.scene.add(this.roadDashes);
    for (const x of [-9.2, 9.2, -727.6, -712.4])
      box(g, 0.12, 0.015, WORLD_BOUNDS.length, x, 0.07, 0, 0xd4cdb1, false);
    box(g, 45, 0.04, WORLD_BOUNDS.length, -1110, -0.03, 0, 0xcfc094, false);
    // Bridges are flat, collision-safe crossings over the river; the central highway stays dry.
    for (const r of REGIONS) {
      box(g, 108, 0.2, 19, 650, 0.07, r.z, 0x8c9284, false);
      for (const side of [-1, 1])
        box(g, 108, 0.65, 0.18, 650, 0.56, r.z + side * 9.2, 0xc4bc9b);
    }
    batch(g);
    // Scenic chunks are culled by distance independently of the streamed urban districts.
    for (let center = -3750; center < 4000; center += 500) {
      const chunk = new THREE.Group();
      g.add(chunk);
      const region = nearestRegion(REGIONS, center);
      for (let i = 0; i < 48; i++) {
        const x = (random() - 0.5) * 2100,
          z = center + (random() - 0.5) * 480;
        if (
          Math.abs(x) < 26 ||
          Math.abs(x + 720) < 24 ||
          REGIONS.some((r) => Math.abs(z - r.z) < 200 && Math.abs(x) < 190) ||
          surfaceAt(x, z, REGIONS) === "water"
        )
          continue;
        if (region.id === "goa" || region.id === "mumbai")
          palm(chunk, x, z, 8 + random() * 7, random);
        else broadTree(chunk, x, z, 6 + random() * 11, random);
      }
      // Guardrails and road reflectors fill the route between settlements.
      for (let z = center - 240; z < center + 250; z += 24) {
        if (REGIONS.some((r) => Math.abs(r.z - z) < 210)) continue;
        for (const x of [-12, 12]) {
          cylinder(chunk, 0.04, 0.06, 1, x, 0.5, z, 0xa8aa92, 5);
          box(chunk, 0.3, 0.2, 0.08, x, 0.9, z, 0xe7ba75);
        }
      }
      batch(chunk);
      this.scenery.push({ group: chunk, z: center });
    }
    // Flat 50 km composite corridor; dense town content remains in the central 8 km.
    for (const z of [WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ]) {
      for (const x of [-14, 14])
        cylinder(g, 0.25, 0.35, 8, x, 4, z, 0x6e7868, 8);
      box(g, 29, 1.8, 0.4, 0, 7.6, z, 0x354e40);
      sign(
        g,
        z < 0 ? "NORTH GATE · KM 0" : "SOUTH GATE · KM 50",
        25,
        1.3,
        0,
        7.6,
        z + (z < 0 ? -0.25 : 0.25),
        "#eed7ac",
        "#354e40",
        z < 0 ? Math.PI : 0,
      );
    }
    for (const r of REGIONS) {
      for (const direction of [-1, 1]) {
        const z = r.z + direction * 270;
        for (const x of [-13, 13])
          cylinder(g, 0.09, 0.12, 6, x, 3, z, 0x6e7764, 7);
        box(g, 27, 2, 0.18, 0, 6, z, 0x3c5e4b);
        sign(
          g,
          `${r.name.toUpperCase()} · ${((r.z - WORLD_BOUNDS.minZ) / 1000).toFixed(1)} KM`,
          24,
          1.5,
          0,
          6,
          z + (direction === 1 ? 0.15 : -0.15),
          "#ecdeb8",
          "#3c5e4b",
          direction === 1 ? 0 : Math.PI,
        );
      }
    }
    // Do not batch landscape chunks together: each needs its own culling bounds.
  }
  buildRain() {
    const random = rng(119),
      points = [];
    for (let i = 0; i < 900; i++) {
      const x = (random() - 0.5) * 75,
        y = random() * 45,
        z = (random() - 0.5) * 75;
      points.push(x, y, z, x - 0.1, y - 0.8, z);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(points, 3),
    );
    this.rain = new THREE.LineSegments(
      geometry,
      new THREE.LineBasicMaterial({
        color: 0xc9e3e4,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      }),
    );
    this.rain.visible = false;
    this.rain.frustumCulled = false;
    this.scene.add(this.rain);
  }
  loadRegion(region) {
    if (this.customMap) this.clearImportedMap();
    this.region = region;
    this.car.position.set(region.x - 4, 0, region.z + 61);
    this.car.rotation.y = 0;
    this.player.position.copy(this.car.position);
    this.updateStreaming(this.car.position, true);
    this.updateLight();
  }
  updateStreaming(position, force = false) {
    if (this.customMap) return;
    for (const region of REGIONS) {
      const distance = Math.abs(position.z - region.z);
      if (distance < 870 && !this.chunks.has(region.id)) {
        const chunk = createDistrict(region, this.roadMaterial);
        chunk.detailed.visible = this.quality !== "low";
        chunk.proxy.visible = this.quality === "low";
        this.chunks.set(region.id, chunk);
        this.scene.add(chunk.group);
      } else if (distance > 1250 && this.chunks.has(region.id)) {
        const chunk = this.chunks.get(region.id);
        this.scene.remove(chunk.group);
        this.disposeGroup(chunk.group);
        this.chunks.delete(region.id);
      }
    }
    this.colliders = [...this.chunks.values()].flatMap(
      (chunk) => chunk.colliders,
    );
    this.pedestrians = [...this.chunks.values()].flatMap(
      (chunk) => chunk.pedestrians,
    );
    this.traffic = [...this.chunks.values()]
      .flatMap((chunk) => chunk.traffic)
      .concat(this.corridorTraffic || []);
    this.scenery.forEach(
      (chunk) =>
        (chunk.group.visible =
          Math.abs(position.z - chunk.z) <
          (this.quality === "low" ? 450 : 800)),
    );
    this.photoScenery?.forEach(
      (chunk) =>
        (chunk.group.visible =
          this.quality !== "low" &&
          Math.abs(position.z - chunk.z) < 850 &&
          Math.abs(position.x + 1025) < 600),
    );
    this.region = nearestRegion(REGIONS, position.z);
  }
  setPlayerBody(body = "female") {
    if ((this.player.userData.body || "female") === body) return true;
    const next =
      body === "original"
        ? createOriginalHuman()
        : body === "male"
          ? createImportedMale()
          : createImportedHuman();
    if (!next) return false;
    next.userData.body = body;
    next.position.copy(this.player.position);
    next.rotation.copy(this.player.rotation);
    next.visible = this.player.visible;
    this.player.removeFromParent();
    this.disposeGroup(this.player);
    this.player = next;
    this.scene.add(next);
    this.nature.attachCloth(next);
    return true;
  }
  nearestTraffic(position, radius = 6) {
    return (
      this.traffic
        .filter(
          (c) =>
            c.mesh.visible && c.mesh.position.distanceTo(position) < radius,
        )
        .sort(
          (a, b) =>
            a.mesh.position.distanceToSquared(position) -
            b.mesh.position.distanceToSquared(position),
        )[0] || null
    );
  }
  takeTraffic(actor) {
    // Move the old player vehicle into this traffic slot; no shared GLB geometry is disposed.
    const old = this.car;
    this.car = actor.mesh;
    actor.mesh = old;
    const oldType = this.vehicle;
    this.vehicle = this.car.userData.vehicleType || "ambassador";
    actor.mesh.userData.vehicleType = oldType;
    this.scene.add(this.car);
    actor.mesh.removeFromParent();
    const chunk = [...this.chunks.values()].find((c) =>
      c.traffic.includes(actor),
    );
    if (chunk) chunk.group.add(actor.mesh);
    actor.originZ = old.position.z;
    actor.lane = old.position.x;
    actor.speed = 0;
    this.activeTraffic?.delete(this.car);
    return this.vehicle;
  }
  upgradeModels() {
    if (this.vehicle === "safari") this.setVehicle(this.vehicle);
    const player = createImportedHuman();
    if (player) {
      player.position.copy(this.player.position);
      player.rotation.copy(this.player.rotation);
      player.visible = this.player.visible;
      this.scene.remove(this.player);
      this.disposeGroup(this.player);
      this.player = player;
      this.scene.add(player);
      this.nature.attachCloth(player);
    }
    for (const chunk of this.chunks.values())
      for (const [index, pedestrian] of chunk.pedestrians.entries()) {
        const model = createImportedHuman(
          pedestrian.mesh.userData.phase,
          index,
        );
        if (!model) continue;
        model.userData.identity = pedestrian.mesh.userData.identity;
        if (model.userData.identity)
          setHumanOutfit(
            model,
            model.userData.identity.shirt,
            model.userData.identity.trousers,
          );
        model.position.copy(pedestrian.mesh.position);
        model.rotation.copy(pedestrian.mesh.rotation);
        chunk.group.remove(pedestrian.mesh);
        this.disposeGroup(pedestrian.mesh);
        pedestrian.mesh = model;
        chunk.group.add(model);
      }
    this.setQuality(this.quality);
    this.addPhotographicScenery();
  }
  importGeoData(data) {
    // Construct before mutating the current scene: invalid geometry leaves play intact.
    const group = new THREE.Group();
    box(
      group,
      3000,
      0.2,
      8000,
      0,
      -0.2,
      0,
      surfaceMaterial("grass", data.cityId ? 0xa1a592 : 0xc3c6ac),
      false,
    );
    const asphalt = surfaceMaterial("asphalt", 0xc6c6bf);
    for (const road of data.roads) {
      const positions = [],
        uvs = [],
        indices = [];
      road.points.forEach((p, i) => {
        const before = road.points[Math.max(0, i - 1)],
          after = road.points[Math.min(road.points.length - 1, i + 1)];
        const dx = after.x - before.x,
          dz = after.z - before.z,
          len = Math.hypot(dx, dz) || 1,
          nx = ((-dz / len) * road.width) / 2,
          nz = ((dx / len) * road.width) / 2;
        positions.push(p.x + nx, 0.025, p.z + nz, p.x - nx, 0.025, p.z - nz);
        uvs.push(
          (p.x + nx) / 3,
          (p.z + nz) / 3,
          (p.x - nx) / 3,
          (p.z - nz) / 3,
        );
        if (i) {
          const a = (i - 1) * 2,
            b = i * 2;
          indices.push(a, b, a + 1, b, b + 1, a + 1);
        }
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(positions, 3),
      );
      geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
      geometry.setIndex(indices);
      geometry.computeVertexNormals();
      // Road winding is normalized explicitly because source line direction varies.
      const normal = geometry.attributes.normal;
      if (normal.getY(0) < 0) {
        for (let i = 0; i < indices.length; i += 3)
          [indices[i + 1], indices[i + 2]] = [indices[i + 2], indices[i + 1]];
        geometry.setIndex(indices);
        geometry.computeVertexNormals();
      }
      const mesh = new THREE.Mesh(geometry, asphalt);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    const shapeOf = (rings) => {
      const shape = new THREE.Shape(
        rings[0].map((p) => new THREE.Vector2(p.x, -p.z)),
      );
      for (const ring of rings.slice(1))
        shape.holes.push(
          new THREE.Path(ring.map((p) => new THREE.Vector2(p.x, -p.z))),
        );
      return shape;
    };
    for (const [buildingIndex, building] of data.buildings.entries()) {
      const geometry = new THREE.ExtrudeGeometry(shapeOf(building.rings), {
        depth: building.height,
        bevelEnabled: false,
      });
      geometry.rotateX(-Math.PI / 2);
      metricBoxUV(geometry, 3);
      const mesh = new THREE.Mesh(
        geometry,
        surfaceMaterial(
          buildingIndex % 5 === 0 ? "brick" : "plaster",
          [0xd2b390, 0xc8c5b4, 0xb9b2a3, 0xc2b8a5][buildingIndex % 4],
        ),
      );
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const water of data.waters) {
      const geometry = new THREE.ShapeGeometry(shapeOf(water.rings));
      geometry.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(
        geometry,
        createWaterMaterial(this.frontier.waterTime),
      );
      mesh.position.y = 0.01;
      group.add(mesh);
    }
    // Indexed roads and non-indexed extrusions are batched independently by material.
    this.cityTileCount = spatialBatch(group);
    const windows = facadeWindows(data);
    group.add(windows);
    this.cityWindows = windows;
    if (this.customMap) this.clearImportedMap();
    this.customMap = data;
    this.importedGroup = group;
    this.cityWindows = windows;
    windows.visible = this.facadeDetail && this.quality !== "low";
    this.static.visible = false;
    this.advanced.group.visible = false;
    this.corridorGroup.visible = false;
    this.advanced.defense = { time: 0, cooldown: 0, alert: false };
    this.advanced.inside = false;
    this.chunks.forEach((c) => (c.group.visible = false));
    this.photoScenery?.forEach((c) => (c.group.visible = false));
    this.scene.add(group);
    this.car.position.set(data.spawn.x, 0, data.spawn.z);
    this.car.rotation.y = data.spawn.heading;
    this.player.position.copy(this.car.position);
    this.marker.visible = false;
    this.updateLight();
  }
  clearImportedMap() {
    this.scene.remove(this.importedGroup);
    this.disposeGroup(this.importedGroup);
    this.importedGroup = null;
    this.customMap = null;
    this.static.visible = true;
    this.chunks.forEach((c) => (c.group.visible = true));
  }
  surfaceAt(x, z) {
    return this.customMap
      ? geoSurfaceAt(this.customMap, x, z)
      : this.advanced?.roadAt(x, z)
        ? "road"
        : surfaceAt(x, z, REGIONS);
  }
  async loadPhotographicLighting() {
    try {
      const hdr = await new RGBELoader().loadAsync(
        "/realism/venice-sunset.hdr",
      );
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const generator = new THREE.PMREMGenerator(this.renderer),
        environment = generator.fromEquirectangular(hdr);
      this.scene.environment = environment.texture;
      this.environment.dispose();
      this.environment = environment;
      hdr.dispose();
      generator.dispose();
      this.lightingSource = "photographic-hdri";
    } catch (error) {
      this.lightingSource = "generated-fallback";
      console.warn("HDR lighting fallback", error);
    }
    return this.lightingSource;
  }
  addPhotographicScenery() {
    this.photoScenery = [];
  } // Flat world: cliffs disabled.
  vehicleThumbnail() {
    if (!this.car.userData.imported) return null;
    // Reuse the existing frame and its compiled PBR shaders. A separate renderer or
    // synchronous render-target readback can stall software/mobile GPUs for seconds.
    this.renderer.render(this.scene, this.camera);
    const bounds = new THREE.Box3().setFromObject(this.car),
      points = [];
    for (const x of [bounds.min.x, bounds.max.x])
      for (const y of [bounds.min.y, bounds.max.y])
        for (const z of [bounds.min.z, bounds.max.z])
          points.push(new THREE.Vector3(x, y, z).project(this.camera));
    const w = this.canvas.width,
      h = this.canvas.height;
    const left = Math.max(
        0,
        Math.min(...points.map((p) => ((p.x + 1) * w) / 2)) - 25,
      ),
      right = Math.min(
        w,
        Math.max(...points.map((p) => ((p.x + 1) * w) / 2)) + 25,
      );
    const top = Math.max(
        0,
        Math.min(...points.map((p) => ((1 - p.y) * h) / 2)) - 20,
      ),
      bottom = Math.min(
        h,
        Math.max(...points.map((p) => ((1 - p.y) * h) / 2)) + 20,
      );
    if (right - left < 5 || bottom - top < 5) return null;
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 300;
    const context = canvas.getContext("2d");
    context.fillStyle = "#212d23";
    context.fillRect(0, 0, 600, 300);
    const scale = Math.min(600 / (right - left), 300 / (bottom - top)),
      width = (right - left) * scale,
      height = (bottom - top) * scale;
    context.drawImage(
      this.canvas,
      left,
      top,
      right - left,
      bottom - top,
      (600 - width) / 2,
      (300 - height) / 2,
      width,
      height,
    );
    return canvas.toDataURL("image/png");
  }
  setVehicle(id) {
    const old = this.car,
      position = old.position.clone(),
      angle = old.rotation.y,
      paint = old.userData.paints?.[0]?.color.getHex();
    this.scene.remove(old);
    this.disposeGroup(old);
    this.car = createCar(
      id,
      paint,
      true,
      this.quality === "low" && this.carDetail !== "original"
        ? "mobile"
        : "full",
    );
    this.applyAssetQuality(this.car);
    this.car.position.copy(position);
    this.car.rotation.y = angle;
    this.scene.add(this.car);
    this.vehicle = id;
  }
  updateLight() {
    const p = this.player.visible ? this.player.position : this.car.position;
    this.sun.position.copy(this.sunDirection).multiplyScalar(150).add(p);
    this.sun.target.position.set(p.x, 0, p.z);
    this.sun.target.updateMatrixWorld();
    const angle = this.car.rotation.y,
      forward = this.forwardVector.set(-Math.sin(angle), 0, -Math.cos(angle));
    for (const light of this.headlights) {
      const side = light.userData.side;
      light.position.set(
        this.car.position.x + side * 0.72 * Math.cos(angle) + forward.x * 1.8,
        0.65,
        this.car.position.z - side * 0.72 * Math.sin(angle) + forward.z * 1.8,
      );
      light.target.position.copy(light.position).addScaledVector(forward, 35);
      light.target.position.y = 0.1;
      light.intensity =
        this.time === "night" ? 65 : this.weather === "rain" ? 12 : 0;
      light.target.updateMatrixWorld();
    }
  }
  setTime(value) {
    this.time = value;
    const night = value === "night",
      noon = value === "noon";
    this.scene.background.set(night ? 0x142735 : noon ? 0x9dc4db : 0xb7ced5);
    this.scene.fog.color.set(night ? 0x253b43 : noon ? 0xc2d2c8 : 0xc6ccba);
    this.ambient.intensity = night ? 0.45 : 2.1;
    this.sun.intensity = night ? 0.5 : noon ? 3.8 : 3.2;
    this.sun.color.set(night ? 0x9bbcd9 : noon ? 0xfff2d7 : 0xffd49b);
    this.renderer.toneMappingExposure = night ? 0.95 : 1.02;
    this.scene.environmentIntensity = night ? 0.3 : 1;
    this.sunDirection
      .set(
        ...(night
          ? [-0.65, 0.55, -0.4]
          : noon
            ? [-0.2, 0.94, -0.25]
            : [-0.65, 0.35, -0.67]),
      )
      .normalize();
    this.sky.material.uniforms.sunPosition.value.copy(this.sunDirection);
    this.sky.visible = !night && this.quality !== "low";
  }
  setWeather(value) {
    this.weather = value;
    this.rain.visible = value === "rain";
    this.roadMaterial.roughness = value === "rain" ? 0.28 : 0.95;
    this.roadMaterial.metalness = value === "rain" ? 0.18 : 0;
    this.scene.fog.near = value === "rain" ? 65 : 180;
    this.scene.fog.far = value === "rain" ? 480 : 1100;
    this.sky.material.uniforms.turbidity.value = value === "rain" ? 12 : 5;
    this.sky.material.uniforms.rayleigh.value = value === "rain" ? 0.7 : 1.6;
  }
  applyAssetQuality(root) {
    const seen = new Set();
    root.traverse((object) => {
      const material = object.material;
      if (!material?.isMeshStandardMaterial || seen.has(material)) return;
      seen.add(material);
      if (!this.materialDefaults.has(material))
        this.materialDefaults.set(material, {
          normalMap: material.normalMap,
          clearcoat: material.clearcoat,
          iridescence: material.iridescence,
        });
      const defaults = this.materialDefaults.get(material),
        low = this.quality === "low";
      const normalMap = low ? null : defaults.normalMap,
        clearcoat = low ? 0 : defaults.clearcoat,
        iridescence = low ? 0 : defaults.iridescence;
      if (
        material.normalMap !== normalMap ||
        material.clearcoat !== clearcoat ||
        material.iridescence !== iridescence
      ) {
        material.normalMap = normalMap;
        material.clearcoat = clearcoat;
        material.iridescence = iridescence;
        material.needsUpdate = true;
      }
    });
  }
  setQuality(value, automatic = false) {
    if (!automatic) {
      this.requestedQuality = value;
      this.governor.reset();
      this.boostLevel = 0;
    }
    const previous = this.quality;
    this.quality = value;
    visualBudget.value = value === "low" ? 0 : 1;
    this.nature?.setQuality(value);
    setSurfaceQuality(value);
    this.basePixelRatio =
      value === "low"
        ? matchMedia("(pointer:coarse)").matches
          ? 0.85
          : 1
        : Math.min(devicePixelRatio, value === "medium" ? 1.25 : 1.5);
    this.frameBudget.reset();
    this.resolutionScale = 1;
    this.renderer.setPixelRatio(this.basePixelRatio);
    this.sky.visible = value !== "low" && this.time !== "night";
    if (this.cityWindows)
      this.cityWindows.visible = this.facadeDetail && value !== "low";
    const shadows = value === "high",
      changed = this.renderer.shadowMap.enabled !== shadows;
    this.renderer.shadowMap.enabled = shadows;
    this.applyAssetQuality(this.scene);
    if (changed) {
      const seen = new Set();
      this.scene.traverse((object) => {
        if (object.material && !seen.has(object.material)) {
          seen.add(object.material);
          object.material.needsUpdate = true;
        }
      });
    }
    if (
      previous !== value &&
      this.car?.userData.imported &&
      this.vehicle === "safari"
    )
      this.setVehicle("safari");
    if (
      value !== "low" &&
      this.car?.userData.meshDetail === "mobile" &&
      !this.carLODRequest
    ) {
      this.carLODRequest = loadCarDetail(this.carDetail || "optimized")
        .then((ok) => {
          if (ok && this.quality !== "low" && this.vehicle === "safari")
            this.setVehicle("safari");
        })
        .catch(() => {
          this.metrics.assetFallback = true;
        })
        .finally(() => {
          this.carLODRequest = null;
        });
    }
    document.body.classList.toggle("performance-mode", value === "low");
    for (const chunk of this.chunks.values()) {
      chunk.detailed.visible = value !== "low";
      chunk.proxy.visible = value === "low";
    }
    this.resize();
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.renderer.setSize(rect.width, rect.height, false);
    this.camera.aspect = rect.width / rect.height;
    this.camera.updateProjectionMatrix();
  }
  obstacleHeight(x, z) {
    let height = !this.customMap ? this.frontier?.heightAt(x, z, 2) || 0 : 0;
    if (!this.customMap)
      height = Math.max(height, this.advanced?.heightAt(x, z, 2, true) || 0);
    if (this.surfaceAt(x, z) === "water") height = Math.max(height, 1);
    for (const c of this.colliders)
      if (Math.abs(x - c.x) < c.w / 2 + 2 && Math.abs(z - c.z) < c.d / 2 + 2)
        height = Math.max(height, c.h || 25);
    if (this.shops?.some((s) => Math.abs(x - s.x) < 9 && Math.abs(z - s.z) < 8))
      height = Math.max(height, 5);
    if (this.nature.collides(x, z, 2)) height = Math.max(height, 9);
    return height;
  }
  collides(x, z, radius = 1.2) {
    if (!this.customMap && this.advanced?.heightAt(x, z, radius) > 0)
      return true;
    if (!this.customMap && this.frontier?.heightAt(x, z, radius) > 0)
      return true;
    if (
      !this.customMap &&
      this.shops?.some(
        (s) => Math.abs(x - s.x) < 6 + radius && Math.abs(z - s.z) < 5 + radius,
      )
    )
      return true;
    if (this.customMap?.cityId) {
      const b = this.customMap.extent;
      if (
        x < b.minX + radius ||
        x > b.maxX - radius ||
        z < b.minZ + radius ||
        z > b.maxZ - radius
      )
        return true;
    }
    return (
      !inWorldBounds(x, z, radius) ||
      this.surfaceAt(x, z) === "water" ||
      (!this.customMap && this.nature.collides(x, z, radius)) ||
      (this.customMap
        ? geoCollides(this.customMap, x, z, radius)
        : this.colliders.some(
            (c) =>
              Math.abs(x - c.x) < c.w / 2 + radius &&
              Math.abs(z - c.z) < c.d / 2 + radius,
          ))
    );
  }
  animate(dt, t, playerPosition, locomotion = "idle", speed = 0) {
    const longRoad =
      !this.customMap &&
      Math.abs(nearestRegion(REGIONS, playerPosition.z).z - playerPosition.z) >
        550;
    this.corridorGroup.visible = longRoad;
    const cell = Math.floor(playerPosition.z / 120);
    if (longRoad && cell !== this.corridorCell) {
      this.corridorCell = cell;
      for (const [i, a] of this.corridorTraffic.entries()) {
        a.originZ = playerPosition.z;
        a.mesh.position.set(
          a.direction > 0 ? 4.4 : -4.4,
          0,
          THREE.MathUtils.clamp(
            playerPosition.z - 280 + i * 36,
            WORLD_BOUNDS.minZ + 5,
            WORLD_BOUNDS.maxZ - 5,
          ),
        );
        a.mesh.rotation.y = a.direction > 0 ? Math.PI : 0;
      }
    }

    this.roadDashes.visible = !this.customMap;
    const dashCell = Math.floor(playerPosition.z / 12),
      dashCount = this.quality === "low" ? 64 : 192;
    if (dashCell !== this.roadDashCell || dashCount !== this.roadDashes.count) {
      this.roadDashCell = dashCell;
      this.roadDashes.count = 0;
      for (let i = 0; i < dashCount; i++) {
        const z = (dashCell + i - dashCount / 2) * 12 + 4;
        if (z < WORLD_BOUNDS.minZ || z > WORLD_BOUNDS.maxZ) continue;
        this.roadDummy.position.set(0, 0.065, z);
        this.roadDummy.updateMatrix();
        this.roadDashes.setMatrixAt(
          this.roadDashes.count++,
          this.roadDummy.matrix,
        );
      }
      this.roadDashes.instanceMatrix.needsUpdate = true;
    }

    this.nature.update(dt, t, playerPosition, {
      rain: this.weather === "rain",
      customMap: !!this.customMap,
      speed: Math.abs(speed),
    });
    this.streamClock += dt;
    if (this.streamClock > 0.3) {
      this.streamClock = 0;
      this.updateStreaming(playerPosition);
    }
    this.actorBudgetClock = (this.actorBudgetClock || 0) + dt;
    if (this.actorBudgetClock > 0.35 || !this.activePedestrians) {
      this.actorBudgetClock = 0;
      const limits =
        this.quality === "low"
          ? [this.boostLevel === 2 ? 1 : 2, 2]
          : this.quality === "medium"
            ? [10, 10]
            : [20, 16];
      const nearby = (items) =>
        [...items]
          .filter((a) => !a.corridor || this.corridorGroup.visible)
          .sort(
            (a, b) =>
              a.mesh.position.distanceToSquared(playerPosition) -
              b.mesh.position.distanceToSquared(playerPosition),
          );
      this.activePedestrians = new Set(
        nearby(this.pedestrians)
          .slice(0, limits[0])
          .map((p) => p.mesh),
      );
      this.activeTraffic = new Set(
        nearby(this.traffic)
          .slice(0, limits[1])
          .map((c) => c.mesh),
      );
    }
    for (const pedestrian of this.customMap ? [] : this.pedestrians) {
      const { mesh } = pedestrian;
      const distance = mesh.position.distanceTo(playerPosition);
      mesh.visible =
        this.activePedestrians.has(mesh) &&
        distance < (this.quality === "low" ? 75 : 180);
      if (!mesh.visible) continue;
      const status = mesh.userData;
      if (status.stunRemaining > 0) {
        status.stunRemaining = Math.max(0, status.stunRemaining - dt);
        mesh.rotation.z = 0.65;
        if (!status.stunRemaining) {
          mesh.rotation.z = 0;
          status.combatHP = 3;
        }
        continue;
      }
      if (distance > 2.3 && !(status.retaliate > 0))
        mesh.position.z += pedestrian.speed * dt * pedestrian.direction;
      if (Math.abs(mesh.position.z - pedestrian.originZ) > 172 && distance > 70)
        mesh.position.z = pedestrian.originZ - 172 * pedestrian.direction;
      const data = mesh.userData;
      if (data.mixer) {
        data.animationDebt = (data.animationDebt || 0) + dt;
        const interval = distance > 65 ? 0.1 : distance > 30 ? 1 / 30 : 0;
        if (data.animationDebt >= interval) {
          animateHuman(
            mesh,
            data.animationDebt,
            distance > 2.3 ? "walk" : "idle",
            distance > 2.3 ? pedestrian.speed : 0,
          );
          data.animationDebt = 0;
        }
      } else {
        data.legs.forEach(
          (leg, i) =>
            (leg.rotation.x =
              Math.sin(t * 4 + data.phase + i * Math.PI) * 0.35),
        );
        data.arms.forEach(
          (arm, i) =>
            (arm.rotation.x =
              Math.sin(t * 4 + data.phase + i * Math.PI) * -0.25),
        );
      }
    }
    if (this.player.visible) animateHuman(this.player, dt, locomotion, speed);
    this.carContact.position.set(
      this.car.position.x,
      0.095,
      this.car.position.z,
    );
    this.carContact.rotation.z = -this.car.rotation.y;
    this.humanContact.position.set(
      this.player.position.x,
      0.1,
      this.player.position.z,
    );
    this.humanContact.visible = this.player.visible;
    this.car.visible =
      !this.player.visible ||
      this.car.position.distanceToSquared(playerPosition) < 180 * 180;
    this.carContact.visible = this.car.visible && this.car.position.y < 2;
    for (const car of this.customMap ? [] : this.traffic) {
      car.mesh.visible =
        this.trafficEnabled &&
        this.activeTraffic.has(car.mesh) &&
        car.mesh.position.distanceTo(playerPosition) <
          (this.quality === "low" ? 95 : 180);
      if (!car.mesh.visible) continue;
      if (car.corridor)
        car.mesh.position.z = THREE.MathUtils.clamp(
          car.mesh.position.z,
          WORLD_BOUNDS.minZ + 4,
          WORLD_BOUNDS.maxZ - 4,
        );
      if (car.mesh.position.distanceTo(playerPosition) > 8)
        car.mesh.position.z += car.direction * car.speed * dt;
      if (
        Math.abs(car.mesh.position.z - car.originZ) > 210 &&
        car.mesh.position.distanceTo(playerPosition) > 70
      )
        car.mesh.position.z = car.originZ - 210 * car.direction;
      car.mesh.userData.wheels.forEach(
        (wheel) => (wheel.rotation.x += dt * car.speed * 2),
      );
    }
    if (this.marker.visible) {
      this.marker.children[2].rotation.y = t;
      this.marker.children[2].position.y = 6 + Math.sin(t * 2) * 0.4;
    }
    this.rain.position.set(playerPosition.x, 0, playerPosition.z);
    if (this.weather === "rain") {
      const a = this.rain.geometry.attributes.position;
      for (let i = 1; i < a.array.length; i += 3) {
        a.array[i] -= dt * 25;
        const wind = this.nature.uniforms.natureWind.value;
        a.array[i - 1] += wind.x * dt;
        a.array[i + 1] += wind.y * dt;
        if (a.array[i - 1] > 45) a.array[i - 1] -= 90;
        if (a.array[i - 1] < -45) a.array[i - 1] += 90;
        if (a.array[i + 1] > 45) a.array[i + 1] -= 90;
        if (a.array[i + 1] < -45) a.array[i + 1] += 90;
        if (a.array[i] < 0) a.array[i] += 45;
      }
      a.needsUpdate = true;
    }
    this.car.userData.exhausts?.forEach(
      (e) =>
        (e.scale.z =
          1 +
          Math.min(1, Math.abs(speed) / 100) * 0.7 +
          Math.sin(t * 21) * 0.08),
    );
    this.car.userData.propellers?.forEach((p) => (p.rotation.z += dt * 35));
    this.car.userData.rotors?.forEach((rotor) => (rotor.rotation.y += dt * 22));
    this.updateLight();
  }
  updateFrameBudget(seconds, active = true) {
    if (active !== this.wasActive) {
      this.telemetry.reset();
      this.wasActive = active;
    }
    if (!active) return;
    const level = this.autoResolution
      ? this.governor.sample(seconds, this.targetFPS || 60)
      : 0;
    if (level !== this.boostLevel) {
      this.boostLevel = level;
      const effective =
        level === 2
          ? "low"
          : level === 1
            ? this.requestedQuality === "high"
              ? "medium"
              : "low"
            : this.requestedQuality;
      if (effective !== this.quality) this.setQuality(effective, true);
    }
    const sampled = this.frameBudget.sample(seconds, this.targetFPS || 60);
    const scale = this.autoResolution
      ? Math.min(sampled, level === 2 ? 0.6 : level === 1 ? 0.8 : 1)
      : 1;
    this.metrics.samples = this.frameBudget.samples;
    this.metrics.frameMs = this.frameBudget.averageMs;
    if (Math.abs(scale - this.resolutionScale) > 0.025) {
      this.resolutionScale = scale;
      this.renderer.setPixelRatio(this.basePixelRatio * scale);
      this.resize();
    }
    Object.assign(this.metrics, this.telemetry.snapshot(), {
      scale: this.resolutionScale,
      boostLevel: level,
      effectiveQuality: this.quality,
      meshDetail: this.car.userData.meshDetail || "procedural",
    });
    this.metrics.fps = this.metrics.renderFPS;
  }
  render() {
    const now = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.telemetry.rendered(now, performance.now() - now);
    this.metrics.drawCalls = this.renderer.info.render.calls;
    this.metrics.triangles = this.renderer.info.render.triangles;
  }
}
