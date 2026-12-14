# Alpha 0.14 — performance report

## Method and honesty

Measured in the Arena Linux sandbox with Node.js and npm-distributed headless
Chromium using software WebGL, at an 844×390 mobile/touch viewport. This is **not**
a physical Android/iPhone or discrete-GPU desktop benchmark. No guaranteed FPS is
claimed. No new dependencies or renderer replacement were introduced.

Reproduce from the repository root with a running Vite preview:

```sh
npm test
TEST_URL=http://localhost:5175 npm run test:traffic-performance
TEST_URL=http://localhost:5175 npm run test:performance
```

`test:traffic-performance` writes the latest machine-readable measurement to
`.cache/traffic-report014.json` (intentionally ignored). It uses the actual seven
region road contract. Pure-core scenarios run 1,500 fixed 50 ms simulation steps,
exclude the first 200 warmup samples and measure just the traffic update, not
rendering. Browser stress runs 300 fixed steps (50 warmup) while the main game is
paused, explicitly stepping traffic and Frontier including route/LOS work, water,
tree housekeeping and the existing capture logic. It then submits the world to
the renderer and samples 12 requestAnimationFrame gaps. These synthetic loops do
not represent sustained gameplay frame times or include browser UI, all engine
systems, GPU shader cost, GC over a long play session, or loading spikes.

## Recorded run

| Pure traffic core | Active cap | Peak active | CPU median | CPU p95 |
|---|---:|---:|---:|---:|
| Mobile low | 4 | 4 | 0.014 ms | 0.031 ms |
| Mobile high | 16 | 16 | 0.037 ms | 0.075 ms |
| Desktop high | 60 | 60 | 0.097 ms | 0.211 ms |

Low-preset browser stress, four NPCs + one patrol + one roadblock:

- Traffic + Frontier CPU: **0.10 ms median / 0.60 ms p95**.
- World submission: **113 draw calls / 78,423 triangles**.
- Sampled RAF gaps: **16.8 ms median / 2,675.5 ms p95**. This noisy, paused synthetic
  sample shows why CPU timings must **not** be converted into claimed game FPS.
  Software WebGL remains slow. An earlier run measured 1.5 ms CPU p95 and
  532.1 ms RAF p95; host/shader timing is notably variable. Real-device GPU/frame-
  cadence testing is still needed.

The existing `test:benchmark` also completed on the final update. Its stationary
Jaipur world sample (10 warmup +30 sampled RAFs, adaptive resolution off, DPR 1)
measured **483.3 ms median /733.3 ms p95** RAF intervals on Low, with **92 calls /
77,199 triangles**; Balanced measured **783.3 /1,033.3 ms** and **329 calls /
450,031 triangles**. These software-rendered overall frame intervals include much
more than traffic CPU cost. They are not the 30/60 FPS target and cannot establish
actual low-end-phone performance or a causal before/after improvement.

## Target budgets (not guarantees)

| Preset | Desktop traffic | Mobile traffic | Radius | Near detailed cars | Patrols |
|---|---:|---:|---:|---:|---:|
| Performance | 6 | 4 | 190 m | 1 | 1 |
| Balanced | 30 | 12 | 260 m | 5 | 2 |
| High | 60 | 16 | 340 m | 10 | 3 |

Mobile uses coarse-pointer / touch feature detection, not a user-agent model list.
The hard pool is 60; mobile is below the requested maximum 24 even at High.
Table caps count **ambient traffic**; patrol budgets are shown above, but patrols
reserve slots inside the **hard combined 60 desktop /24 mobile** vehicle ceiling.
High desktop therefore allows 57 ambient cars when all three patrols are active. Parked
scenery and the player's vehicle are not active NPCs. Actual population can be
lower where no valid road spawn exists. Pool objects are allocated once; detailed
meshes are lazy, reused and bounded (at most max(5, detailed cap) cached car models).
Far cars use one-draw proxy geometry, not the imported hero car. Player takeover
retains the actual selected traffic mesh and detaches its resource ownership.

- Existing low-preset spawn gate: **<150 draw calls / <115k triangles**.
- New low-preset heat-3 stress gate: **<200 draw calls / <160k triangles**.
- Engineering CPU goal: traffic+pursuit should normally stay below 2 ms p95 on
  a representative target device; sandbox results alone cannot validate that goal.
- Overall targets remain 30 FPS battery / up-to-60 FPS mode (33.3 / 16.7 ms total
  frame budget); user hardware decides actual performance.
- Governor level 2 reduces ambient traffic to two without changing saved settings.
- Spatial hash cells are 16 m for traffic and 128 m for graph edges. Near AI runs
  at 20 Hz; medium at 10 Hz; far at 4 Hz. Patrol movement/LOS runs at 10/4 Hz and
  BFS routes refresh at most once per second per unit. Graph construction is once
  per World, not per frame. Spawn attempts run every 350 ms with at most two slots.
- Traffic despawns beyond preset radius +30 m, cannot spawn within 50 m of the
  player, checks surface/colliders, and clears on real-data maps or traffic-off.
- Menus, hidden tabs and lobby suspend the game simulation; timers/heat cannot
  advance during a menu. No offscreen background traffic simulation is promised.

## Remaining alpha limits

Axis-aligned fictional road graph only; not OSM intersection/lane reconstruction.
Lane transitions/turns are coarse and can change heading abruptly. Stop/signal
logic, local yielding, headway braking and shoulder passing are bounded arcade
rules, not traffic law or general collision-proof path planning. There is no rigid
body vehicle crash solver, emergency lane negotiation, persistent offscreen
population, damage model for NPCs, or realistic pedestrian behavior. Three pooled
patrols, simple BFS/LOS, one pooled roadblock and cooldown-based evasion are not
full police tactics. Off-road and aircraft escapes intentionally favor the player.

## Validation

- 111 unit tests passed (75 retained +36 added).
- Existing `test:advanced`, `test:performance`, `test:frontier`, all 37
  `test:smoke` checks, `test:sandbox`, `test:cities`, `test:studio`, `test:upgrade`,
  `test:lobby`, `test:characters`, `test:nature`, `test:realism`, `test:benchmark`
  and four `test:deployment` checks passed.
- New `test:living` and `test:traffic-performance` passed.
- Sandbox combat fixture now explicitly refreshes streaming after its test-only
  teleport; graph traffic need not be within 75 m of previous pedestrians.
- Lobby browser fixture closes its desktop WebGL page before creating the mobile
  page; two simultaneous software-WebGL contexts could stall the latter. Its
  first run timed out; the isolated rerun passed all original assertions.
- Cloudflare dry run read 93 static assets; no live deploy. Three.js's existing
  >500 kB chunk-size advisory remains nonfatal.
