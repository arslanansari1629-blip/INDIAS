// Deterministic artistic wind; units are nominal, not real weather measurements.
export function sampleWind(time = 0, x = 0, z = 0, strength = 1, rain = false) {
  const gust =
    0.72 +
    0.18 * Math.sin(time * 0.63 + x * 0.013) +
    0.1 * Math.sin(time * 1.71 + z * 0.009);
  const speed = Math.max(0, strength) * (rain ? 7 : 3.6) * Math.max(0.15, gust);
  const angle = 0.65 + 0.23 * Math.sin(time * 0.09);
  return {
    x: Math.cos(angle) * speed,
    z: Math.sin(angle) * speed,
    speed,
    gust,
  };
}
// A tiny pinned strip with structural/diagonal constraints. Not garment/body simulation.
export class ClothStrip {
  constructor(columns = 5, rows = 9) {
    this.columns = columns;
    this.rows = rows;
    this.points = [];
    this.constraints = [];
    this.accumulator = 0;
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const p = {
          x: (x / (columns - 1) - 0.5) * 0.14,
          y: 1.48 - (y / (rows - 1)) * 0.48,
          z: 0.19,
          px: 0,
          py: 0,
          pz: 0,
          pinned: y === 0,
        };
        p.px = p.x;
        p.py = p.y;
        p.pz = p.z;
        this.points.push(p);
      }
    const link = (a, b) => {
      const p = this.points[a],
        q = this.points[b];
      this.constraints.push({
        a,
        b,
        length: Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z),
      });
    };
    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        const i = y * columns + x;
        if (x) link(i, i - 1);
        if (y) link(i, i - columns);
        if (x && y) link(i, i - columns - 1);
        if (y > 1) link(i, i - columns * 2);
      }
  }
  step(delta, wind = { x: 0, z: 0 }, time = 0, speed = 0, iterations = 3) {
    this.accumulator = Math.min(0.05, this.accumulator + Math.max(0, delta));
    while (this.accumulator >= 1 / 60) {
      this.accumulator -= 1 / 60;
      for (let i = 0; i < this.points.length; i++) {
        const p = this.points[i];
        if (p.pinned) continue;
        const dx = (p.x - p.px) * 0.965,
          dy = (p.y - p.py) * 0.965,
          dz = (p.z - p.pz) * 0.965;
        p.px = p.x;
        p.py = p.y;
        p.pz = p.z;
        const flap = Math.sin(time * 5 + i * 0.45) * 0.35;
        p.x += dx + ((wind.x * 0.8 + flap) * 1) / 3600;
        p.y += dy - 2.8 / 3600;
        p.z +=
          dz + ((1 + Math.abs(wind.z) * 1.5 + speed * 0.6 + flap) * 1) / 3600;
      }
      for (let pass = 0; pass < iterations; pass++)
        for (const c of this.constraints) {
          const a = this.points[c.a],
            b = this.points[c.b],
            dx = b.x - a.x,
            dy = b.y - a.y,
            dz = b.z - a.z,
            length = Math.hypot(dx, dy, dz) || 1,
            scale = (length - c.length) / length;
          const weight = a.pinned ? 1 : b.pinned ? 1 : 0.5;
          if (!a.pinned) {
            a.x += dx * scale * weight;
            a.y += dy * scale * weight;
            a.z += dz * scale * weight;
          }
          if (!b.pinned) {
            b.x -= dx * scale * weight;
            b.y -= dy * scale * weight;
            b.z -= dz * scale * weight;
          }
        }
      for (const p of this.points) {
        if (!p.pinned) {
          p.z = Math.max(0.16, Math.min(0.85, p.z));
          p.x = Math.max(-0.65, Math.min(0.65, p.x));
          p.y = Math.max(0.4, Math.min(1.55, p.y));
        }
      }
    }
    return this.points;
  }
}
