import * as THREE from 'three';
import { createContactShadow, outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { makeRng, noise2 } from '../core/noise.js';
import { TEX } from './textures.js';
import { box, cyl, sphere, plane, mat, glowMat, INK } from './props.js';

/**
 * POV3D — DETAILED LIGNE CLAIRE WORLD & SET-DRESSING KIT (`detail-kit.js`)
 *
 * Modular library of studio-grade Ligne Claire 3D assets, sculpted terrain/paths,
 * atmospheric mist & light shafts, detailed architecture, overhead power lines,
 * organic multi-tier trees/crags/ferns, and interior moldings/clutter.
 */

let _dkSeq = 1;
const uid = (prefix) => `${prefix}_${_dkSeq++}`;

function shiftHex(hexCol, dl = 0, ds = 0) {
  return new THREE.Color(hexCol).offsetHSL(0, ds, dl).getHex();
}

/* ───────────────────── 1. GROUNDING & ATMOSPHERE ───────────────────── */

export function groundShadow(rx = 0.8, rz = 0.8, opacity = 0.28) {
  const m = createContactShadow(Math.max(rx, rz), opacity);
  m.scale.set(rx / Math.max(rx, rz), rz / Math.max(rx, rz), 1);
  m.position.y = 0.016;
  m.renderOrder = 1;
  m.userData.noInk = true;
  return m;
}

/**
 * Drifting 3D midground mist / fog ribbon card (`noInk: true`, translucent).
 * Register `mesh.userData.update` in `EnvBuilder.animators` for smooth drift.
 */
export function mistRibbon({
  width = 12,
  height = 2.6,
  color = 0xa7bedb,
  opacity = 0.42,
  seed = 1,
  drift = 0.35,
} = {}) {
  const tex = TEX.mistBand(color, seed);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  m.userData.noInk = true;
  m.renderOrder = 2;
  const phase = seed * 1.7;
  m.userData.update = (t) => {
    if (m.userData._baseX === undefined) m.userData._baseX = m.position.x;
    if (m.userData._baseY === undefined) m.userData._baseY = m.position.y;
    m.position.x = m.userData._baseX + Math.sin(t * 0.22 + phase) * drift;
    m.position.y = m.userData._baseY + Math.cos(t * 0.18 + phase) * 0.08;
  };
  return m;
}

/** Diagonal stylized volumetric moonbeam / sunbeam shaft (`noInk: true`) */
export function lightShaft({
  width = 2.6,
  height = 8.5,
  color = 0xcfe2ff,
  opacity = 0.22,
  tiltZ = 0.28,
} = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({
      map: TEX.lightShaft(color),
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    })
  );
  m.rotation.z = tiltZ;
  m.userData.noInk = true;
  m.renderOrder = 3;
  return m;
}

/* ───────────────────── 2. SCULPTED TERRAIN & WINDING PATHS ───────────────────── */

/**
 * Generates a smooth terrain height function that keeps a curved trail/clearing flat
 * while raising organic mossy embankments and hills on both sides.
 */
export function makeTrailTerrainHeight({
  pathCenterX = (z) => Math.sin(z * 0.14) * 0.85,
  flatHalfWidth = 2.2,
  bankRise = 1.65,
  bankSpan = 6.5,
  noiseAmp = 0.55,
  slopeZ = 0.0,
  seed = 17,
  clearings = [], // [{ x, z, r }]
} = {}) {
  return (x, z) => {
    const px = pathCenterX(z);
    const distFromPath = Math.abs(x - px);
    let bankT = Math.max(0, Math.min(1, (distFromPath - flatHalfWidth) / bankSpan));
    bankT = bankT * bankT * (3 - 2 * bankT);

    // Flatten around designated clearings (e.g. campsite, gapura, shrines)
    for (const c of clearings) {
      const d = Math.hypot(x - c.x, z - c.z);
      if (d < c.r) {
        const flatten = Math.max(0, Math.min(1, (d - c.r * 0.55) / (c.r * 0.45)));
        bankT *= flatten * flatten;
      }
    }

    const undulation = (noise2(x * 0.08 + 11, z * 0.08 + 7, seed) - 0.35) * noiseAmp;
    const micro = (noise2(x * 0.24 + 3, z * 0.24 + 19, seed + 5) - 0.5) * noiseAmp * 0.28;
    const hill = bankT * (bankRise + Math.max(0, distFromPath - flatHalfWidth - bankSpan) * 0.12);
    const grade = z * slopeZ;
    return Math.max(0, hill + bankT * (undulation + micro)) + grade;
  };
}

/**
 * Sculpted displaced 3D terrain mesh (replaces flat pancake planes!)
 */
export function sculptedTerrain({
  width = 140,
  depth = 140,
  segX = 76,
  segZ = 76,
  tile = 3.0,
  material,
  heightFn = () => 0,
  centerZ = -22,
  inkGroup = null,
} = {}) {
  const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i) + centerZ;
    const y = heightFn(x, z);
    pos.setY(i, y);
    uv.setXY(i, x / tile, z / tile);
  }
  pos.needsUpdate = true;
  uv.needsUpdate = true;
  geo.computeVertexNormals();

  const m = new THREE.Mesh(geo, material);
  m.position.set(0, 0, centerZ);
  m.receiveShadow = false;
  m.userData.inkGroup = inkGroup || uid('terrain');
  return m;
}

/**
 * Smooth curving Catmull-Rom ribbon trail with hand-placed comic border stones
 * and stepped flagstones (replaces dead-straight rectangle paths!).
 */
