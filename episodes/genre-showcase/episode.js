/**
 * GENRE SHOWCASE (POV EDITION) — 14 genres × 14 environments, 100% first-person POV.
 *
 * House style (see SKILL.md): the camera IS the viewer. Wide 92° lens + slight convex fisheye,
 * eye-height camera (head turns / walking bob only, no third-person orbits).
 * First-person hands are optional: hidden by default, enabled only where the scene needs them
 * (s03 flashlight, s04 phone, s06 reach).
 *
 *   bash make.sh genre-showcase stills
 */

const CAST = [
  {
    id: 'mia', name: 'Mia',
    look: { body: 'teen', hair: 'bob', hairColor: 0x3b2418, skin: 0xf6cfa8, top: 0xf472b6, outfit: 'hoodie', bottom: 0x1e3a8a, shoes: 0xf8fafc, eyeStyle: 'anime', eyeColor: 0x6b3f1f },
    pos: [0, -2], facing: 0,
  },
  {
    id: 'leo', name: 'Leo',
    look: { body: 'adult', hair: 'spiky', hairColor: 0x1c1917, skin: 0xe9b98f, top: 0x334155, outfit: 'jacket', inner: 0xf97316, bottom: 0x27272a, eyeStyle: 'anime', eyeColor: 0x1f2937 },
    pos: [1, -2], facing: 0,
  },
  {
    id: 'ghost', name: '???',
    look: { body: 'adult', hair: 'veil', hairColor: 0x0b0b0f, skin: 0xd9dee6, top: 0xf1f5f9, outfit: 'dress_long', eyeStyle: 'dot' },
    pos: [0, -9], facing: 0, emotion: 'blank',
  },
  {
    id: 'witch', name: 'Elara',
    look: { body: 'adult', hair: 'witch_hat', hatColor: 0x4c1d95, hairColor: 0xf5d0a9, skin: 0xf8d5b5, top: 0x6d28d9, outfit: 'robe', accessory: 'cape', capeColor: 0x1e1b4b, eyeStyle: 'cute', eyeColor: 0x7c3aed },
    pos: [0, -4], facing: 0,
  },
  {
    id: 'captain', name: 'Cpt. Rho',
    look: { body: 'tall', hair: 'buzz', hairColor: 0x52525b, skin: 0xc68e62, top: 0xe2e8f0, outfit: 'armor', accent: 0x38bdf8, bottom: 0x334155, eyeStyle: 'anime', eyeColor: 0x0ea5e9 },
    pos: [0, -4], facing: 0,
  },
];

const ALL = CAST.map((c) => c.id);
const DUR = 3.0;

let cursor = 0;
function scene(id, { env, genre, title, titleStyle = 'bold', sub, actors = {}, cam, captions = [], world = {}, ...rest }) {
  const start = cursor;
  cursor += DUR;
  const acts = {};
  for (const a of ALL) acts[a] = { visible: false };
  for (const [k, v] of Object.entries(actors)) acts[k] = { visible: true, hold: null, ...v };
  return {
    id,
    start,
    end: cursor,
    genre,
    world: { env, ...world },
    actors: acts,
    cam,
    titleCard: { text: title, sub, style: titleStyle, out: 1.5, y: 0.14 },
    captions,
    transition: 'fade',
    transitionDur: 0.3,
    ...rest,
  };
}

