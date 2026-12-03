# 01 — Episode Schema, Beats, Captions, FX & Audio

Start any new episode by copying `episodes/_detailed-template/episode.js` to `episodes/<slug>/episode.js`.

## Minimal Episode Skeleton

```js
import { getAlexCharacterDef } from '../../src/characters/alex-profile.js';

const CAST = [
  {
    id: 'maya',
    name: 'MAYA',
    speakerBg: '#ea580c',
    look: {
      body: 'teen', hair: 'bob', hairColor: 0x231812, skin: 0xf5cca6,
      top: 0xea580c, outfit: 'hoodie', bottom: 0x2d3748, eyeStyle: 'anime', eyeColor: 0x3b2314,
    },
    pos: [-0.6, -4.0],
    facing: 'camera',
  },
];

let t = 0;
function beat(id, dur, spec) {
  const b = { id, start: t, end: t + dur, ...spec };
  t += dur;
  return b;
}

const beats = [
  beat('b01_hook', 3.5, {
    genre: 'folklore_horror',
    pov: 'flashlight',
    world: { env: 'haunted_mountain', sky: 'night_clear', weather: 'fireflies' },
    actors: { maya: { pos: [-0.75, -3.9], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'scared' } },
    cam: {
      from: { pos: [0, 1.56, 1.4], look: [0, 1.42, -9.8] },
      to:   { pos: [0, 1.56, -0.6], look: [0, 1.45, -9.8] },
      walk: 'walk',
    },
    captions: [{ start: 0.3, end: 3.2, who: 'maya', text: 'Jangan lewati *gerbang* itu!' }],
  }),
];

export default {
  id: 'my-slug',
  stageId: 'universal',
  title: 'My Episode Title',
  duration: t,
  genre: 'folklore_horror',
  world: { env: 'haunted_mountain' },   // or { sceneKit: CUSTOM_BLUEPRINT }
  fov: 124,
  post: { fisheye: 1.44, ink: { width: 2.15 } },
  pov: {
    phone: {
      timeText: '22:14', lockSender: 'MAYA', lockPreview: 'jangan naik...',
      alertBanner: 'PERINGATAN', alertTitle: 'POS 3', alertHighlight: 'JANGAN LEWATI GERBANG',
      alertLine1: 'suhu turun drastis', alertLine2: 'sinyal hilang', alertLine3: '', liveTag: '● LIVE',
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
```

## Per-Beat Fields Reference

