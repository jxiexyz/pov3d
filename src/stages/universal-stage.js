import * as THREE from 'three';
import { clamp, clamp01, lerp } from '../utils/math.js';
import { EASE, ease, evalVectorKeys, buildPath, lerpAngle, lerpV } from '../core/timeline.js';
import { fbm1, impulse, seedFromString } from '../core/noise.js';
import { createSkyDome, SKY_PRESETS } from '../world/sky.js';
import { buildEnvironment, ENV_DEFAULT_SKY, ENV_LOCKED_SKY } from '../world/environments.js';
import { createWeather } from '../world/weather.js';
import { resolveMood } from '../world/moods.js';
import { createToonCharacter, isTransientGesture } from '../characters/toon-character.js';
import { createIPhoneScreenTextures, createPOVHorrorRig, createSculptedHand3D } from '../pov/pov-horror-kit.js';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';

/**
 * UNIVERSAL DATA-DRIVEN STAGE — one stage for every genre / niche.
 *
 * Everything is declared in `episode.js` (see SKILL.md "Universal Episode Schema"):
 *   genre, world { env, sky, weather }, cast [...], beats [{ cam, actors, world, light, fx, pov, captions }]
 *
 * Determinism: every frame is a pure function of (episode, frameIndex). Beat-to-beat
 * continuity (actor positions, gestures, camera) is resolved ONCE at construction by
 * walking the beat list, so random seeking renders bit-identical frames.
 */

const DEG = Math.PI / 180;
const WALK_SPEED = { walk: 1.25, run: 3.4, sneak: 0.65, stumble: 0.9 };
const STRIDE = { walk: 0.62, run: 1.05, sneak: 0.38, stumble: 0.5 };
const smoothRange = (e0, e1, x) => EASE.smooth(clamp01((x - e0) / Math.max(1e-5, e1 - e0)));

function wrapPi(a) {
  let d = ((a + Math.PI) % (Math.PI * 2));
  if (d < 0) d += Math.PI * 2;
  return d - Math.PI;
}

const toV3 = (p, y = 0) => (p.length === 2 ? [p[0], y, p[1]] : p.slice());

/** 'none' | 'off' | 'hide' | false → 'hide_all'; anything else is passed through. */
function normPovMode(m) {
  if (m === false || m == null || m === 'none' || m === 'off' || m === 'hide' || m === 'hidden') return 'hide_all';
  return m;
}

/** Outlined tapered cylinder from point a (radius ra) to point b (radius rb). */
function limbBetween(a, b, ra, rb, mat) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const mesh = outlinedMesh(new THREE.CylinderGeometry(ra, rb, len, 14), mat, { outline: 0.01, outlineColor: 0x111318 });
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  // Cylinder axis is +Y with the top (radius ra) at +Y → point +Y from b toward a
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), va.clone().sub(vb).normalize());
  return mesh;
}

/**
 * Starting heading from a cast definition. `facing` may be degrees, a [x,z]/[x,y,z] target,
 * or a string ('camera' / actor id). Strings start facing +Z (toward a camera placed in front);
 * beats resolve them exactly via their own `facing`.
 */
function initialHeading(def) {
  const f = def.facing;
  if (typeof f === 'number') return f * DEG;
  const p = toV3(def.pos || [0, 0]);
  if (Array.isArray(f)) return Math.atan2(f[0] - p[0], (f.length === 3 ? f[2] : f[1]) - p[2]);
  if (typeof f === 'string') return 0;
  return 180 * DEG;
}

export class UniversalStage {
  constructor(scene, renderer, camera, episode = {}) {
    this.scene = scene;
    this.renderer = renderer;
    this.camera = camera;
    this.ep = episode;
    this.usesGrade = true;
    this.fps = 24;
    this.beats = episode.beats || [];
    this.world = episode.world || {};
    this.duration = Number(episode.duration || 30);
    // POV is the house style: the camera is the viewer's eyes, wide lens + strong convex (fisheye) bend
    // like the anime-POV reference. fisheye 1.4 magnifies the center ~3.4x, so the render FOV is widened
    // to 128° to keep the same subject size in the middle while the edges curve hard.
    this.baseFov = episode.fov ?? 128;
    this.fisheye = episode.post?.fisheye ?? 1.4;
    // Anime ink: uniform screen-space outlines (on top of the toon shading). post.ink: false to disable.
    const inkCfg = episode.post?.ink;
    this.ink = inkCfg === false ? null : { width: 2.2, strength: 1, color: 0x14161c, ...(typeof inkCfg === 'object' ? inkCfg : {}) };
    // First-person hands are OPT-IN per story: hidden unless the episode/beat asks for a mode
    // ('idle', 'phone_closeup', 'reach_hand', 'hold_strap', 'flashlight', 'sprint_run', 'front_stand').
    this.defaultPov = episode.pov === false ? 'hide_all' : normPovMode(episode.defaultPov || 'none');

    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.background = new THREE.Color(0x000000);

    // ── Sky ───────────────────────────────────────────────
    this.sky = createSkyDome(150);
    scene.add(this.sky.mesh);

    // ── Lights ────────────────────────────────────────────
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x666666, 1);
    this.key = new THREE.DirectionalLight(0xffffff, 1.5);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.02;
    this.key.shadow.radius = 3;
    this.rim = new THREE.DirectionalLight(0x99ccff, 0.5);
    scene.add(this.hemi, this.key, this.key.target, this.rim);

    // ── Per-beat context (env, sky, mood, weather) ────────
    this.envs = new Map();
    this.weathers = new Map();
    this.beatCtx = this.beats.map((b) => this._resolveBeatContext(b));
    for (const ctx of this.beatCtx) this._ensureEnv(ctx);
    for (const ctx of this.beatCtx) if (ctx.weather && !this.weathers.has(ctx.weather)) {
      const w = createWeather(ctx.weather, this.world.weatherOptions || {});
      this.weathers.set(ctx.weather, w);
      scene.add(w.object);
    }

    // ── Cast ─────────────────────────────────────────────
    this.actors = new Map();
    for (const def of episode.cast || []) {
      const ch = createToonCharacter(def);
      scene.add(ch.root);
      this.actors.set(def.id, { def, ch });
    }
    this._resolveActorTimeline();

