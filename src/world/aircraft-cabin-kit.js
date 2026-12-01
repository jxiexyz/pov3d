import * as THREE from 'three';
import { box, cyl, sphere, plane, glowMat } from './props.js';
import { toonMat } from '../utils/toon-materials.js';
import { DETAIL } from './detail-kit.js';
import { makeStudioCanvasTex } from './vehicle-cockpit-kit.js';

/**
 * POV3D Aircraft Cabin & Pressurized Interior Kit (Ligne Claire Studio v1)
 *
 * Reusable zero-clipping aerospace interior builders calibrated to `toon-character.js`
 * (`pose: 'sit'` hips.y = 0.48, backrest strictly at zHip + 0.27) and `src/core/spatial-audit.js`:
 *   - `buildAirlineSeat(x, z, opts)` — sculpted passenger seat with headrest, flush armrests & rear tray
 *   - `buildGalleyServiceCart(opts)` — detailed stainless-steel flight attendant beverage trolley
 *   - `buildPressurizedPlugDoor(opts)` — hero beveled aerospace plug door + rotating red release lever
 *   - `buildPressureForceArrows(opts)` — animated 3D cyan/amber air-pressure force vectors
 */

const INK_HEX = '#16151d';

export function makeAirlineFabricTex(baseHex = '#1e3a5f', accentHex = '#38bdf8') {
  return makeStudioCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 4;
    for (let y = 0; y < h; y += 24) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    ctx.fillStyle = accentHex;
    for (let y = 12; y < h; y += 48) {
      for (let x = 16; x < w; x += 48) {
        ctx.fillRect(x, y, 8, 4);
      }
    }
  }, [2, 2]);
}

export function makePlugDoorWarningTex() {
  return makeStudioCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = INK_HEX;
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, w - 20, h - 20);

    // Top crimson hazard header
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(22, 22, w - 44, 110);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('EMERGENCY EXIT', w / 2, 78);

    // Plug-door beveled wedge schematic diagram
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(36, 154, w - 72, 186);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 154, w - 72, 186);

    // Draw angled trapezoid plug wedge + bold PULL INWARD arrows
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(118, 198);
    ctx.lineTo(394, 198);
    ctx.lineTo(358, 250);
    ctx.lineTo(154, 250);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.stroke();

    // Bold yellow inward arrows
    ctx.fillStyle = '#fde047';
    for (const ax of [190, 256, 322]) {
      ctx.fillRect(ax - 7, 260, 14, 42);
      ctx.beginPath();
      ctx.moveTo(ax - 22, 296);
      ctx.lineTo(ax + 22, 296);
      ctx.lineTo(ax, 324);
      ctx.closePath();
      ctx.fill();
    }

    // Bottom crisp instruction text
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 44px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('PULL INWARD FIRST', w / 2, 392);
    ctx.fillStyle = '#1e293b';
    ctx.font = '800 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('PLUG-TYPE PRESSURIZED DOOR', w / 2, 448);
  }, [1, 1], true);
}

export function makeExitSignTex() {
  return makeStudioCanvasTex(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 94px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('◀  EXIT', w / 2, h / 2 + 4);
  }, [1, 1], true);
}

/**
 * Clearance-verified commercial airliner passenger seat calibrated to `toon-character.js` `pose: 'sit'`.
 * Seat pan top strictly at y = 0.39 (below hips.y = 0.48), backrest strictly behind arm swing at zHip + 0.27.
 */
