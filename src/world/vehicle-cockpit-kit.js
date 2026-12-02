import * as THREE from 'three';
import { box, cyl, plane, glowMat } from './props.js';
import { toonMat } from '../utils/toon-materials.js';

/**
 * POV3D STUDIO VEHICLE COCKPIT & AUTOMOTIVE KIT (v3 Anti-Clipping / Anti-"Asal")
 *
 * Reusable, mathematically clearance-verified Ligne Claire 3D primitives for driving,
 * supercar, chase, and seated-vehicle POV scenes:
 *   1. `buildAlexSteeringHand(side, opts)` — 5-finger articulated Alex MC hands gripping
 *      a steering wheel rim (rounded palm + 4 inked curved fingers + opposing thumb +
 *      detailed 2x HD sky-blue analog wristwatch + ribbed bomber cuff + downward-sweeping
 *      canonical navy/orange/cream jacket sleeves).
 *   2. `buildRacingBucketSeat(xCenter, zHip, opts)` — Motorsport bucket seat calibrated
 *      to `toon-character.js` `pose: 'sit'` (`hips.y = 0.48`), keeping bolsters & backrest
 *      strictly behind the seated actor's shoulder/arm swing envelope (ZERO arm clipping!).
 *   3. `makeUnifiedSpeedOdometer(segments)` — Exact closed-form Newtonian distance
 *      integral `dist(t)` so road stripes, guardrails, street lamps, trees, and overhead
 *      highway gantries all move at 1:1 locked physical velocity (zero slow-crawling signs!).
 *   4. Studio cockpit canvas textures (`makeWatchDialTex`, `makeGtClusterTex`,
 *      `makeCenterNavTex`, `makeCarbonTex`, `makeQuiltedSeatTex`).
 */

export function makeStudioCanvasTex(w, h, draw, repeat = [1, 1], clamp = false) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 16;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  return tex;
}

export function makeCarbonTex(repeat = [4, 4]) {
  return makeStudioCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1e2433';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        ctx.fillStyle = ((x + y) / 16) % 2 === 0 ? '#2b3346' : '#181e2b';
        ctx.fillRect(x, y, 14, 14);
      }
    }
  }, repeat);
}

export function makeQuiltedSeatTex(stitchHex = '#ef4444', repeat = [2, 3]) {
  return makeStudioCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#374151';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1f2937';
    ctx.lineWidth = 4;
    for (let i = -256; i <= 512; i += 48) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 256, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i, 256); ctx.lineTo(i + 256, 0); ctx.stroke();
    }
    ctx.fillStyle = stitchHex;
    for (let y = 24; y < 256; y += 48) {
      for (let x = 24; x < 256; x += 48) {
        ctx.fillRect(x - 3, y - 3, 6, 6);
      }
    }
  }, repeat);
}

export function makeWatchDialTex() {
  return makeStudioCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(128, 128, 112, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      const r0 = i % 3 === 0 ? 78 : 90;
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = i % 3 === 0 ? 10 : 5;
      ctx.beginPath();
      ctx.moveTo(128 + Math.cos(a) * r0, 128 + Math.sin(a) * r0);
      ctx.lineTo(128 + Math.cos(a) * 102, 128 + Math.sin(a) * 102);
      ctx.stroke();
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 - 52, 128 - 18); ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 68, 128 - 32); ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(128, 128); ctx.lineTo(128 + 38, 128 + 74); ctx.stroke();
    ctx.fillStyle = '#f97316';
    ctx.beginPath(); ctx.arc(128, 128, 10, 0, Math.PI * 2); ctx.fill();
  }, [1, 1], true);
}

/**
 * Builds a studio-grade 5-finger Ligne Claire Alex MC steering-wheel hand & bomber sleeve.
 * Mount on a rotating steering wheel group at `[-0.174, 0.062, 0.008]` (left, `rz = -0.22`)
 * and `[+0.174, 0.062, 0.008]` (right, `rz = +0.22`).
 * Positive `armPivot.rotation.x (+0.52)` sweeps sleeves cleanly DOWNWARD toward Alex's
 * shoulders so sleeves never block adjacent passenger camera pans!
 */
