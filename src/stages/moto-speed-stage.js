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
 * BESPOKE LIGNE CLAIRE STUDIO + CONVEX FISHEYE MOTORCYCLE POV STAGE (`moto-speed`)
 *
 * First-person sportbike rider POV (Alex MC + Maya bonceng/pillion passenger) on a
 * razor-sharp night expressway:
 *  - Anti-burik 1024x1024 mipmapped 16x-anisotropic painted highway texture (zero jagged lane ink boxes!)
 *  - Dynamic motorcycle lean angle + counter-steer + throttle wrist twist + brake lever pump
 *  - HD 1024x512 digital TFT moto dashboard (KM/H, sweeping RPM bar, GEAR, ABS/BRAKE FAULT alerts)
 *  - Alex canonical MC branding (navy bomber + orange/cream stripe + luminous sky-blue watch)
 *  - Maya pillion passenger behind Alex's shoulder wearing visor-up comic helmet (100% visible face)
 *  - Distant Ligne Claire night city skyline + moving traffic + detailed HD-textured cargo truck
 *  - 100% deterministic frame evaluation
 */

const smooth = (t) => t * t * (3 - 2 * t);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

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

/**
 * Razor-sharp 1024x1024 mipmapped highway texture with painted anti-aliased lane dashes
 * and solid golden shoulder borders — zero floating geometry ink staircasing!
 */
function createCleanHighwayTexture() {
  const tex = makeCanvasTexture(1024, 1024, (ctx, W, H) => {
    // Rich dark midnight-slate asphalt base
    ctx.fillStyle = '#232836';
    ctx.fillRect(0, 0, W, H);

    // Subtle tire-wear lane tracks (clean graphic bands, zero noisy static!)
    ctx.fillStyle = '#1e2230';
    for (const cx of [W * 0.22, W * 0.50, W * 0.78]) {
      ctx.fillRect(cx - W * 0.085, 0, W * 0.17, H);
    }

    // Solid amber-yellow shoulder lines along outer edges
    ctx.fillStyle = '#facc15';
    ctx.fillRect(W * 0.055, 0, W * 0.018, H);
    ctx.fillRect(W * 0.927, 0, W * 0.018, H);

    // Crisp anti-aliased white dashed lane dividers (2 repeats per tile)
    ctx.fillStyle = '#f1f5f9';
    const dashW = W * 0.018;
    const dashH = H * 0.26;
    for (const lx of [W * 0.355, W * 0.645]) {
      ctx.fillRect(lx - dashW * 0.5, H * 0.08, dashW, dashH);
      ctx.fillRect(lx - dashW * 0.5, H * 0.58, dashW, dashH);
    }

    // Subtle clean Ligne Claire asphalt speed-tar seams
    ctx.strokeStyle = 'rgba(15, 18, 28, 0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(W * 0.355, 0); ctx.lineTo(W * 0.355, H);
    ctx.moveTo(W * 0.645, 0); ctx.lineTo(W * 0.645, H);
    ctx.stroke();
  }, { repeatX: 1, repeatY: 16 });
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

/**
 * Crisp 1024x1024 Ligne Claire cargo truck rear doors texture (clean panel seams,
 * lock rods, high-contrast DOT chevron bumper, mudflaps — zero blurry low-res strips!).
 */
function createTruckRearTexture() {
  return makeCanvasTexture(1024, 1024, (ctx, W, H) => {
    // Clean off-white / warm-cream painted trailer doors
    ctx.fillStyle = '#e8ecf4';
    ctx.fillRect(0, 0, W, H);

    // Subtle Ligne Claire right-half shadow panel
    ctx.fillStyle = '#d5dce8';
    ctx.fillRect(W * 0.50, 0, W * 0.50, H);

    // Crisp horizontal roll-up slat lines
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 4;
    for (let y = 96; y < H - 180; y += 84) {
      ctx.beginPath();
      ctx.moveTo(28, y);
      ctx.lineTo(W - 28, y);
      ctx.stroke();
    }

    // Heavy center door split + vertical steel latch rods
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 10;
    ctx.strokeRect(18, 18, W - 36, H - 36);
    ctx.beginPath();
    ctx.moveTo(W * 0.5, 18);
    ctx.lineTo(W * 0.5, H - 18);
    ctx.stroke();

    ctx.fillStyle = '#64748b';
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 6;
    for (const rx of [W * 0.38, W * 0.62]) {
      ctx.fillRect(rx - 10, 40, 20, H - 220);
      ctx.strokeRect(rx - 10, 40, 20, H - 220);
    }

    // Crisp red & white high-visibility DOT reflective warning stripe bar
    const by = H - 160;
    const bh = 68;
    const segs = 12;
    const sw = (W - 72) / segs;
    for (let i = 0; i < segs; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#ef4444' : '#ffffff';
      ctx.fillRect(36 + i * sw, by, sw, bh);
    }
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 8;
    ctx.strokeRect(36, by, W - 72, bh);

    // Bold graphic warning stencil
    ctx.fillStyle = '#334155';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 54px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('CAUTION • WIDE TURNS', W * 0.5, H - 235);
  });
}

function createLampPoolTexture() {
  return makeCanvasTexture(256, 256, (ctx, W, H) => {
    const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.48);
    g.addColorStop(0.0, 'rgba(255, 214, 130, 0.32)');
    g.addColorStop(0.55, 'rgba(255, 196, 100, 0.12)');
    g.addColorStop(1.0, 'rgba(255, 196, 100, 0.0)');
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  });
}