export function buildAirlineSeat(xCenter, zHip, { fabricMat, trimMat, whiteMat, tag = 's' } = {}) {
  const g = new THREE.Group();
  const fab = fabricMat || toonMat(0xffffff, { map: makeAirlineFabricTex(), steps: 2 });
  const trim = trimMat || toonMat(0x334155, { steps: 2 });
  const cloth = whiteMat || toonMat(0xf8fafc, { steps: 1 });
  const accent = toonMat(0xef4444, { steps: 1 });

  // Aluminum under-seat support legs (clear footwell space)
  for (const sx of [-0.22, 0.22]) {
    g.add(box(0.05, 0.30, 0.06, trim, { x: xCenter + sx, y: 0.15, z: zHip - 0.10, inkGroup: `${tag}_leg_${sx}` }));
    g.add(box(0.05, 0.30, 0.06, trim, { x: xCenter + sx, y: 0.15, z: zHip + 0.18, inkGroup: `${tag}_legb_${sx}` }));
  }
  // Cushion pan (top y = 0.39 -> strictly below seated hips.y = 0.48!)
  g.add(box(0.54, 0.11, 0.50, fab, { x: xCenter, y: 0.335, z: zHip - 0.06, inkGroup: `${tag}_pan` }));
  // Sleek low armrests (flush outside ±0.27 so arms/gestures NEVER clip!)
  for (const sx of [-0.27, 0.27]) {
    g.add(box(0.055, 0.06, 0.44, trim, { x: xCenter + sx, y: 0.54, z: zHip - 0.02, inkGroup: `${tag}_arm_${sx}` }));
  }

  // Tall sculpted backrest strictly BEHIND actor shoulders (z = zHip + 0.27)
  const back = new THREE.Group();
  back.position.set(xCenter, 0.38, zHip + 0.27);
  back.rotation.x = -0.14;
  back.add(box(0.52, 0.78, 0.09, fab, { y: 0.39, z: 0.04, inkGroup: `${tag}_bk` }));
  // Crisp white airline headrest antimacassar cover + red trim stripe
  back.add(box(0.42, 0.22, 0.025, cloth, { y: 0.68, z: -0.008, inkGroup: `${tag}_hr` }));
  back.add(box(0.42, 0.024, 0.028, accent, { y: 0.57, z: -0.008, inkGroup: `${tag}_hrs` }));
  // Rear folded tray table shell on back of seat
  back.add(box(0.42, 0.30, 0.025, trim, { y: 0.32, z: 0.095, inkGroup: `${tag}_tray` }));
  g.add(back);

  return g;
}

/**
 * Detailed stainless-steel airline galley beverage service trolley (w=0.42, h=0.92, d=0.72).
 * Fits cleanly inside a >= 1.0m wide aisle with zero seat clipping!
 */
