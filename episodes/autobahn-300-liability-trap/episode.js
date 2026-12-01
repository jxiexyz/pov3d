/**
 * 300 KM/H ON THE AUTOBAHN HAS A HIDDEN CATCH (v3 ZERO-COLLISION PHYSICS STUDIO EDITION)
 * 68.417s @ 24fps = 1642 frames
 * Full 3-Agent POV3D Studio Production (1080x1920 v3 Anti-Burik HD on Google Colab Tesla T4):
 *   - Closed GT3 Supercar Coupe Cockpit (full headliner, A/B pillars, roll-bar, door cards — zero open roof!)
 *   - ZERO floating windshield HUD — all speed/RPM/130 ADV built cleanly into Porsche-style 3-dial dash + center nav!
 *   - Sculpted 5-finger Alex MC steering hands + analog watch + downward sleeves + racing bucket seats
 *   - Unified Newtonian physical Autobahn velocity (`81.7 -> 83.9 -> 36.1 m/s`) locking road, lamps, trees & ALL hero gantries 1:1!
 *   - 100% Zero-Collision / Zero-Ghosting / Zero-Teleport Vehicle Physics verified across ALL 1,642 frames by the POV3D Spatial Audit Harness!
 */

import { registerCustomScenes } from './scene.js';
import { LIPSYNC } from './lipsync.js';
import { buildLaneChangeKeys, clampSafeFollowZ } from '../../src/world/vehicle-cockpit-kit.js';

registerCustomScenes();

const CAST = [
  {
    id: 'lukas',
    name: 'LUKAS',
    speakerBg: '#dc2626',
    look: {
      body: 'adult',
      hair: 'spiky',
      hairColor: 0x1c1715,
      skin: 0xf2c6a0,
      outfit: 'hoodie',
      top: 0xdc2626,
      bottom: 0x1e293b,
      shoes: 0xf8fafc,
      accessory: 'glasses',
      eyeStyle: 'anime',
      eyeColor: 0x2a1d15,
    },
    pos: [0.60, 0.04],
    facing: -162,
  },
  {
    id: 'officer_weber',
    name: 'OFFICER WEBER',
    speakerBg: '#0284c7',
    look: {
      body: 'adult',
      hair: 'short',
      hairColor: 0x3b3026,
      skin: 0xebc09c,
      outfit: 'uniform',
      top: 0xd9f99d,
      bottom: 0x0f172a,
      shoes: 0x111827,
      accessory: null,
      eyeStyle: 'anime',
      eyeColor: 0x1e3a5f,
    },
    pos: [2.20, -0.45],
    facing: -110,
  },
];

function relCaps(beatStart, list) {
  return list.map(([s, e, who, text]) => ({
    start: Math.max(0, +(s - beatStart).toFixed(2)),
    end: Math.max(0.1, +(e - beatStart).toFixed(2)),
    who,
    text,
  }));
}

// Physical lane centers (zero lateral overlap across all 3 Autobahn A5 lanes):
//   Fast Left Lane (Player GT3): x =  0.00  (span [-1.25 .. +1.45])
//   Middle Lane (Hatchback/Polizei): x = +2.75..2.95 (span [+1.68 .. +3.89])
//   Right Truck Lane (LKW Trucks): x = +5.90  (span [+4.67 .. +7.13])
const NEAR_MISS_Z = clampSafeFollowZ(-5.60, -2.70, 2.27, 0.55); // guaranteed >= 55cm bumper clearance!

