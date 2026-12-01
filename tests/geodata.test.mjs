import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import * as THREE from "three";
import { metricBoxUV } from "../src/materials.js";
import {
  parseGeoJSON,
  geoSurfaceAt,
  intersectsBuilding,
  unproject,
} from "../src/geodata.js";
const feature = (type, coordinates, properties) => ({
  type: "Feature",
  geometry: { type, coordinates },
  properties,
});
const collection = (features) => ({ type: "FeatureCollection", features });
const road = feature(
  "LineString",
  [
    [80.94, 26.84],
    [80.94, 26.85],
  ],
  { highway: "residential" },
);
const rectangle = (x, z, size) => [
  { x, z },
  { x: x + size, z },
  { x: x + size, z: z + size },
  { x, z: z + size },
  { x, z },
];
test("local projection preserves real metres, north orientation and inverse coordinates", () => {
  const d = parseGeoJSON(collection([road]));
  assert.equal(d.roads.length, 1);
  assert.ok(
    d.extent.maxZ - d.extent.minZ > 1100 &&
      d.extent.maxZ - d.extent.minZ < 1120,
  );
  assert.equal(geoSurfaceAt(d, 0, 0), "road");
  const c = unproject(d, 0, d.roads[0].points[0].z);
  assert.ok(Math.abs(c.lat - 26.84) < 1e-9);
  assert.equal(c.lon, 80.94);
});
test("rejects oversized, projected, malformed and untagged datasets", () => {
  for (const data of [
    {},
    collection([
      feature(
        "LineString",
        [
          [0, 0],
          [1, 1],
        ],
        { highway: "primary" },
      ),
    ]),
    collection([
      feature(
        "LineString",
        [
          [300, 0],
          [301, 1],
        ],
        { highway: "primary" },
      ),
    ]),
    collection([
      feature(
        "LineString",
        [
          [80, 26],
          [80.001, 26],
        ],
        {},
      ),
    ]),
  ])
    assert.throws(() => parseGeoJSON(data));
});
test("polygon collisions preserve holes and radius near footprint boundaries", () => {
  const b = { rings: [rectangle(0, 0, 20), rectangle(5, 5, 10)] };
  assert.ok(intersectsBuilding(2, 2, b));
  assert.ok(!intersectsBuilding(10, 10, b));
  assert.ok(intersectsBuilding(-0.2, 3, b, 0.3));
  assert.ok(!intersectsBuilding(-2, 3, b, 0.3));
});
test("reads building height, multipolygons, multiline roads and water", () => {
  const d = parseGeoJSON(
    collection([
      road,
      feature(
        "MultiLineString",
        [
          [
            [80.941, 26.84],
            [80.942, 26.84],
          ],
        ],
        { highway: "footway" },
      ),
      feature(
        "MultiPolygon",
        [
          [
            [
              [80.941, 26.841],
              [80.942, 26.841],
              [80.942, 26.842],
              [80.941, 26.841],
            ],
          ],
        ],
        { building: "yes", height: "30 ft" },
      ),
      feature(
        "Polygon",
        [
          [
            [80.943, 26.843],
            [80.944, 26.843],
            [80.944, 26.844],
            [80.943, 26.843],
          ],
        ],
        { natural: "water" },
      ),
    ]),
  );
  assert.equal(d.roads.length, 2);
  assert.equal(d.roads[1].width, 3);
  assert.ok(Math.abs(d.buildings[0].height - 9.144) < 1e-6);
  assert.equal(d.waters.length, 1);
});
test("box UVs repeat at metric scale rather than stretching along an 8 km road", () => {
  const g = new THREE.BoxGeometry(19, 0.08, 8000);
  metricBoxUV(g, 3);
  const uv = g.attributes.uv;
  let max = 0;
  for (let i = 0; i < uv.count; i++) max = Math.max(max, Math.abs(uv.getY(i)));
  assert.ok(max > 1300);
  g.dispose();
});
test("all licensed realism assets match pinned deployed checksums and fit Cloudflare limits", () => {
  const manifest = JSON.parse(fs.readFileSync("public/realism/manifest.json"));
  assert.equal(manifest.length, 22);
  for (const a of manifest) {
    const b = fs.readFileSync(a.output);
    assert.equal(b.length, a.bytes);
    assert.equal(crypto.createHash("sha256").update(b).digest("hex"), a.sha256);
    assert.ok(b.length < 25 * 1024 * 1024);
    assert.match(a.blob, /^[a-f0-9]{40}$/);
  }
  const b = fs.readFileSync("public/realism/civilian.glb");
  const d = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  assert.ok(d.skins.length);
  for (const name of ["Idle", "Walking", "WalkingBack"])
    assert.ok(d.animations.some((a) => a.name === name));
});
