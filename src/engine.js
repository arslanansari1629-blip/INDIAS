import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Geometry work is done during construction, never in the frame loop.
// Preserve wheel pivots while coalescing many glTF primitives per material.
export function batchRigidModel(root, pivots = []) {
  root.updateMatrixWorld(true);
  const containers = [root, ...pivots];
  for (const container of containers) {
    const inverse = container.matrixWorld.clone().invert(),
      buckets = new Map(),
      remove = [];
    container.traverse((object) => {
      if (
        !object.isMesh ||
        object.isSkinnedMesh ||
        Array.isArray(object.material)
      )
        return;
      let parent = object.parent;
      while (parent && parent !== container) {
        if (pivots.includes(parent)) return;
        parent = parent.parent;
      }
      const copy = object.geometry.index
        ? object.geometry.toNonIndexed()
        : object.geometry.clone();
      for (const key of Object.keys(copy.attributes))
        if (!["position", "normal", "uv", "uv1", "tangent"].includes(key))
          copy.deleteAttribute(key);
      if (!copy.attributes.normal) copy.computeVertexNormals();
      if (!copy.attributes.uv)
        copy.setAttribute(
          "uv",
          new THREE.Float32BufferAttribute(
            new Float32Array(copy.attributes.position.count * 2),
            2,
          ),
        );
      if (!copy.attributes.uv1)
        copy.setAttribute("uv1", copy.attributes.uv.clone());
      if (!copy.attributes.tangent) {
        const a = new Float32Array(copy.attributes.position.count * 4);
        for (let i = 0; i < a.length; i += 4) {
          a[i] = 1;
          a[i + 3] = 1;
        }
        copy.setAttribute("tangent", new THREE.Float32BufferAttribute(a, 4));
      }
      copy.applyMatrix4(
        new THREE.Matrix4().multiplyMatrices(inverse, object.matrixWorld),
      );
      if (!buckets.has(object.material))
        buckets.set(object.material, { geometries: [], owned: false });
      const bucket = buckets.get(object.material);
      bucket.geometries.push(copy);
      bucket.owned ||= !!object.userData.ownedMaterial;
      remove.push(object);
    });
    for (const object of remove) object.removeFromParent(); // originals may share source buffers: never dispose those
    for (const [material, bucket] of buckets) {
      const geometry = mergeGeometries(bucket.geometries, false);
      bucket.geometries.forEach((g) => g.dispose());
      if (!geometry) throw new Error("Incompatible rigid mesh batch");
      geometry.computeBoundingSphere();
      const mesh = new THREE.Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.ownedMaterial = bucket.owned;
      mesh.userData.sharedAsset = false;
      container.add(mesh);
    }
  }
}

