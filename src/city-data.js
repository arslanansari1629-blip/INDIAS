import districts from "../public/cities/manifest.json" with { type: "json" };
import archive from "../public/cities/archive-index.json" with { type: "json" };
import { parseGeoJSON, GEO_LIMITS } from "./geodata.js";
export const CITY_DISTRICTS = Object.freeze(districts);
export const CITY_ARCHIVE = Object.freeze(archive);
export async function loadCityDistrict(id, { signal, fetcher = fetch } = {}) {
  const entry = CITY_DISTRICTS.find((city) => city.id === id);
  if (!entry)
    throw Error(
      "This city district is not installed. Use the preparation tool or import a licensed GeoJSON file.",
    );
  const response = await fetcher(entry.url, { signal });
  if (!response.ok)
    throw Error(
      `City data unavailable (${response.status}). The current world has not changed.`,
    );
  const bytes = await response.arrayBuffer();
  if (bytes.byteLength !== entry.bytes || bytes.byteLength > GEO_LIMITS.bytes)
    throw Error(
      "City data size check failed. Please rebuild or reload the site.",
    );
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  const checksum = Array.from(new Uint8Array(hash), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  if (checksum !== entry.sha256)
    throw Error(
      "City data checksum failed. The current world has not changed.",
    );
  const map = parseGeoJSON(new TextDecoder().decode(bytes), entry.name);
  if (
    map.roads.length !== entry.roads ||
    map.buildings.length !== entry.buildings
  )
    throw Error("City coverage does not match its manifest.");
  return {
    ...map,
    cityId: entry.id,
    source: entry.attribution,
    metadata: entry,
  };
}
export function filterCityArchive(query = "", installedOnly = false) {
  const installed = new Map(CITY_DISTRICTS.map((d) => [d.id, d]));
  const rows = CITY_ARCHIVE.map((row) => {
    const id =
      row.name === "Bangalore"
        ? "bengaluru"
        : row.name.toLowerCase().replaceAll(" ", "-");
    const district = installed.get(id);
    return { ...row, id, name: district?.name || row.name, district };
  });
  return rows.filter(
    (row) =>
      (!installedOnly || row.district) &&
      `${row.name} ${row.sourceName}`
        .toLowerCase()
        .includes(query.toLowerCase().trim()),
  );
}
