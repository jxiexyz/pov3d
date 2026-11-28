import * as THREE from 'three';
import { clamp01, lerp, smoothstep } from '../utils/math.js';
import { makeCanvasTexture, outlinedMesh, toonMat } from '../utils/toon-materials.js';

export const POV_INK = 0x16151d;
export const smoothRange = (e0, e1, x) => smoothstep((x - e0) / Math.max(1e-5, e1 - e0));

let _handSeq = 1;

export function makeRoundedRectShape(w, h, r) {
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

export function makeRoundedPlaneGeometry(w, h, r) {
  const geo = new THREE.ShapeGeometry(makeRoundedRectShape(w, h, r), 14);
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = (pos.getX(i) + w * 0.5) / w;
    uvs[i * 2 + 1] = (pos.getY(i) + h * 0.5) / h;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

let _ribbedCuffCache = new Map();
export function getRibbedCuffTexture(baseHex = 0x1e2436, accentHex = 0xf97316, pipingHex = 0xfef3c7) {
  const key = `${baseHex}|${accentHex ?? 'none'}|${pipingHex ?? 'none'}`;
  if (_ribbedCuffCache.has(key)) return _ribbedCuffCache.get(key);
  const baseCol = new THREE.Color(baseHex);
  const fill = `#${baseCol.getHexString()}`;
  const shadeCol = baseCol.clone().offsetHSL(0, 0, -0.08);
  const shade = `#${shadeCol.getHexString()}`;
  const tex = makeCanvasTexture(512, 128, (ctx, W, H) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
    // Subtle underside comic shadow band
    ctx.fillStyle = shade;
    ctx.fillRect(W * 0.55, 0, W * 0.45, H);
    // Signature Alex varsity/bomber cuff accent stripe (amber-orange + cream pinstripe)
    if (accentHex != null) {
      const acc = `#${new THREE.Color(accentHex).getHexString()}`;
      const pipe = pipingHex != null ? `#${new THREE.Color(pipingHex).getHexString()}` : '#fef3c7';
      ctx.fillStyle = acc;
      ctx.fillRect(0, H * 0.42, W, H * 0.22);
      ctx.fillStyle = pipe;
      ctx.fillRect(0, H * 0.34, W, H * 0.06);
      ctx.fillRect(0, H * 0.66, W, H * 0.06);
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 4;
      for (const y of [H * 0.34, H * 0.42, H * 0.64, H * 0.72]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }
    // Crisp Ligne Claire rib ink lines
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4.5;
    const ribs = 16;
    for (let i = 0; i < ribs; i++) {
      const x = (i + 0.5) * (W / ribs);
      ctx.beginPath();
      ctx.moveTo(x, 8);
      ctx.lineTo(x, H - 8);
      ctx.stroke();
    }
  });
  _ribbedCuffCache.set(key, tex);
  return tex;
}

const _sleeveTexCache = new Map();
/**
 * Alex signature bomber/hoodie forearm sleeve texture:
 * Clean flat gouache navy/charcoal fabric with crisp stitched outer stripe & subtle comic seam lines.
 */
export function getAlexSleeveTexture(baseHex = 0x262d42, accentHex = 0xf97316, pipingHex = 0xfef3c7) {
  const key = `${baseHex}|${accentHex ?? 'none'}|${pipingHex ?? 'none'}`;
  if (_sleeveTexCache.has(key)) return _sleeveTexCache.get(key);
  const baseCol = new THREE.Color(baseHex);
  const fill = `#${baseCol.getHexString()}`;
  const darkFill = `#${baseCol.clone().offsetHSL(0, 0.02, -0.05).getHexString()}`;
  const tex = makeCanvasTexture(512, 512, (ctx, W, H) => {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, W, H);
    // Subtle outer-panel tone split
    ctx.fillStyle = darkFill;
    ctx.fillRect(W * 0.52, 0, W * 0.48, H);
    // Subtle Ligne Claire seam & fabric fold ticks near cuff
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(W * 0.52, 0);
    ctx.lineTo(W * 0.52, H);
    ctx.stroke();
    // Signature Alex racing/channel stripe band running cleanly along sleeve near cuff
    if (accentHex != null) {
      const acc = `#${new THREE.Color(accentHex).getHexString()}`;
      const pipe = pipingHex != null ? `#${new THREE.Color(pipingHex).getHexString()}` : '#fef3c7';
      const bandY = H * 0.08;
      const bandH = H * 0.095;
      ctx.fillStyle = acc;
      ctx.fillRect(0, bandY, W, bandH);
      ctx.fillStyle = pipe;
      ctx.fillRect(0, bandY - 12, W, 10);
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 5;
      for (const y of [bandY - 12, bandY, bandY + bandH]) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(W, y);
        ctx.stroke();
      }
    }
    // Crisp minimal Ligne Claire cloth fold strokes
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [x0, y0, x1, y1] of [[72, 165, 138, 178], [290, 210, 365, 198], [110, 310, 176, 298]]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 6, x1, y1);
      ctx.stroke();
    }
  });
  _sleeveTexCache.set(key, tex);
  return tex;
}

