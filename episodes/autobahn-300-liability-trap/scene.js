import * as THREE from 'three';
import { registerEnvironment } from '../../src/world/environments.js';
import { DETAIL } from '../../src/world/detail-kit.js';
import { box as _rawBox, cyl as _rawCyl, sphere, plane, glowMat } from '../../src/world/props.js';
import { toonMat } from '../../src/utils/toon-materials.js';
import { makeRng } from '../../src/core/noise.js';
import { registerVehicleCollider } from '../../src/world/vehicle-cockpit-kit.js';

const INK_HEX = '#16151d';

// Exact x/y/z-aware wrappers (src/world/props.js box/cyl only set y!)
function box(w, h, d, color, opts = {}) {
  const m = _rawBox(w, h, d, color, opts);
  if (opts.x != null) m.position.x = opts.x;
  if (opts.y != null) m.position.y = opts.y;
  if (opts.z != null) m.position.z = opts.z;
  return m;
}
function cyl(rTop, rBot, h, color, opts = {}) {
  const m = _rawCyl(rTop, rBot, h, color, opts);
  if (opts.x != null) m.position.x = opts.x;
  if (opts.y != null) m.position.y = opts.y;
  if (opts.z != null) m.position.z = opts.z;
  return m;
}

function makeCanvasTex(w, h, draw, repeat = [1, 1], clamp = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

// ── 3x HD Autobahn A5 Multi-Lane Asphalt Texture ─────────────────────────────
function makeAutobahnRoadTex() {
  return makeCanvasTex(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#292f3d';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#232836';
    for (const cx of [190, 512, 834]) {
      ctx.fillRect(cx - 72, 0, 44, h);
      ctx.fillRect(cx + 28, 0, 44, h);
    }
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(28, 0, 16, h);
    ctx.fillRect(w - 44, 0, 16, h);
    // Crisp Autobahn dashed lane lines (exact 12m cycle mapped cleanly to road repeat!)
    for (let y = 24; y < h; y += 256) {
      ctx.fillRect(346, y, 14, 118);
      ctx.fillRect(664, y, 14, 118);
    }
    ctx.strokeStyle = 'rgba(20,22,30,0.24)';
    ctx.lineWidth = 4;
    for (let y = 0; y < h; y += 256) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
  }, [1, 15]);
}

// ── 3x HD German Unrestricted Sign (Zeichen 282) ─────────────────────────────
function makeZeichen282Tex() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 0, w, h);
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 224, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 14;
    ctx.strokeStyle = INK_HEX;
    ctx.stroke();
    ctx.save();
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 212, 0, Math.PI * 2);
    ctx.clip();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 22;
    for (let off = -72; off <= 72; off += 36) {
      ctx.beginPath();
      ctx.moveTo(w / 2 - 240 + off, h / 2 + 240 + off * 0.35);
      ctx.lineTo(w / 2 + 240 + off, h / 2 - 240 + off * 0.35);
      ctx.stroke();
    }
    ctx.restore();
  }, [1, 1], true);
}

// ── 3x HD German Blue Square 130 Richtgeschwindigkeit Sign ───────────────────
function makeRicht130SignTex() {
  return makeCanvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = INK_HEX;
    ctx.lineWidth = 14;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 24;
    ctx.strokeRect(28, 28, w - 56, h - 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 220px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('130', w / 2, h / 2 - 10);
    ctx.font = '800 36px "DejaVu Sans", Arial, sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.fillText('RICHTGESCHWINDIGKEIT', w / 2, h - 78);
  }, [1, 1], true);
}

// ── 3x HD German Autobahn A5 Frankfurt Overhead Direction Board ──────────────
function makeAutobahnDirectionTex() {
  return makeCanvasTex(1024, 384, (ctx, w, h) => {
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 16;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = '#1e3a8a';
    ctx.fillRect(62, 62, 166, 118);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.strokeRect(62, 62, 166, 118);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 78px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A5', 145, 124);
    ctx.textAlign = 'left';
    ctx.font = '900 94px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('FRANKFURT', 268, 124);
    ctx.font = '800 54px "DejaVu Sans", Arial, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText('DARMSTADT  •  UNBEGRENZT', 268, 224);
    ctx.fillStyle = '#ffffff';
    for (const ax of [260, 560, 840]) {
      ctx.fillRect(ax - 12, 274, 24, 52);
      ctx.beginPath();
      ctx.moveTo(ax - 34, 314);
      ctx.lineTo(ax + 34, 314);
      ctx.lineTo(ax, 356);
      ctx.closePath();
      ctx.fill();
    }
  }, [1, 1], true);
}

// ── 3x HD Authentic Porsche-Style 3-Dial GT Digital Instrument Cluster (NO windshield HUD!) ──
function makeGtClusterTex(speedStr, gearStr, rpmPct, accentHex, rightMode) {
  return makeCanvasTex(1024, 340, (ctx, w, h) => {
    // Recessed matte carbon cluster backdrop
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // ── LEFT DIAL: Gear & Boost / Sport+ ──
    ctx.beginPath();
    ctx.arc(178, 178, 118, 0, Math.PI * 2);
    ctx.fillStyle = '#111827';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#475569';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 108px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(gearStr, 178, 166);
    ctx.fillStyle = '#f97316';
    ctx.font = '900 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('SPORT+', 178, 240);

    // ── CENTER HERO DIAL: Redline Tachometer Arc + Big Digital Speed ──
    ctx.beginPath();
    ctx.arc(512, 178, 146, 0, Math.PI * 2);
    ctx.fillStyle = '#0f172a';
    ctx.fill();
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#64748b';
    ctx.stroke();

    // Sweeping RPM arc ticks (bottom-left 140° -> bottom-right 40°)
    const startAng = Math.PI * 0.78;
    const sweepAng = Math.PI * 1.44;
    const totalTicks = 24;
    const litTicks = Math.round(totalTicks * rpmPct);
    for (let i = 0; i < totalTicks; i++) {
      const a0 = startAng + (i / totalTicks) * sweepAng;
      const a1 = a0 + (sweepAng / totalTicks) * 0.72;
      ctx.beginPath();
      ctx.arc(512, 178, 126, a0, a1);
      ctx.lineWidth = 18;
      if (i < litTicks) {
        ctx.strokeStyle = i < 14 ? '#38bdf8' : i < 19 ? '#f59e0b' : '#ef4444';
      } else {
        ctx.strokeStyle = '#1e293b';
      }
      ctx.stroke();
    }

    ctx.fillStyle = accentHex;
    ctx.font = '900 112px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(speedStr, 512, 174);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '800 32px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('KM/H', 512, 244);

    // ── RIGHT DIAL: German Road-Sign Recognition ("130 ADV" or "ABS BRAKE!" built cleanly INTO dash!) ──
    ctx.beginPath();
    ctx.arc(846, 178, 118, 0, Math.PI * 2);
    ctx.fillStyle = rightMode === 'abs' ? '#991b1b' : '#111827';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = rightMode === '130_alert' ? '#fde047' : rightMode === 'abs' ? '#ef4444' : '#475569';
    ctx.stroke();

    if (rightMode === 'open') {
      // Mini Zeichen 282 icon inside right gauge
      ctx.beginPath();
      ctx.arc(846, 166, 62, 0, Math.PI * 2);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 8;
      for (const off of [-20, 0, 20]) {
        ctx.beginPath();
        ctx.moveTo(846 - 42 + off, 166 + 42 + off * 0.4);
        ctx.lineTo(846 + 42 + off, 166 - 42 + off * 0.4);
        ctx.stroke();
      }
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 26px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('A5 OPEN', 846, 252);
    } else if (rightMode === 'abs') {
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 66px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ABS', 846, 154);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('BRAKE!', 846, 214);
    } else {
      // Glowing German Blue Square 130 Richtgeschwindigkeit road-sign alert right inside dash!
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(782, 108, 128, 118);
      ctx.strokeStyle = rightMode === '130_alert' ? '#fde047' : '#ffffff';
      ctx.lineWidth = rightMode === '130_alert' ? 10 : 7;
      ctx.strokeRect(782, 108, 128, 118);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 62px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('130', 846, 168);
      ctx.fillStyle = rightMode === '130_alert' ? '#fde047' : '#7dd3fc';
      ctx.font = '900 26px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(rightMode === '130_alert' ? '130 ADV!' : '130 ADV', 846, 252);
    }
  }, [1, 1], true);
}

