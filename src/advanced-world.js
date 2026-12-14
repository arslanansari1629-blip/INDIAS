import { SpatialGrid } from "./spatial.js";
import * as THREE from "three";
import { modelKit, pbr } from "./model-kit.js";
import { surfaceMaterial } from "./materials.js";
import { WORLD_PLACES, BASE, insideBase, stepDefense } from "./world-places.js";
import { Wildlife } from "./wildlife.js";
import { createRoadVehicle } from "./road-vehicles.js";
import {
  createOriginalHuman,
  createAircraft,
  createEquipment,
} from "./frontier.js";

function label(group, text, x, y, z, width = 24) {
  if (typeof document === "undefined") return;
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#17343d";
  ctx.fillRect(0, 0, 768, 128);
  ctx.fillStyle = "#eee2b9";
  ctx.font = "bold 32px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(text, 384, 75, 744);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 6),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }),
  );
  m.position.set(x, y, z);
  m.rotation.y = Math.PI;
  m.material.userData.isSign = true;
  group.add(m);
}
export class AdvancedWorld {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.name = "Authored 50km expansion";
    scene.add(this.group);
    this.sites = [];
    this.solids = [];
    this.guards = [];
    this.defense = { time: 0, cooldown: 0, alert: false };
    this.inside = false;
    const concrete = surfaceMaterial("plaster", 0xbebcac),
      glass = pbr(0x3b6671, 0.22, 0.25),
      stone = surfaceMaterial("paving", 0xb8af98),
      dark = pbr(0x334640),
      brass = pbr(0xab8d54, 0.4, 0.4),
      asphalt = surfaceMaterial("asphalt", 0xc6c6bf);
    const make = (id, x, z) => {
      const k = modelKit();
      k.root.position.set(x, 0, z);
      k.root.name = id;
      this.group.add(k.root);
      this.sites.push({ id, mesh: k.root });
      return k;
    };
    const solid = (root, x, z, w, d, h) =>
      this.solids.push({
        x: root.position.x + x,
        z: root.position.z + z,
        w,
        d,
        h,
      });
    const building = (k, x, z, w, d, h, material = concrete) => {
      k.box(w, h, d, x, h / 2, z, material);
      k.box(w + 0.4, 0.35, d + 0.4, x, h + 0.12, z, dark);
      solid(k.root, x, z, w, d, h + 0.4);
      for (let floor = 1; floor < h - 1; floor += 3.4) {
        k.box(w + 0.08, 1.55, 0.12, x, floor + 1, z - d / 2 - 0.04, glass);
        k.box(w + 0.08, 1.55, 0.12, x, floor + 1, z + d / 2 + 0.04, glass);
      }
    };
    // Wide new districts occupy the previously empty northern/southern route, not the spawn benchmark.
    const city = make("skyline", 300, -14500);
    city.box(420, 0.1, 420, 0, -0.05, 0, stone);
    for (let i = 0; i < 12; i++) {
      const x = ((i % 4) - 1.5) * 85,
        z = (Math.floor(i / 4) - 1) * 100,
        h = 45 + (i % 5) * 16;
      building(city, x, z, 42, 48, h, i % 3 ? concrete : glass);
      for (let y = 4; y < h; y += 7) city.box(42.6, 0.15, 48.6, x, y, z, brass);
      city.box(8, 4, 10, x, h + 2, z, dark);
    }
    city.finish();
    label(city.root, "MERIDIAN · SKYLINE QUARTER", -45, 3, -215, 22);
    const parked = createRoadVehicle("grand-saloon");
    parked.position.set(28, 0, -180);
    city.root.add(parked);
    for (const [id, x, z] of [
      ["school-north", 300, -12000],
      ["school-south", -350, 14600],
    ]) {
      const k = make(id, x, z);
      k.box(150, 0.1, 125, 0, -0.03, 0, stone);
      building(k, -36, 10, 35, 65, 13);
      building(k, 36, 10, 35, 65, 13);
      building(k, 0, 38, 42, 16, 10);
      k.box(46, 0.05, 38, 0, 0.06, -12, pbr(0x737f60));
      for (const xx of [-22, 22]) k.box(0.2, 0.02, 36, xx, 0.1, -12, brass);
      for (const xx of [-7, 7]) {
        k.box(0.12, 3, 0.12, xx, 1.5, -32, dark);
        k.box(2.4, 0.9, 0.12, xx, 3, -32, concrete);
      }
      k.finish();
      label(
        k.root,
        id === "school-north"
          ? "NORTHWAY SCHOOL · CAMPUS"
          : "LAKESIDE SCHOOL · CAMPUS",
        -60,
        3,
        -45,
        22,
      );
    }
    const zoo = make("zoo", -420, -8500);
    zoo.box(180, 0.1, 160, 0, -0.02, 0, stone);
    for (const x of [-45, 45]) {
      building(zoo, x, 45, 28, 20, 6);
      for (const z of [-25, 25]) zoo.box(70, 0.1, 1, x, 0.1, z, dark);
      for (const dx of [-35, 35]) zoo.box(0.1, 0.8, 50, x + dx, 0.4, 0, brass);
    }
    for (const x of [-75, 75]) zoo.box(0.4, 4.5, 0.4, x, 2.2, -65, dark);
    zoo.finish();
    label(zoo.root, "SUNDAR WILDLIFE PARK", -45, 3, -65, 28);
    // Free player-owned villa with a central walk-through doorway and a furnished room.
    const home = make("home", -320, -18000);
    home.box(100, 0.15, 90, 0, -0.05, 0, stone);
    for (const [x, z, w, d, h] of [
      [-12, 0, 1, 28, 7],
      [12, 0, 1, 28, 7],
      [0, 14, 25, 1, 7],
      [-7, -14, 10, 1, 7],
      [7, -14, 10, 1, 7],
    ]) {
      home.box(w, h, d, x, h / 2, z, concrete);
      solid(home.root, x, z, w, d, h);
    }

