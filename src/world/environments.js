import * as THREE from 'three';
import { toonMat } from '../utils/toon-materials.js';
import { makeRng } from '../core/noise.js';
import { TEX } from './textures.js';
import { PROPS, box, plane, glowMat, mat, cyl, sphere } from './props.js';
import { BACKDROPS } from './backdrop.js';

/**
 * LIGNE CLAIRE ENVIRONMENT PRESETS — 19 fully dressed 3D graphic comic sets.
 *
 * Architectural surfaces use clean 2-step gouache cel materials (`steps: 2`) and
 * shared per-wall `inkGroup` IDs so windows/doors never cause internal wall seams,
 * while room corners, paths, baseboards, and props get razor-sharp India-ink outlines.
 */

let _envSeq = 1;

function worldBox(w, h, d, tile = 1) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.getAttribute('uv');
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v;
      uv.setXY(i, (uv.getX(i) * dims[f][0]) / tile, (uv.getY(i) * dims[f][1]) / tile);
    }
  }
  uv.needsUpdate = true;
  return geo;
}

function worldPlane(w, d, tile = 1) {
  const geo = new THREE.PlaneGeometry(w, d);
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
  uv.needsUpdate = true;
  return geo;
}

function surfaceMat(spec, fallback = 0xd6d3d1) {
  if (spec instanceof THREE.Texture) return toonMat(0xffffff, { map: spec, steps: 2 });
  if (spec instanceof THREE.Material) return spec;
  return toonMat(spec ?? fallback, { steps: 2 });
}

class EnvBuilder {
  constructor(ctx) {
    this.ctx = ctx;
    this.uid = _envSeq++;
    this.partSeq = 1;
    this.group = new THREE.Group();
    this.practicals = [];
    this.animators = [];
    this.doors = {};
    this.anchors = {};
  }

  add(obj, x = 0, y = 0, z = 0, ry = 0) {
    obj.position.set(x, y, z);
    obj.rotation.y = ry;
    this.group.add(obj);
    obj.traverse((o) => {
      if (o.userData?.practical) this.practicals.push(o.userData.practical);
      if (o.userData?.flames) {
        const flames = o.userData.flames;
        const seed = this.practicals.length * 3.7;
        this.animators.push((t) => {
          for (const [i, f] of flames.entries()) {
            const s = 1 + Math.sin(t * 11 + seed + i) * 0.07 + Math.sin(t * 19 + seed * 2) * 0.04;
            f.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
          }
        });
      }
    });
    return obj;
  }

  floor(w, d, spec, { x = 0, z = 0, y = 0, tile = 1, inkGroup = null } = {}) {
    const m = new THREE.Mesh(worldPlane(w, d, tile), surfaceMat(spec));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = false;
    m.userData.inkGroup = inkGroup || `env_${this.uid}_floor_${this.partSeq++}`;
    this.group.add(m);
    return m;
  }

  slab(w, h, d, spec, x, y, z, { tile = 1, cast = false, inkGroup = null } = {}) {
    const m = new THREE.Mesh(worldBox(w, h, d, tile), surfaceMat(spec));
    m.position.set(x, y, z);
    m.receiveShadow = false;
    m.castShadow = cast;
    m.userData.inkGroup = inkGroup || `env_${this.uid}_slab_${this.partSeq++}`;
    this.group.add(m);
    return m;
  }

  room({ w = 5, d = 5, h = 2.7, x = 0, z = 0, floor, wall, ceiling = 0xf8fafc, trim = null, openings = [], floorTile = 1, wallTile = 1, noCeiling = false, skipWalls = [] } = {}) {
    const rid = `${this.uid}_r${this.partSeq++}`;
    this.floor(w, d, floor ?? 0xc69264, { x, z, tile: floorTile, inkGroup: `room_${rid}_floor` });
    if (!noCeiling) this.slab(w, 0.12, d, ceiling, x, h + 0.06, z, { inkGroup: `room_${rid}_ceil` });
    const T = 0.12;
    const sides = {
      n: { len: w, cx: x, cz: z - d / 2, axis: 'x', ry: 0 },
      s: { len: w, cx: x, cz: z + d / 2, axis: 'x', ry: Math.PI },
      w: { len: d, cx: x - w / 2, cz: z, axis: 'z', ry: Math.PI / 2 },
      e: { len: d, cx: x + w / 2, cz: z, axis: 'z', ry: -Math.PI / 2 },
    };
    for (const [key, s] of Object.entries(sides)) {
      if (skipWalls.includes(key)) continue;
      const wallInk = `room_${rid}_wall_${key}`;
      const ops = openings.filter((o) => o.side === key).sort((a, b) => a.at - b.at);
      const seg = (from, to, y0, y1) => {
        const L = to - from;
        if (L <= 0.01 || y1 - y0 <= 0.01) return;
        const mid = (from + to) / 2;
        const px = s.axis === 'x' ? s.cx + mid : s.cx;
        const pz = s.axis === 'x' ? s.cz : s.cz + (key === 'w' ? mid : -mid);
        const gw = s.axis === 'x' ? L : T;
        const gd = s.axis === 'x' ? T : L;
        this.slab(gw, y1 - y0, gd, wall ?? 0xede9fe, px, (y0 + y1) / 2, pz, { tile: wallTile, inkGroup: wallInk });
      };
      let cursor = -s.len / 2;
      for (const o of ops) {
        const a = o.at - o.w / 2;
        const b = o.at + o.w / 2;
        seg(cursor, a, 0, h);
        seg(a, b, 0, o.y ?? 0);
        seg(a, b, (o.y ?? 0) + o.h, h);
        cursor = b;
        const off = o.at;
        const ox = s.axis === 'x' ? s.cx + off : s.cx;
        const oz = s.axis === 'x' ? s.cz : s.cz + (key === 'w' ? off : -off);
        if (o.kind === 'window') {
          const wf = PROPS.windowFrame({ w: o.w, h: o.h, curtains: o.curtains ?? 0xe11d48, color: o.frame ?? 0xf8fafc, mullions: o.mullions ?? true });
          this.add(wf, ox, (o.y ?? 0) + o.h / 2, oz, s.ry);
        } else if (o.kind === 'door') {
          const dr = PROPS.door({ w: o.w - 0.16, h: o.h - 0.08, color: o.color ?? 0xa86f46, window: o.glass });
          this.add(dr, ox, 0, oz, s.ry);
          if (o.name) this.doors[o.name] = dr.userData.leaf;
        }
      }
      seg(cursor, s.len / 2, 0, h);
    }
    if (trim) {
      for (const [key, s] of Object.entries(sides)) {
        if (skipWalls.includes(key)) continue;
        const gw = s.axis === 'x' ? s.len : 0.03;
        const gd = s.axis === 'x' ? 0.03 : s.len;
        const inward = 0.075;
        const px = s.axis === 'x' ? s.cx : s.cx + (key === 'w' ? inward : -inward);
        const pz = s.axis === 'x' ? s.cz + (key === 'n' ? inward : -inward) : s.cz;
        const sk = new THREE.Mesh(new THREE.BoxGeometry(gw, 0.12, gd), mat(trim));
        sk.position.set(px, 0.06, pz);
        sk.userData.inkGroup = `room_${rid}_trim_${key}`;
        this.group.add(sk);
      }
    }
  }

  ground(size, spec, { tile = 2, y = 0, inkGroup = null } = {}) {
    return this.floor(size, size, spec, { tile, y, inkGroup: inkGroup || `env_${this.uid}_ground` });
  }

  backdrop(name, opts = {}) {
    const fn = BACKDROPS[name];
    if (!fn) return null;
    const obj = fn(this.ctx.horizon, opts);
    this.group.add(obj);
    if (obj.userData?.update) this.animators.push(obj.userData.update);
    return obj;
  }

  finish(extra) {
    return {
      group: this.group,
      practicals: this.practicals,
      animators: this.animators,
      doors: this.doors,
      anchors: this.anchors,
      ...extra,
    };
  }
}

