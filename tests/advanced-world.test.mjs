import { test } from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import {
  MAX_HEALTH,
  safeHealth,
  WORLD_PLACES,
  BASE,
  insideBase,
  stepDefense,
} from "../src/world-places.js";
import { AdvancedWorld } from "../src/advanced-world.js";
import { AIRCRAFT, createAircraft } from "../src/frontier.js";
import { ROAD_VEHICLES, createRoadVehicle } from "../src/road-vehicles.js";
import { createAnimal } from "../src/wildlife.js";
import { inWorldBounds } from "../src/world-map.js";

test("200 health validates saved values and all new destinations have safe ground arrivals", () => {
  assert.equal(MAX_HEALTH, 200);
  assert.equal(safeHealth(undefined), 200);
  assert.equal(safeHealth(-99), 1);
  assert.equal(safeHealth(900), 200);
  assert.equal(safeHealth(132), 132);
  const world = new AdvancedWorld(new THREE.Scene());
  for (const p of WORLD_PLACES) {
    assert.ok(inWorldBounds(p.x, p.z, 2));
    assert.equal(world.heightAt(p.x, p.z, 1.3), 0, p.id);
  }
  assert.ok(
    !insideBase({ ...WORLD_PLACES.find((p) => p.id === "military"), y: 0 }),
  );
  assert.ok(insideBase({ x: BASE.x, z: BASE.z, y: 0 }));
  assert.ok(!insideBase({ x: BASE.x, z: BASE.z, y: 100 }));
});
test("restricted area has two-second grace, bounded cooldown damage, cover and exit reset", () => {
  const state = { time: 0, cooldown: 0, alert: false };
  let damage = 0;
  for (let i = 0; i < 19; i++) damage += stepDefense(state, 0.1, true, true);
  assert.equal(damage, 0);
  for (let i = 0; i < 12; i++) damage += stepDefense(state, 0.1, true, true);
  assert.ok(damage > 0 && damage <= 36);
  assert.ok(state.alert);
  for (let i = 0; i < 50; i++)
    assert.equal(stepDefense(state, 0.1, true, false), 0);
  stepDefense(state, 0.1, false, true);
  assert.equal(state.time, 0);
  assert.equal(state.alert, false);
  assert.equal(stepDefense(state, 100, true, true), 0);
  assert.equal(state.time, 0.25);
});
test("twelve airframes have distinct silhouettes and fighter jets retain working flight model metadata", () => {
  assert.equal(AIRCRAFT.length, 12);
  const shapes = new Set();
  for (let i = 0; i < 12; i++) {
    const a = createAircraft(i);
    shapes.add(a.userData.airframe);
    for (const pivot of [
      ...a.userData.wheels,
      ...a.userData.propellers,
      ...a.userData.exhausts,
    ]) {
      assert.ok(pivot.parent, "animated part remains attached");
      assert.ok(
        pivot === a || a.getObjectById(pivot.id),
        "animated part belongs to aircraft",
      );
    }
    assert.equal(a.userData.wheels.length, 3);
    assert.equal(a.userData.aircraft, true);
    const b = new THREE.Box3().setFromObject(a),
      size = b.getSize(new THREE.Vector3());
    assert.ok(size.x > 7 && size.z > 5 && size.x < 40 && size.z < 40);
  }
  assert.equal(shapes.size, 12);
  assert.ok(createAircraft(10).userData.fighter);
  assert.ok(createAircraft(11).userData.jet);
});
test("five new driveable road archetypes keep independent wheel pivots and bounded geometry", () => {
  assert.equal(ROAD_VEHICLES.length, 5);
  for (const v of ROAD_VEHICLES) {
    const car = createRoadVehicle(v.id);
    assert.equal(car.userData.wheels.length, 4);
    assert.equal(car.userData.vehicleType, v.id);
    let triangles = 0;
    car.traverse((o) => {
      if (o.isMesh)
        triangles +=
          (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    });
    assert.ok(triangles < 7000);
  }
  const patrol = createRoadVehicle("trail-suv", undefined, true);
  assert.equal(patrol.userData.lamps.length, 2);
});
test("wildlife has articulated legs/tails and expansion culls/clears defense in real-data maps", () => {
  for (const type of ["monkey", "dog"]) {
    const a = createAnimal(type);
    assert.equal(a.userData.species, type);
    assert.equal(a.userData.legs.length, 4);
    assert.ok(a.userData.tail);
  }
  const world = new AdvancedWorld(new THREE.Scene());
  assert.equal(world.forests.length, 2);
  assert.equal(world.forestPoints.length, 2000);
  assert.ok(world.canRest(new THREE.Vector3(-326, 0, -18000)));
  assert.equal(world.heightAt(-320, -18000, 0, true), 7.3);
  assert.equal(world.heightAt(-320, -18000, 0, false), 0);
  world.defense.alert = true;
  world.update(0.1, 1, new THREE.Vector3(), { customMap: {}, quality: "low" });
  assert.equal(world.group.visible, false);
  assert.equal(world.defense.alert, false);
});
