import * as THREE from 'three';
import { clamp, clamp01, easeInOutCubic, easeOutCubic, lerp, smoothstep } from '../utils/math.js';
import { makeCanvasTexture, outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { LIPSYNC } from '../../episodes/dont-smile-back/lipsync.js';

const INK = 0x111318;
const smoothRange = (e0, e1, x) => smoothstep((x - e0) / Math.max(1e-5, e1 - e0));

/**
 * Generates crisp flat cel-shaded face textures matching the minimalist
 * Japanese POV indie-horror anime aesthetic:
 * - normal: warm peach, tiny crisp dot eyes, calm/worried mouth
 * - polite_smile: awkward polite grin right before infection
 * - girl_calm / girl_urgent: warm peach, wide alert eyes, small/open mouth
 * - infected_blank: desaturated gray, hollow black oval sockets, faint creepy smile
 * - infected_red: desaturated gray, hollow black sockets + glowing crimson pupils + wide fixed grin
 * - guard_shadow: upper face hidden under pitch-dark visor shadow, stern mouth
 */
function createFaceTextures() {
  const mk = (drawFn) => makeCanvasTexture(256, 256, drawFn);

  const drawBase = (ctx, W, H, bg) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
  };

  const drawGirlFace = (urgent, mouthLevel) => mk((ctx, W, H) => {
    drawBase(ctx, W, H, '#f7cea6');
    // Soft blush
    ctx.fillStyle = 'rgba(235, 130, 120, 0.24)';
    ctx.beginPath(); ctx.ellipse(W * 0.28, H * 0.57, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.72, H * 0.57, 15, 8, 0, 0, Math.PI * 2); ctx.fill();
    // Expressive eyes
    ctx.fillStyle = '#111318';
    ctx.beginPath(); ctx.ellipse(W * 0.36, H * 0.47, urgent ? 12 : 11, urgent ? 15 : 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.64, H * 0.47, urgent ? 12 : 11, urgent ? 15 : 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(W * 0.34, H * 0.44, 3.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.62, H * 0.44, 3.5, 0, Math.PI * 2); ctx.fill();
    // Eyebrows
    ctx.strokeStyle = '#14161c'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    if (urgent) {
      ctx.beginPath(); ctx.moveTo(W * 0.26, H * 0.35); ctx.lineTo(W * 0.42, H * 0.39); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.74, H * 0.35); ctx.lineTo(W * 0.58, H * 0.39); ctx.stroke();
    } else {
      ctx.beginPath(); ctx.moveTo(W * 0.29, H * 0.38); ctx.lineTo(W * 0.42, H * 0.36); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.71, H * 0.38); ctx.lineTo(W * 0.58, H * 0.36); ctx.stroke();
    }
    // REAL LIP-SYNC MOUTH LEVELS (0=closed, 1=small, 2=medium, 3=wide open)
    if (mouthLevel === 0) {
      ctx.strokeStyle = '#14161c'; ctx.lineWidth = 4.5;
      ctx.beginPath();
      if (urgent) {
        ctx.arc(W * 0.5, H * 0.71, 10, Math.PI * 1.15, Math.PI * 1.85);
      } else {
        ctx.moveTo(W * 0.44, H * 0.68); ctx.lineTo(W * 0.56, H * 0.68);
      }
      ctx.stroke();
    } else if (mouthLevel === 1) {
      ctx.fillStyle = '#471a20'; ctx.strokeStyle = '#111318'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.68, 9, 7, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (mouthLevel === 2) {
      ctx.fillStyle = '#471a20'; ctx.strokeStyle = '#111318'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.69, 13, 12, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c85b62';
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.72, 8, 5, 0, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = '#3b1518'; ctx.strokeStyle = '#111318'; ctx.lineWidth = 4.2;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.70, 16, 17, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(W * 0.44, H * 0.635, W * 0.12, 6);
      ctx.fillStyle = '#c85b62';
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.74, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
    }
  });

  const drawGuardFace = (mouthLevel) => mk((ctx, W, H) => {
    drawBase(ctx, W, H, '#d8c2ab');
    // Heavy visor shadow hiding entire upper face & eyes!
    ctx.fillStyle = '#171b24';
    ctx.fillRect(0, 0, W, H * 0.56);
    ctx.fillStyle = 'rgba(23,27,36,0.55)';
    ctx.fillRect(0, H * 0.56, W, H * 0.05);
    // REAL LIP-SYNC MOUTH FOR GUARD!
    if (mouthLevel === 0) {
      ctx.strokeStyle = '#16181f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.40, H * 0.72); ctx.lineTo(W * 0.60, H * 0.72); ctx.stroke();
    } else if (mouthLevel === 1) {
      ctx.fillStyle = '#3b1518'; ctx.strokeStyle = '#111318'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.72, 11, 8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else {
      ctx.fillStyle = '#3b1518'; ctx.strokeStyle = '#111318'; ctx.lineWidth = 4.5;
      ctx.beginPath(); ctx.ellipse(W * 0.5, H * 0.73, 15, 15, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(W * 0.44, H * 0.67, W * 0.12, 5);
    }
  });

  const textures = {
    normal: mk((ctx, W, H) => {
      drawBase(ctx, W, H, '#f2c69c');
      // Dot eyes
      ctx.fillStyle = '#14161c';
      ctx.beginPath(); ctx.ellipse(W * 0.37, H * 0.48, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(W * 0.63, H * 0.48, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      // Eyebrows slightly worried
      ctx.strokeStyle = '#1a1c24'; ctx.lineWidth = 4; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(W * 0.30, H * 0.39); ctx.lineTo(W * 0.43, H * 0.37); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(W * 0.70, H * 0.39); ctx.lineTo(W * 0.57, H * 0.37); ctx.stroke();
      // Small neutral mouth
      ctx.beginPath(); ctx.moveTo(W * 0.45, H * 0.67); ctx.lineTo(W * 0.55, H * 0.67); ctx.stroke();
    }),

    polite_smile: mk((ctx, W, H) => {
      drawBase(ctx, W, H, '#f2c69c');
      ctx.fillStyle = '#14161c';
      ctx.beginPath(); ctx.ellipse(W * 0.37, H * 0.47, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(W * 0.63, H * 0.47, 8, 10, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#1a1c24'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      // Awkward polite smile
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.59, 26, 0.2 * Math.PI, 0.8 * Math.PI);
      ctx.stroke();
    }),

    girl_calm: drawGirlFace(false, 0),
    girl_calm_1: drawGirlFace(false, 1),
    girl_calm_2: drawGirlFace(false, 2),
    girl_calm_3: drawGirlFace(false, 3),
    girl_urgent: drawGirlFace(true, 0),
    girl_urgent_1: drawGirlFace(true, 1),
    girl_urgent_2: drawGirlFace(true, 2),
    girl_urgent_3: drawGirlFace(true, 3),

    guard_shadow: drawGuardFace(0),
    guard_shadow_1: drawGuardFace(1),
    guard_shadow_2: drawGuardFace(2),

    infected_blank: mk((ctx, W, H) => {
      drawBase(ctx, W, H, '#98a0ac');
      // Hollow black vertical oval eye sockets
      ctx.fillStyle = '#0c0e13';
      ctx.beginPath(); ctx.ellipse(W * 0.36, H * 0.47, 14, 19, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(W * 0.64, H * 0.47, 14, 19, 0, 0, Math.PI * 2); ctx.fill();
      // Subtle eerie flat grin
      ctx.strokeStyle = '#12151c'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(W * 0.32, H * 0.67);
      ctx.quadraticCurveTo(W * 0.5, H * 0.77, W * 0.68, H * 0.67);
      ctx.stroke();
    }),

    infected_red: mk((ctx, W, H) => {
      drawBase(ctx, W, H, '#959da9');
      // Deep pitch-black sockets
      ctx.fillStyle = '#090a0e';
      ctx.beginPath(); ctx.ellipse(W * 0.36, H * 0.46, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(W * 0.64, H * 0.46, 16, 22, 0, 0, Math.PI * 2); ctx.fill();
      // Glowing crimson pupils
      ctx.fillStyle = '#ff2424';
      ctx.beginPath(); ctx.arc(W * 0.36, H * 0.47, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W * 0.64, H * 0.47, 6.2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffaaaa';
      ctx.beginPath(); ctx.arc(W * 0.36, H * 0.47, 2.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(W * 0.64, H * 0.47, 2.2, 0, Math.PI * 2); ctx.fill();
      // Wide uncanny locked grin ("Don't Smile Back")
      ctx.fillStyle = '#12141a';
      ctx.beginPath();
      ctx.moveTo(W * 0.25, H * 0.64);
      ctx.quadraticCurveTo(W * 0.5, H * 0.84, W * 0.75, H * 0.64);
      ctx.quadraticCurveTo(W * 0.5, H * 0.72, W * 0.25, H * 0.64);
      ctx.closePath();
      ctx.fill();
      // Faint teeth line
      ctx.strokeStyle = '#d4d8e0';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(W * 0.31, H * 0.67);
      ctx.quadraticCurveTo(W * 0.5, H * 0.77, W * 0.69, H * 0.67);
      ctx.stroke();
    }),
  };

  return textures;
}

function makeRoundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w * 0.5;
  const y = -h * 0.5;
  const cr = Math.min(r, w * 0.45, h * 0.45);
  s.moveTo(x + cr, y);
  s.lineTo(x + w - cr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + cr);
  s.lineTo(x + w, y + h - cr);
  s.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  s.lineTo(x + cr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - cr);
  s.lineTo(x, y + cr);
  s.quadraticCurveTo(x, y, x + cr, y);
  return s;
}

/**
 * Normalizes ShapeGeometry UVs cleanly into [0, 1] x [0, 1] so rounded-corner
 * iPhone CanvasTextures map edge-to-edge with zero distortion.
 */
function makeRoundedPlaneGeometry(w, h, r) {
  const geo = new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r), 12);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w * 0.5) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + h * 0.5) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/**
 * Clean, artifact-free anime 3D hands (using smooth convex capsules/spheres
 * so BackSide ink outlines NEVER produce jagged crack lines or ring clipping!).
 */
function createCleanMittenHand(skinMat, scale = 1.0, side = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const ol = 0.008;
  // Smooth rounded teardrop palm
  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.052, 12, 10),
    skinMat,
    { outline: ol, outlineColor: INK }
  );
  palm.scale.set(0.95, 1.12, 0.72);
  g.add(palm);

  // Cute tucked thumb on inner side
  const thumb = outlinedMesh(
    new THREE.CapsuleGeometry(0.016, 0.024, 5, 8),
    skinMat,
    { outline: ol * 0.85, outlineColor: INK }
  );
  thumb.position.set(-side * 0.042, 0.006, 0.014);
  thumb.rotation.set(0.2, 0, side * 0.55);
  g.add(thumb);
  return g;
}

function createSculptedHand3D(skinMat, pose = 'open_reach', scale = 1.0) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const ol = 0.0055;
  // Smooth convex palm (Sphere flattened cleanly — ZERO ExtrudeGeometry bevel cracks!)
  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.048, 14, 12),
    skinMat,
    { outline: ol, outlineColor: INK }
  );
  palm.scale.set(1.02, 1.05, 0.48);
  g.add(palm);

  if (pose === 'open_reach') {
    // 4 neat gently fanned fingers + thumb extending cleanly out from palm top (+Y)
    const specs = [
      { x: -0.029, y: 0.036, len: 0.044, r: 0.0095, rz: 0.16, rx: 0.10 },
      { x: -0.010, y: 0.042, len: 0.052, r: 0.0100, rz: 0.05, rx: 0.08 },
      { x:  0.010, y: 0.040, len: 0.048, r: 0.0098, rz: -0.05, rx: 0.10 },
      { x:  0.028, y: 0.032, len: 0.038, r: 0.0088, rz: -0.18, rx: 0.14 },
    ];
    for (const f of specs) {
      const fGrp = new THREE.Group();
      fGrp.position.set(f.x, f.y, 0);
      fGrp.rotation.set(f.rx, 0, f.rz);
      const seg = outlinedMesh(
        new THREE.CapsuleGeometry(f.r, f.len, 6, 10),
        skinMat,
        { outline: ol * 0.8, outlineColor: INK }
      );
      seg.position.y = f.len * 0.5;
      fGrp.add(seg);
      g.add(fGrp);
    }
    const thumbGrp = new THREE.Group();
    thumbGrp.position.set(-0.040, -0.002, 0.006);
    thumbGrp.rotation.set(0.16, 0.12, 0.72);
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.011, 0.036, 6, 10),
      skinMat,
      { outline: ol * 0.8, outlineColor: INK }
    );
    thumb.position.y = 0.020;
    thumbGrp.add(thumb);
    g.add(thumbGrp);
  } else if (pose === 'grip_strap') {
    // Clean anime fist gripping the BOTTOM bar of the strap ring cleanly (ZERO ring clipping!)
    // Back palm sits behind the ring bar, 4 neat horizontal finger pads curl in FRONT!
    palm.scale.set(1.06, 0.88, 0.62);
    palm.position.set(0, -0.006, -0.010);

    const xs = [-0.030, -0.010, 0.010, 0.030];
    for (let i = 0; i < 4; i++) {
      const knuckle = outlinedMesh(
        new THREE.CapsuleGeometry(0.0125, 0.028, 6, 10),
        skinMat,
        { outline: ol * 0.85, outlineColor: INK }
      );
      knuckle.position.set(xs[i], 0.012 + (i === 1 || i === 2 ? 0.004 : 0), 0.022);
      knuckle.rotation.x = 0.35;
      g.add(knuckle);
    }
    // Clean thumb tucked horizontally across lower knuckles
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.0125, 0.036, 6, 10),
      skinMat,
      { outline: ol * 0.85, outlineColor: INK }
    );
    thumb.position.set(-0.014, -0.014, 0.030);
    thumb.rotation.set(0.15, 0.1, -1.35);
    g.add(thumb);
  } else if (pose === 'fist') {
    // Compact clean closed running fist
    palm.scale.set(1.0, 0.92, 0.78);
    const xs = [-0.026, -0.009, 0.009, 0.026];
    for (let i = 0; i < 4; i++) {
      const k = outlinedMesh(
        new THREE.CapsuleGeometry(0.0115, 0.022, 6, 10),
        skinMat,
        { outline: ol * 0.8, outlineColor: INK }
      );
      k.position.set(xs[i], 0.018, 0.024);
      k.rotation.x = 0.55;
      g.add(k);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.012, 0.032, 6, 10),
      skinMat,
      { outline: ol * 0.8, outlineColor: INK }
    );
    thumb.position.set(-0.015, -0.006, 0.032);
    thumb.rotation.set(0.2, 0.1, -1.25);
    g.add(thumb);
  }

  return g;
}

