import * as THREE from 'three';
import { clamp } from '../utils/math.js';

/**
 * POV3D Full-Timeline 3D Spatial Collision, Swept-Tunneling & Physics Validator Harness.
 *
 * Evaluates EVERY frame of an episode (no WebGL render cost — pure Three.js scene-graph math,
 * ~1–2 seconds for 1,600+ frames) and hard-fails if ANY solid prop/vehicle/actor/camera
 * clips, phases, ghosts through another solid body, or teleports illegally at close range.
 */

const _tmpBox = new THREE.Box3();
const _tmpCorner = new THREE.Vector3();

function isAncestor(ancestor, node) {
  let cur = node?.parent;
  while (cur) {
    if (cur === ancestor) return true;
    cur = cur.parent;
  }
  return false;
}

function isMeshSolid(m) {
  if (!m.isMesh || !m.visible || !m.geometry) return false;
  if (m.userData?.noInk === true) return false;
  if (m.userData?.noCollider === true || m.userData?.collider === false) return false;
  if (m.userData?.isShadow === true) return false;
  const mat = m.material;
  if (Array.isArray(mat)) {
    if (mat.every((x) => x?.transparent && (x.opacity ?? 1) < 0.85)) return false;
  } else if (mat) {
    if (mat.transparent && (mat.opacity ?? 1) < 0.85) return false;
    if (mat.depthWrite === false) return false;
  }
  return true;
}

/**
 * Computes exact world-space AABB of only the SOLID meshes inside `obj`
 * (ignoring transparent headlight beams, contact shadows, glow planes, and `noInk` FX).
 */
export function computeSolidWorldBox(obj, entry = null) {
  if (!obj || !obj.visible) return null;
  let anc = obj.parent;
  while (anc) {
    if (!anc.visible) return null;
    anc = anc.parent;
  }

  obj.updateWorldMatrix(true, true);
  const out = new THREE.Box3();

  if (entry?.box?.min && entry?.box?.max) {
    const [x0, y0, z0] = entry.box.min;
    const [x1, y1, z1] = entry.box.max;
    for (const x of [x0, x1]) {
      for (const y of [y0, y1]) {
        for (const z of [z0, z1]) {
          _tmpCorner.set(x, y, z).applyMatrix4(obj.matrixWorld);
          out.expandByPoint(_tmpCorner);
        }
      }
    }
  } else {
    obj.traverse((child) => {
      if (!isMeshSolid(child)) return;
      // Verify visibility along local chain inside obj
      let p = child;
      while (p && p !== obj) {
        if (!p.visible) return;
        p = p.parent;
      }
      if (!child.geometry.boundingBox) child.geometry.computeBoundingBox();
      if (!child.geometry.boundingBox || child.geometry.boundingBox.isEmpty()) return;
      _tmpBox.copy(child.geometry.boundingBox).applyMatrix4(child.matrixWorld);
      out.union(_tmpBox);
    });
  }

  if (out.isEmpty()) return null;

  const shrink = entry?.shrink ?? [0.06, 0.06, 0.06];
  const sx = Array.isArray(shrink) ? shrink[0] : shrink;
  const sy = Array.isArray(shrink) ? shrink[1] : shrink;
  const sz = Array.isArray(shrink) ? shrink[2] : shrink;
  const size = out.getSize(new THREE.Vector3());
  // Guard against inverting a thin box
  out.min.x += Math.min(sx, size.x * 0.25);
  out.max.x -= Math.min(sx, size.x * 0.25);
  out.min.y += Math.min(sy, size.y * 0.25);
  out.max.y -= Math.min(sy, size.y * 0.25);
  out.min.z += Math.min(sz, size.z * 0.25);
  out.max.z -= Math.min(sz, size.z * 0.25);
  return out;
}

function boxOverlapDims(a, b) {
  const ox = Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x);
  const oy = Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y);
  const oz = Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z);
  if (ox <= 0 || oy <= 0 || oz <= 0) return null;
  return { ox, oy, oz };
}