// Explicit full-state reset for EVERY animated prop on EVERY beat -> 100% BIT-IDENTICAL DETERMINISM!
function fullPropState(spdKey, navAlert, overrides = {}) {
  const defaults = {
    cockpitRoot: { from: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 }, to: { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 } },
    steeringWheel: { from: { rz: 0 }, to: { rz: 0 } },
    paddleR: { from: { z: -0.045 }, to: { z: -0.045 } },
    passWindowGlass: { from: { y: 1.22 }, to: { y: 1.22 } },
    // Off-duty traffic defaults to hidden cleanly so inactive vehicles NEVER collide or pop in!
    truck1: { visible: false, from: { x: 5.9, z: -155 }, to: { x: 5.9, z: -155 } },
    truck2: { visible: false, from: { x: 5.9, z: -185 }, to: { x: 5.9, z: -185 } },
    hatchbackCar: { visible: false, from: { x: 2.75, z: -135, ry: 0 }, to: { x: 2.75, z: -135, ry: 0 } },
    polizeiCar: { visible: false, from: { x: 2.95, z: 28, ry: 0 }, to: { x: 2.95, z: 28, ry: 0 } },
    speedStreaks: { visible: true },
  };
  const merged = { ...defaults, ...overrides };
  const list = [
    { prop: 'spd294', visible: spdKey === 'spd294' },
    { prop: 'spd294Alert', visible: spdKey === 'spd294Alert' },
    { prop: 'spd302', visible: spdKey === 'spd302' },
    { prop: 'spdAbs', visible: spdKey === 'spdAbs' },
    { prop: 'spd130', visible: spdKey === 'spd130' },
    { prop: 'navNormal', visible: !navAlert },
    { prop: 'navAlert130', visible: !!navAlert },
  ];
  for (const [prop, spec] of Object.entries(merged)) {
    list.push({ prop, ...spec });
  }
  return list;
}

