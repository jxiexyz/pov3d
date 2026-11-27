/**
 * LIGNE CLAIRE GENRE / MOOD PRESETS
 *
 * Every genre uses Franco-Belgian Ligne Claire color scripting:
 *  - Bright, even gouache hemisphere lighting + subtle directional cel step (NEVER muddy grey shadows!)
 *  - Zero film grain (`grain: 0.0`) & zero dirty vignette (`vignette: 0.0..0.06`) for crisp comic print clarity
 *  - Distinct atmospheric color palettes per genre (twilight adventure, pastel romance, indigo nocturne horror, etc.)
 */

const base = {
  sky: null,
  lights: { hemiSky: 0xf8fafc, hemiGround: 0xa8b2c1, hemi: 1.48, keyColor: 0xfff8eb, key: 1.15, rimColor: 0xbae6fd, rim: 0.35, practical: 0.9, ambient: 0.0 },
  fog: { scale: 1.35, color: 'horizon' },
  grade: {
    exposure: 1.02, contrast: 1.02, saturation: 1.08, temperature: 0.0, tint: 0.0,
    lift: [0, 0, 0], gain: [1, 1, 1],
    vignette: 0.0, grain: 0.0, bloom: 0.03, bloomThreshold: 0.90, ca: 0.0,
    vhs: 0.0, letterbox: 0.0, sharpen: 0.08,
  },
  camera: { handheld: 0.28, fov: 72 },
  caption: { style: 'clean', highlight: '#fde047' },
  weather: null,
};

const merge = (a, b) => {
  const out = { ...a };
  for (const [k, v] of Object.entries(b || {})) {
    out[k] = v && typeof v === 'object' && !Array.isArray(v) ? { ...(a[k] || {}), ...v } : v;
  }
  return out;
};

const G = (over) => merge(base, over);

