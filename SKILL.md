---
name: pov-horror-3d-video
description: >-
  Create viral 9:16 3D Cel-Shaded POV Fisheye Interactive Horror & Psychological Thriller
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
