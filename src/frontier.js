import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { WORLD_BOUNDS, inWorldBounds } from "./world-map.js";

// Original fictional vehicles and locations. None are brand replicas or surveyed sites.
export const AIRPORT = Object.freeze({
  x: 960,
  z: 6500,
  length: 2200,
  width: 56,
});
export const SERVICES = Object.freeze([
  { id: "airport", name: "Open Roads Airport", x: 800, z: 7450, heading: 0 },
  {
    id: "hospital",
    name: "Seva Community Hospital",
    x: 360,
    z: 442,
    heading: Math.PI,
  },
  { id: "dock", name: "River Boat Club", x: 590, z: 4200, heading: 0 },
]);
export const AIRCRAFT = Array.from({ length: 10 }, (_, i) => ({
  id: `plane-${i + 1}`,
  name: [
    "Kite Trainer",
    "Monsoon Twin",
    "Coastal Courier",
    "Marigold Commuter",
    "River Surveyor",
    "Sky Ambulance",
    "Lotus Explorer",
    "Deccan Shuttle",
    "Sunbird Sport",
    "Horizon Express",
  ][i],
  type: "Original fixed-wing model · arcade flight",
  label: "FICTIONAL AIRCRAFT",
  color: new THREE.Color().setHSL(i / 10, 0.45, 0.52).getHex(),
  maxSpeed: 80 + i * 4,
  acceleration: 8,
  handling: 0.8,
  speed: Math.round((80 + i * 4) * 3.6),
  grip: "FLIGHT",
  aircraft: true,
  variant: i,
}));
export const BOAT = {
  id: "boat",
  name: "River Launch",
  type: "Original 3D motorboat · water only",
  label: "RIVER BOAT",
  color: 0xd8c69c,
  maxSpeed: 22,
  acceleration: 5,
  handling: 1.4,
  speed: 79,
  grip: "WATER",
};
export const isAircraft = (id) => AIRCRAFT.some((a) => a.id === id);
export const isAirborneRide = (id) => id === "helicopter" || isAircraft(id);
export const RIVERS = [
  "Ganga",
  "Yamuna",
  "Brahmaputra",
  "Indus",
  "Sutlej",
  "Beas",
  "Ravi",
  "Chenab",
  "Jhelum",
  "Narmada",
  "Tapi",
  "Godavari",
  "Krishna",
  "Kaveri",
  "Mahanadi",
  "Sabarmati",
].map((name, i) => ({
  name,
  minZ: -25000 + i * 3125,
  maxZ: -25000 + (i + 1) * 3125,
}));
export const riverAt = (z) =>
  RIVERS.find((r) => z >= r.minZ && z <= r.maxZ)?.name || "Coastal water";
// A continuous invented channel with named reaches, NOT geographic river data.
export function navigableWater(x, z, radius = 0) {
  return (
    inWorldBounds(x, z, radius) &&
    ((x > 610 + radius && x < 690 - radius) || x < -1120 - radius)
  );
}
export const EQUIPMENT = Array.from({ length: 100 }, (_, i) => ({
  id: `stun-${i + 1}`,
  name: `${["Pulse Sidearm", "Arc Carbine", "Beacon Projector", "Rescue Launcher", "Ion Scout"][Math.floor(i / 20)]} · Finish ${(i % 20) + 1}`,
  price: 60 + Math.floor(i / 20) * 30,
  family: Math.floor(i / 20),
  finish: i % 20,
}));
export function flightStep(altitude, speed, climb, dt, floor, fixedWing) {
  const canLift = !fixedWing || speed >= 32;
  const vertical =
    climb > 0
      ? canLift
        ? 18
        : 0
      : climb < 0
        ? -14
        : fixedWing && speed < 26 && altitude > 0.1
          ? -10
          : 0;
  const next = THREE.MathUtils.clamp(
    altitude + vertical * dt,
    0,
    fixedWing ? 800 : 200,
  );
  return {
    altitude: next,
    blocked: next < floor + (floor > 0 ? 3 : 0),
    canLift,
  };
}