const isNightSky = (sky) => /night|dusk|twilight|blood|aurora|space|storm|foggy/.test(sky || '');

export const ENVIRONMENTS = {
  bedroom(b, o) {
    const night = isNightSky(b.ctx.sky);
    b.room({
      w: 4.4, d: 4.8, h: 2.7, z: -1.4,
      floor: TEX.woodPlanks(o.floorColor ?? 0xc69264), floorTile: 1.6,
      wall: TEX.wallpaper(o.wallColor ?? 0xf3e7d3, o.wallAccent ?? 0xe5d4b7, 'stripe'), wallTile: 1.4,
      trim: 0xf8fafc,
      openings: [
        { side: 'n', at: 0.7, w: 1.4, h: 1.25, y: 0.95, kind: 'window', curtains: o.curtains ?? 0x6d8fd6 },
        { side: 's', at: -1.3, w: 1.0, h: 2.1, y: 0, kind: 'door', name: 'door' },
      ],
    });
    b.add(PROPS.bed({ blanket: o.blanket ?? 0x6d8fd6 }), -1.55, 0, -2.4);
    b.add(PROPS.desk({ color: 0xd8b48a }), 1.55, 0, -2.3, -Math.PI / 2);
    b.add(PROPS.monitor({ glow: 0x60a5fa }), 1.7, 0.765, -2.3, -Math.PI / 2);
    b.add(PROPS.deskLamp({ color: 0xf43f5e }), 1.75, 0.765, -1.85, -Math.PI / 2);
    b.add(PROPS.chair({ seat: 0xef4444 }), 1.05, 0, -2.3, Math.PI / 2);
    b.add(PROPS.wardrobe(), -1.6, 0, 0.35, Math.PI / 2);
    b.add(PROPS.bookshelf({ w: 0.9, h: 1.6 }), 1.95, 0, -0.4, -Math.PI / 2);
    b.add(PROPS.rug({ w: 1.8, d: 1.3, color: 0xc084fc }), 0, 0, -1.6);
    b.add(PROPS.wallPoster({ title: 'DREAM', bg: 0x2563eb }), -0.6, 1.7, -3.72);
    b.add(PROPS.wallPoster({ title: 'GG', bg: 0xe11d48, fg: 0xffffff, w: 0.42, h: 0.6 }), -2.12, 1.65, -1.6, Math.PI / 2);
    b.add(PROPS.plant({ size: 0.8 }), 0.0, 0, -3.4);
    b.add(PROPS.wallClock(), 1.6, 2.1, -3.72);
    b.add(PROPS.ceilingPanel({ w: 0.6, d: 0.6, intensity: night ? 0.65 : 0.9, color: 0xfff4e0 }), 0, 2.68, -1.4);
    b.backdrop('skyline', { radius: 70, count: 55, litRatio: night ? 0.45 : 0.08, haze: 0.25 });
    b.backdrop('hills', { radius: 110, color: 0x5c7c64, arc: [-60, 60] });
    b.anchors = { bed: [-1.55, 0.55, -2.4], desk: [1.3, 0, -2.3], window: [0.7, 1.5, -3.7], door: [-1.3, 0, 1.0] };
    return b.finish({
      interior: true,
      defaults: { sky: 'night_city', weather: null, fog: [18, 110] },
      cam: { pos: [0.2, 1.5, 0.4], look: [0.3, 1.25, -3.6] },
      shadow: { center: [0, 0, -1.4], size: 6 },
    });
  },

  living_room(b, o) {
    const night = isNightSky(b.ctx.sky);
    b.room({
      w: 6.4, d: 6.2, h: 2.8, z: -1.8,
      floor: TEX.woodPlanks(0xb88458), floorTile: 1.8,
      wall: TEX.wallpaper(0xf7efe1, 0xe7d8bf, 'wainscot'), wallTile: 2.8,
      openings: [
        { side: 'n', at: -0.6, w: 2.6, h: 1.6, y: 0.7, kind: 'window', curtains: 0xd97706 },
        { side: 'e', at: 1.4, w: 1.0, h: 2.1, kind: 'door', name: 'door' },
      ],
    });
    b.add(PROPS.sofa({ color: 0x5f8f9e }), -0.6, 0, -0.2, Math.PI);
    b.add(PROPS.tv({ on: night }), -0.6, 0, -4.55);
    b.add(PROPS.rug({ w: 2.8, d: 2.0, color: 0xea580c }), -0.6, 0, -2.1);
    b.add(PROPS.roundTable({ color: 0x9a6842, r: 0.45 }), -0.6, -0.33, -2.1);
    b.add(PROPS.floorLamp(), 1.6, 0, -0.4);
    b.add(PROPS.bookshelf({ w: 1.2 }), 2.95, 0, -3.4, -Math.PI / 2);
    b.add(PROPS.plant({ size: 1.2 }), -2.7, 0, -4.4);
    b.add(PROPS.plant({ size: 0.9, leaf: 0x4d8f4f }), 2.6, 0, -4.5);
    b.add(PROPS.pendantLight({ cord: 0.8, intensity: 0.9 }), -0.6, 2.8, -2.1);
    b.add(PROPS.wallPoster({ title: 'HOME', bg: 0x16a34a, w: 0.8, h: 0.6 }), -3.08, 1.7, -1.8, Math.PI / 2);
    b.backdrop('skyline', { radius: 80, litRatio: night ? 0.45 : 0.06 });
    b.backdrop('treeline', { radius: 30, arc: [-50, 40], kind: 'round', color: 0x4d8a50, count: 48 });
    b.anchors = { sofa: [-0.6, 0.45, -0.2], tv: [-0.6, 0.9, -4.5], door: [3.2, 0, -0.4] };
    return b.finish({
      interior: true,
      defaults: { sky: 'golden_hour', fog: [20, 115] },
      cam: { pos: [1.2, 1.55, 1.0], look: [-0.8, 1.1, -3.5] },
      shadow: { center: [0, 0, -1.8], size: 7 },
    });
  },

  classroom(b, o) {
    b.room({
      w: 8, d: 9, h: 3.0, z: -3.0,
      floor: TEX.tiles(0xe7e1d3, 0xc2b8a3, [1, 1], 4), floorTile: 1.2,
      wall: TEX.wallpaper(0xf2f5ea, 0xd9e0ce, 'wainscot'), wallTile: 3.0,
      openings: [
        { side: 'e', at: -2.5, w: 1.8, h: 1.5, y: 0.9, kind: 'window', curtains: 0xfef08a },
        { side: 'e', at: 0.0, w: 1.8, h: 1.5, y: 0.9, kind: 'window', curtains: 0xfef08a },
        { side: 'e', at: 2.5, w: 1.8, h: 1.5, y: 0.9, kind: 'window', curtains: 0xfef08a },
        { side: 'w', at: -3.2, w: 1.0, h: 2.2, kind: 'door', name: 'door', glass: true },
      ],
    });
    b.add(PROPS.chalkboard({ text: o.boardText ?? 'Today: Chapter 7' }), 0, 1.6, -7.43);
    b.add(PROPS.desk({ color: 0x9a6842, w: 1.5, d: 0.7 }), -2.4, 0, -6.2);
    b.add(PROPS.wallClock(), 2.6, 2.4, -7.43);
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 3; c++) {
        b.add(PROPS.schoolDesk(), -2.2 + c * 2.2, 0, -5.0 + r * 1.55);
      }
    }
    b.add(PROPS.locker({ color: 0x64748b, n: 3 }), -3.7, 0, 0.6, Math.PI / 2);
    b.add(PROPS.plant({ size: 0.9 }), 3.4, 0, -7.0);
    for (const z of [-5.0, -1.5]) b.add(PROPS.ceilingPanel({ w: 1.6, d: 0.35, intensity: 0.8 }), 0, 2.98, z);
    b.add(PROPS.ceilingPanel({ w: 1.6, d: 0.35, light: false }), -2.5, 2.98, -3.2);
    b.add(PROPS.ceilingPanel({ w: 1.6, d: 0.35, light: false }), 2.5, 2.98, -3.2);
    b.backdrop('treeline', { radius: 26, arc: [40, 140], kind: 'round', color: 0x529454, count: 48 });
    b.backdrop('skyline', { radius: 90, arc: [30, 150], litRatio: 0.05, count: 25 });
    b.anchors = { board: [0, 1.6, -7.4], teacher: [-2.4, 0, -6.6], door: [-4, 0, -6.2] };
    return b.finish({
      interior: true,
      defaults: { sky: 'day_clear', fog: [22, 115] },
      cam: { pos: [0.6, 1.25, 0.8], look: [0, 1.3, -7.0] },
      shadow: { center: [0, 0, -3], size: 9 },
    });
  },

  school_hallway(b, o) {
    const len = 26;
    b.room({
      w: 3.4, d: len, h: 2.9, z: -len / 2 + 2,
      floor: TEX.tiles(0xdbe2e8, 0xaeb8c2, [1, 1], 2), floorTile: 1.0,
      wall: TEX.wallpaper(0xF0F2E6, 0xd0d6c4, 'wainscot'), wallTile: 2.9,
      openings: [
        ...[-1, -7, -13, -19].map((z) => ({ side: 'e', at: -(z - (-len / 2 + 2)), w: 1.8, h: 1.3, y: 1.0, kind: 'window', curtains: null })),
        ...[-4, -10, -16].map((z) => ({ side: 'w', at: z - (-len / 2 + 2), w: 1.0, h: 2.2, kind: 'door', glass: true })),
      ],
    });
    for (const z of [-2, -7, -13, -19]) b.add(PROPS.locker({ color: o.lockerColor ?? 0x4b82d6, n: 4 }), -1.45, 0, z, Math.PI / 2);
    for (let z = 0; z > -len + 2; z -= 3) {
      b.add(PROPS.ceilingPanel({ w: 0.35, d: 1.4, intensity: 0.7, range: 5, light: Math.abs(z) % 6 === 0 }), 0, 2.88, z);
    }
    b.add(PROPS.wallPoster({ title: 'CLUB', bg: 0x7c3aed, w: 0.5, h: 0.7 }), 1.62, 1.6, -4.5, -Math.PI / 2);
    b.add(PROPS.wallPoster({ title: 'QUIET', bg: 0x0d9488, w: 0.5, h: 0.7 }), 1.62, 1.6, -10.5, -Math.PI / 2);
    const exit = plane(0.7, 0.26, new THREE.MeshBasicMaterial({ map: TEX.sign('EXIT', 0x16a34a), toneMapped: false }));
    b.add(exit, 0, 2.55, -len + 2.1);
    b.add(PROPS.trashCan({ color: 0x475569 }), 1.4, 0, -8.2);
    b.backdrop('treeline', { radius: 24, arc: [30, 150], kind: 'round', color: 0x4d8a50, count: 55 });
    b.backdrop('skyline', { radius: 90, arc: [20, 160], count: 30 });
    b.anchors = { end: [0, 0, -len + 2.5], lockers: [-1.2, 0, -7] };
    return b.finish({
      interior: true,
      defaults: { sky: 'dusk', fog: [10, 48] },
      cam: { pos: [0.3, 1.55, 1.0], look: [0, 1.4, -12] },
      shadow: { center: [0, 0, -6], size: 12 },
    });
  },

  hospital_corridor(b, o) {
    const len = 24;
    const cz = -len / 2 + 2;
    b.room({
      w: 3.6, d: len, h: 2.8, z: cz,
      floor: TEX.tiles(0xe4eeeb, 0xbfd0cc, [1, 1], 2), floorTile: 1.0,
      wall: TEX.wallpaper(0xe8f3ee, 0xc2ded5, 'wainscot'), wallTile: 2.8,
      ceiling: 0xf1f7f5,
      openings: [
        ...[-3, -9, -15].map((z) => ({ side: 'w', at: z - cz, w: 1.2, h: 2.2, kind: 'door', glass: true, color: 0x7aa59a })),
        ...[-6, -12, -18].map((z) => ({ side: 'e', at: -(z - cz), w: 1.2, h: 2.2, kind: 'door', glass: true, color: 0x7aa59a })),
        { side: 'n', at: 0, w: 1.6, h: 1.2, y: 1.0, kind: 'window', curtains: null },
      ],
    });
    for (const sx of [-1, 1]) {
      const rail = cyl(0.03, 0.03, len - 1, 0x94a3b8, { ol: 0.006, y: 0, inkGroup: `hosp_rail_${sx}` });
      rail.rotation.x = Math.PI / 2;
      b.add(rail, sx * 1.68, 0.95, cz);
    }
    b.add(PROPS.gurney(), 1.25, 0, -8.6);
    for (let z = 0; z > -len + 2; z -= 3) b.add(PROPS.ceilingPanel({ w: 0.5, d: 1.2, intensity: 0.65, color: 0xe8fff6, light: Math.abs(z) % 6 === 0 }), 0, 2.78, z);
    const sign = plane(1.2, 0.3, new THREE.MeshBasicMaterial({ map: TEX.sign('WARD 4B', 0x0f766e, 0xffffff, 320, 80) }));
    b.add(sign, 0, 2.45, -len + 2.12);
    b.backdrop('skyline', { radius: 80, arc: [-40, 40], count: 20 });
    b.anchors = { end: [0, 0, -len + 2.5] };
    return b.finish({
      interior: true,
      defaults: { sky: 'night_clear', fog: [8, 42] },
      cam: { pos: [-0.3, 1.55, 1.0], look: [0, 1.4, -12] },
      shadow: { center: [0, 0, -6], size: 12 },
    });
  },

  office(b, o) {
    const night = isNightSky(b.ctx.sky);
    b.room({
      w: 10, d: 10, h: 3.0, z: -3.5,
      floor: TEX.carpet(0x6c758a, [1, 1]), floorTile: 1,
      wall: TEX.wallpaper(0xf1f4f8, 0xe2e7f0, 'grid'), wallTile: 3,
      openings: [
        { side: 'n', at: -2.6, w: 3.6, h: 2.0, y: 0.6, kind: 'window', curtains: null },
        { side: 'n', at: 2.6, w: 3.6, h: 2.0, y: 0.6, kind: 'window', curtains: null },
        { side: 's', at: 3.5, w: 1.0, h: 2.2, kind: 'door', name: 'door', glass: true },
      ],
    });
    for (const [x, z] of [[-2.4, -6.2], [1.2, -6.2], [-2.4, -3.4], [1.2, -3.4]]) b.add(PROPS.cubicle(), x, 0, z);
    b.add(PROPS.plant({ size: 1.3 }), -4.4, 0, -7.9);
    b.add(PROPS.plant({ size: 1.1 }), 4.4, 0, -7.9);
    const cooler = new THREE.Group();
    cooler.add(box(0.36, 1.0, 0.36, 0xe5e7eb));
    const jug = cyl(0.15, 0.15, 0.4, toonMat(0x93c5fd, { steps: 2 }), { y: 1.2 });
    cooler.add(jug);
    b.add(cooler, 4.4, 0, -2.0);
    for (const [x, z] of [[-2, -5], [2, -5], [-2, -1.5], [2, -1.5]]) b.add(PROPS.ceilingPanel({ w: 1.2, d: 0.6, intensity: 0.55, light: x < 0 }), x, 2.98, z);
    b.backdrop('skyline', { radius: 60, count: 72, minH: 15, maxH: 60, litRatio: night ? 0.55 : 0.12, yOffset: -18 });
    b.anchors = { boss: [0, 0, -7.5] };
    return b.finish({
      interior: true,
      defaults: { sky: 'day_cloudy', fog: [24, 120] },
      cam: { pos: [3.2, 1.6, 0.6], look: [-1, 1.2, -7.5] },
      shadow: { center: [0, 0, -4], size: 10 },
    });
  },

  cafe(b, o) {
    b.room({
      w: 8, d: 7, h: 3.0, z: -2.5,
      floor: TEX.checker(0xf8f2e8, 0x47423e, [1, 1]), floorTile: 0.9,
      wall: TEX.brick(0xc27054, 0xede0ce), wallTile: 2.2,
      ceiling: 0x524139,
      openings: [
        { side: 'n', at: -1.5, w: 3.8, h: 2.0, y: 0.5, kind: 'window', curtains: null, frame: 0x1f2937 },
        { side: 'n', at: 2.4, w: 1.1, h: 2.3, kind: 'door', glass: true, color: 0x1f2937 },
      ],
    });
    b.add(PROPS.counter({ w: 3.2, color: 0x7c4d2b }), 2.3, 0, -0.4, 0);
    const menu = plane(2.2, 0.9, toonMat(0xffffff, { map: TEX.chalkboard('MENU  Latte 3.5'), steps: 1 }));
    b.add(menu, 2.3, 2.0, 0.92, Math.PI);
    for (const [x, z] of [[-2.4, -4.4], [-0.4, -4.4], [-2.4, -2.4], [-0.4, -2.4]]) {
      b.add(PROPS.roundTable({ color: 0xf8f2e8, r: 0.38 }), x, 0, z);
      b.add(PROPS.chair({ seat: 0xb45309 }), x - 0.55, 0, z, Math.PI / 2);
      b.add(PROPS.chair({ seat: 0xb45309 }), x + 0.55, 0, z, -Math.PI / 2);
      b.add(PROPS.pendantLight({ cord: 1.0, intensity: x < -1 && z < -3 ? 0.9 : 0.0 }), x, 3.0, z);
    }
    b.add(PROPS.plant({ size: 1.1 }), -3.6, 0, -5.6);
    b.add(PROPS.plant({ size: 0.9 }), 3.6, 0, -5.6);
    b.floor(40, 20, TEX.asphalt(0x474d59, [1, 1]), { z: -16, y: -0.02, tile: 3 });
    for (let i = 0; i < 5; i++) b.add(PROPS.building({ w: 6, h: 10 + (i % 3) * 4, d: 5, color: [0xa67c68, 0x76869e, 0xa89b84][i % 3], seed: i + 3, litRatio: 0.3 }), -12 + i * 6.2, 0, -16, 0);
    b.add(PROPS.streetLamp({ intensity: 1.2 }), -4, 0, -9);
    b.backdrop('skyline', { radius: 90, arc: [-70, 70] });
    b.anchors = { counter: [2.3, 0, -0.9], table: [-0.4, 0, -2.4] };
    return b.finish({
      interior: true,
      defaults: { sky: 'golden_hour', weather: null, fog: [18, 105] },
      cam: { pos: [1.0, 1.5, 0.4], look: [-1.4, 1.1, -5.5] },
      shadow: { center: [0, 0, -2.5], size: 8 },
    });
  },

  convenience_store(b, o) {
    b.room({
      w: 7, d: 9, h: 3.0, z: -3.2,
      floor: TEX.tiles(0xf8fafc, 0xcbd5e1, [1, 1], 2), floorTile: 0.8,
      wall: TEX.wallpaper(0xffffff, 0xe2e8f0, 'grid'), wallTile: 3,
      openings: [{ side: 's', at: -1.6, w: 3.2, h: 2.4, y: 0, kind: 'window', curtains: null, frame: 0x1f2937, mullions: false }],
    });
    for (const x of [-1.6, 0.9]) {
      b.add(PROPS.storeShelf({ seed: Math.round(x * 10) + 20 }), x, 0, -3.0, -Math.PI / 2);
      b.add(PROPS.storeShelf({ seed: Math.round(x * 10) + 40 }), x + 0.5, 0, -3.0, Math.PI / 2);
    }
    for (let i = 0; i < 4; i++) b.add(PROPS.fridge(), -2.4 + i * 1.0, 0, -7.25);
    b.add(PROPS.counter({ w: 2.2, color: 0xef4444 }), 2.6, 0, 0.0, Math.PI / 2);
    b.add(PROPS.monitor({ glow: 0x22c55e }), 2.6, 1.045, -0.3, -Math.PI / 2);
    for (let z = -6; z <= 0; z += 2) b.add(PROPS.ceilingPanel({ w: 2.4, d: 0.3, intensity: 0.6, light: z % 4 === 0 }), 0, 2.98, z);
    b.floor(30, 20, TEX.asphalt(0x434956, [1, 1]), { z: 12, y: -0.02, tile: 3 });
    b.add(PROPS.streetLamp({ intensity: 1.5 }), -3, 0, 5.5, Math.PI);
    b.backdrop('skyline', { radius: 70, arc: [110, 250] });
    b.anchors = { counter: [2.6, 0, 0], fridges: [0, 0, -6.8] };
    return b.finish({
      interior: true,
      defaults: { sky: 'night_city', fog: [16, 95] },
      cam: { pos: [-0.35, 1.55, 0.6], look: [-0.35, 1.2, -7] },
      shadow: { center: [0, 0, -3], size: 9 },
    });
  },

  city_street(b, o) {
    const night = isNightSky(b.ctx.sky);
    b.floor(10, 120, TEX.asphalt(0x434956, [1, 1]), { z: -40, tile: 3, inkGroup: 'street_road' });
    b.floor(6, 120, TEX.pavers(0xc7bfb2, [1, 1]), { x: -8, z: -40, y: 0.1, tile: 1.2, inkGroup: 'street_walk_l' });
    b.floor(6, 120, TEX.pavers(0xc7bfb2, [1, 1]), { x: 8, z: -40, y: 0.1, tile: 1.2, inkGroup: 'street_walk_r' });
    for (const sx of [-1, 1]) {
      const curb = box(0.22, 0.12, 120, 0x94a3b8, { ol: 0, cast: false, inkGroup: `street_curb_${sx}` });
      b.add(curb, sx * 5, 0, -40);
    }
    for (let z = 5; z > -90; z -= 4) b.add(box(0.16, 0.012, 1.8, 0xf8fafc, { ol: 0, cast: false, inkGroup: `lane_${z}` }), 0, 0.006, z);
    for (let i = -5; i <= 5; i++) b.add(box(0.5, 0.012, 2.6, 0xf8fafc, { ol: 0, cast: false, inkGroup: `cw_${i}` }), i * 0.78, 0.007, -14);
    const palette = [0x9e7d6c, 0x6c788e, 0xa8866c, 0x5c687d, 0xb09686, 0x766d8f];
    let seed = 1;
    for (const sx of [-1, 1]) {
      let z = 8;
      while (z > -90) {
        const w = 6 + ((seed * 7) % 4);
        const h = 9 + ((seed * 13) % 15);
        const bld = PROPS.building({ w, h, d: 7, color: palette[seed % palette.length], seed: seed * 3, litRatio: night ? 0.45 : 0.12 });
        b.add(bld, sx * 14.5, 0, z - w / 2, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        z -= w + 0.35;
        seed++;
      }
    }
    for (let z = 2; z > -70; z -= 12) {
      b.add(PROPS.streetLamp({ intensity: night ? 2.2 : 0, light: 0xffe08a }), -5.6, 0, z, 0);
      b.add(PROPS.streetLamp({ intensity: night ? 2.2 : 0, light: 0xffe08a }), 5.6, 0, z - 6, Math.PI);
    }
    const neons = [['RAMEN', 0xf43f5e], ['24H', 0x38bdf8], ['CAFE', 0xfacc15], ['BOOKS', 0xa855f7]];
    neons.forEach(([txt, col], i) => {
      const sm = new THREE.MeshBasicMaterial({ map: TEX.sign(txt, 0x181722, col, 256, 96), toneMapped: false });
      const s = plane(1.8, 0.66, sm, { inkGroup: `neon_${i}` });
      const sx = i % 2 ? 1 : -1;
      b.add(s, sx * 10.9, 3.2 + (i % 2) * 0.8, -6 - i * 9, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
    });
    b.add(PROPS.car({ color: 0xef4444 }), -3.2, 0, -9, 0);
    b.add(PROPS.car({ color: 0x3b82f6 }), 3.2, 0, -22, Math.PI);
    b.add(PROPS.car({ color: 0xfef08a }), -3.2, 0, -30, 0);
    b.add(PROPS.trashCan(), 6.0, 0.1, -4);
    b.add(PROPS.bench(), -7.4, 0.1, -12, Math.PI / 2);
    b.add(PROPS.trafficCone(), 4.2, 0, -6.5);
    b.add(PROPS.vendingMachine(), 10.4, 0.1, -16, -Math.PI / 2);
    b.backdrop('skyline', { radius: 110, count: 78, minH: 20, maxH: 66, litRatio: night ? 0.5 : 0.1, haze: 0.28 });
    b.anchors = { crosswalk: [0, 0, -14], sidewalkL: [-7.5, 0.1, -6], sidewalkR: [7.5, 0.1, -6] };
    return b.finish({
      interior: false,
      defaults: { sky: 'night_city', weather: 'rain', fog: [18, 95] },
      cam: { pos: [-6.8, 1.65, 2], look: [-2, 1.6, -20] },
      shadow: { center: [-3, 0, -6], size: 16 },
    });
  },

  rooftop(b, o) {
    const night = isNightSky(b.ctx.sky);
    b.floor(16, 16, TEX.concrete(0xa8b0ba, [1, 1]), { z: -4, tile: 3 });
    const edge = 0.5;
    for (const [x, z, len, ry] of [[0, -12, 16, 0], [0, 4, 16, 0], [-8, -4, 16, Math.PI / 2], [8, -4, 16, Math.PI / 2]]) {
      b.add(box(ry ? 0.3 : len, edge, ry ? len : 0.3, 0x8b837e, { ol: 0.02 }), x, 0, z);
      const r = PROPS.railing({ len: len - 0.4 });
      b.add(r, x, edge, z, ry);
    }
    b.add(PROPS.waterTank(), 5.5, 0, -9.5);
    b.add(PROPS.acUnit(), -5.5, 0, -9.8);
    b.add(PROPS.acUnit(), -4.2, 0, -9.8);
    const hut = new THREE.Group();
    hut.add(box(2.6, 2.6, 2.4, 0xb8b0a6, { ol: 0.02 }));
    const dr = PROPS.door({ w: 0.9, color: 0x6b635b }); dr.position.z = 1.22; hut.add(dr);
    b.add(hut, -5, 0, 1.8);
    b.doors.stairs = dr.userData.leaf;
    b.add(PROPS.ceilingPanel({ w: 0.4, d: 0.2, intensity: night ? 1.2 : 0, color: 0xfff1c1 }), -5, 2.4, 3.2);
    b.add(PROPS.bench({ color: 0xa86f46 }), 2, 0, -9, 0);
    b.add(PROPS.plant({ size: 1.1 }), 6.8, 0, 2.4);
    let s = 1;
    for (const [x, z, h] of [[-18, -14, -6], [-6, -26, -10], [12, -24, -4], [24, -6, -8], [-26, 4, -12], [20, 14, -9]]) {
      const bld = PROPS.building({ w: 9, h: 30, d: 9, color: [0x768094, 0x948074, 0x687488][s % 3], seed: s * 7, litRatio: night ? 0.5 : 0.1 });
      b.add(bld, x, h - 30, z);
      s++;
    }
    b.backdrop('skyline', { radius: 90, count: 90, minH: 10, maxH: 58, yOffset: -20, litRatio: night ? 0.55 : 0.1, haze: 0.3 });
    b.backdrop('mountains', { radius: 135, height: 22, layers: 2, arc: [-80, 80] });
    b.anchors = { edge: [0, 0, -11], hut: [-5, 0, 3.2], bench: [2, 0, -9] };
    return b.finish({
      interior: false,
      defaults: { sky: 'sunset', weather: null, fog: [35, 150] },
      cam: { pos: [1.5, 1.6, 2.5], look: [-0.5, 1.4, -11] },
      shadow: { center: [0, 0, -4], size: 14 },
    });
  },

  /**
   * Ligne Claire Woodland Trail & Clearing — crafted to match the Franco-Belgian
   * fisheye forest comic illustration (curving corner trees, terracotta trail with
   * crisp ink borders, campfire, rounded mauve boulders, grass tufts, pines, pink
   * horizon blossoms, and layered purple-slate mountain ridges).
   */
  forest(b, o) {
    const twilight = /twilight|dusk|sunset|night/.test(b.ctx.sky || '');
    b.ground(150, TEX.grass(o.grass ?? 0x6f944e, [1, 1]), { tile: 3.2, inkGroup: 'forest_grass' });
    b.floor(2.35, 84, TEX.sand(o.pathColor ?? 0xc98a63, [1, 1]), { z: -30, y: 0.012, tile: 2.2, inkGroup: 'forest_path' });

    // Tall foreground framing trees on left & right — curve dramatically into the top corners under convex fisheye!
    if (o.frameTrees !== false) {
      b.add(PROPS.tree({ kind: 'framing', leaf: 0x7ca14a, trunk: 0xc87d4b, size: 1.38, seed: 101 }), -2.42, 0, -1.35, 0.28);
      b.add(PROPS.tree({ kind: 'framing', leaf: 0x7ca14a, trunk: 0xc87d4b, size: 1.38, seed: 102 }), 2.42, 0, -1.35, -0.28);
    }

    // Hero mid-ground pine & round trees flanking the clearing
    b.add(PROPS.tree({ kind: 'pine', leaf: 0x457548, trunk: 0x9e5e3b, size: 1.42, seed: 11 }), 3.45, 0, -6.9, 0.2);
    b.add(PROPS.tree({ kind: 'pine', leaf: 0x3b6940, trunk: 0x9e5e3b, size: 1.18, seed: 12 }), -3.75, 0, -6.4, -0.3);
    b.add(PROPS.tree({ kind: 'round', leaf: 0x86a852, trunk: 0xb86e44, size: 1.12, seed: 13 }), 5.1, 0, -8.5, 0.5);
    b.add(PROPS.tree({ kind: 'pine', leaf: 0x457548, trunk: 0x9e5e3b, size: 1.15, seed: 14 }), 6.3, 0, -9.8, 0.1);

    // Soft pink comic blossom trees/bushes along the distant clearing edge (just like the reference!)
    const blossomSpots = [[-2.4, -14.8, 0.85], [-4.6, -15.6, 0.78], [2.1, -14.6, 0.82], [4.3, -15.8, 0.75]];
    blossomSpots.forEach(([bx, bz, bs], idx) => {
      b.add(PROPS.tree({ kind: 'sakura', leaf: 0xf29ab8, trunk: 0x8f5638, size: bs, seed: 40 + idx }), bx, 0, bz, idx);
    });

    // Deterministic forest trees populating the wider woodland
    const rng = makeRng(o.seed ?? 11);
    for (let i = 0; i < 64; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (3.8 + rng() * 22);
      const z = 4 - rng() * 56;
      if (Math.hypot(x - 2.35, z + 4.7) < 2.6) continue;
      if (Math.abs(z + 0.45) < 2.2 && Math.abs(x) < 4.5) continue;
      const kind = o.treeKind ?? (rng() < 0.64 ? 'pine' : 'round');
      const leaf = kind === 'pine'
        ? [0x457548, 0x3b6940, 0x528250][i % 3]
        : [0x6f994a, 0x7da652, 0x5d8a47][i % 3];
      b.add(PROPS.tree({ kind, leaf, trunk: 0xa8643e, size: 0.92 + rng() * 0.62, seed: i + 20 }), x, 0, z, rng() * 6);
    }

    // Smooth comic mauve-slate boulders + 3D comic grass tufts around bases & path borders
    const rocks = [
      [-2.15, -2.75, 1.05, 1],
      [2.05, -2.55, 0.72, 2],
      [2.15, -6.45, 0.62, 3],
      [-2.85, -9.2, 0.85, 4],
      [0.48, 0.65, 0.32, 5],
    ];
    for (const [rx, rz, rs, rseed] of rocks) {
      b.add(PROPS.rock({ color: 0x9c8290, size: rs, seed: rseed }), rx, 0, rz);
      b.add(PROPS.grassTuft({ color: 0x7cb058, size: 0.95 }), rx + (rx < 0 ? 0.32 : -0.28), 0, rz + 0.26);
    }
    const tufts = [
      [-1.45, 0.5, 1.2], [1.45, 0.4, 1.25], [-1.55, -1.2, 1.0], [1.58, -1.4, 1.05],
      [-1.65, -4.4, 0.95], [1.55, -3.7, 0.9], [-1.55, -7.2, 0.9], [2.95, -3.4, 1.0],
    ];
    tufts.forEach(([tx, tz, ts], idx) => {
      b.add(PROPS.grassTuft({ color: 0x7ab058, size: ts }), tx, 0, tz, (idx % 3 - 1) * 0.25);
    });

    if (o.campfire !== false) b.add(PROPS.campfire({ intensity: 1.9 }), 1.95, 0, -4.25);

    b.backdrop('treeline', { radius: 44, count: 130, color: twilight ? 0x4c6b58 : 0x3d6e4a, kind: 'pine' });
    b.backdrop('mountains', {
      radius: 118,
      layers: 3,
      height: 28,
      color: twilight ? 0x7e6594 : 0x5c7396,
      snow: Boolean(o.snow),
    });

    b.anchors = { campfire: [2.35, 0, -4.7], path: [0, 0, -12] };
    return b.finish({
      interior: false,
      defaults: { sky: 'day_clear', weather: null, fog: [42, 155] },
      cam: { pos: [0, 1.58, 1.35], look: [0, 1.22, -4.2] },
      shadow: { center: [0, 0, -4], size: 16 },
    });
  },

  park(b, o) {
    b.ground(140, TEX.grass(0x72a854, [1, 1]), { tile: 3 });
    b.floor(3, 80, TEX.pavers(0xd4cab8, [1, 1]), { z: -30, y: 0.01, tile: 1.2, inkGroup: 'park_walk_main' });
    b.floor(40, 3, TEX.pavers(0xd4cab8, [1, 1]), { z: -14, y: 0.012, tile: 1.2, inkGroup: 'park_walk_cross' });
    const rng = makeRng(o.seed ?? 21);
    const sakura = o.sakura ?? false;
    for (let i = 0; i < 30; i++) {
      const side = i % 2 ? 1 : -1;
      const x = side * (4 + rng() * 14);
      const z = 6 - rng() * 50;
      b.add(PROPS.tree({
        kind: sakura ? 'sakura' : 'round',
        leaf: sakura ? [0xf9a8d4, 0xfbcfe8, 0xf472b6][i % 3] : [0x5da152, 0x6cb05c][i % 2],
        trunk: 0xa8643e,
        size: 1 + rng() * 0.5,
        seed: i,
      }), x, 0, z);
    }
    for (const z of [-4, -10, -20]) {
      b.add(PROPS.bench(), -2.3, 0, z, Math.PI / 2);
      b.add(PROPS.streetLamp({ intensity: isNightSky(b.ctx.sky) ? 1.8 : 0 }), 2.1, 0, z - 2, Math.PI);
    }
    for (let i = 0; i < 14; i++) b.add(PROPS.flowers({ seed: i * 2, n: 8, spread: 1 }), (i % 2 ? 1 : -1) * (2.5 + rng() * 6), 0, 3 - rng() * 30);
    b.add(PROPS.trashCan(), 2.2, 0, -7);
    const f = new THREE.Group();
    f.add(cyl(2.0, 2.1, 0.5, 0xe2e8f0, { seg: 24, inkGroup: 'park_fountain_base' }));
    const water = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.05, 24), toonMat(0x60a5fa, { steps: 2 }));
    water.position.y = 0.46; water.userData.inkGroup = 'park_fountain_water'; f.add(water);
    f.add(cyl(0.25, 0.35, 1.4, 0xe2e8f0, { y: 0.7, inkGroup: 'park_fountain_col' }));
    f.add(cyl(0.8, 0.6, 0.18, 0xe2e8f0, { y: 1.45, seg: 20, inkGroup: 'park_fountain_top' }));
    b.add(f, 0, 0, -14);
    b.backdrop('hills', { radius: 75, color: 0x659e5b });
    b.backdrop('skyline', { radius: 115, count: 48, arc: [-70, 70] });
    b.anchors = { fountain: [0, 0, -14], bench: [-2.3, 0, -4] };
    return b.finish({
      interior: false,
      defaults: { sky: 'day_clear', weather: sakura ? 'petals' : null, fog: [32, 130] },
      cam: { pos: [0.6, 1.6, 3], look: [0, 1.2, -14] },
      shadow: { center: [0, 0, -6], size: 16 },
    });
  },

  beach(b, o) {
    b.floor(140, 70, TEX.sand(0xf3dfa8, [1, 1]), { z: 22, tile: 3, inkGroup: 'beach_sand' });
    b.backdrop('ocean', { z0: -78, radius: 75 });
    const foam = box(140, 0.02, 0.65, 0xffffff, { ol: 0, cast: false, inkGroup: 'beach_foam' });
    b.add(foam, 0, 0, -12.8);
    b.animators.push((t) => { foam.position.z = -12.8 + Math.sin(t * 0.8) * 0.4; });
    for (const [x, z, s] of [[-6, -2, 1.1], [-9, -6, 0.9], [7, -3, 1.2], [10, 2, 1.0]]) b.add(PROPS.tree({ kind: 'palm', leaf: 0x4ca654, trunk: 0xb07c4f, size: s, seed: x }), x, 0, z);
    for (let i = 0; i < 6; i++) b.add(PROPS.rock({ size: 0.6 + (i % 3) * 0.4, seed: i, color: 0x9c8e84 }), -12 + i * 4.6, 0, -9 - (i % 2));
    const umb = new THREE.Group();
    umb.add(cyl(0.03, 0.03, 2.2, 0xf8fafc, { ol: 0.004, inkGroup: 'beach_umb_pole' }));
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.5, 12, 1, true), toonMat(0xef4444, { side: THREE.DoubleSide, steps: 2 }));
    canopy.position.y = 2.2; canopy.userData.inkGroup = 'beach_umb_top'; umb.add(canopy);
    b.add(umb, 2.5, 0, -4);
    const towel = box(0.9, 0.02, 1.8, 0x38bdf8, { ol: 0.004, cast: false, inkGroup: 'beach_towel' });
    b.add(towel, 2.5, 0, -3.4);
    b.backdrop('hills', { radius: 70, color: 0x5c9654, arc: [100, 260], height: 10 });
    b.anchors = { shore: [0, 0, -12], umbrella: [2.5, 0, -4] };
    return b.finish({
      interior: false,
      defaults: { sky: 'golden_hour', weather: null, fog: [45, 155] },
      cam: { pos: [0, 1.6, 4], look: [0, 1.4, -20] },
      shadow: { center: [0, 0, -2], size: 16 },
    });
  },

  suburb(b, o) {
    b.ground(140, TEX.grass(0x70a854, [1, 1]), { tile: 3, inkGroup: 'suburb_grass' });
    b.floor(7, 120, TEX.asphalt(0x474d59, [1, 1]), { z: -40, y: 0.01, tile: 3, inkGroup: 'suburb_road' });
    for (let z = 5; z > -90; z -= 4) b.add(box(0.15, 0.012, 1.8, 0xfacc15, { ol: 0, cast: false, inkGroup: `sub_dash_${z}` }), 0, 0.016, z);
    const palette = [[0xfaf0d7, 0xc2543d], [0xe0f2fe, 0x475569], [0xfce7f3, 0x9a3412], [0xecfccb, 0x166534], [0xfef3c7, 0x991b1b]];
    let i = 0;
    for (const sx of [-1, 1]) {
      for (let z = -2; z > -60; z -= 11) {
        const [wall, roof] = palette[i % palette.length];
        b.add(PROPS.house({ wall, roof }), sx * 11, 0, z, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
        b.add(PROPS.fence({ len: 8 }), sx * 6.2, 0, z, Math.PI / 2);
        b.add(PROPS.mailbox(), sx * 5.0, 0, z + 2.5);
        b.add(PROPS.tree({ kind: 'round', size: 1.1, seed: i }), sx * 7.8, 0, z - 4.5);
        i++;
      }
    }
    for (let z = 0; z > -60; z -= 16) b.add(PROPS.streetLamp({ intensity: isNightSky(b.ctx.sky) ? 2 : 0 }), 4.2, 0, z, Math.PI);
    b.add(PROPS.car({ color: 0x0ea5e9 }), -2.2, 0, -16);
    b.backdrop('hills', { radius: 80 });
    b.backdrop('treeline', { radius: 55, kind: 'round', color: 0x4d8a50, count: 100 });
    b.anchors = { houseL: [-7, 0, -2], houseR: [7, 0, -13] };
    return b.finish({
      interior: false,
      defaults: { sky: 'day_clear', fog: [32, 130] },
      cam: { pos: [-1.5, 1.6, 3], look: [0, 1.3, -25] },
      shadow: { center: [0, 0, -6], size: 18 },
    });
  },

  alley(b, o) {
    b.floor(5, 40, TEX.asphalt(0x3b404c, [1, 1]), { z: -14, tile: 2, inkGroup: 'alley_floor' });
    for (const sx of [-1, 1]) {
      b.slab(0.4, 14, 40, TEX.brick(sx > 0 ? 0x9c4d3b : 0x8a624e, 0xd6cab8), sx * 2.6, 7, -14, { tile: 2.5, inkGroup: `alley_wall_${sx}` });
      for (let z = -2; z > -32; z -= 7) {
        const pipe = cyl(0.06, 0.06, 14, 0x64748b, { ol: 0.008, inkGroup: `alley_pipe_${sx}_${z}` });
        b.add(pipe, sx * 2.35, 0, z);
        const wf = PROPS.windowFrame({ w: 1.0, h: 1.0, curtains: null, color: 0x475569 });
        b.add(wf, sx * 2.38, 3.6, z - 3, sx > 0 ? -Math.PI / 2 : Math.PI / 2);
      }
    }
    const dumpster = new THREE.Group();
    dumpster.add(box(1.8, 1.2, 1.0, 0x15803d, { ol: 0.02, inkGroup: 'dump_body' }));
    const lid = box(1.85, 0.08, 1.05, 0x166534, { ol: 0.01, inkGroup: 'dump_lid' }); lid.position.y = 1.24; lid.rotation.x = -0.1; dumpster.add(lid);
    b.add(dumpster, 1.4, 0, -7, -Math.PI / 2);
    for (let i = 0; i < 5; i++) b.add(sphere(0.3, 0x334155, { ol: 0.01, scale: [1, 0.8, 1], inkGroup: `bag_${i}` }), -1.7 + (i % 2) * 0.4, 0.22, -10 - i * 0.5);
    b.add(PROPS.crate({ size: 0.6 }), -1.8, 0, -4);
    b.add(PROPS.barrel(), -1.7, 0, -15);
    b.add(PROPS.ceilingPanel({ w: 0.3, d: 0.3, intensity: 1.6, color: 0xffc77a, range: 9 }), 2.2, 3.4, -9);
    b.add(PROPS.ceilingPanel({ w: 0.3, d: 0.3, intensity: 1.2, color: 0x93c5fd, range: 8 }), -2.2, 3.4, -20);
    for (const [x, z, s] of [[0.3, -5, 1.2], [-0.6, -12, 0.9], [0.6, -18, 1.4]]) {
      const p = new THREE.Mesh(new THREE.CircleGeometry(s, 20), new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.45 }));
      p.rotation.x = -Math.PI / 2; p.scale.y = 0.6; p.position.set(x, 0.008, z); p.userData.noInk = true; b.group.add(p);
    }
    b.add(box(5.6, 6, 0.4, 0x574139, { ol: 0.02, inkGroup: 'alley_end' }), 0, 0, -34);
    b.backdrop('skyline', { radius: 80, minH: 25, maxH: 60, arc: [-30, 30], count: 18 });
    b.anchors = { dumpster: [1.4, 0, -7], end: [0, 0, -30] };
    return b.finish({
      interior: false,
      defaults: { sky: 'storm', weather: 'rain', fog: [8, 46] },
      cam: { pos: [-0.4, 1.6, 2], look: [0.2, 1.4, -20] },
      shadow: { center: [0, 0, -8], size: 12 },
    });
  },

  elevator(b, o) {
    const w = 2.2;
    const d = 2.2;
    const h = 2.6;
    b.room({
      w, d, h, z: -0.6,
      floor: TEX.checker(0x475569, 0x334155, [1, 1]), floorTile: 0.6,
      wall: TEX.metalPanel(0xa8b2c1, [1, 1]), wallTile: 1.1,
      ceiling: 0xe2e8f0,
      openings: [{ side: 'n', at: 0, w: 1.2, h: 2.1, kind: 'hole' }],
    });
    const leaves = [];
    for (const sx of [-1, 1]) {
      const leaf = box(0.6, 2.1, 0.05, 0xcbd5e1, { ol: 0.01, inkGroup: `elev_door_${sx}` });
      leaf.position.set(sx * 0.3, 0, -1.68);
      b.group.add(leaf);
      leaves.push({ m: leaf, sx });
    }
    b.doors.elevator = {
      set(open) { for (const l of leaves) l.m.position.x = l.sx * (0.3 + open * 0.58); },
    };
    const panel = box(0.22, 0.6, 0.04, 0x475569, { ol: 0.006, y: 0, inkGroup: 'elev_panel' });
    b.add(panel, 0.85, 1.2, -1.68);
    const bm = glowMat(0xfbbf24, 1.15);
    for (let i = 0; i < 6; i++) { const bt = sphere(0.025, bm, { ol: 0, inkGroup: `elev_btn_${i}` }); b.add(bt, 0.81 + (i % 2) * 0.08, 1.0 + Math.floor(i / 2) * 0.12, -1.65); }
    const disp = plane(0.42, 0.16, new THREE.MeshBasicMaterial({ map: TEX.sign(o.floorLabel ?? 'B3', 0x16151d, 0xef4444, 128, 48), toneMapped: false }));
    b.add(disp, 0, 2.4, -1.64);
    b.add(PROPS.ceilingPanel({ w: 1.0, d: 1.0, intensity: 0.9, range: 4 }), 0, 2.58, -0.6);
    const rail = cyl(0.025, 0.025, 1.8, 0xe2e8f0, { ol: 0.004, y: 0, inkGroup: 'elev_rail' });
    rail.rotation.x = Math.PI / 2;
    b.add(rail, -1.0, 0.95, -0.6);
    b.room({ w: 3, d: 6, h: 2.6, z: -4.8, floor: TEX.tiles(0x64748b, 0x475569, [1, 1], 2), wall: 0x475569, ceiling: 0x334155, skipWalls: ['s'] });
    b.add(PROPS.ceilingPanel({ w: 0.3, d: 1, intensity: 0.5, color: 0x86efac, range: 5 }), 0, 2.58, -5.5);
    b.anchors = { doors: [0, 0, -1.7], corridor: [0, 0, -5.5] };
    return b.finish({
      interior: true,
      defaults: { sky: 'night_clear', fog: [5, 28] },
      cam: { pos: [-0.2, 1.6, 0.25], look: [0, 1.3, -2] },
      shadow: { center: [0, 0, -0.6], size: 4 },
    });
  },

  castle_hall(b, o) {
    b.room({
      w: 10, d: 22, h: 7.5, z: -8,
      floor: TEX.stone(0x9c9689, [1, 1]), floorTile: 2,
      wall: TEX.stone(0xa39e93, [1, 1]), wallTile: 2.5,
      ceiling: 0x5c554e,
      openings: [
        { side: 'n', at: -2.6, w: 1.4, h: 3.4, y: 2.6, kind: 'window', curtains: null, frame: 0x474039 },
        { side: 'n', at: 2.6, w: 1.4, h: 3.4, y: 2.6, kind: 'window', curtains: null, frame: 0x474039 },
      ],
    });
    const runner = plane(2.2, 20, toonMat(0xb91c1c, { steps: 2 }), { inkGroup: 'castle_runner' });
    runner.rotation.x = -Math.PI / 2; runner.position.set(0, 0.008, -8); b.group.add(runner);
    for (let z = 0; z >= -16; z -= 4) {
      b.add(PROPS.pillar({ h: 7.5 }), -3.4, 0, z);
      b.add(PROPS.pillar({ h: 7.5 }), 3.4, 0, z);
      b.add(PROPS.banner({ color: z % 8 === 0 ? 0x1d4ed8 : 0xb91c1c }), -4.85, 5.4, z - 2, Math.PI / 2);
      b.add(PROPS.banner({ color: z % 8 === 0 ? 0xb91c1c : 0x1d4ed8 }), 4.85, 5.4, z - 2, -Math.PI / 2);
      if (z % 8 === 0) {
        b.add(PROPS.torch({ intensity: 1.6 }), -4.86, 2.6, z - 2, Math.PI / 2);
        b.add(PROPS.torch({ intensity: 1.6 }), 4.86, 2.6, z - 2, -Math.PI / 2);
      }
    }
    const dais = box(5, 0.4, 3, 0x7c766c, { ol: 0.02, inkGroup: 'castle_dais' });
    b.add(dais, 0, 0, -17.2);
    b.add(PROPS.throne(), 0, 0.4, -17.6);
    b.add(PROPS.barrel(), 4.2, 0, 1.5);
    b.add(PROPS.crate(), -4.2, 0, 1.5);
    b.backdrop('mountains', { radius: 120, height: 34, layers: 3, snow: true, arc: [-60, 60] });
    b.anchors = { throne: [0, 0.4, -17.2], aisle: [0, 0, -8] };
    return b.finish({
      interior: true,
      defaults: { sky: 'dusk', weather: 'dust', fog: [16, 85] },
      cam: { pos: [0.6, 1.65, 3], look: [0, 2.0, -17] },
      shadow: { center: [0, 0, -8], size: 14 },
    });
  },

  spaceship(b, o) {
    b.room({
      w: 9, d: 8, h: 3.4, z: -2.6,
      floor: TEX.metalPanel(0x5c687a, [1, 1]), floorTile: 1.2,
      wall: TEX.metalPanel(0x748296, [1, 1]), wallTile: 1.4,
      ceiling: 0x3f4a5c,
      openings: [{ side: 'n', at: 0, w: 6.4, h: 2.2, y: 0.7, kind: 'window', curtains: null, frame: 0x1e293b, mullions: true }],
    });
    for (const x of [-2.6, 0, 2.6]) b.add(PROPS.sciConsole({ glow: x === 0 ? 0xf43f5e : 0x38bdf8 }), x, 0, -5.4);
    b.add(PROPS.chair({ color: 0x1e293b, seat: 0x334155 }), 0, 0, -4.3, Math.PI);
    const stripM = glowMat(0x38bdf8, 1.05);
    for (const sx of [-1, 1]) {
      const strip = plane(0.06, 8, stripM, { noInk: true }); strip.rotation.x = -Math.PI / 2; strip.position.set(sx * 4.3, 0.012, -2.6); b.group.add(strip);
      const strip2 = plane(8, 0.05, stripM, { noInk: true }); strip2.rotation.y = sx * -Math.PI / 2; strip2.position.set(sx * 4.43, 2.9, -2.6); b.group.add(strip2);
    }
    b.practicals.push({ light: null, base: 1, flicker: 0, emissiveMats: [stripM] });
    b.add(PROPS.ceilingPanel({ w: 2.4, d: 0.4, intensity: 0.7, color: 0xe0f2fe }), 0, 3.38, -2.6);
    b.add(PROPS.crate({ size: 0.6, color: 0x94a3b8 }), 3.6, 0, 0.6);
    const planet = new THREE.Mesh(new THREE.SphereGeometry(28, 40, 28), toonMat(0x3b82f6, { steps: 2 }));
    planet.position.set(18, -14, -90);
    planet.userData.inkGroup = 'space_planet';
    b.group.add(planet);
    const ring = new THREE.Mesh(new THREE.RingGeometry(34, 46, 64), new THREE.MeshBasicMaterial({ color: 0xc4b5fd, side: THREE.DoubleSide, transparent: true, opacity: 0.7, fog: false }));
    ring.position.copy(planet.position); ring.rotation.x = 1.2; ring.rotation.y = 0.3;
    ring.userData.noInk = true;
    b.group.add(ring);
    const moon = new THREE.Mesh(new THREE.SphereGeometry(4, 24, 16), toonMat(0xfef08a, { steps: 2 }));
    moon.position.set(-24, 12, -80);
    moon.userData.inkGroup = 'space_moon';
    b.group.add(moon);
    b.animators.push((t) => { planet.rotation.y = t * 0.02; moon.position.y = 12 + Math.sin(t * 0.05) * 0.5; });
    b.anchors = { captain: [0, 0, -4.3], window: [0, 1.8, -6.5] };
    return b.finish({
      interior: true,
      defaults: { sky: 'space', fog: null, lockSky: true },
      cam: { pos: [1.4, 1.6, 0.8], look: [0, 1.5, -7] },
      shadow: { center: [0, 0, -2.6], size: 9 },
    });
  },

  studio(b, o) {
    const color = o.color ?? 0xdbeafe;
    const geo = new THREE.CylinderGeometry(14, 14, 12, 48, 1, true);
    const cyc = new THREE.Mesh(geo, toonMat(color, { side: THREE.BackSide, steps: 2 }));
    cyc.position.set(0, 6, -4);
    cyc.userData.noInk = true;
    b.group.add(cyc);
    b.floor(40, 40, toonMat(new THREE.Color(color).offsetHSL(0, 0, -0.04).getHex(), { steps: 2 }), { z: -4, inkGroup: 'studio_floor' });
    b.add(PROPS.plant({ size: 1.3 }), -2.6, 0, -6);
    b.add(PROPS.floorLamp({ intensity: 0.8 }), 2.8, 0, -6);
    b.anchors = { center: [0, 0, -4] };
    return b.finish({
      interior: true,
      defaults: { sky: 'day_clear', fog: null },
      cam: { pos: [0, 1.5, 1.5], look: [0, 1.25, -4] },
      shadow: { center: [0, 0, -4], size: 8 },
    });
  },
};

export const ENVIRONMENT_NAMES = Object.keys(ENVIRONMENTS);

export const ENV_DEFAULT_SKY = {
  bedroom: 'night_city', living_room: 'golden_hour', classroom: 'day_clear', school_hallway: 'dusk',
  hospital_corridor: 'night_clear', office: 'day_cloudy', cafe: 'golden_hour', convenience_store: 'night_city',
  city_street: 'night_city', rooftop: 'sunset', forest: 'twilight', park: 'day_clear', beach: 'golden_hour',
  suburb: 'day_clear', alley: 'storm', elevator: 'night_clear', castle_hall: 'dusk', spaceship: 'space', studio: 'day_clear',
};
export const ENV_LOCKED_SKY = new Set(['spaceship']);

export function buildEnvironment(name, ctx, opts = {}) {
  const fn = ENVIRONMENTS[name] || ENVIRONMENTS.studio;
  const b = new EnvBuilder(ctx);
  const env = fn(b, opts);
  env.name = ENVIRONMENTS[name] ? name : 'studio';
  return env;
}
