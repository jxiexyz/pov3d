import * as THREE from 'three';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { createCleanMittenHand, createSculptedHand3D } from '../pov/pov-horror-kit.js';
import { clamp01, lerp } from '../utils/math.js';
import { fbm1, hash11, seedFromString } from '../core/noise.js';

/**
 * ARTICULATED TOON CHARACTER (any genre)
 *
 *  - Real joint hierarchy: hips > spine > chest > neck > head, shoulders > elbows > hands, hips > knees > feet
 *  - Procedural walk / run / sneak cycles locked to travelled distance (no foot-skating drift look)
 *  - Idle breathing, weight shift, micro head motion, automatic deterministic blinking
 *  - 17 facial emotions × 4 lip-sync mouth levels × eye look direction (lazy-drawn & cached)
 *  - 14 gestures (wave, point, cross_arms, hips, think, shrug, cheer, reach, phone, scared, facepalm, talk, clap, hold)
 *  - Outfits (tshirt, hoodie, jacket, suit, dress, uniform, labcoat, robe, armor), 16 hair/hat styles, accessories & held props
 *
 * Local space: character faces +Z, feet at y = 0.
 */

export const CHAR_INK = 0x14161c;

const BODY = {
  adult: { scale: 1.0, width: 1.0, headScale: 1.0 },
  teen: { scale: 0.93, width: 0.94, headScale: 1.04 },
  kid: { scale: 0.72, width: 0.95, headScale: 1.22 },
  tall: { scale: 1.08, width: 1.0, headScale: 0.96 },
  chubby: { scale: 0.98, width: 1.28, headScale: 1.02 },
  elder: { scale: 0.95, width: 1.02, headScale: 1.0, hunch: 0.12 },
};

/* ─────────────────────────── FACE DRAWING ─────────────────────────── */

const EMOTIONS = ['neutral', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'surprised', 'smirk', 'love', 'sleepy', 'worried', 'determined', 'disgusted', 'creepy', 'blank', 'possessed'];
export const EMOTION_NAMES = EMOTIONS;

