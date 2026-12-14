import { WORLD_PLACES } from "./world-places.js";
import { WORLD_BOUNDS } from "./world-map.js";
import { SERVICES, RIVERS } from "./frontier.js";
export function drawLiveMap(canvas, world, state, regions) {
  if (!canvas) return;
  const c = canvas.getContext("2d"),
    w = canvas.width,
    h = canvas.height,
    p = (state.inCar ? world.car : world.player).position;
  c.fillStyle = "#172d26";
  c.fillRect(0, 0, w, h);
  const extent =
    world.customMap?.extent ||
    (state.mapLocal
      ? {
          minX: p.x - 1000,
          maxX: p.x + 1000,
          minZ: p.z - 2200,
          maxZ: p.z + 2200,
        }
      : WORLD_BOUNDS);
  const point = (x, z) => [
    25 + ((x - extent.minX) / (extent.maxX - extent.minX)) * (w - 50),
    20 + ((z - extent.minZ) / (extent.maxZ - extent.minZ)) * (h - 40),
  ];
  const line = (a, b, color, width = 2) => {
    c.beginPath();
    c.strokeStyle = color;
    c.lineWidth = width;
    c.moveTo(...point(a.x, a.z));
    c.lineTo(...point(b.x, b.z));
    c.stroke();
  };
  if (world.customMap) {
    c.strokeStyle = "#a9bca3";
    c.lineWidth = 1;
    for (const road of world.customMap.roads) {
      c.beginPath();
      road.points.forEach((v, i) =>
        i ? c.lineTo(...point(v.x, v.z)) : c.moveTo(...point(v.x, v.z)),
      );
      c.stroke();
    }
  } else {
    line(
      { x: 0, z: WORLD_BOUNDS.minZ },
      { x: 0, z: WORLD_BOUNDS.maxZ },
      "#d1bd85",
      3,
    );
    line(
      { x: -720, z: WORLD_BOUNDS.minZ },
      { x: -720, z: WORLD_BOUNDS.maxZ },
      "#8b9d82",
    );
    line(
      { x: 650, z: WORLD_BOUNDS.minZ },
      { x: 650, z: WORLD_BOUNDS.maxZ },
      "#438ba2",
      5,
    );
    for (const site of SERVICES) {
      const [x, y] = point(site.x, site.z);
      c.fillStyle = "#f2b77a";
      c.fillRect(x - 4, y - 4, 8, 8);
      c.font = "11px sans-serif";
      c.fillText(site.name, x + 8, y);
    }
    let lastLabelY = -100;
    for (const r of [...regions].sort((a, b) => a.z - b.z)) {
      line({ x: -1100, z: r.z }, { x: 300, z: r.z }, "#7e9276");
      const [x, y] = point(0, r.z);
      c.fillStyle = "#ddd3a9";
      c.font = "13px sans-serif";
      const labelY = state.mapLocal ? y - 5 : Math.max(y - 5, lastLabelY + 15);
      if (labelY !== y - 5) {
        c.strokeStyle = "#8a9c80";
        c.lineWidth = 0.5;
        c.beginPath();
        c.moveTo(x + 4, y);
        c.lineTo(x + 18, labelY - 4);
        c.stroke();
      }
      c.fillText(r.name, x + 20, labelY);
      lastLabelY = labelY;
    }
    for (const place of WORLD_PLACES) {
      const [x, y] = point(place.x, place.z);
      c.fillStyle = place.kind === "DANGER" ? "#df785c" : "#d8bf7a";
      c.fillRect(x - 4, y - 4, 8, 8);
      c.font = "9px sans-serif";
      if (state.mapLocal) c.fillText(place.name, x + 7, y + 3);
    }
    for (const s of world.shops) {
      const [x, y] = point(s.x, s.z);
      c.fillStyle = s.id === state.phoneWaypoint?.id ? "#fff6cb" : "#8cc29d";
      c.fillRect(x - 2, y - 2, 4, 4);
    }
  }
  if (state.mission) {
    line(p, world.marker.position, "#e4b859");
    const [x, y] = point(world.marker.position.x, world.marker.position.z);
    c.fillStyle = "#e4b859";
    c.fillRect(x - 5, y - 5, 10, 10);
  }
  if (state.phoneWaypoint && !world.customMap) {
    const target = state.phoneWaypoint;
    line(p, target, "#7dd2ef");
    const [x, y] = point(target.x, target.z);
    c.strokeStyle = "#7dd2ef";
    c.strokeRect(x - 6, y - 6, 12, 12);
  }
  if (!world.customMap) {
    for (const a of world.frontier.police) {
      if (!a.active) continue;
      const [x, y] = point(a.mesh.position.x, a.mesh.position.z);
      c.fillStyle = "#ff8f7a";
      c.fillRect(x - 4, y - 4, 8, 8);
    }
    const block = world.frontier.blockLocation;
    if (block && world.frontier.roadblock.visible) {
      const [x, y] = point(block.x, block.z);
      c.strokeStyle = "#ffbf69";
      c.lineWidth = 3;
      c.strokeRect(x - 6, y - 6, 12, 12);
    }
  }
  const [x, y] = point(p.x, p.z);
  c.save();
  c.translate(x, y);
  c.rotate(-state.heading);
  c.fillStyle = "#71dcff";
  c.beginPath();
  c.moveTo(0, -9);
  c.lineTo(-6, 7);
  c.lineTo(6, 7);
  c.closePath();
  c.fill();
  c.restore();
  c.fillStyle = "#dbebdc";
  c.font = "12px sans-serif";
  c.fillText(
    `YOU · x ${p.x.toFixed(0)}m · z ${p.z.toFixed(0)}m · altitude ${p.y.toFixed(0)}m`,
    12,
    h - 5,
  );
}