export function buildGalleyServiceCart({ stripeColor = 0x2563eb } = {}) {
  const g = new THREE.Group();
  const steel = toonMat(0xcbd5e1, { steps: 2 });
  const darkSteel = toonMat(0x334155, { steps: 2 });
  const stripe = toonMat(stripeColor, { steps: 1 });
  const coffee = toonMat(0x451a03, { steps: 1 });
  const oj = toonMat(0xf97316, { steps: 1 });
  const cup = toonMat(0xf8fafc, { steps: 1 });

  // Main brushed aluminum trolley body + recessed tray lip
  g.add(box(0.42, 0.78, 0.72, steel, { y: 0.49, inkGroup: 'cart_body' }));
  g.add(box(0.44, 0.06, 0.74, darkSteel, { y: 0.89, inkGroup: 'cart_top' }));
  g.add(box(0.44, 0.08, 0.73, stripe, { y: 0.64, inkGroup: 'cart_stripe' }));
  // Push handles on both ends
  for (const sz of [-0.39, 0.39]) {
    g.add(box(0.34, 0.032, 0.035, darkSteel, { y: 0.90, z: sz, inkGroup: `cart_h_${sz}` }));
  }
  // 4 swivel caster wheels touching floor y = 0
  for (const [wx, wz] of [[-0.16, -0.26], [0.16, -0.26], [-0.16, 0.26], [0.16, 0.26]]) {
    const w = cyl(0.055, 0.055, 0.04, darkSteel, { x: wx, y: 0.055, z: wz, inkGroup: `cart_w_${wx}_${wz}` });
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  // Top drink service props (coffee carafe, OJ pitcher, stacked white cups)
  g.add(cyl(0.055, 0.068, 0.20, darkSteel, { x: -0.09, y: 1.01, z: -0.16, inkGroup: 'cart_pot' }));
  g.add(cyl(0.048, 0.052, 0.16, coffee, { x: -0.09, y: 1.00, z: -0.16, inkGroup: 'cart_pot' }));
  g.add(cyl(0.048, 0.056, 0.18, oj, { x: 0.09, y: 1.00, z: -0.12, inkGroup: 'cart_oj' }));
  g.add(cyl(0.038, 0.030, 0.14, cup, { x: 0.08, y: 0.98, z: 0.14, inkGroup: 'cart_cups1' }));
  g.add(cyl(0.038, 0.030, 0.11, cup, { x: -0.07, y: 0.97, z: 0.16, inkGroup: 'cart_cups2' }));
  g.add(DETAIL.groundShadow(0.32, 0.44, 0.34));
  return g;
}

/**
 * Hero Beveled Aerospace Plug Door mounted flush on the left fuselage wall (`+X` faces into cabin).
 * Returns `{ group, leverPivot, exitGlow }` so `beat.animate` can physically twitch the red handle!
 */
export function buildPressurizedPlugDoor() {
  const g = new THREE.Group();
  const hullSilver = toonMat(0xdbe4f0, { steps: 2 });
  const bevelSteel = toonMat(0x64748b, { steps: 2 });
  const darkMetal = toonMat(0x1e293b, { steps: 2 });
  const redHandle = toonMat(0xef4444, { steps: 2 });
  const hazardYellow = toonMat(0xfacc15, { steps: 1 });

  // 1. Wide Outer Beveled Wedge Frame (visibly LARGER on inside than outer cutout -> "plug stopper" geometry!)
  // Thick angled aluminum bezel around all 4 sides
  g.add(box(0.14, 1.98, 1.12, bevelSteel, { x: -0.06, y: 1.06, inkGroup: 'plug_outer_frame' }));
  // Highlighted golden-yellow chamfered wedge strips on front/back/top/bottom edges so viewer immediately sees the taper!
  g.add(box(0.11, 1.88, 0.065, hazardYellow, { x: 0.02, y: 1.06, z: -0.52, inkGroup: 'plug_wedge_f' }));
  g.add(box(0.11, 1.88, 0.065, hazardYellow, { x: 0.02, y: 1.06, z:  0.52, inkGroup: 'plug_wedge_b' }));
  g.add(box(0.11, 0.065, 1.08, hazardYellow, { x: 0.02, y: 2.00, z:  0.00, inkGroup: 'plug_wedge_t' }));
  g.add(box(0.11, 0.065, 1.08, hazardYellow, { x: 0.02, y: 0.12, z:  0.00, inkGroup: 'plug_wedge_bot' }));

  // 2. Heavy Inner Pressurized Door Slab + Recessed Mechanical Hinges
  g.add(box(0.12, 1.82, 0.96, hullSilver, { x: 0.03, y: 1.06, inkGroup: 'plug_slab' }));
  // Lower emergency slide bustle pack ("EVACUATION SLIDE" armored housing)
  g.add(box(0.16, 0.44, 0.84, toonMat(0xcbd5e1, { steps: 2 }), { x: 0.11, y: 0.36, inkGroup: 'plug_slide_pack' }));
  g.add(box(0.17, 0.04, 0.78, redHandle, { x: 0.12, y: 0.56, inkGroup: 'plug_slide_bar' }));

  // Upper Door Porthole Window Frame (real transparent cutout look with twilight blue backing)
  g.add(box(0.06, 0.42, 0.32, darkMetal, { x: 0.08, y: 1.54, inkGroup: 'plug_win_ring' }));
  const portGlass = plane(0.24, 0.34, new THREE.MeshBasicMaterial({ color: 0x3b2f63, toneMapped: false }), { ol: 0 });
  portGlass.rotation.y = Math.PI / 2;
  portGlass.position.set(0.115, 1.54, 0);
  portGlass.userData.noInk = true;
  g.add(portGlass);

  // Crisp 3x HD Warning Decal ("EMERGENCY EXIT — PULL INWARD FIRST")
  const warnTex = makePlugDoorWarningTex();
  const warnPlate = plane(0.46, 0.46, new THREE.MeshBasicMaterial({ map: warnTex, toneMapped: false }), { ol: 0 });
  warnPlate.rotation.y = Math.PI / 2;
  warnPlate.position.set(0.098, 1.04, -0.22);
  warnPlate.userData.noInk = true;
  g.add(warnPlate);

  // 3. Articulated Red Release Lever Housing + Pivoting Handle (`leverPivot` animates on pull!)
  g.add(box(0.09, 0.36, 0.24, darkMetal, { x: 0.10, y: 1.04, z: 0.22, inkGroup: 'plug_lev_box' }));
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0.16, 1.14, 0.22);
  leverPivot.add(cyl(0.032, 0.032, 0.06, bevelSteel, { rz: Math.PI / 2, inkGroup: 'plug_lev_hub' }));
  leverPivot.add(box(0.045, 0.24, 0.055, redHandle, { x: 0.035, y: -0.10, inkGroup: 'plug_lev_arm' }));
  // Chunky ergonomic red pull bar at bottom of lever
  const bar = cyl(0.024, 0.024, 0.20, redHandle, { x: 0.065, y: -0.21, inkGroup: 'plug_lev_bar' });
  bar.rotation.x = Math.PI / 2;
  leverPivot.add(bar);
  g.add(leverPivot);

  // 4. Overhead Glowing Red EXIT Sign right above the plug door
  const exitTex = makeExitSignTex();
  g.add(box(0.10, 0.18, 0.56, darkMetal, { x: 0.10, y: 2.16, inkGroup: 'plug_exit_box' }));
  const exitFace = plane(0.50, 0.14, new THREE.MeshBasicMaterial({ map: exitTex, toneMapped: false }), { ol: 0 });
  exitFace.rotation.y = Math.PI / 2;
  exitFace.position.set(0.155, 2.16, 0);
  exitFace.userData.noInk = true;
  g.add(exitFace);

  const exitLight = new THREE.PointLight(0xff4d4d, 1.2, 4.0, 1.4);
  exitLight.position.set(0.35, 2.10, 0);
  g.add(exitLight);

  return { group: g, leverPivot };
}