export const GENRES = {
  storytime: G({ caption: { style: 'pop', highlight: '#facc15' } }),

  ligne_claire: G({
    sky: 'twilight',
    lights: { hemiSky: 0xf5d6eb, hemiGround: 0x8c7b96, hemi: 1.55, keyColor: 0xfff0d4, key: 1.05, rimColor: 0xf9a8d4, rim: 0.35, practical: 1.0 },
    grade: { exposure: 1.03, contrast: 1.02, saturation: 1.12, vignette: 0.0, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.22, fov: 72 },
    caption: { style: 'clean', highlight: '#fde047' },
  }),

  horror: G({
    sky: 'night_clear',
    lights: { hemiSky: 0xa5b8db, hemiGround: 0x4b556e, hemi: 1.05, keyColor: 0xcbd8f2, key: 0.85, rimColor: 0x93c5fd, rim: 0.4, practical: 1.05 },
    fog: { scale: 0.9 },
    grade: { exposure: 0.98, contrast: 1.05, saturation: 0.92, temperature: -0.08, lift: [0.01, 0.015, 0.035], vignette: 0.08, grain: 0.0, bloom: 0.06 },
    camera: { handheld: 0.55, fov: 78 },
    caption: { style: 'horror', highlight: '#ff4d4d' },
  }),

  psychological_thriller: G({
    sky: 'overcast_rain',
    lights: { hemiSky: 0xd2e0e8, hemiGround: 0x6b7c87, hemi: 1.25, keyColor: 0xe8f1f5, key: 0.95, rimColor: 0x99f6e4, rim: 0.35 },
    fog: { scale: 1.0 },
    grade: { contrast: 1.06, saturation: 0.88, temperature: -0.05, tint: -0.03, lift: [0.01, 0.02, 0.025], vignette: 0.06, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.42, fov: 68 },
    caption: { style: 'typewriter', highlight: '#5eead4' },
  }),

  mystery: G({
    sky: 'twilight',
    lights: { hemiSky: 0xe2c6ee, hemiGround: 0x6d5c82, hemi: 1.35, keyColor: 0xffe4be, key: 1.05, rimColor: 0xc4b5fd, rim: 0.45 },
    grade: { contrast: 1.04, saturation: 1.06, temperature: 0.02, lift: [0.02, 0.01, 0.03], vignette: 0.05, grain: 0.0, bloom: 0.05 },
    camera: { handheld: 0.32, fov: 70 },
    caption: { style: 'typewriter', highlight: '#fde047' },
  }),

  crime_noir: G({
    sky: 'storm',
    weather: 'rain',
    lights: { hemiSky: 0xd1d8e2, hemiGround: 0x525b6b, hemi: 1.12, keyColor: 0xf8fafc, key: 1.15, rimColor: 0xe2e8f0, rim: 0.55, practical: 1.15 },
    fog: { scale: 0.95 },
    grade: { contrast: 1.14, saturation: 0.38, vignette: 0.1, grain: 0.0, bloom: 0.06 },
    camera: { handheld: 0.28, fov: 62 },
    caption: { style: 'typewriter', highlight: '#f87171' },
  }),

  found_footage: G({
    sky: 'night_clear',
    lights: { hemiSky: 0xb4c4d8, hemiGround: 0x4b5566, hemi: 1.05, keyColor: 0xdbeafe, key: 0.85, rim: 0.3, practical: 1.0 },
    fog: { scale: 0.85 },
    grade: { contrast: 1.08, saturation: 0.82, temperature: 0.02, vignette: 0.08, grain: 0.0, bloom: 0.05, vhs: 0.12 },
    camera: { handheld: 0.85, fov: 82 },
    caption: { style: 'boxed', highlight: '#fef08a' },
  }),

  folklore_horror: G({
    sky: 'foggy_dread',
    weather: 'ash',
    lights: { hemiSky: 0xd9e8be, hemiGround: 0x56634d, hemi: 1.15, keyColor: 0xecf4c8, key: 0.9, rimColor: 0xbef264, rim: 0.35, practical: 1.1 },
    fog: { scale: 0.8 },
    grade: { contrast: 1.05, saturation: 0.88, temperature: 0.04, tint: -0.06, vignette: 0.08, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.48, fov: 76 },
    caption: { style: 'horror', highlight: '#bef264' },
  }),

  survival: G({
    sky: 'overcast_rain',
    weather: 'snow',
    lights: { hemiSky: 0xe8f1fa, hemiGround: 0x7c8b9c, hemi: 1.4, keyColor: 0xf0f7ff, key: 1.0, rimColor: 0xbae6fd, rim: 0.35 },
    fog: { scale: 0.9 },
    grade: { contrast: 1.04, saturation: 0.88, temperature: -0.08, vignette: 0.04, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.55, fov: 74 },
  }),

  romance: G({
    sky: 'sunset',
    weather: 'petals',
    lights: { hemiSky: 0xffe4ef, hemiGround: 0x9c788a, hemi: 1.52, keyColor: 0xffd6b8, key: 1.18, rimColor: 0xf9a8d4, rim: 0.5, practical: 1.0 },
    grade: { exposure: 1.04, contrast: 1.0, saturation: 1.12, temperature: 0.06, tint: 0.03, lift: [0.02, 0.01, 0.02], vignette: 0.0, grain: 0.0, bloom: 0.08 },
    camera: { handheld: 0.2, fov: 62 },
    caption: { style: 'clean', highlight: '#f9a8d4' },
  }),

  comedy: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0xb0bac9, hemi: 1.62, keyColor: 0xfffbeb, key: 1.15, rim: 0.3 },
    grade: { exposure: 1.04, contrast: 1.02, saturation: 1.18, vignette: 0.0, grain: 0.0, bloom: 0.02 },
    camera: { handheld: 0.18, fov: 74 },
    caption: { style: 'pop', highlight: '#fde047' },
  }),

  slice_of_life: G({
    sky: 'day_cloudy',
    lights: { hemiSky: 0xfff8eb, hemiGround: 0xab9d8e, hemi: 1.55, keyColor: 0xfff2dc, key: 1.12, rimColor: 0xfde68a, rim: 0.35 },
    grade: { exposure: 1.03, contrast: 1.0, saturation: 1.06, temperature: 0.04, lift: [0.015, 0.015, 0.01], vignette: 0.0, grain: 0.0, bloom: 0.03 },
    camera: { handheld: 0.2, fov: 66 },
  }),

  wholesome: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xfff0d6, hemiGround: 0xa68977, hemi: 1.55, keyColor: 0xffd8a8, key: 1.18, rimColor: 0xfde68a, rim: 0.45 },
    grade: { exposure: 1.04, contrast: 1.0, saturation: 1.12, temperature: 0.08, lift: [0.02, 0.015, 0.0], vignette: 0.0, grain: 0.0, bloom: 0.06 },
    camera: { handheld: 0.18, fov: 64 },
    caption: { style: 'clean', highlight: '#fcd34d' },
  }),

  drama: G({
    sky: 'golden_hour',
    lights: { hemiSky: 0xdbe8f0, hemiGround: 0x7c726b, hemi: 1.35, keyColor: 0xffca99, key: 1.2, rimColor: 0x7dd3fc, rim: 0.45 },
    grade: { contrast: 1.05, saturation: 1.02, temperature: 0.03, vignette: 0.05, grain: 0.0, bloom: 0.05 },
    camera: { handheld: 0.28, fov: 58 },
  }),

  sad: G({
    sky: 'overcast_rain',
    weather: 'rain',
    lights: { hemiSky: 0xd1dce8, hemiGround: 0x6b7688, hemi: 1.3, keyColor: 0xe2e8f0, key: 0.95, rimColor: 0x93c5fd, rim: 0.35 },
    fog: { scale: 0.95 },
    grade: { exposure: 1.0, contrast: 1.0, saturation: 0.78, temperature: -0.08, lift: [0.015, 0.02, 0.035], vignette: 0.05, grain: 0.0, bloom: 0.03 },
    camera: { handheld: 0.24, fov: 60 },
    caption: { style: 'clean', highlight: '#93c5fd' },
  }),

  action: G({
    sky: 'day_cloudy',
    lights: { hemiSky: 0xdbeafe, hemiGround: 0x8a7d72, hemi: 1.45, keyColor: 0xffcca0, key: 1.3, rimColor: 0x7dd3fc, rim: 0.5 },
    grade: { contrast: 1.08, saturation: 1.12, temperature: 0.02, vignette: 0.04, grain: 0.0, bloom: 0.05 },
    camera: { handheld: 0.48, fov: 80 },
    caption: { style: 'bold', highlight: '#f97316' },
  }),

  scifi: G({
    sky: 'space',
    lights: { hemiSky: 0xdcf7ff, hemiGround: 0x52637a, hemi: 1.38, keyColor: 0xf0faff, key: 1.12, rimColor: 0x67e8f9, rim: 0.55, practical: 1.0 },
    grade: { contrast: 1.04, saturation: 1.06, temperature: -0.05, vignette: 0.04, grain: 0.0, bloom: 0.08 },
    camera: { handheld: 0.24, fov: 72 },
    caption: { style: 'boxed', highlight: '#67e8f9' },
  }),

  cyberpunk: G({
    sky: 'night_city',
    weather: 'rain',
    lights: { hemiSky: 0xe2a8ff, hemiGround: 0x483b6b, hemi: 1.28, keyColor: 0xbae6fd, key: 1.0, rimColor: 0xf472b6, rim: 0.65, practical: 1.15 },
    fog: { scale: 1.0, color: 0x3b2458 },
    grade: { contrast: 1.06, saturation: 1.18, tint: 0.04, lift: [0.02, 0.0, 0.03], vignette: 0.05, grain: 0.0, bloom: 0.1 },
    camera: { handheld: 0.35, fov: 76 },
    caption: { style: 'bold', highlight: '#f0abfc' },
  }),

  fantasy: G({
    sky: 'fantasy_pastel',
    weather: 'spores',
    lights: { hemiSky: 0xfff5ff, hemiGround: 0x9c8cb8, hemi: 1.55, keyColor: 0xfff0c8, key: 1.15, rimColor: 0xd8b4fe, rim: 0.45 },
    grade: { exposure: 1.04, contrast: 1.0, saturation: 1.14, tint: 0.03, vignette: 0.0, grain: 0.0, bloom: 0.08 },
    camera: { handheld: 0.2, fov: 68 },
    caption: { style: 'clean', highlight: '#fcd34d' },
  }),

  fairytale: G({
    sky: 'fantasy_pastel',
    weather: 'fireflies',
    lights: { hemiSky: 0xffffff, hemiGround: 0xb4a6d8, hemi: 1.6, keyColor: 0xfff4de, key: 1.12, rimColor: 0xf9a8d4, rim: 0.45 },
    grade: { exposure: 1.05, contrast: 1.0, saturation: 1.16, vignette: 0.0, grain: 0.0, bloom: 0.08 },
    camera: { handheld: 0.15, fov: 66 },
    caption: { style: 'pop', highlight: '#f9a8d4' },
  }),

  adventure: G({
    sky: 'twilight',
    lights: { hemiSky: 0xf2d8ec, hemiGround: 0x857a8f, hemi: 1.52, keyColor: 0xffebb8, key: 1.15, rimColor: 0xf9a8d4, rim: 0.4 },
    grade: { contrast: 1.03, saturation: 1.14, temperature: 0.04, vignette: 0.0, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.32, fov: 74 },
    caption: { style: 'bold', highlight: '#fbbf24' },
  }),

  motivational: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xffedd1, hemiGround: 0x8f7a6d, hemi: 1.48, keyColor: 0xffc987, key: 1.25, rimColor: 0xfde68a, rim: 0.55 },
    grade: { contrast: 1.04, saturation: 1.1, temperature: 0.08, vignette: 0.03, grain: 0.0, bloom: 0.07 },
    camera: { handheld: 0.24, fov: 60 },
    caption: { style: 'bold', highlight: '#fbbf24' },
  }),

  kids_cartoon: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0xb8c2d1, hemi: 1.68, keyColor: 0xffffff, key: 1.08, rim: 0.3 },
    grade: { exposure: 1.05, contrast: 1.0, saturation: 1.24, vignette: 0.0, grain: 0.0, bloom: 0.0 },
    camera: { handheld: 0.1, fov: 70 },
    caption: { style: 'pop', highlight: '#22d3ee' },
  }),

  historical: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xf9ebd2, hemiGround: 0x94806c, hemi: 1.45, keyColor: 0xffe0b2, key: 1.12, rimColor: 0xffedd5, rim: 0.35 },
    grade: { contrast: 1.03, saturation: 0.78, temperature: 0.14, lift: [0.025, 0.015, 0.0], vignette: 0.06, grain: 0.0, bloom: 0.04 },
    camera: { handheld: 0.18, fov: 60 },
    caption: { style: 'typewriter', highlight: '#fcd34d' },
  }),

  facts_explainer: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0xb4bfd0, hemi: 1.6, keyColor: 0xffffff, key: 1.1, rim: 0.4 },
    grade: { contrast: 1.02, saturation: 1.12, vignette: 0.0, grain: 0.0, bloom: 0.02 },
    camera: { handheld: 0.1, fov: 64 },
    caption: { style: 'pop', highlight: '#38bdf8' },
  }),
};

GENRES.thriller = GENRES.psychological_thriller;
GENRES.noir = GENRES.crime_noir;
GENRES.crime = GENRES.crime_noir;
GENRES.creepypasta = GENRES.horror;
GENRES.horor_lokal = GENRES.folklore_horror;
GENRES.sci_fi = GENRES.scifi;
GENRES.cozy = GENRES.wholesome;
GENRES.tragedy = GENRES.sad;
GENRES.reddit_story = GENRES.storytime;
GENRES.facts = GENRES.facts_explainer;
GENRES.default = GENRES.storytime;

export const GENRE_NAMES = Object.keys(GENRES);

export function resolveMood(genre = 'storytime', ...overrides) {
  let m = GENRES[genre] || GENRES.storytime;
  for (const o of overrides) if (o) m = merge(m, o);
  return m;
}