function createPhoneScreenTextures() {
  const drawStatusBarAndIsland = (ctx, W, H, { darkBg = false, alertActive = false } = {}) => {
    const fg = darkBg ? '#f8fafc' : '#0f172a';
    // Time left of Dynamic Island
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('11:47', 34, 48);

    // REAL IPHONE DYNAMIC ISLAND PILL (top-center!)
    const pillW = alertActive ? 196 : 164;
    const pillH = 44;
    const pillX = (W - pillW) * 0.5;
    const pillY = 26;
    ctx.fillStyle = '#07080c';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH * 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Subtle front camera lens glint on right side of Dynamic Island
    ctx.fillStyle = '#182438';
    ctx.beginPath();
    ctx.arc(pillX + pillW - 26, pillY + pillH * 0.5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c79b8';
    ctx.beginPath();
    ctx.arc(pillX + pillW - 28, pillY + pillH * 0.5 - 2, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Active red warning indicator pulse inside Dynamic Island during Emergency Alert!
    if (alertActive) {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(pillX + 26, pillY + pillH * 0.5, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 14px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', pillX + 26, pillY + pillH * 0.5 + 1);
    }

    // Right status icons: 5G signal bars + red 14% battery icon
    const rx = W - 128;
    ctx.fillStyle = fg;
    for (let b = 0; b < 4; b++) {
      const bh = 8 + b * 4.5;
      ctx.fillStyle = b < 3 ? fg : 'rgba(148,163,184,0.45)';
      ctx.fillRect(rx + b * 7, 56 - bh, 4.5, bh);
    }
    // Battery outline + low red fill
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(rx + 42, 37, 46, 22, 5);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.fillRect(rx + 90, 44, 4, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(rx + 45, 40, 12, 16);

    // Bottom iOS Home Indicator bar
    ctx.fillStyle = darkBg ? 'rgba(248,250,252,0.75)' : 'rgba(15,23,42,0.55)';
    ctx.beginPath();
    ctx.roundRect(W * 0.32, H - 28, W * 0.36, 9, 5);
    ctx.fill();
  };

  // IDLE IPHONE LOCK SCREEN (realistic iOS night lock screen + Dynamic Island!)
  const blank = makeCanvasTexture(512, 980, (ctx, W, H) => {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle soft atmospheric wallpaper glow
    const rg = ctx.createRadialGradient(W * 0.5, H * 0.36, 20, W * 0.5, H * 0.36, 280);
    rg.addColorStop(0, 'rgba(148, 197, 255, 0.22)');
    rg.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    drawStatusBarAndIsland(ctx, W, H, { darkBg: true, alertActive: false });

    // iOS Lock Screen Date & Large Clock
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '700 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('Friday, Nov 27', W * 0.5, 165);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 124px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('11:47', W * 0.5, 275);

    // Subtle frosted lock notification bar
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(34, 620, W - 68, 110, 26);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.font = '700 24px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('METRO TRANSIT', 62, 658);
    ctx.fillStyle = 'rgba(226,232,240,0.78)';
    ctx.font = '600 21px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('Delay reported on Line 4...', 62, 696);

    // Bottom Lock Screen Flashlight & Camera buttons
    for (const bx of [86, W - 86]) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath(); ctx.arc(bx, H - 108, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
    }
    // Simple flashlight & camera icons
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(80, H - 118, 12, 22);
    ctx.fillRect(W - 100, H - 117, 28, 19);
  });

  // EMERGENCY ALERT IPHONE SCREEN (Dynamic Island with red badge + crisp iOS Alert Card!)
  const alert = makeCanvasTexture(512, 980, (ctx, W, H) => {
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(0, 0, W, H);

    drawStatusBarAndIsland(ctx, W, H, { darkBg: false, alertActive: true });

    // Red Emergency Header Banner below Dynamic Island
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(28, 102, W - 56, 108, 22);
    ctx.fill();
    ctx.strokeStyle = '#111318';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 38px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('EMERGENCY ALERT', W * 0.5, 158);

    // Alert body card
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(28, 232, W - 56, 370, 24);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 40px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('ALL METRO LINES', W * 0.5, 304);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 44px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('"FROZEN RIDERS"', W * 0.5, 372);

    ctx.fillStyle = '#334155';
    ctx.font = '700 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('CAUSE UNKNOWN', W * 0.5, 444);
    ctx.fillText('DO NOT MAKE EYE', W * 0.5, 496);
    ctx.fillText('CONTACT OR REACT', W * 0.5, 540);

    // Live surveillance thumbnail card box at bottom
    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(48, 632, W - 96, 255, 18);
    ctx.fill();
    ctx.stroke();

    // LIVE badge inside thumbnail
    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.roundRect(66, 650, 88, 34, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('● LIVE', 110, 668);

    // Stylized infected commuter silhouette inside thumbnail
    ctx.fillStyle = '#64748b';
    ctx.beginPath(); ctx.arc(W * 0.5, 725, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(W * 0.5 - 52, 772, 104, 108);
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.ellipse(W * 0.5 - 15, 722, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(W * 0.5 + 15, 722, 8, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(W * 0.5 - 15, 722, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(W * 0.5 + 15, 722, 4.5, 0, Math.PI * 2); ctx.fill();
  });

  return { blank, alert };
}

/**
 * Builds a stylized Japanese indie-horror cel-shaded character with thick ink outlines,
 * swappable face decal, optional hair/hat, seated or standing pose, and held phone.
 */
function createSubwayCharacter(faceTextures, opts = {}) {
  const {
    skinColor = 0x98a0ac,
    shirtColor = 0x6b7280,
    pantsColor = 0x3b414c,
    hairColor = 0x1c1f26,
    hairStyle = 'short', // 'short' | 'bob' | 'yellow_hat' | 'guard_cap'
    scale = 1.0,
    seated = false,
    hasPhone = true,
    initialFace = 'infected_blank',
  } = opts;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const skinMat = toonMat(skinColor, { steps: 2 });
  const shirtMat = toonMat(shirtColor, { steps: 2 });
  const pantsMat = toonMat(pantsColor, { steps: 2 });
  const hairMat = toonMat(hairColor, { steps: 2 });
  const shoeMat = toonMat(0x1f242d, { steps: 2 });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Torso
  const torso = outlinedMesh(
    new THREE.CylinderGeometry(0.19, 0.21, 0.58, 12),
    shirtMat,
    { outline: 0.022, outlineColor: INK }
  );
  torso.position.y = seated ? 0.78 : 1.08;
  bodyGroup.add(torso);

  // Shoulders rounded cap
  const shoulders = outlinedMesh(
    new THREE.SphereGeometry(0.21, 12, 10),
    shirtMat,
    { outline: 0.02, outlineColor: INK }
  );
  shoulders.scale.set(1.18, 0.55, 0.82);
  shoulders.position.y = seated ? 1.04 : 1.34;
  bodyGroup.add(shoulders);

  // Neck
  const neck = outlinedMesh(
    new THREE.CylinderGeometry(0.065, 0.075, 0.12, 10),
    skinMat,
    { outline: 0.015, outlineColor: INK }
  );
  neck.position.y = seated ? 1.14 : 1.44;
  bodyGroup.add(neck);

  // Head pivot (supports yaw + pitch looking up/down/sideways!)
  const headPivot = new THREE.Group();
  headPivot.position.y = seated ? 1.30 : 1.60;
  bodyGroup.add(headPivot);

  const headSphere = outlinedMesh(
    new THREE.SphereGeometry(0.215, 18, 14),
    skinMat,
    { outline: 0.024, outlineColor: INK }
  );
  headPivot.add(headSphere);

  // Curved front face decal mesh (zero z-fighting, follows head curvature cleanly)
  const faceMat = new THREE.MeshBasicMaterial({
    map: faceTextures[initialFace] || faceTextures.infected_blank,
    transparent: false,
  });
  const facePatch = new THREE.Mesh(
    new THREE.SphereGeometry(0.219, 16, 12, -Math.PI * 0.34, Math.PI * 0.68, Math.PI * 0.22, Math.PI * 0.58),
    faceMat
  );
  facePatch.rotation.y = Math.PI * 0.5; // +Z facing forward
  headPivot.add(facePatch);

  // Hair / Hat styling
  if (hairStyle === 'short') {
    const hairCap = outlinedMesh(
      new THREE.SphereGeometry(0.226, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat,
      { outline: 0.02, outlineColor: INK }
    );
    hairCap.position.set(0, 0.025, -0.02);
    hairCap.rotation.x = -0.22;
    headPivot.add(hairCap);
  } else if (hairStyle === 'bob') {
    const hairTop = outlinedMesh(
      new THREE.SphereGeometry(0.232, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
      { outline: 0.02, outlineColor: INK }
    );
    hairTop.position.set(0, 0.02, -0.025);
    hairTop.rotation.x = -0.18;
    headPivot.add(hairTop);
    // Side locks framing face
    for (const sx of [-1, 1]) {
      const lock = outlinedMesh(
        new THREE.CapsuleGeometry(0.068, 0.24, 6, 8),
        hairMat,
        { outline: 0.018, outlineColor: INK }
      );
      lock.position.set(sx * 0.175, -0.06, -0.03);
      lock.rotation.z = sx * -0.12;
      headPivot.add(lock);
    }
    const backHair = outlinedMesh(
      new THREE.BoxGeometry(0.32, 0.34, 0.16),
      hairMat,
      { outline: 0.02, outlineColor: INK }
    );
    backHair.position.set(0, -0.08, -0.15);
    headPivot.add(backHair);
  } else if (hairStyle === 'yellow_hat') {
    // Bright iconic yellow rain-hat / school cap (instant visual beacon!)
    const hatMat = toonMat(0xfacc15, { steps: 2 });
    const brim = outlinedMesh(
      new THREE.CylinderGeometry(0.32, 0.34, 0.035, 18),
      hatMat,
      { outline: 0.02, outlineColor: INK }
    );
    brim.position.set(0, 0.145, 0.01);
    headPivot.add(brim);

    const crown = outlinedMesh(
      new THREE.SphereGeometry(0.225, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
      hatMat,
      { outline: 0.022, outlineColor: INK }
    );
    crown.position.set(0, 0.14, 0);
    headPivot.add(crown);

    // Dark hatband stripe
    const band = new THREE.Mesh(
      new THREE.CylinderGeometry(0.224, 0.226, 0.036, 18),
      toonMat(0x1f2937, { steps: 2 })
    );
    band.position.set(0, 0.17, 0);
    headPivot.add(band);
  } else if (hairStyle === 'guard_cap') {
    // Navy transit guard / conductor peaked cap with deep brim shadow!
    const capNavy = toonMat(0x1e293b, { steps: 2 });
    const goldBand = toonMat(0xeab308, { steps: 2 });
    const crown = outlinedMesh(
      new THREE.CylinderGeometry(0.25, 0.21, 0.14, 16),
      capNavy,
      { outline: 0.02, outlineColor: INK }
    );
    crown.position.set(0, 0.20, -0.01);
    headPivot.add(crown);

    const stripe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.215, 0.215, 0.032, 16),
      goldBand
    );
    stripe.position.set(0, 0.14, -0.01);
    headPivot.add(stripe);

    const visor = outlinedMesh(
      new THREE.BoxGeometry(0.34, 0.03, 0.22),
      toonMat(0x0b0e14, { steps: 2 }),
      { outline: 0.015, outlineColor: INK }
    );
    visor.position.set(0, 0.115, 0.16);
    visor.rotation.x = 0.22;
    headPivot.add(visor);
  }

  // Arms
  const leftArmPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const armY = seated ? 1.00 : 1.30;
  leftArmPivot.position.set(-0.23, armY, 0.02);
  rightArmPivot.position.set(0.23, armY, 0.02);
  bodyGroup.add(leftArmPivot, rightArmPivot);

  let rightOpenHand = null;
  let rightMittenHand = null;
  const buildArm = (pivot, side) => {
    const arm = outlinedMesh(
      new THREE.CapsuleGeometry(0.068, 0.36, 6, 10),
      shirtMat,
      { outline: 0.018, outlineColor: INK }
    );
    arm.position.set(side * 0.02, -0.20, 0.08);
    arm.rotation.x = -0.45;
    pivot.add(arm);

    // Clean stylized anime mitten hand (looks natural from EVERY angle, zero twisted-wrist bugs!)
    const mitten = createCleanMittenHand(skinMat, 1.05, side);
    mitten.position.set(side * 0.02, -0.37, 0.21);
    mitten.rotation.set(-0.45, 0, 0);
    pivot.add(mitten);

    // For Girl's right arm ONLY: also attach an open 5-finger reaching hand toggled ONLY during "Grab my hand!"
    if (hairStyle === 'yellow_hat' && side > 0) {
      rightMittenHand = mitten;
      rightOpenHand = createSculptedHand3D(skinMat, 'open_reach', 1.22);
      rightOpenHand.position.set(0.02, -0.39, 0.23);
      // Fingers extend forward & slightly upward toward MC's reaching hand (palm open inviting!)
      rightOpenHand.rotation.set(Math.PI * 0.45, 0.0, 0.0);
      rightOpenHand.visible = false;
      pivot.add(rightOpenHand);
    }
  };
  buildArm(leftArmPivot, -1);
  buildArm(rightArmPivot, 1);

  // Tiny dark phone held between hands
  let phoneProp = null;
  if (hasPhone) {
    phoneProp = outlinedMesh(
      new THREE.BoxGeometry(0.11, 0.18, 0.018),
      toonMat(0x1f242d, { steps: 2 }),
      { outline: 0.012, outlineColor: INK }
    );
    phoneProp.position.set(0, seated ? 0.68 : 0.98, 0.30);
    phoneProp.rotation.x = -0.42;
    bodyGroup.add(phoneProp);
  }

  // Legs (seated bent vs standing straight)
  if (seated) {
    for (const sx of [-1, 1]) {
      const thigh = outlinedMesh(
        new THREE.CapsuleGeometry(0.082, 0.28, 6, 10),
        pantsMat,
        { outline: 0.018, outlineColor: INK }
      );
      thigh.position.set(sx * 0.11, 0.45, 0.17);
      thigh.rotation.x = Math.PI * 0.5;
      bodyGroup.add(thigh);

      const shin = outlinedMesh(
        new THREE.CapsuleGeometry(0.072, 0.34, 6, 10),
        pantsMat,
        { outline: 0.018, outlineColor: INK }
      );
      shin.position.set(sx * 0.11, 0.24, 0.34);
      bodyGroup.add(shin);

      const shoe = outlinedMesh(
        new THREE.BoxGeometry(0.13, 0.08, 0.22),
        shoeMat,
        { outline: 0.015, outlineColor: INK }
      );
      shoe.position.set(sx * 0.11, 0.04, 0.40);
      bodyGroup.add(shoe);
    }
  } else {
    for (const sx of [-1, 1]) {
      const leg = outlinedMesh(
        new THREE.CapsuleGeometry(0.082, 0.64, 6, 10),
        pantsMat,
        { outline: 0.018, outlineColor: INK }
      );
      leg.position.set(sx * 0.11, 0.42, 0);
      bodyGroup.add(leg);

      const shoe = outlinedMesh(
        new THREE.BoxGeometry(0.13, 0.08, 0.22),
        shoeMat,
        { outline: 0.015, outlineColor: INK }
      );
      shoe.position.set(sx * 0.11, 0.04, 0.05);
      bodyGroup.add(shoe);
    }
  }

  return {
    root,
    bodyGroup,
    headPivot,
    leftArmPivot,
    rightArmPivot,
    phoneProp,
    skinMat,
    shirtMat,
    faceMat,
    setFace(name) {
      if (faceTextures[name]) faceMat.map = faceTextures[name];
    },
    setSkin(hex) {
      skinMat.color.setHex(hex);
    },
    setInfected(isRed = true) {
      skinMat.color.setHex(0x959da9);
      faceMat.map = isRed ? faceTextures.infected_red : faceTextures.infected_blank;
    },
    setReachHand(open) {
      if (rightOpenHand && rightMittenHand) {
        rightOpenHand.visible = Boolean(open);
        rightMittenHand.visible = !open;
      }
    },
  };
}

/**
 * First-Person POV Body & Articulated 3D Hands + Rounded iPhone Pro (Dynamic Island!)
 */
function createPOVRig(phoneTextures) {
  const rig = new THREE.Group();
  const suitMat = toonMat(0x2d3748, { steps: 2 });
  const cuffMat = toonMat(0xf1f5f9, { steps: 2 });
  const tieMat = toonMat(0x991b1b, { steps: 2 });
  const skinMat = toonMat(0xeec299, { steps: 2 });
  const titaniumMat = toonMat(0x1b2029, { steps: 2 });
  const rimMat = toonMat(0x3a4354, { steps: 2 });

  // Lower chest / suit jacket visible when pitching camera down
  const chest = outlinedMesh(
    new THREE.BoxGeometry(0.62, 0.48, 0.26),
    suitMat,
    { outline: 0.02, outlineColor: INK }
  );
  chest.position.set(0, -0.62, -0.22);
  rig.add(chest);

  const shirtV = outlinedMesh(
    new THREE.BoxGeometry(0.18, 0.28, 0.04),
    cuffMat,
    { outline: 0.012, outlineColor: INK }
  );
  shirtV.position.set(0, -0.46, -0.09);
  rig.add(shirtV);

  const tie = outlinedMesh(
    new THREE.BoxGeometry(0.065, 0.24, 0.045),
    tieMat,
    { outline: 0.01, outlineColor: INK }
  );
  tie.position.set(0, -0.48, -0.08);
  rig.add(tie);

  // ── LEFT ARM + SCULPTED 3D IPHONE PRO WITH DYNAMIC ISLAND ──────────────────
  // Mounting left hand + sleeve directly on phoneGroup guarantees zero gap/clipping in every pose!
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, -0.60, -0.10);
  rig.add(leftArmPivot);

  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0.11, 0.24, -0.52);
  phoneGroup.rotation.set(-0.16, 0.24, 0.14);
  leftArmPivot.add(phoneGroup);

  // Rounded-corner extruded iPhone Pro chassis (14.8 x 28.5 cm proportions)
  const phW = 0.148;
  const phH = 0.284;
  const phR = 0.023;
  const chassisGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(phW, phH, phR), {
    depth: 0.011,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.0022,
    bevelThickness: 0.0022,
  });
  chassisGeo.translate(0, 0, -0.0055);
  const phoneBody = outlinedMesh(chassisGeo, titaniumMat, { outline: 0.007, outlineColor: INK });
  phoneGroup.add(phoneBody);

  // Subtle metallic titanium side buttons (Action + Volume on left, Power on right)
  const volUp = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: INK });
  volUp.position.set(-phW * 0.5 - 0.003, 0.052, 0);
  const volDn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: INK });
  volDn.position.set(-phW * 0.5 - 0.003, 0.022, 0);
  const pwrBtn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.032, 0.005), rimMat, { outline: 0.002, outlineColor: INK });
  pwrBtn.position.set(phW * 0.5 + 0.003, 0.038, 0);
  phoneGroup.add(volUp, volDn, pwrBtn);

  // Rounded-corner Glass Screen with Dynamic Island!
  const screenMat = new THREE.MeshBasicMaterial({ map: phoneTextures.blank });
  const screenMesh = new THREE.Mesh(makeRoundedPlaneGeometry(phW - 0.012, phH - 0.012, phR - 0.005), screenMat);
  screenMesh.position.z = 0.0085;
  phoneGroup.add(screenMesh);

  // CLEAN ARTIFACT-FREE 3D LEFT HAND CRADLING THE IPHONE (ZERO ExtrudeGeometry crack lines!)
  const phoneHandGrp = new THREE.Group();
  phoneGroup.add(phoneHandGrp);

  // Smooth rounded palm behind the lower-left edge of the iPhone
  const lPalm = outlinedMesh(
    new THREE.SphereGeometry(0.044, 14, 12),
    skinMat,
    { outline: 0.0055, outlineColor: INK }
  );
  lPalm.scale.set(0.88, 1.22, 0.62);
  lPalm.position.set(-0.072, -0.064, -0.016);
  lPalm.rotation.set(0.10, 0.18, 0.22);
  phoneHandGrp.add(lPalm);

  // Single clean compact 3D thumb pad hugging ONLY the outer left bezel (ZERO overlap seam!)
  const lThumb = outlinedMesh(
    new THREE.CapsuleGeometry(0.0135, 0.038, 8, 12),
    skinMat,
    { outline: 0.005, outlineColor: INK }
  );
  lThumb.position.set(-0.076, -0.018, 0.011);
  lThumb.rotation.set(0.12, 0.10, -0.32);
  phoneHandGrp.add(lThumb);

  // 3 Neat Sculpted Fingertips wrapping cleanly around the RIGHT BEZEL of the iPhone!
  for (let i = 0; i < 3; i++) {
    const fTip = outlinedMesh(
      new THREE.CapsuleGeometry(0.011, 0.022, 8, 10),
      skinMat,
      { outline: 0.0048, outlineColor: INK }
    );
    fTip.position.set(phW * 0.5 + 0.002, -0.016 - i * 0.026, 0.005);
    fTip.rotation.set(0.0, 0.0, Math.PI * 0.46);
    phoneHandGrp.add(fTip);
  }

  // Smooth wrist -> crisp white dress shirt cuff -> tailored navy suit sleeve!
  const lWrist = outlinedMesh(
    new THREE.CylinderGeometry(0.028, 0.032, 0.046, 12),
    skinMat,
    { outline: 0.0055, outlineColor: INK }
  );
  lWrist.position.set(-0.092, -0.115, -0.014);
  lWrist.rotation.set(0.14, 0, -0.52);
  phoneHandGrp.add(lWrist);

  const lCuff = outlinedMesh(
    new THREE.CylinderGeometry(0.037, 0.041, 0.040, 12),
    cuffMat,
    { outline: 0.0065, outlineColor: INK }
  );
  lCuff.position.set(-0.114, -0.148, -0.010);
  lCuff.rotation.set(0.16, 0, -0.55);
  phoneHandGrp.add(lCuff);

  const lSleeve = outlinedMesh(
    new THREE.CylinderGeometry(0.045, 0.062, 0.36, 12),
    suitMat,
    { outline: 0.009, outlineColor: INK }
  );
  lSleeve.position.set(-0.222, -0.302, 0.028);
  lSleeve.rotation.set(0.20, 0, -0.55);
  phoneHandGrp.add(lSleeve);

  // ── RIGHT ARM WITH CLEAN NON-CLIPPING STRAP GRIP / FIST / OPEN REACH! ──────
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.36, -0.46, -0.10);
  rig.add(rightArmPivot);

  // Tailored tapered navy suit sleeve + clean dress shirt cuff
  const rSleeve = outlinedMesh(
    new THREE.CylinderGeometry(0.048, 0.068, 0.52, 12),
    suitMat,
    { outline: 0.011, outlineColor: INK }
  );
  rSleeve.position.set(-0.04, 0.36, -0.24);
  rSleeve.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rSleeve);

  const rCuff = outlinedMesh(
    new THREE.CylinderGeometry(0.042, 0.048, 0.048, 12),
    cuffMat,
    { outline: 0.008, outlineColor: INK }
  );
  rCuff.position.set(-0.125, 0.62, -0.33);
  rCuff.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rCuff);

  // Swappable clean 3D right hands!
  const rHandGrip = createSculptedHand3D(skinMat, 'grip_strap', 1.05);
  rHandGrip.position.set(-0.155, 0.69, -0.36);
  rHandGrip.rotation.set(0.12, -0.18, 0.22);
  rightArmPivot.add(rHandGrip);

  const rHandFist = createSculptedHand3D(skinMat, 'fist', 1.04);
  rHandFist.position.set(-0.155, 0.69, -0.36);
  rHandFist.rotation.set(0.32, -0.20, 0.25);
  rHandFist.visible = false;
  rightArmPivot.add(rHandFist);

  const rHandOpen = createSculptedHand3D(skinMat, 'open_reach', 1.12);
  rHandOpen.position.set(-0.155, 0.69, -0.36);
  rHandOpen.rotation.set(0.25, -0.25, 0.22);
  rHandOpen.visible = false;
  rightArmPivot.add(rHandOpen);

  // Strap ring positioned CLEANLY ABOVE the gripping hand (facing camera in X-Y plane, ZERO clipping through palm!)
  const heldStrapGroup = new THREE.Group();
  heldStrapGroup.position.set(-0.160, 0.775, -0.365);
  const heldStrapRing = outlinedMesh(
    new THREE.TorusGeometry(0.078, 0.015, 8, 22),
    toonMat(0xe5e7eb, { steps: 2 }),
    { outline: 0.008, outlineColor: INK }
  );
  heldStrapRing.rotation.set(0.06, -0.22, 0.14);
  heldStrapGroup.add(heldStrapRing);
  const heldStrapCord = outlinedMesh(
    new THREE.BoxGeometry(0.020, 0.38, 0.012),
    toonMat(0xd1d5db, { steps: 2 }),
    { outline: 0.007, outlineColor: INK }
  );
  heldStrapCord.position.set(-0.01, 0.25, 0);
  heldStrapGroup.add(heldStrapCord);
  rightArmPivot.add(heldStrapGroup);

  return {
    rig,
    leftArmPivot,
    rightArmPivot,
    phoneGroup,
    screenMat,
    heldStrapRing: heldStrapGroup,
    setPhoneAlert(isAlert) {
      screenMat.map = isAlert ? phoneTextures.alert : phoneTextures.blank;
    },
    setRightHandPose(pose) {
      rHandGrip.visible = pose === 'grip_strap';
      rHandFist.visible = pose === 'fist';
      rHandOpen.visible = pose === 'open_reach';
    },
  };
}

