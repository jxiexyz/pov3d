/**
 * GENRE / MOOD PRESETS — one switch (`genre: 'romance'`) restyles a whole episode:
 * sky, lighting palette, fog, color grade, bloom, grain, camera feel, weather & caption style.
 *
 * Any field can be overridden per episode (`episode.mood = {...}`) or per beat (`beat.mood`).
 */

const base = {
  sky: null, // null => keep the environment's default sky
  lights: { hemiSky: 0xf1f5ff, hemiGround: 0x6b7280, hemi: 1.1, keyColor: 0xfff6e8, key: 1.9, rimColor: 0x9cc8ff, rim: 0.6, practical: 1.0, ambient: 0.0 },
  fog: { scale: 1.0, color: 'horizon' },
  grade: {
    exposure: 1.0, contrast: 1.04, saturation: 1.06, temperature: 0.0, tint: 0.0,
    lift: [0, 0, 0], gain: [1, 1, 1],
    vignette: 0.22, grain: 0.025, bloom: 0.22, bloomThreshold: 0.82, ca: 0.0,
    vhs: 0.0, letterbox: 0.0, sharpen: 0.15,
  },
  camera: { handheld: 0.35, fov: 72 },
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

  horror: G({
    sky: 'night_clear',
    lights: { hemiSky: 0x8fa3c7, hemiGround: 0x1a1d26, hemi: 0.55, keyColor: 0xaebfe0, key: 0.75, rimColor: 0x6b8cff, rim: 0.55, practical: 1.1 },
    fog: { scale: 0.6 },
    grade: { exposure: 0.95, contrast: 1.12, saturation: 0.78, temperature: -0.12, lift: [0.0, 0.01, 0.03], vignette: 0.48, grain: 0.06, bloom: 0.28, ca: 0.0015 },
    camera: { handheld: 0.7, fov: 78 },
    caption: { style: 'horror', highlight: '#ff4d4d' },
  }),

  psychological_thriller: G({
    sky: 'overcast_rain',
    lights: { hemiSky: 0xbfd0d8, hemiGround: 0x2a3036, hemi: 0.8, keyColor: 0xdfe8ee, key: 1.1, rimColor: 0x7dd3c7, rim: 0.5 },
    fog: { scale: 0.75 },
    grade: { contrast: 1.15, saturation: 0.72, temperature: -0.06, tint: -0.04, lift: [0.0, 0.02, 0.02], vignette: 0.42, grain: 0.045, bloom: 0.12, letterbox: 0.08 },
    camera: { handheld: 0.55, fov: 68 },
    caption: { style: 'typewriter', highlight: '#5eead4' },
  }),

  mystery: G({
    sky: 'dusk',
    lights: { hemiSky: 0xb7a8d9, hemiGround: 0x241f33, hemi: 0.75, keyColor: 0xffd8a8, key: 1.2, rimColor: 0x8b7cff, rim: 0.7 },
    grade: { contrast: 1.1, saturation: 0.88, temperature: 0.03, lift: [0.02, 0.0, 0.04], vignette: 0.4, grain: 0.04, bloom: 0.25 },
    camera: { handheld: 0.4, fov: 70 },
    caption: { style: 'typewriter', highlight: '#c4b5fd' },
  }),

  crime_noir: G({
    sky: 'storm',
    weather: 'rain',
    lights: { hemiSky: 0xc9ced6, hemiGround: 0x15171c, hemi: 0.5, keyColor: 0xffffff, key: 1.5, rimColor: 0xffffff, rim: 0.9, practical: 1.3 },
    fog: { scale: 0.7 },
    grade: { contrast: 1.3, saturation: 0.15, vignette: 0.55, grain: 0.07, bloom: 0.3, bloomThreshold: 0.7, letterbox: 0.1 },
    camera: { handheld: 0.3, fov: 62 },
    caption: { style: 'typewriter', highlight: '#f87171' },
  }),

  found_footage: G({
    sky: 'night_clear',
    lights: { hemiSky: 0x9fb0c4, hemiGround: 0x15181d, hemi: 0.5, keyColor: 0xbfd0ff, key: 0.6, rim: 0.3, practical: 1.0 },
    fog: { scale: 0.5 },
    grade: { contrast: 1.18, saturation: 0.55, temperature: 0.05, tint: 0.06, vignette: 0.5, grain: 0.11, bloom: 0.2, ca: 0.004, vhs: 0.65, sharpen: 0.0 },
    camera: { handheld: 1.25, fov: 82 },
    caption: { style: 'boxed', highlight: '#fef08a' },
  }),

  folklore_horror: G({
    sky: 'foggy_dread',
    weather: 'ash',
    lights: { hemiSky: 0xc8d9a0, hemiGround: 0x20251a, hemi: 0.6, keyColor: 0xe6f0b0, key: 0.7, rimColor: 0x9cff9c, rim: 0.4, practical: 1.25 },
    fog: { scale: 0.45 },
    grade: { contrast: 1.1, saturation: 0.7, temperature: 0.05, tint: -0.12, lift: [0.02, 0.04, 0.0], vignette: 0.5, grain: 0.06, bloom: 0.2 },
    camera: { handheld: 0.6, fov: 76 },
    caption: { style: 'horror', highlight: '#bef264' },
  }),

  survival: G({
    sky: 'overcast_rain',
    weather: 'snow',
    lights: { hemiSky: 0xdbe7f3, hemiGround: 0x4a5563, hemi: 1.0, keyColor: 0xe0ecff, key: 1.0, rimColor: 0xbfe1ff, rim: 0.5 },
    fog: { scale: 0.55 },
    grade: { contrast: 1.08, saturation: 0.7, temperature: -0.15, vignette: 0.35, grain: 0.04, bloom: 0.2 },
    camera: { handheld: 0.8, fov: 74 },
  }),

  romance: G({
    sky: 'sunset',
    weather: 'petals',
    lights: { hemiSky: 0xffd9e6, hemiGround: 0x6b4a5a, hemi: 1.15, keyColor: 0xffc49a, key: 2.0, rimColor: 0xff9ad5, rim: 1.0, practical: 1.1 },
    grade: { exposure: 1.04, contrast: 0.98, saturation: 1.12, temperature: 0.1, tint: 0.05, lift: [0.03, 0.01, 0.03], vignette: 0.25, grain: 0.02, bloom: 0.55, bloomThreshold: 0.65 },
    camera: { handheld: 0.25, fov: 62 },
    caption: { style: 'clean', highlight: '#f9a8d4' },
  }),

  comedy: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0x8a94a6, hemi: 1.35, keyColor: 0xfffaf0, key: 2.2, rim: 0.5 },
    grade: { exposure: 1.05, contrast: 1.05, saturation: 1.28, vignette: 0.08, grain: 0.0, bloom: 0.12 },
    camera: { handheld: 0.2, fov: 74 },
    caption: { style: 'pop', highlight: '#fde047' },
  }),

  slice_of_life: G({
    sky: 'day_cloudy',
    lights: { hemiSky: 0xfff4e0, hemiGround: 0x8a7a6a, hemi: 1.2, keyColor: 0xffefd5, key: 1.8, rimColor: 0xffe1b0, rim: 0.6 },
    grade: { exposure: 1.03, contrast: 0.97, saturation: 1.02, temperature: 0.06, lift: [0.03, 0.03, 0.02], vignette: 0.15, grain: 0.02, bloom: 0.3 },
    camera: { handheld: 0.25, fov: 66 },
  }),

  wholesome: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xffe9c7, hemiGround: 0x7a5a4a, hemi: 1.2, keyColor: 0xffc887, key: 2.0, rimColor: 0xffd59e, rim: 0.8 },
    grade: { exposure: 1.05, contrast: 0.96, saturation: 1.1, temperature: 0.14, lift: [0.04, 0.025, 0.0], vignette: 0.2, grain: 0.02, bloom: 0.45, bloomThreshold: 0.7 },
    camera: { handheld: 0.2, fov: 64 },
    caption: { style: 'clean', highlight: '#fcd34d' },
  }),

  drama: G({
    sky: 'golden_hour',
    lights: { hemiSky: 0xbfd4e0, hemiGround: 0x3b3430, hemi: 0.85, keyColor: 0xffb877, key: 1.9, rimColor: 0x5fb6d9, rim: 0.85 },
    grade: { contrast: 1.12, saturation: 0.95, temperature: 0.04, lift: [0.0, 0.02, 0.04], gain: [1.04, 1.0, 0.96], vignette: 0.35, grain: 0.03, bloom: 0.3, letterbox: 0.1 },
    camera: { handheld: 0.35, fov: 58 },
  }),

  sad: G({
    sky: 'overcast_rain',
    weather: 'rain',
    lights: { hemiSky: 0xb9c7d6, hemiGround: 0x3a4250, hemi: 0.85, keyColor: 0xcfd9e6, key: 0.9, rimColor: 0x8fb3d9, rim: 0.5 },
    fog: { scale: 0.65 },
    grade: { exposure: 0.97, contrast: 0.95, saturation: 0.6, temperature: -0.12, lift: [0.02, 0.03, 0.05], vignette: 0.38, grain: 0.035, bloom: 0.2 },
    camera: { handheld: 0.3, fov: 60 },
    caption: { style: 'clean', highlight: '#93c5fd' },
  }),

  action: G({
    sky: 'day_cloudy',
    lights: { hemiSky: 0xbcd3e6, hemiGround: 0x3a3028, hemi: 0.95, keyColor: 0xffb070, key: 2.4, rimColor: 0x38bdf8, rim: 1.0 },
    grade: { contrast: 1.2, saturation: 1.1, temperature: 0.02, gain: [1.06, 1.0, 0.95], lift: [0.0, 0.02, 0.04], vignette: 0.32, grain: 0.03, bloom: 0.3, ca: 0.0015 },
    camera: { handheld: 0.6, fov: 80 },
    caption: { style: 'bold', highlight: '#f97316' },
  }),

  scifi: G({
    sky: 'space',
    lights: { hemiSky: 0xbfefff, hemiGround: 0x1e293b, hemi: 0.9, keyColor: 0xe0f7ff, key: 1.5, rimColor: 0x22d3ee, rim: 1.1, practical: 1.2 },
    grade: { contrast: 1.1, saturation: 1.0, temperature: -0.1, tint: -0.03, vignette: 0.3, grain: 0.02, bloom: 0.45, bloomThreshold: 0.7, ca: 0.002 },
    camera: { handheld: 0.3, fov: 72 },
    caption: { style: 'boxed', highlight: '#67e8f9' },
  }),

  cyberpunk: G({
    sky: 'night_city',
    weather: 'rain',
    lights: { hemiSky: 0xd36bff, hemiGround: 0x101030, hemi: 0.75, keyColor: 0x7dd3fc, key: 1.0, rimColor: 0xff2d95, rim: 1.4, practical: 1.5 },
    fog: { scale: 0.7, color: 0x2a1640 },
    grade: { contrast: 1.15, saturation: 1.3, tint: 0.08, lift: [0.03, 0.0, 0.06], vignette: 0.38, grain: 0.035, bloom: 0.7, bloomThreshold: 0.6, ca: 0.003 },
    camera: { handheld: 0.45, fov: 76 },
    caption: { style: 'bold', highlight: '#f0abfc' },
  }),

  fantasy: G({
    sky: 'fantasy_pastel',
    weather: 'spores',
    lights: { hemiSky: 0xfff0ff, hemiGround: 0x6b5a8a, hemi: 1.25, keyColor: 0xffe6b0, key: 2.0, rimColor: 0xc4b5fd, rim: 1.0 },
    grade: { exposure: 1.04, contrast: 1.0, saturation: 1.18, temperature: 0.04, tint: 0.05, vignette: 0.22, grain: 0.015, bloom: 0.55, bloomThreshold: 0.68 },
    camera: { handheld: 0.25, fov: 68 },
    caption: { style: 'clean', highlight: '#fcd34d' },
  }),

  fairytale: G({
    sky: 'fantasy_pastel',
    weather: 'fireflies',
    lights: { hemiSky: 0xffffff, hemiGround: 0x9a8acb, hemi: 1.35, keyColor: 0xfff1d6, key: 1.9, rimColor: 0xf9a8d4, rim: 0.9 },
    grade: { exposure: 1.06, contrast: 0.95, saturation: 1.22, tint: 0.04, lift: [0.04, 0.03, 0.05], vignette: 0.18, grain: 0.0, bloom: 0.5, bloomThreshold: 0.66 },
    camera: { handheld: 0.15, fov: 66 },
    caption: { style: 'pop', highlight: '#f9a8d4' },
  }),

  adventure: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xe0f2fe, hemiGround: 0x5a4a30, hemi: 1.15, keyColor: 0xffe2b0, key: 2.3, rimColor: 0x7dd3fc, rim: 0.7 },
    grade: { contrast: 1.08, saturation: 1.15, temperature: 0.06, vignette: 0.22, grain: 0.02, bloom: 0.3 },
    camera: { handheld: 0.45, fov: 74 },
    caption: { style: 'bold', highlight: '#fbbf24' },
  }),

  motivational: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xffe2b8, hemiGround: 0x4a3a30, hemi: 1.0, keyColor: 0xffb45e, key: 2.4, rimColor: 0xffd28a, rim: 1.2 },
    grade: { contrast: 1.1, saturation: 1.08, temperature: 0.12, gain: [1.05, 1.0, 0.94], vignette: 0.3, grain: 0.02, bloom: 0.55, bloomThreshold: 0.65, letterbox: 0.06 },
    camera: { handheld: 0.3, fov: 60 },
    caption: { style: 'bold', highlight: '#fbbf24' },
  }),

  kids_cartoon: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0x9aa5b8, hemi: 1.45, keyColor: 0xffffff, key: 2.0, rim: 0.4 },
    grade: { exposure: 1.06, contrast: 1.0, saturation: 1.4, vignette: 0.0, grain: 0.0, bloom: 0.1 },
    camera: { handheld: 0.1, fov: 70 },
    caption: { style: 'pop', highlight: '#22d3ee' },
  }),

  historical: G({
    sky: 'golden_hour',
    weather: 'dust',
    lights: { hemiSky: 0xf5e1c0, hemiGround: 0x5a4632, hemi: 1.0, keyColor: 0xffd59a, key: 1.8, rimColor: 0xffe7c2, rim: 0.6 },
    grade: { contrast: 1.05, saturation: 0.45, temperature: 0.22, lift: [0.05, 0.03, 0.0], vignette: 0.45, grain: 0.06, bloom: 0.25 },
    camera: { handheld: 0.2, fov: 60 },
    caption: { style: 'typewriter', highlight: '#fcd34d' },
  }),

  facts_explainer: G({
    sky: 'day_clear',
    lights: { hemiSky: 0xffffff, hemiGround: 0x94a3b8, hemi: 1.3, keyColor: 0xffffff, key: 2.0, rim: 0.7 },
    grade: { contrast: 1.04, saturation: 1.12, vignette: 0.1, grain: 0.0, bloom: 0.15 },
    camera: { handheld: 0.1, fov: 64 },
    caption: { style: 'pop', highlight: '#38bdf8' },
  }),
};

// Friendly aliases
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