const beats = [
  // ── b01 (0.00–5.49): HOOK — Screaming down twilight Autobahn A5 at 294 km/h ──
  {
    id: 'b01_hook',
    start: 0.0,
    end: 5.49,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -168, look: [0, 1.2, -20], gesture: 'cheer', emotion: 'excited' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spd294', false, {
      steeringWheel: { from: { rz: 0.03 }, to: { rz: -0.04 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      truck1: { visible: true, from: { x: 5.9, z: -115 }, to: { x: 5.9, z: 26 }, start: 0.0, end: 1.0, ease: 'linear' },
      truck2: { visible: true, from: { x: 5.9, z: -182 }, to: { x: 5.9, z: -42 }, start: 0.0, end: 1.0, ease: 'linear' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.15, 0.20], look: [-0.46, 0.99, -0.65] },
        { t: 0.32, pos: [-0.46, 1.19, 0.26], look: [-0.25, 1.10, -22.0], ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.45, 1.19, 0.26], look: [-0.20, 1.10, -24.0], ease: 'outSine' },
      ],
      shake: 0.14,
      handheld: 0.20,
    },
    fx: { fadeIn: 0.22 },
    captions: relCaps(0.0, [
      [0.25, 1.66, 'alex', 'Two *ninety-four.*'],
      [1.66, 3.43, 'alex', 'On a *public* highway.'],
      [3.43, 5.27, 'alex', "And *nobody's* braking."],
    ]),
  },

  // ── b02 (5.49–12.34): SETUP — Zeichen 282 gantry BLASTS overhead, truck2 continues seamlessly past Lukas! ──
  {
    id: 'b02_unrestricted',
    start: 5.49,
    end: 12.34,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: 'camera', gesture: 'point_up', emotion: 'happy' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spd294', false, {
      steeringWheel: { from: { rz: -0.03 }, to: { rz: 0.04 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      // Continuous from b01 (-42 -> +28 behind us, zero jump!)
      truck2: { visible: true, from: { x: 5.9, z: -42 }, to: { x: 5.9, z: 28 }, start: 0.0, end: 1.0, ease: 'linear' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.19, 0.26], look: [-0.30, 1.55, -24.0] },
        { t: 0.28, pos: [-0.46, 1.19, 0.26], look: [-0.25, 2.20, -18.0], ease: 'outCubic' },
        { t: 0.44, pos: [-0.36, 1.18, -0.18], look: [0.60, 0.95, 0.04], ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.34, 1.18, -0.16], look: [0.60, 0.95, 0.04], ease: 'outSine' },
      ],
      shake: 0.12,
      handheld: 0.18,
    },
    captions: relCaps(5.49, [
      [5.72, 6.96, 'lukas', 'Zero *speed limit!*'],
      [6.96, 8.43, 'lukas', 'If anybody pulls out'],
      [8.43, 9.60, 'lukas', 'in front of us,'],
      [9.60, 11.45, 'lukas', "that's *a hundred percent*"],
      [11.45, 12.09, 'lukas', 'on *them!*'],
    ]),
  },

  // ── b03a (12.34–16.16): CLUE PLANT — Blue 130 gantry blasts overhead + dash chimes 130 ADV! ──
  {
    id: 'b03a_clue_130',
    start: 12.34,
    end: 16.16,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: [0, 3.2, -16], gesture: 'idle', emotion: 'smirk' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spd294Alert', true, {
      steeringWheel: { from: { rz: 0.03 }, to: { rz: -0.02 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      // Fresh truck enters cleanly from distant twilight fog (-148 -> -62)
      truck1: { visible: true, from: { x: 5.9, z: -148 }, to: { x: 5.9, z: -62 }, start: 0.0, end: 1.0, ease: 'linear' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.45, 1.19, 0.24], look: [-0.28, 1.55, -24.0] },
        { t: 0.56, pos: [-0.45, 1.19, 0.22], look: [-0.30, 1.90, -18.0], ease: 'outCubic' },
        { t: 0.78, pos: [-0.44, 1.14, 0.16], look: [-0.36, 0.96, -0.64], ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.44, 1.14, 0.16], look: [-0.36, 0.96, -0.64], ease: 'outSine' },
      ],
      shake: 0.10,
      handheld: 0.16,
    },
    captions: relCaps(12.34, [
      [12.59, 13.45, 'alex', '*Wait...*'],
      [13.45, 14.79, 'alex', "why'd the dash"],
      [14.79, 16.01, 'alex', 'just chime *130?*'],
    ]),
  },

  // ── b03b (16.16–21.05): LUKAS BRUSHES IT OFF — truck1 passes cleanly, truck2 approaches far ahead ──
  {
    id: 'b03b_lukas_brushoff',
    start: 16.16,
    end: 21.05,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: 'camera', gesture: 'shrug', emotion: 'smirk' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spd294Alert', true, {
      // Continuous from b03a (-62 -> +28 behind us); truck2 enters far ahead in fog (-168 -> -96, >90m gap!)
      truck1: { visible: true, from: { x: 5.9, z: -62 }, to: { x: 5.9, z: 28 }, start: 0.0, end: 1.0, ease: 'linear' },
      truck2: { visible: true, from: { x: 5.9, z: -168 }, to: { x: 5.9, z: -96 }, start: 0.0, end: 1.0, ease: 'linear' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.36, 1.18, -0.18], look: [0.60, 0.95, 0.04] },
        { t: 0.76, pos: [-0.34, 1.18, -0.16], look: [0.60, 0.95, 0.04], ease: 'inOutSine' },
        { t: 1.0, pos: [-0.46, 1.19, 0.26], look: [-0.22, 1.08, -20.0], ease: 'inOutCubic' },
      ],
      shake: 0.10,
      handheld: 0.16,
    },
    captions: relCaps(16.16, [
      [16.31, 17.18, 'lukas', '*Relax.*'],
      [17.18, 18.62, 'lukas', "That blue sign's"],
      [18.62, 20.78, 'lukas', 'just a *polite* suggestion.'],
    ]),
  },

  // ── b04 (21.05–27.09): ESCALATION 302 KM/H — Middle-lane hatchback closes cleanly with +90cm gap to right-lane truck2! ──
  {
    id: 'b04_escalation_302',
    start: 21.05,
    end: 27.09,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -168, look: [0, 1.2, -26], gesture: 'hold', emotion: 'determined' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spd302', true, {
      paddleR: { from: { z: -0.045 }, to: { z: -0.022 }, start: 0.06, end: 0.18, ease: 'outCubic' },
      steeringWheel: { from: { rz: -0.02 }, to: { rz: 0.03 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      // Continuous right-lane truck2 (-96 -> -26, left edge x = 4.67 -> huge clearance from middle-lane hatchback!)
      truck2: { visible: true, from: { x: 5.9, z: -96 }, to: { x: 5.9, z: -26 }, start: 0.0, end: 1.0, ease: 'linear' },
      // Hatchback enters smoothly in middle lane (x = 2.75 -> 2.25, right edge <= 3.82 < 4.67!)
      hatchbackCar: {
        visible: true,
        from: { x: 2.75, z: -118, ry: 0.0 },
        to: { x: 2.25, z: -17.0, ry: 0.06 },
        start: 0.0,
        end: 1.0,
        ease: 'inQuad',
      },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.14, 0.16], look: [-0.46, 0.98, -0.62], fov: 118 },
        { t: 0.34, pos: [-0.46, 1.19, 0.26], look: [-0.15, 1.06, -24.0], fov: 126, ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.46, 1.19, 0.24], look: [0.25, 1.02, -22.0], fov: 128, ease: 'inQuad' },
      ],
      shake: 0.20,
      handheld: 0.22,
    },
    captions: relCaps(21.05, [
      [21.33, 22.84, 'alex', '*Three hundred two.*'],
      [22.84, 24.00, 'alex', 'At this speed'],
      [24.00, 25.82, 'alex', 'we cross a *football field*'],
      [25.82, 26.84, 'alex', 'every second.'],
    ]),
  },

  // ── b05 (27.09–31.98): NEAR MISS — Hatchback swerves into fast lane; Alex slams ABS brakes inches from its bumper! ──
  {
    id: 'b05_near_miss',
    start: 27.09,
    end: 31.98,
    genre: 'action',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -168, look: [0, 1.1, -9], gesture: 'scared', emotion: 'scared' },
      officer_weber: { visible: false, pos: [2.20, 18.0], pose: 'sit' },
    },
    animate: fullPropState('spdAbs', true, {
      // Multi-keyframe cut-in maneuver stopping strictly at NEAR_MISS_Z (-5.60 -> 63cm clear of GT3 hood!)
      hatchbackCar: {
        visible: true,
        keys: [
          { t: 0.0,  x: 2.25,  z: -17.0,           ry: 0.06 },
          { t: 0.28, x: 0.90,  z: -9.8,            ry: 0.24, ease: 'inOutSine' },
          { t: 0.62, x: -0.25, z: NEAR_MISS_Z,     ry: 0.04, ease: 'outCubic' },
          { t: 1.0,  x: -0.25, z: NEAR_MISS_Z - 0.3, ry: 0.00, ease: 'outSine' },
        ],
      },
      // Continuous right-lane truck2 (-26 -> +24 behind us)
      truck2: { visible: true, from: { x: 5.9, z: -26 }, to: { x: 5.9, z: 24 }, start: 0.0, end: 0.85, ease: 'linear' },
      cockpitRoot: { from: { x: 0, y: 0, rx: 0, rz: 0 }, to: { x: 0, y: -0.04, rx: -0.032, rz: 0.04 }, start: 0.15, end: 0.72, ease: 'outCubic' },
      steeringWheel: { from: { rz: 0.02 }, to: { rz: 0.32 }, start: 0.15, end: 0.65, ease: 'outBack' },
      // Polizei approaches from behind in middle lane
      polizeiCar: { visible: true, from: { x: 2.95, z: 28 }, to: { x: 2.95, z: 14 }, start: 0.45, end: 1.0, ease: 'linear' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.19, 0.24], look: [0.15, 1.02, -12.0], fov: 126 },
        { t: 0.50, pos: [-0.46, 1.24, 0.18], look: [-0.25, 0.96, -5.6], fov: 128, roll: -0.05, ease: 'outCubic' },
        { t: 1.0, pos: [-0.46, 1.20, 0.24], look: [-0.25, 1.06, -9.0], fov: 124, roll: -0.02, ease: 'outSine' },
      ],
      shake: 0.44,
      handheld: 0.34,
    },
    fx: { flash: [{ at: 0.55, color: 0xfef3c7, dur: 0.12 }, { at: 0.95, color: 0xfef3c7, dur: 0.10 }] },
    captions: relCaps(27.09, [
      [27.34, 28.22, 'lukas', '*Watch out!*'],
      [28.22, 30.18, 'lukas', "He didn't even *signal!*"],
      [30.18, 31.81, 'lukas', '*Brake, brake, brake!*'],
    ]),
  },

  // ── b06 (31.98–38.60): POLIZEI PULL-UP — Hatchback swerves RIGHT back to middle lane & pulls away AHEAD (ZERO ghost-through!) ──
  {
    id: 'b06_polizei_pullup',
    start: 31.98,
    end: 38.60,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: 'actor:officer_weber', gesture: 'scared', emotion: 'worried' },
      // Officer Weber arrives cleanly inside Polizei patrol car (never floating in mid-air before cruiser pulls alongside!)
      officer_weber: {
        visible: true,
        pos: [2.20, -0.45],
        path: [[2.20, 14.0], [2.20, -0.45]],
        pathStart: 0.05,
        pathEnd: 0.65,
        pose: 'sit',
        facing: -110,
        look: 'camera',
        gesture: 'idle',
        emotion: 'neutral',
      },
    },
    animate: fullPropState('spdAbs', false, {
      cockpitRoot: { from: { x: 0, y: -0.04, rx: -0.032, rz: 0.04 }, to: { x: 0, y: 0, rx: 0, rz: 0 }, start: 0.0, end: 0.35, ease: 'outCubic' },
      steeringWheel: { from: { rz: 0.32 }, to: { rz: 0.0 }, start: 0.0, end: 0.35, ease: 'outCubic' },
      // FIXED REAL PHYSICS: As Alex brakes down to 130 km/h, startled hatchback swerves RIGHT out of our lane
      // into the middle lane (x: -0.25 -> +2.75) while STAYING STRICTLY AHEAD (z: -5.9 -> -14.5 -> -72.0)!
      // NEVER phases through our hood/windshield, and stays far ahead of approaching Polizei (z: +14 -> -0.48)!
      hatchbackCar: {
        visible: true,
        keys: buildLaneChangeKeys({
          fromX: -0.25,
          toX: 2.75,
          fromZ: NEAR_MISS_Z - 0.3,
          midZ: -14.5,
          toZ: -72.0,
          splitT: 0.34,
          fromRy: 0.0,
          toRy: 0.0,
          maxYaw: 0.22,
          ease1: 'inOutCubic',
          ease2: 'inQuad',
        }),
      },
      polizeiCar: { visible: true, from: { x: 2.95, z: 14.0 }, to: { x: 2.95, z: -0.48 }, start: 0.05, end: 0.65, ease: 'outCubic' },
      passWindowGlass: { from: { y: 1.22 }, to: { y: 0.64 }, start: 0.60, end: 0.96, ease: 'inOutCubic' },
      speedStreaks: { visible: false },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.19, 0.26], look: [-0.25, 1.12, -14.0] },
        { t: 0.32, pos: [-0.46, 1.19, 0.26], look: [0.02, 1.49, -0.76], ease: 'inOutCubic' },
        { t: 0.64, pos: [-0.34, 1.18, -0.18], look: [0.60, 0.96, 0.04], ease: 'inOutCubic' },
        { t: 1.0, pos: [0.24, 1.26, -0.42], look: 'actor:officer_weber', ease: 'inOutCubic' },
      ],
      shake: 0.08,
      handheld: 0.18,
    },
    captions: relCaps(31.98, [
      [32.16, 34.18, 'alex', 'Missed him *by inches.*'],
      [34.18, 35.56, 'alex', 'And *great...*'],
      [35.56, 38.30, 'alex', '*Polizei* right next to us.'],
    ]),
  },

  // ── b07 (38.60–45.60): TWIST REVEAL — Officer Weber cleanly framed; hatchback fades away far ahead ──
  {
    id: 'b07_twist_liability',
    start: 38.60,
    end: 45.60,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: false, pos: [0.60, 0.04], pose: 'sit' },
      officer_weber: { visible: true, pos: [2.20, -0.45], pose: 'sit', facing: -108, look: 'camera', gesture: 'talk', emotion: 'determined' },
    },
    animate: fullPropState('spd130', true, {
      passWindowGlass: { from: { y: 0.64 }, to: { y: 0.64 } },
      // Continuous from b06 (-72 -> -155 vanishing into twilight horizon, zero teleport!)
      hatchbackCar: { visible: true, from: { x: 2.75, z: -72.0, ry: 0 }, to: { x: 2.75, z: -155.0, ry: 0 }, start: 0.0, end: 1.0, ease: 'linear' },
      polizeiCar: { visible: true, from: { x: 2.95, z: -0.48 }, to: { x: 2.95, z: -0.54 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      truck1: { visible: true, from: { x: 6.1, z: -128 }, to: { x: 6.1, z: -48 }, start: 0.0, end: 1.0, ease: 'linear' },
      speedStreaks: { visible: false },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [0.26, 1.26, -0.42], look: 'actor:officer_weber' },
        { t: 0.55, pos: [0.32, 1.27, -0.46], look: 'actor:officer_weber', ease: 'inOutSine' },
        { t: 1.0, pos: [0.28, 1.26, -0.44], look: 'actor:officer_weber', ease: 'outSine' },
      ],
      shake: 0.04,
      handheld: 0.15,
    },
    captions: relCaps(38.60, [
      [38.90, 39.88, 'officer_weber', 'No *ticket.*'],
      [39.88, 41.48, 'officer_weber', 'Three-oh-two is *legal.*'],
      [41.48, 42.90, 'officer_weber', "But if you'd hit him,"],
      [42.90, 44.20, 'officer_weber', 'courts still hand you'],
      [44.20, 45.27, 'officer_weber', '*thirty percent.*'],
    ]),
  },

  // ── b08 (45.60–53.01): CLUE PAYOFF — Officer Weber points up to Blue 130 gantry @ 130 km/h! ──
  {
    id: 'b08_clue_payoff',
    start: 45.60,
    end: 53.01,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: false, pos: [0.60, 0.04], pose: 'sit' },
      officer_weber: { visible: true, pos: [2.20, -0.45], pose: 'sit', facing: -108, look: 'camera', gesture: 'point_up', emotion: 'determined' },
    },
    animate: fullPropState('spd130', true, {
      passWindowGlass: { from: { y: 0.64 }, to: { y: 0.64 } },
      // Continuous right-lane truck1 (-48 -> +26 behind us, zero jump!)
      truck1: { visible: true, from: { x: 6.1, z: -48 }, to: { x: 6.1, z: 26 }, start: 0.0, end: 1.0, ease: 'linear' },
      polizeiCar: { visible: true, from: { x: 2.95, z: -0.54 }, to: { x: 2.95, z: -0.48 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      speedStreaks: { visible: false },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [0.28, 1.26, -0.44], look: 'actor:officer_weber' },
        { t: 0.22, pos: [-0.42, 1.19, 0.24], look: [-0.25, 2.05, -22.0], ease: 'inOutCubic' },
        { t: 0.56, pos: [-0.44, 1.14, 0.16], look: [-0.36, 0.96, -0.64], ease: 'inOutCubic' },
        { t: 0.80, pos: [0.28, 1.26, -0.44], look: 'actor:officer_weber', ease: 'inOutCubic' },
        { t: 1.0, pos: [0.28, 1.26, -0.44], look: 'actor:officer_weber', ease: 'outSine' },
      ],
      shake: 0.04,
      handheld: 0.15,
    },
    captions: relCaps(45.60, [
      [45.92, 47.70, 'officer_weber', 'Past that *blue 130 sign,*'],
      [47.70, 48.92, 'officer_weber', 'your crash stops'],
      [48.92, 50.36, 'officer_weber', 'being *unavoidable.*'],
      [50.36, 51.35, 'officer_weber', 'You pay for'],
      [51.35, 52.71, 'officer_weber', 'his *bumper* too.'],
    ]),
  },

  // ── b09a (53.01–60.20): PAYOFF — Polizei pulls ahead, window rolls up, stunned Lukas in racing bucket seat! ──
  {
    id: 'b09a_lukas_stunned',
    start: 53.01,
    end: 60.20,
    genre: 'comedy',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: 'camera', gesture: 'shrug', emotion: 'surprised' },
      officer_weber: { visible: false, pos: [2.20, -18.0], pose: 'sit' },
    },
    animate: fullPropState('spd130', true, {
      polizeiCar: { visible: true, from: { x: 2.95, z: -0.48 }, to: { x: 2.65, z: -34.0 }, start: 0.0, end: 0.72, ease: 'inQuad' },
      passWindowGlass: { from: { y: 0.64 }, to: { y: 1.22 }, start: 0.12, end: 0.48, ease: 'inOutCubic' },
      speedStreaks: { visible: false },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.30, 1.20, 0.22], look: [1.4, 1.15, -8.0] },
        { t: 0.30, pos: [-0.36, 1.18, -0.18], look: [0.60, 0.95, 0.04], ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.36, 1.18, -0.18], look: [0.60, 0.95, 0.04], ease: 'outSine' },
      ],
      shake: 0.03,
      handheld: 0.14,
    },
    captions: relCaps(53.01, [
      [53.31, 54.40, 'lukas', '*Wait...*'],
      [54.40, 55.66, 'lukas', 'so flying at'],
      [55.66, 57.88, 'lukas', '*three hundred* is legal,'],
      [57.88, 59.95, 'lukas', "but *getting hit* isn't?"],
    ]),
  },

  // ── b09b (60.20–65.78): PUNCHLINE — Clean 130 KM/H cruise on twilight Autobahn ──
  {
    id: 'b09b_alex_130_cruise',
    start: 60.20,
    end: 65.78,
    genre: 'comedy',
    pov: 'none',
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: [-0.46, 0.98, -0.62], gesture: 'facepalm', emotion: 'blank' },
      officer_weber: { visible: false, pos: [2.20, -35.0], pose: 'sit' },
    },
    animate: fullPropState('spd130', true, {
      steeringWheel: { from: { rz: 0.02 }, to: { rz: -0.02 }, start: 0.0, end: 1.0, ease: 'inOutSine' },
      polizeiCar: { visible: true, from: { x: 2.65, z: -34.0 }, to: { x: 2.40, z: -78.0 }, start: 0.0, end: 1.0, ease: 'linear' },
      speedStreaks: { visible: false },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0, pos: [-0.46, 1.14, 0.16], look: [-0.46, 0.98, -0.62], fov: 116 },
        { t: 0.52, pos: [-0.46, 1.19, 0.26], look: [-0.20, 1.12, -22.0], fov: 124, ease: 'inOutCubic' },
        { t: 1.0, pos: [-0.46, 1.19, 0.26], look: [-0.20, 1.12, -22.0], fov: 124, ease: 'outSine' },
      ],
      shake: 0.02,
      handheld: 0.14,
    },
    captions: relCaps(60.20, [
      [60.45, 62.12, 'alex', '*One-thirty* it is.'],
      [62.12, 63.78, 'alex', 'My *insurance guy*'],
      [63.78, 65.23, 'alex', 'just exhaled.'],
    ]),
  },

  // ── b10 (65.78–68.42): INTERACTIVE A/B CHOICE ENDING ──
  {
    id: 'b10_choice_ui',
    start: 65.78,
    end: 68.42,
    genre: 'action',
    pov: 'none',
    blur: 0.78,
    world: { env: 'autobahn_gt_cockpit', sky: 'twilight', fog: [26, 155] },
    actors: {
      lukas: { visible: true, pos: [0.60, 0.04], pose: 'sit', facing: -162, look: 'camera', gesture: 'idle', emotion: 'surprised' },
      officer_weber: { visible: false, pos: [2.20, -65.0], pose: 'sit' },
    },
    animate: fullPropState('spd130', true, {
      polizeiCar: { visible: true, from: { x: 2.40, z: -78.0 }, to: { x: 2.40, z: -92.0 }, start: 0.0, end: 1.0, ease: 'linear' },
      speedStreaks: { visible: false },
    }),
    cam: {
      from: { pos: [-0.46, 1.19, 0.26], look: [-0.20, 1.12, -22.0] },
      to:   { pos: [-0.46, 1.19, 0.26], look: [-0.20, 1.12, -22.0] },
      handheld: 0.0,
    },
    choiceUI: {
      title: 'GERMAN AUTOBAHN A5\nLegal at 300 km/h, or smart at 130?',
      optionA: { key: 'A', label: 'Send 300 km/h & Trust My Reflexes' },
      optionB: { key: 'B', label: 'Cruise 130 km/h & Keep Legal Cover' },
      footer: 'COMMENT A OR B ▼',
    },
    captions: [],
  },
];

