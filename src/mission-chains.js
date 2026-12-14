const stop = (x, z, label, extra = {}) => ({ x, z, label, ...extra });
export const MISSION_CHAIN = [
  {
    id: "road-01",
    title: "First Mile Courier",
    type: "delivery",
    reward: 80,
    stops: [
      stop(-3, -1200, "Collect the parcel · stop the vehicle"),
      stop(-3, -1370, "Deliver to the north depot · stop"),
    ],
  },
  {
    id: "road-02",
    title: "The Morning Passenger",
    type: "passenger",
    reward: 100,
    stops: [
      stop(3, -1200, "Pick up Mira · road car, stopped"),
      stop(3, -1000, "Drop off Mira · road car, stopped"),
    ],
  },
  {
    id: "road-03",
    title: "Pink Road Postcards",
    type: "photo",
    reward: 90,
    stops: [
      stop(-3, -1300, "Stop and press E / SHOP for a roadside photo"),
      stop(-75, -1200, "Stop and capture the west boulevard"),
    ],
  },
  {
    id: "road-04",
    title: "Boulevard Time Trial",
    type: "race",
    reward: 150,
    duration: 120,
    stops: [
      stop(-3, -1350, "Northbound checkpoint"),
      stop(-3, -1600, "Keep to the highway"),
      stop(-3, -1850, "Cross the finish marker"),
    ],
  },
  {
    id: "road-05",
    title: "Rajasthan Supplies",
    type: "delivery",
    reward: 170,
    stops: [
      stop(-3, -1850, "Collect supplies · stop"),
      stop(-3, -2400, "Deliver supplies · stop"),
    ],
  },
  {
    id: "road-06",
    title: "The Reserve Transfer",
    type: "passenger",
    reward: 180,
    stops: [
      stop(3, -2400, "Collect the reserve guide · stop"),
      stop(3, -2000, "Drop off the guide · stop"),
    ],
  },
  {
    id: "road-07",
    title: "Dispatch Evasion Drill",
    type: "evade",
    reward: 200,
    stops: [
      stop(
        -3,
        -2100,
        "Reach the practice zone; dispatch starts a staged pursuit",
      ),
      stop(-3, -2300, "Evade: break line of sight until heat clears"),
    ],
  },
  {
    id: "road-08",
    title: "Long Road Lens",
    type: "photo",
    reward: 160,
    stops: [
      stop(-3, -3000, "Photograph the open Rajasthan-inspired corridor"),
      stop(-3, -3400, "Take a second scenic photo"),
    ],
  },
  {
    id: "road-09",
    title: "Airfield Supply Run",
    type: "delivery",
    reward: 250,
    stops: [
      stop(3, -1200, "Collect the airfield manifest · stop"),
      stop(800, 7450, "Deliver at the airport service road · stop"),
    ],
  },
  {
    id: "road-10",
    title: "Sky Cargo Circuit",
    type: "aircraft",
    reward: 350,
    duration: 360,
    stops: [
      stop(960, 7400, "Load cargo in a fixed-wing aircraft · ground, stopped", {
        ground: true,
      }),
      stop(960, 6800, "Fly the cargo marker at 25m+", { altitude: 25 }),
      stop(960, 6000, "Second airborne cargo marker · 25m+", { altitude: 25 }),
      stop(960, 5500, "Land on the runway and stop", { ground: true }),
    ],
  },
].map((m, i, all) => ({
  ...m,
  prerequisites: i ? [all[i - 1].id] : [],
  description: `${m.type.toUpperCase()} · ${m.stops.length} stages · ${m.duration ? `${m.duration}s time limit` : "No time limit"}. Fictional Rajasthan-inspired route; arcade objectives, no simulated cargo/passenger entities.`,
}));
export function createChainProgress(saved = {}) {
  const result = {};
  for (const m of MISSION_CHAIN) {
    const value = saved?.[m.id];
    result[m.id] = {
      status: ["completed", "failed", "active"].includes(value?.status)
        ? value.status
        : "locked",
      checkpoint: Number.isInteger(value?.checkpoint)
        ? Math.max(0, Math.min(m.stops.length - 1, value.checkpoint))
        : 0,
      elapsed: Number.isFinite(value?.elapsed)
        ? Math.max(0, Math.min(3600, value.elapsed))
        : 0,
      reason:
        typeof value?.reason === "string" ? value.reason.slice(0, 100) : "",
      drillStarted: value?.drillStarted === true || value?.checkpoint > 0,
      rewarded: value?.rewarded === true || value?.status === "completed",
    };
  }
  let active = false;
  for (const m of MISSION_CHAIN) {
    const r = result[m.id],
      unlocked = m.prerequisites.every(
        (id) => result[id].status === "completed",
      );
    if (!unlocked && r.status !== "completed") r.status = "locked";
    else if (r.status === "active") {
      if (active) r.status = "failed";
      else active = true;
    } else if (r.status === "locked") r.status = "available";
  }
  return result;
}
export function startChain(progress, id) {
  const m = MISSION_CHAIN.find((m) => m.id === id),
    r = progress[id];
  if (
    !m ||
    !r ||
    !["available", "failed", "completed"].includes(r.status) ||
    !m.prerequisites.every((id) => progress[id].status === "completed") ||
    Object.values(progress).some((r) => r.status === "active")
  )
    return false;
  Object.assign(r, {
    status: "active",
    checkpoint: 0,
    elapsed: 0,
    reason: "",
    drillStarted: false,
  });
  return true;
}
export function failChain(progress, id, reason = "Journey abandoned") {
  const r = progress[id];
  if (r?.status !== "active") return false;
  r.status = "failed";
  r.reason = reason;
  return true;
}
export function stepChain(progress, id, dt, ctx) {
  const m = MISSION_CHAIN.find((m) => m.id === id),
    r = progress[id];
  if (!m || r?.status !== "active") return null;
  r.elapsed += Math.max(0, Math.min(0.25, Number.isFinite(dt) ? dt : 0));
  if (m.duration && r.elapsed >= m.duration) {
    failChain(progress, id, "Time expired — retry from the board");
    return { type: "failed" };
  }
  const s = m.stops[r.checkpoint];
  if (Math.hypot(ctx.x - s.x, ctx.z - s.z) > (m.type === "aircraft" ? 45 : 12))
    return null;
  if (m.type === "delivery" && (!ctx.inCar || Math.abs(ctx.speed) > 2))
    return null;
  if (m.type === "passenger" && (!ctx.roadCar || Math.abs(ctx.speed) > 2))
    return null;
  if (m.type === "photo" && (!ctx.photo || Math.abs(ctx.speed) > 1))
    return null;
  if (
    m.type === "aircraft" &&
    (!ctx.aircraft ||
      (s.ground
        ? ctx.y > 1 || Math.abs(ctx.speed) > 2
        : ctx.y < (s.altitude || 0)))
  )
    return null;
  if (m.type === "evade") {
    if (r.checkpoint === 0 && !r.drillStarted) {
      r.drillStarted = true;
      r.checkpoint = 1;
      return { type: "drill" };
    }
    if (ctx.heat > 0 || !r.drillStarted) return null;
  }
  if (r.checkpoint < m.stops.length - 1) {
    r.checkpoint++;
    return { type: "checkpoint" };
  }
  r.status = "completed";
  const reward = r.rewarded ? 0 : m.reward;
  r.rewarded = true;
  for (const next of MISSION_CHAIN)
    if (
      progress[next.id].status === "locked" &&
      next.prerequisites.every((id) => progress[id].status === "completed")
    )
      progress[next.id].status = "available";
  return { type: "completed", reward };
}
