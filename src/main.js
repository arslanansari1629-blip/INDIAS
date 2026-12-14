import { LIVING_ROADS } from "./living-config.js";
import { readSave, writeSave, resetSave } from "./save-game.js";
import {
  MISSION_CHAIN,
  createChainProgress,
  startChain,
  stepChain,
  failChain,
} from "./mission-chains.js";
import { MAX_HEALTH, safeHealth, WORLD_PLACES } from "./world-places.js";
import { bindLobbyOrbit, LOBBY_POSES } from "./lobby-controls.js";
import { CharacterLobby } from "./lobby.js";
import {
  AIRPORT,
  AIRCRAFT,
  SERVICES,
  EQUIPMENT,
  isAircraft,
  isAirborneRide,
  navigableWater,
  flightStep,
  riverAt,
  createEquipment,
} from "./frontier.js";
import { createStunProp } from "./expansion.js";
import { drawLiveMap } from "./phone.js";
import {
  createWallet,
  awardCoins,
  purchase,
  OFFERS,
  nearestShop,
  attackTarget,
} from "./sandbox.js";
import { CHARACTERS, createProfile } from "./characters.js";
import { bindTouch } from "./touch.js";
import "./style.css";
import * as THREE from "three";
import {
  createIcons,
  Compass,
  Map,
  Flag,
  CarFront,
  VolumeX,
  Volume2,
  Settings2,
  Sun,
  Moon,
  ArrowUpRight,
  ArrowRight,
  Maximize2,
  Fuel,
  Mouse,
  Globe2,
  X,
  Navigation,
  Check,
  Trophy,
  Route,
  Coffee,
  RotateCcw,
  Keyboard,
  ShieldCheck,
} from "lucide";
import { World, REGIONS, VEHICLES, WORLD_BOUNDS } from "./world.js";
import {
  createLocomotion,
  stepLocomotion,
  turnToward,
  stepDriving,
  sweepMove,
  reachedWaypoint,
  validateMissionSave,
  damp,
} from "./gameplay.js";
import {
  loadModels,
  modelStatus,
  setCarPaint,
  setHumanOutfit,
  loadCarDetail,
} from "./assets.js";
import { loadSurfaces, surfaceStatus } from "./materials.js";
import {
  CITY_DISTRICTS,
  CITY_ARCHIVE,
  loadCityDistrict,
  filterCityArchive,
} from "./city-data.js";
import {
  parseGeoJSON,
  unproject,
  GEO_LIMITS,
  nearestGeoRoad,
} from "./geodata.js";
import { routeKilometres } from "./world-map.js";

const icons = {
  Compass,
  Map,
  Flag,
  CarFront,
  VolumeX,
  Volume2,
  Settings2,
  Sun,
  Moon,
  ArrowUpRight,
  ArrowRight,
  Maximize2,
  Fuel,
  Mouse,
  Globe2,
  X,
  Navigation,
  Check,
  Trophy,
  Route,
  Coffee,
  RotateCcw,
  Keyboard,
  ShieldCheck,
};
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
function refreshIcons() {
  createIcons({ icons, attrs: { "stroke-width": 1.6 } });
}
const saveAdapter = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
  removeItem: (key) => localStorage.removeItem(key),
};
const loadedSave = readSave(saveAdapter);
let saveStatus = loadedSave.status,
  skipExitSave = false;
const storage = { get: () => readSave(saveAdapter).data };
const saved = loadedSave.data;
let world;
try {
  world = new World($("#game-canvas"));
} catch (error) {
  $("#loading").innerHTML =
    '<span class="loading-logo">INDIA<span>OPEN ROADS</span></span><p>Your browser could not start 3D graphics.</p><p>Enable hardware acceleration or try an updated Chrome, Firefox, or Safari.</p>';
  console.error(error);
  throw error;
}
let touch;
let lobbyOrbit;
const lobby = new CharacterLobby(world);
const state = {
  started: false,
  lobby: true,
  paused: false,
  modal: null,
  inCar: true,
  speed: 0,
  heading: 0,
  keys: new Set(),
  orbit: 0,
  elevation: 4.6,
  camera: 0,
  region: REGIONS[0],
  vehicle:
    saved.vehicle && VEHICLES.some((v) => v.id === saved.vehicle)
      ? saved.vehicle
      : "safari",
  distance: Number.isFinite(saved.distance) ? Math.max(0, saved.distance) : 0,
  visited: Array.isArray(saved.visited)
    ? saved.visited.filter((id) => REGIONS.some((r) => r.id === id))
    : [],
  visitedCities: Array.isArray(saved.visitedCities)
    ? saved.visitedCities.filter((id) =>
        CITY_DISTRICTS.some((c) => c.id === id),
      )
    : [],
  autoResolution: saved.autoResolution !== false,
  showStats: saved.showStats === true,
  facadeDetail: saved.facadeDetail !== false,
  carDetail: saved.carDetail === "original" ? "original" : "optimized",
  outfit: /^#[0-9a-f]{6}$/i.test(saved.outfit || "") ? saved.outfit : "#9d6a49",
  wallet: createWallet(saved.wallet),
  equipment:
    EQUIPMENT.some((e) => e.id === saved.equipment) &&
    Array.isArray(saved.wallet?.owned) &&
    saved.wallet.owned.includes(saved.equipment)
      ? saved.equipment
      : null,
  equipmentPage: 0,
  health: safeHealth(saved.health),
  attackCooldown: 0,
  phoneWaypoint: null,
  mapLocal: false,
  activeShop: null,
  frameTarget: [30, 60].includes(saved.frameTarget) ? saved.frameTarget : 60,
  profile: createProfile(saved),
  driving: { throttle: 0, steering: 0 },
  missionResume: null,
  locomotion: createLocomotion(),
  completed: Array.isArray(saved.completed) ? saved.completed : [],
  mission: null,
  chains: createChainProgress(saved.chains),
  photoRequested: false,
  sound: false,
  quality:
    saved.quality ||
    (matchMedia("(pointer:coarse)").matches ? "low" : "medium"),
  time: saved.time || "golden",
  traffic: saved.traffic !== false,
  lastCompositePosition: saved.position,
  lastParkedPosition: saved.parked,
  sensitivity: saved.sensitivity || 1,
  wind: saved.wind !== false,
  vegetation: saved.vegetation !== false,
  cloth: saved.cloth !== false,
  weather: saved.weather || "clear",
  paint: saved.paint || "#ca593c",
  expeditionCheckpoint: 0,
};
if (state.vehicle !== "safari") world.setVehicle(state.vehicle);
if (isAircraft(state.vehicle))
  world.car.position.set(AIRPORT.x, 0, AIRPORT.z + 1000);
if (state.vehicle === "boat") world.car.position.set(650, 0, 4200);
world.setTime(state.time);
world.setQuality(state.quality);
world.setWeather(state.weather);
world.nature.windEnabled = state.wind;
world.nature.enabled = state.vegetation;
world.nature.clothEnabled = state.cloth;
world.targetFPS = state.frameTarget;
world.autoResolution = state.autoResolution;
world.facadeDetail = state.facadeDetail;
world.carDetail = state.carDetail;
function save() {
  if (skipExitSave) return;
  const p = (state.inCar ? world.car : world.player).position;
  if (!world.customMap) {
    state.lastParkedPosition = {
      x: world.car.position.x,
      y: world.car.position.y,
      z: world.car.position.z,
      heading: world.car.rotation.y,
      inCar: true,
    };
    state.lastCompositePosition = {
      x: p.x,
      y: p.y,
      z: p.z,
      heading: state.heading,
      inCar: state.inCar,
    };
  }
  const result = writeSave(
    saveAdapter,
    {
      position: state.lastCompositePosition,
      parked: state.lastParkedPosition,
      heat: {
        level: world.frontier.pursuit.level,
        timer: world.frontier.pursuit.timer,
      },
      traffic: state.traffic,
      garageItems: VEHICLES.filter(
        (v) =>
          !["bike", "helicopter"].includes(v.id) ||
          state.wallet.owned.includes(v.id),
      ).map((v) => v.id),
      chains: state.chains,
      health: state.health,
      homeOwned: true,
      wallet: state.wallet,
      equipment: state.equipment,
      frameTarget: state.frameTarget,
      character: state.profile.active,
      wardrobes: state.profile.wardrobes,
      missionSave:
        state.mission && !world.customMap
          ? {
              id: state.mission.id,
              checkpoint: state.expeditionCheckpoint,
              x: (state.inCar ? world.car : world.player).position.x,
              z: (state.inCar ? world.car : world.player).position.z,
              heading: state.heading,
              inCar: state.inCar,
              carX: world.car.position.x,
              carZ: world.car.position.z,
            }
          : state.missionResume,
      vehicle: state.vehicle,
      completed: state.completed,
      quality: state.quality,
      time: state.time,
      sensitivity: state.sensitivity,
      weather: state.weather,
      wind: state.wind,
      vegetation: state.vegetation,
      cloth: state.cloth,
      paint: state.paint,
      distance: state.distance,
      visited: state.visited,
      visitedCities: state.visitedCities,
      autoResolution: state.autoResolution,
      showStats: state.showStats,
      facadeDetail: state.facadeDetail,
      outfit: state.outfit,
      carDetail: state.carDetail,
    },
    { readOnly: loadedSave.readOnly },
  );
  saveStatus = result.status;
  const output = $("#save-status");
  if (output)
    output.textContent =
      saveStatus === "saved"
        ? "Saved locally · schema v1"
        : "Save unavailable · progress is only in memory";
  return result;
}
const MISSIONS = [
  {
    id: "pink-city",
    title: "The Pink City Run",
    icon: "route",
    region: "jaipur",
    label: "CITY DISCOVERY",
    description:
      "A welcome to Jaipur. Take the boulevard north and find the Palace of Winds.",
    target: { x: 5, z: -34 },
    reward: 500,
    difficulty: "EASY",
    objective: "Follow the boulevard to Hawa Mahal.",
  },
  {
    id: "chai",
    title: "A Chai-Sized Detour",
    icon: "coffee",
    region: "delhi",
    label: "NEIGHBORHOOD STORY",
    description:
      "The best conversations happen over chai. Walk to the corner stall in New Delhi.",
    target: { x: 14, z: 90 },
    reward: 350,
    difficulty: "ON FOOT",
    objective: "Exit your vehicle and walk to the chai stall.",
    onFoot: true,
  },
  {
    id: "coast",
    title: "Chasing the Coast",
    icon: "sun",
    region: "goa",
    label: "SCENIC DRIVE",
    description:
      "No deadlines. Just warm light and an open road. Find your way to Goa’s coast.",
    target: { x: -1060, z: 4 },
    reward: 750,
    difficulty: "EXPLORER",
    objective: "Head west and find the coastal promenade.",
  },
  {
    id: "expedition",
    title: "The Great Indian Roadtrip",
    icon: "globe-2",
    region: "ladakh",
    label: "THE SIGNATURE EXPEDITION",
    description:
      "One continuous world. Seven regions. Follow the national route from the northern gate to the southern horizon.",
    target: { x: -4, z: 0 },
    reward: 8000,
    difficulty: "50 KM CORRIDOR",
    objective: "Follow the highway south through all seven regions.",
    expedition: true,
  },
];
MISSIONS.push(
  {
    id: "delivery",
    title: "Neighbourhood Delivery",
    icon: "coffee",
    region: "jaipur",
    label: "LOCAL DELIVERY",
    description:
      "Deliver a parcel on foot to the Jaipur Motor Exchange shop entrance.",
    target: { x: -198, z: -120 },
    reward: 250,
    difficulty: "COURIER",
    objective: "Walk to the Motor Exchange west of the town.",
    onFoot: true,
    contact: "Kavya Sharma",
  },
  {
    id: "rotor-tour",
    title: "Above the Coast",
    icon: "globe-2",
    region: "goa",
    label: "FLIGHT CHECK",
    description:
      "Unlock a helicopter at an aviation shop, then fly over the Goa boulevard at 25 metres or higher.",
    target: { x: 4, z: 180 },
    reward: 900,
    difficulty: "HELICOPTER",
    objective: "Fly a helicopter above the northern boulevard waypoint (25m+).",
    flight: true,
    contact: "Arjun Mehta",
  },
);
const expeditionStops = [...REGIONS]
  .sort((a, b) => a.z - b.z)
  .map((r) => ({ x: 4, z: r.z, name: r.name }))
  .concat([{ x: 4, z: WORLD_BOUNDS.maxZ - 40, name: "South Gate" }]);
state.completed = [
  ...new Set(state.completed.filter((id) => MISSIONS.some((m) => m.id === id))),
];
state.missionResume = validateMissionSave(
  saved.missionSave,
  MISSIONS,
  expeditionStops.length,
);
function applyCharacter() {
  const identity = CHARACTERS.find((c) => c.id === state.profile.active),
    wardrobe = state.profile.wardrobes[identity.id];
  const bodyReady = world.setPlayerBody(identity.body || "female");
  world.player.userData.bodyFallback = !bodyReady;
  state.outfit = wardrobe.shirt;
  setHumanOutfit(world.player, wardrobe.shirt, wardrobe.trousers);
  world.player.userData.identity = { ...identity, ...wardrobe };
  if (world.nature.clothMesh)
    world.nature.clothMesh.material.color.set(wardrobe.scarf);
  const oldProp = world.player.getObjectByName("Original sci-fi stun prop");
  if (oldProp) {
    oldProp.removeFromParent();
    world.disposeGroup(oldProp);
  }
  if (state.equipment && state.wallet.owned.includes(state.equipment))
    world.player.add(
      createEquipment(EQUIPMENT.find((e) => e.id === state.equipment)),
    );
  else if (state.wallet.owned.includes("blaster"))
    world.player.add(createStunProp());
  $("#character-name").textContent = identity.name;
  $("#character-role").textContent = identity.role;
  lobbyOrbit?.reset();
  lobby.setCharacter(identity, wardrobe);
  $("#lobby-pose").setAttribute("aria-pressed", "false");
  $("#lobby-pose-select").value = "idle";
  $("#lobby-character").value = identity.id;
  $("#lobby-name").textContent = identity.name;
  $("#lobby-role").textContent = identity.role;
  $("#lobby-shirt").value = wardrobe.shirt;
  $("#lobby-source").textContent = lobby.character.userData.fallback
    ? "Asset unavailable · detailed original studio fallback"
    : identity.body === "original"
      ? "Detailed studio rig · lightweight in-world model · original, not scanned"
      : identity.body === "male"
        ? "Cesium Man · CC BY 4.0 · suit tint, not separate garments"
        : "HVGirl · CC BY 4.0 · rigged stylized character";
}
$("#lobby-character").innerHTML = CHARACTERS.map(
  (c) => `<option value="${c.id}">${c.name}</option>`,
).join("");
applyCharacter();
document.body.classList.add("in-lobby");
$$(".nav-item").forEach((b) =>
  b.classList.toggle("active", b.dataset.view === "lobby"),
);
let toastTimer;
function toast(text, duration = 3600) {
  clearTimeout(toastTimer);
  $("#toast").textContent = text;
  $("#toast").classList.remove("hidden");
  toastTimer = setTimeout(() => $("#toast").classList.add("hidden"), duration);
}
function cityArtwork(region) {
  const colors =
    region.id === "goa"
      ? ["#7f9b89", "#c4b584", "#e1c490"]
      : region.id === "ladakh"
        ? ["#859082", "#a5a58e", "#d4ceb2"]
        : ["#8e9d87", region.color, region.accent];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="140" viewBox="0 0 300 140"><rect width="300" height="140" fill="${colors[0]}"/><circle cx="225" cy="32" r="19" fill="${colors[2]}" opacity=".6"/><path d="M0 95L45 37 85 86 125 46 186 100 230 58 300 100V140H0" fill="${colors[1]}" opacity=".8"/><path d="M0 100h25V64h32v36h9V79h25v21h18V49h41v51h16V70h26v30h12V54h36v46h25V74h30v66H0" fill="${colors[1]}"/><path d="M26 64q15-22 30 0M113 49q16-24 33 0M208 54q14-23 28 0" fill="${colors[2]}"/><path d="M120 140l35-39 29 39" fill="#b5aa85"/><path d="M263 103V38m0 3q-26-18-33 4 19-10 33-4 16-24 30-5-18-9-30 5-5-28-16-21 11 2 16 21" stroke="#3e5742" stroke-width="3" fill="#476047"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}