export function createTownProxy(colliders, region) {
  const root = new THREE.Group();
  root.name = "Mobile town proxy";
  const buckets = { walls: [], roads: [], paving: [] };
  const put = (bucket, w, h, d, x, y, z, color) => {
    const geometry = new THREE.BoxGeometry(w, h, d).toNonIndexed();
    geometry.translate(x, y, z);
    const colors = new Float32Array(geometry.attributes.position.count * 3),
      c = new THREE.Color(color);
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = c.r;
      colors[i + 1] = c.g;
      colors[i + 2] = c.b;
    }
    geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    buckets[bucket].push(geometry);
  };
  for (const [i, c] of colliders.entries()) {
    const tint = new THREE.Color(region.color).multiplyScalar(
      0.84 + (i % 5) * 0.06,
    );
    put("walls", c.w, c.h || 12, c.d, c.x, (c.h || 12) / 2, c.z, tint);
    put(
      "walls",
      c.w + 0.25,
      0.25,
      c.d + 0.25,
      c.x,
      (c.h || 12) + 0.1,
      c.z,
      region.accent,
    );
  }
  for (const offset of [-144, -72, 0, 72, 144]) {
    put("roads", 19, 0.06, 390, offset, 0.02, region.z, 0x69736d);
    put("roads", 390, 0.06, 19, 0, 0.025, region.z + offset, 0x69736d);
  }
  for (let x = -2; x < 2; x++)
    for (let z = -2; z < 2; z++)
      put(
        "paving",
        52,
        0.08,
        52,
        x * 72 + 36,
        0.02,
        region.z + z * 72 + 36,
        0xa5a58d,
      );
  for (const [kind, geometries] of Object.entries(buckets)) {
    if (!geometries.length) continue;
    const geometry = mergeGeometries(geometries, false);
    geometries.forEach((g) => g.dispose());
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.95,
    });
    if (kind === "walls") {
      material.onBeforeCompile = (shader) => {
        shader.vertexShader =
          "varying vec3 townPoint; varying vec3 townNormal;\n" +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\ntownPoint=position;townNormal=normal;",
        );
        shader.fragmentShader =
          "varying vec3 townPoint; varying vec3 townNormal;\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          float across=abs(townNormal.z)>.5?townPoint.x:townPoint.z;
          vec2 pane=fract(vec2(across/3.2,townPoint.y/3.05));
          float windowMask=step(.29,pane.x)*step(pane.x,.64)*step(.3,pane.y)*step(pane.y,.82)*step(.8,townPoint.y)*(1.0-step(.5,abs(townNormal.y)));
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.11,.18,.19),windowMask*.85);
        `,
        );
      };
      material.customProgramCacheKey = () => "mobile-town-windows-v1";
    }
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.userData.ownedMaterial = true;
    root.add(mesh);
  }
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    o.matrixAutoUpdate = false;
  });
  return root;
}

// Wall-clock hysteresis: react at 10 FPS without waiting for 60 rendered frames.
// Hidden/menu time is not sampled by the caller. No saved preference is overwritten.
export class WorkloadGovernor {
  constructor() {
    this.reset();
  }
  reset() {
    this.level = 0;
    this.slow = 0;
    this.fast = 0;
    this.cooldown = 0;
  }
  sample(seconds, target = 60) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 3)
      return this.level;
    const dt = Math.min(seconds, 0.25),
      budget = 1 / target;
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (seconds > Math.max(budget * 1.6, 0.045)) {
      this.slow += dt;
      this.fast = 0;
    } else if (seconds < budget * 1.12) {
      this.fast += dt;
      this.slow = Math.max(0, this.slow - dt * 2);
    } else {
      this.slow = Math.max(0, this.slow - dt);
      this.fast = 0;
    }
    if (!this.cooldown && this.slow >= 1.2 && this.level < 2) {
      this.level++;
      this.slow = 0;
      this.cooldown = 3;
    } else if (!this.cooldown && this.fast >= 12 && this.level > 0) {
      this.level--;
      this.fast = 0;
      this.cooldown = 8;
    }
    return this.level;
  }
}

export class FrameTelemetry {
  constructor() {
    this.frames = [];
    this.index = 0;
    this.previous = 0;
    this.count = 0;
    this.lastRenderMs = 0;
  }
  rendered(now, submitMs) {
    if (this.previous) {
      const dt = now - this.previous;
      if (dt > 0 && dt < 5000) {
        this.frames[this.index] = dt;
        this.index = (this.index + 1) % 90;
        this.count = Math.min(90, this.count + 1);
      }
    }
    this.previous = now;
    this.lastRenderMs = submitMs;
  }
  reset() {
    this.frames.length = 0;
    this.index = 0;
    this.previous = 0;
    this.count = 0;
  }
  snapshot() {
    const sorted = this.frames.slice().sort((a, b) => a - b);
    const n = sorted.length;
    if (!n) return { renderFPS: 0, p95Ms: 0 };
    return {
      renderFPS: Math.round(
        1000 / (this.frames.reduce((a, b) => a + b, 0) / n),
      ),
      p95Ms: sorted[Math.floor((n - 1) * 0.95)],
      submitMs: this.lastRenderMs,
    };
  }
}
