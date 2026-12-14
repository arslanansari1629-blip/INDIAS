import { lanePoint, nearestLane, nextEdge, roadPath } from "./road-graph.js";
import { clearLineOfSight } from "./police-heat.js";
// Reuses Frontier's three existing patrol models. Routing is refreshed at 1 Hz;
// offroad targets are projected to a road, never chased through scenery.
export function updateRoadPursuit(frontier, dt, t, p, world, state) {
  const graph = world.livingTraffic.graph,
    status = frontier.pursuit;
  let seen = false,
    closest = Infinity;
  const cap = world.quality === "low" ? 1 : world.quality === "medium" ? 2 : 3;
  for (const [i, a] of frontier.police.entries()) {
    if (!status.level || i >= cap) {
      a.active = false;
      a.edge = null;
      a.mesh.visible = false;
      continue;
    }
    if (a.active && a.mesh.position.distanceTo(p) > 450) {
      a.active = false;
      a.edge = null;
    }
    if (!a.active) {
      const candidates = graph.index.query(p.x, p.z, 240);
      for (let j = 0; j < candidates.length; j++) {
        const e = candidates[(j + i * 17) % candidates.length],
          q = lanePoint(graph, e, e.length / 2),
          d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < 65 || d > 220 || world.collides(q.x, q.z, 1.4)) continue;
        a.edge = e;
        a.s = e.length / 2;
        a.mesh.position.set(q.x, 0, q.z);
        a.active = true;
        a.route = [];
        a.routeClock = 2;
        break;
      }
    }
    a.mesh.visible = a.active;
    if (!a.active) continue;
    const d = a.mesh.position.distanceTo(p);
    closest = Math.min(closest, d);
    a.officer.visible = d < 12 && Math.abs(state.speed) < 6;
    a.aiClock = (a.aiClock || 0) + dt;
    if (a.aiClock >= (d > 180 ? 0.25 : 0.1)) {
      const step = Math.min(0.3, a.aiClock);
      a.aiClock = 0;
      if (
        clearLineOfSight(a.mesh.position, p, (x, z) =>
          world.obstacleHeight(x, z),
        )
      )
        seen = true;
      a.seen = clearLineOfSight(a.mesh.position, p, (x, z) =>
        world.obstacleHeight(x, z),
      );
      a.routeClock = (a.routeClock || 0) + step;
      if (!a.edge && d >= 7) {
        const lane = nearestLane(graph, a.mesh.position);
        if (lane) {
          a.edge = lane.edge;
          a.s = lane.s;
        }
      }
      if (a.edge && d > 5) {
        if (a.routeClock >= 1) {
          const target = nearestLane(graph, p, 1000);
          a.route = target ? roadPath(graph, a.edge.to, target.edge.from) : [];
          a.routeClock = 0;
        }
        const previousEdge = a.edge,
          previousS = a.s;
        const advance = step * (18 + status.level * 2);
        if (a.s + advance >= a.edge.length) {
          a.edge = a.route?.shift() || nextEdge(graph, a.edge, i, p);
          a.s = 0;
        } else a.s += advance;
        if (a.edge) {
          const q = lanePoint(graph, a.edge, a.s);
          if (!world.collides(q.x, q.z, 1.2)) {
            a.mesh.position.set(q.x, 0, q.z);
            a.mesh.rotation.y = Math.atan2(-a.edge.dx, -a.edge.dz);
          } else {
            a.edge = previousEdge;
            a.s = previousS;
          }
        }
      }
    }
    seen ||= !!a.seen;
    for (const [j, m] of a.mesh.userData.lamps.entries())
      m.emissiveIntensity = 1 + Math.sin(t * 14 + i + j * Math.PI) * 0.8;
    for (const w of a.mesh.userData.wheels) w.rotation.x -= dt * 12;
  }
  const block = frontier.roadblock;
  if (status.level < 3) {
    block.visible = false;
    frontier.blockLocation = null;
  } else if (!block.visible || block.position.distanceTo(p) > 400) {
    const heading = state.heading || 0,
      target = {
        x: p.x - Math.sin(heading) * 130,
        z: p.z - Math.cos(heading) * 130,
      };
    const lane = nearestLane(graph, target, 140);
    if (
      lane &&
      Math.hypot(lane.x - p.x, lane.z - p.z) > 60 &&
      !world.collides(lane.x, lane.z, 3)
    ) {
      block.position.set(lane.x, 0, lane.z);
      block.rotation.y = Math.atan2(-lane.edge.dx, -lane.edge.dz);
      block.visible = true;
      frontier.blockLocation = { x: lane.x, z: lane.z };
    }
  }
  return { seen, caught: closest < 7 && p.y < 2 && Math.abs(state.speed) < 6 };
}