// ── 3x HD Center-Console Navigation & Telemetry Screen (Replaces floating glass HUD!) ──
function makeCenterNavTex(mode = 'normal') {
  return makeCanvasTex(512, 320, (ctx, w, h) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    // Stylized Autobahn A5 map route line
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 34;
    ctx.beginPath(); ctx.moveTo(110, 300); ctx.lineTo(155, 22); ctx.stroke();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(110, 300); ctx.lineTo(155, 22); ctx.stroke();
    // Car navigation arrow
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.moveTo(128, 165); ctx.lineTo(108, 212); ctx.lineTo(148, 212); ctx.closePath(); ctx.fill();

    // Right Telemetry Card
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 28px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('A5 FRANKFURT', 345, 58);

    if (mode === 'alert130') {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(248, 92, 194, 152);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 10;
      ctx.strokeRect(248, 92, 194, 152);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 84px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('130', 345, 160);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 28px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ADVISORY', 345, 218);
    } else {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(248, 92, 194, 152);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 6;
      ctx.strokeRect(248, 92, 194, 152);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 54px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('GT3', 345, 152);
      ctx.fillStyle = '#f97316';
      ctx.font = '800 28px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('TRACK MODE', 345, 210);
    }
    ctx.fillStyle = '#64748b';
    ctx.font = '700 24px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('21:14  •  18°C', 345, 282);
  }, [1, 1], true);
}

// ── 3x HD Carbon Fiber & Stitched Leather Textures ───────────────────────────
function makeCarbonTex() {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1e2433';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#2b3346' : '#181e2b';
        ctx.fillRect(x, y, 14, 14);
      }
    }
  }, [4, 4]);
}

function makeQuiltedSeatTex() {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#374151';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    for (let i = -256; i <= 512; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 256); ctx.lineTo(i + 256, 0); ctx.stroke();
    }
    // Red motorsport contrast stitch dots
    ctx.fillStyle = '#ef4444';
    for (let y = 24; y < 256; y += 48) {
      for (let x = 24; x < 256; x += 48) {
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  }, [2, 3]);
}

function makePolizeiLiveryTex() {
  return makeCanvasTex(512, 160, (ctx, w, h) => {
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d9f99d';
    ctx.fillRect(0, 118, w, 28);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 82px "DejaVu Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('POLIZEI', w / 2, 64);
  }, [1, 1], true);
}

// ── 2x HD Crisp Alex MC Analog Wristwatch Dial Texture ───────────────────────
function makeWatchDialTex() {
  return makeCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
    // 12 hour indices
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const r0 = i % 3 === 0 ? 78 : 90;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = i % 3 === 0 ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
      ctx.stroke();
    }
    // Hour + minute hands (21:14) + signature Alex amber-orange second hand
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 52, 128 - 18); ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 68, 128 - 32); ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 38, 128 + 74); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(128, 128, 10, 0, Math.PI * 2); ctx.fill();
  }, [1, 1], true);
}

// ── Studio-Grade Sculpted 5-Finger Ligne Claire Alex MC Steering-Wheel Hand & Bomber Sleeve ──
function buildAlexSteeringHand(side, skinMat, sleeveMat, cuffMat, stripeOrange, stripeCream, watchDialTex) {
  const s = side; // -1 = left hand, +1 = right hand
  const g = new THREE.Group();
  const tag = s < 0 ? 'L' : 'R';

  // 1. Sculpted rounded palm + back-of-hand wrapping outer rim (ONE organic inkGroup!)
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), skinMat);
  palm.scale.set(0.88, 1.18, 1.05);
  palm.position.set(s * 0.012, 0.002, 0.016);
  palm.userData.inkGroup = `alex_palm_${tag}`;
  g.add(palm);

  const wristBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.032, 6, 12), skinMat);
  wristBridge.rotation.x = Math.PI / 2;
  wristBridge.position.set(s * 0.016, -0.012, 0.056);
  wristBridge.userData.inkGroup = `alex_palm_${tag}`;
  g.add(wristBridge);

  // 2. 4 Individual Articulated Curved Fingers gripping OVER & AROUND the Alcantara steering rim!
  const fingerSpecs = [
    { y:  0.032, len1: 0.026, len2: 0.022, r: 0.0095 }, // Index
    { y:  0.011, len1: 0.029, len2: 0.024, r: 0.0098 }, // Middle
    { y: -0.010, len1: 0.027, len2: 0.022, r: 0.0092 }, // Ring
    { y: -0.030, len1: 0.022, len2: 0.018, r: 0.0082 }, // Pinky
  ];
  fingerSpecs.forEach((f, idx) => {
    const fg = new THREE.Group();
    fg.position.set(s * 0.014, f.y, -0.006);
    // Proximal phalanx curving forward over the steering rim
    const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.len1, 5, 10), skinMat);
    p1.rotation.set(Math.PI / 2, 0, s * 0.35);
    p1.position.set(-s * 0.012, 0, -0.014);
    p1.userData.inkGroup = `alex_f_${tag}_${idx}`;
    fg.add(p1);
    // Distal phalanx curling snugly inward behind the steering rim
    const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.92, f.len2, 5, 10), skinMat);
    p2.rotation.set(0.25, 0, s * 1.15);
    p2.position.set(-s * 0.028, 0, -0.022);
    p2.userData.inkGroup = `alex_f_${tag}_${idx}`;
    fg.add(p2);
    g.add(fg);
  });

  // 3. Opposing Articulated Thumb resting cleanly along the inner GT3 wheel thumb-notch!
  const thumb1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.026, 6, 10), skinMat);
  thumb1.rotation.set(0.15, 0, -s * 1.12);
  thumb1.position.set(-s * 0.016, 0.022, 0.018);
  thumb1.userData.inkGroup = `alex_thumb_${tag}`;
  g.add(thumb1);
  const thumb2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.020, 6, 10), skinMat);
  thumb2.rotation.set(0.20, 0, -s * 1.38);
  thumb2.position.set(-s * 0.038, 0.012, 0.012);
  thumb2.userData.inkGroup = `alex_thumb_${tag}`;
  g.add(thumb2);

  // 4. Iconic Alex MC Sky-Blue Analog Wristwatch (Left Wrist Only — tilted cleanly toward Alex's eyes!)
  if (s < 0) {
    const watchBlueMat = toonMat(0x38bdf8, { steps: 1 });
    const strapMat = toonMat(0x1e293b, { steps: 2 });
    const watchG = new THREE.Group();
    watchG.position.set(-0.014, -0.008, 0.064);
    watchG.rotation.set(0.45, -0.15, 0.22);

    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.031, 0.026, 18), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.userData.inkGroup = 'alex_watch_strap';
    watchG.add(strap);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.014, 20), watchBlueMat);
    bezel.position.set(0.0, 0.025, 0.0);
    bezel.userData.inkGroup = 'alex_watch_case';
    watchG.add(bezel);

    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.020, 20),
      new THREE.MeshBasicMaterial({ map: watchDialTex, toneMapped: false })
    );
    dial.rotation.x = -Math.PI / 2;
    dial.position.set(0.0, 0.0325, 0.0);
    dial.userData.noInk = true;
    watchG.add(dial);
    g.add(watchG);
  }

  // 5. Chunky Ribbed Bomber Jacket Cuff + Full Tapered Charcoal-Navy Forearm Sleeve sweeping DOWNWARD (+rx!) to Alex's shoulders!
  const armPivot = new THREE.Group();
  armPivot.position.set(s * 0.018, -0.018, 0.082);
  // POSITIVE rx (+0.52) angles +Z sleeve cleanly DOWNWARD toward Alex's lower chest/shoulders (NEVER up into eye-line!)
  armPivot.rotation.set(0.52, s * 0.26, -s * 0.10);

  // Ribbed dark knit cuff + crisp cream accent ring right behind watch/wrist!
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.040, 0.046, 16), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0, 0.020);
  cuff.userData.inkGroup = `alex_cuff_${tag}`;
  armPivot.add(cuff);

  const cuffStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.042, 0.012, 16), stripeCream);
  cuffStripe.rotation.x = Math.PI / 2;
  cuffStripe.position.set(0, 0, 0.045);
  cuffStripe.userData.inkGroup = `alex_cuffs_${tag}`;
  armPivot.add(cuffStripe);

  // Full tapered canonical Alex MC charcoal-navy bomber sleeve (sweeps cleanly down to bottom corners!)
  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.064, 0.36, 16), sleeveMat);
  forearm.rotation.x = Math.PI / 2;
  forearm.position.set(0, 0, 0.225);
  forearm.userData.inkGroup = `alex_sleeve_${tag}`;
  armPivot.add(forearm);

  // Canonical twin amber-orange & cream piping stripes running neatly along top-outer bomber sleeve!
  const pipeOrange = box(0.013, 0.011, 0.33, stripeOrange, { x: s * 0.034, y: 0.032, z: 0.22, inkGroup: `alex_so_${tag}` });
  const pipeCream = box(0.010, 0.009, 0.33, stripeCream, { x: s * 0.018, y: 0.042, z: 0.22, inkGroup: `alex_sc_${tag}` });
  armPivot.add(pipeOrange, pipeCream);

  g.add(armPivot);
  return g;
}

