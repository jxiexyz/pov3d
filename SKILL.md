---
name: pov3d
description: >-
  Create deterministic 9:16 3D Cel-Shaded Ligne Claire POV Fisheye short videos in any story genre
  using the POV3D kit (/home/yaelah/.gemini/antigravity/scratch/pov3d) with 4-Layer Detailed Scene
  Composition, Alex MC canonical POV rig, articulated cast, lip-sync, stereo SFX, and cloud rendering
  on Instabox. Use when creating, upgrading, or rendering POV3D animated episodes without scanning
  the full codebase.
---

# POV3D — Ligne Claire 3D POV Fisheye Animation Kit Skill

> **Local Kit Path:** `/home/yaelah/.gemini/antigravity/scratch/pov3d`
> **Cloud Render Target (Instabox):** `rea-video:/data/home/pov3d` (**NEVER render heavy videos locally — always render on Instabox!**)
> **Starter Template:** `episodes/_detailed-template/episode.js`

---

## Progressive Disclosure — Read ONLY What You Need

Do **NOT** scan `src/` unless you are modifying engine code. Load only the reference file matching your current task:

| Need | Read this reference |
| :--- | :--- |
| Episode skeleton, `beat()` helper, captions, transitions, HUD, choiceUI, audio/SFX | `references/01-episode-schema.md` |
| Building rich non-generic 3D backgrounds with the **4-Layer Detailed Scene Kit** (`world.sceneKit`, `DETAIL`, `BACKDROPS`, `TEX`) | `references/02-scene-kit-4layer.md` |
| Choosing from the 21 built-in environments (incl. v2 upgraded sets), 17 skies, weather & 25+ genres | `references/03-environments-sky-weather.md` |
| Configuring Alex MC POV hands (14 modes), characters, emotions, gestures, walking paths & POV camera rails | `references/04-cast-pov-camera.md` |
| Syncing files to Instabox `rea-video`, running stills QA + determinism check, detached `nohup` MP4 renders & pulling outputs | `references/05-instabox-render-workflow.md` |
| **Inventing brand-new custom locations, hero landmarks, props & textures** in strict Ligne Claire Studio style + self-critique visual QA loop | `references/06-authoring-custom-assets.md` |
| **AI Studio Foundation, exact spatial clearance constants, anti-halu harness & Kit Evolution Protocol** (writing bespoke new 3D source code without laziness & upgrading the kit permanently) | `references/07-kit-evolution-and-foundation.md` |
| **Setting up or running the 3-Agent English-Only Studio Pipeline** (`fact-story-researcher` → `vo-dialogue-director` → `pov3d-director-coder`) | `agents/README.md` + `agents/pipeline.config.json` |

---

## Non-Negotiable House Style Rules

1. **First-Person POV + Convex Fisheye + Ligne Claire Ink:**
   - Camera = viewer's eyes (standing `y: 1.55`, seated `y: 1.2`). Move like head turns, walking bob, or handheld drift — never third-person orbit.
   - Default house look: `fov: 124`, `post: { fisheye: 1.44, ink: { width: 2.15 } }`.
2. **Never Flat / Empty Backgrounds:**
   - Every shot must have layered depth: Sky Dome + Far Parallax Backdrop + Sculpted Terrain/Architecture + Hero Landmarks + Micro Set-Dressing.
   - Prefer upgraded v2 sets (`haunted_mountain`, `city_street`, `forest`, `cafe`, `bedroom`, `twilight_shrine_trail`) OR write a custom 4-layer `world: { sceneKit: ... }` blueprint (see `references/02-scene-kit-4layer.md`).
3. **Canonical Alex MC Branding:**
   - `UniversalStage` auto-loads Alex's charcoal-navy jacket with amber-orange + cream stripe piping and sky-blue wristwatch.
   - POV hands default to hidden (`defaultPov: 'none'`). Enable only on beats that need them (`pov: 'flashlight' | 'phone_closeup' | 'point_warn' | ...`).
4. **Animate What Is Spoken (ZERO Static VO!):**
   - **NEVER** let VO/dialogue talk over a frozen camera or static scene!
   - Every beat must combine **physical POV camera motion** (dolly push/pull, head-turn `keys` between speaker & object, walking bob) + **subject/prop animation** (`b.prop('name', obj)` + `beat.animate` / `beat.onUpdate` visually demonstrating what VO is explaining) + **expressive character & Alex POV acting**.
   - Confirm clear START → MID → END motion in `stills/motion-check.png` before rendering `full`.