function renderDestinations() {
  if (world.customMap?.cityId) {
    const list = [...CITY_DISTRICTS].sort(
      (a, b) =>
        Number(b.id === world.customMap.cityId) -
        Number(a.id === world.customMap.cityId),
    );
    $("#destination-list").innerHTML = list
      .slice(0, 5)
      .map(
        (city) =>
          `<button class="destination-card ${city.id === world.customMap.cityId ? "active" : ""}" data-city="${city.id}" aria-label="Real district: ${city.name}"><span class="city-dot"></span><strong>${city.name}</strong><span>${city.id === world.customMap.cityId ? "CURRENT DISTRICT" : city.buildings ? "MAPPED BUILDINGS" : "ROADS ONLY"}</span></button>`,
      )
      .join("");
    return;
  }

  $("#destination-list").innerHTML = REGIONS.slice(0, 5)
    .map(
      (r) =>
        `<button class="destination-card ${state.region.id === r.id ? "active" : ""}" data-travel="${r.id}" style="--scene:${cityArtwork(r).replaceAll('"', "'")}" aria-label="Travel to ${r.name}"><span class="city-dot"></span><strong>${r.name}</strong><span>${r.id === state.region.id ? "YOU ARE HERE" : r.state.toUpperCase()}</span></button>`,
    )
    .join("");
}
function updateLocation() {
  $(".route-status").classList.toggle("hidden", !!world.customMap);
  $(".destinations-title h2 span").textContent = world.customMap?.cityId
    ? `${CITY_DISTRICTS.length} installed districts · separate real maps`
    : "07 towns · 50 km corridor";
  $(".all-regions").dataset.view = world.customMap?.cityId ? "cities" : "map";
  if (world.customMap) {
    $("#city-attribution").classList.remove("hidden");
    $("#city-attribution span").textContent = world.customMap.metadata
      ? `${world.customMap.metadata.name} district · ${world.customMap.metadata.snapshot.slice(0, 10)} · `
      : "Local import · ";
    $("#region-label").textContent = world.customMap.cityId
      ? "REAL CITY DISTRICT · OSM"
      : "LOCAL GEODATA · WGS84";
    $("#temperature").textContent = "LOCAL MAP";
    $("#location-title").textContent = world.customMap.name;
    renderDestinations();
    $("#location-subtitle").textContent = world.customMap.metadata?.buildings
      ? `${world.customMap.metadata.buildings} mapped footprints · schematic 3D heights`
      : world.customMap.cityId
        ? "Real road geometry only · building data not available"
        : "Imported geometry · approximate building heights";
    return;
  }
  $("#city-attribution").classList.add("hidden");
  const r = state.region;
  $("#region-label").textContent = `${r.state.toUpperCase()}, INDIA`;
  $("#temperature").textContent = `${r.temp}° C`;
  $(".scene-side>span").textContent = r.coord;
  $("#location-title").innerHTML = `${r.name}<span>${r.native}</span>`;
  $("#location-subtitle").innerHTML = `<span></span> ${r.tagline} · ${r.state}`;
  renderDestinations();
  $("#clock").textContent =
    state.time === "night"
      ? "21:18"
      : state.time === "noon"
        ? "12:30"
        : "17:42";
}
function stampVisit(id, city = false) {
  const list = city ? state.visitedCities : state.visited;
  if (!list.includes(id)) {
    list.push(id);
    save();
  }
}
function start() {
  const first = !state.started;
  state.lobby = false;
  state.paused = false;
  state.keys.clear();
  touch?.reset();
  lobbyOrbit?.reset();
  document.body.classList.remove("in-lobby");
  $$(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === "explore"),
  );
  $("#pause-badge").classList.add("hidden");
  $("#intro").classList.add("hidden");
  world.telemetry.reset();
  state.started = true;
  document.body.classList.add("playing");
  stampVisit(state.region.id);
  $("#intro").style.opacity = "0";
  $("#intro").style.transform = "translateY(10px)";
  setTimeout(() => {
    if (!state.lobby) $("#intro").classList.add("hidden");
  }, 600);
  if (matchMedia("(pointer:coarse)").matches)
    $("#touch-controls").classList.add("visible");
  if (first) {
    const m = MISSION_CHAIN.find((m) => state.chains[m.id].status === "active");
    if (m) {
      state.mission = { ...m, chain: true, region: "jaipur" };
      showChain();
    }
  }
  if (first)
    toast("Welcome to the open road. WASD to drive · F to explore on foot.");
}
function openLobby() {
  if (state.mission) save();
  closeModal();
  state.lobby = true;
  state.paused = false;
  $("#pause-badge").classList.add("hidden");
  state.keys.clear();
  touch?.reset();
  state.driving.throttle = state.driving.steering = 0;
  document.body.classList.add("in-lobby");
  $("#intro").classList.remove("hidden");
  $("#intro").style.opacity = "1";
  $("#intro").style.transform = "none";
  $("#touch-controls").classList.remove("visible");
  $("#start-btn").textContent = state.started
    ? "RESUME JOURNEY →"
    : "ENTER OPEN WORLD →";
  applyCharacter();
  $("#lobby-graphics").value = state.quality;
  $$(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === "lobby"),
  );
  $("#lobby-character").focus();
}
function travel(id, notify = true) {
  if (state.mission?.chain) {
    toast("Abandon the chain job before express travel.");
    return;
  }

  if (world.frontier.pursuit.level || world.advanced.defense.alert) {
    toast("Lose the patrol before fast travel.");
    return;
  }
  if (isAirborneRide(state.vehicle) && world.car.position.y > 1) {
    toast("Land before fast travel.");
    return;
  }
  cancelCityLoad();
  const region = REGIONS.find((r) => r.id === id);
  if (!region) return;
  state.driving.throttle = state.driving.steering = 0;
  state.region = region;
  if (state.started) stampVisit(region.id);
  if (isAircraft(state.vehicle) || state.vehicle === "boat") {
    state.vehicle = "safari";
    world.setVehicle("safari");
  }
  world.loadRegion(region);
  state.speed = 0;
  state.heading = 0;
  state.orbit = 0;
  state.elevation = 4.6;
  if (!state.inCar) {
    state.inCar = true;
    world.player.visible = false;
    world.car.visible = true;
  }
  updateLocation();
  updateVehicleHUD();
  closeModal();
  if (notify) toast(`Welcome to ${region.name}. ${region.tagline}.`);
  if (state.mission && state.mission.region !== region.id) {
    if (state.mission?.chain)
      failChain(
        state.chains,
        state.mission.id,
        "Journey interrupted — retry from board",
      );
    state.mission = null;
    state.missionResume = null;
    save();
    world.marker.visible = false;
    $("#mission-tracker").classList.add("hidden");
  }
  positionCamera(true);
}
function updateVehicleHUD() {
  const data = VEHICLES.find((v) => v.id === state.vehicle);
  $("#vehicle-label").textContent = state.inCar
    ? data.name.toUpperCase()
    : "ON FOOT";
  $("#action-copy").textContent = state.inCar
    ? "Exit vehicle"
    : world.player.position.distanceTo(world.car.position) < 6
      ? "Enter vehicle"
      : "Approach any road vehicle · F to enter";
  $(".speed-hud").style.opacity = state.inCar ? "1" : ".65";
  $(".touch-sprint").style.visibility =
    state.inCar && !isAirborneRide(state.vehicle) ? "hidden" : "visible";
  $(".touch-sprint").textContent =
    state.inCar && isAirborneRide(state.vehicle) ? "UP" : "RUN";
  $('[data-key=" "]').textContent =
    state.inCar && isAirborneRide(state.vehicle) ? "DOWN" : "BRAKE";
}
function enterExit() {
  state.driving.throttle = state.driving.steering = 0;
  world.car.rotation.z = 0;
  state.locomotion.vx = state.locomotion.vz = 0;
  if (!state.started || state.lobby) start();
  if (state.inCar) {
    if (world.car.position.y > 1) {
      toast("Land your aircraft before exiting.");
      return;
    }
    if (Math.abs(state.speed) > 3) {
      toast("Slow down before stepping out.");
      return;
    }
    if (
      state.vehicle === "boat" &&
      Math.hypot(world.car.position.x - 650, world.car.position.z - 4200) < 28
    ) {
      state.inCar = false;
      state.speed = 0;
      world.player.position.set(600, 0, 4200);
      world.player.visible = true;
      updateVehicleHUD();
      return;
    }
    const offsets = [
      [-2.5, 0],
      [2.5, 0],
      [0, 3.3],
    ];
    let position;
    for (const [x, z] of offsets) {
      const nx =
          world.car.position.x +
          x * Math.cos(state.heading) +
          z * Math.sin(state.heading),
        nz =
          world.car.position.z -
          x * Math.sin(state.heading) +
          z * Math.cos(state.heading);
      if (!world.collides(nx, nz, 0.35)) {
        position = new THREE.Vector3(nx, 0, nz);
        break;
      }
    }
    if (!position) {
      toast("There is no room to exit here. Find an open spot.");
      return;
    }
    state.inCar = false;
    state.speed = 0;
    world.player.position.copy(position);
    world.player.visible = true;
    world.player.rotation.y = state.heading;
    toast("A different perspective. Walk with WASD · Shift to run.");
  } else {
    const traffic = world.customMap
      ? null
      : world.nearestTraffic(world.player.position);
    if (
      traffic &&
      traffic.mesh.position.distanceTo(world.player.position) <
        world.car.position.distanceTo(world.player.position)
    ) {
      state.vehicle = world.takeTraffic(traffic);
      world.frontier.report();
    }
    if (world.player.position.distanceTo(world.car.position) > 6) {
      toast("Get close to any visible road vehicle and press F.");
      return;
    }
    state.inCar = true;
    world.player.visible = false;
    state.heading = world.car.rotation.y;
    toast("Back behind the wheel. The road is yours.");
  }
  updateVehicleHUD();
}
function openModal(view) {
  lobbyOrbit?.reset();
  if (view === "lobby") {
    openLobby();
    return;
  }
  if (view !== "cities") cancelCityLoad();
  if (view === "explore") {
    closeModal();
    return;
  }
  if (state.mission) save();
  state.modal = view;
  state.driving.throttle = state.driving.steering = 0;
  state.keys.clear();
  touch?.reset();
  $("#modal-backdrop").classList.remove("hidden");
  $("#touch-controls").classList.remove("visible");
  $$(".nav-item").forEach((b) =>
    b.classList.toggle("active", b.dataset.view === view),
  );
  if (view === "phone") renderPhone();
  else if (view === "shop") renderShop();
  else if (view === "cities") renderCities();
  else if (view === "map") renderMap();
  else if (view === "missions") renderMissions();
  else if (view === "garage") renderGarage();
  else if (view === "equipment") renderEquipment();
  else if (view === "settings") renderSettings();
  else if (view === "credits") renderCredits();
  else renderControls();
  refreshIcons();
  $("#modal-close").focus();
}
function closeModal() {
  cancelCityLoad();
  state.modal = null;
  $("#modal-backdrop").classList.add("hidden");
  $$(".nav-item").forEach((b) =>
    b.classList.toggle(
      "active",
      b.dataset.view === (state.lobby ? "lobby" : "explore"),
    ),
  );
  if (state.started && !state.lobby && matchMedia("(pointer:coarse)").matches)
    $("#touch-controls").classList.add("visible");
}
function title(eyebrow, heading, description) {
  return `<div class="eyebrow">${eyebrow}</div><h2 id="modal-title">${heading}</h2><p class="modal-intro">${description}</p>`;
}
function escapeHTML(value) {
  return String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
}
let cityLoad = null;
function cancelCityLoad() {
  if (cityLoad) {
    cityLoad.abort();
    cityLoad = null;
  }
}
function renderCities() {
  $("#modal-content").innerHTML =
    title(
      "REAL GEOMETRY · HONEST COVERAGE",
      "Cities, not copies.",
      "Installed neighbourhood extracts. Roads follow real coordinates; Delhi includes mapped building footprints rendered in 3D. Other districts are roads only—not invented buildings or full-city replicas.",
    ) +
    `<div class="city-toolbar"><label for="city-search">Search city / state<input id="city-search" type="search" placeholder="Delhi, Mumbai, Lucknow…" autocomplete="off"/></label><label for="city-scope">Show<select id="city-scope"><option value="installed">${CITY_DISTRICTS.length} installed districts</option><option value="archive">${CITY_ARCHIVE.length} archive candidates</option></select></label></div><p id="city-load-status" role="status" aria-live="polite"></p><div id="city-results" class="city-grid"></div><p class="map-caption">Extracts are separate maps, not physically connected cities. 2020 road archive; Delhi October 2026. Flat terrain, approximate widths/heights, no detailed landmark scans, bridge layers or interiors. Traffic and expedition missions belong to the fictional composite world.</p><p class="map-caption">Archive candidates are metadata only, not installed or downloaded during play. Goa and Ladakh do not have district packages here. This is not an exhaustive list of Indian cities. Add a licensed local dataset through Settings, or use the documented preparation script.</p><p class="map-caption">© OpenStreetMap contributors · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">ODbL 1.0</a> · <a href="/cities/README.md" target="_blank" rel="noopener">Sources, dates & modifications</a> · <a href="/cities/manifest.json" target="_blank" rel="noopener">Data manifest</a></p><button class="text-btn" id="clear-geo">RETURN TO FICTIONAL 50 KM WORLD</button>`;
  renderCityResults();
}
function renderCityResults() {
  const query = $("#city-search").value,
    only = $("#city-scope").value === "installed";
  const rows = filterCityArchive(query, only);
  $("#city-results").innerHTML = rows.length
    ? rows
        .map((row) => {
          const d = row.district;
          return `<article class="city-card"><span class="eyebrow">${d ? (d.buildings ? "FOOTPRINT-BASED 3D" : "REAL ROADS ONLY") : "ARCHIVE CANDIDATE · NOT INSTALLED"}</span><h3>${escapeHTML(row.name)}</h3><p>${escapeHTML(row.sourceName)}</p>${d ? `<dl><div><dt>Mapped streets</dt><dd>${d.roads.toLocaleString()}</dd></div><div><dt>Building footprints</dt><dd>${d.buildings.toLocaleString()}</dd></div><div><dt>Snapshot</dt><dd>${d.snapshot.slice(0, 10)}</dd></div></dl><p>${d.buildings ? "Building shapes are mapped; heights are tags or estimates. Illustrative materials, ledges, doors and rooftop tanks—not surveyed façades." : "No building footprints available in this package. Street widths use a uniform visual estimate."}</p><button class="primary-btn" data-city="${d.id}">EXPLORE DISTRICT <i data-lucide="arrow-up-right"></i></button><a class="city-data-link" href="${d.url}" download>Download ODbL GeoJSON</a>` : `<p>Archived road source (${(row.bytes / 1e6).toFixed(1)} MB), not a playable package. Prepare it before deployment:</p><code>python3 scripts/build-city-data.py --city &quot;${escapeHTML(row.name)}&quot;</code>`}</article>`;
        })
        .join("")
    : "<p>No matching archive entry. This does not mean the city has no open data; import your own licensed GeoJSON through Settings.</p>";
  refreshIcons();
}
async function enterRealCity(id) {
  if (world.frontier.pursuit.level || world.car.position.y > 1) {
    toast("Land and lose pursuit before changing maps.");
    return;
  }
  cancelCityLoad();
  const controller = new AbortController();
  cityLoad = controller;
  const status = $("#city-load-status");
  if (status)
    status.textContent = "Loading and verifying self-hosted city data…";
  try {
    const data = await loadCityDistrict(id, { signal: controller.signal });
    await modelsReady;
    if (
      controller.signal.aborted ||
      cityLoad !== controller ||
      state.modal !== "cities"
    )
      return;
    if (state.mission) {
      save();
      state.missionResume = validateMissionSave(
        storage.get("india-open-roads", {}).missionSave,
        MISSIONS,
        expeditionStops.length,
      );
    }
    if (isAirborneRide(state.vehicle) || state.vehicle === "boat") {
      state.vehicle = "safari";
      world.setVehicle("safari");
    }
    world.importGeoData(data);
    world.expansion.group.visible = false;
    if (state.mission?.chain)
      failChain(
        state.chains,
        state.mission.id,
        "Journey interrupted — retry from board",
      );
    state.mission = null;
    stampVisit(data.cityId, true);
    $("#mission-tracker").classList.add("hidden");
    state.speed = 0;
    state.heading = data.spawn.heading;
    state.orbit = 0;
    state.inCar = true;
    world.player.visible = false;
    world.car.visible = true;
    state.driving.throttle = state.driving.steering = 0;
    state.keys.clear();
    touch?.reset();
    updateLocation();
    updateVehicleHUD();
    positionCamera(true);
    cityLoad = null;
    closeModal();
    if (state.lobby || !state.started) start();
    toast(
      `${data.name} · ${data.roads.length} real road lines · ${data.buildings.length} mapped buildings`,
    );
  } catch (error) {
    if (
      error.name !== "AbortError" &&
      cityLoad === controller &&
      status?.isConnected
    )
      status.textContent = error.message;
  } finally {
    if (cityLoad === controller) cityLoad = null;
  }
}
document.addEventListener("input", (e) => {
  if (e.target.id === "city-search") renderCityResults();
});
document.addEventListener("change", (e) => {
  if (e.target.id === "shop-region")
    $$("[data-shop-region]").forEach(
      (row) =>
        (row.hidden =
          e.target.value !== "all" &&
          row.dataset.shopRegion !== e.target.value),
    );
  if (e.target.id === "city-scope") renderCityResults();
});
function renderMap() {
  if (world.customMap) {
    $("#modal-content").innerHTML =
      title(
        "METRE-PRESERVING GEOJSON",
        world.customMap.cityId
          ? `${world.customMap.name} district.`
          : "Your local map.",
        "Imported road centerlines and extruded footprints. Not a photogrammetry reconstruction.",
      ) +
      '<canvas id="geo-overview" width="600" height="600" style="width:100%;max-width:600px;background:#293d2b"></canvas><p class="map-caption">North is up. Heights without height tags are estimates. Roads, coastline, imagery and buildings are only as accurate as your source. OSM data: © OpenStreetMap contributors · ODbL.</p><button class="primary-btn" data-view="cities">CHOOSE REAL CITY</button> <button class="text-btn" id="clear-geo">RETURN TO COMPOSITE WORLD</button>';
    const ctx = $("#geo-overview").getContext("2d"),
      d = world.customMap,
      scale = Math.min(
        550 / Math.max(1, d.extent.maxX - d.extent.minX),
        550 / Math.max(1, d.extent.maxZ - d.extent.minZ),
      );
    ctx.translate(300, 300);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#a79476";
    for (const b of d.buildings) {
      ctx.beginPath();
      for (const ring of b.rings) {
        ring.forEach((p, i) =>
          i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z),
        );
        ctx.closePath();
      }
      ctx.fill("evenodd");
    }
    ctx.strokeStyle = "#d2b780";
    for (const r of d.roads) {
      ctx.lineWidth = r.width;
      ctx.beginPath();
      r.points.forEach((p, i) =>
        i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z),
      );
      ctx.stroke();
    }
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(
      world.car.position.x,
      world.car.position.z,
      5 / scale,
      0,
      Math.PI * 2,
    );
    ctx.fill();
    return;
  }

  const position = state.inCar ? world.car.position : world.player.position;
  const project = (x, z) => ({
    x: 30 + ((x + 1500) / 3000) * 300,
    y: 42 + ((z - WORLD_BOUNDS.minZ) / WORLD_BOUNDS.length) * 342,
  });
  const player = project(position.x, position.z);
  const roads = REGIONS.map((region) => {
    const p = project(0, region.z);
    return `<path d="M30 ${p.y}H330" stroke="#738369" stroke-width="2"/><rect x="165" y="${p.y - 7}" width="30" height="14" rx="2" fill="${region.color}" opacity=".7"/><g class="map-city" data-travel="${region.id}" tabindex="0" role="button" aria-label="Travel to ${region.name}"><circle cx="180" cy="${p.y}" r="${state.region.id === region.id ? 4 : 3}"/><text x="204" y="${p.y + 2}">${region.name.toUpperCase()}</text><text x="120" y="${p.y + 2}" style="font-size:7px;fill:#95a78a">${routeKilometres(region.z).toFixed(2)}</text></g>`;
  }).join("");
  $("#modal-content").innerHTML =
    title(
      "THE WORLD IS BIGGER. THE ROAD DOESN’T STOP.",
      "50 km. A larger open road.",
      "Fictional 50,000 × 3,000 metre corridor; dense towns remain in the central 8 km. For actual street geometry, choose Real cities in the navigation.",
    ) +
    `<div class="map-layout"><svg class="india-map expedition-map" viewBox="0 0 360 425" aria-label="Metric 50 kilometre driveable world map" role="img"><defs><pattern id="grid" width="25" height="25" patternUnits="userSpaceOnUse"><path d="M25 0H0V25" fill="none" class="map-grid"/></pattern></defs><rect width="360" height="425" fill="url(#grid)"/><rect x="30" y="42" width="300" height="342" rx="3" fill="#2c402f" stroke="#79906c" stroke-width=".5"/><path d="M30 42H68V384H30" fill="#44696a"/><path d="M245 135V290" stroke="#5f8d8a" stroke-width="8"/><path d="M108 42V384" stroke="#738369" stroke-width="2"/><path d="M180 42V384" stroke="#edb66e" stroke-width="3"/>${roads}<text x="18" y="23" style="font-size:8px;letter-spacing:2px">EXPEDITION / METRIC WORLD GRID</text><text x="153" y="36" style="font-size:7px;fill:#edb66e">NORTH GATE · 0 KM</text><text x="155" y="400" style="font-size:7px;fill:#edb66e">SOUTH GATE · 50 KM</text><text x="49" y="280" class="map-water" transform="rotate(-90 49 280)">COASTAL WATERS</text><g transform="translate(${player.x},${player.y}) rotate(${(state.heading * 180) / Math.PI})"><circle r="8" fill="#eee7cf" opacity=".2"/><path d="M0-6L4 5 0 3-4 5Z" fill="#fff2cb" stroke="#253d2c"/></g><text x="18" y="417" style="font-size:6px;fill:#91a688">1 UNIT = 1 METRE · COMPOSITE INDIA-INSPIRED WORLD, NOT A GEOGRAPHIC MAP</text></svg><div class="region-list">${[
      ...REGIONS,
    ]
      .sort((a, b) => a.z - b.z)
      .map(
        (r, i) =>
          `<button class="region-row ${r.id === state.region.id ? "current" : ""}" data-travel="${r.id}"><span class="region-number">0${i + 1}</span><div><strong>${r.name}</strong><small>${routeKilometres(r.z).toFixed(2)} km · ${r.tagline}</small></div>${r.id === state.region.id ? '<span class="eyebrow" style="font-size:6px">NEAREST TOWN</span>' : '<i data-lucide="arrow-up-right"></i>'}</button>`,
      )
      .join(
        "",
      )}</div></div><div class="map-summary"><span><b>50,000 m</b> WORLD LENGTH</span><span><b>150 km²</b> MAP FOOTPRINT</span><span><b>07</b> CONNECTED REGIONS</span><span><b>0</b> FORCED TRAVEL GATES</span></div><p class="map-caption">The gold highway runs continuously from north to south. The grey road is the coastal alternative; towns connect both routes. Terrain, towns, and distances are fictionalized and compressed—not the full real-world India map. Fast travel intentionally resets your position; normal driving does not.</p>`;
}
function renderMissions() {
  $("#modal-content").innerHTML =
    title(
      "LIVING ROADS · LOCAL PROGRESS",
      "Mission board.",
      "Ten linked jobs, plus classic journeys. Resume saved jobs here; timers pause in menus.",
    ) +
    `<section id="mission-board" aria-label="Living Roads mission chain"><h3>Living Roads · Rajasthan-inspired chain</h3><p>10 linked arcade jobs. Stop to collect / deliver, use E / SHOP for scenic photos. Timers pause in menus. Rewards are paid once; retries restart the job. Existing journeys remain below.</p><div class="mission-grid">${MISSION_CHAIN.map(
      (m) => {
        const r = state.chains[m.id];
        return `<article class="mission-card"><span class="eyebrow">${m.type.toUpperCase()} · ${r.status.toUpperCase()}</span><h3>${m.title}</h3><p>${m.description}</p><p>+${m.reward} coins · ${r.status === "failed" ? "Retry available" : r.status === "locked" ? `Requires ${m.prerequisites.join(", ")}` : r.status}</p><button class="primary-btn" data-chain="${m.id}" ${r.status === "locked" ? "disabled" : ""}>${r.status === "active" ? "RESUME JOB" : r.status === "failed" ? "RETRY JOB" : r.status === "completed" ? "REPLAY · NO REWARD" : "ACCEPT JOB"}</button></article>`;
      },
    ).join(
      "",
    )}</div></section><h3>Legacy free-roam journeys</h3><div class="mission-grid">${MISSIONS.map(
      (m) => {
        const complete = state.completed.includes(m.id);
        const resumable = state.missionResume?.id === m.id;
        return `<article class="mission-card"><div class="mission-icon"><i data-lucide="${complete ? "check" : m.icon}"></i></div><div class="eyebrow" style="font-size:6px">${m.label}</div><h3>${m.title}</h3><p>${m.description}<br/><span class="mission-contact">Story contact · ${m.contact || ["Kavya Sharma", "Nisha Rao", "Riya Das", "Avni Verma"][MISSIONS.indexOf(m)]}${resumable && m.expedition ? ` · Saved checkpoint ${state.missionResume.checkpoint + 1}/${expeditionStops.length}` : ""}</span></p><div class="mission-meta"><span>${complete ? "COMPLETED" : m.difficulty}</span><span>+ ${m.reward} XP</span></div><button class="primary-btn" data-mission="${m.id}" data-resume="${resumable}">${resumable ? "RESUME JOURNEY" : complete ? "PLAY AGAIN" : "START JOURNEY"} <i data-lucide="arrow-up-right"></i></button></article>`;
      },
    ).join(
      "",
    )}</div><p class="map-caption">${state.completed.length} / ${MISSIONS.length} journeys complete · ${MISSIONS.filter(
      (m) => state.completed.includes(m.id),
    )
      .reduce((n, m) => n + m.reward, 0)
      .toLocaleString()} XP earned</p>`;
  $("#modal-content").insertAdjacentHTML(
    "beforeend",
    `<section class="passport"><h3>Your explorer passport</h3><p>${(state.distance / 1000).toFixed(2)} km travelled · ${state.visited.length}/7 composite towns · ${state.visitedCities.length}/${CITY_DISTRICTS.length} installed real districts visited</p><div>${REGIONS.map((region) => `<span class="passport-stamp ${state.visited.includes(region.id) ? "earned" : ""}">${region.name} ${state.visited.includes(region.id) ? "✓" : "○"}</span>`).join("")}</div><p>Saved on this device. Composite town stamps and real district visits are separate; neither represents real-world travel.</p></section>`,
  );
}
function carIllustration(v) {
  if (isAircraft(v.id))
    return `<svg class="garage-illustration" viewBox="0 0 260 120" role="img" aria-label="${v.name} illustrated aircraft"><ellipse cx="130" cy="104" rx="90" ry="8" fill="#15241c"/><path d="M128 10q-12 0-12 24v27L40 79v10l76-9v18l-25 12h78l-25-12V80l76 9V79l-76-18V34q0-24-16-24Z" fill="#${v.color.toString(16).padStart(6, "0")}"/><path d="M121 26h15l3 20h-21Z" fill="#2b4b58"/></svg>`;
  if (v.id === "boat")
    return `<svg class="garage-illustration" viewBox="0 0 260 120" role="img" aria-label="River launch illustrated boat"><path d="M20 74h220l-38 32H61Z" fill="#d7d8cc"/><path d="M70 73V52h90l18 21M110 52V29h36l14 23" fill="#3b7581"/><path d="M12 108q20-9 40 0t40 0t40 0t40 0t40 0t40 0" fill="none" stroke="#599aab" stroke-width="4"/></svg>`;

  return `<svg class="garage-illustration" viewBox="0 0 260 120" aria-label="${v.name}"><ellipse cx="132" cy="102" rx="103" ry="10" fill="#101b12"/><path d="M38 59h35l19-29h70l28 29h31v29H35z" fill="#${v.color.toString(16)}"/><path d="M96 36h25v23H81zM128 36h30l21 23h-51z" fill="#405853"/><path d="M37 72h183M126 62v23" fill="none" stroke="#756f53" stroke-width="2"/><rect x="35" y="70" width="11" height="9" rx="2" fill="#e9d5a1"/><rect x="211" y="68" width="10" height="10" rx="1" fill="#a86844"/><circle cx="76" cy="89" r="19" fill="#131e16"/><circle cx="76" cy="89" r="10" fill="#7b8570"/><circle cx="182" cy="89" r="19" fill="#131e16"/><circle cx="182" cy="89" r="10" fill="#7b8570"/><rect x="139" y="66" width="10" height="3" rx="1" fill="#8c8f75"/>${v.id === "safari" ? '<path d="M90 27h75v-5H90z" fill="#54604d"/>' : v.id === "rickshaw" ? '<path d="M72 27h112v-8H72z" fill="#d3ae52"/>' : ""}</svg>`;
}
let carThumbnail = null;
function renderGarage() {
  if (modelStatus.car === "ready" && !carThumbnail)
    carThumbnail = world.vehicleThumbnail(state.paint);
  $("#modal-content").innerHTML =
    title(
      "REAL GEOMETRY. A WHOLE NEW FEEL.",
      "Meet your long-distance partner.",
      "The Concept GT is a detailed imported glTF car with PBR materials, a modeled interior, and independently rotating wheels.",
    ) +
    `<div class="mission-grid garage-grid">${VEHICLES.map((v) => `<article class="garage-card ${v.id === state.vehicle ? "selected" : ""}">${v.id === "safari" && carThumbnail ? `<img class="garage-illustration imported-preview" src="${carThumbnail}" alt="Actual rendered 3D Concept GT model"/>` : carIllustration(v)}<div class="eyebrow" style="font-size:7px">${v.id === "safari" ? (modelStatus.car === "ready" ? "IMPORTED GLB · PBR" : "PROCEDURAL FALLBACK") : v.id === "ambassador" ? "PROCEDURAL CLASSIC" : v.label}</div><h3>${v.name}</h3><p>${v.type}</p><div class="stat">TOP SPEED <span>${v.speed} KM/H</span></div><div class="stat">HANDLING <span>${v.grip}</span></div><button class="primary-btn" data-vehicle="${v.id}">${["bike", "helicopter"].includes(v.id) && !state.wallet.owned.includes(v.id) ? "UNLOCK AT LOCAL SHOP" : v.id === state.vehicle ? "CURRENT RIDE" : "TAKE THIS RIDE"} <i data-lucide="${v.id === state.vehicle ? "check" : "arrow-up-right"}"></i></button></article>`).join("")}</div><div class="paint-controls"><span class="eyebrow">CONCEPT GT PAINT</span>${["#ca593c", "#e3c385", "#304f64", "#e6e6d8", "#344438"].map((color) => `<button class="paint-swatch ${state.paint === color ? "selected" : ""}" data-paint="${color}" style="--paint:${color}" aria-label="Paint ${color}" aria-pressed="${state.paint === color}"></button>`).join("")}<button class="text-btn" data-view="credits">MODEL CREDITS <i data-lucide="arrow-up-right"></i></button></div><p class="map-caption">Concept GT uses Car Concept by Eric Chadwick / Darmstadt Graphics Group (CC BY 4.0). Other vehicles are original procedural 3D models, not real-brand scans. All authored road cars are free; bike/helicopter unlocks cost earned coins. Twelve distinct fictional airframes, including two fighter-style jets, are free at the airport; River Launch is free at the boat club. Use Phone → services to visit. Any nearby road traffic vehicle can be entered with F.</p>`;
}
function renderSettings() {
  $("#modal-content").innerHTML =
    title(
      "MAKE YOURSELF AT HOME.",
      "Your world. Your way.",
      "Fine-tune the atmosphere and performance. Settings are saved automatically.",
    ) +
    `<div class="setting-row"><label for="quality">Graphics quality<small>Performance uses a batched mobile car and lightweight town facades. Balanced omits live shadows; High restores ornate town geometry and shadows.</small></label><select id="quality"><option value="low">Performance</option><option value="medium">Balanced</option><option value="high">High detail</option></select></div><div class="setting-row"><label for="frame-target">Frame-rate target<small>60 FPS target or battery-friendly 30 FPS cap. Adaptive resolution follows this budget; actual FPS depends on your device.</small></label><select id="frame-target"><option value="60" ${state.frameTarget === 60 ? "selected" : ""}>60 FPS · smooth</option><option value="30" ${state.frameTarget === 30 ? "selected" : ""}>30 FPS · battery</option></select></div><button class="text-btn" id="mobile-performance">ENABLE FPS BOOST</button><div class="setting-row"><label for="car-detail">Car mesh detail<small>Performance uses a 256px mobile derivative and batched materials. Balanced/High use the selected full mesh. Original bypasses the mobile LOD and is slower.</small></label><select id="car-detail"><option value="optimized">Optimized · 87,845 triangles</option><option value="original">Original · 213,347 triangles</option></select></div><div class="setting-row"><label for="adaptive-resolution">Adaptive resolution<small>Automatically reduces resolution and visual workload under sustained lag, then slowly restores detail. Saved graphics choice is not overwritten.</small></label><input id="adaptive-resolution" type="checkbox" ${state.autoResolution ? "checked" : ""}/></div><div class="setting-row"><label for="performance-stats">Performance monitor<small>Frame-time estimate, draw calls, triangles and render scale.</small></label><input id="performance-stats" type="checkbox" ${state.showStats ? "checked" : ""}/></div><div class="setting-row"><label for="facade-detail">Schematic facade detail<small>Instanced window ledges, doors and roof tanks on mapped footprints. Illustrative, not surveyed facades. Disabled in Performance mode.</small></label><input id="facade-detail" type="checkbox" ${state.facadeDetail ? "checked" : ""}/></div><section class="wardrobe-panel"><h3>Permanent character & wardrobe</h3><p>Five fictional identities: Veer is an original jointed male with sunglasses, Arjun uses licensed Cesium Man, and three share HVGirl. Male colours tint the suit; shorts are not a separate male garment. No scanned humans are included. ${modelStatus.male === "fallback" ? "Male asset unavailable: using fallback civilian until the asset is available." : ""}</p><div class="setting-row"><label for="character-select">Your character</label><select id="character-select">${CHARACTERS.map((c) => `<option value="${c.id}" ${state.profile.active === c.id ? "selected" : ""}>${c.name} · ${c.role}</option>`).join("")}</select></div><div class="setting-row"><label for="trouser-color">Shorts colour</label><input id="trouser-color" type="color" value="${state.profile.wardrobes[state.profile.active].trousers}"/></div><div class="setting-row"><label for="scarf-color">Scarf colour</label><input id="scarf-color" type="color" value="${state.profile.wardrobes[state.profile.active].scarf}"/></div></section><div class="setting-row"><label for="outfit-color">Character outfit<small>Choose the civilian's shirt colour. Character remains a stylized rigged model, not a scan.</small></label><input id="outfit-color" type="color" value="${state.outfit}"/></div><div class="setting-row"><label for="time">Time of day<small>A different light. A different kind of India.</small></label><select id="time"><option value="golden">Golden hour</option><option value="noon">Midday</option><option value="night">Moonlight</option></select></div><div class="setting-row"><label for="weather">Weather<small>Rain particles, wet-road grip and headlight visibility.</small></label><select id="weather"><option value="clear">Clear skies</option><option value="rain">Monsoon rain</option></select></div><div class="setting-row"><label for="vegetation">Detailed pine groves<small>Local CC0 PBR trees near the spawn and northern road. ${world.nature.status === "ready" ? "Asset ready" : world.nature.status === "fallback" ? "Asset unavailable · procedural fallback" : "Loading tree asset"}. Quality caps: 1 / 6 / 20 detailed nearby trees; instanced fallback fills the rest.</small></label><input id="vegetation" type="checkbox" ${state.vegetation ? "checked" : ""}/></div><div class="setting-row"><label for="wind">Wind simulation<small>Shared gusts bend grove foliage and drift rain. Artistic weather, not live meteorology.</small></label><input id="wind" type="checkbox" ${state.wind ? "checked" : ""}/></div><div class="setting-row"><label for="cloth">Cloth scarf<small>Pinned 45-point scarf on your character. Stylized cloth, not full-body garment physics.</small></label><input id="cloth" type="checkbox" ${state.cloth ? "checked" : ""}/></div><div class="setting-row"><label for="traffic">Local traffic<small>Bring a little everyday life to the streets.</small></label><input id="traffic" type="checkbox" ${state.traffic ? "checked" : ""}/></div><div class="setting-row"><label for="audio">Engine sound<small>Procedural engine audio. Off by default.</small></label><input id="audio" type="checkbox" ${state.sound ? "checked" : ""}/></div><div class="setting-row"><label for="sensitivity">Look sensitivity<small>Mouse / touch camera movement.</small></label><input id="sensitivity" type="range" min="0.3" max="2" step="0.1" value="${state.sensitivity}"/></div><section id="save-panel" class="save-panel"><h3>Save & recovery · schema v1</h3><p>Local device only. Autosaves at checkpoints, completion, every 5 seconds on a job / 15 seconds roaming and on safe exit. Real-data map sessions resume at your last composite-world position. Airborne saves resume safely on the runway.</p><output id="save-status" role="status">${{ new: "New game — not saved yet", loaded: "Loaded schema v1", migrated: "Legacy progress migrated to v1", corrupt: "Damaged save recovered — defaults loaded", unsupported: "Newer/unknown schema — saving disabled until reset", unavailable: "Storage unavailable — playing in memory", saved: "Saved locally · schema v1" }[saveStatus] || "Local save"}</output><div><button class="primary-btn" id="manual-save" ${loadedSave.readOnly ? "disabled" : ""}>SAVE NOW</button><button class="text-btn" id="manual-load">RELOAD LAST SAVE</button></div><label><input type="checkbox" id="reset-confirm"/> I understand resetting deletes this device’s game progress</label><button class="text-btn danger-button" id="reset-save">RESET LOCAL PROGRESS</button></section><section class="geodata-import"><h3>Real street geometry</h3><p>Choose a local WGS84 GeoJSON export (max 5 MB / 3,000 features). Roads use highway tags; buildings use building tags. Maximum 2.9 × 7.9 km, without rescaling. Replaces scenery for this session; missions and traffic are disabled. Files stay in your browser.</p><label class="primary-btn" for="geo-file">IMPORT GEOJSON</label><input id="geo-file" type="file" accept=".geojson,.json,application/geo+json,application/json"/><p id="geo-feedback" role="status" aria-live="polite"></p><p>OSM exports: © OpenStreetMap contributors, ODbL. You are responsible for source rights and accuracy. Or choose an installed district in Real cities.</p><button class="text-btn" id="clear-geo">RETURN TO COMPOSITE MAP</button></section><button class="text-btn" id="reset-position" style="font-size:9px;margin-top:25px"><i data-lucide="rotate-ccw"></i> RETURN TO NEIGHBORHOOD SPAWN</button><p class="map-caption">INDIA: Open Roads · Alpha 0.14 · Single-player · Progress is stored locally, not on a server.</p>`;
  $("#trouser-color").disabled =
    CHARACTERS.find((c) => c.id === state.profile.active)?.body === "male";
  $("#car-detail").value = state.carDetail;
  $("#quality").value = state.quality;
  $("#time").value = state.time;
  $("#weather").value = state.weather;
}
function renderPhone() {
  const p = (state.inCar ? world.car : world.player).position;
  $("#modal-content").innerHTML =
    title(
      "IN-GAME PHONE · P TO OPEN",
      "Open Roads GPS.",
      "Live player location in the game world, not your phone’s physical GPS. Menus pause gameplay. The composite map is the full 50 km game corridor, not all of real India.",
    ) +
    `<div class="phone-summary"><strong>${state.wallet.coins} COINS</strong><span>HEALTH ${Math.ceil(state.health)}/${MAX_HEALTH}</span><button class="text-btn" data-view="missions">MISSIONS · EARN COINS</button></div><output id="phone-location" aria-live="off"></output><label for="phone-scale">Map scale</label><select id="phone-scale"><option value="full" ${!state.mapLocal ? "selected" : ""}>Full 50 km corridor</option><option value="local" ${state.mapLocal ? "selected" : ""}>Local area · follow player</option></select><canvas id="phone-map" width="720" height="460" aria-label="Full game map with live player position"></canvas><p class="map-caption">Blue arrow: you · green: shops · gold: mission · cyan: GPS target. Coins come from road tokens, first-time shop discovery, distance milestones and first mission completions. Local save only; no real money.</p>${state.phoneWaypoint && !world.customMap ? `<p>GPS: ${state.phoneWaypoint.name} · ${Math.round(Math.hypot(p.x - state.phoneWaypoint.x, p.z - state.phoneWaypoint.z))} m straight-line distance <button class="text-btn" id="clear-gps">CLEAR</button></p>` : ""}<section class="frontier-services"><h3>Airport · hospital · boat club</h3><p>Original 3D facilities in the fictional corridor. Express travel is unavailable while airborne, during pursuit or in real-data maps.</p>${SERVICES.map((site) => `<button class="primary-btn" data-service="${site.id}" ${world.customMap ? "disabled" : ""}>VISIT ${site.name.toUpperCase()}</button>`).join(" ")}<button class="text-btn" data-view="equipment">EQUIPMENT LOCKER · 100 DESIGNS</button><p>Waterway names honour 16 major Indian rivers, but the continuous channel is invented—not their real courses or all Indian rivers.</p></section><section class="world-directory"><h3>Explore the expanded 50 km world</h3><p>Your Palm Court Villa is owned from the start. Campuses, skyline, habitats and Falcon Base are authored fictional locations, not surveyed sites. Military guards fire after a warning; travel stops outside the gate.</p>${WORLD_PLACES.map((place) => `<article><strong>${place.name}</strong><small>${place.kind}</small><p>${place.description}</p><button class="primary-btn" data-service="${place.id}" ${world.customMap ? "disabled" : ""}>VISIT</button></article>`).join("")}</section><h3>56 fictional local shops · 7 composite towns</h3><p class="map-caption">Original game storefronts, not surveyed real businesses. Visit the entrance on foot and press E / SHOP to trade. Bikes and helicopters are original procedural 3D models, not licensed scans. Stun equipment and sparring are nonlethal fictional game mechanics.</p><label for="shop-region">Town</label><select id="shop-region"><option value="all">All towns</option>${REGIONS.map((r) => `<option value="${r.id}">${r.name}</option>`).join("")}</select><div class="shop-directory">${world.shops.map((s) => `<article data-shop-region="${s.region}"><strong>${s.name}</strong><span>${s.type.toUpperCase()} · ${Math.round(Math.hypot(p.x - s.entranceX, p.z - s.z))}m</span><button class="text-btn" data-guide="${s.id}" ${world.customMap ? "disabled" : ""}>SET GPS TARGET</button></article>`).join("")}</div>`;
  drawPhoneMap();
}
function drawPhoneMap() {
  const p = (state.inCar ? world.car : world.player).position;
  if ($("#phone-location"))
    $("#phone-location").textContent =
      `Game position: x ${p.x.toFixed(0)}m, z ${p.z.toFixed(0)}m, altitude ${p.y.toFixed(0)}m`;
  drawLiveMap($("#phone-map"), world, state, REGIONS);
}
function visitService(id) {
  if (state.mission?.chain) {
    toast("Abandon the chain job before express travel.");
    return;
  }

  const site = [...SERVICES, ...WORLD_PLACES].find((s) => s.id === id);
  if (!site) return;
  if (
    world.customMap ||
    world.frontier.pursuit.level ||
    world.advanced.defense.alert ||
    world.car.position.y > 1
  ) {
    toast(
      "Return to the composite world, land and lose pursuit before express travel.",
    );
    return;
  }
  if (state.mission?.chain)
    failChain(
      state.chains,
      state.mission.id,
      "Journey interrupted — retry from board",
    );
  state.mission = null;
  state.missionResume = null;
  world.marker.visible = false;
  $("#mission-tracker").classList.add("hidden");
  state.vehicle = "safari";
  world.setVehicle("safari");
  state.inCar = false;
  world.player.visible = true;
  world.player.position.set(site.x, 0, site.z);
  world.car.position.set(site.x - 4, 0, site.z + 8);
  state.speed = 0;
  state.heading = site.heading;
  world.player.rotation.y = state.heading;
  state.orbit = 0;
  state.locomotion.vx = state.locomotion.vz = 0;
  world.updateStreaming(world.player.position, true);
  closeModal();
  positionCamera(true);
  updateVehicleHUD();
  save();
  toast(
    id === "airport"
      ? "Airport: 12 different airframes, including two fictional fighter jets. Accelerate past 115 km/h and hold UP / Q to take off."
      : id === "hospital"
        ? "Walk to the hospital entrance and press E / SHOP for free treatment."
        : id === "dock"
          ? "Boat club: open Garage and select River Launch. Exit only beside the dock or shore."
          : site.description,
    6000,
  );
}
function renderEquipment() {
  const page = state.equipmentPage,
    items = EQUIPMENT.slice(page * 20, page * 20 + 20),
    shop = world.shops.find((s) => s.id === state.activeShop),
    near =
      shop?.type === "equipment" &&
      !state.inCar &&
      !world.customMap &&
      nearestShop([shop], world.player.position.x, world.player.position.z) ===
        shop;
  $("#modal-content").innerHTML =
    title(
      "ORIGINAL GAME PROPS · NONLETHAL",
      "Equipment locker",
      "100 fictional designs: five modeled silhouettes × 20 finishes. All share the same arcade stun hit; these are not 100 real firearms or realistic firearm simulations. Buy only at an equipment shop; equip owned designs anywhere.",
    ) +
    `<p>${state.wallet.coins} coins · Page ${page + 1} / 5</p><div class="frontier-pages">${Array.from({ length: 5 }, (_, i) => `<button class="text-btn" data-equipment-page="${i}" aria-pressed="${i === page}">${i + 1}</button>`).join("")}</div><div class="mission-grid">${items.map((item) => `<article class="equipment-card"><span class="equipment-glyph family-${item.family}" style="--finish:hsl(${item.finish * 18} 32% 40%)" aria-hidden="true"></span><h3>${item.name}</h3><p>${item.price} coins · nonlethal</p>${state.wallet.owned.includes(item.id) ? `<button class="primary-btn" data-equip="${item.id}">${state.equipment === item.id ? "EQUIPPED" : "EQUIP"}</button>` : `<button class="primary-btn" data-buy="${item.id}" ${!near || state.wallet.coins < item.price ? "disabled" : ""}>${near ? "BUY" : "VISIT EQUIPMENT SHOP"}</button>`}</article>`).join("")}</div><p id="shop-message" role="status"></p><button class="text-btn" data-view="phone">PHONE MAP</button>`;
}
function interact() {
  if (
    state.mission?.chain &&
    state.mission.type === "photo" &&
    !state.modal &&
    !state.paused
  ) {
    state.photoRequested = true;
    toast("Scenic snapshot requested · stop beside the gold marker.");
    return;
  }
  if (!state.started || state.paused || state.modal) return;
  if (
    !state.inCar &&
    !world.customMap &&
    Math.hypot(world.player.position.x - 360, world.player.position.z - 465) <
      25
  ) {
    state.health = MAX_HEALTH;
    toast("Seva Hospital · treatment complete. No charge.");
    return;
  }
  if (!state.inCar && !world.customMap) {
    const p = world.player.position,
      plane = world.frontier.parked.find(
        (a) =>
          Math.hypot(
            a.position.x + AIRPORT.x - p.x,
            a.position.z + AIRPORT.z - p.z,
          ) < 14,
      );
    if (plane) {
      openModal("garage");
      return;
    }
  }
  if (
    !state.inCar &&
    !world.customMap &&
    world.advanced.canRest(world.player.position)
  ) {
    state.health = MAX_HEALTH;
    save();
    toast(
      "Palm Court Villa · rested at your own home. Health restored to 200.",
    );
    return;
  }
  const s =
    !state.inCar && !world.customMap
      ? nearestShop(
          world.shops,
          world.player.position.x,
          world.player.position.z,
        )
      : null;
  if (!s) {
    openModal("phone");
    return;
  }
  state.activeShop = s.id;
  openModal("shop");
}
function renderShop() {
  const shop = world.shops.find((s) => s.id === state.activeShop);
  if (!shop) {
    renderPhone();
    return;
  }
  $("#modal-content").innerHTML =
    title(
      "FICTIONAL GAME SHOP · EARNED COINS ONLY",
      shop.name,
      `Shopkeeper ${["Aman", "Ravi", "Sana", "Dev"][world.shops.indexOf(shop) % 4]} welcomes you. Visit the entrance on foot to trade. Vehicles unlock in Garage; no real-money purchases or real-world weapon services.`,
    ) +
    `<p class="shop-balance">Balance: ${state.wallet.coins} coins</p>${OFFERS[
      shop.type
    ]
      .filter((item) => !item.id.startsWith("stun-"))
      .map(
        (item) =>
          `<article class="shop-offer"><h3>${item.name}</h3><p>${item.price} coins</p><button class="primary-btn" data-buy="${item.id}" ${state.wallet.owned.includes(item.id) || state.wallet.coins < item.price ? "disabled" : ""}>${state.wallet.owned.includes(item.id) ? "OWNED" : "BUY WITH COINS"}</button></article>`,
      )
      .join(
        "",
      )}${shop.type === "equipment" ? `<button class="primary-btn" data-view="equipment">BROWSE 100 FICTIONAL STUN DESIGNS</button>` : ""}<p id="shop-message" role="status"></p><button class="text-btn" data-view="phone">BACK TO PHONE MAP</button>`;
}
function buyItem(id) {
  const s = world.shops.find((s) => s.id === state.activeShop);
  if (
    !s ||
    state.inCar ||
    world.customMap ||
    nearestShop([s], world.player.position.x, world.player.position.z) !== s
  ) {
    toast("Walk to the shop entrance first.");
    return;
  }
  if (id === "meal" && state.health >= MAX_HEALTH) {
    $("#shop-message").textContent = "Health is already full.";
    return;
  }
  const result = purchase(state.wallet, s.type, id);
  if (!result.ok) {
    $("#shop-message").textContent = result.reason;
    return;
  }
  if (id === "meal") state.health = MAX_HEALTH;
  if (id === "outfit") {
    state.profile.wardrobes[state.profile.active].shirt = "#ce9f58";
    applyCharacter();
  }
  if (id === "paint") {
    state.paint = "#304f64";
    setCarPaint(world.car, state.paint);
    carThumbnail = null;
  }
  if (id === "repair") {
    state.speed = 0;
    state.health = Math.min(MAX_HEALTH, state.health + 20);
  }
  if (id.startsWith("stun-")) state.equipment = id;
  if (id === "blaster" || id.startsWith("stun-")) applyCharacter();
  save();
  if (state.modal === "equipment") {
    renderEquipment();
    return;
  }
  renderShop();
  $("#shop-message").textContent =
    `Purchased ${result.offer.name}. ${["bike", "helicopter"].includes(id) ? "Open Garage to select your ride." : ""}`;
}
function attack() {
  if (
    !state.started ||
    state.inCar ||
    state.modal ||
    state.paused ||
    state.attackCooldown > 0 ||
    world.customMap
  )
    return;
  state.attackCooldown = state.wallet.owned.includes("gloves") ? 0.4 : 0.6;
  const p = world.player.position,
    range =
      state.wallet.owned.includes("blaster") || state.equipment ? 16 : 2.6;
  const target = attackTarget(
    world.pedestrians,
    p,
    world.player.rotation.y,
    range,
    (position) => {
      const steps = Math.ceil(p.distanceTo(position));
      for (let i = 1; i < steps; i++)
        if (
          world.collides(
            p.x + ((position.x - p.x) * i) / steps,
            p.z + ((position.z - p.z) * i) / steps,
            0.05,
          )
        )
          return true;
      return false;
    },
  );
  world.player.userData.attackTime = 0.22;
  if (!target) {
    toast("No sparring target in front of you.", 1000);
    return;
  }
  world.frontier.report();
  if (state.wallet.owned.includes("blaster") || state.equipment) {
    if (!world.stunBeam) {
      world.stunBeam = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(),
          new THREE.Vector3(),
        ]),
        new THREE.LineBasicMaterial({
          color: 0x7ad6ef,
          transparent: true,
          opacity: 0.7,
        }),
      );
      world.stunBeam.frustumCulled = false;
      world.scene.add(world.stunBeam);
    }
    const attr = world.stunBeam.geometry.attributes.position;
    attr.setXYZ(0, p.x, 1.1, p.z);
    attr.setXYZ(1, target.mesh.position.x, 1.1, target.mesh.position.z);
    attr.needsUpdate = true;
    world.stunBeam.visible = true;
    world.stunBeamTime = 0.12;
  }
  const d = target.mesh.userData;
  d.combatHP = (d.combatHP ?? 3) - 1;
  d.retaliate = 5;
  d.hitCooldown = 1;
  if (d.combatHP <= 0) {
    d.stunRemaining = 8;
    d.retaliate = 0;
    toast("Sparring partner recovering · no lethal damage.", 1800);
  } else toast(`Sparring hit · ${d.combatHP}/3 guard remaining`, 1000);
}
function updateSandbox(dt, time, p) {
  state.attackCooldown = Math.max(0, state.attackCooldown - dt);
  if (world.stunBeam) {
    world.stunBeamTime = Math.max(0, (world.stunBeamTime || 0) - dt);
    world.stunBeam.visible = world.stunBeamTime > 0 && !world.customMap;
  }
  if (world.player.userData.attackTime > 0) {
    world.player.userData.attackTime -= dt;
    world.player.rotation.z =
      Math.sin(world.player.userData.attackTime * 20) * 0.12;
  } else world.player.rotation.z = 0;
  const wasInside = world.advanced.inside;
  const baseDamage = world.advanced.update(dt, time, p, world);
  if (!wasInside && world.advanced.inside) world.frontier.report("base", time);
  if (!world.customMap && state.inCar && p.y < 3) {
    if (
      Math.abs(state.speed) > 18 &&
      REGIONS.some((r) => Math.abs(p.z - r.z) < 240)
    )
      world.frontier.report("speeding", time);
    if (Math.abs(state.speed) > 3) {
      if (
        world.pedestrians.some(
          (a) => a.mesh.visible && a.mesh.position.distanceTo(p) < 2,
        )
      )
        world.frontier.report("pedestrian", time);
      if (
        world.advanced.wildlife.animals.some(
          (a) => a.mesh.visible && a.mesh.position.distanceTo(p) < 2,
        )
      )
        world.frontier.report("wildlife", time);
    }
  }
  state.health = Math.max(0, state.health - baseDamage);
  let threatened = world.advanced.inside && world.advanced.defense.alert;
  for (const actor of world.pedestrians) {
    const d = actor.mesh.userData;
    if (!(d.retaliate > 0)) continue;
    d.retaliate = Math.max(0, d.retaliate - dt);
    d.hitCooldown = (d.hitCooldown || 0) - dt;
    if (
      !state.inCar &&
      !world.customMap &&
      !d.stunRemaining &&
      actor.mesh.position.distanceTo(p) < 3.2
    ) {
      threatened = true;
      if (d.hitCooldown <= 0) {
        state.health = Math.max(0, state.health - 8);
        d.hitCooldown = 1;
      }
    }
  }
  if (world.frontier.update(dt, time, p, world, state)) {
    const fine = Math.min(25, state.wallet.coins);
    state.wallet.coins -= fine;
    state.speed = 0;
    state.health = MAX_HEALTH;
    if (state.mission?.chain) {
      failChain(state.chains, state.mission.id, "Patrol stop — retry the job");
      state.mission = null;
      world.marker.visible = false;
      $("#mission-tracker").classList.add("hidden");
    }
    travel(state.region.id, false);
    save();
    toast(`Patrol stop · ${fine} coin fine. Pursuit cleared.`);
    return;
  }
  if (state.health <= 0) {
    if (state.mission?.chain) {
      failChain(
        state.chains,
        state.mission.id,
        "Recovered at hospital — retry the job",
      );
      state.mission = null;
      world.marker.visible = false;
      $("#mission-tracker").classList.add("hidden");
    }
    for (const a of world.pedestrians) a.mesh.userData.retaliate = 0;
    state.health = MAX_HEALTH;
    world.frontier.pursuit.level = 0;
    world.advanced.defense = { time: 0, cooldown: 0, alert: false };
    world.advanced.inside = false;
    world.car.position.y = 0;
    world.player.position.y = 0;
    visitService("hospital");
    toast("You recovered at Seva Hospital. No coins lost.");
    return;
  }
  if (!threatened) state.health = Math.min(MAX_HEALTH, state.health + dt * 1.2);
  if (!world.customMap) {
    let earned = 0;
    if (p.y < 3)
      for (const token of world.pickups)
        if (Math.hypot(p.x - token.x, p.z - token.z) < 2.2)
          earned += awardCoins(state.wallet, token.id, 10);
    const shop = nearestShop(world.shops, p.x, p.z, 12);
    if (shop) earned += awardCoins(state.wallet, `discover-${shop.id}`, 8);
    const milestone = Math.floor(state.distance / 500);
    if (milestone > 0 && milestone <= 2000)
      earned += awardCoins(state.wallet, `travel-${milestone}`, 25);
    if (earned) {
      save();
      toast(`+${earned} coins · ${state.wallet.coins} total`, 1400);
    }
  }
  world.expansion.clouds.material.uniforms.shade.value.set(
    world.time === "night"
      ? 0x65718a
      : world.time === "golden"
        ? 0xe6cba9
        : 0xe3e7e4,
  );
  world.expansion.update(
    dt,
    time,
    p,
    state.wallet,
    world.quality,
    !!world.customMap,
    (x, z, r) => world.collides(x, z, r),
    (x, z) => world.surfaceAt(x, z),
    world.nature.uniforms.natureWind.value,
  );
  if (state.phoneWaypoint && !world.customMap && !state.mission)
    world.marker.position.set(
      state.phoneWaypoint.x,
      0.25,
      state.phoneWaypoint.z,
    );
}
async function enableLandscape() {
  try {
    if (!document.fullscreenElement)
      await document.documentElement.requestFullscreen?.();
    if (typeof screen.orientation?.lock === "function")
      await screen.orientation.lock("landscape");
    else
      toast(
        "Rotate your phone to landscape. Orientation locking is unavailable in this browser.",
      );
  } catch {
    toast(
      "Rotate your phone to landscape. This browser may not allow orientation locking.",
    );
  }
  world.resize();
}
function renderControls() {
  const controls = [
    ["Drive / walk", "W A S D"],
    ["Phone / live game map", "P"],
    ["Enter shop / phone", "E"],
    ["Nonlethal sparring / stun", "K"],
    ["Helicopter up / down", "Q / Z"],
    ["Brake / reverse", "S"],
    ["Handbrake", "Space"],
    ["Enter / exit vehicle", "F"],
    ["Phone / services / live map", "P"],
    ["Shop / hospital treatment", "E"],
    ["Nonlethal sparring / stun", "K"],
    ["Aircraft climb / descend", "Q / Z"],
    ["Run on foot", "Shift"],
    ["Look around", "Drag mouse"],
    ["Change camera", "C"],
    ["World map", "M"],
    ["Mission board / chain jobs", "J"],
    ["Scenic snapshot at gold photo marker", "E / SHOP"],
    ["Pause / resume", "Esc"],
    ["Reset position", "R"],
    ["Vehicle horn", "B"],
    ["Controls", "?"],
  ];
  $("#modal-content").innerHTML =
    title(
      "A LITTLE DIRECTION. A LOT OF FREEDOM.",
      "The road rules.",
      "Click “Let’s drive” or press a movement key to begin. Drag the scene to look around.",
    ) +
    `<div class="controls-grid">${controls.map(([action, key]) => `<div class="control-row"><span>${action}</span><span class="key">${key}</span></div>`).join("")}</div><p class="map-caption">On touch devices, push the analog stick gently to walk or accelerate slowly; push fully for full input. Drag the world with another finger to look. Hold RUN on foot or BRAKE in a vehicle; use F to enter / exit and VIEW to change camera. All controls release when a menu opens, focus is lost or a touch is cancelled. The world pauses while a menu is open. Drive the continuous 50 km highway between regions, or fast travel through the map. B sounds the horn. The world uses 1 unit = 1 metre.</p>`;
}
function chainCue(frequency = 660) {
  if (!state.sound || !audioContext) return;
  const oscillator = audioContext.createOscillator(),
    gain = audioContext.createGain(),
    now = audioContext.currentTime;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.025, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(now + 0.16);
  oscillator.onended = () => {
    oscillator.disconnect();
    gain.disconnect();
  };
}
function showChain() {
  const m = state.mission,
    r = state.chains[m.id],
    target = m.stops[r.checkpoint];
  world.marker.position.set(target.x, 0.25, target.z);
  world.marker.visible = true;
  $("#mission-tracker").classList.remove("hidden");
  $("#tracked-title").textContent = m.title;
  $("#tracked-description").textContent =
    `${r.checkpoint + 1}/${m.stops.length} · ${target.label}${m.duration ? ` · ${Math.max(0, Math.ceil(m.duration - r.elapsed))}s` : ""}`;
}
function beginChain(id) {
  const active = MISSION_CHAIN.find((m) => m.id === id);
  if (active && state.chains[id]?.status === "active" && !world.customMap) {
    state.mission = { ...active, chain: true, region: "jaipur" };
    start();
    closeModal();
    showChain();
    return;
  }
  if (!LIVING_ROADS.missionChains) {
    toast("Mission chains are disabled in this build.");
    return;
  }

  if (
    world.customMap ||
    world.frontier.pursuit.level ||
    world.advanced.defense.alert ||
    world.car.position.y > 1
  ) {
    toast("Return to the composite map, land and lose pursuit first.");
    return;
  }
  const m = MISSION_CHAIN.find((m) => m.id === id),
    r = state.chains[id];
  if (!m || r?.status === "locked") return;
  if (r.status !== "active" && !startChain(state.chains, id)) {
    toast("Finish or abandon the current chain job first.");
    return;
  }
  if (state.mission && !state.mission.chain) {
    state.missionResume = null;
  }
  state.mission = { ...m, chain: true, region: "jaipur" };
  start();
  closeModal();
  showChain();
  save();
  chainCue();
  toast("Job accepted · follow gold markers. Menus pause the timer.");
}
function updateChain(dt, p) {
  const m = state.mission;
  if (!m?.chain) return;
  const event = stepChain(state.chains, m.id, dt, {
    x: p.x,
    z: p.z,
    y: p.y,
    speed: state.speed,
    inCar: state.inCar,
    roadCar:
      state.inCar &&
      !isAirborneRide(state.vehicle) &&
      state.vehicle !== "boat" &&
      state.vehicle !== "bike",
    aircraft: state.inCar && isAircraft(state.vehicle),
    heat: world.frontier.pursuit.level,
    photo: state.photoRequested,
  });
  state.photoRequested = false;
  state.chainHUDClock = (state.chainHUDClock || 0) + dt;
  if (event || state.chainHUDClock > 0.2) {
    showChain();
    state.chainHUDClock = 0;
  }
  if (!event) return;
  if (event.type === "drill") {
    world.frontier.report("drill");
    toast("Dispatch drill · break line of sight and let heat clear.");
  } else if (event.type === "checkpoint") {
    chainCue();
    toast("CHECKPOINT · next stage marked");
  } else {
    if (event.reward) awardCoins(state.wallet, `chain-${m.id}`, event.reward);
    toast(
      event.type === "completed"
        ? `JOB COMPLETE · ${m.title} · +${event.reward} coins · next job unlocked`
        : "JOB FAILED · Time expired. Retry from Missions.",
      6500,
    );
    chainCue(event.type === "completed" ? 880 : 220);
    state.mission = null;
    world.marker.visible = false;
    $("#mission-tracker").classList.add("hidden");
  }
  save();
}
function setExpeditionWaypoint() {
  const stop = expeditionStops[state.expeditionCheckpoint];
  world.marker.position.set(stop.x, 0.25, stop.z);
  $("#tracked-description").textContent =
    `${state.expeditionCheckpoint + 1} / ${expeditionStops.length} · Drive south to ${stop.name}.`;
}
function beginMission(id, resume = false) {
  if (
    world.frontier.pursuit.level ||
    world.advanced.defense.alert ||
    (isAirborneRide(state.vehicle) && world.car.position.y > 1)
  ) {
    toast("Land and lose pursuit before starting a journey.");
    return;
  }
  if (world.customMap) {
    toast(
      "Missions belong to the composite world. Return there from Map to begin.",
    );
    return;
  }
  const mission = MISSIONS.find((m) => m.id === id);
  if (!mission) return;
  if (state.mission?.chain) {
    failChain(state.chains, state.mission.id);
    state.mission = null;
  }
  const record =
    resume && state.missionResume?.id === id ? state.missionResume : null;
  start();
  if (state.region.id !== mission.region) travel(mission.region, false);
  closeModal();
  state.mission = mission;
  $("#tracked-title").textContent = mission.title;
  $("#tracked-description").textContent = mission.objective;
  const missionRegion = REGIONS.find((r) => r.id === mission.region);
  world.marker.position.set(
    missionRegion.x + mission.target.x,
    0.25,
    missionRegion.z + mission.target.z,
  );
  if (mission.expedition && !record) {
    state.expeditionCheckpoint = 0;
    world.car.position.set(4, 0, WORLD_BOUNDS.minZ + 40);
    world.player.visible = false;
    state.inCar = true;
    state.speed = 0;
    state.heading = Math.PI;
    world.car.rotation.y = state.heading;
    world.updateStreaming(world.car.position, true);
    setExpeditionWaypoint();
    positionCamera(true);
    updateVehicleHUD();
  }
  if (record) {
    const region = [...REGIONS].sort(
      (a, b) => Math.abs(a.z - record.z) - Math.abs(b.z - record.z),
    )[0];
    world.loadRegion(region);
    state.region = region;
    state.heading = record.heading;
    state.speed = 0;
    state.inCar = record.inCar;
    world.player.visible = !record.inCar;
    if (!world.collides(record.x, record.z, record.inCar ? 1.35 : 0.3)) {
      world.player.position.set(record.x, 0, record.z);
      if (record.inCar) world.car.position.copy(world.player.position);
      else if (
        record.carX !== null &&
        record.carZ !== null &&
        !world.collides(record.carX, record.carZ, 1.35)
      )
        world.car.position.set(record.carX, 0, record.carZ);
    } else {
      world.player.position.copy(world.car.position);
      toast("Saved location obstructed; resumed at the nearest town spawn.");
    }
    world.car.rotation.y = state.heading;
    world.player.rotation.y = state.heading;
    state.expeditionCheckpoint = record.checkpoint;
    if (mission.expedition) setExpeditionWaypoint();
    world.updateStreaming(
      (state.inCar ? world.car : world.player).position,
      true,
    );
    updateLocation();
    updateVehicleHUD();
    positionCamera(true);
  }
  state.missionResume = null;
  save();
  world.marker.visible = true;
  $("#mission-tracker").classList.remove("hidden");
  toast(
    mission.expedition
      ? "Grand tour started. Head south through every region."
      : "Journey started. Follow the golden waypoint.",
  );
}
function renderCredits() {
  $("#modal-content").innerHTML =
    title(
      "BUILT WITH CARE. CREDIT WHERE IT’S DUE.",
      "The detail is in the making.",
      "Self-hosted assets and ODbL city geometry. Full source and license notices are included.",
    ) +
    `<div class="credits-grid"><article><span class="eyebrow">ORIGINAL 0.9 CONTENT</span><h3>Frontier models</h3><p>Veer, jointed shopkeepers/medic, oak-like trees, ten fictional aircraft variants, boat, hospital, airport, patrol vehicles and five stun-prop families are original procedural content. Stylized PBR, not scans, real brands, all Indian rivers or real firearm simulations. 100 equipment entries = five silhouettes × 20 finishes.</p></article><article><span class="eyebrow">IMPORTED VEHICLE</span><h3>Car Concept</h3><p>© 2024 Darmstadt Graphics Group GmbH. Model and textures by Eric Chadwick. Creative Commons Attribution 4.0 International. Original source model by Unity Fan (CC0). Khronos and 3D Commerce marks belong to Khronos Group.</p><p>In-game changes: normalized size and orientation, animated wheel nodes, optional paint color, and performance-adjusted glass. No endorsement is implied.</p></article><article><span class="eyebrow">IMPORTED HUMAN</span><h3>HVGirl · Babylon.js Assets</h3><p>Skinned civilian character with separate idle, walking and walking-back clips. CC BY 4.0. Skeleton-safe clones, clothing variations and smooth animation crossfades. Running is retimed walking, not motion capture. This is a stylized low-poly character, not a realistic scan.</p></article><article><span class="eyebrow">LICENSED MALE RIG</span><h3>Arjun · Cesium Man</h3><p>Cesium Man © 2017 Cesium, CC BY 4.0. Original Cesium logo and its legal notice retained; no endorsement. A distinct textured skinned male game model, not a realistic human scan. One source locomotion clip is retimed or paused; suit colour is tinted at runtime.</p></article><article><span class="eyebrow">LICENSED VEGETATION</span><h3>Poly Haven · Pine Sapling Small</h3><p>Rico Cilliers and Rob Tuytel, CC0 1.0. Three PBR variants optimized to 31,845 triangles total, 512-pixel maps. Authored ornamental groves, not surveyed Indian tree locations. Nearby detail, instanced fallback trees, shared simulated gusts and a small constrained cloth scarf.</p></article><article><span class="eyebrow">PHOTOGRAPHIC MATERIALS</span><h3>ambientCG + Poly Haven</h3><p>18 photographic color, OpenGL normal and roughness maps, CC0. Venice Sunset HDRI by Greg Zaal / Poly Haven, CC0, used for reflections, not an Indian sky scan. Legacy coastal-cliff asset from Babylon.js Assets, CC BY 4.0, retained but hidden in the flat 0.9 corridor.</p></article></div><p class="map-caption">Real district geometry: © OpenStreetMap contributors, ODbL 1.0. Delhi via Delhi Atlas / Geofabrik (October 2026); other streets via the Anvaka archive (May 2020). Building shapes are footprint extrusions, not detailed scans. <a href="/cities/README.md" target="_blank" rel="noopener">City data sources and downloadable database</a>.</p><a class="primary-btn" href="/ASSET_CREDITS.md" target="_blank" rel="noopener">FULL SOURCES & LICENSES <i data-lucide="arrow-up-right"></i></a><p class="map-caption">Car: ${modelStatus.car.toUpperCase()} · Human: ${modelStatus.human.toUpperCase()} · Assets are self-hosted in /models/, /realism/ and /nature/. No external asset CDN or account is required.</p>`;
}
function completeMission() {
  const m = state.mission;
  if (!m) return;
  const firstCompletion = !state.completed.includes(m.id);
  if (firstCompletion) {
    state.completed.push(m.id);
    awardCoins(state.wallet, `mission-${m.id}`, Math.round(m.reward / 5));
  }
  if (state.mission?.chain)
    failChain(
      state.chains,
      state.mission.id,
      "Journey interrupted — retry from board",
    );
  state.mission = null;
  state.missionResume = null;
  save();
  world.marker.visible = false;
  $("#mission-tracker").classList.add("hidden");
  toast(
    `JOURNEY COMPLETE · ${m.title} · ${firstCompletion ? `+${m.reward} XP · +${Math.round(m.reward / 5)} coins` : "REPLAY COMPLETE · XP already earned"}`,
    6500,
  );
}
let audioContext, engineOsc, engineGain;
function setSound(enabled) {
  try {
    if (enabled && !audioContext) {
      audioContext = new AudioContext();
      engineOsc = audioContext.createOscillator();
      engineOsc.type = "sawtooth";
      const filter = audioContext.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 260;
      engineGain = audioContext.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(audioContext.destination);
      engineOsc.start();
    }
    if (enabled)
      audioContext
        .resume()
        .catch(() =>
          toast("Your browser has blocked audio. Try the sound button again."),
        );
    state.sound = enabled;
    $("#sound-btn").innerHTML =
      `<i data-lucide="${enabled ? "volume-2" : "volume-x"}"></i>`;
    $("#sound-btn").setAttribute(
      "aria-label",
      enabled ? "Mute sound" : "Enable sound",
    );
    refreshIcons();
  } catch {
    toast("Audio is not supported in this browser.");
    state.sound = false;
  }
}
function soundHorn() {
  if (!state.inCar) {
    toast("The horn is in your car.");
    return;
  }
  if (!state.sound || !audioContext) {
    toast("Enable sound with the speaker button to use the horn.");
    return;
  }
  const gain = audioContext.createGain(),
    now = audioContext.currentTime;
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.025, now + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
  gain.connect(audioContext.destination);
  [370, 465].forEach((frequency) => {
    const oscillator = audioContext.createOscillator();
    oscillator.type = "sawtooth";
    oscillator.frequency.value = frequency;
    oscillator.connect(gain);
    oscillator.start(now);
    oscillator.stop(now + 0.46);
    oscillator.onended = () => oscillator.disconnect();
  });
  setTimeout(() => gain.disconnect(), 600);
}
$("#start-btn").addEventListener("click", start);
$("#lobby-character").addEventListener("change", (e) => {
  state.profile.active = e.target.value;
  applyCharacter();
  save();
});
$("#lobby-shirt").addEventListener("input", (e) => {
  state.profile.wardrobes[state.profile.active].shirt = e.target.value;
  state.outfit = e.target.value;
  setHumanOutfit(world.player, state.outfit);
  setHumanOutfit(lobby.character, state.outfit);
  save();
});
$("#lobby-turn-left").addEventListener(
  "click",
  () => (lobby.angle -= Math.PI / 6),
);
$("#lobby-turn-right").addEventListener(
  "click",
  () => (lobby.angle += Math.PI / 6),
);
$("#lobby-pose-select").innerHTML = LOBBY_POSES.map(
  (p) => `<option value="${p.id}">${p.name}</option>`,
).join("");
function setLobbyPose(id) {
  if (!LOBBY_POSES.some((p) => p.id === id)) return;
  lobby.pose = id;
  $("#lobby-pose-select").value = id;
  $("#lobby-pose").setAttribute("aria-pressed", String(id !== "idle"));
}
$("#lobby-pose-select").addEventListener("change", (e) =>
  setLobbyPose(e.target.value),
);
$("#lobby-pose").addEventListener("click", () =>
  setLobbyPose(
    LOBBY_POSES[
      (LOBBY_POSES.findIndex((p) => p.id === lobby.pose) + 1) %
        LOBBY_POSES.length
    ].id,
  ),
);
$("#lobby-light").addEventListener("change", (e) =>
  lobby.setLighting(e.target.value),
);
$("#lobby-reset").addEventListener("click", () => {
  lobbyOrbit.reset();
  lobby.resetView();
  $("#lobby-zoom").setAttribute("aria-pressed", "false");
});
$("#lobby-landscape").addEventListener("click", enableLandscape);
lobbyOrbit = bindLobbyOrbit(
  $("#lobby-orbit-zone"),
  lobby,
  () => state.lobby && !state.modal && !document.hidden,
  matchMedia("(prefers-reduced-motion: reduce)").matches,
);
window.addEventListener("blur", () => lobbyOrbit.reset());
document.addEventListener("visibilitychange", () => lobbyOrbit.reset());
$("#lobby-zoom").addEventListener("click", (e) => {
  lobby.zoom = lobby.zoom === 1 ? 0.72 : 1;
  e.target.setAttribute("aria-pressed", String(lobby.zoom !== 1));
});
$("#lobby-graphics").addEventListener("change", (e) => {
  state.quality = e.target.value;
  world.setQuality(state.quality);
  save();
});
$("#lobby-graphics").value = state.quality;
$("#modal-close").addEventListener("click", closeModal);
$("#help-btn").addEventListener("click", () => openModal("controls"));
$("#sound-btn").addEventListener("click", () => setSound(!state.sound));
$("#modal-backdrop").addEventListener("click", (e) => {
  if (e.target === $("#modal-backdrop")) closeModal();
});
$("#cancel-mission").addEventListener("click", () => {
  if (state.mission?.chain)
    failChain(
      state.chains,
      state.mission.id,
      "Journey interrupted — retry from board",
    );
  state.mission = null;
  state.missionResume = null;
  save();
  world.marker.visible = false;
  $("#mission-tracker").classList.add("hidden");
  toast("Journey abandoned. The open road is still yours.");
});
document.addEventListener("click", (e) => {
  if (e.target.closest("#phone-button")) {
    openModal("phone");
    return;
  }
  if (e.target.closest("#landscape-button")) {
    enableLandscape();
    return;
  }
  if (
    e.target.closest("#mobile-performance") ||
    e.target.closest("#boost-button")
  ) {
    state.quality = "low";
    state.autoResolution = true;
    state.showStats = true;
    state.carDetail = "optimized";
    world.carDetail = "optimized";
    state.frameTarget = 60;
    world.targetFPS = 60;
    world.autoResolution = true;
    world.setQuality("low");
    if (
      world.vehicle === "safari" &&
      world.car.userData.imported &&
      world.car.userData.meshDetail !== "mobile"
    )
      world.setVehicle("safari");
    save();
    if (state.modal === "settings") renderSettings();
    else
      toast(
        "FPS Boost enabled: mobile car mesh, lightweight towns, shorter scenery range and adaptive load control.",
      );
    return;
  }
  if (e.target.closest("#clear-gps")) {
    state.phoneWaypoint = null;
    if (!state.mission) world.marker.visible = false;
    renderPhone();
    return;
  }
  if (e.target.closest("#manual-save")) {
    save();
    return;
  }
  if (e.target.closest("#manual-load")) {
    skipExitSave = true;
    location.reload();
    return;
  }
  if (e.target.closest("#reset-save")) {
    if (!$("#reset-confirm")?.checked) {
      $("#save-status").textContent = "Tick the confirmation before resetting.";
      return;
    }
    if (resetSave(saveAdapter)) {
      skipExitSave = true;
      location.reload();
    } else
      $("#save-status").textContent =
        "Storage is blocked; reset could not be saved.";
    return;
  }
  const guide = e.target.closest("[data-guide]");
  if (guide) {
    const shop = world.shops.find((s) => s.id === guide.dataset.guide);
    if (shop && !world.customMap) {
      state.phoneWaypoint = {
        id: shop.id,
        name: shop.name,
        x: shop.entranceX,
        z: shop.z,
      };
      closeModal();
      if (!state.mission) {
        world.marker.position.set(shop.entranceX, 0.25, shop.z);
        world.marker.visible = true;
      }
      toast(`GPS target: ${shop.name} · visit on foot, press E.`);
    }
    return;
  }
  const buy = e.target.closest("[data-buy]");
  if (buy) {
    buyItem(buy.dataset.buy);
    return;
  }

  if (e.target.closest("#clear-geo")) {
    travel(state.region.id, false);
    toast("Composite world restored.");
    return;
  }

  const cityButton = e.target.closest("[data-city]");
  if (cityButton) {
    if (state.modal !== "cities") openModal("cities");
    enterRealCity(cityButton.dataset.city);
    return;
  }
  const paint = e.target.closest("[data-paint]");
  if (paint) {
    state.paint = paint.dataset.paint;
    setCarPaint(world.car, state.paint);
    carThumbnail = null;
    save();
    renderGarage();
    refreshIcons();
  }
  const service = e.target.closest("[data-service]");
  if (service) {
    visitService(service.dataset.service);
    return;
  }
  const equipmentPage = e.target.closest("[data-equipment-page]");
  if (equipmentPage) {
    state.equipmentPage = Number(equipmentPage.dataset.equipmentPage);
    renderEquipment();
    return;
  }
  const equip = e.target.closest("[data-equip]");
  if (equip && state.wallet.owned.includes(equip.dataset.equip)) {
    state.equipment = equip.dataset.equip;
    applyCharacter();
    save();
    renderEquipment();
    return;
  }
  const view = e.target.closest("[data-view]");
  if (view) openModal(view.dataset.view);
  const dest = e.target.closest("[data-travel]");
  if (dest) travel(dest.dataset.travel);
  const chainButton = e.target.closest("[data-chain]");
  if (chainButton) {
    beginChain(chainButton.dataset.chain);
    return;
  }
  const mission = e.target.closest("[data-mission]");
  if (mission)
    beginMission(mission.dataset.mission, mission.dataset.resume === "true");
  const vehicle = e.target.closest("[data-vehicle]");
  if (vehicle) {
    if (world.car.position.y > 1) {
      toast("Land before changing vehicles.");
      return;
    }
    if (
      ["bike", "helicopter"].includes(vehicle.dataset.vehicle) &&
      !state.wallet.owned.includes(vehicle.dataset.vehicle)
    ) {
      toast("Find the matching bike / aviation shop in your phone.");
      openModal("phone");
      return;
    }
    if (
      (isAirborneRide(vehicle.dataset.vehicle) ||
        vehicle.dataset.vehicle === "boat") &&
      world.customMap
    ) {
      toast("Flight is available in the composite world only.");
      return;
    }
    const selected = vehicle.dataset.vehicle,
      p = (state.inCar ? world.car : world.player).position;
    if (
      isAircraft(selected) &&
      (world.customMap || Math.hypot(p.x - AIRPORT.x, p.z - AIRPORT.z) > 1600)
    ) {
      toast("Visit the airport from Phone before boarding an aircraft.");
      return;
    }
    if (
      selected === "boat" &&
      (world.customMap || Math.hypot(p.x - 600, p.z - 4200) > 180)
    ) {
      toast("Visit River Boat Club from Phone before launching a boat.");
      return;
    }
    if (
      state.vehicle === "boat" &&
      !isAircraft(selected) &&
      selected !== "boat" &&
      world.surfaceAt(p.x, p.z) === "water"
    ) {
      toast("Exit at the dock before switching rides.");
      return;
    }
    state.vehicle = vehicle.dataset.vehicle;
    state.speed = 0;
    world.setVehicle(state.vehicle);
    setCarPaint(world.car, state.paint);
    if (!state.inCar) {
      state.inCar = true;
      world.player.visible = false;
      world.car.position.copy(world.player.position);
    }
    if (isAircraft(state.vehicle)) {
      world.car.position.set(AIRPORT.x, 0, AIRPORT.z + 1000);
      state.heading = 0;
      world.car.rotation.y = 0;
    }
    if (state.vehicle === "boat") {
      world.car.position.set(650, 0, 4200);
      state.heading = 0;
      world.car.rotation.y = 0;
    }
    positionCamera(true);
    save();
    updateVehicleHUD();
    renderGarage();
    refreshIcons();
    toast(
      `The ${VEHICLES.find((v) => v.id === state.vehicle).name} is ready for you.`,
    );
  }
  if (e.target.closest("#reset-position")) {
    travel(state.region.id, false);
    toast("A fresh start. Back on the boulevard.");
  }
});
document.addEventListener("change", async (e) => {
  if (e.target.id === "phone-scale") {
    state.mapLocal = e.target.value === "local";
    drawPhoneMap();
  }
  if (e.target.id === "frame-target") {
    state.frameTarget = Number(e.target.value);
    world.targetFPS = state.frameTarget;
    world.frameBudget.reset();
    save();
  }
  if (e.target.id === "car-detail") {
    const detail = e.target.value;
    try {
      if (await loadCarDetail(detail)) {
        state.carDetail = detail;
        world.carDetail = detail;
        if (state.vehicle === "safari") {
          world.setVehicle("safari");
          setCarPaint(world.car, state.paint);
          carThumbnail = null;
        }
        save();
        toast(
          `${detail === "original" ? "Original" : "Optimized"} car geometry ready.`,
        );
      }
    } catch (error) {
      toast("Car detail download failed. The current model is unchanged.");
      if (e.target.isConnected) e.target.value = state.carDetail;
    }
  }

  if (e.target.id === "adaptive-resolution") {
    state.autoResolution = e.target.checked;
    world.autoResolution = state.autoResolution;
    world.frameBudget.reset();
    save();
  }
  if (e.target.id === "performance-stats") {
    state.showStats = e.target.checked;
    $("#performance-panel").classList.toggle("hidden", !state.showStats);
    $("#boost-button").textContent = world.boostLevel
      ? `AUTO BOOST ${world.boostLevel}`
      : "BOOST FPS";
    $("#boost-button").setAttribute(
      "aria-pressed",
      String(world.quality === "low"),
    );
    save();
  }
  if (e.target.id === "facade-detail") {
    state.facadeDetail = e.target.checked;
    world.facadeDetail = state.facadeDetail;
    if (world.cityWindows)
      world.cityWindows.visible = state.facadeDetail && world.quality !== "low";
    save();
  }
  if (e.target.id === "character-select") {
    if (CHARACTERS.some((c) => c.id === e.target.value)) {
      state.profile.active = e.target.value;
      applyCharacter();
      save();
      renderSettings();
    }
  }
  if (["trouser-color", "scarf-color"].includes(e.target.id)) {
    state.profile.wardrobes[state.profile.active][
      e.target.id === "trouser-color" ? "trousers" : "scarf"
    ] = e.target.value;
    applyCharacter();
    save();
  }
  if (e.target.id === "outfit-color") {
    state.outfit = e.target.value;
    state.profile.wardrobes[state.profile.active].shirt = state.outfit;
    applyCharacter();
    save();
  }

  if (e.target.id === "geo-file") {
    if (world.frontier.pursuit.level || world.car.position.y > 1) {
      toast("Land and lose pursuit before importing another map.");
      e.target.value = "";
      return;
    }
    const feedback = $("#geo-feedback");
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > GEO_LIMITS.bytes)
        throw Error("Choose a file smaller than 5 MB.");
      const data = parseGeoJSON(
        await file.text(),
        file.name.replace(/\.(geojson|json)$/i, ""),
      );
      cancelCityLoad();
      await modelsReady;
      if (state.mission) {
        save();
        state.missionResume = validateMissionSave(
          storage.get("india-open-roads", {}).missionSave,
          MISSIONS,
          expeditionStops.length,
        );
      }
      if (isAirborneRide(state.vehicle) || state.vehicle === "boat") {
        state.vehicle = "safari";
        world.setVehicle("safari");
      }
      world.importGeoData(data);
      world.expansion.group.visible = false;
      if (state.mission?.chain)
        failChain(
          state.chains,
          state.mission.id,
          "Journey interrupted — retry from board",
        );
      state.mission = null;
      save();
      $("#mission-tracker").classList.add("hidden");
      state.speed = 0;
      state.heading = data.spawn.heading;
      state.inCar = true;
      world.player.visible = false;
      state.driving.throttle = state.driving.steering = 0;
      state.keys.clear();
      touch?.reset();
      updateLocation();
      positionCamera(true);
      feedback.textContent = `Loaded ${data.roads.length} roads and ${data.buildings.length} buildings. Close Settings to explore.`;
    } catch (error) {
      feedback.textContent = error.message;
    }
    return;
  }

  if (e.target.id === "weather") {
    state.weather = e.target.value;
    world.setWeather(state.weather);
    save();
  }
  if (e.target.id === "quality") {
    state.quality = e.target.value;
    world.setQuality(state.quality);
    save();
  }
  if (e.target.id === "time") {
    state.time = e.target.value;
    world.setTime(state.time);
    updateLocation();
    save();
  }
  if (e.target.id === "traffic") {
    state.traffic = e.target.checked;
    world.trafficEnabled = state.traffic;
  }
  if (["wind", "vegetation", "cloth"].includes(e.target.id)) {
    const id = e.target.id;
    state[id] = e.target.checked;
    world.nature.windEnabled = state.wind;
    world.nature.enabled = state.vegetation;
    world.nature.clothEnabled = state.cloth;
    world.nature.refresh = 1;
    save();
  }
  if (e.target.id === "audio") setSound(e.target.checked);
  if (e.target.id === "sensitivity") {
    state.sensitivity = Number(e.target.value);
    save();
  }
});
function togglePause() {
  if (state.mission) save();
  state.paused = !state.paused;
  state.driving.throttle = state.driving.steering = 0;
  state.keys.clear();
  touch?.reset();
  $("#pause-badge").classList.toggle("hidden", !state.paused);
}
$("#resume-btn").addEventListener("click", () => {
  if (state.paused) togglePause();
});
$("#touch-pause").addEventListener("click", () => {
  if (state.started && !state.modal) togglePause();
});
const drivingKeys = [
  "q",
  "z",
  "w",
  "a",
  "s",
  "d",
  "arrowup",
  "arrowdown",
  "arrowleft",
  "arrowright",
  " ",
  "shift",
];
window.addEventListener("keydown", (e) => {
  const key = e.key.toLowerCase();
  if (["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName)) return;
  if (state.modal) {
    if (key === "escape") {
      e.preventDefault();
      closeModal();
    } else if (key === "tab") {
      const focusable = [
        ...$("#modal").querySelectorAll(
          'button, select, input, a[href], [tabindex="0"]',
        ),
      ].filter((x) => !x.disabled);
      const first = focusable[0],
        last = focusable.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    return;
  }
  if (state.lobby) {
    if (key === "escape" && state.started) start();
    return;
  }
  if (drivingKeys.includes(key)) {
    e.preventDefault();
    if (!state.started || state.lobby) start();
    state.keys.add(key);
  }
  if (e.repeat) return;
  if (key === "f") {
    e.preventDefault();
    enterExit();
  }
  if (key === "p") openModal("phone");
  if (key === "e") interact();
  if (key === "k") attack();
  if (key === "b") soundHorn();
  if (key === "m") openModal("map");
  if (key === "j") openModal("missions");
  if (key === "?" || key === "h") openModal("controls");
  if (key === "c") {
    state.camera = (state.camera + 1) % 3;
    state.orbit = 0;
    toast(
      ["Chase camera", "Wide-angle camera", "Hood camera"][state.camera],
      1500,
    );
  }
  if (key === "escape") togglePause();
  if (key === "r") {
    if (world.customMap) {
      const spawn = world.customMap.spawn;
      world.car.position.set(spawn.x, 0, spawn.z);
      world.player.position.copy(world.car.position);
      state.heading = spawn.heading;
      world.car.rotation.y = state.heading;
      state.speed = 0;
      positionCamera(true);
    } else travel(state.region.id, false);
    toast("Back at the spawn point.");
  }
});
window.addEventListener("keyup", (e) => state.keys.delete(e.key.toLowerCase()));
window.addEventListener("blur", () => {
  state.driving.throttle = state.driving.steering = 0;
  state.keys.clear();
  touch?.reset();
  if (state.started && !state.modal && !state.paused) togglePause();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (state.started) save();
    state.driving.throttle = state.driving.steering = 0;
    state.keys.clear();
    touch?.reset();
  }
});
$("#modal-content").addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && e.target.matches(".map-city")) {
    e.preventDefault();
    travel(e.target.dataset.travel);
  }
});
touch = bindTouch({
  stick: $("#touch-stick"),
  knob: $("#touch-knob"),
  canvas: $("#game-canvas"),
  buttons: $$("[data-key]"),
  allowed: () =>
    state.started &&
    !state.lobby &&
    !state.modal &&
    !state.paused &&
    !document.hidden,
  onLook: (dx, dy) => {
    state.orbit -= dx * 0.005 * state.sensitivity;
    state.elevation = THREE.MathUtils.clamp(
      state.elevation + dy * 0.045 * state.sensitivity,
      2,
      22,
    );
  },
  onAction: (key) => {
    if (key === "attack") attack();
    if (key === "interact") interact();
    if (key === "f") enterExit();
    if (key === "camera") state.camera = (state.camera + 1) % 3;
  },
});
new ResizeObserver(() => world.resize()).observe($("#world"));