// ── Reusable Sculpted 3D Motorsport Racing Bucket Seat (Hugs Seated Actor!) ──
// Exact fit for toon-character.js `pose: 'sit'` (hips.y = 0.48, thighs forward -Z, back at z+0.13)
function buildRacingBucketSeat(xCenter, zHip, includeSeatbelt = false) {
  const g = new THREE.Group();
  const shellMat = toonMat(0x283142, { steps: 2 });
  const insertMat = toonMat(0xffffff, { map: makeQuiltedSeatTex(), steps: 2 });
  const bolsterMat = toonMat(0x334155, { steps: 2 });
  const redPiping = toonMat(0xe11d48, { steps: 1 });
  const metalMat = toonMat(0xcbd5e1, { steps: 2 });

  // 1. Deep seat pan directly under hips (top y = 0.39, strictly below hips.y = 0.48 -> ZERO leg/hand clipping!)
  g.add(box(0.56, 0.12, 0.56, shellMat, { x: xCenter, y: 0.32, z: zHip - 0.15, inkGroup: `seat_pan_${xCenter}` }));
  g.add(box(0.42, 0.03, 0.48, insertMat, { x: xCenter, y: 0.39, z: zHip - 0.15, inkGroup: `seat_ins_${xCenter}` }));
  // Sleek low thigh bolsters (top y = 0.44, never intersecting swinging forearms!)
  for (const sx of [-0.26, 0.26]) {
    g.add(box(0.09, 0.10, 0.52, bolsterMat, { x: xCenter + sx, y: 0.38, z: zHip - 0.14, inkGroup: `seat_tb_${xCenter}_${sx}` }));
    g.add(box(0.025, 0.025, 0.50, redPiping, { x: xCenter + sx, y: 0.44, z: zHip - 0.14, inkGroup: `seat_tbp_${xCenter}_${sx}` }));
  }

  // 2. Curved tall backrest strictly BEHIND actor's entire shoulder & arm-swing volume (z = zHip + 0.27 -> ZERO arm penetration!)
  const backGroup = new THREE.Group();
  backGroup.position.set(xCenter, 0.40, zHip + 0.27);
  backGroup.rotation.x = -0.16;

  // Center quilted spine insert + carbon outer shell
  backGroup.add(box(0.54, 0.68, 0.08, shellMat, { y: 0.34, z: 0.05, inkGroup: `seat_bk_${xCenter}` }));
  backGroup.add(box(0.40, 0.58, 0.03, insertMat, { y: 0.34, z: 0.00, inkGroup: `seat_bki_${xCenter}` }));
  // Flush lateral bolsters staying STRICTLY behind actor's shoulders (depth 0.06, z = +0.02 -> ZERO shoulder/arm clipping!)
  for (const sx of [-0.27, 0.27]) {
    backGroup.add(box(0.08, 0.58, 0.06, bolsterMat, { x: sx, y: 0.34, z: 0.02, inkGroup: `seat_wg_${xCenter}_${sx}` }));
    backGroup.add(box(0.022, 0.56, 0.02, redPiping, { x: sx * 0.96, y: 0.34, z: -0.015, inkGroup: `seat_wp_${xCenter}_${sx}` }));
  }
  // Motorsport harness pass-through eyelets (silver trim)
  for (const sx of [-0.11, 0.11]) {
    backGroup.add(box(0.08, 0.045, 0.03, metalMat, { x: sx, y: 0.58, z: -0.005, inkGroup: `seat_hl_${xCenter}_${sx}` }));
  }
  // Contoured integrated racing headrest directly behind actor's head!
  backGroup.add(box(0.30, 0.22, 0.08, bolsterMat, { y: 0.78, z: 0.03, inkGroup: `seat_hr_${xCenter}` }));
  backGroup.add(box(0.22, 0.14, 0.02, redPiping, { y: 0.78, z: -0.015, inkGroup: `seat_hrp_${xCenter}` }));
  g.add(backGroup);

  // 3. Flush Racing Harness Buckle + Straps tucked cleanly onto backrest (ZERO floating bars or chest clipping!)
  if (includeSeatbelt) {
    g.add(box(0.060, 0.075, 0.040, metalMat, { x: xCenter - 0.28, y: 0.48, z: zHip - 0.02, inkGroup: 'lukas_buckle' }));
    g.add(box(0.036, 0.028, 0.045, redPiping, { x: xCenter - 0.28, y: 0.50, z: zHip - 0.02, inkGroup: 'lukas_buckle_btn' }));
    for (const sx of [-0.11, 0.11]) {
      const strap = box(0.048, 0.42, 0.018, redPiping, { x: xCenter + sx, y: 0.76, z: zHip + 0.23, inkGroup: `lukas_strap_${sx}` });
      strap.rotation.x = -0.16;
      g.add(strap);
    }
  }

  return g;
}

