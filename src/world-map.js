// Metric world contract shared by rendering, movement, streaming, HUD, and tests.
// This is a composite India-inspired route, NOT geographic India at real scale.
export const WORLD_BOUNDS = Object.freeze({
  minX: -1500,
  maxX: 1500,
  minZ: -25000,
  maxZ: 25000,
  length: 50000,
  width: 3000,
});
export function nearestRegion(regions, z) {
  return regions.reduce(
    (best, region) =>
      Math.abs(region.z - z) < Math.abs(best.z - z) ? region : best,
    regions[0],
  );
}
export function inWorldBounds(x, z, margin = 0) {
  return (
    x >= WORLD_BOUNDS.minX + margin &&
    x <= WORLD_BOUNDS.maxX - margin &&
    z >= WORLD_BOUNDS.minZ + margin &&
    z <= WORLD_BOUNDS.maxZ - margin
  );
}
export function routeKilometres(z) {
  return Math.max(0, Math.min(50, (z - WORLD_BOUNDS.minZ) / 1000));
}
export function surfaceAt(x, z, regions) {
  if (Math.abs(z - 7550) < 10 && x >= 0 && x < 1000) return "road";
  if (Math.abs(x - 960) < 28 && Math.abs(z - 6500) < 1100) return "road";
  const crossroad = regions.some((region) => Math.abs(z - region.z) < 10);
  const localRoad = regions.some(
    (region) =>
      Math.abs(z - region.z) < 240 &&
      [-144, -72, 0, 72, 144].some(
        (r) =>
          Math.abs(x - r) < 10 ||
          (Math.abs(z - region.z - r) < 10 && Math.abs(x) < 260),
      ),
  );
  if (Math.abs(x) < 9.5 || Math.abs(x + 720) < 9 || crossroad || localRoad)
    return "road";
  if (x < -1120 || (x > 610 && x < 690)) return "water";
  return "offroad";
}