export function windingPath({
  points,
  width = 2.45,
  segments = 96,
  material,
  heightFn = () => 0,
  yOffset = 0.025,
  tile = 2.4,
  borderStones = true,
  stoneColor = 0x5c6475,
  mossColor = 0x3b5f45,
  seed = 19,
  inkGroup = null,
} = {}) {
  const group = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], 0, p[1]))
  );
  const rng = makeRng(seed);

  const pos = [];
  const uvs = [];
  const idx = [];
  const totalLen = curve.getLength();
  const halfW = width * 0.5;

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const pt = curve.getPointAt(t);
    const tan = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    // Subtle organic width breathing so the path feels hand-drawn, not CAD-ruled
    const wVar = 1.0 + Math.sin(t * Math.PI * 7 + seed) * 0.06;
    const lx = pt.x - right.x * halfW * wVar;
    const lz = pt.z - right.z * halfW * wVar;
    const rx = pt.x + right.x * halfW * wVar;
    const rz = pt.z + right.z * halfW * wVar;

    const ly = heightFn(lx, lz) + yOffset;
    const ry = heightFn(rx, rz) + yOffset;
    const vCoord = (t * totalLen) / tile;

    pos.push(lx, ly, lz, rx, ry, rz);
    uvs.push(0, vCoord, 1, vCoord);

    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const ribbon = new THREE.Mesh(geo, material);
  ribbon.userData.inkGroup = inkGroup || uid('wpath');
  group.add(ribbon);

  // Hand-placed irregular comic curbing stones & moss tufts bordering the winding trail
  if (borderStones) {
    const stoneCount = Math.min(72, Math.round(totalLen * 1.15));
    const sMatA = mat(stoneColor);
    const sMatB = mat(shiftHex(stoneColor, -0.06));
    const mMat = mat(mossColor);
    const bGeo = new THREE.DodecahedronGeometry(0.18, 0);
    for (let i = 0; i < stoneCount; i++) {
      const t = (i + 0.35 + rng() * 0.3) / stoneCount;
      const pt = curve.getPointAt(Math.min(0.999, t));
      const tan = curve.getTangentAt(Math.min(0.999, t)).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const dist = halfW * (0.98 + rng() * 0.24);
      const sx = pt.x + right.x * side * dist;
      const sz = pt.z + right.z * side * dist;
      const sy = heightFn(sx, sz);

      const st = new THREE.Mesh(bGeo, i % 3 === 0 ? sMatB : (i % 5 === 0 ? mMat : sMatA));
      st.scale.set(0.85 + rng() * 0.9, 0.42 + rng() * 0.32, 0.75 + rng() * 0.85);
      st.position.set(sx, sy + 0.04, sz);
      st.rotation.set((rng() - 0.5) * 0.3, rng() * Math.PI * 2, (rng() - 0.5) * 0.25);
      st.userData.inkGroup = `${inkGroup || 'wp'}_edge_${i}`;
      group.add(st);
    }
  }

  return group;
}

/* ───────────────────── 3. DETAILED ORGANIC NATURE ASSETS ───────────────────── */

/**
 * Custom notched evergreen bough skirt geometry:
 * Replaces smooth sterile cones with scalloped, drooping, organic pine branches!
 */
const _pineTierGeoCache = new Map();
function getSculptedPineTierGeo(radius, height, lobes = 7, seed = 1) {
  const key = `${radius.toFixed(2)}_${height.toFixed(2)}_${lobes}_${seed % 7}`;
  if (_pineTierGeoCache.has(key)) return _pineTierGeoCache.get(key);

  const radialSegs = lobes * 4;
  const geo = new THREE.ConeGeometry(radius, height, radialSegs, 3, false);
  const pos = geo.attributes.position;
  const rng = makeRng(seed * 19 + lobes);
  const lobePhase = rng() * Math.PI * 2;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const r = Math.hypot(x, z);
    if (r < 0.01) continue;
    const ang = Math.atan2(z, x);
    // Normalized vertical height from bottom (0) to tip (1)
    const vNorm = (y + height * 0.5) / height;
    const skirtFactor = 1.0 - vNorm;
    // Scalloped drooping branch lobes around circumference
    const wave = Math.cos(ang * lobes + lobePhase) * 0.5 + 0.5;
    const subWave = Math.sin(ang * (lobes + 2) - lobePhase * 0.7) * 0.5 + 0.5;
    const radialScale = 0.78 + (wave * 0.26 + subWave * 0.10) * skirtFactor;
    // Slight downward droop on branch tips for natural conifer weight
    const droop = -wave * 0.16 * height * Math.pow(skirtFactor, 1.4);
    pos.setXYZ(i, x * radialScale, y + droop, z * radialScale);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  _pineTierGeoCache.set(key, geo);
  return geo;
}

/**
 * Studio Ligne Claire Detailed Pine Tree:
 * Flared bark trunk + exposed root buttresses + 5 asymmetrical scalloped evergreen bough tiers
 * with alternating warm/deep foliage tones + grounding contact shadow!
 */
export function detailedPine({
  leaf = 0x2f5a46,
  trunk = 0x614030,
  size = 1.0,
  seed = 1,
  shadow = true,
} = {}) {
  const id = uid('dpine');
  const g = new THREE.Group();
  const rng = makeRng(seed * 13 + 7);
  const barkMat = toonMat(0xffffff, { map: TEX.treeBark(trunk), steps: 2 });

  // Slightly leaning organic trunk
  const tInk = `${id}_trunk`;
  const trunkH = 1.55 * size;
  const trunkM = cyl(0.12 * size, 0.23 * size, trunkH, barkMat, { seg: 12, inkGroup: tInk });
  trunkM.rotation.z = (rng() - 0.5) * 0.06;
  g.add(trunkM);

  // Flared root buttresses anchoring trunk to ground
  for (let r = 0; r < 3; r++) {
    const a = (r / 3) * Math.PI * 2 + rng() * 0.8;
    const root = cyl(0.04 * size, 0.11 * size, 0.52 * size, barkMat, { ol: 0.006, y: 0, seg: 8, inkGroup: tInk });
    root.position.set(Math.cos(a) * 0.17 * size, 0.16 * size, Math.sin(a) * 0.17 * size);
    root.rotation.z = -Math.cos(a) * 0.58;
    root.rotation.x = Math.sin(a) * 0.58;
    g.add(root);
  }

  // 5 layered scalloped evergreen bough skirts (bottom darkest -> top slightly brighter!)
  const tiers = 5;
  const darkLeaf = shiftHex(leaf, -0.06);
  const lightLeaf = shiftHex(leaf, 0.05);
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1);
    const radius = (1.42 - t * 0.84) * size;
    const height = (1.18 - t * 0.20) * size;
    const lobes = i < 2 ? 7 : (i < 4 ? 6 : 5);
    const col = i === 0 ? darkLeaf : (i === tiers - 1 ? lightLeaf : leaf);
    const geo = getSculptedPineTierGeo(radius, height, lobes, seed + i * 3);
    const tier = outlinedMesh(geo, mat(col), {
      outline: 0.018,
      outlineColor: INK,
      castShadow: false,
      inkGroup: `${id}_t${i}`,
    });
    tier.position.set(
      (rng() - 0.5) * 0.08 * size,
      (1.32 + i * 0.62) * size,
      (rng() - 0.5) * 0.08 * size
    );
    tier.rotation.y = rng() * Math.PI * 2;
    tier.rotation.z = (rng() - 0.5) * 0.07;
    g.add(tier);
  }

  if (shadow) g.add(groundShadow(1.15 * size, 1.05 * size, 0.34));
  return g;
}

