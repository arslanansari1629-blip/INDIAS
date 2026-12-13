import { EQUIPMENT } from "./frontier.js";
// Local, fictional game economy. No real money, online trading, or real-world merchants.
const TYPES = [
  "cars",
  "bikes",
  "aviation",
  "sport",
  "food",
  "clothes",
  "repair",
  "equipment",
];
const TITLES = [
  "Motor Exchange",
  "Two Wheel Works",
  "Rotor Club",
  "Sparring Supplies",
  "Chai Corner",
  "Outfit Studio",
  "Roadside Workshop",
  "Adventure Outfitters",
];
export function buildShops(regions) {
  return regions.flatMap((region) =>
    TYPES.map((type, i) => ({
      id: `${region.id}-${type}`,
      type,
      name: `${region.name} ${TITLES[i]}`,
      region: region.id,
      x: (i < 4 ? -1 : 1) * 208,
      z: region.z + [-120, -40, 40, 120][i % 4],
      entranceX: (i < 4 ? -1 : 1) * 198,
    })),
  );
}
export const OFFERS = {
  cars: [{ id: "paint", name: "Fresh paint service", price: 40 }],
  bikes: [{ id: "bike", name: "Roadster bike garage unlock", price: 120 }],
  aviation: [
    { id: "helicopter", name: "Rotor helicopter garage unlock", price: 350 },
  ],
  sport: [{ id: "gloves", name: "Sparring gloves", price: 50 }],
  food: [{ id: "meal", name: "Meal · restore health", price: 15 }],
  clothes: [{ id: "outfit", name: "Saffron shirt dye", price: 30 }],
  repair: [{ id: "repair", name: "Recovery & tune-up", price: 25 }],
  equipment: [
    ...EQUIPMENT,
    { id: "blaster", name: "Sci-fi stun blaster · nonlethal", price: 180 },
  ],
};
export function createWallet(saved = {}) {
  return {
    coins: Number.isSafeInteger(saved.coins)
      ? Math.max(0, Math.min(1e8, saved.coins))
      : 100,
    claims: Array.isArray(saved.claims)
      ? [
          ...new Set(
            saved.claims.filter((s) => typeof s === "string" && s.length < 100),
          ),
        ].slice(0, 5000)
      : [],
    owned: Array.isArray(saved.owned)
      ? [
          ...new Set(
            saved.owned.filter((s) =>
              [
                "bike",
                "helicopter",
                "gloves",
                "blaster",
                ...EQUIPMENT.map((e) => e.id),
              ].includes(s),
            ),
          ),
        ]
      : [],
  };
}
export function awardCoins(wallet, id, amount) {
  if (
    wallet.claims.includes(id) ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  )
    return 0;
  wallet.claims.push(id);
  wallet.coins = Math.min(1e8, wallet.coins + amount);
  return amount;
}
export function purchase(wallet, type, id) {
  const offer = OFFERS[type]?.find((item) => item.id === id);
  if (!offer) return { ok: false, reason: "Unknown item" };
  if (wallet.owned.includes(id)) return { ok: false, reason: "Already owned" };
  if (wallet.coins < offer.price)
    return { ok: false, reason: "Not enough coins" };
  wallet.coins -= offer.price;
  if (
    [
      "bike",
      "helicopter",
      "gloves",
      "blaster",
      ...EQUIPMENT.map((e) => e.id),
    ].includes(id)
  )
    wallet.owned.push(id);
  return { ok: true, offer };
}
export function nearestShop(shops, x, z, radius = 10) {
  return (
    shops
      .filter((s) => Math.hypot(s.entranceX - x, s.z - z) < radius)
      .sort(
        (a, b) =>
          Math.hypot(a.entranceX - x, a.z - z) -
          Math.hypot(b.entranceX - x, b.z - z),
      )[0] || null
  );
}
export function makePickups(regions) {
  return regions.flatMap((r) =>
    Array.from({ length: 8 }, (_, i) => ({
      id: `token-${r.id}-${i}`,
      x: i % 2 ? 6 : -6,
      z: r.z - 140 + i * 40,
    })),
  );
}
export function attackTarget(
  actors,
  position,
  heading,
  range,
  blocked = () => false,
) {
  const fx = -Math.sin(heading),
    fz = -Math.cos(heading);
  return (
    actors
      .filter((a) => a.mesh.visible && !a.mesh.userData.stunRemaining)
      .map((a) => ({
        actor: a,
        distance: Math.hypot(
          a.mesh.position.x - position.x,
          a.mesh.position.z - position.z,
        ),
      }))
      .filter(
        ({ actor: a, distance: d }) =>
          d <= range &&
          ((a.mesh.position.x - position.x) * fx +
            (a.mesh.position.z - position.z) * fz) /
            (d || 1) >
            -0.1 &&
          !blocked(a.mesh.position),
      )
      .sort((a, b) => a.distance - b.distance)[0]?.actor || null
  );
}
