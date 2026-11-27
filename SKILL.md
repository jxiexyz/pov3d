---
name: pov-horror-3d-video
description: >-
  Create viral 9:16 3D Cel-Shaded POV Fisheye short videos in ANY story genre (horror, thriller,
  romance, comedy, fantasy, sci-fi, slice of life, motivational, crime noir, cyberpunk, found footage...)
  via the Universal Stage. Original horror recipe: Interactive Horror & Psychological Thriller
  short videos ("Don't..." / "What Would You Do?" A vs B Choice) using Three.js MeshToonMaterial,
  WebGL barrel fisheye post-processing, sculpted 3D POV hands & iPhone Pro with Dynamic Island,
  3-voice ElevenLabs dialogue with 24fps audio-driven lip-sync, cinema-grade stereo horror SFX,
  eyelid blink & light flicker mechanics, and FFmpeg on InstaBox.
---

# POV Horror 3D Kit — Cel-Shaded Fisheye Interactive Thriller Skill

> **Kit Path:** `/srv/agy-workspaces/default/ToonKit`
> **Remote InstaBox Path:** `/data/workspace/ToonKit` (symlinked `node_modules -> /data/workspace/Stickman/node_modules`, Vite on `PORT=5176`)
> **Reference Benchmark Episode:** `episodes/dont-smile-back/` + `src/stages/dont-smile-back-stage.js`
> **Reusable Core Module:** `src/pov/pov-horror-kit.js` + `render/extract-lipsync.py`
> **Preview Server:** Copy final `out/<slug>.mp4` to `/data/home/myvideoskills/out/<slug>.mp4` on InstaBox so `https://8080-agrasyppzaqt43n6jss6jsmtru.instabox.tech/out/<slug>.mp4` serves it with HTTP 200.

---

## Core Production Standards (Non-Negotiable)

1. **Authentic 3D Cel-Shaded POV Fisheye Visual Style:**
   - Enable WebGL barrel fisheye post-processing in `episode.js`: `postProcess: { fisheye: 0.42, zoom: 1.0 }`.
   - Use wide-angle POV camera FOV (`86` to `98` degrees) with subtle camera breathing/sway and real 3D enclosed everyday spaces (fluorescent ceiling strips, handrails, glass doors, tiled floors, signs, moving exterior/hallway depth).
   - **Color Psychology:** Desaturated cold gray (`0x959da9`) for infected/anomalous figures, warm peach skin (`0xf4c79c`) + high-contrast wardrobe beacon (e.g. bright yellow hat/coat/jacket) for the Companion, glowing crimson pupils (`#ff2424`) + eerie fixed expressions for active threats, and one vivid crimson-accent exterior/focal threat so viewers spot position changes immediately.
   - **Flat 2-Tone Anime Cel Lighting:** Bright interior `HemisphereLight` + `DirectionalLight` + overhead interior `PointLight` fills so faces stay crisp and legible, dropping sharply during fluorescent blackout flickers (`dim: 0.86`).

2. **Artifact-Free 3D Hands & Rounded iPhone Pro (Dynamic Island):**
   - ALWAYS import and use `createPOVHorrorRig`, `createIPhoneScreenTextures`, `createCleanMittenHand`, and `createSculptedHand3D` from `src/pov/pov-horror-kit.js`.
   - **NEVER use `ExtrudeGeometry` with bevels for 3D hands** (BackSide scale outlines create jagged black crack lines). Always use smooth convex capsules/spheres from `pov-horror-kit.js`.
   - **NEVER put stiff 5-finger spider hands on idle character poses:** Use `createCleanMittenHand` for resting/walking/warning poses, and toggle `createSculptedHand3D('open_reach')` ONLY when a character reaches out directly toward the POV camera (`Grab my hand!`), ensuring both open palms face each other cleanly.
   - **NEVER clip straps or rings through palms:** Keep `heldStrapRing` positioned cleanly ABOVE the gripping fist facing the camera in the X-Y plane, and NEVER show a phantom strap in beats where MC is standing away from handrails (use `armMode: 'front_stand'` or `'sprint_run'`).
   - **Guard / Stranger Waving Arms:** For a character's right arm at `+X`, positive `+Z` rotation swings OUTWARD away from the face (NEVER negative `-Z` across the chin/mouth!).
   - **Diegetic iPhone Pro (Dynamic Island):** Customize `createIPhoneScreenTextures(...)` per episode with an authentic iOS Lock Screen (idle) and crisp Dynamic Island red-badge Emergency/Warning/Text screen (closeup) held cleanly by the left thumb & 3 right-bezel fingertips with ZERO text overlap.