/**
 * Detailed Ligne Claire Broadleaf / Framing Tree:
 * Sculpted trunk with root flares, crooked forked boughs, 3-tone scalloped cloud foliage,
 * optional hanging moss wisps, and contact shadow.
 */
export function detailedTree({
  leaf = 0x5c8c4a,
  trunk = 0x9c5e3a,
  size = 1.0,
  seed = 1,
  framing = false,
  hangingMoss = false,
  shadow = true,
} = {}) {
  const id = uid('dtree');
  const g = new THREE.Group();
  const rng = makeRng(seed * 23 + 3);
  const barkMat = toonMat(0xffffff, { map: TEX.treeBark(trunk), steps: 2 });
  const tInk = `${id}_trunk`;

  const trunkH = (framing ? 3.05 : 1.95) * size;
  const trunkM = cyl(0.15 * size, 0.30 * size, trunkH, barkMat, { seg: 14, inkGroup: tInk });
  trunkM.rotation.z = (rng() - 0.5) * 0.08;
  g.add(trunkM);

  // Root buttresses
  for (let r = 0; r < 4; r++) {
    const a = (r / 4) * Math.PI * 2 + rng() * 0.5;
    const root = cyl(0.05 * size, 0.13 * size, 0.58 * size, barkMat, { ol: 0.006, y: 0, seg: 8, inkGroup: tInk });
    root.position.set(Math.cos(a) * 0.21 * size, 0.18 * size, Math.sin(a) * 0.21 * size);
    root.rotation.z = -Math.cos(a) * 0.62;
    root.rotation.x = Math.sin(a) * 0.62;
    g.add(root);
  }

  // Forked upper branches
  const branchSpecs = framing
    ? [[-0.26, 2.45, 0.62, 1.32], [0.28, 2.38, -0.66, 1.38], [0.04, 2.75, -0.24, 1.05], [-0.14, 2.62, 0.34, 0.92]]
    : [[-0.18, 1.65, 0.56, 0.88], [0.20, 1.60, -0.58, 0.92], [0.02, 1.80, 0.18, 0.72]];
  for (const [bx, by, rz, len] of branchSpecs) {
    const br = cyl(0.055 * size, 0.11 * size, len * size, barkMat, { ol: 0.008, y: 0, seg: 10, inkGroup: tInk });
    br.position.set(bx * size, by * size, (rng() - 0.5) * 0.15 * size);
    br.rotation.z = rz;
    br.translateY(0.42 * len * size);
    g.add(br);
  }

  // 3-tone scalloped comic foliage canopy (deep shadow underside -> mid -> bright top crest)
  const shadeCol = shiftHex(leaf, -0.10);
  const hiCol = shiftHex(leaf, 0.07);
  const cy = (framing ? 3.15 : 2.12) * size;

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rng() * 0.4;
    const s = sphere((0.52 + rng() * 0.16) * size, shadeCol, { seg: 14, inkGroup: `${id}_sh` });
    s.scale.set(1.22, 0.72, 1.15);
    s.position.set(Math.cos(a) * 0.62 * size, cy - 0.18 * size, Math.sin(a) * 0.48 * size);
    g.add(s);
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng() * 0.3;
    const s = sphere((0.62 + rng() * 0.22) * size, leaf, { seg: 14, inkGroup: `${id}_mid` });
    s.scale.set(1.18, 0.86, 1.12);
    s.position.set(Math.cos(a) * 0.55 * size, cy + (0.18 + (i % 2) * 0.20) * size, Math.sin(a) * 0.48 * size);
    g.add(s);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const s = sphere((0.46 + rng() * 0.14) * size, hiCol, { seg: 12, inkGroup: `${id}_hi` });
    s.scale.set(1.15, 0.76, 1.10);
    s.position.set(Math.cos(a) * 0.34 * size, cy + 0.58 * size, Math.sin(a) * 0.30 * size);
    g.add(s);
  }

  // Optional hanging moss / woodland vine tendrils for atmospheric haunted/jungle sets
  if (hangingMoss) {
    const vineCol = shiftHex(leaf, -0.05);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      const vLen = (0.55 + rng() * 0.65) * size;
      const vine = cyl(0.015 * size, 0.032 * size, vLen, vineCol, { ol: 0.004, y: 0, seg: 6, inkGroup: `${id}_v${i}` });
      vine.position.set(Math.cos(a) * 0.85 * size, cy - 0.25 * size - vLen * 0.45, Math.sin(a) * 0.62 * size);
      vine.rotation.z = (rng() - 0.5) * 0.14;
      g.add(vine);
    }
  }

  if (shadow) g.add(groundShadow(1.25 * size, 1.15 * size, 0.30));
  return g;
}

/**
 * Faceted Ligne Claire Crag Boulder Cluster (main angular boulder + companion rocks + moss cap + contact shadow).
 * Replaces plain squashed spheres!
 */
export function cragRockCluster({
  color = 0x6f7486,
  moss = 0x456f50,
  size = 1.0,
  seed = 3,
  withMoss = true,
  shadow = true,
} = {}) {
  const id = uid('crag');
  const g = new THREE.Group();
  const rng = makeRng(seed * 31 + 11);

  const makeFacetedRock = (r, sx, sy, sz, col, ig) => {
    const geo = new THREE.DodecahedronGeometry(r, 1);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const vx = pos.getX(i), vy = pos.getY(i), vz = pos.getZ(i);
      const n = 0.84 + 0.32 * noise2(vx * 3.1 + seed, vz * 3.1 + vy * 2.2, seed + 5);
      // Flatten underside slightly so boulder sits solidly into earth
      const yFlat = vy < 0 ? vy * 0.55 : vy;
      pos.setXYZ(i, vx * n * sx, yFlat * n * sy, vz * n * sz);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    return outlinedMesh(geo, mat(col), { outline: 0.014, outlineColor: INK, castShadow: false, inkGroup: ig });
  };

  // Main angular boulder
  const main = makeFacetedRock(0.46 * size, 1.18 + rng() * 0.25, 0.78 + rng() * 0.25, 0.96 + rng() * 0.25, color, `${id}_main`);
  main.position.y = 0.20 * size;
  main.rotation.y = rng() * Math.PI * 2;
  g.add(main);

  // Moss cushion draped over top ridge
  if (withMoss) {
    const cap = sphere(0.28 * size, moss, { seg: 12, inkGroup: `${id}_moss` });
    cap.scale.set(1.25, 0.34, 1.02);
    cap.position.set(0.04 * size, 0.45 * size, -0.02 * size);
    g.add(cap);
  }

  // 2 smaller companion stones tucked around the base
  const darkCol = shiftHex(color, -0.08);
  const sub1 = makeFacetedRock(0.24 * size, 1.2, 0.72, 1.05, darkCol, `${id}_s1`);
  sub1.position.set(0.42 * size, 0.10 * size, 0.24 * size);
  sub1.rotation.y = rng() * 4;
  g.add(sub1);

  const sub2 = makeFacetedRock(0.18 * size, 1.15, 0.68, 0.95, shiftHex(color, 0.05), `${id}_s2`);
  sub2.position.set(-0.38 * size, 0.08 * size, 0.28 * size);
  sub2.rotation.y = rng() * 4;
  g.add(sub2);

  if (shadow) g.add(groundShadow(0.82 * size, 0.72 * size, 0.30));
  return g;
}

