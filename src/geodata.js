import { geoIndex } from "./spatial.js";
// Browser-only, metre-preserving local projection. No map service, API key, or upload.
const R = 6378137,
  DEG = Math.PI / 180;
export const GEO_LIMITS = Object.freeze({
  features: 3000,
  vertices: 40000,
  width: 2900,
  length: 7900,
  bytes: 5 * 1024 * 1024,
});
function coordinates(geometry) {
  const out = [];
  const walk = (value) => {
    if (!Array.isArray(value))
      throw Error("Geometry coordinates must be arrays.");
    if (typeof value[0] === "number") {
      if (
        value.length < 2 ||
        !Number.isFinite(value[0]) ||
        !Number.isFinite(value[1]) ||
        Math.abs(value[0]) > 180 ||
        Math.abs(value[1]) > 85
      )
        throw Error(
          "Use finite WGS84 [longitude, latitude] coordinates (not Web Mercator metres).",
        );
      out.push(value);
    } else value.forEach(walk);
  };
  walk(geometry.coordinates);
  return out;
}
export function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i],
      b = ring[j];
    if (
      a.z > z !== b.z > z &&
      x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x
    )
      inside = !inside;
  }
  return inside;
}
export function segmentDistance(x, z, a, b) {
  const dx = b.x - a.x,
    dz = b.z - a.z,
    den = dx * dx + dz * dz;
  const t = den
    ? Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / den))
    : 0;
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}
export function intersectsBuilding(x, z, building, radius = 0) {
  const inside =
    pointInRing(x, z, building.rings[0]) &&
    !building.rings.slice(1).some((r) => pointInRing(x, z, r));
  if (inside) return true;
  return (
    radius > 0 &&
    building.rings.some((r) =>
      r.some(
        (a, i) => segmentDistance(x, z, a, r[(i + 1) % r.length]) < radius,
      ),
    )
  );
}
function heightMetres(properties) {
  const explicit = String(properties.height ?? "").trim();
  let n = parseFloat(explicit);
  if (Number.isFinite(n)) {
    if (/ft|feet|'/.test(explicit)) n *= 0.3048;
  } else n = (parseFloat(properties["building:levels"]) || 3) * 3.1;
  return Math.min(100, Math.max(2.5, n));
}
export function parseGeoJSON(input, name = "Local map") {
  const data = typeof input === "string" ? JSON.parse(input) : input;
  if (data?.type !== "FeatureCollection" || !Array.isArray(data.features))
    throw Error("Choose a WGS84 GeoJSON FeatureCollection.");
  if (!data.features.length || data.features.length > GEO_LIMITS.features)
    throw Error(
      `Choose 1–${GEO_LIMITS.features} features. Export a smaller area.`,
    );
  const eligible = data.features.filter(
    (f) =>
      f?.type === "Feature" &&
      ["LineString", "MultiLineString", "Polygon", "MultiPolygon"].includes(
        f.geometry?.type,
      ),
  );
  const all = eligible.flatMap((f) => coordinates(f.geometry));
  if (!all.length || all.length > GEO_LIMITS.vertices)
    throw Error(
      `Use at most ${GEO_LIMITS.vertices.toLocaleString()} coordinate vertices.`,
    );
  const lons = all.map((c) => c[0]),
    lats = all.map((c) => c[1]);
  const origin = {
    lon: (Math.min(...lons) + Math.max(...lons)) / 2,
    lat: (Math.min(...lats) + Math.max(...lats)) / 2,
  };
  const project = (c) => ({
    x: (c[0] - origin.lon) * DEG * R * Math.cos(origin.lat * DEG),
    z: -(c[1] - origin.lat) * DEG * R,
  });
  const extent = {
    minX: Infinity,
    maxX: -Infinity,
    minZ: Infinity,
    maxZ: -Infinity,
  };
  const projected = all.map(project);
  for (const p of projected) {
    extent.minX = Math.min(extent.minX, p.x);
    extent.maxX = Math.max(extent.maxX, p.x);
    extent.minZ = Math.min(extent.minZ, p.z);
    extent.maxZ = Math.max(extent.maxZ, p.z);
  }
  if (
    extent.maxX - extent.minX > GEO_LIMITS.width ||
    extent.maxZ - extent.minZ > GEO_LIMITS.length
  )
    throw Error(
      "Export an area smaller than 2.9 km east–west × 7.9 km north–south. Data is not rescaled.",
    );
  const roads = [],
    buildings = [],
    waters = [];
  for (const feature of eligible) {
    const g = feature.geometry,
      p = feature.properties || {};
    if (g.type.includes("LineString")) {
      if (!p.highway && p.kind !== "road") continue;
      const lines = g.type === "LineString" ? [g.coordinates] : g.coordinates;
      let width = parseFloat(p.width);
      if (!Number.isFinite(width))
        width = ["motorway", "trunk", "primary"].includes(p.highway)
          ? 14
          : ["footway", "path", "pedestrian"].includes(p.highway)
            ? 3
            : 7;
      for (const line of lines) {
        const points = line
          .map(project)
          .filter(
            (v, i, a) =>
              !i || Math.hypot(v.x - a[i - 1].x, v.z - a[i - 1].z) > 0.01,
          );
        if (points.length > 1)
          roads.push({
            points,
            width: Math.max(2, Math.min(30, width)),
            name: String(p.name || "Road").slice(0, 80),
            highway: p.highway || "unknown",
            id: String(feature.id || ""),
          });
      }
    } else {
      const polygons = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      for (const polygon of polygons) {
        const rings = polygon
          .map((r) => r.map(project))
          .filter((r) => r.length >= 4);
        if (!rings.length) continue;
        if ((p.building && p.building !== "no") || p.kind === "building")
          buildings.push({
            rings,
            height: heightMetres(p),
            name: String(p.name || "Unnamed mapped building").slice(0, 100),
            id: String(feature.id || ""),
            heightSource: Number.isFinite(parseFloat(p.height))
              ? "OSM height tag (unverified)"
              : Number.isFinite(parseFloat(p["building:levels"]))
                ? "Estimated from OSM storeys"
                : "Default estimate (9.3 m)",
          });
        else if (p.natural === "water" || p.water || p.kind === "water")
          waters.push({ rings });
      }
    }
  }
  if (!roads.length)
    throw Error(
      'No roads found. Line features need properties.highway or kind: "road".',
    );
  let spawn = null;
  // Prefer a central, sufficiently long street segment over the first feature at an extract edge.
  const candidates = [];
  for (const road of roads) {
    if (
      ["footway", "path", "steps", "pedestrian", "cycleway"].includes(
        road.highway,
      )
    )
      continue;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1],
        b = road.points[i],
        length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < 6) continue;
      const x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2;
      candidates.push({
        x,
        z,
        heading: Math.atan2(-(b.x - a.x), -(b.z - a.z)),
        score: Math.hypot(x, z) - Math.min(length, 60) - road.width * 4,
      });
    }
  }
  // Prefer candidates that also leave room for the chase camera on narrow streets.
  for (const candidate of candidates) {
    const rear = {
      x: candidate.x + Math.sin(candidate.heading) * 13,
      z: candidate.z + Math.cos(candidate.heading) * 13,
    };
    if (
      buildings.some((building) =>
        intersectsBuilding(rear.x, rear.z, building, 1),
      )
    )
      candidate.score += 10000;
  }
  for (const candidate of candidates.sort((a, b) => a.score - b.score)) {
    if (
      !buildings.some((building) =>
        intersectsBuilding(candidate.x, candidate.z, building, 1.5),
      ) &&
      !waters.some((w) => intersectsBuilding(candidate.x, candidate.z, w, 1.5))
    ) {
      spawn = { x: candidate.x, z: candidate.z, heading: candidate.heading };
      break;
    }
  }
  if (!spawn && !candidates.length)
    for (const road of roads)
      for (let i = 1; i < road.points.length && !spawn; i++) {
        const a = road.points[i - 1],
          b = road.points[i],
          x = (a.x + b.x) / 2,
          z = (a.z + b.z) / 2;
        if (
          !buildings.some((building) =>
            intersectsBuilding(x, z, building, 1.5),
          ) &&
          !waters.some((w) => intersectsBuilding(x, z, w, 1.5))
        )
          spawn = { x, z, heading: Math.atan2(-(b.x - a.x), -(b.z - a.z)) };
      }
  if (!spawn)
    throw Error(
      "No clear spawn point. Building footprints overlap every road segment.",
    );
  return {
    name: String(name).slice(0, 70),
    origin,
    extent,
    roads,
    buildings,
    waters,
    spawn,
    source: "User-supplied GeoJSON; accuracy and rights depend on the dataset.",
  };
}
export function geoSurfaceAt(data, x, z) {
  const index = geoIndex(data);
  if (
    index.roads
      .query(x, z)
      .some(({ a, b, road }) => segmentDistance(x, z, a, b) <= road.width / 2)
  )
    return "road";
  if (index.waters.query(x, z).some((w) => intersectsBuilding(x, z, w)))
    return "water";
  return "offroad";
}
export function geoCollides(data, x, z, radius = 0) {
  return geoIndex(data)
    .buildings.query(x, z, radius)
    .some((b) => intersectsBuilding(x, z, b, radius));
}
export function unproject(data, x, z) {
  return {
    lon: data.origin.lon + x / (DEG * R * Math.cos(data.origin.lat * DEG)),
    lat: data.origin.lat - z / (DEG * R),
  };
}

export function nearestGeoRoad(data, x, z) {
  let best = null,
    distance = Infinity;
  for (const { a, b, road } of geoIndex(data).roads.query(x, z, 40)) {
    const d = segmentDistance(x, z, a, b);
    if (d < distance) {
      distance = d;
      best = road;
    }
  }
  return best ? { name: best.name, distance, highway: best.highway } : null;
}