3. **Airtight Spatial & Narrative Logic (Zero Teleport Bugs!):**
   - Maintain strict 3D room geography throughout every camera pan (no character magically standing ahead by an exit door before MC finishes running there; hide companion behind camera during sprint and have them run up smoothly into frame when they arrive!).
   - Keep the companion's climax `"Grab my hand!"` shot cleanly separated from the advancing swarm (e.g. split into `b15a_flicker_threat` looking back at the flickering swarm -> `b15b_companion_reach` turning sideways to the companion reaching out cleanly without zombies popping onto their face!).
   - Plant ONE subtle visual foreshadowing clue in the first 18 seconds (e.g. empty driver cab, empty security booth, missing reflection, locked shutter) that is explicitly called out in the climax to drive rewatch rate.
   - End on a blurred freeze-frame (`blur: 0.85`, `armMode: 'hide_all'`) with `choiceUI` (`What would you do?` + Orange `A` + Teal `B` + `Tell us in the comments ▼`) where BOTH choices have real logical pros and suspicious red flags!

4. **Multi-Voice ElevenLabs Dialogue + Real 24fps Audio-Driven Lip-Sync:**
   - Generate individual English dialogue clips via `/usr/local/bin/vo-gen` using 3 distinct ElevenLabs voices:
     - **Companion:** Sarah (`EXAVITQu4vr4xnSDxMaL`, `--tone whisper` / `dramatic`)
     - **POV MC:** Liam (`TX3LPaxmHKxFdv7VOQHJ`, `--tone natural` / `whisper` / `excited`)
     - **Mysterious 3rd Character / Guard / Stranger:** George (`JBFqnCBsd6RMkjVDRZzb`, `--tone dramatic`, with `"filter": "glass"` in `schedule.json` when behind glass/door!)
     - *(Optional 4th diegetic PA/Intercom voice via Sarah `--tone calm` with `"filter": "pa"`!)*
   - Run `python3 render/extract-lipsync.py --schedule episodes/<slug>/vo/schedule.json --out-lipsync episodes/<slug>/lipsync.js --out-voice episodes/<slug>/voice.mp3`.
   - Drive every visible speaker's face CanvasTexture mouth openness (3 to 4 discrete lip-sync states: closed, small, medium, wide) directly from `LIPSYNC.<speaker>[frameIndex]` so mouths move in exact frame sync when speaking and close cleanly when listening!
   - **Captions:** Verbatim match to spoken dialogue, <= 5 words per cue (hard ceiling 7), optional `*keyword*` yellow highlights, **STRICT ZERO em-dashes or en-dashes ANYWHERE**.

5. **Cinema-Grade 44.1kHz Stereo Horror SFX + Sidechain Voice Ducking:**
   - Build a per-episode deterministic Python stereo SFX generator (`episodes/<slug>/sfx/build_pro_sfx.py`, modeled on `episodes/dont-smile-back/sfx/build_pro_sfx.py`) outputting `out/<slug>-sfx-pro.wav`:
     - Realistic location ambience bed (subway rumble/brakes, elevator hum/cable creak, laundromat dryer tumble, hospital HVAC/monitor beep, etc.)
     - Subtle eerie minor-second horror score drone building after Rule #1 proof
     - Accelerating heartbeat (`75 -> 135 BPM`) through the final 20 seconds
     - Synchronized bowed-metal horror stingers + sub-bass drops with stereo reverb on every scare/infection/teleport/cliffhanger
     - Authentic foley (whooshes on fast head turns, footsteps synced to sprint bob, glass/door knocks, EAS/phone alert tones, fluorescent ballast buzz & electrical flicker snap)
   - Mix `voice.mp3` + `out/<slug>-sfx-pro.wav` using FFmpeg **`sidechaincompress`** ducking the SFX bed gently whenever dialogue speaks (`mean_volume` ~ `-15` to `-18 dB`, `max_volume` `<= 0.0 dB`), keeping whispers razor-clear and scares punchy!

6. **Mandatory 3-Pass Visual & Hand-Audit QA Before Full MP4 Render:**
   - Sync updated `ToonKit` files to `/data/workspace/ToonKit` on InstaBox.
   - Run `cd /data/workspace/ToonKit && PORT=5176 bash make.sh <slug> stills <frames> 24 720x1280` and confirm `DETERMINISM OK`.
   - Download & visually inspect via `read_file`:
     1. `stills/contact-sheet.png` (framing, fisheye depth, empty early clue, red focal threat, phone alert, choice UI)
     2. `stills/motion-check.png` (START/MID/END proving real lip-sync mouth movement, infection transformation, door animation, and smooth pans)
     3. Close-up full-res frames of the **iPhone Dynamic Island**, **POV strap/idle hand**, **Stranger/Guard waving hand**, and **Climax "Grab my hand!"** confirming ZERO hand clipping, ZERO twisted wrists, ZERO black bevel cracks, and ZERO zombie pop-in bugs!
   - Only after ALL 3 QA checks pass: run detached full MP4 render (`make.sh <slug> full`), remux with the sidechain-ducked stereo pro audio (`-c:v copy`), pull locally, verify with `ffprobe`, `volumedetect`, `blackdetect`, and a 12-tile MP4 filmstrip, and stage to `/root/video-outbox/<job-id>/` with `madeForKids: false`.


---

## Universal POV Engine (ANY genre / niche) — READ THIS FIRST

