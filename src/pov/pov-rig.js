import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, clamp01, easeOutBack, lerp } from '../utils/math.js';
import { outlinedMesh, toonMat, makeCanvasTexture } from '../utils/toon-materials.js';
import {
  getAlexSleeveTexture,
  getRibbedCuffTexture,
  getWatchDialTexture,
  makeRoundedRectShape,
  makeRoundedPlaneGeometry,
} from './pov-horror-kit.js';
import { getAlexPovConfig } from '../characters/alex-profile.js';

/**
 * LIGNE CLAIRE STUDIO FIRST-PERSON POV ARM & PROP RIG (Alex MC Edition v3.0)
 *
 * Local hand coordinate frame:
 *  - Origin (0,0,0) = wrist centre
 *  - +Y = wrist -> fingertips
 *  - +Z = back of hand (dorsal), -Z = palm (palmar)
 *  - Right hand (side = +1): thumb at -X, pinky at +X
 *  - Left hand  (side = -1): thumb at +X, pinky at -X (exact mirror)
 *
 * Key guarantees:
 *  - Canonical Alex MC branding: charcoal-navy bomber sleeve + amber-orange/cream stripe + iconic sky-blue watch
 *  - Deterministic camera-velocity hand inertia lag, natural breathing micro-curl & eased pose transitions
 *  - Open-ended forearm cylinder tucked cleanly inside wrist capsule -> zero crease seam across wrist
 *  - Extended YouTube storytelling pose library (flashlight, phone, strap, sprint, reach, point_warn, shield_face, check_watch, wave_intro, knock_door, two_hand_phone, panic_grip)
 */

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (t) => t * t * (3 - 2 * t);

/* ───────────────────────── HAND POSE LIBRARY ───────────────────────── */

// index -> pinky; x is multiplied by `side` (+1 right, -1 left)
const FINGERS = [
  { x: -0.0275, y: 0.085, len: [0.038, 0.024, 0.019], r: 0.0094, spread: -1.0 },
  { x: -0.0092, y: 0.090, len: [0.043, 0.027, 0.020], r: 0.0098, spread: -0.28 },
  { x:  0.0096, y: 0.088, len: [0.039, 0.025, 0.019], r: 0.0094, spread:  0.34 },
  { x:  0.0270, y: 0.080, len: [0.031, 0.020, 0.016], r: 0.0085, spread:  1.0 },
];

export const HAND_POSES = {
  open: {
    separated: false,
    f: [[0.14, 0.16, 0.10], [0.12, 0.15, 0.09], [0.16, 0.18, 0.11], [0.22, 0.22, 0.14]],
    spread: 0.16,
    thumb: { abd: 0.34, opp: 0.24, roll: 0.22, c: [0.10, 0.14] },
  },
  relaxed: {
    separated: false,
    f: [[0.38, 0.48, 0.30], [0.44, 0.54, 0.34], [0.52, 0.62, 0.38], [0.60, 0.70, 0.44]],
    spread: 0.05,
    thumb: { abd: -0.18, opp: 0.42, roll: 0.40, c: [0.24, 0.26] },
  },
  reach: {
    separated: false,
    f: [[0.08, 0.12, 0.08], [0.06, 0.10, 0.06], [0.10, 0.14, 0.08], [0.16, 0.18, 0.10]],
    spread: 0.11,
    thumb: { abd: -0.08, opp: 0.34, roll: 0.32, c: [0.10, 0.14] },
  },
  point: {
    separated: true,
    f: [[0.05, 0.06, 0.04], [1.42, 1.65, 1.05], [1.46, 1.68, 1.08], [1.48, 1.68, 1.06]],
    spread: 0.02,
    thumb: { abd: -0.68, opp: 0.68, roll: 0.32, c: [0.42, 0.34] },
  },
  shield: {
    separated: false,
    f: [[0.06, 0.08, 0.06], [0.05, 0.07, 0.05], [0.08, 0.10, 0.07], [0.12, 0.14, 0.09]],
    spread: 0.06,
    thumb: { abd: 0.22, opp: 0.20, roll: 0.18, c: [0.08, 0.10] },
  },
  grip_torch: {
    separated: true,
    f: [[1.22, 1.48, 0.92], [1.26, 1.50, 0.94], [1.30, 1.52, 0.95], [1.34, 1.52, 0.95]],
    spread: 0.0,
    thumb: { abd: -0.34, opp: 0.62, roll: 0.55, c: [0.24, 0.26] },
  },
  fist: {
    separated: true,
    f: [[1.52, 1.76, 1.15], [1.54, 1.78, 1.16], [1.54, 1.78, 1.16], [1.50, 1.72, 1.10]],
    spread: -0.03,
    thumb: { abd: -0.82, opp: 0.72, roll: 0.28, c: [0.58, 0.42] },
  },
  strap: {
    separated: true,
    f: [[1.26, 1.52, 0.96], [1.28, 1.54, 0.98], [1.30, 1.54, 0.98], [1.32, 1.52, 0.96]],
    spread: 0.0,
    thumb: { abd: -0.74, opp: 0.76, roll: 0.30, c: [0.46, 0.36] },
  },
  phone: {
    separated: true,
    f: [[0.04, 0.20, 0.96], [0.04, 0.20, 0.96], [0.06, 0.22, 0.96], [0.10, 0.26, 0.98]],
    spread: 0.02,
    thumb: { abd: 0.04, opp: 0.34, roll: 0.30, c: [0.14, 0.16] },
  },
};

function copyPose(p) {
  return {
    separated: Boolean(p.separated),
    f: p.f.map((a) => a.slice()),
    spread: p.spread,
    thumb: { abd: p.thumb.abd, opp: p.thumb.opp, roll: p.thumb.roll ?? 0.35, c: p.thumb.c.slice() },
  };
}

function lerpPose(a, b, k) {
  return {
    separated: k < 0.5 ? a.separated : b.separated,
    f: a.f.map((fa, i) => fa.map((v, j) => lerp(v, b.f[i][j], k))),
    spread: lerp(a.spread, b.spread, k),
    thumb: {
      abd: lerp(a.thumb.abd, b.thumb.abd, k),
      opp: lerp(a.thumb.opp, b.thumb.opp, k),
      roll: lerp(a.thumb.roll ?? 0.35, b.thumb.roll ?? 0.35, k),
      c: a.thumb.c.map((v, j) => lerp(v, b.thumb.c[j], k)),
    },
  };
}

