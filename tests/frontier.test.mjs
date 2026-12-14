import { test } from "node:test";
import assert from "node:assert/strict";
import {
  AIRCRAFT,
  AIRPORT,
  EQUIPMENT,
  RIVERS,
  SERVICES,
  createAircraft,
  createBoat,
  createOriginalHuman,
  createEquipment,
  navigableWater,
  flightStep,
  advancePursuit,
} from "../src/frontier.js";
import { createWallet, purchase } from "../src/sandbox.js";
import { inWorldBounds, surfaceAt } from "../src/world-map.js";
test("airport runway and twelve distinct original aircraft fit the extended world", () => {
  assert.equal(AIRCRAFT.length, 12);
  assert.equal(new Set(AIRCRAFT.map((a) => a.id)).size, 12);
  assert.ok(inWorldBounds(AIRPORT.x, AIRPORT.z + AIRPORT.length / 2));
  for (let i = 0; i < AIRCRAFT.length; i++) {
    const a = createAircraft(i);
    assert.ok(
      a.userData.jet
        ? a.userData.exhausts.length > 0
        : a.userData.propellers.length > 0,
    );
    assert.equal(a.userData.wheels.length, 3);
    assert.equal(a.userData.vehicleType, AIRCRAFT[i].id);
    let triangles = 0;
    a.traverse((o) => {
      if (o.isMesh)
        triangles +=
          (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    });
    assert.ok(triangles < 20000);
  }
  assert.equal(surfaceAt(AIRPORT.x, AIRPORT.z, []), "road");
});
test("fixed wing flight requires lift speed, descends at low speed, clamps height and blocks obstacle penetration", () => {
  assert.equal(flightStep(0, 10, 1, 1, 0, true).altitude, 0);
  assert.equal(flightStep(0, 40, 1, 1, 0, true).altitude, 18);
  assert.equal(flightStep(100, 15, 0, 1, 0, true).altitude, 90);
  assert.equal(flightStep(799, 50, 1, 1, 0, true).altitude, 800);
  assert.ok(flightStep(20, 40, -1, 1, 10, true).blocked);
  assert.equal(flightStep(199, 0, 1, 1, 0, false).altitude, 200);
});
test("navigable invented channel and coast stay within banks/bounds, and river reaches are labelled not geographic data", () => {
  for (let z = -24990; z < 24990; z += 50) {
    assert.ok(navigableWater(650, z, 2));
    assert.ok(navigableWater(-1300, z, 2));
    assert.ok(!navigableWater(600, z, 2));
  }
  assert.ok(!navigableWater(650, 25001));
  assert.equal(RIVERS.length, 16);
  assert.equal(createBoat().userData.vehicleType, "boat");
  assert.equal(SERVICES.length, 3);
});
test("100 fictional equipment variants have stable owned IDs, atomic debit and five shape families", () => {
  assert.equal(EQUIPMENT.length, 100);
  assert.equal(new Set(EQUIPMENT.map((e) => e.id)).size, 100);
  assert.equal(new Set(EQUIPMENT.map((e) => e.family)).size, 5);
  const w = createWallet({ coins: 1000 });
  for (const id of ["stun-1", "stun-100"]) {
    assert.ok(purchase(w, "equipment", id).ok);
    const coins = w.coins;
    assert.ok(!purchase(w, "equipment", id).ok);
    assert.equal(w.coins, coins);
  }
  assert.deepEqual(createWallet(w).owned, w.owned);
  assert.equal(createEquipment(EQUIPMENT[99]).userData.equipment, "stun-100");
});
test("original human retains independent articulated limbs and owned wardrobe materials after batching", () => {
  const h = createOriginalHuman();
  assert.ok(h.userData.original);
  assert.equal(h.userData.legs.length, 2);
  assert.equal(h.userData.arms.length, 2);
  const names = new Set();
  h.traverse((o) => {
    if (o.isMesh) {
      names.add(o.material.name);
      assert.ok(o.userData.ownedMaterial);
    }
  });
  assert.ok(names.has("T-shirt"));
  assert.ok(names.has("short"));
  assert.ok(h.userData.arms[0].children.length > 0);
});
test("patrol heat decays, capture requires three close slow seconds, and real city travel clears heat", () => {
  const s = { level: 2, timer: 1, capture: 0 };
  advancePursuit(s, 1, {});
  assert.equal(s.level, 1);
  assert.ok(!advancePursuit(s, 1, { caught: true }));
  assert.ok(!advancePursuit(s, 1, { caught: true }));
  assert.ok(advancePursuit(s, 1, { caught: true }));
  assert.equal(s.level, 0);
  s.level = 3;
  advancePursuit(s, 0.1, { hidden: true });
  assert.equal(s.level, 0);
});

test("facility service arrivals are outside solid buildings", async () => {
  const { Frontier } = await import("../src/frontier.js");
  const THREE = await import("three");
  const f = new Frontier(new THREE.Scene(), []);
  for (const service of SERVICES)
    assert.equal(f.heightAt(service.x, service.z, 0.4), 0, service.name);
});
