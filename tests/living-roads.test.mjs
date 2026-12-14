import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildRoadGraph,
  lanePoint,
  nearestLane,
  nextEdge,
  roadPath,
  signalGreen,
} from "../src/road-graph.js";
import {
  LivingTraffic,
  trafficBudget,
  TRAFFIC_PRESETS,
} from "../src/living-traffic.js";
import { surfaceAt } from "../src/world-map.js";
const regions = [{ z: -1200 }, { z: 1200 }],
  graph = buildRoadGraph(regions),
  p = { x: 0, z: -1200, y: 0 };
test("road graph edges have valid connected nodes and positive metric lengths", () => {
  for (const e of graph.edges) {
    assert.ok(graph.nodes.has(e.from) && graph.nodes.has(e.to));
    assert.ok(e.length > 0 && e.length <= 100);
  }
});
test("all lane samples lie on rendered road data, never random offroad positions", () => {
  for (const e of graph.edges)
    for (const s of [0, e.length / 2, e.length]) {
      const q = lanePoint(graph, e, s);
      assert.equal(surfaceAt(q.x, q.z, regions), "road");
    }
});
test("opposite directed lanes are separated by six metres", () => {
  const e = graph.edges[0],
    reverse = graph.edges.find((b) => b.from === e.to && b.to === e.from),
    a = lanePoint(graph, e, e.length / 2),
    b = lanePoint(graph, reverse, e.length / 2);
  assert.equal(Math.hypot(a.x - b.x, a.z - b.z), 6);
});
test("nearest lane projects onto valid bounded edge", () => {
  const lane = nearestLane(graph, p);
  assert.ok(lane && lane.distance <= 3.1);
  assert.ok(lane.s >= 0 && lane.s <= lane.edge.length);
  assert.equal(nearestLane(graph, { x: 5000, z: 90000 }), null);
});
test("graph traversal avoids immediate U turns when a forward choice exists", () => {
  const e = graph.edges.find((e) => graph.nodes.get(e.to).out.length > 2);
  assert.notEqual(nextEdge(graph, e).to, e.from);
});
test("BFS returns connected road path or empty for unknown nodes", () => {
  const a = nearestLane(graph, p).edge,
    b = nearestLane(graph, { x: -720, z: 1200 }).edge,
    path = roadPath(graph, a.to, b.from);
  assert.ok(path.length);
  assert.equal(path[0].from, a.to);
  assert.equal(path.at(-1).to, b.from);
  assert.deepEqual(roadPath(graph, "bad", b.to), []);
});
test("traffic signals alternate axes every eight seconds", () => {
  assert.equal(signalGreen({ dz: 1 }, 0), true);
  assert.equal(signalGreen({ dz: 0 }, 0), false);
  assert.equal(signalGreen({ dz: 1 }, 8), false);
});
test("traffic spawn obeys lane graph and player exclusion radius", () => {
  const core = new LivingTraffic(graph);
  const a = core.spawn(p);
  assert.ok(a);
  assert.ok(Math.hypot(a.x - p.x, a.z - p.z) >= 50);
  assert.equal(surfaceAt(a.x, a.z, regions), "road");
});
test("traffic refuses blocked spawn and has a hard pool capacity", () => {
  const core = new LivingTraffic(graph, 2);
  assert.equal(
    core.spawn(p, 190, 50, () => true),
    null,
  );
  for (let i = 0; i < 10; i++) core.spawn(p);
  assert.ok(core.active.length <= 2);
});
test("traffic despawns outside radius, reuses identity and respects preset cap", () => {
  const core = new LivingTraffic(graph);
  for (let i = 0; i < 100; i++)
    core.update(0.1, i * 0.1, p, trafficBudget("low", true));
  assert.ok(core.active.length <= 4 && core.active.length > 0);
  const pool = core.pool;
  core.update(
    0.1,
    11,
    { x: 1500, z: 24000 },
    { ...trafficBudget("low", true), cap: 0 },
  );
  assert.equal(core.active.length, 0);
  assert.equal(core.pool, pool);
});
test("mobile and desktop active caps never exceed 24 and 60 and governor reduces load", () => {
  for (const q of ["low", "medium", "high"]) {
    assert.ok(trafficBudget(q, true).cap <= 24);
    assert.ok(trafficBudget(q, false).cap <= 60);
  }
  assert.equal(trafficBudget("high", false, 2).cap, 2);
});

