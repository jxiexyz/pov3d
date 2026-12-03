import * as THREE from 'three';
import { makeCanvasTexture, outlinedMesh, toonMat } from '../utils/toon-materials.js';

/**
 * STUDIO LIGNE CLAIRE MODULAR WARDROBE, FOOTWEAR & ACCESSORIES KIT
 *
 * Designed so ANY story (casual, corporate suit, office, school uniform, streetwear,
 * medical/lab, sports, fantasy) can dress characters cleanly on the non-stickman
 * Studio Stylized body while staying 100% Ligne Claire & 100% zero-clipping.
 */

const WARDROBE_INK = 0x16151d;

function makeRoundedFootprintShape(w, len) {
  const s = new THREE.Shape();
  const hw = w * 0.5;
  const backZ = -len * 0.36;
  const frontZ = len * 0.64;
  const rBack = hw * 0.88;
  const rFront = hw * 0.96;

  s.moveTo(-hw, backZ + rBack);
  s.quadraticCurveTo(-hw, backZ, 0, backZ);
  s.quadraticCurveTo(hw, backZ, hw, backZ + rBack);
  s.lineTo(hw * 1.03, frontZ - rFront);
  s.quadraticCurveTo(hw * 1.03, frontZ, 0, frontZ);
  s.quadraticCurveTo(-hw * 1.03, frontZ, -hw * 1.03, frontZ - rFront);
  s.closePath();
  return s;
}

function makeKangarooPocketGeo(w, h, depth = 0.018) {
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

function makeTieGeo(w = 0.044, len = 0.22, depth = 0.012) {
  const s = new THREE.Shape();
  s.moveTo(-w * 0.30, 0);
  s.lineTo(w * 0.30, 0);
  s.lineTo(w * 0.50, -len * 0.78);
  s.lineTo(0, -len);
  s.lineTo(-w * 0.50, -len * 0.78);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false });
}

