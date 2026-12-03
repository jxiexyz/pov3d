# 07 — AI Studio Foundation, Anti-Halu Blueprint & Kit Evolution Protocol

> **Core Philosophy:** `pov3d` is **NOT** a static rigid template. It is an **evolving 3D studio foundation** designed so AI agents can invent **brand-new custom 3D worlds, vehicles, props, and stories from scratch** — writing fresh bespoke source code (`episodes/<slug>/scene.js`, `episode.js`, `sfx/build_sfx.py`) while staying **100% visually consistent (Ligne Claire + POV Fisheye)**, **100% physically grounded (zero clipping/ghosting/teleports)**, and **continuously upgrading the kit itself** after every new breakthrough.

---

## 1. Why AI Agents Hallucinate or Get Lazy (And How This Foundation Stops It)

When an LLM writes raw Three.js code from scratch without a foundation, it fails in 5 predictable ways:

| Classic AI Failure Mode | Why It Happens | Hard Foundation Fix in `pov3d` |
| :--- | :--- | :--- |
| **Objects/cars phase through each other or the camera** | Using 1 straight-line `{ from, to }` diagonal tween to clear an obstacle in front of the player | Multi-keyframe `beat.animate` (`keys: [...]`), `VEHICLE_KIT.buildLaneChangeKeys`, `clampSafeFollowZ`, + **Hard-Fail 24fps Spatial Collision & Swept-Tunneling Harness (`src/core/spatial-audit.js`)** |
| **Limbs/hands clip through seats, desks, steering wheels, or doors** | Guessing coordinates without knowing `toon-character.js` exact joint geometry | Verified Anatomical & Clearance Table (§2 below) + `VEHICLE_KIT.buildRacingBucketSeat` / `buildAlexSteeringHand` + `ACTOR_SOLID_CLIP` check |
| **Floating severed POV hands ("tangan kepotong") detached from camera/body** | Placing a world-space hand 1.2m away while leaving the camera (Alex's eyes/body) stationary back in a seat | **ALWAYS move/lean the POV camera (Alex's body!) within real arm reach (`<= 0.85m`)**, use **`buildAlexReachArm` (0.88m shoulder-length) + `aimPovArmFromCamera` inside `beat.onAfterCamera`**, + **Hard-Fail `DETACHED_POV_LIMB` gate** (rejects both `> 0.90m` reach AND any floating sleeve stump whose 8 corners sit inside the viewport!) |
| **Blocky primitive "box" slop or broken style** | Dropping raw `BoxGeometry` or `MeshStandardMaterial` instead of cel-shaded multi-part craft | **3-Part Silhouette Rule**, `toonMat(steps: 2)` + `inkGroup` discipline, + **Hard-Fail `FORBIDDEN_PBR_MATERIAL` gate** |
| **Frozen slideshow beats while VO talks** | Leaving camera/props stationary while captions scroll | **Hard-Fail `STATIC_VO_BEAT` gate** requiring active camera/prop/actor motion on every spoken beat |
| **Bloated 80s lecture scripts, AI-slop dialogue & silent endings (caps YT Shorts at ~70% retention)** | Letting Agent 1/2 write long 25s physics lectures, forced GPT analogies (*"two full-grown elephants"*), AI summary punchlines (*"is the world's strongest..."*), and 2.6s silent blurred endings | **Hard-Fail Story & Retention Validator (`node render/validate-story.mjs --episode <slug>`)** enforcing `42–54s` (`<= 58s` cap), `<= 9.5s` max single-speaker monologue, `<= 1.3s` trailing silence, `<= 0.35s` hook start, zero AI-slop clichés, and delayed double-twist structure! |
| **Non-deterministic random glitches & frame-order drift** | Using `Math.random()`, `Date.now()`, or mutating state without per-beat resets | **Hard-Fail Source Determinism Scan** (`Math.random`/`Date.now` forbidden) + `fullPropState(...)` + `DETERMINISM OK` bit-identical check |

---

