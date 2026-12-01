import * as THREE from 'three';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { TEX } from './textures.js';
import { makeRng } from '../core/noise.js';

/**
 * LIGNE CLAIRE PROP LIBRARY
 *
 *  - Clean 2-step gouache colors + strategic `inkGroup` tagging so multi-sphere canopies
 *    and bushes merge into single scalloped comic cloud silhouettes (zero overlapping circle noise!)
 *  - Smooth rounded boulders, bark-inked terracotta tree trunks, 3D comic grass tufts,
 *    and two-tone ink-outlined cartoon flames.
 */

export const INK = 0x16151d;
let _propSeq = 1;
const matCache = new Map();

export function mat(color, opts = {}) {
  if (opts.map || opts.emissive || opts.transparent || opts.side) return toonMat(color, { steps: 2, ...opts });
  const k = `${color}|${opts.steps ?? 2}`;
  if (!matCache.has(k)) matCache.set(k, toonMat(color, { steps: opts.steps ?? 2 }));
  return matCache.get(k);
}

export function glowMat(color, intensity = 1) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
}

export function box(w, h, d, color, { ol = 0.012, map = null, x = null, y = null, z = null, rx = 0, ry = 0, rz = 0, cast = false, inkGroup = null } = {}) {
  const m = map ? toonMat(color, { map, steps: 2 }) : (color instanceof THREE.Material ? color : mat(color));
  const mesh = outlinedMesh(new THREE.BoxGeometry(w, h, d), m, { outline: ol, outlineColor: INK, castShadow: cast, receiveShadow: false, inkGroup });
  if (x != null) mesh.position.x = x;
  mesh.position.y = y ?? h / 2;
  if (z != null) mesh.position.z = z;
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  return mesh;
}

export function cyl(rTop, rBot, h, color, { ol = 0.012, seg = 16, x = null, y = null, z = null, rx = 0, ry = 0, rz = 0, inkGroup = null } = {}) {
  const m = color instanceof THREE.Material ? color : mat(color);
  const mesh = outlinedMesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m, { outline: ol, outlineColor: INK, castShadow: false, receiveShadow: false, inkGroup });
  if (x != null) mesh.position.x = x;
  mesh.position.y = y ?? h / 2;
  if (z != null) mesh.position.z = z;
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  return mesh;
}

export function sphere(r, color, { ol = 0.012, seg = 16, x = null, y = null, z = null, scale = null, inkGroup = null } = {}) {
  const m = color instanceof THREE.Material ? color : mat(color);
  const mesh = outlinedMesh(new THREE.SphereGeometry(r, seg, Math.max(10, Math.round(seg * 0.75))), m, { outline: ol, outlineColor: INK, castShadow: false, receiveShadow: false, inkGroup });
  if (x != null) mesh.position.x = x;
  if (y != null) mesh.position.y = y;
  if (z != null) mesh.position.z = z;
  if (scale) mesh.scale.set(...scale);
  return mesh;
}

export function plane(w, h, material, { x = null, y = null, z = null, rx = 0, ry = 0, rz = 0, inkGroup = null, noInk = false } = {}) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.receiveShadow = false;
  if (x != null) mesh.position.x = x;
  if (y != null) mesh.position.y = y;
  if (z != null) mesh.position.z = z;
  if (rx || ry || rz) mesh.rotation.set(rx, ry, rz);
  if (inkGroup != null) mesh.userData.inkGroup = inkGroup;
  if (noInk) mesh.userData.noInk = true;
  return mesh;
}

function practical(group, light, { flicker = 0, emissiveMats = [], base = null } = {}) {
  group.userData.practical = { light, base: base ?? (light ? light.intensity : 1), flicker, emissiveMats };
  return group;
}

let _grassBladeGeo = null;
function getGrassTuftGeometry() {
  if (_grassBladeGeo) return _grassBladeGeo;
  const s = new THREE.Shape();
  s.moveTo(-0.22, 0);
  s.lineTo(-0.26, 0.24);
  s.lineTo(-0.10, 0.09);
  s.lineTo(0.0, 0.30);
  s.lineTo(0.10, 0.09);
  s.lineTo(0.25, 0.22);
  s.lineTo(0.20, 0);
  s.closePath();
  _grassBladeGeo = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false });
  return _grassBladeGeo;
}

/* ───────────────────────────── PROPS ───────────────────────────── */