import {
  reportInfraction,
  advanceHeat,
  clearLineOfSight,
} from "../src/police-heat.js";
test("heat is clamped to five and repeated contact has per-kind cooldown", () => {
  const s = { level: 0 };
  for (let i = 0; i < 10; i++) reportInfraction(s, "collision", i * 4);
  assert.equal(s.level, 5);
  const n = s.timer;
  assert.equal(reportInfraction(s, "collision", 36), false);
  assert.equal(s.timer, n);
});
test("base entry adds two heat and ignores rapid duplicate offenses", () => {
  const s = { level: 0 };
  assert.ok(reportInfraction(s, "base", 0));
  assert.equal(s.level, 2);
  assert.equal(reportInfraction(s, "base", 1), false);
});
test("heat stays active with line of sight then decays after 25 unseen seconds", () => {
  const s = { level: 2, timer: 25 };
  for (let i = 0; i < 40; i++) advanceHeat(s, 1, { seen: true });
  assert.equal(s.level, 2);
  for (let i = 0; i < 24; i++) advanceHeat(s, 1);
  assert.equal(s.level, 2);
  advanceHeat(s, 1);
  assert.equal(s.level, 1);
});
test("pursuit disengages fully after evasion cooldown and capture resets", () => {
  const s = { level: 1, timer: 25, capture: 2 };
  advanceHeat(s, 1);
  assert.equal(s.capture, 0);
  for (let i = 0; i < 25; i++) advanceHeat(s, 1);
  assert.equal(s.level, 0);
});
test("capture requires three consecutive seconds, maps clear heat, invalid dt is bounded", () => {
  const s = { level: 3, timer: 25 };
  assert.equal(advanceHeat(s, NaN), false);
  assert.equal(advanceHeat(s, 1, { caught: true }), false);
  assert.equal(advanceHeat(s, 1, { caught: true }), false);
  assert.equal(advanceHeat(s, 1, { caught: true }), true);
  s.level = 2;
  advanceHeat(s, 1, { hidden: true });
  assert.equal(s.level, 0);
});
test("police LOS is blocked by scenery and limited by detection radius", () => {
  const a = { x: 0, z: 0 };
  assert.ok(clearLineOfSight(a, { x: 0, z: 80 }, () => 0));
  assert.ok(!clearLineOfSight(a, { x: 0, z: 80 }, () => 12));
  assert.ok(!clearLineOfSight(a, { x: 0, z: 180 }, () => 0));
});

import {
  MISSION_CHAIN,
  createChainProgress,
  startChain,
  stepChain,
  failChain,
} from "../src/mission-chains.js";
test("ten data-driven jobs span all six required archetypes", () => {
  assert.equal(MISSION_CHAIN.length, 10);
  assert.equal(new Set(MISSION_CHAIN.map((m) => m.type)).size, 6);
});
test("mission prerequisites lock later jobs and reject invalid starts", () => {
  const p = createChainProgress();
  assert.equal(p["road-01"].status, "available");
  assert.equal(p["road-02"].status, "locked");
  assert.equal(startChain(p, "road-02"), false);
  assert.equal(startChain(p, "bad"), false);
});
test("mission state progresses checkpoints, unlocks chain and pays exactly once", () => {
  const p = createChainProgress();
  assert.ok(startChain(p, "road-01"));
  const ctx = { inCar: true, speed: 0, y: 0 };
  assert.equal(
    stepChain(p, "road-01", 0.1, { ...ctx, x: -3, z: -1200 }).type,
    "checkpoint",
  );
  const event = stepChain(p, "road-01", 0.1, { ...ctx, x: -3, z: -1370 });
  assert.equal(event.reward, 80);
  assert.equal(p["road-02"].status, "available");
  assert.ok(startChain(p, "road-01"));
  stepChain(p, "road-01", 0.1, { ...ctx, x: -3, z: -1200 });
  assert.equal(
    stepChain(p, "road-01", 0.1, { ...ctx, x: -3, z: -1370 }).reward,
    0,
  );
});
test("timed jobs fail and retry resets timer/checkpoints", () => {
  const p = createChainProgress(
    Object.fromEntries(
      MISSION_CHAIN.slice(0, 3).map((m) => [m.id, { status: "completed" }]),
    ),
  );
  assert.ok(startChain(p, "road-04"));
  p["road-04"].elapsed = 119.9;
  assert.equal(stepChain(p, "road-04", 0.2, { x: 0, z: 0 }).type, "failed");
  assert.ok(startChain(p, "road-04"));
  assert.equal(p["road-04"].elapsed, 0);
});
test("passenger pickup requires stopped road car; scenic photo needs explicit action", () => {
  const p = createChainProgress({ "road-01": { status: "completed" } });
  startChain(p, "road-02");
  assert.equal(
    stepChain(p, "road-02", 0.1, { x: 3, z: -1200, speed: 0, roadCar: false }),
    null,
  );
  assert.equal(
    stepChain(p, "road-02", 0.1, { x: 3, z: -1200, speed: 0, roadCar: true })
      .type,
    "checkpoint",
  );
  failChain(p, "road-02");
  assert.equal(p["road-02"].status, "failed");
});
test("chain load normalizes invalid progress and permits at most one active job", () => {
  const p = createChainProgress({
    "road-01": { status: "active", checkpoint: 999, elapsed: NaN },
    "road-02": { status: "active" },
  });
  assert.equal(p["road-01"].checkpoint, 1);
  assert.equal(p["road-01"].elapsed, 0);
  assert.equal(p["road-02"].status, "locked");
});

