import * as THREE from 'three';
import { clamp01, lerp, smoothstep } from '../utils/math.js';
import { makeCanvasTexture, outlinedMesh, toonMat } from '../utils/toon-materials.js';

export const POV_INK = 0x111318;
export const smoothRange = (e0, e1, x) => smoothstep((x - e0) / Math.max(1e-5, e1 - e0));

/**
 * Rounded rectangle 2D THREE.Shape for beveled iPhone Pro chassis & rounded screen glass.
 */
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

/**
 * Rounded-corner plane geometry with normalized [0..1] UVs so CanvasTextures map cleanly edge-to-edge.
 */
export function makeRoundedPlaneGeometry(w, h, r) {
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
 * Clean artifact-free anime mitten hand for idle/supporting characters (ZERO twisted-wrist bugs!).
 */
export function createCleanMittenHand(skinMat, scale = 1.0, side = 1) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);
  const ol = 0.008;
  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.052, 12, 10),
    skinMat,
    { outline: ol, outlineColor: POV_INK }
  );
  palm.scale.set(0.95, 1.12, 0.72);
  g.add(palm);

  const thumb = outlinedMesh(
    new THREE.CapsuleGeometry(0.016, 0.024, 5, 8),
    skinMat,
    { outline: ol * 0.85, outlineColor: POV_INK }
  );
  thumb.position.set(-side * 0.042, 0.006, 0.014);
  thumb.rotation.set(0.2, 0, side * 0.55);
  g.add(thumb);
  return g;
}

/**
 * Clean artifact-free articulated 3D hand using ONLY smooth convex primitives
 * (NEVER ExtrudeGeometry bevels on hands — prevents BackSide outline crack lines!).
 * Poses: 'open_reach' | 'grip_strap' | 'fist'
 */
export function createSculptedHand3D(skinMat, pose = 'open_reach', scale = 1.0) {
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const ol = 0.0055;
  const palm = outlinedMesh(
    new THREE.SphereGeometry(0.048, 14, 12),
    skinMat,
    { outline: ol, outlineColor: POV_INK }
  );
  palm.scale.set(1.02, 1.05, 0.48);
  g.add(palm);

  if (pose === 'open_reach') {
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
        { outline: ol * 0.8, outlineColor: POV_INK }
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
      { outline: ol * 0.8, outlineColor: POV_INK }
    );
    thumb.position.y = 0.020;
    thumbGrp.add(thumb);
    g.add(thumbGrp);
  } else if (pose === 'grip_strap') {
    palm.scale.set(1.06, 0.88, 0.62);
    palm.position.set(0, -0.006, -0.010);
    const xs = [-0.030, -0.010, 0.010, 0.030];
    for (let i = 0; i < 4; i++) {
      const knuckle = outlinedMesh(
        new THREE.CapsuleGeometry(0.0125, 0.028, 6, 10),
        skinMat,
        { outline: ol * 0.85, outlineColor: POV_INK }
      );
      knuckle.position.set(xs[i], 0.012 + (i === 1 || i === 2 ? 0.004 : 0), 0.022);
      knuckle.rotation.x = 0.35;
      g.add(knuckle);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.0125, 0.036, 6, 10),
      skinMat,
      { outline: ol * 0.85, outlineColor: POV_INK }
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
        { outline: ol * 0.8, outlineColor: POV_INK }
      );
      k.position.set(xs[i], 0.018, 0.024);
      k.rotation.x = 0.55;
      g.add(k);
    }
    const thumb = outlinedMesh(
      new THREE.CapsuleGeometry(0.012, 0.032, 6, 10),
      skinMat,
      { outline: ol * 0.8, outlineColor: POV_INK }
    );
    thumb.position.set(-0.015, -0.006, 0.032);
    thumb.rotation.set(0.2, 0.1, -1.25);
    g.add(thumb);
  }
  return g;
}

