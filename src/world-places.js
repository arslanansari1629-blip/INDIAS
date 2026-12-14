export const MAX_HEALTH = 200;
export const safeHealth = (value) =>
  Number.isFinite(value)
    ? Math.max(1, Math.min(MAX_HEALTH, value))
    : MAX_HEALTH;
export const BASE = { x: 1050, z: 18000, w: 500, d: 800 };
export const WORLD_PLACES = [
  {
    id: "home",
    name: "Your Palm Court Villa",
    x: -320,
    z: -18040,
    heading: Math.PI,
    kind: "HOME",
    description:
      "Your free luxury home · enter through the central door and press E beside the sofa to rest.",
  },
  {
    id: "skyline",
    name: "Meridian High-rise Quarter",
    x: 300,
    z: -14735,
    heading: Math.PI,
    kind: "CITY",
    description:
      "Original 3D towers, plaza and parked luxury cars · no surveyed real buildings.",
  },
  {
    id: "zoo",
    name: "Sundar Wildlife Park",
    x: -420,
    z: -8540,
    heading: Math.PI,
    kind: "ZOO",
    description:
      "Fictional outdoor wildlife park with animated monkeys and dogs in bounded habitats.",
  },
  {
    id: "school-north",
    name: "Northway School",
    x: 300,
    z: -12055,
    heading: Math.PI,
    kind: "SCHOOL",
    description:
      "School campus, classrooms building, courtyard and sports court · no school combat scenario.",
  },
  {
    id: "school-south",
    name: "Lakeside School",
    x: -350,
    z: 14545,
    heading: Math.PI,
    kind: "SCHOOL",
    description: "Second authored school campus beside the long corridor.",
  },
  {
    id: "forest-north",
    name: "Neem Grove Reserve",
    x: -350,
    z: -20100,
    heading: 0,
    kind: "FOREST",
    description:
      "Large instanced forest and monkey habitat. Follow the marked trail.",
  },
  {
    id: "forest-south",
    name: "Southern Woodland",
    x: -400,
    z: 21000,
    heading: 0,
    kind: "FOREST",
    description:
      "Second woodland with bounded wildlife and quality-scaled tree density.",
  },
  {
    id: "military",
    name: "Falcon Restricted Base",
    x: 1050,
    z: 17540,
    heading: Math.PI,
    kind: "DANGER",
    description:
      "FICTIONAL RESTRICTED AREA: guards fire after a two-second warning inside the perimeter. Fast travel arrives safely outside.",
  },
];
export function insideBase(p) {
  return (
    Math.abs(p.x - BASE.x) < BASE.w / 2 &&
    Math.abs(p.z - BASE.z) < BASE.d / 2 &&
    p.y < 80
  );
}
// Abstract arcade defensive mechanic. Menus/hidden tabs do not call this function.
export function stepDefense(status, dt, inside, canSee) {
  dt = Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  if (!inside) {
    status.time = 0;
    status.cooldown = 0;
    status.alert = false;
    return 0;
  }
  status.time += dt;
  status.alert = status.time >= 2;
  if (!status.alert) return 0;
  status.cooldown = Math.max(0, (status.cooldown || 0) - dt);
  if (canSee && status.cooldown === 0) {
    status.cooldown = 0.75;
    return 18;
  }
  return 0;
}
