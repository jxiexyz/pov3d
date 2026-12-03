/**
 * POV3D — CONTINUOUS 1-TAKE SURVIVAL POV DEMO ("Non-Scene" Showcase)
 *
 * Exercises all 6 Continuous Survival POV upgrades:
 *  1. Connected / Occlusion-Masked Multi-Zone Progression (Beach -> Vault -> Underwater -> Flooded City)
 *  2. Interactive Physical POV Action Modes (grab_hand, turn_valve, push_overhead, swim_stroke, grab_ledge)
 *  3. Cel-Shaded FX_KIT (Tsunami Wave Wall, Rising Water, Pressurized Leak Jets, Snell's Window Dome, Debris)
 *  4. Clean Color-Coded Survival Subtitles + locationStamp + recapChoice + Interactive Choice Ending Card
 *  5. Character Kit v2 (Non-stickman stylized cast with 1024px HD expressions)
 *  6. Underwater Low-Pass Muffling + Heartbeat + Rotor Stereo SFX (`sfx/build_sfx.py`)
 */

import * as THREE from 'three';
import {
  registerEnvironment,
  FX_KIT,
  toonMat,
  outlinedMesh,
  createPresetCharacterDef,
} from '../../src/index.js';

let _registered = false;
function registerDemoSets() {
  if (_registered) return;
  _registered = true;

  // SET A: Marlin Beach + Towering Tsunami Wall + Storm Vault Hatch
  registerEnvironment('demo_tsunami_beach', (b) => {
    b.defaults = { sky: 'twilight', weather: 'none', fog: [32, 130] };
    b.cam = { pos: [0, 1.56, 3.0], look: [0, 1.2, -6] };

    const sand = outlinedMesh(new THREE.PlaneGeometry(140, 140), toonMat(0xd4b68c, { steps: 1 }), { outline: 0, noInk: true });
    sand.rotation.x = -Math.PI * 0.5;
    b.add(sand);

    // Towering cel-shaded tsunami wall surging from horizon
    const wave = FX_KIT.createTsunamiWave({ width: 120, height: 24, depth: 16, id: 'beach_wave' });
    wave.group.position.set(0, 0, -42);
    b.prop('tsunami', wave.group, 0, 0, -42, 0);
    b.animators.push((t) => wave.update(t));

    // Storm Vault Hatch bunker embedded cleanly in sand (4-wall hollow rim so Sam stands inside!)
    const vault = new THREE.Group();
    const rimMat = toonMat(0x9ca3af, { steps: 2 });
    for (const [wx, wz, ww, wd] of [[0, -1.0, 2.2, 0.22], [0, 1.0, 2.2, 0.22], [-1.0, 0, 0.22, 1.9], [1.0, 0, 0.22, 1.9]]) {
      const wall = outlinedMesh(new THREE.BoxGeometry(ww, 0.72, wd), rimMat, { outline: 0.014, inkGroup: 'vault_rim' });
      wall.position.set(wx, 0.36, wz);
      vault.add(wall);
    }
    const lid = outlinedMesh(new THREE.BoxGeometry(1.9, 0.14, 1.9), toonMat(0x64748b, { steps: 2 }), { outline: 0.014, inkGroup: 'vault_lid' });
    lid.position.set(-1.15, 1.45, 0);
    lid.rotation.z = 1.15;
    vault.add(lid);
    const wheel = outlinedMesh(new THREE.TorusGeometry(0.28, 0.045, 10, 18), toonMat(0xdc2626, { steps: 2 }), { outline: 0.010, inkGroup: 'vault_wheel' });
    wheel.position.set(-1.02, 1.45, 0);
    wheel.rotation.y = Math.PI * 0.5;
    vault.add(wheel);
    b.prop('vault', vault, 0, 0, -4.4, 0);
    b.collider('vault', vault, { kind: 'interior_room', actorAllowedInside: ['sam'], cameraAllowedInside: true });
    return b.finish({
      defaults: { sky: 'twilight', weather: 'none', fog: [32, 130] },
      cam: { pos: [0, 1.56, 3.0], look: [0, 1.2, -6] },
    });
  });

  // SET B: Enclosed Storm Vault Interior (6 solid FrontSide walls + overhead hatch + wooden ladder + pressurized leaks)
  registerEnvironment('demo_flood_vault', (b) => {
    const wallMat = toonMat(0x6e5f52, { steps: 2 });
    const ceilMat = toonMat(0x52463c, { steps: 2 });
    const floorMat = toonMat(0x4b4139, { steps: 2 });
    const addWall = (w, h, d, x, y, z, mat, tag) => {
      const m = outlinedMesh(new THREE.BoxGeometry(w, h, d), mat, { outline: 0.012, inkGroup: tag });
      m.position.set(x, y, z);
      b.add(m);
    };
    addWall(3.6, 0.2, 3.6, 0, -0.1, 0, floorMat, 'v_floor');
    addWall(3.6, 0.2, 3.6, 0, 3.3, 0, ceilMat, 'v_ceil');
    addWall(3.6, 3.4, 0.2, 0, 1.6, -1.7, wallMat, 'v_back');
    addWall(3.6, 3.4, 0.2, 0, 1.6,  1.7, wallMat, 'v_front');
    addWall(0.2, 3.4, 3.6, -1.7, 1.6, 0, wallMat, 'v_left');
    addWall(0.2, 3.4, 3.6,  1.7, 1.6, 0, wallMat, 'v_right');

    // Yellow steel escape ladder mounted on right wall
    const ladMat = toonMat(0xd97706, { steps: 2 });
    for (const lz of [-0.65, -0.15]) {
      const rail = outlinedMesh(new THREE.CylinderGeometry(0.032, 0.032, 3.0, 10), ladMat, { outline: 0.008, inkGroup: 'v_lad' });
      rail.position.set(1.42, 1.55, lz);
      b.add(rail);
    }
    for (let r = 0; r < 7; r++) {
      const rung = outlinedMesh(new THREE.CylinderGeometry(0.024, 0.024, 0.54, 10), ladMat, { outline: 0.006, inkGroup: `v_rung_${r}` });
      rung.rotation.x = Math.PI * 0.5;
      rung.position.set(1.42, 0.42 + r * 0.40, -0.40);
      b.add(rung);
    }

    // Overhead round porthole + red lock wheel flush beneath ceiling
    const porthole = outlinedMesh(new THREE.TorusGeometry(0.38, 0.058, 10, 22), toonMat(0x1f2937, { steps: 2 }), { outline: 0.012, inkGroup: 'porthole' });
    porthole.rotation.x = Math.PI * 0.5;
    porthole.position.set(0, 3.16, -0.4);
    b.add(porthole);

    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.35, 22), new THREE.MeshBasicMaterial({ color: 0x3b8e8f }));
    glass.rotation.x = Math.PI * 0.5;
    glass.position.set(0, 3.15, -0.4);
    glass.userData.noInk = true;
    b.add(glass);

    const wheel = outlinedMesh(new THREE.TorusGeometry(0.26, 0.044, 10, 18), toonMat(0xdc2626, { steps: 2 }), { outline: 0.010, inkGroup: 'inner_wheel' });
    wheel.rotation.x = Math.PI * 0.5;
    b.prop('innerWheel', wheel, -0.68, 3.10, -0.4, 0);

    const leaks = FX_KIT.createWaterLeakJets({ id: 'vault_leaks' });
    b.add(leaks.group);
    b.animators.push((t) => leaks.update(t, 1.0));

    const water = FX_KIT.createRisingWater({ width: 3.3, depth: 3.3, opacity: 0.78, foamEdge: false });
    b.prop('floodWater', water.group, 0, 0.25, 0, 0);
    b.animators.push((t) => water.update(t));

    return b.finish({
      interior: true,
      defaults: { sky: 'night_clear', weather: 'none', fog: [6, 26] },
      cam: { pos: [0, 1.48, 0.7], look: [0, 2.2, -0.8] },
    });
  });

  // SET C: Underwater Seabed Escape (Snell's Window Dome auto-activated by beat.fx.underwater!)
  registerEnvironment('demo_underwater_escape', (b) => {
    const seabed = outlinedMesh(new THREE.PlaneGeometry(80, 80), toonMat(0x7c8a6c, { steps: 1 }), { outline: 0, noInk: true });
    seabed.rotation.x = -Math.PI * 0.5;
    b.add(seabed);

    const ring = FX_KIT.createFloatingDebris({ kind: 'life_ring', id: 'uw_ring' });
    b.prop('debrisRing', ring.group, -1.6, 1.8, -4.0, 0);
    const cooler = FX_KIT.createFloatingDebris({ kind: 'cooler', color: 0x2563eb, id: 'uw_cooler' });
    b.prop('debrisCooler', cooler.group, 1.5, 1.3, -3.4, 0);
    const umb = FX_KIT.createFloatingDebris({ kind: 'umbrella', color: 0xef4444, id: 'uw_umb' });
    b.prop('debrisUmb', umb.group, -2.4, 0.9, -5.8, 0);
    b.animators.push((t) => {
      ring.update(t, 1.8);
      cooler.update(t, 1.3);
      umb.update(t, 0.9);
    });

    return b.finish({
      defaults: { sky: 'day_crisp', weather: 'none', fog: [2, 18] },
      cam: { pos: [0, 1.2, 2.0], look: [0, 2.4, -3.5] },
    });
  });

  // SET D: Flooded City Surface + Second Tsunami + Floating Car Roof
  registerEnvironment('demo_flooded_city', (b) => {
    const ocean = FX_KIT.createRisingWater({ width: 180, depth: 180, opacity: 0.92, foamEdge: false });
    b.add(ocean.group);
    b.animators.push((t) => ocean.update(t, 0));

    // Floating yellow car roof refuge in foreground
    const carRoof = outlinedMesh(new THREE.BoxGeometry(1.9, 0.52, 2.8), toonMat(0xfacc15, { steps: 2 }), { outline: 0.016, inkGroup: 'yellow_car' });
    b.prop('carRoof', carRoof, 0, 0.16, -2.8, 0);

    // Distant second tsunami wave behind skyline on horizon
    const wave2 = FX_KIT.createTsunamiWave({ width: 150, height: 22, depth: 14, id: 'city_wave2' });
    wave2.group.position.set(0, 0, -68);
    b.add(wave2.group);
    b.animators.push((t) => wave2.update(t));

    // Flooded city skyline blocks around harbor
    const bldColors = [0x94a3b8, 0xfda4af, 0xbae6fd, 0xcbd5e1];
    const coords = [[-16, -26, 9, 22], [-6, -32, 8, 18], [9, -30, 9, 24], [19, -24, 8, 20]];
    coords.forEach(([x, z, w, h], idx) => {
      const bld = outlinedMesh(new THREE.BoxGeometry(w, h, 8), toonMat(bldColors[idx % bldColors.length], { steps: 2 }), { outline: 0.02, inkGroup: `city_bld_${idx}` });
      bld.position.set(x, h * 0.5 - 2, z);
      b.add(bld);
    });

    return b.finish({
      defaults: { sky: 'golden', weather: 'none', fog: [34, 150] },
      cam: { pos: [0, 1.35, 1.8], look: [0, 1.25, -5] },
    });
  });
}

