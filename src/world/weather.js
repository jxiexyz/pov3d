import * as THREE from 'three';
import { hash11 } from '../core/noise.js';
import { TEX } from './textures.js';

/**
 * Deterministic weather & atmosphere particles that follow the camera:
 *   rain | storm | snow | dust | fireflies | embers | petals | ash | leaves | spores | stars_fall
 * Positions are pure functions of (particle index, time) — no simulation state —
 * so seeking to any frame renders identically.
 */

const PRESETS = {
  rain: { kind: 'lines', count: 900, box: [14, 10, 14], vel: [0.6, -14, 0], len: 0.38, color: 0xc7d6ea, opacity: 0.55 },
  storm: { kind: 'lines', count: 1400, box: [14, 10, 14], vel: [3.5, -18, 0], len: 0.5, color: 0xd0dcf0, opacity: 0.6 },
  snow: { kind: 'points', count: 700, box: [14, 9, 14], vel: [0.3, -0.9, 0], size: 0.07, color: 0xffffff, opacity: 0.95, sway: 0.45 },
  dust: { kind: 'points', count: 260, box: [8, 4, 8], vel: [0.05, 0.02, 0], size: 0.025, color: 0xfff2cc, opacity: 0.55, sway: 0.25 },
  fireflies: { kind: 'points', count: 120, box: [12, 3, 12], vel: [0, 0, 0], size: 0.07, color: 0xd9ff6a, opacity: 1, sway: 0.6, blink: true, additive: true, yMin: 0.3 },
  embers: { kind: 'points', count: 220, box: [10, 6, 10], vel: [0.2, 0.9, 0], size: 0.045, color: 0xff8a3c, opacity: 0.95, sway: 0.5, blink: true, additive: true },
  petals: { kind: 'points', count: 260, box: [12, 7, 12], vel: [0.7, -0.6, 0.2], size: 0.09, color: 0xffb7d5, opacity: 0.95, sway: 0.7, tex: 'petal' },
  leaves: { kind: 'points', count: 160, box: [12, 7, 12], vel: [0.9, -0.8, 0.1], size: 0.11, color: 0xe08a2c, opacity: 0.95, sway: 0.8, tex: 'petal' },
  ash: { kind: 'points', count: 380, box: [12, 7, 12], vel: [0.15, -0.35, 0], size: 0.05, color: 0x9ca3af, opacity: 0.8, sway: 0.4 },
  spores: { kind: 'points', count: 200, box: [10, 5, 10], vel: [0, 0.12, 0], size: 0.04, color: 0x9dfcff, opacity: 0.9, sway: 0.5, blink: true, additive: true },
  bubbles: { kind: 'points', count: 160, box: [10, 6, 10], vel: [0, 0.8, 0], size: 0.06, color: 0xbfefff, opacity: 0.7, sway: 0.3 },
};

export const WEATHER_TYPES = Object.keys(PRESETS);

export function createWeather(type, overrides = {}) {
  const p = { ...(PRESETS[type] || PRESETS.dust), ...overrides };
  const n = p.count;
  const seeds = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    seeds[i * 4] = hash11(i * 3.1 + 1.7);
    seeds[i * 4 + 1] = hash11(i * 5.3 + 2.9);
    seeds[i * 4 + 2] = hash11(i * 7.7 + 4.1);
    seeds[i * 4 + 3] = hash11(i * 11.3 + 6.7);
  }

  let obj;
  let positions;
  if (p.kind === 'lines') {
    positions = new Float32Array(n * 6);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    obj = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: p.color, transparent: true, opacity: p.opacity, depthWrite: false, fog: false }));
  } else {
    positions = new Float32Array(n * 3);
    const colors = new Float32Array(n * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    obj = new THREE.Points(geo, new THREE.PointsMaterial({
      size: p.size,
      map: p.tex === 'petal' ? TEX.petal() : TEX.softDot(),
      color: 0xffffff,
      vertexColors: true,
      transparent: true,
      opacity: p.opacity,
      depthWrite: false,
      sizeAttenuation: true,
      alphaTest: 0.02,
      blending: p.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      fog: false,
    }));
    const base = new THREE.Color(p.color);
    for (let i = 0; i < n; i++) {
      const v = 0.85 + seeds[i * 4 + 3] * 0.15;
      colors[i * 3] = base.r * v;
      colors[i * 3 + 1] = base.g * v;
      colors[i * 3 + 2] = base.b * v;
    }
  }
  obj.frustumCulled = false;
  obj.renderOrder = 5;

  const [bx, by, bz] = p.box;
  const wrap = (v, size) => ((v % size) + size) % size - size / 2;

  return {
    object: obj,
    type,
    update(t, camPos, intensity = 1) {
      obj.visible = intensity > 0.01;
      if (!obj.visible) return;
      const active = Math.round(n * Math.min(1, intensity));
      const cx = camPos.x;
      const cy = camPos.y;
      const cz = camPos.z;
      const colAttr = obj.geometry.getAttribute('color');
      for (let i = 0; i < n; i++) {
        const s0 = seeds[i * 4];
        const s1 = seeds[i * 4 + 1];
        const s2 = seeds[i * 4 + 2];
        const s3 = seeds[i * 4 + 3];
        const speed = 0.75 + s3 * 0.5;
        const sway = p.sway ? Math.sin(t * (0.6 + s1) + s0 * 30) * p.sway : 0;
        const swayZ = p.sway ? Math.cos(t * (0.5 + s2) + s1 * 30) * p.sway * 0.6 : 0;
        // Anchor the volume to the camera so particles always surround the viewer
        let x = wrap(s0 * bx + p.vel[0] * t * speed - cx, bx) + cx + sway;
        let y = wrap(s1 * by + p.vel[1] * t * speed - cy, by) + cy;
        let z = wrap(s2 * bz + p.vel[2] * t * speed - cz, bz) + cz + swayZ;
        if (p.yMin != null) y = Math.max(p.yMin + s1 * 2.4, y);
        if (i >= active) y = -999;
        if (p.kind === 'lines') {
          const k = i * 6;
          const len = p.len * speed;
          const vx = p.vel[0] / Math.abs(p.vel[1]);
          positions[k] = x; positions[k + 1] = y; positions[k + 2] = z;
          positions[k + 3] = x - vx * len; positions[k + 4] = y + len; positions[k + 5] = z;
        } else {
          const k = i * 3;
          positions[k] = x; positions[k + 1] = y; positions[k + 2] = z;
          if (p.blink && colAttr) {
            const b = 0.35 + 0.65 * Math.max(0, Math.sin(t * (1.5 + s3 * 2.5) + s0 * 40));
            const base = new THREE.Color(p.color);
            colAttr.array[k] = base.r * b; colAttr.array[k + 1] = base.g * b; colAttr.array[k + 2] = base.b * b;
          }
        }
      }
      obj.geometry.getAttribute('position').needsUpdate = true;
      if (p.blink && colAttr) colAttr.needsUpdate = true;
    },
  };
}
