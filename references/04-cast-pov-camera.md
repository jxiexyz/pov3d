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
| `'swim_stroke'` | Dual alternating breaststroke / underwater swimming sweep |
| `'climb_ladder'` | Alternating vertical rung-by-rung climbing grip |
| `'push_overhead'` | Both hands straining upward against heavy hatch / ceiling lid |
| `'turn_valve'` | Both hands gripping & turning a circular wheel/hatch valve |
| `'grab_ledge'` | Both hands planted firmly gripping a ledge, car roof, or boat edge |
| `'grab_hand'` | Urgent right-hand forward/upward reach to grab a companion's hand or rescue ladder |
| `'idle'` / `'front_stand'` | Neutral relaxed lower-frame POV hands |

## 3. Articulated Characters — Studio Character Kit v2 (`cast[]` & `beat.actors[id]`)

Upgraded non-stickman ~3.8-head Ligne Claire Webtoon proportions (`src/characters/toon-character.js`, `character-hair.js`, `character-wardrobe.js`, `character-hands.js`): wide-oval expressive head, sculpted rounded-trapezoid torso, thick sleeves, wide straight-cut trousers, chunky sneakers/dress shoes/boots, 1024×1024 HD expressions, and 5-pose stylized hands (`relaxed`, `open`, `point`, `fist`, `thumbs_up`).

### Ready-to-Use Presets (`preset` or `createPresetCharacterDef`)
- `'male_casual'` — tousled dark brown hair, navy crewneck w/ chest patch, charcoal trousers, black/white sneakers
- `'female_casual'` — long wavy dark brown hair, twin white hairpins, pearl earrings, pendant necklace, coral-red square-neck blouse, charcoal trousers, white sneakers
- `'male_suit'` — formal suit jacket + lapels + white dress shirt + necktie + side-part hair + oxford dress shoes
- `'female_office'` — tailored blazer/blouse + trousers + earrings + necklace + dress shoes
- `'casual_tee'` — short-sleeve crewneck t-shirt + jeans + sneakers
- `'street_hoodie'` — wolf-cut hair + hoodie + straight pants + sneakers

### Custom Character Definition (`cast[]`) — Mix & Match Any Outfit for the Story!
```js
{
  id: 'maya',
  name: 'MAYA',
  speakerBg: '#ea580c',
  preset: 'female_casual',  // Optional base preset; override any field in `look`!
  look: {
    gender: 'female',       // 'male' | 'female' (adjusts silhouette & default hair/top)
    body: 'adult',          // 'adult' | 'teen' | 'kid' | 'tall' | 'chubby' | 'elder'
    hair: 'long',           // 'short' | 'messy_short' | 'side_part' | 'long' | 'long_wavy' | 'bob' | 'wolf_cut' | 'ponytail' | 'twintails' | 'bun' | 'spiky' | 'curly' | 'buzz' | 'bald' | 'hood' | 'cap' | 'beanie' | 'guard_cap' | 'helmet'
    hairColor: 0x3a261e,
    skin: 0xfad2ad,
    outfit: 'blouse',       // 'crewneck' | 'sweater' | 'blouse' | 'square_neck' | 'tshirt' | 'suit' | 'blazer' | 'shirt' | 'office' | 'hoodie' | 'jacket' | 'bomber' | 'uniform' | 'coat' | 'trench' | 'labcoat' | 'dress' | 'dress_long' | 'sport' | 'jersey' | 'robe' | 'armor'
    top: 0xd94b43,
    inner: 0xf8fafc,        // Shirt/tee color under suit/blazer/jacket/coat
    tie: 0xb91c1c,          // Tie color (or `false` to omit; `bowtie: true` for bowtie)
    emblem: null,           // 'flag' | 'stripe' | 'star' | 'badge' | { text: 'VIP' }
    bottom: 0x242730,
    bottomStyle: 'pants',   // 'pants' | 'jeans' | 'shorts' | 'skirt' | 'pleated_skirt'
    shoes: 0xf1f5f9,
    shoeStyle: 'sneakers',  // 'sneakers' | 'dress' | 'boots' | 'slippers'
    accessories: ['hairpins', 'earrings', 'necklace'], // Also: 'glasses' | 'sunglasses' | 'watch' | 'lanyard' | 'badge' | 'scarf' | 'backpack' | 'cape' | 'mask'
    eyeColor: 0x261a14,
    nose: false,            // Clean minimalist reference look by default (`true` adds curved comic nose)
  },
  pos: [-0.6, -4.0],        // [x, z] or [x, y, z]
  facing: 'camera',         // 'camera' | degrees | [x, z] | actorId
}
```

### Valid Emotions (`emotion`) — 22 total
`neutral`, `deadpan`, `bored`, `annoyed`, `happy`, `laugh`, `sad`, `cry`, `angry`, `scared`, `surprised`, `smirk`, `love`, `sleepy`, `worried`, `nervous`, `awkward`, `determined`, `disgusted`, `creepy`, `blank`, `possessed`.

