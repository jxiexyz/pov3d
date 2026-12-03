import * as THREE from 'three';
import { toonMat } from '../utils/toon-materials.js';

/**
 * STUDIO LIGNE CLAIRE 3D SCULPTED HAIR LIBRARY
 *
 * Calibrated for the stylized wide-oval Studio head (`scale: [1.08, 0.96, 0.95]`):
 *  - Every mesh in a hairstyle shares one unified `inkGroup = `${id}_hair`` so the
 *    screen-space ink pass draws ONE clean, continuous comic silhouette from all 5 angles
 *    (front, 3/4, side profile, 3/4 back, back) with zero intersecting ball-seams.
 *  - Custom tapered curved hair-lock geometry for crisp cartoon bangs & wavy curtains.
 */

const _lockGeoCache = new Map();

/**
 * Creates a smooth, tapered 3D stylized cartoon hair lock (wide root -> pointed tip)
 * that curves gently backward along -Z so bangs hug the curved forehead cleanly.
 */
function makeHairLockGeo(w = 0.08, len = 0.14, thick = 0.032, bendZ = 0.028) {
  const key = `${w.toFixed(3)}|${len.toFixed(3)}|${thick.toFixed(3)}|${bendZ.toFixed(3)}`;
  if (_lockGeoCache.has(key)) return _lockGeoCache.get(key);

  const shape = new THREE.Shape();
  shape.moveTo(-w * 0.52, 0);
  shape.quadraticCurveTo(-w * 0.56, -len * 0.45, 0, -len);
  shape.quadraticCurveTo(w * 0.56, -len * 0.45, w * 0.52, 0);
  shape.quadraticCurveTo(0, w * 0.25, -w * 0.52, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thick,
    bevelEnabled: true,
    bevelThickness: thick * 0.35,
    bevelSize: Math.min(w * 0.14, thick * 0.35),
    bevelSegments: 2,
    curveSegments: 10,
  });

  // Center thickness & curve the lock smoothly back along the skull contour
  geo.translate(0, 0, -thick * 0.5);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const u = Math.max(0, Math.min(1, -y / Math.max(1e-4, len)));
    // Subtle outward swell near forehead brow, tucking in at root & tip
    const zCurve = Math.sin(u * Math.PI) * bendZ - u * u * bendZ * 0.45;
    pos.setZ(i, pos.getZ(i) + zCurve);
  }
  geo.computeVertexNormals();
  _lockGeoCache.set(key, geo);
  return geo;
}

/**
 * Builds a smooth wavy flowing hair strand (S-curve profile) for long female hair.
 */
