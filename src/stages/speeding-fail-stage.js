import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, clamp01, lerp } from '../utils/math.js';
import { EASE } from '../core/timeline.js';
import { fbm1 } from '../core/noise.js';
import { createSkyDome } from '../world/sky.js';
import { createToonCharacter } from '../characters/toon-character.js';
import { getAlexPovConfig } from '../characters/alex-profile.js';
import { createArticulatedHand, createAlexWatch, HAND_POSES } from '../pov/pov-rig.js';
import { getAlexSleeveTexture, getRibbedCuffTexture } from '../pov/pov-horror-kit.js';
import { outlinedMesh, toonMat, makeCanvasTexture } from '../utils/toon-materials.js';
import { TEX } from '../world/textures.js';
import { speechMouth, speechViseme } from './universal-stage.js';

/**
 * BESPOKE LIGNE CLAIRE + CONVEX FISHEYE POV STAGE:
 *   "200 MPH AND EVERYTHING IS FAILING"
 *
 * First-person driver POV inside a speeding cobalt sports car on an empty
 * night highway. 100% deterministic frame evaluation.
 */

const smooth = (t) => t * t * (3 - 2 * t);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function mphAt(t) {
  if (t < 4.5) return 120 + (t / 4.5) * 48;
  if (t < 11.8) return 168 + ((t - 4.5) / 7.3) * 14;
  if (t < 17.4) return 182 + ((t - 11.8) / 5.6) * 18;
  if (t < 36.8) return 200 + ((t - 17.4) / 19.4) * 4;
  return 204;
}

function distAt(t) {
  const seg = (a, b, v0, v1, x) => {
    if (x <= a) return 0;
    const u = Math.min(x, b) - a;
    const w = b - a;
    return (v0 + 0.5 * (v1 - v0) * (u / w)) * u * 0.44704;
  };
  let d = 0;
  d += seg(0, 4.5, 120, 168, t);
  d += seg(4.5, 11.8, 168, 182, t);
  d += seg(11.8, 17.4, 182, 200, t);
  d += seg(17.4, 36.8, 200, 204, t);
  if (t > 36.8) d += (Math.min(t, 57.6) - 36.8) * 204 * 0.44704;
  return d;
}

const _mat4 = new THREE.Matrix4();
function placeLimb(mesh, a, b, upHint) {
  const dir = b.clone().sub(a);
  const len = Math.max(1e-4, dir.length());
  dir.divideScalar(len);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  const z = upHint.clone().sub(dir.clone().multiplyScalar(upHint.dot(dir)));
  if (z.lengthSq() < 1e-5) z.set(0, 0, 1);
  z.normalize();
  const x = new THREE.Vector3().crossVectors(dir, z).normalize();
  _mat4.makeBasis(x, dir, z);
  mesh.quaternion.setFromRotationMatrix(_mat4);
  mesh.scale.y = len;
}

export class SpeedingFailStage {
  constructor(scene, renderer, camera, episode = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.ep = episode;
    this.usesGrade = true;
    this.fps = 24;
    this.beats = episode.beats || [];
    this.duration = Number(episode.duration || 62);
    this.ev = {
      clunkAt: 17.45,
      tempWarnAt: 17.85,
      brakeWarnAt: 25.35,
      cascadeAt: 30.0,
      brakeBumpAt: 36.70,
      steerFailAt: 40.40,
      driftStart: 40.45,
      driftDur: 5.10,
      truckStart: 45.2,
      truckDur: 12.2,
      emergencyAt: 50.0,
      freezeAt: 57.60,
      timeScale: 1.0,
      ...(episode.events || {}),
    };
    this.baseFov = episode.fov ?? 124;
    this.fisheye = episode.post?.fisheye ?? 1.46;
    this.ink = { width: 2.15, strength: 1, color: 0x16151d };

    renderer.shadowMap.enabled = false;
    scene.background = new THREE.Color(0x060814);
    scene.fog = new THREE.Fog(0x13162a, 34, 138);

    this.sky = createSkyDome(190);
    this.sky.apply('twilight', { top: '#11102a', mid: '#231e4a', horizon: '#3c2a5e', stars: 1.0, clouds: 0.25 });
    scene.add(this.sky.mesh);

    this.hemi = new THREE.HemisphereLight(0xa5b4fc, 0x26293a, 0.78);
    this.key = new THREE.DirectionalLight(0xdbeafe, 0.58);
    this.key.position.set(-10, 18, -14);
    this.key.castShadow = false;
    scene.add(this.hemi, this.key);

    this._buildHighway();
    this._buildSemiTruck();

    this.carGroup = new THREE.Group();
    scene.add(this.carGroup);
    this.carGroup.add(camera);

    this.headLight = new THREE.SpotLight(0xeef6ff, 14, 95, 0.48, 0.45, 0.9);
    this.headLight.position.set(0, 0.65, -2.1);
    this.headLight.target.position.set(0, 0.1, -24);
    this.carGroup.add(this.headLight, this.headLight.target);

    this.cabinGlow = new THREE.PointLight(0x38bdf8, 0.75, 3.2, 1.2);
    this.cabinGlow.position.set(-0.14, 1.02, -0.30);
    this.carGroup.add(this.cabinGlow);

    this.cabinFill = new THREE.PointLight(0xffe8d6, 0.52, 2.8, 1.0);
    this.cabinFill.position.set(0.05, 1.34, 0.05);
    this.carGroup.add(this.cabinFill);

    this._buildCarInterior();
    this._buildMaya();
    this._buildAlexHands();

    scene.traverse((o) => {
      if (o.userData?.isInvertedHull) o.visible = false;
    });
  }

