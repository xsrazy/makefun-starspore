// STARSPORE — deterministic randomness.
// One clear job: a seeded RNG so staged screenshots (and replays) can
// rebuild the exact same field, plus the small helpers the game uses.

// mulberry32: tiny, fast, good enough for a game field.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function range(rng, min, max) {
  return min + rng() * (max - min);
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

export function chance(rng, p) {
  return rng() < p;
}

// Random point on a ring around the centre, inside the playfield margin.
export function ringPoint(rng, cx, cy, rMin, rMax, w, h) {
  const a = rng() * Math.PI * 2;
  const r = range(rng, rMin, rMax);
  return {
    x: Math.min(Math.max(cx + Math.cos(a) * r, 24), w - 24),
    y: Math.min(Math.max(cy + Math.sin(a) * r, 24), h - 24),
  };
}

// Random edge point, just outside the visible field (spawn gate).
export function edgePoint(rng, w, h, margin = 30) {
  const side = Math.floor(rng() * 4);
  if (side === 0) return { x: range(rng, 0, w), y: -margin };
  if (side === 1) return { x: w + margin, y: range(rng, 0, h) };
  if (side === 2) return { x: range(rng, 0, w), y: h + margin };
  return { x: -margin, y: range(rng, 0, h) };
}