/** Fan of arched Ligne Claire woodland fern fronds */
let _fernFrondGeo = null;
function getFernFrondGeo() {
  if (_fernFrondGeo) return _fernFrondGeo;
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(-0.07, 0.16);
  s.lineTo(-0.04, 0.18);
  s.lineTo(-0.11, 0.34);
  s.lineTo(-0.05, 0.36);
  s.lineTo(-0.09, 0.52);
  s.lineTo(-0.03, 0.54);
  s.lineTo(0, 0.72);
  s.lineTo(0.03, 0.54);
  s.lineTo(0.09, 0.52);
  s.lineTo(0.05, 0.36);
  s.lineTo(0.11, 0.34);
  s.lineTo(0.04, 0.18);
  s.lineTo(0.07, 0.16);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: false });
  // Arch the frond gracefully outward along +Z
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bend = y * y * 0.55;
    pos.setZ(i, z + bend);
    pos.setY(i, y * 0.82);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  _fernFrondGeo = geo;
  return _fernFrondGeo;
}

export function fernCluster({ color = 0x457b4e, size = 1.0, fronds = 6, seed = 1 } = {}) {
  const id = uid('fern');
  const g = new THREE.Group();
  const rng = makeRng(seed * 17);
  const fGeo = getFernFrondGeo();
  const colA = mat(color);
  const colB = mat(shiftHex(color, 0.07));
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + (rng() - 0.5) * 0.35;
    const frond = outlinedMesh(fGeo, i % 2 === 0 ? colA : colB, {
      outline: 0.006,
      outlineColor: INK,
      castShadow: false,
      inkGroup: `${id}_f${i}`,
    });
    const sc = size * (0.78 + rng() * 0.38);
    frond.scale.setScalar(sc);
    frond.rotation.y = a;
    frond.rotation.x = 0.25 + rng() * 0.28;
    g.add(frond);
  }
  g.add(groundShadow(0.45 * size, 0.45 * size, 0.24));
  return g;
}

/** Mossy fallen hollow woodland log with bracket mushrooms */
export function fallenLog({ bark = 0x6b4532, moss = 0x46734d, len = 1.9, r = 0.20, seed = 5 } = {}) {
  const id = uid('flog');
  const g = new THREE.Group();
  const barkMat = toonMat(0xffffff, { map: TEX.treeBark(bark), steps: 2 });

  const log = cyl(r * 0.85, r, len, barkMat, { seg: 12, y: 0, inkGroup: `${id}_body` });
  log.rotation.z = Math.PI / 2;
  log.position.y = r * 0.78;
  g.add(log);

  // Moss blanket patches draped over top of the log
  for (const [ox, sc] of [[-len * 0.22, 1.0], [len * 0.16, 0.82]]) {
    const m = sphere(r * 0.95 * sc, moss, { seg: 10, inkGroup: `${id}_moss` });
    m.scale.set(1.5, 0.42, 0.95);
    m.position.set(ox, r * 1.48, 0);
    g.add(m);
  }

  // Small pale shelf mushrooms sprouting on side of log
  for (let i = 0; i < 3; i++) {
    const sh = sphere(0.065 - i * 0.012, 0xfef3c7, { ol: 0.004, seg: 10, inkGroup: `${id}_m${i}` });
    sh.scale.set(1.2, 0.35, 1.1);
    sh.position.set(-0.2 + i * 0.16, r * (0.95 + (i % 2) * 0.25), r * 0.86);
    g.add(sh);
  }

  g.add(groundShadow(len * 0.56, r * 1.6, 0.28));
  return g;
}