// ── Hero Builder: CLOSED German GT3 Supercar Coupe Cockpit + Rich Interior ───
function buildSportsCarCockpit() {
  const root = new THREE.Group();
  const carbonMat = toonMat(0xffffff, { map: makeCarbonTex(), steps: 2 });
  const charcoalMat = toonMat(0x283042, { steps: 2 });     // warm readable charcoal (NEVER murky black void!)
  const slateTrim = toonMat(0x3b475e, { steps: 2 });
  const headlinerMat = toonMat(0x2d3548, { steps: 2 });
  const redPaint = toonMat(0xe11d48, { steps: 2 });
  const stitchAmber = toonMat(0xf97316, { steps: 1 });
  const metalSilver = toonMat(0xcbd5e1, { steps: 2 });

  // ── 1. Sculpted Exterior Guards Red GT Hood (OUTSIDE windshield at z = -1.10..-2.70!) ──
  const hood = box(2.14, 0.14, 1.62, redPaint, { x: 0, y: 0.70, z: -1.88, inkGroup: 'gt_hood' });
  hood.rotation.x = 0.07;
  root.add(hood);
  for (const sx of [-0.66, 0.66]) {
    const bulge = box(0.46, 0.09, 1.32, redPaint, { x: sx, y: 0.78, z: -1.78, inkGroup: `gt_bulge_${sx}` });
    bulge.rotation.x = 0.07;
    root.add(bulge);
    const vent = box(0.24, 0.04, 0.36, charcoalMat, { x: sx * 0.74, y: 0.80, z: -1.62, inkGroup: `gt_vent_${sx}` });
    vent.rotation.x = 0.07;
    root.add(vent);
  }
  for (const sx of [-0.78, 0.78]) {
    const hl = box(0.26, 0.07, 0.12, glowMat(0xfef9c3, 1.8), { x: sx, y: 0.64, z: -2.66, ol: 0 });
    hl.userData.noInk = true;
    root.add(hl);
    const beam = new THREE.Mesh(
      new THREE.PlaneGeometry(2.6, 22),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })
    );
    beam.rotation.x = -Math.PI / 2;
    beam.position.set(sx * 1.1, 0.06, -13.5);
    beam.userData.noInk = true;
    root.add(beam);
  }

  // ── 2. Full Sculpted GT Dashboard + Twin Turbine Air Vents + Center Infotainment Screen ──
  // Main upper dash cowl sitting cleanly forward of passenger knees (z = -0.92..-1.24)
  root.add(box(2.38, 0.24, 0.44, charcoalMat, { x: 0.06, y: 0.80, z: -1.04, inkGroup: 'gt_dash_top' }));
  root.add(box(2.34, 0.26, 0.36, carbonMat, { x: 0.06, y: 0.56, z: -1.02, inkGroup: 'gt_dash_low' }));
  // Amber motorsport contrast stitching strip across full dashboard
  root.add(box(2.34, 0.028, 0.04, stitchAmber, { x: 0.06, y: 0.89, z: -0.81, inkGroup: 'gt_dash_stitch' }));
  // Sculpted leather instrument binnacle hood pushed forward (z=-0.84) -> huge 28cm gap behind steering wheel!
  root.add(box(0.50, 0.19, 0.26, charcoalMat, { x: -0.46, y: 1.00, z: -0.84, inkGroup: 'gt_binnacle' }));
  root.add(box(0.48, 0.024, 0.04, redPaint, { x: -0.46, y: 1.10, z: -0.71, inkGroup: 'gt_bin_trim' }));

  // 4 Metallic Circular Turbine AC Air Vents cleanly inset inside dashboard (ZERO door overlap!)
  for (const vx of [-0.88, -0.04, 0.24, 0.86]) {
    const ring = cyl(0.052, 0.052, 0.036, metalSilver, { x: vx, y: 0.77, z: -0.82, inkGroup: `gt_vent_${vx}` });
    ring.rotation.x = Math.PI / 2;
    root.add(ring);
    const core = cyl(0.035, 0.035, 0.040, charcoalMat, { x: vx, y: 0.77, z: -0.815, inkGroup: `gt_ventc_${vx}` });
    core.rotation.x = Math.PI / 2;
    root.add(core);
  }

  // Center-Console Recessed Infotainment Display (replaces floating windshield HUD!)
  root.add(box(0.38, 0.24, 0.06, slateTrim, { x: 0.10, y: 0.76, z: -0.80, inkGroup: 'gt_nav_bezel' }));
  const navNormal = plane(0.34, 0.21, new THREE.MeshBasicMaterial({ map: makeCenterNavTex('normal'), toneMapped: false }), { ol: 0 });
  navNormal.position.set(0.10, 0.76, -0.768);
  navNormal.userData.noInk = true;
  root.add(navNormal);
  const navAlert130 = plane(0.34, 0.21, new THREE.MeshBasicMaterial({ map: makeCenterNavTex('alert130'), toneMapped: false }), { ol: 0 });
  navAlert130.position.set(0.10, 0.76, -0.768);
  navAlert130.userData.noInk = true;
  navAlert130.visible = false;
  root.add(navAlert130);

  // ── 3. Swappable 3x HD Porsche-Style 3-Dial GT Digital Cluster (recessed cleanly INSIDE binnacle at z=-0.705!) ──
  const clusterSpecs = [
    ['spd294',      '294', '6', 0.82, '#38bdf8', 'open'],
    ['spd294Alert', '294', '6', 0.82, '#38bdf8', '130_alert'],
    ['spd302',      '302', '7', 0.96, '#f97316', '130_alert'],
    ['spdAbs',      '184', '4', 0.62, '#ef4444', 'abs'],
    ['spd130',      '130', '5', 0.36, '#38bdf8', '130_ok'],
  ];
  const clusterPlates = {};
  for (const [key, spd, gear, rpm, col, rMode] of clusterSpecs) {
    const tex = makeGtClusterTex(spd, gear, rpm, col, rMode);
    const p = plane(0.43, 0.145, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), { ol: 0 });
    p.position.set(-0.46, 0.99, -0.705);
    p.rotation.x = -0.10;
    p.userData.noInk = true;
    p.visible = key === 'spd294';
    root.add(p);
    clusterPlates[key] = p;
  }

  // ── 4. Raised Flat-Bottom Alcantara Steering Wheel + Sculpted 5-Finger Alex MC Hands & Bomber Sleeves! ──
  const wheelRig = new THREE.Group();
  wheelRig.position.set(-0.46, 0.935, -0.37);
  wheelRig.rotation.x = -0.16;

  const wheelSpin = new THREE.Group();
  wheelRig.add(wheelSpin);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.182, 0.022, 12, 32), charcoalMat);
  rim.userData.inkGroup = 'gt_wheel_rim';
  wheelSpin.add(rim);
  wheelSpin.add(box(0.026, 0.048, 0.048, redPaint, { y: 0.182, inkGroup: 'gt_wheel_mark' }));

  const hub = cyl(0.052, 0.056, 0.042, carbonMat, { inkGroup: 'gt_wheel_hub' });
  hub.rotation.x = Math.PI / 2;
  wheelSpin.add(hub);
  wheelSpin.add(box(0.33, 0.028, 0.024, metalSilver, { y: -0.012, inkGroup: 'gt_spokes' }));
  wheelSpin.add(box(0.034, 0.15, 0.024, metalSilver, { y: -0.095, inkGroup: 'gt_spokes' }));

  const paddleL = box(0.036, 0.088, 0.012, metalSilver, { x: -0.122, y: 0.032, z: -0.042, inkGroup: 'gt_pad_l' });
  const paddleR = box(0.036, 0.088, 0.012, redPaint, { x: 0.122, y: 0.032, z: -0.042, inkGroup: 'gt_pad_r' });
  wheelSpin.add(paddleL, paddleR);

  // Studio-Grade 5-Finger Articulated Alex MC Hands gripping 10-and-2 cleanly above captions!
  const sleeveMat = toonMat(0x262d42, { steps: 2 });
  const cuffMat = toonMat(0x181d2b, { steps: 2 });
  const skinMat = toonMat(0xf2c6a0, { steps: 2 });
  const creamStripe = toonMat(0xfef3c7, { steps: 1 });
  const watchDialTex = makeWatchDialTex();

  const leftHand = buildAlexSteeringHand(-1, skinMat, sleeveMat, cuffMat, stitchAmber, creamStripe, watchDialTex);
  leftHand.position.set(-0.174, 0.062, 0.008);
  leftHand.rotation.z = -0.22; // follows 10-o'clock rim tangent!
  wheelSpin.add(leftHand);

  const rightHand = buildAlexSteeringHand(1, skinMat, sleeveMat, cuffMat, stitchAmber, creamStripe, watchDialTex);
  rightHand.position.set(0.174, 0.062, 0.008);
  rightHand.rotation.z = 0.22; // follows 2-o'clock rim tangent!
  wheelSpin.add(rightHand);

  root.add(wheelRig);

  // ── 5. Detailed Center Console Tunnel (PDK Shifter + Start Button + Climate Dials + Armrest!) ──
  root.add(box(0.32, 0.32, 1.56, carbonMat, { x: 0.09, y: 0.42, z: -0.14, inkGroup: 'gt_console' }));
  // Brushed silver side trim rails along center tunnel (eliminates blank dark void!)
  for (const sx of [-0.07, 0.25]) {
    root.add(box(0.03, 0.04, 1.48, metalSilver, { x: sx, y: 0.59, z: -0.14, inkGroup: `gt_ctrim_${sx}` }));
  }
  // Sculpted PDK metallic gear shifter + leather boot
  root.add(box(0.12, 0.06, 0.14, slateTrim, { x: 0.09, y: 0.60, z: -0.44, inkGroup: 'gt_shift_base' }));
  root.add(cyl(0.018, 0.022, 0.12, metalSilver, { x: 0.09, y: 0.68, z: -0.44, inkGroup: 'gt_shift_rod' }));
  root.add(box(0.065, 0.055, 0.075, charcoalMat, { x: 0.09, y: 0.75, z: -0.44, inkGroup: 'gt_shift_knob' }));
  root.add(box(0.04, 0.018, 0.04, redPaint, { x: 0.09, y: 0.785, z: -0.44, inkGroup: 'gt_shift_cap' }));
  // Glowing Red Engine Start button + Sport+ rotary drive dial
  const startBtn = cyl(0.024, 0.024, 0.02, glowMat(0xef4444, 1.5), { x: -0.01, y: 0.595, z: -0.62, ol: 0 });
  startBtn.userData.noInk = true;
  root.add(startBtn);
  root.add(cyl(0.032, 0.036, 0.025, metalSilver, { x: 0.18, y: 0.595, z: -0.62, inkGroup: 'gt_mode_dial' }));
  // Stitched center armrest pad behind shifter
  root.add(box(0.28, 0.08, 0.52, slateTrim, { x: 0.09, y: 0.60, z: 0.10, inkGroup: 'gt_armrest' }));
  root.add(box(0.28, 0.02, 0.48, redPaint, { x: 0.09, y: 0.645, z: 0.10, inkGroup: 'gt_arm_stitch' }));

  // ── 6. Sculpted Racing Bucket Seats (Driver seat behind Alex's eyes at z=+0.38; Lukas centered cleanly at [0.60, 0.04]!) ──
  root.add(buildRacingBucketSeat(-0.46, 0.38, false));
  const lukasSeat = buildRacingBucketSeat(0.60, 0.04, true);
  root.add(lukasSeat);

  // ── 7. COMPLETELY CLOSED GT COUPE ROOF, A/B PILLARS, REAR BULKHEAD & DOOR CARDS (ZERO OPEN ROOF!) ──
  // Continuous solid roof headliner from windshield header (z = -0.96) all the way past rear bulkhead (z = +0.96)!
  root.add(box(2.44, 0.09, 1.94, headlinerMat, { x: 0.06, y: 1.66, z: 0.00, inkGroup: 'gt_roof_main' }));
  // Front windshield roof header & twin folding sun visors
  root.add(box(2.38, 0.10, 0.18, charcoalMat, { x: 0.06, y: 1.60, z: -0.92, inkGroup: 'gt_header' }));
  root.add(box(0.56, 0.028, 0.16, slateTrim, { x: -0.46, y: 1.56, z: -0.82, inkGroup: 'gt_visor_l' }));
  root.add(box(0.56, 0.028, 0.16, slateTrim, { x: 0.62, y: 1.56, z: -0.82, inkGroup: 'gt_visor_r' }));
  // Overhead dome light console + rearview mirror mounted cleanly to header
  const domeLight = box(0.18, 0.025, 0.10, glowMat(0xfef3c7, 1.2), { x: 0.06, y: 1.60, z: -0.58, ol: 0 });
  domeLight.userData.noInk = true;
  root.add(domeLight);
  root.add(box(0.03, 0.09, 0.03, charcoalMat, { x: 0.02, y: 1.56, z: -0.78, inkGroup: 'gt_rvm_stem' }));
  root.add(box(0.24, 0.068, 0.032, charcoalMat, { x: 0.02, y: 1.49, z: -0.76, inkGroup: 'gt_rvm' }));
  const rvGlass = plane(0.21, 0.052, new THREE.MeshBasicMaterial({ color: 0x1e293b }), { ol: 0 });
  rvGlass.position.set(0.02, 1.49, -0.742);
  rvGlass.userData.noInk = true;
  root.add(rvGlass);

  // Left & Right Upper Roof Side Rails connecting A-pillars to B-pillars seamlessly!
  root.add(box(0.11, 0.09, 1.92, charcoalMat, { x: -1.12, y: 1.60, z: 0.00, inkGroup: 'gt_rail_l' }));
  root.add(box(0.11, 0.09, 1.92, charcoalMat, { x: 1.24, y: 1.60, z: 0.00, inkGroup: 'gt_rail_r' }));

  // Sculpted Front A-Pillars connecting dash corners (z=-1.14, y=0.84) cleanly up to windshield header (z=-0.92, y=1.60)!
  const pillarL = box(0.09, 0.88, 0.10, charcoalMat, { x: -1.10, y: 1.24, z: -1.03, inkGroup: 'gt_pil_l' });
  pillarL.rotation.set(0.28, 0, -0.05);
  root.add(pillarL);
  const pillarR = box(0.09, 0.88, 0.10, charcoalMat, { x: 1.22, y: 1.24, z: -1.03, inkGroup: 'gt_pil_r' });
  pillarR.rotation.set(0.28, 0, 0.05);
  root.add(pillarR);

  // Solid B-Pillars behind seats (z = +0.34) + Enclosed Rear Carbon Bulkhead + GT Roll-Cage Crossbar!
  root.add(box(0.12, 1.26, 0.20, charcoalMat, { x: -1.12, y: 1.00, z: 0.42, inkGroup: 'gt_bpil_l' }));
  root.add(box(0.12, 1.26, 0.20, charcoalMat, { x: 1.24, y: 1.00, z: 0.42, inkGroup: 'gt_bpil_r' }));
  // Closed rear cabin firewall & upper rear shelf behind seats (z = +0.86)
  root.add(box(2.44, 0.92, 0.14, charcoalMat, { x: 0.06, y: 0.68, z: 0.86, inkGroup: 'gt_bulkhead' }));
  root.add(box(2.44, 0.22, 0.14, headlinerMat, { x: 0.06, y: 1.54, z: 0.86, inkGroup: 'gt_rear_hdr' }));
  // GT3 RS Red tubular roll-cage bar behind seats (gives awesome sports-car depth behind Lukas!)
  const rollBar = cyl(0.032, 0.032, 2.24, redPaint, { x: 0.06, y: 1.18, z: 0.66, inkGroup: 'gt_rollbar' });
  rollBar.rotation.z = Math.PI / 2;
  root.add(rollBar);

  // Full Left & Right Sculpted Interior Door Panels (armrests, red trim strips, metallic handles, speakers!)
  for (const [dx, sideSign] of [[-1.12, -1], [1.24, 1]]) {
    root.add(box(0.14, 0.56, 1.66, charcoalMat, { x: dx, y: 0.54, z: -0.22, inkGroup: `gt_door_${sideSign}` }));
    root.add(box(0.16, 0.045, 1.60, redPaint, { x: dx + sideSign * 0.02, y: 0.82, z: -0.22, inkGroup: `gt_dtrim_${sideSign}` }));
    // Door inner padded armrest + metallic latch handle
    root.add(box(0.10, 0.09, 0.72, slateTrim, { x: dx - sideSign * 0.07, y: 0.64, z: -0.22, inkGroup: `gt_darm_${sideSign}` }));
    root.add(box(0.03, 0.045, 0.14, metalSilver, { x: dx - sideSign * 0.08, y: 0.75, z: -0.58, inkGroup: `gt_dhand_${sideSign}` }));
  }
  // Exterior aerodynamic red wing mirror on passenger side
  root.add(box(0.24, 0.12, 0.14, redPaint, { x: 1.40, y: 0.88, z: -0.96, inkGroup: 'gt_mirror_r' }));

  // Animated Passenger Side Window Glass (rolls cleanly down on Beat 6!)
  const passWindowGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(1.36, 0.74),
    new THREE.MeshBasicMaterial({ color: 0xbae6fd, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })
  );
  passWindowGlass.rotation.y = Math.PI / 2;
  passWindowGlass.position.set(1.22, 1.22, -0.28);
  passWindowGlass.userData.noInk = true;
  root.add(passWindowGlass);

  // Textured Carbon Cabin Floor + Subtle Warm Cabin Fill Lights (eliminates murky dark voids!)
  root.add(box(2.44, 0.08, 2.08, carbonMat, { x: 0.06, y: 0.24, z: -0.14, inkGroup: 'gt_floor' }));

  const dashGlow = new THREE.PointLight(0xff9c5a, 1.35, 3.6, 1.4);
  dashGlow.position.set(-0.25, 1.15, -0.45);
  root.add(dashGlow);

  const cabinFill = new THREE.PointLight(0xdbeafe, 0.85, 4.2, 1.4);
  cabinFill.position.set(0.35, 1.45, -0.10);
  root.add(cabinFill);

  const strobeBlueLight = new THREE.PointLight(0x2563eb, 0.0, 8.5, 1.3);
  strobeBlueLight.position.set(2.1, 1.55, -0.25);
  root.add(strobeBlueLight);

  const strobeWhiteLight = new THREE.PointLight(0xe0f2fe, 0.0, 7.5, 1.3);
  strobeWhiteLight.position.set(2.1, 1.55, 0.35);
  root.add(strobeWhiteLight);

  return {
    root, wheelSpin, paddleR, clusterPlates, navNormal, navAlert130,
    passWindowGlass, rvGlass, strobeBlueLight, strobeWhiteLight, lukasSeat,
  };
}

