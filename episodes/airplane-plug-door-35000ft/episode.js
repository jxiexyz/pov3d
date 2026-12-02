/**
 * WHY NOBODY CAN OPEN AN AIRPLANE DOOR AT 35,000 FEET — 81.94s @ 24fps = 1967 frames
 * Full 3-Agent POV3D Studio Production built on the upgraded POV3D AI Studio Foundation & Harness:
 *   - Brand-new bespoke Closed Pressurized Airliner Exit-Row Cabin (src/world/aircraft-cabin-kit.js + scene.js)
 *   - Hero Beveled Aerospace Plug Door + rotating red lever + 3D outward air-pressure force arrows
 *   - Rolling stainless-steel galley service cart + walking Chief Purser Marcus + seated Exit Row companion Chloe
 *   - Sculpted 5-finger Alex MC reach hand + analog wristwatch + downward bomber sleeve
 *   - 100% Verified by POV3D 24fps Hard-Fail Spatial Collision, Style & Determinism Harness!
 */

import { registerCustomScenes } from './scene.js';
import { LIPSYNC } from './lipsync.js';
import { aimPovArmFromCamera } from '../../src/world/vehicle-cockpit-kit.js';

registerCustomScenes();

const CAST = [
  {
    id: 'chloe',
    name: 'CHLOE',
    speakerBg: '#e11d48',
    look: {
      body: 'adult',
      hair: 'bob',
      hairColor: 0x261a14,
      skin: 0xf4c9a4,
      outfit: 'hoodie',
      top: 0xf43f5e,         // bright coral-pink travel cardigan popping against navy seats!
      bottom: 0x1e293b,
      shoes: 0xf8fafc,
      accessory: null,
      eyeStyle: 'anime',
      eyeColor: 0x2b1d14,
    },
    pos: [-0.52, 0.22],
    facing: -170,            // Seated forward inside Exit Row 14B (backrest strictly behind at z+0.27!)
  },
  {
    id: 'marcus',
    name: 'PURSER MARCUS',
    speakerBg: '#0284c7',
    look: {
      body: 'adult',
      hair: 'short',
      hairColor: 0x2f2720,
      skin: 0xe6b992,
      outfit: 'uniform',
      top: 0x1e3a8a,         // crisp navy airline Chief Purser uniform!
      bottom: 0x0f172a,
      shoes: 0x111827,
      accessory: 'glasses',
      eyeStyle: 'anime',
      eyeColor: 0x1e3a5f,
    },
    pos: [0.62, -5.60],
    facing: 0,               // Walks down center aisle (+Z) cleanly ahead of the galley cart!
  },
];

// Explicit full-state reset for EVERY animated prop on EVERY beat -> 100% BIT-IDENTICAL DETERMINISM!
function fullPropState(panelKey, overrides = {}) {
  const defaults = {
    doorLever: { from: { rz: 0 }, to: { rz: 0 } },
    pressureArrows: { visible: false, from: { x: -1.72, y: 0, z: -1.15 }, to: { x: -1.72, y: 0, z: -1.15 } },
    galleyCart: { visible: true, from: { x: 0.64, z: -2.35 }, to: { x: 0.64, z: -2.35 } },
    alexReachHand: {
      visible: false,
      from: { x: -1.42, y: 0.98, z: -0.45, rx: 0.18, ry: 0.58, rz: -0.15 },
      to:   { x: -1.42, y: 0.98, z: -0.45, rx: 0.18, ry: 0.58, rz: -0.15 },
    },
  };
  const merged = { ...defaults, ...overrides };
  const list = [
    { prop: 'panelNormal', visible: panelKey === 'normal' },
    { prop: 'panelLocked', visible: panelKey === 'locked' },
    { prop: 'panelRunway', visible: panelKey === 'runway' },
  ];
  for (const [prop, spec] of Object.entries(merged)) {
    list.push({ prop, ...spec });
  }
  return list;
}