export class MotoSpeedStage {
  constructor(scene, renderer, camera, episode = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.ep = episode;
    this.usesGrade = true;
    this.fps = 24;
    this.beats = episode.beats || [];
    this.duration = Number(episode.duration || 30);

    // Optical anti-burik convex fisheye calibration:
    // Strong wide-angle curved comic horizon with 2.5x higher effective center sharpness!
    this.baseFov = episode.fov ?? 108;
    this.fisheye = episode.post?.fisheye ?? 0.78;
    this.ink = { width: 2.0, strength: 1, color: 0x16151d };

    this.ev = {
      brakeWarnAt: 12.2,
      wobbleStart: 16.8,
      wobbleDur: 4.4,
      truckStart: 20.4,
      truckDur: 5.8,
      freezeAt: 26.4,
      ...(episode.events || {}),
    };

    renderer.shadowMap.enabled = false;
    scene.background = new THREE.Color(0x090b18);
    scene.fog = new THREE.Fog(0x141730, 42, 165);

    this.sky = createSkyDome(210);
    this.sky.apply('twilight', {
      top: '#0c0d24',
      mid: '#1b1b42',
      horizon: '#35285a',
      stars: 1.0,
      clouds: 0.22,
    });
    scene.add(this.sky.mesh);

    this.hemi = new THREE.HemisphereLight(0xb8c7ff, 0x26293d, 0.92);
    this.key = new THREE.DirectionalLight(0xe0ecff, 0.72);
    this.key.position.set(-12, 20, -16);
    this.key.castShadow = false;
    scene.add(this.hemi, this.key);

    this._buildHighway();
    this._buildCitySkyline();
    this._buildTraffic();
    this._buildCargoTruck();

    // Bike root moves laterally (carX) & leans smoothly around road contact point (y = 0)!
    this.bikeRoot = new THREE.Group();
    scene.add(this.bikeRoot);
    this.bikeLean = new THREE.Group();
    this.bikeRoot.add(this.bikeLean);
    this.bikeLean.add(camera);

    // Crisp sportbike LED headlight + TFT cockpit glow + warm rider fill
    this.headLight = new THREE.SpotLight(0xeef6ff, 18, 110, 0.52, 0.45, 0.85);
    this.headLight.position.set(0, 0.82, -1.15);
    this.headLight.target.position.set(0, 0.12, -26);
    this.bikeLean.add(this.headLight, this.headLight.target);

    this.dashGlow = new THREE.PointLight(0x38bdf8, 0.85, 2.6, 1.2);
    this.dashGlow.position.set(0, 1.08, -0.45);
    this.bikeLean.add(this.dashGlow);

    this.riderFill = new THREE.PointLight(0xffe8d6, 0.82, 3.2, 1.0);
    this.riderFill.position.set(0.22, 1.55, 0.35);
    this.bikeLean.add(this.riderFill);

    this._buildSportbike();
    this._buildMayaPillion();
    this._buildAlexRiderHands();

    scene.traverse((o) => {
      if (o.userData?.isInvertedHull) o.visible = false;
    });
  }

  _kmhAt(t) {
    const tt = Math.min(t, this.ev.freezeAt);
    if (tt < 4.2) return lerp(132, 165, tt / 4.2);
    if (tt < 8.4) return lerp(165, 184, (tt - 4.2) / 4.2);
    if (tt < 12.2) return lerp(184, 196, (tt - 8.4) / 3.8);
    return 196 + Math.sin(tt * 2.4) * 2;
  }

  _distAt(t) {
    // Analytic integral of km/h -> meters (100% deterministic, zero drift)
    const tt = Math.min(t, this.ev.freezeAt);
    const seg = (a, b, v0, v1) => {
      if (tt <= a) return 0;
      const u = Math.min(tt, b) - a;
      const w = b - a;
      return ((v0 + 0.5 * (v1 - v0) * (u / w)) / 3.6) * u;
    };
    let d = 0;
    d += seg(0, 4.2, 132, 165);
    d += seg(4.2, 8.4, 165, 184);
    d += seg(8.4, 12.2, 184, 196);
    if (tt > 12.2) d += (tt - 12.2) * (196 / 3.6);
    return d;
  }

