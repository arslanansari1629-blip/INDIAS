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
import { LivingTraffic, trafficBudget } from "../src/living-traffic.js";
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
