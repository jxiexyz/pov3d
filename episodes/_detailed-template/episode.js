/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  POV3D — DETAILED SCENE TEMPLATE KIT  (copy → episodes/<slug-cerita-kamu>/)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Template ini dirancang biar background & animasi TIDAK ASAL / KOSONG.
 *  Setiap scene dibangun dengan arsitektur 4-LAYER DEPTH:
 *    1. Layer 1 (Horizon & Sky)   : Gunung 2-tone Ligne Claire, treeline bergerigi,
 *                                   skyline bertingkat, kabut lembah (mistBank), farLandmarks
 *    2. Layer 2 (Terrain & Path)  : Kontur tanah berkontur (sculpted_trail), jalan setapak
 *                                   berliku berbatu (windingPath), atau interior ber-molding
 *    3. Layer 3 (Hero Landmarks)  : Gapura, torii, rambu kayu, gedung ber-awning/balkon,
 *                                   tiang listrik + kabel menggantung (utility_line)
 *    4. Layer 4 (Micro Dressing)  : Gugusan batu karang (crags), pakis (ferns), batang kayu
 *                                   berlumut, jamur glow, pita kabut bergerak, & light shafts
 *
 *  Cara pakai:
 *    A) Langsung pakai preset yang sudah di-upgrade:
 *       'haunted_mountain' | 'city_street' | 'forest' | 'cafe' | 'bedroom' | 'twilight_shrine_trail'
 *    B) Atau tulis blueprint 4-layer custom kamu sendiri di `world: { sceneKit: CUSTOM_SCENE_KIT }`!
 *
 *  Render QA cepat + determinism gate:
 *    npm run template:stills
 *    bash make.sh _detailed-template stills 360 24 720x1280
 * ─────────────────────────────────────────────────────────────────────────────
 */

import { getAlexCharacterDef } from '../../src/characters/alex-profile.js';