/* ───────────────────────── ARTICULATED HAND ───────────────────────── */

export function createArticulatedHand(skinMat, side = 1, id = 'pov_hand') {
  const root = new THREE.Group();
  const ID_SKIN = `${id}_skin`;

  // Tapered organic comic palm (wider across knuckles, slender toward wrist)
  const palmGeo = new RoundedBoxGeometry(0.082, 0.092, 0.028, 3, 0.0125);
  const pp = palmGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const y = pp.getY(i);
    const t = clamp01((y + 0.046) / 0.092);
    pp.setX(i, pp.getX(i) * lerp(0.76, 1.0, Math.pow(t, 0.65)));
    pp.setZ(i, pp.getZ(i) * lerp(0.92, 1.04, t));
  }
  palmGeo.computeVertexNormals();
  const palm = outlinedMesh(palmGeo, skinMat, { outline: 0, inkGroup: ID_SKIN });
  palm.position.set(0, 0.046, 0);
  root.add(palm);

  // Smooth rounded wrist transition (no flat cylinder caps -> zero dotted crease line)
  const wrist = outlinedMesh(new THREE.CapsuleGeometry(0.025, 0.044, 6, 14), skinMat, { outline: 0, inkGroup: ID_SKIN });
  wrist.scale.set(1.20, 1.0, 0.74);
  wrist.position.set(0, -0.012, 0);
  root.add(wrist);

  // Thenar (thumb-base) mound on palm side
  const thenar = outlinedMesh(new THREE.SphereGeometry(0.021, 12, 10), skinMat, { outline: 0, inkGroup: ID_SKIN });
  thenar.scale.set(1.0, 1.32, 0.78);
  thenar.position.set(-side * 0.024, 0.028, -0.007);
  root.add(thenar);

  const distalMeshes = [];

  const fingers = FINGERS.map((spec, i) => {
    const base = new THREE.Group();
    base.position.set(spec.x * side, spec.y, -0.001);
    root.add(base);
    const joints = [];
    let parent = base;
    spec.len.forEach((len, k) => {
      const j = new THREE.Group();
      if (k > 0) j.position.y = spec.len[k - 1];
      parent.add(j);
      const r = spec.r * (1 - 0.08 * k);
      const seg = outlinedMesh(
        new THREE.CapsuleGeometry(r, Math.max(0.002, len - r * 0.65), 4, 10),
        skinMat,
        { outline: 0, inkGroup: ID_SKIN }
      );
      seg.scale.z = 0.88;
      seg.position.y = len * 0.5;
      j.add(seg);
      if (k >= 1) distalMeshes.push({ mesh: seg, sepId: `${id}_f${i}` });
      joints.push(j);
      parent = j;
    });
    return { spec, base, joints };
  });

  // Opposable 2-segment thumb + metacarpal
  const tBase = new THREE.Group();
  tBase.position.set(-side * 0.031, 0.024, -0.006);
  root.add(tBase);
  const tOpp = new THREE.Group();
  tBase.add(tOpp);

  const tMeta = outlinedMesh(new THREE.CapsuleGeometry(0.0124, 0.024, 4, 10), skinMat, { outline: 0, inkGroup: ID_SKIN });
  tMeta.position.y = 0.015;
  tOpp.add(tMeta);

  const t1 = new THREE.Group();
  t1.position.y = 0.032;
  tOpp.add(t1);
  const tP1 = outlinedMesh(new THREE.CapsuleGeometry(0.0114, 0.019, 4, 10), skinMat, { outline: 0, inkGroup: ID_SKIN });
  tP1.position.y = 0.013;
  t1.add(tP1);
  distalMeshes.push({ mesh: tP1, sepId: `${id}_thumb` });

  const t2 = new THREE.Group();
  t2.position.y = 0.026;
  t1.add(t2);
  const tP2 = outlinedMesh(new THREE.CapsuleGeometry(0.0102, 0.014, 4, 10), skinMat, { outline: 0, inkGroup: ID_SKIN });
  tP2.position.y = 0.010;
  t2.add(tP2);
  distalMeshes.push({ mesh: tP2, sepId: `${id}_thumb` });

  const setPose = (pose) => {
    const sep = Boolean(pose.separated);
    for (const item of distalMeshes) {
      item.mesh.userData.inkGroup = sep ? item.sepId : ID_SKIN;
    }
    fingers.forEach((fg, i) => {
      const c = pose.f[i];
      fg.base.rotation.set(-c[0], 0, -side * fg.spec.spread * pose.spread);
      fg.joints[1].rotation.x = -c[1];
      fg.joints[2].rotation.x = -c[2];
    });
    const th = pose.thumb;
    const roll = th.roll ?? 0.35;
    tBase.rotation.set(0, 0, side * (0.50 + th.abd));
    tOpp.rotation.set(-th.opp, side * roll, 0);
    t1.rotation.set(-th.c[0], 0, -side * th.c[0] * 0.25);
    t2.rotation.set(-th.c[1], 0, 0);
  };

  setPose(HAND_POSES.open);
  return { root, setPose, side, skinInkId: ID_SKIN };
}

/* ───────────────────────── PROPS ───────────────────────── */

function createFlashlight() {
  // Local frame: barrel axis along +Y (head/lens toward +Y, tailcap toward -Y), origin = grip centre.
  const g = new THREE.Group();
  const body = toonMat(0x3a4258, { steps: 2 });
  const dark = toonMat(0x222634, { steps: 2 });
  const metal = toonMat(0x94a3b8, { steps: 2 });
  const accent = toonMat(0xf97316, { steps: 1 });
  const addCyl = (rT, rB, h, mat, id, y) => {
    const m = outlinedMesh(new THREE.CylinderGeometry(rT, rB, h, 22), mat, { outline: 0, inkGroup: id });
    m.position.y = y;
    g.add(m);
    return m;
  };
  addCyl(0.0205, 0.0190, 0.175, body, 'pov_torch_barrel', 0.005);
  addCyl(0.0218, 0.0218, 0.018, dark, 'pov_torch_tail', -0.088);
  addCyl(0.0325, 0.0215, 0.042, body, 'pov_torch_neck', 0.112);
  addCyl(0.0378, 0.0345, 0.032, dark, 'pov_torch_head', 0.146);
  // Crisp metallic bezel ring near lens for high visual clarity against dark ground
  addCyl(0.0384, 0.0380, 0.010, metal, 'pov_torch_bezel', 0.163);
  // Tactile amber-orange thumb power switch button
  const btn = outlinedMesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.008, 12), accent, { outline: 0, inkGroup: 'pov_torch_btn' });
  btn.rotation.z = Math.PI / 2;
  btn.position.set(-0.021, 0.072, 0.005);
  g.add(btn);

  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.033, 24),
    new THREE.MeshBasicMaterial({ color: 0xfff7c2 })
  );
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = 0.169;
  lens.userData.inkGroup = 'pov_torch_lens';
  g.add(lens);

  const tip = new THREE.Object3D();
  tip.position.y = 0.170;
  g.add(tip);
  return { group: g, tip };
}

