import { WORLD_BOUNDS } from "./world-map.js";
export function damp(current, target, rate, dt) {
  return target + (current - target) * Math.exp(-rate * Math.max(0, dt));
}
export function turnToward(current, target, rate, dt) {
  const difference = Math.atan2(
    Math.sin(target - current),
    Math.cos(target - current),
  );
  return current + difference * (1 - Math.exp(-rate * dt));
}
export function createLocomotion() {
  return { vx: 0, vz: 0, stamina: 1, recovery: 0, sprinting: false };
}
export function stepLocomotion(
  state,
  { x = 0, z = 0, angle = 0, sprint = false },
  dt,
) {
  dt = Math.min(0.05, Math.max(0, dt));
  const length = Math.hypot(x, z),
    moving = length > 0.001;
  if (length > 1) {
    x /= length;
    z /= length;
  }
  state.sprinting =
    moving && sprint && state.stamina > 0.08 && state.recovery <= 0;
  if (state.sprinting) {
    state.stamina = Math.max(0, state.stamina - dt * 0.115);
    if (state.stamina <= 0.08) state.recovery = 1.5;
  } else {
    state.recovery = Math.max(0, state.recovery - dt);
    state.stamina = Math.min(1, state.stamina + dt * (moving ? 0.065 : 0.14));
  }
  const speed = state.sprinting ? 6 : 3;
  const vx = (x * Math.cos(angle) + z * Math.sin(angle)) * speed,
    vz = (-x * Math.sin(angle) + z * Math.cos(angle)) * speed;
  state.vx = damp(state.vx, vx, moving ? 11 : 18, dt);
  state.vz = damp(state.vz, vz, moving ? 11 : 18, dt);
  if (!moving && Math.hypot(state.vx, state.vz) < 0.05) state.vx = state.vz = 0;
  return state;
}
// Hysteresis and a settling period avoid resolution oscillation or shader-tier churn.
export class FrameBudget {
  constructor() {
    this.reset();
  }
  reset() {
    this.scale = 1;
    this.averageMs = 16.67;
    this.samples = 0;
    this.elapsed = 0;
    this.cooldown = 3;
  }
  sample(seconds, targetFPS = 60) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > 1)
      return this.scale;
    this.samples++;
    this.averageMs += (seconds * 1000 - this.averageMs) * 0.035;
    this.elapsed += seconds;
    this.cooldown -= seconds;
    if (this.cooldown > 0 || this.samples < 60) return this.scale;
    const budget = 1000 / targetFPS;
    if (this.averageMs > budget * 1.2 && this.scale > 0.6) {
      this.scale = Math.max(0.6, this.scale - 0.1);
      this.cooldown = 3;
    } else if (this.averageMs < budget * 1.02 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.05);
      this.cooldown = 5;
    }
    return this.scale;
  }
}

export function stepDriving(input, throttle, steering, dt) {
  input.throttle = damp(input.throttle, throttle, throttle === 0 ? 12 : 7, dt);
  input.steering = damp(input.steering, steering, 9, dt);
  if (Math.abs(input.throttle) < 0.001) input.throttle = 0;
  if (Math.abs(input.steering) < 0.001) input.steering = 0;
  return input;
}
// Swept small steps prevent thin obstacles being skipped at high vehicle speeds.
export function sweepMove(x, z, nx, nz, radius, collides) {
  const steps = Math.max(
    1,
    Math.ceil(Math.hypot(nx - x, nz - z) / Math.max(0.12, radius * 0.5)),
  );
  let px = x,
    pz = z;
  for (let i = 1; i <= steps; i++) {
    const tx = x + ((nx - x) * i) / steps,
      tz = z + ((nz - z) * i) / steps;
    if (collides(tx, tz, radius)) return { x: px, z: pz, blocked: true };
    px = tx;
    pz = tz;
  }
  return { x: px, z: pz, blocked: false };
}
export function reachedWaypoint(x, z, nx, nz, target, radius) {
  const dx = nx - x,
    dz = nz - z,
    length = dx * dx + dz * dz;
  const t = length
    ? Math.max(
        0,
        Math.min(1, ((target.x - x) * dx + (target.z - z) * dz) / length),
      )
    : 0;
  return Math.hypot(target.x - x - t * dx, target.z - z - t * dz) < radius;
}
export function validateMissionSave(value, missions, checkpoints) {
  if (!value || !missions.some((m) => m.id === value.id)) return null;
  const { x, z, heading } = value;
  if (
    ![x, z, heading].every(Number.isFinite) ||
    Math.abs(x) > 1495 ||
    Math.abs(z) > WORLD_BOUNDS.maxZ - 5
  )
    return null;
  const checkpoint = Number.isInteger(value.checkpoint)
    ? Math.max(0, Math.min(checkpoints - 1, value.checkpoint))
    : 0;
  return {
    id: value.id,
    x,
    z,
    heading: Math.atan2(Math.sin(heading), Math.cos(heading)),
    inCar: value.inCar !== false,
    checkpoint,
    carX:
      Number.isFinite(value.carX) && Math.abs(value.carX) <= 1495
        ? value.carX
        : null,
    carZ:
      Number.isFinite(value.carZ) &&
      Math.abs(value.carZ) <= WORLD_BOUNDS.maxZ - 5
        ? value.carZ
        : null,
  };
}
