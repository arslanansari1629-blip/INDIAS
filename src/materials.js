import * as THREE from "three";

export const surfaceStatus = { ready: 0, total: 18, failed: 0 };
const definitions = {
  asphalt: { tile: 3, normal: 0.55 },
  plaster: { tile: 3, normal: 0.3 },
  paving: { tile: 2, normal: 0.65 },
  grass: { tile: 3, normal: 0.65 },
  brick: { tile: 2.8, normal: 0.6 },
  rock: { tile: 6, normal: 0.7 },
};
const textures = {},
  materials = new Map();
let quality = "high";
function applyMaps(material, kind) {
  const maps = textures[kind] || {};
  material.map = maps.color || null;
  material.normalMap = quality === "low" ? null : maps.normal || null;
  material.roughnessMap = maps.roughness || null;
  material.needsUpdate = true;
}
export function surfaceMaterial(kind, color = 0xffffff) {
  const key = `${kind}:${color}`;
  if (materials.has(key)) return materials.get(key);
  if (!definitions[kind]) throw new Error(`Unknown surface ${kind}`);
  const material = new THREE.MeshStandardMaterial({ color, roughness: 1 });
  material.normalScale.setScalar(definitions[kind].normal);
  material.userData.surface = kind;
  material.userData.tileMetres = definitions[kind].tile;
  applyMaps(material, kind);
  materials.set(key, material);
  return material;
}
export async function loadSurfaces(renderer, onProgress = () => {}) {
  const loader = new THREE.TextureLoader();
  await Promise.all(
    Object.keys(definitions).flatMap((kind) =>
      ["color", "normal", "roughness"].map(async (slot) => {
        try {
          const texture = await loader.loadAsync(
            `/realism/${kind}/${slot}.webp`,
          );
          texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
          texture.colorSpace =
            slot === "color" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          texture.anisotropy = Math.min(
            8,
            renderer.capabilities.getMaxAnisotropy(),
          );
          textures[kind] ||= {};
          textures[kind][slot] = texture;
          surfaceStatus.ready++;
        } catch (error) {
          surfaceStatus.failed++;
          console.warn(`Surface fallback: ${kind}/${slot}`, error);
        }
        onProgress({ ...surfaceStatus });
      }),
    ),
  );
  for (const [key, material] of materials)
    applyMaps(material, key.split(":")[0]);
  return { ...surfaceStatus };
}
export function setSurfaceQuality(value) {
  quality = value;
  for (const [key, material] of materials) {
    const map =
      value === "low" ? null : textures[key.split(":")[0]]?.normal || null;
    if (material.normalMap !== map) {
      material.normalMap = map;
      material.needsUpdate = true;
    }
  }
}
export function metricBoxUV(geometry, tileMetres) {
  const p = geometry.attributes.position,
    n = geometry.attributes.normal,
    uv = geometry.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5)
      uv.setXY(i, p.getX(i) / tileMetres, p.getZ(i) / tileMetres);
    else if (Math.abs(n.getX(i)) > 0.5)
      uv.setXY(i, p.getZ(i) / tileMetres, p.getY(i) / tileMetres);
    else uv.setXY(i, p.getX(i) / tileMetres, p.getY(i) / tileMetres);
  }
  uv.needsUpdate = true;
}