    home.box(25, 0.12, 28, 0, 0.08, 0, surfaceMaterial("paving", 0xbcb9a6));
    home.box(18, 0.13, 12, 30, 0.12, -10, pbr(0x416f7a, 0.2, 0.05));
    for (const x of [-11, 11]) home.box(0.4, 4, 0.4, x, 2, -17, brass);
    home.box(23, 0.3, 7, 0, 4.2, -17, concrete);
    for (const side of [-1, 1]) {
      home.box(5.5, 2.4, 0.12, side * 7, 3, -14.56, glass);
      for (const xx of [-2.8, 0, 2.8])
        home.box(0.07, 2.5, 0.16, side * 7 + xx, 3, -14.65, brass);
      for (const z of [-7, 2, 10])
        home.box(0.12, 2.4, 4, side * 12.56, 3, z, glass);
    }
    home.finish();
    // Hide roof from inside while retaining its obstacle height from outside/above.
    this.homeRoof = new THREE.Mesh(
      new THREE.BoxGeometry(25, 0.35, 28),
      pbr(0xbebcac),
    );
    this.homeRoof.position.set(0, 7.1, 0);
    this.homeRoof.userData.ownedMaterial = true;
    this.homeRoof.castShadow = true;
    this.homeRoof.receiveShadow = true;
    home.root.add(this.homeRoof);
    const furnishings = modelKit();
    furnishings.root.position.copy(home.root.position);
    this.group.add(furnishings.root);
    this.homeFurniture = furnishings.root;
    furnishings.box(4, 0.55, 1.6, -6, 0.4, 0, pbr(0x72634f));
    furnishings.box(4, 0.8, 0.3, -6, 0.9, 0.65, pbr(0x72634f));
    furnishings.box(2, 0.35, 1.3, -5, 0.2, -3, brass);
    furnishings.box(3, 0.5, 4, 5, 0.35, 6, pbr(0x525e58));
    furnishings.box(3, 0.2, 4, 5, 0.7, 6, pbr(0xd0c8ae));
    furnishings.finish();
    label(home.root, "PALM COURT · YOUR HOME", -17, 2.4, -21, 9);
    // Restricted compound with a 40m open gate, warning signs, hangars and a runway.
    const base = make("military", BASE.x, BASE.z);
    base.box(BASE.w, 0.1, BASE.d, 0, -0.02, 0, asphalt);
    for (const x of [-BASE.w / 2, BASE.w / 2]) {
      base.box(0.7, 3, BASE.d, x, 1.5, 0, dark);
      solid(base.root, x, 0, 0.7, BASE.d, 3);
    }
    base.box(BASE.w, 3, 0.7, 0, 1.5, BASE.d / 2, dark);
    solid(base.root, 0, BASE.d / 2, BASE.w, 0.7, 3);
    for (const x of [-135, 135]) {
      base.box(230, 3, 0.7, x, 1.5, -BASE.d / 2, dark);
      solid(base.root, x, -BASE.d / 2, 230, 0.7, 3);
      building(base, x, 160, 65, 100, 18);
      building(base, x, -310, 20, 20, 20);
    }
    base.box(38, 0.1, 620, 0, 0.08, 0, pbr(0x58605c));
    for (let z = -290; z < 300; z += 24)
      base.box(1, 0.02, 10, 0, 0.15, z, brass);
    base.finish();
    label(
      base.root,
      "FALCON BASE · RESTRICTED · GUARDS FIRE AFTER WARNING",
      -65,
      5,
      -401,
      32,
    );
    for (let i = 0; i < 4; i++) {
      const g = createOriginalHuman("guard", i);
      g.position.set(
        BASE.x + (i % 2 ? 65 : -65),
        0,
        BASE.z - 340 + Math.floor(i / 2) * 150,
      );
      g.name = "Fictional base guard";
      g.add(createEquipment({ family: 1, finish: 2, id: "guard-prop" }));
      this.group.add(g);
      this.guards.push(g);
    }
    for (let i = 0; i < 2; i++) {
      const jet = createAircraft(10 + i);
      jet.position.set(BASE.x + (i ? 120 : -120), 0, BASE.z + 60);
      this.group.add(jet);
      this.sites.push({ id: "base-jet", mesh: jet });
    }
    // Connecting spurs include a driveable, flat bridge to the eastern base gate.
    const roads = make("connections", 0, 0);
    this.roads = [];
    for (const place of WORLD_PLACES) {
      if (place.kind === "FOREST") continue;
      const road = {
        minX: Math.min(0, place.x) - 7,
        maxX: Math.max(0, place.x) + 7,
        z: place.z,
      };
      this.roads.push(road);
      roads.box(
        Math.abs(place.x) + 14,
        0.12,
        14,
        place.x / 2,
        0.02,
        place.z,
        asphalt,
      );
    }
    roads.finish();
    this.forests = [];
    for (const [x, z] of [
      [-500, -20000],
      [-500, 21100],
    ]) {
      const root = new THREE.Group();
      root.position.set(x, 0, z);
      this.group.add(root);
      const trunks = new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.16, 0.3, 1, 6),
        pbr(0x64523d),
        1000,
      );
      const leaves = new THREE.InstancedMesh(
        new THREE.IcosahedronGeometry(1, 0),
        pbr(0x4f7048, 0.95),
        1000,
      );
      trunks.castShadow = leaves.castShadow = true;
      trunks.receiveShadow = leaves.receiveShadow = true;
      root.add(trunks, leaves);
      const dummy = new THREE.Object3D();
      this.forestPoints = this.forestPoints || [];
      for (let i = 0; i < 1000; i++) {
        let xx = ((i * 83) % 600) - 300,
          zz = ((i * 137) % 700) - 350,
          h = 5 + (i % 9);
        if (Math.abs(x + xx + 720) < 22) xx += 48;
        if (
          WORLD_PLACES.some(
            (place) =>
              place.kind === "FOREST" &&
              Math.hypot(x + xx - place.x, z + zz - place.z) < 25,
          )
        )
          zz += 55;
        dummy.position.set(xx, h * 0.4, zz);
        dummy.scale.set(1, h * 0.8, 1);
        dummy.updateMatrix();
        trunks.setMatrixAt(i, dummy.matrix);
        dummy.position.y = h * 0.88;
        dummy.scale.set(2.4 + (i % 3), h * 0.38, 2.7 + (i % 3));
        dummy.updateMatrix();
        leaves.setMatrixAt(i, dummy.matrix);
        this.forestPoints.push({ x: x + xx, z: z + zz });
      }
      trunks.computeBoundingSphere();
      leaves.computeBoundingSphere();
      this.forests.push({ root, trunks, leaves });
    }
    this.treeGrid = new SpatialGrid(32);
    this.forestPoints.forEach((point, i) => {
      point.index = i % 1000;
      point.forest = Math.floor(i / 1000);
      this.treeGrid.add(
        point,
        point.x - 0.3,
        point.z - 0.3,
        point.x + 0.3,
        point.z + 0.3,
      );
    });
    this.wildlife = new Wildlife(this.group);
    const positions = new Float32Array(12);
    this.tracer = new THREE.LineSegments(
      new THREE.BufferGeometry().setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3),
      ),
      new THREE.LineBasicMaterial({ color: 0xf4be6b }),
    );
    this.tracer.visible = false;
    this.group.add(this.tracer);
    this.flash = 0;
  }
  heightAt(x, z, r = 0, roofs = false) {
    let height =
      roofs && Math.abs(x + 320) < 12.5 + r && Math.abs(z + 18000) < 14 + r
        ? 7.3
        : 0;
    for (const p of this.treeGrid.query(x, z, r + 0.3)) {
      if (
        p.index < this.forests[p.forest].trunks.count &&
        Math.hypot(x - p.x, z - p.z) < r + 0.3
      )
        height = Math.max(height, 12);
    }
    for (const s of this.solids)
      if (Math.abs(x - s.x) < s.w / 2 + r && Math.abs(z - s.z) < s.d / 2 + r)
        height = Math.max(height, s.h);
    return height;
  }
  roadAt(x, z) {
    return this.roads.some(
      (r) => x >= r.minX && x <= r.maxX && Math.abs(z - r.z) < 7,
    );
  }
  noTreesAt(x, z) {
    return (
      (Math.abs(x - BASE.x) < BASE.w / 2 + 30 &&
        Math.abs(z - BASE.z) < BASE.d / 2 + 30) ||
      WORLD_PLACES.some(
        (p) => p.kind !== "FOREST" && Math.hypot(x - p.x, z - p.z) < 260,
      )
    );
  }
  canRest(p) {
    return Math.hypot(p.x + 326, p.z + 18000) < 5 && p.y < 2;
  }
  update(dt, t, p, world) {
    this.group.visible = !world.customMap;
    if (world.customMap) {
      stepDefense(this.defense, 0, false, false);
      this.inside = false;
      return 0;
    }
    for (const s of this.sites)
      s.mesh.visible =
        s.id === "connections" ||
        s.mesh.position.distanceTo(p) < (world.quality === "low" ? 650 : 1200);
    for (const f of this.forests) {
      f.root.visible = f.root.position.distanceTo(p) < 1100;
      f.trunks.count = f.leaves.count =
        world.quality === "low" ? 120 : world.quality === "medium" ? 450 : 1000;
    }
    this.homeRoof.visible = !(
      Math.abs(p.x + 320) < 11.5 &&
      Math.abs(p.z + 18000) < 13 &&
      p.y < 6
    );
    this.homeFurniture.visible = Math.hypot(p.x + 320, p.z + 18000) < 80;
    this.wildlife.update(dt, t, p, world.quality, false);
    this.inside = insideBase(p);
    let source = null;
    const nearbyGuards = new Set(
      [...this.guards]
        .sort(
          (a, b) =>
            a.position.distanceToSquared(p) - b.position.distanceToSquared(p),
        )
        .slice(0, world.quality === "low" ? 2 : 4),
    );
    for (const guard of this.guards) {
      guard.visible =
        nearbyGuards.has(guard) &&
        guard.position.distanceTo(p) < (this.inside ? 450 : 150);
      if (this.inside)
        guard.rotation.y = Math.atan2(
          guard.position.x - p.x,
          guard.position.z - p.z,
        );
    }
    if (this.inside)
      for (const guard of this.guards) {
        if (!guard.visible || guard.position.distanceTo(p) > 450) continue;
        let clear = true;
        for (let i = 1; i < 12; i++) {
          const f = i / 12,
            x = guard.position.x + (p.x - guard.position.x) * f,
            z = guard.position.z + (p.z - guard.position.z) * f;
          const y = 1.4 + (p.y - guard.position.y) * f;
          if (world.obstacleHeight(x, z) > y) {
            clear = false;
            break;
          }
        }
        if (clear) {
          source = guard;
          break;
        }
      }
    const damage = stepDefense(this.defense, dt, this.inside, !!source);
    if (damage && source) {
      const a = this.tracer.geometry.attributes.position;
      a.setXYZ(0, source.position.x, 1.4, source.position.z);
      a.setXYZ(1, p.x, p.y + 1, p.z);
      a.setXYZ(2, source.position.x + 0.08, 1.4, source.position.z);
      a.setXYZ(3, p.x + 0.08, p.y + 1, p.z);
      a.needsUpdate = true;
      this.tracer.geometry.computeBoundingSphere();
      this.flash = 0.12;
    }
    this.flash = Math.max(0, this.flash - dt);
    this.tracer.visible = this.flash > 0;
    return damage;
  }
}
