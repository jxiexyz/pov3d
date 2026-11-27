/**
 * Deterministic noise helpers (zero Math.random / Date.now).
 * Used for organic handheld camera drift, idle micro-motion, blink schedules,
 * particle placement and film grain seeds — every frame renders bit-identically.
 */

export const fract = (x) => x - Math.floor(x);

/** Integer-ish hash -> [0, 1). */
export const hash11 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453123);
export const hash21 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7 + 74.7) * 43758.5453123);

/** Stable numeric seed from any string id. */
export function seedFromString(str = '') {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 100000) / 7.31;
}

/** Deterministic PRNG (mulberry32) for build-time scene scattering. */
export function makeRng(seed = 1) {
  let a = Math.floor(seed * 1000) >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const smooth = (t) => t * t * (3 - 2 * t);

/** 1D smooth value noise in [-1, 1]. */
export function noise1(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const a = hash11(i + seed * 17.13);
  const b = hash11(i + 1 + seed * 17.13);
  return (a + (b - a) * smooth(f)) * 2 - 1;
}

/** Fractal 1D noise in roughly [-1, 1] — natural handheld / breathing motion. */
export function fbm1(x, seed = 0, octaves = 3) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise1(x * freq, seed + o * 9.7) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

/** 2D value noise in [0, 1] for terrain / ridge generation. */
export function noise2(x, y, seed = 0) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const s = seed * 13.1;
  const a = hash21(ix + s, iy);
  const b = hash21(ix + 1 + s, iy);
  const c = hash21(ix + s, iy + 1);
  const d = hash21(ix + 1 + s, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/**
 * Damped impulse (camera shake / impact): returns oscillating decay value for time since hit.
 */
export function impulse(dt, { freq = 18, decay = 6 } = {}) {
  if (dt < 0) return 0;
  return Math.sin(dt * freq) * Math.exp(-dt * decay);
}
