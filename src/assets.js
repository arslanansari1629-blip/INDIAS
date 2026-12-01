import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";

// All model files are self-hosted, licensed assets. See /ASSET_CREDITS.md.
const templates = { car: null, human: null };
export const modelStatus = { car: "loading", human: "loading", progress: 0 };
export async function loadModels(onProgress = () => {}) {
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    modelStatus.progress = Math.round((loaded / total) * 100);
    onProgress({ ...modelStatus });
  };
  const loader = new GLTFLoader(manager);
  await Promise.all(
    [
      ["car", "/models/concept-car.glb"],
      ["human", "/models/human.glb"],
    ].map(async ([key, url]) => {
      try {
        const gltf = await loader.loadAsync(url);
        gltf.scene.traverse((object) => {
          if (!object.isMesh) return;
          object.castShadow = true;
          object.receiveShadow = true;
          object.userData.sharedAsset = true;
          // Avoid a second full-scene transmission render on mobile GPUs.
          if (object.material.transmission > 0) {
            object.material.transmission = 0;
            object.material.transparent = true;
            object.material.opacity = 0.38;
            object.material.depthWrite = false;
          }
          if (object.material.envMapIntensity !== undefined)
            object.material.envMapIntensity = 0.85;
          if (object.isSkinnedMesh) object.frustumCulled = false;
        });
        templates[key] = gltf;
        modelStatus[key] = "ready";
      } catch (error) {
        modelStatus[key] = "fallback";
        console.warn(
          `Could not load ${key} model. Using the procedural fallback.`,
          error,
        );
      }
      onProgress({ ...modelStatus });
    }),
  );
  return { ...modelStatus };
}
export function createImportedCar(color) {
  if (!templates.car) return null;
  const root = new THREE.Group();
  const model = templates.car.scene.clone(true);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  if (size.x > size.z) model.rotation.y = Math.PI / 2;
  model.updateMatrixWorld(true);
  const headlights = model.getObjectByName("BodyHeadlights");
  if (headlights) {
    const front = new THREE.Box3()
      .setFromObject(headlights)
      .getCenter(new THREE.Vector3());
    const center = new THREE.Box3()
      .setFromObject(model)
      .getCenter(new THREE.Vector3());
    if (front.z > center.z) model.rotation.y += Math.PI;
  }
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const scale = 4.7 / bounds.getSize(new THREE.Vector3()).z;
  model.scale.multiplyScalar(scale);
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y + 0.06, -center.z);
  const paints = [];
  model.traverse((object) => {
    if (!object.isMesh) return;
    if (object.material.name?.startsWith("Paint 1")) {
      object.material = object.material.clone();
      object.userData.ownedMaterial = true;
      object.material.color.set(color);
      object.material.metalness = 0.72;
      object.material.roughness = 0.26;
      paints.push(object.material);
    }
  });
  const wheels = ["WheelFrontL", "WheelFrontR", "WheelRearL", "WheelRearR"]
    .map((name) => model.getObjectByName(name))
    .filter(Boolean);
  root.add(model);
  root.userData = {
    wheels,
    paints,
    imported: true,
    source: "Car Concept · Eric Chadwick / DGG · CC BY 4.0",
    visual: model,
  };
  return root;
}
export function createImportedHuman(phase = 0) {
  if (!templates.human) return null;
  const root = new THREE.Group();
  const model = cloneSkeleton(templates.human.scene);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const scale = 1.78 / bounds.getSize(new THREE.Vector3()).y;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);
  root.add(model);
  const mixer = new THREE.AnimationMixer(model);
  const action = mixer.clipAction(templates.human.animations[0]);
  action.play();
  mixer.update(phase % action.getClip().duration);
  root.userData = {
    legs: [],
    arms: [],
    phase,
    mixer,
    action,
    imported: true,
    source: "Cesium Man · Cesium · CC BY 4.0",
  };
  return root;
}
export function animateHuman(mesh, dt, mode = "walk") {
  const data = mesh.userData;
  if (data.mixer) {
    data.action.paused = mode === "idle";
    data.action.timeScale = mode === "run" ? 1.5 : 0.6;
    data.mixer.update(dt);
  }
}
export function setCarPaint(car, color) {
  car.userData.paints?.forEach((material) => material.color.set(color));
}