function makeLapelGeo(side, h = 0.26) {
  const s = new THREE.Shape();
  // Clean notched suit lapel silhouette
  s.moveTo(0, 0);
  s.lineTo(side * 0.064, h * 0.94);
  s.lineTo(side * 0.095, h * 0.72);
  s.lineTo(side * 0.068, h * 0.62);
  s.lineTo(side * 0.088, h * 0.50);
  s.lineTo(side * 0.022, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
}

const _emblemTexCache = new Map();
function getEmblemTexture(emblem, accentHex = 0xdc2626) {
  const spec = typeof emblem === 'string' ? { type: emblem } : (emblem || {});
  const key = JSON.stringify({ ...spec, accentHex });
  if (_emblemTexCache.has(key)) return _emblemTexCache.get(key);

  const acc = `#${new THREE.Color(spec.accent ?? accentHex).getHexString()}`;
  const bg = spec.bg ? `#${new THREE.Color(spec.bg).getHexString()}` : '#f8fafc';
  const tex = makeCanvasTexture(256, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const ink = '#16151d';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    if (spec.type === 'flag' || spec.type === 'patch') {
      // Crisp vertical rectangular streetwear patch (matches male crewneck reference!)
      const px = W * 0.22;
      const py = H * 0.12;
      const pw = W * 0.56;
      const ph = H * 0.76;
      ctx.fillStyle = bg;
      ctx.fillRect(px, py, pw, ph);
      // Red/accent right-lower graphic block inside patch
      ctx.fillStyle = acc;
      ctx.fillRect(px + pw * 0.50, py + ph * 0.42, pw * 0.50, ph * 0.58);
      ctx.strokeRect(px, py, pw, ph);
    } else if (spec.type === 'star') {
      ctx.fillStyle = acc;
      ctx.beginPath();
      const cx = W * 0.5;
      const cy = H * 0.5;
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5 - Math.PI / 2;
        const r = i % 2 === 0 ? W * 0.36 : W * 0.16;
        if (i === 0) ctx.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        else ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (spec.type === 'badge' || spec.type === 'crest') {
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(W * 0.20, H * 0.16);
      ctx.lineTo(W * 0.80, H * 0.16);
      ctx.lineTo(W * 0.80, H * 0.56);
      ctx.quadraticCurveTo(W * 0.50, H * 0.88, W * 0.20, H * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = acc;
      ctx.fillRect(W * 0.24, H * 0.34, W * 0.52, H * 0.14);
    } else if (spec.text) {
      ctx.fillStyle = bg;
      ctx.fillRect(W * 0.10, H * 0.26, W * 0.80, H * 0.48);
      ctx.strokeRect(W * 0.10, H * 0.26, W * 0.80, H * 0.48);
      ctx.fillStyle = ink;
      ctx.font = 'bold 68px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(spec.text).slice(0, 6), W * 0.5, H * 0.52);
    } else {
      // Minimal bold horizontal chest stripe
      ctx.fillStyle = bg;
      ctx.fillRect(W * 0.08, H * 0.34, W * 0.84, H * 0.32);
      ctx.fillStyle = acc;
      ctx.fillRect(W * 0.08, H * 0.46, W * 0.84, H * 0.14);
      ctx.strokeRect(W * 0.08, H * 0.34, W * 0.84, H * 0.32);
    }
  });
  _emblemTexCache.set(key, tex);
  return tex;
}

/**
 * Builds the non-stickman stylized Ligne Claire torso (`y = 0.00` waist hem -> `y = 0.42` shoulder base).
 */
export function buildStudioTorso(topMat, W, female, id, O) {
  // Smooth stylized rounded-trapezoid silhouette (LatheGeometry revolved cleanly)
  const pts = female
    ? [
        new THREE.Vector2(0.001, 0.005),
        new THREE.Vector2(0.148, 0.008),
        new THREE.Vector2(0.156, 0.032),
        new THREE.Vector2(0.146, 0.125),
        new THREE.Vector2(0.152, 0.245),
        new THREE.Vector2(0.160, 0.345),
        new THREE.Vector2(0.132, 0.400),
        new THREE.Vector2(0.068, 0.422),
        new THREE.Vector2(0.001, 0.425),
      ]
    : [
        new THREE.Vector2(0.001, 0.005),
        new THREE.Vector2(0.164, 0.008),
        new THREE.Vector2(0.172, 0.034),
        new THREE.Vector2(0.168, 0.160),
        new THREE.Vector2(0.174, 0.300),
        new THREE.Vector2(0.172, 0.365),
        new THREE.Vector2(0.136, 0.408),
        new THREE.Vector2(0.072, 0.425),
        new THREE.Vector2(0.001, 0.428),
      ];

  const torsoGeo = new THREE.LatheGeometry(pts, 24);
  const torso = O(torsoGeo, topMat, `${id}_torso`, 0.016);
  // Crisp comic slightly-flattened front/back profile (depth ~0.21m -> fits all car/airline seats cleanly!)
  torso.scale.set(1.06 * W, 1.0, (female ? 0.60 : 0.64) * W);

  const grp = new THREE.Group();
  grp.add(torso);

  // Subtle sculpted upper-chest contour for female side profile (matches reference turnaround!)
  if (female) {
    const bust = O(new THREE.SphereGeometry(0.112, 18, 12), topMat, `${id}_torso`, 0.012);
    bust.scale.set(1.18 * W, 0.72, 0.52 * W);
    bust.position.set(0, 0.268, 0.056 * W);
    grp.add(bust);
  }

  return { group: grp, mesh: torso };
}

/**
 * Adds modular story-specific outfit details (crewneck, blouse/square_neck, tshirt, suit/blazer,
 * shirt/office, hoodie, jacket/bomber, uniform, coat/labcoat, dress/dress_long, sport, robe, armor).
 */
export function buildOutfitDetails({ chest, hips, topStyle, look, W, female, mats, id, O }) {
  const { skinMat, topMat, topShadeMat, accentMat } = mats;
  const frontZ = (female ? 0.104 : 0.112) * W;

  const addChestEmblem = (emblem, x = 0.036 * W, y = 0.258, w = 0.068, h = 0.088) => {
    if (!emblem) return;
    const tex = getEmblemTexture(emblem, look.emblemColor ?? look.accent ?? 0xdc2626);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
    const patch = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    patch.position.set(x, y, frontZ + 0.004);
    patch.renderOrder = 2;
    patch.userData.noInk = true;
    chest.add(patch);
  };

  if (topStyle === 'crewneck' || topStyle === 'sweater') {
    const crew = O(new THREE.TorusGeometry(0.072, 0.016, 10, 20), topShadeMat, `${id}_crew`, 0.005);
    crew.position.set(0, 0.412, 0.004);
    crew.rotation.x = Math.PI / 2 + 0.12;
    chest.add(crew);

    const hem = O(new THREE.CylinderGeometry(0.172 * W, 0.168 * W, 0.036, 22), topShadeMat, `${id}_hem`, 0.008);
    hem.scale.set(1.05, 1, 0.63);
    hem.position.y = 0.022;
    chest.add(hem);

    if (look.emblem) {
      addChestEmblem(look.emblem, 0.042 * W, 0.262, 0.066, 0.092);
    }
  } else if (topStyle === 'blouse' || topStyle === 'square_neck') {
    // Signature Female Reference Square Neckline showing clean collarbone skin!
    const skinPanel = O(
      new THREE.BoxGeometry(0.156 * W, 0.112, 0.030),
      skinMat,
      `${id}_collarbone`,
      0.005
    );
    skinPanel.position.set(0, 0.376, frontZ - 0.010);
    skinPanel.rotation.x = -0.18;
    chest.add(skinPanel);

    // Subtle top-back neckline dip
    const backNeck = O(new THREE.CylinderGeometry(0.068, 0.070, 0.030, 16), skinMat, `${id}_collarbone`, 0.004);
    backNeck.position.set(0, 0.415, 0.004);
    chest.add(backNeck);

    // Crisp square neckline trim seam along bottom & sides of collarbone window
    const trimBottom = O(new THREE.BoxGeometry(0.162 * W, 0.011, 0.012), topShadeMat, `${id}_sqtrim_b`, 0.003);
    trimBottom.position.set(0, 0.320, frontZ + 0.006);
    chest.add(trimBottom);
  } else if (topStyle === 'tshirt') {
    const crew = O(new THREE.TorusGeometry(0.072, 0.015, 10, 18), topShadeMat, `${id}_crew`, 0.005);
    crew.position.set(0, 0.412, 0.004);
    crew.rotation.x = Math.PI / 2 + 0.12;
    chest.add(crew);

    if (look.emblem) {
      addChestEmblem(look.emblem, 0, 0.268, 0.105, 0.092);
    }
  } else if (topStyle === 'hoodie') {
    // Sculpted folded hood volume behind neck
    const hood = O(new THREE.TorusGeometry(0.114, 0.048, 12, 22), topShadeMat, `${id}_hood`, 0.012);
    hood.position.set(0, 0.408, -0.022);
    hood.rotation.x = Math.PI / 2 + 0.24;
    chest.add(hood);

    // Crisp hoodie drawstring cords
    const cordMat = toonMat(look.accent ?? 0xf8fafc, { steps: 1 });
    for (const sx of [-1, 1]) {
      const cord = O(new THREE.CapsuleGeometry(0.0055, 0.095, 4, 8), cordMat, `${id}_cord_${sx}`, 0.003);
      cord.position.set(sx * 0.040, 0.320, frontZ + 0.008);
      cord.rotation.z = sx * 0.05;
      chest.add(cord);
    }

    const pocket = O(makeKangarooPocketGeo(0.19 * W, 0.095, 0.018), topShadeMat, `${id}_pocket`, 0.006);
    pocket.position.set(0, 0.115, frontZ - 0.002);
    chest.add(pocket);

    const hem = O(new THREE.CylinderGeometry(0.172 * W, 0.168 * W, 0.036, 20), topShadeMat, `${id}_hem`, 0.008);
    hem.scale.set(1.05, 1, 0.63);
    hem.position.y = 0.022;
    chest.add(hem);
  } else if (topStyle === 'suit' || topStyle === 'blazer' || topStyle === 'uniform') {
    const shirtMat = toonMat(look.inner ?? 0xf8fafc, { steps: 1 });
    const tieMat = toonMat(look.tie ?? (topStyle === 'uniform' ? 0x1d4ed8 : 0xb91c1c), { steps: 2 });

    // Dress shirt collar + crisp V-panel
    const collar = O(new THREE.TorusGeometry(0.068, 0.016, 10, 18), shirtMat, `${id}_collar`, 0.005);
    collar.position.set(0, 0.415, 0.006);
    collar.rotation.x = Math.PI / 2 + 0.14;
    chest.add(collar);

    const vShape = new THREE.Shape();
    vShape.moveTo(-0.068 * W, 0.22);
    vShape.lineTo(0.068 * W, 0.22);
    vShape.lineTo(0.0, 0.0);
    vShape.closePath();
    const shirtV = O(new THREE.ExtrudeGeometry(vShape, { depth: 0.014, bevelEnabled: false }), shirtMat, `${id}_shirtv`, 0.004);
    shirtV.position.set(0, 0.195, frontZ - 0.004);
    chest.add(shirtV);

    // Sculpted notched suit lapels on left & right
    for (const sx of [-1, 1]) {
      const lapel = O(makeLapelGeo(sx, 0.24), topShadeMat, `${id}_lapel_${sx}`, 0.004);
      lapel.position.set(sx * 0.004, 0.185, frontZ + 0.004);
      lapel.rotation.y = sx * 0.16;
      chest.add(lapel);
    }

    // Necktie or bowtie or school ribbon
    if (look.bowtie) {
      for (const sx of [-1, 1]) {
        const wing = O(new THREE.ConeGeometry(0.024, 0.044, 4), tieMat, `${id}_bowtie`, 0.003);
        wing.position.set(sx * 0.022, 0.395, frontZ + 0.014);
        wing.rotation.z = sx * Math.PI * 0.5;
        chest.add(wing);
      }
      const knot = O(new THREE.SphereGeometry(0.014, 10, 8), tieMat, `${id}_bowtie`, 0.003);
      knot.position.set(0, 0.395, frontZ + 0.016);
      chest.add(knot);
    } else if (look.tie !== false) {
      const knot = O(new THREE.SphereGeometry(0.016, 10, 8), tieMat, `${id}_tie`, 0.003);
      knot.scale.set(1.0, 0.9, 0.65);
      knot.position.set(0, 0.396, frontZ + 0.014);
      chest.add(knot);
      const tie = O(makeTieGeo(0.040, 0.195, 0.010), tieMat, `${id}_tie`, 0.003);
      tie.position.set(0, 0.392, frontZ + 0.008);
      chest.add(tie);
    }

    // Jacket front buttons + chest pocket square (or uniform crest)
    const btnMat = toonMat(0x1e293b, { steps: 1 });
    for (const by of [0.155, 0.095]) {
      const btn = O(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 10), btnMat, `${id}_btn_${by}`, 0.002);
      btn.rotation.x = Math.PI * 0.5;
      btn.position.set(0, by, frontZ + 0.008);
      chest.add(btn);
    }
    if (topStyle === 'uniform') {
      addChestEmblem(look.emblem || 'badge', 0.072 * W, 0.285, 0.048, 0.056);
    } else {
      const sq = O(new THREE.BoxGeometry(0.036, 0.016, 0.008), accentMat, `${id}_pocketsq`, 0.002);
      sq.position.set(0.074 * W, 0.285, frontZ + 0.006);
      sq.rotation.z = 0.08;
      chest.add(sq);
    }
  } else if (topStyle === 'shirt' || topStyle === 'office') {
    // Crisp collared button-up shirt with pointed collar, front placket & chest pocket
    const collarMat = topShadeMat;
    for (const sx of [-1, 1]) {
      const wing = O(new THREE.BoxGeometry(0.052, 0.034, 0.014), collarMat, `${id}_scollar_${sx}`, 0.004);
      wing.position.set(sx * 0.040, 0.402, frontZ - 0.008);
      wing.rotation.set(-0.22, sx * 0.32, -sx * 0.36);
      chest.add(wing);
    }
    const placket = O(new THREE.BoxGeometry(0.026, 0.36, 0.008), collarMat, `${id}_placket`, 0.003);
    placket.position.set(0, 0.21, frontZ + 0.002);
    chest.add(placket);
    const btnMat = toonMat(0xf8fafc, { steps: 1 });
    for (const by of [0.33, 0.25, 0.17, 0.09]) {
      const btn = O(new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 10), btnMat, `${id}_sbtn_${by}`, 0.002);
      btn.rotation.x = Math.PI * 0.5;
      btn.position.set(0, by, frontZ + 0.006);
      chest.add(btn);
    }
    const pocket = O(new THREE.BoxGeometry(0.056, 0.062, 0.010), collarMat, `${id}_spocket`, 0.003);
    pocket.position.set(0.074 * W, 0.275, frontZ + 0.002);
    chest.add(pocket);
    if (look.tie) {
      const tieMat = toonMat(look.tie, { steps: 2 });
      const tie = O(makeTieGeo(0.038, 0.24, 0.010), tieMat, `${id}_tie`, 0.003);
      tie.position.set(0, 0.395, frontZ + 0.008);
      chest.add(tie);
    }
  } else if (topStyle === 'jacket' || topStyle === 'bomber' || topStyle === 'coat' || topStyle === 'trench' || topStyle === 'labcoat') {
    const collar = O(new THREE.TorusGeometry(0.088, 0.024, 10, 20), topShadeMat, `${id}_jcollar`, 0.007);
    collar.position.set(0, 0.412, -0.010);
    collar.rotation.x = Math.PI / 2 + 0.16;
    chest.add(collar);

    const innerMat = toonMat(look.inner ?? 0xf8fafc, { steps: 2 });
    const innerGeo = new THREE.CylinderGeometry(0.168 * W, 0.168 * W, 0.34, 18, 1, true, -0.34, 0.68);
    const inner = O(innerGeo, innerMat, `${id}_inner`, 0.005);
    inner.scale.set(1.06, 1, 0.65);
    inner.position.set(0, 0.215, 0.005);
    chest.add(inner);

    for (const sx of [-1, 1]) {
      const lapel = O(new THREE.BoxGeometry(0.030, 0.34, 0.014), topShadeMat, `${id}_lapel_${sx}`, 0.004);
      lapel.position.set(sx * 0.064 * W, 0.215, frontZ + 0.002);
      lapel.rotation.y = sx * 0.22;
      chest.add(lapel);
    }

    if (topStyle === 'jacket' || topStyle === 'bomber') {
      const hem = O(new THREE.CylinderGeometry(0.172 * W, 0.168 * W, 0.036, 20), topShadeMat, `${id}_hem`, 0.008);
      hem.scale.set(1.05, 1, 0.63);
      hem.position.y = 0.022;
      chest.add(hem);
    }
  } else if (topStyle === 'sport' || topStyle === 'jersey') {
    const crew = O(new THREE.TorusGeometry(0.072, 0.016, 10, 18), accentMat, `${id}_jcrew`, 0.005);
    crew.position.set(0, 0.412, 0.004);
    crew.rotation.x = Math.PI / 2 + 0.12;
    chest.add(crew);
    const stripe = O(new THREE.CylinderGeometry(0.174 * W, 0.174 * W, 0.056, 22), accentMat, `${id}_jstripe`, 0.006);
    stripe.scale.set(1.06, 1, 0.64);
    stripe.position.y = 0.255;
    chest.add(stripe);
    if (look.emblem) addChestEmblem(look.emblem, 0, 0.255, 0.088, 0.076);
  } else if (topStyle === 'armor') {
    for (const sx of [-1, 1]) {
      const pad = O(new THREE.SphereGeometry(0.098, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), accentMat, `${id}_pad_${sx}`, 0.012);
      pad.position.set(sx * 0.20 * W, 0.385, 0);
      pad.scale.set(1.2, 0.82, 1.05);
      chest.add(pad);
    }
    const plate = O(new THREE.BoxGeometry(0.25 * W, 0.23, 0.036), accentMat, `${id}_plate`, 0.01);
    plate.position.set(0, 0.255, frontZ);
    chest.add(plate);
  }

  // Skirts, long dresses, robes, trench/lab coats
  const wantsSkirt =
    topStyle === 'dress' ||
    topStyle === 'dress_long' ||
    topStyle === 'robe' ||
    topStyle === 'labcoat' ||
    topStyle === 'coat' ||
    topStyle === 'trench' ||
    look.bottomStyle === 'skirt' ||
    look.bottomStyle === 'pleated_skirt';

  if (wantsSkirt) {
    const isLong = topStyle === 'robe' || topStyle === 'dress_long';
    const isCoat = topStyle === 'labcoat' || topStyle === 'coat' || topStyle === 'trench';
    const len = isLong ? 0.70 : isCoat ? 0.44 : 0.36;
    const skirtMat = topStyle === 'labcoat'
      ? toonMat(0xf8fafc, { steps: 2 })
      : (look.bottomStyle === 'skirt' || look.bottomStyle === 'pleated_skirt')
        ? mats.bottomMat
        : topMat;
    const segs = look.bottomStyle === 'pleated_skirt' ? 16 : 24;
    const skirt = O(
      new THREE.CylinderGeometry(0.168 * W, (isLong ? 0.28 : 0.245) * W, len, segs, 1, false),
      skirtMat,
      `${id}_skirt`,
      0.014
    );
    skirt.scale.set(1.06, 1, 0.68);
    skirt.position.y = -len * 0.5 + 0.04;
    hips.add(skirt);

    if (topStyle === 'dress' || topStyle === 'dress_long') {
      const belt = O(new THREE.CylinderGeometry(0.164 * W, 0.168 * W, 0.034, 20), accentMat, `${id}_belt`, 0.006);
      belt.scale.set(1.06, 1, 0.65);
      belt.position.y = 0.032;
      chest.add(belt);
    }
  }
}