// ── Hero Builder: Overhead German Steel Autobahn Gantry (Schilderbrücke) ─────
function buildAutobahnGantry(mode = 'plain', z282Tex, r130Tex, dirTex) {
  const g = new THREE.Group();
  const steelMat = toonMat(0x64748b, { steps: 2 });
  const darkSteel = toonMat(0x334155, { steps: 2 });
  for (const sx of [-8.4, 8.4]) {
    g.add(box(0.46, 6.4, 0.46, steelMat, { x: sx, y: 3.2, inkGroup: `gan_p_${sx}` }));
    g.add(box(0.76, 0.45, 0.76, darkSteel, { x: sx, y: 0.22, inkGroup: `gan_b_${sx}` }));
  }
  g.add(box(17.6, 0.34, 0.44, steelMat, { y: 6.1, inkGroup: 'gan_top' }));
  g.add(box(17.6, 0.24, 0.36, darkSteel, { y: 5.2, inkGroup: 'gan_bot' }));
  for (const lx of [-4.5, 0.0, 4.5]) {
    const bulb = box(0.65, 0.14, 0.26, glowMat(0xfde047, 1.8), { x: lx, y: 4.98, z: 0.24, ol: 0 });
    bulb.userData.noInk = true;
    g.add(bulb);
  }

  if (mode === 'unrestricted') {
    g.add(box(2.75, 2.75, 0.16, darkSteel, { x: -2.15, y: 4.95, z: 0.28, inkGroup: 'gan_z282_f' }));
    const face = plane(2.60, 2.60, new THREE.MeshBasicMaterial({ map: z282Tex, toneMapped: false }), { ol: 0 });
    face.position.set(-2.15, 4.95, 0.38);
    face.userData.noInk = true;
    g.add(face);

    g.add(box(4.8, 1.8, 0.14, darkSteel, { x: 2.6, y: 5.3, z: 0.28, inkGroup: 'gan_dir_f' }));
    const dirFace = plane(4.65, 1.68, new THREE.MeshBasicMaterial({ map: dirTex, toneMapped: false }), { ol: 0 });
    dirFace.position.set(2.6, 5.3, 0.37);
    dirFace.userData.noInk = true;
    g.add(dirFace);
  } else if (mode === 'richt130') {
    for (const sx of [-2.15, 1.65]) {
      g.add(box(2.50, 2.50, 0.16, darkSteel, { x: sx, y: 4.95, z: 0.28, inkGroup: `gan_130_${sx}` }));
      const face = plane(2.36, 2.36, new THREE.MeshBasicMaterial({ map: r130Tex, toneMapped: false }), { ol: 0 });
      face.position.set(sx, 4.95, 0.38);
      face.userData.noInk = true;
      g.add(face);
    }
    const glow130 = new THREE.PointLight(0x38bdf8, 2.6, 16, 1.4);
    glow130.position.set(-0.2, 4.5, 1.2);
    g.add(glow130);
  } else {
    g.add(box(4.6, 1.7, 0.14, darkSteel, { x: 0.4, y: 5.5, z: 0.28, inkGroup: 'gan_p_dir' }));
    const dirFace = plane(4.45, 1.58, new THREE.MeshBasicMaterial({ map: dirTex, toneMapped: false }), { ol: 0 });
    dirFace.position.set(0.4, 5.5, 0.37);
    dirFace.userData.noInk = true;
    g.add(dirFace);
  }
  return g;
}