function lerpBox(prev, curr, s) {
  return new THREE.Box3(
    new THREE.Vector3(
      prev.min.x + (curr.min.x - prev.min.x) * s,
      prev.min.y + (curr.min.y - prev.min.y) * s,
      prev.min.z + (curr.min.z - prev.min.z) * s,
    ),
    new THREE.Vector3(
      prev.max.x + (curr.max.x - prev.max.x) * s,
      prev.max.y + (curr.max.y - prev.max.y) * s,
      prev.max.z + (curr.max.z - prev.max.z) * s,
    ),
  );
}

function pointInsideBox(pt, box, pad = 0.10) {
  return (
    pt.x >= box.min.x - pad && pt.x <= box.max.x + pad &&
    pt.y >= box.min.y - pad && pt.y <= box.max.y + pad &&
    pt.z >= box.min.z - pad && pt.z <= box.max.z + pad
  );
}

function isInFrontOfCamera(pt, camPos, camFwd, maxDist) {
  const dx = pt.x - camPos.x;
  const dy = pt.y - camPos.y;
  const dz = pt.z - camPos.z;
  const distSq = dx * dx + dy * dy + dz * dz;
  if (distSq > maxDist * maxDist) return false;
  const dot = dx * camFwd.x + dy * camFwd.y + dz * camFwd.z;
  return dot > -0.5;
}

function fmtBox(b) {
  return `x:[${b.min.x.toFixed(2)}..${b.max.x.toFixed(2)}] y:[${b.min.y.toFixed(2)}..${b.max.y.toFixed(2)}] z:[${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)}]`;
}

function fmtOverlap(o) {
  return `${o.ox.toFixed(2)}m × ${o.oy.toFixed(2)}m × ${o.oz.toFixed(2)}m`;
}

function shouldIgnorePair(a, b) {
  if (a === b) return true;
  if (a.obj && b.obj && (isAncestor(a.obj, b.obj) || isAncestor(b.obj, a.obj))) return true;
  if (a.ignore?.includes(b.name) || b.ignore?.includes(a.name)) return true;
  if (a.ignore?.includes('*') || b.ignore?.includes('*')) return true;
  return false;
}

/**
 * Collects explicit `env.colliders` PLUS auto-discovers root-level solid animated props
 * in `env.props` so even if an author forgets `b.collider(...)`, solid objects STILL get audited!
 */
function discoverEnvColliders(env, cameraPos0) {
  const list = [];
  const registeredObjs = new Set();

  for (const c of env?.colliders || []) {
    if (!c?.obj) continue;
    registeredObjs.add(c.obj);
    list.push({
      name: c.name,
      obj: c.obj,
      kind: c.kind || 'solid',
      ignore: c.ignore || [],
      shrink: c.shrink ?? [0.06, 0.06, 0.06],
      cameraAllowedInside: Boolean(c.cameraAllowedInside ?? (c.kind === 'player_vehicle' || c.kind === 'interior_room')),
      actorAllowedInside: c.actorAllowedInside || [],
      allowTeleport: Boolean(c.allowTeleport),
      box: c.box || null,
      auto: false,
    });
  }

  // Auto-discover top-level solid props in env.props
  const props = env?.props || {};
  const propEntries = Object.entries(props);
  for (const [name, obj] of propEntries) {
    if (!obj || registeredObjs.has(obj)) continue;
    if (obj.userData?.collider === false || obj.userData?.noCollider === true) continue;
    // Skip child props nested inside another registered/discovered prop (e.g. steeringWheel inside cockpitRoot)
    const nestedInProp = propEntries.some(([otherName, otherObj]) =>
      otherName !== name && otherObj && isAncestor(otherObj, obj)
    );
    if (nestedInProp) continue;

    // Temporarily measure solid geometry even if hidden on frame 0
    const prevVis = obj.visible;
    obj.visible = true;
    const rawBox = computeSolidWorldBox(obj, { shrink: [0, 0, 0] });
    obj.visible = prevVis;
    if (!rawBox) continue;

    const sz = rawBox.getSize(new THREE.Vector3());
    // Skip flat decals / gauge plates / thin glass panes
    if (Math.min(sz.x, sz.y, sz.z) < 0.08) continue;
    if (sz.x * sz.y * sz.z < 0.02) continue;

    const looksLikePlayerCabin =
      /cockpit|cabin|ego|playerCar|interior/i.test(name) ||
      (cameraPos0 && pointInsideBox(cameraPos0, rawBox, 0.05));

    registeredObjs.add(obj);
    list.push({
      name,
      obj,
      kind: looksLikePlayerCabin ? 'player_vehicle' : 'auto_solid',
      ignore: [],
      shrink: [0.06, 0.06, 0.06],
      cameraAllowedInside: looksLikePlayerCabin,
      actorAllowedInside: looksLikePlayerCabin ? ['*'] : [],
      allowTeleport: false,
      box: null,
      auto: true,
    });
  }

  return list;
}