export class DontSmileBackStage {
  constructor(scene, renderer, camera) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;

    scene.background = new THREE.Color(0x0c0f16);

    // Bright flat fluorescent subway lighting (matching the crisp anime cel look)
    this.hemi = new THREE.HemisphereLight(0xf8fafc, 0x8b95a5, 1.55);
    scene.add(this.hemi);

    this.keyLight = new THREE.DirectionalLight(0xffffff, 1.05);
    this.keyLight.position.set(-1.5, 4.5, 1.5);
    scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xeef6ff, 0.65);
    this.fillLight.position.set(2.2, 3.2, -3.5);
    scene.add(this.fillLight);

    // Interior overhead cabin lights so seated faces on both sides stay crisp & bright
    this.cabinLightMid = new THREE.PointLight(0xffffff, 1.35, 11, 1.2);
    this.cabinLightMid.position.set(0, 2.38, 0.6);
    scene.add(this.cabinLightMid);

    this.cabinLightFront = new THREE.PointLight(0xffffff, 1.25, 11, 1.2);
    this.cabinLightFront.position.set(0, 2.38, -5.8);
    scene.add(this.cabinLightFront);

    this.faceTextures = createFaceTextures();
    this.phoneTextures = createPhoneScreenTextures();

    this._buildSubwayCar();
    this._buildExteriorWorld();
    this._buildCast();

    // Attach POV body/arms rig to the camera!
    this.pov = createPOVRig(this.phoneTextures);
    this.camera.add(this.pov.rig);
    this.scene.add(this.camera);
  }

  _buildSubwayCar() {
    this.carGroup = new THREE.Group();
    this.scene.add(this.carGroup);

    const wallMat = toonMat(0xe2e5eb, { steps: 2 });
    const ceilingMat = toonMat(0xedf0f5, { steps: 2 });
    const floorMat = toonMat(0x4a505a, { steps: 2 });
    const seatGreen = toonMat(0x4ea35d, { steps: 2 });
    const seatOrange = toonMat(0xe07b39, { steps: 2 });
    const poleMat = toonMat(0xd1d5db, { steps: 2 });
    const darkTrim = toonMat(0x272c35, { steps: 2 });

    // Floor (Z from -8.8 to +11.5)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 21.0), floorMat);
    floor.position.set(0, -0.07, 1.2);
    this.carGroup.add(floor);

    // Yellow safety strip near doors
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.01, 19.5), toonMat(0xd4b242, { steps: 2 }));
      strip.position.set(sx * 1.48, 0.006, 1.2);
      this.carGroup.add(strip);
    }

    // Arched Ceiling Shell + Ribs (look INCREDIBLE in fisheye!)
    const ceiling = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.16, 21.0), ceilingMat);
    ceiling.position.set(0, 2.68, 1.2);
    this.carGroup.add(ceiling);

    // Overhead fluorescent light tubes
    this.lightTubeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (const sx of [-0.58, 0.58]) {
      for (let z = -7.2; z <= 9.6; z += 2.8) {
        const tube = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 1.9), this.lightTubeMat);
        tube.position.set(sx, 2.58, z);
        this.carGroup.add(tube);
      }
    }

    // Curved overhead rib arches & handrail pipes along the car
    for (let z = -7.8; z <= 10.2; z += 2.25) {
      const rib = outlinedMesh(
        new THREE.BoxGeometry(3.32, 0.06, 0.07),
        wallMat,
        { outline: 0.012, outlineColor: INK }
      );
      rib.position.set(0, 2.55, z);
      this.carGroup.add(rib);
    }

    // Twin overhead handrail bars + hanging straps!
    for (const sx of [-0.88, 0.88]) {
      const rail = outlinedMesh(
        new THREE.CylinderGeometry(0.022, 0.022, 18.8, 8),
        poleMat,
        { outline: 0.01, outlineColor: INK }
      );
      rail.rotation.x = Math.PI * 0.5;
      rail.position.set(sx, 2.24, 1.2);
      this.carGroup.add(rail);

      for (let z = -6.8; z <= 9.2; z += 1.05) {
        const strapGrp = new THREE.Group();
        strapGrp.position.set(sx, 2.24, z);
        const cord = outlinedMesh(
          new THREE.BoxGeometry(0.025, 0.24, 0.018),
          toonMat(0xd1d5db, { steps: 2 }),
          { outline: 0.008, outlineColor: INK }
        );
        cord.position.y = -0.12;
        strapGrp.add(cord);

        const ring = outlinedMesh(
          new THREE.TorusGeometry(0.075, 0.016, 8, 16),
          toonMat(0xf1f5f9, { steps: 2 }),
          { outline: 0.009, outlineColor: INK }
        );
        ring.position.y = -0.30;
        ring.rotation.y = Math.PI * 0.5;
        strapGrp.add(ring);
        this.carGroup.add(strapGrp);
      }
    }

    // Hanging overhead ad placards (classic Tokyo/Metro visual flavor)
    const adTex1 = makeCanvasTexture(256, 128, (ctx, W, H) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#a78bfa'; ctx.fillRect(0, 0, W, 38);
      ctx.fillStyle = '#86efac'; ctx.fillRect(16, 56, W - 32, 24);
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(16, 92, W * 0.6, 16);
    });
    const adTex2 = makeCanvasTexture(256, 128, (ctx, W, H) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#38bdf8'; ctx.fillRect(0, 0, W, 42);
      ctx.fillStyle = '#fde047'; ctx.fillRect(16, 62, W - 32, 26);
    });
    for (const [z, tex] of [[-4.2, adTex1], [2.2, adTex2], [6.6, adTex1]]) {
      const ad = outlinedMesh(
        new THREE.BoxGeometry(1.15, 0.44, 0.022),
        new THREE.MeshBasicMaterial({ map: tex }),
        { outline: 0.012, outlineColor: INK }
      );
      ad.position.set(0, 2.26, z);
      this.carGroup.add(ad);
    }

    // Side Walls with large window cutouts & sliding doors!
    this.rightDoorLeft = null;
    this.rightDoorRight = null;

    const buildWallSide = (side) => {
      const wx = side * 1.66;
      // Lower skirt panel along entire wall (y=0..0.95)
      const lower = outlinedMesh(
        new THREE.BoxGeometry(0.12, 0.96, 20.4),
        wallMat,
        { outline: 0.015, outlineColor: INK }
      );
      lower.position.set(wx, 0.48, 1.2);
      this.carGroup.add(lower);

      // Upper header panel above windows (y=2.05..2.65)
      const upper = outlinedMesh(
        new THREE.BoxGeometry(0.12, 0.62, 20.4),
        wallMat,
        { outline: 0.015, outlineColor: INK }
      );
      upper.position.set(wx, 2.36, 1.2);
      this.carGroup.add(upper);

      // Vertical window pillars (leaving open glass sections & main door bay around Z=-2.4..-0.8!)
      const pillarZs = [-8.4, -5.6, -3.2, -0.6, 2.4, 5.4, 8.4, 11.0];
      for (const pz of pillarZs) {
        const pillar = outlinedMesh(
          new THREE.BoxGeometry(0.14, 1.18, 0.42),
          wallMat,
          { outline: 0.016, outlineColor: INK }
        );
        pillar.position.set(wx, 1.50, pz);
        this.carGroup.add(pillar);
      }

      // Bench seats (normal green in middle/back, orange priority seats near front cab!)
      const seatSpans = [
        { z: -7.0, len: 2.35, mat: seatOrange },
        { z: 0.9, len: 2.65, mat: seatGreen },
        { z: 3.9, len: 2.65, mat: seatGreen },
        { z: 6.9, len: 2.65, mat: seatGreen },
      ];
      for (const sp of seatSpans) {
        const cushion = outlinedMesh(
          new THREE.BoxGeometry(0.56, 0.16, sp.len),
          sp.mat,
          { outline: 0.018, outlineColor: INK }
        );
        cushion.position.set(side * 1.34, 0.46, sp.z);
        this.carGroup.add(cushion);

        const backrest = outlinedMesh(
          new THREE.BoxGeometry(0.14, 0.48, sp.len),
          sp.mat,
          { outline: 0.018, outlineColor: INK }
        );
        backrest.position.set(side * 1.56, 0.74, sp.z);
        this.carGroup.add(backrest);

        // Seat metal end-partition pole
        for (const ez of [-sp.len * 0.5, sp.len * 0.5]) {
          const vPole = outlinedMesh(
            new THREE.CylinderGeometry(0.022, 0.022, 2.25, 8),
            poleMat,
            { outline: 0.01, outlineColor: INK }
          );
          vPole.position.set(side * 1.06, 1.12, sp.z + ez);
          this.carGroup.add(vPole);
        }
      }
    };
    buildWallSide(-1);
    buildWallSide(1);

    // Animated Sliding Doors at the right-side Central Station door bay (Z = -1.9)
    const buildDoorLeaf = (zCenter) => {
      const leaf = new THREE.Group();
      leaf.position.set(1.62, 0, zCenter);
      const bot = outlinedMesh(new THREE.BoxGeometry(0.08, 0.96, 0.88), wallMat, { outline: 0.014, outlineColor: INK });
      bot.position.y = 0.48;
      const top = outlinedMesh(new THREE.BoxGeometry(0.08, 0.22, 0.88), wallMat, { outline: 0.014, outlineColor: INK });
      top.position.y = 1.98;
      const sideA = outlinedMesh(new THREE.BoxGeometry(0.08, 0.92, 0.12), wallMat, { outline: 0.012, outlineColor: INK });
      sideA.position.set(0, 1.42, -0.38);
      const sideB = outlinedMesh(new THREE.BoxGeometry(0.08, 0.92, 0.12), wallMat, { outline: 0.012, outlineColor: INK });
      sideB.position.set(0, 1.42, 0.38);
      // Dark window trim frame
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.92, 0.025),
        darkTrim
      );
      frame.position.set(0, 1.42, 0.44);
      leaf.add(bot, top, sideA, sideB, frame);
      this.carGroup.add(leaf);
      return leaf;
    };
    this.rightDoorFront = buildDoorLeaf(-2.36);
    this.rightDoorBack = buildDoorLeaf(-1.44);

    // Overhead LED Next-Station Display above right door!
    this.ledCentralTex = makeCanvasTexture(384, 72, (ctx, W, H) => {
      ctx.fillStyle = '#090b10'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#f59e0b';
      ctx.font = '800 32px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('NEXT: CENTRAL', W * 0.5, H * 0.52);
    });
    this.ledEndTex = makeCanvasTexture(384, 72, (ctx, W, H) => {
      ctx.fillStyle = '#090b10'; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#ef4444';
      ctx.font = '800 30px monospace';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('NEXT: END OF LINE', W * 0.5, H * 0.52);
    });
    this.ledMat = new THREE.MeshBasicMaterial({ map: this.ledCentralTex });
    const ledBox = outlinedMesh(
      new THREE.BoxGeometry(0.08, 0.24, 1.25),
      darkTrim,
      { outline: 0.012, outlineColor: INK }
    );
    ledBox.position.set(1.56, 2.26, -1.9);
    this.carGroup.add(ledBox);
    const ledFace = new THREE.Mesh(new THREE.PlaneGeometry(1.14, 0.18), this.ledMat);
    ledFace.position.set(1.515, 2.26, -1.9);
    ledFace.rotation.y = -Math.PI * 0.5;
    this.carGroup.add(ledFace);

    // FRONT BULKHEAD & CONDUCTOR CAB DOOR (Z = -8.6) — Key Foreshadowing & Climax!
    const frontLeftWall = outlinedMesh(new THREE.BoxGeometry(1.12, 2.7, 0.16), wallMat, { outline: 0.016, outlineColor: INK });
    frontLeftWall.position.set(-1.12, 1.35, -8.6);
    const frontRightWall = outlinedMesh(new THREE.BoxGeometry(1.12, 2.7, 0.16), wallMat, { outline: 0.016, outlineColor: INK });
    frontRightWall.position.set(1.12, 1.35, -8.6);
    const frontHeader = outlinedMesh(new THREE.BoxGeometry(1.2, 0.62, 0.16), wallMat, { outline: 0.016, outlineColor: INK });
    frontHeader.position.set(0, 2.40, -8.6);
    this.carGroup.add(frontLeftWall, frontRightWall, frontHeader);

    // Cab Door frame (lower panel + open glass window so you can clearly see inside!)
    const cabDoorBot = outlinedMesh(new THREE.BoxGeometry(1.06, 1.05, 0.12), toonMat(0xcbd1dc, { steps: 2 }), { outline: 0.016, outlineColor: INK });
    cabDoorBot.position.set(0, 0.525, -8.56);
    const cabFrameL = outlinedMesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), toonMat(0xcbd1dc, { steps: 2 }), { outline: 0.014, outlineColor: INK });
    cabFrameL.position.set(-0.48, 1.58, -8.56);
    const cabFrameR = outlinedMesh(new THREE.BoxGeometry(0.14, 1.08, 0.14), toonMat(0xcbd1dc, { steps: 2 }), { outline: 0.014, outlineColor: INK });
    cabFrameR.position.set(0.48, 1.58, -8.56);
    const cabFrameT = outlinedMesh(new THREE.BoxGeometry(1.06, 0.12, 0.14), toonMat(0xcbd1dc, { steps: 2 }), { outline: 0.014, outlineColor: INK });
    cabFrameT.position.set(0, 2.08, -8.56);
    this.carGroup.add(cabDoorBot, cabFrameL, cabFrameR, cabFrameT);

    // Dark Cab Interior Room behind the glass window (Z = -8.7 to -10.8)
    const cabBg = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 2.7, 2.2),
      toonMat(0x283040, { steps: 2, side: THREE.BackSide })
    );
    cabBg.position.set(0, 1.35, -9.8);
    this.carGroup.add(cabBg);

    // Subtle glass tint pane on cab door
    const cabGlass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.84, 0.96),
      new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.16, depthWrite: false })
    );
    cabGlass.position.set(0, 1.56, -8.52);
    this.carGroup.add(cabGlass);

    // Back bulkhead wall (Z = +11.4)
    const backWall = outlinedMesh(new THREE.BoxGeometry(3.4, 2.7, 0.2), wallMat, { outline: 0.016, outlineColor: INK });
    backWall.position.set(0, 1.35, 11.4);
    this.carGroup.add(backWall);
  }

  _buildExteriorWorld() {
    this.exteriorGroup = new THREE.Group();
    this.scene.add(this.exteriorGroup);

    // Moving dark tunnel walls & pillars (repeats seamlessly while train moves)
    this.tunnelGroup = new THREE.Group();
    this.exteriorGroup.add(this.tunnelGroup);
    const tunnelWallMat = toonMat(0x1f2430, { steps: 2 });
    const tunnelPillarMat = toonMat(0x3a4252, { steps: 2 });

    for (const sx of [-1, 1]) {
      const tWall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.2, 70), tunnelWallMat);
      tWall.position.set(sx * 4.8, 1.8, 0);
      this.tunnelGroup.add(tWall);

      for (let z = -30; z <= 30; z += 4.5) {
        const pil = outlinedMesh(new THREE.BoxGeometry(0.45, 4.5, 0.55), tunnelPillarMat, { outline: 0.02, outlineColor: INK });
        pil.position.set(sx * 3.8, 1.8, z);
        this.tunnelGroup.add(pil);
      }
    }

    // CENTRAL STATION PLATFORM (slides into alignment at X > +1.7 when train arrives at Central!)
    this.stationGroup = new THREE.Group();
    this.exteriorGroup.add(this.stationGroup);

    const platFloor = new THREE.Mesh(new THREE.BoxGeometry(5.5, 0.2, 28), toonMat(0x9ca3af, { steps: 2 }));
    platFloor.position.set(4.5, -0.05, 0);
    this.stationGroup.add(platFloor);

    const platWall = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4.2, 28), toonMat(0xd6dae2, { steps: 2 }));
    platWall.position.set(6.2, 2.0, 0);
    this.stationGroup.add(platWall);

    // Iconic Station Name Signboard ("CENTRAL") visible straight through the open door & windows
    const signTex = makeCanvasTexture(384, 160, (ctx, W, H) => {
      ctx.fillStyle = '#f8fafc'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#14161c'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
      ctx.fillStyle = '#111827';
      ctx.font = '900 52px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('CENTRAL', W * 0.5, H * 0.44);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(28, H * 0.72, W - 56, 20);
    });
    for (const sz of [-3.2, 0.6]) {
      const sign = outlinedMesh(
        new THREE.BoxGeometry(0.08, 0.72, 1.75),
        new THREE.MeshBasicMaterial({ map: signTex }),
        { outline: 0.015, outlineColor: INK }
      );
      sign.position.set(5.95, 1.85, sz);
      this.stationGroup.add(sign);
    }

    // Frozen gray platform commuters waiting silently
    this.platformNpcs = [];
    const platCoords = [
      [3.9, -4.4, 0x6b7280],
      [4.2, -0.2, 0x525a66],
      [3.7, 2.2, 0x64748b],
      [4.5, 4.4, 0x5b6472],
    ];
    for (const [px, pz, shirt] of platCoords) {
      const npc = createSubwayCharacter(this.faceTextures, {
        skinColor: 0x98a0ac,
        shirtColor: shirt,
        seated: false,
        hasPhone: true,
        initialFace: 'infected_blank',
      });
      npc.root.position.set(px, 0, pz);
      npc.root.rotation.y = -Math.PI * 0.5;
      this.stationGroup.add(npc.root);
      this.platformNpcs.push(npc);
    }

    // THE RED-COAT PLATFORM FIGURE (instant visual focal point, teleports right against glass!)
    this.redCoatNpc = createSubwayCharacter(this.faceTextures, {
      skinColor: 0x98a0ac,
      shirtColor: 0xd93636,
      pantsColor: 0x262932,
      hairStyle: 'short',
      seated: false,
      hasPhone: false,
      initialFace: 'infected_red',
    });
    this.redCoatNpc.root.position.set(3.35, 0, -1.85);
    this.redCoatNpc.root.rotation.y = -Math.PI * 0.5;
    this.stationGroup.add(this.redCoatNpc.root);
  }

  _buildCast() {
    this.castGroup = new THREE.Group();
    this.scene.add(this.castGroup);

    // 1. THE GIRL IN THE YELLOW RAINCOAT / HAT (Companion standing beside MC)
    this.girl = createSubwayCharacter(this.faceTextures, {
      skinColor: 0xf7cea6,
      shirtColor: 0xfef9c3, // Bright warm cream/yellow raincoat top
      pantsColor: 0x2b4c7e,
      hairStyle: 'yellow_hat',
      scale: 0.76,
      seated: false,
      hasPhone: false,
      initialFace: 'girl_calm',
    });
    this.girl.root.position.set(-0.36, 0, 1.38);
    this.girl.root.rotation.y = Math.PI - 0.35;
    this.castGroup.add(this.girl.root);

    // 2. HERO SEATED PAIR DIRECTLY ACROSS FROM MC (Right Bench around Z = 0.25..1.15)
    // Green-jacket guy (NORMAL at start -> smiles politely -> INFECTED at ~0:05.8!)
    this.victimNpc = createSubwayCharacter(this.faceTextures, {
      skinColor: 0xf2c69c,
      shirtColor: 0x5c7c5a,
      pantsColor: 0x2d323b,
      hairStyle: 'short',
      seated: true,
      hasPhone: true,
      initialFace: 'normal',
    });
    this.victimNpc.root.position.set(1.24, 0, 0.35);
    this.victimNpc.root.rotation.y = -Math.PI * 0.5;
    this.castGroup.add(this.victimNpc.root);

    // Infected Woman sitting right next to him, already staring sideways at him!
    this.womanNpc = createSubwayCharacter(this.faceTextures, {
      skinColor: 0x959da9,
      shirtColor: 0x7a6870,
      pantsColor: 0x3b404c,
      hairColor: 0x4a352c,
      hairStyle: 'bob',
      seated: true,
      hasPhone: true,
      initialFace: 'infected_red',
    });
    this.womanNpc.root.position.set(1.24, 0, 1.15);
    this.womanNpc.root.rotation.y = -Math.PI * 0.5;
    this.castGroup.add(this.womanNpc.root);

    // 3. BACKGROUND SEATED INFECTED RIDERS (left & right benches further down car)
    this.bgSeated = [];
    const seatedSpecs = [
      { x: -1.24, z: 0.65, rot: Math.PI * 0.5, shirt: 0x6b7280, hair: 'short' },
      { x: -1.24, z: 1.55, rot: Math.PI * 0.5, shirt: 0x737b87, hair: 'bob' },
      { x: 1.24, z: 3.4, rot: -Math.PI * 0.5, shirt: 0x5a6270, hair: 'short' },
      { x: 1.24, z: 4.3, rot: -Math.PI * 0.5, shirt: 0x6b7280, hair: 'bob' },
      { x: -1.24, z: 3.6, rot: Math.PI * 0.5, shirt: 0x606875, hair: 'short' },
      { x: -1.24, z: -6.8, rot: Math.PI * 0.5, shirt: 0x58606d, hair: 'short' }, // lone front rider
    ];
    for (const s of seatedSpecs) {
      const npc = createSubwayCharacter(this.faceTextures, {
        skinColor: 0x98a0ac,
        shirtColor: s.shirt,
        hairStyle: s.hair,
        seated: true,
        hasPhone: true,
        initialFace: 'infected_blank',
      });
      npc.root.position.set(s.x, 0, s.z);
      npc.root.rotation.y = s.rot;
      this.castGroup.add(npc.root);
      this.bgSeated.push(npc);
    }

    // 4. STANDING CROWD IN THE BACK AISLE (The Weeping-Angel Swarm!)
    this.crowdNpcs = [];
    const crowdSpecs = [
      { baseX: -0.45, baseZ: 3.8, shirt: 0x6b7280, hair: 'short' },
      { baseX: 0.42, baseZ: 4.3, shirt: 0x59616e, hair: 'bob' },
      { baseX: -0.10, baseZ: 5.1, shirt: 0x737b88, hair: 'short' },
      { baseX: -0.62, baseZ: 5.7, shirt: 0x525a66, hair: 'bob' },
      { baseX: 0.55, baseZ: 6.1, shirt: 0x646d7a, hair: 'short' },
      { baseX: 0.05, baseZ: 6.8, shirt: 0x5d6673, hair: 'short' },
      { baseX: -0.50, baseZ: 7.4, shirt: 0x6e7682, hair: 'bob' },
      { baseX: 0.45, baseZ: 7.9, shirt: 0x555d69, hair: 'short' },
    ];
    for (const c of crowdSpecs) {
      const npc = createSubwayCharacter(this.faceTextures, {
        skinColor: 0x98a0ac,
        shirtColor: c.shirt,
        hairStyle: c.hair,
        seated: false,
        hasPhone: true,
        initialFace: 'infected_blank',
      });
      npc.baseX = c.baseX;
      npc.baseZ = c.baseZ;
      npc.root.position.set(c.baseX, 0, c.baseZ);
      npc.root.rotation.y = Math.PI; // Facing toward front of car (-Z)
      this.castGroup.add(npc.root);
      this.crowdNpcs.push(npc);
    }

    // 5. THE METRO GUARD / CONDUCTOR INSIDE THE FRONT CAB (Hidden until climax!)
    this.guardNpc = createSubwayCharacter(this.faceTextures, {
      skinColor: 0xd8c2ab,
      shirtColor: 0x1e3a5f,
      pantsColor: 0x17253b,
      hairStyle: 'guard_cap',
      seated: false,
      hasPhone: false,
      initialFace: 'guard_shadow',
    });
    this.guardNpc.root.position.set(0, -0.05, -9.25);
    this.guardNpc.root.rotation.y = 0; // Facing +Z out the cab door window
    this.guardNpc.root.visible = false; // EMPTY AT 0:12 FORESHADOWING!
    this.castGroup.add(this.guardNpc.root);
  }

  evaluateBeat(beat, localTime, globalTime, frameIndex = 0) {
    const dur = Math.max(0.05, (beat.end ?? 50) - (beat.start ?? 0));
    const u = clamp01(localTime / dur);
    const fIdx = clamp(frameIndex, 0, LIPSYNC.frames - 1);
    const girlOpen = LIPSYNC.girl[fIdx] || 0;
    const guardOpen = LIPSYNC.guard[fIdx] || 0;

    // ── 1. CAMERA POV POSITION, LOOK & FISHEYE WIDE FOV ──────────────────────
    const camCfg = beat.povCam || {};
    const ease = camCfg.easing === 'easeInOutCubic' ? easeInOutCubic(u) : easeOutCubic(u);

    let camPos = camCfg.pos || [0, 1.56, 0.25];
    if (camCfg.startPos && camCfg.endPos) {
      camPos = [
        lerp(camCfg.startPos[0], camCfg.endPos[0], ease),
        lerp(camCfg.startPos[1], camCfg.endPos[1], ease),
        lerp(camCfg.startPos[2], camCfg.endPos[2], ease),
      ];
    }

    let lookAt = camCfg.look || [1.2, 1.15, 0.65];
    if (camCfg.startLook && camCfg.endLook) {
      lookAt = [
        lerp(camCfg.startLook[0], camCfg.endLook[0], ease),
        lerp(camCfg.startLook[1], camCfg.endLook[1], ease),
        lerp(camCfg.startLook[2], camCfg.endLook[2], ease),
      ];
    }

    // Subtle subway car sway + handheld POV breathing
    const moving = beat.trainSpeed ?? 1.0;
    const swayX = Math.sin(globalTime * 2.9) * 0.012 * moving + Math.sin(globalTime * 1.3) * 0.006;
    const swayY = Math.abs(Math.sin(globalTime * 5.8)) * 0.008 * moving + Math.sin(globalTime * 2.1) * 0.005;
    const sprintBob = beat.sprintBob ? Math.abs(Math.sin(localTime * 14.0)) * 0.065 : 0;

    this.camera.fov = camCfg.fov ?? 96;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(camPos[0] + swayX, camPos[1] + swayY + sprintBob, camPos[2]);
    this.camera.lookAt(lookAt[0], lookAt[1], lookAt[2]);

    // ── 2. POV ARMS & PHONE CHOREOGRAPHY ─────────────────────────────────────
    const armMode = beat.armMode || 'hold_strap';
    this.pov.setPhoneAlert(Boolean(beat.phoneAlert));

    if (armMode === 'hold_strap') {
      this.pov.rightArmPivot.visible = true;
      this.pov.heldStrapRing.visible = true;
      this.pov.setRightHandPose('grip_strap');
      // Positioned cleanly in upper-right frame (matches reference 00:00 framing!)
      this.pov.rightArmPivot.position.set(0.35, -0.44, -0.10);
      this.pov.rightArmPivot.rotation.set(0, 0, 0);
      // Tucked neatly in lower-left corner so seated faces are 100% clear!
      this.pov.leftArmPivot.position.set(-0.42, -0.60, -0.10);
      this.pov.leftArmPivot.rotation.set(0, 0, 0);
      this.pov.phoneGroup.position.set(0.11, 0.24, -0.54);
      this.pov.phoneGroup.rotation.set(-0.16, 0.24, 0.14);
    } else if (armMode === 'phone_closeup') {
      // Raise iPhone straight into DEAD CENTER foreground so Dynamic Island & Emergency Alert are 100% crisp!
      const lift = beat.phoneAlreadyUp ? 1.0 : smoothRange(0.0, 0.22, u);
      this.pov.rightArmPivot.visible = true;
      this.pov.heldStrapRing.visible = true;
      this.pov.setRightHandPose('grip_strap');
      this.pov.rightArmPivot.position.set(0.42, -0.46, -0.10);
      this.pov.rightArmPivot.rotation.set(0, 0, -0.06);
      this.pov.leftArmPivot.position.set(lerp(-0.42, -0.11, lift), lerp(-0.60, -0.29, lift), lerp(-0.10, 0.11, lift));
      this.pov.leftArmPivot.rotation.set(0, 0, 0);
      this.pov.phoneGroup.position.set(0.11, 0.24, -0.52);
      this.pov.phoneGroup.rotation.set(lerp(-0.16, -0.01, lift), lerp(0.24, 0.0, lift), lerp(0.14, 0.0, lift));
    } else if (armMode === 'sprint_run') {
      // Visible rhythmic foreground running swing in lower-left & lower-right corners!
      this.pov.rightArmPivot.visible = true;
      this.pov.heldStrapRing.visible = false;
      this.pov.setRightHandPose('fist');
      this.pov.leftArmPivot.visible = true;
      const pump = Math.sin(localTime * 14.0);
      this.pov.rightArmPivot.position.set(0.40, -0.78 + pump * 0.07, -0.02 + pump * 0.06);
      this.pov.rightArmPivot.rotation.set(-0.46 + pump * 0.16, 0.08, -0.14);
      this.pov.leftArmPivot.position.set(-0.40, -0.66 - pump * 0.07, -0.06 - pump * 0.05);
      this.pov.leftArmPivot.rotation.set(0.06 - pump * 0.12, 0, 0);
      this.pov.phoneGroup.position.set(0.11, 0.22, -0.54);
      this.pov.phoneGroup.rotation.set(-0.18, 0.28, 0.16);
    } else if (armMode === 'front_stand') {
      // Standing in front of cab door right after sprint — right hand lowered naturally
      this.pov.rightArmPivot.visible = false;
      this.pov.heldStrapRing.visible = false;
      this.pov.leftArmPivot.visible = true;
      this.pov.leftArmPivot.position.set(-0.46, -0.68, -0.08);
      this.pov.leftArmPivot.rotation.set(0.04, 0, 0);
      this.pov.phoneGroup.position.set(0.11, 0.22, -0.54);
      this.pov.phoneGroup.rotation.set(-0.16, 0.24, 0.14);
    } else if (armMode === 'reach_hand') {
      // MC's sculpted 5-finger 3D right hand reaches DIRECTLY TOWARD THE GIRL'S OUTSTRETCHED HAND (center-right)!
      const reachU = smoothRange(0.18, 0.85, u);
      const tremble = Math.sin(globalTime * 22.0) * 0.006;
      this.pov.rightArmPivot.visible = true;
      this.pov.heldStrapRing.visible = false;
      this.pov.setRightHandPose('open_reach');
      this.pov.leftArmPivot.visible = false;
      // Aims cleanly toward center-right where Girl's extended right hand waits!
      this.pov.rightArmPivot.position.set(lerp(0.46, 0.35, reachU) + tremble, lerp(-0.88, -0.68, reachU), lerp(-0.04, -0.14, reachU));
      this.pov.rightArmPivot.rotation.set(lerp(-0.82, -0.48, reachU), 0.12, lerp(-0.06, 0.04, reachU));
    } else if (armMode === 'hide_all') {
      this.pov.rightArmPivot.visible = false;
      this.pov.heldStrapRing.visible = false;
      this.pov.leftArmPivot.visible = false;
    }

    // Ensure leftArmPivot visible for standard modes
    if (armMode === 'hold_strap' || armMode === 'phone_closeup') {
      this.pov.leftArmPivot.visible = true;
    }

    // ── 3. EXTERIOR TUNNEL & CENTRAL STATION MOVEMENT ────────────────────────
    const tunnelSpeed = 14.0 * moving;
    this.tunnelGroup.position.z = ((globalTime * tunnelSpeed) % 4.5);

    const stationMode = beat.stationMode || 'tunnel';
    if (stationMode === 'tunnel') {
      this.stationGroup.visible = false;
      this.tunnelGroup.visible = true;
    } else if (stationMode === 'arriving') {
      this.stationGroup.visible = true;
      this.tunnelGroup.visible = false;
      this.stationGroup.position.z = lerp(-14.0, 0.0, easeOutCubic(u));
    } else if (stationMode === 'stopped') {
      this.stationGroup.visible = true;
      this.tunnelGroup.visible = false;
      this.stationGroup.position.z = 0.0;
    } else if (stationMode === 'departing') {
      this.stationGroup.visible = true;
      this.tunnelGroup.visible = false;
      this.stationGroup.position.z = lerp(0.0, 14.0, easeInOutCubic(u));
    }

    // Sliding Right Doors
    const doorOpen = clamp01(beat.doorOpen ?? 0);
    const doorSlide = beat.doorAnim === 'open'
      ? smoothRange(0.0, 0.45, u)
      : beat.doorAnim === 'close'
        ? 1.0 - smoothRange(0.0, 0.45, u)
        : doorOpen;
    this.rightDoorFront.position.z = -2.36 - doorSlide * 0.72;
    this.rightDoorBack.position.z = -1.44 + doorSlide * 0.72;

    // LED Station Sign
    this.ledMat.map = beat.ledEnd ? this.ledEndTex : this.ledCentralTex;

    // Red-Coat Figure Position (far on platform -> teleported RIGHT AGAINST THE GLASS!)
    if (beat.redCoatClose) {
      this.redCoatNpc.root.position.set(2.02, 0, -1.85);
      this.redCoatNpc.headPivot.rotation.set(0, 0, 0);
    } else {
      this.redCoatNpc.root.position.set(3.45, 0, -1.85);
      this.redCoatNpc.headPivot.rotation.set(0, 0, 0);
    }

    // ── 4. HERO CAST ACTING (VICTIM INFECTION, WOMAN, GIRL, GUARD, CROWD) ────
    // Victim (Green-jacket guy) & Woman across from MC
    const vState = beat.victimState || 'normal_down';
    if (vState === 'normal_down') {
      this.victimNpc.setSkin(0xf2c69c);
      this.victimNpc.setFace('normal');
      this.victimNpc.headPivot.rotation.set(0.20, 0.05, 0);
      this.womanNpc.setInfected(true);
      this.womanNpc.headPivot.rotation.set(0.02, 1.05, 0); // Staring sideways right at him!
    } else if (vState === 'infecting') {
      // 0..0.46 looks up and turns toward woman with awkward polite smile -> 0.48 SNAP INFECTED!
      if (u < 0.48) {
        const turnU = smoothRange(0.05, 0.42, u);
        this.victimNpc.setSkin(0xf2c69c);
        this.victimNpc.setFace(u > 0.22 ? 'polite_smile' : 'normal');
        this.victimNpc.headPivot.rotation.set(lerp(0.20, 0.02, turnU), lerp(0.05, -0.82, turnU), 0);
      } else {
        this.victimNpc.setInfected(true);
        this.victimNpc.headPivot.rotation.set(0.02, -0.82, 0);
      }
      this.womanNpc.setInfected(true);
      this.womanNpc.headPivot.rotation.set(0.02, 1.05, 0);
    } else if (vState === 'infected_pair') {
      this.victimNpc.setInfected(true);
      this.victimNpc.headPivot.rotation.set(0.02, -0.82, 0);
      this.womanNpc.setInfected(true);
      this.womanNpc.headPivot.rotation.set(0.02, 1.05, 0);
    } else if (vState === 'snap_at_camera') {
      // Directly behind MC's raised phone! At u >= 0.46 BOTH snap straight at MC!
      const snapped = u >= 0.46;
      this.victimNpc.setInfected(true);
      this.womanNpc.setInfected(true);
      if (!snapped) {
        this.victimNpc.headPivot.rotation.set(0.02, -0.82, 0);
        this.womanNpc.headPivot.rotation.set(0.02, 1.02, 0);
      } else {
        this.victimNpc.headPivot.rotation.set(-0.08, 0.08, 0);
        this.womanNpc.headPivot.rotation.set(-0.08, -0.18, 0);
      }
    } else if (vState === 'stare_at_camera') {
      this.victimNpc.setInfected(true);
      this.womanNpc.setInfected(true);
      this.victimNpc.headPivot.rotation.set(-0.08, 0.08, 0);
      this.womanNpc.headPivot.rotation.set(-0.08, -0.18, 0);
    }

    // Girl in Yellow Hat positioning, lip-sync & acting (100% spatial consistency!)
    const gMode = beat.girlMode || 'beside_mc';
    const gPrefix = beat.girlUrgent ? 'girl_urgent' : 'girl_calm';
    const gMouthSuffix = girlOpen > 0.65 ? '_3' : girlOpen > 0.35 ? '_2' : girlOpen > 0.08 ? '_1' : '';
    this.girl.setFace(`${gPrefix}${gMouthSuffix}`);

    if (gMode === 'hidden_behind') {
      // Running right behind MC during sprint (NO teleported tiny girl ahead at cab door!)
      this.girl.root.visible = false;
      this.girl.setReachHand(false);
    } else if (gMode === 'beside_mc') {
      this.girl.root.visible = true;
      this.girl.setReachHand(false);
      this.girl.root.position.set(-0.42, 0, 1.25);
      this.girl.root.rotation.y = Math.PI - 0.35;
      this.girl.headPivot.rotation.set(-0.32, 0.08, 0);
      if (beat.girlGesture === 'point_front') {
        this.girl.rightArmPivot.rotation.set(-0.85, 0.25, -0.25);
        this.girl.leftArmPivot.rotation.set(0, 0, 0);
      } else if (beat.girlGesture === 'warn_hands') {
        this.girl.rightArmPivot.rotation.set(-0.82, 0, -0.18);
        this.girl.leftArmPivot.rotation.set(-0.82, 0, 0.18);
      } else {
        this.girl.leftArmPivot.rotation.set(0, 0, 0);
        this.girl.rightArmPivot.rotation.set(0, 0, 0);
      }
    } else if (gMode === 'run_up_beside') {
      // Steps right into frame on the left beside the front cab door looking straight up at MC!
      this.girl.root.visible = true;
      this.girl.setReachHand(false);
      const runU = smoothRange(0.0, 0.16, u);
      const runBob = runU < 0.98 ? Math.abs(Math.sin(localTime * 16.0)) * 0.06 : 0;
      this.girl.root.position.set(lerp(-0.92, -0.55, runU), runBob, lerp(-6.75, -7.28, runU));
      this.girl.root.rotation.y = 0.52;
      this.girl.headPivot.rotation.set(-0.26, -0.06, 0);
      this.girl.rightArmPivot.rotation.set(-0.78, 0, -0.18);
      this.girl.leftArmPivot.rotation.set(-0.78, 0, 0.18);
    } else if (gMode === 'side_door_reach') {
      // Cleanly facing MC against the right wall — right arm & open 5-finger hand reaching STRAIGHT AT MC!
      this.girl.root.visible = true;
      this.girl.setReachHand(true);
      this.girl.root.position.set(0.68, 0, -5.95);
      this.girl.root.rotation.y = -Math.PI * 0.5 - 0.34;
      this.girl.headPivot.rotation.set(-0.20, 0.04, 0);
      const reachPulse = Math.sin(globalTime * 5.0) * 0.05;
      // Arm angled slightly inward (y = -0.22) so her open hand reaches RIGHT TOWARD MC's reaching right hand!
      this.girl.rightArmPivot.rotation.set(-1.12 + reachPulse, -0.26, 0.08);
      this.girl.leftArmPivot.rotation.set(-0.12, 0, 0.10);
    }

    // Guard inside Front Cab Door (with REAL 24fps audio lip-sync + clear side wave!)
    this.guardNpc.root.visible = Boolean(beat.guardVisible);
    if (beat.guardVisible) {
      const gdSuffix = guardOpen > 0.50 ? '_2' : guardOpen > 0.08 ? '_1' : '';
      this.guardNpc.setFace(`guard_shadow${gdSuffix}`);
      this.guardNpc.root.position.set(0, -0.05, -9.25);
      const wave = Math.sin(globalTime * 9.5) * 0.22;
      // Waving clearly OUT to his right side (+Z swings right arm outward, NEVER covering chin/face!)
      this.guardNpc.rightArmPivot.rotation.set(-1.30, -0.10, 0.58 + wave);
      this.guardNpc.leftArmPivot.rotation.set(-0.15, 0, 0.10);
    }

    // ── 5. BLINK & LIGHT FLICKER + WEEPING-ANGEL CROWD TELEPORTATION ─────────
    let blinkAmount = 0;
    let dim = beat.dim ?? 0;
    let crowdAdvance = beat.crowdAdvance ?? 0; // meters forward toward -Z!
    let crowdStaring = Boolean(beat.crowdStaring);

    if (beat.blinkAt != null) {
      // Sharp eyelid blink window [blinkAt, blinkAt + 0.28]
      const dt = localTime - beat.blinkAt;
      if (dt >= 0 && dt <= 0.30) {
        blinkAmount = Math.sin((dt / 0.30) * Math.PI);
        blinkAmount = Math.min(1, blinkAmount * 1.45);
      }
      if (localTime >= beat.blinkAt + 0.14) {
        crowdAdvance = beat.crowdAdvanceAfterBlink ?? (crowdAdvance + 2.4);
      }
    }

    if (beat.flickerAt != null) {
      const dt = localTime - beat.flickerAt;
      if (dt >= 0 && dt <= 0.24) {
        dim = 0.88;
        this.lightTubeMat.color.setHex(0x222630);
      } else {
        dim = beat.dim ?? 0.04;
        this.lightTubeMat.color.setHex(0xffffff);
      }
      if (localTime >= beat.flickerAt + 0.11) {
        crowdAdvance = beat.crowdAdvanceAfterFlicker ?? (crowdAdvance + 2.0);
      }
    } else if (beat.flickerSequence) {
      // Multi-stage fluorescent blackout flickers — EVERY blackout teleports the crowd closer!
      // Flicker #1 around u=0.22..0.34, Flicker #2 around u=0.62..0.74
      const inDark1 = u >= 0.22 && u <= 0.33;
      const inDark2 = u >= 0.60 && u <= 0.71;
      if (inDark1 || inDark2) {
        dim = 0.86;
        this.lightTubeMat.color.setHex(0x222630);
      } else {
        dim = 0.05;
        this.lightTubeMat.color.setHex(0xffffff);
      }
      if (u >= 0.65) crowdAdvance = beat.flickerAdvance2 ?? 9.6;
      else if (u >= 0.27) crowdAdvance = beat.flickerAdvance1 ?? 8.2;
      else crowdAdvance = beat.crowdAdvance ?? 6.8;
    } else {
      this.lightTubeMat.color.setHex(0xffffff);
    }

    // Position the Standing Weeping-Angel Crowd!
    for (let i = 0; i < this.crowdNpcs.length; i++) {
      const npc = this.crowdNpcs[i];
      npc.root.position.set(npc.baseX, 0, npc.baseZ - crowdAdvance);
      if (crowdStaring) {
        npc.setInfected(true);
        npc.headPivot.rotation.set(-0.04, 0, 0);
      } else {
        npc.setInfected(false);
        npc.headPivot.rotation.set(0.46, 0, 0); // Looking down at phones
      }
    }

    // Background seated riders also lock eyes when crowdStaring is active
    for (const sNpc of this.bgSeated) {
      sNpc.setInfected(crowdStaring);
      sNpc.headPivot.rotation.set(crowdStaring ? -0.05 : 0.42, 0, 0);
    }

    return {
      blinkAmount,
      dim,
      blur: beat.blur ?? 0,
      vignette: beat.vignette ?? 0.14,
      choiceUI: beat.choiceUI ?? null,
    };
  }
}