const targetCamera = new THREE.Vector3(),
  targetLook = new THREE.Vector3(),
  lookPoint = new THREE.Vector3(-1, 3, 25);
function positionCamera(immediate = false, dt = 0.016) {
  const p = state.inCar ? world.car.position : world.player.position;
  const angle = state.heading + state.orbit;
  if (!state.started) {
    const portrait = world.camera.aspect < 1;
    targetCamera.set(
      p.x - (portrait ? 3 : 6),
      portrait ? 5 : 4.2,
      p.z + (portrait ? 16 : 11),
    );
    targetLook.set(p.x + (portrait ? 0 : 2), 1.3, p.z - (portrait ? 12 : 20));
  } else if (state.camera === 2 && state.inCar) {
    targetCamera.set(
      p.x - Math.sin(state.heading) * 1.3,
      state.vehicle === "safari" ? 1.2 : 2.1,
      p.z - Math.cos(state.heading) * 1.3,
    );
    targetLook.set(p.x - Math.sin(angle) * 30, 2, p.z - Math.cos(angle) * 30);
  } else {
    const distance =
      state.inCar && isAircraft(state.vehicle)
        ? state.camera === 1
          ? 40
          : 24
        : state.inCar
          ? state.camera === 1
            ? 24
            : 13
          : state.camera === 1
            ? 13
            : 6;
    targetCamera.set(
      p.x + Math.sin(angle) * distance,
      state.inCar ? state.elevation : state.elevation * 0.65,
      p.z + Math.cos(angle) * distance,
    );
    targetLook.set(
      p.x - Math.sin(state.heading) * 7,
      state.inCar ? 1.3 : 1.3,
      p.z - Math.cos(state.heading) * 7,
    );
  }
  targetCamera.y += p.y;
  targetLook.y += p.y;
  // Prevent the chase camera from sitting inside a building at sharp street corners.
  if (
    state.started &&
    state.camera !== 2 &&
    !(state.inCar && isAirborneRide(state.vehicle) && p.y > 10) &&
    world.collides(targetCamera.x, targetCamera.z, 0.2)
  ) {
    for (
      let step = 0;
      step < 8 && world.collides(targetCamera.x, targetCamera.z, 0.2);
      step++
    )
      targetCamera.lerp(p, 0.3);
    targetCamera.y = Math.max(targetCamera.y, 6);
    // A close camera must look at the player, not seven metres beyond them;
    // otherwise the elevated view clips the entire vehicle below the frame.
    targetLook.set(p.x, 1.3, p.z);
  }
  if (immediate) {
    world.camera.position.copy(targetCamera);
    lookPoint.copy(targetLook);
  } else {
    const blend = 1 - Math.exp(-dt * 5.5);
    world.camera.position.lerp(targetCamera, blend);
    lookPoint.lerp(targetLook, blend);
  }
  world.camera.lookAt(lookPoint);
}
const minimap = $("#minimap"),
  mctx = minimap.getContext("2d");