const CAPS = {
  "b01_hook": [
    {
      "start": 0.2,
      "end": 1.48,
      "who": "chloe",
      "text": "Hey! *Don't touch*"
    },
    {
      "start": 1.48,
      "end": 2.76,
      "who": "chloe",
      "text": "that *red handle!*"
    },
    {
      "start": 2.76,
      "end": 4.46,
      "who": "chloe",
      "text": "We're at *35,000 feet!*"
    }
  ],
  "b02_setup_clue": [
    {
      "start": 0,
      "end": 1.26,
      "who": "chloe",
      "text": "One slip and"
    },
    {
      "start": 1.26,
      "end": 2.94,
      "who": "chloe",
      "text": "that door *flies open,*"
    },
    {
      "start": 2.94,
      "end": 4.62,
      "who": "chloe",
      "text": "we get *sucked outside!*"
    },
    {
      "start": 4.78,
      "end": 6.71,
      "who": "alex",
      "text": "*Wait...* why does it say"
    },
    {
      "start": 6.71,
      "end": 7.49,
      "who": "alex",
      "text": "*pull inward?*"
    },
    {
      "start": 7.49,
      "end": 9.03,
      "who": "alex",
      "text": "And why's the frame"
    },
    {
      "start": 9.03,
      "end": 10.58,
      "who": "alex",
      "text": "shaped like a *wedge?*"
    }
  ],
  "b03_marcus_cart": [
    {
      "start": 0,
      "end": 1.03,
      "who": "marcus",
      "text": "Go ahead, *kid.*"
    },
    {
      "start": 1.03,
      "end": 2.07,
      "who": "marcus",
      "text": "Grab that handle"
    },
    {
      "start": 2.07,
      "end": 3.1,
      "who": "marcus",
      "text": "with *both hands.*"
    },
    {
      "start": 3.1,
      "end": 5.17,
      "who": "marcus",
      "text": "Pull as *hard* as you can."
    },
    {
      "start": 5.33,
      "end": 6.83,
      "who": "chloe",
      "text": "Are you *crazy?!*"
    },
    {
      "start": 6.83,
      "end": 8.33,
      "who": "chloe",
      "text": "You *work* here!"
    }
  ],
  "b04_pull_test": [
    {
      "start": 0,
      "end": 1.04,
      "who": "alex",
      "text": "Okay... *wait.*"
    },
    {
      "start": 1.04,
      "end": 3.14,
      "who": "alex",
      "text": "It's *not even budging.*"
    },
    {
      "start": 3.14,
      "end": 5.75,
      "who": "alex",
      "text": "Is this thing *welded shut?*"
    }
  ],
  "b05_plug_reveal": [
    {
      "start": 0,
      "end": 1.16,
      "who": "marcus",
      "text": "Better than *welds.*"
    },
    {
      "start": 1.16,
      "end": 3.1,
      "who": "marcus",
      "text": "Look at that *beveled frame.*"
    },
    {
      "start": 3.1,
      "end": 4.27,
      "who": "marcus",
      "text": "The door's *bigger*"
    },
    {
      "start": 4.27,
      "end": 5.43,
      "who": "marcus",
      "text": "than the *hole.*"
    },
    {
      "start": 5.59,
      "end": 7.21,
      "who": "marcus",
      "text": "It's a *plug door.*"
    },
    {
      "start": 7.21,
      "end": 8.82,
      "who": "marcus",
      "text": "Like a *bathtub stopper.*"
    },
    {
      "start": 8.82,
      "end": 10.84,
      "who": "marcus",
      "text": "You have to pull it"
    },
    {
      "start": 10.84,
      "end": 11.65,
      "who": "marcus",
      "text": "*inward* first."
    }
  ],
  "b06_math_reveal": [
    {
      "start": 0,
      "end": 2.11,
      "who": "marcus",
      "text": "Outside, the air is *thin.*"
    },
    {
      "start": 2.11,
      "end": 3.79,
      "who": "marcus",
      "text": "Inside, we pump in"
    },
    {
      "start": 3.79,
      "end": 5.9,
      "who": "marcus",
      "text": "*eight pounds* per square inch"
    },
    {
      "start": 5.9,
      "end": 6.74,
      "who": "marcus",
      "text": "more *pressure.*"
    },
    {
      "start": 6.9,
      "end": 8.2,
      "who": "marcus",
      "text": "Multiply that across"
    },
    {
      "start": 8.2,
      "end": 9.49,
      "who": "marcus",
      "text": "this whole door..."
    },
    {
      "start": 9.49,
      "end": 10.79,
      "who": "marcus",
      "text": "*twenty thousand pounds*"
    },
    {
      "start": 10.79,
      "end": 12.52,
      "who": "marcus",
      "text": "is *pinning it shut.*"
    }
  ],
  "b07_elephants": [
    {
      "start": 0,
      "end": 1.65,
      "who": "chloe",
      "text": "*Twenty thousand pounds?!*"
    },
    {
      "start": 1.65,
      "end": 3.84,
      "who": "chloe",
      "text": "That's like *two elephants*"
    },
    {
      "start": 3.84,
      "end": 6.03,
      "who": "chloe",
      "text": "sitting on the *handle!*"
    }
  ],
  "b08_runway_catch": [
    {
      "start": 0,
      "end": 0.7,
      "who": "alex",
      "text": "*Hold on.*"
    },
    {
      "start": 0.7,
      "end": 2.79,
      "who": "alex",
      "text": "How'd that guy on the news"
    },
    {
      "start": 2.79,
      "end": 4.18,
      "who": "alex",
      "text": "*actually open* a door?"
    },
    {
      "start": 4.34,
      "end": 5.73,
      "who": "marcus",
      "text": "Check the *altitude.*"
    },
    {
      "start": 5.73,
      "end": 7.11,
      "who": "marcus",
      "text": "Seven hundred feet"
    },
    {
      "start": 7.11,
      "end": 8.5,
      "who": "marcus",
      "text": "off the *runway.*"
    },
    {
      "start": 8.5,
      "end": 10.35,
      "who": "marcus",
      "text": "Down there, pressure's *zero.*"
    }
  ],
  "b09_punchline": [
    {
      "start": 0,
      "end": 1.48,
      "who": "alex",
      "text": "So up here,"
    },
    {
      "start": 1.48,
      "end": 3.45,
      "who": "alex",
      "text": "*physics* is the world's"
    },
    {
      "start": 3.45,
      "end": 4.44,
      "who": "alex",
      "text": "*strongest deadbolt.*"
    },
    {
      "start": 4.69,
      "end": 5.18,
      "who": "chloe",
      "text": "*Fine.*"
    },
    {
      "start": 5.18,
      "end": 6.66,
      "who": "chloe",
      "text": "Still keeping my"
    },
    {
      "start": 6.66,
      "end": 8.14,
      "who": "chloe",
      "text": "*seatbelt on* though."
    }
  ],
  "b10_choice_ui": []
};

