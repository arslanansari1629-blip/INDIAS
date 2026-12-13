// Fictional identities sharing the licensed stylized civilian rig, not scanned people.
export const CHARACTERS = [
  {
    id: "veer",
    name: "Veer Anand",
    role: "Explorer · original jointed model",
    body: "original",
    shirt: "#496d79",
    trousers: "#293944",
    scarf: "#c99b59",
  },
  {
    id: "arjun",
    name: "Arjun Mehta",
    role: "Pilot · licensed male rig",
    body: "male",
    shirt: "#b6bec3",
    trousers: "#354047",
    scarf: "#c99b59",
  },
  {
    id: "aanya",
    name: "Aanya Verma",
    role: "Travel photographer",
    shirt: "#9d6a49",
    trousers: "#354047",
    scarf: "#c99b59",
  },
  {
    id: "meera",
    name: "Meera Rao",
    role: "Landscape researcher",
    shirt: "#627e76",
    trousers: "#303d46",
    scarf: "#cfaa80",
  },
  {
    id: "tara",
    name: "Tara Singh",
    role: "Road-trip storyteller",
    shirt: "#934d4e",
    trousers: "#35394e",
    scarf: "#8eb0a1",
  },
];
export const validColor = (value) =>
  typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
export function createProfile(saved = {}) {
  const active = CHARACTERS.some((c) => c.id === saved.character)
    ? saved.character
    : "aanya";
  const wardrobes = {};
  for (const c of CHARACTERS) {
    const old = saved.wardrobes?.[c.id] || {};
    wardrobes[c.id] = Object.fromEntries(
      ["shirt", "trousers", "scarf"].map((key) => [
        key,
        validColor(old[key])
          ? old[key]
          : key === "shirt" && c.id === active && validColor(saved.outfit)
            ? saved.outfit
            : c[key],
      ]),
    );
  }
  return { active, wardrobes };
}
const names = [
  "Kavya",
  "Nisha",
  "Riya",
  "Isha",
  "Sana",
  "Diya",
  "Anika",
  "Pooja",
  "Neha",
  "Avni",
  "Zoya",
  "Mahi",
  "Ira",
  "Sia",
  "Leela",
  "Naina",
  "Aditi",
  "Reva",
];
const surnames = ["Sharma", "Rao", "Verma", "Kapoor", "Das", "Patel", "Khan"];
export function residentIdentity(region, index) {
  const seed = [...region].reduce((n, c) => n + c.charCodeAt(0), 0),
    i = Math.abs(Math.trunc(index));
  const civilians = CHARACTERS.filter((c) => !c.body);
  const preset = civilians[(seed + i) % civilians.length];
  return {
    id: `${region}-resident-${i}`,
    name: `${names[i % names.length]} ${surnames[(seed + i) % surnames.length]}`,
    role: ["Local resident", "Shopkeeper", "Commuter"][(seed + i) % 3],
    shirt: preset.shirt,
    trousers: preset.trousers,
    scarf: preset.scarf,
  };
}
