import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp01, lerp } from '../utils/math.js';
import { outlinedMesh, toonMat, makeCanvasTexture } from '../utils/toon-materials.js';
import {
  getRibbedCuffTexture,
  getWatchDialTexture,
  makeRoundedRectShape,
  makeRoundedPlaneGeometry,
} from './pov-horror-kit.js';

/**
 * LIGNE CLAIRE FIRST-PERSON POV ARM & PROP RIG (v2.1 — Anatomically Verified)
 *
 * Local hand coordinate frame:
 *  - Origin (0,0,0) = wrist centre
 *  - +Y = wrist -> fingertips
 *  - +Z = back of hand (dorsal), -Z = palm (palmar)
 *  - Right hand (side = +1): thumb at -X, pinky at +X
 *  - Left hand  (side = -1): thumb at +X, pinky at -X (exact mirror)
 *
 * Key guarantees:
 *  - Open-ended forearm cylinder tucked cleanly inside wrist capsule -> zero crease seam across wrist
 *  - Unified skin inkGroup in spread poses ('open', 'reach'); per-finger ink separation on curled
 *    phalanges in gripping poses ('grip_torch', 'fist', 'strap', 'phone')
 *  - Flashlight aimed directly at the foreground path/subject in camera space; volumetric beam +
 *    ground pool originate strictly at the glowing lens along the barrel axis
 *  - Phone sits cleanly upright in left palm with thumb hugging left bezel & fingertips on mid-right bezel
 *  - Metro strap ring hangs vertically straight up (+Y camera space) through the gripping right fingers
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
  const body = toonMat(0x3f4458, { steps: 2 });
  const dark = toonMat(0x2a2e3c, { steps: 2 });
  const addCyl = (rT, rB, h, mat, id, y) => {
    const m = outlinedMesh(new THREE.CylinderGeometry(rT, rB, h, 20), mat, { outline: 0, inkGroup: id });
    m.position.y = y;
    g.add(m);
    return m;
  };
  addCyl(0.0205, 0.0190, 0.175, body, 'pov_torch_barrel', 0.005);
  addCyl(0.0215, 0.0215, 0.016, dark, 'pov_torch_tail', -0.088);
  addCyl(0.0325, 0.0215, 0.042, body, 'pov_torch_neck', 0.112);
  addCyl(0.0375, 0.0345, 0.036, dark, 'pov_torch_head', 0.148);

  const lens = new THREE.Mesh(
    new THREE.CircleGeometry(0.032, 22),
    new THREE.MeshBasicMaterial({ color: 0xfff5b8 })
  );
  lens.rotation.x = -Math.PI / 2;
  lens.position.y = 0.1665;
  lens.userData.inkGroup = 'pov_torch_lens';
  g.add(lens);

  const tip = new THREE.Object3D();
  tip.position.y = 0.168;
  g.add(tip);
  return { group: g, tip };
}

function createPhone(screenTex) {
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
  g.add(outlinedMesh(chassis, toonMat(0x262a36, { steps: 2 }), { outline: 0, inkGroup: 'pov_phone_body' }));

  const screenMat = new THREE.MeshBasicMaterial({ map: screenTex });
  const screen = new THREE.Mesh(makeRoundedPlaneGeometry(W - 0.007, H - 0.007, R - 0.003), screenMat);
  screen.rotation.y = Math.PI; // face -Z
  screen.position.z = -0.0058;
  screen.userData.inkGroup = 'pov_phone_screen';
  g.add(screen);
  return { group: g, screenMat };
}

function createWatch() {
  // Local frame: wrist axis along Y; sky-blue dial angled toward outer-left/camera.
  const g = new THREE.Group();
  const strap = outlinedMesh(
    new THREE.CylinderGeometry(0.030, 0.031, 0.020, 20),
    toonMat(0x232634, { steps: 2 }),
    { outline: 0, inkGroup: 'pov_watch_strap' }
  );
  strap.scale.z = 0.80;
  g.add(strap);

  const bezelHolder = new THREE.Group();
  bezelHolder.rotation.y = -0.52;
  g.add(bezelHolder);

  const bezel = outlinedMesh(
    new THREE.CylinderGeometry(0.019, 0.019, 0.009, 22),
    toonMat(0x475066, { steps: 2 }),
    { outline: 0, inkGroup: 'pov_watch_bezel' }
  );
  bezel.rotation.x = Math.PI / 2;
  bezel.position.z = 0.025;
  bezelHolder.add(bezel);

  const dial = new THREE.Mesh(
    new THREE.CircleGeometry(0.016, 22),
    new THREE.MeshBasicMaterial({ map: getWatchDialTexture() })
  );
  dial.position.z = 0.030;
  dial.userData.inkGroup = 'pov_watch_dial';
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

function createArm(side, { skinMat, sleeveMat, cuffMat, id, watch = false }) {
  const group = new THREE.Group();
  const hand = createArticulatedHand(skinMat, side, `${id}_hand`);
  group.add(hand.root);

  const unitCyl = (rTop, rBot, mat, ink, openEnded = false) =>
    outlinedMesh(new THREE.CylinderGeometry(rTop, rBot, 1, 20, 1, openEnded), mat, { outline: 0, inkGroup: ink });

  const sleeve = unitCyl(0.049, 0.068, sleeveMat, `${id}_sleeve`, false);
  const cuff = unitCyl(0.042, 0.045, cuffMat, `${id}_cuff`, false);
  // Open-ended forearm cylinder tucked inside wrist capsule -> zero sharp cap crease across wrist!
  const forearmSkin = unitCyl(0.0255, 0.0290, skinMat, hand.skinInkId, true);
  forearmSkin.scale.z = 0.75;
  group.add(sleeve, cuff, forearmSkin);

  const watchMesh = watch ? createWatch() : null;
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

export function createLigneClairePOVRig(phoneTextures, {
  sleeveColor = 0x3b4054,
  cuffColor = null,
  skinColor = 0xf7c598,
  watch = true,
} = {}) {
  const rig = new THREE.Group();
  const skinMat = toonMat(skinColor, { steps: 1 });
  const sleeveMat = toonMat(sleeveColor, { steps: 2 });
  const cuffMat = toonMat(0xffffff, { map: getRibbedCuffTexture(cuffColor ?? sleeveColor), steps: 2 });

  const L = createArm(-1, { skinMat, sleeveMat, cuffMat, id: 'pov_l', watch });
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
  const phone = createPhone(phoneTextures.blank);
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
      const d = 1 - smooth((k - 0.5) * 2);
      return { ...b, at: b.at.clone().add(HIDE_DROP.clone().multiplyScalar(d)) };
    }
    return {
      show: true,
      at: a.at.clone().lerp(b.at, k),
      q: a.q.clone().slerp(b.q, k),
      fore: a.fore.clone().lerp(b.fore, k).normalize(),
      hand: lerpPose(a.hand, b.hand, k),
      prop: b.prop,
    };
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
