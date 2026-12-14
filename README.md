# INDIA — Open Roads

A playable, single-player, browser-based open-world driving prototype. Built from scratch in this repository with **Three.js, Vite, and JavaScript**. No backend, paid assets, map API key, or external runtime service is required.

## Current release — Alpha 0.14: Living Roads & Mission Chains

A deeper **single-player, local-save arcade loop**, without a backend or new
heavy dependencies. All six previous free-roam journeys, aircraft, city datasets,
studio, wildlife and home remain. The world is still a **fictional 50 km × 3 km
composite**, not a surveyed Rajasthan map or all of India.

### Living roads & police heat

- Directed lane graph built once from the existing fictional metric road contract:
  main/coastal highways, town cross streets and their intersections. Ambient cars
  spawn only on graph lanes after collision checks, at least 50 m from the player;
  distant agents return to a fixed pool. No random off-road traffic placement.
- Five existing original car archetypes, proxy LOD and a bounded near-detail cache.
  NPCs follow lanes, yield locally, brake for vehicles/player, obey the new simple
  alternating signals and timed stop signs, and attempt slow shoulder passing
  only with local clearance away from junctions. Turns are coarse, not tire/steering
  physics. This is **not** collision-proof city AI or a full traffic-law simulation.
- Heat **0–5** from NPC collisions, pedestrian/wildlife contact, restricted-base
  entry or exceeding **18 m/s (~65 km/h)** in town zones (±240 m of a town center).
  Repeated contacts have cooldowns. Existing nonlethal sparring also raises heat.
  Guards/base damage remain independent of police capture.
- Up to three pooled patrols spawn on roads, use BFS routes and sampled building /
  tree LOS, and capture after three continuous close/slow seconds. Heat 3+ can
  place one pooled solid roadblock on a lane ahead. Red markers = patrols;
  amber square = roadblock on phone/local minimap. **25 seconds** without LOS or
  a fresh offense removes one heat level. Stay clear longer for higher heat.
  Offroad/aircraft pursuit is intentionally limited; this is arcade policing,
  not a real agency, realistic tactic or full vehicle-damage system.

### Mission board — J / Missions

Ten data-driven linked jobs in `src/mission-chains.js`, plus the legacy journeys:

1. First Mile Courier — stopped parcel pickup and delivery.
2. The Morning Passenger — stopped road-car pickup/drop-off.
3. Pink Road Postcards — stop and press **E / SHOP** at two scenic markers.
4. Boulevard Time Trial — three checkpoints, 120-second timer.
5. Rajasthan Supplies — longer delivery.
6. The Reserve Transfer — passenger return trip.
7. Dispatch Evasion Drill — an explicitly **staged** heat-1 practice pursuit;
   break LOS and let heat clear before reaching the finish.
8. Long Road Lens — two scenic captures on the fictional north corridor.
9. Airfield Supply Run — carry the manifest to the existing airport.
10. Sky Cargo Circuit — use Garage at the airport to select a fixed-wing plane,
    stop to load, pass two 25m+ flight markers, then land/stop within 360 seconds.

Jobs move through **locked → available → active → completed/failed**. A completed
job unlocks the next. Gold waypoint/minimap markers identify the current stage;
board buttons resume an active job or retry failures. Abandoning, hospital recovery,
map replacement or patrol capture fails an active chain job; express travel is
blocked during jobs. Timers pause in menus/lobby/hidden tabs. Checkpoints and timer
progress persist. Rewards are paid **once**, including after retry/reload/replay.
Passenger/cargo state is abstract; no new passenger entities, cargo physics or
exported photo album. Short oscillator cues use the existing opt-in sound setting;
all status changes have text/visual equivalents. Start/continue from the board.

### Save schema v1 & recovery

Key: **`india-open-roads`** in this browser's localStorage. Top-level
`schemaVersion: 1` deliberately preserves legacy field names such as `wallet`,
`quality`, `vehicle`, `completed` and `missionSave` for compatibility. New fields:

```js
{
  schemaVersion: 1,
  savedAt: 0,                       // timestamp, milliseconds
  wallet: { coins: 100, owned: [], claims: [] },
  homeOwned: true, garageItems: [],
  chains: { /* job ID: status, checkpoint, elapsed, rewarded, drillStarted */ },
  heat: { level: 0, timer: 25, capture: 0 },
  position: { x: -4, y: 0, z: -1240, heading: 0, inCar: true },
  parked: { x: -4, y: 0, z: -1240, heading: 0, inCar: true },
  vehicle: 'safari',
  // character, wardrobes, health, legacy journey progress and settings ...
}
```

- Unversioned 0.13-and-earlier records migrate in memory, then write v1 on save.
  Values/arrays/colours/enums are normalized. Corrupt JSON/root types recover to
  defaults; malformed optional fields are discarded/clamped. Unknown versions
  are **read-only** so a newer save is not silently overwritten.
- Autosave at chain checkpoints/completion, existing gameplay save points,
  every 5 seconds on a job / 15 seconds roaming, and on `pagehide` / hiding a
  started game. The browser can terminate without firing exit events; the last
  successful checkpoint/periodic save is the recovery boundary.
- **Settings → Save & recovery:** SAVE NOW, RELOAD LAST SAVE, and a checkbox-confirmed
  RESET LOCAL PROGRESS. Reload intentionally discards unsaved changes. Reset only
  removes this game's key, not other browser data. Blocked/quota-exhausted storage
  leaves the game playable in memory and reports failure in the panel.
- Position is bounds-checked and checked against actual collisions on restoration.
  Blocked locations use a safe town spawn. Fixed-wing aircraft saved airborne return to the
  runway, not mid-air; helicopters restore on the ground at a collision-checked location. Real-data maps are session-only and resume the last composite
  position; patrol agents themselves are not serialized. Heat **is** serialized,
  including its remaining cooldown; there is no offline wall-clock heat decay.

### Presets, flags & performance

| Preset | Desktop NPC cap | Mobile NPC cap | Radius | Detailed nearby cars | Patrol cap |
|---|---:|---:|---:|---:|---:|
| Performance | 6 | 4 | 190 m | 1 | 1 |
| Balanced | 30 | 12 | 260 m | 5 | 2 |
| High | 60 | 16 | 340 m | 10 | 3 |

Caps are ambient NPCs (separate from player and parked scenery). Patrols reserve
slots within the hard total of 60 desktop /24 mobile: High desktop drops from 60
to 57 ambient cars with three active patrols. Mobile
is feature-detected using coarse pointer/touch and never exceeds 24. Adaptive
boost level 2 reduces ambient traffic to **two**, preserving saved preferences.
Use the existing **Traffic** checkbox to disable ambient traffic; it now persists.

Build-time rollback switches are documented in `src/living-config.js`:
`traffic`, `police`, `missionChains`, `roadControls` (all default true). Change and
rebuild; these are not remote/server flags. Disabling roadControls removes control
rendering/obeying; disabling police makes the staged evade drill immediately
clearable. Legacy journeys stay available when missionChains is disabled. Numeric
caps/radii/detail counts are in `TRAFFIC_PRESETS` (`src/living-traffic.js`), heat
cooldown/infraction weights in `src/police-heat.js`. Keep mobile ≤24 / desktop ≤60.

Measured low-preset stress: **113 draw calls / 78,423 triangles** with four ambient
cars, one patrol and one roadblock; traffic + Frontier CPU **0.10 ms median /
0.60 ms p95** on the sandbox CPU. Pure 60-car graph traffic measured **0.097 ms
median / 0.211 ms p95**. These are synthetic CPU/submission measurements, **not
phone FPS**. The software-WebGL sampled RAF p95 was **2,675.5 ms**; hardware tests are
still needed. Full method, goals, caps and limitations:
[Alpha 0.14 performance report](docs/PERFORMANCE_ALPHA_014.md).

New checks: **36 new unit tests** (111 total), `test:living` for board/job chains,
photo actions, save/load/reset/corruption, traffic caps, police road spawning,
heat HUD and roadblocks; `test:traffic-performance` for low-end traffic+pursuit.
The existing advanced/performance/frontier/37-check smoke suites are retained.
See [CHANGELOG.md](CHANGELOG.md) for phase summaries and alpha honesty. Cloudflare
build/deployment instructions below remain valid; no live deployment is implied.

## Previous release — Alpha 0.13: expanded world, wildlife & aircraft

This upgrade adds authored destinations along the existing **50 km × 3 km
fictional corridor**. It does not turn the corridor into a surveyed 50 km city,
all of India, or a photoreal simulation. The eight real-road datasets remain
separate and the new fictional scenery is hidden while those maps are active.

- **Eight new phone destinations:** Meridian high-rise quarter (12 solid towers,
  45–109 m tall), two school campuses with courtyards/sports courts, Sundar
  wildlife park, two large woodlands, your free Palm Court Villa and Falcon Base.
  Use **PHONE · GPS → World places** to visit. School buildings and skyscrapers
  are exterior models; no classroom simulation or occupied residential interiors
  are implied. Arrival points are outside solid geometry and the base perimeter.
- **Your own home:** a walk-through central doorway, side windows, porch, small
  pool, furnished room and roof that hides when inside. Press **E / SHOP** near
  the sofa to restore health free. Ownership is permanent in the local save;
  it is not an online property market. Existing wardrobes, vehicles, coins and
  mission saves are preserved.