// Merge static meshes by material, retaining explicitly excluded articulated parts.
function flatten(group, excluded = new Set()) {
  group.updateMatrixWorld(true);
  const inverse = group.matrixWorld.clone().invert(),
    batches = new Map(),
    remove = [];
  group.traverse((o) => {
    if (!o.isMesh || excluded.has(o)) return;
    const geometry = o.geometry.clone();
    geometry.applyMatrix4(
      new THREE.Matrix4().multiplyMatrices(inverse, o.matrixWorld),
    );
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(geometry);
    remove.push(o);
  });
  for (const o of remove) {
    o.removeFromParent();
    o.geometry.dispose();
  }
  for (const [material, geos] of batches) {
    const geometry = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (geometry) {
      const m = new THREE.Mesh(geometry, material);
      m.castShadow = true;
      m.receiveShadow = true;
      m.userData.ownedMaterial = true;
      group.add(m);
    }
  }
}
function label(parent, text, x, y, z, width = 10) {
  if (typeof document === "undefined") return;
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const c = canvas.getContext("2d");
  c.fillStyle = "#213e42";
  c.fillRect(0, 0, 512, 128);
  c.fillStyle = "#f5dfb4";
  c.font = "bold 30px sans-serif";
  c.textAlign = "center";
  c.fillText(text, 256, 75, 490);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.MeshBasicMaterial({ map: tex });
  material.userData.isSign = true;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width / 4), material);
  m.position.set(x, y, z);
  m.rotation.y = 0;
  parent.add(m);
}
function builder(root) {
  const mat = (color, extra = {}) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      metalness: 0.1,
      ...extra,
    });
  const mesh = (geo, material, x = 0, y = 0, z = 0, parent = root) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    m.userData.ownedMaterial = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d, x, y, z, material, parent) =>
    mesh(new THREE.BoxGeometry(w, h, d), material, x, y, z, parent);
  const ellipsoid = (rx, ry, rz, x, y, z, material, parent) => {
    const m = mesh(
      new THREE.SphereGeometry(1, 16, 12),
      material,
      x,
      y,
      z,
      parent,
    );
    m.scale.set(rx, ry, rz);
    return m;
  };
  return { mat, mesh, box, ellipsoid };
}
export function createAircraft(index = 0) {
  const root = new THREE.Group(),
    { mat, mesh, box, ellipsoid } = builder(root),
    data = AIRCRAFT[index] || AIRCRAFT[0];
  const paint = mat(data.color, { metalness: 0.5, roughness: 0.3 }),
    white = mat(0xe5e7df),
    dark = mat(0x223039),
    glass = mat(0x426879, { roughness: 0.12, metalness: 0.5 });
  const stretch = 1 + index * 0.035;
  ellipsoid(0.95, 1.05, 4.6 * stretch, 0, 2, 0, white);
  ellipsoid(0.88, 0.65, 1.8, 0, 2.65, -1.9, glass);
  box(11 + index * 0.35, 0.16, 1.6, 0, 1.8 + (index % 2) * 1.25, 0.1, paint);
  box(4.1, 0.12, 1.1, 0, 2.35, 3.65 * stretch, paint);
  const fin = box(0.13, 1.9, 1.65, 0, 3.05, 3.6 * stretch, paint);
  fin.rotation.x = -0.22;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++)
      box(0.04, 0.25, 0.3, side * 0.93, 2.25, -0.6 + i * 0.75, glass);
    box(0.09, 1.2, 0.09, side * 1.1, 0.9, 0.7, dark);
    const wheel = mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.2, 14),
      dark,
      side * 1.1,
      0.36,
      0.7,
    );
    wheel.rotation.z = Math.PI / 2;
  }
  box(0.08, 0.9, 0.08, 0, 0.7, -2.6, dark);
  const noseWheel = mesh(
    new THREE.CylinderGeometry(0.27, 0.27, 0.16, 12),
    dark,
    0,
    0.27,
    -2.6,
  );
  noseWheel.rotation.z = Math.PI / 2;
  const props = [];
  for (const x of index % 3 === 1 ? [-2.1, 2.1] : [0]) {
    ellipsoid(0.4, 0.4, 0.9, x, 2, -3.25, paint);
    const prop = new THREE.Group();
    prop.position.set(x, 2, -4.12);
    root.add(prop);
    box(0.13, 2.5, 0.06, 0, 0, 0, dark, prop);
    props.push(prop);
  }
  const keep = new Set();
  for (const p of props)
    p.traverse((o) => {
      if (o.isMesh) keep.add(o);
    });
  flatten(root, keep);
  root.name = data.name;
  root.userData = {
    wheels: [],
    propellers: props,
    paints: [paint],
    vehicleType: data.id,
    aircraft: true,
  };
  return root;
}
export function createBoat() {
  const root = new THREE.Group(),
    { mat, ellipsoid, box } = builder(root),
    hull = mat(0xd7d8cc, { roughness: 0.28 }),
    trim = mat(0x3b7581),
    dark = mat(0x26353a);
  ellipsoid(1.2, 0.55, 2.7, 0, 0.2, 0, hull);
  box(1.8, 0.14, 3.2, 0, 0.65, 0.1, trim);
  box(1.1, 0.6, 0.7, 0, 1, -0.4, hull);
  box(1.2, 0.6, 0.07, 0, 1.45, -0.8, trim);
  for (const z of [0.6, 1.3]) box(1.65, 0.18, 0.4, 0, 0.85, z, dark);
  box(0.5, 0.8, 0.5, 0, 0.6, 2.25, dark);
  flatten(root);
  root.userData = { wheels: [], paints: [trim], vehicleType: "boat" };
  root.name = "Original river launch";
  return root;
}