const _watchDialCache = new Map();
export function getWatchDialTexture(style = {}) {
  const dialColor = style.dialColor || '#7dd3fc';
  const dialHighlight = style.dialHighlight || '#e0f2fe';
  const secondHandColor = style.secondHandColor || '#f97316';
  const key = `${dialColor}|${dialHighlight}|${secondHandColor}`;
  if (_watchDialCache.has(key)) return _watchDialCache.get(key);
  const tex = makeCanvasTexture(256, 256, (ctx, W, H) => {
    const cx = W * 0.5;
    const cy = H * 0.5;
    const R = W * 0.45;
    // Signature Alex luminous sky-blue watch dial
    ctx.fillStyle = dialColor;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fill();

    // Crisp diagonal comic glass glare band
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = dialHighlight;
    ctx.beginPath();
    ctx.moveTo(cx - R, cy - R * 0.15);
    ctx.lineTo(cx + R * 0.15, cy - R);
    ctx.lineTo(cx + R * 0.55, cy - R);
    ctx.lineTo(cx - R, cy + R * 0.25);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 12 crisp hour indices (cardinal ticks bolder)
    ctx.strokeStyle = '#16151d';
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 - Math.PI * 0.5;
      const major = i % 3 === 0;
      const r0 = R * (major ? 0.68 : 0.78);
      const r1 = R * 0.89;
      ctx.lineWidth = major ? 7 : 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }

    // Dark ink outer dial bezel ring
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.stroke();

    // Hour & minute hands
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx - 12, cy - 52);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + 50, cy - 16);
    ctx.stroke();

    // Iconic Alex orange second hand + center pin
    ctx.strokeStyle = secondHandColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + 14);
    ctx.lineTo(cx + 38, cy + 44);
    ctx.stroke();

    ctx.fillStyle = secondHandColor;
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });
  _watchDialCache.set(key, tex);
  return tex;
}

/**
 * Builds a Ligne Claire wristwatch (strap + bezel + sky-blue dial) for the left POV wrist.
 */
export function createWristwatch(idPrefix = 'pov_watch') {
  const g = new THREE.Group();
  const strapMat = toonMat(0x232634, { steps: 2 });
  const caseMat = toonMat(0x3b4256, { steps: 2 });

  const strap = outlinedMesh(
    new THREE.CylinderGeometry(0.0335, 0.0345, 0.022, 18),
    strapMat,
    { outline: 0.004, outlineColor: POV_INK, inkGroup: `${idPrefix}_strap` }
  );
  g.add(strap);

  const bezel = outlinedMesh(
    new THREE.CylinderGeometry(0.024, 0.024, 0.009, 20),
    caseMat,
    { outline: 0.0035, outlineColor: POV_INK, inkGroup: `${idPrefix}_bezel` }
  );
  bezel.rotation.z = Math.PI * 0.5;
  bezel.position.set(-0.029, 0.002, 0.012);
  bezel.rotation.set(0.35, 0.2, 1.32);
  g.add(bezel);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.0205, 20),
    new THREE.MeshBasicMaterial({ map: getWatchDialTexture() })
  );
  dial.position.set(0, 0.005, 0);
  dial.rotation.x = -Math.PI * 0.5;
  dial.userData.inkGroup = `${idPrefix}_dial`;
  bezel.add(dial);

  return g;
}

/**
 * Relaxed comic 4-fingered hand for characters at rest (replaces featureless ball mitten).
 */