/* ── CONTOH BLUEPRINT 4-LAYER CUSTOM (edit bebas untuk bikin dunia baru!) ── */
const CUSTOM_SHRINE_KIT = {
  id: 'custom_twilight_shrine',
  interior: false,
  defaults: { sky: 'twilight', weather: 'fireflies', fog: [16, 78] },
  cam: { pos: [0, 1.56, 2.2], look: [0, 1.45, -10.5] },
  anchors: { gate: [0.35, 1.7, -9.8], signpost: [1.55, 1.6, -3.1] },

  // LAYER 1: Horizon berlapis (gunung 2-tone + treeline bergerigi + kabut + menara jauh)
  layer1_backdrops: [
    { kind: 'mountains', radius: 122, layers: 3, height: 34, color: 0x4c4476, snow: true, seed: 14 },
    { kind: 'treeline', radius: 48, color: 0x26423d, kindTree: 'pine', seed: 9 },
    { kind: 'mistBank', radius: 34, layers: 2, height: 7.5, y: 1.5, opacity: 0.44, color: 0xaab4db },
    { kind: 'farLandmarks', landmark: 'radio_tower', azimuthDeg: 21, radius: 94, y: 12 },
  ],

  // LAYER 2: Terrain berkontur (tanggul kanan-kiri naik alami) + jalur berliku batu pinggir
  layer2_terrain: {
    kind: 'sculpted_trail',
    size: 145,
    groundTex: { type: 'forestFloor', base: 0x355442, moss: 0x4d7353 },
    path: {
      points: [[0, 6], [-0.22, -1.5], [0.35, -9.8], [-0.62, -19.5], [0.35, -33]],
      width: 2.55,
      dirtColor: 0x8d6e5a,
      stoneColor: 0x6f7687,
      borderStones: true,
    },
    relief: {
      flatHalfWidth: 2.35,
      bankRise: 1.95,
      bankSpan: 6.2,
      noiseAmp: 0.62,
      seed: 23,
      clearings: [{ x: 0.35, z: -9.8, r: 3.4 }, { x: -2.05, z: -5.1, r: 2.5 }],
    },
  },

  // LAYER 3: Focal hero landmarks (pohon bingkai + rambu kayu + api unggun + gerbang torii berlentera)
  layer3_landmarks: [
    { kind: 'framing_trees', xOffset: 2.7, z: -1.15, leaf: 0x3b644a, trunk: 0x6b4532, size: 1.42, hangingMoss: true },
    { kind: 'signpost', pos: [1.55, -3.1], ry: -0.42, topText: 'KUIL SENJA • 2100M', bottomText: 'JALUR KERAMAT' },
    { kind: 'campfire', pos: [-2.05, -5.1], intensity: 1.65 },
    { kind: 'torii', pos: [0.35, -9.8], ry: -0.05, color: 0xc22727, lanternColor: 0xfbbf24 },
  ],

  // LAYER 4: Micro set-dressing + atmosfer (clearanceZones otomatis menjaga jalur & tokoh bersih!)
  layer4_dressing: {
    seed: 51,
    clearanceZones: [{ x: 0.35, z: -9.8, r: 3.4 }, { x: -2.05, z: -5.1, r: 2.5 }, { x: 1.55, z: -3.1, r: 1.8 }],
    trees: { count: 62, kind: 'mixed', minDistFromPath: 3.4, maxSpread: 22, leafPalette: [0x2a4f40, 0x35614e, 0x244237, 0x456e52], hangingMoss: true },
    crags: { count: 16, color: 0x636c7e, moss: 0x436d4d },
    ferns: { count: 32, color: 0x44754d },
    logs: { count: 3 },
    mushrooms: { count: 7, cap: 0x38bdf8, glow: true },
    mistRibbons: [
      { pos: [-0.2, 1.05, -6.8], width: 13, height: 2.3, opacity: 0.34, color: 0xaab4db },
      { pos: [0.5, 1.45, -14.2], width: 18, height: 3.4, opacity: 0.44, color: 0x9fa9d4 },
    ],
    lightShafts: [
      { pos: [-1.4, 4.6, -7.8], width: 3.4, height: 9.2, opacity: 0.16, color: 0xfde2d4, tiltZ: 0.24 },
    ],
  },
};

/* ── CAST ── */
const CAST = [
  {
    id: 'maya',
    name: 'MAYA',
    speakerBg: '#ea580c',
    look: {
      body: 'teen',
      hair: 'bob',
      hairColor: 0x231812,
      skin: 0xf5cca6,
      top: 0xea580c,
      outfit: 'hoodie',
      bottom: 0x2d3748,
      eyeStyle: 'anime',
      eyeColor: 0x3b2314,
    },
    pos: [-0.55, -3.8],
    facing: 'camera',
  },
  getAlexCharacterDef({ id: 'alex_npc', visible: false }),
];

/* ── BEATS (4 Showcase Shots: Custom 4-Layer Shrine, Mountain, City Street, Café) ── */
let t = 0;
function beat(id, dur, spec) {
  const b = { id, start: t, end: t + dur, ...spec };
  t += dur;
  return b;
}