### Valid Gestures (`gesture`) — 26 total + Explicit Hand Poses (`handL` / `handR`)
- Gestures: `idle`, `wave`, `point`, `point_up`, `thumbs_up`, `fist_pump`, `present`, `cross_arms`, `hips`, `think`, `shrug`, `cheer`, `reach`, `reach_both`, `phone`, `phone_call`, `scared`, `facepalm`, `talk`, `clap`, `hold`, `stop`, `arms_up`, `bow_hands`, `dance`, `flashlight`.
- Optional per-beat hand pose override in `beat.actors[id]`: `handL` / `handR`: `'relaxed' | 'open' | 'point' | 'fist' | 'thumbs_up'`.

### Valid Poses & Held Props
- `pose`: `'stand' | 'sit' | 'crouch' | 'lie'`
- `hold`: `null | 'phone' | 'umbrella' | 'flashlight' | 'sword' | 'cup' | 'book' | 'candle' | 'bag'`
- Walking along a path: `pos: [xStart, zStart]` (MUST be the **start** coordinate, NOT destination — `UniversalStage` prepends `pos` to `path` if different!), `path: [[xStart, zStart], [xEnd, zEnd]]`, `walk: 'walk' | 'run' | 'sneak' | 'stumble'`, optional `startAt` (0..1), `arrive` (0..1). Note: `UniversalStage` eases `path` with `EASE.inOutSine` over `[startAt, arrive]` — match any co-moving prop (e.g. rolling cart) to the exact same `start`/`end` & `ease: 'inOutSine'` so they never collide!

## 4. First-Person Camera Staging (`beat.cam`)

- **Standing eye height:** `y = 1.55` to `1.62`. **Seated:** `y = 1.18` to `1.25`.
- **Simple move:** `cam: { from: { pos, look, fov?, roll? }, to: { pos, look, fov?, roll? }, ease: 'inOutCubic', walk: 'walk' }`.
- **Multi-keyframe rail:** `cam: { keys: [{ t: 0, pos, look }, { t: 0.4, look: 'actor:maya', ease: 'outBack' }, { t: 1, look: 'gapura' }] }`.
- **Smart `look` targets:** `[x, y, z]`, `'actor:<id>'`, `'actor:<id>:chest'`, `'actor:<id>:feet'`, or any environment anchor name (`'gapura'`, `'signpost'`, `'table'`, `'crosswalk'`).
- **Camera feel:** `walk: 'walk' | 'run'` (adds realistic stride bob), `handheld: 0.4` (organic fBm sway), `shake: 0.35` (damped impact tremor).
- **Anti-Overshoot Guard:** `UniversalStage` automatically disables Catmull-Rom `look` spline overshoot when a beat mixes close-interior (`<2m`) and far-horizon (`>6m`) look targets (you can also explicitly pass `smooth: false`).

## 5. Seated Characters & Vehicle Cockpit Framing Laws (Zero-Clipping!)

1. **Exact `pose: 'sit'` Geometry (`src/characters/toon-character.js`):**
   - `hips.position.y = 0.48`, thighs extend forward along `facing` (`~0.42m`), head sits around `y = 1.15`.
   - Always place driver and passenger **side-by-side at matching `z`** (`zHip ≈ +0.04..+0.08`), with the driver's own seat strictly behind the POV camera (`zHip >= cam.z + 0.14`) so the headrest never blocks the lens!
2. **Never Rotate Seated Passengers Sideways (`facing: 'camera'`):**
   - Setting `facing: 'camera'` inside a car swings the passenger's thighs sideways across the center console!
   - Keep passengers facing forward (`facing: -162` to `180`, aligned with the seat) and use independent **`look: 'camera'`** so only their **head & eyes** turn naturally toward Alex.
3. **Seat Backrest & Arm Clearance:**
   - Use `VEHICLE_KIT.buildRacingBucketSeat(xCenter, zHip, { includeHarness: true })` from `src/world/vehicle-cockpit-kit.js`. It places the seat pan top at `y = 0.39` (strictly below `hips.y = 0.48`) and backrest + flush side bolsters strictly behind the actor's shoulder/arm swing envelope (`zHip + 0.27`) — guaranteeing zero arm-through-bolster penetration.
4. **Articulated 5-Finger Steering & Reach Arms (Anti-"Tangan Kepotong"!):**
   - For steering wheels, use `VEHICLE_KIT.buildAlexSteeringHand(-1/+1)` (full downward-sweeping bomber sleeves anchored cleanly off the bottom frame corners).
   - For reaching/pulling/touching ANY world object (door levers, switches, handles, props), **NEVER** float a world-space hand far from the camera! Move/lean the POV camera (Alex's body & eyes) within natural human reach (`<= 0.85m`), use **`VEHICLE_KIT.buildAlexReachArm(-1/+1)`** (`0.88m` full shoulder-length arm), and call **`aimPovArmFromCamera(arm, camera, targetWorldPos, side)`** inside **`beat.onAfterCamera`**. The automated `DETACHED_POV_LIMB` harness gate hard-fails any frame where a POV hand exceeds `0.90m` reach or shows a severed floating sleeve stump!
