import * as THREE from 'three';
import { outlinedMesh } from '../utils/toon-materials.js';

/**
 * STUDIO LIGNE CLAIRE STYLIZED 3D HAND RIG (5 Poses: relaxed, open, point, fist, thumbs_up)
 *
 * Matches the clean rounded-comic character turnaround rig:
 *  - Plump rounded palm + distinct clean thumb & fingers
 *  - Unified `inkGroup` silhouette per hand so the screen-space ink pass draws
 *    one crisp, unbroken black cartoon outline with zero messy joint rings
 */

const HAND_INK = 0x16151d;

function mkPart(geo, mat, inkGroup, outline = 0.006) {
  return outlinedMesh(geo, mat, { outline, outlineColor: HAND_INK, inkGroup });
}

function buildRelaxedHand(skinMat, side, inkGroup) {
  const g = new THREE.Group();
  // Soft rounded palm (slightly wider than thick, cute graphic-novel silhouette)
  const palm = mkPart(new THREE.SphereGeometry(0.045, 16, 12), skinMat, inkGroup, 0.006);
  palm.scale.set(0.96, 1.04, 0.64);
  palm.position.set(0, -0.014, 0);
  g.add(palm);

  // 4 clean gently-curved fingers tucked naturally together
  const xs = [-0.022, -0.007, 0.008, 0.022];
  const lens = [0.028, 0.034, 0.032, 0.024];
  for (let i = 0; i < 4; i++) {
    const f = mkPart(new THREE.CapsuleGeometry(0.0102, lens[i], 5, 10), skinMat, inkGroup, 0.005);
    f.position.set(xs[i], -0.044 - lens[i] * 0.22, 0.006);
    f.rotation.set(0.22, 0, xs[i] * 1.4);
    g.add(f);
  }

  // Distinct clean inner thumb
  const thumb = mkPart(new THREE.CapsuleGeometry(0.0115, 0.024, 5, 10), skinMat, inkGroup, 0.005);
  thumb.position.set(-side * 0.038, -0.022, 0.015);
  thumb.rotation.set(0.18, 0, side * 0.52);
  g.add(thumb);
  return g;
}

function buildOpenHand(skinMat, side, inkGroup) {
  const g = new THREE.Group();
  const palm = mkPart(new THREE.SphereGeometry(0.046, 16, 12), skinMat, inkGroup, 0.006);
  palm.scale.set(1.04, 1.02, 0.56);
  palm.position.set(0, -0.012, 0);
  g.add(palm);

  // Splayed friendly 5-finger open wave/talk hand
  const specs = [
    { x: -0.030, y: -0.046, len: 0.032, r: 0.0098, rz: -0.34 },
    { x: -0.011, y: -0.052, len: 0.039, r: 0.0104, rz: -0.11 },
    { x:  0.010, y: -0.051, len: 0.037, r: 0.0102, rz:  0.10 },
    { x:  0.028, y: -0.043, len: 0.029, r: 0.0094, rz:  0.34 },
  ];
  for (const s of specs) {
    const f = mkPart(new THREE.CapsuleGeometry(s.r, s.len, 5, 10), skinMat, inkGroup, 0.005);
    f.position.set(s.x, s.y, 0.002);
    f.rotation.set(0.06, 0, s.rz);
    g.add(f);
  }

  const thumb = mkPart(new THREE.CapsuleGeometry(0.0118, 0.030, 5, 10), skinMat, inkGroup, 0.005);
  thumb.position.set(-side * 0.046, -0.018, 0.010);
  thumb.rotation.set(0.08, 0, side * 0.92);
  g.add(thumb);
  return g;
}