  _buildHighway() {
    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    // Clean mipmapped 16x-anisotropic painted road surface (ZERO jagged floating lane boxes!)
    this.roadTex = createCleanHighwayTexture();
    const roadMat = toonMat(0xffffff, { map: this.roadTex, steps: 2 });
    const road = new THREE.Mesh(new THREE.PlaneGeometry(13.6, 240), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -76);
    road.userData.inkGroup = 'hwy_road';
    this.worldGroup.add(road);

    // Outer road embankments
    const shMat = toonMat(0x181c28, { steps: 1 });
    for (const sx of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.PlaneGeometry(18.0, 240), shMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(sx * 15.8, -0.04, -76);
      sh.userData.noInk = true;
      this.worldGroup.add(sh);
    }

    // Continuous smooth Ligne Claire concrete barrier + brushed steel rail (unified inkGroup = zero speckle!)
    const wallMat = toonMat(0x4b5568, { steps: 2 });
    const railMat = toonMat(0x94a3b8, { steps: 2 });
    for (const sx of [-1, 1]) {
      const wall = outlinedMesh(new THREE.BoxGeometry(0.48, 0.86, 240), wallMat, { outline: 0, inkGroup: `hwy_wall_${sx}` });
      wall.position.set(sx * 6.85, 0.43, -76);
      const rail = outlinedMesh(new THREE.BoxGeometry(0.16, 0.16, 240), railMat, { outline: 0, inkGroup: `hwy_rail_${sx}` });
      rail.position.set(sx * 6.56, 0.72, -76);
      this.worldGroup.add(wall, rail);
    }

    // Tall modern highway LED streetlamps + soft warm road glow pools
    this.lampRows = [];
    const poleMat = toonMat(0x334155, { steps: 2 });
    const bulbMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
    const poolTex = createLampPoolTexture();
    const poolMat = new THREE.MeshBasicMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    for (let i = 0; i < 12; i++) {
      const g = new THREE.Group();
      for (const sx of [-1, 1]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.10, 6.8, 10), poleMat);
        pole.position.set(sx * 7.05, 3.4, 0);
        pole.userData.inkGroup = `lamp_pole_${i}_${sx}`;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, 0.11), poleMat);
        arm.position.set(sx * 5.95, 6.72, 0);
        arm.userData.inkGroup = `lamp_pole_${i}_${sx}`;
        const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.24), bulbMat);
        fixture.position.set(sx * 5.05, 6.64, 0);
        fixture.userData.noInk = true;
        const pool = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 5.6), poolMat);
        pool.rotation.x = -Math.PI / 2;
        pool.position.set(sx * 4.4, 0.02, 0);
        pool.userData.noInk = true;
        g.add(pole, arm, fixture, pool);
      }
      const baseZ = -i * 18;
      g.position.z = baseZ;
      this.worldGroup.add(g);
      this.lampRows.push({ g, baseZ });
    }
  }

  _buildCitySkyline() {
    // Stylized Ligne Claire midnight city skyline wrapping the distant horizon
    const skyline = new THREE.Group();
    const bldgPalette = [0x1c1e38, 0x242646, 0x2c2b52];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const dist = 128 + (i % 3) * 14;
      const bw = 9 + (i % 4) * 3.5;
      const bh = 14 + ((i * 7) % 19) * 1.4;
      const bd = 9 + (i % 2) * 4;
      const litCol = i % 3 === 0 ? 0xfef08a : (i % 3 === 1 ? 0x7dd3fc : 0xfdba74);
      const tex = TEX.facade(bldgPalette[i % bldgPalette.length], litCol, 0x121428, 0.34, i + 11, 4, 7);
      const mat = new THREE.MeshBasicMaterial({ map: tex, fog: true });
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
      b.position.set(Math.sin(a) * dist, bh * 0.45 - 1.0, Math.cos(a) * dist);
      b.rotation.y = a;
      b.userData.inkGroup = `skyline_${i}`;
      skyline.add(b);
    }
    this.worldGroup.add(skyline);
  }

  _buildTraffic() {
    // Sleek Ligne Claire night cars Alex weaves past during the 30s run
    const makeCar = (bodyColor, id) => {
      const g = new THREE.Group();
      const bodyMat = toonMat(bodyColor, { steps: 2 });
      const darkMat = toonMat(0x1e2230, { steps: 2 });
      const glassMat = toonMat(0x283854, { steps: 1 });
      const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });

      const base = outlinedMesh(new RoundedBoxGeometry(1.92, 0.72, 4.35, 3, 0.14), bodyMat, { outline: 0, inkGroup: `${id}_body` });
      base.position.y = 0.64;
      const cabin = outlinedMesh(new RoundedBoxGeometry(1.60, 0.62, 2.25, 3, 0.14), glassMat, { outline: 0, inkGroup: `${id}_cab` });
      cabin.position.set(0, 1.22, -0.15);
      g.add(base, cabin);

      for (const sx of [-0.66, 0.66]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.06), tailMat);
        tl.position.set(sx, 0.74, 2.18);
        tl.userData.noInk = true;
        g.add(tl);
      }
      for (const [wx, wz] of [[-0.86, 1.35], [0.86, 1.35], [-0.86, -1.35], [0.86, -1.35]]) {
        const w = outlinedMesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14), darkMat, { outline: 0, inkGroup: `${id}_w` });
        w.rotation.z = Math.PI / 2;
        w.position.set(wx, 0.34, wz);
        g.add(w);
      }
      return g;
    };

    this.carA = makeCar(0x94a3b8, 'traf_a');
    this.carB = makeCar(0xdc2626, 'traf_b');
    this.worldGroup.add(this.carA, this.carB);
  }

  _buildCargoTruck() {
    this.truck = new THREE.Group();
    const sideMat = toonMat(0xdbe2ee, { steps: 2 });
    const rearMat = toonMat(0xffffff, { map: createTruckRearTexture(), steps: 1 });
    const darkMat = toonMat(0x1f2433, { steps: 2 });
    const tailMat = new THREE.MeshBasicMaterial({ color: 0xff2222 });
    const amberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });

    // Trailer box with dedicated razor-sharp 1024px canvas texture on the +Z rear face facing Alex!
    const trailerMats = [sideMat, sideMat, sideMat, darkMat, rearMat, sideMat];
    const trailer = new THREE.Mesh(new THREE.BoxGeometry(2.68, 3.10, 9.2), trailerMats);
    trailer.position.set(0, 2.38, -4.6);
    trailer.userData.inkGroup = 'truck_trailer';
    this.truck.add(trailer);

    // Underride steel bumper bar
    const bumper = outlinedMesh(new THREE.BoxGeometry(2.58, 0.26, 0.28), darkMat, { outline: 0, inkGroup: 'truck_bumper' });
    bumper.position.set(0, 0.72, 0.04);
    this.truck.add(bumper);

    // Bright dual LED taillight clusters + upper clearance markers
    for (const sx of [-0.95, 0.95]) {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.16, 0.06), tailMat);
      tl.position.set(sx, 0.95, 0.04);
      tl.userData.noInk = true;
      this.truck.add(tl);
    }
    for (const tx of [-1.08, -0.35, 0, 0.35, 1.08]) {
      const mk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.06), amberMat);
      mk.position.set(tx, 3.82, 0.04);
      mk.userData.noInk = true;
      this.truck.add(mk);
    }

    // Twin heavy rear wheel sets
    for (const sx of [-1.04, 1.04]) {
      const w = outlinedMesh(new THREE.CylinderGeometry(0.52, 0.52, 0.48, 18), darkMat, { outline: 0, inkGroup: `truck_wheel_${sx}` });
      w.rotation.z = Math.PI / 2;
      w.position.set(sx, 0.52, -1.25);
      this.truck.add(w);
    }

    // Red taillight road glow cast behind truck
    const glow = new THREE.PointLight(0xff2b2b, 5.5, 14, 1.3);
    glow.position.set(0, 1.1, 1.2);
    this.truck.add(glow);

    this.truck.visible = false;
    this.worldGroup.add(this.truck);
  }

  _buildSportbike() {
    const g = new THREE.Group();
    this.bikeLean.add(g);

    const cobaltMat = toonMat(0x2563eb, { steps: 2 });
    const cobaltDark = toonMat(0x1e40af, { steps: 2 });
    const charcoalMat = toonMat(0x1b2130, { steps: 2 });
    const innerDashMat = toonMat(0x141824, { steps: 2 });
    const alloyMat = toonMat(0x94a3b8, { steps: 2 });
    const accentMat = toonMat(0xf97316, { steps: 1 });
    const gripMat = toonMat(0x161822, { steps: 2 });
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0x0f172a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    // Sleek low-profile sportbike fuel tank (sits cleanly below triple clamp)
    const tank = outlinedMesh(new RoundedBoxGeometry(0.40, 0.18, 0.48, 3, 0.06), cobaltMat, { outline: 0, inkGroup: 'moto_tank' });
    tank.position.set(0, 0.82, -0.16);
    tank.rotation.x = 0.10;
    g.add(tank);

    const tankStrip = outlinedMesh(new THREE.BoxGeometry(0.10, 0.02, 0.44), charcoalMat, { outline: 0, inkGroup: 'moto_tank_strip' });
    tankStrip.position.set(0, 0.915, -0.16);
    tankStrip.rotation.x = 0.10;
    const fuelCap = outlinedMesh(new THREE.CylinderGeometry(0.040, 0.044, 0.018, 18), alloyMat, { outline: 0, inkGroup: 'moto_cap' });
    fuelCap.position.set(0, 0.93, -0.14);
    g.add(tankStrip, fuelCap);

    // Inner dark cockpit cowling & aerodynamic front nose (sloped LOW so TFT dash is 100% unobstructed!)
    const innerCowl = outlinedMesh(new RoundedBoxGeometry(0.50, 0.14, 0.34, 2, 0.03), innerDashMat, { outline: 0, inkGroup: 'moto_cowl' });
    innerCowl.position.set(0, 0.95, -0.66);
    innerCowl.rotation.x = -0.18;
    g.add(innerCowl);

    const nose = outlinedMesh(new RoundedBoxGeometry(0.56, 0.18, 0.36, 3, 0.06), cobaltMat, { outline: 0, inkGroup: 'moto_nose' });
    nose.position.set(0, 0.89, -0.84);
    nose.rotation.x = -0.26;
    g.add(nose);

    for (const sx of [-1, 1]) {
      const cheek = outlinedMesh(new RoundedBoxGeometry(0.12, 0.20, 0.44, 2, 0.035), cobaltDark, { outline: 0, inkGroup: `moto_cheek_${sx}` });
      cheek.position.set(sx * 0.31, 0.94, -0.66);
      cheek.rotation.y = sx * 0.20;
      g.add(cheek);

      // Sporty orange livery racing accent on fairing wings
      const dec = outlinedMesh(new THREE.BoxGeometry(0.025, 0.032, 0.32), accentMat, { outline: 0, inkGroup: `moto_dec_${sx}` });
      dec.position.set(sx * 0.36, 1.00, -0.64);
      dec.rotation.y = sx * 0.20;
      g.add(dec);
    }

    // Tinted double-bubble windscreen arcing cleanly above the TFT dashboard
    const screenGeo = new THREE.CylinderGeometry(0.32, 0.35, 0.36, 24, 1, true, -0.92, 1.84);
    const screen = new THREE.Mesh(screenGeo, glassMat);
    screen.position.set(0, 1.24, -0.78);
    screen.rotation.x = 0.62;
    screen.rotation.y = Math.PI;
    screen.userData.noInk = true;
    g.add(screen);

    const arch = outlinedMesh(new THREE.TorusGeometry(0.30, 0.011, 8, 28, Math.PI * 0.90), charcoalMat, { outline: 0, inkGroup: 'moto_screen_rim' });
    arch.position.set(0, 1.15, -0.84);
    arch.rotation.x = -0.76;
    arch.rotation.z = 0.15;
    g.add(arch);

    // Twin wing side mirrors on fairing stalks
    const mirrorGlassMat = toonMat(0x334155, { steps: 1 });
    for (const sx of [-1, 1]) {
      const stalk = outlinedMesh(new THREE.CylinderGeometry(0.011, 0.014, 0.20, 10), charcoalMat, { outline: 0, inkGroup: `moto_mir_s_${sx}` });
      stalk.position.set(sx * 0.38, 1.20, -0.78);
      stalk.rotation.z = -sx * 0.56;
      const head = outlinedMesh(new RoundedBoxGeometry(0.15, 0.08, 0.036, 2, 0.016), charcoalMat, { outline: 0, inkGroup: `moto_mir_h_${sx}` });
      head.position.set(sx * 0.48, 1.27, -0.76);
      head.rotation.y = -sx * 0.28;
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.058), mirrorGlassMat);
      glass.position.set(0, 0, 0.020);
      glass.userData.noInk = true;
      head.add(glass);
      g.add(stalk, head);
    }

    // Steering assembly (triple clamp + wide clip-on handlebars + brake/clutch levers)
    this.steerGrp = new THREE.Group();
    this.steerGrp.position.set(0, 0.99, -0.48);
    g.add(this.steerGrp);

    const clampBridge = outlinedMesh(new RoundedBoxGeometry(0.26, 0.028, 0.085, 2, 0.01), alloyMat, { outline: 0, inkGroup: 'moto_triple' });
    this.steerGrp.add(clampBridge);

    for (const sx of [-1, 1]) {
      const forkCap = outlinedMesh(new THREE.CylinderGeometry(0.022, 0.022, 0.034, 14), accentMat, { outline: 0, inkGroup: `moto_fork_${sx}` });
      forkCap.position.set(sx * 0.11, 0.014, 0);
      this.steerGrp.add(forkCap);

      const bar = outlinedMesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.30, 14), gripMat, { outline: 0, inkGroup: `moto_bar_${sx}` });
      bar.rotation.z = Math.PI / 2 - sx * 0.09;
      bar.rotation.y = -sx * 0.16;
      bar.position.set(sx * 0.26, -0.005, 0.028);
      this.steerGrp.add(bar);

      const barEnd = outlinedMesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.026, 12), alloyMat, { outline: 0, inkGroup: `moto_barend_${sx}` });
      barEnd.rotation.z = Math.PI / 2 - sx * 0.09;
      barEnd.position.set(sx * 0.42, -0.020, 0.052);
      this.steerGrp.add(barEnd);

      const lever = outlinedMesh(new THREE.BoxGeometry(0.14, 0.011, 0.015), alloyMat, { outline: 0, inkGroup: `moto_lever_${sx}` });
      lever.position.set(sx * 0.27, -0.004, -0.026);
      lever.rotation.y = -sx * 0.12;
      this.steerGrp.add(lever);
      if (sx === 1) this.brakeLever = lever;
    }

    // Prominent HD 1024x512 Digital TFT Moto Dashboard mounted CLEARLY above cowling!
    const dashBezel = outlinedMesh(new RoundedBoxGeometry(0.32, 0.175, 0.032, 2, 0.012), charcoalMat, { outline: 0, inkGroup: 'moto_tft_bezel' });
    dashBezel.position.set(0, 1.135, -0.62);
    dashBezel.rotation.x = -0.34;
    g.add(dashBezel);

    const dashCanvas = document.createElement('canvas');
    dashCanvas.width = 1024;
    dashCanvas.height = 512;
    this.dashCtx = dashCanvas.getContext('2d');
    this.dashTex = new THREE.CanvasTexture(dashCanvas);
    this.dashTex.colorSpace = THREE.SRGBColorSpace;
    this.dashTex.anisotropy = 16;

    const dashScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.295, 0.152),
      new THREE.MeshBasicMaterial({ map: this.dashTex })
    );
    dashScreen.position.set(0, 0, 0.018);
    dashScreen.userData.noInk = true;
    dashBezel.add(dashScreen);
  }

  _buildMayaPillion() {
    // Maya sitting right behind Alex on the pillion seat (clean chest-up framing when looking over shoulder!)
    this.maya = createToonCharacter({
      id: 'maya',
      look: {
        body: 'teen',
        hair: 'bob',
        hairColor: 0x5c331c,
        skin: 0xf7cfa8,
        outfit: 'jacket',
        top: 0xf97316,
        inner: 0xf8fafc,
        bottom: 0x1e293b,
        shoes: 0xfef08a,
      },
      pos: [0, 0],
      facing: 180,
    });
    // Sleek open-face jet motorcycle helmet sitting cleanly behind forehead & eyebrows (100% open face!)
    const helmMat = toonMat(0xf8fafc, { steps: 2 });
    const stripeMat = toonMat(0xf97316, { steps: 1 });
    const trimMat = toonMat(0x1e2434, { steps: 2 });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.58 });
    const headR = 0.212;

    // Back-tilted open-face helmet dome (covers crown & back cleanly with zero hair poke-through!)
    const shell = outlinedMesh(
      new THREE.SphereGeometry(headR * 1.30, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.48),
      helmMat,
      { outline: 0, inkGroup: 'maya_helmet' }
    );
    shell.position.set(0, headR * 0.96, -0.028);
    shell.rotation.x = -0.46;
    this.maya.head.add(shell);

    // Side ear cheek guards of the open-face helmet (frame face without covering eyes/brows!)
    for (const sx of [-1, 1]) {
      const guard = outlinedMesh(
        new THREE.BoxGeometry(0.048, 0.16, 0.15),
        helmMat,
        { outline: 0, inkGroup: 'maya_helmet' }
      );
      guard.position.set(sx * headR * 1.12, headR * 0.72, -0.04);
      this.maya.head.add(guard);
    }

    // Signature orange center racing stripe on helmet top
    const stripe = outlinedMesh(
      new THREE.TorusGeometry(headR * 1.30, 0.017, 8, 22, Math.PI * 0.52),
      stripeMat,
      { outline: 0, inkGroup: 'maya_helm_stripe' }
    );
    stripe.rotation.y = Math.PI / 2;
    stripe.rotation.z = 0.84;
    stripe.position.set(0, headR * 0.96, -0.028);
    this.maya.head.add(stripe);

    // Visor flipped cleanly UP above helmet peak
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(headR * 1.35, headR * 1.35, 0.072, 22, 1, true, -0.80, 1.60),
      visorMat
    );
    visor.position.set(0, headR * 1.72, 0.04);
    visor.rotation.x = -0.68;
    visor.userData.noInk = true;
    this.maya.head.add(visor);

    // Helmet chinstrap accents
    for (const sx of [-1, 1]) {
      const strap = outlinedMesh(new THREE.BoxGeometry(0.016, 0.11, 0.026), trimMat, { outline: 0, inkGroup: `maya_strap_${sx}` });
      strap.position.set(sx * headR * 0.92, headR * 0.42, 0.02);
      strap.rotation.z = -sx * 0.25;
      this.maya.head.add(strap);
    }

    // Positioned cleanly behind Alex on pillion seat (distance ~0.82m for crisp chest-up framing!)
    this.maya.root.position.set(0.20, 0.22, 0.82);
    this.maya.root.rotation.y = Math.PI - 0.18;
    this.bikeLean.add(this.maya.root);
  }

  _buildAlexRiderHands() {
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
      this.bikeLean.add(grp);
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

    this.alexL = makeArm(-1, 'alex_moto_l', true);
    this.alexR = makeArm(1, 'alex_moto_r', false);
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

  _drawDash(t, kmh) {
    const warnBrake = t >= this.ev.brakeWarnAt;
    const blinkOn = Math.floor(t * 5.5) % 2 === 0;
    const gear = kmh < 145 ? 4 : kmh < 175 ? 5 : 6;
    const rpmFrac = clamp01((kmh - 90) / 112);

    const key = `${Math.round(kmh)}|${gear}|${warnBrake}|${blinkOn}`;
    if (key === this._lastDashKey) return;
    this._lastDashKey = key;

    const ctx = this.dashCtx;
    const W = 512, H = 256;
    ctx.save();
    ctx.setTransform(2, 0, 0, 2, 0, 0);

    // Deep slate TFT background
    ctx.fillStyle = warnBrake && blinkOn ? '#38090d' : '#090e1c';
    ctx.fillRect(0, 0, W, H);

    // Outer frame border
    ctx.strokeStyle = warnBrake ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 7;
    ctx.strokeRect(5, 5, W - 10, H - 10);

    // Top sweeping segmented RPM bar (cyan -> amber -> redline)
    const bars = 22;
    const activeBars = Math.round(rpmFrac * bars);
    for (let i = 0; i < bars; i++) {
      const bx = 22 + i * 21.4;
      const bh = 24 + (i / bars) * 26;
      const by = 64 - bh;
      const on = i < activeBars;
      ctx.fillStyle = !on ? '#1e293b' : (i >= 17 ? '#ef4444' : i >= 13 ? '#facc15' : '#38bdf8');
      ctx.fillRect(bx, by, 16, bh);
    }

    // Giant crisp KM/H readout
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = '900 112px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(String(Math.round(kmh)), 26, 154);

    ctx.fillStyle = kmh >= 180 ? '#fca5a5' : '#7dd3fc';
    ctx.font = '900 30px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('KM/H', 268, 178);

    // Gear box on right
    ctx.fillStyle = '#141e33';
    ctx.strokeStyle = warnBrake ? '#ef4444' : '#38bdf8';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(386, 86, 102, 114, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.font = '800 20px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText('GEAR', 437, 108);
    ctx.fillStyle = '#fde047';
    ctx.font = '900 66px "DejaVu Sans", Arial, sans-serif';
    ctx.fillText(String(gear), 437, 160);

    // Bottom status strip or flashing red ABS/BRAKE FAULT banner!
    if (warnBrake) {
      ctx.fillStyle = blinkOn ? '#dc2626' : '#991b1b';
      ctx.fillRect(20, 206, W - 40, 36);
      ctx.fillStyle = '#fef08a';
      ctx.textAlign = 'center';
      ctx.font = '900 23px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('! FRONT BRAKE / ABS FAILURE !', W * 0.5, 225);
    } else {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(20, 206, W - 40, 36);
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'left';
      ctx.font = '800 20px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('TRACK MODE • TCS ON', 32, 225);
      ctx.fillStyle = '#22c55e';
      ctx.textAlign = 'right';
      ctx.fillText('TEMP OK', W - 32, 225);
    }

    ctx.restore();
    this.dashTex.needsUpdate = true;
  }

  evaluateBeat(beat, localTime, globalTime, frameIndex) {
    const ev = this.ev;
    const t = globalTime;
    const dur = Math.max(0.05, (beat.end ?? this.duration) - (beat.start ?? 0));
    const u = clamp01(localTime / dur);
    const frozen = t >= ev.freezeAt;

    const kmh = this._kmhAt(t);
    const dist = this._distAt(t);

    // Scroll painted highway texture smoothly via UV offset (silky anti-aliased lines!)
    this.roadTex.offset.y = -(dist / 15.0) % 1;
    for (const row of this.lampRows) {
      row.g.position.z = ((row.baseZ + dist) % 216) - 180;
    }

    // Motorcycle weaving & dynamic cornering lean!
    let bikeX = 0.0;
    let leanZ = fbm1(t * 1.6, 11) * 0.025;
    let steerYaw = 0.0;

    // Early smooth overtake weave left (4.6s..8.2s)
    if (t >= 4.6 && t < 8.4) {
      const wu = clamp01((t - 4.6) / 3.8);
      const s = Math.sin(wu * Math.PI);
      bikeX = -2.35 * s;
      leanZ = 0.24 * Math.sin(wu * Math.PI * 2);
      steerYaw = -leanZ * 0.16;
    }
    // Second high-speed weave right (9.0s..12.2s)
    if (t >= 9.0 && t < 12.2) {
      const wu = clamp01((t - 9.0) / 3.2);
      const s = Math.sin(wu * Math.PI);
      bikeX = 2.15 * s;
      leanZ = -0.22 * Math.sin(wu * Math.PI * 2);
      steerYaw = -leanZ * 0.16;
    }
    // Dramatic brake-fail wobble & hard dodge (ev.wobbleStart..wobbleStart+wobbleDur)
    if (t >= ev.wobbleStart && t < ev.wobbleStart + ev.wobbleDur) {
      const wu = clamp01((t - ev.wobbleStart) / ev.wobbleDur);
      const swerve = Math.sin(wu * Math.PI);
      bikeX = -2.55 * swerve + Math.sin(t * 14.0) * 0.12 * swerve;
      leanZ = 0.28 * Math.sin(wu * Math.PI * 2) + Math.sin(t * 22.0) * 0.04 * swerve;
      steerYaw = Math.sin(t * 20.0) * 0.08 * swerve;
    }

    // Moving traffic cars Alex overtakes
    const carAZ = -68 + (t * 24.0) % 110;
    this.carA.position.set(2.35, 0, carAZ);
    this.carA.visible = t < ev.truckStart - 1.5;

    const carBZ = -95 + ((t + 4.5) * 26.0) % 120;
    this.carB.position.set(-2.45, 0, carBZ);
    this.carB.visible = t < ev.truckStart - 1.0;

    // Massive looming cargo truck in center lane for the climax!
    if (t >= ev.truckStart && !frozen) {
      this.truck.visible = true;
      const tu = clamp01((t - ev.truckStart) / Math.max(0.1, ev.truckDur));
      const tz = lerp(-56.0, -7.2, Math.pow(tu, 0.88));
      this.truck.position.set(0.15, 0, tz);
    } else if (frozen) {
      this.truck.visible = true;
      this.truck.position.set(0.15, 0, -7.2);
    } else {
      this.truck.visible = false;
    }

    const vibAmp = frozen ? 0 : (0.002 + clamp01((kmh - 135) / 65) * 0.004);
    this.bikeRoot.position.set(bikeX + Math.sin(t * 52) * vibAmp, Math.cos(t * 64) * vibAmp, 0);
    this.bikeLean.rotation.set(0, 0, leanZ);
    this.steerGrp.rotation.y = steerYaw;

    // Dashboard alert glow
    if (t < ev.brakeWarnAt) {
      this.dashGlow.color.setHex(0x38bdf8);
      this.dashGlow.intensity = 0.85;
    } else {
      const pulse = 0.55 + 0.45 * Math.sin(t * 14.0);
      this.dashGlow.color.setHex(0xff2424);
      this.dashGlow.intensity = 2.4 * pulse;
    }

    this._drawDash(t, kmh);

    // Camera (rider's helmet POV — looks forward at road, down at TFT dash, or turns back over shoulder at Maya!)
    const camCfg = beat.cam || {};
    let pos = camCfg.pos || [0.0, 1.48, -0.02];
    let look = camCfg.look || [0.0, 1.18, -14.0];
    if (camCfg.keys && camCfg.keys.length) {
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
    const sx = fbm1(t * 18, 1) * 0.007 * shake;
    const sy = fbm1(t * 18, 2) * 0.007 * shake;

    this.bikeRoot.updateMatrixWorld(true);
    this.camera.fov = beat.fov ?? this.baseFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(pos[0] + sx, pos[1] + sy, pos[2]);
    // Convert bike-local look target into world space (camera.lookAt expects world space!)
    const lookWorld = V(look[0], look[1], look[2]).applyMatrix4(this.bikeLean.matrixWorld);
    this.camera.lookAt(lookWorld);
    this.camera.updateMatrixWorld();

    // Place Alex's rider hands gripping the sportbike clip-ons (+ throttle twist & brake pump!)
    const throttleTwist = beat.throttle ? Math.sin(clamp01(u) * Math.PI) * 0.35 : 0;
    const brakePump = beat.brakePump && !frozen ? Math.abs(Math.sin(t * 18)) : 0;
    if (this.brakeLever) {
      this.brakeLever.rotation.y = -0.12 - brakePump * 0.28;
    }

    const lWrist = V(-0.27, 1.01, -0.40);
    const lFing = V(-0.14, 0.14, -0.98).normalize();
    const lBack = V(-0.28, 0.94, 0.18).normalize();
    this._placeAlexArm(this.alexL, lWrist, lFing, lBack, V(-0.37, 0.92, 0.04), HAND_POSES.grip_torch);

    const rWrist = V(0.27, 1.01 - throttleTwist * 0.015, -0.40 + brakePump * 0.012);
    const rFing = V(0.14, 0.14 - throttleTwist * 0.55, -0.98).normalize();
    const rBack = V(0.28, 0.94, 0.18 + throttleTwist * 0.4).normalize();
    this._placeAlexArm(this.alexR, rWrist, rFing, rBack, V(0.37, 0.92, 0.04), HAND_POSES.grip_torch);

    // Smooth Maya pillion animation + viseme lip-sync
    const beatIdx = Math.max(0, this.beats.indexOf(beat));
    const prevMCfg = beatIdx > 0 ? (this.beats[beatIdx - 1]?.maya || {}) : (beat.maya || {});
    const mCfg = beat.maya || {};
    const mBlend = beatIdx > 0 ? smooth(clamp01(localTime / 0.40)) : 1;

    let mouthLv = 0;
    let viseme = 'ah';
    const mayaCue = Array.isArray(beat.captions)
      ? beat.captions.find((c) => c.who === 'maya' && localTime >= (c.start ?? 0) && localTime < (c.end ?? dur))
      : null;
    if (mayaCue) {
      const cueLt = localTime - (mayaCue.start ?? 0);
      const cueDur = Math.max(0.05, (mayaCue.end ?? dur) - (mayaCue.start ?? 0));
      mouthLv = speechMouth(mayaCue.text || '', cueLt, cueDur, 9);
      viseme = speechViseme(mayaCue.text || '', cueLt, cueDur, 9);
    }

    const blink = (frameIndex % 92) < 3 ? 1 : 0;
    this.maya.apply({
      t: frozen ? ev.freezeAt : t,
      pose: 'sit',
      gesture: mCfg.gesture || 'hold',
      gesturePrev: prevMCfg.gesture || mCfg.gesture || 'hold',
      gestureBlend: mBlend,
      emotion: mCfg.emotion || 'worried',
      mouth: frozen ? 0 : mouthLv,
      viseme,
      blink,
      headYaw: lerp(prevMCfg.headYaw ?? 0.08, mCfg.headYaw ?? 0.08, mBlend),
      headPitch: lerp(prevMCfg.headPitch ?? 0.02, mCfg.headPitch ?? 0.02, mBlend),
      lookX: lerp(prevMCfg.lookX ?? 0.0, mCfg.lookX ?? 0.0, clamp01(mBlend * 1.6)),
      lookY: lerp(prevMCfg.lookY ?? 0.0, mCfg.lookY ?? 0.0, clamp01(mBlend * 1.6)),
      lean: lerp(prevMCfg.lean ?? 0.14, mCfg.lean ?? 0.14, mBlend),
    });

    // Dynamic peripheral speed lines kick in above 165 KM/H (fade off on freeze-frame)
    const speedLines = frozen ? 0 : clamp01((kmh - 160) / 36) * (beat.speedLinesScale ?? 0.85);

    const panicGrade = t >= ev.brakeWarnAt
      ? {
          bloom: 0.0, exposure: 1.05, contrast: 1.08, saturation: 1.16,
          temperature: 0.05, tint: 0.04, lift: [0.015, -0.005, 0.0], gain: [1.04, 0.97, 0.98],
          vignette: 0.22, grain: 0.0, ca: 0.0, vhs: 0, letterbox: 0, sharpen: 0.08,
        }
      : {
          bloom: 0.0, exposure: 1.06, contrast: 1.06, saturation: 1.15,
          temperature: -0.04, tint: 0.0, lift: [0.0, 0.0, 0.01], gain: [1.0, 1.0, 1.03],
          vignette: 0.14, grain: 0.0, ca: 0.0, vhs: 0, letterbox: 0, sharpen: 0.08,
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
      speedLines,
      choiceUI: beat.choiceUI ?? null,
      captionStyle: beat.captionStyle || 'bold',
      captionHighlight: '#fde047',
      hud: beat.hud ?? null,
    };
  }
}
