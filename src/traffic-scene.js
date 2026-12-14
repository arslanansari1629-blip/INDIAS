import { LIVING_ROADS } from "./living-config.js";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { ROAD_VEHICLES, createRoadVehicle } from "./road-vehicles.js";
import { buildRoadGraph } from "./road-graph.js";
import { LivingTraffic, trafficBudget } from "./living-traffic.js";

export class TrafficScene {
  constructor(scene, regions) {
    this.graph = buildRoadGraph(regions);
    this.core = new LivingTraffic(this.graph);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.details = [];
    const body = new THREE.BoxGeometry(1.9, 0.65, 4.5).toNonIndexed();
    body.translate(0, 0.7, 0);
    const cab = new THREE.BoxGeometry(1.65, 0.6, 2.2).toNonIndexed();
    cab.translate(0, 1.3, 0.2);
    const geometry = mergeGeometries([body, cab]);
    body.dispose();
    cab.dispose();
    const materials = ROAD_VEHICLES.map(
      (v) => new THREE.MeshStandardMaterial({ color: v.color, roughness: 0.7 }),
    );
    this.actors = this.core.pool.map((a) => {
      const proxy = new THREE.Mesh(geometry, materials[a.kind]);
      proxy.visible = false;
      proxy.userData = {
        vehicleType: ROAD_VEHICLES[a.kind].id,
        wheels: [],
        paints: [materials[a.kind]],
        sharedAsset: true,
      };
      this.group.add(proxy);
      return { agent: a, proxy, mesh: proxy, speed: 0, corridor: true };
    });
    this.controls = new THREE.Group();
    scene.add(this.controls);
    const nodes = [...this.graph.nodes.values()].filter((n) => n.control),
      signals = nodes.filter((n) => n.control === "signal");
    const poles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 3.8, 0.12),
      new THREE.MeshStandardMaterial({ color: 0x35473d }),
      nodes.length,
    );
    const stops = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.45, 0.45, 0.08, 8).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xba5743 }),
      nodes.length - signals.length,
    );
    this.lights = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.38, 0.7, 0.25),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      signals.length * 2,
    );
    this.signalNodes = signals;
    const dummy = new THREE.Object3D();
    let st = 0,
      li = 0;
    for (const [i, n] of nodes.entries()) {
      dummy.position.set(n.x + 7, 1.9, n.z + 7);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      dummy.position.y = 3.4;
      dummy.updateMatrix();
      if (n.control === "stop") stops.setMatrixAt(st++, dummy.matrix);
      else
        for (let axis = 0; axis < 2; axis++) {
          dummy.rotation.y = (axis * Math.PI) / 2;
          dummy.position.z = n.z + 7 + axis * 0.4;
          dummy.updateMatrix();
          this.lights.setMatrixAt(li++, dummy.matrix);
        }
    }
    this.controls.add(poles, stops, this.lights);
    this.lightCell = -1;
    this.mobile =
      typeof matchMedia !== "undefined" &&
      (matchMedia("(pointer:coarse)").matches || navigator.maxTouchPoints > 1);
  }
  update(dt, time, p, world) {
    this.budget = trafficBudget(
      world.quality,
      this.mobile,
      world.boostLevel,
      world.frontier.police.filter((a) => a.active).length,
    );
    const enabled =
      LIVING_ROADS.traffic && world.trafficEnabled && !world.customMap;
    this.controls.visible = LIVING_ROADS.roadControls && !world.customMap;
    // Three instanced draws for road controls; actual AI is distance-throttled.
    const lightCell = Math.floor(time / 8);
    if (lightCell !== this.lightCell) {
      this.lightCell = lightCell;
      for (let i = 0; i < this.signalNodes.length * 2; i++)
        this.lights.setColorAt(
          i,
          new THREE.Color(lightCell % 2 === i % 2 ? 0x79d99a : 0xf77b64),
        );
      if (this.lights.instanceColor)
        this.lights.instanceColor.needsUpdate = true;
    }
    this.group.visible = enabled;
    if (!enabled) this.core.clear();
    else
      this.core.update(dt, time, p, this.budget, (x, z) =>
        world.collides(x, z, 1.3),
      );
    for (const d of this.details) d.visible = false;
    const nearby = this.core.active.sort(
      (a, b) =>
        Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z),
    );
    const detailed = new Map();
    for (const [i, a] of nearby.slice(0, this.budget.detail).entries()) {
      let d = this.details.find(
        (d) =>
          !d.visible && d.userData.vehicleType === ROAD_VEHICLES[a.kind].id,
      );
      if (!d && this.details.length < Math.max(5, this.budget.detail)) {
        d = createRoadVehicle(ROAD_VEHICLES[a.kind].id);
        this.group.add(d);
        this.details.push(d);
      }
      if (d) {
        d.visible = true;
        detailed.set(a.id, d);
      }
    }
    for (const slot of this.actors) {
      const a = slot.agent;
      slot.proxy.visible = false;
      slot.mesh = detailed.get(a.id) || slot.proxy;
      slot.mesh.visible = a.active && enabled;
      slot.speed = a.speed;
      if (!a.active) continue;
      slot.mesh.position.set(a.x, 0, a.z);
      slot.mesh.rotation.y = Math.atan2(-a.edge.dx, -a.edge.dz);
      for (const w of slot.mesh.userData.wheels || [])
        w.rotation.x += a.speed * dt * 2;
    }
  }
  take(slot, scene) {
    const mesh = slot.mesh;
    this.core.release(slot.agent);
    if (mesh === slot.proxy) {
      const replacement = slot.proxy.clone();
      replacement.visible = false;
      this.group.add(replacement);
      slot.proxy = replacement;
    } else {
      const i = this.details.indexOf(mesh);
      if (i >= 0) this.details.splice(i, 1);
    }
    // A taken proxy gets its own material before the player may paint/dispose it.
    if (mesh === slot.mesh && mesh.isMesh) {
      mesh.material = mesh.material.clone();
      mesh.geometry = mesh.geometry.clone();
      mesh.userData = {
        ...mesh.userData,
        sharedAsset: false,
        ownedMaterial: true,
        paints: [mesh.material],
      };
    }
    scene.add(mesh);
    slot.mesh = slot.proxy;
    slot.proxy.visible = false;
    return mesh;
  }
}