function buildPointHand(skinMat, side, inkGroup) {
  const g = new THREE.Group();
  const palm = mkPart(new THREE.SphereGeometry(0.044, 16, 12), skinMat, inkGroup, 0.006);
  palm.scale.set(0.96, 0.98, 0.72);
  palm.position.set(0, -0.014, 0);
  g.add(palm);

  // Extended index finger pointing along -Y (arm extension axis)
  const ix = -side * 0.018;
  const index = mkPart(new THREE.CapsuleGeometry(0.0108, 0.052, 6, 10), skinMat, inkGroup, 0.005);
  index.position.set(ix, -0.064, 0.004);
  g.add(index);

  // Curled middle, ring, pinky knuckles
  const curlXs = side > 0 ? [0.004, 0.019, 0.032] : [-0.004, -0.019, -0.032];
  for (const cx of curlXs) {
    const k = mkPart(new THREE.SphereGeometry(0.0145, 10, 8), skinMat, inkGroup, 0.004);
    k.scale.set(0.88, 1.05, 1.12);
    k.position.set(cx, -0.040, 0.016);
    g.add(k);
  }

  // Thumb tucked neatly across curled fingers
  const thumb = mkPart(new THREE.CapsuleGeometry(0.0115, 0.026, 5, 10), skinMat, inkGroup, 0.005);
  thumb.position.set(-side * 0.020, -0.032, 0.028);
  thumb.rotation.set(0.35, 0, -side * 0.95);
  g.add(thumb);
  return g;
}

function buildFistHand(skinMat, side, inkGroup) {
  const g = new THREE.Group();
  const palm = mkPart(new THREE.SphereGeometry(0.048, 16, 12), skinMat, inkGroup, 0.006);
  palm.scale.set(1.02, 0.96, 0.86);
  palm.position.set(0, -0.018, 0.004);
  g.add(palm);

  // Subtle curled knuckle ridge
  const xs = [-0.022, -0.007, 0.008, 0.022];
  for (const x of xs) {
    const k = mkPart(new THREE.SphereGeometry(0.0138, 10, 8), skinMat, inkGroup, 0.004);
    k.position.set(x, -0.036, 0.022);
    g.add(k);
  }

  // Wrapped thumb across front of fist
  const thumb = mkPart(new THREE.CapsuleGeometry(0.012, 0.030, 5, 10), skinMat, inkGroup, 0.005);
  thumb.position.set(-side * 0.014, -0.028, 0.034);
  thumb.rotation.set(0.2, 0, -side * 1.25);
  g.add(thumb);
  return g;
}

function buildThumbsUpHand(skinMat, side, inkGroup) {
  const g = new THREE.Group();
  const palm = mkPart(new THREE.SphereGeometry(0.046, 16, 12), skinMat, inkGroup, 0.006);
  palm.scale.set(0.98, 0.96, 0.84);
  palm.position.set(0, -0.018, 0.004);
  g.add(palm);

  // Curled fingers
  const xs = [-0.020, -0.006, 0.008, 0.020];
  for (const x of xs) {
    const k = mkPart(new THREE.SphereGeometry(0.0132, 10, 8), skinMat, inkGroup, 0.004);
    k.position.set(x, -0.036, 0.022);
    g.add(k);
  }

  // Prominent upright thumb sticking cleanly out to the inner-upward side
  const thumb = mkPart(new THREE.CapsuleGeometry(0.0128, 0.044, 6, 10), skinMat, inkGroup, 0.005);
  thumb.position.set(-side * 0.042, 0.008, 0.006);
  thumb.rotation.set(0, 0, side * 0.65);
  g.add(thumb);
  return g;
}

/**
 * Creates a 5-pose stylized hand container for one arm (`side = -1` left, `+1` right).
 */
export function createStudioHandRig(skinMat, side = 1, idPrefix = 'hand') {
  const group = new THREE.Group();
  const ink = `${idPrefix}_hand`;

  const poses = {
    relaxed: buildRelaxedHand(skinMat, side, ink),
    open: buildOpenHand(skinMat, side, ink),
    point: buildPointHand(skinMat, side, ink),
    fist: buildFistHand(skinMat, side, ink),
    thumbs_up: buildThumbsUpHand(skinMat, side, ink),
  };

  for (const [k, mesh] of Object.entries(poses)) {
    mesh.visible = k === 'relaxed';
    group.add(mesh);
  }

  let current = 'relaxed';
  function setPose(poseName = 'relaxed') {
    const target = poses[poseName] ? poseName : 'relaxed';
    if (target === current) return;
    poses[current].visible = false;
    poses[target].visible = true;
    current = target;
  }

  return { group, poses, setPose };
}