function drawFace(ctx, W, H, look, st) {
  const { emotion, mouth, eyesClosed, lookX, lookY } = st;
  ctx.clearRect(0, 0, W, H);
  const ink = '#15171d';
  const eyeStyle = look.eyeStyle || 'anime';
  const iris = look.eyeColor || '#3b2a20';
  const ex = W * 0.135;
  const ey = H * 0.47;
  const cx = W * 0.5;
  const lx = cx - ex;
  const rx = cx + ex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Blush
  const blush = emotion === 'love' || emotion === 'happy' || emotion === 'laugh' || look.blush;
  if (blush) {
    ctx.fillStyle = emotion === 'love' ? 'rgba(244,114,182,0.55)' : 'rgba(240,128,128,0.35)';
    for (const x of [lx - 8, rx + 8]) { ctx.beginPath(); ctx.ellipse(x, H * 0.585, 17, 8, 0, 0, Math.PI * 2); ctx.fill(); }
  }
  if (emotion === 'scared' || emotion === 'worried') {
    ctx.strokeStyle = 'rgba(80,110,170,0.55)'; ctx.lineWidth = 3;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(lx - 14 + i * 9, H * 0.3); ctx.lineTo(lx - 14 + i * 9, H * 0.36); ctx.stroke(); }
  }

  // Brows
  const brow = (x, side, angle, yOff = 0, len = 30) => {
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath();
    const y = H * 0.355 + yOff;
    ctx.moveTo(x - len * 0.5, y - angle * side * 7);
    ctx.lineTo(x + len * 0.5, y + angle * side * 7);
    ctx.stroke();
  };
  const browSet = {
    neutral: [0, 0], happy: [-0.3, -4], laugh: [-0.3, -6], sad: [-1, 0], cry: [-1.1, 0], angry: [1.2, 6], scared: [-1.2, -8],
    surprised: [-0.2, -12], smirk: [0.4, 0], love: [-0.4, -4], sleepy: [0, 4], worried: [-1, -2], determined: [1, 3], disgusted: [0.9, 2],
    creepy: [0.6, 0], blank: null, possessed: [1.3, 2],
  }[emotion];
  if (browSet) { brow(lx, 1, browSet[0], browSet[1]); brow(rx, -1, browSet[0], browSet[1]); }

  // Eyes
  const closedArc = (x, happyArc) => {
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath();
    if (happyArc) ctx.arc(x, ey + 6, 13, Math.PI * 1.1, Math.PI * 1.9);
    else ctx.arc(x, ey - 4, 13, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  };
  const sizeMul = { surprised: 1.25, scared: 1.18, love: 1.05, sleepy: 0.6, angry: 0.9, determined: 0.92 }[emotion] ?? 1;
  const drawEye = (x, side) => {
    const ox = lookX * 6;
    const oy = lookY * 4;
    if (emotion === 'blank') {
      ctx.fillStyle = '#07080b';
      ctx.beginPath(); ctx.ellipse(x, ey, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'creepy') {
      ctx.fillStyle = '#07080b';
      ctx.beginPath(); ctx.ellipse(x, ey, 17, 23, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ff2424';
      ctx.beginPath(); ctx.arc(x + ox * 0.5, ey + 1 + oy * 0.5, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffb4b4';
      ctx.beginPath(); ctx.arc(x + ox * 0.5, ey + 1 + oy * 0.5, 2.4, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'possessed') {
      ctx.fillStyle = '#f4f7fb'; ctx.strokeStyle = ink; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(x, ey, 15, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (eyesClosed || emotion === 'laugh') { closedArc(x, emotion === 'laugh' || emotion === 'happy'); return; }
    if (emotion === 'love') {
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      const s = 1.15;
      ctx.moveTo(x, ey + 12 * s);
      ctx.bezierCurveTo(x - 20 * s, ey - 2 * s, x - 10 * s, ey - 16 * s, x, ey - 6 * s);
      ctx.bezierCurveTo(x + 10 * s, ey - 16 * s, x + 20 * s, ey - 2 * s, x, ey + 12 * s);
      ctx.fill();
      return;
    }
    if (eyeStyle === 'dot') {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(x + ox * 0.6, ey + oy * 0.6, 8 * sizeMul, 10.5 * sizeMul, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    const ew = (eyeStyle === 'cute' ? 15 : 13.5) * sizeMul;
    const eh = (eyeStyle === 'cute' ? 17 : 18.5) * sizeMul;
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, ey, ew, eh, 0, 0, Math.PI * 2); ctx.fill();
    // Iris + pupil
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, ey, ew, eh, 0, 0, Math.PI * 2); ctx.clip();
    const ir = emotion === 'scared' || emotion === 'surprised' ? ew * 0.55 : ew * 0.8;
    ctx.fillStyle = iris;
    ctx.beginPath(); ctx.ellipse(x + ox, ey + 2 + oy, ir, ir * 1.15, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#0b0c10';
    ctx.beginPath(); ctx.ellipse(x + ox, ey + 3 + oy, ir * 0.48, ir * 0.58, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x + ox - ir * 0.35, ey - ir * 0.35 + oy, ir * 0.3, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(x + ox + ir * 0.3, ey + ir * 0.4 + oy, ir * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    // Upper lash line (lid) — angled for mood
    ctx.strokeStyle = ink; ctx.lineWidth = 6;
    ctx.beginPath();
    const lidDrop = { sleepy: 0.55, angry: 0.25, determined: 0.2, disgusted: 0.3, smirk: 0.15 }[emotion] ?? 0;
    if (lidDrop > 0) {
      ctx.fillStyle = look.skinCss || '#f2c69c';
      ctx.save();
      ctx.beginPath(); ctx.ellipse(x, ey, ew + 3, eh + 3, 0, 0, Math.PI * 2); ctx.clip();
      const tilt = emotion === 'angry' || emotion === 'determined' ? side * -6 : 0;
      ctx.beginPath();
      ctx.moveTo(x - ew - 4, ey - eh - 4);
      ctx.lineTo(x + ew + 4, ey - eh - 4);
      ctx.lineTo(x + ew + 4, ey - eh + eh * 2 * lidDrop - tilt);
      ctx.lineTo(x - ew - 4, ey - eh + eh * 2 * lidDrop + tilt);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.beginPath();
      ctx.moveTo(x - ew - 2, ey - eh + eh * 2 * lidDrop + tilt);
      ctx.lineTo(x + ew + 2, ey - eh + eh * 2 * lidDrop - tilt);
      ctx.stroke();
    } else {
      ctx.ellipse(x, ey, ew, eh, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
  };
  drawEye(lx, 1);
  drawEye(rx, -1);

  // Tears
  if (emotion === 'cry') {
    ctx.fillStyle = 'rgba(96,165,250,0.85)';
    for (const x of [lx, rx]) { ctx.beginPath(); ctx.roundRect(x - 5, ey + 14, 10, 34, 5); ctx.fill(); }
  }

  // Mouth
  const my = H * 0.69;
  const lv = mouth; // 0..3
  ctx.strokeStyle = ink; ctx.lineWidth = 5.5;
  const mouthFill = '#5a1f28';
  const tongue = '#d9656d';
  const openOval = (w, h, teeth = false) => {
    ctx.fillStyle = mouthFill;
    ctx.beginPath(); ctx.ellipse(cx, my, w, h, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    if (h > 8) { ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(cx, my + h * 0.45, w * 0.6, h * 0.35, 0, 0, Math.PI * 2); ctx.fill(); }
    if (teeth) { ctx.fillStyle = '#fbfbfb'; ctx.fillRect(cx - w * 0.6, my - h + 3, w * 1.2, Math.min(7, h * 0.35)); }
  };
  const smileOpen = (w, h) => {
    ctx.fillStyle = mouthFill;
    ctx.beginPath();
    ctx.moveTo(cx - w, my - 4);
    ctx.quadraticCurveTo(cx, my - 2, cx + w, my - 4);
    ctx.quadraticCurveTo(cx, my + h * 2, cx - w, my - 4);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fbfbfb'; ctx.fillRect(cx - w * 0.7, my - 3, w * 1.4, 5);
    ctx.fillStyle = tongue; ctx.beginPath(); ctx.ellipse(cx, my + h * 0.95, w * 0.45, h * 0.35, 0, 0, Math.PI * 2); ctx.fill();
  };

  switch (emotion) {
    case 'creepy': {
      const w = 46;
      ctx.fillStyle = '#101216';
      ctx.beginPath();
      ctx.moveTo(cx - w, my - 10);
      ctx.quadraticCurveTo(cx, my + 34 + lv * 3, cx + w, my - 10);
      ctx.quadraticCurveTo(cx, my + 8, cx - w, my - 10);
      ctx.fill();
      ctx.strokeStyle = '#e5e7eb'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(cx - w * 0.78, my - 3); ctx.quadraticCurveTo(cx, my + 18, cx + w * 0.78, my - 3); ctx.stroke();
      for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(cx + i * 11, my + 2 + (9 - Math.abs(i) * 2)); ctx.lineTo(cx + i * 11, my + 12 + (9 - Math.abs(i) * 2)); ctx.stroke(); }
      break;
    }
    case 'blank':
    case 'possessed':
      if (lv === 0) { ctx.beginPath(); ctx.moveTo(cx - 16, my); ctx.lineTo(cx + 16, my); ctx.stroke(); } else openOval(10 + lv * 3, 6 + lv * 6);
      break;
    case 'happy':
    case 'laugh':
    case 'love':
      if (lv === 0 && emotion !== 'laugh') { ctx.beginPath(); ctx.arc(cx, my - 16, 22, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke(); } else smileOpen(20 + lv * 2, 7 + Math.max(lv, emotion === 'laugh' ? 2 : 1) * 4);
      break;
    case 'smirk':
      if (lv === 0) { ctx.beginPath(); ctx.moveTo(cx - 16, my + 2); ctx.quadraticCurveTo(cx + 6, my + 6, cx + 20, my - 8); ctx.stroke(); } else openOval(9 + lv * 3, 5 + lv * 4);
      break;
    case 'sad':
    case 'cry':
    case 'worried':
      if (lv === 0) { ctx.beginPath(); ctx.arc(cx, my + 18, 18, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); } else openOval(10 + lv * 3, 5 + lv * 5);
      break;
    case 'angry':
    case 'determined':
      if (lv === 0) { ctx.beginPath(); ctx.moveTo(cx - 18, my + 3); ctx.lineTo(cx + 18, my + 3); ctx.stroke(); } else {
        ctx.fillStyle = mouthFill;
        ctx.beginPath(); ctx.roundRect(cx - 18 - lv * 2, my - 6, 36 + lv * 4, 8 + lv * 5, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fbfbfb'; ctx.fillRect(cx - 15 - lv * 2, my - 4, 30 + lv * 4, 5);
      }
      break;
    case 'scared':
      if (lv === 0) {
        ctx.beginPath(); ctx.moveTo(cx - 18, my);
        for (let i = 1; i <= 6; i++) ctx.lineTo(cx - 18 + i * 6, my + (i % 2 ? -4 : 4));
        ctx.stroke();
      } else openOval(12 + lv * 3, 8 + lv * 5, true);
      break;
    case 'surprised':
      openOval(9 + lv * 2, 11 + lv * 4);
      break;
    case 'disgusted':
      if (lv === 0) { ctx.beginPath(); ctx.moveTo(cx - 18, my + 4); ctx.quadraticCurveTo(cx - 4, my - 6, cx + 4, my + 2); ctx.quadraticCurveTo(cx + 12, my + 8, cx + 18, my - 2); ctx.stroke(); } else openOval(12 + lv * 2, 5 + lv * 4, true);
      break;
    case 'sleepy':
      if (lv === 0) { ctx.beginPath(); ctx.arc(cx, my, 6, 0, Math.PI * 2); ctx.stroke(); } else openOval(8 + lv * 3, 6 + lv * 5);
      break;
    default:
      if (lv === 0) { ctx.beginPath(); ctx.moveTo(cx - 13, my); ctx.quadraticCurveTo(cx, my + 4, cx + 13, my); ctx.stroke(); } else openOval(10 + lv * 3, 5 + lv * 5, lv >= 3);
  }
}

/* ─────────────────────────── GESTURE POSES ─────────────────────────── */
// Arm: fwd (+ forward), out (+ away from body), twist, elbow (+ bend). Values in radians.
const A = (fwd = 0, out = 0.12, twist = 0, elbow = 0.15) => ({ fwd, out, twist, elbow });

export const GESTURES = {
  idle: { L: A(0.05, 0.14, 0, 0.18), R: A(0.05, 0.14, 0, 0.18) },
  wave: { L: A(0.05, 0.14, 0, 0.2), R: (t) => A(0.15, 2.45, 0.0, 0.55 + Math.sin(t * 9) * 0.45), openR: true },
  point: { L: A(0.05, 0.14, 0, 0.2), R: A(1.45, 0.12, 0, 0.05), openR: true },
  point_up: { L: A(0.05, 0.14, 0, 0.2), R: A(2.6, 0.2, 0, 0.1), openR: true },
  cross_arms: { L: A(0.95, 0.18, -0.6, 1.95), R: A(0.85, 0.18, -0.6, 2.05), spine: { lean: -0.04 } },
  hips: { L: A(-0.15, 0.75, 0.3, 1.65), R: A(-0.15, 0.75, 0.3, 1.65), spine: { lean: -0.05 } },
  think: { L: A(0.75, 0.15, -0.5, 1.7), R: A(0.6, 0.25, -0.2, 2.4), head: { pitch: -0.12, roll: 0.1 } },
  shrug: { L: A(0.35, 0.65, 0.4, 1.4), R: A(0.35, 0.65, 0.4, 1.4), openL: true, openR: true, shoulders: 0.06, head: { roll: 0.14 } },
  cheer: { L: (t) => A(0.1, 2.75 + Math.sin(t * 8) * 0.12, 0, 0.25), R: (t) => A(0.1, 2.75 + Math.sin(t * 8 + 1) * 0.12, 0, 0.25), bounce: 1 },
  reach: { L: A(0.1, 0.14, 0, 0.2), R: A(1.35, 0.05, 0, 0.12), openR: true, spine: { lean: 0.1 } },
  reach_both: { L: A(1.3, 0.1, 0, 0.12), R: A(1.3, 0.1, 0, 0.12), openL: true, openR: true, spine: { lean: 0.12 } },
  phone: { L: A(0.65, 0.12, -0.35, 1.75), R: A(0.6, 0.12, -0.35, 1.85), head: { pitch: 0.35 }, prop: 'phone' },
  phone_call: { L: A(0.05, 0.14, 0, 0.2), R: A(0.35, 0.55, -0.4, 2.6), prop: 'phone_ear' },
  scared: { L: A(0.9, 0.2, -0.3, 2.2), R: A(0.9, 0.2, -0.3, 2.2), openL: true, openR: true, spine: { lean: -0.1 }, shiver: 1 },
  facepalm: { L: A(0.05, 0.14, 0, 0.2), R: A(0.85, 0.25, -0.5, 2.55), head: { pitch: 0.3 } },
  talk: { L: (t) => A(0.45 + Math.sin(t * 3.1) * 0.12, 0.3, 0.2, 1.1 + Math.sin(t * 2.3) * 0.2), R: (t) => A(0.5 + Math.sin(t * 2.7 + 1) * 0.15, 0.32, 0.2, 1.2 + Math.sin(t * 3.4) * 0.25), openL: true, openR: true },
  clap: { L: (t) => A(0.9, 0.25 - Math.max(0, Math.sin(t * 12)) * 0.25, -0.5, 1.4), R: (t) => A(0.9, 0.25 - Math.max(0, Math.sin(t * 12)) * 0.25, -0.5, 1.4), openL: true, openR: true },
  hold: { L: A(0.55, 0.15, -0.2, 1.3), R: A(0.6, 0.15, -0.2, 1.3) },
  stop: { L: A(0.05, 0.14, 0, 0.2), R: A(1.45, 0.25, 0, 0.6), openR: true },
  arms_up: { L: A(0.2, 2.9, 0, 0.1), R: A(0.2, 2.9, 0, 0.1), openL: true, openR: true },
  bow_hands: { L: A(0.3, 0.05, -0.4, 0.9), R: A(0.3, 0.05, -0.4, 0.9) },
  dance: { L: (t) => A(0.6 + Math.sin(t * 6) * 0.5, 0.9 + Math.sin(t * 6) * 0.4, 0, 1.4), R: (t) => A(0.6 - Math.sin(t * 6) * 0.5, 0.9 - Math.sin(t * 6) * 0.4, 0, 1.4), bounce: 1, sway: 1 },
  flashlight: { L: A(0.05, 0.14, 0, 0.2), R: A(1.25, 0.12, 0, 0.35), prop: 'flashlight' },
};
const TRANSIENT_GESTURES = new Set(['wave', 'cheer', 'clap', 'facepalm', 'shrug', 'dance']);
export const isTransientGesture = (g) => TRANSIENT_GESTURES.has(g);

function evalArm(spec, t) {
  return typeof spec === 'function' ? spec(t) : spec;
}

/* ─────────────────────────── BUILD ─────────────────────────── */

export function createToonCharacter(def = {}) {
  const look = def.look || {};
  const id = def.id || 'actor';
  const seed = seedFromString(id);
  const body = BODY[look.body || 'adult'] || BODY.adult;
  const W = body.width;
  const ol = 0.018;

  const skinHex = look.skin ?? 0xf2c69c;
  const skinMat = toonMat(skinHex, { steps: 3 });
  const topMat = toonMat(look.top ?? 0x3b82f6, { steps: 3 });
  const bottomMat = toonMat(look.bottom ?? 0x334155, { steps: 3 });
  const shoeMat = toonMat(look.shoes ?? 0x1f2937, { steps: 3 });
  const hairMat = toonMat(look.hairColor ?? 0x2a1f1a, { steps: 3 });
  const accentMat = toonMat(look.accent ?? 0xf8fafc, { steps: 3 });
  const O = (geo, m, t = ol) => outlinedMesh(geo, m, { outline: t, outlineColor: CHAR_INK });
  const topStyle = look.outfit || look.topStyle || 'tshirt';
  const longSkirt = topStyle === 'robe' || topStyle === 'dress_long';

  const root = new THREE.Group();
  root.scale.setScalar(body.scale * (def.scale ?? 1));
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // Pelvis
  const pelvis = O(new THREE.SphereGeometry(0.17, 14, 10), bottomMat);
  pelvis.scale.set(1.05 * W, 0.62, 0.78 * W);
  hips.add(pelvis);

  // Spine & torso
  const spine = new THREE.Group();
  spine.position.y = 0.04;
  hips.add(spine);
  const chest = new THREE.Group();
  spine.add(chest);
  const torso = O(new THREE.CapsuleGeometry(0.165 * W, 0.3, 6, 14), topMat, 0.02);
  torso.position.y = 0.24;
  torso.scale.set(1.08, 1, 0.74);
  chest.add(torso);

  // Outfit details
  if (topStyle === 'hoodie') {
    const hood = O(new THREE.TorusGeometry(0.12, 0.055, 8, 16), topMat, 0.012);
    hood.position.set(0, 0.47, -0.06); hood.rotation.x = Math.PI / 2 + 0.3; chest.add(hood);
    const pocket = O(new THREE.BoxGeometry(0.2 * W, 0.08, 0.02), toonMat(new THREE.Color(look.top ?? 0x3b82f6).offsetHSL(0, 0, -0.06).getHex()), 0.006);
    pocket.position.set(0, 0.13, 0.13 * W); chest.add(pocket);
  } else if (topStyle === 'suit' || topStyle === 'uniform') {
    const shirt = O(new THREE.BoxGeometry(0.1, 0.2, 0.02), accentMat, 0.005);
    shirt.position.set(0, 0.37, 0.125 * W); shirt.rotation.x = -0.12; chest.add(shirt);
    const tie = O(new THREE.BoxGeometry(0.035, 0.18, 0.02), toonMat(look.tie ?? 0xb91c1c), 0.004);
    tie.position.set(0, 0.33, 0.135 * W); tie.rotation.x = -0.1; chest.add(tie);
  } else if (topStyle === 'jacket' || topStyle === 'labcoat') {
    const inner = O(new THREE.BoxGeometry(0.12, 0.34, 0.02), toonMat(look.inner ?? 0xf1f5f9), 0.005);
    inner.position.set(0, 0.26, 0.128 * W); chest.add(inner);
  } else if (topStyle === 'armor') {
    for (const sx of [-1, 1]) {
      const pad = O(new THREE.SphereGeometry(0.1, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), toonMat(look.accent ?? 0x94a3b8), 0.012);
      pad.position.set(sx * 0.2 * W, 0.43, 0); pad.scale.set(1.2, 0.8, 1.1); chest.add(pad);
    }
    const plate = O(new THREE.BoxGeometry(0.26 * W, 0.24, 0.04), toonMat(look.accent ?? 0x94a3b8), 0.01);
    plate.position.set(0, 0.3, 0.12 * W); chest.add(plate);
  }
  if (topStyle === 'dress' || topStyle === 'dress_long' || topStyle === 'robe' || topStyle === 'labcoat') {
    const len = longSkirt ? 0.82 : topStyle === 'labcoat' ? 0.55 : 0.42;
    const skirtMat = topStyle === 'labcoat' ? toonMat(0xf8fafc) : topMat;
    const skirt = O(new THREE.CylinderGeometry(0.16 * W, (longSkirt ? 0.3 : 0.27) * W, len, 16, 1, true), skirtMat, 0.016);
    skirt.material.side = THREE.DoubleSide;
    skirt.position.y = -len / 2 + 0.06;
    hips.add(skirt);
    if (topStyle === 'labcoat') {
      torso.material = skirtMat;
    }
  }
  if (look.accessory === 'cape' || look.cape) {
    const cape = O(new THREE.PlaneGeometry(0.42 * W, 0.95), toonMat(look.capeColor ?? 0x991b1b, { side: THREE.DoubleSide }), 0);
    cape.position.set(0, 0.0, -0.13 * W); cape.rotation.x = 0.12; chest.add(cape);
  }
  if (look.accessory === 'backpack') {
    const bp = O(new THREE.BoxGeometry(0.26 * W, 0.3, 0.13), toonMat(look.bagColor ?? 0xf59e0b), 0.014);
    bp.position.set(0, 0.26, -0.17 * W); chest.add(bp);
  }
  if (look.accessory === 'scarf') {
    const sc = O(new THREE.TorusGeometry(0.085, 0.04, 8, 16), toonMat(look.scarfColor ?? 0xdc2626), 0.01);
    sc.position.set(0, 0.47, 0.01); sc.rotation.x = Math.PI / 2; chest.add(sc);
  }

  // Neck & head
  const neck = new THREE.Group();
  neck.position.y = 0.5;
  chest.add(neck);
  const neckMesh = O(new THREE.CylinderGeometry(0.05, 0.058, 0.1, 10), skinMat, 0.012);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);
  const head = new THREE.Group();
  head.position.y = 0.08;
  neck.add(head);
  const hs = body.headScale;
  const headR = 0.2 * hs;
  const headMesh = O(new THREE.SphereGeometry(headR, 22, 16), skinMat, 0.022);
  headMesh.position.y = headR * 0.92;
  headMesh.scale.set(1, 0.98, 0.95);
  head.add(headMesh);
  // Ears
  for (const sx of [-1, 1]) {
    const ear = O(new THREE.SphereGeometry(0.04 * hs, 8, 6), skinMat, 0.008);
    ear.position.set(sx * headR * 0.97, headR * 0.88, 0); ear.scale.set(0.5, 1, 0.8); head.add(ear);
  }

  // Face decal (transparent features over the lit head — no lighting mismatch seams)
  const faceCanvasCache = new Map();
  const faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.012, 24, 16, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.22, Math.PI * 0.58),
    faceMat
  );
  facePatch.rotation.y = Math.PI * 0.5;
  facePatch.position.y = headR * 0.92;
  facePatch.scale.set(1, 0.98, 0.95);
  facePatch.renderOrder = 2;
  head.add(facePatch);
  const skinCss = `#${new THREE.Color(skinHex).getHexString()}`;
  const faceLook = { ...look, skinCss, eyeColor: look.eyeColor != null ? `#${new THREE.Color(look.eyeColor).getHexString()}` : undefined };
  const getFaceTex = (st) => {
    const key = `${st.emotion}|${st.mouth}|${st.eyesClosed ? 1 : 0}|${st.lookX.toFixed(2)}|${st.lookY.toFixed(2)}`;
    let tex = faceCanvasCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      drawFace(c.getContext('2d'), 256, 256, faceLook, st);
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      faceCanvasCache.set(key, tex);
    }
    return tex;
  };

  if (look.accessory === 'glasses' || look.glasses) {
    const gm = toonMat(look.glassesColor ?? 0x111318);
    for (const sx of [-1, 1]) {
      const rim = O(new THREE.TorusGeometry(0.045 * hs, 0.008, 6, 16), gm, 0.003);
      rim.position.set(sx * 0.058 * hs, headR * 0.98, headR * 0.93); head.add(rim);
    }
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03 * hs, 0.008, 0.008), gm);
    bridge.position.set(0, headR * 1.0, headR * 0.95); head.add(bridge);
  }
  if (look.accessory === 'mask') {
    const mk = O(new THREE.SphereGeometry(headR * 1.03, 18, 12, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.55, Math.PI * 0.25), toonMat(look.maskColor ?? 0xe5e7eb), 0.008);
    mk.rotation.y = Math.PI * 0.5; mk.position.y = headR * 0.92; head.add(mk);
  }

  buildHair(head, look.hair || 'short', hairMat, headR, look, O);

  // Arms
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.215 * W, 0.42, 0);
    chest.add(shoulder);
    const upper = O(new THREE.CapsuleGeometry(0.055 * Math.sqrt(W), 0.2, 5, 10), topMat, 0.016);
    upper.position.y = -0.13;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);
    const sleeveShort = topStyle === 'tshirt' || topStyle === 'dress';
    const lower = O(new THREE.CapsuleGeometry(0.048 * Math.sqrt(W), 0.18, 5, 10), sleeveShort ? skinMat : topMat, 0.014);
    lower.position.y = -0.12;
    elbow.add(lower);
    const hand = new THREE.Group();
    hand.position.y = -0.27;
    elbow.add(hand);
    const mitten = createCleanMittenHand(skinMat, 1.0, side);
    mitten.rotation.set(0, side * 0.2, 0);
    hand.add(mitten);
    const open = createSculptedHand3D(skinMat, 'open_reach', 1.12);
    open.rotation.set(Math.PI, side > 0 ? -0.3 : 0.3, 0);
    open.position.y = -0.01;
    open.visible = false;
    hand.add(open);
    return { shoulder, elbow, hand, mitten, open };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Legs
  const makeLeg = (side) => {
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.095 * W, -0.04, 0);
    hips.add(thigh);
    const upper = O(new THREE.CapsuleGeometry(0.07 * Math.sqrt(W), 0.28, 5, 10), bottomMat, 0.016);
    upper.position.y = -0.2;
    thigh.add(upper);
    const knee = new THREE.Group();
    knee.position.y = -0.41;
    thigh.add(knee);
    const shin = O(new THREE.CapsuleGeometry(0.058 * Math.sqrt(W), 0.28, 5, 10), (topStyle === 'dress') ? skinMat : bottomMat, 0.014);
    shin.position.y = -0.19;
    knee.add(shin);
    const foot = new THREE.Group();
    foot.position.y = -0.39;
    knee.add(foot);
    const shoe = O(new THREE.BoxGeometry(0.11, 0.08, 0.2), shoeMat, 0.012);
    shoe.position.set(0, -0.02, 0.04);
    foot.add(shoe);
    if (longSkirt) { upper.visible = false; shin.visible = false; }
    return { thigh, knee, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Held props (lazy)
  const props = {};
  const propHost = armR.hand;
  const mkProp = (name) => {
    if (props[name]) return props[name];
    const g = new THREE.Group();
    if (name === 'phone' || name === 'phone_ear') {
      const ph = O(new THREE.BoxGeometry(0.075, 0.15, 0.012), toonMat(0x111318), 0.006);
      g.add(ph);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.13), new THREE.MeshBasicMaterial({ color: 0x9fd2ff, toneMapped: false }));
      scr.position.z = 0.007; g.add(scr);
      g.position.set(0, -0.06, 0.04);
      g.rotation.set(Math.PI / 2 + 0.3, 0, 0);
    } else if (name === 'flashlight') {
      const body = O(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 10), toonMat(0x27272a), 0.006);
      body.rotation.x = Math.PI / 2; g.add(body);
      const headL = O(new THREE.CylinderGeometry(0.034, 0.024, 0.05, 12), toonMat(0x3f3f46), 0.006);
      headL.rotation.x = Math.PI / 2; headL.position.z = 0.12; g.add(headL);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.03, 12), new THREE.MeshBasicMaterial({ color: 0xfffbe6, toneMapped: false }));
      lens.position.z = 0.146; g.add(lens);
      const spot = new THREE.SpotLight(0xfff2d0, 6, 12, 0.42, 0.5, 1.4);
      spot.position.z = 0.15;
      const tgt = new THREE.Object3D(); tgt.position.z = 3; g.add(tgt);
      spot.target = tgt;
      g.add(spot);
      g.position.set(0, -0.05, 0.02);
      g.rotation.set(-Math.PI / 2, 0, 0);
    } else if (name === 'sword') {
      const blade = O(new THREE.BoxGeometry(0.04, 0.85, 0.012), toonMat(0xe5e7eb), 0.006);
      blade.position.y = 0.5; g.add(blade);
      const guard = O(new THREE.BoxGeometry(0.2, 0.03, 0.04), toonMat(0xd4a017), 0.006);
      guard.position.y = 0.06; g.add(guard);
      g.rotation.set(Math.PI / 2 + 0.2, 0, 0); g.position.y = -0.04;
    } else if (name === 'cup') {
      const cup = O(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 12), toonMat(0xf8fafc), 0.006);
      g.add(cup); g.position.set(0, -0.06, 0.05);
    } else if (name === 'book') {
      const bk = O(new THREE.BoxGeometry(0.16, 0.22, 0.03), toonMat(0x7c2d12), 0.006);
      g.add(bk); g.position.set(0, -0.08, 0.05); g.rotation.x = 1.2;
    } else if (name === 'candle') {
      const c = O(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 10), toonMat(0xfef3c7), 0.005);
      g.add(c);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.014, 0.04, 8), new THREE.MeshBasicMaterial({ color: 0xffb347, toneMapped: false }));
      fl.position.y = 0.08; g.add(fl);
      const pl = new THREE.PointLight(0xffa64d, 0.8, 3, 1.5); pl.position.y = 0.1; g.add(pl);
      g.position.set(0, -0.02, 0.04); g.rotation.x = Math.PI;
    } else if (name === 'umbrella') {
      const pole = O(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 6), toonMat(0x27272a), 0.004);
      pole.position.y = 0.45; g.add(pole);
      const top = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.22, 12, 1, true), toonMat(look.umbrellaColor ?? 0x1e3a8a, { side: THREE.DoubleSide }));
      top.position.y = 0.92; g.add(top);
      g.rotation.x = Math.PI; g.position.y = -0.02;
    } else if (name === 'bag') {
      const bg = O(new THREE.BoxGeometry(0.25, 0.2, 0.1), toonMat(0x7c4a2a), 0.008);
      bg.position.y = -0.14; g.add(bg);
    }
    g.visible = false;
    propHost.add(g);
    props[name] = g;
    return g;
  };

  // Contact shadow blob
  const blob = new THREE.Mesh(
    new THREE.CircleGeometry(0.32 * W, 20),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22, depthWrite: false })
  );
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.012;
  root.add(blob);

  root.traverse((o) => { if (o.isMesh && o !== blob && o !== facePatch) o.castShadow = true; });

  const state = { faceTex: null };

  /**
   * Apply a full animation state for this frame.
   * st: { t, gesture, gesturePrev, gestureBlend, walk:{phase, amount, run}, pose, emotion, mouth, blink,
   *       headYaw, headPitch, lookX, lookY, anim, animU, bounce, skinHex }
   */
  function apply(st) {
    const t = st.t ?? 0;
    const g1 = GESTURES[st.gesture] || GESTURES.idle;
    const g0 = GESTURES[st.gesturePrev] || g1;
    const gb = clamp01(st.gestureBlend ?? 1);
    const pickArm = (k) => {
      const a = evalArm(g0[k], t);
      const b = evalArm(g1[k], t);
      return { fwd: lerp(a.fwd, b.fwd, gb), out: lerp(a.out, b.out, gb), twist: lerp(a.twist, b.twist, gb), elbow: lerp(a.elbow, b.elbow, gb) };
    };
    const aL = pickArm('L');
    const aR = pickArm('R');
    const blendField = (f, sub, def = 0) => lerp(g0[f]?.[sub] ?? def, g1[f]?.[sub] ?? def, gb);

    // Walk cycle
    const w = st.walk || { amount: 0, phase: 0 };
    const amt = clamp01(w.amount || 0);
    const run = w.style === 'run';
    const sneak = w.style === 'sneak';
    const stride = run ? 0.9 : sneak ? 0.35 : 0.55;
    const ph = w.phase || 0;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    // Idle life
    const breathe = Math.sin(t * 2 * Math.PI * 0.27 + seed);
    const sway = fbm1(t * 0.35, seed) * (1 - amt);

    hips.rotation.x = 0;
    let hipY = 0.88 - (sneak ? 0.12 * amt : 0) - (body.hunch || 0) * 0.2;
    hipY += amt * (run ? 0.05 : 0.025) * Math.abs(c) - amt * 0.012;
    let bounce = 0;
    if ((g1.bounce || 0) > 0) bounce = Math.abs(Math.sin(t * 8)) * 0.05 * gb;
    hips.position.y = hipY + bounce;
    hips.position.x = sway * 0.012 + (g1.sway ? Math.sin(t * 6) * 0.05 * gb : 0);
    hips.rotation.y = s * 0.12 * amt;
    hips.rotation.z = sway * 0.02 + s * 0.03 * amt;

    spine.rotation.x = (run ? 0.22 : sneak ? 0.32 : 0.03) * amt + blendField('spine', 'lean') + (body.hunch || 0) + (st.lean || 0);
    spine.rotation.y = -s * 0.16 * amt;
    spine.rotation.z = -sway * 0.02;
    chest.scale.set(1 + breathe * 0.006, 1 + breathe * 0.012, 1 + breathe * 0.01);
    const shoulderLift = lerp(g0.shoulders || 0, g1.shoulders || 0, gb);
    armL.shoulder.position.y = 0.42 + shoulderLift + breathe * 0.003;
    armR.shoulder.position.y = 0.42 + shoulderLift + breathe * 0.003;

    // Arms (walk swing blended under gesture when walking with idle arms)
    const idleWeight = st.gesture === 'idle' || !st.gesture ? 1 : 0.25;
    const swingL = -s * (run ? 0.9 : sneak ? 0.2 : 0.45) * amt * idleWeight;
    const swingR = s * (run ? 0.9 : sneak ? 0.2 : 0.45) * amt * idleWeight;
    const elbowRun = run ? 1.25 * amt * idleWeight : 0.15 * amt * idleWeight;
    const breathArm = breathe * 0.015;
    const setArm = (arm, a, side, swing) => {
      // fwd: + swings forward (-X rot), out: + abducts away from the body (mirrored per side)
      arm.shoulder.rotation.set(-(a.fwd + swing + breathArm), side * a.twist, side * (a.out + Math.abs(breathArm)));
      arm.elbow.rotation.set(-(a.elbow + elbowRun), 0, 0);
    };
    setArm(armL, aL, -1, swingL);
    setArm(armR, aR, 1, swingR);
    const openL = (gb > 0.5 ? g1.openL : g0.openL) || false;
    const openR = (gb > 0.5 ? g1.openR : g0.openR) || false;
    armL.open.visible = openL; armL.mitten.visible = !openL;
    armR.open.visible = openR; armR.mitten.visible = !openR;

    // Legs
    const pose = st.pose || 'stand';
    if (pose === 'sit') {
      hips.position.y = 0.48;
      for (const leg of [legL, legR]) {
        leg.thigh.rotation.set(-1.5, 0, 0);
        leg.knee.rotation.set(1.5, 0, 0);
        leg.foot.rotation.set(0, 0, 0);
      }
      spine.rotation.x = -0.05 + blendField('spine', 'lean');
    } else if (pose === 'crouch') {
      hips.position.y = 0.5;
      legL.thigh.rotation.set(-1.6, 0, -0.15); legL.knee.rotation.set(2.2, 0, 0); legL.foot.rotation.set(-0.6, 0, 0);
      legR.thigh.rotation.set(-1.2, 0, 0.15); legR.knee.rotation.set(2.3, 0, 0); legR.foot.rotation.set(-1.1, 0, 0);
      spine.rotation.x = 0.35;
    } else if (pose === 'lie') {
      hips.position.y = 0.14;
      root.rotation.x = 0;
      spine.rotation.x = 0;
      hips.rotation.x = -Math.PI / 2;
      for (const leg of [legL, legR]) { leg.thigh.rotation.set(0, 0, 0); leg.knee.rotation.set(0.05, 0, 0); }
    } else {
      hips.rotation.x = 0;
      const lfL = s * stride * amt;
      const lfR = -s * stride * amt;
      const kneeL = 0.06 + Math.max(0, c) * (run ? 1.3 : 0.75) * amt + (sneak ? 0.5 * amt : 0);
      const kneeR = 0.06 + Math.max(0, -c) * (run ? 1.3 : 0.75) * amt + (sneak ? 0.5 * amt : 0);
      legL.thigh.rotation.set(-lfL - (sneak ? 0.35 * amt : 0), 0, -0.02);
      legR.thigh.rotation.set(-lfR - (sneak ? 0.35 * amt : 0), 0, 0.02);
      legL.knee.rotation.set(kneeL, 0, 0);
      legR.knee.rotation.set(kneeR, 0, 0);
      legL.foot.rotation.set(-kneeL * 0.35 + lfL * 0.3, 0, 0);
      legR.foot.rotation.set(-kneeR * 0.35 + lfR * 0.3, 0, 0);
      // Idle weight shift
      if (amt < 0.05) {
        legL.thigh.rotation.z = -0.03 + sway * 0.03;
        legR.thigh.rotation.z = 0.03 + sway * 0.03;
      }
    }

    // Special one-shot anims (u = 0..1 within beat)
    const anim = st.anim;
    const au = clamp01(st.animU ?? 0);
    let headAddPitch = 0;
    let headAddYaw = 0;
    let headAddRoll = 0;
    root.userData.yOffset = 0;
    if (anim === 'nod') headAddPitch = Math.sin(au * Math.PI * 6) * 0.22 * (1 - au);
    else if (anim === 'shake_head') headAddYaw = Math.sin(au * Math.PI * 8) * 0.35 * (1 - au * 0.6);
    else if (anim === 'laugh') { hips.position.y += Math.abs(Math.sin(t * 14)) * 0.025; spine.rotation.x -= 0.12; headAddPitch = -0.2; }
    else if (anim === 'jump') { const j = Math.sin(clamp01(au * 1.6) * Math.PI); root.userData.yOffset = j * 0.45; legL.knee.rotation.x += j * 0.6; legR.knee.rotation.x += j * 0.6; }
    else if (anim === 'bow') { spine.rotation.x += Math.sin(clamp01(au) * Math.PI) * 0.75; }
    else if (anim === 'collapse') { const f = clamp01(au * 1.4); hips.position.y = lerp(hips.position.y, 0.2, f); spine.rotation.x += f * 0.9; legL.knee.rotation.x += f * 1.6; legR.knee.rotation.x += f * 1.7; legL.thigh.rotation.x -= f * 1.4; legR.thigh.rotation.x -= f * 1.3; }
    else if (anim === 'float') { root.userData.yOffset = 0.25 + Math.sin(t * 1.6) * 0.08; legL.knee.rotation.x = 0.4; legR.knee.rotation.x = 0.3; }
    else if (anim === 'creep') { spine.rotation.x += 0.25; headAddPitch = -0.3; headAddRoll = Math.sin(t * 1.3) * 0.15; }
    else if (anim === 'turn_snap') { /* handled by stage heading */ }
    if (g1.shiver || anim === 'shiver') {
      const shv = Math.sin(t * 47) * 0.012;
      chest.position.x = shv;
      headAddRoll += shv * 2;
    } else chest.position.x = 0;

    // Head
    const yaw = (st.headYaw || 0) + headAddYaw;
    const pitch = (st.headPitch || 0) + headAddPitch + blendField('head', 'pitch');
    const roll = headAddRoll + blendField('head', 'roll') + fbm1(t * 0.5, seed + 3) * 0.04 * (1 - amt);
    neck.rotation.set(pitch * 0.35, yaw * 0.35, roll * 0.4);
    head.rotation.set(pitch * 0.65 + amt * (run ? -0.18 : -0.03), yaw * 0.65 + fbm1(t * 0.4, seed + 5) * 0.05, roll * 0.6);

    // Props
    for (const p of Object.values(props)) p.visible = false;
    const propName = st.hold || (gb > 0.5 ? g1.prop : g0.prop);
    if (propName) mkProp(propName).visible = true;

    // Skin override (infection / ghost / zombie)
    if (st.skinHex != null) skinMat.color.setHex(st.skinHex); else skinMat.color.setHex(skinHex);

    // Face
    const tex = getFaceTex({
      emotion: st.emotion || 'neutral',
      mouth: Math.max(0, Math.min(3, Math.round(st.mouth || 0))),
      eyesClosed: Boolean(st.blink),
      lookX: Math.round((st.lookX || 0) * 4) / 4,
      lookY: Math.round((st.lookY || 0) * 4) / 4,
    });
    if (state.faceTex !== tex) { faceMat.map = tex; faceMat.needsUpdate = true; state.faceTex = tex; }
  }

  /** Deterministic blink: ~every 2.6-4.8 s, 0.12 s long, plus forced blinks. */
  function isBlinking(t) {
    const period = 3.6;
    const k = Math.floor(t / period);
    for (const kk of [k - 1, k]) {
      const at = kk * period + hash11(kk + seed) * (period - 0.4);
      if (t >= at && t < at + 0.12) return true;
      if (hash11(kk * 3.3 + seed) > 0.72 && t >= at + 0.28 && t < at + 0.38) return true; // double blink
    }
    return false;
  }

  return {
    id,
    root,
    hips,
    head,
    chest,
    skinMat,
    headWorldPosition(target = new THREE.Vector3()) {
      return headMesh.getWorldPosition(target);
    },
    apply,
    isBlinking,
    seed,
  };
}

