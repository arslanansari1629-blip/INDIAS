import * as THREE from "three";

// Shared uniforms avoid recompilation when the governor changes visual budgets.
export const visualBudget = { value: 1 };
export function createWaterMaterial(time, channel = false) {
  const material = new THREE.MeshStandardMaterial({
    color: 0x39747a,
    roughness: 0.2,
    metalness: 0.02,
  });
  material.name = "Open Roads dielectric water";
  material.userData.water = true;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.riverTime = time;
    shader.uniforms.visualBudget = visualBudget;
    shader.vertexShader = "varying vec3 riverWorld;\n" + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\nriverWorld=(modelMatrix*vec4(transformed,1.0)).xyz;",
    );
    shader.fragmentShader =
      "uniform float riverTime; uniform float visualBudget; varying vec3 riverWorld;\n" +
      shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_maps>",
      `#include <normal_fragment_maps>
      vec2 wave=vec2(sin(riverWorld.x*.58+riverWorld.z*.24+riverTime*1.2),cos(riverWorld.z*.7-riverWorld.x*.18-riverTime*.95));
      if(visualBudget>.5) wave+=.35*vec2(sin(riverWorld.z*2.7+riverTime*2.3),cos(riverWorld.x*3.1-riverTime*1.8));
      normal=normalize(normal+mat3(viewMatrix)*vec3(wave.x,0.0,wave.y)*.12);
    `,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <color_fragment>",
      `#include <color_fragment>
      float bodyVariation=.5+.5*sin(riverWorld.x*.11+sin(riverWorld.z*.06));
      diffuseColor.rgb*=mix(.85,1.1,bodyVariation);
      ${
        channel
          ? `float bank=riverWorld.x>500.0?min(abs(riverWorld.x-610.0),abs(690.0-riverWorld.x)):abs(riverWorld.x+1120.0);
      float foam=(1.0-smoothstep(.0,1.4,bank))*(.45+.25*sin(riverWorld.z*2.2+riverTime*1.8));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.78,.7),foam);`
          : ""
      }
    `,
    );
  };
  material.customProgramCacheKey = () => `dielectric-water-v2-${channel}`;
  return material;
}

// Extra architectural elements are illustrative, never newly surveyed OSM attributes.
// All details share four instanced draws and disappear with the facade toggle / low tier.
export function addArchitectureDetails(panes, data) {
  const sets = { frames: [], doors: [], tanks: [] };
  const dummy = new THREE.Object3D();
  const put = (kind, x, y, z, sx, sy, sz, angle = 0) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    sets[kind].push(dummy.matrix.clone());
  };
  for (const [index, b] of data.buildings.entries()) {
    const ring = b.rings[0];
    for (let i = 1; i < ring.length && sets.frames.length < 16000; i++) {
      const a = ring[i - 1],
        c = ring[i];
      const length = Math.hypot(c.x - a.x, c.z - a.z);
      if (length < 3.8) continue;
      const angle = Math.atan2(-(c.z - a.z), c.x - a.x);
      const floors = Math.min(8, Math.floor((b.height - 1) / 3.1));
      const cols = Math.min(80, Math.floor(length / 3.8));
      for (
        let floor = 0;
        floor < floors && sets.frames.length < 16000;
        floor++
      ) {
        for (let j = 0; j < cols && sets.frames.length < 16000; j++) {
          const t = (j + 0.5) / cols;
          // A ledge and lintel frame the existing panes, without inflating wall bounds.
          for (const y of [1.36 + floor * 3.1, 2.85 + floor * 3.1])
            put(
              "frames",
              a.x + (c.x - a.x) * t,
              y,
              a.z + (c.z - a.z) * t,
              1.36,
              0.12,
              0.22,
              angle,
            );
        }
      }
      if (i === 1 && sets.doors.length < 512 && b.height > 2.8)
        put(
          "doors",
          (a.x + c.x) / 2,
          1.2,
          (a.z + c.z) / 2,
          1.25,
          2.4,
          0.1,
          angle,
        );
    }
    // Pick an actual footprint vertex, shifted toward its next edge: no invented address/roof shape.
    if (
      index % 3 === 0 &&
      ring.length > 3 &&
      b.height > 4 &&
      sets.tanks.length < 512
    ) {
      const a = ring[0],
        c = ring[1];
      put(
        "tanks",
        a.x * 0.7 + c.x * 0.3,
        b.height + 0.45,
        a.z * 0.7 + c.z * 0.3,
        0.6,
        0.9,
        0.6,
      );
    }
  }
  const specs = {
    frames: [new THREE.BoxGeometry(1, 1, 1), 0xc8bcaa, 0.85],
    doors: [new THREE.BoxGeometry(1, 1, 1), 0x354448, 0.65],
    tanks: [new THREE.CylinderGeometry(0.5, 0.5, 1, 10), 0x525e59, 0.8],
  };
  for (const [name, matrices] of Object.entries(sets)) {
    const [geometry, color, roughness] = specs[name];
    const mesh = new THREE.InstancedMesh(
      geometry,
      new THREE.MeshStandardMaterial({ color, roughness }),
      matrices.length,
    );
    matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.name = `Illustrative ${name}`;
    mesh.userData.ownedMaterial = true;
    mesh.userData.facadeDetail = true;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    panes.add(mesh);
  }
  panes.userData.architecture = Object.fromEntries(
    Object.entries(sets).map(([k, v]) => [k, v.length]),
  );
  return panes;
}