5. **Anti-"Asal" & Zero-Clipping Craft (MANDATORY):**
   - **Never** build hero hands, vehicles, or landmarks from single primitive boxes — use multi-part sculpted geometry (`VEHICLE_KIT.buildAlexSteeringHand` for 5-finger steering grips, `VEHICLE_KIT.buildRacingBucketSeat` for clearance-safe seated characters, 3-part silhouettes).
   - **Never** leave vehicle roofs/pillars/cabins open or float fake HUD overlays over windshields — enclose roofs/headers/A+B pillars/door cards and recess gauges cleanly inside the dashboard & center console.
   - **Never** mismatch speeds in moving-vehicle scenes — lock road UV, poles, trees, and ALL hero overhead signs to ONE Newtonian odometer (`VEHICLE_KIT.makeUnifiedSpeedOdometer`).
   - **Never** write lazy straight-line `{ from, to }` diagonal tweens that phase vehicles/objects through the player's car, camera, or adjacent traffic — use multi-keyframe `beat.animate` (`keys: [...]` or `VEHICLE_KIT.buildLaneChangeKeys` + `clampSafeFollowZ`) and register solid colliders via `b.collider(...)` / `VEHICLE_KIT.registerVehicleCollider(...)`.
   - **Never** float a detached/severed POV hand in world space away from the camera — lean/move the POV camera (Alex's eyes/body) within `<= 0.85m` and anchor `VEHICLE_KIT.buildAlexReachArm(-1/+1)` via `aimPovArmFromCamera(...)` inside `beat.onAfterCamera` (hard-enforced by `DETACHED_POV_LIMB`!).
   - **Hard-Fail Story & Retention Harness (`bash make.sh <slug> story-audit`):** Enforces `42–54s` viral Shorts runtime (`<= 58s` cap), `<= 9.5s` max continuous 1-speaker monologue, `<= 1.3s` trailing silence (no silent 2.6s ending cards!), `<= 0.35s` hook start, and bans GPT slop / forced trivia analogies / AI thesis punchlines / em-dashes.
   - **Hard-Fail Spatial, Style & POV-Anatomy Harness (`make.sh <slug> audit`):** Automatically runs across ALL frames at 24 fps (~0.7s) at the start of EVERY `stills` & `full` render (and Colab T4 runs), hard-failing (`exit 1`) on ANY solid-vs-solid overlap, swept tunneling, camera penetration, same-lane ghost-pass, actor clipping, or visible close-range teleport!
   - **Always** set explicit `visible: true/false` on every actor and reset every animated prop on every beat (`fullPropState`) for guaranteed `DETERMINISM OK`.
6. **Captions & Polish:**
   - Keep captions short (<= 5–7 words per cue), wrap emphasis words in `*asterisks*` for yellow highlight, avoid em-dashes.
7. **Cloud Render Discipline (Instabox or Google Colab Tesla T4 GPU):**
   - NEVER render heavy MP4s locally and NEVER disable MSAA/supersampling (`fastCpu` forbidden).
   - For fast full `1080x1920` v3 Anti-Burik HD renders (~15× faster than CPU), use `render/colab-t4-render.py` (`POV3D_GPU=1` hardware NVIDIA ANGLE WebGL) detached with a 4-minute kernel heartbeat (`references/05-instabox-render-workflow.md`).
   - Pass **Stills QA + Motion-Check + Zero-Clipping + Determinism Gate** (`bash make.sh <slug> stills ...` → confirm `DETERMINISM OK` + pixel-inspect `stills/contact-sheet.png` & `stills/motion-check.png`) BEFORE launching any full MP4 render.

---

## Fast New-Video Workflow (5 Steps)

1. Copy `episodes/_detailed-template/episode.js` → `episodes/<slug>/episode.js`.
2. Pick an upgraded built-in `env` (`references/03-environments-sky-weather.md`) OR customize a 4-layer `sceneKit` (`references/02-scene-kit-4layer.md`).
3. Define `CAST` & `beats` (`references/01-episode-schema.md` + `references/04-cast-pov-camera.md`).
4. Syntax check locally (`node --check episodes/<slug>/episode.js`) — **zero local rendering**.
5. Push to Instabox, run stills QA, inspect contact sheet, then run detached full MP4 render (`references/05-instabox-render-workflow.md`).