- **12 different flyable airframes:** trainer, twin utility, cargo, regional,
  float-equipped, medical, biplane, airliner, sport, business jet, delta fighter
  and twin-fin fighter. Different dimensions, wings, tails, engines, cabin glass,
  landing gear and jet exhausts replace repeated silhouettes. All are fictional
  original designs, not branded replicas. The two fighter-style jets use the
  working arcade flight controls, not weapons or a combat-flight simulation.
  Visit **Airport → Garage**, accelerate past roughly **115 km/h**, then hold
  **Q / UP**; **Z / DOWN** descends. Airborne exit/travel guards remain enforced.
- **Five added road cars:** Metro Sedan, Trail SUV, City Hatch, Courier Van and
  Grand Saloon, each with independently rotating wheels, mirrors, lights, glazing
  and trim. Towns now have 16 mixed traffic candidates and a bounded highway
  pool follows the player outside town centers. High/medium/low visible traffic
  caps are 16/10/2; distance culling may display fewer. The existing hero car and
  other vehicle types remain. Police use original patrol SUVs with alternating
  light bars and uniformed officers, not real police identities or liveries.
- **Monkeys and dogs:** 24 articulated animals move within bounded zoo/forest
  habitats, with animated limbs, heads and tails. Nearby visible caps are
  12/7/2 on high/medium/low. They are stylized procedural models, not scanned
  wildlife, pathfinding pets or an animal-combat system.
- **200 health + coin HUD:** accessible 0–200 health meter, numeric count, critical
  colour and an SVG coin symbol beside the wallet. Food, medical care, impact
  damage, passive recovery and knockout use the same 200-health maximum. Old
  saved health values remain valid and new games start at 200.
- **Restricted base:** perimeter walls/open gate, hangars, runway, four uniformed
  fictional guards, two parked fighter models and warning signage. Crossing
  inside gives **two seconds to leave**. A guard with line of sight deals
  **18 health every 0.75 seconds**; solid cover blocks firing and leaving clears
  the alert. This is an abstract arcade mechanic, not real military behavior.
  Base-alert fast travel is blocked. At zero health you recover at Seva Hospital
  without losing coins. Menus, pause and hidden tabs suspend simulation as before.
- **Bounded detail:** two forests use at most 1,000 trees each (450 medium / 120
  low), instanced trunks/crowns with spatial collision lookup. Buildings and rigid
  model parts batch by material; wheel/propeller/exhaust pivots remain live.
  New districts are distance-culled and do not load new model/image downloads.
  Low-preset spawn remains under **150 draw calls / 115k triangles** in the
  automated budget check. These are submission budgets, not a physical-phone FPS
  measurement or a zero-lag guarantee. Use **BOOST FPS** on slower devices.

Validation: **75 unit tests**, `test:advanced` (home/rest, safe arrivals, animated
wildlife, actual guard damage/travel guard/hospital recovery, fighter takeoff,
new road vehicle/highway traffic/save behavior), `test:performance`,
`test:frontier`, `test:sandbox`, `test:cities`, `test:upgrade`, `test:studio`,
and all **37 smoke checks** pass. `deploy:check` built the production bundle and
validated a **93-asset Cloudflare dry run**; `test:deployment` passed all four
production/fallback checks. The existing Three.js chunk-size warning remains
nonfatal. No live deployment is performed by this upgrade.

## Previous release — Alpha 0.12: landscape explorer atelier

The lobby is now a landscape-focused 3D gallery, rather than a plain turntable.
Choose **Veer Anand** for the new detailed original studio rig. Existing saved
character choices are not changed. The other four identities retain the licensed
HVGirl/Cesium models; their geometry has not magically become a human scan.

- **Detailed stage:** double inlaid turntable, calibration ticks, tiled floor,
  brass portal frames, panoramic skyline relief, display plinths and planters.
  All original studio geometry is combined into **6 material batches / 18,392
  triangles**. The skyline is fictional, not a newly mapped city or an exterior
  extension of the playable map. No new image/model downloads were added.
- **Defined studio Veer:** **37,376 triangles / 32 material-joint batches**, with
  smooth face/cheek/ear geometry, glasses frames, tailored collar, pocket seams,
  buttons, badge, belt, wristwatch, fingers/thumbs, rounded shoes and laces.
  Independent elbows, wrists, knees, torso and head support gestures. His outfit
  uses the same saved colours, but this is a **lobby-only detailed rig**; the
  lightweight authored model remains in gameplay. It is stylized original art,
  not a scanned person or a replacement for every civilian.
- **Six pose choices:** At ease, Explorer, Wave, Salute, Thinking and Celebrate.
  Select a pose directly or cycle with **POSE →**. Original gestures articulate
  joints; licensed skeleton gestures aim their own bones in world space. The
  female Celebrate uses the already licensed emote; Cesium continues to reuse
  its existing clip. These are not six new motion-capture downloads. Pose edits
  are restored before the next animation update, so rotations do not accumulate
  or affect other character instances. Changing identity resets to At ease.
- **Touch rotation:** drag the preview to turn 360° and adjust the viewing angle;
  pinch with two fingers to zoom. Mouse drag, wheel zoom and rotate/zoom buttons
  work too. Keyboard users can focus the preview and use arrows, +/− and Home.
  Zoom/elevation and inertial speed are bounded. Pointer capture, cancellation,
  blur, hidden tabs, menus, switching character and entering gameplay clear held
  input. Reduced-motion preference disables the inertial fling. Game look/drive
  controls are disabled in the lobby, including after returning from gameplay.
- **Lighting & landscape:** Golden hour, Daylight and Blue hour are studio-only
  lighting themes. RESET restores the view without resetting saved progress.
  WIDE requests fullscreen and landscape orientation where supported; otherwise
  rotate the device manually. Portrait has a usable fallback layout. Controls
  have been checked at 844×390, 667×375 and 390×844.
- **Bounded presentation work:** one borrowed renderer and one visible scene,
  still capped at 30 FPS in the lobby. There is no world render behind the studio,
  new postprocessing/reflection pass, or real-time shadow map; the contact disc
  is an inexpensive artistic shadow. The new stage/rig never joins the world
  scene. This does not guarantee physical-device FPS, maximum fidelity or zero
  lag. The open-world low-preset submission-budget regression still passes.

Validation: **70 unit tests**, `test:studio` (native Chromium touch drag/pinch and
cancel, six gestures on original/female/male rigs, keyboard controls, three
viewport sizes and lobby re-entry), existing `test:lobby`, `test:performance` and
37-check `test:smoke` pass. `npm run deploy:check` and `npm run test:deployment`
validate the production build/dry run, not a live deployment.

## Previous release — Alpha 0.11: character studio & material detail

- **A real-time 3D lobby, not a character image:** select any of the five existing identities, tint the actual outfit, rotate, preview an animation/pose and zoom. The same selection/wardrobe is applied in-game and saved locally. Use **Lobby** in the top navigation to return; **Resume journey** preserves your map, vehicle, wallet and position. Movement, missions, patrols and game time do not advance while in the studio. Character models are the existing licensed HVGirl/Cesium rigs or the authored jointed Veer, **not photoreal human scans**. Missing imported characters have an original-model fallback.
- **One renderer, not two:** `src/lobby.js` borrows the existing canvas/WebGL renderer for a separate small lit stage. It does not render the world underneath or create a second GPU context. Lobby rendering is capped at 30 FPS; game simulation, minimap/HUD updates and automatic workload sampling suspend there. Outfit previews own their recolour materials and skeletons; replacing them does not dispose the shared source geometry/textures. The stage has a simple contact-shadow disc, not ray tracing or an extra shadow pass.
- **Defined authored character:** Veer/staff retain the independent arm/leg joints and now have cloth weave, cuffs, watch detail, separate fingertips and layered shoe soles. These are batched with their joint/material, rather than adding a draw call for each detail. Cesium Man still uses a tinted suit and reused motion clip; this release does not invent new motion-captured male animations or scanned bodies.
- **Mapped building presentation:** the existing **457 Delhi OSM footprints** keep their exact imported footprint geometry and existing tagged/estimated heights. Illustrated plaster/brick palettes, window lintels/sills, entrance panels and occasional rooftop tanks add readable architecture. Three additional instanced batches are attached to the existing pane batch, bounded to 16,000 frame pieces / 512 doors / 512 tanks. They obey the existing facade toggle and are completely hidden in FPS Boost. These decorations are **not OSM survey attributes, real merchant addresses, detailed landmark replicas or playable interiors**. No new source dataset was acquired; seven other installed districts remain roads-only. Use **Explore real mapped districts** directly from the lobby, or Real cities in the navigation.
- **Shopfronts:** all 56 existing fictional shops now have photographic plaster walls, framed display glazing, shaded striped awnings, thresholds and named service signs. Shelf/display merchandise appears only within 85 m in Balanced/High; it is decorative and not a simulated accessible interior. Static shell details share material batches; Performance culls shops beyond 250 m and omits merchandise. Existing keepers, purchases, prices and collision footprints are retained. These are fictional game businesses, not licensed copies of real shops.
- **Land and roads:** the existing local CC0 photographic PBR maps now have filtered aggregate/crack/repair shading on asphalt and earth-tone breakup on grass, avoiding a new texture download or postprocessing pass. Extra shader work is switched off by the low-tier visual budget. Real-city ground also uses the photographic ground surface instead of a uniform untextured plane. This remains flat authored land—not a surveyed height map. No mountains were reintroduced.
- **Water:** the authored channel/coast and imported GeoJSON water polygons share a PBR dielectric shader (metalness 0.02), view-correct animated wave normals and broad tint variation; channel/coast use narrow edge-foam bands at the existing known straight banks. Higher tiers add a second ripple frequency. Lighting/reflections use the existing environment map. **No dynamic mirror render, screen-space refraction, physical depth simulation, real hydrology or newly mapped Indian rivers is claimed.**
- **Graphics choice without a false FPS promise:** choose lightweight FPS Boost, Balanced, or Cinematic (the High preset) in the lobby. The existing adaptive governor can still reduce effective detail under lag; the saved preferred tier is retained. The 0.10 low-preset draw/triangle regression still passes after this update, but this does not prove identical GPU cost or physical-phone frame rates. Maximum graphics and zero lag are not simultaneously guaranteed. No new large model/texture download was added.

