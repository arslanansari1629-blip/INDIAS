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