function makeWavyHairStrandGeo(radiusTop = 0.075, radiusBot = 0.048, len = 0.52, waveAmp = 0.028, phase = 0) {
  const segsY = 16;
  const segsR = 12;
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, len, segsR, segsY, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const u = 0.5 - y / len; // 0 at top, 1 at bottom
    // Gentle S-curve wave along X & subtle flare out over shoulders
    const waveX = Math.sin(u * Math.PI * 2.15 + phase) * waveAmp * Math.sin(u * Math.PI * 0.85);
    const waveZ = Math.cos(u * Math.PI * 1.8 + phase) * waveAmp * 0.45 * u;
    const taper = u > 0.82 ? 1 - ((u - 0.82) / 0.18) * 0.52 : 1.0 + Math.sin(u * Math.PI) * 0.16;
    pos.setXYZ(i, x * taper + waveX, y, z * taper * 0.72 + waveZ);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildStudioHair(head, style, hairMat, R, look, O, id) {
  const cy = R * 0.92;
  const hairInk = `${id}_hair`;

  // Wide-oval fitted base helmet covering crown, sides & back nape with zero bald gaps
  const addBaseCrown = ({
    phiLen = Math.PI * 0.62,
    sx = 1.14,
    sy = 1.02,
    sz = 1.03,
    tilt = -0.26,
    yOff = 0.022,
    zOff = -0.018,
  } = {}) => {
    const m = O(
      new THREE.SphereGeometry(R, 28, 20, 0, Math.PI * 2, 0, phiLen),
      hairMat,
      hairInk,
      0.016
    );
    m.scale.set(sx, sy, sz);
    m.position.set(0, cy + yOff, zOff);
    m.rotation.x = tilt;
    head.add(m);
    return m;
  };

  // Full sculpted nape/back volume so side & back turnaround views look rich and seamless
  const addBackNape = (dropY = 0.14, scaleX = 1.12, scaleZ = 0.92) => {
    const back = O(new THREE.SphereGeometry(R * 0.94, 24, 18), hairMat, hairInk, 0.015);
    back.scale.set(scaleX, 0.92, scaleZ);
    back.position.set(0, cy - R * dropY, -R * 0.22);
    head.add(back);
    return back;
  };

  // Sculpted tousled top/crown volume tufts (gives organic comic outline from front/side/back)
  const addCrownTufts = (spread = 1.0, heightBoost = 0) => {
    const tufts = [
      [0,          R * (0.72 + heightBoost), -0.02,       0.56, [1.22, 0.72, 1.08]],
      [-R * 0.56 * spread, R * 0.52,          0.00,       0.48, [1.05, 0.85, 1.00]],
      [ R * 0.56 * spread, R * 0.52,          0.00,       0.48, [1.05, 0.85, 1.00]],
      [-R * 0.78 * spread, R * 0.18,         -R * 0.12,   0.42, [0.92, 0.95, 1.05]],
      [ R * 0.78 * spread, R * 0.18,         -R * 0.12,   0.42, [0.92, 0.95, 1.05]],
      [0,          R * 0.36,                 -R * 0.62,   0.58, [1.14, 0.94, 0.88]],
    ];
    for (const [px, py, pz, pr, sc] of tufts) {
      const p = O(new THREE.SphereGeometry(R * pr, 16, 12), hairMat, hairInk, 0.014);
      p.scale.set(sc[0], sc[1], sc[2]);
      p.position.set(px, cy + py, pz);
      head.add(p);
    }
  };

  // Signature Male Reference Tousled Layered Bangs (sweeping across upper forehead above eyes!)
  const addMaleBangs = (lengthScale = 1.0) => {
    const specs = [
      // Outer left temple lock framing ear
      { x: -R * 0.95, y: cy + R * 0.36, z: R * 0.42, w: R * 0.34, len: R * 0.64 * lengthScale, rx: -0.10, ry: -0.68, rz: -0.16 },
      // Mid-left sweeping bang
      { x: -R * 0.54, y: cy + R * 0.66, z: R * 0.80, w: R * 0.44, len: R * 0.62 * lengthScale, rx: -0.26, ry: -0.34, rz: -0.18 },
      // Center-left hero lock
      { x: -R * 0.14, y: cy + R * 0.72, z: R * 0.92, w: R * 0.46, len: R * 0.66 * lengthScale, rx: -0.28, ry: -0.06, rz: -0.08 },
      // Center-right sweeping lock (slight asymmetric notch like reference!)
      { x:  R * 0.28, y: cy + R * 0.70, z: R * 0.88, w: R * 0.44, len: R * 0.58 * lengthScale, rx: -0.26, ry:  0.16, rz:  0.12 },
      // Right temple lock
      { x:  R * 0.66, y: cy + R * 0.60, z: R * 0.72, w: R * 0.40, len: R * 0.56 * lengthScale, rx: -0.22, ry:  0.42, rz:  0.22 },
      // Outer right temple lock framing ear
      { x:  R * 0.95, y: cy + R * 0.36, z: R * 0.42, w: R * 0.34, len: R * 0.64 * lengthScale, rx: -0.10, ry:  0.68, rz:  0.16 },
    ];
    for (const s of specs) {
      const m = O(makeHairLockGeo(s.w, s.len, R * 0.16, R * 0.11), hairMat, hairInk, 0.008);
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(s.rx, s.ry, s.rz);
      head.add(m);
    }
    // Cute tiny top cowlick tuft matching Male ref silhouette!
    const cowlick = O(makeHairLockGeo(R * 0.28, R * 0.36, R * 0.14, 0.02), hairMat, hairInk, 0.008);
    cowlick.position.set(R * 0.06, cy + R * 0.96, R * 0.12);
    cowlick.rotation.set(0.55, 0.2, 2.75);
    head.add(cowlick);
  };

  // Signature Female Reference Sweeping Side-Parted Bangs
  const addFemaleSideBangs = () => {
    const specs = [
      // Broad smooth left-to-right sweeping forehead fringe
      { x: -R * 0.68, y: cy + R * 0.64, z: R * 0.72, w: R * 0.46, len: R * 0.64, rx: -0.20, ry: -0.44, rz: -0.26 },
      { x: -R * 0.24, y: cy + R * 0.74, z: R * 0.90, w: R * 0.52, len: R * 0.58, rx: -0.26, ry: -0.12, rz: -0.34 },
      { x:  R * 0.20, y: cy + R * 0.74, z: R * 0.90, w: R * 0.46, len: R * 0.50, rx: -0.26, ry:  0.12, rz:  0.32 },
      // Right temple sweep (clean canvas for the twin white hairpins!)
      { x:  R * 0.66, y: cy + R * 0.62, z: R * 0.74, w: R * 0.46, len: R * 0.66, rx: -0.18, ry:  0.46, rz:  0.24 },
    ];
    for (const s of specs) {
      const m = O(makeHairLockGeo(s.w, s.len, R * 0.16, R * 0.11), hairMat, hairInk, 0.008);
      m.position.set(s.x, s.y, s.z);
      m.rotation.set(s.rx, s.ry, s.rz);
      head.add(m);
    }
  };

  const hatColor = look.hatColor;

  switch (style) {
    case 'bald':
      break;

    case 'buzz':
      addBaseCrown({ phiLen: Math.PI * 0.54, sx: 1.10, sy: 0.98, sz: 0.97, tilt: -0.22, yOff: 0.008 });
      break;

    case 'short':
    case 'messy_short':
      addBaseCrown({ phiLen: Math.PI * 0.65, sx: 1.15, sy: 1.03, sz: 1.04, tilt: -0.24, yOff: 0.024 });
      addBackNape(0.14, 1.13, 0.92);
      addCrownTufts(0.98, 0.04);
      addMaleBangs(1.0);
      break;

    case 'side_part': {
      // Clean neat executive / suit hairstyle (polished swept side part)
      addBaseCrown({ phiLen: Math.PI * 0.62, sx: 1.14, sy: 1.02, sz: 1.02, tilt: -0.24, yOff: 0.020 });
      addBackNape(0.12, 1.10, 0.90);
      addCrownTufts(0.92, 0.02);
      const swept = [
        { x: -R * 0.62, y: cy + R * 0.64, z: R * 0.74, w: R * 0.44, len: R * 0.46, rx: -0.24, ry: -0.38, rz: -0.42 },
        { x: -R * 0.12, y: cy + R * 0.74, z: R * 0.90, w: R * 0.52, len: R * 0.48, rx: -0.28, ry: -0.08, rz: -0.46 },
        { x:  R * 0.42, y: cy + R * 0.70, z: R * 0.82, w: R * 0.42, len: R * 0.42, rx: -0.26, ry:  0.26, rz: -0.28 },
        { x: -R * 0.95, y: cy + R * 0.34, z: R * 0.36, w: R * 0.28, len: R * 0.50, rx: -0.08, ry: -0.72, rz: -0.10 },
        { x:  R * 0.95, y: cy + R * 0.34, z: R * 0.36, w: R * 0.28, len: R * 0.50, rx: -0.08, ry:  0.72, rz:  0.10 },
      ];
      for (const s of swept) {
        const m = O(makeHairLockGeo(s.w, s.len, R * 0.15, R * 0.10), hairMat, hairInk, 0.008);
        m.position.set(s.x, s.y, s.z);
        m.rotation.set(s.rx, s.ry, s.rz);
        head.add(m);
      }
      break;
    }

    case 'spiky': {
      addBaseCrown({ phiLen: Math.PI * 0.62, sx: 1.15, sy: 1.03, sz: 1.03, tilt: -0.22, yOff: 0.022 });
      addBackNape(0.14, 1.12, 0.92);
      addCrownTufts(1.02, 0.06);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + 0.25;
        const sp = O(makeHairLockGeo(R * 0.36, R * 0.54, R * 0.18, 0.02), hairMat, hairInk, 0.010);
        sp.position.set(Math.sin(a) * R * 0.52, cy + R * 0.92, Math.cos(a) * R * 0.45 - 0.02);
        sp.rotation.set(Math.PI + Math.cos(a) * 0.48, a, Math.sin(a) * 0.48);
        head.add(sp);
      }
      addMaleBangs(1.06);
      break;
    }

    case 'curly': {
      addBaseCrown({ phiLen: Math.PI * 0.66, sx: 1.16, sy: 1.04, sz: 1.04, tilt: -0.24, yOff: 0.022 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const ring = i % 2 ? 0.84 : 1.02;
        const s = O(new THREE.SphereGeometry(R * 0.36, 12, 10), hairMat, hairInk, 0.012);
        s.position.set(Math.sin(a) * R * ring * 1.06, cy + R * (0.48 + (i % 3) * 0.15), Math.cos(a) * R * ring * 0.88 - 0.03);
        head.add(s);
      }
      const top = O(new THREE.SphereGeometry(R * 0.68, 16, 12), hairMat, hairInk, 0.014);
      top.scale.set(1.15, 0.86, 1.0);
      top.position.set(0, cy + R * 0.78, -0.02);
      head.add(top);
      break;
    }

    case 'long':
    case 'long_wavy': {
      // SIGNATURE FEMALE TURNAROUND: Smooth crown + sweeping bangs + flowing wavy shoulder-to-back curtain!
      addBaseCrown({ phiLen: Math.PI * 0.64, sx: 1.15, sy: 1.04, sz: 1.05, tilt: -0.20, yOff: 0.028 });
      addCrownTufts(0.96, 0.04);
      addFemaleSideBangs();

      // Lush sculpted wavy back hair curtain (5 overlapping S-curve volumetric panels across back & sides!)
      const backCols = [
        { x:  0.00,     z: -R * 0.56, len: R * 2.55, rTop: R * 0.62, rBot: R * 0.44, phase: 0.2,  wave: R * 0.08 },
        { x: -R * 0.56, z: -R * 0.48, len: R * 2.48, rTop: R * 0.52, rBot: R * 0.38, phase: 1.1,  wave: R * 0.11 },
        { x:  R * 0.56, z: -R * 0.48, len: R * 2.48, rTop: R * 0.52, rBot: R * 0.38, phase: -1.1, wave: R * 0.11 },
        { x: -R * 0.96, z: -R * 0.18, len: R * 2.34, rTop: R * 0.42, rBot: R * 0.34, phase: 1.8,  wave: R * 0.14 },
        { x:  R * 0.96, z: -R * 0.18, len: R * 2.34, rTop: R * 0.42, rBot: R * 0.34, phase: -1.8, wave: R * 0.14 },
      ];
      for (const c of backCols) {
        const strand = O(
          makeWavyHairStrandGeo(c.rTop, c.rBot, c.len, c.wave, c.phase),
          hairMat,
          hairInk,
          0.015
        );
        strand.position.set(c.x, cy + R * 0.18 - c.len * 0.5, c.z);
        head.add(strand);
      }

      // Soft wavy cheek/shoulder framing curls on left & right front
      for (const sx of [-1, 1]) {
        const frontWave = O(
          makeWavyHairStrandGeo(R * 0.28, R * 0.25, R * 1.98, R * 0.13, sx * 0.9),
          hairMat,
          hairInk,
          0.012
        );
        frontWave.position.set(sx * R * 1.06, cy + R * 0.22 - R * 0.99, R * 0.16);
        frontWave.rotation.z = sx * 0.08;
        head.add(frontWave);
      }
      break;
    }

    case 'bob':
    case 'wolf_cut': {
      addBaseCrown({ phiLen: Math.PI * 0.64, sx: 1.15, sy: 1.03, sz: 1.04, tilt: -0.22, yOff: 0.025 });
      addCrownTufts(0.96, 0.03);
      if (style === 'wolf_cut') addMaleBangs(1.04);
      else addFemaleSideBangs();

      const len = style === 'wolf_cut' ? R * 1.48 : R * 1.18;
      const backCols = [
        { x:  0,        z: -R * 0.50, rTop: R * 0.62, rBot: R * 0.52, phase: 0.3 },
        { x: -R * 0.56, z: -R * 0.40, rTop: R * 0.48, rBot: R * 0.40, phase: 1.2 },
        { x:  R * 0.56, z: -R * 0.40, rTop: R * 0.48, rBot: R * 0.40, phase: -1.2 },
      ];
      for (const c of backCols) {
        const st = O(makeWavyHairStrandGeo(c.rTop, c.rBot, len, R * 0.08, c.phase), hairMat, hairInk, 0.014);
        st.position.set(c.x, cy + R * 0.16 - len * 0.5, c.z);
        head.add(st);
      }
      for (const sx of [-1, 1]) {
        const side = O(makeWavyHairStrandGeo(R * 0.30, R * 0.26, len * 0.95, R * 0.08, sx), hairMat, hairInk, 0.012);
        side.position.set(sx * R * 1.02, cy + R * 0.20 - len * 0.46, R * 0.12);
        head.add(side);
      }
      break;
    }

    case 'ponytail':
    case 'twintails':
    case 'bun': {
      addBaseCrown({ phiLen: Math.PI * 0.64, sx: 1.14, sy: 1.02, sz: 1.03, tilt: -0.22, yOff: 0.024 });
      addBackNape(0.14, 1.10, 0.92);
      addCrownTufts(0.94, 0.02);
      addFemaleSideBangs();
      const ribMat = toonMat(look.ribbon ?? 0xf43f5e, { steps: 2 });
      if (style === 'ponytail') {
        const tie = O(new THREE.TorusGeometry(R * 0.18, R * 0.08, 10, 16), ribMat, `${id}_hairtie`, 0.008);
        tie.position.set(0, cy + R * 0.42, -R * 1.02);
        head.add(tie);
        const tail = O(makeWavyHairStrandGeo(R * 0.28, R * 0.18, R * 1.75, R * 0.11, 0.4), hairMat, `${id}_ponytail`, 0.014);
        tail.position.set(0, cy - R * 0.34, -R * 1.24);
        tail.rotation.x = 0.24;
        head.add(tail);
      } else if (style === 'twintails') {
        for (const sx of [-1, 1]) {
          const tie = O(new THREE.SphereGeometry(R * 0.16, 10, 8), ribMat, `${id}_rib_${sx}`, 0.008);
          tie.position.set(sx * R * 1.10, cy + R * 0.28, -R * 0.26);
          head.add(tie);
          const tail = O(makeWavyHairStrandGeo(R * 0.26, R * 0.18, R * 1.65, R * 0.10, sx), hairMat, `${id}_twin_${sx}`, 0.014);
          tail.position.set(sx * R * 1.24, cy - R * 0.46, -R * 0.28);
          tail.rotation.z = sx * 0.20;
          head.add(tail);
        }
      } else if (style === 'bun') {
        const bun = O(new THREE.SphereGeometry(R * 0.42, 16, 12), hairMat, `${id}_bun`, 0.014);
        bun.position.set(0, cy + R * 1.02, -R * 0.38);
        head.add(bun);
        const band = O(new THREE.TorusGeometry(R * 0.28, R * 0.055, 8, 16), ribMat, `${id}_bunband`, 0.006);
        band.position.set(0, cy + R * 0.84, -R * 0.30);
        band.rotation.x = Math.PI * 0.5 - 0.35;
        head.add(band);
      }
      break;
    }

    case 'hood': {
      const hood = O(
        new THREE.SphereGeometry(R * 1.25, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.64),
        toonMat(look.hoodColor ?? look.top ?? 0x334155, { steps: 2 }),
        `${id}_hoodcap`,
        0.018
      );
      hood.scale.set(1.08, 1.0, 1.02);
      hood.position.set(0, cy + 0.015, -0.04);
      hood.rotation.x = -0.52;
      head.add(hood);
      addMaleBangs(0.85);
      break;
    }

    case 'cap': {
      addBaseCrown({ phiLen: Math.PI * 0.56, sx: 1.12, sy: 0.99, sz: 0.99, tilt: -0.22, yOff: 0.004 });
      addBackNape(0.14, 1.08, 0.88);
      const cm = toonMat(hatColor ?? 0xdc2626, { steps: 2 });
      const crown = O(new THREE.SphereGeometry(R * 1.12, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), cm, `${id}_capcrown`, 0.016);
      crown.scale.set(1.08, 0.96, 1.0);
      crown.position.set(0, cy + 0.032, 0);
      head.add(crown);
      const brim = O(new THREE.CylinderGeometry(R * 0.72, R * 0.72, 0.022, 20, 1, false, -Math.PI / 2, Math.PI), cm, `${id}_capbrim`, 0.01);
      brim.position.set(0, cy + R * 0.40, R * 0.82);
      brim.rotation.x = 0.12;
      head.add(brim);
      break;
    }

    case 'beanie': {
      addBackNape(0.14, 1.06, 0.86);
      const bm = toonMat(hatColor ?? 0x7c3aed, { steps: 2 });
      const bean = O(new THREE.SphereGeometry(R * 1.14, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.55), bm, `${id}_beanie`, 0.016);
      bean.scale.set(1.08, 1.0, 1.0);
      bean.position.set(0, cy + 0.028, -0.01);
      head.add(bean);
      const fold = O(new THREE.CylinderGeometry(R * 1.14, R * 1.18, 0.085, 20), bm, `${id}_beanfold`, 0.012);
      fold.scale.set(1.06, 1, 0.98);
      fold.position.set(0, cy + R * 0.34, 0);
      head.add(fold);
      const pom = O(new THREE.SphereGeometry(R * 0.20, 12, 10), toonMat(0xf8fafc, { steps: 1 }), `${id}_beanpom`, 0.01);
      pom.position.set(0, cy + R * 1.16, 0);
      head.add(pom);
      break;
    }

    case 'witch_hat': {
      addBaseCrown({ phiLen: Math.PI * 0.62, sx: 1.14, sy: 1.01, sz: 1.02, tilt: -0.20, yOff: 0.02 });
      addFemaleSideBangs();
      const hm = toonMat(hatColor ?? 0x312e81, { steps: 2 });
      const brim = O(new THREE.CylinderGeometry(R * 1.85, R * 1.85, 0.028, 24), hm, `${id}_witchbrim`, 0.012);
      brim.position.y = cy + R * 0.64;
      head.add(brim);
      const cone = O(new THREE.ConeGeometry(R * 0.92, R * 2.35, 20), hm, `${id}_witchcone`, 0.016);
      cone.position.set(0, cy + R * 1.78, -0.04);
      cone.rotation.x = -0.16;
      head.add(cone);
      break;
    }

    case 'crown': {
      addBaseCrown();
      addBackNape(0.14);
      addCrownTufts(0.95);
      addMaleBangs(0.95);
      const crown = O(new THREE.CylinderGeometry(R * 0.68, R * 0.72, 0.12, 10, 1, true), toonMat(0xfacc15, { side: THREE.DoubleSide, steps: 2 }), `${id}_crown`, 0.01);
      crown.position.y = cy + R * 1.10;
      head.add(crown);
      break;
    }

    case 'helmet': {
      const hm = toonMat(hatColor ?? 0xe5e7eb, { steps: 2 });
      const shell = O(new THREE.SphereGeometry(R * 1.22, 22, 16), hm, `${id}_helmet`, 0.018);
      shell.scale.set(1.06, 1.0, 1.0);
      shell.position.y = cy;
      head.add(shell);
      const visor = new THREE.Mesh(
        new THREE.SphereGeometry(R * 1.24, 20, 12, -Math.PI * 0.32, Math.PI * 0.64, Math.PI * 0.3, Math.PI * 0.35),
        new THREE.MeshToonMaterial({ color: 0x1e293b, transparent: true, opacity: 0.55 })
      );
      visor.scale.set(1.06, 1.0, 1.0);
      visor.rotation.y = Math.PI / 2;
      visor.position.y = cy;
      visor.userData.noInk = true;
      head.add(visor);
      break;
    }

    case 'yellow_hat': {
      addBaseCrown();
      const hm = toonMat(0xfacc15, { steps: 2 });
      const brim = O(new THREE.CylinderGeometry(R * 1.52, R * 1.60, 0.035, 22), hm, `${id}_yhat_brim`, 0.016);
      brim.position.y = cy + R * 0.68;
      head.add(brim);
      const crown = O(new THREE.SphereGeometry(R * 1.08, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), hm, `${id}_yhat_crown`, 0.018);
      crown.position.y = cy + R * 0.64;
      head.add(crown);
      break;
    }

    case 'guard_cap': {
      addBaseCrown({ phiLen: Math.PI * 0.56, sx: 1.12, sy: 0.99, sz: 0.99, tilt: -0.22, yOff: 0.004 });
      addBackNape(0.14);
      const navy = toonMat(hatColor ?? 0x1e293b, { steps: 2 });
      const crown = O(new THREE.CylinderGeometry(R * 1.24, R * 1.06, 0.14, 20), navy, `${id}_gcap`, 0.016);
      crown.position.set(0, cy + R * 0.92, -0.01);
      head.add(crown);
      const visor = O(new THREE.BoxGeometry(R * 1.65, 0.03, R * 1.05), toonMat(0x0f172a, { steps: 2 }), `${id}_gvisor`, 0.012);
      visor.position.set(0, cy + R * 0.60, R * 0.80);
      visor.rotation.x = 0.22;
      head.add(visor);
      break;
    }

    case 'veil': {
      addBaseCrown({ phiLen: Math.PI * 0.64, sx: 1.15, sy: 1.03, sz: 1.04, tilt: -0.14 });
      const front = O(new THREE.CapsuleGeometry(R * 0.88, 0.55, 8, 14), hairMat, hairInk, 0.016);
      front.scale.set(1.06, 1, 0.35);
      front.position.set(0, cy - 0.12, R * 0.62);
      head.add(front);
      const back = O(new THREE.CapsuleGeometry(R * 0.96, 0.78, 8, 14), hairMat, hairInk, 0.016);
      back.scale.set(1.06, 1, 0.5);
      back.position.set(0, cy - 0.25, -R * 0.45);
      head.add(back);
      break;
    }

    default:
      addBaseCrown();
      addBackNape(0.14);
      addCrownTufts(0.96);
      addMaleBangs(1.0);
  }
}
