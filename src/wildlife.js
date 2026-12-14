import * as THREE from "three";
import { modelKit, pbr } from "./model-kit.js";
export function createAnimal(species = "dog", index = 0) {
  const { root, box, oval, cylinder, finish } = modelKit();
  const monkey = species === "monkey";
  const fur = pbr(
      monkey ? 0x75624b : [0xa77b4c, 0x4f4941, 0xc2ae86][index % 3],
      0.95,
    ),
    face = pbr(monkey ? 0xb99979 : 0xd1bb93, 0.9),
    dark = pbr(0x272b28, 0.8);
  oval(
    monkey ? 0.24 : 0.23,
    monkey ? 0.32 : 0.23,
    monkey ? 0.25 : 0.48,
    0,
    monkey ? 0.72 : 0.55,
    0,
    fur,
  );
  const head = new THREE.Group();
  head.position.set(0, monkey ? 1.1 : 0.8, monkey ? -0.1 : -0.4);
  root.add(head);
  oval(monkey ? 0.2 : 0.18, 0.2, 0.18, 0, 0, 0, fur, head);
  oval(0.125, 0.12, 0.065, 0, -0.02, -0.15, face, head);
  if (!monkey) oval(0.09, 0.07, 0.12, 0, -0.08, -0.22, face, head);
  for (const side of [-1, 1]) {
    oval(monkey ? 0.09 : 0.07, 0.1, 0.04, side * 0.19, 0.03, 0.01, fur, head);
    oval(0.024, 0.026, 0.015, side * 0.065, 0.035, -0.18, dark, head);
  }
  oval(0.045, 0.025, 0.02, 0, -0.055, monkey ? -0.21 : -0.32, dark, head);
  const legs = [];
  for (const side of [-1, 1])
    for (const front of [-1, 1]) {
      const leg = new THREE.Group();
      leg.position.set(
        side * (monkey ? 0.21 : 0.16),
        monkey ? 0.65 : 0.5,
        front * (monkey ? 0.12 : 0.3),
      );
      root.add(leg);
      const length = monkey ? (front < 0 ? 0.44 : 0.55) : 0.43;
      const limb = cylinder(
        monkey ? 0.05 : 0.055,
        length,
        0,
        -length / 2,
        0,
        fur,
        leg,
      );
      oval(0.07, 0.045, 0.12, 0, -length, -0.035, face, leg);
      legs.push(leg);
    }
  const tail = new THREE.Group();
  tail.position.set(0, monkey ? 0.65 : 0.62, monkey ? 0.2 : 0.43);
  root.add(tail);
  for (let i = 0; i < (monkey ? 5 : 3); i++)
    oval(0.035, 0.035, 0.11, 0, i * 0.055, i * 0.14, fur, tail);
  finish([head, tail, ...legs]);
  root.name = `Original ${species} ${index + 1}`;
  root.userData = { species, legs, head, tail };
  return root;
}
export class Wildlife {
  constructor(scene) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.animals = [];
    const habitats = [
      { species: "monkey", x: -430, z: -8490, r: 15, n: 6 },
      { species: "dog", x: -390, z: -8490, r: 12, n: 4 },
      { species: "monkey", x: -450, z: -20000, r: 55, n: 6 },
      { species: "monkey", x: -420, z: 21100, r: 60, n: 6 },
      { species: "dog", x: -345, z: -18030, r: 8, n: 2 },
    ];
    for (const h of habitats)
      for (let i = 0; i < h.n; i++) {
        const mesh = createAnimal(h.species, i);
        this.group.add(mesh);
        this.animals.push({
          mesh,
          ...h,
          phase: i * 2.3,
          speed: 0.35 + (i % 3) * 0.08,
        });
      }
  }
  update(dt, t, p, quality, custom) {
    this.group.visible = !custom;
    if (custom) return;
    const cap = quality === "low" ? 2 : quality === "medium" ? 7 : 12;
    const nearby = [...this.animals].sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    );
    const visible = new Set(nearby.slice(0, cap));
    for (const a of this.animals) {
      a.mesh.visible =
        visible.has(a) &&
        Math.hypot(a.x - p.x, a.z - p.z) < (quality === "low" ? 70 : 180);
      if (!a.mesh.visible) continue;
      a.phase += dt * a.speed;
      const angle = a.phase;
      a.mesh.position.set(
        a.x + Math.cos(angle) * a.r,
        0,
        a.z + Math.sin(angle) * a.r * 0.65,
      );
      a.mesh.rotation.y = -angle;
      if (a.species === "monkey")
        a.mesh.position.y =
          0.06 + Math.max(0, Math.sin(t * 2 + a.phase)) * 0.14;
      a.mesh.userData.legs.forEach(
        (leg, i) =>
          (leg.rotation.x = Math.sin(t * 4 + (i * Math.PI) / 2) * 0.24),
      );
      a.mesh.userData.tail.rotation.y = Math.sin(t * 2 + a.phase) * 0.35;
      a.mesh.userData.head.rotation.y = Math.sin(t * 0.7 + a.phase) * 0.15;
    }
  }
}
