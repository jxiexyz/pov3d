import * as THREE from 'three';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { TEX } from './textures.js';
import { makeRng } from '../core/noise.js';

/**
 * Reusable cel-shaded prop library. Every builder returns a THREE.Group whose
 * origin sits on the floor (y = 0) at the prop's footprint center, facing +Z.
 *
 * Props that emit light tag `group.userData.practical = { light, base, flicker, emissiveMats }`
 * so the universal stage can dim / flicker / blackout them deterministically.
 */

export const INK = 0x14161c;
const matCache = new Map();
export function mat(color, opts = {}) {
  if (opts.map || opts.emissive || opts.transparent || opts.side) return toonMat(color, { steps: 3, ...opts });
  const k = `${color}|${opts.steps ?? 3}`;
  if (!matCache.has(k)) matCache.set(k, toonMat(color, { steps: opts.steps ?? 3 }));
  return matCache.get(k);
}
export function glowMat(color, intensity = 1) {
  const c = new THREE.Color(color).multiplyScalar(intensity);
  return new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
}

export function box(w, h, d, color, { ol = 0.014, map = null, y = null, cast = true } = {}) {
  const m = map ? toonMat(color, { map, steps: 3 }) : (color instanceof THREE.Material ? color : mat(color));
  const mesh = outlinedMesh(new THREE.BoxGeometry(w, h, d), m, { outline: ol, outlineColor: INK, castShadow: cast });
  mesh.position.y = y ?? h / 2;
  return mesh;
}
export function cyl(rTop, rBot, h, color, { ol = 0.012, seg = 14, y = null } = {}) {
  const m = color instanceof THREE.Material ? color : mat(color);
  const mesh = outlinedMesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), m, { outline: ol, outlineColor: INK });
  mesh.position.y = y ?? h / 2;
  return mesh;
}
export function sphere(r, color, { ol = 0.014, seg = 14, scale = null } = {}) {
  const m = color instanceof THREE.Material ? color : mat(color);
  const mesh = outlinedMesh(new THREE.SphereGeometry(r, seg, Math.max(8, Math.round(seg * 0.75))), m, { outline: ol, outlineColor: INK });
  if (scale) mesh.scale.set(...scale);
  return mesh;
}
export function plane(w, h, material) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.receiveShadow = true;
  return mesh;
}
const at = (obj, x, y, z, ry = 0) => { obj.position.set(x, y, z); obj.rotation.y = ry; return obj; };

function practical(group, light, { flicker = 0, emissiveMats = [], base = null } = {}) {
  group.userData.practical = { light, base: base ?? (light ? light.intensity : 1), flicker, emissiveMats };
  return group;
}

/* ───────────────────────────── FURNITURE ───────────────────────────── */

