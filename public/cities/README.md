# Real city district data — sources and limitations

© OpenStreetMap contributors. This derived geometry database is made available
under the Open Database License (ODbL) 1.0:
https://opendatacommons.org/licenses/odbl/1-0/
Full license: [/licenses/ODbL-1.0.md](/licenses/ODbL-1.0.md).
Any rights in individual database contents are licensed under the Database
Contents License: https://opendatacommons.org/licenses/dbcl/1-0/ .
This data license applies to the city geometry database, not automatically to
the application code or separately licensed artwork.

These are **eight bounded neighbourhoods**, not complete city maps and not all
Indian cities. Download the self-hosted GeoJSON below to obtain the actual
machine-readable derived data used to render the scene. `manifest.json` records
per-file SHA-256, coverage, source blob IDs, checksums, dates and original bounds.

| District | Roads | Mapped buildings | Snapshot | Download |
|---|---:|---:|---|---|
| Bengaluru | 515 | 0 | 2020-05-01 | [bengaluru.geojson](bengaluru.geojson) |
| Chennai | 407 | 0 | 2020-05-01 | [chennai.geojson](chennai.geojson) |
| Delhi | 1056 | 457 | 2026-10-15 | [delhi.geojson](delhi.geojson) |
| Jaipur | 316 | 0 | 2020-05-01 | [jaipur.geojson](jaipur.geojson) |
| Kolkata | 391 | 0 | 2020-05-01 | [kolkata.geojson](kolkata.geojson) |
| Lucknow | 223 | 0 | 2020-05-01 | [lucknow.geojson](lucknow.geojson) |
| Mumbai | 408 | 0 | 2020-05-01 | [mumbai.geojson](mumbai.geojson) |
| Varanasi | 189 | 0 | 2020-05-01 | [varanasi.geojson](varanasi.geojson) |

## Archive roads

Source: https://github.com/anvaka/index-large-cities , `gh-pages` tree
`dc0a2bd51ad7ec6a913023748cb4ab3f2b6a088d`.
The project's README identifies OpenStreetMap/Overpass as the data source and
ODbL as the governing map-data license. Its source-code license is separate from
that database license. The original query selected driveable highway classes,
residential/service roads and tracks. The compact protobuf preserves geometry
but **not road names, classes, widths, buildings or per-way OSM IDs**.
Snapshots used here were captured on 1 May 2020. They are historical, incomplete
and potentially inaccurate—not live or verified current streets.

Modifications: decode archived node/way geometry; clip street segments to a
1.8 km square around a chosen centre using Liang–Barsky intersection clipping;
round coordinates to seven decimal places; assign synthetic feature IDs and
uniform 6 m visual widths. No invented buildings are added. Float32 coordinates
in the original archive limit precision to roughly metre scale in India.
The game may visually join intersecting roads at ground level; bridge layers,
one-way rules and elevations are absent from these archives.

`archive-index.json` lists **335 archive candidates**, not 335 playable packages,
not every Indian city, and not a promise of suitable street coverage. Only the
eight entries in `manifest.json` are installed. Panaji/Goa and Leh/Ladakh have
no package in this release. Archived municipality names are not authoritative
current administrative labels. No national boundary map is implied.

## Delhi footprint-based 3D

Source: https://github.com/argaurshar/delhi-map , pinned compressed GeoJSON blob
`fb4a3583a677648003d685b3423ed4a01caf8ea2`. Original project source manifest:
https://github.com/argaurshar/delhi-map/blob/main/public/data/manifest.json
and data notice:
https://github.com/argaurshar/delhi-map/blob/main/DATA_SOURCES.md .
The upstream geometry database is ODbL and was derived from the Geofabrik
Northern Zone OpenStreetMap snapshot dated 2026-10-15T20:21:00Z. No upstream
editorial histories, photographs, UI code or landmark prose were copied.

Modifications: select a 1.4 km window around Connaught Place; clip roads to the
window; retain complete building polygons strictly inside the window (edge
buildings are omitted, not falsely clipped); preserve polygon holes, source IDs,
OSM names, road classes and available height/storey tags. Only footprint and
road/water geometry is used. Building parts, green areas and POIs are excluded.

The 457 buildings are **schematic extrusions of mapped real footprints**, not
photogrammetry, detailed architectural/landmark models or surveyed replicas.
345 use a uniform **9.3 m default estimate**, 111 use storey-derived estimates
(3.1 m per storey), and one has an unverified OSM height tag. No measured-height
claim is made. All textures are generic separately licensed ambientCG materials;
façades, colors, roofs, lighting and terrain do not reproduce actual appearances.
Traffic/missions are disabled on real district maps. Data errors are possible.

## Reproduction / expansion

From the repository root, with Python 3 (standard library only):

```
python3 scripts/build-city-data.py
python3 scripts/build-city-data.py --city "Surat"
npm test
npm run build
```

The default builds these eight districts using committed pinned source IDs.
The single-city command adds one **road-only** archive district (approximate
median-node centre for cities without a curated centre). Validate the resulting
coverage and performance before deploying. It does not find building models.
Original citywide archives are cached in `.cache/cities/`, excluded from Git.
No downloads or API credentials are needed by Cloudflare builds or during play;
playable GeoJSON is self-hosted and fetched only when that city is selected.
Sources can be missing or stale; no live Overpass service is contacted.