export function buildAlexSteeringHand(side, opts = {}) {
  const s = side < 0 ? -1 : 1;
  const tag = s < 0 ? 'L' : 'R';
  const skinMat = opts.skinMat || toonMat(0xf2c6a0, { steps: 2 });
  const sleeveMat = opts.sleeveMat || toonMat(0x262d42, { steps: 2 });
  const cuffMat = opts.cuffMat || toonMat(0x181d2b, { steps: 2 });
  const stripeOrange = opts.stripeOrange || toonMat(0xf97316, { steps: 1 });
  const stripeCream = opts.stripeCream || toonMat(0xfef3c7, { steps: 1 });
  const watchDialTex = opts.watchDialTex || (s < 0 ? makeWatchDialTex() : null);

  const g = new THREE.Group();

  // 1. Sculpted rounded palm + wrist bridge merged under one organic inkGroup
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), skinMat);
  palm.scale.set(0.88, 1.18, 1.05);
  palm.position.set(s * 0.012, 0.002, 0.016);
  palm.userData.inkGroup = `alex_palm_${tag}`;
  g.add(palm);

  const wristBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.025, 0.032, 6, 12), skinMat);
  wristBridge.rotation.x = Math.PI / 2;
  wristBridge.position.set(s * 0.016, -0.012, 0.056);
  wristBridge.userData.inkGroup = `alex_palm_${tag}`;
  g.add(wristBridge);

  // 2. 4 individually inked articulated curved fingers wrapping cleanly around the rim
  const fingerSpecs = [
    { y:  0.032, len1: 0.026, len2: 0.022, r: 0.0095 },
    { y:  0.011, len1: 0.029, len2: 0.024, r: 0.0098 },
    { y: -0.010, len1: 0.027, len2: 0.022, r: 0.0092 },
    { y: -0.030, len1: 0.022, len2: 0.018, r: 0.0082 },
  ];
  fingerSpecs.forEach((f, idx) => {
    const fg = new THREE.Group();
    fg.position.set(s * 0.014, f.y, -0.006);
    const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.len1, 5, 10), skinMat);
    p1.rotation.set(Math.PI / 2, 0, s * 0.35);
    p1.position.set(-s * 0.012, 0, -0.014);
    p1.userData.inkGroup = `alex_f_${tag}_${idx}`;
    fg.add(p1);
    const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.92, f.len2, 5, 10), skinMat);
    p2.rotation.set(0.25, 0, s * 1.15);
    p2.position.set(-s * 0.028, 0, -0.022);
    p2.userData.inkGroup = `alex_f_${tag}_${idx}`;
    fg.add(p2);
    g.add(fg);
  });

  // 3. Opposing articulated thumb resting on inner spoke notch
  const thumb1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.026, 6, 10), skinMat);
  thumb1.rotation.set(0.15, 0, -s * 1.12);
  thumb1.position.set(-s * 0.016, 0.022, 0.018);
  thumb1.userData.inkGroup = `alex_thumb_${tag}`;
  g.add(thumb1);
  const thumb2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.020, 6, 10), skinMat);
  thumb2.rotation.set(0.20, 0, -s * 1.38);
  thumb2.position.set(-s * 0.038, 0.012, 0.012);
  thumb2.userData.inkGroup = `alex_thumb_${tag}`;
  g.add(thumb2);

  // 4. Canonical Alex MC Sky-Blue Analog Wristwatch (left wrist only)
  if (s < 0 && watchDialTex) {
    const watchBlueMat = toonMat(0x38bdf8, { steps: 1 });
    const strapMat = toonMat(0x1e293b, { steps: 2 });
    const watchG = new THREE.Group();
    watchG.position.set(-0.014, -0.008, 0.064);
    watchG.rotation.set(0.45, -0.15, 0.22);

    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.031, 0.026, 18), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.userData.inkGroup = 'alex_watch_strap';
    watchG.add(strap);

    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.014, 20), watchBlueMat);
    bezel.position.set(0.0, 0.025, 0.0);
    bezel.userData.inkGroup = 'alex_watch_case';
    watchG.add(bezel);

    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.020, 20),
      new THREE.MeshBasicMaterial({ map: watchDialTex, toneMapped: false })
    );
    dial.rotation.x = -Math.PI / 2;
    dial.position.set(0.0, 0.0325, 0.0);
    dial.userData.noInk = true;
    watchG.add(dial);
    g.add(watchG);
  }

  // 5. Ribbed bomber cuff + downward-sweeping charcoal-navy forearm sleeve
  const armPivot = new THREE.Group();
  armPivot.position.set(s * 0.018, -0.018, 0.082);
  armPivot.rotation.set(0.52, s * 0.26, -s * 0.10);

  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.040, 0.046, 16), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0, 0.020);
  cuff.userData.inkGroup = `alex_cuff_${tag}`;
  armPivot.add(cuff);

  const cuffStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.041, 0.042, 0.012, 16), stripeCream);
  cuffStripe.rotation.x = Math.PI / 2;
  cuffStripe.position.set(0, 0, 0.045);
  cuffStripe.userData.inkGroup = `alex_cuffs_${tag}`;
  armPivot.add(cuffStripe);

  const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.064, 0.36, 16), sleeveMat);
  forearm.rotation.x = Math.PI / 2;
  forearm.position.set(0, 0, 0.225);
  forearm.userData.inkGroup = `alex_sleeve_${tag}`;
  armPivot.add(forearm);

  armPivot.add(box(0.013, 0.011, 0.33, stripeOrange, { x: s * 0.034, y: 0.032, z: 0.22, inkGroup: `alex_so_${tag}` }));
  armPivot.add(box(0.010, 0.009, 0.33, stripeCream, { x: s * 0.018, y: 0.042, z: 0.22, inkGroup: `alex_sc_${tag}` }));
  g.add(armPivot);
  return g;
}