export const PROPS = {
  bed({ sheet = 0xf1f5f9, blanket = 0x6d8fd6, frame = 0x8b5e3c } = {}) {
    const g = new THREE.Group();
    g.add(box(1.05, 0.28, 2.05, frame));
    const mattress = box(0.98, 0.18, 1.96, sheet); mattress.position.y = 0.37; g.add(mattress);
    const blanketM = box(1.0, 0.08, 1.3, blanket); blanketM.position.set(0, 0.48, 0.3); g.add(blanketM);
    const pillow = box(0.62, 0.12, 0.32, 0xffffff, { ol: 0.01 }); pillow.position.set(0, 0.52, -0.72); g.add(pillow);
    const head = box(1.08, 0.75, 0.08, frame); head.position.set(0, 0.5, -1.02); g.add(head);
    return g;
  },

  desk({ color = 0xc49a6c, w = 1.2, d = 0.6 } = {}) {
    const g = new THREE.Group();
    const top = box(w, 0.05, d, color); top.position.y = 0.74; g.add(top);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = box(0.05, 0.72, 0.05, color, { ol: 0.008 }); leg.position.set(x * (w / 2 - 0.05), 0.36, z * (d / 2 - 0.05)); g.add(leg);
    }
    return g;
  },

  chair({ color = 0x4b5563, seat = 0x9ca3af } = {}) {
    const g = new THREE.Group();
    const s = box(0.42, 0.05, 0.42, seat); s.position.y = 0.45; g.add(s);
    const back = box(0.42, 0.42, 0.05, seat); back.position.set(0, 0.68, -0.19); g.add(back);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = box(0.035, 0.44, 0.035, color, { ol: 0.006 }); leg.position.set(x * 0.18, 0.22, z * 0.18); g.add(leg);
    }
    return g;
  },

  roundTable({ color = 0xe7d8c4, r = 0.42 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(r, r, 0.05, color, { y: 0.74, seg: 20 }));
    g.add(cyl(0.04, 0.04, 0.72, 0x374151, { y: 0.36 }));
    g.add(cyl(0.22, 0.24, 0.04, 0x374151, { y: 0.02 }));
    return g;
  },

  sofa({ color = 0x6b8e9e } = {}) {
    const g = new THREE.Group();
    g.add(box(1.9, 0.42, 0.85, color));
    const back = box(1.9, 0.5, 0.22, color); back.position.set(0, 0.62, -0.32); g.add(back);
    for (const x of [-0.95, 0.95]) { const arm = box(0.2, 0.62, 0.85, color); arm.position.set(x, 0.31, 0); g.add(arm); }
    for (const x of [-0.45, 0.45]) { const c = box(0.84, 0.12, 0.6, new THREE.Color(color).offsetHSL(0, 0, 0.06).getHex()); c.position.set(x, 0.48, 0.08); g.add(c); }
    return g;
  },

  tv({ on = true, screenTop = 0x60a5fa, screenBottom = 0x1e3a8a } = {}) {
    const g = new THREE.Group();
    g.add(box(1.4, 0.45, 0.42, 0x3f3f46));
    const frame = box(1.25, 0.72, 0.06, 0x111318); frame.position.y = 0.88; g.add(frame);
    const sm = on ? new THREE.MeshBasicMaterial({ map: TEX.screenGlow(screenTop, screenBottom, false), toneMapped: false }) : mat(0x0b0d12);
    const screen = plane(1.15, 0.62, sm); screen.position.set(0, 0.88, 0.032); g.add(screen);
    let light = null;
    if (on) {
      light = new THREE.PointLight(screenTop, 0.8, 4, 1.6);
      light.position.set(0, 0.9, 0.5);
      g.add(light);
    }
    return practical(g, light, { emissiveMats: on ? [sm] : [] });
  },

  floorLamp({ shade = 0xfef3c7, light = 0xffd9a0, intensity = 1.4 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.16, 0.18, 0.04, 0x27272a));
    g.add(cyl(0.018, 0.018, 1.45, 0x27272a, { y: 0.74 }));
    const sm = glowMat(shade, 1.0);
    const sh = outlinedMesh(new THREE.CylinderGeometry(0.14, 0.22, 0.26, 16, 1, true), sm, { outline: 0.01, outlineColor: INK });
    sh.position.y = 1.52; g.add(sh);
    const l = new THREE.PointLight(light, intensity, 6, 1.4);
    l.position.y = 1.45; g.add(l);
    return practical(g, l, { emissiveMats: [sm] });
  },

  deskLamp({ color = 0xf43f5e, light = 0xffe4b5 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.07, 0.08, 0.02, color));
    const arm = cyl(0.01, 0.01, 0.32, color); arm.position.y = 0.17; arm.rotation.z = 0.25; g.add(arm);
    const headM = glowMat(0xfff7d6, 1);
    const head = outlinedMesh(new THREE.ConeGeometry(0.08, 0.12, 14, 1, true), mat(color), { outline: 0.008, outlineColor: INK });
    head.position.set(0.06, 0.34, 0); head.rotation.z = 2.4; g.add(head);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), headM); bulb.position.set(0.09, 0.31, 0); g.add(bulb);
    const l = new THREE.PointLight(light, 0.9, 3, 1.6); l.position.set(0.12, 0.25, 0); g.add(l);
    return practical(g, l, { emissiveMats: [headM] });
  },

  ceilingPanel({ w = 1.2, d = 0.3, color = 0xffffff, intensity = 1.0, range = 7, light = true } = {}) {
    const g = new THREE.Group();
    const em = glowMat(color, 1);
    const frame = box(w + 0.06, 0.04, d + 0.06, 0xcbd5e1, { ol: 0.006, cast: false }); g.add(frame);
    const panel = plane(w, d, em); panel.rotation.x = Math.PI / 2; panel.position.y = -0.005; g.add(panel);
    let l = null;
    if (light) { l = new THREE.PointLight(color, intensity, range, 1.3); l.position.y = -0.25; g.add(l); }
    return practical(g, l, { emissiveMats: [em] });
  },

  pendantLight({ color = 0xffc56b, cord = 1.0, intensity = 1.1 } = {}) {
    const g = new THREE.Group();
    const c = cyl(0.006, 0.006, cord, 0x111318, { ol: 0, y: -cord / 2 }); g.add(c);
    const shadeM = mat(0x1f2937);
    const sh = outlinedMesh(new THREE.ConeGeometry(0.18, 0.2, 16, 1, true), shadeM, { outline: 0.01, outlineColor: INK });
    sh.position.y = -cord - 0.05; g.add(sh);
    const bm = glowMat(color, 1.2);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bm); bulb.position.y = -cord - 0.12; g.add(bulb);
    const l = new THREE.PointLight(color, intensity, 5, 1.5); l.position.y = -cord - 0.2; g.add(l);
    return practical(g, l, { emissiveMats: [bm] });
  },

  bookshelf({ w = 1.0, h = 1.9, color = 0x7c5235, seed = 3 } = {}) {
    const g = new THREE.Group();
    g.add(box(w, h, 0.34, color));
    const shelves = 4;
    for (let i = 0; i < shelves; i++) {
      const books = plane(w - 0.1, h / shelves - 0.08, new THREE.MeshToonMaterial({ map: TEX.books(seed + i) }));
      books.position.set(0, (i + 0.5) * (h / shelves), 0.172);
      g.add(books);
    }
    return g;
  },

  wardrobe({ color = 0xd6c1a1 } = {}) {
    const g = new THREE.Group();
    g.add(box(1.1, 2.0, 0.6, color));
    const line = box(0.012, 1.9, 0.01, 0x3b2f22, { ol: 0 }); line.position.set(0, 1.0, 0.305); g.add(line);
    for (const x of [-0.06, 0.06]) { const k = sphere(0.022, 0x9ca3af, { ol: 0.004 }); k.position.set(x, 1.0, 0.32); g.add(k); }
    return g;
  },

  plant({ pot = 0xc2410c, leaf = 0x3f8f4a, size = 1 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.16 * size, 0.12 * size, 0.3 * size, pot));
    const rng = makeRng(pot % 97 + size);
    for (let i = 0; i < 5; i++) {
      const s = sphere(0.16 * size, leaf, { ol: 0.01 });
      s.position.set((rng() - 0.5) * 0.24 * size, (0.42 + rng() * 0.3) * size, (rng() - 0.5) * 0.24 * size);
      s.scale.set(1, 1.25, 1);
      g.add(s);
    }
    return g;
  },

  rug({ w = 2, d = 1.4, color = 0xa855f7 } = {}) {
    const g = new THREE.Group();
    const r = plane(w, d, toonMat(0xffffff, { map: TEX.carpet(color, [2, 2]) }));
    r.rotation.x = -Math.PI / 2; r.position.y = 0.006; g.add(r);
    return g;
  },

  wallPoster({ title = 'DREAM', bg = 0x1e3a8a, fg = 0xfde047, w = 0.5, h = 0.7 } = {}) {
    const g = new THREE.Group();
    const p = plane(w, h, new THREE.MeshToonMaterial({ map: TEX.poster(title, bg, fg) }));
    g.add(p);
    return g;
  },

  wallClock({ face = 0xffffff } = {}) {
    const g = new THREE.Group();
    const rim = outlinedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), mat(0x111318), { outline: 0.008, outlineColor: INK });
    rim.rotation.x = Math.PI / 2; g.add(rim);
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.175, 24), mat(face)); f.position.z = 0.027; g.add(f);
    const hand1 = box(0.012, 0.12, 0.005, 0x111318, { ol: 0, y: 0 }); hand1.position.set(0, 0.05, 0.032); g.add(hand1);
    const hand2 = box(0.08, 0.012, 0.005, 0x111318, { ol: 0, y: 0 }); hand2.position.set(0.035, 0, 0.033); g.add(hand2);
    return g;
  },

  /** Door with a hinge pivot (`group.userData.leaf`) so stages can swing it open. */
  door({ color = 0x9a6b45, frame = 0xe5e7eb, w = 0.9, h = 2.05, window: hasWindow = false } = {}) {
    const g = new THREE.Group();
    const fl = box(0.08, h + 0.08, 0.14, frame); fl.position.x = -w / 2 - 0.04; g.add(fl);
    const fr = box(0.08, h + 0.08, 0.14, frame); fr.position.x = w / 2 + 0.04; g.add(fr);
    const ft = box(w + 0.16, 0.08, 0.14, frame); ft.position.y = h + 0.04; g.add(ft);
    const pivot = new THREE.Group(); pivot.position.x = -w / 2; g.add(pivot);
    const leaf = box(w, h, 0.05, color); leaf.position.x = w / 2; pivot.add(leaf);
    const knob = sphere(0.035, 0xd4af37, { ol: 0.005 }); knob.position.set(w - 0.1, 1.0, 0.05); pivot.add(knob);
    if (hasWindow) {
      const glass = plane(w * 0.5, 0.5, new THREE.MeshBasicMaterial({ color: 0x0b1220 })); glass.position.set(w / 2, 1.55, 0.027); pivot.add(glass);
    }
    g.userData.leaf = pivot;
    return g;
  },

  /** Window frame: transparent opening shows the sky dome & backdrop behind. */
  windowFrame({ w = 1.4, h = 1.2, color = 0xf8fafc, curtains = 0xe11d48, mullions = true } = {}) {
    const g = new THREE.Group();
    const t = 0.07;
    for (const [x, y, ww, hh] of [[0, h / 2, w + t, t], [0, -h / 2, w + t, t], [-w / 2, 0, t, h + t], [w / 2, 0, t, h + t]]) {
      const b = box(ww, hh, 0.1, color, { ol: 0.01, y: 0 }); b.position.set(x, y, 0); g.add(b);
    }
    if (mullions) {
      const v = box(0.035, h, 0.06, color, { ol: 0.006, y: 0 }); g.add(v);
      const hz = box(w, 0.035, 0.06, color, { ol: 0.006, y: 0 }); g.add(hz);
    }
    const sill = box(w + 0.2, 0.05, 0.22, color, { ol: 0.01, y: 0 }); sill.position.set(0, -h / 2 - 0.04, 0.06); g.add(sill);
    const glass = plane(w, h, new THREE.MeshBasicMaterial({ color: 0xbfdbfe, transparent: true, opacity: 0.08, depthWrite: false }));
    g.add(glass);
    if (curtains) {
      for (const sx of [-1, 1]) {
        const c = box(0.3, h + 0.35, 0.06, curtains, { ol: 0.01, y: 0 });
        c.position.set(sx * (w / 2 + 0.12), 0.05, 0.12); g.add(c);
      }
      const rod = cyl(0.015, 0.015, w + 0.9, 0x374151, { ol: 0, y: 0 }); rod.rotation.z = Math.PI / 2; rod.position.set(0, h / 2 + 0.22, 0.14); g.add(rod);
    }
    return g;
  },

  locker({ color = 0x3b82f6, n = 4 } = {}) {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const l = box(0.42, 1.8, 0.45, color); l.position.x = (i - (n - 1) / 2) * 0.44; g.add(l);
      for (let v = 0; v < 3; v++) { const vent = box(0.22, 0.02, 0.01, new THREE.Color(color).offsetHSL(0, 0, -0.15).getHex(), { ol: 0 }); vent.position.set(l.position.x, 1.55 - v * 0.05, 0.226); g.add(vent); }
      const handle = box(0.03, 0.12, 0.03, 0xd1d5db, { ol: 0.004 }); handle.position.set(l.position.x + 0.14, 1.0, 0.235); g.add(handle);
    }
    return g;
  },

  schoolDesk({ top = 0xd6b98c, metal = 0x475569 } = {}) {
    const g = new THREE.Group();
    const t = box(0.65, 0.04, 0.45, top); t.position.y = 0.72; g.add(t);
    const frame = box(0.6, 0.02, 0.4, metal, { ol: 0.004 }); frame.position.y = 0.69; g.add(frame);
    for (const x of [-0.28, 0.28]) { const leg = box(0.03, 0.7, 0.03, metal, { ol: 0.004 }); leg.position.set(x, 0.35, 0); g.add(leg); }
    const ch = PROPS.chair({ color: metal, seat: top }); ch.position.z = 0.42; ch.rotation.y = Math.PI; g.add(ch);
    return g;
  },

  chalkboard({ text = 'Today: Chapter 7', w = 3.2, h = 1.2 } = {}) {
    const g = new THREE.Group();
    const frame = box(w + 0.12, h + 0.12, 0.05, 0x8b5e3c, { y: 0 }); g.add(frame);
    const b = plane(w, h, new THREE.MeshToonMaterial({ map: TEX.chalkboard(text) })); b.position.z = 0.027; g.add(b);
    const tray = box(w, 0.04, 0.1, 0x8b5e3c, { ol: 0.006, y: 0 }); tray.position.set(0, -h / 2 - 0.08, 0.05); g.add(tray);
    return g;
  },

  gurney({ sheet = 0xe0f2fe } = {}) {
    const g = new THREE.Group();
    const m = box(0.75, 0.12, 1.9, sheet); m.position.y = 0.78; g.add(m);
    const f = box(0.78, 0.04, 1.95, 0x9ca3af, { ol: 0.006 }); f.position.y = 0.7; g.add(f);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const leg = cyl(0.015, 0.015, 0.66, 0x9ca3af, { ol: 0.004, y: 0.36 }); leg.position.x = x * 0.34; leg.position.z = z * 0.88; g.add(leg);
      const w = sphere(0.04, 0x1f2937, { ol: 0.004 }); w.position.set(x * 0.34, 0.04, z * 0.88); g.add(w);
    }
    return g;
  },

  monitor({ glow = 0x38bdf8 } = {}) {
    const g = new THREE.Group();
    g.add(box(0.2, 0.02, 0.15, 0x1f2937, { ol: 0.004 }));
    const st = box(0.03, 0.22, 0.03, 0x1f2937, { ol: 0.004 }); st.position.y = 0.12; g.add(st);
    const f = box(0.58, 0.36, 0.03, 0x111318, { ol: 0.006 }); f.position.y = 0.38; g.add(f);
    const sm = new THREE.MeshBasicMaterial({ map: TEX.screenGlow(glow, 0x0f172a, true), toneMapped: false });
    const s = plane(0.52, 0.3, sm); s.position.set(0, 0.38, 0.017); g.add(s);
    return practical(g, null, { emissiveMats: [sm] });
  },

  cubicle({ color = 0x94a3b8 } = {}) {
    const g = new THREE.Group();
    const back = box(1.6, 1.2, 0.06, color); back.position.z = -0.4; g.add(back);
    const side = box(0.06, 1.2, 0.9, color); side.position.x = -0.8; g.add(side);
    const d = PROPS.desk({ color: 0xe5e7eb, w: 1.5, d: 0.7 }); g.add(d);
    const mon = PROPS.monitor(); mon.position.set(0, 0.765, -0.1); g.add(mon);
    const ch = PROPS.chair({ color: 0x111827, seat: 0x334155 }); ch.position.z = 0.55; ch.rotation.y = Math.PI; g.add(ch);
    return g;
  },

  counter({ w = 2.4, color = 0x7c3aed, top = 0xf8fafc } = {}) {
    const g = new THREE.Group();
    g.add(box(w, 1.0, 0.6, color));
    const t = box(w + 0.06, 0.05, 0.66, top); t.position.y = 1.02; g.add(t);
    return g;
  },

  storeShelf({ w = 1.8, seed = 2 } = {}) {
    const g = new THREE.Group();
    const back = box(w, 1.7, 0.08, 0xe5e7eb); back.position.z = -0.22; g.add(back);
    const rng = makeRng(seed);
    const palette = [0xef4444, 0xf59e0b, 0x22c55e, 0x3b82f6, 0xa855f7, 0xec4899, 0x14b8a6, 0xfde047];
    for (let s = 0; s < 4; s++) {
      const sh = box(w, 0.04, 0.45, 0xcbd5e1, { ol: 0.006 }); sh.position.y = 0.15 + s * 0.42; g.add(sh);
      let x = -w / 2 + 0.08;
      while (x < w / 2 - 0.1) {
        const bw = 0.1 + rng() * 0.1;
        const bh = 0.16 + rng() * 0.16;
        const item = box(bw * 0.9, bh, 0.22, palette[Math.floor(rng() * palette.length)], { ol: 0.005 });
        item.position.set(x + bw / 2, 0.17 + s * 0.42 + bh / 2, 0);
        g.add(item);
        x += bw;
      }
    }
    return g;
  },

  fridge({ glow = 0xdff6ff } = {}) {
    const g = new THREE.Group();
    g.add(box(0.9, 2.0, 0.7, 0xd1d5db));
    const gm = glowMat(glow, 0.95);
    const glass = plane(0.78, 1.8, gm); glass.position.set(0, 1.0, 0.352); g.add(glass);
    for (let s = 0; s < 4; s++) {
      for (let i = 0; i < 5; i++) {
        const b = cyl(0.04, 0.04, 0.22, [0xef4444, 0x22c55e, 0xf59e0b, 0x3b82f6][(s + i) % 4], { ol: 0.004 });
        b.position.set(-0.3 + i * 0.15, 0.28 + s * 0.44, 0.28); g.add(b);
      }
    }
    const l = new THREE.PointLight(glow, 0.7, 3, 1.6); l.position.set(0, 1.2, 0.7); g.add(l);
    return practical(g, l, { emissiveMats: [gm] });
  },

  vendingMachine({ color = 0xdc2626, glow = 0xfff7ed } = {}) {
    const g = new THREE.Group();
    g.add(box(0.95, 1.9, 0.75, color));
    const gm = glowMat(glow, 1);
    const win = plane(0.6, 1.1, gm); win.position.set(-0.1, 1.2, 0.377); g.add(win);
    const rng = makeRng(7);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const can = cyl(0.035, 0.035, 0.12, [0x2563eb, 0x16a34a, 0xf97316, 0xe11d48][Math.floor(rng() * 4)], { ol: 0.003 });
      can.position.set(-0.32 + c * 0.145, 0.78 + r * 0.26, 0.33); g.add(can);
    }
    const l = new THREE.PointLight(glow, 1.1, 4, 1.5); l.position.set(0, 1.2, 0.9); g.add(l);
    return practical(g, l, { emissiveMats: [gm] });
  },

  /* ─────────────────────────── OUTDOOR / URBAN ─────────────────────────── */

  streetLamp({ light = 0xffcf8a, intensity = 2.2, h = 3.6 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.07, 0.09, h, 0x2f3542, { ol: 0.012 }));
    const arm = box(0.7, 0.06, 0.06, 0x2f3542, { ol: 0.01 }); arm.position.set(0.32, h, 0); g.add(arm);
    const head = box(0.34, 0.1, 0.2, 0x2f3542, { ol: 0.01 }); head.position.set(0.62, h - 0.04, 0); g.add(head);
    const bm = glowMat(light, 1.3);
    const bulb = plane(0.28, 0.14, bm); bulb.rotation.x = Math.PI / 2; bulb.position.set(0.62, h - 0.1, 0); g.add(bulb);
    const l = new THREE.PointLight(light, intensity, 9, 1.4); l.position.set(0.62, h - 0.3, 0); g.add(l);
    // Soft fake light cone (cheap volumetric feel)
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(1.1, h - 0.1, 20, 1, true),
      new THREE.MeshBasicMaterial({ color: light, transparent: true, opacity: 0.06, depthWrite: false, side: THREE.DoubleSide })
    );
    cone.position.set(0.62, (h - 0.1) / 2, 0);
    g.add(cone);
    return practical(g, l, { emissiveMats: [bm] });
  },

  car({ color = 0xe11d48, seed = 1 } = {}) {
    const g = new THREE.Group();
    const body = box(1.7, 0.55, 3.8, color); body.position.y = 0.55; g.add(body);
    const cabin = box(1.5, 0.5, 2.0, color); cabin.position.set(0, 1.05, -0.2); g.add(cabin);
    const glassM = mat(0x1e293b);
    const ws = box(1.42, 0.38, 0.04, glassM, { ol: 0.006 }); ws.position.set(0, 1.06, 0.82); ws.rotation.x = -0.35; g.add(ws);
    for (const sx of [-1, 1]) {
      const sw = box(0.03, 0.34, 1.7, glassM, { ol: 0.004 }); sw.position.set(sx * 0.755, 1.06, -0.2); g.add(sw);
    }
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const w = outlinedMesh(new THREE.CylinderGeometry(0.33, 0.33, 0.24, 16), mat(0x111318), { outline: 0.01, outlineColor: INK });
      w.rotation.z = Math.PI / 2; w.position.set(x * 0.8, 0.33, z * 1.25); g.add(w);
    }
    const hm = glowMat(0xfffbe6, 1.2);
    for (const x of [-0.6, 0.6]) { const hl = plane(0.3, 0.12, hm); hl.position.set(x, 0.62, 1.905); g.add(hl); }
    const tm = glowMat(0xff2b2b, 1);
    for (const x of [-0.6, 0.6]) { const tl = plane(0.3, 0.1, tm); tl.rotation.y = Math.PI; tl.position.set(x, 0.66, -1.905); g.add(tl); }
    return g;
  },

  bench({ color = 0x8b5a2b } = {}) {
    const g = new THREE.Group();
    for (let i = 0; i < 3; i++) { const s = box(1.6, 0.04, 0.12, color, { ol: 0.006 }); s.position.set(0, 0.46, -0.14 + i * 0.14); g.add(s); }
    for (let i = 0; i < 2; i++) { const b = box(1.6, 0.1, 0.04, color, { ol: 0.006 }); b.position.set(0, 0.62 + i * 0.16, -0.26); b.rotation.x = -0.15; g.add(b); }
    for (const x of [-0.7, 0.7]) { const l = box(0.06, 0.46, 0.4, 0x27272a, { ol: 0.006 }); l.position.set(x, 0.23, -0.05); g.add(l); }
    return g;
  },

  trashCan({ color = 0x15803d } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.24, 0.2, 0.8, color));
    g.add(cyl(0.26, 0.26, 0.06, new THREE.Color(color).offsetHSL(0, 0, -0.1).getHex(), { y: 0.82 }));
    return g;
  },

  trafficCone() {
    const g = new THREE.Group();
    g.add(box(0.4, 0.04, 0.4, 0xea580c, { ol: 0.006 }));
    const c = outlinedMesh(new THREE.ConeGeometry(0.15, 0.6, 16), mat(0xf97316), { outline: 0.008, outlineColor: INK });
    c.position.y = 0.34; g.add(c);
    const s = cyl(0.1, 0.12, 0.08, 0xffffff, { ol: 0, y: 0.36 }); g.add(s);
    return g;
  },

  fence({ len = 3, color = 0xf5f5f4, h = 1.0 } = {}) {
    const g = new THREE.Group();
    const n = Math.max(2, Math.round(len / 0.25));
    for (let i = 0; i < n; i++) {
      const p = box(0.09, h, 0.04, color, { ol: 0.006 }); p.position.set(-len / 2 + (i + 0.5) * (len / n), h / 2, 0); g.add(p);
    }
    for (const y of [0.3, 0.75]) { const r = box(len, 0.07, 0.03, color, { ol: 0.006 }); r.position.set(0, y * h, -0.035); g.add(r); }
    return g;
  },

  railing({ len = 4, color = 0x9ca3af } = {}) {
    const g = new THREE.Group();
    const top = cyl(0.03, 0.03, len, color, { ol: 0.006, y: 0 }); top.rotation.z = Math.PI / 2; top.position.y = 1.05; g.add(top);
    const mid = cyl(0.02, 0.02, len, color, { ol: 0.004, y: 0 }); mid.rotation.z = Math.PI / 2; mid.position.y = 0.55; g.add(mid);
    const n = Math.max(2, Math.round(len / 1.2));
    for (let i = 0; i <= n; i++) { const p = cyl(0.025, 0.025, 1.05, color, { ol: 0.004 }); p.position.x = -len / 2 + i * (len / n); g.add(p); }
    return g;
  },

  building({ w = 6, h = 14, d = 6, color = 0x6b7280, lit = 0xffd98a, dark = 0x1f2937, litRatio = 0.35, seed = 1 } = {}) {
    const g = new THREE.Group();
    const cols = Math.max(2, Math.round(w / 1.4));
    const rows = Math.max(2, Math.round(h / 1.6));
    const tex = TEX.facade(color, lit, dark, litRatio, seed, cols, rows);
    const faceMat = new THREE.MeshToonMaterial({ map: tex, gradientMap: null });
    const sideTex = TEX.facade(new THREE.Color(color).offsetHSL(0, 0, -0.06).getHex(), lit, dark, litRatio * 0.8, seed + 11, Math.max(2, Math.round(d / 1.4)), rows);
    const sideMat = new THREE.MeshToonMaterial({ map: sideTex });
    const roofMat = mat(new THREE.Color(color).offsetHSL(0, 0, -0.12).getHex());
    const mesh = outlinedMesh(new THREE.BoxGeometry(w, h, d), [sideMat, sideMat, roofMat, roofMat, faceMat, faceMat], { outline: 0.05, outlineColor: INK });
    mesh.position.y = h / 2;
    g.add(mesh);
    const cap = box(w + 0.2, 0.3, d + 0.2, new THREE.Color(color).offsetHSL(0, 0, -0.15).getHex(), { ol: 0.03 }); cap.position.y = h + 0.15; g.add(cap);
    return g;
  },

  house({ wall = 0xf5e6c8, roof = 0xb4533a, door = 0x7c2d12, w = 5, d = 5, h = 3 } = {}) {
    const g = new THREE.Group();
    g.add(box(w, h, d, wall, { ol: 0.03 }));
    const roofGeo = new THREE.CylinderGeometry(0.01, w * 0.78, 1.8, 4, 1);
    roofGeo.rotateY(Math.PI / 4);
    const r = outlinedMesh(roofGeo, mat(roof), { outline: 0.04, outlineColor: INK });
    r.scale.set(1, 1, d / w); r.position.y = h + 0.9; g.add(r);
    const dr = PROPS.door({ color: door, frame: 0xffffff, w: 0.95 }); dr.position.set(0, 0, d / 2 + 0.03); g.add(dr);
    for (const x of [-w * 0.3, w * 0.3]) {
      const wf = PROPS.windowFrame({ w: 0.9, h: 0.8, curtains: 0xfef3c7 });
      wf.position.set(x, 1.6, d / 2 + 0.03); g.add(wf);
      const glow = plane(0.88, 0.78, glowMat(0xffd98a, 0.9)); glow.position.set(x, 1.6, d / 2 + 0.005); g.add(glow);
    }
    return g;
  },

  mailbox({ color = 0x1d4ed8 } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.04, 0.04, 1.0, 0x6b4f2a, { ol: 0.006 }));
    const b = box(0.24, 0.24, 0.45, color, { ol: 0.008 }); b.position.y = 1.1; g.add(b);
    return g;
  },

  /* ─────────────────────────── NATURE ─────────────────────────── */

  tree({ kind = 'round', leaf = 0x3f8f4a, trunk = 0x6b4226, size = 1, seed = 1 } = {}) {
    const g = new THREE.Group();
    const rng = makeRng(seed);
    if (kind === 'pine') {
      g.add(cyl(0.12 * size, 0.18 * size, 1.0 * size, trunk));
      for (let i = 0; i < 3; i++) {
        const c = outlinedMesh(new THREE.ConeGeometry((1.2 - i * 0.3) * size, 1.4 * size, 9), mat(leaf), { outline: 0.03, outlineColor: INK });
        c.position.y = (1.3 + i * 0.8) * size; c.rotation.y = rng() * 3; g.add(c);
      }
    } else if (kind === 'palm') {
      const segs = 6;
      let x = 0;
      for (let i = 0; i < segs; i++) {
        const s = cyl(0.12 * size, 0.15 * size, 0.62 * size, trunk, { ol: 0.01 });
        x += 0.06 * size;
        s.position.set(x, (0.31 + i * 0.6) * size, 0); s.rotation.z = -0.08; g.add(s);
      }
      for (let i = 0; i < 7; i++) {
        const frond = box(0.25 * size, 0.04 * size, 1.7 * size, leaf, { ol: 0.01, y: 0 });
        const piv = new THREE.Group(); piv.position.set(x, 3.7 * size, 0); piv.rotation.y = (i / 7) * Math.PI * 2;
        frond.position.z = 0.8 * size; frond.rotation.x = 0.45; piv.add(frond); g.add(piv);
      }
    } else if (kind === 'dead') {
      g.add(cyl(0.08 * size, 0.18 * size, 2.4 * size, trunk));
      for (let i = 0; i < 4; i++) {
        const b = cyl(0.03 * size, 0.06 * size, 1.0 * size, trunk, { ol: 0.008, y: 0 });
        b.position.y = (1.4 + i * 0.25) * size; b.rotation.z = (i % 2 ? 1 : -1) * (0.7 + rng() * 0.3); b.rotation.y = rng() * 3;
        b.translateY(0.45 * size); g.add(b);
      }
    } else if (kind === 'sakura' || kind === 'round') {
      g.add(cyl(0.12 * size, 0.2 * size, 1.6 * size, trunk));
      const blobs = kind === 'sakura' ? 6 : 5;
      for (let i = 0; i < blobs; i++) {
        const s = sphere((0.6 + rng() * 0.3) * size, leaf, { ol: 0.03, seg: 12 });
        s.position.set((rng() - 0.5) * 1.1 * size, (1.9 + rng() * 0.7) * size, (rng() - 0.5) * 1.1 * size);
        g.add(s);
      }
    }
    return g;
  },

  bush({ color = 0x4d9a52, size = 1, seed = 2 } = {}) {
    const g = new THREE.Group();
    const rng = makeRng(seed);
    for (let i = 0; i < 3; i++) {
      const s = sphere((0.3 + rng() * 0.15) * size, color, { ol: 0.015, seg: 10 });
      s.position.set((rng() - 0.5) * 0.6 * size, 0.28 * size, (rng() - 0.5) * 0.4 * size);
      g.add(s);
    }
    return g;
  },

  rock({ color = 0x8b8f98, size = 1, seed = 3 } = {}) {
    const g = new THREE.Group();
    const geo = new THREE.DodecahedronGeometry(0.4 * size, 0);
    const r = outlinedMesh(geo, mat(color), { outline: 0.02, outlineColor: INK });
    const rng = makeRng(seed);
    r.scale.set(1 + rng() * 0.4, 0.6 + rng() * 0.3, 1 + rng() * 0.3);
    r.rotation.y = rng() * 3;
    r.position.y = 0.18 * size;
    g.add(r);
    return g;
  },

  flowers({ colors = [0xf472b6, 0xfde047, 0xffffff], n = 7, seed = 4, spread = 0.6 } = {}) {
    const g = new THREE.Group();
    const rng = makeRng(seed);
    for (let i = 0; i < n; i++) {
      const x = (rng() - 0.5) * spread;
      const z = (rng() - 0.5) * spread;
      const stem = cyl(0.008, 0.008, 0.22, 0x3f8f4a, { ol: 0 }); stem.position.set(x, 0.11, z); g.add(stem);
      const f = sphere(0.045, colors[i % colors.length], { ol: 0.004, seg: 8 }); f.position.set(x, 0.24, z); g.add(f);
    }
    return g;
  },

  campfire({ intensity = 2.0 } = {}) {
    const g = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const s = PROPS.rock({ color: 0x6b7280, size: 0.45, seed: i + 10 });
      const a = (i / 6) * Math.PI * 2; s.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42); g.add(s);
    }
    for (let i = 0; i < 3; i++) {
      const l = cyl(0.05, 0.05, 0.7, 0x5b3a1f, { ol: 0.006, y: 0.1 }); l.rotation.z = Math.PI / 2; l.rotation.y = (i / 3) * Math.PI; g.add(l);
    }
    const fm = glowMat(0xff8a2a, 1.4);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.55, 10), fm); flame.position.y = 0.38; g.add(flame);
    const fm2 = glowMat(0xffe08a, 1.5);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.32, 8), fm2); inner.position.y = 0.3; g.add(inner);
    g.userData.flames = [flame, inner];
    const l = new THREE.PointLight(0xff9a3c, intensity, 8, 1.3); l.position.y = 0.7; g.add(l);
    return practical(g, l, { flicker: 0.35, emissiveMats: [fm, fm2] });
  },

  /* ─────────────────────────── FANTASY / SCI-FI ─────────────────────────── */

  torch({ intensity = 1.4 } = {}) {
    const g = new THREE.Group();
    const handle = cyl(0.03, 0.04, 0.45, 0x5b3a1f, { ol: 0.006, y: 0 }); handle.rotation.x = -0.4; g.add(handle);
    const bracket = box(0.1, 0.1, 0.12, 0x374151, { ol: 0.006, y: 0 }); bracket.position.z = -0.08; g.add(bracket);
    const fm = glowMat(0xff8a2a, 1.4);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.22, 8), fm); flame.position.set(0, 0.3, 0.1); g.add(flame);
    g.userData.flames = [flame];
    const l = new THREE.PointLight(0xff9a3c, intensity, 6, 1.4); l.position.set(0, 0.35, 0.25); g.add(l);
    return practical(g, l, { flicker: 0.3, emissiveMats: [fm] });
  },

  pillar({ h = 4, color = 0xb8b2a7, r = 0.32 } = {}) {
    const g = new THREE.Group();
    g.add(box(r * 2.6, 0.25, r * 2.6, color));
    g.add(cyl(r, r * 1.08, h - 0.5, color, { y: (h - 0.5) / 2 + 0.25, seg: 12 }));
    const top = box(r * 2.6, 0.25, r * 2.6, color); top.position.y = h - 0.125; g.add(top);
    return g;
  },

  banner({ color = 0x991b1b, emblem = 0xfacc15, h = 2.2 } = {}) {
    const g = new THREE.Group();
    const rod = cyl(0.025, 0.025, 1.0, 0x3f3f46, { ol: 0.004, y: 0 }); rod.rotation.z = Math.PI / 2; g.add(rod);
    const cloth = box(0.85, h, 0.02, color, { ol: 0.008, y: 0 }); cloth.position.y = -h / 2; g.add(cloth);
    const e = sphere(0.16, emblem, { ol: 0.006, seg: 10 }); e.scale.set(1, 1, 0.15); e.position.set(0, -h * 0.4, 0.02); g.add(e);
    return g;
  },

  throne({ color = 0x7f1d1d, gold = 0xd4a017 } = {}) {
    const g = new THREE.Group();
    g.add(box(1.0, 0.5, 0.9, gold));
    const seat = box(0.8, 0.1, 0.7, color); seat.position.y = 0.55; g.add(seat);
    const back = box(1.0, 1.8, 0.15, gold); back.position.set(0, 1.4, -0.4); g.add(back);
    const backC = box(0.7, 1.4, 0.05, color, { ol: 0.006 }); backC.position.set(0, 1.35, -0.31); g.add(backC);
    return g;
  },

  crate({ size = 0.7, color = 0xa47148 } = {}) {
    const g = new THREE.Group();
    g.add(box(size, size, size, color));
    const s = box(size * 1.01, size * 0.12, size * 1.01, new THREE.Color(color).offsetHSL(0, 0, -0.12).getHex(), { ol: 0 }); s.position.y = size / 2; g.add(s);
    return g;
  },

  barrel({ color = 0x8b5a2b } = {}) {
    const g = new THREE.Group();
    g.add(cyl(0.32, 0.32, 0.9, color, { seg: 16 }));
    for (const y of [0.15, 0.75]) g.add(cyl(0.335, 0.335, 0.05, 0x3f3f46, { ol: 0, y, seg: 16 }));
    return g;
  },

  sciConsole({ color = 0x334155, glow = 0x22d3ee } = {}) {
    const g = new THREE.Group();
    g.add(box(1.4, 0.9, 0.6, color));
    const top = box(1.4, 0.08, 0.7, color); top.position.set(0, 0.95, 0.05); top.rotation.x = -0.35; g.add(top);
    const sm = new THREE.MeshBasicMaterial({ map: TEX.screenGlow(glow, 0x0f172a, true), toneMapped: false });
    const s = plane(1.2, 0.5, sm); s.position.set(0, 1.0, 0.12); s.rotation.x = -0.35 - Math.PI / 2 + Math.PI / 2; s.rotation.x = -0.35; s.position.z = 0.1; s.position.y = 1.0; g.add(s);
    const bm = glowMat(0xf43f5e, 1.2);
    for (let i = 0; i < 4; i++) { const b = sphere(0.025, bm, { ol: 0 }); b.position.set(-0.5 + i * 0.12, 0.8, 0.31); g.add(b); }
    const l = new THREE.PointLight(glow, 0.8, 3.5, 1.5); l.position.set(0, 1.4, 0.6); g.add(l);
    return practical(g, l, { emissiveMats: [sm] });
  },

  waterTank() {
    const g = new THREE.Group();
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) { const l = box(0.1, 1.4, 0.1, 0x57534e, { ol: 0.006 }); l.position.set(x, 0.7, z); g.add(l); }
    g.add(cyl(0.95, 0.95, 1.6, 0x9a7b5a, { y: 2.2, seg: 18 }));
    const roof = outlinedMesh(new THREE.ConeGeometry(1.0, 0.5, 18), mat(0x6b5440), { outline: 0.02, outlineColor: INK }); roof.position.y = 3.25; g.add(roof);
    return g;
  },

  acUnit() {
    const g = new THREE.Group();
    g.add(box(1.0, 0.75, 0.7, 0xd6d3d1));
    const fan = outlinedMesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 16), mat(0x44403c), { outline: 0.008, outlineColor: INK });
    fan.rotation.x = Math.PI / 2; fan.position.set(0.15, 0.38, 0.36); g.add(fan);
    return g;
  },
};