/**
 * Generates high-res 512x980 iPhone Pro Dynamic Island Lock Screen & Alert Screen CanvasTextures.
 * Customize copy cleanly per episode for diegetic storytelling!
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
    const fg = darkBg ? '#f8fafc' : '#0f172a';
    ctx.fillStyle = fg;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '800 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(timeText, 34, 48);

    // Dynamic Island pill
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

    // Camera lens glint
    ctx.fillStyle = '#182438';
    ctx.beginPath();
    ctx.arc(pillX + pillW - 26, pillY + pillH * 0.5, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#4c79b8';
    ctx.beginPath();
    ctx.arc(pillX + pillW - 28, pillY + pillH * 0.5 - 2, 3.2, 0, Math.PI * 2);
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

    // Signal bars + low red battery
    const rx = W - 128;
    for (let b = 0; b < 4; b++) {
      const bh = 8 + b * 4.5;
      ctx.fillStyle = b < 3 ? fg : 'rgba(148,163,184,0.45)';
      ctx.fillRect(rx + b * 7, 56 - bh, 4.5, bh);
    }
    ctx.strokeStyle = fg;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(rx + 42, 37, 46, 22, 5);
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.fillRect(rx + 90, 44, 4, 8);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(rx + 45, 40, 12, 16);

    // Bottom iOS Home Indicator
    ctx.fillStyle = darkBg ? 'rgba(248,250,252,0.75)' : 'rgba(15,23,42,0.55)';
    ctx.beginPath();
    ctx.roundRect(W * 0.32, H - 28, W * 0.36, 9, 5);
    ctx.fill();
  };

  const blank = makeCanvasTexture(512, 980, (ctx, W, H) => {
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const rg = ctx.createRadialGradient(W * 0.5, H * 0.36, 20, W * 0.5, H * 0.36, 280);
    rg.addColorStop(0, 'rgba(148, 197, 255, 0.22)');
    rg.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, W, H);

    drawStatusBarAndIsland(ctx, W, H, { darkBg: true, alertActive: false });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(241, 245, 249, 0.85)';
    ctx.font = '700 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(dateText, W * 0.5, 165);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 124px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(timeText, W * 0.5, 275);

    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath();
    ctx.roundRect(34, 620, W - 68, 110, 26);
    ctx.fill();
    ctx.fillStyle = '#e2e8f0';
    ctx.textAlign = 'left';
    ctx.font = '700 24px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(lockSender, 62, 658);
    ctx.fillStyle = 'rgba(226,232,240,0.78)';
    ctx.font = '600 21px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(lockPreview, 62, 696);

    for (const bx of [86, W - 86]) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.55)';
      ctx.beginPath(); ctx.arc(bx, H - 108, 34, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'; ctx.lineWidth = 2; ctx.stroke();
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(80, H - 118, 12, 22);
    ctx.fillRect(W - 100, H - 117, 28, 19);
  });

  const alert = makeCanvasTexture(512, 980, (ctx, W, H) => {
    ctx.fillStyle = '#eef2f7';
    ctx.fillRect(0, 0, W, H);
    drawStatusBarAndIsland(ctx, W, H, { darkBg: false, alertActive: true });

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
    ctx.font = '900 36px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertBanner, W * 0.5, 158);

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(28, 232, W - 56, 370, 24);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.fillStyle = '#0f172a';
    ctx.font = '900 38px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertTitle, W * 0.5, 304);
    ctx.fillStyle = '#b91c1c';
    ctx.font = '900 42px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertHighlight, W * 0.5, 372);

    ctx.fillStyle = '#334155';
    ctx.font = '700 29px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(alertLine1, W * 0.5, 444);
    ctx.fillText(alertLine2, W * 0.5, 496);
    ctx.fillText(alertLine3, W * 0.5, 540);

    ctx.fillStyle = '#cbd5e1';
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(48, 632, W - 96, 255, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#dc2626';
    ctx.beginPath(); ctx.roundRect(66, 650, 94, 34, 8); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 20px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(liveTag, 113, 668);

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
 * Reusable First-Person POV Rig:
 * - Rounded space-black iPhone Pro with Dynamic Island & clean non-cracking left hand
 * - Swappable right hand: 'grip_strap' (non-clipping), 'fist' (sprint), 'open_reach' (5-finger reach)
 * - Lower suit/jacket chest & tie visible when pitching camera downward
 */
