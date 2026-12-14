import { LIVING_ROADS } from "./living-config.js";
import { SpatialGrid } from "./spatial.js";
import { lanePoint, nextEdge, signalGreen } from "./road-graph.js";
export const TRAFFIC_PRESETS = {
  low: { desktop: 6, mobile: 4, radius: 190, detail: 1 },
  medium: { desktop: 30, mobile: 12, radius: 260, detail: 5 },
  high: { desktop: 60, mobile: 16, radius: 340, detail: 10 },
};
export function trafficBudget(
  quality = "low",
  mobile = false,
  boost = 0,
  patrols = 0,
) {
  const p = TRAFFIC_PRESETS[quality] || TRAFFIC_PRESETS.low;
  return {
    ...p,
    cap:
      boost >= 2
        ? 2
        : Math.max(
            0,
            Math.min(
              (mobile ? 24 : 60) - patrols,
              p[mobile ? "mobile" : "desktop"],
            ),
          ),
  };
}
export class LivingTraffic {
  constructor(graph, capacity = 60) {
    this.graph = graph;
    this.capacity = Math.min(60, capacity);
    this.pool = Array.from({ length: this.capacity }, (_, id) => ({
      id,
      active: false,
      kind: id % 5,
      speed: 0,
      wait: 0,
      offset: 0,
      clock: 0,
    }));
    this.grid = new SpatialGrid(16);
    this.serial = 0;
    this.spawnClock = 0;
    this.stats = { updates: 0, spawns: 0, releases: 0, aiMs: 0 };
  }
  get active() {
    return this.pool.filter((a) => a.active);
  }
  release(a) {
    if (a.active) this.stats.releases++;
    a.active = false;
    a.speed = 0;
  }
  clear() {
    for (const a of this.pool) this.release(a);
    this.grid = new SpatialGrid(16);
  }
  spawn(p, radius = 190, minDistance = 50, blocked = () => false) {
    const slot = this.pool.find((a) => !a.active);
    if (!slot) return null;
    const candidates = this.graph.index.query(p.x, p.z, radius);
    for (let j = 0; j < candidates.length; j++) {
      const e = candidates[(j + this.serial * 17) % candidates.length],
        s = e.length * 0.5,
        q = lanePoint(this.graph, e, s),
        distance = Math.hypot(q.x - p.x, q.z - p.z);
      if (
        distance < minDistance ||
        distance > radius - 12 ||
        blocked(q.x, q.z) ||
        this.active.some((a) => Math.hypot(a.x - q.x, a.z - q.z) < 14)
      )
        continue;
      Object.assign(slot, {
        active: true,
        edge: e,
        s,
        x: q.x,
        z: q.z,
        speed: 0,
        wait: 0,
        offset: 0,
        clock: 0,
        turn: this.serial++,
      });
      this.stats.spawns++;
      return slot;
    }
    return null;
  }
  update(dt, time, p, budget, blocked = () => false) {
    const start = performance.now();
    dt = Math.max(0, Math.min(0.1, dt));
    let active = this.active;
    for (const a of active)
      if (Math.hypot(a.x - p.x, a.z - p.z) > budget.radius + 30)
        this.release(a);
    active = this.active;
    for (const a of active.slice(budget.cap)) this.release(a);
    this.spawnClock += dt;
    if (this.spawnClock >= 0.35) {
      this.spawnClock = 0;
      for (let i = 0; i < 2 && this.active.length < budget.cap; i++)
        this.spawn(p, budget.radius, 50, blocked);
    }
    this.grid = new SpatialGrid(16);
    for (const a of this.active)
      this.grid.add(a, a.x - 2, a.z - 2, a.x + 2, a.z + 2);
    for (const a of this.active) {
      const distance = Math.hypot(a.x - p.x, a.z - p.z);
      a.clock += dt;
      const interval = distance < 90 ? 0.05 : distance < 180 ? 0.1 : 0.25;
      if (a.clock < interval) continue;
      const step = Math.min(0.3, a.clock);
      a.clock = 0;
      const edge = a.edge,
        node = this.graph.nodes.get(edge.to),
        remaining = edge.length - a.s,
        near = this.grid.query(a.x, a.z, 24);
      const ahead = near
        .filter(
          (b) =>
            b !== a &&
            b.active &&
            (b.x - a.x) * edge.dx + (b.z - a.z) * edge.dz > 0 &&
            Math.abs((b.x - a.x) * edge.dz - (b.z - a.z) * edge.dx) < 2.8,
        )
        .sort(
          (b, c) =>
            Math.hypot(b.x - a.x, b.z - a.z) - Math.hypot(c.x - a.x, c.z - a.z),
        )[0];
      const gap = ahead ? Math.hypot(ahead.x - a.x, ahead.z - a.z) : Infinity;
      let limit = edge.limit;
      // Yield to cross traffic already in junction, never overtake there.
      const junction = LIVING_ROADS.roadControls && node.out.length > 2;
      if (junction && remaining < 15) {
        const red = node.control === "signal" && !signalGreen(edge, time);
        if (node.control === "stop") a.wait += step;
        const occupied = near.some(
          (b) =>
            b !== a &&
            b.active &&
            Math.hypot(b.x - node.x, b.z - node.z) < 7 &&
            Math.abs(b.edge.dx * edge.dx + b.edge.dz * edge.dz) < 0.5,
        );
        if (red || (node.control === "stop" && a.wait < 1) || occupied)
          limit = Math.min(limit, Math.max(0, remaining - 5) * 0.7);
      }
      const playerAlong = (p.x - a.x) * edge.dx + (p.z - a.z) * edge.dz,
        playerAcross = Math.abs((p.x - a.x) * edge.dz - (p.z - a.z) * edge.dx);
      if (
        (p.y || 0) < 3 &&
        playerAlong > 0 &&
        playerAlong < 18 &&
        playerAcross < 3.5
      )
        limit = Math.min(limit, Math.max(0, playerAlong - 7));
      const pass =
        gap < 18 &&
        ahead?.speed < edge.limit * 0.5 &&
        remaining > 35 &&
        !junction &&
        !near.some(
          (b) =>
            b !== a && b !== ahead && Math.hypot(b.x - a.x, b.z - a.z) < 23,
        );
      const desiredOffset = pass ? 2.2 : 0;
      a.offset += (desiredOffset - a.offset) * Math.min(1, step * 1.5);
      if (gap < 18 && a.offset < 1.8)
        limit = Math.min(limit, Math.max(0, (gap - 7) * 0.7));
      if (pass) limit = Math.min(limit, 8);
      a.speed = Math.max(0, Math.min(limit, a.speed + step * 2.5));
      const previousS = a.s;
      const advance = a.speed * step;
      if (advance >= remaining) {
        if (node.out.length === 1) {
          this.release(a);
          continue;
        }
        const next = nextEdge(this.graph, edge, a.turn++);
        if (!next) {
          this.release(a);
          continue;
        }
        a.edge = next;
        a.s = 0;
        a.wait = 0;
        a.offset = 0;
      } else a.s += advance;
      const q = lanePoint(this.graph, a.edge, a.s, a.offset);
      if (blocked(q.x, q.z)) {
        a.edge = edge;
        a.s = previousS;
        a.speed = 0;
        continue;
      }
      a.x = q.x;
      a.z = q.z;
      this.stats.updates++;
    }
    this.stats.aiMs = performance.now() - start;
  }
}
