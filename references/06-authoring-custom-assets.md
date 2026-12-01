# 06 — Authoring Brand-New Custom Worlds, Props & Landmarks (Style Bible)

Use this guide when a new story needs a **brand-new setting, landmark, texture, or prop** that does not exist in `03-environments-sky-weather.md` yet — so your custom creations look 100% native to the **POV3D Ligne Claire Studio** style and NEVER look like sloppy primitive boxes.

---

## 1. Non-Negotiable Code & Visual Style Rules

Every custom prop, landmark, texture, or environment MUST obey these 6 rules:

1. **Pure Ligne Claire Materials Only:**
   - Use `toonMat(color, { steps: 2 })` for 3D architecture/props, `toonMat(color, { steps: 1 })` for flat graphic signage/faces, and `glowMat(color, intensity)` for glowing lights/screens.
   - NEVER use `MeshStandardMaterial`, `MeshPhysicalMaterial`, or `MeshPhongMaterial` (they break the Franco-Belgian gouache palette).
2. **Strict `inkGroup` Discipline (Controls Screen-Space India-Ink Outlines):**
   - **Same `inkGroup` string** → overlapping sub-meshes merge into ONE clean outer comic silhouette (use for tree foliage puffs, continuous walls, compound rock shapes).
   - **Different `inkGroup` strings** → crisp black India-ink line drawn where parts meet (use for door vs frame, roof cap vs wall, awning vs facade, stepped stone tiers).
   - **Transparent / atmospheric meshes** (mist, puddles, light cones, halos, contact shadows) → ALWAYS set `mesh.userData.noInk = true`, `transparent: true`, `depthWrite: false` (prevents black outline boxes!).
3. **3-Part Silhouette Richness (Anti-"Asal" Rule):**
   - Never drop a single bare `BoxGeometry` or `ConeGeometry` as a hero asset.
   - Every hero landmark/prop needs at least: **(a) Base/Foundation** + **(b) Textured/Trimmed Main Body** + **(c) Cap/Roof/Overhang/Detail** + **(d) Practical Light or Micro-Props** + **(e) `DETAIL.groundShadow(rx, rz, opacity)`** so it feels anchored to the floor!
4. **4-Layer Scene Depth Checklist (For Every Custom Environment):**
   - **Layer 1 (Horizon):** Sky dome + at least 2 parallax backdrops (`mountains` / `skyline` / `treeline` / `mistBank` / `farLandmarks`).
   - **Layer 2 (Ground/Shell):** Sculpted terrain + winding path (outdoors) OR `b.room(...)` + `DETAIL.roomMoldings(...)` (indoors).
   - **Layer 3 (Hero Landmarks):** 2–4 recognizable story focal points positioned cleanly along the POV sightline with `b.anchors` recorded.
   - **Layer 4 (Micro-Dressing):** Foreground framing elements, clutter/foliage/street micro-props, drifting `mistRibbon` or `lightShaft`, and clearance zones so nothing clips actors or the camera.
5. **100% Determinism (MANDATORY):**
   - **NEVER use `Math.random()`** or `Date.now()`.
   - Always use `makeRng(seed)` and `noise2(x, z, seed)` from `src/core/noise.js`.
   - Any animation must be a pure function of `t` pushed to `b.animators.push((t) => { ... })` (never incremental `+=` state that depends on previous frames!).
6. **2× Supersampled Clean Canvas Textures:**
   - Custom procedural textures should follow `src/world/textures.js`: flat gouache fills, crisp `#181722` (`INK_HEX`) ink strokes, `tex.colorSpace = THREE.SRGBColorSpace`, `tex.anisotropy = 16`, zero noisy pixel static.

---

## 2. Clean Pattern: Building a Brand-New Custom Scene Per Episode

You do **NOT** need to pollute core engine files for one-off story locations. Create `episodes/<slug>/scene.js` and import it from `episodes/<slug>/episode.js`:

```js
// episodes/<slug>/scene.js
import * as THREE from 'three';
import { registerEnvironment } from '../../src/world/environments.js';
import { DETAIL } from '../../src/world/detail-kit.js';
import { PROPS, box, cyl, sphere, plane, mat, glowMat } from '../../src/world/props.js';
import { TEX } from '../../src/world/textures.js';
import { toonMat, outlinedMesh } from '../../src/utils/toon-materials.js';
import { makeRng } from '../../src/core/noise.js';

// Example custom hero landmark (follows 3-part silhouette + inkGroup + groundShadow + practical light)
function buildWarungKopi() {
  const g = new THREE.Group();
  // Base counter + wood texture
  g.add(box(2.8, 1.05, 0.9, toonMat(0xffffff, { map: TEX.woodPlanks(0x8c5a38), steps: 2 }), { inkGroup: 'wrk_counter' }));
  g.add(box(2.96, 0.08, 1.02, 0xe7d8bf, { y: 1.09, inkGroup: 'wrk_top' }));
  // 4 corner bamboo/wood posts + slanted corrugated canopy roof
  for (const [x, z] of [[-1.3, -0.38], [1.3, -0.38], [-1.3, 0.38], [1.3, 0.38]]) {
    const p = cyl(0.05, 0.06, 2.5, 0x5c3a21, { inkGroup: `wrk_p_${x}_${z}` });
    p.position.set(x, 1.25, z);
    g.add(p);
  }
  const roof = box(3.4, 0.10, 1.6, 0x2563eb, { y: 2.55, inkGroup: 'wrk_roof' });
  roof.rotation.x = 0.18;
  g.add(roof);
  // Glowing sign + warm hanging bulb + tabletop coffee clutter + grounding shadow
  const sign = plane(1.8, 0.45, new THREE.MeshBasicMaterial({ map: TEX.sign('WARUNG KOPI 24J', 0x181722, 0xfacc15, 320, 80), toneMapped: false }), { inkGroup: 'wrk_sign' });
  sign.position.set(0, 2.25, 0.48);
  g.add(sign);
  const clutter = DETAIL.tableClutter({ mugColor: 0xfef3c7, steam: true, seed: 5 });
  clutter.position.set(-0.5, 1.13, 0);
  g.add(clutter);
  const bulbMat = glowMat(0xfef08a, 1.25);
  const bulb = sphere(0.07, bulbMat, { ol: 0 }); bulb.position.set(0, 2.2, 0.1); bulb.userData.noInk = true; g.add(bulb);
  const light = new THREE.PointLight(0xffd27d, 1.8, 7.5, 1.4); light.position.set(0, 2.0, 0.4); g.add(light);
  g.add(DETAIL.groundShadow(1.8, 1.1, 0.34));
  g.userData.practical = { light, base: 1.8, flicker: 0.08, emissiveMats: [bulbMat] };
  return g;
}

export function registerCustomScenes() {
  registerEnvironment('night_warung_street', (b, o) => {
    // Layer 2: Wet street + sidewalk
    b.floor(10, 90, TEX.wetAsphalt(0x3a404e, [1, 1]), { z: -30, tile: 3.4, inkGroup: 'nw_road' });
    b.floor(6, 90, TEX.pavers(0xc4bcb0, [1, 1]), { x: -8, z: -30, y: 0.1, tile: 1.2, inkGroup: 'nw_walk' });
    // Layer 3: Custom hero warung + utility poles & power lines
    // Use b.prop('name', obj, x, y, z, ry) for ANY prop that should animate when VO talks about it via `beat.animate`!
    b.prop('warung', buildWarungKopi(), -6.8, 0.1, -6.5, Math.PI / 2);
    const p1 = DETAIL.utilityPole({ h: 7.2, lamp: true, intensity: 1.9 });
    const p2 = DETAIL.utilityPole({ h: 7.2, lamp: true, intensity: 1.9, transformer: true });
    b.add(p1, -5.2, 0.1, 0, 0); b.add(p2, -5.2, 0.1, -15, 0);
    b.group.add(DETAIL.powerLineSpan(p1, p2, { sag: 0.7 }));
    // Layer 4: Micro street props + puddles
    b.add(DETAIL.STREET_PROPS.puddle({ rx: 1.4, rz: 0.85 }), -1.8, 0, -5.5);
    b.add(DETAIL.detailedVendingMachine({ color: 0xdc2626 }), -9.2, 0.1, -11.5, Math.PI / 2);
    // Layer 1: Architectural skyline + mist
    b.backdrop('skyline', { radius: 98, count: 70, minH: 18, maxH: 56, litRatio: 0.52 });
    b.backdrop('mistBank', { radius: 44, layers: 1, opacity: 0.30, color: 0x627099 });
    b.anchors = { warung: [-6.0, 1.4, -6.5], road: [0, 1.2, -16] };
    return b.finish({
      interior: false,
      defaults: { sky: 'night_city', weather: 'rain', fog: [16, 85] },
      cam: { pos: [-3.2, 1.56, 0.5], look: [-5.8, 1.4, -6.5] },
    });
  }, 'night_city');
}
```

Then in `episodes/<slug>/episode.js`:
```js
import { registerCustomScenes } from './scene.js';
registerCustomScenes();
// Use world: { env: 'night_warung_street' } in episode or beats!
```

## 3. Promoting Reusable Improvements Back Into the Kit

If you create a high-quality reusable prop or environment that future stories will also benefit from:
1. Add the reusable prop to `src/world/detail-kit.js` (keeping zero circular imports with `props.js`).
2. Register the environment in `src/world/environments.js` (or as a blueprint in `src/world/scene-kit-template.js`).
3. Update `references/02-scene-kit-4layer.md` or `references/03-environments-sky-weather.md` AND mirror to `/home/yaelah/.gemini/config/skills/pov3d/` so future sessions immediately know the new asset exists!

