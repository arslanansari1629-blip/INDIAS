# INDIA — Open Roads: third-party 3D asset credits

These files are bundled locally so deployment does not depend on a remote model CDN.
The assets retain their own licenses; they are not claimed as original game artwork.
No affiliation with or endorsement by their creators or trademark owners is implied.

## Car Concept (`models/concept-car.glb`)

- **Copyright:** © 2024 Darmstadt Graphics Group GmbH.
- **Creator:** Eric Chadwick — model and textures.
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0).
- **License text:** [CC-BY-4.0.txt](./licenses/CC-BY-4.0.txt)
- **Source:** https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept
- **Original base model:** Unity Fan, “Free Concept Car 004,” public domain / CC0, as documented by the source asset's README.
- **Source asset modifications:** The GLB is bundled unchanged. Runtime rendering normalizes scale/orientation, rotates wheel nodes, permits body paint changes, adjusts glass for performance, and disables selected physical-material features in Performance graphics mode. These changes do not modify the distributed source GLB.
- **Marks:** © 2015 Khronos Group (Khronos logo); © 2017 Khronos Group (3D Commerce logo). These marks remain subject to the supplied Khronos legal notice, not a trademark license from this project.
- **Trademark notice:** [LicenseRef-LegalMark-Khronos.txt](./licenses/LicenseRef-LegalMark-Khronos.txt)

The in-game name “Concept GT” identifies this implementation, not a real commercially licensed automobile.

## Cesium Man (`models/human.glb`)

- **Copyright / creator:** © 2017 Cesium.
- **License:** Creative Commons Attribution 4.0 International (CC BY 4.0).
- **License text:** [CC-BY-4.0.txt](./licenses/CC-BY-4.0.txt)
- **Source:** https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CesiumMan
- **Source asset modifications:** The GLB is bundled unchanged. Runtime uses skeleton-safe clones, metric scaling, an orientation adjustment, and retimed / paused locomotion animation for walk, run, and stationary states. There is only one authored source locomotion clip; these are not three independently authored animation sets.
- **Marks:** © 2015 Cesium. The Cesium logo belongs to Cesium and is covered by the supplied legal notice.
- **Trademark notice:** [LicenseRef-LegalMark-Cesium.txt](./licenses/LicenseRef-LegalMark-Cesium.txt)

This is a textured, skinned 3D human game character—not a photorealistic scan or the likeness of a specific real person.

## Reproducibility

`models/manifest.json` records source Git blob IDs, file sizes, and SHA-256 checksums.
`scripts/fetch-models.py` can retrieve the bundled assets through the GitHub API; normal builds do not re-download them. Each model is below Cloudflare's 25 MiB single-static-asset limit.

## Other assets

The Ambassador-inspired and auto-rickshaw vehicles, terrain, buildings, palms, trees, route furniture, signs, minimap, and route illustrations are procedural. Three.js, Lucide, Prettier, and Fontsource dependencies retain their upstream licenses. No Grand Theft Auto artwork, character models, vehicle files, textures, music, or code is included.

## Alpha 0.3 photographic materials and additional assets

Exact GitHub blob IDs, original and deployed SHA-256 checksums, byte sizes,
creators and upstream URLs are in [`realism/manifest.json`](realism/manifest.json).