const beats = [
  // Shot 1: Custom 4-Layer Detailed Template Kit (`sceneKit: CUSTOM_SHRINE_KIT`)
  beat('b01_custom_shrine', 4.0, {
    genre: 'folklore_horror',
    pov: 'flashlight',
    world: { sceneKit: CUSTOM_SHRINE_KIT },
    actors: {
      maya: { pos: [-0.72, -4.4], facing: 'camera', look: 'camera', gesture: 'point', emotion: 'worried' },
    },
    cam: {
      from: { pos: [0.05, 1.56, 1.6], look: [0.1, 1.48, -9.8] },
      to: { pos: [0.05, 1.56, -0.4], look: [0.22, 1.52, -9.8] },
      walk: 'walk',
    },
    captions: [{ start: 0.3, end: 3.7, who: 'maya', text: 'Template *4-Layer* custom: bukit, kabut & gerbang!' }],
  }),

  // Shot 2: Upgraded `haunted_mountain` (Gunung Angker v2)
  beat('b02_mountain_v2', 4.0, {
    genre: 'folklore_horror',
    pov: 'flashlight',
    world: { env: 'haunted_mountain', sky: 'night_clear', weather: 'fireflies' },
    actors: {
      maya: { pos: [-0.75, -3.9], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'scared' },
    },
    cam: {
      from: { pos: [0, 1.56, 1.4], look: [0, 1.42, -9.8] },
      to: { pos: [0, 1.56, -0.8], look: [0, 1.45, -9.8] },
      walk: 'walk',
    },
    captions: [{ start: 0.3, end: 3.7, who: 'maya', text: 'Jalur *Gunung Angker* sekarang penuh detail & kabut!' }],
    transition: 'fade',
  }),

  // Shot 3: Upgraded `city_street` (Storefronts, Balconies, Utility Poles + Powerlines, Puddles)
  beat('b03_city_v2', 3.5, {
    genre: 'mystery',
    pov: 'phone_closeup',
    world: { env: 'city_street', sky: 'night_city', weather: 'rain' },
    actors: {
      maya: { pos: [-5.8, -8.5], path: [[-5.8, -11.5]], walk: 'walk', look: 'camera', emotion: 'determined' },
    },
    cam: {
      from: { pos: [-6.4, 1.62, -1.5], look: [-1.5, 2.2, -22] },
      to: { pos: [-6.4, 1.62, -3.5], look: [-1.2, 2.1, -24] },
      walk: 'walk',
    },
    captions: [{ start: 0.3, end: 3.2, text: 'Kota malam dengan *kabel listrik*, balkon & toko!' }],
    transition: 'fade',
  }),

  // Shot 4: Upgraded `cafe` (Moldings, Ceiling Beams, Framed Art, Steaming Coffee Clutter, Street View)
  beat('b04_cafe_v2', 3.5, {
    genre: 'slice_of_life',
    pov: 'none',
    world: { env: 'cafe', sky: 'golden_hour', weather: null },
    actors: {
      maya: { pos: [-0.4, -3.4], facing: 'camera', look: 'camera', gesture: 'wave', emotion: 'happy' },
    },
    cam: {
      from: { pos: [0.9, 1.48, -0.2], look: [-1.3, 1.32, -5.8] },
      to: { pos: [0.6, 1.48, -0.6], look: [-1.4, 1.35, -6.2] },
    },
    captions: [{ start: 0.3, end: 3.2, who: 'maya', text: 'Interior *kafe* lengkap balok atap, kopi & jalanan!' }],
    transition: 'fade',
  }),
];

export default {
  id: '_detailed-template',
  stageId: 'universal',
  title: 'POV3D Detailed World Template Kit',
  duration: t,
  genre: 'folklore_horror',
  world: { sceneKit: CUSTOM_SHRINE_KIT },

  // Ligne Claire Studio × Strong Convex Fisheye House Look
  fov: 124,
  post: { fisheye: 1.44, ink: { width: 2.15 } },

  pov: {
    phone: {
      timeText: '22:14',
      lockSender: 'MAYA',
      lockPreview: 'lihat belakang gerbang...',
      alertBanner: 'PERINGATAN',
      alertTitle: 'POS 3 • KABUT TEBAL',
      alertHighlight: 'JANGAN LEWATI GERBANG',
      alertLine1: 'suhu turun drastis',
      alertLine2: 'sinyal hilang di puncak',
      alertLine3: '',
      liveTag: '● LIVE',
    },
  },

  cast: CAST,
  beats,
  audio: {
    masterVolume: 0.9,
    ambienceTracks: [{ presetId: 'env_room_tone', start: 0, end: t, volume: 0.25 }],
    events: [],
  },
};
