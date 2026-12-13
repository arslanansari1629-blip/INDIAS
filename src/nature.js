import { addFabricDetail } from "./materials.js";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { sampleWind, ClothStrip } from "./environment.js";

const shaderWind = (material, uniforms, height) => {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      "uniform float natureTime; uniform vec2 natureWind;\n" +
      shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
    float weight=pow(clamp(position.y/${height.toFixed(4)},0.0,1.0),1.7);
    vec4 seed=vec4(0.0);
    #ifdef USE_INSTANCING
      seed=instanceMatrix[3];
    #endif
    float gust=sin(natureTime*1.5+seed.x*.13+seed.z*.17)+.3*sin(natureTime*3.6+position.y*5.0);
    vec2 localWind=natureWind;
    #ifdef USE_INSTANCING
      localWind=vec2(dot(natureWind,normalize(instanceMatrix[0].xz)),dot(natureWind,normalize(instanceMatrix[2].xz)));
    #endif
    transformed.xz+=localWind*weight*gust*.045;
  `,
    );
  };
  material.customProgramCacheKey = () => `nature-wind-v1-${height.toFixed(4)}`;
};
export class NatureSystem {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.name = "Imported pine grove";
    scene.add(this.group);
    this.status = "loading";
    this.slots = [];
    this.parts = [];
    this.enabled = true;
    this.strength = 1;
    this.windEnabled = true;
    this.clothEnabled = true;
    this.quality = "high";
    this.refresh = 1;
    this.uniforms = {
      natureTime: { value: 0 },
      natureWind: { value: new THREE.Vector2() },
    };
    this.stats = {
      status: "loading",
      importedTrees: 0,
      proceduralTrees: 0,
      wind: 0,
      clothPoints: 0,
    };
    this.position = new THREE.Vector3();
    this.dummy = new THREE.Object3D();
  }
  plantGroves() {
    // Authored ornamental stands, not mapped Indian species or surveyed placements.
    for (const [cx, cz, count] of [
      [-36, -1164, 20],
      [42, -2820, 40],
      [-42, -3030, 40],
    ]) {
      for (let i = 0; i < count; i++) {
        const marker = new THREE.Object3D();
        marker.position.set(
          cx + Math.sin(i * 2.399) * ((i % 5) * 5 + 3),
          0,
          cz + (i - count / 2) * 3.8,
        );
        if (cz === -1164) {
          const angle = (i / count) * Math.PI * 2;
          marker.position.set(
            cx + Math.cos(angle) * 15,
            0,
            cz + Math.sin(angle) * 14,
          );
          if (Math.abs(marker.position.z - cz) < 3) continue; // keep garden path clear
        }
        marker.userData.variant = i % 3;
        marker.userData.treeSlot = {
          height: 4.5 + (Math.sin(i * 7.1) + 1) * 1.4,
        };
        this.group.add(marker);
        this.slots.push(marker);
      }
    }
    const bark = new THREE.MeshStandardMaterial({
      color: 0x655747,
      roughness: 1,
    });
    const needles = new THREE.MeshStandardMaterial({
      color: 0x536a43,
      roughness: 1,
    });
    shaderWind(needles, this.uniforms, 1);
    this.fallbacks = [
      new THREE.InstancedMesh(
        new THREE.CylinderGeometry(0.02, 0.045, 1, 5).translate(0, 0.5, 0),
        bark,
        108,
      ),
      new THREE.InstancedMesh(
        new THREE.ConeGeometry(0.25, 0.8, 7).translate(0, 0.6, 0),
        needles,
        108,
      ),
    ];
    for (const mesh of this.fallbacks) {
      mesh.count = 0;
      mesh.frustumCulled = false;
      this.group.add(mesh);
    }
  }
  async load() {
    try {
      const gltf = await new GLTFLoader().loadAsync("/nature/pine-sapling.glb");
      // Three authored variants, each with bark and alpha-tested needles.
      this.variants = gltf.scene.children.map((node) => {
        const copy = node.clone(true);
        copy.position.set(0, 0, 0);
        copy.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(copy),
          height = bounds.max.y - bounds.min.y;
        const parts = [];
        copy.traverse((object) => {
          if (!object.isMesh) return;
          const geometry = object.geometry.clone();
          geometry.applyMatrix4(object.matrixWorld);
          geometry.translate(
            -(bounds.min.x + bounds.max.x) / 2,
            -bounds.min.y,
            -(bounds.min.z + bounds.max.z) / 2,
          );
          const mat = object.material.clone();
          mat.transparent = false;
          mat.depthWrite = true;
          mat.side = THREE.DoubleSide;
          mat.userData.normalOriginal = mat.normalMap;
          shaderWind(mat, this.uniforms, height);
          const mesh = new THREE.InstancedMesh(geometry, mat, 24);
          mesh.count = 0;
          mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          mesh.frustumCulled = false;
          const depth = new THREE.MeshDepthMaterial({
            depthPacking: THREE.RGBADepthPacking,
            map: mat.map,
            alphaMap: mat.alphaMap,
            alphaTest: mat.alphaTest,
            side: THREE.DoubleSide,
          });
          shaderWind(depth, this.uniforms, height);
          mesh.customDepthMaterial = depth;
          this.group.add(mesh);
          parts.push(mesh);
          this.parts.push(mesh);
        });
        return { parts, height };
      });
      gltf.scene.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          object.material.dispose();
        }
      });
      this.status = "ready";
      this.stats.status = "ready";
      this.setQuality(this.quality);
      this.refresh = 1;
    } catch (error) {
      this.status = "fallback";
      this.stats.status = "fallback";
      console.warn(
        "Tree asset unavailable: keeping procedural vegetation.",
        error,
      );
    }
    return this.status;
  }
  setQuality(value) {
    this.quality = value;
    for (const mesh of this.parts) {
      mesh.castShadow = value !== "low";
      const normal =
        value === "low" ? null : mesh.material.userData.normalOriginal;
      if (mesh.material.normalMap !== normal) {
        mesh.material.normalMap = normal;
        mesh.material.needsUpdate = true;
      }
    }
    this.refresh = 1;
  }
  collides(x, z, radius = 0) {
    const distance = radius + 0.18;
    return this.slots.some(
      (slot) =>
        Math.abs(x - slot.position.x) < distance &&
        Math.abs(z - slot.position.z) < distance &&
        (x - slot.position.x) ** 2 + (z - slot.position.z) ** 2 < distance ** 2,
    );
  }
  attachCloth(player) {
    if (this.clothMesh) {
      this.clothMesh.removeFromParent();
      this.clothMesh.geometry.dispose();
      this.clothMesh.material.dispose();
    }
    this.cloth = new ClothStrip();
    const geometry = new THREE.PlaneGeometry(
      0.28,
      0.57,
      this.cloth.columns - 1,
      this.cloth.rows - 1,
    );
    const material = new THREE.MeshStandardMaterial({
      color: 0xc99b59,
      roughness: 0.95,
      side: THREE.DoubleSide,
    });
    addFabricDetail(material);
    this.clothMesh = new THREE.Mesh(geometry, material);
    this.clothMesh.name = "Simulated scarf strip";
    this.clothMesh.frustumCulled = false;
    this.clothMesh.userData.ownedMaterial = true;
    player.add(this.clothMesh);
    this.clothPlayer = player;
    this.clothDebt = 1;
  }
  update(
    dt,
    time,
    playerPosition,
    { rain = false, customMap = false, speed = 0 } = {},
  ) {
    const wind = sampleWind(
      time,
      playerPosition.x,
      playerPosition.z,
      this.windEnabled ? this.strength : 0,
      rain,
    );
    this.stats.wind = wind.speed;
    this.uniforms.natureTime.value = time;
    this.uniforms.natureWind.value.set(wind.x, wind.z);
    this.group.visible = !customMap;
    this.refresh += dt;
    if (this.refresh >= 0.3) {
      this.refresh = 0;
      this.group.updateMatrixWorld(true);
      const near = [];
      let procedural = 0;
      for (const slot of this.slots) {
        if (!slot.parent) continue;
        slot.getWorldPosition(this.position);
        const distance = this.position.distanceTo(playerPosition);
        slot.visible = !customMap && distance < 300;
        if (slot.visible) {
          near.push({ slot, x: this.position.x, z: this.position.z, distance });
          procedural++;
        }
      }
      near.sort((a, b) => a.distance - b.distance);
      const limit =
          this.quality === "low" ? 4 : this.quality === "medium" ? 12 : 20,
        radius = this.quality === "low" ? 90 : 170;
      const picked =
        this.enabled && this.status === "ready" && !customMap
          ? near.filter((s) => s.distance < radius).slice(0, limit)
          : [];
      for (const part of this.parts) part.count = 0;
      for (const part of this.fallbacks) part.count = 0;
      for (let i = 0; i < picked.length; i++) {
        const item = picked[i],
          variant =
            this.variants[item.slot.userData.variant % this.variants.length],
          scale =
            Math.min(8, item.slot.userData.treeSlot.height) / variant.height;
        item.slot.visible = false;
        this.dummy.position.set(item.x, 0, item.z);
        this.dummy.rotation.set(0, item.x * 0.12 + item.z * 0.07, 0);
        this.dummy.scale.setScalar(scale);
        this.dummy.updateMatrix();
        for (const part of variant.parts) {
          part.setMatrixAt(part.count, this.dummy.matrix);
          part.count++;
        }
      }
      for (const item of near) {
        if (!item.slot.visible) continue;
        this.dummy.position.set(item.x, 0, item.z);
        this.dummy.rotation.set(0, 0, 0);
        this.dummy.scale.setScalar(item.slot.userData.treeSlot.height);
        this.dummy.updateMatrix();
        for (const part of this.fallbacks) {
          part.setMatrixAt(part.count++, this.dummy.matrix);
        }
      }
      for (const part of [...this.parts, ...this.fallbacks])
        part.instanceMatrix.needsUpdate = true;
      this.stats.importedTrees = picked.length;
      this.stats.proceduralTrees = procedural - picked.length;
    }
    if (this.clothMesh) {
      this.clothMesh.visible = this.clothEnabled && this.clothPlayer.visible;
      this.stats.clothPoints = this.clothMesh.visible
        ? this.cloth.points.length
        : 0;
      if (this.clothMesh.visible) {
        this.clothDebt += dt;
        const interval = this.quality === "low" ? 1 / 20 : 1 / 30;
        if (this.clothDebt >= interval) {
          const delta = Math.min(0.05, this.clothDebt);
          this.clothDebt = 0;
          const angle = this.clothPlayer.rotation.y;
          const localWind = {
            x: wind.x * Math.cos(angle) - wind.z * Math.sin(angle),
            z: wind.x * Math.sin(angle) + wind.z * Math.cos(angle),
          };
          this.cloth.step(
            delta,
            localWind,
            time,
            speed,
            this.quality === "low" ? 2 : 4,
          );
          const p = this.clothMesh.geometry.attributes.position;
          this.cloth.points.forEach((v, i) => p.setXYZ(i, v.x, v.y, v.z));
          p.needsUpdate = true;
          this.clothMesh.geometry.computeVertexNormals();
        }
      }
    }
  }
}
