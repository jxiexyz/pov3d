/**
 * LIGNE CLAIRE × CONVEX FISHEYE POV SHOWCASE (9.6s @ 24fps = 230 frames)
 */

const CAST = [
  {
    id: 'noah',
    name: 'Noah',
    look: {
      body: 'teen',
      hair: 'short',
      hairColor: 0x1d1f29,
      skin: 0xf7c99f,
      outfit: 'hoodie',
      top: 0xfbbf24,
      bottom: 0x2f436e,
      shoes: 0xea580c,
    },
    pos: [0, -3.15],
    facing: 'camera',
  },
  {
    id: 'claire',
    name: 'Claire',
    look: {
      body: 'teen',
      hair: 'bob',
      hairColor: 0x7c3f26,
      skin: 0xf8d2ae,
      outfit: 'jacket',
      top: 0x3b82f6,
      inner: 0xfef08a,
      bottom: 0x334155,
      shoes: 0xef4444,
    },
    pos: [-0.9, -3.4],
    facing: 'camera',
    visible: false,
  },
];

export default {
  id: 'ligne-claire-showcase',
  stageId: 'universal',
  title: 'POV3D — Ligne Claire Fisheye Edition',
  duration: 9.6,
  genre: 'ligne_claire',
  fov: 124,
  post: {
    supersample: 1.25,
    fisheye: 1.42,
    ink: { width: 2.35, color: 0x16151d },
  },
  defaultPov: 'flashlight',
  pov: {
    sleeveColor: 0x3b4054,
    cuffColor: 0x32374a,
    skinColor: 0xf7c598,
  },
  world: {
    env: 'forest',
    sky: 'twilight',
    skyOverrides: { ufos: 1 },
  },
  cast: CAST,
  beats: [
    {
      id: 'b01_twilight_trail_wave',
      start: 0.0,
      end: 2.6,
      pov: 'flashlight',
      cam: {
        from: { pos: [0, 1.56, 0.95], look: [0, 1.24, -3.4] },
        to: { pos: [0, 1.55, 0.45], look: [0, 1.28, -3.4] },
        walk: 'walk',
        handheld: 0.2,
      },
      actors: {
        noah: {
          pos: [0, -3.15],
          facing: 'camera',
          look: 'camera',
          gesture: 'wave',
          emotion: 'happy',
          visible: true,
        },
        claire: { visible: false },
      },
      captions: [
        { start: 0.15, end: 2.45, who: 'noah', text: 'Hey! Look at the *sky* behind me!' },
      ],
    },
    {
      id: 'b02_ufo_sky_point',
      start: 2.6,
      end: 5.0,
      pov: 'flashlight',
      cam: {
        from: { pos: [0, 1.55, 0.45], look: [0, 1.28, -3.4] },
        to: { pos: [0.08, 1.56, 0.15], look: [0.15, 1.95, -5.0] },
        handheld: 0.22,
      },
      actors: {
        noah: {
          path: [[0, -3.15], [-0.35, -2.65]],
          facing: 'camera',
          look: [0.6, 5.5, -14],
          gesture: 'point_up',
          emotion: 'surprised',
        },
        claire: { visible: false },
      },
      captions: [
        { start: 0.15, end: 2.25, who: 'noah', text: 'Those *glowing* discs just appeared!' },
      ],
    },
    {
      id: 'b03_city_street_comic',
      start: 5.0,
      end: 7.3,
      transition: 'whip',
      genre: 'ligne_claire',
      pov: 'idle',
      world: { env: 'city_street', sky: 'twilight', weather: null, skyOverrides: { ufos: 1 } },
      cam: {
        from: { pos: [0, 1.58, 1.05], look: [0, 1.38, -3.6] },
        to: { pos: [0, 1.58, 0.35], look: [0, 1.40, -3.4] },
        walk: 'walk',
      },
      actors: {
        noah: { pos: [0.55, -3.35], facing: 'camera', look: 'camera', gesture: 'point_up', emotion: 'surprised' },
        claire: { pos: [-0.50, -3.15], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'determined', visible: true },
      },
      captions: [
        { start: 0.15, end: 2.15, who: 'claire', text: 'Even the *whole* city looks like a comic!' },
      ],
    },
    {
      id: 'b04_golden_park_finale',
      start: 7.3,
      end: 9.6,
      transition: 'fade',
      genre: 'adventure',
      pov: 'none',
      world: { env: 'park', sky: 'golden_hour', envOptions: { sakura: true }, weather: 'petals' },
      cam: {
        from: { pos: [0, 1.56, 1.05], look: [0, 1.32, -3.0] },
        to: { pos: [0, 1.56, 0.45], look: [0, 1.35, -2.9] },
      },
      actors: {
        noah: { pos: [0.42, -2.85], facing: 'camera', look: 'camera', gesture: 'cheer', emotion: 'laugh' },
        claire: { pos: [-0.42, -2.85], facing: 'camera', look: 'camera', gesture: 'wave', emotion: 'happy', visible: true },
      },
      captions: [
        { start: 0.15, end: 2.15, who: 'noah', text: 'Pure *Ligne Claire* + POV *Fisheye*!' },
      ],
    },
  ],
  audio: {
    masterVolume: 0.88,
    ambienceTracks: [
      { presetId: 'env_outdoor_birds_foley', start: 0, end: 5.0, volume: 0.32 },
      { presetId: 'env_room_tone', start: 5.0, end: 9.6, volume: 0.25 },
    ],
    events: [
      { time: 0.05, presetId: 'cam_whoosh_soft', volume: 0.45 },
      { time: 2.62, presetId: 'cam_whoosh_soft', volume: 0.42 },
      { time: 5.02, presetId: 'cam_whoosh_soft', volume: 0.55 },
      { time: 7.32, presetId: 'cam_whoosh_soft', volume: 0.45 },
    ],
  },
};