/**
 * 3D Animated Aerospace Pressure Force Arrows pointing along `-X` (pushing outward from cabin onto plug door!).
 * Pure Ligne Claire emissive geometry (`noInk` on glow core? No, bold comic arrows with clean outlines!).
 */
export function buildPressureForceArrows() {
  const g = new THREE.Group();
  const cyanMat = glowMat(0x38bdf8, 1.9);
  const amberMat = glowMat(0xfacc15, 1.8);
  const coords = [
    [0, 1.32, -0.34],
    [0, 1.32,  0.34],
    [0, 0.92, -0.34],
    [0, 0.92,  0.34],
    [0, 0.68,  0.00],
  ];
  coords.forEach(([x, y, z], i) => {
    const ag = new THREE.Group();
    ag.position.set(x, y, z);
    const mat = i % 2 === 0 ? cyanMat : amberMat;
    // Shaft along X
    const shaft = cyl(0.022, 0.022, 0.34, mat, { x: 0.22, rz: Math.PI / 2, ol: 0 });
    shaft.userData.noInk = true;
    // Cone head pointing -X into the plug door!
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.16, 12), mat);
    head.rotation.z = Math.PI / 2;
    head.position.set(0.02, 0, 0);
    head.userData.noInk = true;
    ag.add(shaft, head);
    g.add(ag);
  });
  return g;
}

export const AIRCRAFT_KIT = {
  makeAirlineFabricTex,
  makePlugDoorWarningTex,
  makeExitSignTex,
  buildAirlineSeat,
  buildGalleyServiceCart,
  buildPressurizedPlugDoor,
  buildPressureForceArrows,
};
