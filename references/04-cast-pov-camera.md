# 04 — Cast, Alex MC Identity, POV Hands & Camera Rails

## 1. Canonical Protagonist — Alex MC (`src/characters/alex-profile.js`)

The first-person POV rig automatically inherits Alex's signature branding:
- Charcoal-navy jacket sleeves (`0x262d42`) with amber-orange (`0xf97316`) + cream (`0xfef3c7`) stripe piping
- Iconic sky-blue analog wristwatch with orange second hand on left wrist
- `#38bdf8` speaker pill badge (`who: 'alex'` in captions)

For mirrors, CCTV, or 3rd-person glimpses of Alex, import the matching character preset:
```js
import { getAlexCharacterDef } from '../../src/characters/alex-profile.js';
const CAST = [getAlexCharacterDef({ id: 'alex_npc', pos: [0, -4], visible: false })];
```

## 2. POV Hand Modes (`beat.pov` or `episode.defaultPov`)

Hidden by default (`defaultPov: 'none'`). Enable per beat only when the shot calls for hands:

| Mode | Purpose |
| :--- | :--- |
| `'none'` / `'hide_all'` | Clean unobstructed POV camera (default) |
| `'flashlight'` (alias `'explore'`) | Left hand open w/ wristwatch + right hand holding flashlight casting golden beam |
| `'phone_closeup'` | Holding iPhone Pro w/ Dynamic Island close to lens (`phoneAlert: true` switches to red alert screen) |
| `'two_hand_phone'` | Both hands gripping phone steadily |
| `'point_warn'` | Pointing forward dramatically toward a threat or landmark |
| `'reach_hand'` | Reaching forward toward companion / door / object |
| `'hold_strap'` | Gripping overhead subway/bus strap |
| `'sprint_run'` | Pumping fists synced to running camera bob |
| `'shield_face'` | Defensive hands raised near lens |
| `'check_watch'` | Turning left wrist up to inspect Alex's analog watch |
| `'wave_intro'` | Friendly wave to a character / viewer |
| `'knock_door'` | Right fist knocking forward |
| `'panic_grip'` | Tense wide-spread panic hands at lower frame |
| `'idle'` / `'front_stand'` | Neutral relaxed lower-frame POV hands |

## 3. Articulated Characters (`cast[]` & `beat.actors[id]`)

### Character Definition (`cast[]`)
```js
{
  id: 'maya',
  name: 'MAYA',
  speakerBg: '#ea580c',
  look: {
    body: 'teen',         // 'adult' | 'teen' | 'kid' | 'tall' | 'chubby' | 'elder'
    hair: 'bob',          // 'short' | 'bob' | 'long' | 'ponytail' | 'spiky' | 'curly' | 'bald' | 'hood'
    hairColor: 0x231812,
    skin: 0xf5cca6,
    outfit: 'hoodie',     // 'hoodie' | 'jacket' | 'shirt' | 'suit' | 'dress' | 'uniform'
    top: 0xea580c,
    bottom: 0x2d3748,
    shoes: 0x1e293b,
    accessory: null,      // 'glasses' | 'mask' | 'scarf' | 'backpack' | 'cape'
    eyeStyle: 'anime',
    eyeColor: 0x3b2314,
  },
  pos: [-0.6, -4.0],      // [x, z] or [x, y, z]
  facing: 'camera',       // 'camera' | degrees | [x, z] | actorId
}
```

### Valid Emotions (`emotion`) — 17 total
`neutral`, `happy`, `laugh`, `sad`, `cry`, `angry`, `scared`, `surprised`, `smirk`, `love`, `sleepy`, `worried`, `determined`, `disgusted`, `creepy`, `blank`, `possessed`.

### Valid Gestures (`gesture`) — 23 total
`idle`, `wave`, `point`, `point_up`, `cross_arms`, `hips`, `think`, `shrug`, `cheer`, `reach`, `reach_both`, `phone`, `phone_call`, `scared`, `facepalm`, `talk`, `clap`, `hold`, `stop`, `arms_up`, `bow_hands`, `dance`, `flashlight`.

### Valid Poses & Held Props
- `pose`: `'stand' | 'sit' | 'crouch' | 'lie'`
- `hold`: `null | 'phone' | 'umbrella' | 'flashlight' | 'sword' | 'cup' | 'book' | 'candle' | 'bag'`
- Walking along a path: `path: [[x1, z1], [x2, z2]]`, `walk: 'walk' | 'run' | 'sneak' | 'stumble'`, optional `startAt` (0..1), `arrive` (0..1).

## 4. First-Person Camera Staging (`beat.cam`)

- **Standing eye height:** `y = 1.55` to `1.62`. **Seated:** `y = 1.18` to `1.25`.
- **Simple move:** `cam: { from: { pos, look, fov?, roll? }, to: { pos, look, fov?, roll? }, ease: 'inOutCubic', walk: 'walk' }`.
- **Multi-keyframe rail:** `cam: { keys: [{ t: 0, pos, look }, { t: 0.4, look: 'actor:maya', ease: 'outBack' }, { t: 1, look: 'gapura' }] }`.
- **Smart `look` targets:** `[x, y, z]`, `'actor:<id>'`, `'actor:<id>:chest'`, `'actor:<id>:feet'`, or any environment anchor name (`'gapura'`, `'signpost'`, `'table'`, `'crosswalk'`).
- **Camera feel:** `walk: 'walk' | 'run'` (adds realistic stride bob), `handheld: 0.4` (organic fBm sway), `shake: 0.35` (damped impact tremor).
