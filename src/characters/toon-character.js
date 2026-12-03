import * as THREE from 'three';
import { createContactShadow, outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { clamp01, easeOutBack, lerp } from '../utils/math.js';
import { fbm1, hash11, seedFromString } from '../core/noise.js';
import { createStudioHandRig } from './character-hands.js';
import { buildStudioHair } from './character-hair.js';
import {
  buildOutfitDetails,
  buildStudioAccessories,
  buildStudioFootwear,
  buildStudioTorso,
} from './character-wardrobe.js';

/**
 * STUDIO LIGNE CLAIRE ARTICULATED CHARACTER KIT v2 (Non-Stickman Stylized Webtoon / 3D Rig)
 *
 *  - Stylized ~3.8-head proportions: plump wide-oval head, solid rounded-trapezoid torso,
 *    thick clean sleeves, wide straight-cut trousers, chunky rounded sneakers/dress shoes
 *  - 1024x1024 HD crisp Ligne Claire face expressions: signature half-lidded cool eyes,
 *    happy `^ ^` arcs, angry V-brows, worried sweatdrop + `~~~` wavy mouth, `O` surprise,
 *    open D-mouth with teeth & pink tongue, and full 4-level viseme lip-sync
 *  - Sculpted 3D turnaround-accurate hair (male tousled short, female long wavy, side_part,
 *    bob, wolf_cut, ponytail, etc.) with unified `inkGroup` silhouettes
 *  - 5-pose stylized hand rig (`relaxed`, `open`, `point`, `fist`, `thumbs_up`)
 *  - Modular story wardrobe (`crewneck`, `blouse`/`square_neck`, `tshirt`, `suit`/`blazer`,
 *    `shirt`/`office`, `hoodie`, `jacket`/`bomber`, `uniform`, `coat`/`labcoat`, `dress`, `sport`)
 *  - 100% spatial-audit compatible: total standing height ~1.72m, `pose: 'sit'` `hips.y = 0.48m`
 */

export const CHAR_INK = 0x16151d;

const BODY = {
  adult: { scale: 1.0, width: 1.0, headScale: 1.00 },
  teen: { scale: 0.95, width: 0.95, headScale: 1.04 },
  kid: { scale: 0.76, width: 0.96, headScale: 1.18 },
  tall: { scale: 1.07, width: 1.0, headScale: 0.96 },
  chubby: { scale: 0.98, width: 1.22, headScale: 1.02 },
  elder: { scale: 0.95, width: 1.0, headScale: 1.00, hunch: 0.10 },
};

const EMOTIONS = [
  'neutral', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'surprised',
  'smirk', 'love', 'sleepy', 'worried', 'determined', 'disgusted', 'creepy',
  'blank', 'possessed', 'annoyed', 'awkward', 'nervous', 'deadpan', 'bored',
];
export const EMOTION_NAMES = EMOTIONS;

/* ─────────────────── READY-TO-USE STUDIO CHARACTER PRESETS ─────────────────── */

export const CHARACTER_PRESETS = {
  male_casual: {
    gender: 'male',
    body: 'adult',
    hair: 'short',
    hairColor: 0x3b2a22,
    skin: 0xfad2ad,
    outfit: 'crewneck',
    top: 0x1e3f78,
    emblem: 'flag',
    emblemColor: 0xdc2626,
    bottom: 0x262934,
    shoes: 0x1f2430,
    shoeStyle: 'sneakers',
    accent: 0xf8fafc,
  },
  female_casual: {
    gender: 'female',
    body: 'adult',
    hair: 'long',
    hairColor: 0x3a261e,
    skin: 0xfad2ad,
    outfit: 'blouse',
    top: 0xd94b43,
    bottom: 0x242730,
    shoes: 0xf1f5f9,
    shoeStyle: 'sneakers',
    accent: 0xf8fafc,
    accessories: ['hairpins', 'earrings', 'necklace'],
  },
  male_suit: {
    gender: 'male',
    body: 'adult',
    hair: 'side_part',
    hairColor: 0x261d19,
    skin: 0xf6cba2,
    outfit: 'suit',
    top: 0x1e293b,
    inner: 0xf8fafc,
    tie: 0xb91c1c,
    bottom: 0x1e293b,
    shoes: 0x18181b,
    shoeStyle: 'dress',
    accent: 0xf8fafc,
  },
  female_office: {
    gender: 'female',
    body: 'adult',
    hair: 'bob',
    hairColor: 0x2f2019,
    skin: 0xf8cfa7,
    outfit: 'blazer',
    top: 0x334155,
    inner: 0xf8fafc,
    tie: false,
    bottom: 0x1e293b,
    shoes: 0x18181b,
    shoeStyle: 'dress',
    accessories: ['earrings', 'necklace'],
  },
  casual_tee: {
    gender: 'male',
    body: 'teen',
    hair: 'short',
    hairColor: 0x2c201a,
    skin: 0xf6c99e,
    outfit: 'tshirt',
    top: 0xe2e8f0,
    emblem: 'stripe',
    emblemColor: 0x2563eb,
    bottom: 0x334155,
    shoes: 0x1f2937,
    shoeStyle: 'sneakers',
  },
  street_hoodie: {
    gender: 'male',
    body: 'teen',
    hair: 'wolf_cut',
    hairColor: 0x241b17,
    skin: 0xf6c99e,
    outfit: 'hoodie',
    top: 0xea580c,
    bottom: 0x262934,
    shoes: 0x1e293b,
    shoeStyle: 'sneakers',
    accent: 0xf8fafc,
  },
};

export function createPresetCharacterDef(presetName = 'male_casual', overrides = {}) {
  const baseLook = CHARACTER_PRESETS[presetName] || CHARACTER_PRESETS.male_casual;
  return {
    id: overrides.id || presetName,
    name: overrides.name || presetName.toUpperCase(),
    ...overrides,
    look: {
      ...baseLook,
      ...(overrides.look || {}),
    },
  };
}

/* ─────────────────── STUDIO LIGNE CLAIRE HD FACE RENDERER ─────────────────── */

function drawFace(ctx, W, H, look, st) {
  const { emotion, mouth, viseme = 'ah', eyesClosed, lookX, lookY } = st;
  ctx.clearRect(0, 0, W, H);
  const ink = '#16151d';
  const irisCol = look.eyeColor || '#261a14';
  const cx = W * 0.5;
  // Wide expressive eye spacing matching the Studio Webtoon reference sheet
  const ex = W * 0.168;
  const ey = H * 0.485;
  const lx = cx - ex;
  const rx = cx + ex;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Subtle rosy comic blush for warm / embarrassed emotions
  const blush = emotion === 'love' || emotion === 'happy' || emotion === 'laugh' || emotion === 'awkward' || look.blush;
  if (blush) {
    ctx.fillStyle = emotion === 'love'
      ? 'rgba(244,114,182,0.44)'
      : 'rgba(242,138,122,0.24)';
    for (const x of [lx - 10, rx + 10]) {
      ctx.beginPath();
      ctx.ellipse(x, H * 0.585, 13, 6.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Signature comic sweatdrop on temple for worried / nervous / awkward / scared
  if (emotion === 'scared' || emotion === 'worried' || emotion === 'nervous' || emotion === 'awkward') {
    const sx = rx + 30;
    const sy = H * 0.415;
    ctx.fillStyle = '#bae6fd';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 11);
    ctx.quadraticCurveTo(sx + 9.5, sy + 4, sx, sy + 12);
    ctx.quadraticCurveTo(sx - 9.5, sy + 4, sx, sy - 11);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx - 2.2, sy + 2.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Expressive clean brows (subtle speech-synced lift!)
  const speechLift = mouth > 0 ? -mouth * 1.4 : 0;
  const drawBrow = (x, side, tilt, yOff = 0, arch = 3.5, len = 28, lw = 5.4) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = lw;
    const y = H * 0.365 + yOff + speechLift;
    ctx.beginPath();
    ctx.moveTo(x - len * 0.5, y - tilt * side * 6.5);
    ctx.quadraticCurveTo(x, y - arch, x + len * 0.5, y + tilt * side * 6.5);
    ctx.stroke();
  };

  // [tilt, yOff, arch, len, lw]
  const browSpec = {
    neutral:    [ 0.00,  2, 2.2, 26, 4.8],
    deadpan:    [ 0.00,  5, 1.0, 28, 5.2],
    bored:      [ 0.00,  5, 1.0, 28, 5.2],
    annoyed:    [ 0.35,  6, 1.0, 28, 5.8],
    happy:      [-0.18, -4, 6.5, 26, 4.8],
    laugh:      [-0.22, -6, 7.5, 26, 4.8],
    sad:        [-0.85,  0, 1.8, 25, 4.8],
    cry:        [-1.05, -2, 1.8, 25, 4.8],
    angry:      [ 1.25, 10, 0.5, 31, 6.6],
    determined: [ 0.95,  7, 1.0, 29, 6.0],
    scared:     [-1.05, -8, 3.0, 26, 4.8],
    surprised:  [-0.12, -10, 8.0, 26, 4.8],
    smirk:      [ 0.28,  0, 3.8, 26, 5.0],
    love:       [-0.25, -4, 6.5, 26, 4.8],
    sleepy:     [-0.08,  6, 1.5, 26, 4.8],
    worried:    [-0.78, -2, 2.5, 26, 4.8],
    nervous:    [-0.65, -2, 2.5, 26, 4.8],
    awkward:    [-0.55, -1, 2.5, 26, 4.8],
    disgusted:  [ 0.80,  5, 1.5, 27, 5.4],
    creepy:     [ 0.45, -2, 3.5, 28, 5.4],
    blank:      null,
    possessed:  [ 1.15,  4, 1.0, 28, 5.8],
  }[emotion] ?? [0.0, 2, 2.2, 26, 4.8];

  // For angry/determined, brows press directly onto the flat lids (exact reference match!)
  if (browSpec) {
    drawBrow(lx, 1, browSpec[0], browSpec[1], browSpec[2], browSpec[3], browSpec[4]);
    drawBrow(rx, -1, browSpec[0], browSpec[1], browSpec[2], browSpec[3], browSpec[4]);
  }

  // Signature Studio Ligne Claire Eyes (Half-Lidded Deadpan / Happy Arcs / Wide Surprise / Angry Lids)
  const drawClosedArc = (x, happyArc) => {
    ctx.strokeStyle = ink;
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    if (happyArc) ctx.arc(x, ey + 7, 13.5, Math.PI * 1.14, Math.PI * 1.86);
    else ctx.arc(x, ey - 3, 13.0, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  };

  const drawHalfLiddedEye = (x, side, { openRatio = 0.54, lidTilt = 0, lidThick = 6.6 } = {}) => {
    const ox = lookX * 5.2;
    const oy = lookY * 2.8;
    const rw = 16.5;
    const rh = 14.5 * (0.65 + openRatio * 0.72);
    const topY = ey - rh * (openRatio * 0.62);

    ctx.save();
    // Clip strictly below the crisp upper eyelid bar!
    ctx.beginPath();
    ctx.moveTo(x - rw - 6, topY - lidTilt * side * 5);
    ctx.lineTo(x + rw + 6, topY + lidTilt * side * 5);
    ctx.lineTo(x + rw + 6, ey + rh + 12);
    ctx.lineTo(x - rw - 6, ey + rh + 12);
    ctx.closePath();
    ctx.clip();

    // Lower curved eye bowl: crisp white sclera + outline
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(x, ey + 1.5, rw * 0.92, rh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Bold dark iris + pupil nestled cleanly under upper lid
    ctx.fillStyle = irisCol;
    ctx.beginPath();
    ctx.ellipse(x + ox, ey + 1.0 + oy, rw * 0.62, rh * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.ellipse(x + ox, ey + 0.5 + oy, rw * 0.44, rh * 0.68, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();

    // Signature crisp bold horizontal/tilted upper eyelid bar extending slightly past corners
    ctx.strokeStyle = ink;
    ctx.lineWidth = lidThick;
    ctx.beginPath();
    ctx.moveTo(x - rw - 1.5, topY - lidTilt * side * 5);
    ctx.lineTo(x + rw + 1.5, topY + lidTilt * side * 5);
    ctx.stroke();
  };

  const drawEye = (x, side) => {
    const ox = lookX * 5.5;
    const oy = lookY * 3.5;

    if (emotion === 'blank') {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(x, ey, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'creepy') {
      ctx.fillStyle = ink;
      ctx.beginPath(); ctx.ellipse(x, ey, 15, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(x + ox * 0.5, ey + oy * 0.5, 5.5, 0, Math.PI * 2); ctx.fill();
      return;
    }
    if (emotion === 'possessed') {
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.8;
      ctx.beginPath(); ctx.ellipse(x, ey, 14, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      return;
    }
    if (eyesClosed || emotion === 'laugh' || (emotion === 'happy' && mouth >= 2)) {
      drawClosedArc(x, emotion === 'laugh' || emotion === 'happy');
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
    if (emotion === 'scared' || emotion === 'cry') {
      const rw = emotion === 'cry' ? 13.5 : 14.5;
      const rh = emotion === 'cry' ? 15.0 : 16.5;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4.8;
      ctx.beginPath();
      ctx.ellipse(x, ey, rw, rh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.ellipse(x + ox * 0.7, ey + oy * 0.7, 5.4, 6.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + ox * 0.7 - 1.8, ey + oy * 0.7 - 2.2, 2.0, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    // Studio half-lidded eye styling (exact match to uploaded Character Reference Sheet!)
    if (emotion === 'angry' || emotion === 'determined') {
      drawHalfLiddedEye(x, side, { openRatio: 0.46, lidTilt: 0.65, lidThick: 7.0 });
      return;
    }
    if (emotion === 'annoyed' || emotion === 'bored' || emotion === 'sleepy' || emotion === 'deadpan') {
      drawHalfLiddedEye(x, side, { openRatio: 0.36, lidTilt: 0, lidThick: 7.0 });
      return;
    }
    if (emotion === 'surprised') {
      drawHalfLiddedEye(x, side, { openRatio: 0.74, lidTilt: 0, lidThick: 6.0 });
      return;
    }
    if (emotion === 'happy') {
      drawHalfLiddedEye(x, side, { openRatio: 0.60, lidTilt: -0.06, lidThick: 6.2 });
      return;
    }
    if (emotion === 'worried' || emotion === 'nervous' || emotion === 'awkward' || emotion === 'sad') {
      drawHalfLiddedEye(x, side, { openRatio: 0.50, lidTilt: -0.15, lidThick: 6.4 });
      return;
    }

    // Default signature cool half-lidded eyes (`neutral`, `smirk`, `disgusted`)
    drawHalfLiddedEye(x, side, { openRatio: 0.48, lidTilt: emotion === 'smirk' ? 0.14 : 0, lidThick: 6.6 });
  };

  drawEye(lx, 1);
  drawEye(rx, -1);

  // Clean curved Ligne Claire teardrops for `cry`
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
    };
    drawDrop(lx - 10, ey + 21, 5.0);
    drawDrop(rx + 10, ey + 24, 5.0);
  }

  // Optional tiny comic nose (OFF by default to match clean reference turnaround!)
  if (look.nose === true && emotion !== 'blank' && emotion !== 'creepy') {
    const nx = cx - 1 + lookX * 2.5;
    ctx.strokeStyle = ink;
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(nx, H * 0.55);
    ctx.quadraticCurveTo(nx + 5.5, H * 0.58, nx - 1, H * 0.595);
    ctx.stroke();
  }

  // Studio Ligne Claire Mouths & Multi-Viseme Lip-Sync (matches Reference `MOUTH` strip!)
  const my = H * 0.675;
  const lv = mouth;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5.4;
  const mouthFill = '#5c1922';
  const tongueCol = '#eb7c82';

  const openComicMouth = (w, h, { smile = false, shape = 'ah' } = {}) => {
    let rw = w;
    let rh = h;
    if (shape === 'oo') { rw = Math.max(8.0, w * 0.64); rh = h * 1.14; }
    else if (shape === 'ee') { rw = w * 1.22; rh = Math.max(5.5, h * 0.72); }
    else if (shape === 'fv') { rw = w * 1.06; rh = Math.max(5.0, h * 0.58); }

    ctx.save();
    ctx.beginPath();
    if (smile) {
      ctx.moveTo(cx - rw, my - rh * 0.42);
      ctx.quadraticCurveTo(cx, my - rh * 0.30, cx + rw, my - rh * 0.42);
      ctx.quadraticCurveTo(cx, my + rh * 1.52, cx - rw, my - rh * 0.42);
    } else if (shape === 'ee' || shape === 'fv') {
      ctx.roundRect(cx - rw, my - rh * 0.72, rw * 2, rh * 1.54, Math.min(rw, rh));
    } else {
      ctx.ellipse(cx, my + 2, rw, rh, 0, 0, Math.PI * 2);
    }
    ctx.closePath();
    ctx.fillStyle = mouthFill;
    ctx.fill();
    ctx.clip();
    if (rh > 5.5 && shape !== 'oo') {
      ctx.fillStyle = '#ffffff';
      const teethH = shape === 'fv' ? Math.min(8.5, rh * 0.82) : Math.min(6.8, rh * 0.40);
      ctx.fillRect(cx - rw, my - rh - 1, rw * 2, teethH + 1);
      if (shape !== 'fv') {
        ctx.fillStyle = tongueCol;
        ctx.beginPath();
        ctx.ellipse(cx, my + rh * 0.76, rw * 0.68, rh * 0.48, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    if (smile) {
      ctx.moveTo(cx - rw, my - rh * 0.42);
      ctx.quadraticCurveTo(cx, my - rh * 0.30, cx + rw, my - rh * 0.42);
      ctx.quadraticCurveTo(cx, my + rh * 1.52, cx - rw, my - rh * 0.42);
      ctx.closePath();
    } else if (shape === 'ee' || shape === 'fv') {
      ctx.roundRect(cx - rw, my - rh * 0.72, rw * 2, rh * 1.54, Math.min(rw, rh));
    } else {
      ctx.ellipse(cx, my + 2, rw, rh, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
  };

  const drawWavyMouth = () => {
    // Crisp 3-wave squiggle mouth `~~~` (exact match to 6th expression in reference!)
    ctx.strokeStyle = ink;
    ctx.lineWidth = 5.0;
    ctx.beginPath();
    ctx.moveTo(cx - 17, my + 2);
    ctx.quadraticCurveTo(cx - 11.5, my - 5, cx - 6, my + 2);
    ctx.quadraticCurveTo(cx, my + 8.5, cx + 6, my + 2);
    ctx.quadraticCurveTo(cx + 11.5, my - 5, cx + 17, my + 2);
    ctx.stroke();
  };

  switch (emotion) {
    case 'creepy': {
      const w = 42;
      ctx.fillStyle = ink;
      ctx.beginPath();
      ctx.moveTo(cx - w, my - 8);
      ctx.quadraticCurveTo(cx, my + 28 + lv * 3, cx + w, my - 8);
      ctx.quadraticCurveTo(cx, my + 6, cx - w, my - 8);
      ctx.fill();
      break;
    }
    case 'happy':
    case 'laugh':
    case 'love':
      if (lv === 0 && emotion !== 'laugh') {
        ctx.beginPath();
        ctx.moveTo(cx - 15, my - 1);
        ctx.quadraticCurveTo(cx, my + 10, cx + 15, my - 2);
        ctx.stroke();
      } else {
        openComicMouth(16 + lv * 2.4, 7.5 + Math.max(lv, emotion === 'laugh' ? 2 : 1) * 3.8, { smile: true, shape: viseme });
      }
      break;
    case 'smirk':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 12, my + 2);
        ctx.quadraticCurveTo(cx + 4, my + 5, cx + 16, my - 5);
        ctx.stroke();
      } else openComicMouth(11 + lv * 2.4, 5.5 + lv * 3.8, { smile: true, shape: viseme });
      break;
    case 'sad':
    case 'cry':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 13, my + 6);
        ctx.quadraticCurveTo(cx, my - 5, cx + 13, my + 6);
        ctx.stroke();
      } else openComicMouth(11.5 + lv * 2.4, 5.5 + lv * 4.0, { shape: viseme });
      break;
    case 'worried':
    case 'nervous':
    case 'awkward':
    case 'disgusted':
      if (lv === 0) drawWavyMouth();
      else openComicMouth(11.5 + lv * 2.2, 5.2 + lv * 3.8, { shape: viseme });
      break;
    case 'angry':
    case 'determined':
      if (lv === 0) {
        ctx.beginPath();
        ctx.moveTo(cx - 14, my + 5);
        ctx.quadraticCurveTo(cx, my - 4, cx + 14, my + 5);
        ctx.stroke();
      } else openComicMouth(14 + lv * 2.4, 6 + lv * 3.8, { shape: viseme === 'oo' ? 'oo' : 'ee' });
      break;
    case 'scared':
    case 'surprised':
      openComicMouth(8.5 + lv * 2.2, 9.5 + lv * 3.6, { shape: lv === 0 ? 'oo' : viseme });
      break;
    case 'annoyed':
    case 'bored':
    case 'deadpan':
    case 'sleepy':
    default:
      if (lv === 0) {
        // Signature clean flat horizontal dash `—` (matches Reference `neutral` mouth!)
        ctx.beginPath();
        ctx.moveTo(cx - 11, my + 1);
        ctx.lineTo(cx + 11, my + 1);
        ctx.stroke();
      } else {
        openComicMouth(10.5 + lv * 2.5, 5.4 + lv * 4.0, { smile: viseme === 'ah', shape: viseme });
      }
  }
}

/* ─────────────────────────── GESTURE POSES ─────────────────────────── */
const A = (fwd = 0, out = 0.12, twist = 0, elbow = 0.15) => ({ fwd, out, twist, elbow });

export const GESTURES = {
  idle:       { L: A(0.04, 0.10, 0, 0.14), R: A(0.04, 0.10, 0, 0.14), handL: 'relaxed', handR: 'relaxed' },
  wave:       { L: A(0.04, 0.10, 0, 0.16), R: (t) => A(0.22, 2.32, 0.0, 0.62 + Math.sin(t * 8.5) * 0.42), handR: 'open' },
  point:      { L: A(0.04, 0.10, 0, 0.16), R: A(1.45, 0.12, 0, 0.06), handR: 'point' },
  point_up:   { L: A(0.04, 0.10, 0, 0.16), R: A(2.55, 0.22, 0, 0.10), handR: 'point' },
  thumbs_up:  { L: A(0.04, 0.10, 0, 0.16), R: A(0.88, 0.24, -0.15, 0.95), handR: 'thumbs_up' },
  fist_pump:  { L: A(0.04, 0.10, 0, 0.16), R: (t) => A(0.95 + Math.sin(t * 9) * 0.22, 0.32, 0, 1.35), handR: 'fist', bounce: 0.6 },
  present:    { L: A(0.45, 0.48, 0.25, 0.72), R: A(0.65, 0.56, 0.28, 0.58), handL: 'open', handR: 'open' },
  cross_arms: { L: A(0.92, 0.18, -0.6, 1.92), R: A(0.84, 0.18, -0.6, 2.02), spine: { lean: -0.04 }, handL: 'relaxed', handR: 'relaxed' },
  hips:       { L: A(-0.14, 0.74, 0.3, 1.62), R: A(-0.14, 0.74, 0.3, 1.62), spine: { lean: -0.05 }, handL: 'fist', handR: 'fist' },
  think:      { L: A(0.75, 0.15, -0.5, 1.7), R: A(0.6, 0.25, -0.2, 2.38), head: { pitch: -0.10, roll: 0.10 }, handR: 'relaxed' },
  shrug:      { L: A(0.35, 0.65, 0.4, 1.38), R: A(0.35, 0.65, 0.4, 1.38), handL: 'open', handR: 'open', shoulders: 0.05, head: { roll: 0.14 } },
  cheer:      { L: (t) => A(0.1, 2.75 + Math.sin(t * 8) * 0.12, 0, 0.25), R: (t) => A(0.1, 2.75 + Math.sin(t * 8 + 1) * 0.12, 0, 0.25), bounce: 1, handL: 'fist', handR: 'fist' },
  reach:      { L: A(0.1, 0.12, 0, 0.18), R: A(1.35, 0.05, 0, 0.12), handR: 'open', spine: { lean: 0.10 } },
  reach_both: { L: A(1.3, 0.1, 0, 0.12), R: A(1.3, 0.1, 0, 0.12), handL: 'open', handR: 'open', spine: { lean: 0.12 } },
  phone:      { L: A(0.65, 0.12, -0.35, 1.72), R: A(0.6, 0.12, -0.35, 1.82), head: { pitch: 0.32 }, prop: 'phone', handR: 'fist' },
  phone_call: { L: A(0.04, 0.12, 0, 0.18), R: A(0.35, 0.55, -0.4, 2.55), prop: 'phone_ear', handR: 'fist' },
  scared:     { L: A(0.9, 0.2, -0.3, 2.15), R: A(0.9, 0.2, -0.3, 2.15), handL: 'open', handR: 'open', spine: { lean: -0.10 }, shiver: 1 },
  facepalm:   { L: A(0.04, 0.12, 0, 0.18), R: A(0.85, 0.25, -0.5, 2.50), head: { pitch: 0.28 }, handR: 'open' },
  talk:       { L: (t) => A(0.42 + Math.sin(t * 3.1) * 0.12, 0.28, 0.2, 1.08 + Math.sin(t * 2.3) * 0.20), R: (t) => A(0.48 + Math.sin(t * 2.7 + 1) * 0.15, 0.30, 0.2, 1.18 + Math.sin(t * 3.4) * 0.24), handL: 'open', handR: 'open' },
  clap:       { L: (t) => A(0.88, 0.25 - Math.max(0, Math.sin(t * 12)) * 0.25, -0.5, 1.38), R: (t) => A(0.88, 0.25 - Math.max(0, Math.sin(t * 12)) * 0.25, -0.5, 1.38), handL: 'open', handR: 'open' },
  hold:       { L: A(0.55, 0.15, -0.2, 1.28), R: A(0.60, 0.15, -0.2, 1.28), handL: 'fist', handR: 'fist' },
  stop:       { L: A(0.04, 0.12, 0, 0.18), R: A(1.45, 0.24, 0, 0.58), handR: 'open' },
  arms_up:    { L: A(0.2, 2.85, 0, 0.10), R: A(0.2, 2.85, 0, 0.10), handL: 'open', handR: 'open' },
  bow_hands:  { L: A(0.3, 0.05, -0.4, 0.88), R: A(0.3, 0.05, -0.4, 0.88), handL: 'relaxed', handR: 'relaxed' },
  dance:      { L: (t) => A(0.6 + Math.sin(t * 6) * 0.5, 0.9 + Math.sin(t * 6) * 0.4, 0, 1.38), R: (t) => A(0.6 - Math.sin(t * 6) * 0.5, 0.9 - Math.sin(t * 6) * 0.4, 0, 1.38), bounce: 1, sway: 1, handL: 'open', handR: 'open' },
  flashlight: { L: A(0.04, 0.12, 0, 0.18), R: A(1.25, 0.12, 0, 0.35), prop: 'flashlight', handR: 'fist' },
};

const TRANSIENT_GESTURES = new Set(['wave', 'cheer', 'clap', 'facepalm', 'shrug', 'dance', 'thumbs_up', 'fist_pump']);
export const isTransientGesture = (g) => TRANSIENT_GESTURES.has(g);

function evalArm(spec, t) {
  return typeof spec === 'function' ? spec(t) : spec;
}

/* ─────────────────────────── BUILD CHARACTER ─────────────────────────── */

export function createToonCharacter(def = {}) {
  const presetLook = def.preset ? (CHARACTER_PRESETS[def.preset] || {}) : {};
  const look = { ...presetLook, ...(def.look || {}) };
  const id = def.id || 'actor';
  const seed = seedFromString(id);
  const body = BODY[look.body || 'adult'] || BODY.adult;
  const female = look.gender === 'female' || look.silhouette === 'female';
  const W = body.width * (female ? 0.94 : 1.0);
  const ol = 0.015;

  const skinHex = look.skin ?? 0xfad2ad;
  const topHex = look.top ?? (female ? 0xd94b43 : 0x1e3f78);
  const bottomHex = look.bottom ?? 0x262934;
  const shoeHex = look.shoes ?? (female ? 0xf1f5f9 : 0x1f2430);
  const hairHex = look.hairColor ?? 0x3a2820;

  // Flat Ligne Claire skin (steps: 1) + 2-step Franco-Belgian gouache clothing
  const skinMat = toonMat(skinHex, { steps: 1 });
  const topMat = toonMat(topHex, { steps: 2 });
  const topShadeMat = toonMat(new THREE.Color(topHex).offsetHSL(0, 0.02, -0.05).getHex(), { steps: 2 });
  const bottomMat = toonMat(bottomHex, { steps: 2 });
  const jeanCuffMat = toonMat(look.jeanCuff ?? 0xcbd5e1, { steps: 2 });
  const shoeMat = toonMat(shoeHex, { steps: 2 });
  const whiteRubberMat = toonMat(0xf8fafc, { steps: 1 });
  const hairMat = toonMat(hairHex, { steps: 2 });
  const accentMat = toonMat(look.accent ?? 0xf8fafc, { steps: 2 });

  const O = (geo, m, inkGroup, t = ol) => outlinedMesh(geo, m, { outline: t, outlineColor: CHAR_INK, inkGroup });
  const topStyle = look.outfit || look.topStyle || (female ? 'blouse' : 'crewneck');
  const bottomStyle = look.bottomStyle || (topStyle === 'dress' || topStyle === 'dress_long' || topStyle === 'robe' ? 'skirt' : 'pants');
  const shoeStyle = look.shoeStyle || (topStyle === 'suit' || topStyle === 'blazer' || topStyle === 'office' ? 'dress' : 'sneakers');
  const longSkirt = topStyle === 'robe' || topStyle === 'dress_long';

  const root = new THREE.Group();
  root.scale.setScalar(body.scale * (def.scale ?? 1));

  // Stylized ~3.8-head proportions: standing hips at y = 0.78m (exact zero-clipping seated y = 0.48m)
  const STAND_HIP_Y = 0.78;
  const hips = new THREE.Group();
  hips.position.y = STAND_HIP_Y;
  root.add(hips);

  // Seamless solid hip/waist transition block matching wide straight-leg trousers
  const pelvis = O(new THREE.CylinderGeometry(0.160 * W, 0.164 * W, 0.135, 22), bottomMat, `${id}_pelvis`, 0.014);
  pelvis.scale.set(1.06, 1, 0.64);
  pelvis.position.y = -0.032;
  hips.add(pelvis);

  // Spine & Chest (Sculpted Non-Stickman Rounded-Trapezoid Torso!)
  const spine = new THREE.Group();
  spine.position.y = 0.025;
  hips.add(spine);
  const chest = new THREE.Group();
  spine.add(chest);

  const { group: torsoGroup, mesh: torsoMesh } = buildStudioTorso(topMat, W, female, id, O);
  chest.add(torsoGroup);
  if (topStyle === 'labcoat') torsoMesh.material = toonMat(0xf8fafc, { steps: 2 });

  // Story-driven Modular Wardrobe Details
  buildOutfitDetails({
    chest,
    hips,
    topStyle,
    look,
    W,
    female,
    mats: { skinMat, topMat, topShadeMat, bottomMat, accentMat },
    id,
    O,
  });

  // Short neat neck tucked cleanly into collar/neckline
  const neck = new THREE.Group();
  neck.position.y = 0.422;
  chest.add(neck);
  const neckMesh = O(new THREE.CylinderGeometry(0.048, 0.054, 0.072, 16), skinMat, `${id}_neck`, 0.009);
  neckMesh.position.y = 0.024;
  neck.add(neckMesh);

  // Big Expressive Stylized Wide-Oval Head (`headR = 0.228`, scale `[1.08, 0.96, 0.94]`)
  const head = new THREE.Group();
  head.position.y = 0.056;
  neck.add(head);
  const hs = body.headScale;
  const headR = 0.228 * hs;
  const headCenterY = headR * 0.92;

  const headMesh = O(new THREE.SphereGeometry(headR, 30, 24), skinMat, `${id}_head`, 0.017);
  headMesh.position.y = headCenterY;
  headMesh.scale.set(1.08, 0.96, 0.94);
  head.add(headMesh);

  // Cute round side ears
  for (const sx of [-1, 1]) {
    const ear = O(new THREE.SphereGeometry(0.044 * hs, 14, 10), skinMat, `${id}_ear_${sx}`, 0.008);
    ear.position.set(sx * headR * 1.05, headCenterY - headR * 0.04, -0.006);
    ear.scale.set(0.56, 0.94, 0.72);
    head.add(ear);
  }

  // 1024x1024 HD Ligne Claire Face Decal wrapped flush across wide-oval head front
  const faceCanvasCache = new Map();
  const faceMat = new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(headR * 1.013, 30, 22, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.22, Math.PI * 0.58),
    faceMat
  );
  facePatch.rotation.y = Math.PI * 0.5;
  facePatch.position.y = headCenterY;
  facePatch.scale.set(1.08, 0.96, 0.94);
  facePatch.renderOrder = 2;
  facePatch.userData.noInk = true;
  head.add(facePatch);

  const skinCss = `#${new THREE.Color(skinHex).getHexString()}`;
  const faceLook = {
    ...look,
    skinCss,
    eyeColor: look.eyeColor != null ? `#${new THREE.Color(look.eyeColor).getHexString()}` : undefined,
  };
  const getFaceTex = (st) => {
    const key = `${st.emotion}|${st.mouth}|${st.viseme || 'ah'}|${st.eyesClosed ? 1 : 0}|${st.lookX.toFixed(2)}|${st.lookY.toFixed(2)}`;
    let tex = faceCanvasCache.get(key);
    if (!tex) {
      const c = document.createElement('canvas');
      c.width = 1024;
      c.height = 1024;
      const fctx = c.getContext('2d');
      fctx.save();
      fctx.scale(4, 4);
      drawFace(fctx, 256, 256, faceLook, st);
      fctx.restore();
      tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 16;
      faceCanvasCache.set(key, tex);
    }
    return tex;
  };

  // Sculpted 3D Turnaround-Accurate Hair
  const defaultHair = female ? 'long' : 'short';
  buildStudioHair(head, look.hair || defaultHair, hairMat, headR, look, O, id);

  // Thick Clean Rounded Arms + Ribbed/Tailored Cuffs + 5-Pose Stylized Hand Rig
  const sleeveShort = topStyle === 'tshirt' || topStyle === 'dress' || look.rolledSleeves === true;
  const sleeveRadiusTop = (female ? 0.058 : 0.064) * Math.sqrt(W);
  const sleeveRadiusBot = (female ? 0.054 : 0.060) * Math.sqrt(W);
  const armMat = topStyle === 'labcoat' ? toonMat(0xf8fafc, { steps: 2 }) : topMat;

  const makeArm = (side) => {
    const sideKey = side < 0 ? 'L' : 'R';
    const armInk = `${id}_arm_${sideKey}`;
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (female ? 0.198 : 0.212) * W, 0.368, 0);
    chest.add(shoulder);

    const sCap = O(new THREE.SphereGeometry(sleeveRadiusTop * 1.02, 14, 10), armMat, armInk, 0.012);
    shoulder.add(sCap);

    const upper = O(new THREE.CapsuleGeometry(sleeveRadiusTop, 0.165, 6, 14), armMat, armInk, 0.013);
    upper.position.y = -0.112;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.222;
    shoulder.add(elbow);

    const lowerInk = sleeveShort ? `${id}_forearm_${sideKey}` : armInk;
    if (!sleeveShort) {
      const eBridge = O(new THREE.SphereGeometry(sleeveRadiusBot * 1.02, 12, 10), armMat, armInk, 0.011);
      elbow.add(eBridge);
    } else {
      // Crisp short-sleeve hem band at bicep/elbow
      const shortCuff = O(new THREE.CylinderGeometry(sleeveRadiusTop * 1.03, sleeveRadiusTop * 1.06, 0.032, 14), topShadeMat, `${id}_scuff_${sideKey}`, 0.007);
      shortCuff.position.y = 0.025;
      elbow.add(shortCuff);
    }

    const foreRadius = sleeveShort ? sleeveRadiusBot * 0.78 : sleeveRadiusBot;
    const lower = O(new THREE.CapsuleGeometry(foreRadius, 0.155, 6, 14), sleeveShort ? skinMat : armMat, lowerInk, 0.012);
    lower.position.y = -0.098;
    elbow.add(lower);

    if (!sleeveShort) {
      const cuffMat = topStyle === 'suit' || topStyle === 'blazer' ? toonMat(look.inner ?? 0xf8fafc, { steps: 1 }) : topShadeMat;
      const cuff = O(new THREE.CylinderGeometry(sleeveRadiusBot * 0.98, sleeveRadiusBot * 0.90, 0.030, 14), cuffMat, `${id}_cuff_${sideKey}`, 0.007);
      cuff.position.y = -0.194;
      elbow.add(cuff);
    }

    const hand = new THREE.Group();
    hand.position.y = -0.214;
    elbow.add(hand);
    const handRig = createStudioHandRig(skinMat, side, `${id}_${sideKey}`);
    hand.add(handRig.group);
    return { shoulder, elbow, hand, handRig };
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Modular Accessories (hairpins, earrings, necklace, glasses, watch, lanyard, scarf, backpack, cape, mask)
  buildStudioAccessories({ head, chest, armL, headR, hs, W, look, id, O });

  // Wide Straight-Leg Stylized Trousers + Chunky Studio Sneakers / Dress Shoes / Boots
  const bareShins = bottomStyle === 'shorts' || bottomStyle === 'skirt' || bottomStyle === 'pleated_skirt' || topStyle === 'dress';
  const hasRolledCuff = bottomStyle === 'jeans';
  const legRadius = (female ? 0.075 : 0.080) * Math.sqrt(W);

  const makeLeg = (side) => {
    const sideKey = side < 0 ? 'L' : 'R';
    const legInk = `${id}_leg_${sideKey}`;
    const thigh = new THREE.Group();
    thigh.position.set(side * 0.088 * W, -0.068, 0);
    hips.add(thigh);

    const thighMat = (bottomStyle === 'skirt' || bottomStyle === 'pleated_skirt' || topStyle === 'dress') ? skinMat : bottomMat;
    const upper = O(new THREE.CapsuleGeometry(legRadius, 0.215, 8, 16), thighMat, legInk, 0.014);
    upper.position.y = -0.155;
    thigh.add(upper);

    const knee = new THREE.Group();
    knee.position.y = -0.328;
    thigh.add(knee);

    const shinMat = bareShins ? skinMat : bottomMat;
    const shinInk = bareShins ? `${id}_shin_${sideKey}` : legInk;
    if (!bareShins) {
      const kBridge = O(new THREE.SphereGeometry(legRadius * 0.99, 14, 10), bottomMat, legInk, 0.012);
      knee.add(kBridge);
    }

    // Crisp straight-cut stylized trouser leg (cylinder + rounded top/bottom -> matches reference!)
    const shinGeo = bareShins
      ? new THREE.CapsuleGeometry(legRadius * 0.72, 0.210, 8, 14)
      : new THREE.CylinderGeometry(legRadius * 0.98, legRadius * 0.94, 0.290, 18);
    const shin = O(shinGeo, shinMat, shinInk, 0.012);
    shin.position.y = -0.146;
    knee.add(shin);

    if (bareShins && shoeStyle === 'sneakers') {
      // Clean white crew socks above sneakers when wearing shorts/skirt
      const sock = O(new THREE.CylinderGeometry(legRadius * 0.74, legRadius * 0.72, 0.080, 14), whiteRubberMat, `${id}_sock_${sideKey}`, 0.006);
      sock.position.y = -0.258;
      knee.add(sock);
    } else if (hasRolledCuff) {
      const rCuff = O(new THREE.CylinderGeometry(legRadius * 1.02, legRadius * 1.02, 0.044, 16), jeanCuffMat, `${id}_legcuff_${sideKey}`, 0.008);
      rCuff.position.y = -0.268;
      knee.add(rCuff);
    }

    const foot = new THREE.Group();
    foot.position.y = -0.310;
    knee.add(foot);

    buildStudioFootwear({
      foot,
      sideKey,
      shoeStyle,
      shoeMat,
      whiteMat: whiteRubberMat,
      accentMat: look.laceColor ? toonMat(look.laceColor, { steps: 1 }) : whiteRubberMat,
      id,
      O,
    });

    if (longSkirt) {
      upper.visible = false;
      shin.visible = false;
    }
    return { thigh, knee, foot };
  };
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Held Props (reusable across stories)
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
      g.position.set(0, -0.055, 0.04);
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
      g.add(cup); g.position.set(0, -0.055, 0.05);
    } else if (name === 'book') {
      const bk = O(new THREE.BoxGeometry(0.16, 0.22, 0.03), toonMat(0x9a3412, { steps: 2 }), pInk, 0.006);
      g.add(bk); g.position.set(0, -0.075, 0.05); g.rotation.x = 1.2;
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

  // Crisp Ligne Claire ground contact shadow oval
  const blob = createContactShadow(0.32 * W, 0.22 * W, 0.30);
  blob.position.set(-0.04, 0.010, -0.01);
  root.add(blob);

  root.traverse((o) => {
    if (o.isMesh && o !== blob && o !== facePatch && !o.userData?.isInvertedHull) {
      o.castShadow = false;
      o.receiveShadow = false;
    }
  });

  const state = { faceTex: null };

  function apply(st) {
    const t = st.t ?? 0;
    const g1 = GESTURES[st.gesture] || GESTURES.idle;
    const g0 = GESTURES[st.gesturePrev] || g1;
    const rawGb = clamp01(st.gestureBlend ?? 1);
    const gb = rawGb >= 0.999 ? 1 : (rawGb <= 0.001 ? 0 : lerp(rawGb * rawGb * (3 - 2 * rawGb), easeOutBack(rawGb), 0.35));
    const mouthLv = Math.max(0, Math.min(3, Math.round(st.mouth || 0)));
    const talkAmp = mouthLv > 0 ? (0.35 + mouthLv * 0.22) : 0;
    const talkPulse = talkAmp * Math.sin(t * 7.8 + seed);

    const pickArm = (k) => {
      const a = evalArm(g0[k], t);
      const b = evalArm(g1[k], t);
      return {
        fwd: lerp(a.fwd, b.fwd, gb),
        out: lerp(a.out, b.out, gb),
        twist: lerp(a.twist, b.twist, gb),
        elbow: lerp(a.elbow, b.elbow, gb),
      };
    };
    const aL = pickArm('L');
    const aR = pickArm('R');
    const blendField = (f, sub, defVal = 0) => lerp(g0[f]?.[sub] ?? defVal, g1[f]?.[sub] ?? defVal, clamp01(gb));

    const w = st.walk || { amount: 0, phase: 0 };
    const amt = clamp01(w.amount || 0);
    const run = w.style === 'run';
    const sneak = w.style === 'sneak';
    const stride = run ? 0.86 : sneak ? 0.34 : 0.52;
    const ph = w.phase || 0;
    const s = Math.sin(ph);
    const c = Math.cos(ph);

    const breathe = Math.sin(t * 2 * Math.PI * 0.30 + seed);
    const sway = fbm1(t * 0.38, seed) * (1 - amt);

    hips.rotation.x = 0;
    let hipY = STAND_HIP_Y - (sneak ? 0.11 * amt : 0) - (body.hunch || 0) * 0.18;
    hipY += amt * (run ? 0.050 : 0.026) * Math.abs(c) - amt * 0.010;
    let bounce = 0;
    if ((g1.bounce || 0) > 0) bounce = Math.abs(Math.sin(t * 8)) * 0.045 * g1.bounce * clamp01(gb);
    hips.position.y = hipY + bounce;
    hips.position.x = sway * 0.012 + (g1.sway ? Math.sin(t * 6) * 0.045 * clamp01(gb) : 0);
    hips.rotation.y = s * 0.11 * amt;
    hips.rotation.z = sway * 0.020 + s * 0.028 * amt;

    spine.rotation.x = (run ? 0.20 : sneak ? 0.28 : 0.03) * amt + blendField('spine', 'lean') + (body.hunch || 0) + (st.lean || 0) + talkPulse * 0.026;
    spine.rotation.y = -s * 0.15 * amt + talkAmp * Math.sin(t * 3.1 + seed) * 0.035;
    spine.rotation.z = -sway * 0.020 + talkAmp * Math.cos(t * 4.2 + seed) * 0.022;
    chest.scale.set(1 + breathe * 0.006, 1 + breathe * 0.011, 1 + breathe * 0.008);

    const shoulderLift = lerp(g0.shoulders || 0, g1.shoulders || 0, clamp01(gb));
    armL.shoulder.position.y = 0.368 + shoulderLift + breathe * 0.003 + Math.abs(talkPulse) * 0.004;
    armR.shoulder.position.y = 0.368 + shoulderLift + breathe * 0.003 + Math.abs(talkPulse) * 0.004;

    const idleWeight = st.gesture === 'idle' || !st.gesture ? 1 : 0.25;
    const swingL = -s * (run ? 0.85 : sneak ? 0.20 : 0.42) * amt * idleWeight;
    const swingR = s * (run ? 0.85 : sneak ? 0.20 : 0.42) * amt * idleWeight;
    const elbowRun = run ? 1.20 * amt * idleWeight : 0.14 * amt * idleWeight;
    const breathArm = breathe * 0.014;
    const talkArmL = talkAmp * Math.sin(t * 5.2 + seed) * 0.055;
    const talkArmR = talkAmp * Math.cos(t * 4.7 + seed) * 0.065;
    const setArm = (arm, a, side, swing, talkAdd) => {
      arm.shoulder.rotation.set(
        -(a.fwd + swing + breathArm + talkAdd),
        side * a.twist,
        side * (a.out + Math.abs(breathArm) + Math.abs(talkAdd) * 0.32)
      );
      arm.elbow.rotation.set(-(a.elbow + elbowRun + Math.abs(talkAdd) * 0.65), 0, 0);
    };
    setArm(armL, aL, -1, swingL, talkArmL);
    setArm(armR, aR, 1, swingR, talkArmR);

    // Switch 5-pose stylized hands (`relaxed`, `open`, `point`, `fist`, `thumbs_up`)
    const activeG = gb > 0.5 ? g1 : g0;
    const poseL = st.handL || activeG.handL || (activeG.openL ? 'open' : 'relaxed');
    const poseR = st.handR || activeG.handR || (activeG.openR ? 'open' : 'relaxed');
    armL.handRig.setPose(poseL);
    armR.handRig.setPose(poseR);

    const pose = st.pose || 'stand';
    if (pose === 'sit') {
      // Exact verified clearance (`hips.y = 0.48` sits cleanly above `y = 0.39` car/airline seats!)
      hips.position.y = 0.48;
      for (const leg of [legL, legR]) {
        leg.thigh.rotation.set(-1.5, 0, 0);
        leg.knee.rotation.set(1.5, 0, 0);
        leg.foot.rotation.set(0, 0, 0);
      }
      spine.rotation.x = -0.05 + blendField('spine', 'lean') + (st.lean || 0) + talkPulse * 0.024;
    } else if (pose === 'crouch') {
      hips.position.y = 0.46;
      legL.thigh.rotation.set(-1.55, 0, -0.14); legL.knee.rotation.set(2.15, 0, 0); legL.foot.rotation.set(-0.6, 0, 0);
      legR.thigh.rotation.set(-1.18, 0, 0.14); legR.knee.rotation.set(2.25, 0, 0); legR.foot.rotation.set(-1.05, 0, 0);
      spine.rotation.x = 0.32;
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
      const kneeL = 0.04 + Math.max(0, c) * (run ? 1.22 : 0.70) * amt + (sneak ? 0.45 * amt : 0);
      const kneeR = 0.04 + Math.max(0, -c) * (run ? 1.22 : 0.70) * amt + (sneak ? 0.45 * amt : 0);
      legL.thigh.rotation.set(-lfL - (sneak ? 0.32 * amt : 0), 0, -0.015);
      legR.thigh.rotation.set(-lfR - (sneak ? 0.32 * amt : 0), 0, 0.015);
      legL.knee.rotation.set(kneeL, 0, 0);
      legR.knee.rotation.set(kneeR, 0, 0);
      legL.foot.rotation.set(-kneeL * 0.35 + lfL * 0.3, 0, 0);
      legR.foot.rotation.set(-kneeR * 0.35 + lfR * 0.3, 0, 0);
      if (amt < 0.05) {
        legL.thigh.rotation.z = -0.018 + sway * 0.018;
        legR.thigh.rotation.z = 0.018 + sway * 0.018;
        legL.foot.rotation.y = 0.06;
        legR.foot.rotation.y = -0.06;
      } else {
        legL.foot.rotation.y = 0;
        legR.foot.rotation.y = 0;
      }
    }

    const anim = st.anim;
    const au = clamp01(st.animU ?? 0);
    let headAddPitch = talkPulse * 0.052;
    let headAddYaw = talkAmp * Math.sin(t * 3.8 + seed * 1.3) * 0.038;
    let headAddRoll = talkAmp * Math.sin(t * 2.9 + seed) * 0.032;
    root.userData.yOffset = 0;
    if (anim === 'nod') headAddPitch += Math.sin(au * Math.PI * 6) * 0.22 * (1 - au);
    else if (anim === 'shake_head') headAddYaw += Math.sin(au * Math.PI * 8) * 0.35 * (1 - au * 0.6);
    else if (anim === 'laugh') { hips.position.y += Math.abs(Math.sin(t * 14)) * 0.025; spine.rotation.x -= 0.12; headAddPitch -= 0.18; }
    else if (anim === 'jump') { const j = Math.sin(clamp01(au * 1.6) * Math.PI); root.userData.yOffset = j * 0.45; legL.knee.rotation.x += j * 0.55; legR.knee.rotation.x += j * 0.55; }
    else if (anim === 'bow') { spine.rotation.x += Math.sin(clamp01(au) * Math.PI) * 0.72; }
    else if (anim === 'collapse') { const f = clamp01(au * 1.4); hips.position.y = lerp(hips.position.y, 0.2, f); spine.rotation.x += f * 0.88; legL.knee.rotation.x += f * 1.5; legR.knee.rotation.x += f * 1.6; legL.thigh.rotation.x -= f * 1.35; legR.thigh.rotation.x -= f * 1.25; }
    else if (anim === 'float') { root.userData.yOffset = 0.25 + Math.sin(t * 1.6) * 0.08; legL.knee.rotation.x = 0.38; legR.knee.rotation.x = 0.28; }
    else if (anim === 'creep') { spine.rotation.x += 0.22; headAddPitch -= 0.26; headAddRoll += Math.sin(t * 1.3) * 0.14; }
    if (g1.shiver || anim === 'shiver') {
      const shv = Math.sin(t * 47) * 0.011;
      chest.position.x = shv;
      headAddRoll += shv * 2;
    } else chest.position.x = 0;

    const yaw = (st.headYaw || 0) + headAddYaw;
    const pitch = (st.headPitch || 0) + headAddPitch + blendField('head', 'pitch');
    const roll = headAddRoll + blendField('head', 'roll') + fbm1(t * 0.5, seed + 3) * 0.038 * (1 - amt);
    neck.rotation.set(pitch * 0.35, yaw * 0.35, roll * 0.4);
    head.rotation.set(pitch * 0.65 + amt * (run ? -0.16 : -0.03), yaw * 0.65 + fbm1(t * 0.4, seed + 5) * 0.045, roll * 0.6);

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