  _buildHighway() {
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    // Layered rolling horizon mountain ridges (keeps highway vanishing point clean & open!)
    const mtnMat = new THREE.MeshBasicMaterial({ color: 0x1a1736, fog: false });
    const mtnFarMat = new THREE.MeshBasicMaterial({ color: 0x241d48, fog: false });
    const mtn = new THREE.Group();
    for (let i = 0; i < 18; i++) {
      const a = ((i + 0.5) / 18) * Math.PI * 2;
      const h = 11 + (i % 3) * 5.5;
      const w = 26 + (i % 2) * 10;
      const ridge = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), i % 2 ? mtnMat : mtnFarMat);
      ridge.scale.set(w, h, w * 0.65);
      ridge.position.set(Math.sin(a) * 148, -1.5, Math.cos(a) * 148);
      ridge.rotation.y = a;
      ridge.userData.inkGroup = 'far_mtn';
      mtn.add(ridge);
    }
    this.worldGroup.add(mtn);

    const roadTex = TEX.asphalt(0x282d3a, [2, 18]);
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(13.0, 220),
      toonMat(0xffffff, { map: roadTex, steps: 2 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -70);
    road.userData.inkGroup = 'hwy_road';
    this.worldGroup.add(road);

    const shMat = toonMat(0x1f2430, { steps: 1 });
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(6.0, 220), shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(sx * 9.5, -0.02, -70);
      sh.userData.inkGroup = `hwy_shoulder_${sx}`;
      this.worldGroup.add(sh);
    }

    const barrierMat = toonMat(0x64748b, { steps: 2 });
    const railTopMat = toonMat(0x94a3b8, { steps: 2 });
    for (const sx of [-1, 1]) {
      const wall = outlinedMesh(new THREE.BoxGeometry(0.45, 0.85, 220), barrierMat, { outline: 0, inkGroup: `hwy_wall_${sx}` });
      wall.position.set(sx * 5.65, 0.425, -70);
      const rail = outlinedMesh(new THREE.BoxGeometry(0.18, 0.16, 220), railTopMat, { outline: 0, inkGroup: `hwy_rail_${sx}` });
      rail.position.set(sx * 5.45, 0.68, -70);
      this.worldGroup.add(wall, rail);
    }

    this.dashRows = [];
    const dashMat = new THREE.MeshBasicMaterial({ color: 0xe2e8f0 });
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const refMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    for (let i = 0; i < 18; i++) {
      const g = new THREE.Group();
      for (const lx of [-2.0, 2.0]) {
        const d = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 3.2), dashMat);
        d.rotation.x = -Math.PI / 2;
        d.position.set(lx, 0.015, 0);
        d.userData.noInk = true;
        g.add(d);
      }
      for (const sx of [-1, 1]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 7.8), edgeMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(sx * 5.05, 0.014, 0);
        edge.userData.noInk = true;
        g.add(edge);

        const ref = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.18, 0.22), refMat);
        ref.position.set(sx * 5.34, 0.68, 0);
        ref.userData.noInk = true;
        g.add(ref);
      }
      this.worldGroup.add(g);
      this.dashRows.push({ g, baseZ: i * 8 });
    }

    this.lampRows = [];
    const poleMat = toonMat(0x334155, { steps: 2 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
    const poolTex = TEX.lightCone();
    for (let i = 0; i < 6; i++) {
      const g = new THREE.Group();
      for (const sx of [-1, 1]) {
        const post = outlinedMesh(new THREE.CylinderGeometry(0.09, 0.12, 6.2, 8), poleMat, { outline: 0, inkGroup: `pole_${i}_${sx}` });
        post.position.set(sx * 6.0, 3.1, 0);
        const arm = outlinedMesh(new THREE.BoxGeometry(2.2, 0.12, 0.14), poleMat, { outline: 0, inkGroup: `pole_${i}_${sx}` });
        arm.position.set(sx * 5.0, 6.1, 0);
        const head = outlinedMesh(new THREE.BoxGeometry(0.58, 0.14, 0.28), poleMat, { outline: 0, inkGroup: `lamp_${i}_${sx}` });
        head.position.set(sx * 4.0, 6.02, 0);
        const bulb = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.22), bulbMat);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(sx * 4.0, 5.94, 0);
        bulb.userData.inkGroup = `bulb_${i}_${sx}`;
        const pool = new THREE.Mesh(
          new THREE.CircleGeometry(3.2, 16),
          new THREE.MeshBasicMaterial({ map: poolTex, color: 0xffdf78, transparent: true, opacity: 0.22, depthWrite: false })
        );
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(sx * 3.6, 0.018, 0);
        pool.userData.noInk = true;
        g.add(post, arm, head, bulb, pool);
      }
      this.worldGroup.add(g);
      this.lampRows.push({ g, baseZ: i * 24 });
    }
  }

  _buildSemiTruck() {
    const g = new THREE.Group();
    g.visible = false;
    this.scene.add(g);
    this.truck = g;

    const trailerTex = makeCanvasTexture(512, 512, (ctx, W, H) => {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 6;
      ctx.strokeRect(18, 18, W - 36, H - 36);
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, 18);
      ctx.lineTo(W * 0.5, H - 18);
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(24, H - 96, W - 48, 48);
      ctx.fillStyle = '#ffffff';
      for (let x = 24; x < W - 48; x += 48) ctx.fillRect(x, H - 96, 24, 48);
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 6;
      ctx.strokeRect(24, H - 96, W - 48, 48);
    });

    const trailer = outlinedMesh(
      new THREE.BoxGeometry(2.65, 3.05, 9.5),
      [
        toonMat(0xcbd5e1, { steps: 2 }),
        toonMat(0xcbd5e1, { steps: 2 }),
        toonMat(0x94a3b8, { steps: 2 }),
        toonMat(0x334155, { steps: 2 }),
        toonMat(0xffffff, { map: trailerTex, steps: 2 }),
        toonMat(0xcbd5e1, { steps: 2 }),
      ],
      { outline: 0, inkGroup: 'truck_trailer' }
    );
    trailer.position.set(0, 2.38, -4.75);
    g.add(trailer);

    const bumper = outlinedMesh(new THREE.BoxGeometry(2.55, 0.24, 0.25), toonMat(0x334155, { steps: 2 }), { outline: 0, inkGroup: 'truck_bumper' });
    bumper.position.set(0, 0.62, 0.08);
    g.add(bumper);

    const tireMat = toonMat(0x181a24, { steps: 2 });
    for (const sx of [-1, 1]) {
      const tire = outlinedMesh(new THREE.CylinderGeometry(0.48, 0.48, 0.42, 16), tireMat, { outline: 0, inkGroup: `truck_tire_${sx}` });
      tire.rotation.z = Math.PI / 2;
      tire.position.set(sx * 1.05, 0.48, -1.2);
      g.add(tire);
    }

    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    for (const sx of [-1, 1]) {
      for (const ox of [0.82, 1.06]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.08), tailMat);
        tl.position.set(sx * ox, 0.88, 0.04);
        tl.userData.inkGroup = `truck_tl_${sx}_${ox}`;
        g.add(tl);
      }
    }
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    for (const ax of [-0.95, -0.25, 0, 0.25, 0.95]) {
      const cl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.08), amberMat);
      cl.position.set(ax, 3.80, 0.04);
      cl.userData.inkGroup = `truck_amb_${ax}`;
      g.add(cl);
    }

    const tGlow = new THREE.PointLight(0xff2a2a, 8.0, 22, 1.2);
    tGlow.position.set(0, 1.1, 1.4);
    g.add(tGlow);
  }

  _buildCarInterior() {
    const g = new THREE.Group();
    this.carGroup.add(g);

    const extBlue = toonMat(0x2563eb, { steps: 2 });
    const extBlueDark = toonMat(0x1d4ed8, { steps: 2 });
    const dashDark = toonMat(0x232736, { steps: 2 });
    const dashTrim = toonMat(0x363c50, { steps: 2 });
    const metalMat = toonMat(0x94a3b8, { steps: 2 });
    const seatMat = toonMat(0x2a2e3f, { steps: 2 });
    const seatAccent = toonMat(0x475569, { steps: 2 });

    const hood = outlinedMesh(new RoundedBoxGeometry(1.48, 0.14, 1.45, 2, 0.04), extBlue, { outline: 0, inkGroup: 'car_hood' });
    hood.position.set(0, 0.72, -1.38);
    hood.rotation.x = 0.08;
    g.add(hood);

    const hoodVent = outlinedMesh(new THREE.BoxGeometry(0.42, 0.05, 0.45), extBlueDark, { outline: 0, inkGroup: 'car_hood_vent' });
    hoodVent.position.set(0, 0.79, -1.30);
    hoodVent.rotation.x = 0.08;
    g.add(hoodVent);

    for (const sx of [-1, 1]) {
      const mir = outlinedMesh(new RoundedBoxGeometry(0.18, 0.10, 0.12, 2, 0.025), extBlue, { outline: 0, inkGroup: `car_mir_${sx}` });
      mir.position.set(sx * 0.88, 0.90, -0.52);
      g.add(mir);
    }

    const addBeam = (a, b, r, mat, ink) => {
      const m = outlinedMesh(new THREE.CylinderGeometry(r, r * 1.15, 1, 10), mat, { outline: 0, inkGroup: ink });
      placeLimb(m, V(...a), V(...b), V(0, 0, 1));
      g.add(m);
    };
    // Front A-pillars
    addBeam([-0.74, 0.88, -0.66], [-0.66, 1.46, -0.10], 0.038, dashDark, 'car_pillar_l');
    addBeam([0.74, 0.88, -0.66], [0.66, 1.46, -0.10], 0.038, dashDark, 'car_pillar_r');
    // Side roof rails & B-pillars so looking at Maya shows the EXACT same convex dome framing!
    addBeam([-0.66, 1.46, -0.10], [-0.68, 1.44, 0.56], 0.036, dashDark, 'car_rail_l');
    addBeam([0.66, 1.46, -0.10], [0.68, 1.44, 0.56], 0.036, dashDark, 'car_rail_r');
    addBeam([-0.74, 0.86, 0.46], [-0.68, 1.44, 0.40], 0.044, dashDark, 'car_bpillar_l');
    addBeam([0.74, 0.86, 0.46], [0.68, 1.44, 0.40], 0.044, dashDark, 'car_bpillar_r');
    // Side window lower door sill bars
    addBeam([0.75, 0.88, -0.64], [0.75, 0.88, 0.48], 0.026, dashTrim, 'car_sill_r');
    addBeam([-0.75, 0.88, -0.64], [-0.75, 0.88, 0.48], 0.026, dashTrim, 'car_sill_l');

    const roofHead = outlinedMesh(new THREE.BoxGeometry(1.42, 0.08, 0.82), dashDark, { outline: 0, inkGroup: 'car_roof' });
    roofHead.position.set(0, 1.49, 0.14);
    g.add(roofHead);

    const rvmStem = outlinedMesh(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), dashDark, { outline: 0, inkGroup: 'car_rvm' });
    rvmStem.position.set(0, 1.42, -0.22);
    const rvm = outlinedMesh(new RoundedBoxGeometry(0.24, 0.065, 0.025, 2, 0.01), dashTrim, { outline: 0, inkGroup: 'car_rvm' });
    rvm.position.set(0, 1.36, -0.24);
    g.add(rvmStem, rvm);

    const dashTop = outlinedMesh(new RoundedBoxGeometry(1.52, 0.12, 0.24, 2, 0.03), dashDark, { outline: 0, inkGroup: 'car_dash_top' });
    dashTop.position.set(0, 0.84, -0.66);
    g.add(dashTop);

    const dashFace = outlinedMesh(new THREE.BoxGeometry(1.50, 0.26, 0.20), dashTrim, { outline: 0, inkGroup: 'car_dash_face' });
    dashFace.position.set(0, 0.70, -0.65);
    g.add(dashFace);

    const cowl = outlinedMesh(new RoundedBoxGeometry(0.38, 0.04, 0.20, 2, 0.015), dashDark, { outline: 0, inkGroup: 'car_cowl' });
    cowl.position.set(-0.38, 1.055, -0.57);
    g.add(cowl);

    for (const sx of [-1, 1]) {
      const door = outlinedMesh(new THREE.BoxGeometry(0.10, 0.56, 1.10), dashDark, { outline: 0, inkGroup: `car_door_${sx}` });
      door.position.set(sx * 0.79, 0.60, -0.15);
      g.add(door);
    }

    const tunnel = outlinedMesh(new RoundedBoxGeometry(0.26, 0.28, 0.92, 2, 0.03), dashDark, { outline: 0, inkGroup: 'car_tunnel' });
    tunnel.position.set(-0.02, 0.56, -0.18);
    g.add(tunnel);

    const shifterBase = outlinedMesh(new THREE.CylinderGeometry(0.048, 0.056, 0.035, 16), dashTrim, { outline: 0, inkGroup: 'car_shifter_base' });
    shifterBase.position.set(-0.02, 0.70, -0.30);
    const shifterStick = outlinedMesh(new THREE.CylinderGeometry(0.011, 0.014, 0.11, 12), metalMat, { outline: 0, inkGroup: 'car_shifter' });
    shifterStick.position.set(-0.02, 0.75, -0.30);
    const shifterKnob = outlinedMesh(new THREE.SphereGeometry(0.028, 14, 12), toonMat(0xef4444, { steps: 2 }), { outline: 0, inkGroup: 'car_shifter_knob' });
    shifterKnob.position.set(-0.02, 0.81, -0.30);
    g.add(shifterBase, shifterStick, shifterKnob);

    const grabGroup = new THREE.Group();
    grabGroup.position.set(0.46, 0.85, -0.45);
    const bar = outlinedMesh(new THREE.CylinderGeometry(0.016, 0.016, 0.24, 12), metalMat, { outline: 0, inkGroup: 'car_grab_handle' });
    bar.rotation.z = Math.PI / 2;
    const armL = outlinedMesh(new THREE.BoxGeometry(0.032, 0.032, 0.06), dashTrim, { outline: 0, inkGroup: 'car_grab_handle' });
    armL.position.set(-0.11, 0, -0.025);
    const armR = armL.clone();
    armR.position.x = 0.11;
    grabGroup.add(bar, armL, armR);
    g.add(grabGroup);

    for (const sx of [-1, 1]) {
      const seat = new THREE.Group();
      seat.position.set(sx * 0.39, 0.38, 0.14);
      const cushion = outlinedMesh(new RoundedBoxGeometry(0.44, 0.12, 0.46, 2, 0.03), seatMat, { outline: 0, inkGroup: `seat_c_${sx}` });
      const back = outlinedMesh(new RoundedBoxGeometry(0.42, 0.62, 0.12, 2, 0.03), seatMat, { outline: 0, inkGroup: `seat_b_${sx}` });
      back.position.set(0, 0.33, 0.21);
      back.rotation.x = 0.14;
      const headr = outlinedMesh(new RoundedBoxGeometry(0.22, 0.18, 0.10, 2, 0.03), seatAccent, { outline: 0, inkGroup: `seat_h_${sx}` });
      headr.position.set(0, 0.72, 0.25);
      seat.add(cushion, back, headr);
      g.add(seat);
    }

    const maxAniso = Math.max(8, this.renderer?.capabilities?.getMaxAnisotropy?.() || 16);

    const cCanvas = document.createElement('canvas');
    cCanvas.width = 1024;
    cCanvas.height = 512;
    this.clusterCtx = cCanvas.getContext('2d');
    this.clusterTex = new THREE.CanvasTexture(cCanvas);
    this.clusterTex.colorSpace = THREE.SRGBColorSpace;
    this.clusterTex.anisotropy = maxAniso;
    this.clusterTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.clusterTex.magFilter = THREE.LinearFilter;
    const clusterBezel = outlinedMesh(new RoundedBoxGeometry(0.37, 0.185, 0.025, 2, 0.012), dashDark, { outline: 0, inkGroup: 'car_cluster_bezel' });
    clusterBezel.position.set(-0.38, 0.955, -0.535);
    clusterBezel.rotation.x = -0.14;
    g.add(clusterBezel);
    const clusterMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.345, 0.166),
      new THREE.MeshBasicMaterial({ map: this.clusterTex })
    );
    clusterMesh.position.z = 0.014;
    clusterMesh.userData.inkGroup = 'car_cluster';
    clusterBezel.add(clusterMesh);

    const sCanvas = document.createElement('canvas');
    sCanvas.width = 1024;
    sCanvas.height = 768;
    this.screenCtx = sCanvas.getContext('2d');
    this.screenTex = new THREE.CanvasTexture(sCanvas);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.screenTex.anisotropy = maxAniso;
    this.screenTex.minFilter = THREE.LinearMipmapLinearFilter;
    this.screenTex.magFilter = THREE.LinearFilter;
    const screenBezel = outlinedMesh(
      new RoundedBoxGeometry(0.36, 0.265, 0.024, 2, 0.014),
      dashDark,
      { outline: 0, inkGroup: 'car_screen_bezel' }
    );
    screenBezel.position.set(-0.02, 0.955, -0.49);
    screenBezel.rotation.set(-0.11, 0.36, 0);
    g.add(screenBezel);

    const screenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.336, 0.242),
      new THREE.MeshBasicMaterial({ map: this.screenTex })
    );
    screenMesh.position.z = 0.014;
    screenMesh.userData.inkGroup = 'car_screen';
    screenBezel.add(screenMesh);

    this.wheelPivot = new THREE.Group();
    this.wheelPivot.position.set(-0.38, 0.87, -0.33);
    this.wheelPivot.rotation.set(-0.44, 0, 0);
    g.add(this.wheelPivot);

    const col = outlinedMesh(new THREE.CylinderGeometry(0.042, 0.048, 0.16, 14), dashDark, { outline: 0, inkGroup: 'car_steer_col' });
    col.rotation.x = Math.PI / 2;
    col.position.set(-0.38, 0.85, -0.41);
    g.add(col);

    this.wheelMeshGrp = new THREE.Group();
    this.wheelPivot.add(this.wheelMeshGrp);

    const rim = outlinedMesh(new THREE.TorusGeometry(0.155, 0.0185, 12, 32), dashDark, { outline: 0, inkGroup: 'car_wheel' });
    this.wheelMeshGrp.add(rim);

    const topMarker = outlinedMesh(new THREE.BoxGeometry(0.026, 0.040, 0.042), toonMat(0xef4444, { steps: 2 }), { outline: 0, inkGroup: 'car_wheel_stripe' });
    topMarker.position.set(0, 0.155, 0);
    this.wheelMeshGrp.add(topMarker);

    const hub = outlinedMesh(new THREE.CylinderGeometry(0.056, 0.062, 0.036, 18), dashTrim, { outline: 0, inkGroup: 'car_wheel_hub' });
    hub.rotation.x = Math.PI / 2;
    this.wheelMeshGrp.add(hub);

    for (const [ang, len] of [[0, 0.15], [Math.PI, 0.15], [-Math.PI / 2, 0.15]]) {
      const sp = outlinedMesh(new THREE.BoxGeometry(len, 0.028, 0.018), metalMat, { outline: 0, inkGroup: 'car_wheel_spokes' });
      sp.position.set(Math.cos(ang) * len * 0.5, Math.sin(ang) * len * 0.5, -0.005);
      sp.rotation.z = ang;
      this.wheelMeshGrp.add(sp);
    }
  }

  _buildMaya() {
    this.maya = createToonCharacter({
      id: 'maya',
      name: 'Maya',
      look: {
        body: 'teen',
        hair: 'ponytail',
        hairColor: 0x5c3317,
        skin: 0xf7caa0,
        outfit: 'jacket',
        top: 0xf97316,
        inner: 0xfffbeb,
        bottom: 0x1e293b,
        shoes: 0xf8fafc,
        eyeColor: 0x2a1a12,
      },
      pos: [0.39, 0.12],
      facing: 180,
    });
    this.maya.root.position.set(0.38, 0.07, 0.12);
    this.maya.root.rotation.y = Math.PI + 0.72;
    this.carGroup.add(this.maya.root);

    const belt = outlinedMesh(
      new THREE.BoxGeometry(0.042, 0.44, 0.028),
      toonMat(0x181a24, { steps: 2 }),
      { outline: 0, inkGroup: 'car_seatbelt' }
    );
    belt.position.set(0.39, 0.72, 0.04);
    belt.rotation.set(0.18, 0.20, -0.58);
    this.carGroup.add(belt);
  }

  _buildAlexHands() {
    const alexCfg = getAlexPovConfig(this.ep?.pov);
    const skinMat = toonMat(alexCfg.skinColor, { steps: 1 });
    const accentHex = alexCfg.signatureStripe ? alexCfg.accentColor : null;
    const pipingHex = alexCfg.signatureStripe ? alexCfg.pipingColor : null;
    const sleeveMat = toonMat(0xffffff, {
      map: getAlexSleeveTexture(alexCfg.sleeveColor, accentHex, pipingHex),
      steps: 2,
    });
    const cuffMat = toonMat(0xffffff, {
      map: getRibbedCuffTexture(alexCfg.cuffColor ?? alexCfg.sleeveColor, accentHex, pipingHex),
      steps: 2,
    });

    const makeArm = (side, id, hasWatch) => {
      const grp = new THREE.Group();
      this.carGroup.add(grp);
      const hand = createArticulatedHand(skinMat, side, id);
      grp.add(hand.root);
      const cyl = (rt, rb, mat, ink, open = false) =>
        outlinedMesh(new THREE.CylinderGeometry(rt, rb, 1, 22, 1, open), mat, { outline: 0, inkGroup: ink });
      const forearm = cyl(0.025, 0.029, skinMat, hand.skinInkId, true);
      forearm.scale.z = 0.75;
      const cuff = cyl(0.040, 0.044, cuffMat, `${id}_cuff`);
      const sleeve = cyl(0.047, 0.066, sleeveMat, `${id}_sleeve`);
      grp.add(forearm, cuff, sleeve);
      const watch = hasWatch && alexCfg.watch ? createAlexWatch(alexCfg.watchStyle, `${id}_watch`) : null;
      if (watch) grp.add(watch);
      return { grp, hand, forearm, cuff, sleeve, watch };
    };

    this.alexL = makeArm(-1, 'alex_l', true);
    this.alexR = makeArm(1, 'alex_r', false);
  }

  _placeAlexArm(arm, wristPos, fingersDir, backDir, elbowTarget, handPose) {
    const y = fingersDir.clone().normalize();
    const z = backDir.clone().sub(y.clone().multiplyScalar(backDir.dot(y))).normalize();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));

    arm.hand.root.position.copy(wristPos);
    arm.hand.root.quaternion.copy(q);
    arm.hand.setPose(handPose);

    const f = elbowTarget.clone().sub(wristPos).normalize();
    const back = V(0, 0, 1).applyQuaternion(q);
    const wristStart = wristPos.clone().sub(f.clone().multiplyScalar(0.004));
    const cuffA = wristPos.clone().add(f.clone().multiplyScalar(0.056));
    const cuffB = wristPos.clone().add(f.clone().multiplyScalar(0.104));

    placeLimb(arm.forearm, wristStart, cuffB, back);
    placeLimb(arm.cuff, cuffA, cuffB, back);
    placeLimb(arm.sleeve, cuffB.clone().sub(f.clone().multiplyScalar(0.010)), elbowTarget, back);

    if (arm.watch) {
      arm.watch.position.copy(wristPos.clone().add(f.clone().multiplyScalar(0.036)));
      const wy = f.clone().negate();
      const wz = back.clone().sub(wy.clone().multiplyScalar(back.dot(wy))).normalize();
      const wx = new THREE.Vector3().crossVectors(wy, wz).normalize();
      arm.watch.quaternion.setFromRotationMatrix(_mat4.makeBasis(wx, wy, wz));
    }
  }

  _drawCluster(t, mph, glitchTick) {
    const ev = this.ev;
    const warnTemp = t >= ev.tempWarnAt;
    const warnBrake = t >= ev.brakeWarnAt;
    const warnCascade = t >= ev.cascadeAt;
    const warnSteer = t >= ev.steerFailAt;
    const blinkOn = Math.floor(t * 5.2) % 2 === 0;

    const key = `${Math.round(mph)}|${warnTemp}|${warnBrake}|${warnCascade}|${warnSteer}|${blinkOn}|${warnCascade ? glitchTick : 0}`;
    if (key === this._lastClusterKey) return;
    this._lastClusterKey = key;

    const ctx = this.clusterCtx;
    const W = 512, H = 256;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = warnCascade && blinkOn ? '#2a070b' : '#090d1a';
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = warnTemp ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, W - 8, H - 8);

    const cx = 152, cy = 112, r = 74;
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 16;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.80, Math.PI * 2.20);
    ctx.stroke();

    const frac = clamp01((mph - 40) / 180);
    ctx.strokeStyle = mph >= 180 ? '#ef4444' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.80, Math.PI * (0.80 + 1.40 * frac));
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 68px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(String(Math.round(mph)), cx, cy - 2);
    ctx.fillStyle = mph >= 180 ? '#fca5a5' : '#93c5fd';
    ctx.font = '900 24px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('MPH', cx, cy + 50);

    const rx = 258, rw = 236;
    if (!warnTemp) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(rx, 24, rw, 208);
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'left';
      ctx.font = '800 22px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('SPORT+ MODE', rx + 16, 60);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 20px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('GEAR: 6   RPM: 7.8K', rx + 16, 108);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(rx + 16, 145, rw - 32, 16);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(rx + 16 + (rw - 32) * 0.72, 145, (rw - 32) * 0.28, 16);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 18px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('TEMP: NORMAL', rx + 16, 198);
    } else {
      const drawWarn = (y, title, sub, active) => {
        ctx.fillStyle = active ? '#dc2626' : '#7f1d1d';
        ctx.fillRect(rx, y, rw, 58);
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 3;
        ctx.strokeRect(rx, y, rw, 58);
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = '900 18px "DejaVu Sans", Arial, sans-serif';
        ctx.fillText(`! ${title}`, rx + 10, y + 21);
        ctx.fillStyle = '#fef08a';
        ctx.font = '800 15px "DejaVu Sans", Arial, sans-serif';
        ctx.fillText(sub, rx + 10, y + 43);
      };
      drawWarn(20, 'ENGINE TEMP', 'CRITICAL 278°F', blinkOn);
      if (warnBrake) drawWarn(92, 'BRAKE SYSTEM', 'MALFUNCTION', !blinkOn || warnCascade);
      if (warnSteer) drawWarn(164, 'STEERING ASSIST', 'FAILURE', blinkOn);
      else if (warnCascade) drawWarn(164, 'SYSTEM FAILURE', 'MULTIPLE ERRORS', !blinkOn);
    }

    if (warnCascade) {
      ctx.fillStyle = 'rgba(255, 60, 60, 0.35)';
      ctx.fillRect(0, (glitchTick * 47) % (H - 18), W, 14);
    }
    ctx.restore();
    this.clusterTex.needsUpdate = true;
  }

  _drawScreen(t, mph, glitchTick) {
    const ev = this.ev;
    let stageMode = 'gps';
    if (t >= ev.emergencyAt) stageMode = 'emergency';
    else if (t >= ev.steerFailAt) stageMode = 'steer_fail';
    else if (t >= ev.cascadeAt) stageMode = 'glitch';
    else if (t >= ev.brakeWarnAt) stageMode = 'brake_warn';
    else if (t >= ev.tempWarnAt) stageMode = 'temp_warn';

    const blink = Math.floor(t * 4.5) % 2 === 0;
    const key = `${stageMode}|${blink}|${stageMode === 'glitch' || stageMode === 'steer_fail' ? glitchTick : 0}|${stageMode === 'gps' ? Math.round(mph / 5) : 0}`;
    if (key === this._lastScreenKey) return;
    this._lastScreenKey = key;

    const ctx = this.screenCtx;
    const W = 512, H = 384;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    ctx.fillStyle = '#0b1020';
    ctx.fillRect(0, 0, W, H);

    if (stageMode === 'gps') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 2;
      for (let x = 0; x < W; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
      for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(W * 0.5, H); ctx.lineTo(W * 0.5, 40); ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath(); ctx.moveTo(W * 0.5, 250); ctx.lineTo(W * 0.5 - 18, 290); ctx.lineTo(W * 0.5 + 18, 290); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(16, 16, W - 32, 60);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 26px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`I-95 NIGHT EXPRESS • ${Math.round(mph)} MPH`, 30, 54);
    } else if (stageMode === 'temp_warn' || stageMode === 'brake_warn') {
      ctx.fillStyle = blink ? '#7f1d1d' : '#450a0a';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 10;
      ctx.strokeRect(10, 10, W - 20, H - 20);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fef08a';
      ctx.font = '900 58px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('!', W * 0.5, 86);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 32px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(stageMode === 'temp_warn' ? 'ENGINE TEMPERATURE' : 'BRAKE SYSTEM', W * 0.5, 168);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '900 42px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(stageMode === 'temp_warn' ? 'CRITICAL' : 'MALFUNCTION', W * 0.5, 224);
      if (stageMode === 'brake_warn') {
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(42, 272, W - 84, 62);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 24px "DejaVu Sans", Arial, sans-serif';
        ctx.fillText('ENGINE TEMP CRITICAL!', W * 0.5, 312);
      }
    } else if (stageMode === 'glitch' || stageMode === 'steer_fail') {
      ctx.fillStyle = blink ? '#3b0712' : '#18050b';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5;
      ctx.strokeRect(24, 24, W - 48, 120);
      ctx.fillStyle = '#fca5a5';
      ctx.textAlign = 'center';
      ctx.font = '900 30px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('GPS FROZEN // NO SIGNAL', W * 0.5, 86);

      ctx.fillStyle = '#ef4444';
      ctx.fillRect(24, 166, W - 48, 86);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 28px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(stageMode === 'steer_fail' ? 'STEERING ASSIST FAILURE!' : 'MULTIPLE SYSTEMS FAILING!', W * 0.5, 218);

      ctx.fillStyle = '#facc15';
      ctx.fillRect(24, 272, W - 48, 74);
      ctx.fillStyle = '#16151d';
      ctx.font = '900 26px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('BRAKES OFFLINE • 204 MPH', W * 0.5, 318);

      for (let g = 0; g < 5; g++) {
        ctx.fillStyle = g % 2 === 0 ? 'rgba(239,68,68,0.45)' : 'rgba(56,189,248,0.35)';
        ctx.fillRect((glitchTick * 73 + g * 80) % W - 80, (glitchTick * 39 + g * 68) % H, 190, 12);
      }
    } else {
      ctx.fillStyle = '#111827';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, W - 16, H - 16);

      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.font = '900 25px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('HIDDEN EMERGENCY SYSTEM', W * 0.5, 52);

      const drawBtn = (y, bg, border, keyLabel, line1, line2) => {
        ctx.fillStyle = bg;
        ctx.beginPath();
        ctx.roundRect(22, y, W - 44, 122, 18);
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 6;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(72, y + 61, 30, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#16151d';
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.fillStyle = bg;
        ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(keyLabel, 72, y + 73);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = '900 27px "DejaVu Sans", Arial, sans-serif';
        ctx.fillText(line1, 118, y + 54, W - 152);
        ctx.font = '900 27px "DejaVu Sans", Arial, sans-serif';
        ctx.fillText(line2, 118, y + 92, W - 152);
      };

      drawBtn(78, '#dc2626', blink ? '#fde047' : '#ffffff', 'A', 'EMERGENCY ENGINE', 'SHUTDOWN');
      drawBtn(222, '#0d9488', !blink ? '#fde047' : '#ffffff', 'B', 'BACKUP CONTROL', 'SYSTEM');
    }

    ctx.restore();
    this.screenTex.needsUpdate = true;
  }

  evaluateBeat(beat, localTime, globalTime, frameIndex) {
    const ev = this.ev;
    const t = globalTime;
    const dur = Math.max(0.05, (beat.end ?? this.duration) - (beat.start ?? 0));
    const u = clamp01(localTime / dur);
    const ts = Math.min(t, ev.freezeAt) * ev.timeScale;
    const mph = mphAt(ts);
    const dist = distAt(ts) / ev.timeScale;

    for (const row of this.dashRows) row.g.position.z = ((row.baseZ + dist) % 144) - 134;
    for (const row of this.lampRows) row.g.position.z = ((row.baseZ + dist) % 144) - 134;

    let carX = 0.0;
    let steerAngle = fbm1(t * 2.2, 11) * 0.04;
    let carRoll = 0.0;
    let carPitch = 0.0;

    if (t >= ev.clunkAt && t < ev.clunkAt + 0.75) {
      const sU = clamp01((t - ev.clunkAt) / 0.55);
      carPitch += Math.sin(sU * Math.PI * 5) * (1 - sU) * 0.024;
    }
    if (t >= ev.brakeBumpAt && t < ev.brakeBumpAt + 0.90) {
      const bU = clamp01((t - ev.brakeBumpAt) / 0.70);
      carPitch += Math.sin(bU * Math.PI) * 0.018;
    }
    if (t >= ev.driftStart && t < ev.driftStart + ev.driftDur) {
      const dU = clamp01((t - ev.driftStart) / Math.max(0.1, ev.driftDur));
      if (dU < 0.62) {
        const k = smooth(dU / 0.62);
        carX = lerp(0, -3.55, k);
        steerAngle = lerp(0.05, 0.42, k) + Math.sin(t * 28) * 0.12;
        carRoll = lerp(0, -0.055, k);
      } else {
        const k = smooth((dU - 0.62) / 0.38);
        carX = lerp(-3.55, 0.05, k);
        steerAngle = lerp(0.42, -0.68, Math.sin(k * Math.PI)) * (1 - k * 0.6);
        carRoll = lerp(-0.055, 0.065, Math.sin(k * Math.PI));
      }
    }

    const frozen = t >= ev.freezeAt;
    const vibAmp = frozen ? 0.0 : (0.002 + clamp01((mph - 140) / 70) * 0.005 + (t >= ev.cascadeAt ? 0.004 : 0));
    const vibX = Math.sin(t * 47.0) * vibAmp;
    const vibY = Math.cos(t * 61.0) * vibAmp;

    this.carGroup.position.set(carX + vibX, vibY, 0);
    this.carGroup.rotation.set(carPitch, 0, carRoll);
    this.wheelMeshGrp.rotation.z = steerAngle;

    if (t >= ev.truckStart && !frozen) {
      this.truck.visible = true;
      const tu = clamp01((t - (ev.truckStart + 0.2)) / Math.max(0.1, ev.truckDur));
      const tz = lerp(-38.0, -6.2, Math.pow(tu, 0.85));
      this.truck.position.set(-0.10, 0, tz);
      this.truck.scale.set(1.18, 1.18, 1.15);
    } else if (frozen) {
      this.truck.visible = true;
      this.truck.position.set(-0.10, 0, -6.2);
      this.truck.scale.set(1.18, 1.18, 1.15);
    } else {
      this.truck.visible = false;
    }

    if (t < ev.tempWarnAt) {
      this.cabinGlow.color.setHex(0x38bdf8);
      this.cabinGlow.intensity = 0.75;
    } else {
      const pulse = 0.55 + 0.45 * Math.sin(t * (t >= ev.cascadeAt ? 15.0 : 9.0));
      this.cabinGlow.color.setHex(0xff2424);
      this.cabinGlow.intensity = (t >= ev.cascadeAt ? 2.6 : 1.7) * pulse;
    }

    const glitchTick = Math.floor(t * 14);
    this._drawCluster(t, mph, glitchTick);
    this._drawScreen(t, mph, glitchTick);

    const camCfg = beat.cam || {};
    let pos = camCfg.pos || [-0.38, 1.14, 0.06];
    let look = camCfg.look || [-0.18, 1.06, -12.0];
    if (camCfg.from && camCfg.to) {
      const k = (EASE[camCfg.ease || 'inOutSine'] || EASE.inOutSine)(u);
      pos = [lerp(camCfg.from.pos[0], camCfg.to.pos[0], k), lerp(camCfg.from.pos[1], camCfg.to.pos[1], k), lerp(camCfg.from.pos[2], camCfg.to.pos[2], k)];
      look = [lerp(camCfg.from.look[0], camCfg.to.look[0], k), lerp(camCfg.from.look[1], camCfg.to.look[1], k), lerp(camCfg.from.look[2], camCfg.to.look[2], k)];
    } else if (camCfg.keys && camCfg.keys.length) {
      const evalField = (field, fb) => {
        const ks = camCfg.keys.filter((k) => k[field]);
        if (!ks.length) return fb;
        if (localTime <= (ks[0].at ?? 0)) return ks[0][field].slice();
        if (localTime >= (ks[ks.length - 1].at ?? dur)) return ks[ks.length - 1][field].slice();
        for (let idx = 0; idx < ks.length - 1; idx++) {
          const a = ks[idx], b = ks[idx + 1];
          const t0 = a.at ?? 0, t1 = b.at ?? dur;
          if (localTime <= t1) {
            const fn = EASE[b.ease || 'inOutCubic'] || EASE.inOutCubic;
            const k = fn(clamp01((localTime - t0) / Math.max(1e-5, t1 - t0)));
            return [lerp(a[field][0], b[field][0], k), lerp(a[field][1], b[field][1], k), lerp(a[field][2], b[field][2], k)];
          }
        }
        return fb;
      };
      pos = evalField('pos', pos);
      look = evalField('look', look);
    }

    const shake = frozen ? 0 : (beat.shake ?? 0.08);
    const sx = fbm1(t * 16, 1) * 0.008 * shake;
    const sy = fbm1(t * 16, 2) * 0.008 * shake;

    this.camera.fov = beat.fov ?? this.baseFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
    this.camera.lookAt(look[0], look[1], look[2]);
    this.camera.updateMatrixWorld();

    const wheelCenter = V(-0.38, 0.87, -0.33);
    const wheelQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.44, 0, steerAngle, 'XYZ'));
    const wheelRight = V(1, 0, 0).applyQuaternion(wheelQ);
    const wheelUp = V(0, 1, 0).applyQuaternion(wheelQ);
    const wheelOut = V(0, 0, 1).applyQuaternion(wheelQ);

    const lGripPos = wheelCenter.clone()
      .add(wheelRight.clone().multiplyScalar(-0.156))
      .add(wheelUp.clone().multiplyScalar(0.015))
      .add(wheelOut.clone().multiplyScalar(0.012));
    const lFing = wheelOut.clone().multiplyScalar(-0.72).add(wheelUp.clone().multiplyScalar(0.56)).add(wheelRight.clone().multiplyScalar(0.36)).normalize();
    const lBack = wheelRight.clone().multiplyScalar(-0.68).add(wheelOut.clone().multiplyScalar(0.68)).add(wheelUp.clone().multiplyScalar(0.26)).normalize();
    const lElbow = V(-0.56, 0.62, 0.14);
    this._placeAlexArm(this.alexL, lGripPos, lFing, lBack, lElbow, HAND_POSES.grip_torch);

    const rGripPos = wheelCenter.clone()
      .add(wheelRight.clone().multiplyScalar(0.156))
      .add(wheelUp.clone().multiplyScalar(0.015))
      .add(wheelOut.clone().multiplyScalar(0.012));
    const rWheelFing = wheelOut.clone().multiplyScalar(-0.72).add(wheelUp.clone().multiplyScalar(0.56)).add(wheelRight.clone().multiplyScalar(-0.36)).normalize();
    const rWheelBack = wheelRight.clone().multiplyScalar(0.68).add(wheelOut.clone().multiplyScalar(0.68)).add(wheelUp.clone().multiplyScalar(0.26)).normalize();

    const rMode = beat.rightHand || 'wheel';
    if (rMode === 'hover_choice') {
      const hoverT = frozen ? 1.0 : smooth(clamp01(localTime / 0.65));
      const tremble = frozen ? 0 : Math.sin(t * 24) * 0.004;
      const hoverPos = rGripPos.clone().lerp(V(0.09 + tremble, 0.87 + Math.sin(t * 7) * 0.004, -0.34), hoverT);
      const hoverFing = rWheelFing.clone().lerp(V(0.08, 0.12, -0.98), hoverT).normalize();
      const hoverBack = rWheelBack.clone().lerp(V(0.22, 0.96, 0.14), hoverT).normalize();
      const pose = hoverT > 0.45 ? HAND_POSES.reach : HAND_POSES.grip_torch;
      this._placeAlexArm(this.alexR, hoverPos, hoverFing, hoverBack, V(0.10, 0.62, 0.08), pose);
    } else if (rMode === 'shifter') {
      const shT = Math.sin(clamp01(u) * Math.PI);
      const shPos = rGripPos.clone().lerp(V(-0.02, 0.80, -0.26), shT);
      const shFing = rWheelFing.clone().lerp(V(-0.25, -0.25, -0.92), shT).normalize();
      const shBack = rWheelBack.clone().lerp(V(0.45, 0.85, 0.22), shT).normalize();
      this._placeAlexArm(this.alexR, shPos, shFing, shBack, V(0.06, 0.60, 0.06), HAND_POSES.grip_torch);
    } else {
      this._placeAlexArm(this.alexR, rGripPos, rWheelFing, rWheelBack, V(-0.18, 0.62, 0.12), HAND_POSES.grip_torch);
    }

    const beatIdx = Math.max(0, this.beats.indexOf(beat));
    const prevMCfg = beatIdx > 0 ? (this.beats[beatIdx - 1]?.maya || {}) : (beat.maya || {});
    const mCfg = beat.maya || {};
    const mBlend = beatIdx > 0 ? smooth(clamp01(localTime / 0.42)) : 1;

    const lip = this.ep.lipsync?.maya;
    let mouthLv = 0;
    let viseme = 'ah';
    const mayaCue = Array.isArray(beat.captions)
      ? beat.captions.find((c) => c.who === 'maya' && localTime >= (c.start ?? 0) && localTime < (c.end ?? dur))
      : null;
    if (mayaCue) {
      const cueLt = localTime - (mayaCue.start ?? 0);
      const cueDur = Math.max(0.05, (mayaCue.end ?? dur) - (mayaCue.start ?? 0));
      viseme = speechViseme(mayaCue.text || '', cueLt, cueDur, 7);
    }
    if (Array.isArray(lip)) {
      const lipIdx = Math.round(t * (this.ep.lipsync?.fps || 24));
      const v = lip[clamp(lipIdx, 0, lip.length - 1)] || 0;
      mouthLv = v > 0.62 ? 3 : v > 0.34 ? 2 : v > 0.07 ? 1 : 0;
    } else if (mayaCue) {
      mouthLv = speechMouth(mayaCue.text || '', localTime - (mayaCue.start ?? 0), (mayaCue.end ?? dur) - (mayaCue.start ?? 0), 7);
    }

    const blink = (frameIndex % 95) < 3 ? 1 : 0;
    this.maya.apply({
      t: frozen ? ev.freezeAt : t,
      pose: 'sit',
      gesture: mCfg.gesture || 'talk',
      gesturePrev: prevMCfg.gesture || mCfg.gesture || 'talk',
      gestureBlend: mBlend,
      emotion: mCfg.emotion || 'worried',
      mouth: frozen ? 0 : mouthLv,
      viseme,
      blink,
      headYaw: lerp(prevMCfg.headYaw ?? 0.35, mCfg.headYaw ?? 0.35, mBlend),
      headPitch: lerp(prevMCfg.headPitch ?? 0.02, mCfg.headPitch ?? 0.02, mBlend),
      lookX: lerp(prevMCfg.lookX ?? 0.35, mCfg.lookX ?? 0.35, clamp01(mBlend * 1.6)),
      lookY: lerp(prevMCfg.lookY ?? 0.0, mCfg.lookY ?? 0.0, clamp01(mBlend * 1.6)),
      lean: lerp(prevMCfg.lean ?? 0.0, mCfg.lean ?? 0.0, mBlend),
    });

    const panicGrade = t >= ev.cascadeAt
      ? {
          bloom: 0.0, exposure: 1.04, contrast: 1.12, saturation: 1.18,
          temperature: 0.08, tint: 0.06, lift: [0.02, -0.01, 0.0], gain: [1.06, 0.96, 0.96],
          vignette: 0.28, grain: 0.0, ca: 0.0, vhs: 0, letterbox: 0, sharpen: 0.0,
        }
      : {
          bloom: 0.0, exposure: 1.06, contrast: 1.08, saturation: 1.15,
          temperature: -0.04, tint: 0.0, lift: [0.0, 0.0, 0.01], gain: [1.0, 1.0, 1.04],
          vignette: 0.20, grain: 0.0, ca: 0.0, vhs: 0, letterbox: 0, sharpen: 0.0,
        };

    return {
      usesGrade: true,
      fisheye: beat.fisheye ?? this.fisheye,
      zoom: beat.zoom ?? 1.0,
      blur: beat.blur ?? 0,
      dim: beat.dim ?? 0,
      fade: 0,
      fadeColor: 0x000000,
      grade: panicGrade,
      ink: {
        ...this.ink,
        exclude: [this.sky.mesh],
      },
      vignette: 0,
      blinkAmount: 0,
      choiceUI: beat.choiceUI ?? null,
      captionStyle: beat.captionStyle || 'bold',
      captionHighlight: '#fde047',
      hud: beat.hud ?? null,
    };
  }
}