    // ── POV rig (first-person hands + phone) ─────────────
    this.pov = null;
    if (episode.pov !== false) {
      const pcfg = !episode.pov || episode.pov === true ? {} : episode.pov;
      const phoneTex = createIPhoneScreenTextures(pcfg.phone || {});
      this.pov = createPOVHorrorRig(phoneTex, {
        suitColor: pcfg.sleeveColor ?? 0x2d3748,
        cuffColor: pcfg.cuffColor ?? 0xf1f5f9,
        tieColor: pcfg.tieColor ?? 0x991b1b,
        skinColor: pcfg.skinColor ?? 0xeec299,
      });
      this._buildFlashlight();
      camera.add(this.pov.rig);
      // Replace the legacy box chest with a rounded anime torso (jacket + shirt V + tie),
      // visible at the bottom of frame only while POV hands are on (like the reference shot).
      for (const m of Object.values(this.pov.body || {})) m.visible = false;
      this.povBody = pcfg.body === false ? null : this._buildPovBody(pcfg);
      if (this.povBody) this.pov.rig.add(this.povBody);
      // Long sleeves so both arms run continuously into the frame corners (no floating forearms)
      const sleeveMat = toonMat(pcfg.sleeveColor ?? 0x2d3748, { steps: 2 });
      this.pov.rightArmPivot.add(limbBetween([0.045, 0.11, -0.15], [0.12, -0.34, 0.12], 0.068, 0.085, sleeveMat));
      this.pov.phoneGroup.children.find((c) => c.isGroup)?.add(limbBetween([-0.316, -0.455, 0.028], [-0.46, -0.8, 0.3], 0.062, 0.08, sleeveMat));
    }
    scene.add(camera);

