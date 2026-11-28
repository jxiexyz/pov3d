# POV3D — 3D Cel-Shaded POV Fisheye Video Kit (any story genre)

Deterministic **9:16 vertical** 3D cel-shaded First-Person POV Fisheye interactive horror & psychological thriller animation pipeline built with **Three.js (`MeshToonMaterial` + inverted-hull ink outlines)**, **WebGL barrel fisheye post-processing**, **Headless Chromium (Playwright)**, **24fps audio-driven lip-sync**, **44.1kHz stereo horror SFX**, and **FFmpeg**.

## Ligne Claire Studio × Alex MC Edition (Default House Style)

All characters, POV hands/props, environments, sky domes, backdrops, and screen-space ink outlines render in **Franco-Belgian Ligne Claire Studio** style while preserving **strong first-person convex fisheye (`fov: 124`, `post.fisheye: 1.46`)**:

- **Canonical MC Identity — Alex (`src/characters/alex-profile.js`):** Consistent YouTube protagonist branding across all episodes — charcoal-navy bomber jacket with amber-orange + cream stripe piping, iconic sky-blue analog wristwatch with orange second hand, `#38bdf8` MC speaker pill badge, and matching 3D character preset (`getAlexCharacterDef`).
- **Hierarchical India-Ink Key Plate (`src/post/post-pipeline.js`):** Bold outer silhouettes & depth jumps with thinner interior surface creases (zero skin smudges), smooth distance tapering, and 9-tap subpixel AA evaluated in output screen pixels after fisheye distortion.
- **2× HD Procedural Textures & Studio Cel Shading (`textures.js`, `toon-materials.js`):** 2× supersampled procedural Ligne Claire textures with `16×` anisotropic filtering and crisp cool-indigo 2/3-step gouache cel ramps.
- **Fluid Animation & First-Person Inertia (`pov-rig.js`, `toon-character.js`, `universal-stage.js`):** Deterministic camera-velocity hand inertia lag, breathing micro-curl, 14+ Alex POV modes (`flashlight`, `phone_closeup`, `two_hand_phone`, `point_warn`, `shield_face`, `check_watch`, `wave_intro`, `knock_door`, `panic_grip`, ...), 24fps eased character gestures, eye-dart lead, speech-synced body punctuation, and phonetic multi-viseme lip-sync.
- **Showcase & Thriller Benchmarks:**
  ```bash
  npm run ligne-claire         # Stills + contact sheet + determinism check
  npm run ligne-claire:hd      # Full 1080x1920 24fps MP4 render
  npm run 200mph:stills        # 200-mph-failing stills + determinism check
  npm run 200mph:hd            # Full 1080x1920 24fps MP4 render
  ```

## What's new: Universal POV engine (any genre / niche)

**Rule #1 (style): every video is first-person POV** — the camera is the viewer's eyes (92° lens + slight convex fisheye `0.4`, eye-height camera, real 3D backgrounds). No third-person orbit shots. Everything else — genre, world, cast, and whether the POV hands/phone show up at all (hidden by default, `pov: '<mode>'` per beat) — is up to the story. Start from [`episodes/_template/episode.js`](./episodes/_template/episode.js).

- **Real backgrounds, not flat colors** — procedural sky dome (gradient, sun/moon, stars, cel clouds, aurora, nebula; 17 presets), far parallax backdrops (skyline / mountains / hills / treeline / ocean), 19 dressed environments (bedroom, living room, classroom, school hallway, hospital corridor, office, café, convenience store, city street, rooftop, forest, park, beach, suburb, alley, elevator, castle hall, spaceship, studio), weather (rain, storm, snow, petals, fireflies, embers, ash, ...).
- **Genre switch** — `genre: 'romance' | 'horror' | 'psychological_thriller' | 'crime_noir' | 'cyberpunk' | 'fantasy' | 'scifi' | 'comedy' | 'slice_of_life' | 'wholesome' | 'found_footage' | 'folklore_horror' | ...` (22 + aliases) restyles sky, lighting, fog, grade, camera shake, weather and caption style.
- **Smoother animation** — Catmull-Rom camera rails with 20 easings, fBm handheld drift, walking bob, damped shake impulses, whip/fade/flash transitions; articulated characters with real walk/run/sneak cycles, breathing, auto-blink, eye look-at, 17 emotions, 20 gestures, text-aware lip-sync (or audio lip-sync).
- **Cinematic post** — MSAA supersampling, bloom, white balance, lift/gain, contrast/saturation, vignette, film grain, chromatic aberration, VHS, letterbox, fade/flash, convex fisheye.
- **More overlay** — caption styles (`clean`, `pop`, `bold`, `boxed`, `typewriter`, `horror`), speaker tags, title cards, REC / CCTV HUD.
- **Benchmark:** `bash make.sh genre-showcase stills` (14 genres × 14 environments, all POV). Legacy `dont-smile-back` still renders bit-identically.