import {
  normalizeSave,
  decodeSave,
  writeSave,
  readSave,
  resetSave,
  SAVE_KEY,
} from "../src/save-game.js";
test("legacy unversioned save migrates money, inventory and settings", () => {
  const r = decodeSave(
    JSON.stringify({
      wallet: { coins: 812, owned: ["bike"] },
      quality: "medium",
      completed: ["pink-city"],
    }),
  );
  assert.equal(r.status, "migrated");
  assert.equal(r.data.schemaVersion, 1);
  assert.equal(r.data.wallet.coins, 812);
  assert.deepEqual(r.data.wallet.owned, ["bike"]);
  assert.equal(r.data.quality, "medium");
});
test("version one save round trips missions, heat, position, ownership and settings", () => {
  const map = new Map(),
    storage = { getItem: (k) => map.get(k), setItem: (k, v) => map.set(k, v) };
  const p = createChainProgress();
  startChain(p, "road-01");
  p["road-01"].checkpoint = 1;
  const out = writeSave(storage, {
    chains: p,
    wallet: { coins: 900 },
    position: { x: -3, z: -1300, inCar: true, heading: 1 },
    heat: { level: 4, timer: 13 },
    parked: { x: -3, z: -1320, heading: 0.5, inCar: true },
    garageItems: ["bike"],
    quality: "high",
  });
  assert.ok(out.ok);
  const r = readSave(storage);
  assert.equal(r.data.chains["road-01"].checkpoint, 1);
  assert.equal(r.data.heat.level, 4);
  assert.equal(r.data.position.z, -1300);
  assert.equal(r.data.parked.z, -1320);
  assert.equal(r.data.homeOwned, true);
  assert.deepEqual(r.data.garageItems, ["bike"]);
  assert.equal(r.data.quality, "high");
});
test("corrupt JSON, null, arrays and primitive saves recover without throwing", () => {
  for (const raw of ["{bad", "null", "[]", "false", "42", '"bad"']) {
    const s = decodeSave(raw);
    assert.equal(s.status, "corrupt");
    assert.equal(s.data.wallet.coins, 100);
  }
});
test("malformed fields, nested nulls and out-of-bounds positions are sanitized", () => {
  const r = normalizeSave({
    wallet: null,
    chains: null,
    quality: "ULTRA",
    heat: { level: 100, timer: -20 },
    position: { x: 1e9, z: 0 },
    wardrobes: { veer: null },
    completed: [null, {}, "pink-city"],
  });
  assert.equal(r.position, null);
  assert.equal(r.heat.level, 5);
  assert.equal(r.heat.timer, 0);
  assert.equal(r.quality, "low");
  assert.deepEqual(r.completed, ["pink-city"]);
});
test("unknown save schema remains read-only instead of overwriting newer data", () => {
  const r = decodeSave('{"schemaVersion":2}');
  assert.equal(r.readOnly, true);
  let written = false;
  assert.equal(writeSave({ setItem: () => (written = true) }, {}, r).ok, false);
  assert.equal(written, false);
});
test("storage exceptions and quota limits stay playable; reset removes only game key", () => {
  const unavailable = {
    getItem() {
      throw Error();
    },
    setItem() {
      throw Error();
    },
    removeItem() {
      throw Error();
    },
  };
  assert.equal(readSave(unavailable).status, "unavailable");
  assert.equal(writeSave(unavailable, {}).ok, false);
  assert.equal(resetSave(unavailable), false);
  let removed;
  assert.ok(resetSave({ removeItem: (k) => (removed = k) }));
  assert.equal(removed, SAVE_KEY);
});