export default {
  id: 'autobahn-300-liability-trap',
  stageId: 'universal',
  title: '300 km/h on the Autobahn Has a Hidden Catch',
  duration: 68.417,
  genre: 'action',
  lipsync: LIPSYNC,
  fov: 124,
  post: {
    supersample: 2.05,
    inkSupersample: 2.50,
    fisheye: 1.44,
    ink: { width: 2.15, strength: 1.0, color: 0x16151d },
  },
  mood: {
    lights: {
      hemiSky: 0xffd7c4,
      hemiGround: 0x2f3854,
      hemi: 1.22,
      keyColor: 0xffc694,
      key: 1.04,
      rimColor: 0x38bdf8,
      rim: 0.65,
      practical: 1.38,
    },
    fog: { scale: 1.0, color: 0x332b52 },
    grade: {
      exposure: 1.06,
      contrast: 1.08,
      saturation: 1.12,
      temperature: 0.06,
      lift: [0.012, 0.012, 0.026],
      vignette: 0.04,
      grain: 0.0,
      bloom: 0.09,
    },
    caption: { style: 'bold', highlight: '#fde047' },
  },
  world: {
    env: 'autobahn_gt_cockpit',
    sky: 'twilight',
    fog: [26, 155],
  },
  cast: CAST,
  beats,
};