/** Cluster of stylized woodland mushrooms (optionally softly glowing at night!) */
export function mushroomCluster({ cap = 0xd97706, glow = false, size = 1.0, seed = 3 } = {}) {
  const id = uid('mush');
  const g = new THREE.Group();
  const rng = makeRng(seed * 29);
  const capMat = glow ? glowMat(cap, 1.15) : mat(cap);
  for (let i = 0; i < 4; i++) {
    const sc = size * (0.65 + rng() * 0.65);
    const ox = (rng() - 0.5) * 0.32 * size;
    const oz = (rng() - 0.5) * 0.32 * size;
    const h = 0.16 * sc;
    const stem = cyl(0.022 * sc, 0.032 * sc, h, 0xfef3c7, { ol: 0.004, y: h * 0.5, seg: 8, inkGroup: `${id}_s${i}` });
    stem.position.set(ox, h * 0.5, oz);
    g.add(stem);
    const dome = outlinedMesh(
      new THREE.SphereGeometry(0.085 * sc, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      capMat,
      { outline: 0.005, outlineColor: INK, castShadow: false, inkGroup: `${id}_c${i}` }
    );
    dome.position.set(ox, h * 0.92, oz);
    g.add(dome);
  }
  return g;
}

/* ───────────────────── 4. DETAILED URBAN & ARCHITECTURAL ASSETS ───────────────────── */

/**
 * Rich multi-story Ligne Claire Urban Building:
 *  - Ground-floor recessed storefront with striped awning, display glass, wooden door & sign
 *  - Upper floors with architectural ledges/mullions, 3D balconies with railings, wall AC compressors,
 *    and vertical corner drainpipe
 *  - Roof parapet cornice + rooftop mechanical penthouse / water tower / antenna
 */
export function detailedBuilding({
  w = 6.5,
  h = 14,
  d = 7,
  color = 0x7c8699,
  accent = 0xd97706,
  lit = 0xfef08a,
  dark = 0x243045,
  litRatio = 0.42,
  seed = 1,
  storefront = true,
  balconies = true,
  rooftopProps = true,
} = {}) {
  const id = uid('dbldg');
  const g = new THREE.Group();
  const rng = makeRng(seed * 17 + 3);

  const groundH = storefront ? 3.2 : 0;
  const upperH = Math.max(3.5, h - groundH);
  const cols = Math.max(2, Math.round(w / 1.55));
  const rows = Math.max(2, Math.round(upperH / 2.2));

  const texFront = TEX.facade(color, lit, dark, litRatio, seed, cols, rows);
  const faceMat = toonMat(0xffffff, { map: texFront, steps: 2 });
  const sideColor = shiftHex(color, -0.05);
  const texSide = TEX.facade(sideColor, lit, dark, litRatio * 0.7, seed + 13, Math.max(2, Math.round(d / 1.8)), rows);
  const sideMat = toonMat(0xffffff, { map: texSide, steps: 2 });
  const trimCol = shiftHex(color, -0.14);
  const roofMat = mat(trimCol);

  // Main upper architectural volume
  const upper = outlinedMesh(
    new THREE.BoxGeometry(w, upperH, d),
    [sideMat, sideMat, roofMat, roofMat, faceMat, faceMat],
    { outline: 0.03, outlineColor: INK, castShadow: false, inkGroup: `${id}_upper` }
  );
  upper.position.y = groundH + upperH / 2;
  g.add(upper);

  // Ground-floor storefront assembly (recessed display window + striped awning + entry door)
  if (storefront) {
    const baseWall = box(w, groundH, d, shiftHex(color, -0.08), { ol: 0.025, inkGroup: `${id}_base` });
    g.add(baseWall);

    // Belt cornice separating storefront from apartments above
    const belt = box(w + 0.24, 0.22, d + 0.24, trimCol, { ol: 0.015, y: groundH, inkGroup: `${id}_belt` });
    g.add(belt);

    // Illuminated shop display window on +Z facade
    const winW = w * 0.56;
    const winGlow = litRatio > 0.2 ? glowMat(lit, 0.92) : mat(0x93c5fd);
    const shopFrame = box(winW + 0.16, 1.95, 0.12, 0x1e293b, { ol: 0.01, y: 1.25, inkGroup: `${id}_sframe` });
    shopFrame.position.set(-w * 0.14, 1.25, d / 2 + 0.02);
    g.add(shopFrame);
    const shopGlass = plane(winW, 1.80, winGlow, { inkGroup: `${id}_sglass` });
    shopGlass.position.set(-w * 0.14, 1.25, d / 2 + 0.09);
    g.add(shopGlass);

    // Shop entry door on right
    const doorW = Math.min(1.05, w * 0.22);
    const door = box(doorW, 2.25, 0.10, 0x475569, { ol: 0.01, y: 1.125, inkGroup: `${id}_sdoor` });
    door.position.set(w * 0.30, 1.125, d / 2 + 0.03);
    g.add(door);

    // Slanted Ligne Claire shopfront awning with alternating stripe ribs
    const awW = w * 0.88;
    const awning = box(awW, 0.10, 0.95, accent, { ol: 0.012, y: 0, inkGroup: `${id}_awn` });
    awning.position.set(0, 2.52, d / 2 + 0.44);
    awning.rotation.x = 0.36;
    g.add(awning);
    // Cream accent stripes on awning
    const stripes = Math.max(3, Math.floor(awW / 0.85));
    for (let s = 0; s < stripes; s++) {
      if (s % 2 === 1) continue;
      const st = box(awW / stripes * 0.72, 0.115, 0.96, 0xfef3c7, { ol: 0, y: 0, inkGroup: `${id}_awn_s${s}` });
      st.position.set(-awW / 2 + (s + 0.5) * (awW / stripes), 2.52, d / 2 + 0.44);
      st.rotation.x = 0.36;
      g.add(st);
    }
  }

  // 3D projecting balconies + exterior wall AC boxes + vertical corner drainpipe
  if (balconies && upperH > 5) {
    const balFloors = Math.min(3, Math.floor(upperH / 3.4));
    for (let f = 0; f < balFloors; f++) {
      const by = groundH + 1.1 + f * 3.1;
      if (by > h - 1.5) break;
      const bw = Math.min(w * 0.54, 3.2);
      const bx = (f % 2 === 0 ? -1 : 1) * (w * 0.14);
      const slab = box(bw, 0.12, 0.65, trimCol, { ol: 0.01, y: 0, inkGroup: `${id}_bal_${f}` });
      slab.position.set(bx, by, d / 2 + 0.32);
      g.add(slab);
      const railTop = box(bw, 0.05, 0.05, 0x1e293b, { ol: 0.005, y: 0, inkGroup: `${id}_balr_${f}` });
      railTop.position.set(bx, by + 0.72, d / 2 + 0.62);
      g.add(railTop);
      for (const rx of [-bw * 0.46, 0, bw * 0.46]) {
        const post = box(0.045, 0.72, 0.045, 0x1e293b, { ol: 0.004, y: 0, inkGroup: `${id}_balr_${f}` });
        post.position.set(bx + rx, by + 0.36, d / 2 + 0.62);
        g.add(post);
      }
      // Small outdoor AC compressor tucked beside balcony
      if (rng() < 0.65) {
        const ac = box(0.58, 0.42, 0.32, 0xe2e8f0, { ol: 0.008, y: 0, inkGroup: `${id}_ac_${f}` });
        ac.position.set(-bx * 1.4, by + 0.26, d / 2 + 0.16);
        g.add(ac);
      }
    }
  }

  // Vertical exterior metal drainpipe along building corner
  const pipe = cyl(0.055, 0.055, h - 0.3, 0x475569, { ol: 0.006, seg: 8, inkGroup: `${id}_pipe` });
  pipe.position.set(w / 2 - 0.18, (h - 0.3) / 2, d / 2 + 0.06);
  g.add(pipe);

  // Roof parapet cap cornice
  const cap = box(w + 0.28, 0.36, d + 0.28, trimCol, { ol: 0.025, y: h + 0.18, inkGroup: `${id}_cap` });
  g.add(cap);

  // Rooftop mechanical penthouse / vents / TV antenna
  if (rooftopProps) {
    const phW = w * 0.38;
    const ph = box(phW, 1.35, d * 0.34, shiftHex(color, -0.10), { ol: 0.018, y: h + 0.36 + 0.675, inkGroup: `${id}_ph` });
    ph.position.set((rng() - 0.5) * w * 0.25, h + 0.36 + 0.675, -d * 0.12);
    g.add(ph);

    const ant = cyl(0.025, 0.04, 2.6, 0x334155, { ol: 0.005, y: h + 1.7 + 1.3, seg: 6, inkGroup: `${id}_ant` });
    ant.position.set(ph.position.x + 0.35, h + 2.9, ph.position.z);
    g.add(ant);
  }

  return g;
}

/**
 * Iconic Ligne Claire / Anime Utility Pole with cross-arms, insulators,
 * transformer drum, optional street lamp, and exact wire attachment points (`userData.wireAnchors`).
 */
export function utilityPole({
  h = 7.4,
  color = 0x525866,
  transformer = true,
  lamp = false,
  lightColor = 0xffe49e,
  intensity = 1.6,
} = {}) {
  const id = uid('upole');
  const g = new THREE.Group();

  // Main tapered pole
  const pole = cyl(0.09, 0.14, h, color, { ol: 0.012, seg: 10, inkGroup: `${id}_pole` });
  g.add(pole);

  // Concrete base collar
  const base = cyl(0.18, 0.21, 0.55, 0x94a3b8, { ol: 0.01, seg: 10, inkGroup: `${id}_base` });
  g.add(base);

  // 2 horizontal cross-arms near top with diagonal metal braces & ceramic insulators
  const anchors = [];
  for (const [idx, cy] of [[0, h - 0.45], [1, h - 1.15]]) {
    const armLen = idx === 0 ? 1.85 : 1.55;
    const arm = box(armLen, 0.08, 0.09, 0x334155, { ol: 0.008, y: cy, inkGroup: `${id}_arm${idx}` });
    g.add(arm);
    // Insulators & local wire anchor positions
    for (const sx of [-1, 1]) {
      const ix = sx * (armLen * 0.42);
      const ins = cyl(0.04, 0.05, 0.14, 0xe2e8f0, { ol: 0.005, y: cy + 0.10, seg: 8, inkGroup: `${id}_ins_${idx}_${sx}` });
      ins.position.x = ix;
      g.add(ins);
      anchors.push(new THREE.Vector3(ix, cy + 0.15, 0));
    }
  }

  // Pole-mounted cylindrical electrical transformer drum
  if (transformer) {
    const drum = cyl(0.24, 0.24, 0.68, 0x475569, { ol: 0.01, seg: 12, y: h - 2.1, inkGroup: `${id}_tr` });
    drum.position.set(0.30, h - 2.1, 0);
    g.add(drum);
  }

  // Optional glowing street-lamp boom halfway up
  if (lamp) {
    const ly = Math.min(4.6, h - 2.4);
    const boom = box(1.1, 0.055, 0.055, 0x334155, { ol: 0.008, y: ly, inkGroup: `${id}_boom` });
    boom.position.x = 0.55;
    g.add(boom);
    const hood = box(0.36, 0.11, 0.22, 0x334155, { ol: 0.008, y: ly - 0.04, inkGroup: `${id}_hood` });
    hood.position.x = 1.02;
    g.add(hood);
    const bm = glowMat(lightColor, 1.15);
    const bulb = plane(0.30, 0.15, bm, { inkGroup: `${id}_bulb` });
    bulb.rotation.x = Math.PI / 2;
    bulb.position.set(1.02, ly - 0.105, 0);
    g.add(bulb);
    if (intensity > 0) {
      const l = new THREE.PointLight(lightColor, intensity, 10, 1.4);
      l.position.set(1.02, ly - 0.35, 0);
      g.add(l);
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(1.4, ly - 0.1, 18, 1, true),
        new THREE.MeshBasicMaterial({ color: lightColor, transparent: true, opacity: 0.065, depthWrite: false, side: THREE.DoubleSide })
      );
      cone.position.set(1.02, (ly - 0.1) / 2, 0);
      cone.userData.noInk = true;
      g.add(cone);
      g.userData.practical = { light: l, base: intensity, flicker: 0, emissiveMats: [bm] };
    }
  }

  g.add(groundShadow(0.45, 0.45, 0.28));
  g.userData.wireAnchors = anchors;
  return g;
}