test("photo objectives reject movement or missing shutter input", () => {
  const p = createChainProgress({
    "road-01": { status: "completed" },
    "road-02": { status: "completed" },
  });
  startChain(p, "road-03");
  assert.equal(
    stepChain(p, "road-03", 0.1, { x: -3, z: -1300, speed: 0, photo: false }),
    null,
  );
  assert.equal(
    stepChain(p, "road-03", 0.1, { x: -3, z: -1300, speed: 4, photo: true }),
    null,
  );
  assert.equal(
    stepChain(p, "road-03", 0.1, { x: -3, z: -1300, speed: 0, photo: true })
      .type,
    "checkpoint",
  );
});
test("aircraft cargo enforces fixed-wing vehicle, ground stop and flight altitude", () => {
  const p = createChainProgress(
    Object.fromEntries(
      MISSION_CHAIN.slice(0, 9).map((m) => [m.id, { status: "completed" }]),
    ),
  );
  startChain(p, "road-10");
  const ctx = { x: 960, z: 7400, speed: 0, y: 0 };
  assert.equal(stepChain(p, "road-10", 0.1, { ...ctx, aircraft: false }), null);
  assert.equal(
    stepChain(p, "road-10", 0.1, { ...ctx, aircraft: true }).type,
    "checkpoint",
  );
  assert.equal(
    stepChain(p, "road-10", 0.1, {
      x: 960,
      z: 6800,
      speed: 40,
      y: 10,
      aircraft: true,
    }),
    null,
  );
  assert.equal(
    stepChain(p, "road-10", 0.1, {
      x: 960,
      z: 6800,
      speed: 40,
      y: 30,
      aircraft: true,
    }).type,
    "checkpoint",
  );
});
test("evade drill starts heat event and cannot finish until heat is lost", () => {
  const p = createChainProgress(
    Object.fromEntries(
      MISSION_CHAIN.slice(0, 6).map((m) => [m.id, { status: "completed" }]),
    ),
  );
  startChain(p, "road-07");
  assert.equal(
    stepChain(p, "road-07", 0.1, { x: -3, z: -2100, heat: 0 }).type,
    "drill",
  );
  assert.equal(
    stepChain(p, "road-07", 0.1, { x: -3, z: -2300, heat: 1 }),
    null,
  );
  const restored = createChainProgress(JSON.parse(JSON.stringify(p)));
  assert.equal(
    stepChain(restored, "road-07", 0.1, { x: -3, z: -2300, heat: 0 }).type,
    "completed",
  );
});
test("red signal brings lane vehicle to stop line without crossing intersection", () => {
  const core = new LivingTraffic(graph, 1),
    e = graph.edges.find(
      (e) =>
        graph.nodes.get(e.to).control === "signal" &&
        Math.abs(e.dz) > 0.5 &&
        e.length > 15,
    ),
    a = core.pool[0],
    q = lanePoint(graph, e, e.length - 10);
  Object.assign(a, {
    active: true,
    edge: e,
    s: e.length - 10,
    x: q.x,
    z: q.z,
    speed: 10,
    turn: 0,
  });
  const observer = { ...q, x: q.x + 40, y: 0 };
  for (let i = 0; i < 160; i++)
    core.update(0.05, 9, observer, { cap: 1, radius: 190 });
  assert.equal(a.edge, e);
  assert.ok(a.s <= e.length - 4);
  assert.ok(a.speed < 0.4);
});
test("traffic following brakes for the player and avoids stationary vehicle overlap", () => {
  const core = new LivingTraffic(graph, 1),
    a = core.spawn(p),
    stop = { x: a.x + a.edge.dx * 10, z: a.z + a.edge.dz * 10, y: 0 };
  for (let i = 0; i < 100; i++)
    core.update(0.05, i * 0.05, stop, { cap: 1, radius: 190 });
  assert.ok(Math.hypot(a.x - stop.x, a.z - stop.z) >= 5);
  assert.ok(a.speed < 1);
});

test("road exits recycle pooled actors, with explicit graph spawn/despawn metadata", () => {
  assert.equal(graph.spawnPoints.length, graph.edges.length);
  assert.ok(graph.despawnNodes.length);
  const e = graph.edges.find((e) => graph.despawnNodes.includes(e.to)),
    core = new LivingTraffic(graph, 1),
    a = core.pool[0],
    q = lanePoint(graph, e, e.length - 0.01);
  Object.assign(a, {
    active: true,
    edge: e,
    s: e.length - 0.01,
    x: q.x,
    z: q.z,
    speed: 20,
    turn: 0,
  });
  core.update(0.1, 0, { x: q.x + 40, z: q.z, y: 0 }, { cap: 1, radius: 190 });
  assert.equal(a.active, false);
});
test("hard traffic caps survive oversized preset configuration and angles wrap in saves", () => {
  const original = { ...TRAFFIC_PRESETS.high };
  try {
    TRAFFIC_PRESETS.high.mobile = 99;
    TRAFFIC_PRESETS.high.desktop = 99;
    assert.equal(trafficBudget("high", true).cap, 24);
    assert.equal(trafficBudget("high", false).cap, 60);
    assert.equal(trafficBudget("high", false, 0, 3).cap, 57);
  } finally {
    Object.assign(TRAFFIC_PRESETS.high, original);
  }
  assert.ok(
    Math.abs(
      normalizeSave({ position: { x: 0, z: 0, heading: Math.PI * 20 + 0.5 } })
        .position.heading - 0.5,
    ) < 1e-8,
  );
});