// Authored jointed civilian, not a scan. Sunglasses, facial features and tailored panels.
export function createOriginalHuman(role = "explorer", index = 0) {
  const root = new THREE.Group(),
    { mat, mesh, box, ellipsoid } = builder(root);
  const skin = mat([0x9e6b4c, 0xb17b57, 0x80533b][index % 3], {
    roughness: 0.9,
    metalness: 0,
  });
  const shirt = mat(
    role === "medic" ? 0xe1e7e3 : role === "police" ? 0xa18a5e : 0x496d79,
  );
  shirt.name = "T-shirt";
  const pants = mat(0x293944);
  pants.name = "short";
  const hair = mat(0x25241f),
    glass = mat(0x1d3038, { metalness: 0.65, roughness: 0.16 }),
    shoe = mat(0x302c29);
  const profile = [
    [0.16, 0.91],
    [0.18, 1.02],
    [0.17, 1.12],
    [0.22, 1.35],
    [0.23, 1.43],
    [0.1, 1.48],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  mesh(new THREE.LatheGeometry(profile, 16), shirt);
  ellipsoid(0.09, 0.09, 0.08, 0, 1.5, 0, skin);
  ellipsoid(0.145, 0.195, 0.145, 0, 1.69, 0, skin);
  ellipsoid(0.15, 0.07, 0.145, 0, 1.82, 0.018, hair);
  ellipsoid(0.035, 0.048, 0.06, 0, 1.69, -0.14, skin);
  box(0.075, 0.012, 0.012, 0, 1.59, -0.14, hair);
  for (const side of [-1, 1]) {
    ellipsoid(0.028, 0.047, 0.025, side * 0.148, 1.69, 0, skin);
    box(0.105, 0.048, 0.025, side * 0.066, 1.73, -0.135, glass);
    box(0.013, 0.012, 0.18, side * 0.12, 1.73, -0.045, glass);
    box(0.1, 0.015, 0.015, side * 0.1, 1.2, -0.18, shirt);
  }
  box(0.035, 0.012, 0.025, 0, 1.73, -0.15, glass);
  box(0.34, 0.045, 0.27, 0, 0.98, 0, shoe);
  box(0.055, 0.04, 0.015, 0, 0.98, -0.145, glass);
  const arms = [],
    legs = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.25, 1.4, 0);
    root.add(arm);
    ellipsoid(0.075, 0.18, 0.075, 0, -0.12, 0, shirt, arm);
    ellipsoid(0.055, 0.16, 0.055, 0, -0.37, -0.015, skin, arm);
    ellipsoid(0.048, 0.07, 0.035, 0, -0.54, -0.015, skin, arm);
    arms.push(arm);
    const leg = new THREE.Group();
    leg.position.set(side * 0.103, 0.94, 0);
    root.add(leg);
    ellipsoid(0.087, 0.24, 0.09, 0, -0.2, 0, pants, leg);
    ellipsoid(0.068, 0.23, 0.07, 0, -0.59, 0.015, pants, leg);
    box(0.15, 0.12, 0.29, 0, -0.88, -0.055, shoe, leg);
    legs.push(leg);
  }
  if (role === "shopkeeper")
    box(0.3, 0.48, 0.02, 0, 1.1, -0.195, mat(0xbfad82));
  const exclude = new Set();
  for (const joint of [...arms, ...legs]) {
    flatten(joint);
    joint.traverse((o) => {
      if (o.isMesh) exclude.add(o);
    });
  }
  flatten(root, exclude);
  root.name = `Original ${role} ${index + 1}`;
  root.userData = {
    legs,
    arms,
    phase: index,
    original: true,
    body: "original",
  };
  return root;
}
export function createEquipment(item) {
  const root = new THREE.Group(),
    { mat, box, mesh } = builder(root),
    family = item?.family || 0,
    finish = item?.finish || 0;
  const metal = mat(new THREE.Color().setHSL(finish / 20, 0.32, 0.34), {
      metalness: 0.75,
      roughness: 0.27,
    }),
    dark = mat(0x263137),
    glow = mat(0x68c7db, { emissive: 0x398aa0, emissiveIntensity: 0.7 });
  const length = 0.26 + family * 0.085;
  box(0.08, 0.1, length, 0, 0, 0, metal);
  box(0.06, 0.17, 0.07, 0, -0.1, 0.06, dark);
  const muzzle = mesh(
    new THREE.CylinderGeometry(0.035, 0.035, 0.08, 10),
    glow,
    0,
    0,
    -length / 2 - 0.04,
  );
  muzzle.rotation.x = Math.PI / 2;
  if (family > 0) box(0.07, 0.05, 0.24, 0, 0.07, 0, dark);
  if (family > 1) box(0.06, 0.11, 0.08, 0, -0.07, -0.1, metal);
  if (family > 2) box(0.09, 0.12, 0.17, 0, -0.01, 0.19, metal);
  flatten(root);
  root.position.set(0.28, 1.05, -0.2);
  root.name = "Original sci-fi stun prop";
  root.userData.equipment = item?.id;
  return root;
}

