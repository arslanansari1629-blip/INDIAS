// Conservative broad phase: exact polygon/segment predicates still decide collisions.
export class SpatialGrid {
  constructor(cellSize = 64) {
    this.cellSize = cellSize;
    this.cells = new Map();
    this.entries = 0;
  }
  add(item, minX, minZ, maxX, maxZ) {
    const s = this.cellSize;
    for (let x = Math.floor(minX / s); x <= Math.floor(maxX / s); x++)
      for (let z = Math.floor(minZ / s); z <= Math.floor(maxZ / s); z++) {
        const key = `${x}:${z}`;
        if (!this.cells.has(key)) this.cells.set(key, []);
        this.cells.get(key).push(item);
      }
    this.entries++;
    return this;
  }
  query(x, z, radius = 0) {
    const result = new Set(),
      s = this.cellSize;
    for (
      let ix = Math.floor((x - radius) / s);
      ix <= Math.floor((x + radius) / s);
      ix++
    )
      for (
        let iz = Math.floor((z - radius) / s);
        iz <= Math.floor((z + radius) / s);
        iz++
      )
        for (const item of this.cells.get(`${ix}:${iz}`) || [])
          result.add(item);
    return [...result];
  }
}
const indexes = new WeakMap();
export function geoIndex(data) {
  if (indexes.has(data)) return indexes.get(data);
  const buildings = new SpatialGrid(),
    waters = new SpatialGrid(),
    roads = new SpatialGrid();
  for (const [items, grid] of [
    [data.buildings, buildings],
    [data.waters, waters],
  ])
    for (const item of items) {
      let minX = Infinity,
        minZ = Infinity,
        maxX = -Infinity,
        maxZ = -Infinity;
      for (const ring of item.rings)
        for (const p of ring) {
          minX = Math.min(minX, p.x);
          maxX = Math.max(maxX, p.x);
          minZ = Math.min(minZ, p.z);
          maxZ = Math.max(maxZ, p.z);
        }
      grid.add(item, minX, minZ, maxX, maxZ);
    }
  for (const road of data.roads)
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1],
        b = road.points[i],
        r = road.width / 2;
      roads.add(
        { a, b, road },
        Math.min(a.x, b.x) - r,
        Math.min(a.z, b.z) - r,
        Math.max(a.x, b.x) + r,
        Math.max(a.z, b.z) + r,
      );
    }
  const value = { buildings, waters, roads };
  indexes.set(data, value);
  return value;
}