## Key Features

- **WebGL Barrel Fisheye + Blur + Dimming Post-Pass** ([render/episode-frame.js](./render/episode-frame.js)): Corner-safe normalized radial barrel fisheye distortion (`postProcess: { fisheye: 0.42 }`), smooth fluorescent light blackout dimming, and freeze-frame blur behind interactive endings.
- **Reusable POV Horror 3D Kit** ([src/pov/pov-horror-kit.js](./src/pov/pov-horror-kit.js)):
  - **Sculpted 3D iPhone Pro with Dynamic Island:** Rounded beveled space-black titanium frame, hardware buttons, high-res `512x980` iOS Lock Screen & red-badge Emergency Alert textures (`createIPhoneScreenTextures`).
  - **Clean Artifact-Free 3D Hands:** Smooth convex palm/finger rigs (`createPOVHorrorRig`, `createCleanMittenHand`, `createSculptedHand3D`) supporting strap-grip, iPhone hold, sprint fist, and 5-finger open reach poses without clipping or outline bevel artifacts.
- **POV Eyelid Blink & Interactive A/B Cliffhanger UI** ([src/overlay/toon-caption-renderer.js](./src/overlay/toon-caption-renderer.js)): Curved black eyelid blink overlay, clean white-outlined subtitles (`*keyword*` highlight support), and blurred `"What would you do?"` Orange A / Teal B choice cards.
- **Real 24fps Audio-Driven Lip-Sync** ([render/extract-lipsync.py](./render/extract-lipsync.py)): Extracts per-frame RMS mouth openness envelopes directly from multi-voice ElevenLabs clips and mixes a unified `voice.mp3` (including optional behind-glass and PA intercom EQ filters).
- **Cinema-Grade 44.1kHz Stereo Horror SFX** ([episodes/dont-smile-back/sfx/build_pro_sfx.py](./episodes/dont-smile-back/sfx/build_pro_sfx.py)): Deterministic Python synthesizer generating rolling train/location ambience, brake squeals, pneumatic doors, EAS emergency alert dual-tones, glass knocks, running footsteps, accelerating heartbeat, electrical flicker snaps, and bowed-metal horror stingers with stereo reverb.
- **Benchmark Episode Included:** `episodes/dont-smile-back/` (*"Don't Smile Back"* — Midnight Metro POV Horror).
- **2-Stage Cron Automation Templates:** [automation/sidecar.json](./automation/sidecar.json), [automation/run-neon-stage.sh](./automation/run-neon-stage.sh), and [SKILL.md](./SKILL.md).

## Quick Start

```bash
npm install

# 1. Capture stills + motion check + bit-identical determinism gate:
bash make.sh dont-smile-back stills 1478 24 720x1280

# 2. Render full 9:16 24fps MP4:
bash make.sh dont-smile-back full 1478 24 720x1280

# 3. (Optional) Extract 24fps lip-sync & mix multi-voice audio from dialogue clips:
python3 render/extract-lipsync.py \
  --schedule episodes/<slug>/vo/schedule.json \
  --out-lipsync episodes/<slug>/lipsync.js \
  --out-voice episodes/<slug>/voice.mp3
```

## Directory Layout

```text
pov3d/
├── SKILL.md                          # Complete POV 3D Horror production skill & QA checklist
├── make.sh                           # Deterministic stills / full render + determinism gate CLI
├── render/
│   ├── index.html
│   ├── episode-frame.js              # Three.js renderer + WebGL Fisheye/Blur/Dim shader pass
│   ├── capture.mjs                   # Headless Chromium capture + contact-sheet & motion-check
│   ├── render-sfx.mjs                # Procedural SFX engine exporter
│   └── extract-lipsync.py            # 24fps waveform lip-sync extractor & multi-voice mixer
├── src/
│   ├── index.js
│   ├── core/{noise,timeline}.js      # deterministic noise, easings, splines, paths
│   ├── world/{sky,backdrop,environments,props,textures,weather,moods}.js
│   ├── characters/toon-character.js  # articulated cast (walk, gestures, emotions, lip-sync)
│   ├── post/post-pipeline.js         # bloom + grade + grain + fisheye
│   ├── stages/universal-stage.js     # data-driven stage for any genre
│   ├── pov/pov-horror-kit.js         # Reusable iPhone Dynamic Island + sculpted 3D POV hands
│   ├── stages/dont-smile-back-stage.js
│   ├── stages/registry.js
│   ├── overlay/toon-caption-renderer.js
│   ├── utils/{math.js,toon-materials.js}
│   └── audio/{sfx-presets.js,sfx-engine.js}
├── episodes/dont-smile-back/         # Benchmark 61.5s POV horror episode + stereo SFX builder
└── automation/                       # 2-stage Hydrogen -> Neon cron pipeline templates
```
