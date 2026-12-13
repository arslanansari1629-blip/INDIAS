import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildShops,
  createWallet,
  awardCoins,
  purchase,
  nearestShop,
  makePickups,
  attackTarget,
} from "../src/sandbox.js";
import { createArcadeVehicle } from "../src/expansion.js";
const regions = [
  "jaipur",
  "mumbai",
  "delhi",
  "goa",
  "ladakh",
  "varanasi",
  "bengaluru",
].map((id, i) => ({ id, name: id, z: -3500 + i * 1100 }));
test("56 stable fictional shops have distinct IDs, physical entrances and all eight categories", () => {
  const shops = buildShops(regions);
  assert.equal(shops.length, 56);
  assert.equal(new Set(shops.map((s) => s.id)).size, 56);
  for (const r of regions)
    assert.equal(shops.filter((s) => s.region === r.id).length, 8);
  const s = shops[0];
  assert.equal(nearestShop(shops, s.entranceX, s.z), s);
  assert.equal(nearestShop(shops, 0, 0), null);
  assert.equal(new Set(makePickups(regions).map((t) => t.id)).size, 56);
});
test("coins migrate safely, claim rewards once and debit purchases atomically", () => {
  const w = createWallet();
  assert.equal(w.coins, 100);
  assert.equal(awardCoins(w, "m", 50), 50);
  assert.equal(awardCoins(w, "m", 50), 0);
  assert.equal(awardCoins(w, "bad", -9), 0);
  assert.equal(purchase(w, "bikes", "bike").ok, true);
  assert.equal(w.coins, 30);
  assert.equal(purchase(w, "bikes", "bike").ok, false);
  assert.equal(w.coins, 30);
  assert.equal(purchase(w, "aviation", "helicopter").ok, false);
  assert.equal(purchase(w, "cars", "unknown").ok, false);
  assert.equal(w.coins, 30);
  const restored = createWallet(w);
  assert.equal(restored.coins, 30);
  assert.deepEqual(restored.owned, ["bike"]);
  assert.deepEqual(
    createWallet({ coins: -100, owned: ["invalid"], claims: ["a", "a", null] }),
    { coins: 0, claims: ["a"], owned: [] },
  );
});
test("sparring targets must be visible, in range, in front, not recovering and unobstructed", () => {
  const actor = (x, z) => ({
    mesh: { visible: true, position: { x, z }, userData: {} },
  });
  const front = actor(0, -2),
    behind = actor(0, 1),
    far = actor(0, -20);
  assert.equal(attackTarget([behind, far, front], { x: 0, z: 0 }, 0, 3), front);
  assert.equal(
    attackTarget([front], { x: 0, z: 0 }, 0, 3, () => true),
    null,
  );
  front.mesh.userData.stunRemaining = 2;
  assert.equal(attackTarget([front], { x: 0, z: 0 }, 0, 3), null);
});
test("original procedural vehicle meshes have appropriate wheel/rotor nodes and bounded geometry", () => {
  for (const type of ["bike", "helicopter"]) {
    const m = createArcadeVehicle(type);
    let triangles = 0;
    m.traverse((o) => {
      if (o.isMesh)
        triangles +=
          (o.geometry.index?.count || o.geometry.attributes.position.count) / 3;
    });
    assert.ok(triangles < 10000);
    assert.equal(m.userData.arcade, type);
    assert.equal(m.userData.wheels.length, type === "bike" ? 2 : 0);
    assert.equal(m.userData.rotors.length, type === "helicopter" ? 1 : 0);
  }
});

test("grass cells stay world anchored while moving and fit their instanced budgets", async () => {
  const { grassSeeds } = await import("../src/expansion.js");
  const a = grassSeeds(0, 0, "high"),
    b = grassSeeds(25, 0, "high");
  assert.ok(a.length <= 360);
  assert.ok(grassSeeds(0, 0, "medium").length <= 140);
  const old = new Map(a.map((p) => [p.id, p]));
  let common = 0;
  for (const p of b)
    if (old.has(p.id)) {
      assert.deepEqual(p, old.get(p.id));
      common++;
    }
  assert.ok(common > 200);
});