export function createCleanMittenHand(skinMat, scale = 1.0, side = 1, idPrefix = null) {
  const uid = idPrefix || `mitten_${_handSeq++}`;
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const ol = 0.006;

  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.044, 14, 12),
    skinMat,
    { outline: ol, outlineColor: POV_INK, inkGroup: `${uid}_palm` }
  );
  palm.scale.set(0.92, 1.05, 0.58);
  g.add(palm);

  const xs = [-0.022, -0.007, 0.008, 0.022];
  const lens = [0.028, 0.034, 0.032, 0.025];
  for (let i = 0; i < 4; i++) {
    const f = outlinedMesh(
      new THREE.CapsuleGeometry(0.0088, lens[i], 5, 8),
      skinMat,
      { outline: ol * 0.75, outlineColor: POV_INK, inkGroup: `${uid}_f${i}` }
    );
    f.position.set(xs[i], -0.038 - lens[i] * 0.25, 0.004);
    f.rotation.x = 0.18;
    g.add(f);
  }

  const thumb = outlinedMesh(
    new THREE.CapsuleGeometry(0.0105, 0.026, 5, 8),
    skinMat,
    { outline: ol * 0.75, outlineColor: POV_INK, inkGroup: `${uid}_thumb` }
  );
  thumb.position.set(-side * 0.036, -0.012, 0.014);
  thumb.rotation.set(0.22, 0, side * 0.52);
  g.add(thumb);
  return g;
}

/**
 * Ligne Claire articulated 3D comic hand with crisp per-finger `inkGroup` separation
 * and seamless palm silhouette.
 * Poses: 'open_reach' | 'open_left' | 'grip_strap' | 'grip_flashlight' | 'fist'
 */
export function createSculptedHand3D(skinMat, pose = 'open_reach', scale = 1.0, idPrefix = null) {
  const uid = idPrefix || `hand_${_handSeq++}`;
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const ol = 0.0055;
  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.050, 16, 14),
    skinMat,
    { outline: ol, outlineColor: POV_INK, inkGroup: `${uid}_palm` }
  );
  palm.scale.set(1.04, 1.08, 0.48);
  g.add(palm);

  if (pose === 'open_reach' || pose === 'open_left') {
    const isLeft = pose === 'open_left';
    const s = isLeft ? -1 : 1;
    // Expressive spread Ligne Claire 5-finger hand (matches reference photo!)
    const specs = [
      { x: -0.031 * s, y: 0.038, len: 0.048, r: 0.0102, rz:  0.20 * s, rx: -0.08 },
      { x: -0.011 * s, y: 0.045, len: 0.056, r: 0.0108, rz:  0.06 * s, rx: -0.06 },
      { x:  0.010 * s, y: 0.043, len: 0.052, r: 0.0105, rz: -0.07 * s, rx: -0.08 },
      { x:  0.029 * s, y: 0.034, len: 0.040, r: 0.0094, rz: -0.22 * s, rx: -0.10 },
    ];
    specs.forEach((f, idx) => {
      const fGrp = new THREE.Group();
      fGrp.position.set(f.x, f.y, 0);
      fGrp.rotation.set(f.rx, 0, f.rz);
      const seg = outlinedMesh(
        new THREE.CapsuleGeometry(f.r, f.len, 6, 12),
        skinMat,
        { outline: ol * 0.8, outlineColor: POV_INK, inkGroup: `${uid}_palm` }
      );
      seg.position.y = f.len * 0.5;
      fGrp.add(seg);
      g.add(fGrp);
    });
    const thumbGrp = new THREE.Group();
    thumbGrp.position.set(0.040 * (isLeft ? 1 : -1), -0.002, 0.008);
    thumbGrp.rotation.set(0.10, -0.12 * s, (isLeft ? -0.78 : 0.78));
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.0122, 0.040, 6, 12),
      skinMat,
      { outline: ol * 0.8, outlineColor: POV_INK, inkGroup: `${uid}_palm` }
    );
    thumb.position.y = 0.022;
    thumbGrp.add(thumb);
    g.add(thumbGrp);
  } else if (pose === 'grip_flashlight') {
    // Right hand wrapping 4 visible comic fingers underneath/around flashlight barrel + thumb on top
    palm.scale.set(1.06, 1.12, 0.56);
    palm.position.set(0.026, -0.005, 0.016);
    for (let i = 0; i < 4; i++) {
      const zOff = -0.046 + i * 0.028;
      const knuckle = outlinedMesh(
        new THREE.CapsuleGeometry(0.0125, 0.034, 6, 12),
        skinMat,
        { outline: ol * 0.85, outlineColor: POV_INK, inkGroup: `${uid}_gf${i}` }
      );
      knuckle.position.set(-0.024, -0.016 - i * 0.003, zOff);
      knuckle.rotation.set(0.12, 0.18, 1.15);
      g.add(knuckle);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.0135, 0.042, 6, 12),
      skinMat,
      { outline: ol * 0.85, outlineColor: POV_INK, inkGroup: `${uid}_gthumb` }
    );
    thumb.position.set(0.014, 0.026, -0.034);
    thumb.rotation.set(-1.15, -0.25, 0.32);
    g.add(thumb);
  } else if (pose === 'grip_strap') {
    palm.scale.set(1.06, 0.88, 0.62);
    palm.position.set(0, -0.006, -0.010);
    const xs = [-0.030, -0.010, 0.010, 0.030];
    for (let i = 0; i < 4; i++) {
      const knuckle = outlinedMesh(
        new THREE.CapsuleGeometry(0.0125, 0.028, 6, 10),
        skinMat,
        { outline: ol * 0.85, outlineColor: POV_INK, inkGroup: `${uid}_sf${i}` }
      );
      knuckle.position.set(xs[i], 0.012 + (i === 1 || i === 2 ? 0.004 : 0), 0.022);
      knuckle.rotation.x = 0.35;
      g.add(knuckle);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.0125, 0.036, 6, 10),
      skinMat,
      { outline: ol * 0.85, outlineColor: POV_INK, inkGroup: `${uid}_sthumb` }
    );
    thumb.position.set(-0.014, -0.014, 0.030);
    thumb.rotation.set(0.15, 0.1, -1.35);
    g.add(thumb);
  } else if (pose === 'fist') {
    palm.scale.set(1.0, 0.92, 0.78);
    const xs = [-0.026, -0.009, 0.009, 0.026];
    for (let i = 0; i < 4; i++) {
      const k = outlinedMesh(
        new THREE.CapsuleGeometry(0.0115, 0.022, 6, 10),
        skinMat,
        { outline: ol * 0.8, outlineColor: POV_INK, inkGroup: `${uid}_kf${i}` }
      );
      k.position.set(xs[i], 0.018, 0.024);
      k.rotation.x = 0.55;
      g.add(k);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.012, 0.032, 6, 10),
      skinMat,
      { outline: ol * 0.8, outlineColor: POV_INK, inkGroup: `${uid}_kthumb` }
    );
    thumb.position.set(-0.015, -0.006, 0.032);
    thumb.rotation.set(0.2, 0.1, -1.25);
    g.add(thumb);
  }
  return g;
}