/**
 * 3D sagging catenary power cables connecting two utility poles (world positions).
 */
export function powerLineSpan(poleA, poleB, { sag = 0.75, radius = 0.016, color = 0x16151d } = {}) {
  const g = new THREE.Group();
  poleA.updateMatrixWorld(true);
  poleB.updateMatrixWorld(true);
  const aAnchors = poleA.userData?.wireAnchors || [new THREE.Vector3(0, 6.5, 0)];
  const bAnchors = poleB.userData?.wireAnchors || [new THREE.Vector3(0, 6.5, 0)];
  const n = Math.min(aAnchors.length, bAnchors.length);
  const wireMat = new THREE.MeshBasicMaterial({ color });

  for (let i = 0; i < n; i++) {
    const p0 = aAnchors[i].clone().applyMatrix4(poleA.matrixWorld);
    const p1 = bAnchors[i].clone().applyMatrix4(poleB.matrixWorld);
    const pts = [];
    const steps = 14;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const p = new THREE.Vector3().lerpVectors(p0, p1, t);
      // Natural catenary droop parabola
      p.y -= 4 * t * (1 - t) * sag * (1 + (i >= 2 ? 0.18 : 0));
      pts.push(p);
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(curve, 14, radius, 5, false);
    const mesh = new THREE.Mesh(geo, wireMat);
    mesh.userData.noInk = true;
    g.add(mesh);
  }
  return g;
}