| Field | Format / Options |
| :--- | :--- |
| `world` | `{ env?, sceneKit?, sky?, skyOverrides?, weather?, weatherIntensity?, fog?: [near, far], envOptions?, doors?: { doorName: { from, to, start, end } } }`. Setting `world.env` on a beat cleanly overrides episode-level `world.sceneKit`. |
| `genre` | Overrides mood lighting, color grade, and caption style for this beat. |
| `pov` | `'none'` (default) or any of the 14 POV hand modes (`references/04-cast-pov-camera.md`). Set `phoneAlert: true` on `phone_closeup` beats to show the red alert screen. |
| `cam` | `{ from: { pos, look, fov?, roll? }, to: {...}, keys?: [{ t\|at, pos, look, fov?, roll?, ease? }], walk?: 'walk'\|'run', shake?: number, handheld?: number }`. |
| `actors` | `{ [actorId]: { pos, path?: [[x,z],...], walk?: 'walk'\|'run'\|'sneak'\|'stumble', facing, look, gesture, emotion, pose, hold, lean, visible } }`. **IMPORTANT:** `UniversalStage` inherits `visible` from prior beats — ALWAYS explicitly set `visible: true` or `visible: false` on EVERY actor in EVERY beat! Speaking actors auto-upgrade `'idle'` → `'talk'` with conversational head nods. |
| `animate` | **Animate what VO is talking about!** Deterministic array animating named `b.prop(name, obj)` scene props synced to beat progress `u (0..1)`. Supports BOTH single-segment `{ prop, from, to, start, end, ease }` AND **multi-keyframe piecewise trajectories** `{ prop, keys: [{ t: 0, x, y, z, ry }, { t: 0.35, x, z, ry, ease: 'inOutCubic' }, { t: 1, x, z, ry, ease: 'inQuad' }], autoYaw?: true }` (use `VEHICLE_KIT.buildLaneChangeKeys(...)` for vehicle maneuvers so cars NEVER cut diagonally through another vehicle!). Also supports `scale,scaleX,scaleY,scaleZ,visible,relative,wave,showAfter,hideAfter`. **DETERMINISM LAW:** Reset every prop ever animated by `beat.animate` via a `fullPropState(...)` helper on EVERY beat (defaulting inactive off-duty traffic to `visible: false`) so random `mid-after-last` seeks are 100% bit-identical and zero hidden props collide or teleport! |
| `onUpdate` | Optional pure deterministic callback `({ env, props, localTime, u, globalTime }) => { ... }` for complex custom visual demonstrations synced to VO. |
| `captions` | `[{ start, end, who?: actorId\|'alex', color?: '#fde047', text: 'Highlight *keywords* in yellow' }]` (times relative to beat start). Set `captionStyle: 'survival'` on episode/beat for ultra-clean color-coded speaker subtitles with zero badge box (ideal for fast reactive dialogue!). |
| `light` | `{ flicker?: [{ at, dur }], blackout?: [[u0, u1]], lightning?: [t], unstable?: number }`. |
| `fx` | `{ blinkAt?: [t], wakeUp?: boolean, fadeIn?: dur, fadeOut?: dur, flash?: [{ at, color, dur }], underwater?: number \| { from, to, ease?, riseFrom?, riseTo? }, waterRise?: number \| { from, to }, underwaterColor?: hex, underwaterDome?: boolean }`. Setting `underwater > 0` activates teal underwater fog, lens submersion tint, and overhead Snell's Window caustics + rising bubbles! |
| `transition` | `'fade' \| 'flash' \| 'whip' \| 'submerge' \| 'breach' \| 'mask'` — use `'submerge'`, `'breach'`, or `'mask'` for **Continuous Non-Scene Occlusion Swaps** that switch environments seamlessly inside murky water/splash/darkness without jarring hard cuts! |
| `locationStamp` | Top-left instant context header (zero intro exposition!): `{ title: 'MARLIN BEACH • 6:42 PM', sub: 'Miami • Part 2' }`. |
| `recapChoice` | Top-center series continuity pill: `{ kicker: 'YOU CHOSE', label: 'THE HATCH', bg: '#dc2626' }`. |
| `hud` | `'rec' \| 'cctv'` (optional camera recording overlay). |
| `titleCard` | `{ text, sub?, style? }`. |
| `choiceUI` | Interactive A/B ending overlay: `{ kicker?: 'PART 3 • YOU DECIDE', title: 'WHAT WOULD\nYOU DO?', optionA: { key?: 'A', label: 'BOAT' }, orLabel?: 'OR', optionB: { key?: 'B', label: 'HELICOPTER' }, colorA?: '#2563eb', colorB?: '#dc2626', footer: 'Comment below ↓' }` (pair with `blur: 0.55`, `pov: 'none'`). |

## Audio & Lip-Sync Pipeline

- **Quick Procedural SFX:** Add `audio.ambienceTracks` and `audio.events` in `episode.js` (auto-exported by `render/render-sfx.mjs`).
- **Custom Stereo Python SFX:** Place `episodes/<slug>/sfx/build_sfx.py` (`--out <wav>`) — `make.sh` automatically detects and runs it instead of `render-sfx.mjs`! Import `render/sfx_studio_lib.py` for ready-made underwater low-pass muffling (`apply_underwater_lowpass`), `add_heartbeat`, `add_bubbles`, `add_hatch_clang`, `add_water_spray`, `add_surf_breach_splash`, `add_tsunami_roar`, `add_helicopter_rotor`, and `add_tension_riser`.
- **Real 24fps Voice Lip-Sync:** Put `episodes/<slug>/voice.mp3` + `episodes/<slug>/lipsync.js` (generated via `python3 render/extract-lipsync.py --schedule episodes/<slug>/vo/schedule.json --out-lipsync episodes/<slug>/lipsync.js --out-voice episodes/<slug>/voice.mp3`). Without `lipsync.js`, `UniversalStage` auto-generates text-aware phonetic viseme lip-sync from `captions`.