/**
 * High-res 512x980 Ligne Claire graphic comic smartphone Lock & Alert screens.
 */
export function createIPhoneScreenTextures({
  timeText = '11:47',
  dateText = 'Friday, Nov 27',
  lockSender = 'BUILDING ALERT',
  lockPreview = 'Check your surroundings...',
  alertBanner = 'EMERGENCY ALERT',
  alertTitle = 'CITYWIDE WARNING',
  alertHighlight = '"DO NOT ENGAGE"',
  alertLine1 = 'CAUSE UNKNOWN',
  alertLine2 = 'DO NOT MAKE EYE',
  alertLine3 = 'CONTACT OR REACT',
  liveTag = '● LIVE',
} = {}) {
  const drawStatusBarAndIsland = (ctx, W, H, { darkBg = false, alertActive = false } = {}) => {
    const fg = darkBg ? '#f8fafc' : '#16151d';
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(timeText, 34, 48);

    const pillW = alertActive ? 196 : 164;
    const pillH = 44;
    const pillX = (W - pillW) * 0.5;
    const pillY = 26;
    ctx.fillStyle = '#16151d';
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, pillH * 0.5);
    ctx.fill();

    ctx.fillStyle = '#60a5fa';
    ctx.beginPath();
    ctx.arc(pillX + pillW - 26, pillY + pillH * 0.5, 7, 0, Math.PI * 2);
    ctx.fill();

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

    const rx = W - 128;
    for (let b = 0; b < 4; b++) {
      const bh = 8 + b * 4.5;
      ctx.fillStyle = b < 3 ? fg : 'rgba(148,163,184,0.5)';
      ctx.fillRect(rx + b * 7, 56 - bh, 4.5, bh);
    }
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(rx + 42, 37, 46, 22, 5);
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.fillRect(rx + 46, 41, 22, 14);

    ctx.fillStyle = darkBg ? '#e2e8f0' : '#16151d';
    ctx.beginPath();
    ctx.roundRect(W * 0.32, H - 28, W * 0.36, 9, 5);
    ctx.fill();
  };

  const blank = makeCanvasTexture(512, 980, (ctx, W, H) => {
    // Clean Ligne Claire twilight gouache wallpaper
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#3b2d68');
    grad.addColorStop(0.6, '#6d4c8c');
    grad.addColorStop(1, '#c96a98');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Crisp comic border inside screen
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    drawStatusBarAndIsland(ctx, W, H, { darkBg: true, alertActive: false });

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef3c7';
    ctx.font = '700 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(dateText, W * 0.5, 165);
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 8;
    ctx.font = '800 120px "DejaVu Sans", Arial, sans-serif';
    ctx.strokeText(timeText, W * 0.5, 275);
    ctx.fillText(timeText, W * 0.5, 275);

    // Crisp Ligne Claire cream notification card with black ink outline
    ctx.fillStyle = '#fffbeb';
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(32, 614, W - 64, 118, 22);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#16151d';
    ctx.textAlign = 'left';
    ctx.font = '800 24px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(lockSender, 58, 654);
    ctx.fillStyle = '#334155';
    ctx.font = '600 22px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(lockPreview, 58, 694);
  });

  const alert = makeCanvasTexture(512, 980, (ctx, W, H) => {
    ctx.fillStyle = '#fefce8';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    drawStatusBarAndIsland(ctx, W, H, { darkBg: false, alertActive: true });

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.roundRect(28, 102, W - 56, 108, 20);
    ctx.fill();
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 35px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertBanner, W * 0.5, 158);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(28, 232, W - 56, 370, 22);
    ctx.fill();
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = '#16151d';
    ctx.font = '900 36px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertTitle, W * 0.5, 304);
    ctx.fillStyle = '#dc2626';
    ctx.font = '900 40px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertHighlight, W * 0.5, 372);

    ctx.fillStyle = '#334155';
    ctx.font = '700 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertLine1, W * 0.5, 444);
    ctx.fillText(alertLine2, W * 0.5, 496);
    ctx.fillText(alertLine3, W * 0.5, 540);

    ctx.fillStyle = '#dbeafe';
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(48, 632, W - 96, 255, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.roundRect(66, 650, 96, 34, 8); ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 19px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(liveTag, 114, 668);
  });

  return { blank, alert };
}