export const PROPS = {
  bed({ sheet = 0xf8fafc, blanket = 0x6d8fd6, frame = 0x9a6842 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.05, 0.28, 2.05, frame, { inkGroup: `bed_${uid}_f` }));
    const mattress = box(0.98, 0.18, 1.96, sheet, { inkGroup: `bed_${uid}_m` }); mattress.position.y = 0.37; g.add(mattress);
    const blanketM = box(1.0, 0.08, 1.3, blanket, { inkGroup: `bed_${uid}_b` }); blanketM.position.set(0, 0.48, 0.3); g.add(blanketM);
    const pillow = box(0.62, 0.12, 0.32, 0xffffff, { ol: 0.01, inkGroup: `bed_${uid}_p` }); pillow.position.set(0, 0.52, -0.72); g.add(pillow);
    const head = box(1.08, 0.75, 0.08, frame, { inkGroup: `bed_${uid}_h` }); head.position.set(0, 0.5, -1.02); g.add(head);
    return g;
  },

  desk({ color = 0xd1a374, w = 1.2, d = 0.6 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const top = box(w, 0.05, d, color, { inkGroup: `desk_${uid}_top` }); top.position.y = 0.74; g.add(top);
    for (const [idx, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      const leg = box(0.05, 0.72, 0.05, color, { ol: 0.008, inkGroup: `desk_${uid}_l${idx}` });
      leg.position.set(x * (w / 2 - 0.05), 0.36, z * (d / 2 - 0.05));
      g.add(leg);
    }
    return g;
  },

  chair({ color = 0x475569, seat = 0xe11d48 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const s = box(0.42, 0.05, 0.42, seat, { inkGroup: `chair_${uid}_s` }); s.position.y = 0.45; g.add(s);
    const back = box(0.42, 0.42, 0.05, seat, { inkGroup: `chair_${uid}_b` }); back.position.set(0, 0.68, -0.19); g.add(back);
    for (const [idx, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      const leg = box(0.035, 0.44, 0.035, color, { ol: 0.006, inkGroup: `chair_${uid}_l${idx}` });
      leg.position.set(x * 0.18, 0.22, z * 0.18);
      g.add(leg);
    }
    return g;
  },

  roundTable({ color = 0xefe3d0, r = 0.42 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(r, r, 0.05, color, { y: 0.74, seg: 24, inkGroup: `rt_${uid}_top` }));
    g.add(cyl(0.04, 0.04, 0.72, 0x374151, { y: 0.36, inkGroup: `rt_${uid}_stem` }));
    g.add(cyl(0.22, 0.24, 0.04, 0x374151, { y: 0.02, inkGroup: `rt_${uid}_base` }));
    return g;
  },

  sofa({ color = 0x6b93a8 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.9, 0.42, 0.85, color, { inkGroup: `sofa_${uid}_base` }));
    const back = box(1.9, 0.5, 0.22, color, { inkGroup: `sofa_${uid}_back` }); back.position.set(0, 0.62, -0.32); g.add(back);
    for (const x of [-0.95, 0.95]) { const arm = box(0.2, 0.62, 0.85, color, { inkGroup: `sofa_${uid}_arm_${x}` }); arm.position.set(x, 0.31, 0); g.add(arm); }
    for (const x of [-0.45, 0.45]) { const c = box(0.84, 0.12, 0.6, new THREE.Color(color).offsetHSL(0, 0, 0.05).getHex(), { inkGroup: `sofa_${uid}_cush_${x}` }); c.position.set(x, 0.48, 0.08); g.add(c); }
    return g;
  },

  tv({ on = true, screenTop = 0x60a5fa, screenBottom = 0x2563eb } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.4, 0.45, 0.42, 0x475569, { inkGroup: `tv_${uid}_stand` }));
    const frame = box(1.25, 0.72, 0.06, 0x1e293b, { inkGroup: `tv_${uid}_frame` }); frame.position.y = 0.88; g.add(frame);
    const sm = on ? new THREE.MeshBasicMaterial({ map: TEX.screenGlow(screenTop, screenBottom, false), toneMapped: false }) : mat(0x0f172a);
    const screen = plane(1.15, 0.62, sm, { inkGroup: `tv_${uid}_scr` }); screen.position.set(0, 0.88, 0.032); g.add(screen);
    let light = null;
    if (on) {
      light = new THREE.PointLight(screenTop, 0.6, 4, 1.6);
      light.position.set(0, 0.9, 0.5);
      g.add(light);
    }
    return practical(g, light, { emissiveMats: on ? [sm] : [] });
  },

  floorLamp({ shade = 0xfef08a, light = 0xffe4a0, intensity = 1.1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.16, 0.18, 0.04, 0x27272a, { inkGroup: `fl_${uid}_base` }));
    g.add(cyl(0.018, 0.018, 1.45, 0x27272a, { y: 0.74, inkGroup: `fl_${uid}_pole` }));
    const sm = glowMat(shade, 1.0);
    const sh = outlinedMesh(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 18, 1, true), sm, { outline: 0.01, outlineColor: INK, inkGroup: `fl_${uid}_shade` });
    sh.position.y = 1.52; g.add(sh);
    const l = new THREE.PointLight(light, intensity, 6, 1.4);
    l.position.y = 1.45; g.add(l);
    return practical(g, l, { emissiveMats: [sm] });
  },

  deskLamp({ color = 0xf43f5e, light = 0xffe4b5 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.07, 0.08, 0.02, color, { inkGroup: `dl_${uid}_base` }));
    const arm = cyl(0.012, 0.012, 0.32, color, { inkGroup: `dl_${uid}_arm` }); arm.position.y = 0.17; arm.rotation.z = 0.25; g.add(arm);
    const headM = glowMat(0xfef08a, 1);
    const head = outlinedMesh(new THREE.ConeGeometry(0.08, 0.12, 16, 1, true), mat(color), { outline: 0.008, outlineColor: INK, inkGroup: `dl_${uid}_head` });
    head.position.set(0.06, 0.34, 0); head.rotation.z = 2.4; g.add(head);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 10, 8), headM); bulb.position.set(0.09, 0.31, 0); bulb.userData.inkGroup = `dl_${uid}_bulb`; g.add(bulb);
    const l = new THREE.PointLight(light, 0.7, 3, 1.6); l.position.set(0.12, 0.25, 0); g.add(l);
    return practical(g, l, { emissiveMats: [headM] });
  },

  ceilingPanel({ w = 1.2, d = 0.3, color = 0xfffbeb, intensity = 0.85, range = 7, light = true } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const em = glowMat(color, 1);
    const frame = box(w + 0.06, 0.04, d + 0.06, 0xcbd5e1, { ol: 0.006, cast: false, inkGroup: `cp_${uid}_frame` }); g.add(frame);
    const panel = plane(w, d, em, { inkGroup: `cp_${uid}_panel` }); panel.rotation.x = Math.PI / 2; panel.position.y = -0.005; g.add(panel);
    let l = null;
    if (light) { l = new THREE.PointLight(color, intensity, range, 1.3); l.position.y = -0.25; g.add(l); }
    return practical(g, l, { emissiveMats: [em] });
  },

  pendantLight({ color = 0xfde047, cord = 1.0, intensity = 0.9 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const c = cyl(0.007, 0.007, cord, 0x16151d, { ol: 0, y: -cord / 2, inkGroup: `pl_${uid}_cord` }); g.add(c);
    const shadeM = mat(0x2c3242);
    const sh = outlinedMesh(new THREE.ConeGeometry(0.18, 0.2, 18, 1, true), shadeM, { outline: 0.01, outlineColor: INK, inkGroup: `pl_${uid}_shade` });
    sh.position.y = -cord - 0.05; g.add(sh);
    const bm = glowMat(color, 1.05);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), bm); bulb.position.y = -cord - 0.12; bulb.userData.inkGroup = `pl_${uid}_bulb`; g.add(bulb);
    const l = new THREE.PointLight(color, intensity, 5, 1.5); l.position.y = -cord - 0.2; g.add(l);
    return practical(g, l, { emissiveMats: [bm] });
  },

  bookshelf({ w = 1.0, h = 1.9, color = 0x8b5e3c, seed = 3 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(w, h, 0.34, color, { inkGroup: `bs_${uid}_frame` }));
    const shelves = 4;
    for (let i = 0; i < shelves; i++) {
      const books = plane(w - 0.1, h / shelves - 0.08, new THREE.MeshToonMaterial({ map: TEX.books(seed + i) }), { inkGroup: `bs_${uid}_row${i}` });
      books.position.set(0, (i + 0.5) * (h / shelves), 0.172);
      g.add(books);
    }
    return g;
  },

  wardrobe({ color = 0xdecbb0 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.1, 2.0, 0.6, color, { inkGroup: `wd_${uid}` }));
    const line = box(0.015, 1.9, 0.012, 0x16151d, { ol: 0, inkGroup: `wd_${uid}_seam` }); line.position.set(0, 1.0, 0.305); g.add(line);
    for (const x of [-0.06, 0.06]) { const k = sphere(0.022, 0xfacc15, { ol: 0.004, inkGroup: `wd_${uid}_k${x}` }); k.position.set(x, 1.0, 0.32); g.add(k); }
    return g;
  },

  plant({ pot = 0xc95a32, leaf = 0x569448, size = 1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.16 * size, 0.12 * size, 0.3 * size, pot, { inkGroup: `plant_${uid}_pot` }));
    const rng = makeRng(pot % 97 + size);
    // Unified `inkGroup` across plant foliage puffs -> clean scalloped comic houseplant silhouette!
    for (let i = 0; i < 5; i++) {
      const s = sphere(0.16 * size, leaf, { ol: 0.01, inkGroup: `plant_${uid}_leaves` });
      s.position.set((rng() - 0.5) * 0.22 * size, (0.42 + rng() * 0.28) * size, (rng() - 0.5) * 0.22 * size);
      s.scale.set(1, 1.2, 1);
      g.add(s);
    }
    return g;
  },

  rug({ w = 2, d = 1.4, color = 0xb47ce0 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const r = plane(w, d, toonMat(0xffffff, { map: TEX.carpet(color, [1, 1]), steps: 1 }), { inkGroup: `rug_${uid}` });
    r.rotation.x = -Math.PI / 2; r.position.y = 0.008; g.add(r);
    return g;
  },

  wallPoster({ title = 'DREAM', bg = 0x2563eb, fg = 0xfde047, w = 0.5, h = 0.7 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const p = plane(w, h, new THREE.MeshToonMaterial({ map: TEX.poster(title, bg, fg) }), { inkGroup: `poster_${uid}` });
    g.add(p);
    return g;
  },

  wallClock({ face = 0xffffff } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rim = outlinedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), mat(0x2c3242), { outline: 0.008, outlineColor: INK, inkGroup: `clk_${uid}_rim` });
    rim.rotation.x = Math.PI / 2; g.add(rim);
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), mat(face, { steps: 1 })); f.position.z = 0.027; f.userData.inkGroup = `clk_${uid}_face`; g.add(f);
    const hand1 = box(0.014, 0.12, 0.006, 0x16151d, { ol: 0, y: 0, inkGroup: `clk_${uid}_h` }); hand1.position.set(0, 0.05, 0.032); g.add(hand1);
    const hand2 = box(0.08, 0.014, 0.006, 0x16151d, { ol: 0, y: 0, inkGroup: `clk_${uid}_h` }); hand2.position.set(0.035, 0, 0.033); g.add(hand2);
    return g;
  },

  door({ color = 0xa86f46, frame = 0xf1f5f9, w = 0.9, h = 2.05, window: hasWindow = false } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const frameInk = `door_${uid}_frame`;
    const fl = box(0.08, h + 0.08, 0.14, frame, { inkGroup: frameInk }); fl.position.x = -w / 2 - 0.04; g.add(fl);
    const fr = box(0.08, h + 0.08, 0.14, frame, { inkGroup: frameInk }); fr.position.x = w / 2 + 0.04; g.add(fr);
    const ft = box(w + 0.16, 0.08, 0.14, frame, { inkGroup: frameInk }); ft.position.y = h + 0.04; g.add(ft);
    const pivot = new THREE.Group(); pivot.position.x = -w / 2; g.add(pivot);
    const leaf = box(w, h, 0.05, color, { inkGroup: `door_${uid}_leaf` }); leaf.position.x = w / 2; pivot.add(leaf);
    const knob = sphere(0.035, 0xfacc15, { ol: 0.005, inkGroup: `door_${uid}_knob` }); knob.position.set(w - 0.1, 1.0, 0.05); pivot.add(knob);
    if (hasWindow) {
      const glass = plane(w * 0.5, 0.5, new THREE.MeshBasicMaterial({ color: 0x334155 }), { inkGroup: `door_${uid}_win` }); glass.position.set(w / 2, 1.55, 0.027); pivot.add(glass);
    }
    g.userData.leaf = pivot;
    return g;
  },

  windowFrame({ w = 1.4, h = 1.2, color = 0xf8fafc, curtains = 0xe11d48, mullions = true } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const t = 0.07;
    const fInk = `wf_${uid}_frame`;
    for (const [x, y, ww, hh] of [[0, h / 2, w + t, t], [0, -h / 2, w + t, t], [-w / 2, 0, t, h + t], [w / 2, 0, t, h + t]]) {
      const b = box(ww, hh, 0.1, color, { ol: 0.01, y: 0, inkGroup: fInk }); b.position.set(x, y, 0); g.add(b);
    }
    if (mullions) {
      const v = box(0.035, h, 0.06, color, { ol: 0.006, y: 0, inkGroup: fInk }); g.add(v);
      const hz = box(w, 0.035, 0.06, color, { ol: 0.006, y: 0, inkGroup: fInk }); g.add(hz);
    }
    const sill = box(w + 0.2, 0.05, 0.22, color, { ol: 0.01, y: 0, inkGroup: `wf_${uid}_sill` }); sill.position.set(0, -h / 2 - 0.04, 0.06); g.add(sill);
    const glass = plane(w, h, new THREE.MeshBasicMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.06, depthWrite: false }), { noInk: true });
    g.add(glass);
    if (curtains) {
      const darkFold = new THREE.Color(curtains).offsetHSL(0, 0, -0.07).getHex();
      for (const sx of [-1, 1]) {
        const baseX = sx * (w / 2 + 0.14);
        for (let f = 0; f < 3; f++) {
          const pleat = cyl(0.06, 0.08, h + 0.34, f === 1 ? darkFold : curtains, {
            ol: 0.008, seg: 10, y: 0, inkGroup: `wf_${uid}_curt_${sx}`,
          });
          pleat.position.set(baseX + (f - 1) * 0.085, 0.03, 0.12 + (f === 1 ? 0.03 : 0));
          g.add(pleat);
        }
      }
      const rod = cyl(0.016, 0.016, w + 0.96, 0x374151, { ol: 0.004, y: 0, seg: 8, inkGroup: `wf_${uid}_rod` });
      rod.rotation.z = Math.PI / 2;
      rod.position.set(0, h / 2 + 0.22, 0.14);
      g.add(rod);
      for (const sx of [-1, 1]) {
        const fin = sphere(0.034, 0xd97706, { ol: 0.004, seg: 10, inkGroup: `wf_${uid}_fin_${sx}` });
        fin.position.set(sx * (w / 2 + 0.5), h / 2 + 0.22, 0.14);
        g.add(fin);
      }
    }
    return g;
  },

  locker({ color = 0x4b82d6, n = 4 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const l = box(0.42, 1.8, 0.45, color, { inkGroup: `lkr_${uid}_${i}` }); l.position.x = (i - (n - 1) / 2) * 0.44; g.add(l);
      const handle = box(0.03, 0.12, 0.03, 0xe2e8f0, { ol: 0.004, inkGroup: `lkr_${uid}_h${i}` }); handle.position.set(l.position.x + 0.14, 1.0, 0.235); g.add(handle);
    }
    return g;
  },

  schoolDesk({ top = 0xdec092, metal = 0x475569 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const t = box(0.65, 0.04, 0.45, top, { inkGroup: `sd_${uid}_t` }); t.position.y = 0.72; g.add(t);
    const frame = box(0.6, 0.02, 0.4, metal, { ol: 0.004, inkGroup: `sd_${uid}_f` }); frame.position.y = 0.69; g.add(frame);
    for (const x of [-0.28, 0.28]) { const leg = box(0.03, 0.7, 0.03, metal, { ol: 0.004, inkGroup: `sd_${uid}_f` }); leg.position.set(x, 0.35, 0); g.add(leg); }
    const ch = PROPS.chair({ color: metal, seat: top }); ch.position.z = 0.42; ch.rotation.y = Math.PI; g.add(ch);
    return g;
  },

  chalkboard({ text = 'Today: Chapter 7', w = 3.2, h = 1.2 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const frame = box(w + 0.12, h + 0.12, 0.05, 0x9a6842, { y: 0, inkGroup: `cb_${uid}_f` }); g.add(frame);
    const b = plane(w, h, new THREE.MeshToonMaterial({ map: TEX.chalkboard(text) }), { inkGroup: `cb_${uid}_b` }); b.position.z = 0.027; g.add(b);
    const tray = box(w, 0.04, 0.1, 0x9a6842, { ol: 0.006, y: 0, inkGroup: `cb_${uid}_t` }); tray.position.set(0, -h / 2 - 0.08, 0.05); g.add(tray);
    return g;
  },

  gurney({ sheet = 0xe0f2fe } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const m = box(0.75, 0.12, 1.9, sheet, { inkGroup: `gn_${uid}_m` }); m.position.y = 0.78; g.add(m);
    const f = box(0.78, 0.04, 1.95, 0x94a3b8, { ol: 0.006, inkGroup: `gn_${uid}_f` }); f.position.y = 0.7; g.add(f);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = cyl(0.015, 0.015, 0.66, 0x94a3b8, { ol: 0.004, y: 0.36, inkGroup: `gn_${uid}_f` }); leg.position.x = x * 0.34; leg.position.z = z * 0.88; g.add(leg);
      const w = sphere(0.04, 0x1e293b, { ol: 0.004, inkGroup: `gn_${uid}_w_${x}_${z}` }); w.position.set(x * 0.34, 0.04, z * 0.88); g.add(w);
    }
    return g;
  },

  monitor({ glow = 0x60a5fa } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(0.2, 0.02, 0.15, 0x2c3242, { ol: 0.004, inkGroup: `mon_${uid}_base` }));
    const st = box(0.03, 0.22, 0.03, 0x2c3242, { ol: 0.004, inkGroup: `mon_${uid}_base` }); st.position.y = 0.12; g.add(st);
    const f = box(0.58, 0.36, 0.03, 0x1e293b, { ol: 0.006, inkGroup: `mon_${uid}_frame` }); f.position.y = 0.38; g.add(f);
    const sm = new THREE.MeshBasicMaterial({ map: TEX.screenGlow(glow, 0x1e3a8a, true), toneMapped: false });
    const s = plane(0.52, 0.3, sm, { inkGroup: `mon_${uid}_scr` }); s.position.set(0, 0.38, 0.017); g.add(s);
    return practical(g, null, { emissiveMats: [sm] });
  },

  cubicle({ color = 0x94a3b8 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const back = box(1.6, 1.2, 0.06, color, { inkGroup: `cub_${uid}_b` }); back.position.z = -0.4; g.add(back);
    const side = box(0.06, 1.2, 0.9, color, { inkGroup: `cub_${uid}_s` }); side.position.x = -0.8; g.add(side);
    const d = PROPS.desk({ color: 0xe5e7eb, w: 1.5, d: 0.7 }); g.add(d);
    const mon = PROPS.monitor(); mon.position.set(0, 0.765, -0.1); g.add(mon);
    const ch = PROPS.chair({ color: 0x1e293b, seat: 0x3b82f6 }); ch.position.z = 0.55; ch.rotation.y = Math.PI; g.add(ch);
    return g;
  },

  counter({ w = 2.4, color = 0x7c3aed, top = 0xf8fafc } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(w, 1.0, 0.6, color, { inkGroup: `cnt_${uid}_b` }));
    const t = box(w + 0.06, 0.05, 0.66, top, { inkGroup: `cnt_${uid}_t` }); t.position.y = 1.02; g.add(t);
    return g;
  },

  storeShelf({ w = 1.8, seed = 2 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const back = box(w, 1.7, 0.08, 0xe5e7eb, { inkGroup: `ss_${uid}_b` }); back.position.z = -0.22; g.add(back);
    const rng = makeRng(seed);
    const palette = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899, 0x14b8a6, 0xfde047];
    let itemIdx = 0;
    for (let s = 0; s < 4; s++) {
      const sh = box(w, 0.04, 0.45, 0xcbd5e1, { ol: 0.006, inkGroup: `ss_${uid}_sh${s}` }); sh.position.y = 0.15 + s * 0.42; g.add(sh);
      let x = -w / 2 + 0.08;
      while (x < w / 2 - 0.1) {
        const bw = 0.12 + rng() * 0.1;
        const bh = 0.16 + rng() * 0.15;
        const item = box(bw * 0.88, bh, 0.22, palette[Math.floor(rng() * palette.length)], { ol: 0.005, inkGroup: `ss_${uid}_it${itemIdx++}` });
        item.position.set(x + bw / 2, 0.17 + s * 0.42 + bh / 2, 0);
        g.add(item);
        x += bw;
      }
    }
    return g;
  },

  fridge({ glow = 0xe0f2fe } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(0.9, 2.0, 0.7, 0xd1d5db, { inkGroup: `fr_${uid}_b` }));
    const gm = glowMat(glow, 0.95);
    const glass = plane(0.78, 1.8, gm, { inkGroup: `fr_${uid}_g` }); glass.position.set(0, 1.0, 0.352); g.add(glass);
    const l = new THREE.PointLight(glow, 0.5, 3, 1.6); l.position.set(0, 1.2, 0.7); g.add(l);
    return practical(g, l, { emissiveMats: [gm] });
  },

  vendingMachine({ color = 0xef4444, glow = 0xfffbeb } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(0.98, 1.94, 0.76, color, { inkGroup: `vm_${uid}_b` }));
    const cap = box(1.02, 0.08, 0.80, 0x1e293b, { ol: 0.006, y: 1.96, inkGroup: `vm_${uid}_c` });
    g.add(cap);
    const gm = new THREE.MeshBasicMaterial({ map: TEX.vendingFront(color), toneMapped: false });
    const win = plane(0.84, 1.66, gm, { inkGroup: `vm_${uid}_w` }); win.position.set(0, 1.0, 0.384); g.add(win);
    const l = new THREE.PointLight(glow, 0.8, 4.2, 1.5); l.position.set(0, 1.2, 0.9); g.add(l);
    return practical(g, l, { emissiveMats: [gm] });
  },

  streetLamp({ light = 0xfef08a, intensity = 1.6, h = 3.6 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const pInk = `sl_${uid}_pole`;
    g.add(cyl(0.07, 0.09, h, 0x334155, { ol: 0.012, inkGroup: pInk }));
    const arm = box(0.7, 0.06, 0.06, 0x334155, { ol: 0.01, inkGroup: pInk }); arm.position.set(0.32, h, 0); g.add(arm);
    const head = box(0.34, 0.1, 0.2, 0x334155, { ol: 0.01, inkGroup: `sl_${uid}_head` }); head.position.set(0.62, h - 0.04, 0); g.add(head);
    const bm = glowMat(light, 1.1);
    const bulb = plane(0.28, 0.14, bm, { inkGroup: `sl_${uid}_bulb` }); bulb.rotation.x = Math.PI / 2; bulb.position.set(0.62, h - 0.1, 0); g.add(bulb);
    const l = new THREE.PointLight(light, intensity, 9, 1.4); l.position.set(0.62, h - 0.3, 0); g.add(l);
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, h - 0.1, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: light, transparent: true, opacity: 0.07, depthWrite: false, side: THREE.DoubleSide })
    );
    cone.position.set(0.62, (h - 0.1) / 2, 0);
    cone.userData.noInk = true;
    g.add(cone);
    return practical(g, l, { emissiveMats: [bm] });
  },

  car({ color = 0xef4444 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const body = box(1.7, 0.55, 3.8, color, { inkGroup: `car_${uid}_b` }); body.position.y = 0.55; g.add(body);
    const cabin = box(1.5, 0.5, 2.0, color, { inkGroup: `car_${uid}_c` }); cabin.position.set(0, 1.05, -0.2); g.add(cabin);
    const glassM = mat(0x93c5fd);
    const ws = box(1.42, 0.38, 0.04, glassM, { ol: 0.006, inkGroup: `car_${uid}_ws` }); ws.position.set(0, 1.06, 0.82); ws.rotation.x = -0.35; g.add(ws);
    for (const sx of [-1, 1]) {
      const sw = box(0.03, 0.34, 1.7, glassM, { ol: 0.004, inkGroup: `car_${uid}_sw_${sx}` }); sw.position.set(sx * 0.755, 1.06, -0.2); g.add(sw);
    }
    for (const [idx, [x, z]] of [[-1, -1], [1, -1], [-1, 1], [1, 1]].entries()) {
      const w = outlinedMesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 18), mat(0x1e293b), { outline: 0.01, outlineColor: INK, inkGroup: `car_${uid}_w${idx}` });
      w.rotation.z = Math.PI / 2; w.position.set(x * 0.8, 0.33, z * 1.25); g.add(w);
    }
    const hm = glowMat(0xfef08a, 1.1);
    for (const x of [-0.6, 0.6]) { const hl = plane(0.3, 0.12, hm, { inkGroup: `car_${uid}_hl_${x}` }); hl.position.set(x, 0.62, 1.905); g.add(hl); }
    const tm = glowMat(0xef4444, 1);
    for (const x of [-0.6, 0.6]) { const tl = plane(0.3, 0.1, tm, { inkGroup: `car_${uid}_tl_${x}` }); tl.rotation.y = Math.PI; tl.position.set(x, 0.66, -1.905); g.add(tl); }
    return g;
  },

  bench({ color = 0xa86f46 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = box(1.6, 0.04, 0.12, color, { ol: 0.006, inkGroup: `bn_${uid}_s${i}` }); s.position.set(0, 0.46, -0.14 + i * 0.14); g.add(s); }
    for (let i = 0; i < 2; i++) { const b = box(1.6, 0.1, 0.04, color, { ol: 0.006, inkGroup: `bn_${uid}_b${i}` }); b.position.set(0, 0.62 + i * 0.16, -0.26); b.rotation.x = -0.15; g.add(b); }
    for (const x of [-0.7, 0.7]) { const l = box(0.06, 0.46, 0.4, 0x2c3242, { ol: 0.006, inkGroup: `bn_${uid}_l${x}` }); l.position.set(x, 0.23, -0.05); g.add(l); }
    return g;
  },

  trashCan({ color = 0x2f855a } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.24, 0.2, 0.8, color, { inkGroup: `tc_${uid}_b` }));
    g.add(cyl(0.26, 0.26, 0.06, new THREE.Color(color).offsetHSL(0, 0, -0.08).getHex(), { y: 0.82, inkGroup: `tc_${uid}_lid` }));
    return g;
  },

  trafficCone() {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(0.4, 0.04, 0.4, 0xea580c, { ol: 0.006, inkGroup: `tcone_${uid}_b` }));
    const c = outlinedMesh(new THREE.ConeGeometry(0.15, 0.6, 16), mat(0xf97316), { outline: 0.008, outlineColor: INK, inkGroup: `tcone_${uid}_c` });
    c.position.y = 0.34; g.add(c);
    const s = cyl(0.1, 0.12, 0.08, 0xffffff, { ol: 0, y: 0.36, inkGroup: `tcone_${uid}_s` }); g.add(s);
    return g;
  },

  fence({ len = 3, color = 0xfafaf9, h = 1.0 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const n = Math.max(2, Math.round(len / 0.28));
    for (let i = 0; i < n; i++) {
      const p = box(0.09, h, 0.04, color, { ol: 0.006, inkGroup: `fnc_${uid}_p${i}` });
      p.position.set(-len / 2 + (i + 0.5) * (len / n), h / 2, 0);
      g.add(p);
    }
    for (const y of [0.3, 0.75]) {
      const r = box(len, 0.07, 0.03, color, { ol: 0.006, inkGroup: `fnc_${uid}_r${y}` });
      r.position.set(0, y * h, -0.035);
      g.add(r);
    }
    return g;
  },

  railing({ len = 4, color = 0xcbd5e1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rInk = `rail_${uid}`;
    const top = cyl(0.03, 0.03, len, color, { ol: 0.006, y: 0, inkGroup: rInk }); top.rotation.z = Math.PI / 2; top.position.y = 1.05; g.add(top);
    const mid = cyl(0.02, 0.02, len, color, { ol: 0.004, y: 0, inkGroup: rInk }); mid.rotation.z = Math.PI / 2; mid.position.y = 0.55; g.add(mid);
    const n = Math.max(2, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) { const p = cyl(0.025, 0.025, 1.05, color, { ol: 0.004, inkGroup: rInk }); p.position.x = -len / 2 + i * (len / n); g.add(p); }
    return g;
  },

  building({ w = 6, h = 14, d = 6, color = 0x768094, lit = 0xfef08a, dark = 0x263145, litRatio = 0.35, seed = 1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const cols = Math.max(2, Math.round(w / 1.4));
    const rows = Math.max(2, Math.round(h / 1.6));
    const tex = TEX.facade(color, lit, dark, litRatio, seed, cols, rows);
    const faceMat = toonMat(0xffffff, { map: tex, steps: 2 });
    const sideTex = TEX.facade(new THREE.Color(color).offsetHSL(0, 0, -0.05).getHex(), lit, dark, litRatio * 0.8, seed + 11, Math.max(2, Math.round(d / 1.4)), rows);
    const sideMat = toonMat(0xffffff, { map: sideTex, steps: 2 });
    const roofMat = mat(new THREE.Color(color).offsetHSL(0, 0, -0.10).getHex());
    const mesh = outlinedMesh(new THREE.BoxGeometry(w, h, d), [sideMat, sideMat, roofMat, roofMat, faceMat, faceMat], { outline: 0.04, outlineColor: INK, castShadow: false, inkGroup: `bldg_${uid}` });
    mesh.position.y = h / 2;
    g.add(mesh);
    const cap = box(w + 0.2, 0.3, d + 0.2, new THREE.Color(color).offsetHSL(0, 0, -0.14).getHex(), { ol: 0.03, inkGroup: `bldg_${uid}_cap` }); cap.position.y = h + 0.15; g.add(cap);
    return g;
  },

  house({ wall = 0xfbf0d9, roof = 0xc2543d, door = 0x8c3a1e, w = 5, d = 5, h = 3 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(w, h, d, wall, { ol: 0.03, inkGroup: `hs_${uid}_wall` }));
    const roofGeo = new THREE.CylinderGeometry(0.01, w * 0.78, 1.8, 4, 1);
    roofGeo.rotateY(Math.PI / 4);
    const r = outlinedMesh(roofGeo, mat(roof), { outline: 0.04, outlineColor: INK, castShadow: false, inkGroup: `hs_${uid}_roof` });
    r.scale.set(1, 1, d / w); r.position.y = h + 0.9; g.add(r);
    const dr = PROPS.door({ color: door, frame: 0xffffff, w: 0.95 }); dr.position.set(0, 0, d / 2 + 0.03); g.add(dr);
    for (const x of [-w * 0.3, w * 0.3]) {
      const wf = PROPS.windowFrame({ w: 0.9, h: 0.8, curtains: 0xfef3c7 });
      wf.position.set(x, 1.6, d / 2 + 0.03); g.add(wf);
      const glow = plane(0.88, 0.78, glowMat(0xfef08a, 0.9), { inkGroup: `hs_${uid}_wg_${x}` }); glow.position.set(x, 1.6, d / 2 + 0.005); g.add(glow);
    }
    return g;
  },

  mailbox({ color = 0x2563eb } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.04, 1.0, 0x8b5e3c, { ol: 0.006, inkGroup: `mb_${uid}_p` }));
    const b = box(0.24, 0.24, 0.45, color, { ol: 0.008, inkGroup: `mb_${uid}_b` }); b.position.y = 1.1; g.add(b);
    return g;
  },

  /* ─────────────────── LIGNE CLAIRE NATURE PROPS ─────────────────── */

  tree({ kind = 'round', leaf = 0x528848, trunk = 0xa8643e, size = 1, seed = 1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rng = makeRng(seed);
    const barkMat = toonMat(0xffffff, { map: TEX.treeBark(trunk), steps: 2 });

    if (kind === 'framing') {
      const tInk = `tree_${uid}_ftrunk`;
      const trunkMesh = cyl(0.16 * size, 0.28 * size, 2.85 * size, barkMat, { seg: 16, inkGroup: tInk });
      g.add(trunkMesh);
      for (const [bx, by, rz, len] of [[-0.22, 2.35, 0.58, 1.15], [0.24, 2.25, -0.62, 1.25], [0.05, 2.65, -0.22, 0.95]]) {
        const br = cyl(0.065 * size, 0.11 * size, len * size, barkMat, { ol: 0.008, y: 0, inkGroup: tInk });
        br.position.set(bx * size, by * size, 0);
        br.rotation.z = rz;
        br.translateY(0.42 * len * size);
        g.add(br);
      }
      const shadeLeaf = new THREE.Color(leaf).offsetHSL(0, 0, -0.10).getHex();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.4;
        const s = sphere((0.52 + (i % 2) * 0.14) * size, shadeLeaf, { seg: 16, inkGroup: `tree_${uid}_fcrown_sh` });
        s.scale.set(1.22, 0.72, 1.15);
        s.position.set(Math.cos(a) * 0.58 * size, 2.98 * size, Math.sin(a) * 0.42 * size);
        g.add(s);
      }
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const s = sphere((0.60 + (i % 3) * 0.12) * size, leaf, { seg: 16, inkGroup: `tree_${uid}_fcrown_top` });
        s.scale.set(1.25, 0.80, 1.15);
        s.position.set(Math.cos(a) * 0.52 * size, (3.32 + (i % 2) * 0.22) * size, Math.sin(a) * 0.40 * size);
        g.add(s);
      }
    } else if (kind === 'pine') {
      g.add(cyl(0.13 * size, 0.19 * size, 1.05 * size, barkMat, { seg: 14, inkGroup: `tree_${uid}_trunk` }));
      // 3 distinct smooth wide comic pine tiers (each tier gets its own crisp Ligne Claire outline!)
      for (let i = 0; i < 3; i++) {
        const tierCol = i === 0 ? new THREE.Color(leaf).offsetHSL(0, 0, -0.04).getHex() : leaf;
        const c = outlinedMesh(
          new THREE.ConeGeometry((1.28 - i * 0.28) * size, 1.38 * size, 16),
          mat(tierCol),
          { outline: 0.02, outlineColor: INK, castShadow: false, inkGroup: `tree_${uid}_tier${i}` }
        );
        c.position.y = (1.32 + i * 0.78) * size;
        g.add(c);
      }
    } else if (kind === 'palm') {
      const segs = 6;
      let x = 0;
      for (let i = 0; i < segs; i++) {
        const s = cyl(0.12 * size, 0.15 * size, 0.62 * size, barkMat, { ol: 0.01, inkGroup: `tree_${uid}_seg${i}` });
        x += 0.06 * size;
        s.position.set(x, (0.31 + i * 0.6) * size, 0); s.rotation.z = -0.08; g.add(s);
      }
      for (let i = 0; i < 7; i++) {
        const frond = box(0.25 * size, 0.04 * size, 1.7 * size, leaf, { ol: 0.01, y: 0, inkGroup: `tree_${uid}_fr${i}` });
        const piv = new THREE.Group(); piv.position.set(x, 3.7 * size, 0); piv.rotation.y = (i / 7) * Math.PI * 2;
        frond.position.z = 0.8 * size; frond.rotation.x = 0.45; piv.add(frond); g.add(piv);
      }
    } else if (kind === 'dead') {
      const tInk = `tree_${uid}_dead`;
      g.add(cyl(0.09 * size, 0.19 * size, 2.4 * size, barkMat, { inkGroup: tInk }));
      for (let i = 0; i < 4; i++) {
        const b = cyl(0.035 * size, 0.065 * size, 1.0 * size, barkMat, { ol: 0.008, y: 0, inkGroup: tInk });
        b.position.y = (1.4 + i * 0.25) * size; b.rotation.z = (i % 2 ? 1 : -1) * (0.7 + rng() * 0.3); b.rotation.y = rng() * 3;
        b.translateY(0.45 * size); g.add(b);
      }
    } else {
      // Round / Sakura Ligne Claire leafy tree:
      // Branched warm trunk + unified scalloped foliage crown (top lit cluster + subtle darker underside band!)
      const tInk = `tree_${uid}_trunk`;
      g.add(cyl(0.14 * size, 0.22 * size, 1.75 * size, barkMat, { seg: 14, inkGroup: tInk }));
      for (const sx of [-1, 1]) {
        const br = cyl(0.06 * size, 0.09 * size, 0.75 * size, barkMat, { ol: 0.008, y: 0, inkGroup: tInk });
        br.position.set(sx * 0.16 * size, 1.55 * size, 0);
        br.rotation.z = -sx * 0.55;
        g.add(br);
      }
      const shadeLeaf = new THREE.Color(leaf).offsetHSL(0, 0, -0.09).getHex();
      // Lower shadow puff ring
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + rng();
        const s = sphere((0.55 + rng() * 0.18) * size, shadeLeaf, { seg: 16, inkGroup: `tree_${uid}_crown_shade` });
        s.scale.set(1.15, 0.82, 1.15);
        s.position.set(Math.cos(a) * 0.45 * size, 1.88 * size, Math.sin(a) * 0.45 * size);
        g.add(s);
      }
      // Upper main scalloped crown (shares `tree_${uid}_crown_top` -> ONE cohesive cloud-like Ligne Claire canopy!)
      const blobs = kind === 'sakura' ? 6 : 6;
      for (let i = 0; i < blobs; i++) {
        const s = sphere((0.62 + rng() * 0.26) * size, leaf, { seg: 16, inkGroup: `tree_${uid}_crown_top` });
        s.scale.set(1.1, 0.92, 1.1);
        s.position.set((rng() - 0.5) * 1.05 * size, (2.15 + rng() * 0.55) * size, (rng() - 0.5) * 1.05 * size);
        g.add(s);
      }
    }
    return g;
  },

  bush({ color = 0x5c9650, size = 1, seed = 2 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rng = makeRng(seed);
    // Unified `inkGroup` -> single scalloped Ligne Claire comic bush!
    for (let i = 0; i < 4; i++) {
      const s = sphere((0.28 + rng() * 0.14) * size, color, { seg: 14, inkGroup: `bush_${uid}` });
      s.position.set((rng() - 0.5) * 0.55 * size, (0.24 + (i === 3 ? 0.12 : 0)) * size, (rng() - 0.5) * 0.35 * size);
      g.add(s);
    }
    return g;
  },

  /** Smooth rounded Ligne Claire boulder (warm mauve-slate, zero faceted low-poly triangles!). */
  rock({ color = 0x94808e, size = 1, seed = 3 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rng = makeRng(seed);
    const r = sphere(0.42 * size, color, { seg: 18, inkGroup: `rock_${uid}` });
    r.scale.set(1.08 + rng() * 0.32, 0.64 + rng() * 0.22, 0.95 + rng() * 0.28);
    r.rotation.y = rng() * 3;
    r.position.y = 0.16 * size;
    g.add(r);
    return g;
  },

  /** 3D Ligne Claire comic `M`-shaped grass tuft cutout! */
  grassTuft({ color = 0x7ab05c, size = 1 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const m = outlinedMesh(getGrassTuftGeometry(), mat(color, { steps: 1 }), {
      outline: 0.008,
      outlineColor: INK,
      castShadow: false,
      receiveShadow: false,
      inkGroup: `gtuft_${uid}`,
    });
    m.scale.setScalar(size);
    g.add(m);
    return g;
  },

  flowers({ colors = [0xf472b6, 0xfde047, 0xffffff], n = 6, seed = 4, spread = 0.6 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rng = makeRng(seed);
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * spread;
      const z = (rng() - 0.5) * spread;
      const stem = cyl(0.009, 0.009, 0.20, 0x4d8a42, { ol: 0, inkGroup: `flw_${uid}_s${i}` }); stem.position.set(x, 0.10, z); g.add(stem);
      const f = sphere(0.048, colors[i % colors.length], { ol: 0.004, seg: 12, inkGroup: `flw_${uid}_p${i}` }); f.position.set(x, 0.22, z); g.add(f);
    }
    return g;
  },

  /** Ligne Claire Campfire: ring of plump smooth stones + two-tone ink-outlined cartoon flame! */
  campfire({ intensity = 1.8 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const stoneColors = [0x8f7c8a, 0x9b8896, 0x82707d];
    for (let i = 0; i < 8; i++) {
      const s = PROPS.rock({ color: stoneColors[i % 3], size: 0.42, seed: i + 12 });
      const a = (i / 8) * Math.PI * 2;
      s.position.set(Math.cos(a) * 0.44, 0, Math.sin(a) * 0.40);
      g.add(s);
    }
    for (let i = 0; i < 3; i++) {
      const l = cyl(0.05, 0.05, 0.68, 0x5c3a21, { ol: 0.006, y: 0.09, inkGroup: `cf_${uid}_log${i}` });
      l.rotation.z = Math.PI / 2;
      l.rotation.y = (i / 3) * Math.PI;
      g.add(l);
    }
    const fm = glowMat(0xf97316, 1.0);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.23, 0.64, 16), fm);
    flame.position.y = 0.40;
    flame.userData.inkGroup = `cf_${uid}_flame_outer`;
    g.add(flame);

    const fm2 = glowMat(0xfacc15, 1.05);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.36, 14), fm2);
    inner.position.set(0, 0.28, 0.08);
    inner.userData.inkGroup = `cf_${uid}_flame_inner`;
    g.add(inner);

    g.userData.flames = [flame, inner];
    const l = new THREE.PointLight(0xffa94d, intensity, 8, 1.3);
    l.position.y = 0.75;
    g.add(l);
    return practical(g, l, { flicker: 0.25, emissiveMats: [fm, fm2] });
  },

  torch({ intensity = 1.3 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const handle = cyl(0.03, 0.04, 0.45, 0x6b4226, { ol: 0.006, y: 0, inkGroup: `tr_${uid}_h` }); handle.rotation.x = -0.4; g.add(handle);
    const bracket = box(0.1, 0.1, 0.12, 0x374151, { ol: 0.006, y: 0, inkGroup: `tr_${uid}_b` }); bracket.position.z = -0.08; g.add(bracket);
    const fm = glowMat(0xf97316, 1.05);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.24, 14), fm); flame.position.set(0, 0.3, 0.1); flame.userData.inkGroup = `tr_${uid}_f`; g.add(flame);
    g.userData.flames = [flame];
    const l = new THREE.PointLight(0xffa94d, intensity, 6, 1.4); l.position.set(0, 0.35, 0.25); g.add(l);
    return practical(g, l, { flicker: 0.25, emissiveMats: [fm] });
  },

  pillar({ h = 4, color = 0xc7bfb2, r = 0.32 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(r * 2.6, 0.25, r * 2.6, color, { inkGroup: `pil_${uid}_b` }));
    g.add(cyl(r, r * 1.08, h - 0.5, color, { y: (h - 0.5) / 2 + 0.25, seg: 16, inkGroup: `pil_${uid}_s` }));
    const top = box(r * 2.6, 0.25, r * 2.6, color, { inkGroup: `pil_${uid}_t` }); top.position.y = h - 0.125; g.add(top);
    return g;
  },

  banner({ color = 0xb91c1c, emblem = 0xfacc15, h = 2.2 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    const rod = cyl(0.025, 0.025, 1.0, 0x3f3f46, { ol: 0.004, y: 0, inkGroup: `bnr_${uid}_r` }); rod.rotation.z = Math.PI / 2; g.add(rod);
    const cloth = box(0.85, h, 0.02, color, { ol: 0.008, y: 0, inkGroup: `bnr_${uid}_c` }); cloth.position.y = -h / 2; g.add(cloth);
    const e = sphere(0.16, emblem, { ol: 0.006, seg: 14, inkGroup: `bnr_${uid}_e` }); e.scale.set(1, 1, 0.15); e.position.set(0, -h * 0.4, 0.02); g.add(e);
    return g;
  },

  throne({ color = 0x991b1b, gold = 0xeab308 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.0, 0.5, 0.9, gold, { inkGroup: `thr_${uid}_b` }));
    const seat = box(0.8, 0.1, 0.7, color, { inkGroup: `thr_${uid}_s` }); seat.position.y = 0.55; g.add(seat);
    const back = box(1.0, 1.8, 0.15, gold, { inkGroup: `thr_${uid}_bk` }); back.position.set(0, 1.4, -0.4); g.add(back);
    const backC = box(0.7, 1.4, 0.05, color, { ol: 0.006, inkGroup: `thr_${uid}_bkc` }); backC.position.set(0, 1.35, -0.31); g.add(backC);
    return g;
  },

  crate({ size = 0.7, color = 0xb87e52 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(size, size, size, color, { inkGroup: `crt_${uid}` }));
    const s = box(size * 1.01, size * 0.12, size * 1.01, new THREE.Color(color).offsetHSL(0, 0, -0.10).getHex(), { ol: 0, inkGroup: `crt_${uid}_band` }); s.position.y = size / 2; g.add(s);
    return g;
  },

  barrel({ color = 0x9a6432 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(cyl(0.32, 0.32, 0.9, color, { seg: 18, inkGroup: `brl_${uid}` }));
    for (const y of [0.15, 0.75]) g.add(cyl(0.335, 0.335, 0.05, 0x3f3f46, { ol: 0, y, seg: 18, inkGroup: `brl_${uid}_r${y}` }));
    return g;
  },

  sciConsole({ color = 0x475569, glow = 0x38bdf8 } = {}) {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.4, 0.9, 0.6, color, { inkGroup: `sc_${uid}_b` }));
    const top = box(1.4, 0.08, 0.7, color, { inkGroup: `sc_${uid}_t` }); top.position.set(0, 0.95, 0.05); top.rotation.x = -0.35; g.add(top);
    const sm = new THREE.MeshBasicMaterial({ map: TEX.screenGlow(glow, 0x1e3a8a, true), toneMapped: false });
    const s = plane(1.2, 0.5, sm, { inkGroup: `sc_${uid}_s` }); s.position.set(0, 1.0, 0.1); s.rotation.x = -0.35; g.add(s);
    const bm = glowMat(0xf43f5e, 1.1);
    for (let i = 0; i < 4; i++) { const b = sphere(0.025, bm, { ol: 0, inkGroup: `sc_${uid}_btn${i}` }); b.position.set(-0.5 + i * 0.12, 0.8, 0.31); g.add(b); }
    const l = new THREE.PointLight(glow, 0.6, 3.5, 1.5); l.position.set(0, 1.4, 0.6); g.add(l);
    return practical(g, l, { emissiveMats: [sm] });
  },

  waterTank() {
    const uid = _propSeq++;
    const g = new THREE.Group();
    for (const [idx, [x, z]] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]].entries()) {
      const l = box(0.1, 1.4, 0.1, 0x57534e, { ol: 0.006, inkGroup: `wt_${uid}_l${idx}` }); l.position.set(x, 0.7, z); g.add(l);
    }
    g.add(cyl(0.95, 0.95, 1.6, 0xa88764, { y: 2.2, seg: 20, inkGroup: `wt_${uid}_tank` }));
    const roof = outlinedMesh(new THREE.ConeGeometry(1.0, 0.5, 20), mat(0x785f47), { outline: 0.02, outlineColor: INK, castShadow: false, inkGroup: `wt_${uid}_roof` }); roof.position.y = 3.25; g.add(roof);
    return g;
  },

  acUnit() {
    const uid = _propSeq++;
    const g = new THREE.Group();
    g.add(box(1.0, 0.75, 0.7, 0xe7e5e4, { inkGroup: `ac_${uid}_b` }));
    const fan = outlinedMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 18), mat(0x44403c), { outline: 0.008, outlineColor: INK, castShadow: false, inkGroup: `ac_${uid}_f` });
    fan.rotation.x = Math.PI / 2; fan.position.set(0.15, 0.38, 0.36); g.add(fan);
    return g;
  },
};