/**
 * Runs a full-timeline deterministic 3D spatial collision, swept-tunneling, camera penetration,
 * lane-ghosting, and close-range teleport audit across EVERY frame of the episode.
 */
export function auditEpisodeTimeline({
  stage,
  scene,
  camera,
  episode,
  frames,
  fps = 24,
  step = 1,
  minPenetration = 0.08,
  maxFrameJump = 5.8,
  nearTeleportRadius = 38.0,
}) {
  const t0 = performance.now();
  const beats = episode.beats || [];
  const duration = Number(episode.duration || frames / fps);
  const rawEvents = [];
  const warnings = [];
  const envCollidersMap = new Map();

  let prevEnvKey = null;
  let prevBeatId = null;
  let prevCamPos = null;
  let prevBoxes = new Map(); // colliderName -> Box3
  let prevRelZ = new Map();  // colliderName -> { minZ, maxZ, minX, maxX } relative to ego
  let audited = 0;

  // Track beat-level motion for Anti-Static-VO check & scene-level Ligne Claire style audit
  const beatMotion = new Map(); // beatId -> { beat, prevCam, prevFwd, camMove, camTurnRad, propMove, prevPropPos }
  const styleAuditedEnvs = new Set();

  // Track which actors are hosted inside which non-player vehicles (if explicit)
  const sampleFrames = [];
  for (let f = 0; f < frames; f += Math.max(1, step)) sampleFrames.push(f);
  if (sampleFrames[sampleFrames.length - 1] !== frames - 1) sampleFrames.push(frames - 1);

  for (const f of sampleFrames) {
    audited++;
    const t = clamp(f / fps, 0, Math.max(0, duration - 1e-4));
    let idx = beats.findIndex((b) => t >= b.start && t < b.end);
    if (idx === -1) idx = Math.max(0, beats.length - 1);
    const beat = beats[idx];
    const beatDur = Math.max(0.05, (beat.end ?? duration) - (beat.start ?? 0));
    const localTime = clamp(t - (beat.start ?? 0), 0, beatDur);

    stage.evaluateBeat(beat, localTime, t, f);
    scene.updateMatrixWorld(true);

    const ctx = stage.beatCtx?.[idx];
    const envKey = ctx?.envKey || 'default';
    const env = stage.envs?.get(envKey) || null;
    const envChanged = prevEnvKey !== null && prevEnvKey !== envKey;
    const beatChanged = prevBeatId !== null && prevBeatId !== beat.id;
    const hasHardCut = envChanged || Boolean(beat.transition?.type) || Boolean(beat.fx?.fadeIn && localTime < 0.06);

    if (envChanged) {
      prevBoxes.clear();
      prevRelZ.clear();
      prevCamPos = null;
    }

    if (env && !envCollidersMap.has(envKey)) {
      envCollidersMap.set(envKey, discoverEnvColliders(env, camera?.position?.clone()));
    }
    // 6. Ligne Claire Style-Consistency Audit (once per active environment!)
    if (env?.group && !styleAuditedEnvs.has(envKey)) {
      styleAuditedEnvs.add(envKey);
      let pbrCount = 0;
      let inkBoxCount = 0;
      const pbrSamples = [];
      const inkBoxSamples = [];
      env.group.traverse((m) => {
        if (!m.isMesh || !m.material) return;
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        let hasNoInk = false;
        let cur = m;
        while (cur) {
          if (cur.userData?.noInk === true) { hasNoInk = true; break; }
          cur = cur.parent;
        }
        for (const mat of mats) {
          if (!mat) continue;
          const tname = mat.type || '';
          if (
            tname === 'MeshStandardMaterial' ||
            tname === 'MeshPhysicalMaterial' ||
            tname === 'MeshPhongMaterial' ||
            tname === 'MeshLambertMaterial'
          ) {
            pbrCount++;
            if (pbrSamples.length < 4) pbrSamples.push(`${m.name || m.userData?.inkGroup || 'mesh'}(${tname})`);
          }
          if (mat.transparent && (mat.opacity ?? 1) < 0.85 && !hasNoInk) {
            inkBoxCount++;
            if (inkBoxSamples.length < 4) inkBoxSamples.push(m.name || m.userData?.inkGroup || 'transparent_mesh');
          }
        }
      });
      if (pbrCount > 0) {
        rawEvents.push({
          type: 'FORBIDDEN_PBR_MATERIAL',
          frame: f,
          t,
          beatId: beat.id,
          pair: envKey,
          detail: `${pbrCount} mesh(es) use non-Ligne-Claire PBR material (${pbrSamples.join(', ')}) — use toonMat(color, { steps: 2 }) or glowMat()!`,
          severity: pbrCount,
        });
      }
      if (inkBoxCount > 0) {
        warnings.push({
          type: 'TRANSPARENT_NO_INK_MISSING',
          env: envKey,
          count: inkBoxCount,
          detail: `${inkBoxCount} transparent mesh(es) missing userData.noInk = true (${inkBoxSamples.join(', ')}) — may render black outline boxes`,
        });
      }
    }

    // 7. Per-Beat Motion Accumulator (Anti-Static-VO Gate)
    if (beat?.id) {
      const camFwdNow = new THREE.Vector3(0, 0, -1);
      if (camera) camera.getWorldDirection(camFwdNow);
      let bm = beatMotion.get(beat.id);
      if (!bm) {
        bm = {
          beat,
          dur: beatDur,
          hasVoice: Array.isArray(beat.captions) && beat.captions.length > 0,
          prevCam: camera ? camera.position.clone() : new THREE.Vector3(),
          prevFwd: camFwdNow.clone(),
          camMove: 0,
          camTurnRad: 0,
          propMove: 0,
          actorMove: 0,
          prevPropState: new Map(),
          prevActorPos: new Map(),
        };
        beatMotion.set(beat.id, bm);
      } else {
        if (camera) {
          bm.camMove += bm.prevCam.distanceTo(camera.position);
          const dot = clamp(bm.prevFwd.dot(camFwdNow), -1, 1);
          bm.camTurnRad += Math.acos(dot);
          bm.prevCam.copy(camera.position);
          bm.prevFwd.copy(camFwdNow);
        }
      }
      for (const [pName, pObj] of Object.entries(env?.props || {})) {
        if (!pObj || !pObj.visible) continue;
        const curKey = [pObj.position.x, pObj.position.y, pObj.position.z, pObj.rotation.x, pObj.rotation.y, pObj.rotation.z];
        const prevKey = bm.prevPropState.get(pName);
        if (prevKey) {
          const dp = Math.hypot(curKey[0] - prevKey[0], curKey[1] - prevKey[1], curKey[2] - prevKey[2]);
          const dr = Math.hypot(curKey[3] - prevKey[3], curKey[4] - prevKey[4], curKey[5] - prevKey[5]);
          bm.propMove += dp + dr * 0.5;
        }
        bm.prevPropState.set(pName, curKey);
      }
      if (stage.actors instanceof Map) {
        for (const [aId, aEntry] of stage.actors.entries()) {
          const rt = aEntry?.ch?.root || aEntry?.char?.root;
          if (!rt || !rt.visible) continue;
          const prevA = bm.prevActorPos.get(aId);
          if (prevA) bm.actorMove += prevA.distanceTo(rt.position);
          bm.prevActorPos.set(aId, rt.position.clone());
        }
      }
    }
    const colliders = envCollidersMap.get(envKey) || [];
    const camPos = camera ? camera.position.clone() : new THREE.Vector3();

    // Compute world solid boxes for all visible colliders this frame
    const active = [];
    const currBoxes = new Map();
    let egoEntry = null;

    for (const c of colliders) {
      const box = computeSolidWorldBox(c.obj, c);
      if (!box) continue;
      active.push({ c, box });
      currBoxes.set(c.name, box);
      if (c.kind === 'player_vehicle' && !egoEntry) egoEntry = { c, box };
    }

    // 1. Pairwise Static & Swept Solid-vs-Solid Collision Check
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const A = active[i];
        const B = active[j];
        if (shouldIgnorePair(A.c, B.c)) continue;

        const ov = boxOverlapDims(A.box, B.box);
        if (ov && Math.min(ov.ox, ov.oy, ov.oz) >= minPenetration) {
          rawEvents.push({
            type: 'SOLID_COLLISION',
            frame: f,
            t,
            beatId: beat.id,
            pair: `${A.c.name} <-> ${B.c.name}`,
            detail: `overlap ${fmtOverlap(ov)} | ${A.c.name}(${fmtBox(A.box)}) vs ${B.c.name}(${fmtBox(B.box)})`,
            severity: Math.min(ov.ox, ov.oy, ov.oz),
          });
          continue;
        }

        // Swept tunneling check between f-1 and f (same env, no scene cut)
        if (!hasHardCut && prevBoxes.has(A.c.name) && prevBoxes.has(B.c.name)) {
          const pA = prevBoxes.get(A.c.name);
          const pB = prevBoxes.get(B.c.name);
          for (const s of [0.2, 0.4, 0.6, 0.8]) {
            const sOv = boxOverlapDims(lerpBox(pA, A.box, s), lerpBox(pB, B.box, s));
            if (sOv && Math.min(sOv.ox, sOv.oy, sOv.oz) >= minPenetration) {
              rawEvents.push({
                type: 'SWEPT_TUNNELING_COLLISION',
                frame: f,
                t,
                beatId: beat.id,
                pair: `${A.c.name} <-> ${B.c.name}`,
                detail: `tunneled between frames (sub-step ${s}) overlap ${fmtOverlap(sOv)}`,
                severity: Math.min(sOv.ox, sOv.oy, sOv.oz),
              });
              break;
            }
          }
        }
      }
    }

    // 2. Camera Penetration Against External Solid Colliders (Static + Swept)
    for (const { c, box } of active) {
      if (c.cameraAllowedInside) continue;
      if (pointInsideBox(camPos, box, 0.12)) {
        rawEvents.push({
          type: 'CAMERA_PENETRATION',
          frame: f,
          t,
          beatId: beat.id,
          pair: `camera <-> ${c.name}`,
          detail: `POV camera [${camPos.x.toFixed(2)}, ${camPos.y.toFixed(2)}, ${camPos.z.toFixed(2)}] inside ${c.name}(${fmtBox(box)})`,
          severity: 1.0,
        });
      } else if (!hasHardCut && prevCamPos && prevBoxes.has(c.name)) {
        const pBox = prevBoxes.get(c.name);
        for (const s of [0.25, 0.5, 0.75]) {
          const sCam = prevCamPos.clone().lerp(camPos, s);
          if (pointInsideBox(sCam, lerpBox(pBox, box, s), 0.10)) {
            rawEvents.push({
              type: 'CAMERA_PENETRATION',
              frame: f,
              t,
              beatId: beat.id,
              pair: `camera <-> ${c.name}`,
              detail: `POV camera swept through ${c.name} at sub-step ${s}`,
              severity: 1.0,
            });
            break;
          }
        }
      }
    }

    // 3. Same-Lane Vehicle Ghost-Pass Check (e.g. car ahead reversing/phasing through ego lane!)
    if (egoEntry && !hasHardCut) {
      const eb = egoEntry.box;
      for (const { c, box } of active) {
        if (c === egoEntry.c || shouldIgnorePair(c, egoEntry.c)) continue;
        const currInfo = { minZ: box.min.z, maxZ: box.max.z, minX: box.min.x, maxX: box.max.x };
        if (prevRelZ.has(c.name)) {
          const prev = prevRelZ.get(c.name);
          const wasAhead = prev.maxZ <= eb.min.z + 0.15;
          const nowBehind = currInfo.minZ >= eb.max.z - 0.15;
          const wasBehind = prev.minZ >= eb.max.z - 0.15;
          const nowAhead = currInfo.maxZ <= eb.min.z + 0.15;
          if ((wasAhead && nowBehind) || (wasBehind && nowAhead)) {
            // Vehicle crossed our entire Z span in one step — verify lateral clearance!
            const xOverlap =
              Math.min(Math.max(prev.maxX, currInfo.maxX), eb.max.x) -
              Math.max(Math.min(prev.minX, currInfo.minX), eb.min.x);
            if (xOverlap > 0.10) {
              rawEvents.push({
                type: 'LANE_GHOST_PASS',
                frame: f,
                t,
                beatId: beat.id,
                pair: `${c.name} <-> ${egoEntry.c.name}`,
                detail: `${c.name} crossed ego Z-span in same lane (X overlap ${xOverlap.toFixed(2)}m) without lateral clearance!`,
                severity: xOverlap,
              });
            }
          }
        }
        prevRelZ.set(c.name, currInfo);
      }
    }

    // 4. Close-Range Illegal Teleportation Check (Anti-Shortcut Gate — camera-frustum aware!)
    if (!hasHardCut) {
      const camFwd = new THREE.Vector3(0, 0, -1);
      if (camera) camera.getWorldDirection(camFwd);
      for (const { c, box } of active) {
        if (c.allowTeleport || !prevBoxes.has(c.name)) continue;
        const pBox = prevBoxes.get(c.name);
        const pCenter = pBox.getCenter(new THREE.Vector3());
        const cCenter = box.getCenter(new THREE.Vector3());
        const jump = pCenter.distanceTo(cCenter);
        const dtScale = Math.max(1, step);
        if (jump <= maxFrameJump * dtScale) continue;
        const visPrev = prevCamPos ? isInFrontOfCamera(pCenter, prevCamPos, camFwd, nearTeleportRadius) : false;
        const visCurr = isInFrontOfCamera(cCenter, camPos, camFwd, nearTeleportRadius);
        // Same-beat jumps are always bad when near camera; cross-beat jumps are bad if visible in front of camera!
        const nearEither = (!beatChanged && (pCenter.distanceTo(camPos) < nearTeleportRadius || cCenter.distanceTo(camPos) < nearTeleportRadius));
        if (visPrev || visCurr || nearEither) {
          const kind = beatChanged ? 'CROSS_BEAT_TELEPORT' : 'MID_BEAT_TELEPORT';
          rawEvents.push({
            type: kind,
            frame: f,
            t,
            beatId: beat.id,
            pair: c.name,
            detail: `${c.name} jumped ${jump.toFixed(2)}m in 1 frame in view (${pCenter.x.toFixed(1)},${pCenter.z.toFixed(1)} -> ${cCenter.x.toFixed(1)},${cCenter.z.toFixed(1)})`,
            severity: jump,
          });
        }
      }
    }

    // 5. Actor-vs-Actor & Actor-vs-External-Solid Check
    if (stage.actors instanceof Map) {
      const visActors = [];
      for (const [id, entry] of stage.actors.entries()) {
        const root = entry?.ch?.root || entry?.char?.root;
        if (!root || !root.visible) continue;
        const pos = root.position;
        const isSit = beat.actors?.[id]?.pose === 'sit';
        const aBox = new THREE.Box3(
          new THREE.Vector3(pos.x - 0.19, pos.y + (isSit ? 0.36 : 0.12), pos.z - 0.19),
          new THREE.Vector3(pos.x + 0.19, pos.y + (isSit ? 1.32 : 1.62), pos.z + 0.19),
        );
        visActors.push({ id, pos, box: aBox });
      }
      for (let i = 0; i < visActors.length; i++) {
        for (let j = i + 1; j < visActors.length; j++) {
          const ov = boxOverlapDims(visActors[i].box, visActors[j].box);
          if (ov && Math.min(ov.ox, ov.oy, ov.oz) >= 0.12) {
            rawEvents.push({
              type: 'ACTOR_OVERLAP',
              frame: f,
              t,
              beatId: beat.id,
              pair: `actor:${visActors[i].id} <-> actor:${visActors[j].id}`,
              detail: `actors overlapping ${fmtOverlap(ov)}`,
              severity: Math.min(ov.ox, ov.oy, ov.oz),
            });
          }
        }
        for (const { c, box } of active) {
          const allowed = c.actorAllowedInside?.includes('*') || c.actorAllowedInside?.includes(visActors[i].id);
          if (allowed) continue;
          const ov = boxOverlapDims(visActors[i].box, box);
          if (ov && Math.min(ov.ox, ov.oy, ov.oz) >= 0.14) {
            rawEvents.push({
              type: 'ACTOR_SOLID_CLIP',
              frame: f,
              t,
              beatId: beat.id,
              pair: `actor:${visActors[i].id} <-> ${c.name}`,
              detail: `actor ${visActors[i].id} penetrates ${c.name} (${fmtOverlap(ov)})`,
              severity: Math.min(ov.ox, ov.oy, ov.oz),
            });
          }
        }
      }
    }

    // 9. Detached / Severed POV Limb Check (Anti-"Tangan Kepotong" Gate!)
    // Any visible POV hand/arm prop must stay within human anatomical reach of the camera (eyes/body)
    // AND its sleeve MUST extend off the viewport edge toward Alex's shoulder — NEVER floating detached mid-screen!
    if (camera && env?.props) {
      camera.updateMatrixWorld(true);
      camera.updateProjectionMatrix();
      for (const [pName, pObj] of Object.entries(env.props)) {
        if (!pObj || !pObj.visible) continue;
        if (pObj.userData?.povLimb === false) continue;
        const isPovLimb = pObj.userData?.povLimb === true || /(^|_)alex.*(hand|arm)|reachhand|povhand/i.test(pName);
        if (!isPovLimb) continue;
        const limbBox = computeSolidWorldBox(pObj, { shrink: [0, 0, 0] });
        if (!limbBox) continue;
        const handPos = pObj.getWorldPosition(new THREE.Vector3());
        const reachDist = handPos.distanceTo(camPos);
        if (reachDist > 0.90) {
          rawEvents.push({
            type: 'DETACHED_POV_LIMB',
            frame: f,
            t,
            beatId: beat.id,
            pair: `camera <-> ${pName}`,
            detail: `${pName} is ${reachDist.toFixed(2)}m from camera/eyes (> 0.90m max human arm reach) — lean/move the camera (Alex's body) forward!`,
            severity: reachDist,
          });
          continue;
        }
        // Check if ALL 8 corners of the arm+hand box project inside the viewport (meaning a floating severed stump!)
        let allInsideScreen = true;
        const corners = [
          [limbBox.min.x, limbBox.min.y, limbBox.min.z],
          [limbBox.min.x, limbBox.min.y, limbBox.max.z],
          [limbBox.min.x, limbBox.max.y, limbBox.min.z],
          [limbBox.min.x, limbBox.max.y, limbBox.max.z],
          [limbBox.max.x, limbBox.min.y, limbBox.min.z],
          [limbBox.max.x, limbBox.min.y, limbBox.max.z],
          [limbBox.max.x, limbBox.max.y, limbBox.min.z],
          [limbBox.max.x, limbBox.max.y, limbBox.max.z],
        ];
        for (const [cx, cy, cz] of corners) {
          const ndc = new THREE.Vector3(cx, cy, cz).project(camera);
          if (ndc.z < -1 || ndc.z > 1 || Math.abs(ndc.x) >= 0.94 || Math.abs(ndc.y) >= 0.94) {
            allInsideScreen = false;
            break;
          }
        }
        if (allInsideScreen) {
          rawEvents.push({
            type: 'DETACHED_POV_LIMB',
            frame: f,
            t,
            beatId: beat.id,
            pair: `camera <-> ${pName}`,
            detail: `${pName} sleeve stump is 100% visible floating mid-screen (severed arm!) — anchor arm to Alex's shoulder & extend sleeve past frame edge!`,
            severity: 1.0,
          });
        }
      }
    }

    prevEnvKey = envKey;
    prevBeatId = beat.id;
    prevCamPos = camPos;
    prevBoxes = currBoxes;
  }

  // Finalize Check 7 (Anti-Static-VO Beats) & Check 8 (Caption Readability Hygiene)
  for (const [beatId, bm] of beatMotion.entries()) {
    const camTurnDeg = (bm.camTurnRad * 180) / Math.PI;
    if (bm.hasVoice && bm.dur >= 2.0 && !bm.beat.choiceUI && !bm.beat.titleCard) {
      if (bm.camMove < 0.025 && camTurnDeg < 1.2 && bm.propMove < 0.02 && bm.actorMove < 0.04) {
        rawEvents.push({
          type: 'STATIC_VO_BEAT',
          frame: Math.round((bm.beat.start ?? 0) * fps),
          t: bm.beat.start ?? 0,
          beatId,
          pair: beatId,
          detail: `Spoken beat (${bm.dur.toFixed(1)}s) is frozen! camMove=${bm.camMove.toFixed(3)}m, camTurn=${camTurnDeg.toFixed(1)}°, propMove=${bm.propMove.toFixed(3)} — animate camera/props/actors!`,
          severity: bm.dur,
        });
      }
    }
    for (const cue of bm.beat.captions || []) {
      const txt = String(cue.text || '');
      const clean = txt.replace(/\*/g, '').trim();
      const words = clean ? clean.split(/\s+/).length : 0;
      if (clean.length > 72 || words > 12) {
        rawEvents.push({
          type: 'CAPTION_OVERFLOW',
          frame: Math.round(((bm.beat.start ?? 0) + (cue.start ?? 0)) * fps),
          t: (bm.beat.start ?? 0) + (cue.start ?? 0),
          beatId,
          pair: beatId,
          detail: `Caption cue too long for 9:16 mobile frame (${words} words / ${clean.length} chars): "${clean.slice(0, 52)}..."`,
          severity: clean.length,
        });
      } else if (clean.length > 52 || txt.includes('—')) {
        warnings.push({
          type: 'CAPTION_HYGIENE',
          beatId,
          detail: `Consider tightening caption (${words}w/${clean.length}c or em-dash): "${clean}"`,
        });
      }
    }
  }

  // Merge consecutive frame events with the same (type, pair, beatId) into clean intervals
  const violations = [];
  const openMap = new Map();
  for (const ev of rawEvents) {
    const key = `${ev.type}|${ev.pair}|${ev.beatId}`;
    const cur = openMap.get(key);
    if (cur && ev.frame <= cur.endFrame + Math.max(2, step * 2)) {
      cur.endFrame = ev.frame;
      cur.endTime = ev.t;
      cur.frameCount++;
      if (ev.severity > cur.maxSeverity) {
        cur.maxSeverity = ev.severity;
        cur.worstFrame = ev.frame;
        cur.detail = ev.detail;
      }
    } else {
      const merged = {
        type: ev.type,
        pair: ev.pair,
        beatId: ev.beatId,
        startFrame: ev.frame,
        endFrame: ev.frame,
        startTime: +ev.t.toFixed(2),
        endTime: +ev.t.toFixed(2),
        frameCount: 1,
        worstFrame: ev.frame,
        maxSeverity: +ev.severity.toFixed(3),
        detail: ev.detail,
      };
      violations.push(merged);
      openMap.set(key, merged);
    }
  }

  // Restore frame 0 cleanly
  const b0 = beats[0];
  if (b0) stage.evaluateBeat(b0, 0, 0, 0);

  const colliderSummary = [];
  for (const [envKey, cols] of envCollidersMap.entries()) {
    for (const c of cols) {
      colliderSummary.push({
        env: envKey,
        name: c.name,
        kind: c.kind,
        auto: c.auto,
        cameraAllowedInside: c.cameraAllowedInside,
      });
    }
  }

  return {
    ok: violations.length === 0,
    episode: episode.id || 'unknown',
    framesAudited: audited,
    totalFrames: frames,
    fps,
    durationMs: Math.round(performance.now() - t0),
    colliderCount: colliderSummary.length,
    colliders: colliderSummary,
    violationCount: violations.length,
    violations,
    warnings,
  };
}