// ── Hero Builder: Boxy Silver Hatchback (Near-Miss Cut-In Car!) ──────────────
function buildSilverHatchback() {
  const g = new THREE.Group();
  const silver = toonMat(0xdbeafe, { steps: 2 });
  const darkTrim = toonMat(0x1e293b, { steps: 2 });
  const glass = toonMat(0x334155, { steps: 1 });
  g.add(box(1.82, 0.58, 3.85, silver, { y: 0.54, inkGroup: 'hb_body' }));
  g.add(box(1.60, 0.56, 2.15, silver, { y: 1.08, z: 0.25, inkGroup: 'hb_cab' }));
  g.add(box(1.46, 0.42, 0.08, glass, { y: 1.08, z: 1.33, inkGroup: 'hb_rwin' }));
  g.add(box(1.84, 0.18, 0.22, darkTrim, { y: 0.34, z: 1.88, inkGroup: 'hb_bump' }));
  g.add(box(0.58, 0.15, 0.04, toonMat(0xf8fafc, { steps: 1 }), { y: 0.52, z: 1.94, inkGroup: 'hb_plate' }));
  const tlL = box(0.42, 0.20, 0.09, glowMat(0xef4444, 2.6), { x: -0.62, y: 0.68, z: 1.94, ol: 0 });
  const tlR = box(0.42, 0.20, 0.09, glowMat(0xef4444, 2.6), { x: 0.62, y: 0.68, z: 1.94, ol: 0 });
  const tlTop = box(0.56, 0.07, 0.07, glowMat(0xef4444, 2.4), { x: 0, y: 1.30, z: 1.34, ol: 0 });
  tlL.userData.noInk = tlR.userData.noInk = tlTop.userData.noInk = true;
  g.add(tlL, tlR, tlTop);
  for (const [wx, wz] of [[-0.84, -1.18], [0.84, -1.18], [-0.84, 1.18], [0.84, 1.18]]) {
    const w = cyl(0.30, 0.30, 0.22, darkTrim, { x: wx, y: 0.30, z: wz, inkGroup: `hb_w_${wx}_${wz}` });
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  g.add(DETAIL.groundShadow(1.25, 2.15, 0.42));
  return g;
}

// ── Hero Builder: European Freight Semi-Truck (LKW in Right Lane) ────────────
function buildFreightTruck(trailerColor = 0xf8fafc) {
  const g = new THREE.Group();
  const cabMat = toonMat(0x1d4ed8, { steps: 2 });
  const trMat = toonMat(trailerColor, { steps: 2 });
  const dark = toonMat(0x1e293b, { steps: 2 });
  g.add(box(2.45, 2.85, 8.6, trMat, { y: 2.15, z: 1.1, inkGroup: 'trk_box' }));
  const bar = box(2.30, 0.16, 0.12, glowMat(0xf97316, 1.6), { y: 0.92, z: 5.42, ol: 0 });
  bar.userData.noInk = true;
  g.add(bar);
  for (const sx of [-0.95, 0.95]) {
    const tl = box(0.36, 0.18, 0.08, glowMat(0xef4444, 2.0), { x: sx, y: 0.72, z: 5.42, ol: 0 });
    tl.userData.noInk = true;
    g.add(tl);
  }
  g.add(box(2.38, 2.35, 2.4, cabMat, { y: 1.75, z: -4.5, inkGroup: 'trk_cab' }));
  for (const wz of [-4.6, -1.4, 2.2, 3.8]) {
    for (const wx of [-1.18, 1.18]) {
      const wh = cyl(0.46, 0.46, 0.30, dark, { x: wx, y: 0.46, z: wz, inkGroup: `trk_w_${wx}_${wz}` });
      wh.rotation.z = Math.PI / 2;
      g.add(wh);
    }
  }
  g.add(DETAIL.groundShadow(1.65, 5.8, 0.44));
  return g;
}

// ── Hero Builder: Closed Silver-and-Blue German Autobahnpolizei Patrol Wagon ─
function buildPolizeiCruiser(liveryTex) {
  const g = new THREE.Group();
  const silver = toonMat(0xe2e8f0, { steps: 2 });
  const policeBlue = toonMat(0x0369a1, { steps: 2 });
  const hiVisYellow = toonMat(0xd9f99d, { steps: 1 });
  const dark = toonMat(0x1e293b, { steps: 2 });
  const tintedGlass = toonMat(0x283548, { steps: 1 });

  // Body + Hood + Full Enclosed Roof + Rear Cargo Section (top door sill y=0.66 -> Officer Weber's hands 100% ABOVE door!)
  g.add(box(1.88, 0.40, 4.45, silver, { y: 0.46, inkGroup: 'pol_body' }));
  g.add(box(1.78, 0.06, 1.38, policeBlue, { y: 0.68, z: -1.35, inkGroup: 'pol_hood' }));
  g.add(box(1.78, 0.10, 2.42, silver, { y: 1.84, z: 0.24, inkGroup: 'pol_roof' }));
  // Closed rear cargo sides & tinted rear cabin wall behind Officer Weber
  g.add(box(1.76, 1.08, 0.14, tintedGlass, { y: 1.26, z: 1.38, inkGroup: 'pol_rear_glass' }));
  g.add(box(0.08, 1.08, 0.72, tintedGlass, { x: -0.84, y: 1.26, z: 1.04, inkGroup: 'pol_rside_l' }));
  g.add(box(0.08, 1.08, 0.72, tintedGlass, { x: 0.84, y: 1.26, z: 1.04, inkGroup: 'pol_rside_r' }));
  // Sculpted A-pillars & B-pillars framing open driver window cleanly around Officer Weber!
  for (const [px, pz] of [[-0.84, -0.94], [0.84, -0.94], [-0.84, 0.66], [0.84, 0.66]]) {
    g.add(box(0.09, 1.12, 0.10, dark, { x: px, y: 1.28, z: pz, inkGroup: `pol_p_${px}_${pz}` }));
  }
  // Driver headrest behind Officer Weber inside Polizei cruiser!
  g.add(box(0.38, 0.72, 0.12, dark, { x: -0.42, y: 1.06, z: 0.34, inkGroup: 'pol_seat_bk' }));

  const livL = plane(2.35, 0.38, new THREE.MeshBasicMaterial({ map: liveryTex, toneMapped: false }), { ol: 0 });
  livL.position.set(-0.952, 0.52, 0.05);
  livL.rotation.y = -Math.PI / 2;
  livL.userData.noInk = true;
  g.add(livL);
  g.add(box(0.04, 0.09, 4.1, hiVisYellow, { x: -0.945, y: 0.32, inkGroup: 'pol_hv' }));

  // Flashing German Blue-and-White LED Roof Lightbar ("Blaulicht")!
  g.add(box(1.24, 0.08, 0.32, dark, { y: 1.91, z: -0.05, inkGroup: 'pol_bar_base' }));
  const barBlueL = box(0.46, 0.14, 0.28, glowMat(0x2563eb, 2.8), { x: -0.36, y: 2.00, z: -0.05, ol: 0 });
  const barBlueR = box(0.46, 0.14, 0.28, glowMat(0x2563eb, 2.8), { x: 0.36, y: 2.00, z: -0.05, ol: 0 });
  const barCenter = box(0.24, 0.13, 0.28, glowMat(0xf8fafc, 2.6), { x: 0.0, y: 2.00, z: -0.05, ol: 0 });
  barBlueL.userData.noInk = barBlueR.userData.noInk = barCenter.userData.noInk = true;
  g.add(barBlueL, barBlueR, barCenter);

  for (const sx of [-0.66, 0.66]) {
    const hl = box(0.32, 0.14, 0.08, glowMat(0xfef9c3, 2.0), { x: sx, y: 0.56, z: -2.23, ol: 0 });
    const tl = box(0.36, 0.14, 0.08, glowMat(0xef4444, 1.8), { x: sx, y: 0.56, z: 2.23, ol: 0 });
    hl.userData.noInk = tl.userData.noInk = true;
    g.add(hl, tl);
  }
  for (const [wx, wz] of [[-0.88, -1.35], [0.88, -1.35], [-0.88, 1.35], [0.88, 1.35]]) {
    const wh = cyl(0.32, 0.32, 0.24, dark, { x: wx, y: 0.32, z: wz, inkGroup: `pol_w_${wx}_${wz}` });
    wh.rotation.z = Math.PI / 2;
    g.add(wh);
  }
  g.add(DETAIL.groundShadow(1.35, 2.45, 0.42));
  return { group: g, barBlueL, barBlueR, barCenter };
}

// ── Distant German Wind Turbine (Slow Spinning Rotor in Layer 1 Horizon!) ───
function buildWindTurbine(h = 26) {
  const g = new THREE.Group();
  const white = toonMat(0xe2e8f0, { steps: 1 });
  g.add(cyl(0.22, 0.58, h, white, { y: h / 2, inkGroup: 'wt_t' }));
  const rotor = new THREE.Group();
  rotor.position.set(0, h, 0.45);
  for (let i = 0; i < 3; i++) {
    const blade = box(0.26, 7.2, 0.10, white, { y: 3.6, inkGroup: `wt_b_${i}` });
    const pivot = new THREE.Group();
    pivot.rotation.z = (i * Math.PI * 2) / 3;
    pivot.add(blade);
    rotor.add(pivot);
  }
  g.add(rotor);
  return { group: g, rotor };
}

export function registerCustomScenes() {
  registerEnvironment('autobahn_gt_cockpit', (b, o) => {
    const rng = makeRng(2026);
    const roadTex = makeAutobahnRoadTex();
    const z282Tex = makeZeichen282Tex();
    const r130Tex = makeRicht130SignTex();
    const dirTex = makeAutobahnDirectionTex();
    const polTex = makePolizeiLiveryTex();

    // ── LAYER 1: Twilight Horizon (Frankfurt Skyline + Wind Turbines + Pines + Valley Mist) ──
    b.backdrop('skyline', { radius: 135, count: 64, minH: 14, maxH: 48, litRatio: 0.62 });
    b.backdrop('treeline', { radius: 74, color: 0x1b2d36, kindTree: 'pine', seed: 19 });
    b.backdrop('mistBank', { radius: 52, layers: 2, height: 8.5, y: 1.2, opacity: 0.36, color: 0x7c6fa0 });

    const turbines = [];
    for (const [tx, tz, th] of [[-42, -95, 28], [-26, -112, 32], [38, -104, 30], [56, -88, 25]]) {
      const wt = buildWindTurbine(th);
      b.add(wt.group, tx, 0, tz, 0.15);
      turbines.push(wt.rotor);
    }

    // ── LAYER 2: High-Speed 4-Lane Autobahn A5 Asphalt + Scrolling Barriers & Shoulders ──
    const ROAD_LEN = 240;
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(16.5, ROAD_LEN),
      toonMat(0xffffff, { map: roadTex, steps: 2 })
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(1.8, 0.0, -96);
    roadMesh.userData.inkGroup = 'ab_road';
    b.group.add(roadMesh);

    const grassMat = toonMat(0x223832, { steps: 2 });
    for (const gx of [-22, 26]) {
      const bank = new THREE.Mesh(new THREE.PlaneGeometry(34, 240), grassMat);
      bank.rotation.x = -Math.PI / 2;
      bank.position.set(gx, -0.02, -96);
      bank.userData.inkGroup = `ab_bank_${gx}`;
      b.group.add(bank);
    }

    const railMat = toonMat(0x94a3b8, { steps: 2 });
    for (const rx of [-5.8, 9.6]) {
      b.group.add(box(0.18, 0.34, 220, railMat, { x: rx, y: 0.66, z: -90, inkGroup: `ab_rail_${rx}` }));
    }

    // Scrolling highway scenery pool: Leitpfosten, left-median lamps, and roadside pines — ALL locked to unified `worldDist(t)`!
    const scrollItems = [];
    const postWhite = toonMat(0xf8fafc, { steps: 1 });
    const postBand = toonMat(0x111827, { steps: 1 });
    const lampPoleMat = toonMat(0x475569, { steps: 2 });
    const lampGlow = glowMat(0xfde047, 2.0);
    const pineLeaf = toonMat(0x1f3d35, { steps: 2 });
    const trunkMat = toonMat(0x4a3121, { steps: 2 });

    const LOOP_LEN = 216;
    const Z_NEAR = 24;
    for (let i = 0; i < 18; i++) {
      const z0 = Z_NEAR - i * (LOOP_LEN / 18);
      const row = new THREE.Group();
      row.position.z = z0;

      for (const sx of [-5.5, 9.3]) {
        row.add(box(0.10, 0.95, 0.08, postWhite, { x: sx, y: 0.48, inkGroup: `lp_${i}_${sx}` }));
        row.add(box(0.11, 0.22, 0.09, postBand, { x: sx, y: 0.72, inkGroup: `lpb_${i}_${sx}` }));
        const refl = box(0.08, 0.10, 0.10, glowMat(0xf59e0b, 2.2), { x: sx, y: 0.74, z: 0.04, ol: 0 });
        refl.userData.noInk = true;
        row.add(refl);
      }

      if (i % 2 === 0) {
        row.add(cyl(0.09, 0.13, 8.2, lampPoleMat, { x: -6.4, y: 4.1, inkGroup: `ap_${i}` }));
        row.add(box(2.2, 0.14, 0.16, lampPoleMat, { x: -5.4, y: 8.1, inkGroup: `aa_${i}` }));
        const bulb = box(0.56, 0.14, 0.28, lampGlow, { x: -4.4, y: 8.0, ol: 0 });
        bulb.userData.noInk = true;
        row.add(bulb);

        for (const px of [-11.5 - rng() * 5, 13.8 + rng() * 5]) {
          const p = new THREE.Group();
          const sc = 0.9 + rng() * 0.6;
          p.position.set(px, 0, (rng() - 0.5) * 4);
          p.scale.setScalar(sc);
          p.add(cyl(0.22, 0.34, 2.4, trunkMat, { y: 1.2, inkGroup: `pt_${i}_${px}` }));
          const c1 = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.2, 7), pineLeaf);
          c1.position.y = 4.0; c1.userData.inkGroup = `pl_${i}_${px}`;
          const c2 = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3.6, 7), pineLeaf);
          c2.position.y = 6.3; c2.userData.inkGroup = `pl_${i}_${px}`;
          p.add(c1, c2);
          row.add(p);
        }
      }

      b.group.add(row);
      scrollItems.push({ group: row, z0 });
    }

    // ── LAYER 3: UNIFIED-VELOCITY HIGHWAY GANTRIES + HERO VEHICLES + CLOSED GT COCKPIT ──
    const cockpit = buildSportsCarCockpit();
    b.group.add(cockpit.root);

    // Repeating plain A5 Frankfurt gantries (spaced every 220m so they NEVER overlap hero gantries!)
    const plainGantries = [];
    for (const zOff of [-60, -170]) {
      const g = buildAutobahnGantry('plain', z282Tex, r130Tex, dirTex);
      g.position.set(1.8, 0, zOff);
      b.group.add(g);
      plainGantries.push({ group: g, z0: zOff });
    }

    // Hero Gantries locked to EXACT physical highway kilometer markers — ZERO slow crawling!
    const gantryUnrestricted = buildAutobahnGantry('unrestricted', z282Tex, r130Tex, dirTex);
    gantryUnrestricted.position.set(1.8, 0, -250);
    b.group.add(gantryUnrestricted);

    const gantry130Clue = buildAutobahnGantry('richt130', z282Tex, r130Tex, dirTex);
    gantry130Clue.position.set(1.8, 0, -250);
    b.group.add(gantry130Clue);

    const gantry130Payoff = buildAutobahnGantry('richt130', z282Tex, r130Tex, dirTex);
    gantry130Payoff.position.set(1.8, 0, -250);
    b.group.add(gantry130Payoff);

    // Passing Traffic & Hero Vehicles
    const truck1 = buildFreightTruck(0xf8fafc);
    truck1.position.set(5.6, 0, -36);
    b.group.add(truck1);

    const truck2 = buildFreightTruck(0xfde047);
    truck2.position.set(5.8, 0, -92);
    b.group.add(truck2);

    const hatchbackCar = buildSilverHatchback();
    hatchbackCar.scale.setScalar(1.18);
    hatchbackCar.position.set(2.4, 0, -78);
    b.group.add(hatchbackCar);

    const polizei = buildPolizeiCruiser(polTex);
    polizei.group.position.set(2.95, 0, 24);
    b.group.add(polizei.group);

    // ── LAYER 4: Subtle Outer-Edge High-Speed Wind Streaks (Clear of center windshield!) ──
    const streakGroup = new THREE.Group();
    const streakMeshes = [];
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide,
    });
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 4.2 + (i % 3) * 1.6), streakMat);
      m.rotation.x = Math.PI / 2;
      const side = i % 2 === 0 ? -1 : 1;
      m.position.set(side * (1.75 + (i % 4) * 0.75), 0.85 + (i % 4) * 0.42, -5 - i * 4.8);
      m.userData.noInk = true;
      streakGroup.add(m);
      streakMeshes.push({ mesh: m, z0: m.position.z });
    }
    b.group.add(streakGroup);

    // Register explicit 3D solid colliders for the POV3D Full-Timeline Spatial Audit Harness!
    registerVehicleCollider(b, 'cockpitRoot', cockpit.root, { kind: 'player_vehicle', actorAllowedInside: ['lukas'] });
    registerVehicleCollider(b, 'truck1', truck1, { kind: 'traffic' });
    registerVehicleCollider(b, 'truck2', truck2, { kind: 'traffic' });
    registerVehicleCollider(b, 'hatchbackCar', hatchbackCar, { kind: 'traffic' });
    registerVehicleCollider(b, 'polizeiCar', polizei.group, { kind: 'traffic', actorAllowedInside: ['officer_weber'] });

    b.props = {
      cockpitRoot: cockpit.root,
      steeringWheel: cockpit.wheelSpin,
      paddleR: cockpit.paddleR,
      spd294: cockpit.clusterPlates.spd294,
      spd294Alert: cockpit.clusterPlates.spd294Alert,
      spd302: cockpit.clusterPlates.spd302,
      spdAbs: cockpit.clusterPlates.spdAbs,
      spd130: cockpit.clusterPlates.spd130,
      navNormal: cockpit.navNormal,
      navAlert130: cockpit.navAlert130,
      passWindowGlass: cockpit.passWindowGlass,
      truck1,
      truck2,
      hatchbackCar,
      polizeiCar: polizei.group,
      speedStreaks: streakGroup,
    };

    // ── UNIFIED EXACT NEWTONIAN AUTOBAHN ODOMETER `worldDist(t)` (100% deterministic!) ──
    // Real speeds converted directly to meters/second:
    //   0.00 -> 21.30s: 294 km/h = 81.67 m/s
    //   21.30 -> 27.90s: 302 km/h = 83.89 m/s
    //   27.90 -> 32.80s: hard ABS brake 83.89 -> 36.11 m/s (linear deceleration)
    //   32.80 -> 68.42s: 130 km/h = 36.11 m/s
    const V1 = 81.67;
    const V2 = 83.89;
    const V3 = 36.11;
    const T1 = 21.30;
    const T2 = 27.90;
    const T3 = 32.80;
    const D1 = T1 * V1;
    const D2 = D1 + (T2 - T1) * V2;
    const D3 = D2 + 0.5 * (V2 + V3) * (T3 - T2);

    function getWorldDist(t) {
      if (t <= T1) return t * V1;
      if (t <= T2) return D1 + (t - T1) * V2;
      if (t <= T3) {
        const dt = t - T2;
        const a = (V3 - V2) / (T3 - T2);
        return D2 + V2 * dt + 0.5 * a * dt * dt;
      }
      return D3 + (t - T3) * V3;
    }

    // Exact physical highway kilometer markers for our 3 story gantries!
    // Each gantry whips overhead at the EXACT physical speed of the car (81.7 m/s at 294 km/h, 36.1 m/s at 130 km/h)!
    const MARKER_UNRESTRICTED = getWorldDist(7.35);  // Beat 2: passes overhead at 7.35s @ 294 km/h!
    const MARKER_130_CLUE     = getWorldDist(14.55); // Beat 3: passes overhead at 14.55s @ 294 km/h!
    const MARKER_130_PAYOFF   = getWorldDist(48.85); // Beat 8: glides overhead at 48.85s @ 130 km/h!

    // Exact UV scale: ROAD_LEN = 240m with repeat.y = 15 -> 1 UV tile = 16.0m!
    const METERS_PER_UV = ROAD_LEN / 15.0;

    b.animators.push((t) => {
      const dist = getWorldDist(t);

      // 1. Road stripes scroll at EXACT 1:1 physical meter velocity!
      roadTex.offset.y = (dist / METERS_PER_UV) % 1;

      // 2. Roadside Leitpfosten, median sodium lamps & pines scroll at EXACT 1:1 physical meter velocity!
      for (const item of scrollItems) {
        let z = item.z0 + (dist % LOOP_LEN);
        if (z > Z_NEAR) z -= LOOP_LEN;
        item.group.position.z = z;
      }

      // 3. Hero Story Gantries locked to exact highway kilometer markers (ZERO mismatch / slow crawl!)
      const setHeroGantry = (grp, markerDist) => {
        const z = -(markerDist - dist);
        // Hide cleanly if >210m away or >24m behind car
        grp.visible = z > -210 && z < 24;
        grp.position.z = z;
      };
      setHeroGantry(gantryUnrestricted, MARKER_UNRESTRICTED);
      setHeroGantry(gantry130Clue, MARKER_130_CLUE);
      setHeroGantry(gantry130Payoff, MARKER_130_PAYOFF);

      // 4. Plain background A5 Frankfurt gantries (auto-hide if within 42m of a hero gantry so they never collide!)
      for (const pg of plainGantries) {
        let z = pg.z0 + (dist % 220);
        if (z > 24) z -= 220;
        const tooClose =
          (gantryUnrestricted.visible && Math.abs(z - gantryUnrestricted.position.z) < 42) ||
          (gantry130Clue.visible && Math.abs(z - gantry130Clue.position.z) < 42) ||
          (gantry130Payoff.visible && Math.abs(z - gantry130Payoff.position.z) < 42);
        pg.group.visible = !tooClose;
        pg.group.position.z = z;
      }

      // 5. Outer speed wind streaks
      for (const sm of streakMeshes) {
        let z = sm.z0 + ((dist * 1.15) % 68);
        if (z > 2) z -= 68;
        sm.mesh.position.z = z;
      }

      // 6. Distant wind turbines
      for (let i = 0; i < turbines.length; i++) {
        turbines[i].rotation.z = -(t * (0.65 + i * 0.08) + i * 1.1);
      }

      // 7. Pure time-based German Polizei Blaulicht strobes (100% deterministic!)
      const polNear = t >= 32.5 && t <= 55.2;
      const phase = Math.floor(t * 9.0) % 2;
      const strobeA = polNear ? (phase === 0 ? 1.0 : 0.12) : 0.0;
      const strobeB = polNear ? (phase === 1 ? 1.0 : 0.12) : 0.0;

      polizei.barBlueL.visible = polNear && phase === 0;
      polizei.barBlueR.visible = polNear && phase === 1;
      polizei.barCenter.visible = polNear && (Math.floor(t * 18.0) % 3 === 0);

      cockpit.strobeBlueLight.intensity = strobeA * 3.4;
      cockpit.strobeWhiteLight.intensity = strobeB * 2.2;
      cockpit.rvGlass.material.color.setHex(polNear ? (phase === 0 ? 0x2563eb : 0xbae6fd) : 0x1e293b);
    });

    b.anchors = {
      roadAhead: [-0.2, 1.12, -22.0],
      cluster: [-0.46, 0.985, -0.625],
      centerNav: [0.10, 0.76, -0.77],
      gantryUp: [-0.35, 4.4, -20.0],
      passWindow: [2.20, 1.24, 0.24],
    };

    return b.finish({
      interior: false,
      defaults: { sky: 'twilight', weather: null, fog: [26, 155] },
      cam: { pos: [-0.46, 1.19, 0.26], look: [-0.25, 1.10, -22.0] },
    });
  }, 'twilight');
}