- **ambientCG**: Asphalt012, PaintedPlaster003, PavingStones003, Grass001,
  Bricks003 and Rock002. Photographic color, OpenGL-normal and roughness maps.
  [ambientCG license](https://docs.ambientcg.com/license/): **CC0 1.0**.
  Retrieved from the `zuujis-cc0/ambientcg-materials-*` GitHub mirrors, resized
  to 512 × 512 and converted to WebP. Surface tinting in game. These are generic
  materials, not photographs captured at the fictional game locations.
- **HVGirl** (`realism/civilian.glb`), Babylon.js Assets contributors,
  [source](https://github.com/BabylonJS/Assets/blob/master/meshes/HVGirl.glb),
  **CC BY 4.0**, under the repository's
  [license](https://github.com/BabylonJS/Assets/blob/master/LICENSE).
  Skinned low-poly civilian; idle, Samba, walking and walking-back animations.
  In-game changes: metric normalization, orientation, clothing recolors,
  skeleton-safe clones and crossfades. Running uses retimed walking. Neither
  a photorealistic human scan nor documented motion capture. Replaces CesiumMan
  at runtime; original CesiumMan asset/notice retained as a legacy bundled asset.
- **Coastal cliff scene** (`realism/coastal-cliff.glb`), Babylon.js Assets
  contributors, [source](https://github.com/BabylonJS/Assets/blob/master/meshes/MeshBlending/coastalCliff.glb),
  **CC BY 4.0** under the same repository license. Scene uses Poly Haven-named
  coastal-cliff, Namaqualand cliff, rock, moss and tree assets (Poly Haven CC0).
  Changes: normalized to 120 m width, repeated and rotated in coastal scenery.
  Imported textured environmental geometry, not a survey of the Indian coast.
- **Venice Sunset** (`realism/venice-sunset.hdr`), **Greg Zaal / Poly Haven**,
  [original](https://polyhaven.com/a/venice_sunset), **CC0 1.0**.
  1K HDR image mirrored in Three.js; converted at runtime to PMREM reflections.
  Used for environment lighting, not presented as a photograph of India.
- **Draco decoder**, Google, Apache 2.0; **Basis Universal transcoder**,
  Binomial LLC, Apache 2.0. Runtime files copied unchanged from Three.js 0.180.0
  `examples/jsm/libs/`; source licenses in `licenses/DRACO-APACHE-2.0.txt` and
  `licenses/BASIS-APACHE-2.0.txt`. These enable self-hosted compressed glTF without
  external decoder services.

## Optional user-imported geographic data

No measured survey or satellite imagery is bundled; Alpha 0.4 adds the OSM
district datasets described below. The GeoJSON
importer renders supplied WGS84 road centerlines, building footprints and water
polygons at their metric dimensions. Building heights without height/levels tags
are estimates. Source accuracy, currency and rights depend on the supplied file.
For OpenStreetMap exports: **© OpenStreetMap contributors**, available under the
[Open Database License](https://www.openstreetmap.org/copyright). Preserve that
attribution and any source-specific notices when distributing derived data.
Imported data is processed locally and is not uploaded or persisted.

## Alpha 0.4 — real city district databases

© OpenStreetMap contributors, **ODbL 1.0**. Derived geometry data, downloadable
GeoJSON, pinned sources and modification notices are published at
[`cities/README.md`](cities/README.md), [`cities/manifest.json`](cities/manifest.json)
and [`cities/sources.json`](cities/sources.json). Full license:
[`licenses/ODbL-1.0.md`](licenses/ODbL-1.0.md).

Eight bounded districts are installed, not complete cities. Delhi includes 457
real mapped building footprints and 1,056 road lines from the October 2026 Delhi
Atlas / Geofabrik OSM snapshot. Other districts contain roads only from the May
2020 Anvaka OSM archive. The 335-entry archive catalogue is metadata, not 335
installed cities. Default building heights, street widths, flat terrain, colours
and façade textures are estimates/visualization choices. There are no licensed
photogrammetry scans or detailed city landmark models added in this release.
Plaster colour maps are neutralized to greyscale at runtime before artistic
facade tinting; source texture files are preserved unchanged.

## Alpha 0.5 — optimized geometry and schematic detail

`models/concept-car-lod.glb` is a simplified derivative of the existing Car
Concept by **Eric Chadwick / Darmstadt Graphics Group**, **CC BY 4.0**, with the
same trademark notices and source attribution as the original above. Generated
with glTF Transform CLI 4.2.1, `simplify --ratio 0.25 --error 0.001`. It retains
PBR materials, textures, wheel nodes and interior geometry; some fine geometric
detail is reduced. The derivative contains 87,845 triangles versus 213,347 in
the source. Source/output SHA-256 and the exact command are recorded in
`models/lod-manifest.json`. This derivative is the runtime default; the original
is available through Settings and fetched only when requested.

The analytic sky uses the **Three.js Sky** implementation (Three.js MIT license),
not a photographed Indian sky or a real weather feed. Ground-contact shadows are
procedural approximations. Optional instanced windows on mapped footprints are
original schematic decoration with generic materials, not licensed city scans,
measured façade data or evidence of actual window placement. City geometry
remains governed by the ODbL notice above. Civilian mesh/animations remain
HVGirl under the existing CC BY 4.0 attribution; movement, outfit recoloring and
speed-dependent playback are game changes, not a new realistic human scan or
motion-captured sprint animation.

## Alpha 0.6 — licensed vegetation, wind and scarf

- **Pine Sapling Small** by **Rico Cilliers and Rob Tuytel**, **CC0 1.0**,
  [Poly Haven source](https://polyhaven.com/a/pine_sapling_small).
  Acquired from the [CC0 GitHub mirror](https://github.com/zuujis-cc0/polyhaven-models-nature-3),
  `pine_sapling_small/1k/` (eight files). Original Git blob identities, SHA-256
  hashes and byte sizes are in [`nature/sources.json`](nature/sources.json).
- Deployed derivative [`nature/pine-sapling.glb`](nature/pine-sapling.glb):
  **2,328,372 bytes**, **31,845 triangles across three variants**, versus 398,144
  source triangles. Simplified with glTF Transform CLI 4.2.1, ratio 0.08,
  error 0.003, then maps resized to 512 pixels. Bark, packed PBR maps, normals
  and alpha-masked needles remain. Recipe/output checksum:
  [`nature/manifest.json`](nature/manifest.json).
- Each variant is normalized independently at runtime. Nearby trees use
  instanced geometry and wind-deformed vertex/depth shaders. Farther grove
  trees are original procedural cone/trunk approximations. Groves are authored
  ornamental scenery near Jaipur's pocket garden and the northern composite
  road, **not native-species mapping, surveyed placements or city scans**.
  Other pre-existing procedural trees/palms remain schematic and static.
- Wind is a deterministic artistic gust field shared by grove foliage, rain
  drift and the player's scarf; no live weather feed or fluid simulation.
  The original 45-point scarf uses pinned Verlet integration and structural
  constraints. It is a small decorative cloth strip with a simple exclusion
  plane, **not a physical garment draped over a scanned body**. Existing
  HVGirl mesh/animations retain their CC BY 4.0 notices above.

The CC0 legal text is bundled in [`licenses/CC0-1.0.txt`](licenses/CC0-1.0.txt).

## Alpha 0.7 — fictional identities and procedural material detail

Aanya Verma, Meera Rao, Tara Singh, resident names/roles and mission text contacts
are fictional game identities, not real people or scans. The three playable
presets share the existing HVGirl rig/mesh and its CC BY 4.0 attribution above;
individual shirt/short/scarf colours are game changes. No new human/car/tree
models or externally sourced imagery were acquired for this release.

The fabric micro-weave and road/grass/rock/paving macro tint are original
procedural shader effects layered over existing materials; they are not fabric
scans or surveyed landscape colour. Existing ambientCG photographic source
textures remain unchanged and retain their CC0 provenance. The scarf was narrowed
and its attachment raised; its simulation remains a simple constrained strip.

## Alpha 0.8 — sandbox expansion and male selection

**Arjun Mehta** is a fictional identity on the previously bundled **Cesium Man**
(`models/human.glb`), © 2017 Cesium, **CC BY 4.0**. The distinct male skinned mesh
is now selectable alongside the three HVGirl identities. Its original texture,
Cesium mark and trademark/legal notice are retained; no endorsement is implied.
Runtime changes: skeleton-safe clone, normalized height/orientation, suit tint,
one source locomotion clip retimed/paused for movement/idle and small game attack
poses. It is not a real person's likeness or a photoreal scan. Original source
hashes and legal links remain in `models/manifest.json` and the notice above.

The **Roadster Bike**, **Rotor Helicopter**, sci-fi stun prop/beam, 56 shopfronts,
coins, grass blades, mountain heightfields and cloud shader are **original
procedural game content**. No helicopter/bike/weapon scan or third-party vehicle
asset was acquired for this release; these are simple arcade representations,
not replicas of a real manufacturer or realistic weapon systems. Shop names,
inventory and coordinates are fictional, not real surveyed businesses or shops.
The new ridges reuse the existing licensed ambientCG rock maps; original sources
remain unchanged. Grass uses instanced procedural blades and the existing
photographic terrain material, not a new botanical scan. Clouds extend the
analytic sky with original artistic noise, not satellite data or live weather.

The phone tracks the **in-game player**, not the device owner; it does not request
geolocation. The original Workers/Pages geolocation-denying Permissions-Policy
is unchanged. Coins are local fictional points, not money or a financial asset.

## Alpha 0.9 — original airport & river frontier

All added mesh generation in `src/frontier.js` is **original procedural game
content**: ten fixed-wing variants, motorboat, sunglasses-wearing Veer civilian,
jointed shopkeepers, medic, uniformed fictional officers, hospital exterior,
airport/tower/runway, patrol vehicles, oak-like trees, and five sci-fi handheld
prop silhouettes with 20 finishes each. **No new third-party model, image,
real-brand car, scanned human, botanical oak asset, realistic gun asset, airline
livery, real shop, or real airport data was acquired.** The 100 equipment entries
are cosmetic/shape variants sharing nonlethal game mechanics, not 100 real guns.
PBR materials, water ripple normals and tree sway are artistic shaders rather
than evidence of scanned surfaces, real fluid dynamics or lifelike skin.

The existing licensed Concept GT / HVGirl / Cesium Man and CC0 photographic
pine assets retain their sources, hashes and notices above. The original Veer
and staff geometry are separate from those source meshes. His movement is
procedural joint animation, not a downloaded motion-capture clip. No real
person's identity or likeness is represented. Police are fictional: no agency
insignia or claim of association with Indian police. Shops and hospital are
fictional staffed exteriors, not surveyed businesses or enterable scanned sites.

The playable corridor is now 50,000 × 3,000 game metres, **not a geographic map
of India**. Dense towns remain in the original central eight kilometres; new
terrain is flat/sparse. Prior invented mountains and coastal-cliff placements
are disabled, while their historical source assets/notices are retained.
Sixteen named reaches honour major river names along one invented navigable
channel. They are not accurate river courses, watershed data, a complete list
of Indian rivers or statements about national boundaries. No new hydrology,
airport, merchant or terrain survey dataset has been added to the separately
credited OSM data. Physics, police, flight and treatment are arcade mechanics,
not training systems, medical advice or realistic simulations.

## Alpha 0.10 — mobile car derivative and lightweight render layers

`models/concept-car-mobile.glb` is a further derivative of the previously bundled
`models/concept-car-lod.glb`, ultimately **Car Concept** by **Eric Chadwick /
Darmstadt Graphics Group**, **CC BY 4.0**, with original source credits and legal
marks retained as above. This is not a new original car or a new purchased asset.
Changes: glTF-Transform CLI 4.3.0 simplification (ratio 0.12, error 0.02), images
resized to 256px and WebP quality 72. Result: **25,067 triangles**, **1,963,796
bytes**, SHA-256 `1b6dea9e4d4466c1166b2797a3b1c8e3c62e20ef2272767505786aeda4f1d692`.
`models/performance.json` pins the input/output hashes; the optional reproducible
pipeline is `scripts/build-mobile-car.sh`. Runtime batching preserves material
textures, UV0/UV1, tangents and independent wheel pivots; material properties are
simplified in the Performance preset. Full source variants remain available.

Mobile town proxy meshes, shader windows, pooled road markings, workload
governor and cadence monitor are original implementation work, not new scans or
survey data. Proxy town buildings deliberately omit ornaments and use the same
existing fictional colliders. Lower graphics/actor/tree/shadow budgets are
intentional performance tradeoffs, not claims of equal visual fidelity or a
zero-lag/native engine. No new external source model, image or hydrology data was
acquired for this update. Existing human/tree/material licenses remain unchanged.

## Alpha 0.11 — lobby and illustrative architectural/material work

No new third-party source asset or map extract was acquired. The live character
studio uses the **same existing** original Veer, CC BY 4.0 HVGirl / Babylon.js and
CC BY 4.0 Cesium Man models and the same local outfit colours. All original legal
mark notices above remain applicable. Lobby previews are not scanned people.
Cuffs, fingertips, watch and shoe details on the original jointed model, the
studio stage and contact-shadow disc are authored procedural additions.

Mapped footprints and tagged/estimated heights retain their existing OSM/ODbL
provenance. Plaster/brick palette choices, window sills/lintels, door panels and
rooftop tanks are **illustrative additions**, not surveyed façade data. Shops,
signs, awnings and merchandise are fictional, not real merchants or interiors.
Ground/road refinements use the existing ambientCG CC0 maps, with original
procedural surface wear. Water uses original PBR shader code and the existing
HDR environment; it is not surveyed water depth, ray-traced reflection or a
physical fluid simulation. No new claim to photographic or geographic accuracy
is made by these render enhancements.

## Alpha 0.12 — original landscape studio, detailed preview rig and gestures

The explorer atelier, inlaid turntable, tiled floor, portal frames, display
plinths, planters and fictional skyline relief in `src/lobby-stage.js` are
original procedural geometry. The detailed Veer studio-only preview is original
geometry with independent elbow, wrist, knee and head joints, facial/garment
trim, fingers, watch and shoe detail. It uses the original procedural fabric
shader, not new photographic skin or a scanned human asset. The lightweight
in-world Veer remains separate. No new external model/image/source was acquired.

The four other character identities still use the previously credited CC BY 4.0
HVGirl / Babylon.js and Cesium Man sources, with the existing legal marks and
licenses retained. The new pose controller manipulates **instance-owned** bones;
it does not replace their source art or claim new motion capture. Female
Celebrate uses the existing Samba animation. Cesium reuses its existing clip.
Explorer, Wave, Salute and Thinking are original procedural gesture controls.
Studio lighting uses the already bundled environment under its existing license;
the studio contact-shadow disc is artistic, not a real-time shadow capture.

## Alpha 0.13 original world expansion

`src/model-kit.js`, `src/aircraft-models.js`, `src/road-vehicles.js`,
`src/advanced-world.js` and `src/wildlife.js` generate original procedural geometry
for this project: twelve fictional airframes (including two fighter-style jets),
five fictional road-car bodies, patrol SUV trim, animal rigs, towers, school
campuses, villa/furnishings, forests and restricted compound. No third-party
model, photo, logo, military identity or real building scan was added for this
release. Buildings reuse the previously credited bundled ambientCG surfaces;
existing licensed characters/hero car retain their original notices above.
The stylized monkey/dog and aircraft/car models are not scans or branded replicas.
The villa, school names, Meridian quarter, Sundar park and Falcon Base are invented
places, not additions to the real-city OSM datasets. The SVG coin icon and
canvas-generated site signs are authored game UI/geometry.

## Alpha 0.14 original gameplay systems

Road graph/traffic, patrol routing/heat, the linked mission board, road-control
proxy signs and schema-v1 local saves are original repository code. Ambient
traffic and police reuse the original fictional road-car archetypes from 0.13;
no new external model, brand, photo, API, remote service or dependency was added.
Signals/stop signs and vehicle proxies are generated geometry; mission sounds
are short Web Audio oscillator cues, not music or downloaded recordings.
