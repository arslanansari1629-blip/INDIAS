export const HEAT_COOLDOWN = 25;
export const INFRACTIONS = {
  collision: 1,
  speeding: 1,
  base: 2,
  pedestrian: 1,
  wildlife: 1,
};
export function reportInfraction(status, kind = "pedestrian", now = 0) {
  if (!Number.isFinite(now)) return false;
  status.offenses ??= {};
  if (now < (status.offenses[kind] ?? -Infinity)) return false;
  status.offenses[kind] =
    now + (kind === "speeding" ? 12 : kind === "base" ? 30 : 3);
  status.level = Math.min(
    5,
    Math.max(0, Math.floor(status.level || 0)) + (INFRACTIONS[kind] || 1),
  );
  status.timer = HEAT_COOLDOWN;
  status.capture = 0;
  return true;
}
export function advanceHeat(
  status,
  dt,
  { seen = false, caught = false, hidden = false } = {},
) {
  dt = Math.max(0, Math.min(1, Number.isFinite(dt) ? dt : 0));
  if (hidden) {
    status.level = 0;
    status.timer = 0;
    status.capture = 0;
    status.seen = false;
    return false;
  }
  status.level = Math.max(0, Math.min(5, Math.floor(status.level || 0)));
  status.seen = seen;
  if (!status.level) {
    status.capture = 0;
    return false;
  }
  status.timer = seen
    ? HEAT_COOLDOWN
    : Math.max(
        0,
        (Number.isFinite(status.timer) ? status.timer : HEAT_COOLDOWN) - dt,
      );
  status.capture = caught ? (status.capture || 0) + dt : 0;
  if (status.capture >= 3) {
    status.level = 0;
    status.timer = 0;
    status.capture = 0;
    return true;
  }
  if (status.timer === 0) {
    status.level--;
    status.timer = status.level ? HEAT_COOLDOWN : 0;
  }
  return false;
}
export function clearLineOfSight(a, b, heightAt) {
  const distance = Math.hypot(a.x - b.x, a.z - b.z);
  if (distance > 160) return false;
  for (let i = 1; i < 12; i++) {
    const f = i / 12;
    if (
      heightAt(a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f) >
      1.5 + (b.y || 0) * f
    )
      return false;
  }
  return true;
}