/** Detailed Japanese/Urban Vending Machine with illustrated beverage rows */
export function detailedVendingMachine({ color = 0xdc2626, glow = 0xfef3c7, intensity = 0.85 } = {}) {
  const id = uid('dvm');
  const g = new THREE.Group();
  g.add(box(1.0, 1.96, 0.78, color, { ol: 0.014, inkGroup: `${id}_body` }));
  const trim = box(1.04, 0.10, 0.82, 0x1e293b, { ol: 0.008, y: 1.98, inkGroup: `${id}_cap` });
  g.add(trim);
  const fm = new THREE.MeshBasicMaterial({ map: TEX.vendingFront(color), toneMapped: false });
  const front = plane(0.86, 1.68, fm, { inkGroup: `${id}_front` });
  front.position.set(0, 1.02, 0.395);
  g.add(front);
  const l = new THREE.PointLight(glow, intensity, 4.5, 1.5);
  l.position.set(0, 1.2, 0.95);
  g.add(l);
  g.add(groundShadow(0.75, 0.65, 0.32));
  g.userData.practical = { light: l, base: intensity, flicker: 0, emissiveMats: [fm] };
  return g;
}

/** Detailed street-level micro-props (hydrant, bollard, manhole, puddle, road sign) */
export const STREET_PROPS = {
  fireHydrant({ color = 0xdc2626 } = {}) {
    const id = uid('hyd');
    const g = new THREE.Group();
    g.add(cyl(0.14, 0.16, 0.62, color, { seg: 10, inkGroup: `${id}_b` }));
    const cap = sphere(0.145, color, { seg: 10, inkGroup: `${id}_c` });
    cap.position.y = 0.64;
    g.add(cap);
    const side = cyl(0.055, 0.055, 0.42, color, { seg: 8, y: 0, inkGroup: `${id}_s` });
    side.rotation.z = Math.PI / 2;
    side.position.y = 0.44;
    g.add(side);
    g.add(groundShadow(0.28, 0.28, 0.28));
    return g;
  },

  bollard({ color = 0x334155, stripe = 0xfacc15 } = {}) {
    const id = uid('bol');
    const g = new THREE.Group();
    g.add(cyl(0.08, 0.09, 0.82, color, { seg: 10, inkGroup: `${id}_b` }));
    g.add(cyl(0.085, 0.085, 0.14, stripe, { ol: 0, y: 0.64, seg: 10, inkGroup: `${id}_st` }));
    g.add(groundShadow(0.20, 0.20, 0.25));
    return g;
  },

  manhole() {
    const id = uid('mh');
    const g = new THREE.Group();
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 18), mat(0x2d3340));
    disc.position.y = 0.01;
    disc.userData.inkGroup = id;
    g.add(disc);
    return g;
  },

  puddle({ rx = 1.15, rz = 0.72, color = 0x5c7399, opacity = 0.48 } = {}) {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(1, 20),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.scale.set(rx, rz, 1);
    m.position.y = 0.014;
    m.userData.noInk = true;
    return m;
  },

  roadSign({ label = 'STOP', bg = 0xdc2626, fg = 0xffffff, h = 2.4 } = {}) {
    const id = uid('rsign');
    const g = new THREE.Group();
    g.add(cyl(0.035, 0.04, h, 0x64748b, { ol: 0.006, seg: 8, inkGroup: `${id}_p` }));
    const board = box(0.76, 0.50, 0.04, bg, { ol: 0.008, y: h - 0.15, inkGroup: `${id}_b` });
    g.add(board);
    const face = plane(0.72, 0.46, new THREE.MeshBasicMaterial({ map: TEX.sign(label, bg, fg, 220, 140) }), { noInk: true });
    face.position.set(0, h - 0.15, 0.024);
    g.add(face);
    g.add(groundShadow(0.22, 0.22, 0.24));
    return g;
  },
};

/* ───────────────────── 5. DETAILED INTERIOR ARCHITECTURE & CLUTTER ───────────────────── */

/**
 * Adds architectural crown molding, dark wood ceiling beams, and corner pilasters
 * to elevate boxy interior rooms into illustrated comic interiors!
 */
export function roomMoldings({
  w = 6,
  d = 6,
  h = 2.8,
  x = 0,
  z = 0,
  trimColor = 0xf8fafc,
  beamColor = 0x5c3e2b,
  skipWalls = [],
  beams = true,
} = {}) {
  const id = uid('rmold');
  const g = new THREE.Group();

  // Upper ceiling crown molding around perimeter
  const sides = [
    ['n', w, 0.11, 0.08, x, h - 0.06, z - d / 2 + 0.08],
    ['s', w, 0.11, 0.08, x, h - 0.06, z + d / 2 - 0.08],
    ['w', 0.08, 0.11, d, x - w / 2 + 0.08, h - 0.06, z],
    ['e', 0.08, 0.11, d, x + w / 2 - 0.08, h - 0.06, z],
  ];
  for (const [k, sw, sh, sd, px, py, pz] of sides) {
    if (skipWalls.includes(k)) continue;
    const crown = box(sw, sh, sd, trimColor, { ol: 0.008, y: py, inkGroup: `${id}_c_${k}` });
    crown.position.set(px, py, pz);
    g.add(crown);
  }

  // Corner vertical wooden pilasters
  for (const [cx, cz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const pil = box(0.14, h, 0.14, trimColor, { ol: 0.008, y: h / 2, inkGroup: `${id}_p_${cx}_${cz}` });
    pil.position.set(x + cx * (w / 2 - 0.08), h / 2, z + cz * (d / 2 - 0.08));
    g.add(pil);
  }

  // Exposed overhead ceiling rafters / beams
  if (beams) {
    const count = Math.max(2, Math.round(d / 2.2));
    for (let i = 1; i < count; i++) {
      const bz = z - d / 2 + (i / count) * d;
      const beam = box(w - 0.12, 0.14, 0.14, beamColor, { ol: 0.01, y: h - 0.08, inkGroup: `${id}_b_${i}` });
      beam.position.set(x, h - 0.08, bz);
      g.add(beam);
    }
  }

  return g;
}

/** Multi-pleat draped comic curtains with wooden rod & finials (replaces solid bricks!) */
export function pleatedCurtains({ w = 1.4, h = 1.3, color = 0xd97706 } = {}) {
  const id = uid('curt');
  const g = new THREE.Group();
  const darkFold = shiftHex(color, -0.07);
  for (const sx of [-1, 1]) {
    const baseX = sx * (w / 2 + 0.14);
    for (let f = 0; f < 3; f++) {
      const pleat = cyl(0.065, 0.085, h + 0.34, f === 1 ? darkFold : color, {
        ol: 0.008,
        seg: 10,
        y: 0,
        inkGroup: `${id}_p_${sx}`,
      });
      pleat.position.set(baseX + (f - 1) * 0.095, 0.02, 0.12 + (f === 1 ? 0.03 : 0));
      g.add(pleat);
    }
  }
  // Curtain rod + end finials
  const rod = cyl(0.018, 0.018, w + 1.0, 0x374151, { ol: 0.004, y: 0, seg: 8, inkGroup: `${id}_rod` });
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0, h / 2 + 0.22, 0.14);
  g.add(rod);
  for (const sx of [-1, 1]) {
    const fin = sphere(0.038, 0xd97706, { ol: 0.004, seg: 10, inkGroup: `${id}_fin_${sx}` });
    fin.position.set(sx * (w / 2 + 0.52), h / 2 + 0.22, 0.14);
    g.add(fin);
  }
  return g;
}

