# INDIA — Open Roads

A playable, single-player, browser-based open-world driving prototype. Built from scratch in this repository with **Three.js, Vite, and JavaScript**. No backend, paid assets, map API key, or external runtime service is required.

## What you can play today

- A procedurally built Jaipur-inspired neighborhood with a Palace of Winds-inspired landmark, shopfronts, palms, gardens, market stalls, crossings, and atmospheric lighting.
- Seven regional destinations: **Jaipur, Mumbai, New Delhi, Goa, Ladakh, Varanasi, and Bengaluru**. Coastal, urban, and mountain regions have different architecture, palettes, and landscapes.
- Third-person driving, acceleration, reverse, handbrake, building/traffic collisions, and three camera modes. Drag to orbit the camera.
- Three original, fictional vehicles: **Safari 4×4, Ambassador, and Auto Rickshaw**.
- Exit your vehicle to walk or run as an articulated human-shaped character. Animated pedestrians and local traffic populate the neighborhood. Pedestrians cannot be injured.
- An interactive India destination map, free fast travel, and north–south road links between districts.
- Three playable missions with waypoints, distance tracking, XP, completion, replay, and cancellation.
- Local mission/vehicle/settings persistence, graphics presets, golden hour / midday / moonlight, traffic toggle, and optional synthesized engine sound.
- Responsive menus and mobile touch controls. All fonts and code are bundled; there are no Google Fonts or map-service requests.

### Important scope

This is an **alpha foundation, not a finished GTA-scale game**. It uses stylized procedural geometry and human-shaped characters, **not photorealistic people**. The travel map is a simplified illustrative India outline, not a political map. Only seven representative districts are generated, one at a time. The **full real-world street map of India is not included**, road distances are compressed, and long road travel transitions to the next region in the travel graph. There is no police/combat simulation, multiplayer, interiors, voice acting, real-world vehicle licensing, or cloud account system. The fuel indicator is a non-blocking simulated HUD value.

A production-scale realistic game would require a substantial asset and engineering team, licensed/environment data, terrain streaming, LOD systems, a larger mission/AI framework, and extensive optimization. See [the roadmap](#roadmap).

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

The game renders locally on the player's device. A desktop/laptop GPU is recommended. Choose **Settings → Graphics quality → Performance** on slower hardware. WebGL initialization failures show a browser/hardware-acceleration message rather than a blank canvas.

## Controls

| Action | Control |
| --- | --- |
| Drive / walk | WASD or arrow keys |
| Brake, then reverse | S / down arrow |
| Handbrake | Space |
| Enter / exit your vehicle | F (stop first; stand near the vehicle to enter) |
| Run on foot | Shift |
| Orbit / change camera elevation | Drag the scene |
| Cycle chase, wide, and hood cameras | C |
| World map | M |
| Missions | J |
| Pause / resume, or close a menu | Escape |
| Recover / reset to district spawn | R |
| Help | ? or H |

Press **LET’S DRIVE** or a movement key to begin. On touch devices, a directional pad and F button appear after starting. Menus pause the simulation; switching away from the browser pauses gameplay. Mission progress and settings are stored in this browser's `localStorage`. Clearing browser data removes that progress.

## Deploy on Cloudflare

This is a **static site**. Cloudflare can host it either as **Workers Static Assets** or **Pages**. Neither option needs a custom backend script, database, game server, R2 bucket, or Vercel project. Cache/security headers are in `public/_headers`.

### Existing Workers dashboard project — use this for `npx wrangler deploy`

If your build log says `Executing user deploy command: npx wrangler deploy`, you created a **Workers** project. The default `wrangler.toml` now supports that setup directly with `[assets] directory = "./dist"`. No `main` Worker script is required.

Use these settings in the Worker's **Settings → Build** / Git integration:

| Setting | Value |
| --- | --- |
| Branch | `arena/7285b534-indias` (or the branch containing these changes) |
| Root directory | Repository root / leave blank |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |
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

   | Setting | Value |
   | --- | --- |
   | Project name | `india-open-roads` (or any available name) |
   | Production branch | Your chosen deployed branch, usually `main` |
   | Framework preset | `Vite` (or `None` with the settings below) |
   | Root directory | Repository root / leave blank |
   | Build command | `npm run build` |
   | Build output directory | `dist` |
   | Environment variable | `NODE_VERSION=22` |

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

## Browser checks

Start `npm run dev` in one terminal, then run:

```bash
npm run test:smoke
```

The test script uses Playwright and the npm-distributed headless Chromium for Linux CI. On another platform, point `CHROME_PATH` at an installed Chromium/Chrome executable. `TEST_URL` overrides the default `http://localhost:5173`. Optional `SCREENSHOTS=1` saves ignored desktop/mobile captures in `tests/`. Software-rendered WebGL tests can take a few minutes.

The smoke suite covers world rendering, settings, movement, vehicle entry/exit, pause, garage swaps, driving, all region transitions, mission selection/cancellation/completion, local persistence, responsive overflow, touch controls, and browser runtime errors. Objective-completion setup uses a **development-only** world handle; that handle is omitted from production builds. The production build exposes only a read-only debug snapshot, not mutation controls.

## Project structure

```text
index.html          Game shell and HUD
src/main.js         Input, gameplay, camera, missions, menus, persistence, audio
src/world.js        Procedural districts, vehicles, characters, lighting, rendering
src/style.css       Responsive UI and bundled font imports
public/_headers     Cloudflare static-asset cache/security headers
vite.config.js      Build chunks and local/preview host configuration
wrangler.toml       Default Cloudflare Workers Static Assets configuration
wrangler.pages.toml Optional Cloudflare Pages CLI configuration
tests/smoke.mjs     Browser gameplay regression checks
```

Static environment meshes and rigid vehicle parts are batched by material to reduce draw calls. Only the active district is kept in memory. WebGL resources for the previous region are disposed during travel. Mission/vehicle/settings data stays on the device; no analytics or user data is transmitted by the app.

## Roadmap

1. **World fidelity:** licensed geospatial terrain/building data, a documented India coverage strategy, region streaming, instancing, LOD, compressed GLTF assets, and navigation meshes.
2. **Characters:** licensed or commissioned realistic rigged models, animation blending, pathfinding, crowd LOD, and accessibility options.
3. **Gameplay:** richer vehicle physics, authored missions, ambient events, interiors, traffic signals, save slots, checkpoints, and audio design.
4. **Production quality:** multi-device performance budgets, asset licensing audit, automated CI, accessibility testing, controller support, loading budgets, and error telemetry with consent.
5. **Optional online play:** a separate authoritative simulation service. Static Cloudflare Pages hosting alone does not provide a persistent multiplayer game server; evaluate Workers/Durable Objects or a dedicated realtime service for the actual networking design.

### Dependencies and assets

Three.js, Lucide, and Fontsource packages retain their respective upstream licenses. Architecture, vehicle meshes, characters, minimap, and destination art are generated in code. Brand/model names used in the UI are fictional interpretations, not licensed vehicle recreations. There are no GTA game assets in this repository.