/**
 * Builds stylized chunky footwear matching the turnaround reference:
 *  - 'sneakers' (default): thick flat rounded white midsole, rounded upper, white toe bumper, 3 crisp lace bars
 *  - 'dress': sleek oxford/loafer shoe for formal suits & office outfits
 *  - 'boots': chunky ankle/combat boots
 *  - 'slippers': clean rounded casual flats
 */
export function buildStudioFootwear({ foot, sideKey, shoeStyle = 'sneakers', shoeMat, whiteMat, accentMat, id, O }) {
  const sInk = `${id}_shoe_${sideKey}`;
  const soleInk = `${id}_sole_${sideKey}`;

  if (shoeStyle === 'dress') {
    const soleGeo = new THREE.ExtrudeGeometry(makeRoundedFootprintShape(0.118, 0.230), { depth: 0.020, bevelEnabled: false });
    soleGeo.rotateX(Math.PI * 0.5);
    const darkSoleMat = toonMat(0x18181b, { steps: 1 });
    const sole = O(soleGeo, darkSoleMat, soleInk, 0.007);
    sole.position.set(0, -0.044, 0.018);
    foot.add(sole);

    const upper = O(new THREE.CapsuleGeometry(0.056, 0.105, 8, 14), shoeMat, sInk, 0.010);
    upper.rotation.x = Math.PI * 0.5;
    upper.scale.set(1.04, 1.0, 0.76);
    upper.position.set(0, -0.018, 0.042);
    foot.add(upper);

    const heel = O(new THREE.CylinderGeometry(0.056, 0.058, 0.068, 14), shoeMat, sInk, 0.008);
    heel.position.set(0, -0.008, -0.004);
    foot.add(heel);
    return;
  }

  if (shoeStyle === 'boots') {
    const soleGeo = new THREE.ExtrudeGeometry(makeRoundedFootprintShape(0.134, 0.242), { depth: 0.034, bevelEnabled: false });
    soleGeo.rotateX(Math.PI * 0.5);
    const lugMat = toonMat(0x18181b, { steps: 1 });
    const sole = O(soleGeo, lugMat, soleInk, 0.008);
    sole.position.set(0, -0.032, 0.020);
    foot.add(sole);

    const upper = O(new THREE.CapsuleGeometry(0.062, 0.105, 8, 14), shoeMat, sInk, 0.010);
    upper.rotation.x = Math.PI * 0.5;
    upper.scale.set(1.06, 1.0, 0.84);
    upper.position.set(0, -0.008, 0.042);
    foot.add(upper);

    const shaft = O(new THREE.CylinderGeometry(0.068, 0.064, 0.115, 16), shoeMat, sInk, 0.010);
    shaft.position.set(0, 0.038, -0.002);
    foot.add(shaft);
    return;
  }

  // DEFAULT: Chunky Studio Stylized Sneakers (exact match to Male & Female turnaround reference!)
  const soleGeo = new THREE.ExtrudeGeometry(makeRoundedFootprintShape(0.130, 0.242), { depth: 0.034, bevelEnabled: false });
  soleGeo.rotateX(Math.PI * 0.5);
  const sole = O(soleGeo, whiteMat, soleInk, 0.008);
  sole.position.set(0, -0.032, 0.022);
  foot.add(sole);

  // Rounded sneaker upper vamp
  const upper = O(new THREE.CapsuleGeometry(0.058, 0.095, 8, 14), shoeMat, sInk, 0.010);
  upper.rotation.x = Math.PI * 0.5;
  upper.scale.set(1.06, 1.0, 0.86);
  upper.position.set(0, -0.006, 0.038);
  foot.add(upper);

  // Collar cuff around ankle
  const collar = O(new THREE.CylinderGeometry(0.060, 0.062, 0.058, 16), shoeMat, sInk, 0.008);
  collar.position.set(0, 0.010, -0.006);
  foot.add(collar);

  // Rounded crisp white rubber toe bumper
  const toeCap = O(new THREE.SphereGeometry(0.058, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56), whiteMat, `${id}_toe_${sideKey}`, 0.007);
  toeCap.scale.set(1.04, 0.62, 1.05);
  toeCap.position.set(0, -0.030, 0.112);
  foot.add(toeCap);

  // 3 crisp stylized lace bars across sneaker tongue
  const laceMat = shoeStyle === 'slippers' ? null : (accentMat || whiteMat);
  if (laceMat) {
    for (let i = 0; i < 3; i++) {
      const lace = O(new THREE.CapsuleGeometry(0.0052, 0.044, 4, 8), laceMat, `${id}_lace_${sideKey}_${i}`, 0.0025);
      lace.rotation.z = Math.PI * 0.5;
      lace.position.set(0, 0.034 - i * 0.008, 0.042 + i * 0.022);
      foot.add(lace);
    }
  }
}

