import * as THREE from 'three';
import { createContactShadow, outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { createCleanMittenHand, createSculptedHand3D } from '../pov/pov-horror-kit.js';
import { clamp01, easeOutBack, lerp } from '../utils/math.js';
import { fbm1, hash11, seedFromString } from '../core/noise.js';

/**
 * LIGNE CLAIRE ARTICULATED CHARACTER (Franco-Belgian / Hilda / Tintin / Modern Comic Style)
 *
 *  - Seamless limb `inkGroup` silhouettes (NO robotic ball-joint rings at shoulders/elbows/knees!)
 *  - Flat gouache skin (`steps: 1`) so shadows NEVER cut across the face
 *  - Authentic Ligne Claire ink face: vertical oval ink eyes, curved comic nose, expressive brows & lip-sync
 *  - Sculpted hoodie collar, trapezoid kangaroo pocket, ribbed wrist cuffs, rolled-cuff trousers,
 *    and two-tone white-toe-cap comic sneakers
 *  - Fluffy unified scalloped hair silhouettes + sculpted forehead bangs
 */

export const CHAR_INK = 0x16151d;

const BODY = {
  adult: { scale: 1.0, width: 1.0, headScale: 1.02 },
  teen: { scale: 0.94, width: 0.95, headScale: 1.08 },
  kid: { scale: 0.74, width: 0.96, headScale: 1.24 },
  tall: { scale: 1.08, width: 1.0, headScale: 0.98 },
  chubby: { scale: 0.98, width: 1.26, headScale: 1.04 },
  elder: { scale: 0.95, width: 1.02, headScale: 1.02, hunch: 0.12 },
};

const EMOTIONS = ['neutral', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'surprised', 'smirk', 'love', 'sleepy', 'worried', 'determined', 'disgusted', 'creepy', 'blank', 'possessed'];
export const EMOTION_NAMES = EMOTIONS;

/* ─────────────────── LIGNE CLAIRE STUDIO FACE ILLUSTRATION ─────────────────── */

function drawFace(ctx, W, H, look, st) {
  const { emotion, mouth, viseme = 'ah', eyesClosed, lookX, lookY } = st;
  ctx.clearRect(0, 0, W, H);
  const ink = '#16151d';
  // Balanced comic eye spacing (prevents close-set look in close-ups)
  const ex = W * 0.145;
  const ey = H * 0.468;
  const cx = W * 0.5;
  const lx = cx - ex;
  const rx = cx + ex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Warm comic cheek blush (subtle rosy ovals)
  const blush = emotion === 'love' || emotion === 'happy' || emotion === 'laugh' || emotion === 'scared' || look.blush;
  if (blush) {
    ctx.fillStyle = emotion === 'love'
      ? 'rgba(244,114,182,0.46)'
      : emotion === 'scared'
        ? 'rgba(248,113,113,0.22)'
        : 'rgba(242,138,122,0.30)';
    for (const x of [lx - 13, rx + 13]) {
      ctx.beginPath();
      ctx.ellipse(x, H * 0.568, 13.5, 7.0, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Crisp comic sweat droplet on temple for scared / worried
  if (emotion === 'scared' || emotion === 'worried') {
    const sx = rx + 26;
    const sy = H * 0.355;
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 10);
    ctx.quadraticCurveTo(sx + 9, sy + 4, sx, sy + 11);
    ctx.quadraticCurveTo(sx - 9, sy + 4, sx, sy - 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx - 2, sy + 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive curved Ligne Claire eyebrows (with subtle speech-synced lift!)
  const speechLift = mouth > 0 ? -mouth * 1.45 : 0;
  const drawBrow = (x, side, tilt, yOff = 0, arch = 5, len = 26) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.6;
    const y = H * 0.342 + yOff + speechLift;
    ctx.beginPath();
    ctx.moveTo(x - len * 0.5, y - tilt * side * 6.5);
    ctx.quadraticCurveTo(x, y - arch, x + len * 0.5, y + tilt * side * 6.5);
    ctx.stroke();
  };
  const browSpec = {
    neutral: [0.0, 0, 5],
    happy: [-0.22, -5, 7.5],
    laugh: [-0.28, -7, 8.5],
    sad: [-0.95, 1, 2],
    cry: [-1.10, -2, 2],
    angry: [1.18, 6, 1],
    scared: [-1.15, -9, 3.5],
    surprised: [-0.15, -13, 9.5],
    smirk: [0.35, -1, 5],
    love: [-0.3, -5, 7],
    sleepy: [-0.1, 4, 3],
    worried: [-0.95, -3, 3.5],
    determined: [0.95, 4, 2],
    disgusted: [0.85, 3, 2],
    creepy: [0.5, -2, 4],
    blank: null,
    possessed: [1.2, 2, 1],
  }[emotion];
  if (browSpec) {
    drawBrow(lx, 1, browSpec[0], browSpec[1], browSpec[2]);
    drawBrow(rx, -1, browSpec[0], browSpec[1], browSpec[2]);
  }

  // Ligne Claire Studio Eyes (clean, expressive, readable from far & close)
  const closedArc = (x, happyArc) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.8;
    ctx.beginPath();
    if (happyArc) ctx.arc(x, ey + 5, 12, Math.PI * 1.12, Math.PI * 1.88);
    else ctx.arc(x, ey - 2, 12, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  };

  const drawEye = (x, side) => {
    const ox = lookX * 5.8;
    const oy = lookY * 4.0;
    if (emotion === 'blank') {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(x, ey, 13, 18, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'creepy') {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(x, ey, 15, 20, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(x + ox * 0.5, ey + oy * 0.5, 5.5, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'possessed') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath(); ctx.ellipse(x, ey, 13, 16, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (eyesClosed || emotion === 'laugh') {
      closedArc(x, emotion === 'laugh' || emotion === 'happy');
      return;
    }
    if (emotion === 'love') {
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      const s = 0.98;
      ctx.moveTo(x, ey + 11 * s);
      ctx.bezierCurveTo(x - 18 * s, ey - 2 * s, x - 9 * s, ey - 14 * s, x, ey - 5 * s);
      ctx.bezierCurveTo(x + 9 * s, ey - 14 * s, x + 18 * s, ey - 2 * s, x, ey + 11 * s);
      ctx.fill();
      ctx.stroke();
      return;
    }

    if (emotion === 'surprised' || emotion === 'scared' || emotion === 'cry') {
      // Crisp expressive comic wide-eyed white sclera + ink rim + focused pupil + live glint
      const rw = emotion === 'cry' ? 12.0 : 13.0;
      const rh = emotion === 'cry' ? 14.5 : 16.0;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.ellipse(x, ey, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Subtle glistening tear well at bottom rim for crying
      if (emotion === 'cry') {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x, ey, rw - 2, rh - 2, 0, 0, Math.PI * 2);
        ctx.clip();
        ctx.fillStyle = '#bae6fd';
        ctx.beginPath();
        ctx.ellipse(x, ey + rh * 0.72, rw * 1.1, rh * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      const px = x + ox * 0.72;
      const py = ey + oy * 0.72;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(px, py, 5.2, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.8, py - 2.4, 2.0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Signature Studio Ligne Claire solid vertical oval ink eye + crisp upper glint
    const hScale = emotion === 'sleepy' ? 0.56 : emotion === 'happy' ? 1.08 : 1.0;
    const exPos = x + ox;
    const eyPos = ey + oy;
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(exPos, eyPos, 7.6, 11.4 * hScale, 0, 0, Math.PI * 2);
    ctx.fill();

    // Crisp single studio catchlight dot so eyes read alive in both close-up & mid shots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(exPos - 2.3, eyPos - 3.6 * hScale, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Expressive upper lid slash for sleepy / angry / smirk / determined
    if (emotion === 'sleepy' || emotion === 'smirk' || emotion === 'angry' || emotion === 'determined') {
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.6;
      const tilt = emotion === 'angry' || emotion === 'determined' ? side * 3.5 : emotion === 'smirk' ? side * 2 : 0;
      ctx.beginPath();
      ctx.moveTo(exPos - 11, eyPos - 9 - tilt * 0.5);
      ctx.lineTo(exPos + 11, eyPos - 9 + tilt * 0.5);
      ctx.stroke();
    }
  };
  drawEye(lx, 1);
  drawEye(rx, -1);

  // Clean curved Ligne Claire comic tear droplets (replaces blocky rectangles!)
  if (emotion === 'cry') {
    const drawDrop = (tx, ty, r) => {
      ctx.fillStyle = '#7dd3fc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.moveTo(tx, ty - r * 1.4);
      ctx.quadraticCurveTo(tx + r * 1.15, ty + r * 0.4, tx, ty + r * 1.1);
      ctx.quadraticCurveTo(tx - r * 1.15, ty + r * 0.4, tx, ty - r * 1.4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(tx - r * 0.25, ty + r * 0.15, r * 0.26, 0, Math.PI * 2);
      ctx.fill();
    };
    drawDrop(lx - 9, ey + 21, 5.2);
    drawDrop(rx + 9, ey + 24, 5.2);
    drawDrop(lx - 13, ey + 36, 3.6);
  }

  // Signature Ligne Claire curved comic nose + subtle soft shade tick
  if (emotion !== 'blank' && emotion !== 'creepy') {
    const nx = cx - 2 + lookX * 3.2;
    ctx.strokeStyle = 'rgba(148, 86, 62, 0.28)';
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(nx - 1, H * 0.578);
    ctx.lineTo(nx + 5, H * 0.578);
    ctx.stroke();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(nx, H * 0.506);
    ctx.quadraticCurveTo(nx + 8.5, H * 0.552, nx - 1, H * 0.576);
    ctx.stroke();
  }

  // Clean Studio Ligne Claire Mouth & Multi-Viseme Lip-Sync
  const my = H * 0.678;
  const lv = mouth;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.2;
  const mouthFill = '#7f1d1d';
  const tongue = '#f87171';

  const openComicMouth = (w, h, { smile = false, shape = 'ah' } = {}) => {
    let rw = w;
    let rh = h;
    if (shape === 'oo') { rw = Math.max(7.5, w * 0.66); rh = h * 1.12; }
    else if (shape === 'ee') { rw = w * 1.24; rh = Math.max(5.5, h * 0.72); }
    else if (shape === 'fv') { rw = w * 1.06; rh = Math.max(5.0, h * 0.58); }

    ctx.save();
    ctx.beginPath();
    if (smile) {
      ctx.moveTo(cx - rw, my - rh * 0.35);
      ctx.quadraticCurveTo(cx, my - rh * 0.18, cx + rw, my - rh * 0.35);
      ctx.quadraticCurveTo(cx, my + rh * 1.48, cx - rw, my - rh * 0.35);
    } else if (shape === 'ee' || shape === 'fv') {
      ctx.roundRect(cx - rw, my - rh * 0.75, rw * 2, rh * 1.6, Math.min(rw, rh));
    } else {
      ctx.ellipse(cx, my + 2, rw, rh, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = mouthFill;
    ctx.fill();
    ctx.clip();
    if (rh > 5.5) {
      ctx.fillStyle = '#ffffff';
      const teethH = shape === 'fv' ? Math.min(9, rh * 0.85) : Math.min(7.5, rh * 0.44);
      ctx.fillRect(cx - rw, my - rh - 1, rw * 2, teethH + 1);
      if (shape !== 'fv') {
        ctx.fillStyle = tongue;
        ctx.beginPath();
        ctx.ellipse(cx, my + rh * 0.74, rw * 0.68, rh * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.9;
    ctx.beginPath();
    if (smile) {
      ctx.moveTo(cx - rw, my - rh * 0.35);
      ctx.quadraticCurveTo(cx, my - rh * 0.18, cx + rw, my - rh * 0.35);
      ctx.quadraticCurveTo(cx, my + rh * 1.48, cx - rw, my - rh * 0.35);
      ctx.closePath();
    } else if (shape === 'ee' || shape === 'fv') {
      ctx.roundRect(cx - rw, my - rh * 0.75, rw * 2, rh * 1.6, Math.min(rw, rh));
    } else {
      ctx.ellipse(cx, my + 2, rw, rh, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  };

  switch (emotion) {
    case 'creepy': {
      const w = 42;
      ctx.fillStyle = '#16151d';
      ctx.beginPath();
      ctx.moveTo(cx - w, my - 8);
      ctx.quadraticCurveTo(cx, my + 30 + lv * 3, cx + w, my - 8);
      ctx.quadraticCurveTo(cx, my + 6, cx - w, my - 8);
      ctx.fill();
      break;
    }
    case 'happy':
    case 'laugh':
    case 'love':
      if (lv === 0 && emotion !== 'laugh') {
        ctx.beginPath();
        ctx.moveTo(cx - 16, my - 2);
        ctx.quadraticCurveTo(cx, my + 10, cx + 16, my - 3);
        ctx.stroke();
      } else {
        openComicMouth(16 + lv * 2.5, 7 + Math.max(lv, emotion === 'laugh' ? 2 : 1) * 3.8, { smile: true, shape: viseme });
      }
      break;
    case 'smirk':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 13, my + 2);
        ctx.quadraticCurveTo(cx + 4, my + 5, cx + 17, my - 6);
        ctx.stroke();
      } else openComicMouth(11 + lv * 2.5, 5 + lv * 4, { smile: true, shape: viseme });
      break;
    case 'sad':
    case 'cry':
    case 'worried':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 14, my + 6);
        ctx.quadraticCurveTo(cx, my - 5, cx + 14, my + 6);
        ctx.stroke();
      } else openComicMouth(11.5 + lv * 2.5, 5.5 + lv * 4.4, { shape: viseme });
      break;
    case 'angry':
    case 'determined':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 15, my + 2);
        ctx.quadraticCurveTo(cx, my - 2.5, cx + 15, my + 3);
        ctx.stroke();
      } else openComicMouth(14 + lv * 2.5, 6 + lv * 4.0, { shape: viseme === 'oo' ? 'oo' : 'ee' });
      break;
    case 'scared':
    case 'surprised':
      openComicMouth(9.5 + lv * 2.4, 9.5 + lv * 3.8, { shape: lv === 0 ? 'oo' : viseme });
      break;
    case 'disgusted':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 15, my + 3);
        ctx.quadraticCurveTo(cx - 4, my - 5, cx + 4, my + 2);
        ctx.quadraticCurveTo(cx + 10, my + 6, cx + 15, my - 1);
        ctx.stroke();
      } else openComicMouth(12 + lv * 2, 5 + lv * 3.8, { shape: viseme });
      break;
    default:
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 13, my - 1);
        ctx.quadraticCurveTo(cx, my + 6, cx + 13, my - 2);
        ctx.stroke();
      } else {
        openComicMouth(10.5 + lv * 2.6, 5.2 + lv * 4.3, { shape: viseme });
      }
  }
}

/* ─────────────────────────── GESTURE POSES ─────────────────────────── */
const A = (fwd = 0, out = 0.12, twist = 0, elbow = 0.15) => ({ fwd, out, twist, elbow });

export const GESTURES = {
  idle: { L: A(0.05, 0.13, 0, 0.18), R: A(0.05, 0.13, 0, 0.18) },
  wave: { L: A(0.05, 0.13, 0, 0.2), R: (t) => A(0.22, 2.32, 0.0, 0.62 + Math.sin(t * 8.5) * 0.42), openR: true },
  point: { L: A(0.05, 0.13, 0, 0.2), R: A(1.45, 0.12, 0, 0.05), openR: true },
  point_up: { L: A(0.05, 0.13, 0, 0.2), R: A(2.6, 0.2, 0, 0.1), openR: true },
  cross_arms: { L: A(0.95, 0.18, -0.6, 1.95), R: A(0.85, 0.18, -0.6, 2.05), spine: { lean: -0.04 } },
  hips: { L: A(-0.15, 0.75, 0.3, 1.65), R: A(-0.15, 0.75, 0.3, 1.65), spine: { lean: -0.05 } },
  think: { L: A(0.75, 0.15, -0.5, 1.7), R: A(0.6, 0.25, -0.2, 2.4), head: { pitch: -0.12, roll: 0.1 } },
  shrug: { L: A(0.35, 0.65, 0.4, 1.4), R: A(0.35, 0.65, 0.4, 1.4), openL: true, openR: true, shoulders: 0.06, head: { roll: 0.14 } },
  cheer: { L: (t) => A(0.1, 2.75 + Math.sin(t * 8) * 0.12, 0, 0.25), R: (t) => A(0.1, 2.75 + Math.sin(t * 8 + 1) * 0.12, 0, 0.25), bounce: 1, openL: true, openR: true },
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

function makeKangarooPocketGeometry(w, h, depth = 0.018) {
  const s = new THREE.Shape();
  const bw = w * 0.5;
  const tw = w * 0.34;
  s.moveTo(-bw, -h * 0.5);
  s.lineTo(bw, -h * 0.5);
  s.lineTo(tw, h * 0.5);
  s.lineTo(-tw, h * 0.5);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

/* ─────────────────────────── BUILD ─────────────────────────── */

export function createToonCharacter(def = {}) {
  const look = def.look || {};
  const id = def.id || 'actor';
  const seed = seedFromString(id);
  const body = BODY[look.body || 'adult'] || BODY.adult;
  const W = body.width;
  const ol = 0.015;

  const skinHex = look.skin ?? 0xf6c696;
  const topHex = look.top ?? 0xfacc15;
  const bottomHex = look.bottom ?? 0x263859;
  const shoeHex = look.shoes ?? 0xea580c;

  // Flat Ligne Claire skin (steps: 1) + 2-step gouache outfits!
  const skinMat = toonMat(skinHex, { steps: 1 });
  const topMat = toonMat(topHex, { steps: 2 });
  const topShadeMat = toonMat(new THREE.Color(topHex).offsetHSL(0, 0.02, -0.04).getHex(), { steps: 2 });
  const bottomMat = toonMat(bottomHex, { steps: 2 });
  const jeanCuffMat = toonMat(look.jeanCuff ?? 0xcbd5e1, { steps: 2 });
  const shoeMat = toonMat(shoeHex, { steps: 2 });
  const whiteRubberMat = toonMat(0xf8fafc, { steps: 1 });
  const hairMat = toonMat(look.hairColor ?? 0x1d1d24, { steps: 2 });
  const accentMat = toonMat(look.accent ?? 0xf8fafc, { steps: 2 });

  const O = (geo, m, inkGroup, t = ol) => outlinedMesh(geo, m, { outline: t, outlineColor: CHAR_INK, inkGroup });
  const topStyle = look.outfit || look.topStyle || 'tshirt';
  const longSkirt = topStyle === 'robe' || topStyle === 'dress_long';

  const root = new THREE.Group();
  root.scale.setScalar(body.scale * (def.scale ?? 1));
  const hips = new THREE.Group();
  hips.position.y = 0.88;
  root.add(hips);

  // Pelvis
  const pelvis = O(new THREE.SphereGeometry(0.165, 16, 12), bottomMat, `${id}_pelvis`);
  pelvis.scale.set(1.04 * W, 0.62, 0.76 * W);
  hips.add(pelvis);

  // Spine & torso
  const spine = new THREE.Group();
  spine.position.y = 0.04;
  hips.add(spine);
  const chest = new THREE.Group();
  spine.add(chest);

  const torso = O(new THREE.CapsuleGeometry(0.168 * W, 0.30, 8, 18), topMat, `${id}_torso`, 0.018);
  torso.position.y = 0.24;
  torso.scale.set(1.08, 1, 0.76);
  chest.add(torso);

  // Ribbed bottom hem for hoodie / tshirt / jacket
  if (topStyle === 'hoodie' || topStyle === 'jacket' || topStyle === 'tshirt') {
    const hem = O(new THREE.CylinderGeometry(0.175 * W, 0.172 * W, 0.042, 18), topShadeMat, `${id}_hem`, 0.010);
    hem.scale.set(1.04, 1, 0.74);
    hem.position.y = 0.045;
    chest.add(hem);
  }

  // Outfit details (each distinct graphic feature has its own `inkGroup` for crisp Ligne Claire lines!)
  if (topStyle === 'hoodie') {
    const hood = O(new THREE.TorusGeometry(0.122, 0.052, 12, 22), topShadeMat, `${id}_hood`, 0.012);
    hood.position.set(0, 0.452, -0.025);
    hood.rotation.x = Math.PI / 2 + 0.24;
    chest.add(hood);

    // Clean comic hoodie drawstring cords + aglets
    const cordMat = toonMat(look.accent ?? 0xf8fafc, { steps: 1 });
    for (const sx of [-1, 1]) {
      const cord = O(new THREE.CapsuleGeometry(0.0055, 0.095, 4, 8), cordMat, `${id}_cord_${sx}`, 0.003);
      cord.position.set(sx * 0.042, 0.355, 0.132 * W);
      cord.rotation.z = sx * 0.05;
      chest.add(cord);
    }

    const pocketGeo = makeKangarooPocketGeometry(0.19 * W, 0.095, 0.018);
    const pocket = O(pocketGeo, topShadeMat, `${id}_pocket`, 0.006);
    pocket.position.set(0, 0.135, 0.124 * W);
    chest.add(pocket);
  } else if (topStyle === 'suit' || topStyle === 'uniform') {
    const collar = O(new THREE.TorusGeometry(0.078, 0.018, 10, 18), accentMat, `${id}_collar`, 0.005);
    collar.position.set(0, 0.468, 0.005);
    collar.rotation.x = Math.PI / 2 + 0.15;
    chest.add(collar);
    const shirt = O(new THREE.BoxGeometry(0.10, 0.20, 0.016), accentMat, `${id}_shirt`, 0.005);
    shirt.position.set(0, 0.37, 0.124 * W); shirt.rotation.x = -0.12; chest.add(shirt);
    const tie = O(new THREE.BoxGeometry(0.034, 0.18, 0.018), toonMat(look.tie ?? 0xb91c1c, { steps: 2 }), `${id}_tie`, 0.004);
    tie.position.set(0, 0.33, 0.134 * W); tie.rotation.x = -0.1; chest.add(tie);
  } else if (topStyle === 'jacket' || topStyle === 'labcoat') {
    // Tailored jacket collar + flush curved inner shirt panel (replaces blocky protruding rectangle!)
    const collar = O(new THREE.TorusGeometry(0.098, 0.028, 10, 20), topShadeMat, `${id}_jcollar`, 0.008);
    collar.position.set(0, 0.458, -0.012);
    collar.rotation.x = Math.PI / 2 + 0.18;
    chest.add(collar);

    const innerMat = toonMat(look.inner ?? 0xf8fafc, { steps: 2 });
    const innerGeo = new THREE.CylinderGeometry(0.171 * W, 0.171 * W, 0.36, 18, 1, true, -0.34, 0.68);
    const inner = O(innerGeo, innerMat, `${id}_inner`, 0.005);
    inner.scale.set(1.08, 1, 0.77);
    inner.position.set(0, 0.245, 0.004);
    chest.add(inner);

    // Sleek left/right tailored jacket lapels flanking the inner shirt
    for (const sx of [-1, 1]) {
      const lapel = O(new THREE.BoxGeometry(0.032, 0.34, 0.016), topShadeMat, `${id}_lapel_${sx}`, 0.004);
      lapel.position.set(sx * 0.068 * W, 0.25, 0.128 * W);
      lapel.rotation.y = sx * 0.24;
      chest.add(lapel);
    }
  } else if (topStyle === 'tshirt') {
    const crew = O(new THREE.TorusGeometry(0.082, 0.018, 10, 18), topShadeMat, `${id}_crew`, 0.005);
    crew.position.set(0, 0.464, 0.002);
    crew.rotation.x = Math.PI / 2 + 0.14;
    chest.add(crew);
  } else if (topStyle === 'armor') {
    for (const sx of [-1, 1]) {
      const pad = O(new THREE.SphereGeometry(0.1, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), accentMat, `${id}_pad_${sx}`, 0.012);
      pad.position.set(sx * 0.2 * W, 0.43, 0); pad.scale.set(1.2, 0.8, 1.1); chest.add(pad);
    }
    const plate = O(new THREE.BoxGeometry(0.26 * W, 0.24, 0.04), accentMat, `${id}_plate`, 0.01);
    plate.position.set(0, 0.3, 0.12 * W); chest.add(plate);
  }

  if (topStyle === 'dress' || topStyle === 'dress_long' || topStyle === 'robe' || topStyle === 'labcoat') {
    const len = longSkirt ? 0.82 : topStyle === 'labcoat' ? 0.55 : 0.42;
    const skirtMat = topStyle === 'labcoat' ? toonMat(0xf8fafc, { steps: 2 }) : topMat;
    const skirt = O(new THREE.CylinderGeometry(0.16 * W, (longSkirt ? 0.3 : 0.27) * W, len, 20, 1, true), skirtMat, `${id}_skirt`, 0.014);
    skirt.material.side = THREE.DoubleSide;
    skirt.position.y = -len / 2 + 0.06;
    hips.add(skirt);
    if (topStyle === 'labcoat') torso.material = skirtMat;
  }

  if (look.accessory === 'cape' || look.cape) {
    const cape = O(new THREE.PlaneGeometry(0.42 * W, 0.95), toonMat(look.capeColor ?? 0x991b1b, { side: THREE.DoubleSide, steps: 2 }), `${id}_cape`, 0);
    cape.position.set(0, 0.0, -0.13 * W); cape.rotation.x = 0.12; chest.add(cape);
  }
  if (look.accessory === 'backpack') {
    const bp = O(new THREE.BoxGeometry(0.26 * W, 0.3, 0.13), toonMat(look.bagColor ?? 0xf59e0b, { steps: 2 }), `${id}_bag`, 0.012);
    bp.position.set(0, 0.26, -0.17 * W); chest.add(bp);
  }
  if (look.accessory === 'scarf') {
    const sc = O(new THREE.TorusGeometry(0.085, 0.04, 10, 18), toonMat(look.scarfColor ?? 0xdc2626, { steps: 2 }), `${id}_scarf`, 0.01);
    sc.position.set(0, 0.47, 0.01); sc.rotation.x = Math.PI / 2; chest.add(sc);
  }

  // Neck & Head
  const neck = new THREE.Group();
  neck.position.y = 0.485;
  chest.add(neck);
  const neckMesh = O(new THREE.CylinderGeometry(0.050, 0.058, 0.105, 14), skinMat, `${id}_neck`, 0.01);
  neckMesh.position.y = 0.03;
  neck.add(neckMesh);

  const head = new THREE.Group();
  head.position.y = 0.078;
  neck.add(head);
  const hs = body.headScale;
  const headR = 0.196 * hs;
  const headMesh = O(new THREE.SphereGeometry(headR, 28, 22), skinMat, `${id}_head`, 0.018);
  headMesh.position.y = headR * 0.92;
  headMesh.scale.set(0.97, 1.01, 0.94);
  head.add(headMesh);

  // Clean rounded comic ears
  for (const sx of [-1, 1]) {
    const ear = O(new THREE.SphereGeometry(0.042 * hs, 14, 10), skinMat, `${id}_ear_${sx}`, 0.008);
    ear.position.set(sx * headR * 0.94, headR * 0.87, -0.005);
    ear.scale.set(0.52, 0.94, 0.76);
    head.add(ear);
  }

  // Ligne Claire Face Decal
  const faceCanvasCache = new Map();
  const faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.014, 28, 20, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.22, Math.PI * 0.58),
    faceMat
  );
  facePatch.rotation.y = Math.PI * 0.5;
  facePatch.position.y = headR * 0.92;
  facePatch.scale.set(0.97, 1.01, 0.94);
  facePatch.renderOrder = 2;
  facePatch.userData.noInk = true;
  head.add(facePatch);

  const skinCss = `#${new THREE.Color(skinHex).getHexString()}`;
  const faceLook = { ...look, skinCss, eyeColor: look.eyeColor != null ? `#${new THREE.Color(look.eyeColor).getHexString()}` : undefined };
  const getFaceTex = (st) => {
    const key = `${st.emotion}|${st.mouth}|${st.viseme || 'ah'}|${st.eyesClosed ? 1 : 0}|${st.lookX.toFixed(2)}|${st.lookY.toFixed(2)}`;
    let tex = faceCanvasCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 512;
      const fctx = c.getContext('2d');
      fctx.save();
      fctx.scale(2, 2);
      drawFace(fctx, 256, 256, faceLook, st);
      fctx.restore();
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
      faceCanvasCache.set(key, tex);
    }
    return tex;
  };

  if (look.accessory === 'glasses' || look.glasses) {
    const gm = toonMat(look.glassesColor ?? 0x16151d, { steps: 1 });
    for (const sx of [-1, 1]) {
      const rim = O(new THREE.TorusGeometry(0.044 * hs, 0.007, 8, 18), gm, `${id}_glasses`, 0.003);
      rim.position.set(sx * 0.056 * hs, headR * 0.98, headR * 0.92); head.add(rim);
    }
    const bridge = O(new THREE.BoxGeometry(0.03 * hs, 0.007, 0.007), gm, `${id}_glasses`, 0);
    bridge.position.set(0, headR * 1.0, headR * 0.94); head.add(bridge);
  }
  if (look.accessory === 'mask') {
    const mk = O(new THREE.SphereGeometry(headR * 1.03, 18, 12, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.55, Math.PI * 0.25), toonMat(look.maskColor ?? 0xe5e7eb, { steps: 2 }), `${id}_mask`, 0.008);
    mk.rotation.y = Math.PI * 0.5; mk.position.y = headR * 0.92; head.add(mk);
  }

  buildHair(head, look.hair || 'short', hairMat, headR, look, O, id);

  // Seamless Arms + Ribbed Cuffs + 5-Finger Comic Hands
  const sleeveShort = topStyle === 'tshirt' || topStyle === 'dress';
  const makeArm = (side) => {
    const sideKey = side < 0 ? 'L' : 'R';
    const armInk = `${id}_arm_${sideKey}`;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205 * W, 0.415, 0);
    chest.add(shoulder);

    const sCap = O(new THREE.SphereGeometry(0.058 * Math.sqrt(W), 14, 10), topMat, armInk, 0.012);
    shoulder.add(sCap);

    const upper = O(new THREE.CapsuleGeometry(0.054 * Math.sqrt(W), 0.19, 6, 14), topMat, armInk, 0.014);
    upper.position.y = -0.13;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.265;
    shoulder.add(elbow);

    const lowerInk = sleeveShort ? `${id}_forearm_${sideKey}` : armInk;
    if (!sleeveShort) {
      const eBridge = O(new THREE.SphereGeometry(0.050 * Math.sqrt(W), 12, 10), topMat, armInk, 0.012);
      elbow.add(eBridge);
    }
    const lower = O(new THREE.CapsuleGeometry(0.048 * Math.sqrt(W), 0.175, 6, 14), sleeveShort ? skinMat : topMat, lowerInk, 0.012);
    lower.position.y = -0.115;
    elbow.add(lower);

    if (!sleeveShort) {
      const cuff = O(new THREE.CylinderGeometry(0.048 * Math.sqrt(W), 0.044 * Math.sqrt(W), 0.036, 14), topShadeMat, `${id}_cuff_${sideKey}`, 0.008);
      cuff.position.y = -0.225;
      elbow.add(cuff);
    }

    const hand = new THREE.Group();
    hand.position.y = -0.265;
    elbow.add(hand);
    const mitten = createCleanMittenHand(skinMat, 0.96, side, `${id}_mitten_${sideKey}`);
    mitten.rotation.set(0, side * 0.2, 0);
    hand.add(mitten);
    const open = createSculptedHand3D(skinMat, 'open_reach', 1.08, `${id}_open_${sideKey}`);
    open.rotation.set(Math.PI, side > 0 ? -0.25 : 0.25, 0);
    open.position.y = -0.012;
    open.visible = false;
    hand.add(open);
    return { shoulder, elbow, hand, mitten, open };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Seamless Legs + Rolled Denim Cuffs + Two-Tone Comic Sneakers
  const hasRolledCuff = !longSkirt && topStyle !== 'dress' && topStyle !== 'armor' && topStyle !== 'suit';
  const makeLeg = (side) => {
    const sideKey = side < 0 ? 'L' : 'R';
    const legInk = `${id}_leg_${sideKey}`;
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.092 * W, -0.04, 0);
    hips.add(thigh);

    const upper = O(new THREE.CapsuleGeometry(0.068 * Math.sqrt(W), 0.27, 6, 14), bottomMat, legInk, 0.014);
    upper.position.y = -0.195;
    thigh.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.405;
    thigh.add(knee);

    const shinMat = topStyle === 'dress' ? skinMat : bottomMat;
    const shinInk = topStyle === 'dress' ? `${id}_shin_${sideKey}` : legInk;
    if (topStyle !== 'dress') {
      const kBridge = O(new THREE.SphereGeometry(0.060 * Math.sqrt(W), 12, 10), bottomMat, legInk, 0.012);
      knee.add(kBridge);
    }
    const shin = O(new THREE.CapsuleGeometry(0.056 * Math.sqrt(W), 0.27, 6, 14), shinMat, shinInk, 0.012);
    shin.position.y = -0.185;
    knee.add(shin);

    if (hasRolledCuff) {
      const rCuff = O(new THREE.CylinderGeometry(0.064 * Math.sqrt(W), 0.064 * Math.sqrt(W), 0.048, 16), jeanCuffMat, `${id}_legcuff_${sideKey}`, 0.008);
      rCuff.position.y = -0.325;
      knee.add(rCuff);
    }

    const foot = new THREE.Group();
    foot.position.y = -0.39;
    knee.add(foot);

    // Ligne Claire Two-Tone Sneaker (colored upper + white rubber toe cap + white flat sole)
    const shoeUpper = O(new THREE.BoxGeometry(0.106, 0.065, 0.165), shoeMat, `${id}_shoe_${sideKey}`, 0.010);
    shoeUpper.position.set(0, -0.012, 0.025);
    foot.add(shoeUpper);

    const toeCap = O(new THREE.SphereGeometry(0.054, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), whiteRubberMat, `${id}_toe_${sideKey}`, 0.008);
    toeCap.scale.set(1.0, 0.68, 1.15);
    toeCap.position.set(0, -0.036, 0.095);
    foot.add(toeCap);

    const sole = O(new THREE.BoxGeometry(0.114, 0.024, 0.215), whiteRubberMat, `${id}_sole_${sideKey}`, 0.008);
    sole.position.set(0, -0.048, 0.042);
    foot.add(sole);

    if (longSkirt) {
      upper.visible = false;
      shin.visible = false;
    }
    return { thigh, knee, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Held props
  const props = {};
  const propHost = armR.hand;
  const mkProp = (name) => {
    if (props[name]) return props[name];
    const g = new THREE.Group();
    const pInk = `${id}_prop_${name}`;
    if (name === 'phone' || name === 'phone_ear') {
      const ph = O(new THREE.BoxGeometry(0.075, 0.15, 0.012), toonMat(0x1e293b, { steps: 2 }), pInk, 0.006);
      g.add(ph);
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.062, 0.13), new THREE.MeshBasicMaterial({ color: 0x93c5fd, toneMapped: false }));
      scr.position.z = 0.007; scr.userData.inkGroup = `${pInk}_scr`; g.add(scr);
      g.position.set(0, -0.06, 0.04);
      g.rotation.set(Math.PI / 2 + 0.3, 0, 0);
    } else if (name === 'flashlight') {
      const bodyM = O(new THREE.CylinderGeometry(0.022, 0.022, 0.2, 12), toonMat(0x27272a, { steps: 2 }), pInk, 0.006);
      bodyM.rotation.x = Math.PI / 2; g.add(bodyM);
      const headL = O(new THREE.CylinderGeometry(0.036, 0.024, 0.055, 14), toonMat(0x3f3f46, { steps: 2 }), `${pInk}_head`, 0.006);
      headL.rotation.x = Math.PI / 2; headL.position.z = 0.12; g.add(headL);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.031, 14), new THREE.MeshBasicMaterial({ color: 0xfef08a, toneMapped: false }));
      lens.position.z = 0.149; lens.userData.inkGroup = `${pInk}_lens`; g.add(lens);
      const spot = new THREE.SpotLight(0xfff2c6, 6, 12, 0.42, 0.5, 1.4);
      spot.position.z = 0.15;
      const tgt = new THREE.Object3D(); tgt.position.z = 3; g.add(tgt);
      spot.target = tgt;
      g.add(spot);
      g.position.set(0, -0.05, 0.02);
      g.rotation.set(-Math.PI / 2, 0, 0);
    } else if (name === 'sword') {
      const blade = O(new THREE.BoxGeometry(0.04, 0.85, 0.012), toonMat(0xe5e7eb, { steps: 2 }), pInk, 0.006);
      blade.position.y = 0.5; g.add(blade);
      const guard = O(new THREE.BoxGeometry(0.2, 0.03, 0.04), toonMat(0xfacc15, { steps: 2 }), `${pInk}_guard`, 0.006);
      guard.position.y = 0.06; g.add(guard);
      g.rotation.set(Math.PI / 2 + 0.2, 0, 0); g.position.y = -0.04;
    } else if (name === 'cup') {
      const cup = O(new THREE.CylinderGeometry(0.04, 0.032, 0.1, 14), toonMat(0xf8fafc, { steps: 2 }), pInk, 0.006);
      g.add(cup); g.position.set(0, -0.06, 0.05);
    } else if (name === 'book') {
      const bk = O(new THREE.BoxGeometry(0.16, 0.22, 0.03), toonMat(0x9a3412, { steps: 2 }), pInk, 0.006);
      g.add(bk); g.position.set(0, -0.08, 0.05); g.rotation.x = 1.2;
    } else if (name === 'candle') {
      const c = O(new THREE.CylinderGeometry(0.02, 0.02, 0.12, 12), toonMat(0xfef3c7, { steps: 2 }), pInk, 0.005);
      g.add(c);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.045, 10), new THREE.MeshBasicMaterial({ color: 0xf97316, toneMapped: false }));
      fl.position.y = 0.08; fl.userData.inkGroup = `${pInk}_flame`; g.add(fl);
      const pl = new THREE.PointLight(0xffa64d, 0.8, 3, 1.5); pl.position.y = 0.1; g.add(pl);
      g.position.set(0, -0.02, 0.04); g.rotation.x = Math.PI;
    } else if (name === 'umbrella') {
      const pole = O(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 8), toonMat(0x27272a, { steps: 2 }), pInk, 0.004);
      pole.position.y = 0.45; g.add(pole);
      const top = O(new THREE.ConeGeometry(0.55, 0.24, 14, 1, true), toonMat(look.umbrellaColor ?? 0x2563eb, { side: THREE.DoubleSide, steps: 2 }), `${pInk}_canopy`, 0);
      top.position.y = 0.92; g.add(top);
      g.rotation.x = Math.PI; g.position.y = -0.02;
    } else if (name === 'bag') {
      const bg = O(new THREE.BoxGeometry(0.25, 0.2, 0.1), toonMat(0x9a5b32, { steps: 2 }), pInk, 0.008);
      bg.position.y = -0.14; g.add(bg);
    }
    g.visible = false;
    propHost.add(g);
    props[name] = g;
    return g;
  };

  // Crisp Ligne Claire comic ground contact shadow oval (offset slightly like illustrated shadow!)
  const blob = createContactShadow(0.30 * W, 0.22 * W, 0.30);
  blob.position.set(-0.06, 0.012, -0.02);
  root.add(blob);

  root.traverse((o) => {
    if (o.isMesh && o !== blob && o !== facePatch && !o.userData?.isInvertedHull) {
      o.castShadow = false; // Crisp contact shadow handles grounding cleanly without dirty floor streaks!
      o.receiveShadow = false;
    }
  });

  const state = { faceTex: null };

  function apply(st) {
    const t = st.t ?? 0;
    // Fluid 24fps organic animation with soft eased gesture anticipation/overshoot!
    const g1 = GESTURES[st.gesture] || GESTURES.idle;
    const g0 = GESTURES[st.gesturePrev] || g1;
    const rawGb = clamp01(st.gestureBlend ?? 1);
    const gb = rawGb >= 0.999 ? 1 : (rawGb <= 0.001 ? 0 : lerp(rawGb * rawGb * (3 - 2 * rawGb), easeOutBack(rawGb), 0.35));
    const mouthLv = Math.max(0, Math.min(3, Math.round(st.mouth || 0)));
    // Subtle speech-synced body energy: talking characters punctuate words naturally!
    const talkAmp = mouthLv > 0 ? (0.35 + mouthLv * 0.22) : 0;
    const talkPulse = talkAmp * Math.sin(t * 7.8 + seed);

    const pickArm = (k) => {
      const a = evalArm(g0[k], t);
      const b = evalArm(g1[k], t);
      return { fwd: lerp(a.fwd, b.fwd, gb), out: lerp(a.out, b.out, gb), twist: lerp(a.twist, b.twist, gb), elbow: lerp(a.elbow, b.elbow, gb) };
    };
    const aL = pickArm('L');
    const aR = pickArm('R');
    const blendField = (f, sub, def = 0) => lerp(g0[f]?.[sub] ?? def, g1[f]?.[sub] ?? def, clamp01(gb));

    const w = st.walk || { amount: 0, phase: 0 };
    const amt = clamp01(w.amount || 0);
    const run = w.style === 'run';
    const sneak = w.style === 'sneak';
    const stride = run ? 0.9 : sneak ? 0.35 : 0.56;
    const ph = w.phase || 0;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    const breathe = Math.sin(t * 2 * Math.PI * 0.30 + seed);
    const sway = fbm1(t * 0.38, seed) * (1 - amt);

    hips.rotation.x = 0;
    let hipY = 0.88 - (sneak ? 0.12 * amt : 0) - (body.hunch || 0) * 0.2;
    hipY += amt * (run ? 0.055 : 0.03) * Math.abs(c) - amt * 0.012;
    let bounce = 0;
    if ((g1.bounce || 0) > 0) bounce = Math.abs(Math.sin(t * 8)) * 0.05 * clamp01(gb);
    hips.position.y = hipY + bounce;
    hips.position.x = sway * 0.014 + (g1.sway ? Math.sin(t * 6) * 0.05 * clamp01(gb) : 0);
    hips.rotation.y = s * 0.12 * amt;
    hips.rotation.z = sway * 0.022 + s * 0.03 * amt;

    spine.rotation.x = (run ? 0.22 : sneak ? 0.32 : 0.03) * amt + blendField('spine', 'lean') + (body.hunch || 0) + (st.lean || 0) + talkPulse * 0.028;
    spine.rotation.y = -s * 0.16 * amt + talkAmp * Math.sin(t * 3.1 + seed) * 0.035;
    spine.rotation.z = -sway * 0.022 + talkAmp * Math.cos(t * 4.2 + seed) * 0.022;
    chest.scale.set(1 + breathe * 0.006, 1 + breathe * 0.012, 1 + breathe * 0.009);
    const shoulderLift = lerp(g0.shoulders || 0, g1.shoulders || 0, clamp01(gb));
    armL.shoulder.position.y = 0.415 + shoulderLift + breathe * 0.0035 + Math.abs(talkPulse) * 0.005;
    armR.shoulder.position.y = 0.415 + shoulderLift + breathe * 0.0035 + Math.abs(talkPulse) * 0.005;

    const idleWeight = st.gesture === 'idle' || !st.gesture ? 1 : 0.25;
    const swingL = -s * (run ? 0.9 : sneak ? 0.2 : 0.45) * amt * idleWeight;
    const swingR = s * (run ? 0.9 : sneak ? 0.2 : 0.45) * amt * idleWeight;
    const elbowRun = run ? 1.25 * amt * idleWeight : 0.15 * amt * idleWeight;
    const breathArm = breathe * 0.016;
    const talkArmL = talkAmp * Math.sin(t * 5.2 + seed) * 0.06;
    const talkArmR = talkAmp * Math.cos(t * 4.7 + seed) * 0.07;
    const setArm = (arm, a, side, swing, talkAdd) => {
      arm.shoulder.rotation.set(-(a.fwd + swing + breathArm + talkAdd), side * a.twist, side * (a.out + Math.abs(breathArm) + Math.abs(talkAdd) * 0.35));
      arm.elbow.rotation.set(-(a.elbow + elbowRun + Math.abs(talkAdd) * 0.7), 0, 0);
    };
    setArm(armL, aL, -1, swingL, talkArmL);
    setArm(armR, aR, 1, swingR, talkArmR);
    const openL = (gb > 0.5 ? g1.openL : g0.openL) || false;
    const openR = (gb > 0.5 ? g1.openR : g0.openR) || false;
    armL.open.visible = openL; armL.mitten.visible = !openL;
    armR.open.visible = openR; armR.mitten.visible = !openR;

    const pose = st.pose || 'stand';
    if (pose === 'sit') {
      hips.position.y = 0.48;
      for (const leg of [legL, legR]) {
        leg.thigh.rotation.set(-1.5, 0, 0);
        leg.knee.rotation.set(1.5, 0, 0);
        leg.foot.rotation.set(0, 0, 0);
      }
      spine.rotation.x = -0.05 + blendField('spine', 'lean') + (st.lean || 0) + talkPulse * 0.025;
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
      if (amt < 0.05) {
        legL.thigh.rotation.z = -0.03 + sway * 0.025;
        legR.thigh.rotation.z = 0.03 + sway * 0.025;
      }
    }

    const anim = st.anim;
    const au = clamp01(st.animU ?? 0);
    // Speech-driven micro head nods & tilted emphasis make dialogue feel alive!
    let headAddPitch = talkPulse * 0.055;
    let headAddYaw = talkAmp * Math.sin(t * 3.8 + seed * 1.3) * 0.04;
    let headAddRoll = talkAmp * Math.sin(t * 2.9 + seed) * 0.035;
    root.userData.yOffset = 0;
    if (anim === 'nod') headAddPitch += Math.sin(au * Math.PI * 6) * 0.22 * (1 - au);
    else if (anim === 'shake_head') headAddYaw += Math.sin(au * Math.PI * 8) * 0.35 * (1 - au * 0.6);
    else if (anim === 'laugh') { hips.position.y += Math.abs(Math.sin(t * 14)) * 0.025; spine.rotation.x -= 0.12; headAddPitch -= 0.2; }
    else if (anim === 'jump') { const j = Math.sin(clamp01(au * 1.6) * Math.PI); root.userData.yOffset = j * 0.45; legL.knee.rotation.x += j * 0.6; legR.knee.rotation.x += j * 0.6; }
    else if (anim === 'bow') { spine.rotation.x += Math.sin(clamp01(au) * Math.PI) * 0.75; }
    else if (anim === 'collapse') { const f = clamp01(au * 1.4); hips.position.y = lerp(hips.position.y, 0.2, f); spine.rotation.x += f * 0.9; legL.knee.rotation.x += f * 1.6; legR.knee.rotation.x += f * 1.7; legL.thigh.rotation.x -= f * 1.4; legR.thigh.rotation.x -= f * 1.3; }
    else if (anim === 'float') { root.userData.yOffset = 0.25 + Math.sin(t * 1.6) * 0.08; legL.knee.rotation.x = 0.4; legR.knee.rotation.x = 0.3; }
    else if (anim === 'creep') { spine.rotation.x += 0.25; headAddPitch -= 0.3; headAddRoll += Math.sin(t * 1.3) * 0.15; }
    if (g1.shiver || anim === 'shiver') {
      const shv = Math.sin(t * 47) * 0.012;
      chest.position.x = shv;
      headAddRoll += shv * 2;
    } else chest.position.x = 0;

    const yaw = (st.headYaw || 0) + headAddYaw;
    const pitch = (st.headPitch || 0) + headAddPitch + blendField('head', 'pitch');
    const roll = headAddRoll + blendField('head', 'roll') + fbm1(t * 0.5, seed + 3) * 0.04 * (1 - amt);
    neck.rotation.set(pitch * 0.35, yaw * 0.35, roll * 0.4);
    head.rotation.set(pitch * 0.65 + amt * (run ? -0.18 : -0.03), yaw * 0.65 + fbm1(t * 0.4, seed + 5) * 0.05, roll * 0.6);

    for (const p of Object.values(props)) p.visible = false;
    const propName = st.hold || (gb > 0.5 ? g1.prop : g0.prop);
    if (propName) mkProp(propName).visible = true;

    if (st.skinHex != null) skinMat.color.setHex(st.skinHex); else skinMat.color.setHex(skinHex);

    const tex = getFaceTex({
      emotion: st.emotion || 'neutral',
      mouth: mouthLv,
      viseme: st.viseme || 'ah',
      eyesClosed: Boolean(st.blink),
      lookX: Math.round((st.lookX || 0) * 4) / 4,
      lookY: Math.round((st.lookY || 0) * 4) / 4,
    });
    if (state.faceTex !== tex) { faceMat.map = tex; faceMat.needsUpdate = true; state.faceTex = tex; }
  }

  function isBlinking(t) {
    const period = 3.6;
    const k = Math.floor(t / period);
    for (const kk of [k - 1, k]) {
      const at = kk * period + hash11(kk + seed) * (period - 0.4);
      if (t >= at && t < at + 0.12) return true;
      if (hash11(kk * 3.3 + seed) > 0.72 && t >= at + 0.28 && t < at + 0.38) return true;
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

/* ─────────────────── STUDIO LIGNE CLAIRE HAIR ─────────────────── */

function buildHair(head, style, hairMat, R, look, O, id) {
  const cy = R * 0.92;
  const hairInk = `${id}_hair`;

  const cap = (phiLen = Math.PI * 0.54, scale = 1.07, tilt = -0.34, y = 0.034) => {
    const m = O(new THREE.SphereGeometry(R * scale, 26, 18, 0, Math.PI * 2, 0, phiLen), hairMat, hairInk, 0.016);
    m.position.set(0, cy + y, -0.022);
    m.rotation.x = tilt;
    head.add(m);
    return m;
  };

  // Sculpted natural comic crown & side volume hugging the skull cleanly (no bumpy floating mushroom gaps!)
  const addFluffyCrown = (spread = 0.94) => {
    const puffs = [
      [0, R * 0.62, -0.01, 0.62],
      [-R * 0.56 * spread, R * 0.42, -0.02, 0.53],
      [ R * 0.56 * spread, R * 0.42, -0.02, 0.53],
      [-R * 0.72 * spread, R * 0.14, -0.08, 0.45],
      [ R * 0.72 * spread, R * 0.14, -0.08, 0.45],
      [0, R * 0.34, -R * 0.56, 0.62],
    ];
    for (const [px, py, pz, pr] of puffs) {
      const p = O(new THREE.SphereGeometry(R * pr, 16, 12), hairMat, hairInk, 0.014);
      p.position.set(px, cy + py, pz);
      head.add(p);
    }
  };

  // Smooth feathered Ligne Claire bangs sitting cleanly ABOVE expressive eyebrows
  const bangs = (n = 5, len = 0.048, spread = 0.78) => {
    for (let i = 0; i < n; i++) {
      const a = (i / Math.max(1, n - 1) - 0.5) * spread;
      const b = O(new THREE.CapsuleGeometry(R * 0.20, len, 6, 12), hairMat, hairInk, 0.008);
      b.scale.set(1.22, 0.88, 0.60);
      b.position.set(Math.sin(a) * R * 0.74, cy + R * 0.67, Math.cos(a) * R * 0.71);
      b.rotation.set(0.28, 0, -a * 0.48);
      head.add(b);
    }
  };

  const hatColor = look.hatColor;
  switch (style) {
    case 'bald':
      break;
    case 'buzz':
      cap(Math.PI * 0.52, 1.03, -0.2, 0.008);
      break;
    case 'short':
      cap();
      addFluffyCrown(0.92);
      bangs(5, 0.058, 0.74);
      break;
    case 'spiky': {
      cap(Math.PI * 0.55, 1.06, -0.2);
      addFluffyCrown(1.0);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const sp = O(new THREE.CapsuleGeometry(R * 0.22, 0.08, 6, 10), hairMat, hairInk, 0.010);
        sp.position.set(Math.sin(a) * R * 0.58, cy + R * 0.74, Math.cos(a) * R * 0.48 - 0.02);
        sp.rotation.set(Math.cos(a) * 0.55, 0, -Math.sin(a) * 0.55);
        head.add(sp);
      }
      bangs(5, 0.068, 0.78);
      break;
    }
    case 'curly': {
      for (let i = 0; i < 14; i++) {
        const a = (i / 14) * Math.PI * 2;
        const ring = i % 2 ? 0.78 : 0.94;
        const s = O(new THREE.SphereGeometry(R * 0.38, 12, 10), hairMat, hairInk, 0.012);
        s.position.set(Math.sin(a) * R * ring, cy + R * (0.46 + (i % 3) * 0.14), Math.cos(a) * R * ring * 0.86 - 0.04);
        head.add(s);
      }
      const top = O(new THREE.SphereGeometry(R * 0.64, 14, 12), hairMat, hairInk, 0.014);
      top.position.set(0, cy + R * 0.74, -0.03); head.add(top);
      break;
    }
    case 'long':
    case 'ponytail':
    case 'twintails':
    case 'bun':
    case 'bob': {
      cap(Math.PI * 0.58, 1.07, -0.22, 0.036);
      addFluffyCrown(0.95);
      bangs(5, 0.052, 0.82);
      if (style === 'long' || style === 'bob') {
        const len = style === 'long' ? 0.48 : 0.22;
        const back = O(new THREE.CapsuleGeometry(R * 0.88, len, 8, 16), hairMat, hairInk, 0.016);
        back.scale.set(1.04, 1, 0.56);
        back.position.set(0, cy - len * 0.44, -R * 0.38);
        head.add(back);
        for (const sx of [-1, 1]) {
          // Unified hairInk on side locks -> smooth continuous Ligne Claire bob/long hair silhouette!
          const lock = O(new THREE.CapsuleGeometry(R * 0.31, len * 0.84, 6, 12), hairMat, hairInk, 0.012);
          lock.position.set(sx * R * 0.84, cy - len * 0.32, -0.01);
          head.add(lock);
        }
      }
      if (style === 'ponytail') {
        const tie = O(new THREE.SphereGeometry(R * 0.24, 10, 8), toonMat(look.ribbon ?? 0xf43f5e, { steps: 2 }), `${id}_tie`, 0.01);
        tie.position.set(0, cy + R * 0.42, -R * 1.0); head.add(tie);
        const tail = O(new THREE.CapsuleGeometry(R * 0.25, 0.32, 6, 12), hairMat, `${id}_ponytail`, 0.014);
        tail.position.set(0, cy - R * 0.25, -R * 1.18); tail.rotation.x = 0.25; head.add(tail);
      }
      if (style === 'twintails') {
        for (const sx of [-1, 1]) {
          const tail = O(new THREE.CapsuleGeometry(R * 0.26, 0.38, 6, 12), hairMat, `${id}_twin_${sx}`, 0.014);
          tail.position.set(sx * R * 1.15, cy - R * 0.3, -R * 0.3); tail.rotation.z = sx * 0.25; head.add(tail);
          const tie = O(new THREE.SphereGeometry(R * 0.16, 10, 8), toonMat(look.ribbon ?? 0xf43f5e, { steps: 2 }), `${id}_rib_${sx}`, 0.008);
          tie.position.set(sx * R * 1.05, cy + R * 0.25, -R * 0.3); head.add(tie);
        }
      }
      if (style === 'bun') {
        const bun = O(new THREE.SphereGeometry(R * 0.44, 14, 12), hairMat, `${id}_bun`, 0.014);
        bun.position.set(0, cy + R * 1.02, -R * 0.45); head.add(bun);
      }
      break;
    }
    case 'hood': {
      const hood = O(new THREE.SphereGeometry(R * 1.24, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), toonMat(look.hoodColor ?? look.top ?? 0x334155, { steps: 2 }), `${id}_hoodcap`, 0.018);
      hood.position.set(0, cy + 0.01, -0.05); hood.rotation.x = -0.55; head.add(hood);
      bangs(4, 0.065, 0.6);
      break;
    }
    case 'cap': {
      cap(Math.PI * 0.5, 1.04, -0.2, -0.01);
      const cm = toonMat(hatColor ?? 0xdc2626, { steps: 2 });
      const crown = O(new THREE.SphereGeometry(R * 1.08, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.45), cm, `${id}_capcrown`, 0.016);
      crown.position.set(0, cy + 0.03, 0); head.add(crown);
      const brim = O(new THREE.CylinderGeometry(R * 0.65, R * 0.65, 0.022, 18, 1, false, -Math.PI / 2, Math.PI), cm, `${id}_capbrim`, 0.01);
      brim.position.set(0, cy + R * 0.42, R * 0.78); brim.rotation.x = 0.12; head.add(brim);
      break;
    }
    case 'beanie': {
      const bm = toonMat(hatColor ?? 0x7c3aed, { steps: 2 });
      const bean = O(new THREE.SphereGeometry(R * 1.1, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), bm, `${id}_beanie`, 0.016);
      bean.position.set(0, cy + 0.02, -0.01); head.add(bean);
      const fold = O(new THREE.CylinderGeometry(R * 1.06, R * 1.12, 0.075, 18), bm, `${id}_beanfold`, 0.012);
      fold.position.set(0, cy + R * 0.32, 0); head.add(fold);
      const pom = O(new THREE.SphereGeometry(R * 0.22, 12, 10), toonMat(0xf8fafc, { steps: 1 }), `${id}_beanpom`, 0.01);
      pom.position.set(0, cy + R * 1.18, 0); head.add(pom);
      break;
    }
    case 'witch_hat': {
      cap(Math.PI * 0.6, 1.06, -0.18); bangs(5, 0.07, 0.85);
      const hm = toonMat(hatColor ?? 0x312e81, { steps: 2 });
      const brim = O(new THREE.CylinderGeometry(R * 1.9, R * 1.9, 0.028, 24), hm, `${id}_witchbrim`, 0.012);
      brim.position.y = cy + R * 0.62; head.add(brim);
      const cone = O(new THREE.ConeGeometry(R * 0.95, R * 2.5, 20), hm, `${id}_witchcone`, 0.016);
      cone.position.set(0, cy + R * 1.85, -0.04); cone.rotation.x = -0.18; head.add(cone);
      break;
    }
    case 'crown': {
      cap(); addFluffyCrown(0.95); bangs(4, 0.065, 0.72);
      const crown = O(new THREE.CylinderGeometry(R * 0.7, R * 0.75, 0.12, 10, 1, true), toonMat(0xfacc15, { side: THREE.DoubleSide, steps: 2 }), `${id}_crown`, 0.01);
      crown.position.y = cy + R * 1.12; head.add(crown);
      break;
    }
    case 'helmet': {
      const hm = toonMat(hatColor ?? 0xe5e7eb, { steps: 2 });
      const shell = O(new THREE.SphereGeometry(R * 1.2, 22, 16), hm, `${id}_helmet`, 0.018);
      shell.position.y = cy; head.add(shell);
      const visor = new THREE.Mesh(new THREE.SphereGeometry(R * 1.22, 20, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.35), new THREE.MeshToonMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 }));
      visor.rotation.y = Math.PI / 2; visor.position.y = cy; visor.userData.noInk = true; head.add(visor);
      break;
    }
    case 'yellow_hat': {
      const hm = toonMat(0xfacc15, { steps: 2 });
      const brim = O(new THREE.CylinderGeometry(R * 1.5, R * 1.58, 0.035, 22), hm, `${id}_yhat_brim`, 0.016);
      brim.position.y = cy + R * 0.7; head.add(brim);
      const crown = O(new THREE.SphereGeometry(R * 1.05, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hm, `${id}_yhat_crown`, 0.018);
      crown.position.y = cy + R * 0.66; head.add(crown);
      break;
    }
    case 'guard_cap': {
      const navy = toonMat(hatColor ?? 0x1e293b, { steps: 2 });
      const crown = O(new THREE.CylinderGeometry(R * 1.25, R * 1.05, 0.14, 18), navy, `${id}_gcap`, 0.016);
      crown.position.set(0, cy + R * 0.95, -0.01); head.add(crown);
      const visor = O(new THREE.BoxGeometry(R * 1.7, 0.03, R * 1.1), toonMat(0x0f172a, { steps: 2 }), `${id}_gvisor`, 0.012);
      visor.position.set(0, cy + R * 0.62, R * 0.8); visor.rotation.x = 0.22; head.add(visor);
      break;
    }
    case 'veil': {
      cap(Math.PI * 0.62, 1.08, -0.12);
      const front = O(new THREE.CapsuleGeometry(R * 0.82, 0.55, 8, 14), hairMat, hairInk, 0.016);
      front.scale.set(1, 1, 0.35); front.position.set(0, cy - 0.12, R * 0.62); head.add(front);
      const back = O(new THREE.CapsuleGeometry(R * 0.9, 0.75, 8, 14), hairMat, hairInk, 0.016);
      back.scale.set(1, 1, 0.5); back.position.set(0, cy - 0.25, -R * 0.45); head.add(back);
      break;
    }
    default:
      cap();
      addFluffyCrown(0.95);
      bangs(4, 0.065, 0.68);
  }
}
