import * as THREE from 'three';
import { makeCanvasTexture, outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { clamp01, lerp } from '../utils/math.js';
import { hash11, seedFromString } from '../core/noise.js';

/**
 * POV3D CEL-SHADED DISASTER, WATER, UNDERWATER & CONTINUOUS-ACTION FX KIT
 *
 * Reusable Ligne Claire studio FX inspired by continuous 1-take POV survival animation:
 *  - `createTsunamiWave`: Giant 2-tone curved tsunami wave wall with white curling foam crest
 *  - `createRisingWater`: Translucent cel-shaded rising floodwater surface with animated ripples
 *  - `createWaterLeakJets`: Pressurized curved cel-shaded water spray ribbons from wall/hatch cracks
 *  - `createSnellsWindowDome`: Underwater Snell's window bright surface portal + animated caustic spots + rising bubbles
 *  - `createBubbleColumn`: Rising cel-shaded air bubbles
 *  - `createFloatingDebris`: Deterministically bobbing props (life rings, cooler boxes, beach umbrellas)
 *
 * Strict compliance: 100% deterministic, zero PBR materials, `noInk: true` on all transparent FX.
 */

const FX_INK = 0x16151d;

let _causticTex = null;
function getSnellsWindowTexture() {
  if (_causticTex) return _causticTex;
  _causticTex = makeCanvasTexture(512, 512, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    const cx = W * 0.5;
    const cy = H * 0.5;
    // Soft deep-teal outer ring fading into luminous Snell's window center
    const grad = ctx.createRadialGradient(cx, cy, W * 0.04, cx, cy, W * 0.48);
    grad.addColorStop(0.0, 'rgba(186, 238, 240, 0.85)');
    grad.addColorStop(0.55, 'rgba(116, 198, 204, 0.58)');
    grad.addColorStop(0.84, 'rgba(42, 118, 128, 0.24)');
    grad.addColorStop(1.0, 'rgba(20, 74, 86, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Crisp cel-shaded stylized surface light blobs (signature Ligne Claire underwater look!)
    const spots = [
      [0.44, 0.36, 46, 32, 0.2],
      [0.62, 0.44, 34, 24, -0.4],
      [0.36, 0.56, 38, 26, 0.5],
      [0.54, 0.62, 42, 28, -0.15],
      [0.48, 0.24, 28, 18, 0.3],
      [0.68, 0.58, 24, 16, -0.6],
      [0.28, 0.42, 26, 17, 0.4],
      [0.52, 0.48, 54, 38, 0.1],
    ];
    ctx.fillStyle = 'rgba(224, 250, 252, 0.52)';
    for (const [ux, uy, rx, ry, rot] of spots) {
      ctx.beginPath();
      ctx.ellipse(ux * W, uy * H, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  return _causticTex;
}

let _waterSurfaceTex = null;
function getWaterSurfaceTexture() {
  if (_waterSurfaceTex) return _waterSurfaceTex;
  _waterSurfaceTex = makeCanvasTexture(512, 512, (ctx, W, H) => {
    ctx.fillStyle = '#3d8b8c';
    ctx.fillRect(0, 0, W, H);
    // Crisp flat comic water color bands
    ctx.fillStyle = '#53a8a6';
    for (let i = 0; i < 6; i++) {
      const y = i * (H / 6) + 12;
      ctx.beginPath();
      ctx.ellipse(W * ((i * 0.37) % 1), y, 130, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(224, 248, 246, 0.65)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 8; i++) {
      const y = (i + 0.5) * (H / 8);
      const x = ((i * 157) % 340) + 40;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 48, y - 8, x + 96, y);
      ctx.stroke();
    }
  }, { repeatX: 6, repeatY: 6 });
  return _waterSurfaceTex;
}

/**
 * Giant curved cel-shaded Ligne Claire tsunami wave wall with foaming curling crest.
 */
export function createTsunamiWave({
  width = 110,
  height = 24,
  depth = 16,
  deepColor = 0x164e63,
  midColor = 0x2b7a85,
  crestColor = 0x99d6d8,
  foamColor = 0xeaf8f8,
  id = 'tsunami_wave',
} = {}) {
  const group = new THREE.Group();

  // Curved C-profile wave wall extruded along width
  const segsX = 32;
  const segsY = 16;
  const geo = new THREE.PlaneGeometry(width, height, segsX, segsY);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i); // -height/2 .. +height/2
    const u = clamp01((y + height * 0.5) / height); // 0 bottom -> 1 crest
    // Dramatic concave curl forward at top + gentle organic wave undulation along X
    const waveArch = Math.sin((x / width) * Math.PI * 3.0) * 1.15 * u;
    const curlZ = Math.pow(u, 2.2) * depth * 0.85 - Math.sin(u * Math.PI) * depth * 0.38;
    const yOut = (u * height) + waveArch - Math.max(0, u - 0.85) * 3.8;
    pos.setXYZ(i, x, yOut, curlZ);
  }
  geo.computeVertexNormals();

  // Banded cel-shaded wave texture (deep body -> teal mid -> mint top -> jagged foam crest!)
  const tex = makeCanvasTexture(512, 512, (ctx, W, H) => {
    const cDeep = `#${new THREE.Color(deepColor).getHexString()}`;
    const cMid = `#${new THREE.Color(midColor).getHexString()}`;
    const cCrest = `#${new THREE.Color(crestColor).getHexString()}`;
    const cFoam = `#${new THREE.Color(foamColor).getHexString()}`;

    ctx.fillStyle = cDeep;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = cMid;
    ctx.fillRect(0, 0, W, H * 0.52);

    ctx.fillStyle = cCrest;
    ctx.fillRect(0, 0, W, H * 0.24);

    // Jagged cartoon white foam crest along top edge
    ctx.fillStyle = cFoam;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H * 0.11);
    for (let x = W; x >= 0; x -= 24) {
      const dip = H * (0.08 + 0.065 * Math.abs(Math.sin(x * 0.045)));
      ctx.lineTo(x, dip);
    }
    ctx.closePath();
    ctx.fill();

    // Crisp comic ink divider lines between wave bands
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4;
    for (const fy of [0.14, 0.24, 0.52]) {
      ctx.beginPath();
      ctx.moveTo(0, H * fy);
      for (let x = 0; x <= W; x += 32) {
        ctx.lineTo(x, H * fy + Math.sin(x * 0.03 + fy * 20) * 6);
      }
      ctx.stroke();
    }
  }, { repeatX: 3, repeatY: 1 });

  const waveMesh = outlinedMesh(
    geo,
    toonMat(0xffffff, { map: tex, steps: 1, side: THREE.DoubleSide }),
    { outline: 0, inkGroup: id }
  );
  group.add(waveMesh);

  // Sculpted white foam roller tubes along top lip for bold silhouette
  const foamMat = toonMat(foamColor, { steps: 1 });
  for (let i = 0; i < 12; i++) {
    const fx = lerp(-width * 0.44, width * 0.44, i / 11);
    const puff = outlinedMesh(
      new THREE.SphereGeometry(1.75 + hash11(i * 3.1) * 1.1, 12, 10),
      foamMat,
      { outline: 0, inkGroup: `${id}_foam` }
    );
    puff.scale.set(2.4, 0.72, 1.1);
    puff.position.set(fx, height * 0.94 + Math.sin(i * 1.4) * 0.7, depth * 0.78);
    group.add(puff);
  }

  function update(t) {
    tex.offset.x = (t * 0.06) % 1;
    group.position.y = Math.sin(t * 2.2) * 0.18;
  }

  return { group, update };
}

/**
 * Translucent rising floodwater plane (ideal for flooding rooms, storm vaults, and flooded city streets).
 */
export function createRisingWater({
  width = 40,
  depth = 40,
  color = 0x3b8e8f,
  opacity = 0.84,
  foamEdge = true,
} = {}) {
  const group = new THREE.Group();
  const tex = getWaterSurfaceTexture().clone();
  tex.needsUpdate = true;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(Math.max(2, width / 6), Math.max(2, depth / 6));

  const mat = new THREE.MeshBasicMaterial({
    color,
    map: tex,
    transparent: true,
    opacity,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, 16, 16), mat);
  plane.rotation.x = -Math.PI * 0.5;
  plane.userData.noInk = true;
  plane.userData.noCollider = true;
  plane.renderOrder = 3;
  group.add(plane);

  if (foamEdge) {
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xdff7f7,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const rim = new THREE.Mesh(new THREE.RingGeometry(Math.min(width, depth) * 0.45, Math.min(width, depth) * 0.49, 24), rimMat);
    rim.rotation.x = -Math.PI * 0.5;
    rim.position.y = 0.01;
    rim.userData.noInk = true;
    rim.userData.noCollider = true;
    group.add(rim);
  }

  function update(t, levelY = null) {
    tex.offset.x = (t * 0.12) % 1;
    tex.offset.y = (t * 0.08) % 1;
    if (levelY != null) group.position.y = levelY + Math.sin(t * 3.4) * 0.025;
  }

  return { group, plane, update };
}

/**
 * Pressurized curved cel-shaded water leak jets (for leaking storm vaults, pipes, and hull breaches!).
 */
export function createWaterLeakJets({
  jets = [
    { from: [-0.9, 2.3, -0.8], to: [-0.5, 0.0, -0.3], radius: 0.042 },
    { from: [ 0.8, 2.3, -0.7], to: [ 0.4, 0.0, -0.2], radius: 0.038 },
    { from: [-0.2, 2.4, -1.1], to: [-0.1, 0.0, -0.5], radius: 0.048 },
    { from: [ 0.5, 2.35, -1.0], to: [ 0.65, 0.0, -0.35], radius: 0.036 },
  ],
  color = 0xbef0f7,
  id = 'water_leaks',
} = {}) {
  const group = new THREE.Group();
  const jetMat = toonMat(color, { steps: 1 });
  const meshes = [];

  jets.forEach((j, idx) => {
    const p0 = new THREE.Vector3(...j.from);
    const p2 = new THREE.Vector3(...j.to);
    const mid = p0.clone().lerp(p2, 0.45);
    mid.y += 0.22;
    mid.x += (p2.x - p0.x) * 0.25;
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p2);
    const geo = new THREE.TubeGeometry(curve, 14, j.radius ?? 0.04, 8, false);
    const m = outlinedMesh(geo, jetMat, { outline: 0.008, outlineColor: FX_INK, inkGroup: `${id}_${idx}` });
    m.userData.noCollider = true;
    group.add(m);
    meshes.push({ mesh: m, seed: seedFromString(`${id}_${idx}`) });
  });

  function update(t, intensity = 1) {
    const k = clamp01(intensity);
    group.visible = k > 0.02;
    if (!group.visible) return;
    for (const item of meshes) {
      const pulse = 0.84 + 0.30 * Math.sin(t * 22 + item.seed);
      const sx = k * pulse;
      item.mesh.scale.set(sx, 1, sx);
    }
  }

  return { group, update };
}

/**
 * Camera-tracking Underwater Snell's Window + Caustic Overhead Portal + Rising Air Bubbles.
 * Gives instant, unmistakable "underwater survival" readability in Ligne Claire style!
 */
export function createSnellsWindowDome({
  radius = 7.5,
  bubbleCount = 26,
  seed = 19,
} = {}) {
  const group = new THREE.Group();
  group.visible = false;

  // Bright overhead circular Snell's window surface opening
  const portalMat = new THREE.MeshBasicMaterial({
    map: getSnellsWindowTexture(),
    transparent: true,
    opacity: 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
    fog: false,
  });
  const portal = new THREE.Mesh(new THREE.CircleGeometry(radius, 32), portalMat);
  portal.rotation.x = Math.PI * 0.5;
  portal.position.y = 5.4;
  portal.userData.noInk = true;
  portal.userData.noCollider = true;
  portal.renderOrder = 4;
  group.add(portal);

  // Subtle cel-shaded rising bubbles drifting around camera
  const bubMat = new THREE.MeshBasicMaterial({
    color: 0xdff9fc,
    transparent: true,
    opacity: 0.58,
    depthWrite: false,
    fog: false,
  });
  const bubbles = [];
  for (let i = 0; i < bubbleCount; i++) {
    const r = 0.035 + hash11(i * 3.7 + seed) * 0.065;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), bubMat);
    const angle = hash11(i * 7.1 + seed) * Math.PI * 2;
    const dist = 0.9 + hash11(i * 11.3 + seed) * 3.6;
    b.userData.noInk = true;
    b.userData.noCollider = true;
    b.userData.baseX = Math.cos(angle) * dist;
    b.userData.baseZ = Math.sin(angle) * dist;
    b.userData.speed = 0.85 + hash11(i * 5.9 + seed) * 1.1;
    b.userData.phase = hash11(i * 13.7 + seed) * 6.0;
    group.add(b);
    bubbles.push(b);
  }

  function update(t, camPos, amount = 0) {
    const k = clamp01(amount);
    group.visible = k > 0.02;
    if (!group.visible) return;
    group.position.set(camPos.x, camPos.y, camPos.z);
    portalMat.opacity = 0.82 * k;
    portal.rotation.z = t * 0.14;
    const sc = 0.94 + Math.sin(t * 1.6) * 0.06;
    portal.scale.set(sc, sc, 1);
    bubMat.opacity = 0.58 * k;
    for (const b of bubbles) {
      const cycle = ((t * b.userData.speed + b.userData.phase) % 5.4) - 2.0;
      const sway = Math.sin(t * 3.2 + b.userData.phase) * 0.12;
      b.position.set(b.userData.baseX + sway, cycle, b.userData.baseZ + sway * 0.7);
    }
  }

  return { group, update };
}