Checks: `npm test` includes 65 unit tests; `TEST_URL=http://localhost:5175 npm run test:lobby` covers the shared-renderer studio, saved identity/colour, simulation suspension, direct Delhi entry, architectural budgets, shader compilation and both mobile orientations. Existing performance, upgrade, cities, frontier, sandbox and smoke browser regressions have been rerun. Cloudflare deployment instructions below remain applicable; a dry run is **not** a live deployment.

## Previous release — Alpha 0.10: measured FPS / renderer overhaul

**This update targets the lag, rather than adding more expensive scenery. It is an upgrade to the Three.js renderer/workload pipeline, not a newly invented native engine or a promise of zero lag.** All 0.9 gameplay systems remain. Tap the visible **BOOST FPS** button, or Settings → Enable FPS Boost. No progress reset is required.

### What actually changed

- **Mobile-first car LOD:** a CC BY 4.0 derivative of the existing car, **25,067 triangles / 1,963,796 bytes** versus the prior 87,845 triangles / ~7.32 MB optimized mesh. 256px WebP textures, PBR materials and all four wheel pivots retained. Material batching combines rigid submeshes without freezing wheel motion; UV0, UV1 and tangent data are retained. High/Balanced meshes are downloaded lazily when needed, rather than blocking mobile startup. The 213k-triangle Original option remains an explicit expensive override; Boost resets that choice to Optimized/mobile. Missing mobile assets fall back to a playable procedural car.
- **Three-draw town proxies:** Performance replaces the ornate town geometry with low-poly building/roof/road/paving meshes and shader windows. Every building uses its existing collision footprint/height; no gameplay/collision geometry is removed. This deliberately removes facade ornaments, individual window geometry and decorative signage in this preset. Balanced/High restore the detailed town layer; independent interactive shopfronts, keepers and missions remain available.
- **Road-marking pool:** the old full-route dash mesh submitted about 50,000 dash triangles every view. One instanced pool now contains at most **64 / 192** nearby marks in Performance / other presets, anchored to the same 50 km highway. Movement changes matrices only at a new 12 m cell, not by allocating geometry per frame. World dimensions and both drivable roads are unchanged.
- **Visible-world budgets:** shorter scenic culling in Performance; two nearby traffic vehicles and at most two residents (one during strongest automatic load reduction); shopkeeper models culled at 45 / 90 / 140 m instead of rendering across an entire 1.7 km town. Detailed pine caps are now **1 / 6 / 20** with instanced fallback trees retained. Boats, aircraft, hospital services, equipment and police are not removed.
- **Cheaper shading:** no live shadow pass in Balanced (contact shadows remain), High sun shadow map reduced from 2048² to 1024², normal/clearcoat/iridescence reduced on low PBR materials. Mobile renderer no longer requests MSAA, starts at 0.85 device pixels per CSS pixel in Performance, and avoids GPU backdrop blurs on the core HUD. This trades distant detail/edge sharpness for responsiveness. Desktop's fresh default is now Balanced; existing saved choices remain.
- **Automatic workload governor (`src/engine.js`):** wall-clock hysteresis reacts to sustained slow frames without waiting for 60 rendered frames (six seconds at 10 FPS). Two load levels lower effective detail/render scale, with a much slower recovery and cooldown. Saved graphics preferences are **not** overwritten by automatic reduction. Disable Adaptive resolution to pin your requested preset; Boost re-enables it. It cannot make a slow device meet an arbitrary FPS target.
- **Actual cadence telemetry:** the FPS monitor now uses rendered-frame timestamps and reports p95 frame intervals plus draw/triangle counts, rather than falling back to a smoothed simulation estimate that could look healthy while rendering was slow. Pauses/menu/visibility transitions reset samples. 30 FPS gating uses wall time, not the simulation's clamped clock, avoiding unnecessary skipped renders under load. Long simulation deltas remain bounded for safety.

### Before/after evidence and limits

Measured at the same stationary Jaipur spawn, 844×390 mobile landscape (844×334 game buffer), pixel ratio **forced to 1**, adaptive resolution disabled, ten warmup + thirty sampled RAF callbacks, software Chromium/SwiftShader in this sandbox. These compare the old/new presets, including their intentional detail/shadow changes, not equal-image-quality rasterizers.

| Render workload                 | Alpha 0.9 | Alpha 0.10 | Reduction |
| ------------------------------- | --------: | ---------: | --------: |
| Performance draw calls          |       432 |         99 |       77% |
| Performance submitted triangles |   568,786 |     69,887 |       88% |
| Balanced draw calls             |       544 |        334 |       39% |
| Balanced submitted triangles    |   674,720 |    442,071 |       34% |

Raw frame/submit timings and scene counts are committed in `tests/performance-baseline.json` and `tests/performance-current.json`; reproduce with `TEST_URL=http://localhost:5174 BENCH_OUTPUT=tests/performance-current.json npm run test:benchmark`. The baseline was captured before edits at `ed31420`. Frame times were still slow in the software renderer: **these are not phone FPS measurements or evidence of guaranteed 30/60 FPS**. Nearby traffic, camera and scenery affect totals. The automated low-preset spawn regression allows <150 calls / <115k triangles after camera/streaming warmup, not a universal whole-world cap.

There is **no zero-lag/60-FPS guarantee**, no physical-device benchmark here, no multiplayer/cloud performance claim, and no GPU timer-query measurement. First-use shader compilation, district construction, very weak GPUs, thermal throttling and browser compositing can still cause stutter. High and the Original car are intentionally expensive. If Boost remains slow, use the 30 FPS cap and report phone model, browser, selected preset and the FPS/p95/call/triangle readout rather than clearing local progress.

### Added checks / derivative provenance

```bash
npm test                      # includes batching bounds/pivots, town proxy budgets,
                              # governor hysteresis, real cadence and asset integrity
TEST_URL=http://localhost:5174 npm run test:performance
TEST_URL=http://localhost:5174 npm run test:benchmark
npm run deploy:check           # dry run only, no live deployment
```

The performance browser suite checks mobile-only cold car loading, low-preset render budgets, full LOD lazy loading, paint/location/wallet preservation across Boost, automatic degradation without overwriting preferences, acceleration/pause, portrait/landscape UI, and missing mobile asset fallback. `public/models/performance.json` pins source/derivative hashes. `bash scripts/build-mobile-car.sh` reproduces the optional pinned glTF-Transform 4.3.0 pipeline; it is not part of normal install/build. Copyright/marks and CC BY 4.0 attribution remain in [asset credits](public/ASSET_CREDITS.md). No new third-party source asset was downloaded.

## Previous feature release — Alpha 0.9: airport & river frontier

**Current playable scope supersedes the historical release notes below.**