function createPhone(screenTex, caseColor = 0x1f2638) {
  // Real smartphone proportions (~76 x 154 mm). Screen faces local -Z.
  const g = new THREE.Group();
  const W = 0.076, H = 0.154, R = 0.012;
  const chassis = new THREE.ExtrudeGeometry(makeRoundedRectShape(W, H, R), {
    depth: 0.0085,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.0014,
    bevelThickness: 0.0014,
  });
  chassis.translate(0, 0, -0.00425);
  g.add(outlinedMesh(chassis, toonMat(caseColor, { steps: 2 }), { outline: 0, inkGroup: 'pov_phone_body' }));

  // Sleek side lock button detail
  const sideBtn = outlinedMesh(new THREE.BoxGeometry(0.003, 0.018, 0.003), toonMat(0x64748b, { steps: 2 }), { outline: 0, inkGroup: 'pov_phone_btn' });
  sideBtn.position.set(W * 0.5 + 0.0012, 0.024, 0);
  g.add(sideBtn);

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screen = new THREE.Mesh(makeRoundedPlaneGeometry(W - 0.007, H - 0.007, R - 0.003), screenMat);
  screen.rotation.y = Math.PI; // face -Z
  screen.position.z = -0.0058;
  screen.userData.inkGroup = 'pov_phone_screen';
  g.add(screen);
  return { group: g, screenMat };
}

export function createAlexWatch(watchStyle = {}, idPrefix = 'pov_watch') {
  // Local frame: wrist axis along Y; luminous sky-blue dial angled toward outer-left/camera.
  const g = new THREE.Group();
  const strap = outlinedMesh(
    new THREE.CylinderGeometry(0.0305, 0.0315, 0.021, 22),
    toonMat(watchStyle.strapColor ?? 0x1e2230, { steps: 2 }),
    { outline: 0, inkGroup: `${idPrefix}_strap` }
  );
  strap.scale.z = 0.80;
  g.add(strap);

  const bezelHolder = new THREE.Group();
  bezelHolder.rotation.y = -0.52;
  g.add(bezelHolder);

  const bezel = outlinedMesh(
    new THREE.CylinderGeometry(0.0195, 0.0195, 0.0095, 24),
    toonMat(watchStyle.bezelColor ?? 0x64748b, { steps: 2 }),
    { outline: 0, inkGroup: `${idPrefix}_bezel` }
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = 0.025;
  bezelHolder.add(bezel);

  // Signature watch crown knob
  const crown = outlinedMesh(
    new THREE.CylinderGeometry(0.0032, 0.0032, 0.005, 10),
    toonMat(0x94a3b8, { steps: 2 }),
    { outline: 0, inkGroup: `${idPrefix}_crown` }
  );
  crown.rotation.z = Math.PI / 2;
  crown.position.set(0.021, 0, 0.025);
  bezelHolder.add(crown);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.0165, 24),
    new THREE.MeshBasicMaterial({ map: getWatchDialTexture(watchStyle) })
  );
  dial.position.z = 0.0302;
  dial.userData.inkGroup = `${idPrefix}_dial`;
  bezelHolder.add(dial);
  return g;
}

/* ───────────────────────── FLASHLIGHT BEAM & GROUND POOL ───────────────────────── */