export function createPOVHorrorRig(phoneTextures, {
  suitColor = 0x2d3748,
  cuffColor = 0xf1f5f9,
  tieColor = 0x991b1b,
  skinColor = 0xeec299,
} = {}) {
  const rig = new THREE.Group();
  const suitMat = toonMat(suitColor, { steps: 2 });
  const cuffMat = toonMat(cuffColor, { steps: 2 });
  const tieMat = toonMat(tieColor, { steps: 2 });
  const skinMat = toonMat(skinColor, { steps: 2 });
  const titaniumMat = toonMat(0x1b2029, { steps: 2 });
  const rimMat = toonMat(0x3a4354, { steps: 2 });

  const chest = outlinedMesh(new THREE.BoxGeometry(0.62, 0.48, 0.26), suitMat, { outline: 0.02, outlineColor: POV_INK });
  chest.position.set(0, -0.62, -0.22);
  rig.add(chest);

  const shirtV = outlinedMesh(new THREE.BoxGeometry(0.18, 0.28, 0.04), cuffMat, { outline: 0.012, outlineColor: POV_INK });
  shirtV.position.set(0, -0.46, -0.09);
  rig.add(shirtV);

  const tie = outlinedMesh(new THREE.BoxGeometry(0.065, 0.24, 0.045), tieMat, { outline: 0.01, outlineColor: POV_INK });
  tie.position.set(0, -0.48, -0.08);
  rig.add(tie);

  // LEFT ARM + IPHONE PRO WITH DYNAMIC ISLAND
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
  phoneGroup.add(outlinedMesh(chassisGeo, titaniumMat, { outline: 0.007, outlineColor: POV_INK }));

  const volUp = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK });
  volUp.position.set(-phW * 0.5 - 0.003, 0.052, 0);
  const volDn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.022, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK });
  volDn.position.set(-phW * 0.5 - 0.003, 0.022, 0);
  const pwrBtn = outlinedMesh(new THREE.BoxGeometry(0.004, 0.032, 0.005), rimMat, { outline: 0.002, outlineColor: POV_INK });
  pwrBtn.position.set(phW * 0.5 + 0.003, 0.038, 0);
  phoneGroup.add(volUp, volDn, pwrBtn);

  const screenMat = new THREE.MeshBasicMaterial({ map: phoneTextures.blank });
  const screenMesh = new THREE.Mesh(makeRoundedPlaneGeometry(phW - 0.012, phH - 0.012, phR - 0.005), screenMat);
  screenMesh.position.z = 0.0085;
  phoneGroup.add(screenMesh);

  // Clean artifact-free left hand cradling iPhone
  const phoneHandGrp = new THREE.Group();
  phoneGroup.add(phoneHandGrp);

  const lPalm = outlinedMesh(new THREE.SphereGeometry(0.044, 14, 12), skinMat, { outline: 0.0055, outlineColor: POV_INK });
  lPalm.scale.set(0.88, 1.22, 0.62);
  lPalm.position.set(-0.072, -0.064, -0.016);
  lPalm.rotation.set(0.10, 0.18, 0.22);
  phoneHandGrp.add(lPalm);

  const lThumb = outlinedMesh(new THREE.CapsuleGeometry(0.0135, 0.038, 8, 12), skinMat, { outline: 0.005, outlineColor: POV_INK });
  lThumb.position.set(-0.076, -0.018, 0.011);
  lThumb.rotation.set(0.12, 0.10, -0.32);
  phoneHandGrp.add(lThumb);

  for (let i = 0; i < 3; i++) {
    const fTip = outlinedMesh(new THREE.CapsuleGeometry(0.011, 0.022, 8, 10), skinMat, { outline: 0.0048, outlineColor: POV_INK });
    fTip.position.set(phW * 0.5 + 0.002, -0.016 - i * 0.026, 0.005);
    fTip.rotation.set(0.0, 0.0, Math.PI * 0.46);
    phoneHandGrp.add(fTip);
  }

  const lWrist = outlinedMesh(new THREE.CylinderGeometry(0.028, 0.032, 0.046, 12), skinMat, { outline: 0.0055, outlineColor: POV_INK });
  lWrist.position.set(-0.092, -0.115, -0.014);
  lWrist.rotation.set(0.14, 0, -0.52);
  phoneHandGrp.add(lWrist);

  const lCuff = outlinedMesh(new THREE.CylinderGeometry(0.037, 0.041, 0.040, 12), cuffMat, { outline: 0.0065, outlineColor: POV_INK });
  lCuff.position.set(-0.114, -0.148, -0.010);
  lCuff.rotation.set(0.16, 0, -0.55);
  phoneHandGrp.add(lCuff);

  const lSleeve = outlinedMesh(new THREE.CylinderGeometry(0.045, 0.062, 0.36, 12), suitMat, { outline: 0.009, outlineColor: POV_INK });
  lSleeve.position.set(-0.222, -0.302, 0.028);
  lSleeve.rotation.set(0.20, 0, -0.55);
  phoneHandGrp.add(lSleeve);

  // RIGHT ARM (Grip Strap / Fist / Open Reach)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.36, -0.46, -0.10);
  rig.add(rightArmPivot);

  const rSleeve = outlinedMesh(new THREE.CylinderGeometry(0.048, 0.068, 0.52, 12), suitMat, { outline: 0.011, outlineColor: POV_INK });
  rSleeve.position.set(-0.04, 0.36, -0.24);
  rSleeve.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rSleeve);

  const rCuff = outlinedMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.048, 12), cuffMat, { outline: 0.008, outlineColor: POV_INK });
  rCuff.position.set(-0.125, 0.62, -0.33);
  rCuff.rotation.set(0.34, 0, 0.32);
  rightArmPivot.add(rCuff);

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

  // Non-clipping strap ring positioned cleanly ABOVE gripping fist
  const heldStrapGroup = new THREE.Group();
  heldStrapGroup.position.set(-0.160, 0.775, -0.365);
  const heldStrapRing = outlinedMesh(
    new THREE.TorusGeometry(0.078, 0.015, 8, 22),
    toonMat(0xe5e7eb, { steps: 2 }),
    { outline: 0.008, outlineColor: POV_INK }
  );
  heldStrapRing.rotation.set(0.06, -0.22, 0.14);
  heldStrapGroup.add(heldStrapRing);
  const heldStrapCord = outlinedMesh(
    new THREE.BoxGeometry(0.020, 0.38, 0.012),
    toonMat(0xd1d5db, { steps: 2 }),
    { outline: 0.007, outlineColor: POV_INK }
  );
  heldStrapCord.position.set(-0.01, 0.25, 0);
  heldStrapGroup.add(heldStrapCord);
  rightArmPivot.add(heldStrapGroup);

  const setRightHandPose = (pose) => {
    rHandGrip.visible = pose === 'grip_strap';
    rHandFist.visible = pose === 'fist';
    rHandOpen.visible = pose === 'open_reach';
  };

  /**
   * Standard deterministic POV arm choreographer across any POV horror setting.
   */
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
      // Default POV hands (matches the reference frame): phone cradled low-left, relaxed fist low-right.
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
      const tremble = Math.sin(globalTime * 22.0) * 0.006;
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
    setPhoneAlert(isAlert) {
      screenMat.map = isAlert ? phoneTextures.alert : phoneTextures.blank;
    },
    setRightHandPose,
    applyArmMode,
  };
}
