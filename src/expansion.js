import { batchRigidModel } from "./engine.js";
import * as THREE from "three";
import { surfaceMaterial } from "./materials.js";
// Original arcade vehicle meshes, intentionally labelled procedural (not licensed scans).
export function createArcadeVehicle(type) {
  const root = new THREE.Group(),
    wheels = [],
    rotors = [];
  const paint = new THREE.MeshStandardMaterial({
    color: type === "bike" ? 0xb54832 : 0xe0a44b,
    metalness: 0.5,
    roughness: 0.32,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: 0x202c32,
    roughness: 0.5,
  });
  const glass = new THREE.MeshStandardMaterial({
    color: 0x558195,
    metalness: 0.45,
    roughness: 0.18,
  });
  const part = (geometry, material, x, y, z) => {
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  const box = (w, h, d, x, y, z, mat = paint) =>
    part(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  if (type === "bike") {
    for (const z of [-0.95, 0.95]) {
      const wheel = part(
        new THREE.TorusGeometry(0.42, 0.11, 8, 18),
        dark,
        0,
        0.54,
        z,
      );
      wheel.rotation.y = Math.PI / 2;
      wheels.push(wheel);
      box(0.12, 0.75, 0.12, 0, 0.95, z, dark);
    }
    box(0.42, 0.45, 0.8, 0, 0.9, 0);
    box(0.4, 0.16, 0.9, 0, 1.25, 0.2, dark);
    box(0.85, 0.08, 0.1, 0, 1.6, -0.8, dark);
    box(0.32, 0.28, 0.06, 0, 1.25, -1.12, glass);
    box(0.18, 0.12, 0.6, 0.28, 0.6, 0.5, dark);
  } else {
    const cabin = part(new THREE.SphereGeometry(1, 16, 10), paint, 0, 1.8, 0);
    cabin.scale.set(1, 1, 1.9);
    const windscreen = part(
      new THREE.SphereGeometry(1, 12, 8),
      glass,
      0,
      1.93,
      -0.7,
    );
    windscreen.scale.set(0.9, 0.72, 1.2);
    const tail = box(0.3, 0.35, 3.8, 0, 2, 3);
    tail.rotation.x = -0.12;
    box(0.12, 1.3, 0.8, 0, 2.65, 4.7);
    for (const x of [-1.1, 1.1]) {
      box(0.12, 0.12, 4, x, 0.35, 0.3, dark);
      for (const z of [-0.7, 1]) box(0.12, 0.8, 0.12, x, 0.7, z, dark);
    }
    box(0.15, 0.5, 0.15, 0, 2.95, 0, dark);
    const rotor = new THREE.Group();
    rotor.position.set(0, 3.25, 0);
    root.add(rotor);
    for (let i = 0; i < 2; i++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(8, 0.045, 0.18), dark);
      blade.rotation.y = (i * Math.PI) / 2;
      rotor.add(blade);
    }
    rotors.push(rotor);
  }
  root.userData = { wheels, rotors, arcade: type, paints: [paint] };
  root.traverse((o) => {
    if (o.isMesh) o.userData.ownedMaterial = true;
  });
  return root;
}
export class ExpansionScenery {
  constructor(scene, shops, pickups) {
    this.group = new THREE.Group();
    scene.add(this.group);
    this.stores = [];
    const walls = surfaceMaterial("plaster", 0xc8baa2);
    const roofs = new THREE.MeshStandardMaterial({
      color: 0x596f65,
      roughness: 0.8,
    });
    const box = (w, h, d, x, y, z, mat) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      return m;
    };
    for (const s of shops) {
      const store = new THREE.Group();
      store.position.set(s.x, 0, s.z);
      store.add(box(12, 4, 10, 0, 2, 0, walls));
      store.add(box(13, 0.3, 11, 0, 4.2, 0, roofs));
      const front = s.x < 0 ? 6.05 : -6.05;
      const side = Math.sign(front);
      // Framed glazed display, stepped threshold and shaded striped awning.
      const glass = new THREE.MeshStandardMaterial({
        color: 0x294850,
        roughness: 0.24,
        metalness: 0.18,
      });
      store.add(box(0.18, 2.5, 7.3, front, 1.7, 0, glass));
      for (const z of [-3.8, -1.2, 1.2, 3.8])
        store.add(box(0.3, 2.7, 0.13, front + side * 0.1, 1.7, z, roofs));
      store.add(box(0.45, 0.2, 8, front, 0.45, 0, roofs));
      store.add(box(1.5, 0.15, 8.8, front + side * 0.65, 2.95, 0, roofs));
      store.add(box(1.4, 0.16, 3.3, front + side * 0.6, 0.12, 0, walls));
      for (const z of [-3, -1.5, 0, 1.5, 3])
        store.add(box(1.5, 0.03, 0.4, front + side * 0.65, 3.04, z, walls));
      const canvas = document.createElement("canvas");
      canvas.width = 256;
      canvas.height = 64;
      const c = canvas.getContext("2d");
      c.fillStyle = "#18392e";
      c.fillRect(0, 0, 256, 64);
      c.fillStyle = "#efce87";
      c.font = "bold 17px sans-serif";
      c.textAlign = "center";
      c.fillText(s.name.replace(/^\S+ /, "").toUpperCase(), 128, 27, 244);
      c.font = "10px sans-serif";
      c.fillText("LOCAL GOODS  /  OPEN DAILY", 128, 48);
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(5, 1.25),
        new THREE.MeshBasicMaterial({ map: tex }),
      );
      sign.position.set(front, 3.3, 0);
      sign.rotation.y = s.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      store.add(sign);
      batchRigidModel(store);
      const detail = new THREE.Group();
      const goods = new THREE.MeshStandardMaterial({
        color: s.type === "food" ? 0xbc8550 : 0xb4bcaa,
        roughness: 0.75,
      });
      const shelf = new THREE.MeshStandardMaterial({
        color: 0x735a45,
        roughness: 0.85,
      });
      const frontX = front + side * 0.26;
      for (const y of [0.8, 1.55, 2.3]) {
        detail.add(box(0.26, 0.08, 2, frontX, y, 2.35, shelf));
        for (let j = 0; j < 5; j++)
          detail.add(
            box(
              0.16,
              0.22 + (j % 2) * 0.1,
              0.22,
              frontX + side * 0.04,
              y + 0.18,
              1.6 + j * 0.35,
              goods,
            ),
          );
      }
      detail.add(box(0.28, 0.7, 1.4, frontX, 0.7, -2.3, goods));
      batchRigidModel(detail);
      detail.name = "Illustrative storefront merchandise";
      store.add(detail);
      this.group.add(store);
      this.stores.push({ mesh: store, detail, shop: s });
    }
    this.pickups = pickups;
    this.tokens = new THREE.InstancedMesh(
      new THREE.TorusGeometry(0.45, 0.12, 5, 12),
      new THREE.MeshStandardMaterial({
        color: 0xe6bd4a,
        metalness: 0.65,
        roughness: 0.3,
      }),
      pickups.length,
    );
    this.tokens.frustumCulled = false;
    this.group.add(this.tokens);
    this.dummy = new THREE.Object3D();
    this.mountains = new THREE.Group();
    this.group.add(this.mountains);
    this.clouds = new THREE.Mesh(
      new THREE.SphereGeometry(1600, 18, 10),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        transparent: true,
        depthWrite: false,
        uniforms: {
          time: { value: 0 },
          shade: { value: new THREE.Color(0xdbe2da) },
        },
        vertexShader:
          "varying vec3 direction; void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
        fragmentShader:
          "varying vec3 direction; uniform float time; uniform vec3 shade; void main(){vec3 d=normalize(direction); float n=sin(d.x*26.0+time*.018+sin(d.z*17.0))*sin(d.z*31.0+sin(d.x*12.0));float cloud=smoothstep(.12,.7,n)*smoothstep(.07,.35,d.y)*.27;gl_FragColor=vec4(shade,cloud);}",
      }),
    );
    this.clouds.renderOrder = -1;
    this.clouds.frustumCulled = false;
    this.group.add(this.clouds);
    this.grass = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.055, 0.55, 3).translate(0, 0.27, 0),
      new THREE.MeshStandardMaterial({ color: 0x819557, roughness: 1 }),
      360,
    );
    this.grassUniforms = {
      grassTime: { value: 0 },
      grassWind: { value: new THREE.Vector2() },
    };
    this.grass.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.grassUniforms);
      shader.vertexShader =
        "uniform float grassTime; uniform vec2 grassWind;\n" +
        shader.vertexShader;
      shader.vertexShader = shader.vertexShader.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
       vec2 grassLocal=vec2(dot(grassWind,normalize(instanceMatrix[0].xz)),dot(grassWind,normalize(instanceMatrix[2].xz)));
       transformed.xz+=grassLocal*sin(grassTime*1.8+instanceMatrix[3].x*.13+instanceMatrix[3].z*.17)*pow(clamp(position.y/.55,0.0,1.0),2.0)*.025;
      `,
      );
    };
    this.grass.material.customProgramCacheKey = () => "ground-grass-wind-v1";
    this.grass.frustumCulled = false;
    this.group.add(this.grass);
    this.grassCell = null;
  }
  heightAt() {
    return 0;
  }
  update(dt, t, p, wallet, quality, custom, collides, surface, wind) {
    this.group.visible = !custom;
    if (custom) return;
    this.clouds.visible = quality !== "low";
    this.clouds.position.copy(p);
    this.clouds.material.uniforms.time.value = t;
    for (const s of this.stores) {
      const distance = Math.hypot(p.z - s.shop.z, p.x - s.shop.x);
      s.mesh.visible = distance < (quality === "low" ? 250 : 450);
      s.detail.visible = quality !== "low" && distance < 85;
    }
    for (const m of this.mountains.children)
      m.visible = Math.abs(p.z - m.position.z) < 1400;
    this.tokens.count = 0;
    for (const coin of this.pickups) {
      if (
        wallet.claims.includes(coin.id) ||
        Math.hypot(p.x - coin.x, p.z - coin.z) > 130
      )
        continue;
      this.dummy.position.set(
        coin.x,
        1.1 + Math.sin(t * 2 + coin.z) * 0.13,
        coin.z,
      );
      this.dummy.rotation.set(Math.PI / 2, t, 0);
      this.dummy.scale.setScalar(1);
      this.dummy.updateMatrix();
      this.tokens.setMatrixAt(this.tokens.count++, this.dummy.matrix);
    }
    this.tokens.instanceMatrix.needsUpdate = true;
    this.grassUniforms.grassTime.value = t;
    this.grassUniforms.grassWind.value.copy(wind || { x: 0, y: 0 });
    this.grass.visible = quality !== "low";
    const cell = `${Math.floor(p.x / 24)}:${Math.floor(p.z / 24)}:${quality}`;
    if (cell !== this.grassCell && this.grass.visible) {
      this.grassCell = cell;
      this.grass.count = 0;
      for (const blade of grassSeeds(p.x, p.z, quality)) {
        const { x, z, angle, scale } = blade;
        if (surface(x, z) !== "offroad" || collides(x, z, 0.3)) continue;
        this.dummy.position.set(x, 0, z);
        this.dummy.rotation.set(0, angle, 0);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();
        this.grass.setMatrixAt(this.grass.count++, this.dummy.matrix);
      }
      this.grass.instanceMatrix.needsUpdate = true;
    }
  }
}

export function createStunProp() {
  const root = new THREE.Group(),
    body = new THREE.MeshStandardMaterial({
      color: 0x344c5e,
      metalness: 0.5,
      roughness: 0.35,
    }),
    light = new THREE.MeshStandardMaterial({
      color: 0x7ad6ef,
      emissive: 0x316d85,
      emissiveIntensity: 0.7,
    });
  for (const [w, h, d, x, y, z, mat] of [
    [0.09, 0.12, 0.3, 0, 0, 0, body],
    [0.065, 0.17, 0.08, 0, -0.1, 0.07, body],
    [0.06, 0.07, 0.04, 0, 0, -0.17, light],
  ]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    mesh.userData.ownedMaterial = true;
    root.add(mesh);
  }
  root.name = "Original sci-fi stun prop";
  root.position.set(0.28, 1.05, -0.2);
  return root;
}

// World-anchored cells keep nearby blades stable as the player moves.
export function grassSeeds(x, z, quality) {
  const result = [],
    cx = Math.floor(x / 24),
    cz = Math.floor(z / 24),
    perCell = quality === "high" ? 14 : 5;
  const hash = (n) => {
    const v = Math.sin(n) * 43758.5453;
    return v - Math.floor(v);
  };
  for (let ix = cx - 2; ix <= cx + 2; ix++)
    for (let iz = cz - 2; iz <= cz + 2; iz++)
      for (let i = 0; i < perCell; i++) {
        const seed = ix * 127.1 + iz * 311.7 + i * 17.3;
        result.push({
          id: `${ix}:${iz}:${i}`,
          x: ix * 24 + hash(seed) * 24,
          z: iz * 24 + hash(seed + 14.5) * 24,
          angle: hash(seed + 7.2) * Math.PI * 2,
          scale: 0.6 + hash(seed + 5) * 0.6,
        });
      }
  return result;
}
