/**
 * Keyframe timeline helpers: rich easing library + smooth Catmull-Rom vector tracks.
 * All functions are pure so any frame can be evaluated in isolation (deterministic seeking).
 */
import { clamp01 } from '../utils/math.js';

const PI = Math.PI;

export const EASE = {
  linear: (t) => t,
  smooth: (t) => t * t * (3 - 2 * t),
  smoother: (t) => t * t * t * (t * (t * 6 - 15) + 10),
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inOutQuart: (t) => (t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2),
  outExpo: (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  inOutExpo: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return t < 0.5 ? Math.pow(2, 20 * t - 10) / 2 : (2 - Math.pow(2, -20 * t + 10)) / 2;
  },
  inOutSine: (t) => -(Math.cos(PI * t) - 1) / 2,
  outSine: (t) => Math.sin((t * PI) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  inOutBack: (t) => {
    const c2 = 1.70158 * 1.525;
    return t < 0.5
      ? (Math.pow(2 * t, 2) * ((c2 + 1) * 2 * t - c2)) / 2
      : (Math.pow(2 * t - 2, 2) * ((c2 + 1) * (t * 2 - 2) + c2) + 2) / 2;
  },
  outElastic: (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * PI) / 3)) + 1;
  },
  outBounce: (t) => {
    const n1 = 7.5625;
    const d1 = 2.75;
    if (t < 1 / d1) return n1 * t * t;
    if (t < 2 / d1) return n1 * (t -= 1.5 / d1) * t + 0.75;
    if (t < 2.5 / d1) return n1 * (t -= 2.25 / d1) * t + 0.9375;
    return n1 * (t -= 2.625 / d1) * t + 0.984375;
  },
  /** Snap: hold then jump (horror "teleport" cuts inside a single beat). */
  step: (t) => (t < 1 ? 0 : 1),
};

// Legacy aliases used by older episodes.
EASE.easeInOutCubic = EASE.inOutCubic;
EASE.easeOutCubic = EASE.outCubic;
EASE.easeOutExpo = EASE.outExpo;
EASE.easeOutQuart = EASE.outQuart;
EASE.smoothstep = EASE.smooth;

export function ease(name, t) {
  const fn = EASE[name] || EASE.inOutCubic;
  return fn(clamp01(t));
}

export const lerpN = (a, b, t) => a + (b - a) * t;
export const lerpV = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/**
 * Centripetal-ish uniform Catmull-Rom between p1 and p2 using neighbours p0/p3.
 * Works for any vector length.
 */
export function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return p1.map((_, i) => 0.5 * (
    2 * p1[i]
    + (-p0[i] + p2[i]) * t
    + (2 * p0[i] - 5 * p1[i] + 4 * p2[i] - p3[i]) * t2
    + (-p0[i] + 3 * p1[i] - 3 * p2[i] + p3[i]) * t3
  ));
}

/**
 * Evaluates a list of keys [{ t, value, ease }] at normalized time u.
 * - `t` is 0..1 inside the beat (or absolute seconds when `useSeconds`)
 * - `ease` on key i controls the segment that ENDS at key i
 * - `smoothPath` true => Catmull-Rom through all keys (flowing camera rails)
 */
export function evalVectorKeys(keys, u, { smoothPath = true, defaultEase = 'inOutCubic' } = {}) {
  if (!keys || keys.length === 0) return null;
  if (keys.length === 1 || u <= keys[0].t) return keys[0].value.slice();
  const last = keys[keys.length - 1];
  if (u >= last.t) return last.value.slice();
  let i = 0;
  while (i < keys.length - 1 && u > keys[i + 1].t) i++;
  const k1 = keys[i];
  const k2 = keys[i + 1];
  const span = Math.max(1e-5, k2.t - k1.t);
  const localU = ease(k2.ease || defaultEase, (u - k1.t) / span);
  if (!smoothPath || keys.length < 3) return lerpV(k1.value, k2.value, localU);
  const k0 = keys[Math.max(0, i - 1)];
  const k3 = keys[Math.min(keys.length - 1, i + 2)];
  return catmullRom(k0.value, k1.value, k2.value, k3.value, localU);
}

export function evalScalarKeys(keys, u, opts) {
  if (!keys || keys.length === 0) return null;
  const v = evalVectorKeys(keys.map((k) => ({ ...k, value: [k.value] })), u, opts);
  return v ? v[0] : null;
}

/** Polyline length + point-at-distance helper for actor walking paths. */
export function buildPath(points) {
  const pts = points.map((p) => (p.length === 2 ? [p[0], 0, p[1]] : p.slice()));
  const seg = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dz = pts[i + 1][2] - pts[i][2];
    const len = Math.hypot(dx, dz);
    seg.push({ a: pts[i], b: pts[i + 1], len, start: total });
    total += len;
  }
  return {
    points: pts,
    length: total,
    /** Returns { pos:[x,y,z], heading } at distance d (clamped). */
    at(d) {
      if (seg.length === 0) return { pos: pts[0].slice(), heading: 0 };
      const dd = Math.max(0, Math.min(total, d));
      let s = seg[seg.length - 1];
      for (const sg of seg) {
        if (dd <= sg.start + sg.len) { s = sg; break; }
      }
      const lt = s.len > 1e-6 ? (dd - s.start) / s.len : 0;
      const pos = lerpV(s.a, s.b, lt);
      const heading = Math.atan2(s.b[0] - s.a[0], s.b[2] - s.a[2]);
      return { pos, heading };
    },
  };
}

/** Shortest-arc angle lerp (radians). */
export function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