registerDemoSets();

const CAST = [
  createPresetCharacterDef('male_casual', {
    id: 'sam',
    name: 'SAM',
    nameColor: '#fde047',
    captionColor: '#fde047',
    look: {
      outfit: 'tshirt',
      top: 0xdc2626,
      bottom: 0x1e293b,
      bottomStyle: 'shorts',
      hair: 'short',
      hairColor: 0x3b2a22,
    },
    pos: [0, -4.4],
    facing: 'camera',
  }),
];

let t = 0;
function beat(id, dur, spec) {
  const b = { id, start: t, end: t + dur, ...spec };
  t += dur;
  return b;
}

const beats = [
  beat('b1_sprint_hatch', 3.5, {
    world: { env: 'demo_tsunami_beach', sky: 'twilight' },
    pov: 'grab_hand',
    locationStamp: { title: 'MARLIN BEACH • 6:42 PM', sub: 'Miami • Part 2' },
    recapChoice: { kicker: 'YOU CHOSE', label: 'THE HATCH', bg: '#dc2626' },
    cam: {
      from: { pos: [0, 1.56, 2.2], look: [0, 1.28, -4.4] },
      to: { pos: [0, 1.48, -2.1], look: [0, 1.25, -4.4] },
      walk: 'run',
    },
    actors: {
      sam: { visible: true, pos: [0, 0.35, -4.4], facing: 'camera', emotion: 'scared', gesture: 'wave', look: 'camera' },
    },
    animate: [
      { prop: 'tsunami', from: { z: -46 }, to: { z: -30 }, ease: 'inQuad' },
    ],
    captions: [{ start: 0.2, end: 3.1, who: 'sam', text: 'GRAB MY HAND!' }],
  }),
  beat('b2_vault_flood', 4.0, {
    world: { env: 'demo_flood_vault', sky: 'night_clear' },
    transition: 'whip',
    transitionDur: 0.28,
    pov: 'push_overhead',
    locationStamp: null,
    recapChoice: null,
    fx: {
      waterRise: { from: 0.05, to: 1.0, ease: 'inCubic' },
      underwater: { from: 0.0, to: 0.92, ease: 'inCubic' },
      underwaterDome: false,
    },
    cam: {
      from: { pos: [0, 1.44, 0.65], look: [0, 2.75, -0.4], shake: 0.35 },
      to: { pos: [0, 1.66, 0.35], look: [0, 3.05, -0.4], shake: 0.55 },
    },
    actors: {
      sam: { visible: true, pos: [0.68, 0, -0.35], facing: 'camera', emotion: 'scared', gesture: 'arms_up', look: [0, 3.1, -0.4] },
    },
    animate: [
      { prop: 'floodWater', from: { y: 0.25 }, to: { y: 2.15 }, ease: 'inQuad' },
      { prop: 'innerWheel', from: { ry: 0 }, to: { ry: 4.2 }, ease: 'inOutCubic' },
    ],
    captions: [
      { start: 0.2, end: 1.9, who: 'alex', color: '#ffffff', text: "It won't open!" },
      { start: 2.0, end: 3.6, who: 'sam', text: 'PUSH!' },
    ],
  }),
  beat('b3_underwater_swim', 4.0, {
    world: { env: 'demo_underwater_escape', sky: 'day_crisp' },
    transition: 'submerge',
    transitionDur: 0.35,
    pov: 'swim_stroke',
    fx: { underwater: 1.0 },
    cam: {
      from: { pos: [0, 1.15, 2.2], look: [0, 2.1, -3.5] },
      to: { pos: [0, 2.85, -1.6], look: [0, 3.8, -5.0] },
    },
    actors: {
      sam: { visible: true, pos: [0.55, 1.2, -3.6], facing: 'camera', emotion: 'surprised', gesture: 'reach_both', look: 'camera' },
    },
    captions: [],
  }),
  beat('b4_surface_city', 4.0, {
    world: { env: 'demo_flooded_city', sky: 'golden' },
    transition: 'breach',
    transitionDur: 0.35,
    pov: 'grab_ledge',
    fx: { underwater: 0 },
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [0, 1.38, -0.35], look: [0.45, 1.65, -2.8] },
        { t: 0.45, pos: [0, 1.48, -0.85], look: [0.35, 1.95, -5.5] },
        { t: 1.0, pos: [0, 1.48, -0.85], look: [0, 3.4, -22], ease: 'inOutCubic' },
      ],
    },
    actors: {
      sam: { visible: true, pos: [0.45, 0.42, -2.8], facing: 'camera', emotion: 'scared', gesture: 'point', look: [0, 5.5, -55] },
    },
    captions: [
      { start: 0.2, end: 1.8, who: 'sam', text: 'ALEX! HERE!' },
      { start: 2.0, end: 3.8, who: 'sam', text: "ANOTHER ONE'S COMING!" },
    ],
  }),
  beat('b5_choice_card', 1.2, {
    world: { env: 'demo_flooded_city', sky: 'golden' },
    pov: 'none',
    blur: 0.45,
    cam: {
      from: { pos: [0, 1.48, -0.85], look: [0, 3.4, -22] },
      to: { pos: [0, 1.48, -0.85], look: [0, 3.4, -22] },
    },
    actors: {
      sam: { visible: true, pos: [0.45, 0.42, -2.8], facing: 'camera', emotion: 'scared', gesture: 'point' },
    },
    choiceUI: {
      kicker: 'PART 3 • YOU DECIDE',
      title: 'WHAT WOULD\nYOU DO?',
      optionA: { label: 'BOAT' },
      orLabel: 'OR',
      optionB: { label: 'HELICOPTER' },
      colorA: '#2563eb',
      colorB: '#dc2626',
      footer: 'Comment below ↓',
    },
    captions: [],
  }),
];

export default {
  id: '_continuous-pov-demo',
  title: 'Continuous 1-Take Survival POV Demo',
  duration: t,
  fov: 120,
  captionStyle: 'survival',
  captionY: 0.74,
  post: {
    supersample: 2.05,
    inkSupersample: 2.50,
    fisheye: 1.38,
    ink: { width: 2.15 },
  },
  cast: CAST,
  beats,
};
