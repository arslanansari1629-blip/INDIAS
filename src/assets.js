import { batchRigidModel } from "./engine.js";
import { addFabricDetail } from "./materials.js";
import * as THREE from "three";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneSkeleton } from "three/addons/utils/SkeletonUtils.js";

// All model files are self-hosted, licensed assets. See /ASSET_CREDITS.md.
const templates = {
  mobile: null,
  car: null,
  human: null,
  cliff: null,
  male: null,
};
const carCache = new Map();
let carRequest = 0;
function prepareAsset(gltf) {
  gltf.scene.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    object.userData.sharedAsset = true;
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
  return gltf;
}
export async function loadCarDetail(detail = "optimized") {
  const token = ++carRequest,
    key = detail === "original" ? "original" : "optimized";
  let gltf = carCache.get(key);
  if (!gltf) {
    gltf = prepareAsset(
      await new GLTFLoader().loadAsync(
        key === "original"
          ? "/models/concept-car.glb"
          : "/models/concept-car-lod.glb",
      ),
    );
    carCache.set(key, gltf);
  }
  if (token !== carRequest) return false;
  templates.car = gltf;
  modelStatus.car = "ready";
  modelStatus.carDetail = key;
  return true;
}
export const modelStatus = {
  car: "loading",
  human: "loading",
  cliff: "loading",
  male: "loading",
  progress: 0,
  carDetail: "optimized",
};
export async function loadModels(
  onProgress = () => {},
  renderer,
  carDetail = "optimized",
  renderTier = "high",
) {
  const mobileFirst = renderTier === "low" && carDetail !== "original";
  const manager = new THREE.LoadingManager();
  manager.onProgress = (_url, loaded, total) => {
    modelStatus.progress = Math.round((loaded / total) * 100);
    onProgress({ ...modelStatus });
  };
  const loader = new GLTFLoader(manager);
  const draco = new DRACOLoader(manager)
    .setDecoderPath("/decoders/draco/")
    .setDecoderConfig({ type: "wasm" })
    .setWorkerLimit(1);
  const ktx = renderer
    ? new KTX2Loader(manager)
        .setTranscoderPath("/decoders/basis/")
        .setWorkerLimit(1)
        .detectSupport(renderer)
    : null;
  loader.setDRACOLoader(draco);
  if (ktx) loader.setKTX2Loader(ktx);
  await Promise.all(
    [
      [
        "car",
        carDetail === "original"
          ? "/models/concept-car.glb"
          : mobileFirst
            ? "/models/concept-car-mobile.glb"
            : "/models/concept-car-lod.glb",
      ],
      ...(!mobileFirst ? [["mobile", "/models/concept-car-mobile.glb"]] : []),
      ["human", "/realism/civilian.glb"],
      ["male", "/models/human.glb"],
      ["cliff", "/realism/coastal-cliff.glb"],
    ].map(async ([key, url]) => {
      try {
        const gltf = await loader.loadAsync(url);
        prepareAsset(gltf);
        if (key === "car") {
          modelStatus.carDetail = carDetail;
          carCache.set(mobileFirst ? "mobile" : carDetail, gltf);
          if (mobileFirst) {
            templates.mobile = gltf;
            modelStatus.mobile = "ready";
          }
        }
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
  draco.dispose();
  ktx?.dispose();
  return { ...modelStatus };
}
export function createImportedCar(color, detail = "full") {
  if (!templates.car) return null;
  const template =
    detail === "mobile" && templates.mobile ? templates.mobile : templates.car;
  const root = new THREE.Group();
  const model = template.scene.clone(true);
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
  const paints = [],
    paintClones = new Map();
  model.traverse((object) => {
    if (!object.isMesh) return;
    if (object.material.name?.startsWith("Paint 1")) {
      const source = object.material;
      if (!paintClones.has(source)) paintClones.set(source, source.clone());
      object.material = paintClones.get(source);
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
  batchRigidModel(model, wheels);
  root.add(model);
  root.userData = {
    meshDetail: template === templates.mobile ? "mobile" : "full",
    wheels,
    paints,
    imported: true,
    source: "Car Concept · Eric Chadwick / DGG · CC BY 4.0",
    visual: model,
  };
  return root;
}
export function createImportedHuman(phase = 0, variation = 0) {
  if (!templates.human) return null;
  const root = new THREE.Group(),
    model = cloneSkeleton(templates.human.scene);
  // Normalize in bind/idle space before starting independent character animation.
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const scale = 1.72 / bounds.getSize(new THREE.Vector3()).y;
  model.scale.setScalar(scale);
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);
  const colors = [0x9d6a49, 0x627e76, 0xbba482, 0x526a85, 0x934d4e, 0x77875e];
  model.traverse((object) => {
    if (!object.isMesh) return;
    if (
      object.material.name === "T-shirt" ||
      object.material.name === "short"
    ) {
      object.material = object.material.clone();
      object.userData.ownedMaterial = true;
      addFabricDetail(object.material);
      object.material.color.set(
        object.material.name === "short"
          ? 0x354047
          : colors[variation % colors.length],
      );
    }
  });
  root.add(model);
  const mixer = new THREE.AnimationMixer(model),
    actions = {};
  const names = {
    Idle: "idle",
    Walking: "walk",
    WalkingBack: "back",
    Samba: "emote",
  };
  for (const clip of templates.human.animations) {
    const key = names[clip.name];
    if (key) actions[key] = mixer.clipAction(clip);
  }
  if (actions.walk) {
    const run = templates.human.animations
      .find((clip) => clip.name === "Walking")
      .clone();
    run.name = "RunRetimed";
    actions.run = mixer.clipAction(run);
    actions.run.timeScale = 1.65;
  }
  const first = actions.idle || Object.values(actions)[0];
  first.play();
  mixer.update(phase % first.getClip().duration);
  root.userData = {
    legs: [],
    arms: [],
    phase,
    mixer,
    actions,
    action: first,
    mode: "idle",
    imported: true,
    source: "HVGirl / Babylon.js Assets · CC BY 4.0",
  };
  return root;
}
export function animateHuman(mesh, dt, mode = "walk", speed = null) {
  const data = mesh.userData;
  if (!data.mixer) return;
  const next = data.actions[mode] || data.actions.walk || data.action;
  if (next !== data.action) {
    data.action.fadeOut(0.2);
    next.reset().fadeIn(0.2).play();
    data.action = next;
  }
  data.mode = mode;
  if (speed !== null && (mode === "walk" || mode === "run" || mode === "back"))
    next.timeScale = THREE.MathUtils.clamp(Math.abs(speed) / 1.5, 0.35, 2.5);
  next.paused = !!data.male && mode === "idle";
  if (data.attackArm && data.attackOffset) {
    data.attackArm.rotation.x += data.attackOffset;
    data.attackOffset = 0;
  }
  data.mixer.update(dt);
  if (data.attackTime > 0) {
    data.attackArm ||=
      mesh.getObjectByName("mixamorig:RightArm") ||
      mesh.getObjectByName("Skeleton_arm_joint_R__3_");
    if (data.attackArm) {
      data.attackOffset = Math.sin((data.attackTime / 0.22) * Math.PI) * 0.8;
      data.attackArm.rotation.x -= data.attackOffset;
    }
  }
}
export function createImportedCliff() {
  if (!templates.cliff) return null;
  const root = new THREE.Group(),
    model = templates.cliff.scene.clone(true);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  const size = bounds.getSize(new THREE.Vector3());
  model.scale.setScalar(120 / Math.max(size.x, size.z));
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);
  root.add(model);
  root.userData.imported = true;
  return root;
}
export function setCarPaint(car, color) {
  car.userData.paints?.forEach((material) => material.color.set(color));
}

export function setHumanOutfit(root, color, trousers = null) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return;
  root.traverse((object) => {
    if (
      object.isMesh &&
      ["T-shirt", "Male suit"].includes(object.material.name) &&
      object.userData.ownedMaterial
    )
      object.material.color.set(color);
    if (
      object.isMesh &&
      object.material.name === "short" &&
      object.userData.ownedMaterial &&
      /^#[0-9a-f]{6}$/i.test(trousers || "")
    )
      object.material.color.set(trousers);
  });
}

export function createImportedMale() {
  if (!templates.male) return null;
  const root = new THREE.Group(),
    model = cloneSkeleton(templates.male.scene);
  model.updateMatrixWorld(true);
  let bounds = new THREE.Box3().setFromObject(model);
  model.scale.setScalar(1.8 / bounds.getSize(new THREE.Vector3()).y);
  model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);
  bounds = new THREE.Box3().setFromObject(model);
  const center = bounds.getCenter(new THREE.Vector3());
  model.position.set(-center.x, -bounds.min.y, -center.z);
  model.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.material.name = "Male suit";
      o.userData.ownedMaterial = true;
    }
  });
  root.add(model);
  const mixer = new THREE.AnimationMixer(model),
    actions = {};
  for (const mode of ["idle", "walk", "run", "back", "emote"]) {
    const clip = templates.male.animations[0].clone();
    clip.name = `Male_${mode}`;
    actions[mode] = mixer.clipAction(clip);
  }
  actions.idle.play();
  actions.idle.paused = true;
  root.userData = {
    legs: [],
    arms: [],
    phase: 0,
    mixer,
    actions,
    action: actions.idle,
    mode: "idle",
    male: true,
    body: "male",
    imported: true,
    source: "Cesium Man · © 2017 Cesium · CC BY 4.0; logo retained",
  };
  return root;
}