/**
 * Builds a clearance-verified motorsport bucket seat calibrated to `toon-character.js`
 * `pose: 'sit'` (`hips.y = 0.48`, thighs extending along `-Z`).
 * Keeps seat pan top at `y = 0.39` and backrest + flush bolsters strictly behind
 * the seated character's shoulder/arm swing envelope (`zHip + 0.27`) -> ZERO clipping!
 */
export function buildRacingBucketSeat(xCenter, zHip, { accentColor = 0xe11d48, includeHarness = false } = {}) {
  const g = new THREE.Group();
  const shellMat = toonMat(0x283142, { steps: 2 });
  const insertMat = toonMat(0xffffff, { map: makeQuiltedSeatTex('#ef4444'), steps: 2 });
  const bolsterMat = toonMat(0x334155, { steps: 2 });
  const piping = toonMat(accentColor, { steps: 1 });
  const metalMat = toonMat(0xcbd5e1, { steps: 2 });

  g.add(box(0.56, 0.12, 0.56, shellMat, { x: xCenter, y: 0.32, z: zHip - 0.15, inkGroup: `seat_pan_${xCenter}` }));
  g.add(box(0.42, 0.03, 0.48, insertMat, { x: xCenter, y: 0.39, z: zHip - 0.15, inkGroup: `seat_ins_${xCenter}` }));
  for (const sx of [-0.26, 0.26]) {
    g.add(box(0.09, 0.10, 0.52, bolsterMat, { x: xCenter + sx, y: 0.38, z: zHip - 0.14, inkGroup: `seat_tb_${xCenter}_${sx}` }));
    g.add(box(0.025, 0.025, 0.50, piping, { x: xCenter + sx, y: 0.44, z: zHip - 0.14, inkGroup: `seat_tbp_${xCenter}_${sx}` }));
  }

  const backGroup = new THREE.Group();
  backGroup.position.set(xCenter, 0.40, zHip + 0.27);
  backGroup.rotation.x = -0.16;

  backGroup.add(box(0.54, 0.68, 0.08, shellMat, { y: 0.34, z: 0.05, inkGroup: `seat_bk_${xCenter}` }));
  backGroup.add(box(0.40, 0.58, 0.03, insertMat, { y: 0.34, z: 0.00, inkGroup: `seat_bki_${xCenter}` }));
  for (const sx of [-0.27, 0.27]) {
    backGroup.add(box(0.08, 0.58, 0.06, bolsterMat, { x: sx, y: 0.34, z: 0.02, inkGroup: `seat_wg_${xCenter}_${sx}` }));
    backGroup.add(box(0.022, 0.56, 0.02, piping, { x: sx * 0.96, y: 0.34, z: -0.015, inkGroup: `seat_wp_${xCenter}_${sx}` }));
  }
  for (const sx of [-0.11, 0.11]) {
    backGroup.add(box(0.08, 0.045, 0.03, metalMat, { x: sx, y: 0.58, z: -0.005, inkGroup: `seat_hl_${xCenter}_${sx}` }));
  }
  backGroup.add(box(0.30, 0.22, 0.08, bolsterMat, { y: 0.78, z: 0.03, inkGroup: `seat_hr_${xCenter}` }));
  backGroup.add(box(0.22, 0.14, 0.02, piping, { y: 0.78, z: -0.015, inkGroup: `seat_hrp_${xCenter}` }));
  g.add(backGroup);

  if (includeHarness) {
    g.add(box(0.060, 0.075, 0.040, metalMat, { x: xCenter - 0.28, y: 0.48, z: zHip - 0.02, inkGroup: `seat_bkl_${xCenter}` }));
    g.add(box(0.036, 0.028, 0.045, piping, { x: xCenter - 0.28, y: 0.50, z: zHip - 0.02, inkGroup: `seat_bklb_${xCenter}` }));
    for (const sx of [-0.11, 0.11]) {
      g.add(box(0.048, 0.42, 0.018, piping, { x: xCenter + sx, y: 0.76, z: zHip + 0.23, rx: -0.16, inkGroup: `seat_str_${xCenter}_${sx}` }));
    }
  }
  return g;
}

