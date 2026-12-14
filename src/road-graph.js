import { SpatialGrid } from "./spatial.js";
import { WORLD_BOUNDS, surfaceAt } from "./world-map.js";

// Shared metric road contract used by world.js; no mesh-name guessing or invented
// routes through buildings. Real-data districts deliberately opt out in this alpha.
export function buildRoadGraph(regions) {
  const segments = [];
  const add = (x, z, xx, zz) =>
    segments.push({ a: { x, z }, b: { x: xx, z: zz } });
  for (const x of [0, -720]) add(x, -24980, x, 24980);
  for (const r of regions) {
    add(-1090, r.z, 590, r.z);
    for (const n of [-144, -72, 0, 72, 144]) {
      add(n, r.z - 235, n, r.z + 235);
      add(-250, r.z + n, 250, r.z + n);
    }
  }
  const nodes = new Map(),
    edges = [],
    index = new SpatialGrid(128);
  const node = (p) => {
    const id = `${p.x.toFixed(3)}:${p.z.toFixed(3)}`;
    if (!nodes.has(id)) nodes.set(id, { ...p, id, out: [], control: null });
    return nodes.get(id);
  };
  const unique = new Set();
  for (const s of segments) {
    const vertical = s.a.x === s.b.x,
      start = vertical ? s.a.z : s.a.x,
      end = vertical ? s.b.z : s.b.x;
    const cuts = new Set([start, end]);
    for (let v = start + 100; v < end; v += 100) cuts.add(v);
    for (const t of segments) {
      if (vertical === (t.a.x === t.b.x)) continue;
      const value = vertical ? t.a.z : t.a.x,
        cross = vertical ? s.a.x : s.a.z;
      if (
        value >= start &&
        value <= end &&
        cross >= (vertical ? t.a.x : t.a.z) &&
        cross <= (vertical ? t.b.x : t.b.z)
      )
        cuts.add(value);
    }
    // Include every collinear endpoint/subdivision to avoid overlapping edges.
    for (const t of segments)
      if (
        vertical === (t.a.x === t.b.x) &&
        (vertical ? t.a.x === s.a.x : t.a.z === s.a.z)
      ) {
        const lo = vertical ? t.a.z : t.a.x,
          hi = vertical ? t.b.z : t.b.x;
        for (let v = lo; v <= hi; v += 100)
          if (v > start && v < end) cuts.add(v);
        if (hi > start && hi < end) cuts.add(hi);
      }
    const sorted = [...cuts].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) {
      const a = node(
          vertical
            ? { x: s.a.x, z: sorted[i - 1] }
            : { x: sorted[i - 1], z: s.a.z },
        ),
        b = node(
          vertical ? { x: s.a.x, z: sorted[i] } : { x: sorted[i], z: s.a.z },
        );
      const key = [a.id, b.id].sort().join("|");
      if (unique.has(key)) continue;
      unique.add(key);
      if (surfaceAt((a.x + b.x) / 2, (a.z + b.z) / 2, regions) !== "road")
        continue;
      for (const [from, to] of [
        [a, b],
        [b, a],
      ]) {
        const length = Math.hypot(to.x - from.x, to.z - from.z);
        if (length < 0.01) continue;
        const edge = {
          id: edges.length,
          from: from.id,
          to: to.id,
          length,
          dx: (to.x - from.x) / length,
          dz: (to.z - from.z) / length,
          limit: regions.some((r) => Math.abs((a.z + b.z) / 2 - r.z) < 260)
            ? 12
            : 22,
        };
        edges.push(edge);
        from.out.push(edge.id);
        index.add(
          edge,
          Math.min(a.x, b.x) - 8,
          Math.min(a.z, b.z) - 8,
          Math.max(a.x, b.x) + 8,
          Math.max(a.z, b.z) + 8,
        );
      }
    }
  }
  for (const n of nodes.values())
    if (n.out.length > 2) n.control = Math.abs(n.x) < 1 ? "signal" : "stop";
  return {
    nodes,
    edges,
    index,
    bounds: WORLD_BOUNDS,
    spawnPoints: edges.map((e) => ({ edge: e.id, s: e.length / 2 })),
    despawnNodes: [...nodes.values()]
      .filter((n) => n.out.length === 1)
      .map((n) => n.id),
  };
}
export function lanePoint(graph, edge, s, offset = 0) {
  const a = graph.nodes.get(edge.from);
  return {
    x: a.x + edge.dx * s - edge.dz * (3 + offset),
    z: a.z + edge.dz * s + edge.dx * (3 + offset),
  };
}
export function nearestLane(graph, p, radius = 180) {
  let best = null;
  for (const e of graph.index.query(p.x, p.z, radius)) {
    const a = graph.nodes.get(e.from),
      s = Math.max(
        0,
        Math.min(e.length, (p.x - a.x) * e.dx + (p.z - a.z) * e.dz),
      ),
      q = lanePoint(graph, e, s),
      distance = Math.hypot(q.x - p.x, q.z - p.z);
    if (distance <= radius && (!best || distance < best.distance))
      best = { edge: e, s, distance, ...q };
  }
  return best;
}
export function nextEdge(graph, edge, seed = 0, target = null) {
  const out = graph.nodes.get(edge.to).out.map((id) => graph.edges[id]),
    choices = out.filter((e) => e.to !== edge.from),
    options = choices.length ? choices : out;
  if (target)
    return options.sort((a, b) => {
      const aa = graph.nodes.get(a.to),
        bb = graph.nodes.get(b.to);
      return (
        Math.hypot(aa.x - target.x, aa.z - target.z) -
        Math.hypot(bb.x - target.x, bb.z - target.z)
      );
    })[0];
  return options[Math.abs(seed) % options.length];
}
export function signalGreen(edge, time) {
  return Math.floor(time / 8) % 2 === (Math.abs(edge.dz) > 0.5 ? 0 : 1);
}
// BFS runs at most on pursuit route refresh, not per rendered frame.
export function roadPath(graph, from, to) {
  if (!graph.nodes.has(from) || !graph.nodes.has(to)) return [];
  const queue = [from],
    previous = new Map([[from, null]]);
  for (let i = 0; i < queue.length; i++) {
    const id = queue[i];
    if (id === to) break;
    for (const n of graph.nodes.get(id).out) {
      const e = graph.edges[n];
      if (!previous.has(e.to)) {
        previous.set(e.to, e);
        queue.push(e.to);
      }
    }
  }
  if (!previous.has(to)) return [];
  const result = [];
  for (let id = to; id !== from;) {
    const e = previous.get(id);
    result.unshift(e);
    id = e.from;
  }
  return result;
}