function drawMinimap() {
  const c = mctx,
    p = state.inCar ? world.car.position : world.player.position,
    scale = 0.85;
  c.clearRect(0, 0, 200, 200);
  c.fillStyle = "#293d2b";
  c.fillRect(0, 0, 200, 200);
  c.save();
  c.translate(100, 100);
  c.rotate(-state.heading);
  const line = (x1, z1, x2, z2, width, color) => {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo((x1 - p.x) * scale, (z1 - p.z) * scale);
    c.lineTo((x2 - p.x) * scale, (z2 - p.z) * scale);
    c.stroke();
  };
  if (world.customMap) {
    c.fillStyle = "#94866e";
    for (const b of world.customMap.buildings) {
      c.beginPath();
      for (const ring of b.rings) {
        ring.forEach((v, i) =>
          i
            ? c.lineTo((v.x - p.x) * scale, (v.z - p.z) * scale)
            : c.moveTo((v.x - p.x) * scale, (v.z - p.z) * scale),
        );
        c.closePath();
      }
      c.fill("evenodd");
    }
    for (const r of world.customMap.roads)
      for (let i = 1; i < r.points.length; i++)
        line(
          r.points[i - 1].x,
          r.points[i - 1].z,
          r.points[i].x,
          r.points[i].z,
          r.width * scale,
          "#c0b28b",
        );
  } else {
    line(0, WORLD_BOUNDS.minZ, 0, WORLD_BOUNDS.maxZ, 14, "#7a886b");
    line(-720, WORLD_BOUNDS.minZ, -720, WORLD_BOUNDS.maxZ, 12, "#7a886b");
    line(0, WORLD_BOUNDS.minZ, 0, WORLD_BOUNDS.maxZ, 1, "#e2ca8f");
    for (const region of REGIONS) {
      if (Math.abs(region.z - p.z) > 350) continue;
      line(-1500, region.z, 1500, region.z, 12, "#7a886b");
      for (const r of [-144, -72, 72, 144]) {
        line(r, region.z - 200, r, region.z + 200, 9, "#7a886b");
        line(-200, region.z + r, 200, region.z + r, 9, "#7a886b");
      }
    }
  }
  if (state.mission) {
    const mx = (world.marker.position.x - p.x) * scale,
      mz = (world.marker.position.z - p.z) * scale;
    c.strokeStyle = "#edb66e";
    c.lineWidth = 2;
    c.setLineDash([4, 5]);
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(mx, mz);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "#edb66e";
    c.beginPath();
    c.arc(mx, mz, 5, 0, Math.PI * 2);
    c.fill();
  }
  if (!world.customMap) {
    for (const a of world.frontier.police) {
      if (!a.active) continue;
      const x = (a.mesh.position.x - p.x) * scale,
        z = (a.mesh.position.z - p.z) * scale;
      c.fillStyle = "#ff9e87";
      c.fillRect(x - 4, z - 4, 8, 8);
    }
    const b = world.frontier.blockLocation;
    if (b && world.frontier.roadblock.visible) {
      c.strokeStyle = "#ffd08b";
      c.lineWidth = 3;
      c.strokeRect((b.x - p.x) * scale - 5, (b.z - p.z) * scale - 5, 10, 10);
    }
    for (const a of world.livingTraffic.core.active) {
      c.fillStyle = "#c4d8b8";
      c.fillRect((a.x - p.x) * scale - 2, (a.z - p.z) * scale - 2, 4, 4);
    }
  }
  c.restore();
  c.fillStyle = "#edbd7d";
  c.shadowColor = "#eac07f";
  c.shadowBlur = 8;
  c.beginPath();
  c.moveTo(100, 89);
  c.lineTo(106, 106);
  c.lineTo(100, 103);
  c.lineTo(94, 106);
  c.closePath();
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = "#b9c29c30";
  c.lineWidth = 1;
  c.beginPath();
  c.arc(100, 100, 85, 0, Math.PI * 2);
  c.stroke();
}
const clock = new THREE.Clock();
let elapsed = 0,
  lastHud = 0,
  lastMini = 0,
  lastSave = 0,
  lastRender = 0;
