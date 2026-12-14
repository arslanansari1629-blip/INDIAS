import * as THREE from "three";
import { createOriginalHuman } from "./frontier.js";
import {
  createImportedHuman,
  createImportedMale,
  setHumanOutfit,
  animateHuman,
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
    this.scene.add(new THREE.HemisphereLight(0xd6edf1, 0x4d4540, 2.6));
    for (const [color, power, x, y, z] of [
      [0xffdfb0, 4, -3, 5, -4],
      [0x82dcd8, 3, 3, 3, 2],
    ]) {
      const light = new THREE.DirectionalLight(color, power);
      light.position.set(x, y, z);
      this.scene.add(light);
    }
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(20, 48),
      new THREE.MeshStandardMaterial({ color: 0x0c191c, roughness: 0.72 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.12;
    this.scene.add(floor);
    const podium = new THREE.Mesh(
      new THREE.CylinderGeometry(1.14, 1.25, 0.12, 48),
      new THREE.MeshStandardMaterial({
        color: 0x365457,
        metalness: 0.25,
        roughness: 0.4,
      }),
    );
    podium.position.y = -0.06;
    this.scene.add(podium);
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.14, 0.014, 6, 64),
      new THREE.MeshBasicMaterial({ color: 0xb9d6aa }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.005;
    this.scene.add(ring);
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
    this.character = imported || createOriginalHuman();
    this.character.userData.lobbyIdentity = identity.id;
    this.character.userData.fallback =
      identity.body !== "original" && !imported;
    setHumanOutfit(this.character, wardrobe.shirt, wardrobe.trousers);
    this.character.rotation.y = this.angle;
    this.scene.add(this.character);
    this.pose = "idle";
  }
  render(dt, time) {
    const renderer = this.world.renderer;
    const size = renderer.getSize(new THREE.Vector2());
    this.camera.aspect = size.x / Math.max(1, size.y);
    const portrait = this.camera.aspect < 0.8;
    const distance = (portrait ? 7.4 : 4.6) * this.zoom;
    this.camera.position.set(0, 1.1, -distance);
    this.camera.lookAt(0, 1, 0);
    // Shift the subject right on wide screens, leaving the left third for controls.
    this.camera.setViewOffset(
      size.x,
      size.y,
      portrait ? 0 : -size.x * 0.14,
      portrait ? size.y * 0.25 : 0,
      size.x,
      size.y,
    );
    this.camera.updateProjectionMatrix();
    if (this.character) {
      this.character.rotation.y = this.angle;
      animateHuman(this.character, dt, this.pose);
      if (!this.character.userData.mixer) {
        this.character.userData.arms?.forEach((arm, i) => {
          arm.rotation.x =
            this.pose === "emote"
              ? Math.sin(time * 3 + i) * 0.45 - 0.5
              : Math.sin(time * 1.7 + i) * 0.025;
        });
        this.character.position.y = Math.sin(time * 1.7) * 0.003;
      }
    }
    this.scene.environment = this.world.scene.environment;
    const exposure = renderer.toneMappingExposure;
    const shadows = renderer.shadowMap.enabled;
    renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = false;
    renderer.render(this.scene, this.camera);
    renderer.shadowMap.enabled = shadows;
    renderer.toneMappingExposure = exposure;
  }
}