/** Recessed wooden framed comic landscape painting */
export function framedArtwork({
  w = 0.85,
  h = 0.64,
  frameColor = 0x6b4423,
  skyA = 0x60a5fa,
  skyB = 0xfde68a,
  mtn = 0x5c6f94,
  seed = 1,
} = {}) {
  const id = uid('art');
  const g = new THREE.Group();
  const outer = box(w + 0.09, h + 0.09, 0.045, frameColor, { ol: 0.008, y: 0, inkGroup: `${id}_frame` });
  g.add(outer);
  const matBoard = plane(w, h, toonMat(0xfef9f0, { steps: 1 }), { inkGroup: `${id}_mat` });
  matBoard.position.z = 0.024;
  g.add(matBoard);
  const art = plane(w - 0.10, h - 0.10, toonMat(0xffffff, { map: TEX.framedLandscape(skyA, skyB, mtn, seed), steps: 1 }), { inkGroup: `${id}_pic` });
  art.position.z = 0.027;
  g.add(art);
  return g;
}

/** Wall-mounted indoor AC split unit */
export function acSplitUnit() {
  const id = uid('acsp');
  const g = new THREE.Group();
  g.add(box(0.92, 0.28, 0.22, 0xf1f5f9, { ol: 0.008, y: 0, inkGroup: `${id}_body` }));
  const vent = box(0.76, 0.05, 0.03, 0x334155, { ol: 0.004, y: -0.08, inkGroup: `${id}_vent` });
  vent.position.set(0, -0.08, 0.11);
  g.add(vent);
  const led = sphere(0.015, glowMat(0x22c55e, 1.3), { ol: 0 });
  led.position.set(0.36, -0.04, 0.115);
  led.userData.noInk = true;
  g.add(led);
  return g;
}

/** Mounted wall shelf with miniature book stack & tiny potted plant */
export function wallShelf({ w = 1.1, color = 0x8b5e3c, seed = 2 } = {}) {
  const id = uid('wsh');
  const g = new THREE.Group();
  g.add(box(w, 0.04, 0.22, color, { ol: 0.006, y: 0, inkGroup: `${id}_plank` }));
  for (const sx of [-w * 0.36, w * 0.36]) {
    const br = box(0.035, 0.16, 0.18, 0x334155, { ol: 0.004, y: -0.09, inkGroup: `${id}_br_${sx}` });
    br.position.set(sx, -0.09, -0.01);
    g.add(br);
  }
  // Miniature books on left
  const bCols = [0xdc2626, 0x2563eb, 0xf59e0b, 0x16a34a];
  for (let i = 0; i < 4; i++) {
    const bk = box(0.05, 0.20 + (i % 2) * 0.04, 0.15, bCols[(seed + i) % bCols.length], { ol: 0.004, y: 0.12, inkGroup: `${id}_bk${i}` });
    bk.position.set(-w * 0.34 + i * 0.06, 0.12, 0);
    g.add(bk);
  }
  // Tiny potted succulent on right
  const pot = cyl(0.06, 0.045, 0.10, 0xc95a32, { ol: 0.004, y: 0.07, seg: 10, inkGroup: `${id}_pot` });
  pot.position.set(w * 0.30, 0.07, 0);
  g.add(pot);
  const leaf = sphere(0.065, 0x4d8a4b, { ol: 0.004, seg: 10, inkGroup: `${id}_lf` });
  leaf.position.set(w * 0.30, 0.15, 0);
  g.add(leaf);
  return g;
}

/** Tabletop storytelling clutter: coffee mug on saucer, stacked books, small succulent */
export function tableClutter({ mugColor = 0xfef3c7, bookColor = 0x2563eb, steam = true, seed = 1 } = {}) {
  const id = uid('clut');
  const g = new THREE.Group();

  // Ceramic coffee mug + saucer
  const saucer = cyl(0.085, 0.065, 0.014, 0xf8fafc, { ol: 0.003, y: 0.007, seg: 12, inkGroup: `${id}_saucer` });
  saucer.position.set(0.12, 0.007, 0.06);
  g.add(saucer);
  const mug = cyl(0.048, 0.042, 0.10, mugColor, { ol: 0.004, y: 0.064, seg: 12, inkGroup: `${id}_mug` });
  mug.position.set(0.12, 0.064, 0.06);
  g.add(mug);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.040, 12), mat(0x3b2314, { steps: 1 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.set(0.12, 0.112, 0.06);
  coffee.userData.noInk = true;
  g.add(coffee);

  if (steam) {
    const sMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.34, depthWrite: false });
    const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 0.16), sMat);
    wisp.position.set(0.12, 0.21, 0.06);
    wisp.userData.noInk = true;
    g.add(wisp);
  }

  // Stacked notebook & hardcover book
  const b1 = box(0.24, 0.032, 0.17, bookColor, { ol: 0.004, y: 0.016, inkGroup: `${id}_b1` });
  b1.position.set(-0.14, 0.016, -0.04);
  b1.rotation.y = 0.22;
  g.add(b1);
  const b2 = box(0.21, 0.024, 0.15, 0xf59e0b, { ol: 0.004, y: 0.044, inkGroup: `${id}_b2` });
  b2.position.set(-0.13, 0.044, -0.03);
  b2.rotation.y = -0.14;
  g.add(b2);

  return g;
}

export const DETAIL = {
  groundShadow,
  mistRibbon,
  lightShaft,
  makeTrailTerrainHeight,
  sculptedTerrain,
  windingPath,
  detailedPine,
  detailedTree,
  cragRockCluster,
  fernCluster,
  fallenLog,
  mushroomCluster,
  detailedBuilding,
  utilityPole,
  powerLineSpan,
  detailedVendingMachine,
  STREET_PROPS,
  roomMoldings,
  pleatedCurtains,
  framedArtwork,
  acSplitUnit,
  wallShelf,
  tableClutter,
};