/**
 * Adds modular accessories — supports single `look.accessory` string, array `look.accessories`,
 * AND shorthand flags (`look.hairpins`, `look.necklace`, `look.earrings`, `look.glasses`, `look.watch`, `look.lanyard`).
 */
export function buildStudioAccessories({ head, chest, armL, headR, hs, W, look, id, O }) {
  const accSet = new Set();
  if (typeof look.accessory === 'string' && look.accessory) accSet.add(look.accessory);
  if (Array.isArray(look.accessories)) {
    for (const a of look.accessories) if (a) accSet.add(a);
  }
  for (const flag of ['hairpins', 'necklace', 'earrings', 'glasses', 'sunglasses', 'watch', 'lanyard', 'badge', 'scarf', 'backpack', 'cape', 'mask']) {
    if (look[flag]) accSet.add(flag);
  }

  const cy = headR * 0.92;
  const frontZ = 0.112 * W;

  // Twin crisp white rectangular side hairpins (exact match to Female reference!)
  if (accSet.has('hairpins')) {
    const pinMat = toonMat(look.hairpinColor ?? 0xf8fafc, { steps: 1 });
    for (let i = 0; i < 2; i++) {
      const pin = O(new THREE.BoxGeometry(0.068 * hs, 0.015 * hs, 0.012 * hs), pinMat, `${id}_hairpin_${i}`, 0.0035);
      pin.position.set(headR * 0.80, cy + headR * (0.28 - i * 0.12), headR * 0.72);
      pin.rotation.set(0.08, 0.72, -0.22);
      head.add(pin);
    }
  }

  // Cute stud/pearl earrings on both earlobes (exact match to Female reference!)
  if (accSet.has('earrings')) {
    const earMat = toonMat(look.earringColor ?? 0xf8fafc, { steps: 1 });
    for (const sx of [-1, 1]) {
      const stud = O(new THREE.SphereGeometry(0.014 * hs, 10, 8), earMat, `${id}_earring_${sx}`, 0.003);
      stud.position.set(sx * headR * 1.11, cy - headR * 0.16, 0.012);
      head.add(stud);
    }
  }

  // Delicate collarbone necklace + round pendant (exact match to Female reference!)
  if (accSet.has('necklace')) {
    const chainMat = toonMat(look.necklaceColor ?? 0x16151d, { steps: 1 });
    const chain = O(new THREE.TorusGeometry(0.064, 0.0038, 6, 20, Math.PI * 0.85), chainMat, `${id}_chain`, 0.0015);
    chain.position.set(0, 0.398, frontZ - 0.014);
    chain.rotation.set(Math.PI * 0.56, 0, Math.PI * 1.075);
    chest.add(chain);

    const pendant = O(
      new THREE.SphereGeometry(0.014, 12, 10),
      toonMat(look.pendantColor ?? 0xf8fafc, { steps: 1 }),
      `${id}_pendant`,
      0.003
    );
    pendant.scale.set(1, 1, 0.55);
    pendant.position.set(0, 0.362, frontZ + 0.006);
    chest.add(pendant);
  }

  // Crisp Ligne Claire glasses / sunglasses
  if (accSet.has('glasses') || accSet.has('sunglasses')) {
    const gm = toonMat(look.glassesColor ?? WARDROBE_INK, { steps: 1 });
    const isSun = accSet.has('sunglasses');
    const lensMat = isSun ? toonMat(0x1e293b, { steps: 1 }) : null;
    for (const sx of [-1, 1]) {
      const rim = O(new THREE.TorusGeometry(0.048 * hs, 0.007, 8, 20), gm, `${id}_glasses`, 0.003);
      rim.position.set(sx * 0.064 * hs, cy + headR * 0.04, headR * 0.96);
      head.add(rim);
      if (lensMat) {
        const lens = O(new THREE.CircleGeometry(0.044 * hs, 16), lensMat, `${id}_sunglass_${sx}`, 0);
        lens.position.set(sx * 0.064 * hs, cy + headR * 0.04, headR * 0.962);
        head.add(lens);
      }
    }
    const bridge = O(new THREE.BoxGeometry(0.034 * hs, 0.007, 0.007), gm, `${id}_glasses`, 0);
    bridge.position.set(0, cy + headR * 0.05, headR * 0.97);
    head.add(bridge);
  }

  if (accSet.has('mask')) {
    const mk = O(
      new THREE.SphereGeometry(headR * 1.04, 18, 12, -Math.PI * 0.3, Math.PI * 0.6, Math.PI * 0.55, Math.PI * 0.25),
      toonMat(look.maskColor ?? 0xe5e7eb, { steps: 2 }),
      `${id}_mask`,
      0.008
    );
    mk.scale.set(1.08, 0.96, 0.95);
    mk.rotation.y = Math.PI * 0.5;
    mk.position.y = cy;
    head.add(mk);
  }

  if (accSet.has('lanyard') || accSet.has('badge')) {
    const strapMat = toonMat(look.lanyardColor ?? 0x2563eb, { steps: 1 });
    for (const sx of [-1, 1]) {
      const strap = O(new THREE.BoxGeometry(0.011, 0.22, 0.006), strapMat, `${id}_lanyard`, 0.002);
      strap.position.set(sx * 0.026, 0.315, frontZ + 0.008);
      strap.rotation.z = sx * 0.22;
      chest.add(strap);
    }
    const card = O(new THREE.BoxGeometry(0.062, 0.088, 0.008), toonMat(0xf8fafc, { steps: 1 }), `${id}_idcard`, 0.003);
    card.position.set(0, 0.175, frontZ + 0.012);
    chest.add(card);
    const bar = O(new THREE.BoxGeometry(0.054, 0.018, 0.009), strapMat, `${id}_idbar`, 0.002);
    bar.position.set(0, 0.205, frontZ + 0.013);
    chest.add(bar);
  }

  if (accSet.has('watch') && armL?.elbow) {
    const strap = O(new THREE.CylinderGeometry(0.056, 0.056, 0.026, 14), toonMat(0x1e293b, { steps: 1 }), `${id}_watch`, 0.004);
    strap.position.y = -0.175;
    armL.elbow.add(strap);
    const dial = O(new THREE.CylinderGeometry(0.022, 0.022, 0.012, 14), toonMat(0x7dd3fc, { steps: 1 }), `${id}_watchdial`, 0.003);
    dial.rotation.z = Math.PI * 0.5;
    dial.position.set(-0.056, -0.175, 0.012);
    armL.elbow.add(dial);
  }

  if (accSet.has('scarf')) {
    const sc = O(new THREE.TorusGeometry(0.088, 0.038, 10, 18), toonMat(look.scarfColor ?? 0xdc2626, { steps: 2 }), `${id}_scarf`, 0.01);
    sc.position.set(0, 0.415, 0.008);
    sc.rotation.x = Math.PI / 2;
    chest.add(sc);
  }

  if (accSet.has('backpack')) {
    const bp = O(new THREE.BoxGeometry(0.25 * W, 0.29, 0.12), toonMat(look.bagColor ?? 0xf59e0b, { steps: 2 }), `${id}_bag`, 0.012);
    bp.position.set(0, 0.22, -0.15 * W);
    chest.add(bp);
  }

  if (accSet.has('cape')) {
    const cape = O(
      new THREE.PlaneGeometry(0.42 * W, 0.88),
      toonMat(look.capeColor ?? 0x991b1b, { side: THREE.DoubleSide, steps: 2 }),
      `${id}_cape`,
      0
    );
    cape.position.set(0, -0.02, -0.12 * W);
    cape.rotation.x = 0.12;
    chest.add(cape);
  }
}
