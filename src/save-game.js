import { createChainProgress } from "./mission-chains.js";
import { inWorldBounds } from "./world-map.js";
export const SAVE_KEY = "india-open-roads";
export const SAVE_SCHEMA = 1;
const object = (v) => v && typeof v === "object" && !Array.isArray(v);
const strings = (v) =>
  Array.isArray(v)
    ? [
        ...new Set(v.filter((s) => typeof s === "string" && s.length < 100)),
      ].slice(0, 2048)
    : [];
const number = (v, min, max, fallback) =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
export function sanitizePosition(p) {
  if (
    !object(p) ||
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.z) ||
    !inWorldBounds(p.x, p.z, 2)
  )
    return null;
  return {
    x: p.x,
    z: p.z,
    y: number(p.y, 0, 800, 0),
    heading: Number.isFinite(p.heading)
      ? ((((p.heading + Math.PI) % (Math.PI * 2)) + Math.PI * 2) %
          (Math.PI * 2)) -
        Math.PI
      : 0,
    inCar: p.inCar !== false,
  };
}
export function normalizeSave(value = {}) {
  const s = object(value) ? value : {},
    out = {
      schemaVersion: SAVE_SCHEMA,
      savedAt: number(s.savedAt, 0, 1e15, 0),
    };
  for (const [key, allowed, fallback] of [
    ["quality", ["low", "medium", "high"], "low"],
    ["time", ["golden", "noon", "night"], "golden"],
    ["weather", ["clear", "rain"], "clear"],
    ["carDetail", ["optimized", "original"], "optimized"],
  ])
    out[key] = allowed.includes(s[key]) ? s[key] : fallback;
  for (const k of ["vehicle", "character", "equipment"])
    out[k] = typeof s[k] === "string" && s[k].length < 80 ? s[k] : null;
  for (const k of ["paint", "outfit"])
    out[k] = /^#[0-9a-f]{6}$/i.test(s[k] || "")
      ? s[k]
      : k === "paint"
        ? "#ca593c"
        : "#9d6a49";
  for (const k of [
    "wind",
    "vegetation",
    "cloth",
    "autoResolution",
    "facadeDetail",
    "traffic",
  ])
    out[k] = s[k] !== false;
  out.showStats = s.showStats === true;
  out.frameTarget = s.frameTarget === 30 ? 30 : 60;
  out.sensitivity = number(s.sensitivity, 0.3, 2, 1);
  out.distance = number(s.distance, 0, 1e10, 0);
  out.health = number(s.health, 1, 200, 200);
  for (const k of ["completed", "visited", "visitedCities"])
    out[k] = strings(s[k]);
  const w = object(s.wallet) ? s.wallet : {};
  out.wallet = {
    coins: Number.isSafeInteger(w.coins) ? number(w.coins, 0, 1e8, 100) : 100,
    owned: strings(w.owned),
    claims: strings(w.claims),
  };
  out.homeOwned = true;
  out.garageItems = strings(s.garageItems);
  out.chains = createChainProgress(s.chains);
  out.position = sanitizePosition(s.position);
  out.parked = sanitizePosition(s.parked);
  out.heat = {
    level: Math.floor(number(s.heat?.level, 0, 5, 0)),
    timer: number(s.heat?.timer, 0, 25, 25),
    capture: 0,
  };
  out.wardrobes = {};
  if (object(s.wardrobes))
    for (const [id, w] of Object.entries(s.wardrobes).slice(0, 10)) {
      if (!/^[a-z-]{1,40}$/.test(id) || !object(w)) continue;
      const record = {};
      for (const k of ["shirt", "trousers", "scarf"])
        if (/^#[0-9a-f]{6}$/i.test(w[k] || "")) record[k] = w[k];
      out.wardrobes[id] = record;
    }
  // Legacy expedition records are validated against the actual mission catalogue
  // by gameplay.js on use. Copy only primitive keys, never arbitrary save objects.
  out.missionSave = null;
  if (object(s.missionSave)) {
    const m = s.missionSave;
    out.missionSave = {
      id: typeof m.id === "string" ? m.id.slice(0, 80) : "",
      checkpoint: Math.floor(number(m.checkpoint, 0, 100, 0)),
      x: m.x,
      z: m.z,
      heading: m.heading,
      inCar: m.inCar,
      carX: m.carX,
      carZ: m.carZ,
    };
  }
  return out;
}
export function decodeSave(raw) {
  if (raw === null || raw === undefined || raw === "")
    return { data: normalizeSave(), status: "new", readOnly: false };
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!object(value)) throw Error("Invalid save root");
    if (value.schemaVersion !== undefined && value.schemaVersion !== 1)
      return { data: normalizeSave(), status: "unsupported", readOnly: true };
    return {
      data: normalizeSave(value),
      status: value.schemaVersion === 1 ? "loaded" : "migrated",
      readOnly: false,
    };
  } catch {
    return { data: normalizeSave(), status: "corrupt", readOnly: false };
  }
}
export function readSave(storage) {
  try {
    return decodeSave(storage.getItem(SAVE_KEY));
  } catch {
    return { data: normalizeSave(), status: "unavailable", readOnly: false };
  }
}
export function writeSave(storage, data, { readOnly = false } = {}) {
  if (readOnly) return { ok: false, status: "unsupported" };
  try {
    const clean = normalizeSave({ ...data, savedAt: Date.now() });
    storage.setItem(SAVE_KEY, JSON.stringify(clean));
    return { ok: true, status: "saved", data: clean };
  } catch {
    return { ok: false, status: "unavailable" };
  }
}
export function resetSave(storage) {
  try {
    storage.removeItem(SAVE_KEY);
    return true;
  } catch {
    return false;
  }
}