// Eye height: 1.55 m standing, 1.2 m seated. Hands hidden by default; beats opt in via `pov`.
const beats = [
  scene('s01_storytime_bedroom', {
    env: 'bedroom', genre: 'storytime', title: 'Storytime', sub: 'bedroom · night city',
    actors: { mia: { pos: [0.1, -1.7], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'happy' } },
    cam: { from: { pos: [0.5, 1.55, 0.6], look: [0.1, 1.3, -1.7] }, to: { pos: [0.35, 1.55, 0.35], look: [0.1, 1.32, -1.7] } },
    captions: [{ start: 1.0, end: 2.9, who: 'mia', text: 'Okay so *this* happened...' }],
  }),
  scene('s02_slice_classroom', {
    env: 'classroom', genre: 'slice_of_life', title: 'Slice of Life', sub: 'classroom · daylight',
    actors: { mia: { pos: [0.5, -4.0], facing: 'camera', look: 'camera', gesture: 'wave', emotion: 'laugh' } },
    cam: { from: { pos: [0.6, 1.25, -1.0], look: [0.5, 1.3, -4.0] }, to: { pos: [0.55, 1.25, -1.5], look: [0.5, 1.32, -4.0] } },
    captions: [{ start: 1.0, end: 2.9, who: 'mia', text: 'Morning, sleepyhead!' }],
  }),
  scene('s03_horror_hallway', {
    env: 'school_hallway', genre: 'horror', title: 'Horror', titleStyle: 'horror', sub: 'school hallway · flashlight',
    pov: 'flashlight',
    actors: { ghost: { pos: [0.1, -9.5], facing: 'camera', look: 'camera', emotion: 'blank', anim: 'creep' } },
    light: { flicker: [{ at: 1.9, dur: 0.3 }], unstable: 0.3 },
    cam: { from: { pos: [0.2, 1.55, 0.5], look: [0.1, 1.3, -9.5] }, to: { pos: [0.15, 1.55, -1.5], look: [0.1, 1.4, -9.5] }, walk: 'walk' },
    captions: [{ start: 1.2, end: 2.9, text: "Don't *look* at her." }],
  }),
  scene('s04_thriller_hospital', {
    env: 'hospital_corridor', genre: 'psychological_thriller', title: 'Thriller', titleStyle: 'cinematic', sub: 'hospital · night shift',
    pov: 'phone_closeup', showStrap: false, povBlend: 0.6,
    actors: { leo: { pos: [0.3, -8.0], path: [[0.3, -4.5]], walk: 'walk', look: 'camera', emotion: 'worried', facing: 'camera' } },
    cam: { from: { pos: [-0.3, 1.58, 0.6], look: [0.3, 1.45, -6] }, to: { pos: [-0.3, 1.58, 0.1], look: [0.3, 1.45, -5] }, walk: 'walk' },
    captions: [{ start: 1.4, end: 2.9, who: 'leo', text: 'Room 4B is *empty*.' }],
  }),
  scene('s05_cyberpunk_street', {
    env: 'city_street', genre: 'cyberpunk', title: 'Cyberpunk', sub: 'neon street · rain',
    actors: { mia: { pos: [-7.2, -6.5], path: [[-7.2, -15]], walk: 'walk', hold: 'umbrella', emotion: 'determined', look: [-7.2, 1.5, -20] } },
    cam: { from: { pos: [-6.8, 1.6, 2.0], look: [-7.0, 1.5, -12] }, to: { pos: [-6.8, 1.6, -2.0], look: [-7.0, 1.5, -12] }, walk: 'walk' },
  }),
  scene('s06_romance_rooftop', {
    env: 'rooftop', genre: 'romance', title: 'Romance', titleStyle: 'cute', sub: 'rooftop · sunset',
    pov: 'reach_hand', povBlend: 0.5,
    actors: { leo: { pos: [0.1, -4.2], facing: 'camera', look: 'camera', emotion: 'love', gesture: 'reach' } },
    cam: { from: { pos: [0.1, 1.58, -1.3], look: [0.1, 1.5, -4.2] }, to: { pos: [0.1, 1.58, -1.9], look: [0.1, 1.5, -4.2] } },
    captions: [{ start: 0.8, end: 2.8, who: 'leo', text: 'I *stayed* for you.' }],
  }),
  scene('s07_adventure_forest', {
    env: 'forest', genre: 'adventure', title: 'Adventure', sub: 'forest · campfire',
    actors: {
      leo: { pos: [2.0, -5.0], facing: 'camera', look: [-6, 4, -30], gesture: 'point', emotion: 'determined' },
      mia: { pos: [3.6, -5.2], facing: 'camera', look: 'leo', pose: 'crouch', emotion: 'surprised' },
    },
    cam: { from: { pos: [1.0, 1.55, 0.0], look: [3.0, 1.2, -5.0] }, to: { pos: [1.4, 1.55, -0.8], look: [3.0, 1.2, -5.0] }, walk: 'walk' },
    captions: [{ start: 1.0, end: 2.9, who: 'leo', text: 'The ruins are *that* way!' }],
  }),
  scene('s08_wholesome_park', {
    env: 'park', genre: 'wholesome', title: 'Wholesome', titleStyle: 'cute', sub: 'sakura park', world: { envOptions: { sakura: true }, weather: 'petals' },
    actors: { mia: { pos: [0, -3.0], facing: 'camera', look: 'camera', gesture: 'cheer', emotion: 'laugh', anim: 'jump', animAt: 0.8, animDur: 0.8 } },
    cam: { from: { pos: [0.3, 1.55, 1.0], look: [0, 1.4, -3.0] }, to: { pos: [0.2, 1.55, 0.2], look: [0, 1.45, -3.0] }, walk: 'walk' },
  }),
  scene('s09_motivational_beach', {
    env: 'beach', genre: 'motivational', title: 'Motivation', sub: 'beach · golden hour',
    actors: { leo: { pos: [0, -3.2], facing: 180, gesture: 'arms_up', emotion: 'determined' } },
    cam: { from: { pos: [0.6, 1.55, 1.2], look: [0, 1.6, -3.2] }, to: { pos: [0.3, 1.55, 0.4], look: [0, 1.75, -3.2] }, walk: 'walk' },
    captions: [{ start: 0.9, end: 2.9, text: 'Start *before* you are ready.' }],
  }),
  scene('s10_noir_alley', {
    env: 'alley', genre: 'crime_noir', title: 'Crime Noir', titleStyle: 'cinematic', sub: 'back alley · storm',
    light: { lightning: [1.6] },
    actors: { leo: { pos: [-0.2, -3.2], facing: 'camera', look: 'camera', emotion: 'scared', gesture: 'scared' } },
    cam: { from: { pos: [0.3, 1.55, -0.8], look: [-0.2, 1.45, -3.2], roll: -3 }, to: { pos: [0.25, 1.55, -1.2], look: [-0.2, 1.5, -3.2], roll: -5 } },
    captions: [{ start: 1.2, end: 2.9, who: 'leo', text: 'Someone is *following* me.' }],
  }),
  scene('s11_fantasy_castle', {
    env: 'castle_hall', genre: 'fantasy', title: 'Fantasy', sub: 'castle hall · torchlight',
    actors: { witch: { pos: [0, -5], facing: 'camera', look: 'camera', gesture: 'point_up', emotion: 'smirk' } },
    cam: { from: { pos: [0.5, 1.6, -0.2], look: [0, 1.7, -5] }, to: { pos: [0.3, 1.6, -1.0], look: [0, 1.75, -5] }, walk: 'walk' },
    captions: [{ start: 1.0, end: 2.9, who: 'witch', text: 'The prophecy *chose* you.' }],
  }),
  scene('s12_scifi_ship', {
    env: 'spaceship', genre: 'scifi', title: 'Sci-Fi', sub: 'starship bridge',
    actors: { captain: { pos: [-0.8, -3.2], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'determined' } },
    cam: { from: { pos: [0.4, 1.65, -0.2], look: [-0.8, 1.6, -3.2] }, to: { pos: [0.2, 1.65, -0.7], look: [-0.8, 1.65, -3.2] } },
    captions: [{ start: 0.8, end: 2.9, who: 'captain', text: 'Jump to *lightspeed* now.' }],
  }),
  scene('s13_foundfootage_elevator', {
    env: 'elevator', genre: 'found_footage', title: 'Found Footage', titleStyle: 'horror', sub: 'elevator · B3',
    hud: 'rec',
    world: { doors: { elevator: { from: 0, to: 1, start: 0.15, end: 0.55 } } },
    actors: { ghost: { pos: [0, -3.4], facing: 'camera', look: 'camera', emotion: 'creepy' } },
    cam: { from: { pos: [-0.2, 1.6, 0.3], look: [0, 1.4, -3] }, to: { pos: [-0.15, 1.58, 0.1], look: [0, 1.5, -3] } },
  }),
  scene('s14_comedy_studio', {
    env: 'studio', genre: 'comedy', title: 'Comedy', sub: 'studio · any niche', world: { envOptions: { color: 0xfde68a } },
    actors: {
      mia: { pos: [-0.6, -3.0], facing: 'camera', look: 'camera', gesture: 'dance', emotion: 'laugh' },
      leo: { pos: [0.6, -3.0], facing: 'camera', look: 'camera', gesture: 'facepalm', emotion: 'disgusted' },
    },
    cam: { from: { pos: [0, 1.55, 0.6], look: [0, 1.35, -3.0] }, to: { pos: [0, 1.55, 0.0], look: [0, 1.38, -3.0] } },
    captions: [{ start: 0.6, end: 2.9, who: 'mia', text: 'Every *genre* works now!' }],
  }),
];

export default {
  id: 'genre-showcase',
  stageId: 'universal',
  title: 'POV3D Universal — Genre Showcase (POV)',
  duration: cursor,
  genre: 'storytime',
  world: { env: 'bedroom' },
  fov: 128,
  post: { fisheye: 1.4, ink: { width: 2.2 } },   // lensa cembung kuat + outline tinta anime
  pov: { sleeveColor: 0x1f2937, skinColor: 0xeec299 },
  cast: CAST,
  beats,
  audio: {
    masterVolume: 0.9,
    ambienceTracks: [
      { presetId: 'env_room_tone', start: 0, end: 6, volume: 0.3 },
      { presetId: 'env_rain_ambience', start: 12, end: 15, volume: 0.4 },
      { presetId: 'env_outdoor_birds_foley', start: 18, end: 27, volume: 0.35 },
      { presetId: 'env_rain_ambience', start: 27, end: 30, volume: 0.5 },
    ],
    events: beats.map((b) => ({ time: b.start + 0.02, presetId: 'cam_whoosh_soft', volume: 0.5 })),
  },
};