    this._resolveCameraTimeline();
  }

  /* ───────────────────────────── CONTEXT ───────────────────────────── */

  _resolveBeatContext(b) {
    const bw = b.world || {};
    const env = bw.env || this.world.env || 'studio';
    const mood = resolveMood(b.genre || this.ep.genre || 'storytime', this.ep.mood, b.mood);
    let sky = bw.sky || this.world.sky || null;
    if (!sky) sky = ENV_LOCKED_SKY.has(env) ? ENV_DEFAULT_SKY[env] : (mood.sky || ENV_DEFAULT_SKY[env] || 'day_clear');
    const weather = bw.weather !== undefined ? bw.weather : (this.world.weather !== undefined ? this.world.weather : mood.weather);
    return {
      env,
      envKey: `${env}@${sky}`,
      envOptions: { ...(this.world.envOptions || {}), ...(bw.envOptions || {}) },
      sky,
      skyOverrides: { ...(this.world.skyOverrides || {}), ...(bw.skyOverrides || {}) },
      mood,
      weather: weather || null,
      weatherIntensity: bw.weatherIntensity ?? this.world.weatherIntensity ?? 1,
      fog: bw.fog !== undefined ? bw.fog : this.world.fog,
    };
  }

  _ensureEnv(ctx) {
    if (this.envs.has(ctx.envKey)) return;
    this.sky.apply(ctx.sky, ctx.skyOverrides);
    const env = buildEnvironment(ctx.env, { horizon: this.sky.horizonColor(), sky: ctx.sky }, ctx.envOptions);
    env.group.visible = false;
    for (const p of env.practicals) if (p.light) p.base = p.light.intensity;
    this.scene.add(env.group);
    this.envs.set(ctx.envKey, env);
  }

  /* ───────────────────────────── ACTORS ───────────────────────────── */

  _resolveActorTimeline() {
    // For each actor: per-beat { start, end, path, u0, u1, ... } computed sequentially.
    this.actorTrack = new Map();
    for (const [id, { def }] of this.actors) {
      let st = {
        pos: toV3(def.pos || [0, 0]),
        heading: initialHeading(def),
        gesture: def.gesture || 'idle',
        emotion: def.emotion || 'neutral',
        pose: def.pose || 'stand',
        look: def.look === undefined ? null : def.look,
        visible: def.visible ?? true,
        hold: def.hold || null,
        skin: def.skin ?? null,
        lean: 0,
      };
      const track = [];
      for (let i = 0; i < this.beats.length; i++) {
        const b = this.beats[i];
        const dur = Math.max(0.05, b.end - b.start);
        const d = (b.actors && b.actors[id]) || {};
        const start = { ...st };
        if (d.pos) start.pos = toV3(d.pos, d.pos.length === 3 ? d.pos[1] : 0);
        if (d.heading != null) start.heading = d.heading * DEG;
        const seg = { start, d, dur, path: null, u0: 0, u1: 0, style: d.walk || 'walk' };
        let endPos = start.pos.slice();
        let endHeading = start.heading;
        if (d.path && d.path.length) {
          const pts = d.path.map((p) => toV3(p));
          if (Math.hypot(pts[0][0] - start.pos[0], pts[0][2] - start.pos[2]) > 0.01) pts.unshift(start.pos.slice());
          const path = buildPath(pts);
          seg.path = path;
          seg.u0 = clamp01(d.startAt ?? 0);
          const speed = d.speed ?? WALK_SPEED[seg.style] ?? 1.25;
          seg.u1 = d.arrive != null ? clamp(d.arrive, seg.u0 + 0.05, 1) : clamp(seg.u0 + (path.length / speed) * 1.25 / dur, seg.u0 + 0.05, 1);
          const endS = path.at(path.length);
          endPos = endS.pos;
          endHeading = endS.heading;
        }
        seg.endHeading = endHeading;
        seg.finalFacing = d.facing;
        const next = {
          ...start,
          pos: endPos,
          heading: endHeading,
          gesture: d.gesture ?? start.gesture,
          emotion: d.emotion ?? start.emotion,
          pose: d.pose ?? start.pose,
          look: d.look !== undefined ? d.look : start.look,
          visible: d.visible ?? start.visible,
          hold: d.hold !== undefined ? d.hold : start.hold,
          skin: d.skin !== undefined ? d.skin : start.skin,
          lean: d.lean ?? start.lean,
        };
        // Numeric final facing can be resolved statically for continuity
        if (typeof d.facing === 'number') next.heading = d.facing * DEG;
        else if (Array.isArray(d.facing)) next.heading = Math.atan2(d.facing[0] - endPos[0], (d.facing[2] ?? d.facing[1]) - endPos[2]);
        if (isTransientGesture(next.gesture)) next.gesture = 'idle';
        seg.end = next;
        track.push(seg);
        st = next;
      }
      this.actorTrack.set(id, track);
    }
  }

  /** Pure evaluation of an actor at beat i / local time lt (no scene access). */
  _evalActor(id, i, lt, { skipFacing = false } = {}) {
    const seg = this.actorTrack.get(id)[i];
    const { start, d, dur } = seg;
    const u = clamp01(lt / dur);
    let pos = start.pos.slice();
    let heading = start.heading;
    let walkAmt = 0;
    let phase = 0;
    let style = seg.style;
    if (seg.path) {
      const span = Math.max(1e-4, seg.u1 - seg.u0);
      const mu = clamp01((u - seg.u0) / span);
      const dist = seg.path.length * EASE.inOutSine(mu);
      const s = seg.path.at(dist);
      pos = s.pos;
      if (mu <= 0) heading = start.heading;
      else if (mu >= 1) heading = seg.endHeading;
      else {
        // Turn into the walking direction over ~0.35 s, then follow the path
        const turnFrac = Math.min(0.3, 0.35 / (dur * span));
        heading = lerpAngle(start.heading, s.heading, smoothRange(0, turnFrac, mu));
      }
      walkAmt = mu > 0 && mu < 1 ? Math.min(1, Math.sin(Math.PI * mu) * 2.2) : 0;
      phase = (dist / (STRIDE[style] || 0.6)) * Math.PI;
    }
    // Final facing turn after arrival (or at beat start when standing still)
    const arriveT = seg.path ? seg.u1 * dur : 0;
    if (!skipFacing && seg.finalFacing != null && lt >= arriveT) {
      const target = this._facingAngle(seg.finalFacing, pos, i, lt);
      // Teleported (pos given, no path) actors snap straight to their facing — no spin-in
      const snap = d.pos && !seg.path && d.turnTime == null;
      if (target != null) heading = snap ? target : lerpAngle(heading, target, smoothRange(arriveT, arriveT + (d.turnTime ?? 0.45), lt));
    }
    const gPrev = start.gesture;
    const gCur = d.gesture ?? start.gesture;
    const gestureBlend = gPrev === gCur ? 1 : smoothRange(0, d.blend ?? 0.35, lt);
    return {
      pos,
      heading,
      walk: { amount: walkAmt, phase, style },
      gesture: gCur,
      gesturePrev: gPrev,
      gestureBlend,
      emotion: d.emotion ?? start.emotion,
      emotionChanged: d.emotion != null && d.emotion !== start.emotion,
      pose: d.pose ?? start.pose,
      look: d.look !== undefined ? d.look : start.look,
      lookPrev: start.look,
      visible: d.visible ?? start.visible,
      hold: d.hold !== undefined ? d.hold : start.hold,
      skin: d.skin !== undefined ? d.skin : start.skin,
      lean: d.lean ?? start.lean,
      anim: d.anim || null,
      animU: d.anim ? clamp01((lt - (d.animAt ?? 0)) / Math.max(0.05, d.animDur ?? (dur - (d.animAt ?? 0)))) : 0,
      y: d.y ?? 0,
      u,
    };
  }

  _facingAngle(f, pos, i, lt) {
    if (typeof f === 'number') return f * DEG;
    if (Array.isArray(f)) return Math.atan2(f[0] - pos[0], (f.length === 3 ? f[2] : f[1]) - pos[2]);
    if (f === 'camera') {
      const c = this._camBase(i, lt);
      return Math.atan2(c.pos[0] - pos[0], c.pos[2] - pos[2]);
    }
    if (typeof f === 'string' && this.actors.has(f)) {
      const o = this._evalActorPosOnly(f, i, lt);
      return Math.atan2(o[0] - pos[0], o[2] - pos[2]);
    }
    return null;
  }

  _evalActorPosOnly(id, i, lt) {
    const seg = this.actorTrack.get(id)[i];
    if (!seg.path) return seg.start.pos;
    const u = clamp01(lt / seg.dur);
    const mu = clamp01((u - seg.u0) / Math.max(1e-4, seg.u1 - seg.u0));
    return seg.path.at(seg.path.length * EASE.inOutSine(mu)).pos;
  }

  _actorHead(id, i, lt) {
    const a = this.actors.get(id);
    if (!a) return [0, 1.5, 0];
    const p = this._evalActorPosOnly(id, i, lt);
    const seg = this.actorTrack.get(id)[i];
    const pose = seg.d.pose ?? seg.start.pose;
    const sc = (a.def.scale ?? 1) * ({ kid: 0.72, teen: 0.93, tall: 1.08, chubby: 0.98, elder: 0.95 }[a.def.look?.body] ?? 1);
    const h = pose === 'sit' ? 1.15 : pose === 'crouch' ? 0.95 : pose === 'lie' ? 0.3 : 1.62;
    return [p[0], (p[1] || 0) + h * sc, p[2]];
  }

  /* ───────────────────────────── CAMERA ───────────────────────────── */

  _resolveTarget(spec, i, lt, fallback) {
    if (spec == null) return fallback;
    if (Array.isArray(spec)) return spec.length === 2 ? [spec[0], 1.5, spec[1]] : spec;
    if (typeof spec === 'string') {
      const [kind, id, part] = spec.split(':');
      if (kind === 'actor' && this.actors.has(id)) {
        const h = this._actorHead(id, i, lt);
        if (part === 'chest') h[1] -= 0.35;
        if (part === 'feet') h[1] = 0.1;
        return h;
      }
      const envAnchor = this._currentEnv(i)?.anchors?.[spec];
      if (envAnchor) return envAnchor.slice();
      return fallback;
    }
    if (typeof spec === 'object' && spec.actor) {
      const h = this._actorHead(spec.actor, i, lt);
      const o = spec.offset || [0, 0, 0];
      if (spec.local) {
        const seg = this.actorTrack.get(spec.actor)[i];
        const hd = this._evalActor(spec.actor, i, lt, { skipFacing: true }).heading ?? seg.start.heading;
        const c = Math.cos(hd);
        const s = Math.sin(hd);
        return [h[0] + o[0] * c + o[2] * s, h[1] + o[1], h[2] - o[0] * s + o[2] * c];
      }
      return [h[0] + o[0], h[1] + o[1], h[2] + o[2]];
    }
    return fallback;
  }

  _normalizeCam(b) {
    const c = b.cam || b.povCam || null;
    if (!c) return { keys: [], hold: true };
    if (c.keys) return { ...c, keys: c.keys.map((k) => ({ ...k })) };
    const keys = [];
    const from = c.from || {};
    const to = c.to || {};
    const startPos = from.pos ?? c.startPos ?? c.pos;
    const endPos = to.pos ?? c.endPos ?? c.pos ?? startPos;
    const startLook = from.look ?? c.startLook ?? c.look;
    const endLook = to.look ?? c.endLook ?? c.look ?? startLook;
    const easing = c.ease || c.easing || 'inOutCubic';
    keys.push({ t: 0, pos: startPos, look: startLook, fov: from.fov ?? c.startFov ?? c.fov, roll: from.roll ?? c.roll });
    keys.push({ t: 1, pos: endPos, look: endLook, fov: to.fov ?? c.endFov ?? c.fov, roll: to.roll ?? c.roll, ease: easing });
    return { ...c, keys };
  }

  _resolveCameraTimeline() {
    this.camTrack = [];
    let prevEnd = {
      pos: this.envs.get(this.beatCtx[0]?.envKey)?.cam?.pos || [0, 1.6, 2],
      look: this.envs.get(this.beatCtx[0]?.envKey)?.cam?.look || [0, 1.4, -5],
      fov: this.baseFov,
      roll: 0,
    };
    for (let i = 0; i < this.beats.length; i++) {
      const b = this.beats[i];
      const n = this._normalizeCam(b);
      const ctx = this.beatCtx[i];
      const env = this.envs.get(ctx.envKey);
      const envChanged = i > 0 && this.beatCtx[i - 1].envKey !== ctx.envKey;
      const base = envChanged && !n.keys.length ? { pos: env.cam.pos, look: env.cam.look, fov: this.baseFov, roll: 0 } : prevEnd;
      const keys = n.keys.length ? n.keys : [{ t: 0 }];
      // Fill missing fields from the previous key / previous beat end
      let last = { ...base };
      if (envChanged && keys[0].pos == null) last = { pos: env.cam.pos, look: env.cam.look, fov: this.baseFov, roll: 0 };
      const filled = keys.map((k) => {
        const t = k.at != null ? clamp01(k.at / Math.max(0.05, b.end - b.start)) : (k.t ?? 0);
        const out = {
          t,
          pos: k.pos ?? last.pos,
          look: k.look ?? last.look,
          fov: k.fov ?? last.fov,
          roll: k.roll ?? last.roll ?? 0,
          ease: k.ease,
        };
        last = out;
        return out;
      });
      if (filled[0].t > 0) filled.unshift({ ...filled[0], t: 0 });
      this.camTrack.push({ ...n, keys: filled });
      // Resolve the static end (string targets resolved at beat end time)
      const endLt = b.end - b.start;
      const lastK = filled[filled.length - 1];
      prevEnd = {
        pos: this._resolveTarget(lastK.pos, i, endLt, [0, 1.6, 0]),
        look: this._resolveTarget(lastK.look, i, endLt, [0, 1.4, -5]),
        fov: lastK.fov,
        roll: lastK.roll,
      };
      if (n.follow) {
        const f = this._followCam(n.follow, i, endLt);
        prevEnd.pos = f.pos;
        prevEnd.look = f.look;
      }
    }
  }

  _followCam(f, i, lt) {
    const off = f.offset || [0.45, 0.15, -1.6];
    const pos = this._resolveTarget({ actor: f.actor, offset: off, local: true }, i, lt, [0, 1.6, 2]);
    const look = this._resolveTarget(f.look ?? { actor: f.actor, offset: f.lookOffset || [0, -0.05, 2.5], local: true }, i, lt, [0, 1.4, -5]);
    return { pos, look };
  }

  /** Camera rail position before handheld / shake. */
  _camBase(i, lt) {
    const b = this.beats[i];
    const tr = this.camTrack[i];
    const dur = Math.max(0.05, b.end - b.start);
    const u = clamp01(lt / dur);
    const keys = tr.keys;
    const resolveAll = (field, fb) => keys.map((k) => ({ t: k.t, ease: k.ease, value: this._resolveTarget(k[field], i, lt, fb) }));
    const smoothPath = tr.smooth !== false;
    let pos = evalVectorKeys(resolveAll('pos', [0, 1.6, 2]), u, { smoothPath, defaultEase: tr.ease || 'inOutCubic' });
    let look = evalVectorKeys(resolveAll('look', [0, 1.4, -5]), u, { smoothPath, defaultEase: tr.ease || 'inOutCubic' });
    const fov = evalVectorKeys(keys.map((k) => ({ t: k.t, ease: k.ease, value: [k.fov ?? 70] })), u, { smoothPath: false })[0];
    const roll = evalVectorKeys(keys.map((k) => ({ t: k.t, ease: k.ease, value: [k.roll ?? 0] })), u, { smoothPath: false })[0];
    if (tr.follow) {
      const f = this._followCam(tr.follow, i, lt);
      pos = f.pos;
      look = f.look;
    }
    if (tr.orbit) {
      const o = tr.orbit;
      const c = this._resolveTarget(o.center, i, lt, [0, 1.2, 0]);
      const a = lerp((o.from ?? 0) * DEG, (o.to ?? 90) * DEG, ease(o.ease || 'inOutSine', u));
      const r = o.radius ?? 3;
      pos = [c[0] + Math.sin(a) * r, (o.height ?? c[1] + 0.3), c[2] + Math.cos(a) * r];
      look = c;
    }
    // Optional blend from previous beat end (soft cut)
    if (tr.blendIn && i > 0 && lt < tr.blendIn) {
      const prevB = this.beats[i - 1];
      const p = this._camBase(i - 1, prevB.end - prevB.start);
      const k = EASE.inOutCubic(lt / tr.blendIn);
      pos = lerpV(p.pos, pos, k);
      look = lerpV(p.look, look, k);
    }
    return { pos, look, fov, roll };
  }

  /* ───────────────────────────── POV ───────────────────────────── */

  _buildPovBody(pcfg) {
    const g = new THREE.Group();
    const casual = pcfg.outfit === 'casual';
    const jacketCol = pcfg.sleeveColor ?? 0x2d3748;
    const shirtCol = pcfg.shirtColor ?? (casual ? jacketCol : 0xf1f5f9);
    const ink = { outline: 0.012, outlineColor: 0x111318 };
    // Torso tilted so its front faces up toward the eye (looking down at your own chest).
    const torso = new THREE.Group();
    torso.position.set(0, -0.57, -0.3);
    torso.rotation.x = 1.2;
    g.add(torso);
    const jacket = outlinedMesh(new THREE.SphereGeometry(1, 28, 18), toonMat(jacketCol, { steps: 2 }), ink);
    jacket.scale.set(0.34, 0.26, 0.16);
    torso.add(jacket);
    // Shirt V + tie on the jacket front; collar (wide end) sits nearest the viewer
    const front = new THREE.Group();
    front.position.set(0, 0.04, -0.168);
    front.rotation.y = Math.PI;
    front.scale.setScalar(1.4);
    torso.add(front);
    if (!casual) {
      const v = new THREE.Shape();
      v.moveTo(-0.075, 0.06); v.lineTo(0.075, 0.06); v.lineTo(0, -0.12); v.closePath();
      const shirt = outlinedMesh(new THREE.ExtrudeGeometry(v, { depth: 0.006, bevelEnabled: false }), toonMat(shirtCol, { steps: 2 }), { outline: 0.004, outlineColor: 0x111318 });
      front.add(shirt);
      const tShape = new THREE.Shape();
      tShape.moveTo(-0.014, 0.055); tShape.lineTo(0.014, 0.055); tShape.lineTo(0.022, -0.06); tShape.lineTo(0, -0.085); tShape.lineTo(-0.022, -0.06); tShape.closePath();
      const tie = outlinedMesh(new THREE.ExtrudeGeometry(tShape, { depth: 0.006, bevelEnabled: false }), toonMat(pcfg.tieColor ?? 0x991b1b, { steps: 2 }), { outline: 0.003, outlineColor: 0x111318 });
      tie.position.z = 0.007;
      front.add(tie);
    } else {
      const collar = outlinedMesh(new THREE.TorusGeometry(0.07, 0.014, 8, 20, Math.PI), toonMat(shirtCol, { steps: 2 }), { outline: 0.004, outlineColor: 0x111318 });
      collar.rotation.z = Math.PI;
      collar.position.y = 0.05;
      front.add(collar);
    }
    g.visible = false;
    return g;
  }

  _buildFlashlight() {
    const g = new THREE.Group();
    const body = outlinedMesh(new THREE.CylinderGeometry(0.028, 0.026, 0.24, 12), toonMat(0x27272a), { outline: 0.006, outlineColor: 0x111318 });
    body.rotation.x = Math.PI / 2;
    g.add(body);
    const head = outlinedMesh(new THREE.CylinderGeometry(0.042, 0.03, 0.06, 14), toonMat(0x3f3f46), { outline: 0.006, outlineColor: 0x111318 });
    head.rotation.x = Math.PI / 2;
    head.position.z = -0.15;
    g.add(head);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.036, 14), new THREE.MeshBasicMaterial({ color: 0xfffbe6, toneMapped: false }));
    lens.position.z = -0.181;
    lens.rotation.y = Math.PI;
    g.add(lens);
    const fist = createSculptedHand3D(toonMat(this.ep.pov?.skinColor ?? 0xeec299, { steps: 2 }), 'fist', 1.15);
    fist.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    fist.position.set(0.0, -0.01, 0.02);
    g.add(fist);
    const sleeve = outlinedMesh(new THREE.CylinderGeometry(0.05, 0.065, 0.42, 12), toonMat(this.ep.pov?.sleeveColor ?? 0x2d3748, { steps: 2 }), { outline: 0.009, outlineColor: 0x111318 });
    sleeve.rotation.x = Math.PI / 2 - 0.25;
    sleeve.position.set(0.03, -0.06, 0.25);
    g.add(sleeve);
    g.position.set(0.09, -0.21, -0.42);
    g.visible = false;
    this.camera.add(g);
    this.flashlight = g;
    const spot = new THREE.SpotLight(0xfff1cc, 9, 16, 0.38, 0.55, 1.2);
    spot.position.set(0.09, -0.18, -0.6);
    spot.target.position.set(0.05, -0.15, -6);
    spot.castShadow = false;
    this.camera.add(spot, spot.target);
    this.flashSpot = spot;
  }

  _beatPovMode(b) {
    const m = b.pov !== undefined ? b.pov : b.armMode;
    return m === undefined ? this.defaultPov : normPovMode(m);
  }

  _applyPov(i, lt, globalTime) {
    if (!this.pov) return;
    const b = this.beats[i];
    const mode = this._beatPovMode(b);
    if (this.povBody) {
      this.povBody.visible = mode !== 'hide_all' && b.povBody !== false;
      this.povBody.position.y = Math.sin(globalTime * 1.7) * 0.004;
    }
    const dur = Math.max(0.05, b.end - b.start);
    const u = clamp01(lt / dur);
    const flash = mode === 'flashlight';
    this.flashlight.visible = flash;
    this.flashSpot.intensity = flash ? (b.flashlightIntensity ?? 9) * (this._flickerGate ?? 1) : 0;
    if (flash) {
      const sway = fbm1(globalTime * 0.9, 41) * 0.02;
      this.flashlight.position.set(0.09 + sway, -0.21 + fbm1(globalTime * 1.1, 43) * 0.012, -0.42);
      this.flashlight.rotation.set(0.04 + fbm1(globalTime * 0.7, 45) * 0.03, -0.12 + sway, 0);
      this.pov.applyArmMode('hide_all', u, lt, globalTime, {});
      return;
    }
    const opts = { phoneAlert: Boolean(b.phoneAlert), phoneAlreadyUp: Boolean(b.phoneAlreadyUp), showStrap: b.showStrap ?? (mode === 'hold_strap') };
    const prev = i > 0 ? this._beatPovMode(this.beats[i - 1]) : mode;
    const blendT = b.povBlend ?? 0.35;
    if (prev !== mode && lt < blendT && prev !== 'hide_all' && mode !== 'hide_all' && prev !== 'flashlight') {
      this.pov.applyArmMode(prev, 1, dur, globalTime, opts);
      const snap = [this.pov.leftArmPivot, this.pov.rightArmPivot, this.pov.phoneGroup].map((o) => ({ p: o.position.clone(), r: o.rotation.clone() }));
      this.pov.applyArmMode(mode, u, lt, globalTime, opts);
      const k = EASE.inOutCubic(lt / blendT);
      [this.pov.leftArmPivot, this.pov.rightArmPivot, this.pov.phoneGroup].forEach((o, idx) => {
        o.position.lerpVectors(snap[idx].p, o.position, k);
        o.rotation.set(lerp(snap[idx].r.x, o.rotation.x, k), lerp(snap[idx].r.y, o.rotation.y, k), lerp(snap[idx].r.z, o.rotation.z, k));
      });
    } else {
      this.pov.applyArmMode(mode, u, lt, globalTime, opts);
    }
    // Anime-POV framing (reference shot): with the strong fisheye the periphery is squeezed,
    // so pull the phone hand inward/up and bring the strap arm toward center.
    const NUDGE = {
      hold_strap: { L: [0.07, 0.04, 0], R: [-0.06, -0.05, 0] },
      phone_closeup: { L: [0.0, 0.0, 0], R: [-0.06, -0.05, 0] },
      idle: { L: [0.07, 0.06, 0], R: [-0.05, 0.05, 0] },
      front_stand: { L: [0.07, 0.06, 0], R: [0, 0, 0] },
      sprint_run: { L: [0.05, 0.05, 0], R: [-0.05, 0.05, 0] },
      reach_hand: { L: [0, 0, 0], R: [-0.04, 0.03, 0] },
    }[mode];
    if (NUDGE && b.povNudge !== false) {
      this.pov.leftArmPivot.position.add(new THREE.Vector3(...NUDGE.L));
      this.pov.rightArmPivot.position.add(new THREE.Vector3(...NUDGE.R));
    }
    // Organic hand micro-motion so POV hands never look frozen
    const bob = fbm1(globalTime * 0.8, 77) * 0.008;
    this.pov.leftArmPivot.position.y += bob;
    this.pov.rightArmPivot.position.y += fbm1(globalTime * 0.8, 79) * 0.008;
  }

  _currentEnv(i) {
    const ctx = this.beatCtx[i];
    return ctx ? this.envs.get(ctx.envKey) : null;
  }

  /* ───────────────────────────── SPEECH ───────────────────────────── */

  _mouthLevel(id, beat, lt, frameIndex, d) {
    const lip = this.ep.lipsync?.[id];
    if (Array.isArray(lip)) {
      const v = lip[clamp(frameIndex, 0, lip.length - 1)] || 0;
      return v > 0.65 ? 3 : v > 0.35 ? 2 : v > 0.08 ? 1 : 0;
    }
    if (Array.isArray(beat.captions)) {
      for (const cue of beat.captions) {
        if (cue.who !== id) continue;
        const cs = cue.start ?? 0;
        const ce = cue.end ?? (beat.end - beat.start);
        if (lt < cs || lt >= ce) continue;
        return speechMouth(cue.text || '', lt - cs, (ce - cs) * 0.92, seedFromString(id));
      }
    }
    if (d.speak) return Math.round(Math.abs(Math.sin(lt * 11 + Math.sin(lt * 3.7) * 2)) * 2.4);
    return 0;
  }

  /* ───────────────────────────── FRAME ───────────────────────────── */

  evaluateBeat(beat, localTime, globalTime, frameIndex = 0) {
    const i = Math.max(0, this.beats.indexOf(beat));
    const ctx = this.beatCtx[i];
    const mood = ctx.mood;
    const dur = Math.max(0.05, beat.end - beat.start);
    const u = clamp01(localTime / dur);
    const lt = localTime;

    // ── Environment & sky ─────────────────────────────
    const env = this.envs.get(ctx.envKey);
    for (const e of this.envs.values()) e.group.visible = e === env;
    this.sky.apply(ctx.sky, ctx.skyOverrides);
    for (const a of env.animators) a(globalTime);
    for (const [k, door] of Object.entries(env.doors)) {
      const spec = beat.world?.doors?.[k];
      if (spec == null) continue;
      let v = spec;
      if (typeof spec === 'object') v = lerp(spec.from ?? 0, spec.to ?? 1, ease(spec.ease || 'inOutCubic', smoothRange(spec.start ?? 0, spec.end ?? 0.5, u)));
      if (door.set) door.set(clamp01(v));
      else door.rotation.y = -v * (Math.abs(v) <= 1 ? Math.PI / 2 : DEG);
    }

    // ── Lighting / flicker / lightning ───────────────
    const L = mood.lights;
    const lb = beat.light || {};
    let dim = lb.dim ?? beat.dim ?? 0;
    let practicalGate = 1;
    const inWindow = (arr) => (arr || []).some(([a, z]) => u >= a && u <= z);
    const flickers = lb.flicker || (beat.flickerAt != null ? [{ at: beat.flickerAt, dur: 0.24 }] : null);
    if (flickers) {
      for (const f of flickers) {
        const dt = lt - f.at;
        if (dt >= 0 && dt <= (f.dur ?? 0.24)) {
          const stutter = Math.sin(dt * 90) > -0.2 ? 1 : 0;
          practicalGate = 0.05 + (1 - stutter) * 0.5;
          dim = Math.max(dim, 0.82 * stutter);
        }
      }
    }
    if (inWindow(lb.blackout)) { practicalGate = 0.0; dim = Math.max(dim, lb.blackoutDim ?? 0.86); }
    if (lb.unstable) {
      const n = fbm1(globalTime * 7, 13);
      if (n > 0.55 - lb.unstable * 0.25) practicalGate = 0.15;
    }
    this._flickerGate = practicalGate > 0.5 ? 1 : 0.15;
    let lightning = 0;
    for (const at of lb.lightning || []) {
      const dt = lt - at;
      if (dt >= 0 && dt < 0.5) lightning = Math.max(lightning, (dt < 0.06 ? 1 : dt < 0.12 ? 0.2 : dt < 0.18 ? 0.8 : 0) * Math.exp(-dt * 3));
    }

    this.hemi.color.setHex(L.hemiSky);
    this.hemi.groundColor.setHex(L.hemiGround);
    this.hemi.intensity = L.hemi * (lb.ambient ?? 1) * (1 - dim * 0.6) + lightning * 2;
    const sunDir = this.sky.sunDirection();
    if (sunDir.y < 0.42) { sunDir.y = 0.42; sunDir.normalize(); }
    const sc = env.shadow?.center || [0, 0, 0];
    const ss = env.shadow?.size || 10;
    this.key.position.set(sc[0] + sunDir.x * 25, sc[1] + sunDir.y * 25, sc[2] + sunDir.z * 25);
    this.key.target.position.set(sc[0], sc[1], sc[2]);
    const sh = this.key.shadow.camera;
    if (sh.right !== ss) { sh.left = -ss; sh.right = ss; sh.top = ss; sh.bottom = -ss; sh.near = 1; sh.far = 70; sh.updateProjectionMatrix(); }
    this.key.color.setHex(lb.keyColor ?? L.keyColor);
    this.key.intensity = L.key * (lb.key ?? 1) * (1 - dim * 0.8) + lightning * 3;
    this.rim.color.setHex(L.rimColor);
    this.rim.intensity = L.rim * (1 - dim * 0.7);
    this.rim.position.set(-sunDir.x * 10 + sc[0], 6, -sunDir.z * 10 + sc[2]);
    for (const p of env.practicals) {
      let k = (L.practical ?? 1) * (lb.practical ?? 1) * practicalGate;
      if (p.flicker) k *= 1 - p.flicker * (0.5 + 0.5 * fbm1(globalTime * 9 + p.base * 3, 7));
      if (p.light) p.light.intensity = p.base * k;
      for (const m of p.emissiveMats) {
        if (!m.userData.baseColor) m.userData.baseColor = m.color.clone();
        m.color.copy(m.userData.baseColor).multiplyScalar(practicalGate > 0.5 ? 1 : 0.12);
      }
    }

    // Fog follows horizon
    const fogSpec = ctx.fog !== undefined ? ctx.fog : env.defaults?.fog;
    if (fogSpec) {
      const fc = mood.fog.color === 'horizon' || mood.fog.color == null ? this.sky.horizonColor() : new THREE.Color(mood.fog.color);
      fc.multiplyScalar(1 - dim * 0.7);
      const near = fogSpec[0] * (mood.fog.scale ?? 1);
      const far = fogSpec[1] * (mood.fog.scale ?? 1);
      if (!this.scene.fog) this.scene.fog = new THREE.Fog(fc, near, far);
      this.scene.fog.color.copy(fc);
      this.scene.fog.near = near;
      this.scene.fog.far = far;
    } else {
      this.scene.fog = null;
    }

    // ── Actors (positions & body) ─────────────────────
    const states = new Map();
    for (const [id, a] of this.actors) {
      const st = this._evalActor(id, i, lt);
      states.set(id, st);
      a.ch.root.visible = st.visible;
      a.ch.root.position.set(st.pos[0], (st.pos[1] || 0) + st.y, st.pos[2]);
      a.ch.root.rotation.set(0, st.heading, 0);
    }

    // ── Camera ────────────────────────────────────────
    const tr = this.camTrack[i];
    const base = this._camBase(i, lt);
    const hh = (tr.handheld ?? mood.camera.handheld ?? 0.3);
    const seed = 3.3;
    const hx = fbm1(globalTime * 0.55, seed) * 0.025 * hh;
    const hy = fbm1(globalTime * 0.5, seed + 1) * 0.018 * hh;
    const hz = fbm1(globalTime * 0.45, seed + 2) * 0.015 * hh;
    let bobY = 0;
    let bobX = 0;
    if (tr.walk || beat.sprintBob) {
      const style = tr.walk === 'run' || beat.sprintBob ? 'run' : 'walk';
      const f = style === 'run' ? 2.6 : 1.8;
      bobY = Math.abs(Math.sin(globalTime * Math.PI * f)) * (style === 'run' ? 0.06 : 0.028);
      bobX = Math.sin(globalTime * Math.PI * f * 0.5) * (style === 'run' ? 0.03 : 0.015);
    }
    let shakeAmt = 0;
    if (typeof tr.shake === 'number') shakeAmt = tr.shake;
    let sx = 0;
    let sy = 0;
    let sr = 0;
    if (Array.isArray(tr.shake)) {
      for (const s of tr.shake) {
        const dt = lt - (s.at ?? 0);
        const v = impulse(dt, { freq: s.freq ?? 28, decay: s.decay ?? 7 }) * (s.amp ?? 0.5);
        sx += v * 0.06;
        sy += impulse(dt + 0.013, { freq: (s.freq ?? 28) * 1.13, decay: s.decay ?? 7 }) * (s.amp ?? 0.5) * 0.05;
        sr += v * 0.04;
      }
    }
    if (shakeAmt > 0) {
      sx += fbm1(globalTime * 9, 91) * 0.04 * shakeAmt;
      sy += fbm1(globalTime * 9.5, 92) * 0.035 * shakeAmt;
      sr += fbm1(globalTime * 8, 93) * 0.03 * shakeAmt;
    }
    // Whip transition: fast yaw swing into the beat
    let whip = 0;
    const trans = beat.transition;
    const transDur = beat.transitionDur ?? 0.35;
    if (trans === 'whip' && lt < transDur) whip = (1 - EASE.outCubic(lt / transDur)) * 0.9;

    this.camera.fov = base.fov ?? this.baseFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(base.pos[0] + hx + bobX + sx, base.pos[1] + hy + bobY + sy, base.pos[2] + hz);
    this.camera.lookAt(base.look[0], base.look[1], base.look[2]);
    this.camera.rotateY(fbm1(globalTime * 0.4, seed + 4) * 0.012 * hh + whip);
    this.camera.rotateX(fbm1(globalTime * 0.42, seed + 5) * 0.01 * hh);
    this.camera.rotateZ((base.roll || 0) * DEG + fbm1(globalTime * 0.3, seed + 6) * 0.008 * hh + sr);
    this.camera.updateMatrixWorld();
    const camPos = this.camera.position;

    // ── Actors (face, head look, lip-sync) ───────────
    for (const [id, a] of this.actors) {
      const st = states.get(id);
      if (!st.visible) continue;
      const d = (beat.actors && beat.actors[id]) || {};
      const headPos = this._actorHead(id, i, lt);
      const angles = (target) => {
        let tp = null;
        if (target === 'camera') tp = [camPos.x, camPos.y, camPos.z];
        else if (typeof target === 'string' && this.actors.has(target)) tp = this._actorHead(target, i, lt);
        else if (Array.isArray(target)) tp = target.length === 2 ? [target[0], 1.5, target[1]] : target;
        else if (typeof target === 'string') tp = env.anchors?.[target] || null;
        if (!tp) return { yaw: 0, pitch: 0, eyeX: 0, eyeY: 0 };
        const vx = tp[0] - headPos[0];
        const vy = tp[1] - headPos[1];
        const vz = tp[2] - headPos[2];
        const rawYaw = wrapPi(Math.atan2(vx, vz) - st.heading);
        const yaw = clamp(rawYaw, -1.15, 1.15);
        const pitch = clamp(Math.atan2(-vy, Math.hypot(vx, vz)), -0.6, 0.6);
        return { yaw, pitch, eyeX: clamp(-(rawYaw - yaw) * 1.5, -1, 1), eyeY: clamp(pitch * 0.6, -1, 1) };
      };
      const cur = angles(st.look);
      const prev = angles(st.lookPrev);
      const lk = st.look === st.lookPrev ? 1 : smoothRange(0, d.lookBlend ?? 0.45, lt);
      const yaw = lerp(prev.yaw, cur.yaw, lk);
      const pitch = lerp(prev.pitch, cur.pitch, lk);
      const blink = a.ch.isBlinking(globalTime) || (st.emotionChanged && lt < 0.09) || (d.blinkAt != null && lt >= d.blinkAt && lt < d.blinkAt + 0.12);
      a.ch.apply({
        t: globalTime,
        gesture: st.gesture,
        gesturePrev: st.gesturePrev,
        gestureBlend: st.gestureBlend,
        walk: st.walk,
        pose: st.pose,
        emotion: st.emotion,
        mouth: this._mouthLevel(id, beat, lt, frameIndex, d),
        blink,
        headYaw: yaw,
        headPitch: pitch,
        lookX: lerp(prev.eyeX, cur.eyeX, lk),
        lookY: lerp(prev.eyeY, cur.eyeY, lk),
        anim: st.anim,
        animU: st.animU,
        hold: st.hold,
        skinHex: st.skin,
        lean: st.lean,
      });
      if (a.ch.root.userData.yOffset) a.ch.root.position.y += a.ch.root.userData.yOffset;
    }

    // ── Sky & weather follow camera ──────────────────
    this.sky.update(globalTime, camPos, dim * 0.7 - lightning * 0.6);
    for (const [type, w] of this.weathers) w.update(globalTime, camPos, type === ctx.weather ? ctx.weatherIntensity : 0);

    // ── POV rig ──────────────────────────────────────
    this._applyPov(i, lt, globalTime);

    // ── FX: fades, flashes, eyelid blink ─────────────
    const fx = beat.fx || {};
    let fade = 0;
    let fadeColor = fx.fadeColor ?? 0x000000;
    if (trans === 'fade' && lt < transDur) fade = Math.max(fade, 1 - EASE.inOutSine(lt / transDur));
    if (trans === 'flash' && lt < transDur) { fade = Math.max(fade, 1 - EASE.outCubic(lt / transDur)); fadeColor = 0xffffff; }
    if (fx.fadeIn && lt < fx.fadeIn) fade = Math.max(fade, 1 - EASE.inOutSine(lt / fx.fadeIn));
    if (fx.fadeOut && lt > dur - fx.fadeOut) fade = Math.max(fade, EASE.inOutSine((lt - (dur - fx.fadeOut)) / fx.fadeOut));
    for (const f of fx.flash || []) {
      const dt = lt - f.at;
      if (dt >= 0 && dt < (f.dur ?? 0.25)) { fade = Math.max(fade, 1 - dt / (f.dur ?? 0.25)); fadeColor = f.color ?? 0xffffff; }
    }
    if (lightning > 0.5 && !fx.flash) { /* lightning lights the scene, no full-frame flash */ }
    let blinkAmount = 0;
    const blinkAt = fx.blinkAt ?? beat.blinkAt;
    if (blinkAt != null) {
      const dt = lt - blinkAt;
      if (dt >= 0 && dt <= 0.3) blinkAmount = Math.min(1, Math.sin((dt / 0.3) * Math.PI) * 1.45);
    }
    if (fx.eyesClosed) blinkAmount = Math.max(blinkAmount, typeof fx.eyesClosed === 'number' ? fx.eyesClosed : 1);
    if (fx.wakeUp) {
      const w = fx.wakeUp;
      const k = clamp01(lt / (w.dur ?? 2.4));
      blinkAmount = Math.max(blinkAmount, 1 - EASE.outCubic(k) + Math.max(0, Math.sin(k * Math.PI * 3)) * 0.35 * (1 - k));
    }

    const grade = { ...mood.grade, ...(beat.grade || {}) };
    if (trans === 'whip' && lt < transDur) grade.ca = (grade.ca || 0) + whip * 0.01;
    return {
      usesGrade: true,
      fisheye: beat.fisheye ?? this.fisheye,
      zoom: beat.zoom ?? this.ep.post?.zoom ?? 1,
      blur: (beat.blur ?? 0) + whip * 0.6,
      dim,
      fade,
      fadeColor,
      grade: { ...(this.ep.post?.grade || {}), ...grade },
      ink: this.ink && beat.ink !== false
        ? { ...this.ink, ...(typeof beat.ink === 'object' ? beat.ink : {}), exclude: this._inkExclude || (this._inkExclude = [this.sky.mesh, ...[...this.weathers.values()].map((w) => w.object)]) }
        : null,
      vignette: 0,
      blinkAmount,
      choiceUI: beat.choiceUI ?? null,
      captionStyle: beat.captionStyle || this.ep.captionStyle || mood.caption.style,
      captionHighlight: mood.caption.highlight,
      hud: beat.hud !== undefined ? beat.hud : this.ep.hud || null,
    };
  }
}

/** Text-aware procedural lip flaps: syllable-ish opening per word, closed between words. */
export function speechMouth(text, t, dur, seed = 0) {
  const words = text.replace(/[*]/g, '').split(/\s+/).filter(Boolean);
  if (!words.length || t >= dur) return 0;
  const weights = words.map((w) => w.replace(/[^A-Za-z0-9\u00C0-\u024F]/g, '').length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let k = 0; k < words.length; k++) {
    const w0 = (acc / total) * dur;
    acc += weights[k];
    const w1 = (acc / total) * dur;
    if (t < w1) {
      const wu = (t - w0) / Math.max(1e-3, w1 - w0);
      if (wu > 0.86) return 0;
      const syl = Math.max(1, Math.round((weights[k] - 2) / 2.6));
      const v = Math.abs(Math.sin(Math.PI * (wu / 0.86) * syl)) * (0.75 + 0.25 * Math.sin(seed + k * 1.7));
      return v > 0.72 ? 3 : v > 0.42 ? 2 : v > 0.12 ? 1 : 0;
    }
  }
  return 0;
}

export { SKY_PRESETS };