- Flat **50 km × 3 km** fictional corridor (150 km², metre units; Z −25,000 to +25,000). Both highways are continuous. The seven dense towns remain in their original central 8 km: the extension is sparse countryside, not 50 km of newly surveyed city. The expedition now starts/ends near the new route gates; old local progress is retained.
- **Open Roads Airport:** a 2,200 m × 56 m runway, threshold/centreline/edge markings, apron, simple terminal, tower and ten original aircraft variants. Visit via **P → Airport**, then **Garage** to board. Fleet: Kite Trainer, Monsoon Twin, Coastal Courier, Marigold Commuter, River Surveyor, Sky Ambulance, Lotus Explorer, Deccan Shuttle, Sunbird Sport, Horizon Express. All are free game vehicles, not real airlines or scanned/brand aircraft. On Performance, distant apron aircraft are hidden but all ten remain selectable.
- **Fixed-wing flight:** WASD/stick accelerates and steers, Q / RUN-UP climbs, Z / BRAKE-DOWN descends. At least **32 m/s (about 115 km/h)** is needed to climb; below 26 m/s an airborne aircraft sinks. Fixed-wing ceiling 800 game metres; helicopter ceiling stays 200 m. Aircraft must land before exit, fast travel or new missions. Approximate obstacle-height blocking, not real aerodynamics, cockpit instruments, real pilot training or damage simulation. Holding DOWN on touch during fixed-wing descent does not brake away lift; braking resumes on the ground.
- **River Launch boat:** **P → River Boat Club → Garage → River Launch**. Water-only movement in the invented continuous channel and coastal strip, with swept bank/boundary checks. Stop beside the club dock to exit with F; switching to a land vehicle mid-river is blocked. Wave bobbing and animated PBR-lit ripple normals; no fluid dynamics, actual river currents, reflections pass, swimming, tides or full boat/bridge physics. The channel is playable for the corridor's length, including under schematic crossing roads.
- **16 river-name reaches**, not real geographic river data: Ganga, Yamuna, Brahmaputra, Indus, Sutlej, Beas, Ravi, Chenab, Jhelum, Narmada, Tapi, Godavari, Krishna, Kaveri, Mahanadi, Sabarmati. They label reaches of **one invented channel**, not separate accurate river courses, national boundaries or every Indian river. No new hydrology data was acquired. Full/local phone map scales make both the 50 km route and nearby streets visible.
- **Original Veer Anand character:** choose in Settings. A jointed modeled civilian with facial features, sunglasses, layered shirt, belt, shoes and independent arm/leg motion, under PBR lighting. This is authored procedural geometry, **not ultra-realistic skin, a scan or motion capture**. Original static shopkeepers staff all 56 fictional storefronts, and an original medic stands at the hospital. Existing licensed PBR Concept GT, Cesium Man and HVGirl remain available; no new real-brand car or scanned human was acquired.
- **Seva Community Hospital:** original 3D exterior, windows, entrance annex, sign and medic. Visit by phone, walk to the entrance and press **E / SHOP** for free health restoration. Defeat also recovers there. Treatment is a game interaction, not medical advice; the building has no enterable wards/interior simulation.
- **Fictional police patrol system:** successful civilian hits and taking road traffic trigger up to three heat stars. Three pooled patrol vehicles pursue around collision obstacles; nearby uniformed original officer models appear at stops. Remaining slow/close for three simulation seconds results in a fine of at most 25 coins and safe town return. Heat decays with time, slower near patrols. Fast travel/mission starts are blocked during pursuit. No real agency insignia, lethal police gunfire, path-planning traffic AI, investigation, GTA-equivalent police simulation or persistent wanted record. Patrols can get blocked by complex town layouts. Starting/switching real-data maps clears/suppresses the invented simulation.
- **100 equipment catalogue entries:** five original fictional nonlethal prop silhouettes × 20 finishes, **not 100 real guns or 100 independent weapon mechanics**. Buy for 60–180 earned coins at an equipment shop; browse pages/equip owned designs from **P → Equipment locker**. Each purchase is proximity/balance/ownership validated and saved; the actual handheld 3D prop changes when equipped. All share the same existing arcade stun range/hit/recovery mechanics. No real firearm operating simulation, real dealer, payments or lethal combat. The original 180-coin blaster remains compatible.
- **Flat landscape:** prior cone hills, heightfield ridges and imported cliff placements are removed/disabled. Existing town roof cones are architecture, not mountains. Original instanced **oak-like** trunk/canopy models extend vegetation, with 12 / 32 / 64 tree caps (four canopy lobes per tree), solid near trunks and shader sway respecting Wind. These are **not realistic botanical oak scans**. Existing licensed photographic PBR pine trees remain in their authored groves. No new third-party assets were downloaded for 0.9.
- **Mobile budgets:** material-batched static facility/aircraft meshes; independent articulated body parts; distance-culling of staff/facilities; three reusable patrol vehicles; two oak instance draws; paged equipment DOM (20 entries, one equipped 3D prop). Existing landscape controls, frame targets, adaptive resolution and low/medium/high presets remain. **No device-independent high-FPS or photorealism guarantee**. Browser tests use software Chromium, not physical-phone benchmarks.

Services/shops/patrols/boats/flight remain in the fictional composite world. The eight installed real-city datasets and local GeoJSON import remain separate; no invented shops/rivers/airport are inserted into OSM data. Service travel abandons an active journey. Reloading a selected aircraft/boat places it safely at the airport/dock rather than resuming airborne or mid-water. Local wallet, wardrobe and mission saves are not server-authoritative.

### Verify and preview

```bash
npm ci
npm run dev -- --port 5174
# In another terminal, run browser suites sequentially:
npm test
TEST_URL=http://localhost:5174 npm run test:frontier
TEST_URL=http://localhost:5174 npm run test:sandbox
TEST_URL=http://localhost:5174 npm run test:smoke
TEST_URL=http://localhost:5174 npm run test:characters
TEST_URL=http://localhost:5174 npm run test:cities
TEST_URL=http://localhost:5174 npm run test:nature
TEST_URL=http://localhost:5174 npm run test:upgrade
TEST_URL=http://localhost:5174 npm run test:realism
npm run deploy:check # build + Cloudflare dry run only, NOT a live deploy
# With a production preview running on 4173:
npm run preview -- --port 4173
npm run test:deployment
```

Cloudflare deployment instructions below still apply; no new backend, external runtime API, map key or asset download is required. See [asset credits](public/ASSET_CREDITS.md). Nothing is deployed live automatically by this update.

## Historical release notes

The sections below record earlier versions (including old 8 km dimensions, four/six-mission counts and absent police/combat). Use the current 0.10 performance changes and 0.9 feature scope above for what the game does now.

## Expedition foundation — Alpha 0.2 (see Alpha 0.3 update below)

- **A continuous 8 km × 3 km world (24 km² footprint).** One world unit is one metre. The main highway and coastal alternative run from Z = −4,000 m to +4,000 m. Unlike Alpha 0.1, driving out of a district does **not** teleport the player into the next town.
- **A real imported GLB vehicle:** Concept GT uses the detailed **Car Concept** asset by Eric Chadwick / Darmstadt Graphics Group, with textured PBR materials, modeled interior, independent wheel nodes, reflections, and selectable paint. The other two vehicles (Ambassador-inspired classic and auto rickshaw) remain procedural alternatives.
- **Original Alpha 0.2 human (replaced in Alpha 0.3 below):** The stylized, helmeted Cesium Man sample supplied the textured/skinned player and pedestrians. It is an imported humanoid asset, not a realistic civilian scan. Skeleton-safe clones have independent animation mixers. Its one authored locomotion clip is retimed for walking/running and paused when stationary; these are not three separate authored animation sets.
- **Seven connected towns:** Ladakh → New Delhi → Jaipur → Varanasi → Mumbai → Goa → Bengaluru, arranged along a fictional compressed north–south route, not their geographic coordinates. Urban districts stream in ahead of travel and unload behind it. Neighboring districts coexist at seams; player position, speed, and heading are preserved.
- **Countryside between towns:** vegetation, rocky mountain scenery, coastal water, a river, bridges, highway signs, route gates, and continuous roadside furniture. Scenic chunks are distance-culled separately from urban chunks.
- **Four missions:** three local discovery objectives plus **The Great Indian Roadtrip**, an eight-checkpoint expedition through all seven towns to the southern gate. Completing the last checkpoint awards 8,000 XP. Simply reaching the endpoint without the preceding checkpoints does not complete the expedition.
- **Upgraded rendering and conditions:** generated asphalt/terrain textures, PBR environment reflections, dynamic lighting, golden hour / midday / moonlight, working night headlights, and monsoon particles with wetter road materials and reduced cornering grip.
- **Better navigation and vehicle control:** a metric world map, live kilometre indicator, road/off-road readout, world-aligned minimap, speed-dependent steering, off-road drag, three cameras, vehicle entry/exit, building/traffic collisions, and optional engine sound.
- **Saved progress and responsive UI:** local completion/XP, chosen vehicle, paint, graphics, time, and weather settings; mobile driving/walking controls; garage model preview; and in-game attribution.

### Important scope

This remains an **alpha foundation, not a finished GTA-scale game**. The car is a detailed imported 3D model; the human is a rigged game model, **not a photorealistic scan or the likeness of a specific real person**. Terrain, architecture, the two alternative vehicles, and street props remain procedural/stylized. The full real-world India map is **not** included: the entire playable composite world is 8 km long, not a country at real scale. There is no multiplayer, police/combat system, enterable buildings, voice acting, or cloud account system. The fuel indicator is a non-blocking simulated HUD value. Pedestrians cannot be injured.

### Asset download and licensing

The Alpha 0.2 baseline bundled approximately **12 MB of self-hosted 3D assets**, plus application code and fonts. The models are committed in `public/models/`, so Cloudflare builds do not need external downloads or API keys. Each GLB is below Cloudflare's 25 MiB per-asset limit. Mesh/texture data is shared across skeleton-safe character clones; replacing/unloading a character does not dispose the shared model buffers.

See **[full attribution](public/ASSET_CREDITS.md)** and `public/licenses/` for the CC BY 4.0 terms and retained trademark notices. Source blob IDs, byte sizes, and SHA-256 hashes are recorded in `public/models/manifest.json`. `python3 scripts/fetch-models.py` re-downloads the pinned source blobs if needed; it is not part of normal installation or deployment.

If a model request fails, the game uses procedural fallbacks and reports that state in the HUD and Credits panel instead of pretending that a model loaded. There are no external runtime model/map/font CDN requests.

## Run locally

Use **Node.js 22 or newer** and a modern WebGL2-capable browser.

```bash
npm ci
npm run dev
```

Open the URL printed by Vite (normally `http://localhost:5173`). The dev server binds to `0.0.0.0` and accepts Arena's `.e2b.app` preview hosts.

```bash
npm run build     # creates the static production site in dist/
npm run preview   # locally serve the production build
```

The game renders locally on the player's device. A desktop/laptop GPU is recommended. Choose **Settings → Graphics quality → Performance** on slower hardware. Performance mode disables shadows and selected expensive imported-car material features while preserving the actual GLB geometry. The engine avoids redundant scene rendering while paused or in menus. WebGL initialization failures show a browser/hardware-acceleration message rather than a blank canvas.

## Controls