/**
 * Reusable Ligne Claire First-Person POV Rig:
 * - Ribbed jacket cuffs + left wristwatch + flat warm peach comic hands
 * - Clean graphic smartphone with Dynamic Island
 * - Swappable right hand ('grip_strap', 'fist', 'open_reach') + optional open left hand
 */
export function createPOVHorrorRig(phoneTextures, {
  suitColor = 0x2c3242,
  cuffColor = 0x353c4f,
  tieColor = 0x991b1b,
  skinColor = 0xf6c391,
  watch = true,
} = {}) {
  const rig = new THREE.Group();
  const suitMat = toonMat(suitColor, { steps: 2 });
  const cuffRibMat = toonMat(0xffffff, { map: getRibbedCuffTexture(suitColor), steps: 1 });
  const shirtMat = toonMat(cuffColor, { steps: 2 });
  const tieMat = toonMat(tieColor, { steps: 2 });
  const skinMat = toonMat(skinColor, { steps: 1 }); // Flat Ligne Claire skin!
  const titaniumMat = toonMat(0x232733, { steps: 2 });
  const rimMat = toonMat(0x475569, { steps: 2 });

  const chest = outlinedMesh(new THREE.BoxGeometry(0.62, 0.48, 0.26), suitMat, { outline: 0.02, outlineColor: POV_INK, inkGroup: 'pov_chest' });
  chest.position.set(0, -0.62, -0.22);
  rig.add(chest);

  const shirtV = outlinedMesh(new THREE.BoxGeometry(0.18, 0.28, 0.04), shirtMat, { outline: 0.012, outlineColor: POV_INK, inkGroup: 'pov_shirt' });
  shirtV.position.set(0, -0.46, -0.09);
  rig.add(shirtV);

  const tie = outlinedMesh(new THREE.BoxGeometry(0.065, 0.24, 0.045), tieMat, { outline: 0.01, outlineColor: POV_INK, inkGroup: 'pov_tie' });
  tie.position.set(0, -0.48, -0.08);
  rig.add(tie);

  // LEFT ARM + PHONE CRADLE
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.42, -0.60, -0.10);
  rig.add(leftArmPivot);

  const phoneGroup = new THREE.Group();
  phoneGroup.position.set(0.11, 0.24, -0.52);
  phoneGroup.rotation.set(-0.16, 0.24, 0.14);
  leftArmPivot.add(phoneGroup);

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
  phoneGroup.add(outlinedMesh(chassisGeo, titaniumMat, { outline: 0.007, outlineColor: POV_INK, inkGroup: 'pov_phone_body' }));

  const volUp = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK, inkGroup: 'pov_phone_body' });
  volUp.position.set(-phW * 0.5 - 0.003, 0.052, 0);
  const volDn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK, inkGroup: 'pov_phone_body' });
  volDn.position.set(-phW * 0.5 - 0.003, 0.022, 0);
  const pwrBtn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.032, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK, inkGroup: 'pov_phone_body' });
  pwrBtn.position.set(phW * 0.5 + 0.003, 0.038, 0);
  phoneGroup.add(volUp, volDn, pwrBtn);

  const screenMat = new THREE.MeshBasicMaterial({ map: phoneTextures.blank });
  const screenMesh = new THREE.Mesh(makeRoundedPlaneGeometry(phW - 0.012, phH - 0.012, phR - 0.005), screenMat);
  screenMesh.position.z = 0.0085;
  screenMesh.userData.inkGroup = 'pov_phone_screen';
  phoneGroup.add(screenMesh);

  const phoneHandGrp = new THREE.Group();
  phoneGroup.add(phoneHandGrp);

  const lPalm = outlinedMesh(new THREE.SphereGeometry(0.044, 14, 12), skinMat, { outline: 0.0055, outlineColor: POV_INK, inkGroup: 'pov_lhand_palm' });
  lPalm.scale.set(0.88, 1.22, 0.62);
  lPalm.position.set(-0.072, -0.064, -0.016);
  lPalm.rotation.set(0.10, 0.18, 0.22);
  phoneHandGrp.add(lPalm);

  const lThumb = outlinedMesh(new THREE.CapsuleGeometry(0.0135, 0.038, 8, 12), skinMat, { outline: 0.005, outlineColor: POV_INK, inkGroup: 'pov_lhand_thumb' });
  lThumb.position.set(-0.076, -0.018, 0.011);
  lThumb.rotation.set(0.12, 0.10, -0.32);
  phoneHandGrp.add(lThumb);

  for (let i = 0; i < 3; i++) {
    const fTip = outlinedMesh(new THREE.CapsuleGeometry(0.011, 0.022, 8, 10), skinMat, { outline: 0.0048, outlineColor: POV_INK, inkGroup: `pov_lhand_tip${i}` });
    fTip.position.set(phW * 0.5 + 0.002, -0.016 - i * 0.026, 0.005);
    fTip.rotation.set(0.0, 0.0, Math.PI * 0.46);
    phoneHandGrp.add(fTip);
  }

  const lWrist = outlinedMesh(new THREE.CylinderGeometry(0.029, 0.033, 0.048, 14), skinMat, { outline: 0.0055, outlineColor: POV_INK, inkGroup: 'pov_lhand_palm' });
  lWrist.position.set(-0.092, -0.115, -0.014);
  lWrist.rotation.set(0.14, 0, -0.52);
  phoneHandGrp.add(lWrist);

  if (watch !== false) {
    const wMesh = createWristwatch('pov_lwatch');
    wMesh.position.set(-0.101, -0.130, -0.012);
    wMesh.rotation.set(0.15, 0, -0.54);
    phoneHandGrp.add(wMesh);
  }

  const lCuff = outlinedMesh(new THREE.CylinderGeometry(0.040, 0.045, 0.046, 16), cuffRibMat, { outline: 0.0065, outlineColor: POV_INK, inkGroup: 'pov_lcuff' });
  lCuff.position.set(-0.118, -0.154, -0.010);
  lCuff.rotation.set(0.16, 0, -0.55);
  phoneHandGrp.add(lCuff);

  const lSleeve = outlinedMesh(new THREE.CylinderGeometry(0.048, 0.066, 0.38, 16), suitMat, { outline: 0.009, outlineColor: POV_INK, inkGroup: 'pov_lsleeve' });
  lSleeve.position.set(-0.226, -0.308, 0.028);
  lSleeve.rotation.set(0.20, 0, -0.55);
  phoneHandGrp.add(lSleeve);

  // RIGHT ARM (Grip Strap / Fist / Open Reach) with Ribbed Cuff
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.36, -0.46, -0.10);
  rig.add(rightArmPivot);

  const rSleeve = outlinedMesh(new THREE.CylinderGeometry(0.050, 0.070, 0.52, 16), suitMat, { outline: 0.011, outlineColor: POV_INK, inkGroup: 'pov_rsleeve' });
  rSleeve.position.set(-0.04, 0.36, -0.24);
  rSleeve.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rSleeve);

  const rCuff = outlinedMesh(new THREE.CylinderGeometry(0.044, 0.050, 0.050, 16), cuffRibMat, { outline: 0.008, outlineColor: POV_INK, inkGroup: 'pov_rcuff' });
  rCuff.position.set(-0.125, 0.62, -0.33);
  rCuff.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rCuff);

  const rHandGrip = createSculptedHand3D(skinMat, 'grip_strap', 1.05, 'pov_rgrip');
  rHandGrip.position.set(-0.155, 0.69, -0.36);
  rHandGrip.rotation.set(0.12, -0.18, 0.22);
  rightArmPivot.add(rHandGrip);

  const rHandFist = createSculptedHand3D(skinMat, 'fist', 1.04, 'pov_rfist');
  rHandFist.position.set(-0.155, 0.69, -0.36);
  rHandFist.rotation.set(0.32, -0.20, 0.25);
  rHandFist.visible = false;
  rightArmPivot.add(rHandFist);

  const rHandOpen = createSculptedHand3D(skinMat, 'open_reach', 1.14, 'pov_ropen');
  rHandOpen.position.set(-0.155, 0.69, -0.36);
  rHandOpen.rotation.set(0.25, -0.25, 0.22);
  rHandOpen.visible = false;
  rightArmPivot.add(rHandOpen);

  const heldStrapGroup = new THREE.Group();
  heldStrapGroup.position.set(-0.160, 0.775, -0.365);
  const heldStrapRing = outlinedMesh(
    new THREE.TorusGeometry(0.078, 0.015, 8, 22),
    toonMat(0xe5e7eb, { steps: 2 }),
    { outline: 0.008, outlineColor: POV_INK, inkGroup: 'pov_strap_ring' }
  );
  heldStrapRing.rotation.set(0.06, -0.22, 0.14);
  heldStrapGroup.add(heldStrapRing);
  const heldStrapCord = outlinedMesh(
    new THREE.BoxGeometry(0.020, 0.38, 0.012),
    toonMat(0xd1d5db, { steps: 2 }),
    { outline: 0.007, outlineColor: POV_INK, inkGroup: 'pov_strap_cord' }
  );
  heldStrapCord.position.set(-0.01, 0.25, 0);
  heldStrapGroup.add(heldStrapCord);
  rightArmPivot.add(heldStrapGroup);

  const setRightHandPose = (pose) => {
    rHandGrip.visible = pose === 'grip_strap';
    rHandFist.visible = pose === 'fist';
    rHandOpen.visible = pose === 'open_reach';
  };

  const applyArmMode = (armMode, u, localTime, globalTime, {
    phoneAlert = false,
    phoneAlreadyUp = false,
    showStrap = true,
  } = {}) => {
    screenMat.map = phoneAlert ? phoneTextures.alert : phoneTextures.blank;
    if (armMode === 'hold_strap') {
      rightArmPivot.visible = showStrap;
      heldStrapGroup.visible = showStrap;
      setRightHandPose('grip_strap');
      rightArmPivot.position.set(0.35, -0.44, -0.10);
      rightArmPivot.rotation.set(0, 0, 0);
      leftArmPivot.visible = true;
      leftArmPivot.position.set(-0.42, -0.60, -0.10);
      leftArmPivot.rotation.set(0, 0, 0);
      phoneGroup.position.set(0.11, 0.24, -0.54);
      phoneGroup.rotation.set(-0.16, 0.24, 0.14);
    } else if (armMode === 'phone_closeup') {
      const lift = phoneAlreadyUp ? 1.0 : smoothRange(0.0, 0.22, u);
      rightArmPivot.visible = showStrap;
      heldStrapGroup.visible = showStrap;
      setRightHandPose('grip_strap');
      rightArmPivot.position.set(0.42, -0.46, -0.10);
      rightArmPivot.rotation.set(0, 0, -0.06);
      leftArmPivot.visible = true;
      leftArmPivot.position.set(lerp(-0.42, -0.11, lift), lerp(-0.60, -0.29, lift), lerp(-0.10, 0.11, lift));
      leftArmPivot.rotation.set(0, 0, 0);
      phoneGroup.position.set(0.11, 0.24, -0.52);
      phoneGroup.rotation.set(lerp(-0.16, -0.01, lift), lerp(0.24, 0.0, lift), lerp(0.14, 0.0, lift));
    } else if (armMode === 'sprint_run') {
      rightArmPivot.visible = true;
      heldStrapGroup.visible = false;
      setRightHandPose('fist');
      leftArmPivot.visible = true;
      const pump = Math.sin(localTime * 14.0);
      rightArmPivot.position.set(0.40, -0.78 + pump * 0.07, -0.02 + pump * 0.06);
      rightArmPivot.rotation.set(-0.46 + pump * 0.16, 0.08, -0.14);
      leftArmPivot.position.set(-0.40, -0.66 - pump * 0.07, -0.06 - pump * 0.05);
      leftArmPivot.rotation.set(0.06 - pump * 0.12, 0, 0);
      phoneGroup.position.set(0.11, 0.22, -0.54);
      phoneGroup.rotation.set(-0.18, 0.28, 0.16);
    } else if (armMode === 'idle') {
      const breathe = Math.sin(globalTime * 1.7) * 0.006;
      rightArmPivot.visible = true;
      heldStrapGroup.visible = false;
      setRightHandPose('fist');
      rightArmPivot.position.set(0.40, -0.80 + breathe, -0.02);
      rightArmPivot.rotation.set(-0.46, 0.08, -0.14);
      leftArmPivot.visible = true;
      leftArmPivot.position.set(-0.45, -0.68 + breathe * 0.8, -0.08);
      leftArmPivot.rotation.set(0.04, 0, 0);
      phoneGroup.position.set(0.11, 0.22, -0.54);
      phoneGroup.rotation.set(-0.16, 0.24, 0.14);
    } else if (armMode === 'front_stand') {
      rightArmPivot.visible = false;
      heldStrapGroup.visible = false;
      leftArmPivot.visible = true;
      leftArmPivot.position.set(-0.46, -0.68, -0.08);
      leftArmPivot.rotation.set(0.04, 0, 0);
      phoneGroup.position.set(0.11, 0.22, -0.54);
      phoneGroup.rotation.set(-0.16, 0.24, 0.14);
    } else if (armMode === 'reach_hand') {
      const reachU = smoothRange(0.18, 0.85, u);
      const tremble = Math.sin(globalTime * 22.0) * 0.005;
      rightArmPivot.visible = true;
      heldStrapGroup.visible = false;
      setRightHandPose('open_reach');
      leftArmPivot.visible = false;
      rightArmPivot.position.set(lerp(0.46, 0.35, reachU) + tremble, lerp(-0.88, -0.68, reachU), lerp(-0.04, -0.14, reachU));
      rightArmPivot.rotation.set(lerp(-0.82, -0.48, reachU), 0.12, lerp(-0.06, 0.04, reachU));
    } else if (armMode === 'hide_all') {
      rightArmPivot.visible = false;
      heldStrapGroup.visible = false;
      leftArmPivot.visible = false;
    }
  };

  return {
    rig,
    leftArmPivot,
    rightArmPivot,
    phoneGroup,
    screenMat,
    heldStrapRing: heldStrapGroup,
    body: { chest, shirtV, tie },
    skinMat,
    suitMat,
    cuffRibMat,
    setPhoneAlert(isAlert) {
      screenMat.map = isAlert ? phoneTextures.alert : phoneTextures.blank;
    },
    setRightHandPose,
    applyArmMode,
  };
}
