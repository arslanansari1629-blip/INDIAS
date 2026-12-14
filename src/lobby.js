import * as THREE from "three";
import { createStudioStage, createStudioHuman } from "./lobby-stage.js";
import { studioRig, updateLobbyPose } from "./lobby-poses.js";
import {
  createImportedHuman,
  createImportedMale,
  setHumanOutfit,
} from "./assets.js";

// Shares the game's renderer: no second WebGL context, world traversal or render pass.
export class CharacterLobby {
  constructor(world) {
    this.world = world;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x101e22);
    this.scene.environmentIntensity = 0.3;
    this.scene.fog = new THREE.Fog(0x101e22, 9, 24);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 35);
    this.angle = 0.2;
    this.zoom = 1;
    this.pose = "idle";
    this.tilt = 0;
    this.spin = 0;
    this.dragging = false;
    this.ambient = new THREE.HemisphereLight(0xd6edf1, 0x4d4540, 2.4);
    this.scene.add(this.ambient);
    this.lights = [];
    for (const [color, power, x, y, z] of [
      [0xffdfb0, 4, -3, 5, -4],
      [0x82dcd8, 3, 3, 3, 2],
    ]) {
      const light = new THREE.DirectionalLight(color, power);
      light.position.set(x, y, z);
      this.scene.add(light);
      this.lights.push(light);
    }
    this.stage = createStudioStage();
    this.scene.add(this.stage);
    this.theme = "golden";
    this.contact = new THREE.Mesh(
      new THREE.CircleGeometry(0.44, 32),
      new THREE.MeshBasicMaterial({
        color: 0x0a1719,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    this.contact.rotation.x = -Math.PI / 2;
    this.contact.scale.y = 0.65;
    this.contact.position.y = 0.006;
    this.scene.add(this.contact);
  }
  setCharacter(identity, wardrobe) {
    if (this.character) {
      this.character.removeFromParent();
      this.world.disposeGroup(this.character);
    }
    const imported =
      identity.body === "original"
        ? null
        : identity.body === "male"
          ? createImportedMale()
          : createImportedHuman();
    this.character = imported || createStudioHuman();
    this.rig = studioRig(this.character);
    this.spin = 0;
    this.character.userData.lobbyIdentity = identity.id;
    this.character.userData.fallback =
      identity.body !== "original" && !imported;
    setHumanOutfit(this.character, wardrobe.shirt, wardrobe.trousers);
    this.character.rotation.y = this.angle;
    this.scene.add(this.character);
    this.pose = "idle";
  }
  setLighting(theme) {
    if (!["golden", "daylight", "noir"].includes(theme)) return;
    this.theme = theme;
    const settings = {
      golden: [0xffdfb0, 0x82dcd8, 3.4, 2.4, 2.4],
      daylight: [0xf4f4ed, 0xa7d1eb, 3.8, 1.8, 2.8],
      noir: [0x82bde3, 0xf4b97c, 2.4, 3.4, 1.4],
    }[theme];
    this.lights[0].color.set(settings[0]);
    this.lights[1].color.set(settings[1]);
    this.lights[0].intensity = settings[2];
    this.lights[1].intensity = settings[3];
    this.ambient.intensity = settings[4];
  }
  resetView() {
    this.angle = 0.2;
    this.zoom = 1;
    this.tilt = 0;
    this.spin = 0;
  }
  render(dt, time) {
    const renderer = this.world.renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.camera.aspect = size.x / Math.max(1, size.y);
    const portrait = this.camera.aspect < 0.8;
    const shortLandscape = !portrait && size.y < 500;
    const distance = (portrait ? 7.4 : shortLandscape ? 5.25 : 4.6) * this.zoom;
    const focusY = 1 + Math.max(0, 1 - this.zoom) * 0.65;
    this.camera.position.set(0, focusY + 0.1 + this.tilt * 2, -distance);
    this.camera.lookAt(0, focusY, 0);
    // Shift the subject right on wide screens, leaving the left third for controls.
    this.camera.setViewOffset(
      size.x,
      size.y,
      portrait ? 0 : -size.x * 0.14,
      portrait ? size.y * 0.28 : size.y * (shortLandscape ? 0.17 : 0.11),
      size.x,
      size.y,
    );
    this.camera.updateProjectionMatrix();
    if (!this.dragging) {
      this.angle += this.spin * dt;
      this.spin *= Math.exp(-dt * 5.5);
      if (Math.abs(this.spin) < 0.004) this.spin = 0;
    }
    if (this.character) {
      this.character.rotation.y = this.angle;
      updateLobbyPose(this.character, this.rig, dt, time, this.pose);
    }
    this.scene.environment = this.world.scene.environment;
    const exposure = renderer.toneMappingExposure;
    const shadows = renderer.shadowMap.enabled;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    try {
      renderer.render(this.scene, this.camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.toneMappingExposure = exposure;
    }
  }
}