const beats = [
  // ── b01_hook: Alex reaches toward red EXIT lever at 35,000 ft; Chloe panics! ──
  {
    id: 'b01_hook',
    start: 0,
    end: 4.62,
    genre: 'action',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'camera', gesture: 'scared', emotion: 'scared' },
      marcus: { visible: false, pos: [0.62, -5.60], facing: 0 },
    },
    animate: fullPropState('normal', {
      galleyCart: { visible: true, from: { x: 0.64, z: -6.80 }, to: { x: 0.64, z: -6.80 } },
      alexReachHand: { visible: true },
    }),
    onAfterCamera: ({ props, camera, u }) => {
      const arm = props.alexReachHand;
      if (!arm) return;
      if (u > 0.70) { arm.visible = false; return; }
      arm.visible = true;
      // Alex's hand extends cleanly from his real leaning left shoulder toward the red EXIT handle!
      const reach = Math.min(1, u / 0.45);
      const tx = -1.54 + (-1.68 - -1.54) * reach;
      const ty = 0.96 + (0.94 - 0.96) * reach;
      const tz = -0.68 + (-0.90 - -0.68) * reach;
      aimPovArmFromCamera(arm, camera, [tx, ty, tz], -1, 0.82);
    },
    cam: {
      smooth: false,
      keys: [
        // Alex's eyes & body physically LEAN FORWARD out of Seat 14A to reach the red EXIT handle (within real arm reach!), then lean back toward panicked Chloe!
        { t: 0.0,  pos: [-1.22, 1.18, -0.18], look: [-1.72, 1.00, -0.93] },
        { t: 0.45, pos: [-1.24, 1.10, -0.36], look: [-1.72, 0.98, -0.93], ease: 'outCubic' },
        { t: 0.65, pos: [-1.22, 1.16, -0.15], look: [-1.50, 1.02, -0.60], ease: 'inOutSine' },
        { t: 0.88, pos: [-1.14, 1.24, 0.22],  look: [-0.52, 1.06, 0.18],  ease: 'inOutCubic' },
        { t: 1.0,  pos: [-1.14, 1.24, 0.22],  look: [-0.52, 1.06, 0.18],  ease: 'outSine' },
      ],
      shake: 0.12,
      handheld: 0.16,
    },
    fx: { fadeIn: 0.22 },
    captions: CAPS.b01_hook,
  },

  // ── b02_setup_clue: Pan from nervous Chloe to beveled wedge plug frame + PULL INWARD decal + 35,000 FT screen! ──
  {
    id: 'b02_setup_clue',
    start: 4.62,
    end: 15.36,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'camera', gesture: 'talk', emotion: 'worried' },
      marcus: { visible: false, pos: [0.62, -5.60], facing: 0 },
    },
    animate: fullPropState('normal', {
      galleyCart: { visible: true, from: { x: 0.64, z: -6.80 }, to: { x: 0.64, z: -6.80 } },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.14, 1.24, 0.22], look: [-0.52, 1.06, 0.18] },
        { t: 0.34, pos: [-1.14, 1.24, 0.20], look: [-0.52, 1.06, 0.18], ease: 'inOutSine' },
        { t: 0.46, pos: [-0.98, 1.22, -0.22], look: [-1.84, 1.08, -1.22], ease: 'inOutCubic' }, // Crisp close-up on beveled wedge & PULL INWARD!
        { t: 0.72, pos: [-0.96, 1.22, -0.24], look: [-1.84, 1.08, -1.22], ease: 'inOutSine' },
        { t: 0.86, pos: [-0.78, 1.46, 0.20], look: [-1.82, 1.50, -0.22], fov: 112, ease: 'inOutCubic' }, // Full uncropped 35,000 FT / PSI telemetry panel!
        { t: 1.0,  pos: [-0.78, 1.46, 0.20], look: [-1.82, 1.50, -0.22], fov: 112, ease: 'outSine' },
      ],
      shake: 0.05,
      handheld: 0.14,
    },
    captions: CAPS.b02_setup_clue,
  },

  // ── b03_marcus_cart: Chief Purser Marcus walks smoothly down aisle ahead of stainless-steel galley cart! ──
  {
    id: 'b03_marcus_cart',
    start: 15.36,
    end: 23.85,
    genre: 'action',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'actor:marcus', gesture: 'point', emotion: 'surprised' },
      // Marcus walks cleanly down center aisle (x=0.62, z=-5.60 -> -1.15) staying >= 1.05m ahead of rolling cart (zero collision!)
      marcus: {
        visible: true,
        pos: [0.62, -5.60],
        path: [[0.62, -5.60], [0.62, -1.15]],
        startAt: 0.0,
        arrive: 0.68,
        walk: 'walk',
        facing: -55,
        look: 'camera',
        gesture: 'talk',
        emotion: 'smirk',
      },
    },
    animate: fullPropState('normal', {
      // Galley cart rolls cleanly behind Marcus (z=-6.60 -> -2.25, always >1.0m clear behind him!)
      galleyCart: { visible: true, from: { x: 0.64, z: -6.80 }, to: { x: 0.64, z: -2.35 }, start: 0.0, end: 0.68, ease: 'inOutSine' },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.05, 1.24, 0.16], look: [0.62, 1.38, -4.80] },
        { t: 0.62, pos: [-1.02, 1.24, 0.14], look: [0.62, 1.40, -1.15], ease: 'inOutCubic' },
        { t: 0.80, pos: [-1.14, 1.24, 0.22], look: [-0.52, 1.06, 0.18], ease: 'inOutCubic' }, // Cut to shocked Chloe!
        { t: 1.0,  pos: [-1.14, 1.24, 0.22], look: [-0.52, 1.06, 0.18], ease: 'outSine' },
      ],
      shake: 0.05,
      handheld: 0.15,
    },
    captions: CAPS.b03_marcus_cart,
  },

  // ── b04_pull_test: Alex grabs red handle with sculpted 5-finger hand and pulls hard — lever locks solid! ──
  {
    id: 'b04_pull_test',
    start: 23.85,
    end: 29.76,
    genre: 'action',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: [-1.72, 1.04, -0.93], gesture: 'scared', emotion: 'scared' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: [-1.72, 1.04, -0.93], gesture: 'idle', emotion: 'smirk' },
    },
    animate: fullPropState('locked', {
      alexReachHand: { visible: true },
      // Lever barely twitches 4 deg against 20,000 lbs and snaps dead!
      doorLever: {
        keys: [
          { t: 0.0,  rz: 0.00 },
          { t: 0.30, rz: 0.07, ease: 'outCubic' },
          { t: 0.45, rz: 0.02, ease: 'inOutSine' },
          { t: 0.68, rz: 0.06, ease: 'outCubic' },
          { t: 1.0,  rz: 0.00, ease: 'outSine' },
        ],
      },
    }),
    onAfterCamera: ({ props, camera, u }) => {
      const arm = props.alexReachHand;
      if (!arm) return;
      if (u > 0.90) { arm.visible = false; return; }
      arm.visible = true;
      // Alex's 5-finger hand stays anchored to his real leaning shoulder while physically tugging the red bar!
      const tug = Math.sin(u * Math.PI * 4) * 0.025;
      aimPovArmFromCamera(arm, camera, [-1.68 + tug, 0.94, -0.92 + tug * 0.5], -1, 0.82);
    },
    cam: {
      smooth: false,
      keys: [
        // Alex physically leans forward out of his seat right up to the door handle to pull with real body leverage!
        { t: 0.0,  pos: [-1.22, 1.16, -0.22], look: [-1.72, 1.00, -0.93] },
        { t: 0.25, pos: [-1.24, 1.08, -0.38], look: [-1.73, 0.98, -0.93], ease: 'outCubic' },
        { t: 0.52, pos: [-1.18, 1.12, -0.30], look: [-1.73, 0.98, -0.93], ease: 'inOutSine' }, // Body pulls back with effort!
        { t: 0.76, pos: [-1.22, 1.09, -0.35], look: [-1.73, 0.98, -0.93], ease: 'inOutSine' }, // Second hard tug!
        { t: 1.0,  pos: [-1.18, 1.24, 0.12],  look: [-1.74, 1.10, -0.98], ease: 'outCubic' }, // Settles back in disbelief!
      ],
      shake: 0.24,
      handheld: 0.22,
    },
    captions: CAPS.b04_pull_test,
  },

  // ── b05_plug_reveal: Marcus explains the beveled bathtub-stopper Plug Door; 3D force arrows appear! ──
  {
    id: 'b05_plug_reveal',
    start: 29.76,
    end: 41.57,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'actor:marcus', gesture: 'idle', emotion: 'surprised' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'camera', gesture: 'point', emotion: 'determined' },
    },
    animate: fullPropState('locked', {
      // Glowing 3D cyan/amber pressure force vectors surge outward against the beveled plug door!
      pressureArrows: {
        visible: true,
        showAfter: 0.35,
        from: { x: -1.42, y: 0, z: -1.15 },
        to:   { x: -1.72, y: 0, z: -1.15 },
        start: 0.35,
        end: 0.65,
        ease: 'outBack',
      },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.06, 1.24, 0.16], look: [0.62, 1.44, -1.15] },
        { t: 0.34, pos: [-1.08, 1.24, 0.12], look: [0.62, 1.44, -1.15], ease: 'inOutSine' },
        { t: 0.56, pos: [-1.02, 1.24, -0.10], look: [-1.84, 1.15, -1.18], ease: 'inOutCubic' }, // Pan onto beveled frame + 3D force arrows!
        { t: 1.0,  pos: [-0.98, 1.26, -0.14], look: [-1.84, 1.12, -1.15], ease: 'outSine' },
      ],
      shake: 0.04,
      handheld: 0.14,
    },
    captions: CAPS.b05_plug_reveal,
  },

  // ── b06_math_reveal: Pan from twilight jet wing window -> 20,000 LBS / ΔP 8.3 PSI panel + pulsing arrows! ──
  {
    id: 'b06_math_reveal',
    start: 41.57,
    end: 54.25,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: [-1.84, 1.48, -0.22], gesture: 'idle', emotion: 'surprised' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'camera', gesture: 'talk', emotion: 'determined' },
    },
    animate: fullPropState('locked', {
      pressureArrows: { visible: true, from: { x: -1.72, y: 0, z: -1.15 }, to: { x: -1.72, y: 0, z: -1.15 } },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.32, 1.26, 0.25], look: [-4.50, 1.10, -2.55] }, // Look out open oval window over jet wing & strobe!
        { t: 0.28, pos: [-1.32, 1.26, 0.22], look: [-4.50, 1.05, -2.55], ease: 'inOutSine' },
        { t: 0.50, pos: [-0.76, 1.46, 0.22], look: [-1.82, 1.50, -0.22], fov: 112, ease: 'inOutCubic' }, // Full uncropped 20,000 LBS / ΔP 8.3 PSI readout!
        { t: 0.78, pos: [-1.02, 1.26, -0.10], look: [-1.82, 1.14, -1.15], ease: 'inOutCubic' }, // Dramatic view of pulsing force arrows!
        { t: 1.0,  pos: [-1.00, 1.26, -0.10], look: [-1.82, 1.14, -1.15], ease: 'outSine' },
      ],
      shake: 0.04,
      handheld: 0.14,
    },
    captions: CAPS.b06_math_reveal,
  },

  // ── b07_elephants: Amazed Chloe reacts to the two-elephants physics math! ──
  {
    id: 'b07_elephants',
    start: 54.25,
    end: 60.44,
    genre: 'comedy',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'camera', gesture: 'cheer', emotion: 'surprised' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'actor:chloe', gesture: 'idle', emotion: 'happy' },
    },
    animate: fullPropState('locked', {
      pressureArrows: { visible: true, from: { x: -1.72, y: 0, z: -1.15 }, to: { x: -1.72, y: 0, z: -1.15 } },
    }),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.16, 1.24, 0.22], look: [-0.52, 1.08, 0.18] },
        { t: 0.55, pos: [-1.10, 1.25, 0.16], look: [-0.52, 1.08, 0.18], ease: 'inOutSine' },
        { t: 1.0,  pos: [-1.12, 1.24, 0.18], look: [-0.52, 1.08, 0.18], ease: 'outSine' },
      ],
      shake: 0.03,
      handheld: 0.14,
    },
    captions: CAPS.b07_elephants,
  },

  // ── b08_runway_catch: Alex asks about the news incident; Marcus flips screen to 700 FT (0.0 PSI) vs 35,000 FT! ──
  {
    id: 'b08_runway_catch',
    start: 60.44,
    end: 70.95,
    genre: 'mystery',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'actor:marcus', gesture: 'idle', emotion: 'neutral' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'camera', gesture: 'point_up', emotion: 'determined' },
    },
    animate: fullPropState('runway'),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.06, 1.24, 0.16], look: [0.62, 1.44, -1.15] },
        { t: 0.42, pos: [-1.04, 1.24, 0.12], look: [0.62, 1.44, -1.15], ease: 'inOutSine' },
        { t: 0.62, pos: [-0.76, 1.46, 0.22], look: [-1.82, 1.50, -0.22], fov: 112, ease: 'inOutCubic' }, // Full uncropped 700 FT vs 35,000 FT telemetry panel!
        { t: 0.88, pos: [-1.06, 1.24, 0.16], look: [0.62, 1.44, -1.15], ease: 'inOutCubic' },
        { t: 1.0,  pos: [-1.06, 1.24, 0.16], look: [0.62, 1.44, -1.15], ease: 'outSine' },
      ],
      shake: 0.03,
      handheld: 0.14,
    },
    captions: CAPS.b08_runway_catch,
  },

  // ── b09_punchline: Alex relaxes in Exit Row 14A; Chloe grins and keeps her seatbelt clicked! ──
  {
    id: 'b09_punchline',
    start: 70.95,
    end: 79.34,
    genre: 'comedy',
    pov: 'none',
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'camera', gesture: 'shrug', emotion: 'happy' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'camera', gesture: 'idle', emotion: 'happy' },
    },
    animate: fullPropState('locked'),
    cam: {
      smooth: false,
      keys: [
        { t: 0.0,  pos: [-1.20, 1.24, 0.26], look: [-1.72, 1.12, -1.12] },
        { t: 0.45, pos: [-1.16, 1.24, 0.24], look: [-0.52, 1.08, 0.18], ease: 'inOutCubic' },
        { t: 1.0,  pos: [-1.14, 1.24, 0.24], look: [-0.52, 1.08, 0.18], ease: 'outSine' },
      ],
      shake: 0.02,
      handheld: 0.12,
    },
    captions: CAPS.b09_punchline,
  },

  // ── b10_choice_ui: Interactive A/B Choice Ending ──
  {
    id: 'b10_choice_ui',
    start: 79.34,
    end: 81.94,
    genre: 'action',
    pov: 'none',
    blur: 0.78,
    world: { env: 'airliner_exit_cabin', sky: 'twilight', fog: [24, 140] },
    actors: {
      chloe: { visible: true, pos: [-0.52, 0.22], pose: 'sit', facing: -170, look: 'camera', gesture: 'idle', emotion: 'happy' },
      marcus: { visible: true, pos: [0.62, -1.15], facing: -55, look: 'camera', gesture: 'idle', emotion: 'happy' },
    },
    animate: fullPropState('locked'),
    cam: {
      from: { pos: [-1.18, 1.24, 0.25], look: [-1.55, 1.15, -1.15] },
      to:   { pos: [-1.18, 1.24, 0.25], look: [-1.55, 1.15, -1.15] },
      handheld: 0.0,
    },
    choiceUI: {
      title: '35,000 FT PLUG DOOR\nStill nervous in the Exit Row?',
      optionA: { key: 'A', label: 'Best Legroom — Zero Fear Now' },
      optionB: { key: 'B', label: 'Cool Physics, Still Seatbelt On' },
      footer: 'COMMENT A OR B ▼',
    },
    captions: [],
  },
];

export default {
  id: 'airplane-plug-door-35000ft',
  stageId: 'universal',
  title: 'Why Nobody Can Open an Airplane Door at 35,000 Feet',
  duration: 81.94,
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
      hemiSky: 0xffe4c7,
      hemiGround: 0x26324d,
      hemi: 1.32,
      keyColor: 0xffd5a8,
      key: 1.05,
      rimColor: 0x38bdf8,
      rim: 0.58,
      practical: 1.35,
    },
    fog: { scale: 1.0, color: 0x2b2747 },
    grade: {
      exposure: 1.06,
      contrast: 1.06,
      saturation: 1.10,
      temperature: 0.05,
      lift: [0.012, 0.012, 0.022],
      vignette: 0.04,
      grain: 0.0,
      bloom: 0.08,
    },
    caption: { style: 'bold', highlight: '#fde047' },
  },
  world: {
    env: 'airliner_exit_cabin',
    sky: 'twilight',
    fog: [24, 140],
  },
  cast: CAST,
  beats,
};