export function advancePursuit(
  status,
  dt,
  { seen = false, caught = false, hidden = false } = {},
) {
  if (hidden) {
    status.level = 0;
    status.timer = 0;
    status.capture = 0;
    return false;
  }
  if (!status.level) return false;
  status.timer = Math.max(0, status.timer - dt * (seen ? 0.25 : 1));
  status.capture = caught ? (status.capture || 0) + dt : 0;
  if (status.capture >= 3) {
    status.level = 0;
    status.timer = 0;
    status.capture = 0;
    return true;
  }
  if (status.timer === 0) {
    status.level = Math.max(0, status.level - 1);
    status.timer = status.level ? 18 : 0;
  }
  return false;
}

export class Frontier {
  constructor(scene, shops) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.sites = [];
    this.solids = [];
    this.staff = [];
    const { mat, box } = builder(this.group),
      concrete = mat(0xabb5ad),
      asphalt = mat(0x323e41),
      white = mat(0xe8e4cf),
      glass = mat(0x496875, { metalness: 0.5, roughness: 0.22 }),
      red = mat(0xb95149);
    const site = (name, x, z) => {
      const g = new THREE.Group();
      g.name = name;
      g.position.set(x, 0, z);
      this.group.add(g);
      this.sites.push(g);
      return g;
    };
    const airport = site("Airport", AIRPORT.x, AIRPORT.z);
    this.airport = airport;
    const b = (g, w, h, d, x, y, z, m) => box(w, h, d, x, y, z, m, g);
    b(airport, 56, 0.12, AIRPORT.length, 0, 0, 0, asphalt);
    for (let z = -1020; z <= 1020; z += 45)
      b(airport, 1.4, 0.02, 22, 0, 0.075, z, white);
    for (const side of [-1, 1]) {
      b(airport, 0.35, 0.02, 2160, side * 26, 0.08, 0, white);
      for (let z = -1050; z <= 1050; z += 60)
        b(airport, 0.3, 0.15, 0.3, side * 29, 0.15, z, glass);
    }
    for (const z of [-1040, 1000])
      for (let i = -4; i <= 4; i++)
        b(airport, 1.8, 0.02, 30, i * 4, 0.08, z, white);
    b(airport, 145, 0.1, 1000, -105, -0.01, 0, concrete);
    b(airport, 86, 12, 100, -125, 6, 1050, concrete);
    b(airport, 87, 5, 0.3, -125, 8, 999.7, glass);
    b(airport, 20, 32, 20, -200, 16, 1000, concrete);
    b(airport, 30, 8, 28, -200, 35, 1000, glass);
    this.solids.push(
      { x: AIRPORT.x - 125, z: AIRPORT.z + 1050, w: 86, d: 100, h: 12 },
      { x: AIRPORT.x - 200, z: AIRPORT.z + 1000, w: 30, d: 28, h: 40 },
    );
    // Landside road and bridge connect the public apron with the continuous highway.
    b(this.group, 1000, 0.08, 20, 480, 0.06, 7550, asphalt);
    this.parked = [];
    for (let i = 0; i < 10; i++) {
      const a = createAircraft(i);
      a.position.set(-90, 0, -850 + i * 170);
      a.rotation.y = Math.PI / 2;
      airport.add(a);
      this.parked.push(a);
    }
    const keepAircraft = new Set();
    for (const a of this.parked)
      a.traverse((o) => {
        if (o.isMesh) keepAircraft.add(o);
      });
    flatten(airport, keepAircraft);
    label(airport, "OPEN ROADS · AIRPORT", -125, 11, 1100.5, 70);
    const hospital = site("Seva Community Hospital", 360, 500);
    this.hospital = hospital;
    b(hospital, 72, 17, 55, 0, 8.5, 0, concrete);
    b(hospital, 36, 7, 18, -20, 3.5, -36, white);
    for (let floor = 0; floor < 3; floor++)
      b(hospital, 68, 2, 0.15, 0, 3 + floor * 5, -27.6, glass);
    b(hospital, 3, 10, 0.3, 0, 13, -28, red);
    b(hospital, 10, 3, 0.3, 0, 13, -28, red);
    this.solids.push(
      { x: 360, z: 500, w: 72, d: 55, h: 18 },
      { x: 340, z: 464, w: 36, d: 18, h: 7 },
    );
    b(hospital, 3.5, 3, 0.2, 0, 1.5, -27.7, glass);
    b(hospital, 9, 0.25, 6, 0, 3.5, -30, white);
    flatten(hospital);
    label(hospital, "SEVA · COMMUNITY HOSPITAL", 0, 6, -27.7, 55);
    hospital.children[hospital.children.length - 1].rotation.y = Math.PI;
    const medic = createOriginalHuman("medic");
    medic.position.set(0, 0, -35);
    hospital.add(medic);
    const dock = site("River Boat Club", 600, 4200);
    this.dock = dock;
    b(dock, 40, 0.3, 10, 20, 0, 0, concrete);
    const boat = createBoat();
    boat.position.set(50, 0, 0);
    dock.add(boat);
    this.dockedBoat = boat;
    for (const [i, s] of shops.entries()) {
      const g = site(`Staffed ${s.name}`, s.entranceX, s.z),
        keeper = createOriginalHuman("shopkeeper", i);
      keeper.position.set(s.x < 0 ? -1 : 1, 0, 2);
      g.add(keeper);
      this.staff.push(keeper);
      b(g, 2, 1, 0.65, s.x < 0 ? -2 : 2, 0.5, 1, concrete);
    }
    for (const g of this.sites.filter((s) => s.name.startsWith("Staffed ")))
      flatten(g);
    // Three pooled patrol units; no per-frame construction or real agency insignia.
    this.police = Array.from({ length: 3 }, (_, i) => {
      const g = site(`Fictional patrol ${i + 1}`, 0, 0);
      b(g, 1.9, 0.65, 4.2, 0, 0.7, 0, white);
      b(g, 1.65, 0.65, 2, 0, 1.3, 0, asphalt);
      b(g, 1.4, 0.07, 1.4, 0, 1.65, 0, glass);
      const lamp = b(
        g,
        1.2,
        0.16,
        0.25,
        0,
        1.83,
        0,
        mat(i % 2 ? 0x386ac8 : 0xd34d4a, {
          emissive: 0x632a45,
          emissiveIntensity: 1,
        }),
      );
      for (const x of [-1, 1])
        for (const z of [-1.3, 1.3]) b(g, 0.2, 0.5, 0.7, x, 0.4, z, asphalt);
      flatten(g, new Set([lamp]));
      const officer = createOriginalHuman("police", i);
      flatten(officer);
      officer.position.set(2.5, 0, 0);
      g.add(officer);
      g.visible = false;
      return { mesh: g, lamp, officer, active: false };
    });
    this.pursuit = { level: 0, timer: 0, capture: 0 };
    // Water remains PBR-lit/fogged, adding world-space animated ripple normals.
    this.waterTime = { value: 0 };
    this.waterMaterial = new THREE.MeshStandardMaterial({
      color: 0x397f8e,
      roughness: 0.22,
      metalness: 0.45,
    });
    this.waterMaterial.onBeforeCompile = (shader) => {
      shader.uniforms.riverTime = this.waterTime;
      shader.vertexShader = "varying vec3 riverWorld;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nriverWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
      );
      shader.fragmentShader =
        "uniform float riverTime; varying vec3 riverWorld;\n" +
        shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        vec2 rip=vec2(sin(riverWorld.x*.8+riverTime*1.6+sin(riverWorld.z*.3)),cos(riverWorld.z*.9-riverTime*1.2));
        normal=normalize(normal+vec3(rip.x,.0,rip.y)*.15);
      `,
      );
    };
    this.waterMaterial.customProgramCacheKey = () => "river-ripples-v1";
    for (const [x, w] of [
      [650, 80],
      [-1310, 380],
    ]) {
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(w, WORLD_BOUNDS.length),
        this.waterMaterial,
      );
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(x, -0.08, 0);
      this.group.add(mesh);
    }
    // Instanced original oak-like trees. No botanical scan/photographic oak claim.
    this.oakTrunks = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.22, 0.4, 6, 7),
      mat(0x65523c),
      64,
    );
    this.oakLeaves = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      mat(0x5e7d43, { roughness: 0.92 }),
      256,
    );
    this.oakWind = { value: 1 };
    this.oakLeaves.material.onBeforeCompile = (shader) => {
      shader.uniforms.oakTime = this.waterTime;
      shader.uniforms.oakWind = this.oakWind;
      shader.vertexShader =
        "uniform float oakTime; uniform float oakWind;\n" + shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>\ntransformed.x+=sin(oakTime*1.6+instanceMatrix[3].z*.12)*max(position.y+1.0,0.0)*.035*oakWind;`,
      );
    };
    for (const mesh of [this.oakTrunks, this.oakLeaves]) {
      mesh.frustumCulled = false;
      mesh.count = 0;
      mesh.castShadow = true;
      this.group.add(mesh);
    }
    this.oakPositions = [];
    this.treeCell = null;
    this.dummy = new THREE.Object3D();
  }
  heightAt(x, z, r = 0) {
    if (this.oakPositions?.some((p) => Math.hypot(x - p.x, z - p.z) < 0.45 + r))
      return 9;
    return this.solids.reduce(
      (h, s) =>
        Math.abs(x - s.x) < s.w / 2 + r && Math.abs(z - s.z) < s.d / 2 + r
          ? Math.max(h, s.h)
          : h,
      0,
    );
  }
  report() {
    this.pursuit.level = Math.min(3, this.pursuit.level + 1);
    this.pursuit.timer = 25;
  }
  update(dt, t, p, world, state) {
    this.group.visible = !world.customMap;
    if (world.customMap) {
      advancePursuit(this.pursuit, dt, { hidden: true });
      return false;
    }
    this.waterTime.value = t;
    this.oakWind.value = state.wind ? 1 : 0;
    for (const [i, a] of this.parked.entries())
      a.visible =
        world.quality !== "low" ||
        Math.abs(a.position.z + AIRPORT.z - p.z) < 350;

    for (const site of this.sites)
      site.visible = site.name.startsWith("Fictional patrol")
        ? site.visible
        : site.name.startsWith("Staffed ")
          ? site.position.distanceToSquared(p) <
            (world.quality === "low"
              ? 45
              : world.quality === "medium"
                ? 90
                : 140) **
              2
          : Math.abs(site.position.z - p.z) < 1700 &&
            Math.abs(site.position.x - p.x) < 1800;
    for (const [i, a] of this.police.entries()) {
      if (!this.pursuit.level) {
        a.mesh.visible = false;
        a.active = false;
        continue;
      }
      if (!a.active) {
        const z = p.z + 45 + i * 16,
          x = Math.abs(p.x) < 20 ? 6 : p.x + 35;
        if (!world.collides(x, z, 1.3)) {
          a.mesh.position.set(x, 0, z);
          a.active = true;
        }
      }
      a.mesh.visible = a.active;
      if (!a.active) continue;
      const d = a.mesh.position.distanceTo(p),
        step = Math.min(dt * (19 + i * 2), Math.max(0, d - 3));
      a.officer.visible = d < 12 && Math.abs(state.speed) < 6;
      if (d > 1) {
        const nx = a.mesh.position.x + ((p.x - a.mesh.position.x) / d) * step,
          nz = a.mesh.position.z + ((p.z - a.mesh.position.z) / d) * step;
        if (!world.collides(nx, a.mesh.position.z, 1.3)) a.mesh.position.x = nx;
        if (!world.collides(a.mesh.position.x, nz, 1.3)) a.mesh.position.z = nz;
        a.mesh.rotation.y = Math.atan2(
          a.mesh.position.x - p.x,
          a.mesh.position.z - p.z,
        );
      }
      a.lamp.material.emissiveIntensity = 1 + Math.sin(t * 14 + i) * 0.8;
    }
    const closest = Math.min(
      ...this.police
        .filter((a) => a.active)
        .map((a) => a.mesh.position.distanceTo(p)),
    );
    const captured = advancePursuit(this.pursuit, dt, {
      seen: closest < 90,
      caught: closest < 7 && p.y < 2 && Math.abs(state.speed) < 6,
    });
    const cell = `${Math.floor(p.x / 120)}:${Math.floor(p.z / 120)}:${world.quality}:${state.vegetation}`;
    if (cell !== this.treeCell) {
      this.treeCell = cell;
      this.oakPositions = [];
      this.oakTrunks.count = 0;
      this.oakLeaves.count = 0;
      const cap = state.vegetation
        ? world.quality === "low"
          ? 12
          : world.quality === "medium"
            ? 32
            : 64
        : 0;
      const cells = Array.from({ length: 64 }, (_, i) => ({
        x: (i % 8) - 4,
        z: Math.floor(i / 8) - 4,
      })).sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z);
      for (let i = 0; i < cap; i++) {
        const seed =
          (Math.floor(p.x / 120) + cells[i].x) * 127.1 +
          (Math.floor(p.z / 120) + cells[i].z) * 311.7;
        const hash = (v) => {
          const n = Math.sin(v) * 43758.5453;
          return n - Math.floor(n);
        };
        const x = (Math.floor(p.x / 120) + cells[i].x) * 120 + hash(seed) * 90,
          z = (Math.floor(p.z / 120) + cells[i].z) * 120 + hash(seed + 1) * 90;
        if (
          world.surfaceAt(x, z) !== "offroad" ||
          world.collides(x, z, 6) ||
          this.heightAt(x, z, 35) ||
          (Math.abs(x - AIRPORT.x) < 180 && Math.abs(z - AIRPORT.z) < 1300)
        )
          continue;
        this.oakPositions.push({ x, z });
        const scale = 0.8 + hash(seed + 2) * 0.7;
        this.dummy.position.set(x, 3 * scale, z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();
        this.oakTrunks.setMatrixAt(this.oakTrunks.count++, this.dummy.matrix);
        for (let j = 0; j < 4; j++) {
          this.dummy.position.set(
            x + Math.sin(j * 2) * 2 * scale,
            (6.6 + (j % 2)) * scale,
            z + Math.cos(j * 2) * 2 * scale,
          );
          this.dummy.scale.set(3.2 * scale, 2.5 * scale, 3.2 * scale);
          this.dummy.updateMatrix();
          this.oakLeaves.setMatrixAt(this.oakLeaves.count++, this.dummy.matrix);
        }
      }
      this.oakTrunks.instanceMatrix.needsUpdate = true;
      this.oakLeaves.instanceMatrix.needsUpdate = true;
    }
    return captured;
  }
}