## 2. Exact Anatomical & Spatial Clearance Table (Never Guess Numbers!)

Always ground custom 3D source code in these exact engine measurements so actors, POV camera, props, and architecture fit together physically on the first try:

### Camera & Alex MC POV
- **Standing Eye Height:** `y = 1.55m` (range `1.50..1.62m`).
- **Seated Eye Height (car / desk / chair):** `y = 1.15..1.26m` (`y = 1.19m` for sports car driver).
- **Camera Near-Plane & Head Radius:** `near = 0.08m`; keep solid props at least **`0.22m`** from `camera.position` (except intentional close POV hands/props at `z ≈ -0.35..-0.55m`).
- **Default Optical Look:** `fov: 124`, `post: { supersample: 2.05, inkSupersample: 2.50, fisheye: 1.44, ink: { width: 2.15 } }`.

### Articulated Characters (`src/characters/toon-character.js` — Studio Character Kit v2)
- **Standing Adult Height:** total `~1.72m` (hips `y = 0.78`, shoulders `y ≈ 1.18`, head center `y = 1.50`, shoulder half-width `~0.26m`, non-stickman ~3.8-head proportions).
- **Seated Character (`pose: 'sit'`):**
  - `hips.y = 0.48m` (put seat pan top strictly at **`y <= 0.39m`** so thighs/pelvis rest cleanly on top!; seated head center `y = 1.19m`).
  - Thighs & knees extend forward along `facing` (`~0.38m` forward from hip center). Keep dashboards/desks at least **`0.55m`** forward of hip center!
  - Torso & swinging gesture arms extend up to **`0.25m` behind hip center** — ALWAYS place seat backrests at **`zHip + 0.27m`** with flush side bolsters (see `VEHICLE_KIT.buildRacingBucketSeat`).
- **Minimum Actor-to-Actor Spacing:** `>= 0.58m` center-to-center (side-by-side car seats: `1.06m` apart, e.g. driver `x = -0.46`, passenger `x = +0.60`).

### Architecture & Vehicles
- **Doorways:** width `>= 1.00m`, height `>= 2.10m`.
- **Corridors / Hallways:** width `>= 1.80m` (comfortable fisheye framing without wall-clipping).
- **Room Ceilings:** height `2.60..3.20m` (NEVER leave roofs/ceilings missing when fisheye looks upward!).
- **Multi-Lane Highway Spacing (3 lanes):**
  - Left Fast Lane: `x = 0.00` (car width `~2.1–2.4m`, span `[-1.25 .. +1.35]`)
  - Middle Lane: `x = +2.75..2.95` (clearance `>= 0.30m` from left lane)
  - Right Truck Lane: `x = +5.90` (truck width `2.45m`, clearance `>= 0.70m` from middle lane)
- **Lead-Vehicle Braking Clearance:** ALWAYS compute `clampSafeFollowZ(targetZ, egoFrontZ, leadHalfLen, minGap)` so a braking car NEVER enters the player's front bumper.

---

## 3. 5-Step Engineering Workflow for Brand-New Stories

When creating a **brand-new story** with a location or mechanic that does not exist in `src/world/` yet:

1. **Survey Existing Primitives First (Don't Reinvent Solved Foundations):**
   - Check `DETAIL` (`detail-kit.js`), `PROPS` (`props.js`), `TEX` (`textures.js`), `BACKDROPS` (`backdrop.js`), and `VEHICLE_KIT` (`vehicle-cockpit-kit.js`). Reuse proven builders for hands, seats, shadows, skies, and textures.
2. **Write Clean Bespoke Source Code (`episodes/<slug>/scene.js` + `episode.js`):**
   - Register your custom environment via `registerEnvironment('my_custom_set', (b, o) => { ... })`.
   - Follow **4-Layer Depth** (Layer 1 Horizon → Layer 2 Ground/Enclosure → Layer 3 Hero Landmarks → Layer 4 Micro-Dressing).
   - Register **every solid obstacle/vehicle/moving body** via `b.collider(name, obj, opts)` (or `VEHICLE_KIT.registerVehicleCollider(...)`).
   - Animate every story prop deterministically via `beat.animate` (using **`keys: [...]`** or **`buildLaneChangeKeys(...)`** for ANY curved/multi-phase path — NEVER lazy diagonal shortcuts!) and reset ALL animated props on EVERY beat via `fullPropState(...)` (with inactive off-duty traffic set to `visible: false`).
3. **Pass the Hard-Fail Automated Studio Harness (`< 1s`):**
   ```bash
   bash make.sh <slug> audit <frames> 24
   ```
   Fix **100%** of reported violations (`SOLID_COLLISION`, `SWEPT_TUNNELING_COLLISION`, `CAMERA_PENETRATION`, `LANE_GHOST_PASS`, `ACTOR_SOLID_CLIP`, `CROSS_BEAT_TELEPORT`, `FORBIDDEN_PBR_MATERIAL`, `STATIC_VO_BEAT`, `CAPTION_OVERFLOW`, `NONDETERMINISTIC_API`) until it prints **`SPATIAL AUDIT OK`**.
4. **Pass Stills Visual QA + Motion-Check + Determinism Gate:**
   ```bash
   bash make.sh <slug> stills <frames> 24 720x1280
   ```
   Confirm `DETERMINISM OK` AND pixel-inspect `stills/contact-sheet.png` + `stills/motion-check.png` against the 10-Point Audit (`references/06-authoring-custom-assets.md`). Iterate until every single panel is studio-grade before launching a full MP4 render.
5. **Upgrade the Kit Permanently ("Leave the Kit Smarter Than You Found It"):**
   See §4 below!

---

## 4. Kit Evolution Protocol — How the Kit Self-Upgrades Every Episode

Every time an episode solves a **new domain problem** or discovers a **new visual/physics failure mode**, do NOT leave that hard-won code buried in one episode folder — promote the reusable core back into the `pov3d` foundation:

### What MUST Be Promoted Into `src/`
1. **Reusable High-Craft 3D Builders** (e.g., cockpit/vehicle kits, airplane yoke, submarine hatch, elevator cabin, train car, kitchen counter, medical/lab rigs) → add as clean pure functions in `src/world/<domain>-kit.js` or `src/world/detail-kit.js` and export from `src/index.js`.
2. **Reusable Canvas Textures** (e.g., instrument panels, transit signage, brushed metal, quilted fabric, tiled ceramic) → promote into `src/world/textures.js` (`TEX`).
3. **Reusable Physics / Trajectory / Camera Helpers** (e.g., lane-change splines, orbital/elevator motion, unified velocity odometers, overshoot guards) → promote into `src/core/` or `src/world/vehicle-cockpit-kit.js`.
4. **New Bug Class Discovered During Visual QA** → ask: *"Could an automated check have caught this in <1 second?"* If YES, add a permanent check into **`src/core/spatial-audit.js`** so NO future agent can ever repeat that mistake!

### Promotion Checklist (Before Committing Kit Upgrades)
- [ ] Zero circular imports (`src/world/detail-kit.js` / `vehicle-cockpit-kit.js` import only `three`, `props.js`, `toon-materials.js`, `noise.js`).
- [ ] Zero `Math.random()` / `Date.now()` — 100% deterministic pure functions.
- [ ] Pure Ligne Claire materials (`toonMat` / `glowMat`), clean `inkGroup` tags, `noInk: true` on all transparent FX.
- [ ] `node --check` passes on all modified JS files, `python3 -m py_compile` on Python scripts, `bash -n make.sh`.
- [ ] `bash make.sh <slug> audit` passes with **0 violations** on BOTH the new episode AND existing reference episodes (`autobahn-300-liability-trap`, `ligne-claire-showcase`, `gunung-angker-30s`).
- [ ] Update `SKILL.md` + `references/` + `agents/03-pov3d-director-coder.md` so future agent sessions immediately discover and use the upgraded foundation!