/**
 * Exact closed-form Newtonian distance integral `dist(t)` for moving-vehicle treadmill worlds.
 * Pass `segments = [{ t0, t1, v0, v1 }]` where speeds are in m/s (`kmh / 3.6`).
 * Guarantees 100% bit-identical random-frame determinism AND locks road stripes, guardrails,
 * lamps, trees, and hero overhead highway signs to the exact same physical velocity!
 */
export function makeUnifiedSpeedOdometer(segments) {
  const segs = [];
  let acc = 0;
  for (const s of segments) {
    const dt = Math.max(1e-6, s.t1 - s.t0);
    const v0 = s.v0;
    const v1 = s.v1 ?? s.v0;
    const a = (v1 - v0) / dt;
    segs.push({ t0: s.t0, t1: s.t1, v0, v1, a, d0: acc });
    acc += 0.5 * (v0 + v1) * dt;
  }
  const last = segs[segs.length - 1];
  return function distAt(t) {
    if (t <= segs[0].t0) return 0;
    for (const s of segs) {
      if (t <= s.t1) {
        const dt = t - s.t0;
        return s.d0 + s.v0 * dt + 0.5 * s.a * dt * dt;
      }
    }
    return acc + last.v1 * (t - last.t1);
  };
}

/**
 * Registers a vehicle solid collider with the POV3D Full-Timeline Spatial Audit Harness.
 * Automatically marks player cockpits as `cameraAllowedInside: true` and traffic vehicles as solid obstacles.
 */
export function registerVehicleCollider(builder, name, obj, opts = {}) {
  if (!builder || typeof builder.collider !== 'function') return obj;
  const isPlayer = opts.kind === 'player_vehicle' || Boolean(opts.isPlayer);
  return builder.collider(name, obj, {
    kind: isPlayer ? 'player_vehicle' : (opts.kind || 'traffic'),
    cameraAllowedInside: isPlayer,
    actorAllowedInside: opts.actorAllowedInside ?? (isPlayer ? ['*'] : []),
    ignore: opts.ignore || [],
    shrink: opts.shrink ?? [0.06, 0.06, 0.06],
    allowTeleport: Boolean(opts.allowTeleport),
    box: opts.box || null,
  });
}

/**
 * Generates physics-safe multi-keyframe lane-change & pull-away/overtake keys for `beat.animate`.
 * Prevents diagonal straight-line shortcuts that cut through the player's hood or adjacent traffic!
 *
 * Phase 1 (0 -> splitT): Lateral lane change while maintaining safe Z clearance + realistic steering yaw.
 * Phase 2 (splitT -> 1): Straighten wheel yaw -> 0 and travel cleanly down the target lane to `toZ`.
 */
export function buildLaneChangeKeys({
  fromX,
  toX,
  fromZ,
  midZ = null,
  toZ,
  splitT = 0.36,
  fromRy = 0,
  toRy = 0,
  maxYaw = 0.20,
  ease1 = 'inOutCubic',
  ease2 = 'inQuad',
}) {
  const dirX = Math.sign(toX - fromX);
  const steerYaw = dirX === 0 ? 0 : -dirX * Math.abs(maxYaw); // right turn (+X) while moving -Z => negative Y yaw
  const zMid = midZ !== null ? midZ : fromZ + (toZ - fromZ) * Math.min(0.28, splitT * 0.65);
  return [
    { t: 0.0, x: fromX, z: fromZ, ry: fromRy },
    { t: +(splitT * 0.52).toFixed(3), x: +(fromX + (toX - fromX) * 0.55).toFixed(3), z: +(fromZ + (zMid - fromZ) * 0.5).toFixed(3), ry: steerYaw, ease: 'inOutSine' },
    { t: +splitT.toFixed(3), x: toX, z: zMid, ry: toRy, ease: ease1 },
    { t: 1.0, x: toX, z: toZ, ry: toRy, ease: ease2 },
  ];
}