| Action                              | Control                                         |
| ----------------------------------- | ----------------------------------------------- |
| Drive / walk                        | WASD or arrow keys                              |
| Brake, then reverse                 | S / down arrow                                  |
| Handbrake                           | Space                                           |
| Enter / exit your vehicle           | F (stop first; stand near the vehicle to enter) |
| Run on foot                         | Shift                                           |
| Orbit / change camera elevation     | Drag the scene                                  |
| Cycle chase, wide, and hood cameras | C                                               |
| World map                           | M                                               |
| Missions                            | J                                               |
| Vehicle horn (with sound enabled)   | B                                               |
| Pause / resume, or close a menu     | Escape                                          |
| Recover / reset to district spawn   | R                                               |
| Help                                | ? or H                                          |

Press **LET’S DRIVE** or a movement key to begin. On touch devices, a directional pad and F button appear after starting. Menus pause the simulation; switching away from the browser pauses gameplay. Mission progress and settings are stored in this browser's `localStorage`. Clearing browser data removes that progress.

## Deploy on Cloudflare

This is a **static site**. Cloudflare can host it either as **Workers Static Assets** or **Pages**. Neither option needs a custom backend script, database, game server, R2 bucket, or Vercel project. Cache/security headers are in `public/_headers`.

### Existing Workers dashboard project — use this for `npx wrangler deploy`

If your build log says `Executing user deploy command: npx wrangler deploy`, you created a **Workers** project. The default `wrangler.toml` now supports that setup directly with `[assets] directory = "./dist"`. No `main` Worker script is required.

Use these settings in the Worker's **Settings → Build** / Git integration:

| Setting              | Value                                                                  |
| -------------------- | ---------------------------------------------------------------------- |
| Branch               | `arena/7285b534-indias` (or the branch containing these changes)       |
| Root directory       | Repository root / leave blank                                          |
| Build command        | `npm run build`                                                        |
| Deploy command       | `npx wrangler deploy`                                                  |
| Environment variable | `NODE_VERSION=22` (Node 24 also satisfies this project's requirements) |

Save and retry the build **using the latest commit**, not the older failed commit. If automatic builds are enabled on this branch, pushing the configuration fix should start a new build. The default Worker name in `wrangler.toml` is `india-open-roads`; if your existing dashboard Worker has another name, align the configured name with that Worker, or use `npx wrangler deploy --name YOUR_EXISTING_WORKER_NAME` as the deploy command. Use the actual name shown in your dashboard.

A successful deployment reports the actual `workers.dev` address (or your configured custom domain). The repository does not determine your account's subdomain.

For local CLI deployment:

```bash
npm ci
npx wrangler login
npm run deploy
```

Validate the build and deployment configuration without uploading or signing in:

```bash
npm run deploy:check
```

### Cloudflare Pages (alternative)

Pages remains supported. Its CLI-specific configuration is kept separately in `wrangler.pages.toml` to avoid mixing Pages and Workers fields. For a Pages Git integration, configure the dashboard build/output settings below; do not add a Workers deploy command.

#### Pages option A — GitHub integration

1. Make sure these changes are pushed to the GitHub branch you want to deploy. If you use `main` for production, merge this working branch into `main` first.
2. In the **Cloudflare dashboard**, open **Workers & Pages**, choose **Create application**, then the **Pages / import an existing Git repository** option. Dashboard labels can vary.
3. Connect GitHub and select **`arslanansari1629-blip/INDIAS`**.
4. Use these build settings:

   | Setting                | Value                                       |
   | ---------------------- | ------------------------------------------- |
   | Project name           | `india-open-roads` (or any available name)  |
   | Production branch      | Your chosen deployed branch, usually `main` |
   | Framework preset       | `Vite` (or `None` with the settings below)  |
   | Root directory         | Repository root / leave blank               |
   | Build command          | `npm run build`                             |
   | Build output directory | `dist`                                      |
   | Environment variable   | `NODE_VERSION=22`                           |

5. Click **Save and Deploy**. Cloudflare installs dependencies, builds the game, and provides your actual `*.pages.dev` URL. Future pushes to the configured production branch redeploy production; other connected branches can create preview deployments.
6. To use your own domain, open the Pages project → **Custom domains** and follow Cloudflare's DNS instructions.

**No secrets or application environment variables are required.** Set `NODE_VERSION` for the build runtime only. Do not configure an extra Worker start command for this static project.

#### Pages option B — Wrangler CLI

Wrangler is already a development dependency. Run these commands on your own computer with outbound access to Cloudflare:

```bash
npm ci
npx wrangler login
npx wrangler pages project create india-open-roads
npm run deploy:pages
```

The project creation command asks you to choose a production branch. Choose the branch you actually intend to deploy. `npm run deploy:pages` builds `dist/` and uploads it to the `india-open-roads` Pages project. If you chose a different Pages project name, update `wrangler.pages.toml` and the `deploy:pages` script, or run:

```bash
npm run build
npx wrangler pages deploy dist --config wrangler.pages.toml --project-name YOUR_PROJECT_NAME
```

Wrangler reports the real deployment URL when the upload succeeds. For an explicit production deployment, use `--branch` with the production branch configured on your Pages project:

```bash
npx wrangler pages deploy dist --config wrangler.pages.toml --project-name india-open-roads --branch main
```

Use that last command only if `main` is your actual configured production branch and you intend to publish this build. Cloudflare account access and authorization are required; this repository does **not** contain credentials and has **not** been automatically deployed.

### Deployment troubleshooting

- **“Missing entry-point to Worker script or to assets directory”**: this was a Workers/Pages configuration mismatch, not a Vite build failure. Use the latest default `wrangler.toml` with `npx wrangler deploy` for Workers. For Pages CLI uploads, use `npm run deploy:pages`. Do not add `main = "src/main.js"`: that file is browser game code, not a Worker handler.
- **Worker name mismatch**: match `name` in `wrangler.toml` to your existing dashboard Worker or pass `--name` with its actual name in the deploy command.

- **Build error about Node**: set `NODE_VERSION=22`, save, and retry deployment.
- **Blank or error page**: confirm the output directory is `dist`, not the repository root. Check the browser console for WebGL/driver failures.
- **Slow rendering**: use the Performance graphics setting. Cloudflare serves the files; the player's GPU runs the 3D simulation. Buying a faster hosting plan will not increase local frame rate.
- **Wrong branch / old game**: check the Pages project's production-branch setting and deployment commit. A working branch can produce a preview rather than update production.
- **Wrangler cannot log in inside a restricted workspace**: run deployment locally or use the GitHub dashboard integration. Never put account tokens in source control or chat.
- **Missing assets**: deploy the entire `dist` directory, including `assets`, `_headers`, and `favicon.svg`.

## Validation

```bash
npm test              # metric world, road continuity, surfaces, model integrity and licenses
npm run deploy:check  # production build plus Wrangler static-assets dry run
```

### Browser checks

Start `npm run dev` in one terminal, then run:

```bash
npm run test:smoke
```

The test script uses Playwright and the npm-distributed headless Chromium for Linux CI. On another platform, point `CHROME_PATH` at an installed Chromium/Chrome executable. `TEST_URL` overrides the default `http://localhost:5173`. Optional `SCREENSHOTS=1` saves ignored desktop/mobile captures in `tests/`. Software-rendered WebGL tests can take a few minutes.

The smoke suite covers both imported models, four wheel nodes, metric world length, weather, movement, vehicle entry/exit, pause, garage swaps, all seven towns, driving beyond the old teleport boundary, streamed-region seam continuity, coexistence of adjacent districts, local and eight-checkpoint expedition missions, attribution, local persistence, mobile controls, overflow, and runtime errors. It uses Performance graphics and a smaller viewport by default to keep software-rendered CI manageable. Objective-completion setup uses a **development-only** world handle; that handle is omitted from production builds. The production build exposes only a read-only debug snapshot, not mutation controls.

### Production / asset-failure checks

Build the production site and serve it in one terminal:

```bash
npm run build
npm run preview -- --port 4173
```

In another terminal:

```bash
npm run test:deployment
```

This checks real GLB loading in the production bundle, absence of development mutation controls, graceful fallback when both model requests fail, and the start-button hit area on a short 900 × 700 screen. It defaults to port 4173; `TEST_URL` can target another production preview. The test must target a production build, not the Vite dev server.

## Project structure

```text
index.html          Game shell and HUD
src/main.js         Input, gameplay, camera, missions, menus, persistence, audio
src/world.js        Streamed towns, 8 km landscape, fallbacks, lights, weather, rendering
src/world-map.js    Shared metric bounds, surface classification, route projection
src/assets.js       Local GLB loading, shared models, skeleton cloning, animation
public/models/      Bundled GLBs and checksum manifest
public/licenses/    Model copyright/trademark license texts
public/ASSET_CREDITS.md Model creator attribution and source links
scripts/fetch-models.py Reproducible source-asset download (not a build step)
src/style.css       Responsive UI and bundled font imports
public/_headers     Cloudflare static-asset cache/security headers
vite.config.js      Build chunks and local/preview host configuration
wrangler.toml       Default Cloudflare Workers Static Assets configuration
wrangler.pages.toml Optional Cloudflare Pages CLI configuration
tests/smoke.mjs     Browser gameplay regression checks
tests/world-map.test.mjs Metric geometry and asset/license integrity tests
```

Static district meshes and procedural vehicle bodies are batched by material; animated wheels remain separate. Nearby districts are streamed using a load radius and a larger unload radius to avoid seam thrashing. Landscape chunks are distance-culled independently. District resources and per-character mixers are released on unload; shared imported geometry/textures are retained safely. Mission/vehicle/settings data stays on the device; no analytics or user data is transmitted by the app.

## Roadmap

1. **World fidelity:** licensed geospatial terrain/building data, a documented India coverage strategy, region streaming, instancing, LOD, compressed GLTF assets, and navigation meshes.
2. **Characters:** licensed or commissioned realistic rigged models, animation blending, pathfinding, crowd LOD, and accessibility options.
3. **Gameplay:** richer vehicle physics, authored missions, ambient events, interiors, traffic signals, save slots, checkpoints, and audio design.
4. **Production quality:** multi-device performance budgets, asset licensing audit, automated CI, accessibility testing, controller support, loading budgets, and error telemetry with consent.
5. **Optional online play:** a separate authoritative simulation service. Static Cloudflare Pages hosting alone does not provide a persistent multiplayer game server; evaluate Workers/Durable Objects or a dedicated realtime service for the actual networking design.

### Dependencies and assets

Three.js, Lucide, Fontsource, and development tools retain their respective upstream licenses. The imported Car Concept and Cesium Man models retain their own CC BY 4.0 licenses and trademark notices; see `public/ASSET_CREDITS.md`. Other world geometry and the two alternative vehicles are procedural. No GTA game assets are included.

## Photographic-surface upgrade — Alpha 0.3

The latest version adds **18 self-hosted photographic PBR maps** from ambientCG
(asphalt, plaster, paving, grass, brick and rock), with metric UV tiling rather
than stretching a single image over an 8 km road. Color maps use sRGB; normals
and roughness use linear data. Performance quality disables normal mapping.
Surface download failures retain solid-material fallbacks.

The playable civilian is now **HVGirl from Babylon.js Assets**, with independent
skeletons, clothing colors, authored idle / walk / backwards-walk clips and
crossfades. Running remains retimed walking, not a separate authored sprint or
motion capture. This low-poly character is **not a realistic scanned person**.
The older CesiumMan file and notices remain bundled for provenance, but it is
no longer the runtime character.

A compressed, textured coastal-cliff GLB adds generic imported environmental
geometry (hidden in Performance mode and culled away from the coast). Its Draco
and Basis decoders are self-hosted. A 1K photographic **Venice Sunset HDRI** by
Greg Zaal / Poly Haven provides image-based reflections. It is not Indian survey
imagery, and the procedural sky and time-of-day lighting remain in use.

### Import real street/building geometry

Open **Settings → Real street geometry → Import GeoJSON**. Choose a local WGS84
`FeatureCollection` using longitude/latitude coordinate order:

- Roads: `LineString` / `MultiLineString`, with `properties.highway` (OSM tags)
  or `kind: "road"`. Optional `width` in metres; otherwise a road-class estimate.
- Buildings: `Polygon` / `MultiPolygon` with `building` or `kind: "building"`.
  Optional `height` in metres (or feet), or `building:levels`. Missing heights
  default to 9.3 m. Courtyard holes are preserved for mesh and collision tests.
- Water polygons: `natural: "water"`, `water`, or `kind: "water"`.
- Maximum 5 MB, 3,000 features, 40,000 coordinate vertices, and an extent of
  2.9 km east–west × 7.9 km north–south. A local equirectangular projection keeps
  approximate metric dimensions; oversized areas are **rejected, not shrunk**.

The import replaces fictional scenery for the session and supplies polygon
collision, road/off-road/water surfaces, a local minimap, overview, coordinates,
and a clear road spawn. Imported roads have no lane-level engineering, bridge
layers, elevation, interiors, facade imagery, traffic simulation or missions.
Missions/traffic are disabled in imported maps. **R** resets to the imported
spawn. Map → Return to composite world (or fast travel) restores the default.
Files stay in the browser and are not uploaded or saved across reloads.

For OSM, export a suitably small area to GeoJSON using an OSM-compatible tool
(for example QGIS/QuickOSM). A raw `.osm` XML file is not GeoJSON. Retain source
licenses and **© OpenStreetMap contributors / ODbL** attribution. Alpha 0.3 did not
bundle real neighbourhood data; Alpha 0.4 below now adds eight OSM district
extracts (not satellite imagery). For user imports, geometric accuracy and
permissions depend on the supplied dataset. Photographic materials
and imported generic models do **not** make the fictional default world an
accurate reconstruction of India, or automatically turn photos into 3D models.

### Reproduce assets and verify

See `public/realism/manifest.json` for pinned source blob IDs, source/deployed
SHA-256 hashes, credits, transformations and sizes. Asset licenses are included
in `public/licenses/` and summarized in the in-game Credits screen.

```bash
python3 -m venv .venv
.venv/bin/pip install Pillow==13.0.0
.venv/bin/python scripts/fetch-realism-assets.py
npm test
# Start npm run dev separately:
TEST_URL=http://localhost:5173 npm run test:realism
npm run deploy:check
```

Decoder runtime files are copied unchanged from the locked Three.js 0.180.0
package's `examples/jsm/libs/{draco/gltf,basis}` directories; their Apache 2.0
licenses are included. No external asset services are contacted during play.
The added materials, civilian, cliff and HDRI total about **10 MB**, excluding
small decoder files; the existing 12 MB car/legacy-human assets remain bundled.
Each file remains below Cloudflare's 25 MiB per-asset limit. Deployment commands
remain `npm run build` and `npx wrangler deploy`; no live deployment is implied.

## Real city districts — Alpha 0.4

Open **Real cities** in the main navigation, then **Explore district**. Actual
geographic geometry is now bundled, not just an empty file-import capability:

| District                | Road polylines | Mapped building footprints |
| ----------------------- | -------------: | -------------------------: |
| Delhi · Connaught Place |          1,056 |                        457 |
| Bengaluru               |            515 |                          0 |
| Chennai                 |            407 |                          0 |
| Jaipur                  |            316 |                          0 |
| Kolkata                 |            391 |                          0 |
| Lucknow                 |            223 |                          0 |
| Mumbai                  |            408 |                          0 |
| Varanasi                |            189 |                          0 |

**Scope matters:** these are 1.4–1.8 km neighbourhood windows, not full cities,
not all Indian cities, and not photorealistic reconstructions. Delhi's building
footprints become batched 3D extrusions; roofs/façades/materials are generic.
345 heights are default 9.3 m estimates, 111 are derived from OSM storey tags,
and one is an unverified height tag. The other seven sources have roads only:
**no fake building footprints are supplied to make them seem complete**.
The road source is a historical **1 May 2020** snapshot; Delhi is **15 October
2026**. There are no detailed landmark/photogrammetry models in this update.

The city browser exposes dates, actual feature counts, per-district downloadable
GeoJSON, provenance and ODbL notices. A searchable **335-city archive index**
shows potential preparation sources separately as **not installed**. This index
is not exhaustive or equivalent to playable coverage. Goa/Panaji and Ladakh/Leh
have no real district package here. The seven composite route destinations
remain fictional and unchanged; they are explicitly separate from real maps.

Loading a real district validates its SHA-256, parses it at approximately metric
scale, replaces fictional scenery and places the player on a safe central road.
Nearest source road names (Delhi only), geographic coordinates, OSM attribution,
minimap and overview remain available while playing. Installed-city boundaries
prevent driving outside the extracted area. Loading failures or cancelled
requests never replace the existing world. Local file import still works.
**R** returns to the district spawn; Map → Return to composite world restores
the original continuous 8 km game. Mission/traffic simulation remains disabled
in real maps; roads are ground-level with no elevations or bridge engineering.

All eight playable files total about **1.25 MB** uncompressed; only the selected
city is fetched, from this site. No live geocoding, third-party API calls, citywide
archive downloads or API keys are needed during play or Cloudflare builds.

### Prepare more archive road districts

```bash
npm run data:cities                    # Rebuild the eight curated windows
python3 scripts/build-city-data.py --city "Surat"
npm test                              # Check new files and source hashes
npm run build
```

The Python script uses only the standard library, committed source blob IDs,
SHA-1 blob verification and recorded SHA-256 hashes. Original city archives stay
in ignored `.cache/cities/`, not in Git. Additional cities default to an
approximate median-node centre and road-only geometry; inspect the coverage and
choose a better centre/extent if needed. Files exceeding importer budgets are
rejected rather than silently truncated. The tool does not magically acquire
building scans or complete Indian city coverage.

See `public/cities/README.md` for all source/derivation details and ODbL reuse
conditions. The preparation script and unit tests make this a scalable district
pipeline, not a claim that all city data has been sourced.

```bash
# With the dev server running separately:
TEST_URL=http://localhost:5174 npm run test:cities
```

This tests actual catalogue loading, Delhi mesh integration and collision bounds,
city switches, failed/cancelled loads, archive-only labels, restoration and mobile
layout. Development-tool dependency patches also fix the current Wrangler /
Miniflare / ws audit advisories; no application credential or deployment changes
are required.

## Graphics, character and performance — Alpha 0.5

This is a focused playable upgrade, **not a declaration of a finished or fully
photorealistic game**. It preserves the fictional continuous 8 km route, eight
real-data neighbourhood extracts and four existing journeys. It does not add
all-India coverage, detailed surveyed architecture, enterable interiors, combat,
police systems, multiplayer, a full narrative campaign or realistic human scans.

### Graphics and asset cost

- **Optimized Concept GT by default:** 87,845 triangles instead of 213,347
  (58.8% fewer source-mesh triangles). Its self-hosted GLB is about 7.32 MB instead
  of 11.78 MB, preserving PBR materials, textures, interior and four wheel nodes.
  Settings → Car mesh detail can lazily load the original. Failed downloads keep
  the current car; choices are saved. Shader quality is independent of mesh detail.
- **Analytic atmospheric sky** in Balanced/High, with sun direction aligned with
  the directional light, separate noon/golden settings and rain turbidity. At
  night and in Performance mode the simple background remains. This is not ray
  tracing, real weather or geographically timed solar simulation.
- **Approximate contact shadows** under the hero vehicle and on-foot character,
  including Performance mode. These supplement, not replace, actual shadow maps.
- **Optional instanced façade windows** on real building footprints. These are
  deliberately schematic decorations, not actual surveyed windows/façades. They
  are capped at 8,000 panes per imported map and hidden in Performance mode.
  Disable them independently in Settings.

The optimized GLB is a CC BY 4.0 derivative of the existing licensed Car Concept;
see `public/models/lod-manifest.json` and the updated public asset credits. To
regenerate with the pinned tool (not needed for builds):

```bash
npx --yes @gltf-transform/cli@4.2.1 simplify \
  public/models/concept-car.glb public/models/concept-car-lod.glb \
  --ratio 0.25 --error 0.001
```

### Character and progression

- Accelerating/decelerating, diagonal-speed-limited on-foot movement and smooth
  shortest-arc turns. Collision-blocked movement returns to idle instead of
  endlessly walking in place. Exact speed still depends on collisions.
- Speed-aware animation playback and crossfades. The same stylized HVGirl model
  is used; running remains retimed walking, not an authored mocap sprint. No
  photorealistic character asset was acquired in this update.
- **Hold Shift / touch RUN** to sprint while stamina lasts. The meter recovers
  when walking/resting, with a short exhaustion recovery interval.
- A saved shirt-colour selector recolours the actual skinned character material.
- **Explorer passport** in Missions tracks the seven composite towns separately
  from installed real districts. Lifetime in-game distance and visits are saved
  periodically and on page exit. Stamps can include fast travel; they do not
  imply the entire road was driven or represent real-world visits. Active
  missions, district selection, exact location and stamina are still session-only.

### Performance controls and tradeoffs

- A conservative **64 m spatial index** filters road segments, building footprints
  and water polygons before the existing exact predicates. Tests compare indexed
  results with brute force at **625 Delhi probes**; at the tested spawn the
  broad phase considers **1 of 457** building footprints. This is a candidate
  count reduction, **not a measured 457× game speedup**.
- Imported static meshes are batched into approximately **180 m tiles** so Three
  can frustum-cull local geometry rather than submit one whole-city batch. This
  can trade more draw calls for fewer off-camera triangles; benefit varies by GPU
  and view. One large building can still span several tile boundaries.
- Nearby-actor budgets (pedestrians / traffic): Performance **4 / 4**, Balanced
  **10 / 8**, High **20 / 12**. Distance culling remains; hidden actors do not run
  full simulation. Pedestrian mixers farther away update at 30 or 10 Hz while
  the player remains per-frame. Distant parked hero geometry is culled on foot.
- **Adaptive resolution** estimates frame interval during active play and uses
  hysteresis to adjust render scale between 60–100% of the selected tier's base
  pixel ratio. It does not change CSS/UI resolution, promise 60 FPS or change
  the geometry detail selection. Turn it off to retain full base resolution.
- Optional performance overlay shows estimated frame interval/FPS, submitted
  draw calls/triangles and render scale. It shows a sampling message before
  sufficient samples exist. This is not a GPU profiler or hardware benchmark;
  compiler stalls, browser scheduling and software rendering affect it.
- Hidden tabs do not submit scene renders; paused/modal worlds already skip
  scene rendering. Performance-mode minimap refresh is reduced to about 7 Hz.

Default play fetches the smaller car **instead of**, not in addition to, the
original. Both files remain available in the deployment; selecting the original
can increase browser memory because both templates are cached for the session.
All individual static assets remain below Cloudflare's 25 MiB file limit.

### Verification

```bash
npm test
# Dev server in a separate terminal:
TEST_URL=http://localhost:5174 npm run test:upgrade
TEST_URL=http://localhost:5174 npm run test:cities
TEST_URL=http://localhost:5174 npm run test:smoke
npm run deploy:check
# Production preview on 4173 in a separate terminal:
npm run test:deployment
```

The upgrade browser test exercises real sprint/idle transitions, outfit material
changes, original/optimized GLB switching and failure recovery, facade/sky tier
switches, and saved preferences/passport recovery. Visuals are still browser-game
quality; no universal FPS, photorealism or finished-game claim is made.

## Nature, cloth and mobile play — Alpha 0.6

This upgrade adds a licensed vegetation asset and practical touch gameplay;
**it does not turn the game into a photorealistic AAA simulation**. The existing
continuous 8 km composite map, installed city datasets, progression and
Cloudflare deployment options are preserved.

### Trees and atmosphere

- Self-hosted **Poly Haven Pine Sapling Small**, by Rico Cilliers / Rob Tuytel,
  CC0: three PBR variants with textured bark and alpha-tested needles. The
  derivative is **2.33 MB**, **31,845 triangles total**, about 92% fewer source
  triangles. Exact source identities, derivative checksum and optimization
  recipe are in `public/nature/{sources,manifest}.json`; license/attribution in
  `public/ASSET_CREDITS.md` and the in-game Credits view.
- Authored ornamental groves in Jaipur's pocket garden and the northern road
  transition. These are not surveyed Indian vegetation or a native-species
  database. Detailed trees are pooled/instanced: **4 / 12 / 20** maximum near
  the player in Performance / Balanced / High, at 90 / 170 / 170 metres.
  Beyond that, two cheap instanced trunk/crown draws approximate grove trees
  out to 300 metres. New grove trunks have small collision cylinders that do
  not change with the visual detail setting. Existing non-grove vegetation
  remains procedural and static.
- Shared deterministic gusts deform the grove foliage, including matching
  depth/shadow deformation for detailed trees. Rain drifts with the same wind
  and stronger monsoon gusts. This is simulated atmosphere, not live weather
  or computational fluid dynamics. No FPS guarantee on physical phones.
- A **45-point constrained scarf** follows the player's root, responds to
  local wind/movement and is updated at 20 / 30 Hz according to quality.
  Fixed-step integration, capped catch-up and a simple back exclusion plane
  bound the cost. It is not full garment/body collision or realistic clothing
  wrinkles. The rigged HVGirl character remains stylized, not a scanned human.
- Settings independently toggle detailed groves, wind and the scarf; preferences
  are saved locally. A failed tree download leaves procedural grove trees and
  gameplay available. The new asset is not part of the blocking startup gate.
  Groves are hidden in real-city / imported GeoJSON mode; scarf and rain can
  still run there. No invented trees are inserted into the OSM databases.

### Mobile gameplay

After starting on a coarse-pointer device, the world fills the space beneath a
compact navigation bar. Portrait/landscape layouts respect safe areas and
browser viewport height; this does not require the browser fullscreen API.

- **Analog left stick**: radial deadzone and progressive walking, acceleration,
  reverse/braking and steering, rather than four digital directional buttons.
- **Second-finger drag on the world**: camera look while the first finger keeps
  moving. RUN, BRAKE, F (enter/exit), VIEW and PAUSE are thumb-sized controls.
- Touch ownership is tracked independently. Cancelled/lost touches, focus loss,
  hidden tabs, menus and pause clear analog/buttons/camera capture state so
  movement does not stay held. A visible RESUME button works without a keyboard.
- Keyboard movement/camera bindings remain available. Existing desktop layout
  is unchanged; the expanded playfield applies only to coarse-pointer devices.

### Verification

```bash
npm test
# With the dev server running on 5174:
TEST_URL=http://localhost:5174 npm run test:nature
TEST_URL=http://localhost:5174 npm run test:smoke
TEST_URL=http://localhost:5174 npm run test:upgrade
TEST_URL=http://localhost:5174 npm run test:cities
TEST_URL=http://localhost:5174 npm run test:realism
npm run deploy:check
# With production preview running on 4173:
npm run test:deployment
```

Run browser suites sequentially on software Chromium. Nature checks cover
rendered tree/shader tiers, download failure, procedural fallback, wind/cloth
updates, saved toggle values, real two-finger Chromium touch input, cancellation,
focus loss, pause/resume and portrait/landscape bounds. Node checks cover wind,
cloth stability/pinning, analog input/pointer ownership, asset integrity and
bounded instanced fallback pools. These are browser-emulation/regression checks,
not benchmarks on real mobile hardware. No live deployment is performed by tests.

## Named characters, wardrobe and smoother missions — Alpha 0.7

- **Three persistent fictional identities**: Aanya Verma (travel photographer),
  Meera Rao (landscape researcher) and Tara Singh (road-trip storyteller).
  Select one in **Settings → Permanent character & wardrobe**. Shirt, shorts
  and scarf colours are saved independently for each identity. Legacy shirt
  colours migrate into the selected profile. “Permanent” means local browser
  storage, not an account/server save; clearing site data removes it.
- These are identity/wardrobe presets on the **same licensed stylized HVGirl
  mesh and animations**, not three new realistic body/face scans. Nearby
  residents have deterministic fictional names, roles and outfit palettes;
  identities survive district streaming and reloads. A small HUD shows your
  identity and a visible resident within seven metres while walking.
- Owned shirt/shorts materials and the narrower scarf have subtle procedural
  woven detail, faded out at distance with screen-space derivatives to limit
  shimmer. Fallback figures also have independently recolourable clothes.
  This is original shader detail, not scanned fabric or full-garment physics.
- Existing licensed photographic asphalt, paving, grass and rock maps now have
  gentle world-space macro tint variation, reducing obvious small-tile
  repetition without an extra texture download or draw pass. Existing real
  tree/car assets are retained, **not replaced with new photoreal models**.
  The composite land and city facades remain schematic/fictionalized.
- Vehicle throttle and steering ramp exponentially rather than changing
  instantly; a small damped visual lean accompanies steering. Swept small-step
  collision checks reduce skipping thin static obstacles at speed. Input
  smoothing clears on pause, menu, focus loss, travel and entering/exiting.
  Traffic/residents only recycle their paths when farther than 70 metres from
  the player, avoiding nearby wrap teleports. These are arcade handling
  refinements, not tire/suspension physics or a measured FPS improvement.
- Missions gain named **fictional text contacts**, saved active mission/position
  and expedition checkpoints. Saves happen at checkpoints, menu/pause,
  background/page exit and every five active simulation seconds. After reload,
  choose **Missions → Resume journey**. Resume is explicit and starts at rest;
  obstructed saved locations fall back to a town spawn. On-foot saves retain
  the parked car separately. Imported city/GeoJSON exploration does not serialize
  its dataset; return to the composite map before resuming a pending mission.
- Waypoints test the movement segment, not only its final point. Completion and
  abandon clear the resumable record; replay does not earn duplicate XP.
  Corrupt/out-of-bounds mission saves are rejected, checkpoint indices bounded.

Verification: `npm test` includes profile migration, independent wardrobes,
smoothed driving, swept collision, waypoint crossing and save validation.
`TEST_URL=http://localhost:5174 npm run test:characters` exercises actual mesh
colours, identity persistence, mission reload/resume/abandon, duplicate-XP
prevention and material shader tiers in Chromium. It requires the dev preview
for scene inspection. The existing smoke/upgrade/nature/city/realism/deployment
suites remain available. Run browser suites sequentially.

This is a browser-game upgrade, not a claim that everything is real, ultra/AAA
quality, or universally smooth on every phone. Real-human scans, measured Indian
terrain, detailed city scans, full wardrobe models and physical garment/body
simulation still require additional licensed assets and development.

## Mobile sandbox expansion — Alpha 0.8

This is a playable expansion, **not a completed realistic India/GTA game**.
The full game map remains the fictional **8 km × 3 km composite world**, plus
the separately installed real street datasets described above. No new terrain
survey, real-business database, real-world GPS tracking, helicopter/bike scan,
or photoreal human asset was acquired in this release.

### Mobile / frame budget

- New coarse-pointer profiles default to **Performance** graphics; saved choices
  are preserved. Settings has a one-tap mobile preset (Performance, adaptive
  resolution, stats, 60 FPS target) and **60 FPS target / 30 FPS render cap**.
  Simulation/input are not deliberately capped to 30 Hz. Stats include observed
  render cadence; these settings do **not guarantee** high FPS on every phone.
- Landscape thumb controls, compact HUD and a **LANDSCAPE / FULLSCREEN** action.
  Fullscreen/orientation requests require a user gesture and browser support;
  unsupported/denied locks show a manual-rotate hint. Portrait remains a usable
  fallback rather than a broken CSS rotation or forced browser API call.
- One pooled coin draw, at most 350 / 125 grass blades in High / Balanced,
  no grass or cloud pass in Performance, and culled shop/ridge scenery.
  Grass positions stay in deterministic world-anchored cells; shared wind bends
  their tips without moving whole patches with the player. Skinned actor disposal
  also releases independent skeleton GPU resources when characters are replaced.

### Male character and scenery

**Settings → Character → Arjun Mehta** selects the distinct licensed Cesium Man
male rig (already bundled under CC BY 4.0). This is not another name on HVGirl:
its texture, skeleton, geometry and locomotion source differ. Suit tint and scarf
colour persist; the male suit has no separately recolourable shorts. One source
clip is retimed/paused, not a new motion-capture library. A missing male download
keeps a playable civilian fallback, identified in Settings. All four identities
are fictional stylized game characters, not scanned people.

Original textured mountain ridges line parts of the distant composite landscape;
new ridges block ground movement and have approximate arcade-flight height
checks. They deliberately leave the highway/coastal route flat and clear.
Existing cone hills/cliff scenery remain schematic. Rock/grass PBR source maps
are photographic, but **terrain geometry/placements are not real Indian land
surveys**. An optional moving analytic cloud layer complements the existing Sky
and HDR reflections; it is not live weather. The new ridges do not make the game
terrain fully traversable mountainous simulation.

### Phone and full live game map

Press **P** or **PHONE · GPS**. The phone shows the full composite map or current
imported district, your heading/position, active mission and selected shop GPS
waypoint. The accessible coordinate readout updates with game coordinates.
**This is the avatar's location, not physical device GPS**: no geolocation API,
permission or location transmission is used. Menus pause gameplay. Shop GPS
lines are straight-line guidance, not road route-finding.

### Earned coins and 56 fictional shops

A new wallet starts with **100 coins**; it is saved on this browser only. Earn:

| Activity                       |         Coins | Repeat rule                                |
| ------------------------------ | ------------: | ------------------------------------------ |
| Road token (56 total)          |            10 | Once per token                             |
| Discover a shop entrance       |             8 | Once per shop                              |
| Every 500 m of actual movement |            25 | Once per milestone, up to 2,000 milestones |
| First mission completion       | XP reward ÷ 5 | No repeat XP/coins on replays              |

Eight shop types in each of seven composite towns create **56 physical original
shopfronts**, listed/filterable by town in the phone. They are **not 56 real-world
shops, scanned stores or real gun/car dealers**. Set a GPS target, walk to the
entrance (within 10 m), then **E / SHOP**. Transactions validate proximity,
price, balance and one-time unlock ownership before debiting coins.

| Shop                 | Offer                                   | Cost |
| -------------------- | --------------------------------------- | ---: |
| Motor Exchange       | Paint service                           |   40 |
| Two Wheel Works      | Bike garage unlock                      |  120 |
| Rotor Club           | Helicopter garage unlock                |  350 |
| Sparring Supplies    | Gloves / shorter attack cooldown        |   50 |
| Chai Corner          | Health-restoring meal                   |   15 |
| Outfit Studio        | Shirt/suit dye                          |   30 |
| Roadside Workshop    | Recovery / health service               |   25 |
| Adventure Outfitters | Fictional sci-fi nonlethal stun blaster |  180 |

No real money, payment processing, real weapons, online trading or monetary
value. Local saves are not server-authoritative or cheat-resistant. Clearing site
data clears the wallet, claims and unlocks. Existing three road rides remain free.

### Driving, flight, missions and nonlethal combat

- **Any visible nearby road traffic vehicle** can be entered with **F** within
  6 m: the actual traffic mesh becomes your controlled car, while the old ride
  is parked in its traffic slot. This does not mean every static prop/model
  anywhere in the scene is drivable. Saved vehicle type restores at town spawn.
- Garage adds the **Roadster Bike** (two modeled wheels) and **Rotor Helicopter**
  (cabin, tail, skids and animated rotor), unlocked with coins. Both are original
  **procedural 3D models**, not realistic licensed scans. Bike handling is arcade
  and has no seated rider animation; helicopter flight is not aerodynamics.
- Helicopter: WASD / stick to move/turn, **Q / RUN-UP** to climb,
  **Z / BRAKE-DOWN** to descend. Ceiling 200 game metres. Approximate building,
  water, shop, grove and new-ridge clearance; land before exiting or swapping.
  Flight is limited to the composite world, not imported city airspace.
  Reload/resumed missions restore at ground level / a safe spawn, not mid-flight.
- Two additional saved journeys: **Neighbourhood Delivery** (on-foot shop
  delivery) and **Above the Coast** (helicopter waypoint at 25 m+ altitude).
  There are now six journeys. Original four missions/checkpoints remain intact.
- **K / HIT** performs nonlethal sparring. Targets must be visible, in front,
  in range and unobstructed. NPCs have a simple three-hit guard, briefly
  retaliate at close range, recover after an eight-second stun, and are never
  killed. The purchased sci-fi stun prop gives a longer-range game hit/beam;
  it is not a simulation of real firearm operation. No gore, lethal damage,
  realistic combat AI or motion-captured fighting is included. Player health
  regenerates out of danger; defeat returns to town without losing coins.
- Shops, tokens, invented ridges/grass/clouds and combat are suppressed in
  imported/real-city geometry mode. The phone still displays that district's
  real road geometry; no fake shop placements are added to OSM databases.

### Checks

```bash
npm test
# Dev preview on 5174, browser suites sequentially:
TEST_URL=http://localhost:5174 npm run test:sandbox
TEST_URL=http://localhost:5174 npm run test:smoke
TEST_URL=http://localhost:5174 npm run test:upgrade
TEST_URL=http://localhost:5174 npm run test:nature
TEST_URL=http://localhost:5174 npm run test:characters
TEST_URL=http://localhost:5174 npm run test:cities
TEST_URL=http://localhost:5174 npm run test:realism
npm run deploy:check
# Production preview on 4173:
npm run test:deployment
```

Sandbox checks exercise the actual male skin, male download failure, landscape
bounds, frame target persistence, live map coordinates, all shop directory rows,
proximity purchases, coin balance/persistence, bike driving, rotor/ascent/landing
and exit guards, flight/delivery objectives, traffic mesh takeover, nonlethal
hit/stun recovery, and scenery/shader tiers. These are software Chromium
regressions, **not a physical-phone FPS benchmark**. No live deploy is performed.
