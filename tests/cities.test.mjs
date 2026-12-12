import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import crypto from "node:crypto";
import {
  CITY_DISTRICTS,
  CITY_ARCHIVE,
  loadCityDistrict,
  filterCityArchive,
} from "../src/city-data.js";
import {
  intersectsBuilding,
  geoSurfaceAt,
  unproject,
  nearestGeoRoad,
} from "../src/geodata.js";
const fetcher = async (url) => new Response(fs.readFileSync("public" + url));
for (const city of CITY_DISTRICTS)
  test(`${city.name}: bundled snapshot validates with safe metric spawn and correct coverage`, async () => {
    const bytes = fs.readFileSync("public" + city.url);
    assert.equal(bytes.length, city.bytes);
    assert.equal(
      crypto.createHash("sha256").update(bytes).digest("hex"),
      city.sha256,
    );
    const d = await loadCityDistrict(city.id, { fetcher });
    assert.equal(d.roads.length, city.roads);
    assert.equal(d.buildings.length, city.buildings);
    assert.equal(geoSurfaceAt(d, d.spawn.x, d.spawn.z), "road");
    assert.ok(
      !d.buildings.some((b) =>
        intersectsBuilding(d.spawn.x, d.spawn.z, b, 1.5),
      ),
    );
    const wgs = unproject(d, d.spawn.x, d.spawn.z);
    assert.ok(
      wgs.lon >= city.bounds[0] &&
        wgs.lon <= city.bounds[2] &&
        wgs.lat >= city.bounds[1] &&
        wgs.lat <= city.bounds[3],
    );
    assert.ok(
      d.extent.maxX - d.extent.minX > 1000 &&
        d.extent.maxX - d.extent.minX < 1900,
    );
    assert.equal(city.attribution, "© OpenStreetMap contributors");
    assert.equal(city.license, "ODbL-1.0");
    for (const source of city.sources) {
      assert.match(source.blob, /^[a-f0-9]{40}$/);
      assert.match(source.sha256, /^[a-f0-9]{64}$/);
    }
  });
test("Delhis mapped buildings distinguish estimated heights from a recorded height tag", async () => {
  const d = await loadCityDistrict("delhi", { fetcher });
  assert.equal(d.buildings.length, 457);
  assert.equal(
    d.buildings.filter((b) => b.heightSource.includes("Default")).length,
    345,
  );
  assert.equal(
    d.buildings.filter((b) => b.heightSource.includes("storeys")).length,
    111,
  );
  assert.equal(
    d.buildings.filter((b) => b.heightSource.includes("height tag")).length,
    1,
  );
  assert.ok(d.roads.some((r) => r.name.includes("Janpath")));
  assert.ok(nearestGeoRoad(d, d.spawn.x, d.spawn.z).distance < 0.1);
});
test("archive candidates are not represented as playable installed city packages", () => {
  assert.equal(CITY_ARCHIVE.length, 335);
  assert.ok(CITY_DISTRICTS.length >= 8);
  assert.equal(filterCityArchive("", true).length, CITY_DISTRICTS.length);
  assert.ok(filterCityArchive("surat").some((r) => !r.district));
  assert.equal(
    filterCityArchive("bengaluru", true)[0].district.id,
    "bengaluru",
  );
  assert.equal(filterCityArchive("no matching city").length, 0);
});
test("loader rejects missing, corrupted, mis-sized and unknown city data", async () => {
  await assert.rejects(loadCityDistrict("goa"), /not installed/);
  await assert.rejects(
    loadCityDistrict("delhi", {
      fetcher: async () => new Response("", { status: 404 }),
    }),
    /unavailable/,
  );
  await assert.rejects(
    loadCityDistrict("delhi", { fetcher: async () => new Response("{}") }),
    /size check/,
  );
  const bytes = fs.readFileSync("public/cities/delhi.geojson");
  bytes[0] = 0;
  await assert.rejects(
    loadCityDistrict("delhi", { fetcher: async () => new Response(bytes) }),
    /checksum/,
  );
});
test("ODbL source/download notices are published", () => {
  assert.match(
    fs.readFileSync("public/cities/README.md", "utf8"),
    /OpenStreetMap contributors/,
  );
  assert.ok(fs.statSync("public/licenses/ODbL-1.0.md").size > 10000);
});