> **HOUSE STYLE (locked): FIRST-PERSON POV camera with a STRONG convex (fisheye) lens + anime ink** —
> camera = viewer's eyes at eye height (1.55 m standing, 1.2 m seated), `fov: 128` + `post.fisheye: 1.4` (edges bend hard, center keeps normal scale),
> `post.ink: { width: 2.2 }` draws uniform screen-space outlines over the toon shading (half-flat anime look; `post.ink: false` to disable),
> 2× supersampling by default so the magnified center stays sharp,
> camera moves only like a head turn, walk, or handheld drift (no third-person orbits / over-the-shoulder), and backgrounds are always a 3D world.
>
> **STORY (free):** genre, env, sky, weather, cast, blocking, captions, HUDs, transitions — all chosen per story.
> **First-person hands are OPTIONAL and hidden by default** (`defaultPov: 'none'`). Turn them on only in beats that need them:
> `pov: 'idle' | 'phone_closeup' | 'reach_hand' | 'hold_strap' | 'flashlight' | 'sprint_run' | 'front_stand'`, and back off with `pov: 'none'`.
> **When hands are on, the framing is locked to the reference shot:** long sleeves running into the bottom corners, phone hand low-left,
> and the viewer's own chest (jacket + white shirt V + tie) at the bottom center. `pov.outfit: 'casual'` swaps the tie for a collar;
> `pov.body: false` / beat `povBody: false` hides the chest.
> Set `defaultPov: 'idle'` if a story wants hands in every shot, or `pov: false` to drop the rig entirely.
> Characters may look into the lens (`look: 'camera'`) or anywhere else the scene calls for.
>
> **Start from `episodes/_template/episode.js`** (copy the folder, rename, write beats).

### Pipeline
`episodes/<slug>/episode.js` with `stageId: 'universal'` -> `bash make.sh <slug> stills` (QA) -> `bash make.sh <slug> full`.
Bespoke stages (e.g. `dont-smile-back`) still work and render bit-identically.

### Schema (see `episodes/genre-showcase/episode.js` for a full working example)
```js
export default {
  id, stageId: 'universal', duration, genre: 'romance',        // genre switch (see GENRE_NAMES)
  fov: 92, post: { fisheye: 0.4 },                              // POV lens (defaults shown)
  world: { env: 'rooftop', sky: 'sunset', weather: 'petals', fog: [30, 140] },   // optional overrides
  pov: { sleeveColor, skinColor, phone: {...iPhone screen copy} },
  cast: [{ id, name, look: { body, hair, hairColor, skin, top, outfit, bottom, shoes, accessory, eyeStyle, eyeColor }, pos:[x,z], facing }],
  beats: [{
    id, start, end, genre?, world?: { env, sky, weather, doors:{ elevator:{from,to,start,end} } },
    cam: { from:{pos,look,fov,roll}, to:{...}, keys:[{t|at,pos,look,fov,roll,ease}], follow, orbit(avoid), walk:'walk'|'run', shake, handheld },
    pov: 'none',                                                 // hands optional: 'none' (default) or a mode, per beat
    actors: { id: { pos, path:[[x,z],...], walk:'walk|run|sneak', facing:'camera'|deg|actorId, look:'camera'|'actor'|[x,y,z],
                    gesture, emotion, pose:'stand|sit|crouch|lie', hold:'phone|umbrella|flashlight|sword|cup|book|candle|bag', anim, visible } },
    captions: [{ start, end, who, text:'Use *keyword* highlights' }],
    light: { flicker:[{at,dur}], blackout:[[u0,u1]], lightning:[t], unstable }, fx: { blinkAt, wakeUp, fadeIn, fadeOut, flash:[...] },
    transition: 'fade'|'flash'|'whip', titleCard: { text, sub, style }, hud: 'rec'|'cctv', choiceUI: {...}
  }],
  audio: { ... }                                                 // same SFX preset system as before
}
```
- **Genres:** `storytime, horror, psychological_thriller, mystery, crime_noir, found_footage, folklore_horror, survival, romance, comedy, slice_of_life, wholesome, drama, sad, action, scifi, cyberpunk, fantasy, fairytale, adventure, motivational, kids_cartoon, historical, facts_explainer`.
- **Environments:** `bedroom, living_room, classroom, school_hallway, hospital_corridor, office, cafe, convenience_store, city_street, rooftop, forest, park, beach, suburb, alley, elevator, castle_hall, spaceship, studio`.
- **Gestures:** `idle, wave, point, point_up, cross_arms, hips, think, shrug, cheer, reach, reach_both, phone, phone_call, scared, facepalm, talk, clap, hold, stop, arms_up, bow_hands, dance, flashlight`. **Emotions:** `neutral, happy, laugh, sad, cry, angry, scared, surprised, smirk, love, sleepy, worried, determined, disgusted, creepy, blank, possessed`.
- **Backgrounds are never flat colors:** every env has a real sky dome + parallax backdrop; pick `world.sky` from `SKY_PRESETS` to change time of day.
- **QA gate (unchanged):** run stills, inspect `stills/contact-sheet.png` + `stills/motion-check.png`, confirm `DETERMINISM OK`, check POV hands (only where used) have no clipping, readable captions, then run `full`.