/**
 * Clamps a lead vehicle's Z coordinate in the player's lane so its rear bumper can NEVER
 * mathematically penetrate the player vehicle's front bumper (`egoFrontZ`).
 */
export function clampSafeFollowZ(targetZ, egoFrontZ = -2.70, leadHalfLen = 2.27, minGap = 0.45) {
  return Math.min(targetZ, egoFrontZ - leadHalfLen - minGap);
}

/**
 * Full-length (0.85m) shoulder-anchored 5-finger Alex MC POV Reach Arm (zero floating severed stump!).
 * Pair with `aimPovArmFromCamera(arm, camera, targetWorldPos, side)` inside `beat.onAfterCamera`
 * while leaning the POV camera (Alex's body/eyes) within natural human reach (<= 0.82m) of the target!
 */
export function buildAlexReachArm(side = -1, opts = {}) {
  const s = side;
  const g = new THREE.Group();
  g.userData.povLimb = true;
  g.userData.noCollider = true;

  const skinMat = opts.skinMat || toonMat(0xf2c6a0, { steps: 2 });
  const sleeveMat = opts.sleeveMat || toonMat(0x262d42, { steps: 2 });
  const cuffMat = opts.cuffMat || toonMat(0x181d2b, { steps: 2 });
  const stripeOrange = opts.stripeOrange || toonMat(0xf97316, { steps: 1 });
  const stripeCream = opts.stripeCream || toonMat(0xfef3c7, { steps: 1 });
  const watchDialTex = opts.watchDialTex || makeWatchDialTex();
  const tag = s < 0 ? 'RL' : 'RR';

  // Sculpted 5-finger grabbing hand centered at origin (0,0,0), sleeve running cleanly along +Z back into Alex's shoulder!
  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), skinMat);
  palm.scale.set(0.95, 1.05, 1.15);
  palm.position.set(0, 0, 0.015);
  palm.userData.inkGroup = `reach_palm_${tag}`;
  g.add(palm);

  const wrist = new THREE.Mesh(new THREE.CapsuleGeometry(0.026, 0.04, 6, 12), skinMat);
  wrist.rotation.x = Math.PI / 2;
  wrist.position.set(0, -0.004, 0.058);
  wrist.userData.inkGroup = `reach_palm_${tag}`;
  g.add(wrist);

  // 4 curled grasping fingers reaching forward (-Z) to grip levers/handles/doors
  const fSpecs = [
    { x: -s * 0.026, y:  0.016, l1: 0.030, l2: 0.024, r: 0.0095 },
    { x: -s * 0.008, y:  0.020, l1: 0.033, l2: 0.026, r: 0.0098 },
    { x:  s * 0.010, y:  0.016, l1: 0.030, l2: 0.024, r: 0.0092 },
    { x:  s * 0.026, y:  0.008, l1: 0.024, l2: 0.020, r: 0.0082 },
  ];
  fSpecs.forEach((f, idx) => {
    const p1 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r, f.l1, 5, 10), skinMat);
    p1.rotation.set(Math.PI / 2 - 0.35, 0, 0);
    p1.position.set(f.x, f.y, -0.022);
    p1.userData.inkGroup = `reach_f_${tag}_${idx}`;
    const p2 = new THREE.Mesh(new THREE.CapsuleGeometry(f.r * 0.9, f.l2, 5, 10), skinMat);
    p2.rotation.set(Math.PI / 2 - 1.10, 0, 0);
    p2.position.set(f.x, f.y - 0.018, -0.046);
    p2.userData.inkGroup = `reach_f_${tag}_${idx}`;
    g.add(p1, p2);
  });

  // Opposing articulated thumb on inner side
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.034, 6, 10), skinMat);
  thumb.rotation.set(Math.PI / 2 - 0.45, 0, -s * 0.55);
  thumb.position.set(-s * 0.038, -0.008, -0.010);
  thumb.userData.inkGroup = `reach_th_${tag}`;
  g.add(thumb);

  // Iconic Alex MC Sky-Blue Analog Wristwatch (left wrist, facing cleanly upward toward Alex's eyes!)
  if (s < 0) {
    const watchBlueMat = toonMat(0x38bdf8, { steps: 1 });
    const strapMat = toonMat(0x1e293b, { steps: 2 });
    const wg = new THREE.Group();
    wg.position.set(0, 0.004, 0.072);
    const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.031, 0.032, 0.026, 18), strapMat);
    strap.rotation.x = Math.PI / 2;
    strap.userData.inkGroup = 'reach_watch_strap';
    wg.add(strap);
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.026, 0.014, 20), watchBlueMat);
    bezel.position.set(0, 0.026, 0);
    bezel.userData.inkGroup = 'reach_watch_case';
    wg.add(bezel);
    const dial = new THREE.Mesh(
      new THREE.CircleGeometry(0.020, 20),
      new THREE.MeshBasicMaterial({ map: watchDialTex, toneMapped: false })
    );
    dial.rotation.x = -Math.PI / 2;
    dial.position.set(0, 0.0335, 0);
    dial.userData.noInk = true;
    wg.add(dial);
    g.add(wg);
  }

  // Ribbed Bomber Cuff + Full 0.88m Tapered Charcoal-Navy Sleeve running ALL THE WAY back into Alex's shoulder (+Z)!
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.044, 0.052, 16), cuffMat);
  cuff.rotation.x = Math.PI / 2;
  cuff.position.set(0, 0, 0.115);
  cuff.userData.inkGroup = `reach_cuff_${tag}`;
  g.add(cuff);

  const cuffStripe = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.045, 0.014, 16), stripeCream);
  cuffStripe.rotation.x = Math.PI / 2;
  cuffStripe.position.set(0, 0, 0.146);
  cuffStripe.userData.inkGroup = `reach_cuffs_${tag}`;
  g.add(cuffStripe);

  // Full anatomical forearm + upper-arm sleeve (0.88m long -> extends cleanly past bottom-left viewport edge to shoulder!)
  const fullSleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.078, 0.88, 16), sleeveMat);
  fullSleeve.rotation.x = Math.PI / 2;
  fullSleeve.position.set(0, 0, 0.59);
  fullSleeve.userData.inkGroup = `reach_sleeve_${tag}`;
  g.add(fullSleeve);

  // Canonical amber-orange + cream bomber stripes along entire sleeve!
  g.add(box(0.015, 0.012, 0.84, stripeOrange, { x: s * 0.046, y: 0.034, z: 0.58, inkGroup: `reach_so_${tag}` }));
  g.add(box(0.011, 0.010, 0.84, stripeCream,  { x: s * 0.026, y: 0.046, z: 0.58, inkGroup: `reach_sc_${tag}` }));

  return g;
}