/* ─────────────────────────── HAIR ─────────────────────────── */

function buildHair(head, style, hairMat, R, look, O) {
  const cy = R * 0.92;
  const cap = (phiLen = Math.PI * 0.56, scale = 1.06, tilt = -0.25, y = 0.02) => {
    const m = O(new THREE.SphereGeometry(R * scale, 20, 14, 0, Math.PI * 2, 0, phiLen), hairMat, 0.018);
    m.position.set(0, cy + y, -0.015);
    m.rotation.x = tilt;
    head.add(m);
    return m;
  };
  const bangs = (n = 5, len = 0.09, spread = 0.75) => {
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * spread;
      const b = O(new THREE.ConeGeometry(0.045, len, 6), hairMat, 0.01);
      b.position.set(Math.sin(a) * R * 0.92, cy + R * 0.52, Math.cos(a) * R * 0.78);
      b.rotation.set(Math.PI + 0.55, 0, -a * 0.6);
      head.add(b);
    }
  };
  const hatColor = look.hatColor;
  switch (style) {
    case 'bald':
      break;
    case 'buzz':
      cap(Math.PI * 0.5, 1.02, -0.2);
      break;
    case 'short':
      cap(); bangs(4, 0.07, 0.7);
      break;
    case 'spiky': {
      cap(Math.PI * 0.5, 1.04, -0.2);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const sp = O(new THREE.ConeGeometry(0.06, 0.2, 6), hairMat, 0.012);
        sp.position.set(Math.sin(a) * R * 0.55, cy + R * 0.85, Math.cos(a) * R * 0.45 - 0.03);
        sp.rotation.set(Math.cos(a) * 0.7, 0, -Math.sin(a) * 0.7);
        head.add(sp);
      }
      bangs(5, 0.1, 0.8);
      break;
    }
    case 'curly': {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const ring = i % 2 ? 0.75 : 0.95;
        const s = O(new THREE.SphereGeometry(R * 0.36, 10, 8), hairMat, 0.012);
        s.position.set(Math.sin(a) * R * ring, cy + R * (0.55 + (i % 3) * 0.12), Math.cos(a) * R * ring * 0.85 - 0.04);
        head.add(s);
      }
      const top = O(new THREE.SphereGeometry(R * 0.6, 12, 10), hairMat, 0.014);
      top.position.set(0, cy + R * 0.8, -0.03); head.add(top);
      break;
    }
    case 'long':
    case 'ponytail':
    case 'twintails':
    case 'bun':
    case 'bob': {
      cap(Math.PI * 0.6, 1.07, -0.18);
      bangs(6, 0.1, 0.95);
      if (style === 'long' || style === 'bob') {
        const len = style === 'long' ? 0.5 : 0.24;
        const back = O(new THREE.CapsuleGeometry(R * 0.85, len, 6, 12), hairMat, 0.018);
        back.scale.set(1, 1, 0.5);
        back.position.set(0, cy - len * 0.45, -R * 0.42);
        head.add(back);
        for (const sx of [-1, 1]) {
          const lock = O(new THREE.CapsuleGeometry(R * 0.3, len * 0.85, 6, 10), hairMat, 0.014);
          lock.position.set(sx * R * 0.86, cy - len * 0.35, -R * 0.05);
          head.add(lock);
        }
      }
      if (style === 'ponytail') {
        const tie = O(new THREE.SphereGeometry(R * 0.28, 10, 8), hairMat, 0.012);
        tie.position.set(0, cy + R * 0.45, -R * 1.0); head.add(tie);
        const tail = O(new THREE.CapsuleGeometry(R * 0.24, 0.32, 6, 10), hairMat, 0.014);
        tail.position.set(0, cy - R * 0.25, -R * 1.18); tail.rotation.x = 0.25; head.add(tail);
      }
      if (style === 'twintails') {
        for (const sx of [-1, 1]) {
          const tail = O(new THREE.CapsuleGeometry(R * 0.26, 0.38, 6, 10), hairMat, 0.014);
          tail.position.set(sx * R * 1.15, cy - R * 0.3, -R * 0.3); tail.rotation.z = sx * 0.25; head.add(tail);
          const tie = O(new THREE.SphereGeometry(R * 0.15, 8, 6), toonMat(look.ribbon ?? 0xf43f5e), 0.008);
          tie.position.set(sx * R * 1.05, cy + R * 0.25, -R * 0.3); head.add(tie);
        }
      }
      if (style === 'bun') {
        const bun = O(new THREE.SphereGeometry(R * 0.42, 12, 10), hairMat, 0.014);
        bun.position.set(0, cy + R * 1.0, -R * 0.45); head.add(bun);
      }
      break;
    }
    case 'hood': {
      const hood = O(new THREE.SphereGeometry(R * 1.22, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), toonMat(look.hoodColor ?? look.top ?? 0x334155), 0.02);
      hood.position.set(0, cy + 0.01, -0.05); hood.rotation.x = -0.55; head.add(hood);
      bangs(4, 0.08, 0.6);
      break;
    }
    case 'cap': {
      cap(Math.PI * 0.5, 1.04, -0.2, -0.01);
      const cm = toonMat(hatColor ?? 0xdc2626);
      const crown = O(new THREE.SphereGeometry(R * 1.08, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.45), cm, 0.018);
      crown.position.set(0, cy + 0.03, 0); head.add(crown);
      const brim = O(new THREE.CylinderGeometry(R * 0.65, R * 0.65, 0.02, 16, 1, false, -Math.PI / 2, Math.PI), cm, 0.01);
      brim.position.set(0, cy + R * 0.42, R * 0.78); brim.rotation.x = 0.12; head.add(brim);
      break;
    }
    case 'beanie': {
      const bm = toonMat(hatColor ?? 0x7c3aed);
      const bean = O(new THREE.SphereGeometry(R * 1.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), bm, 0.018);
      bean.position.set(0, cy + 0.02, -0.01); head.add(bean);
      const fold = O(new THREE.CylinderGeometry(R * 1.04, R * 1.1, 0.07, 18), bm, 0.012);
      fold.position.set(0, cy + R * 0.32, 0); head.add(fold);
      const pom = O(new THREE.SphereGeometry(R * 0.22, 10, 8), toonMat(0xffffff), 0.01);
      pom.position.set(0, cy + R * 1.18, 0); head.add(pom);
      break;
    }
    case 'witch_hat': {
      cap(Math.PI * 0.6, 1.06, -0.18); bangs(5, 0.1, 0.9);
      const hm = toonMat(hatColor ?? 0x312e81);
      const brim = O(new THREE.CylinderGeometry(R * 1.9, R * 1.9, 0.025, 24), hm, 0.012);
      brim.position.y = cy + R * 0.62; head.add(brim);
      const cone = O(new THREE.ConeGeometry(R * 0.95, R * 2.6, 18), hm, 0.018);
      cone.position.set(0, cy + R * 1.9, -0.04); cone.rotation.x = -0.18; head.add(cone);
      break;
    }
    case 'crown': {
      cap(); bangs(5, 0.08, 0.8);
      const crown = O(new THREE.CylinderGeometry(R * 0.7, R * 0.75, 0.12, 8, 1, true), toonMat(0xfacc15, { side: THREE.DoubleSide }), 0.01);
      crown.position.y = cy + R * 1.05; head.add(crown);
      break;
    }
    case 'helmet': {
      const hm = toonMat(hatColor ?? 0xe5e7eb);
      const shell = O(new THREE.SphereGeometry(R * 1.2, 20, 14), hm, 0.02);
      shell.position.y = cy; head.add(shell);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(R * 1.22, 20, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.35), new THREE.MeshToonMaterial({ color: 0x0f172a, transparent: true, opacity: 0.55 }));
      visor.rotation.y = Math.PI / 2; visor.position.y = cy; head.add(visor);
      break;
    }
    case 'yellow_hat': {
      const hm = toonMat(0xfacc15);
      const brim = O(new THREE.CylinderGeometry(R * 1.5, R * 1.58, 0.035, 20), hm, 0.018);
      brim.position.y = cy + R * 0.7; head.add(brim);
      const crown = O(new THREE.SphereGeometry(R * 1.05, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hm, 0.02);
      crown.position.y = cy + R * 0.66; head.add(crown);
      break;
    }
    case 'guard_cap': {
      const navy = toonMat(hatColor ?? 0x1e293b);
      const crown = O(new THREE.CylinderGeometry(R * 1.25, R * 1.05, 0.14, 16), navy, 0.018);
      crown.position.set(0, cy + R * 0.95, -0.01); head.add(crown);
      const visor = O(new THREE.BoxGeometry(R * 1.7, 0.03, R * 1.1), toonMat(0x0b0e14), 0.012);
      visor.position.set(0, cy + R * 0.62, R * 0.8); visor.rotation.x = 0.22; head.add(visor);
      break;
    }
    case 'veil': {
      // Long ghostly hair covering the face (kuntilanak / onryō niche)
      cap(Math.PI * 0.62, 1.08, -0.12);
      const front = O(new THREE.CapsuleGeometry(R * 0.82, 0.55, 6, 12), hairMat, 0.018);
      front.scale.set(1, 1, 0.35); front.position.set(0, cy - 0.12, R * 0.62); head.add(front);
      const back = O(new THREE.CapsuleGeometry(R * 0.9, 0.75, 6, 12), hairMat, 0.018);
      back.scale.set(1, 1, 0.5); back.position.set(0, cy - 0.25, -R * 0.45); head.add(back);
      break;
    }
    default:
      cap();
  }
}