/**
 * Floating cel-shaded debris prop builder (life ring, cooler box, beach umbrella) with deterministic buoyancy bob.
 */
export function createFloatingDebris({
  kind = 'life_ring',
  color = 0xf97316,
  accent = 0xf8fafc,
  id = 'debris',
} = {}) {
  const group = new THREE.Group();
  const mainMat = toonMat(color, { steps: 2 });
  const accMat = toonMat(accent, { steps: 1 });

  if (kind === 'life_ring') {
    const ring = outlinedMesh(new THREE.TorusGeometry(0.32, 0.088, 12, 22), mainMat, { outline: 0.012, outlineColor: FX_INK, inkGroup: id });
    ring.rotation.x = Math.PI * 0.5;
    group.add(ring);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const band = outlinedMesh(new THREE.BoxGeometry(0.11, 0.19, 0.19), accMat, { outline: 0.006, outlineColor: FX_INK, inkGroup: `${id}_b${i}` });
      band.position.set(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
      band.rotation.y = -a;
      group.add(band);
    }
  } else if (kind === 'cooler') {
    const body = outlinedMesh(new THREE.BoxGeometry(0.56, 0.36, 0.34), mainMat, { outline: 0.012, outlineColor: FX_INK, inkGroup: id });
    group.add(body);
    const lid = outlinedMesh(new THREE.BoxGeometry(0.60, 0.09, 0.38), accMat, { outline: 0.008, outlineColor: FX_INK, inkGroup: `${id}_lid` });
    lid.position.y = 0.21;
    group.add(lid);
  } else {
    // Beach umbrella floating tilted
    const pole = outlinedMesh(new THREE.CylinderGeometry(0.022, 0.022, 1.8, 10), accMat, { outline: 0.006, outlineColor: FX_INK, inkGroup: `${id}_pole` });
    group.add(pole);
    const canopy = outlinedMesh(new THREE.ConeGeometry(0.95, 0.34, 10), mainMat, { outline: 0.012, outlineColor: FX_INK, inkGroup: id });
    canopy.position.y = 0.92;
    group.add(canopy);
  }

  const seed = seedFromString(id);
  function update(t, baseY = 0) {
    group.position.y = baseY + Math.sin(t * 2.4 + seed) * 0.07;
    group.rotation.z = Math.sin(t * 1.7 + seed) * 0.12;
    group.rotation.x = Math.cos(t * 1.5 + seed * 1.3) * 0.09;
  }

  return { group, update };
}

export const FX_KIT = {
  createTsunamiWave,
  createRisingWater,
  createWaterLeakJets,
  createSnellsWindowDome,
  createFloatingDebris,
};