/**
 * Anchors a `buildAlexReachArm` directly from Alex's anatomical shoulder (derived from live `camera`)
 * out to `targetWorldPos`, clamping within natural human reach so the sleeve NEVER appears severed/detached!
 */
export function aimPovArmFromCamera(armGroup, camera, targetWorldPos, side = -1, maxReach = 0.80) {
  if (!armGroup || !camera) return;
  camera.updateMatrixWorld(true);
  const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
  const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).normalize();
  const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion).normalize();
  const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).normalize();

  // Alex's real anatomical shoulder relative to his eyes (camera)
  const shoulder = camPos.clone()
    .addScaledVector(camRight, side * 0.25)
    .addScaledVector(camUp, -0.30)
    .addScaledVector(camFwd, -0.08);

  const tgt = Array.isArray(targetWorldPos)
    ? new THREE.Vector3(targetWorldPos[0], targetWorldPos[1], targetWorldPos[2])
    : targetWorldPos.clone();

  // Clamp hand within physical arm length from shoulder
  const delta = tgt.clone().sub(shoulder);
  const dist = delta.length();
  if (dist > maxReach) {
    delta.multiplyScalar(maxReach / dist);
  }
  const handPos = shoulder.clone().add(delta);
  armGroup.position.copy(handPos);
  // Three.js Object3D.lookAt points local +Z toward target -> lookAt(shoulder) aims +Z sleeve straight into Alex's shoulder & -Z fingers toward the target!
  armGroup.up.copy(camUp);
  armGroup.lookAt(shoulder);
}

export const VEHICLE_KIT = {
  makeStudioCanvasTex,
  makeCarbonTex,
  makeQuiltedSeatTex,
  makeWatchDialTex,
  buildAlexSteeringHand,
  buildAlexReachArm,
  aimPovArmFromCamera,
  buildRacingBucketSeat,
  makeUnifiedSpeedOdometer,
  registerVehicleCollider,
  buildLaneChangeKeys,
  clampSafeFollowZ,
};
