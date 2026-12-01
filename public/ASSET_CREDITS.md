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