function createBeam() {
  const geo = new THREE.CylinderGeometry(1, 1, 1, 32, 1, true);
  geo.translate(0, -0.5, 0); // apex at origin, extends along -Y
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = -p.getY(i);
    const s = lerp(0.06, 1.0, t);
    p.setX(i, p.getX(i) * s);
    p.setZ(i, p.getZ(i) * s);
  }
  geo.computeVertexNormals();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(0xffe680) },
      uOpacity: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){
        vT = -position.y;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uOpacity;
      varying float vT; varying vec3 vN; varying vec3 vV;
      void main(){
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float edge = smoothstep(0.06, 0.70, facing);
        float along = smoothstep(0.0, 0.05, vT) * pow(1.0 - clamp(vT, 0.0, 1.0), 0.78);
        gl_FragColor = vec4(uColor, uOpacity * edge * along);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noInk = true;
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  return mesh;
}

function createGroundPool() {
  const tex = makeCanvasTexture(256, 256, (ctx, W, H) => {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 0, W * 0.5, H * 0.5, W * 0.5);
    g.addColorStop(0.0, 'rgba(255, 240, 158, 0.88)');
    g.addColorStop(0.55, 'rgba(255, 226, 122, 0.55)');
    g.addColorStop(0.84, 'rgba(255, 212, 100, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 200, 90, 0.0)');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75,
    fog: false,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  m.rotation.x = -Math.PI / 2;
  m.userData.noInk = true;
  m.renderOrder = 2;
  return m;
}

/* ───────────────────────── ARM ASSEMBLY ───────────────────────── */

function createArm(side, { skinMat, sleeveMat, cuffMat, id, watch = false, watchStyle = {} }) {
  const group = new THREE.Group();
  const hand = createArticulatedHand(skinMat, side, `${id}_hand`);
  group.add(hand.root);

  const unitCyl = (rTop, rBot, mat, ink, openEnded = false) =>
    outlinedMesh(new THREE.CylinderGeometry(rTop, rBot, 1, 22, 1, openEnded), mat, { outline: 0, inkGroup: ink });

  const sleeve = unitCyl(0.049, 0.068, sleeveMat, `${id}_sleeve`, false);
  const cuff = unitCyl(0.042, 0.045, cuffMat, `${id}_cuff`, false);
  // Open-ended forearm cylinder tucked inside wrist capsule -> zero sharp cap crease across wrist!
  const forearmSkin = unitCyl(0.0255, 0.0290, skinMat, hand.skinInkId, true);
  forearmSkin.scale.z = 0.75;
  group.add(sleeve, cuff, forearmSkin);

  const watchMesh = watch ? createAlexWatch(watchStyle, `${id}_watch`) : null;
  if (watchMesh) group.add(watchMesh);

  return { side, group, hand, sleeve, cuff, forearmSkin, watch: watchMesh };
}

const _m = new THREE.Matrix4();

function placeSegment(mesh, a, b, upHint) {
  const dir = b.clone().sub(a);
  const len = Math.max(1e-4, dir.length());
  dir.divideScalar(len);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  const z = upHint.clone().sub(dir.clone().multiplyScalar(upHint.dot(dir)));
  if (z.lengthSq() < 1e-5) z.set(0, 0, 1);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(dir, z).normalize();
  _m.makeBasis(x, dir, z);
  mesh.quaternion.setFromRotationMatrix(_m);
  mesh.scale.y = len;
}

/** Right-handed orthonormal basis where +Y = fingers and +Z = back of hand. */
function handBasis(fingers, back) {
  const y = fingers.clone().normalize();
  const z = back.clone().sub(y.clone().multiplyScalar(back.dot(y))).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

/* ───────────────────────── MAIN POV RIG ───────────────────────── */

export function createLigneClairePOVRig(phoneTextures, opts = {}) {
  const cfg = getAlexPovConfig(opts);
  const rig = new THREE.Group();
  const skinMat = toonMat(cfg.skinColor, { steps: 1 });
  const accentHex = cfg.signatureStripe ? cfg.accentColor : null;
  const pipingHex = cfg.signatureStripe ? cfg.pipingColor : null;
  const sleeveMat = toonMat(0xffffff, {
    map: getAlexSleeveTexture(cfg.sleeveColor, accentHex, pipingHex),
    steps: 2,
  });
  const cuffMat = toonMat(0xffffff, {
    map: getRibbedCuffTexture(cfg.cuffColor ?? cfg.sleeveColor, accentHex, pipingHex),
    steps: 2,
  });

  const L = createArm(-1, { skinMat, sleeveMat, cuffMat, id: 'pov_l', watch: cfg.watch, watchStyle: cfg.watchStyle });
  const R = createArm(1, { skinMat, sleeveMat, cuffMat, id: 'pov_r', watch: false });
  rig.add(L.group, R.group);

  // Flashlight mounted inside right palm; its orientation is aimed in camera space on each frame
  const torch = createFlashlight();
  R.hand.root.add(torch.group);
  torch.group.position.set(-0.012, 0.058, -0.036);
  torch.group.visible = false;

  // Smartphone mounted in left palm: sits forward of fingers (zero screen clipping!),
  // shifted toward thumb (+X_hand) so fingertips hook cleanly around the outer right bezel
  // and left thumb rests snugly on the left bezel.
  const phone = createPhone(phoneTextures.blank, cfg.phoneCaseColor);
  L.hand.root.add(phone.group);
  phone.group.position.set(0.028, 0.096, -0.031);
  phone.group.rotation.set(0, 0, -0.56);
  phone.group.visible = false;

  // Metro strap ring held by right hand; oriented vertically straight up (+Y camera space) every frame
  const strap = new THREE.Group();
  const ring = outlinedMesh(
    new THREE.TorusGeometry(0.052, 0.0095, 10, 28),
    toonMat(0xe5e7eb, { steps: 2 }),
    { outline: 0, inkGroup: 'pov_strap_ring' }
  );
  strap.add(ring);
  const cord = outlinedMesh(
    new THREE.BoxGeometry(0.018, 0.65, 0.006),
    toonMat(0xcbd5e1, { steps: 2 }),
    { outline: 0, inkGroup: 'pov_strap_cord' }
  );
  cord.position.y = 0.37;
  strap.add(cord);
  R.hand.root.add(strap);
  strap.position.set(0.0, 0.072, -0.032);
  strap.visible = false;

  const beam = createBeam();
  const pool = createGroundPool();
  const spot = new THREE.SpotLight(0xffe7a0, 0, 14, 0.36, 0.50, 1.1);
  spot.castShadow = false;

  /* ---- Exact inverse-fisheye output-screen placement ---- */
  const view = { fov: 124, fisheye: 1.42, zoom: 1, aspect: 9 / 16 };
  const screenToCam = (ox, oy, depth) => {
    const a = view.aspect;
    const s = view.fisheye;
    const r2 = (ox * a) * (ox * a) + oy * oy;
    const r2m = a * a + 1;
    const f = 1 + s * r2 + 0.22 * s * r2 * r2;
    const fm = 1 + s * r2m + 0.22 * s * r2m * r2m;
    const k = (f / fm) * view.zoom;
    const t = Math.tan((view.fov * Math.PI) / 360);
    return V(ox * k * depth * t * a, oy * k * depth * t, -depth);
  };

  /* ---- Pose library (camera space) ---- */
  const poseFor = (mode, ctx) => {
    const t = ctx.time;
    const sway = (s, f) => Math.sin(t * f + s) * 0.0055;
    switch (mode) {
      case 'flashlight': {
        // Wide natural framing matching reference: clear gap in centre for trail & character!
        const posL = screenToCam(-0.62, -0.64, 0.37).add(V(sway(3, 1.3), sway(4, 1.9), 0));
        const posR = screenToCam(0.56, -0.66, 0.36).add(V(sway(1, 1.1), sway(2, 1.7), 0));
        return {
          L: {
            show: true,
            at: posL,
            fingers: V(0.42, 0.80, -0.42),
            back: V(-0.10, 0.28, 0.95),
            fore: V(-0.46, -0.78, 0.42),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: posR,
            fingers: V(-0.46, 0.76, -0.45),
            back: V(0.48, 0.48, 0.73),
            fore: V(0.48, -0.76, 0.44),
            hand: HAND_POSES.grip_torch,
            prop: 'flashlight',
          },
        };
      }
      case 'phone_closeup': {
        const lift = ctx.phoneAlreadyUp ? 1 : smooth(clamp01(ctx.u / 0.22));
        return {
          L: {
            show: true,
            at: screenToCam(lerp(-0.50, -0.14, lift), lerp(-0.78, -0.34, lift), lerp(0.36, 0.28, lift)),
            fingers: V(0.52, 0.80, -0.06),
            back: V(0.06, -0.10, -1.0),
            fore: V(-0.44, -0.78, 0.44),
            hand: HAND_POSES.phone,
            prop: 'phone',
          },
          R: { show: false },
        };
      }
      case 'hold_strap':
        return {
          L: {
            show: true,
            at: screenToCam(-0.52, -0.80, 0.35).add(V(0, sway(5, 1.6), 0)),
            fingers: V(0.52, 0.80, -0.08),
            back: V(0.10, -0.18, -0.98),
            fore: V(-0.46, -0.76, 0.46),
            hand: HAND_POSES.phone,
            prop: 'phone',
          },
          R: {
            show: true,
            at: screenToCam(0.44, 0.34, 0.42),
            fingers: V(-0.22, 0.90, -0.34),
            back: V(0.38, 0.04, 0.92),
            fore: V(0.34, -0.82, 0.46),
            hand: HAND_POSES.strap,
            prop: 'strap',
          },
        };
      case 'sprint_run': {
        const pump = Math.sin(ctx.localTime * 11.0);
        return {
          L: {
            show: true,
            at: screenToCam(-0.48, -0.70 + pump * 0.10, 0.38),
            fingers: V(0.34, 0.84, -0.42),
            back: V(-0.55, 0.16, 0.82),
            fore: V(-0.38, -0.82, 0.44),
            hand: HAND_POSES.fist,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.48, -0.70 - pump * 0.10, 0.38),
            fingers: V(-0.34, 0.84, -0.42),
            back: V(0.55, 0.16, 0.82),
            fore: V(0.38, -0.82, 0.44),
            hand: HAND_POSES.fist,
            prop: null,
          },
        };
      }
      case 'reach_hand': {
        const r = smooth(clamp01((ctx.u - 0.08) / 0.60));
        const tremble = Math.sin(ctx.time * 22) * 0.0035;
        return {
          L: { show: false },
          R: {
            show: true,
            at: screenToCam(lerp(0.44, 0.16, r) + tremble, lerp(-0.74, -0.26, r), lerp(0.36, 0.48, r)),
            fingers: V(-0.18, 0.42, -0.89),
            back: V(0.68, 0.56, 0.47),
            fore: V(0.34, -0.52, 0.78),
            hand: HAND_POSES.reach,
            prop: null,
          },
        };
      }
      case 'idle':
        return {
          L: {
            show: true,
            at: screenToCam(-0.52, -0.80, 0.35).add(V(0, sway(5, 1.7), 0)),
            fingers: V(0.52, 0.80, -0.08),
            back: V(0.10, -0.18, -0.98),
            fore: V(-0.46, -0.76, 0.46),
            hand: HAND_POSES.phone,
            prop: 'phone',
          },
          R: {
            show: true,
            at: screenToCam(0.58, -0.84, 0.38).add(V(0, sway(6, 1.5), 0)),
            fingers: V(-0.34, 0.82, -0.46),
            back: V(0.34, 0.36, 0.87),
            fore: V(0.46, -0.78, 0.42),
            hand: HAND_POSES.relaxed,
            prop: null,
          },
        };
      case 'front_stand':
        return {
          L: {
            show: true,
            at: screenToCam(-0.52, -0.80, 0.35).add(V(0, sway(5, 1.7), 0)),
            fingers: V(0.52, 0.80, -0.08),
            back: V(0.10, -0.18, -0.98),
            fore: V(-0.46, -0.76, 0.46),
            hand: HAND_POSES.phone,
            prop: 'phone',
          },
          R: { show: false },
        };
      case 'point_warn': {
        const jab = Math.sin(ctx.localTime * 6.5) * 0.014;
        return {
          L: {
            show: true,
            at: screenToCam(-0.56, -0.76, 0.36).add(V(0, sway(2, 1.8), 0)),
            fingers: V(0.38, 0.80, -0.45),
            back: V(-0.18, 0.30, 0.94),
            fore: V(-0.44, -0.78, 0.44),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.24, -0.40, 0.42 - jab),
            fingers: V(-0.16, 0.24, -0.96),
            back: V(0.62, 0.72, 0.30),
            fore: V(0.36, -0.60, 0.72),
            hand: HAND_POSES.point,
            prop: null,
          },
        };
      }
      case 'shield_face': {
        const rise = smooth(clamp01(ctx.u / 0.28));
        const tremble = Math.sin(ctx.time * 24) * 0.004;
        return {
          L: {
            show: true,
            at: screenToCam(lerp(-0.55, -0.26, rise) + tremble, lerp(-0.78, -0.18, rise), lerp(0.36, 0.31, rise)),
            fingers: V(0.42, 0.86, -0.28),
            back: V(-0.18, -0.16, -0.97),
            fore: V(-0.48, -0.74, 0.46),
            hand: HAND_POSES.shield,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(lerp(0.55, 0.28, rise) - tremble, lerp(-0.78, -0.22, rise), lerp(0.36, 0.32, rise)),
            fingers: V(-0.44, 0.86, -0.26),
            back: V(0.18, -0.16, -0.97),
            fore: V(0.48, -0.74, 0.46),
            hand: HAND_POSES.shield,
            prop: null,
          },
        };
      }
      case 'check_watch': {
        const lift = smooth(clamp01(ctx.u / 0.26));
        return {
          L: {
            show: true,
            at: screenToCam(lerp(-0.52, -0.08, lift), lerp(-0.80, -0.34, lift), lerp(0.36, 0.30, lift)),
            fingers: V(0.88, 0.36, -0.30),
            back: V(-0.12, 0.62, 0.77),
            fore: V(-0.76, -0.50, 0.42),
            hand: HAND_POSES.relaxed,
            prop: null,
          },
          R: { show: false },
        };
      }
      case 'wave_intro': {
        const wave = Math.sin(ctx.localTime * 9.5);
        return {
          L: { show: false },
          R: {
            show: true,
            at: screenToCam(0.30 + wave * 0.08, -0.30 + Math.abs(wave) * 0.03, 0.38),
            fingers: V(-0.12 + wave * 0.36, 0.92, -0.18),
            back: V(0.14, 0.12, -0.98),
            fore: V(0.36, -0.82, 0.44),
            hand: HAND_POSES.open,
            prop: null,
          },
        };
      }
      case 'knock_door': {
        const kWave = Math.max(0, Math.sin(ctx.localTime * 11.5));
        const tap = Math.pow(kWave, 2.2);
        return {
          L: { show: false },
          R: {
            show: true,
            at: screenToCam(0.24, -0.28 + tap * 0.03, 0.38 + tap * 0.08),
            fingers: V(-0.12, 0.82, -0.56),
            back: V(0.26, 0.42, 0.87),
            fore: V(0.34, -0.74, 0.58),
            hand: HAND_POSES.fist,
            prop: null,
          },
        };
      }
      case 'two_hand_phone': {
        const lift = ctx.phoneAlreadyUp ? 1 : smooth(clamp01(ctx.u / 0.22));
        return {
          L: {
            show: true,
            at: screenToCam(lerp(-0.50, -0.14, lift), lerp(-0.78, -0.34, lift), lerp(0.36, 0.28, lift)),
            fingers: V(0.52, 0.80, -0.06),
            back: V(0.06, -0.10, -1.0),
            fore: V(-0.44, -0.78, 0.44),
            hand: HAND_POSES.phone,
            prop: 'phone',
          },
          R: {
            show: true,
            at: screenToCam(lerp(0.54, 0.22, lift), lerp(-0.80, -0.44, lift), lerp(0.36, 0.30, lift)),
            fingers: V(-0.52, 0.78, -0.18),
            back: V(-0.08, -0.12, -0.98),
            fore: V(0.46, -0.76, 0.44),
            hand: HAND_POSES.relaxed,
            prop: null,
          },
        };
      }
      case 'panic_grip': {
        const shakeX = Math.sin(ctx.time * 31) * 0.008;
        const shakeY = Math.cos(ctx.time * 27) * 0.006;
        return {
          L: {
            show: true,
            at: screenToCam(-0.46 + shakeX, -0.54 + shakeY, 0.35),
            fingers: V(0.34, 0.78, -0.52),
            back: V(-0.42, 0.32, 0.85),
            fore: V(-0.44, -0.78, 0.44),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.46 - shakeX, -0.54 - shakeY, 0.35),
            fingers: V(-0.34, 0.78, -0.52),
            back: V(0.42, 0.32, 0.85),
            fore: V(0.44, -0.78, 0.44),
            hand: HAND_POSES.open,
            prop: null,
          },
        };
      }
      case 'swim_stroke': {
        // Continuous underwater/surface swimming breaststroke sweep (wide crisp fisheye separation!)
        const ph = ctx.time * 4.4;
        const sweepL = Math.sin(ph);
        const pullL = Math.cos(ph);
        const sweepR = Math.sin(ph + 0.35);
        const pullR = Math.cos(ph + 0.35);
        return {
          L: {
            show: true,
            at: screenToCam(-0.72 - sweepL * 0.12, -0.56 + pullL * 0.08, 0.44 + pullL * 0.06),
            fingers: V(-0.10 - sweepL * 0.22, 0.34 + pullL * 0.18, -0.92),
            back: V(-0.24, 0.86, 0.46),
            fore: V(-0.56, -0.68, 0.48),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.72 + sweepR * 0.12, -0.56 + pullR * 0.08, 0.44 + pullR * 0.06),
            fingers: V(0.10 + sweepR * 0.22, 0.34 + pullR * 0.18, -0.92),
            back: V(0.24, 0.86, 0.46),
            fore: V(0.56, -0.68, 0.48),
            hand: HAND_POSES.open,
            prop: null,
          },
        };
      }
      case 'climb_ladder': {
        // Alternating vertical rung-by-rung climbing grip (ladder / escape hatch!)
        const ph = ctx.time * 5.2;
        const lY = Math.sin(ph);
        const rY = -lY;
        return {
          L: {
            show: true,
            at: screenToCam(-0.56, -0.24 + lY * 0.22, 0.38 - Math.max(0, lY) * 0.04),
            fingers: V(0.10, 0.72, -0.68),
            back: V(-0.24, 0.52, 0.82),
            fore: V(-0.46, -0.78, 0.42),
            hand: HAND_POSES.fist,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.56, -0.24 + rY * 0.22, 0.38 - Math.max(0, rY) * 0.04),
            fingers: V(-0.10, 0.72, -0.68),
            back: V(0.24, 0.52, 0.82),
            fore: V(0.46, -0.78, 0.42),
            hand: HAND_POSES.fist,
            prop: null,
          },
        };
      }
      case 'push_overhead': {
        // Both hands straining upward against a heavy hatch / door / debris lid (wide clean spacing!)
        const strain = Math.sin(ctx.time * 24) * 0.012;
        const heave = Math.sin(ctx.time * 4.5) * 0.045;
        return {
          L: {
            show: true,
            at: screenToCam(-0.72 + strain, -0.06 + heave, 0.40),
            fingers: V(-0.08, 0.88, -0.46),
            back: V(-0.28, -0.35, 0.89),
            fore: V(-0.54, -0.74, 0.42),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.72 - strain, -0.06 + heave, 0.40),
            fingers: V(0.08, 0.88, -0.46),
            back: V(0.28, -0.35, 0.89),
            fore: V(0.54, -0.74, 0.42),
            hand: HAND_POSES.open,
            prop: null,
          },
        };
      }
      case 'turn_valve': {
        // Both hands gripping & turning a circular wheel/hatch valve in front of camera
        const ang = ctx.localTime * 3.8;
        const rx = 0.28;
        const ry = 0.18;
        return {
          L: {
            show: true,
            at: screenToCam(-0.08 + Math.cos(ang + Math.PI) * rx, -0.24 + Math.sin(ang + Math.PI) * ry, 0.38),
            fingers: V(0.32, 0.62, -0.70),
            back: V(-0.34, 0.46, 0.82),
            fore: V(-0.50, -0.72, 0.46),
            hand: HAND_POSES.fist,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.08 + Math.cos(ang) * rx, -0.24 + Math.sin(ang) * ry, 0.38),
            fingers: V(-0.32, 0.62, -0.70),
            back: V(0.34, 0.46, 0.82),
            fore: V(0.50, -0.72, 0.46),
            hand: HAND_POSES.fist,
            prop: null,
          },
        };
      }
      case 'grab_ledge': {
        // Both hands planted firmly gripping a ledge, car roof, or boat gunwale
        const bob = Math.sin(ctx.time * 3.4) * 0.018;
        return {
          L: {
            show: true,
            at: screenToCam(-0.52, -0.58 + bob, 0.40),
            fingers: V(0.18, 0.16, -0.97),
            back: V(-0.18, 0.94, 0.28),
            fore: V(-0.46, -0.76, 0.48),
            hand: HAND_POSES.fist,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(0.52, -0.58 - bob, 0.40),
            fingers: V(-0.18, 0.16, -0.97),
            back: V(0.18, 0.94, 0.28),
            fore: V(0.46, -0.76, 0.48),
            hand: HAND_POSES.fist,
            prop: null,
          },
        };
      }
      case 'grab_hand': {
        // Urgent right-hand forward/upward reach to grab a companion's hand or rescue ladder
        const reach = smooth(clamp01(ctx.u / 0.30));
        const shake = Math.sin(ctx.time * 18) * 0.008;
        return {
          L: {
            show: true,
            at: screenToCam(-0.58, -0.66, 0.38),
            fingers: V(0.28, 0.54, -0.79),
            back: V(-0.28, 0.72, 0.63),
            fore: V(-0.50, -0.72, 0.46),
            hand: HAND_POSES.open,
            prop: null,
          },
          R: {
            show: true,
            at: screenToCam(lerp(0.48, 0.30, reach) + shake, lerp(-0.56, -0.26, reach), lerp(0.38, 0.48, reach)),
            fingers: V(-0.22, 0.48, -0.84),
            back: V(0.38, 0.64, 0.66),
            fore: V(0.48, -0.72, 0.50),
            hand: HAND_POSES.open,
            prop: null,
          },
        };
      }
      default:
        return { L: { show: false }, R: { show: false } };
    }
  };

  const resolveArm = (p) => {
    if (!p || !p.show) return { show: false };
    const q = p.q || handBasis(p.fingers, p.back);
    return {
      show: true,
      at: p.at.clone(),
      q,
      fore: p.fore.clone().normalize(),
      hand: copyPose(p.hand),
      prop: p.prop || null,
    };
  };

  const HIDE_DROP = V(0, -0.45, 0.12);

  const blendArm = (a, b, k) => {
    if (!a.show && !b.show) return { show: false };
    const swap = !a.show || !b.show || a.prop !== b.prop;
    if (swap) {
      if (k < 0.5) {
        if (!a.show) return { show: false };
        const d = smooth(k * 2);
        return { ...a, at: a.at.clone().add(HIDE_DROP.clone().multiplyScalar(d)) };
      }
      if (!b.show) return { show: false };
      // Subtle eased overshoot settle when raising an arm/prop into view
      const rise = easeOutBack(clamp01((k - 0.5) * 2));
      const d = 1 - rise;
      return { ...b, at: b.at.clone().add(HIDE_DROP.clone().multiplyScalar(d)) };
    }
    const ek = smooth(k);
    return {
      show: true,
      at: a.at.clone().lerp(b.at, ek),
      q: a.q.clone().slerp(b.q, ek),
      fore: a.fore.clone().lerp(b.fore, ek).normalize(),
      hand: lerpPose(a.hand, b.hand, ek),
      prop: b.prop,
    };
  };

  /** Applies subtle deterministic breathing micro-curl, camera-velocity inertia lag, and speech-driven hand punctuation. */
  const animateArmLife = (st, side, { time, camVel, walkPhase, walkAmp, speakEnergy = 0 }) => {
    if (!st.show) return st;
    const breath = Math.sin(time * 2.1 + (side < 0 ? 0.3 : 1.1));
    // Natural vertical breathing float + footstep sway when walking
    const walkX = walkAmp ? Math.sin(walkPhase * 0.5) * 0.011 * walkAmp : 0;
    const walkY = walkAmp ? Math.abs(Math.sin(walkPhase)) * -0.014 * walkAmp : 0;
    // Camera-turn inertia: hands lag slightly opposite yaw/pitch turn velocity
    const lagX = camVel ? clamp(-camVel.yaw * 0.022, -0.042, 0.042) : 0;
    const lagY = camVel ? clamp(-camVel.pitch * 0.018, -0.032, 0.032) : 0;
    const lagRoll = camVel ? clamp(-camVel.yaw * 0.08, -0.16, 0.16) : 0;

    // Expressive conversational hand punctuation whenever Alex speaks in VO/dialogue!
    const sp = clamp01(speakEnergy);
    const spWaveA = Math.sin(time * 7.6 + (side < 0 ? 0.2 : 1.9));
    const spWaveB = Math.cos(time * 4.9 + (side < 0 ? 1.1 : 0.4));
    const spScale = st.prop === 'phone' ? 0.35 : 1.0;
    const spLiftY = sp * (0.015 * spWaveA + 0.008) * spScale;
    const spOutX = sp * (side * 0.012 * spWaveB) * spScale;
    const spTiltZ = sp * (-side * 0.085 * spWaveA) * spScale;
    const spPitchX = sp * (0.075 * spWaveB) * spScale;

    st.at.x += lagX + walkX + spOutX;
    st.at.y += lagY + walkY + breath * 0.0032 + spLiftY;
    if (Math.abs(lagRoll) > 1e-4 || sp > 0.01) {
      const qLag = new THREE.Quaternion().setFromEuler(new THREE.Euler(lagY * 1.4 + spPitchX, lagX * 1.2, lagRoll + spTiltZ));
      st.q.premultiply(qLag);
    }

    // Alive finger micro-flex + expressive open-palm emphasis on speech beats
    if (!st.hand.separated) {
      const micro = breath * 0.038 + sp * spWaveA * 0.095 * spScale;
      for (let i = 0; i < st.hand.f.length; i++) {
        st.hand.f[i][0] += micro * (0.7 + i * 0.14);
        st.hand.f[i][1] += micro * (0.9 + i * 0.12);
      }
    }
    return st;
  };

  const applyArm = (arm, st) => {
    arm.group.visible = st.show;
    if (!st.show) return;
    arm.hand.root.position.copy(st.at);
    arm.hand.root.quaternion.copy(st.q);
    arm.hand.setPose(st.hand);

    const back = V(0, 0, 1).applyQuaternion(st.q);
    const W = st.at;
    const f = st.fore;
    const wristStart = W.clone().sub(f.clone().multiplyScalar(0.004));
    const cuffA = W.clone().add(f.clone().multiplyScalar(0.056));
    const cuffB = W.clone().add(f.clone().multiplyScalar(0.104));
    const elbow = W.clone().add(f.clone().multiplyScalar(0.68));

    placeSegment(arm.forearmSkin, wristStart, cuffB, back);
    placeSegment(arm.cuff, cuffA, cuffB, back);
    placeSegment(arm.sleeve, cuffB.clone().sub(f.clone().multiplyScalar(0.010)), elbow, back);

    if (arm.watch) {
      const wp = W.clone().add(f.clone().multiplyScalar(0.036));
      arm.watch.position.copy(wp);
      const y = f.clone().negate();
      const z = back.clone().sub(y.clone().multiplyScalar(back.dot(y)));
      if (z.lengthSq() < 1e-5) z.set(0, 0, 1);
      z.normalize();
      const x = new THREE.Vector3().crossVectors(y, z).normalize();
      arm.watch.quaternion.setFromRotationMatrix(_m.makeBasis(x, y, z));
    }
  };

  let attached = false;
  const attach = (camera, scene) => {
    if (attached) return;
    attached = true;
    camera.add(rig);
    rig.add(beam);
    scene.add(pool);
    camera.add(spot, spot.target);
  };

  const update = (p) => {
    view.fov = p.fov ?? view.fov;
    view.fisheye = p.fisheye ?? view.fisheye;
    view.zoom = p.zoom ?? view.zoom;
    view.aspect = p.aspect ?? view.aspect;
    const cam = p.camera;

    const ctx = {
      u: p.u ?? 0,
      localTime: p.localTime ?? 0,
      time: p.time ?? 0,
      phoneAlreadyUp: p.phoneAlreadyUp,
    };

    const cur = poseFor(p.mode, ctx);
    let stL = resolveArm(cur.L);
    let stR = resolveArm(cur.R);

    if (p.prevMode && p.prevMode !== p.mode && p.blend != null && p.blend < 1) {
      const prev = poseFor(p.prevMode, { ...ctx, u: 1, phoneAlreadyUp: true });
      const k = clamp01(p.blend);
      stL = blendArm(resolveArm(prev.L), stL, k);
      stR = blendArm(resolveArm(prev.R), stR, k);
    }

    const life = {
      time: ctx.time,
      camVel: p.camVel || null,
      walkPhase: p.walkPhase ?? 0,
      walkAmp: p.walkAmp ?? 0,
      speakEnergy: p.speakEnergy ?? 0,
    };
    stL = animateArmLife(stL, -1, life);
    stR = animateArmLife(stR, 1, life);

    applyArm(L, stL);
    applyArm(R, stR);

    phone.group.visible = stL.show && stL.prop === 'phone';
    phone.screenMat.map = p.phoneAlert ? phoneTextures.alert : phoneTextures.blank;
    torch.group.visible = stR.show && stR.prop === 'flashlight';
    strap.visible = stR.show && stR.prop === 'strap';

    // Aim flashlight directly toward the centre trail & subject's feet in camera space
    if (torch.group.visible) {
      const aimCamDir = V(-0.21, -0.17, -0.962).normalize();
      const invQ = R.hand.root.quaternion.clone().invert();
      const aimLocal = aimCamDir.clone().applyQuaternion(invQ).normalize();
      torch.group.quaternion.setFromUnitVectors(V(0, 1, 0), aimLocal);
    }

    // Keep overhead metro strap hanging straight vertically upward (+Y camera space)
    if (strap.visible) {
      const invQ = R.hand.root.quaternion.clone().invert();
      const upLocal = V(0, 1, 0).applyQuaternion(invQ).normalize();
      const fwdLocal = V(0, 0, 1).applyQuaternion(invQ);
      const zLocal = fwdLocal.sub(upLocal.clone().multiplyScalar(fwdLocal.dot(upLocal))).normalize();
      const xLocal = new THREE.Vector3().crossVectors(upLocal, zLocal).normalize();
      strap.quaternion.setFromRotationMatrix(_m.makeBasis(xLocal, upLocal, zLocal));
    }

    // Volumetric beam + ground pool originate strictly from the flashlight lens along its barrel axis
    const lit = torch.group.visible && (p.flicker ?? 1) > 0.3;
    beam.visible = lit;
    pool.visible = lit;
    spot.intensity = lit ? (p.flashlightIntensity ?? 6.5) * (p.flicker ?? 1) : 0;

    if (lit && cam) {
      cam.updateMatrixWorld(true);
      rig.updateMatrixWorld(true);
      const tipW = torch.tip.getWorldPosition(new THREE.Vector3());
      const headDirW = V(0, 1, 0).transformDirection(torch.group.matrixWorld).normalize();
      const gy = p.groundY ?? 0;

      let hit;
      if (headDirW.y < -0.04) {
        const s = (gy + 0.015 - tipW.y) / headDirW.y;
        hit = tipW.clone().add(headDirW.clone().multiplyScalar(Math.min(Math.max(s, 0.8), 5.8)));
      } else {
        hit = tipW.clone().add(headDirW.clone().multiplyScalar(3.6));
        hit.y = gy + 0.015;
      }

      const dist = Math.max(0.6, tipW.distanceTo(hit));
      const tipC = cam.worldToLocal(tipW.clone());
      const hitC = cam.worldToLocal(hit.clone());
      const dirC = hitC.clone().sub(tipC).normalize();

      beam.position.copy(tipC);
      beam.quaternion.setFromUnitVectors(V(0, -1, 0), dirC);
      const spread = dist * 0.25;
      beam.scale.set(spread, dist * 0.98, spread);

      pool.position.set(hit.x, gy + 0.016, hit.z);
      const horiz = V(headDirW.x, 0, headDirW.z);
      const yaw = Math.atan2(horiz.x, horiz.z);
      pool.rotation.set(-Math.PI / 2, 0, yaw);
      const grazing = Math.max(0.32, Math.abs(headDirW.y));
      pool.scale.set(spread * 2.1, (spread * 2.1) / grazing, 1);

      spot.position.copy(tipC);
      spot.target.position.copy(hitC);
    }
  };

  return {
    rig,
    attach,
    update,
    left: L,
    right: R,
    phone,
    torch,
    beam,
    pool,
    spot,
    screenToCam,
    setPhoneAlert(isAlert) {
      phone.screenMat.map = isAlert ? phoneTextures.alert : phoneTextures.blank;
    },
  };
}
