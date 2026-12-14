import * as THREE from "three";
import { modelKit, pbr } from "./model-kit.js";

export const AIRFRAMES = [
  { shape: "trainer", span: 10, length: 8, engines: 1, high: true },
  { shape: "twin", span: 14, length: 10, engines: 2, high: false },
  { shape: "cargo", span: 20, length: 15, engines: 2, high: true },
  { shape: "regional", span: 22, length: 20, engines: 2, jet: true },
  {
    shape: "floatplane",
    span: 13,
    length: 10,
    engines: 1,
    high: true,
    floats: true,
  },
  { shape: "medical", span: 16, length: 13, engines: 2, high: false },
  { shape: "biplane", span: 9, length: 8, engines: 1, biplane: true },
  { shape: "airliner", span: 28, length: 27, engines: 2, jet: true },
  { shape: "sport", span: 8, length: 7, engines: 1, high: false },
  {
    shape: "business",
    span: 17,
    length: 17,
    engines: 2,
    jet: true,
    rear: true,
  },
  {
    shape: "delta-fighter",
    span: 10,
    length: 15,
    engines: 1,
    jet: true,
    fighter: true,
  },
  {
    shape: "twin-fin-fighter",
    span: 13,
    length: 18,
    engines: 2,
    jet: true,
    fighter: true,
    twinFin: true,
  },
];

