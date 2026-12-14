import * as THREE from "three";
import { modelKit, pbr } from "./model-kit.js";
export const ROAD_VEHICLES = [
  {
    id: "metro-sedan",
    name: "Metro Sedan",
    color: 0x426c86,
    body: "sedan",
    length: 4.5,
    height: 1.4,
    maxSpeed: 42,
  },
  {
    id: "trail-suv",
    name: "Trail SUV",
    color: 0x627765,
    body: "suv",
    length: 4.8,
    height: 1.9,
    maxSpeed: 37,
  },
  {
    id: "city-hatch",
    name: "City Hatch",
    color: 0xc68c47,
    body: "hatch",
    length: 3.6,
    height: 1.4,
    maxSpeed: 34,
  },
  {
    id: "courier-van",
    name: "Courier Van",
    color: 0xe0d9bc,
    body: "van",
    length: 5.3,
    height: 2.3,
    maxSpeed: 30,
  },
  {
    id: "grand-saloon",
    name: "Grand Saloon",
    color: 0x303d4c,
    body: "luxury",
    length: 5.5,
    height: 1.5,
    maxSpeed: 48,
  },
].map((v) => ({
  ...v,
  type: "Original detailed road model · fictional design",
  label: "AUTHORED ROAD CAR",
  speed: Math.round(v.maxSpeed * 3.6),
  acceleration: 10,
  handling: 1.2,
  grip: "ROAD",
}));
export function createRoadVehicle(id, color, police = false) {
  const data = ROAD_VEHICLES.find((v) => v.id === id) || ROAD_VEHICLES[1],
    { root, box, cylinder, finish } = modelKit();
  const paint = pbr(color ?? data.color, 0.32, 0.4),
    glass = pbr(0x26414c, 0.15, 0.3),
    dark = pbr(0x202725, 0.8),
    metal = pbr(0xa8b1ab, 0.32, 0.65),
    light = pbr(0xe4d9ae, 0.35);
  const L = data.length,
    H = data.height,
    van = data.body === "van",
    suv = data.body === "suv",
    lux = data.body === "luxury";
  box(1.9, 0.55, L, 0, 0.72, 0, paint);
  box(1.82, 0.23, L * 0.27, 0, 1.1, -L * 0.34, paint);
  box(
    1.7,
    H - 0.72,
    van ? L * 0.65 : L * 0.47,
    0,
    (H + 0.95) / 2,
    van ? 0.6 : 0.15,
    paint,
  );
  box(1.52, H - 0.96, 0.035, 0, (H + 1.05) / 2, -L * 0.22, glass);
  box(
    1.52,
    H - 0.95,
    0.04,
    0,
    (H + 1.05) / 2,
    van ? L * 0.45 : L * 0.27,
    glass,
  );
  box(
    1.77,
    0.08,
    van ? L * 0.65 : L * 0.48,
    0,
    H + 0.1,
    van ? 0.6 : 0.15,
    metal,
  );
  for (const side of [-1, 1]) {
    for (const z of [-L * 0.1, L * 0.15]) {
      if (!van)
        box(0.035, H - 0.98, L * 0.18, side * 0.865, (H + 1.05) / 2, z, glass);
      box(0.04, 0.055, 0.18, side * 0.98, 1.03, z + 0.1, metal);
    }
    box(0.09, 0.18, 0.25, side * 1.02, 1.18, -L * 0.2, paint);
    box(0.035, 0.07, L * 0.85, side * 0.97, 0.63, 0, metal);
    if (suv) box(0.08, 0.12, L * 0.5, side * 0.7, H + 0.22, 0.2, dark);
    box(0.4, 0.16, 0.04, side * 0.63, 0.94, -L / 2 - 0.02, light);
    box(0.35, 0.16, 0.04, side * 0.66, 0.92, L / 2 + 0.02, pbr(0xb74838, 0.4));
  }
  for (const z of [-L / 2, L / 2]) box(1.9, 0.15, 0.12, 0, 0.5, z, metal);
  for (let i = -3; i <= 3; i++)
    box(0.06, 0.2, 0.025, i * 0.12, 0.87, -L / 2 - 0.055, metal);
  box(0.55, 0.12, 0.035, 0, 0.66, L / 2 + 0.08, light);
  const wheels = [];
  for (const side of [-1, 1])
    for (const z of [-L * 0.3, L * 0.3]) {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.95, 0.36, z);
      root.add(pivot);
      const tire = cylinder(0.35, 0.22, 0, 0, 0, dark, pivot);
      tire.rotation.z = Math.PI / 2;
      const rim = cylinder(0.22, 0.235, 0, 0, 0, metal, pivot);
      rim.rotation.z = Math.PI / 2;
      for (let i = 0; i < 5; i++) {
        const spoke = box(0.24, 0.04, 0.025, side * 0.125, 0, 0, dark, pivot);
        spoke.rotation.x = (i * Math.PI) / 5;
      }
      wheels.push(pivot);
    }
  let lamps = [];
  if (police) {
    box(1.2, 0.09, 0.35, 0, H + 0.23, 0, dark);
    for (const side of [-1, 1]) {
      const m = pbr(side < 0 ? 0x3b69b1 : 0xb95042, 0.35);
      m.emissive = new THREE.Color(side < 0 ? 0x365fa2 : 0x9c3731);
      m.emissiveIntensity = 0.8;
      box(0.48, 0.15, 0.3, side * 0.32, H + 0.34, 0, m);
      lamps.push(m);
    }
    for (const side of [-1, 1])
      box(0.025, 0.25, 1.5, side * 0.98, 0.9, 0, light);
  }
  if (lux) box(1.2, 0.025, 0.65, 0, H + 0.15, 0.05, glass);
  finish(wheels);
  root.name = police ? "Fictional district patrol SUV" : data.name;
  root.userData = {
    wheels,
    paints: [paint],
    vehicleType: data.id,
    roadBody: data.body,
    lamps,
  };
  return root;
}
