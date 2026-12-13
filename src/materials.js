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
  addMacroSurface(material, kind);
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
          if (kind === "plaster" && slot === "color") {
            // Keep photographed wear but neutralize the original green paint;
            // facade tinting is artistic, never a claim of surveyed real colours.
            const canvas = document.createElement("canvas");
            canvas.width = texture.image.width;
            canvas.height = texture.image.height;
            const ctx = canvas.getContext("2d");
            ctx.drawImage(texture.image, 0, 0);
            const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height);
            for (let i = 0; i < pixels.data.length; i += 4) {
              const value = Math.round(
                0.2126 * pixels.data[i] +
                  0.7152 * pixels.data[i + 1] +
                  0.0722 * pixels.data[i + 2],
              );
              pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = value;
            }
            ctx.putImageData(pixels, 0, 0);
            texture.image = canvas;
            texture.needsUpdate = true;
          }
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

// Low-frequency world-space tint breaks obvious texture repetition without extra maps/draws.
export function addMacroSurface(material, kind) {
  if (!["asphalt", "grass", "rock", "paving"].includes(kind)) return;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = "varying vec3 surfaceWorld;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nsurfaceWorld=(modelMatrix*vec4(position,1.0)).xyz;",
    );
    shader.fragmentShader =
      "varying vec3 surfaceWorld;\n" + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
   float macro=sin(surfaceWorld.x*.057+sin(surfaceWorld.z*.031))*sin(surfaceWorld.z*.069+surfaceWorld.x*.013);
   diffuseColor.rgb *= 1.0 + macro * ${kind === "asphalt" ? "0.065" : "0.12"};
  `,
    );
  };
  material.customProgramCacheKey = () => `macro-surface-v1-${kind}`;
}
export function addFabricDetail(material) {
  material.roughness = 0.94;
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
    #ifdef USE_UV
    float weave=sin(vUv.x*950.0)*sin(vUv.y*950.0);
    float fade=1.0-smoothstep(.001,.008,max(length(dFdx(vUv)),length(dFdy(vUv))));
    diffuseColor.rgb*=1.0+weave*.065*fade;
    #endif
  `,
    );
  };
  material.defines = { ...material.defines, USE_UV: "" };
  material.customProgramCacheKey = () => "woven-fabric-v1";
}