function animate() {
  requestAnimationFrame(animate);
  const frameSeconds = clock.getDelta();
  const dt = Math.min(frameSeconds, 0.1);
  const wallTime = performance.now() / 1000;
  elapsed += dt;
  const active =
    state.started &&
    !state.lobby &&
    !state.paused &&
    !state.modal &&
    !document.hidden;
  const k = state.keys;
  world.updateFrameBudget(frameSeconds, active);
  if (active) {
    const inputX = THREE.MathUtils.clamp(
      Number(k.has("d") || k.has("arrowright")) -
        Number(k.has("a") || k.has("arrowleft")) +
        touch.state.x,
      -1,
      1,
    );
    const inputZ = THREE.MathUtils.clamp(
      Number(k.has("s") || k.has("arrowdown")) -
        Number(k.has("w") || k.has("arrowup")) +
        touch.state.z,
      -1,
      1,
    );
    const driving = stepDriving(state.driving, -inputZ, -inputX, dt);
    const forward = Math.max(0, driving.throttle),
      back = Math.max(0, -driving.throttle),
      left = Math.max(0, driving.steering),
      right = Math.max(0, -driving.steering);
    const p = state.inCar ? world.car.position : world.player.position;
    let nx = p.x,
      nz = p.z;
    if (state.inCar) {
      state.locomotion.vx = state.locomotion.vz = 0;
      state.locomotion.stamina = Math.min(
        1,
        state.locomotion.stamina + dt * 0.14,
      );
      const v = VEHICLES.find((v) => v.id === state.vehicle);
      if (forward) state.speed += v.acceleration * forward * dt;
      else if (back) state.speed -= (state.speed > 0 ? 22 : 7) * back * dt;
      else state.speed *= Math.exp(-dt * 0.65);
      if (
        (k.has(" ") || touch.has(" ")) &&
        !(isAircraft(state.vehicle) && p.y > 1)
      )
        state.speed *= Math.exp(-dt * 5);
      state.speed = THREE.MathUtils.clamp(state.speed, -9, v.maxSpeed);
      if (Math.abs(state.speed) < 0.04) state.speed = 0;
      if (left || right)
        state.heading +=
          ((left - right) *
            v.handling *
            dt *
            (isAirborneRide(state.vehicle)
              ? 1
              : THREE.MathUtils.clamp(Math.abs(state.speed) / 7, 0, 1)) *
            (isAirborneRide(state.vehicle) ? 1 : Math.sign(state.speed))) /
          (1 + Math.abs(state.speed) * 0.035);
      const surface = world.surfaceAt(p.x, p.z);
      if (
        surface === "offroad" &&
        !isAirborneRide(state.vehicle) &&
        state.vehicle !== "boat"
      )
        state.speed *= Math.exp(-dt * 0.65);
      if (
        state.weather === "rain" &&
        (left || right) &&
        !isAirborneRide(state.vehicle)
      )
        state.speed *= Math.exp(-dt * 0.12);
      nx -= Math.sin(state.heading) * state.speed * dt;
      nz -= Math.cos(state.heading) * state.speed * dt;
      world.car.rotation.y = state.heading;
      world.car.rotation.z = damp(
        world.car.rotation.z,
        -driving.steering * Math.min(0.025, Math.abs(state.speed) * 0.0012),
        8,
        dt,
      );
      world.car.userData.wheels.forEach(
        (w) => (w.rotation.x -= state.speed * dt * 2),
      );
    } else {
      const locomotion = stepLocomotion(
        state.locomotion,
        {
          x: inputX,
          z: inputZ,
          angle: state.heading + state.orbit,
          sprint: k.has("shift") || touch.has("shift"),
        },
        dt,
      );
      nx += locomotion.vx * dt;
      nz += locomotion.vz * dt;
      if (Math.hypot(locomotion.vx, locomotion.vz) > 0.08)
        world.player.rotation.y = turnToward(
          world.player.rotation.y,
          Math.atan2(-locomotion.vx, -locomotion.vz),
          12,
          dt,
        );
      state.speed = Math.hypot(locomotion.vx, locomotion.vz);
      const ud = world.player.userData;
      ud.legs.forEach(
        (leg, i) =>
          (leg.rotation.x =
            Math.sin(elapsed * (locomotion.sprinting ? 11 : 7) + i * Math.PI) *
            Math.min(1, state.speed) *
            0.5),
      );
      ud.arms.forEach(
        (arm, i) =>
          (arm.rotation.x =
            Math.sin(elapsed * (locomotion.sprinting ? 11 : 7) + i * Math.PI) *
            Math.min(1, state.speed) *
            -0.45),
      );
    }
    const radius = state.inCar ? 1.35 : 0.3;
    const beforeX = p.x,
      beforeZ = p.z;
    // Resolve each axis separately so walking naturally slides along facades.
    if (state.inCar && isAirborneRide(state.vehicle)) {
      const up = Number(k.has("q") || k.has("shift") || touch.has("shift")),
        down = Number(k.has("z") || k.has(" ") || touch.has(" "));
      const floor = world.obstacleHeight(p.x, p.z),
        flight = flightStep(
          p.y,
          state.speed,
          up - down,
          dt,
          floor,
          isAircraft(state.vehicle),
        );
      if (!flight.blocked) p.y = flight.altitude;
      else if (flight.altitude < p.y) {
        state.health = Math.max(0, state.health - dt * 8);
        state.speed *= Math.exp(-dt);
      }
      if (
        nx > WORLD_BOUNDS.minX + 10 &&
        nx < WORLD_BOUNDS.maxX - 10 &&
        nz > WORLD_BOUNDS.minZ + 10 &&
        nz < WORLD_BOUNDS.maxZ - 10 &&
        p.y >=
          world.obstacleHeight(nx, nz) +
            (world.obstacleHeight(nx, nz) > 0 ? 3 : 0)
      ) {
        state.distance += Math.hypot(nx - p.x, nz - p.z);
        p.x = nx;
        p.z = nz;
      } else state.speed *= Math.exp(-dt * 5);
      if (isAircraft(state.vehicle))
        world.car.rotation.z = damp(
          world.car.rotation.z,
          -driving.steering * (p.y > 3 ? 0.22 : 0.02),
          5,
          dt,
        );
    } else if (state.inCar && state.vehicle === "boat") {
      const result = sweepMove(
        p.x,
        p.z,
        nx,
        nz,
        1.4,
        (x, z, r) => !navigableWater(x, z, r),
      );
      state.distance += Math.hypot(result.x - p.x, result.z - p.z);
      p.x = result.x;
      p.z = result.z;
      p.y = Math.sin(elapsed * 2) * 0.05;
      if (result.blocked) state.speed *= Math.exp(-dt * 8);
    } else if (state.inCar) {
      const result = sweepMove(p.x, p.z, nx, nz, radius, (x, z, r) =>
        world.collides(x, z, r),
      );
      state.distance += Math.hypot(result.x - p.x, result.z - p.z);
      p.x = result.x;
      p.z = result.z;
      if (result.blocked) {
        state.speed *= -0.18;
        state.driving.throttle = 0;
      }
    } else if (!world.collides(nx, nz, radius)) {
      p.x = nx;
      p.z = nz;
    } else {
      if (!world.collides(nx, p.z, radius)) p.x = nx;
      if (!world.collides(p.x, nz, radius)) p.z = nz;
    }
    if (!state.inCar) {
      const moved = Math.hypot(p.x - beforeX, p.z - beforeZ);
      state.distance += moved;
      state.speed = moved / Math.max(0.001, dt);
      if (moved < 0.0001) {
        state.locomotion.vx = state.locomotion.vz = 0;
        state.locomotion.sprinting = false;
      }
    }
    // Cars are physical obstacles, not ghosts. Pedestrians stop nearby but cannot be injured.
    if (state.inCar && state.traffic && !world.customMap && p.y < 3) {
      for (const car of world.traffic) {
        if (
          car.mesh.visible &&
          car.mesh.position.distanceTo(world.car.position) < 3.1
        ) {
          if (Math.abs(state.speed) > 2)
            world.frontier.report("collision", elapsed);
          p.x -= -Math.sin(state.heading) * state.speed * dt;
          p.z -= -Math.cos(state.heading) * state.speed * dt;
          state.speed *= -0.2;
        }
      }
    }
    if (state.mission) {
      const distance = p.distanceTo(world.marker.position);
      $("#mission-distance").textContent =
        distance >= 1000
          ? `${(distance / 1000).toFixed(1)} km`
          : `${Math.round(distance)} m`;
      if (
        !state.mission.chain &&
        reachedWaypoint(
          beforeX,
          beforeZ,
          p.x,
          p.z,
          world.marker.position,
          state.mission.expedition ? 20 : 8,
        ) &&
        (!state.mission.onFoot || !state.inCar) &&
        (!state.mission.flight ||
          (state.inCar && state.vehicle === "helicopter" && p.y >= 25))
      ) {
        if (
          state.mission.expedition &&
          state.expeditionCheckpoint < expeditionStops.length - 1
        ) {
          state.expeditionCheckpoint++;
          setExpeditionWaypoint();
          save();
          toast(
            `Checkpoint reached · Next: ${expeditionStops[state.expeditionCheckpoint].name}`,
          );
        } else completeMission();
      }
    }
    updateChain(dt, p);
    updateSandbox(dt, elapsed, p);
    // District streaming never changes the player's coordinates, heading, or speed.
    const previousRegion = state.region.id;
    world.animate(
      dt,
      elapsed,
      p,
      state.inCar
        ? "idle"
        : state.speed > 4
          ? "run"
          : state.speed > 0
            ? "walk"
            : "idle",
      state.speed,
    );
    if (world.region.id !== previousRegion) {
      state.region = world.region;
      stampVisit(state.region.id);
      updateLocation();
      toast(`Now entering ${state.region.name} · the road continues.`);
    }
  }
  if (!state.started && !state.lobby && !state.modal) {
    world.animate(dt, elapsed, world.car.position);
    world.expansion.update(
      dt,
      elapsed,
      world.car.position,
      state.wallet,
      world.quality,
      !!world.customMap,
      (x, z, r) => world.collides(x, z, r),
      (x, z) => world.surfaceAt(x, z),
      world.nature.uniforms.natureWind.value,
    );
  }
  if (!state.paused && !state.lobby) positionCamera(false, dt);
  if (engineGain) {
    engineGain.gain.setTargetAtTime(
      state.sound && active && state.inCar ? 0.025 : 0,
      audioContext.currentTime,
      0.15,
    );
    engineOsc.frequency.setTargetAtTime(
      32 + Math.abs(state.speed) * 3.5,
      audioContext.currentTime,
      0.1,
    );
  }
  if (active && elapsed - lastSave > (state.mission ? 5 : 15)) {
    lastSave = elapsed;
    save();
  }
  if (!state.lobby && elapsed - lastHud > 0.1) {
    $("#boost-button").textContent = world.boostLevel
      ? `AUTO BOOST ${world.boostLevel}`
      : "BOOST FPS";
    $("#boost-button").setAttribute(
      "aria-pressed",
      String(world.quality === "low"),
    );
    $("#performance-panel").classList.toggle("hidden", !state.showStats);
    if (state.showStats)
      $("#performance-panel").textContent =
        world.metrics.samples < 10
          ? "Sampling performance…"
          : `${world.metrics.renderFPS || 0} FPS · p95 ${(world.metrics.p95Ms || 0).toFixed(0)}ms · ${world.metrics.drawCalls} calls · ${Math.round(world.metrics.triangles / 1000)}k tris · ${Math.round(world.metrics.scale * 100)}% · ${world.quality.toUpperCase()}${world.boostLevel ? " AUTO BOOST " + world.boostLevel : ""}`;
    $("#stamina-hud").classList.toggle("hidden", state.inCar || !state.started);
    $("#stamina-bar").style.width =
      `${Math.round(state.locomotion.stamina * 100)}%`;
    $("#stamina-hud strong").textContent = state.locomotion.sprinting
      ? "SPRINTING"
      : state.locomotion.recovery > 0
        ? "CATCH YOUR BREATH"
        : "SHIFT / RUN";

    $("#character-card").classList.toggle(
      "hidden",
      !state.started || !!state.mission || !!world.customMap,
    );
    const actorPosition = (state.inCar ? world.car : world.player).position;
    let resident = null,
      residentDistance = 7;
    if (!state.inCar && !world.customMap)
      for (const pedestrian of world.pedestrians) {
        const distance = pedestrian.mesh.position.distanceTo(actorPosition);
        if (pedestrian.mesh.visible && distance < residentDistance) {
          resident = pedestrian.mesh.userData.identity;
          residentDistance = distance;
        }
      }
    $("#nearby-resident").textContent = resident
      ? `Nearby · ${resident.name} · ${resident.role}`
      : "";
    $("#coin-count").textContent = state.wallet.coins.toLocaleString();
    $("#health-count").textContent = Math.ceil(state.health);
    $("#health-fill").style.width = `${(state.health / MAX_HEALTH) * 100}%`;
    $("#health-meter").setAttribute(
      "aria-valuenow",
      String(Math.ceil(state.health)),
    );
    $("#health-meter").classList.toggle("critical", state.health < 50);
    $("#restricted-alert").classList.toggle(
      "hidden",
      !world.advanced.inside || !!world.customMap,
    );
    $("#restricted-alert").textContent = world.advanced.defense.alert
      ? "RESTRICTED BASE · GUARDS FIRING · LEAVE THE PERIMETER"
      : "RESTRICTED BASE · LEAVE NOW · 2 SECOND WARNING";
    $("#wanted-count").textContent = world.frontier.pursuit.level
      ? `HEAT ${world.frontier.pursuit.level}/5 ${"★".repeat(world.frontier.pursuit.level)} · ${world.frontier.pursuit.seen ? "IN SIGHT" : `${Math.ceil(world.frontier.pursuit.timer)}s TO COOL`}`
      : "HEAT 0/5 · CLEAR";
    $("#pursuit-warning").textContent = world.frontier.pursuit.level
      ? `PURSUIT · ${world.frontier.pursuit.seen ? "BREAK LINE OF SIGHT" : "SEARCHING — KEEP CLEAR"}${world.frontier.pursuit.level >= 3 ? " · ROADBLOCKS AHEAD" : ""}`
      : "";
    $("#pursuit-warning").classList.toggle(
      "hidden",
      !world.frontier.pursuit.level || !!world.customMap,
    );
    $("#wanted-count").setAttribute(
      "aria-label",
      `Police heat ${world.frontier.pursuit.level} of 5`,
    );
    $("#flight-altitude").textContent =
      state.inCar && isAirborneRide(state.vehicle)
        ? `${Math.round(world.car.position.y)}m · Q / RUN up · Z / BRAKE down`
        : "";
    lastHud = elapsed;
    const pos = state.inCar ? world.car.position : world.player.position;
    const km = routeKilometres(pos.z);
    if (world.customMap) {
      const coords = unproject(world.customMap, pos.x, pos.z);
      const road = nearestGeoRoad(world.customMap, pos.x, pos.z);
      $("#city-road-name").textContent =
        road && road.distance < 30 ? road.name : "Outside mapped streets";
      $(".scene-side>span").textContent =
        `${coords.lat.toFixed(5)}° N · ${coords.lon.toFixed(5)}° E`;
    }

    $("#route-km").textContent = km.toFixed(2);
    $("#route-progress").style.width = `${(km / 50) * 100}%`;
    $("#road-surface").textContent =
      state.vehicle === "boat"
        ? riverAt(pos.z).toUpperCase()
        : world.surfaceAt(pos.x, pos.z) === "road"
          ? "TARMAC"
          : "OFF-ROAD";
    const speed = state.inCar
      ? Math.round(Math.abs(state.speed) * 3.6)
      : Math.round(state.speed * 3.6);
    $("#speed").textContent = String(speed).padStart(2, "0");
    $("#gear").textContent = state.inCar
      ? state.speed < -0.1
        ? "R"
        : Math.abs(state.speed) < 0.1
          ? "N"
          : Math.min(5, 1 + Math.floor(speed / 27))
      : "W";
    $("#speed-bar").style.width =
      `${Math.max(2, Math.min(100, speed / (VEHICLES.find((v) => v.id === state.vehicle).speed / 100)))}%`;
    $("#fuel").textContent = Math.max(
      30,
      98 - Math.floor(state.distance / 3000),
    );
    if (!state.inCar) updateVehicleHUD();
  }
  if (
    !document.hidden &&
    !state.lobby &&
    (!state.modal || state.modal === "phone") &&
    elapsed - lastMini > (state.quality === "low" ? 0.15 : 0.1)
  ) {
    lastMini = elapsed;
    drawMinimap();
    if (state.modal === "phone") drawPhoneMap();
  }
  if (
    !state.modal &&
    !state.paused &&
    !document.hidden &&
    (state.lobby
      ? wallTime - lastRender >= 1 / 30 - 0.002
      : state.frameTarget === 60 || wallTime - lastRender >= 1 / 30 - 0.002)
  ) {
    if (state.lobby)
      lobby.render(Math.min(wallTime - lastRender, 0.1), elapsed);
    else world.render();
    lastRender = wallTime;
  }
}
updateLocation();
updateVehicleHUD();
refreshIcons();
positionCamera(true);
animate();
// Expose a minimal read-only snapshot for automated smoke checks and debugging.
window.__INDIA__ = {
  get state() {
    return {
      started: state.started,
      lobby: state.lobby,
      lobbyCharacter: lobby.character?.userData.lobbyIdentity,
      region: state.region.id,
      vehicle: state.vehicle,
      inCar: state.inCar,
      speed: state.speed,
      paused: state.paused,
      modal: state.modal,
      completed: [...state.completed],
      mission: state.mission?.id ?? null,
      chains: JSON.parse(JSON.stringify(state.chains)),
      trafficActive: world.livingTraffic.core.active.length,
      trafficCap: world.livingTraffic.budget?.cap,
      position: (state.inCar
        ? world.car.position
        : world.player.position
      ).toArray(),
      drawCalls: world.renderer.info.render.calls,
      models: { ...modelStatus },
      surfaces: { ...surfaceStatus },
      lighting: world.lightingSource || "loading",
      coins: state.wallet.coins,
      owned: [...state.wallet.owned],
      shops: world.shops.length,
      frontier: {
        wanted: world.frontier.pursuit.level,
        capture: world.frontier.pursuit.capture,
        aircraft: AIRCRAFT.length,
        equipment: EQUIPMENT.length,
        selectedEquipment: state.equipment,
        oakTrees: world.frontier.oakTrunks.count,
        originalHuman: !!world.player.userData.original,
        river: riverAt(world.car.position.z),
      },
      health: state.health,
      maxHealth: MAX_HEALTH,
      homeOwned: true,
      worldPlaces: WORLD_PLACES.length,
      military: {
        inside: world.advanced.inside,
        alert: world.advanced.defense.alert,
      },
      wildlife: world.advanced.wildlife.animals
        .filter((a) => a.mesh.visible)
        .map((a) => a.species),
      attackCooldown: state.attackCooldown,
      frameTarget: state.frameTarget,
      male: !!world.player.userData.male,
      character: {
        id: state.profile.active,
        name: world.player.userData.identity?.name,
        wardrobe: { ...state.profile.wardrobes[state.profile.active] },
      },
      missionResume: state.missionResume,
      driving: { ...state.driving },
      humanAnimation: world.player.userData.mode || "idle",
      nature: { ...world.nature.stats },
      touch: { ...touch.state },
      cameraOrbit: state.orbit,
      cameraMode: state.camera,
      stamina: state.locomotion.stamina,
      sprinting: state.locomotion.sprinting,
      outfit: state.outfit,
      visited: [...state.visited],
      visitedCities: [...state.visitedCities],
      performance: { ...world.metrics },
      autoResolution: state.autoResolution,
      facadeDetail: state.facadeDetail,
      cityTiles: world.customMap ? world.cityTileCount : 0,
      geoMap: world.customMap
        ? {
            name: world.customMap.name,
            cityId: world.customMap.cityId || null,
            snapshot: world.customMap.metadata?.snapshot || null,
            roads: world.customMap.roads.length,
            buildings: world.customMap.buildings.length,
          }
        : null,
      importedCar: !!world.car.userData.imported,
      importedHuman: !!world.player.userData.imported,
      worldLength: WORLD_BOUNDS.length,
      loadedDistricts: [...world.chunks.keys()],
      weather: state.weather,
      expeditionCheckpoint: state.expeditionCheckpoint,
    };
  },
};
const modelsReady = loadModels(
  (status) => {
    $("#loading-detail").textContent =
      status.car === "ready"
        ? "Car ready · preparing the world…"
        : `Loading local 3D models · ${status.progress}%`;
    $("#model-status").textContent =
      status.car === "ready" && status.human === "ready"
        ? "PBR CAR + RIGGED HUMAN"
        : "LOADING 3D ASSETS";
  },
  world.renderer,
  state.carDetail,
  state.quality,
).then((status) => {
  world.upgradeModels();
  applyCharacter();
  world.trafficEnabled = state.traffic;
  const record = saved.position;
  if (record) {
    const region = REGIONS.reduce((a, b) =>
      Math.abs(b.z - record.z) < Math.abs(a.z - record.z) ? b : a,
    );
    world.loadRegion(region);
    state.region = region;
    if (isAircraft(state.vehicle) && record.y > 1) {
      world.car.position.set(AIRPORT.x, 0, AIRPORT.z + 1000);
      state.heading = 0;
      state.inCar = true;
    } else if (
      state.vehicle === "boat" && record.inCar
        ? navigableWater(record.x, record.z, 1.4)
        : !world.collides(record.x, record.z, record.inCar ? 1.4 : 0.4)
    ) {
      world.car.position.set(record.x, 0, record.z);
      world.player.position.copy(world.car.position);
      state.heading = record.heading;
      state.inCar = record.inCar;
    } else {
      state.inCar = true;
      state.heading = 0;
      if (isAircraft(state.vehicle))
        world.car.position.set(AIRPORT.x, 0, AIRPORT.z + 1000);
      if (state.vehicle === "boat") world.car.position.set(650, 0, 4200);
    }
    if (!state.inCar) {
      const parked = saved.parked;
      if (
        parked &&
        ((state.vehicle === "boat" &&
          navigableWater(parked.x, parked.z, 1.4)) ||
          (state.vehicle !== "boat" &&
            !world.collides(parked.x, parked.z, 1.4)))
      )
        world.car.position.set(parked.x, 0, parked.z);
      else if (state.vehicle === "boat") world.car.position.set(650, 0, 4200);
    }
    world.player.visible = !state.inCar;
    world.player.rotation.y = state.heading;
    world.car.rotation.y =
      !state.inCar && saved.parked ? saved.parked.heading : state.heading;
    world.updateStreaming(
      (state.inCar ? world.car : world.player).position,
      true,
    );
    updateLocation();
    positionCamera(true);
  }
  Object.assign(world.frontier.pursuit, saved.heat);

  setCarPaint(world.car, state.paint);
  updateVehicleHUD();
  $("#model-status").textContent =
    status.car === "ready" && status.human === "ready"
      ? "PBR CAR + RIGGED HUMAN"
      : "FALLBACK ASSETS · SEE SETTINGS";
  $("#loading").style.opacity = 0;
  setTimeout(() => $("#loading").classList.add("hidden"), 700);
  if (status.car !== "ready" || status.human !== "ready")
    toast(
      "Some 3D assets could not load. The game is playable with fallback models.",
      6500,
    );
});
if (import.meta.env.DEV) {
  window.__worldDebug = world;
  window.__lobbyDebug = lobby;
  lobby.orbit = lobbyOrbit;
}

loadSurfaces(world.renderer);
world.loadPhotographicLighting();

window.addEventListener("pagehide", save);
