import * as THREE from "three";
import { animateHuman } from "./assets.js";

export function studioRig(character) {
  const d = character.userData;
  if (d.forearms)
    return {
      arms: d.arms,
      forearms: d.forearms,
      hands: d.hands,
      legs: d.legs,
      head: d.head,
    };
  const find = (...names) =>
    names
      .map(
        (n) =>
          character.getObjectByName(n) ||
          character.getObjectByName(n.replaceAll(":", "")),
      )
      .find(Boolean);
  const male = !!d.male;
  return {
    arms: male
      ? [find("Skeleton_arm_joint_L__4_"), find("Skeleton_arm_joint_R")]
      : [find("mixamorig:LeftArm"), find("mixamorig:RightArm")],
    forearms: male
      ? [find("Skeleton_arm_joint_L__3_"), find("Skeleton_arm_joint_R__2_")]
      : [find("mixamorig:LeftForeArm"), find("mixamorig:RightForeArm")],
    hands: male
      ? [find("Skeleton_arm_joint_L__2_"), find("Skeleton_arm_joint_R__3_")]
      : [find("mixamorig:LeftHand"), find("mixamorig:RightHand")],
    legs: [],
    head: find("mixamorig:Head", "Skeleton_neck_joint_2"),
  };
}
const direction = new THREE.Vector3(),
  a = new THREE.Vector3(),
  b = new THREE.Vector3(),
  parentQ = new THREE.Quaternion(),
  delta = new THREE.Quaternion();
// Aim in world space so the original rig and both differently oriented licensed
// skeletons can share gestures. No source clip or shared bone is modified.
function aim(bone, child, x, y, z) {
  if (!bone || !child) return;
  bone.getWorldPosition(a);
  child.getWorldPosition(b);
  direction.copy(b).sub(a).normalize();
  if (direction.lengthSq() < 0.5) return;
  delta.setFromUnitVectors(direction, b.set(x, y, z).normalize());
  bone.parent.getWorldQuaternion(parentQ);
  delta.premultiply(parentQ.clone().invert()).multiply(parentQ);
  bone.quaternion.premultiply(delta);
  bone.updateMatrixWorld(true);
}
export function updateLobbyPose(character, rig, dt, time, pose) {
  const d = character.userData;
  // Undo last frame's procedural pose before evaluating animation again.
  if (d.studioRest)
    for (const [node, q] of d.studioRest) node.quaternion.copy(q);
  animateHuman(character, dt, pose === "emote" ? "emote" : "idle");
  const joints = [
    ...rig.arms,
    ...rig.forearms,
    rig.head,
    ...(rig.legs || []),
  ].filter(Boolean);
  d.studioRest = joints.map((node) => [node, node.quaternion.clone()]);
  if (d.original) {
    rig.arms.forEach((arm) => arm.rotation.set(0, 0, 0));
    rig.forearms.forEach((arm) => arm.rotation.set(0, 0, 0));
    rig.legs.forEach((leg, i) =>
      leg.rotation.set(0, 0, (i === 0 ? 1 : -1) * 0.025),
    );
    if (rig.head) rig.head.rotation.y = Math.sin(time * 0.6) * 0.035;
  }
  character.updateMatrixWorld(true);
  if (pose === "idle") return;
  for (let i = 0; i < 2; i++) {
    const arm = rig.arms[i],
      forearm = rig.forearms[i],
      hand = rig.hands[i];
    if (!arm || !forearm) continue;
    arm.getWorldPosition(a);
    const side = a.x < character.position.x ? -1 : 1;
    const active = i === 1;
    if (pose === "hero") {
      aim(arm, forearm, side * 0.42, -0.85, 0);
      aim(forearm, hand, -side * 0.28, -0.65, -0.35);
    } else if (pose === "wave" && active) {
      aim(arm, forearm, side * 0.8, 0.4, 0);
      aim(forearm, hand, side * (0.15 + Math.sin(time * 5) * 0.2), 1, -0.08);
    } else if (pose === "salute" && active) {
      aim(arm, forearm, side * 0.85, 0.28, -0.05);
      aim(forearm, hand, -side * 0.72, 0.75, -0.2);
    } else if (pose === "think" && active) {
      aim(arm, forearm, side * 0.22, -0.8, -0.35);
      aim(forearm, hand, -side * 0.3, 0.8, -0.4);
    } else if (pose === "emote" && d.original) {
      aim(
        arm,
        forearm,
        side * 0.75,
        0.35 + Math.sin(time * 3 + i) * 0.35,
        -0.15,
      );
      aim(forearm, hand, side * 0.15, 0.85, Math.sin(time * 3 + i) * 0.3);
      rig.legs[i].rotation.x = Math.sin(time * 3 + i * Math.PI) * 0.12;
    }
  }
  if (pose === "think" && rig.head) rig.head.rotation.z += 0.07;
}