## 4. Self-Improvement Visual Audit Loop (10-Point Zero-Clipping Gate Before Full MP4)

After every stills render (`stills/contact-sheet.png` AND `stills/motion-check.png`), audit ALL 10 items pixel-by-pixel and refine BEFORE rendering `full`:
1. **Horizon Check:** Is there empty void or flat stripes? Add `mountains` / `skyline` / `treeline` / `mistBank`.
2. **Ground Check:** Does the floor look like a flat pancake? Add `sculptedTerrain`, `windingPath`, puddles, pavers, quilted floor textures, or `groundShadow`.
3. **Silhouette & Anti-Primitive Check:** Any bare primitive boxes/cones (especially hands, steering wheels, seats, vehicles)? Replace with multi-part sculpted geometry (`VEHICLE_KIT.buildAlexSteeringHand`, `buildRacingBucketSeat`, eaves, frames, railings, clutter).
4. **Zero-Clipping / Penetration Check (CRITICAL!):** Inspect EVERY actor's arms, hands, shoulders, and head against seats, bolsters, dashboards, steering wheels, and door sills across ALL beats (including swerves/gestures). Zero limbs or props may intersect!
5. **Closed Architecture Check:** Do vehicle roofs, headers, A/B pillars, rear bulkheads, or room ceilings have accidental open gaps showing sky? Seal every enclosure cleanly!
6. **Clean Glass / No Floating HUD Check:** Are vehicle gauges recessed inside the dashboard binnacle & center console (NOT floating cartoon boxes blocking the windshield)?
7. **Unified Physical Velocity Check (`motion-check.png`):** In moving-vehicle scenes, do road stripes, guardrails, street lamps, trees, and hero overhead signs all move at the EXACT same 1:1 physical speed via `VEHICLE_KIT.makeUnifiedSpeedOdometer`?
8. **Seated Posture & Non-Blank Close-Up Check:** Are seated passengers facing forward in their seats with only their head turned (`look: 'camera'`), surrounded by rich cabin/foreground details (no murky blank voids)?
9. **Value & Readability Check:** Can the viewer immediately separate foreground POV hands → midground actor/landmark → far horizon? Adjust practical light intensity, cabin fill lights, fog `[near, far]`, or mist opacity.
10. **Determinism & Clean Ink Check:** Confirm `DETERMINISM OK (bit-identical A/B + mid-after-last)` and zero black boxes on transparent FX (`noInk: true`).

---

## 5. Vehicle Interiors, High-Speed Treadmill Worlds & Zero-Collision Physics (`src/world/vehicle-cockpit-kit.js`)

For any car, supercar, truck, train, or chase POV scene, ALWAYS import `VEHICLE_KIT` and study `episodes/autobahn-300-liability-trap/scene.js` + `episode.js`:
- `box()` and `cyl()` in `src/world/props.js` natively support `{ x, y, z, rx, ry, rz }` so sub-parts never accidentally spawn at `x=0, z=0`.
- Use **`buildAlexSteeringHand(-1/+1)`** for 5-finger articulated Alex MC hands gripping a steering rim (with canonical wristwatch + downward-sweeping bomber sleeves).
- Use **`buildRacingBucketSeat(xCenter, zHip, { includeHarness: true })`** calibrated to `toon-character.js` `pose: 'sit'` (`hips.y = 0.48`, backrest strictly behind arm swing at `zHip + 0.27`).
- Use **`makeUnifiedSpeedOdometer(segments)`** so every stationary world element (road UV, lamps, trees, AND hero overhead highway signs) moves at exact locked physical velocity `v(t)` with 100% bit-identical random-frame determinism!
- **ZERO-COLLISION & ANTI-GHOSTING LAW (Code-Enforced Harness!):**
  - Register every vehicle/solid obstacle via **`registerVehicleCollider(b, name, obj, { kind: 'player_vehicle'|'traffic', actorAllowedInside: [...] })`** (and note `src/core/spatial-audit.js` also auto-discovers unregistered solid props in `b.props`!).
  - **NEVER** use a lazy single-segment diagonal `{ from: { x: -0.3, z: -5 }, to: { x: 2.2, z: +28 } }` to clear a car in front of you — that makes the car phase straight through the player's hood & camera!
  - ALWAYS use multi-keyframe **`beat.animate` `keys: [...]`** or **`VEHICLE_KIT.buildLaneChangeKeys({ fromX, toX, fromZ, midZ, toZ, splitT, maxYaw })`** so vehicles swerve cleanly into an adjacent lane FIRST and maintain continuous, non-teleporting physical trajectories across beats!
  - Use **`clampSafeFollowZ(targetZ, egoFrontZ, leadHalfLen, minGap)`** to guarantee a lead vehicle's rear bumper can never penetrate your hood during hard braking.
  - Keep inactive/off-duty traffic props `visible: false` in `fullPropState(...)` and keep active highway traffic continuous across beats (no front-of-camera cross-beat teleporting!).