// Twelve authored silhouettes, not copies of manufacturer / military aircraft.
export function buildAircraft(data, index) {
  const spec = AIRFRAMES[index] || AIRFRAMES[0],
    k = modelKit(),
    { root, box, oval, cylinder, panel } = k;
  const paint = pbr(data.color, 0.35, 0.35),
    white = pbr(spec.fighter ? 0x7b8d91 : 0xd6ddd7, 0.42, 0.15),
    dark = pbr(0x263038, 0.78),
    glass = pbr(0x254d60, 0.13, 0.35),
    metal = pbr(0x929b9a, 0.3, 0.65);
  const length = spec.length,
    bodyY = spec.fighter ? 1.8 : 2.2,
    rad = spec.fighter ? 0.65 : spec.shape === "airliner" ? 1.25 : 0.8;
  oval(rad, rad, length * 0.39, 0, bodyY, 0, white);
  const nose = k.mesh(
    new THREE.ConeGeometry(rad, length * 0.22, 20),
    white,
    0,
    bodyY,
    -length * 0.42,
  );
  nose.rotation.x = -Math.PI / 2;
  const tail = oval(
    rad * 0.48,
    rad * 0.55,
    length * 0.15,
    0,
    bodyY,
    length * 0.39,
    paint,
  );
  oval(
    rad * 0.85,
    rad * 0.65,
    spec.fighter ? 1.5 : 1.15,
    0,
    bodyY + rad * 0.7,
    -length * 0.2,
    glass,
  );
  const wingY = bodyY + (spec.high ? 0.45 : -0.35);
  const half = spec.span / 2;
  const wing = spec.fighter
    ? [
        [-0.5, -length * 0.12],
        [-half, length * 0.2],
        [-half * 0.8, length * 0.28],
        [0.5, length * 0.05],
        [half * 0.8, length * 0.28],
        [half, length * 0.2],
        [0.5, -length * 0.12],
      ]
    : [
        [-0.7, -1.1],
        [-half, spec.jet ? 2 : 0],
        [-half, 2.1],
        [-0.6, 1.2],
        [0.6, 1.2],
        [half, 2.1],
        [half, spec.jet ? 2 : 0],
        [0.7, -1.1],
      ];
  panel(wing, 0.14, wingY, paint);
  if (spec.biplane) {
    panel(wing, 0.14, bodyY + 1.2, paint);
    for (const x of [-3, 3]) box(0.06, 1.5, 0.08, x, bodyY + 0.45, 0.3, metal);
  }
  if (!spec.fighter)
    panel(
      [
        [-0.3, length * 0.28],
        [-spec.span * 0.2, length * 0.37],
        [-spec.span * 0.2, length * 0.44],
        [0, length * 0.4],
        [spec.span * 0.2, length * 0.44],
        [spec.span * 0.2, length * 0.37],
        [0.3, length * 0.28],
      ],
      0.12,
      bodyY + 0.4,
      paint,
    );
  const fins = spec.twinFin ? [-0.65, 0.65] : [0];
  for (const x of fins) {
    const f = box(
      0.12,
      spec.fighter ? 1.7 : 2,
      1.8,
      x,
      bodyY + 1,
      length * 0.35,
      paint,
    );
    f.rotation.x = -0.28;
    if (spec.twinFin) f.rotation.z = x * 0.35;
  }
  const props = [],
    exhausts = [];
  for (let i = 0; i < spec.engines; i++) {
    const x =
        spec.engines === 1
          ? 0
          : (i ? 1 : -1) * (spec.rear ? 1.1 : spec.fighter ? 0.55 : half * 0.4),
      z = spec.jet
        ? spec.rear
          ? length * 0.29
          : spec.fighter
            ? length * 0.4
            : -0.3
        : -length * 0.22;
    const engine = oval(
      spec.jet ? 0.45 : 0.35,
      0.4,
      spec.jet ? 1.2 : 0.8,
      x,
      bodyY - 0.45,
      z,
      paint,
    );
    if (spec.jet) {
      const nozzle = cylinder(0.32, 0.35, x, bodyY - 0.45, z + 0.95, dark);
      nozzle.rotation.x = Math.PI / 2;
      const glow = pbr(0xd58c53, 0.6);
      glow.emissive = new THREE.Color(0xca6035);
      glow.emissiveIntensity = 0.5;
      const flame = oval(0.22, 0.22, 0.45, x, bodyY - 0.45, z + 1.2, glow);
      exhausts.push(flame);
      if (spec.fighter)
        box(
          0.3,
          0.5,
          1.4,
          x * (spec.engines === 1 ? 1 : 1.6),
          bodyY - 0.55,
          -1.4,
          dark,
        );
    } else {
      const prop = new THREE.Group();
      prop.position.set(x, bodyY - 0.45, z - 0.85);
      root.add(prop);
      for (const a of [0, Math.PI / 2]) {
        const blade = box(0.1, 2.1, 0.06, 0, 0, 0, dark, prop);
        blade.rotation.z = a;
      }
      props.push(prop);
    }
  }
  const wheels = [];
  for (const [x, z] of [
    [-1, 1.4],
    [1, 1.4],
    [0, -length * 0.25],
  ]) {
    box(0.07, 1, 0.07, x, 0.85, z, metal);
    const wheel = cylinder(0.32, 0.2, x, 0.32, z, dark);
    wheel.rotation.z = Math.PI / 2;
    wheels.push(wheel);
    const hub = cylinder(0.15, 0.22, x, 0.32, z, metal);
    hub.rotation.z = Math.PI / 2;
  }
  if (spec.floats)
    for (const x of [-1.5, 1.5]) {
      oval(0.32, 0.35, 3.3, x, 0.37, 0, metal);
      for (const z of [-1, 1]) box(0.06, 1.3, 0.06, x, 1, z, metal);
    }
  if (!spec.fighter)
    for (const side of [-1, 1])
      for (let i = 0; i < Math.min(16, Math.floor(length / 1.2)); i++)
        box(
          0.035,
          0.25,
          0.3,
          side * rad,
          bodyY + 0.15,
          -length * 0.18 + i * 0.8,
          glass,
        );
  for (const x of [-half, half])
    box(
      0.08,
      0.08,
      0.2,
      x,
      wingY + 0.18,
      1,
      pbr(x < 0 ? 0xba4c3b : 0x6ea97a, 0.5),
    );
  box(0.012, 0.4, 0.6, 0, bodyY + rad + 0.15, length * 0.14, metal);
  const pivots = [...props, ...wheels, ...exhausts];
  k.finish(pivots);
  root.name = data.name;
  root.userData = {
    wheels,
    propellers: props,
    exhausts,
    paints: [paint],
    vehicleType: data.id,
    aircraft: true,
    airframe: spec.shape,
    jet: !!spec.jet,
    fighter: !!spec.fighter,
  };
  return root;
}
