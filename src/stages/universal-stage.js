import * as THREE from 'three';
import { clamp, clamp01, lerp } from '../utils/math.js';
import { EASE, ease, evalVectorKeys, buildPath, lerpAngle, lerpV } from '../core/timeline.js';
import { fbm1, impulse, seedFromString } from '../core/noise.js';
import { createSkyDome, SKY_PRESETS } from '../world/sky.js';
import { buildEnvironment, ENV_DEFAULT_SKY, ENV_LOCKED_SKY } from '../world/environments.js';
import { createWeather } from '../world/weather.js';
import { resolveMood } from '../world/moods.js';
import { TEX } from '../world/textures.js';
import { createToonCharacter, isTransientGesture } from '../characters/toon-character.js';
import {
  POV_INK,
  createIPhoneScreenTextures,
} from '../pov/pov-horror-kit.js';
import { createLigneClairePOVRig } from '../pov/pov-rig.js';
import { getAlexPovConfig } from '../characters/alex-profile.js';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { createSnellsWindowDome } from '../world/fx-kit.js';

/**
 * UNIVERSAL LIGNE CLAIRE + CONVEX FISHEYE POV STAGE
 *
 *  - Mandatory convex barrel fisheye (`fisheye: 1.38`, `fov: 124`)
 *  - Screen-space Ligne Claire India-ink outlines evaluated in output screen pixels
 *    (uniform Rotring pen weight from center to extreme fisheye periphery!)
 *  - Clean 2-step Franco-Belgian gouache shading (zero muddy polygon shadow-map streaks)
 *  - Dual-hand Ligne Claire POV exploration rig (`pov: 'flashlight'` or `'explore'`):
 *    left wrist with analog wristwatch + spread 5-finger comic hand, right hand gripping
 *    stepped comic flashlight casting a warm golden comic beam!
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

function normPovMode(m) {
  if (m === false || m == null || m === 'none' || m === 'off' || m === 'hide' || m === 'hidden') return 'hide_all';
  if (m === 'explore') return 'flashlight';
  return m;
}

function limbBetween(a, b, ra, rb, mat, inkGroup = null) {
  const va = new THREE.Vector3(...a);
  const vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va);
  const len = dir.length();
  const mesh = outlinedMesh(
    new THREE.CylinderGeometry(ra, rb, len, 16),
    mat,
    { outline: 0.01, outlineColor: POV_INK, inkGroup }
  );
  mesh.position.copy(va).add(vb).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), va.clone().sub(vb).normalize());
  return mesh;
}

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

    // Mandatory POV convex fisheye + crisp Ligne Claire ink outlines (v3 Anti-Burik optical curve):
    // Remap legacy extreme FOVs (115–132°) cleanly to ~98° so framing matches previous episodes
    // while cutting fisheye center magnification from 3.48x -> 1.81x (3.7x sharper center pixels!).
    const rawFish = episode.post?.fisheye ?? 1.44;
    this.fisheye = Math.max(0.35, rawFish);
    const rawFov = episode.fov ?? 98;
    this.baseFov = rawFov > 110 && this.fisheye >= 1.0
      ? Math.round(92 + (rawFov - 110) * 0.42)
      : rawFov;

    const inkCfg = episode.post?.ink;
    this.ink = inkCfg === false
      ? null
      : { width: 2.15, strength: 1, color: 0x16151d, ...(typeof inkCfg === 'object' ? inkCfg : {}) };

    this.defaultPov = episode.pov === false ? 'hide_all' : normPovMode(episode.defaultPov || 'none');

    // Pure Ligne Claire gouache shading: disable noisy PCF shadow-map streaks
    renderer.shadowMap.enabled = false;
    scene.background = new THREE.Color(0x000000);

    // ── Sky ───────────────────────────────────────────────
    this.sky = createSkyDome(180);
    scene.add(this.sky.mesh);

    // ── Lights ────────────────────────────────────────────
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8b95a5, 1.45);
    this.key = new THREE.DirectionalLight(0xfff8eb, 1.15);
    this.key.castShadow = false;
    this.rim = new THREE.DirectionalLight(0xbae6fd, 0.35);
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

    // ── Underwater Snell's window + rising bubbles (hidden unless beat.fx.underwater > 0) ──
    this.underwaterDome = createSnellsWindowDome({ radius: 8.5, bubbleCount: 28 });
    scene.add(this.underwaterDome.group);

    // ── Cast ─────────────────────────────────────────────
    this.actors = new Map();
    for (const def of episode.cast || []) {
      const ch = createToonCharacter(def);
      scene.add(ch.root);
      this.actors.set(def.id, { def, ch });
    }
    this._resolveActorTimeline();

    // ── POV rig (Canonical Alex MC Ligne Claire first-person hands, watch, phone & flashlight) ──
    this.pov = null;
    if (episode.pov !== false) {
      const pcfg = !episode.pov || episode.pov === true ? {} : episode.pov;
      const alexCfg = getAlexPovConfig(pcfg);
      const phoneTex = createIPhoneScreenTextures(pcfg.phone || {});
      this.pov = createLigneClairePOVRig(phoneTex, alexCfg);
      this.pov.attach(camera, scene);

      this.povBody = pcfg.body === true ? this._buildPovBody(alexCfg) : null;
      if (this.povBody) this.pov.rig.add(this.povBody);
    }
    scene.add(camera);

    // Suppress legacy inverted-hull meshes when screen-space Ligne Claire ink is active
    this._invertedHulls = [];
    scene.traverse((o) => {
      if (o.userData?.isInvertedHull) {
        this._invertedHulls.push(o);
        if (this.ink) o.visible = false;
      }
    });

    this._resolveCameraTimeline();
  }

  _resolveBeatContext(b) {
    const bw = b.world || {};
    const sceneKit = bw.sceneKit !== undefined ? bw.sceneKit : (bw.env ? null : (this.world.sceneKit || null));
    const env = bw.env || (sceneKit ? (sceneKit.id || 'custom_kit') : null) || this.world.env || 'studio';
    const mood = resolveMood(b.genre || this.ep.genre || 'storytime', this.ep.mood, b.mood);
    let sky = bw.sky || this.world.sky || (sceneKit?.defaults?.sky) || null;
    if (!sky) sky = ENV_LOCKED_SKY.has(env) ? ENV_DEFAULT_SKY[env] : (mood.sky || ENV_DEFAULT_SKY[env] || 'day_clear');
    const weather = bw.weather !== undefined ? bw.weather : (this.world.weather !== undefined ? this.world.weather : (sceneKit?.defaults?.weather ?? mood.weather));
    const envOptions = { ...(this.world.envOptions || {}), ...(bw.envOptions || {}) };
    if (sceneKit) envOptions.sceneKit = sceneKit;
    return {
      env,
      envKey: `${env}@${sky}`,
      envOptions,
      sky,
      skyOverrides: { ...(this.world.skyOverrides || {}), ...(bw.skyOverrides || {}) },
      mood,
      weather: weather || null,
      weatherIntensity: bw.weatherIntensity ?? this.world.weatherIntensity ?? 1,
      fog: bw.fog !== undefined ? bw.fog : (this.world.fog !== undefined ? this.world.fog : sceneKit?.defaults?.fog),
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

  _resolveActorTimeline() {
    this.actorTrack = new Map();
    for (const [id, { def }] of this.actors) {
      let st = {
        pos: toV3(def.pos || [0, 0]),
        heading: initialHeading(def),
        gesture: def.gesture || 'idle',
        emotion: def.emotion || 'neutral',
        pose: def.pose || 'stand',
        look: def.look === undefined || typeof def.look === 'object' && !Array.isArray(def.look) ? null : def.look,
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

  _evalActor(id, i, lt, { skipFacing = false } = {}) {
    const seg = this.actorTrack.get(id)[i];
    const { start, d, dur } = seg;
    const u = clamp01(lt / dur);
    let pos = start.pos.slice();
    let heading = start.heading;
    let walkAmt = 0;
    let phase = 0;
    const style = seg.style;
    if (seg.path) {
      const span = Math.max(1e-4, seg.u1 - seg.u0);
      const mu = clamp01((u - seg.u0) / span);
      const dist = seg.path.length * EASE.inOutSine(mu);
      const s = seg.path.at(dist);
      pos = s.pos;
      if (mu <= 0) heading = start.heading;
      else if (mu >= 1) heading = seg.endHeading;
      else {
        const turnFrac = Math.min(0.3, 0.35 / (dur * span));
        heading = lerpAngle(start.heading, s.heading, smoothRange(0, turnFrac, mu));
      }
      walkAmt = mu > 0 && mu < 1 ? Math.min(1, Math.sin(Math.PI * mu) * 2.2) : 0;
      phase = (dist / (STRIDE[style] || 0.6)) * Math.PI;
    }
    const arriveT = seg.path ? seg.u1 * dur : 0;
    if (!skipFacing && seg.finalFacing != null && lt >= arriveT) {
      const target = this._facingAngle(seg.finalFacing, pos, i, lt);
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
    const sc = (a.def.scale ?? 1) * ({ kid: 0.76, teen: 0.95, tall: 1.07, chubby: 0.98, elder: 0.95 }[a.def.look?.body] ?? 1);
    const h = pose === 'sit' ? 1.19 : pose === 'crouch' ? 0.98 : pose === 'lie' ? 0.3 : 1.50;
    return [p[0], (p[1] || 0) + h * sc, p[2]];
  }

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

  _camBase(i, lt) {
    const b = this.beats[i];
    const tr = this.camTrack[i];
    const dur = Math.max(0.05, b.end - b.start);
    const u = clamp01(lt / dur);
    const keys = tr.keys;
    const resolveAll = (field, fb) => keys.map((k) => ({ t: k.t, ease: k.ease, value: this._resolveTarget(k[field], i, lt, fb) }));
    const posKeys = resolveAll('pos', [0, 1.6, 2]);
    const lookKeys = resolveAll('look', [0, 1.4, -5]);
    // Guard against Catmull-Rom spline overshoot when mixing near-interior (<2m) and far-horizon (>6m) look targets!
    let lookDepthJump = false;
    if (tr.smooth === undefined && lookKeys.length >= 3) {
      for (let ki = 1; ki < lookKeys.length; ki++) {
        const a = lookKeys[ki - 1].value;
        const c = lookKeys[ki].value;
        const dist = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
        if (dist > 4.5) { lookDepthJump = true; break; }
      }
    }
    const smoothPath = tr.smooth !== false;
    const smoothLook = tr.smooth === true ? true : (smoothPath && !lookDepthJump);
    let pos = evalVectorKeys(posKeys, u, { smoothPath, defaultEase: tr.ease || 'inOutCubic' });
    let look = evalVectorKeys(lookKeys, u, { smoothPath: smoothLook, defaultEase: tr.ease || 'inOutCubic' });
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
    if (tr.blendIn && i > 0 && lt < tr.blendIn) {
      const prevB = this.beats[i - 1];
      const p = this._camBase(i - 1, prevB.end - prevB.start);
      const k = EASE.inOutCubic(lt / tr.blendIn);
      pos = lerpV(p.pos, pos, k);
      look = lerpV(p.look, look, k);
    }
    return { pos, look, fov, roll };
  }

  /* ───────────── LIGNE CLAIRE DUAL-HAND FLASHLIGHT + WATCH RIG ───────────── */

  _buildPovBody(pcfg) {
    const g = new THREE.Group();
    const jacketCol = pcfg.sleeveColor ?? 0x3b4054;
    const torso = outlinedMesh(new THREE.SphereGeometry(1, 24, 16), toonMat(jacketCol, { steps: 2 }), { outline: 0.01, outlineColor: POV_INK, inkGroup: 'pov_torso' });
    torso.position.set(0, -0.62, -0.32);
    torso.rotation.x = 1.2;
    torso.scale.set(0.32, 0.24, 0.14);
    g.add(torso);
    g.visible = false;
    return g;
  }

  _beatPovMode(b) {
    const m = b.pov !== undefined ? b.pov : b.armMode;
    return m === undefined ? this.defaultPov : normPovMode(m);
  }

  _applyPov(i, lt, globalTime, camVel = null, walkPhase = 0, walkAmp = 0, speakEnergy = 0) {
    if (!this.pov) return;
    const b = this.beats[i];
    const mode = this._beatPovMode(b);
    if (this.povBody) {
      this.povBody.visible = mode !== 'hide_all' && mode !== 'flashlight' && b.povBody !== false;
      this.povBody.position.y = Math.sin(globalTime * 1.7) * 0.004;
    }
    const dur = Math.max(0.05, b.end - b.start);
    const u = clamp01(lt / dur);
    const prevMode = i > 0 ? this._beatPovMode(this.beats[i - 1]) : mode;
    const blendT = b.povBlend ?? 0.38;
    const blend = prevMode !== mode && lt < blendT ? clamp01(lt / Math.max(1e-4, blendT)) : 1;
    const rawBeatFish = b.fisheye ?? this.fisheye;

    this.pov.update({
      mode,
      prevMode,
      blend,
      u,
      localTime: lt,
      time: globalTime,
      camera: this.camera,
      fov: this.camera.fov,
      fisheye: Math.max(0.35, rawBeatFish),
      zoom: b.zoom ?? this.ep.post?.zoom ?? 1,
      aspect: this.camera.aspect,
      groundY: 0,
      phoneAlert: Boolean(b.phoneAlert),
      phoneAlreadyUp: Boolean(b.phoneAlreadyUp),
      flicker: this._flickerGate ?? 1,
      flashlightIntensity: b.flashlightIntensity ?? 6.5,
      camVel,
      walkPhase,
      walkAmp,
      speakEnergy,
    });
  }

  /** Computes 0..1 speech energy for POV MC (Alex / narrator VO) from lipsync or captions. */
  _mcSpeakEnergy(beat, lt, frameIndex) {
    const lip = this.ep.lipsync?.alex || this.ep.lipsync?.mc || this.ep.lipsync?.narrator;
    if (Array.isArray(lip) && lip.length) {
      const v = lip[clamp(frameIndex, 0, lip.length - 1)] || 0;
      if (v > 0.05) return clamp01(v);
    }
    if (Array.isArray(beat.captions)) {
      for (const cue of beat.captions) {
        const who = cue.who ? String(cue.who).toLowerCase() : null;
        if (who && who !== 'alex' && who !== 'mc' && who !== 'narrator') continue;
        const cs = cue.start ?? 0;
        const ce = cue.end ?? (beat.end - beat.start);
        if (lt >= cs && lt < ce) {
          const m = speechMouth(cue.text || '', lt - cs, Math.max(0.05, (ce - cs) * 0.92), 17);
          return m > 0 ? clamp01(0.35 + (m / 3) * 0.65) : 0.18;
        }
      }
    }
    return 0;
  }

  /**
   * Pure deterministic story-prop animation engine (`beat.animate` + `beat.onUpdate`).
   * Resets base transforms first so out-of-order frames remain 100% bit-identical!
   */
  _applyPropAnimations(env, beat, lt, u, globalTime) {
    const props = env.props || {};
    for (const obj of Object.values(props)) {
      const bt = obj?.userData?._baseTransform;
      if (!bt) continue;
      obj.position.set(bt.x, bt.y, bt.z);
      obj.rotation.set(bt.rx, bt.ry, bt.rz);
      obj.scale.set(bt.sx, bt.sy, bt.sz);
      obj.visible = bt.visible;
    }
    if (Array.isArray(beat.animate)) {
      for (const spec of beat.animate) {
        const obj = props[spec.prop];
        if (!obj) continue;
        const bt = obj.userData._baseTransform || { x: obj.position.x, y: obj.position.y, z: obj.position.z, rx: obj.rotation.x, ry: obj.rotation.y, rz: obj.rotation.z, sx: obj.scale.x, sy: obj.scale.y, sz: obj.scale.z, visible: true };
        const s0 = spec.start ?? 0;
        const s1 = spec.end ?? 1;
        const rawT = s1 > s0 ? clamp01((u - s0) / (s1 - s0)) : (u >= s0 ? 1 : 0);
        const k = ease(spec.ease || 'inOutCubic', rawT);
        const from = spec.from || {};
        const to = spec.to || {};
        const val = (key, def) => {
          const a = from[key] !== undefined ? from[key] : def;
          const b = to[key] !== undefined ? to[key] : a;
          return lerp(a, b, k);
        };
        const dx = spec.relative ? bt.x : 0;
        const dy = spec.relative ? bt.y : 0;
        const dz = spec.relative ? bt.z : 0;
        if (Array.isArray(spec.keys) && spec.keys.length >= 2) {
          // Multi-keyframe deterministic piecewise trajectory (prevents lazy diagonal collision shortcuts!)
          const ks = spec.keys;
          let k0 = ks[0], k1 = ks[ks.length - 1];
          for (let ki = 0; ki < ks.length - 1; ki++) {
            const a = ks[ki], b = ks[ki + 1];
            if (rawT <= (b.t ?? 1) || ki === ks.length - 2) {
              k0 = a; k1 = b; break;
            }
          }
          const t0 = k0.t ?? 0;
          const t1 = k1.t ?? 1;
          const segRaw = t1 > t0 ? clamp01((rawT - t0) / (t1 - t0)) : 1;
          const segK = ease(k1.ease || spec.ease || 'inOutCubic', segRaw);
          const kv = (propKey, def) => {
            const a = k0[propKey] !== undefined ? k0[propKey] : def;
            const b = k1[propKey] !== undefined ? k1[propKey] : a;
            return lerp(a, b, segK);
          };
          const hasK = (propKey) => ks.some((kk) => kk[propKey] !== undefined);
          if (hasK('x')) obj.position.x = dx + kv('x', spec.relative ? 0 : bt.x);
          if (hasK('y')) obj.position.y = dy + kv('y', spec.relative ? 0 : bt.y);
          if (hasK('z')) obj.position.z = dz + kv('z', spec.relative ? 0 : bt.z);
          if (hasK('rx')) obj.rotation.x = kv('rx', bt.rx);
          if (hasK('ry')) {
            obj.rotation.y = kv('ry', bt.ry);
          } else if (spec.autoYaw && hasK('x') && hasK('z')) {
            const vx = (k1.x ?? k0.x ?? 0) - (k0.x ?? 0);
            const vz = (k1.z ?? k0.z ?? 0) - (k0.z ?? 0);
            if (vx * vx + vz * vz > 1e-4) {
              obj.rotation.y = Math.atan2(-vx, -vz);
            }
          }
          if (hasK('rz')) obj.rotation.z = kv('rz', bt.rz);
        } else {
          if (from.x !== undefined || to.x !== undefined) obj.position.x = dx + val('x', spec.relative ? 0 : bt.x);
          if (from.y !== undefined || to.y !== undefined) obj.position.y = dy + val('y', spec.relative ? 0 : bt.y);
          if (from.z !== undefined || to.z !== undefined) obj.position.z = dz + val('z', spec.relative ? 0 : bt.z);
          if (from.rx !== undefined || to.rx !== undefined) obj.rotation.x = val('rx', bt.rx);
          if (from.ry !== undefined || to.ry !== undefined) obj.rotation.y = val('ry', bt.ry);
          if (from.rz !== undefined || to.rz !== undefined) obj.rotation.z = val('rz', bt.rz);
        }
        if (from.scale !== undefined || to.scale !== undefined) {
          const sc = Math.max(0.0001, val('scale', bt.sx));
          obj.scale.set(sc, sc, sc);
        } else {
          if (from.scaleX !== undefined || to.scaleX !== undefined) obj.scale.x = Math.max(0.0001, val('scaleX', bt.sx));
          if (from.scaleY !== undefined || to.scaleY !== undefined) obj.scale.y = Math.max(0.0001, val('scaleY', bt.sy));
          if (from.scaleZ !== undefined || to.scaleZ !== undefined) obj.scale.z = Math.max(0.0001, val('scaleZ', bt.sz));
        }
        if (spec.visible !== undefined) obj.visible = Boolean(spec.visible);
        if (spec.showAfter != null) obj.visible = u >= spec.showAfter;
        if (spec.hideAfter != null && u >= spec.hideAfter) obj.visible = false;
        if (spec.wave) {
          const w = spec.wave;
          const amp = w.amp ?? 0.08;
          const freq = w.freq ?? 3.0;
          const axis = w.axis || 'y';
          const delta = Math.sin(globalTime * freq + (w.phase ?? 0)) * amp;
          if (axis === 'x') obj.position.x += delta;
          else if (axis === 'y') obj.position.y += delta;
          else if (axis === 'z') obj.position.z += delta;
          else if (axis === 'ry') obj.rotation.y += delta;
          else if (axis === 'rz') obj.rotation.z += delta;
        }
      }
    }
    if (typeof beat.onUpdate === 'function') {
      beat.onUpdate({ env, props, camera: this.camera, localTime: lt, u, globalTime });
    }
  }

  _currentEnv(i) {
    const ctx = this.beatCtx[i];
    return ctx ? this.envs.get(ctx.envKey) : null;
  }

  _mouthState(id, beat, lt, frameIndex, d) {
    let cueText = null;
    let cueLt = 0;
    let cueDur = 1;
    if (Array.isArray(beat.captions)) {
      for (const cue of beat.captions) {
        if (cue.who !== id) continue;
        const cs = cue.start ?? 0;
        const ce = cue.end ?? (beat.end - beat.start);
        if (lt >= cs && lt < ce) {
          cueText = cue.text || '';
          cueLt = lt - cs;
          cueDur = Math.max(0.05, (ce - cs) * 0.92);
          break;
        }
      }
    }
    const viseme = cueText ? speechViseme(cueText, cueLt, cueDur, seedFromString(id)) : 'ah';
    const lip = this.ep.lipsync?.[id];
    if (Array.isArray(lip)) {
      const v = lip[clamp(frameIndex, 0, lip.length - 1)] || 0;
      const mouth = v > 0.65 ? 3 : v > 0.35 ? 2 : v > 0.08 ? 1 : 0;
      return { mouth, viseme };
    }
    if (cueText != null) {
      return { mouth: speechMouth(cueText, cueLt, cueDur, seedFromString(id)), viseme };
    }
    if (d.speak) {
      const mouth = Math.round(Math.abs(Math.sin(lt * 11 + Math.sin(lt * 3.7) * 2)) * 2.4);
      const shapes = ['ah', 'ee', 'oo', 'fv'];
      return { mouth, viseme: shapes[Math.floor(lt * 7) % shapes.length] };
    }
    return { mouth: 0, viseme: 'ah' };
  }

  evaluateBeat(beat, localTime, globalTime, frameIndex = 0) {
    const i = Math.max(0, this.beats.indexOf(beat));
    const ctx = this.beatCtx[i];
    const mood = ctx.mood;
    const dur = Math.max(0.05, beat.end - bStart(beat));
    const u = clamp01(localTime / dur);
    const lt = localTime;

    function bStart(b) { return b.start || 0; }

    // Toggle inverted hulls only if a beat explicitly disables screen-space ink
    const useInk = Boolean(this.ink && beat.ink !== false);
    for (const h of this._invertedHulls) h.visible = !useInk;

    // ── Environment & sky ─────────────────────────────
    const env = this.envs.get(ctx.envKey);
    for (const e of this.envs.values()) e.group.visible = e === env;
    this.sky.apply(ctx.sky, ctx.skyOverrides);
    for (const a of env.animators) a(globalTime);
    this._applyPropAnimations(env, beat, lt, u, globalTime);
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
    if (sunDir.y < 0.45) { sunDir.y = 0.45; sunDir.normalize(); }
    const sc = env.shadow?.center || [0, 0, 0];
    this.key.position.set(sc[0] + sunDir.x * 25, sc[1] + sunDir.y * 25, sc[2] + sunDir.z * 25);
    this.key.target.position.set(sc[0], sc[1], sc[2]);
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

    // ── Speech energy (Alex / VO) & Camera ────────────
    const mcSpeak = this._mcSpeakEnergy(beat, lt, frameIndex);
    const tr = this.camTrack[i];
    const base = this._camBase(i, lt);
    // Pure deterministic camera angular velocity for first-person hand inertia lag
    const dtVel = 1 / this.fps;
    const prevBase = lt >= dtVel ? this._camBase(i, lt - dtVel) : base;
    const yawOf = (b0) => Math.atan2(b0.look[0] - b0.pos[0], b0.look[2] - b0.pos[2]);
    const pitchOf = (b0) => Math.atan2(b0.look[1] - b0.pos[1], Math.hypot(b0.look[0] - b0.pos[0], b0.look[2] - b0.pos[2]));
    const camVel = {
      yaw: wrapPi(yawOf(base) - yawOf(prevBase)) / dtVel,
      pitch: (pitchOf(base) - pitchOf(prevBase)) / dtVel,
    };

    // Anti-static kinetic life: if a non-freeze beat has a static camera, apply a gentle
    // living push-in & organic POV head-scan so VO NEVER plays over a frozen dead frame!
    const camMoved = Math.hypot(
      (tr.keys[tr.keys.length - 1]?.pos?.[0] ?? 0) - (tr.keys[0]?.pos?.[0] ?? 0),
      (tr.keys[tr.keys.length - 1]?.pos?.[2] ?? 0) - (tr.keys[0]?.pos?.[2] ?? 0)
    ) > 0.04;
    const isFreeze = Boolean(beat.choiceUI || (beat.blur ?? 0) > 0.35);
    const alivePush = !camMoved && !isFreeze ? Math.sin(u * Math.PI * 0.5) * 0.14 : 0;
    const fwdX = base.look[0] - base.pos[0];
    const fwdZ = base.look[2] - base.pos[2];
    const fwdLen = Math.max(1e-4, Math.hypot(fwdX, fwdZ));
    const pushX = (fwdX / fwdLen) * alivePush;
    const pushZ = (fwdZ / fwdLen) * alivePush;

    const hh = Math.max(isFreeze ? 0.05 : 0.28, tr.handheld ?? mood.camera.handheld ?? 0.28);
    const seed = 3.3;
    const hx = fbm1(globalTime * 0.55, seed) * 0.026 * hh;
    const hy = fbm1(globalTime * 0.5, seed + 1) * 0.020 * hh;
    const hz = fbm1(globalTime * 0.45, seed + 2) * 0.016 * hh;
    // Conversational head-nod & lean emphasis whenever Alex/VO speaks
    const spNodPitch = mcSpeak * Math.sin(globalTime * 6.8) * 0.014;
    const spLeanYaw = mcSpeak * Math.sin(globalTime * 3.1) * 0.012;
    let bobY = 0;
    let bobX = 0;
    let walkPhase = 0;
    let walkAmp = 0;
    if (tr.walk || beat.sprintBob) {
      const style = tr.walk === 'run' || beat.sprintBob ? 'run' : 'walk';
      const f = style === 'run' ? 2.6 : 1.8;
      walkPhase = globalTime * Math.PI * f;
      walkAmp = style === 'run' ? 1.5 : 1.0;
      bobY = Math.abs(Math.sin(walkPhase)) * (style === 'run' ? 0.055 : 0.024);
      bobX = Math.sin(walkPhase * 0.5) * (style === 'run' ? 0.026 : 0.013);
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
    let whip = 0;
    const trans = beat.transition;
    const transDur = beat.transitionDur ?? 0.35;
    if (trans === 'whip' && lt < transDur) whip = (1 - EASE.outCubic(lt / transDur)) * 0.9;

    this.camera.fov = base.fov ?? this.baseFov;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(base.pos[0] + pushX + hx + bobX + sx, base.pos[1] + hy + bobY + sy, base.pos[2] + pushZ + hz);
    this.camera.lookAt(base.look[0], base.look[1], base.look[2]);
    this.camera.rotateY(fbm1(globalTime * 0.4, seed + 4) * 0.012 * hh + spLeanYaw + whip);
    this.camera.rotateX(fbm1(globalTime * 0.42, seed + 5) * 0.010 * hh + spNodPitch);
    this.camera.rotateZ((base.roll || 0) * DEG + fbm1(globalTime * 0.3, seed + 6) * 0.008 * hh + sr);
    this.camera.updateMatrixWorld();
    const camPos = this.camera.position;

    // ── Actors (face, head look, eye-dart lead, viseme lip-sync, speech-driven expressive acting!) ──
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
      const blendDur = d.lookBlend ?? 0.45;
      const lk = st.look === st.lookPrev ? 1 : smoothRange(0, blendDur, lt);
      // Natural eye-dart lead: eyes snap toward the new target ~2.2x faster than the head turns!
      const eyeLeadK = st.look === st.lookPrev ? 1 : smoothRange(0, blendDur * 0.42, lt);
      const ms = this._mouthState(id, beat, lt, frameIndex, d);
      const isActorSpeaking = ms.mouth > 0;
      const actorSeed = seedFromString(id);
      // Expressive speech head nod & emphasis when talking; attentive subtle tilt when listening to VO/others
      const talkNod = isActorSpeaking ? Math.sin(globalTime * 7.4 + actorSeed) * 0.065 : (mcSpeak > 0.1 ? Math.sin(globalTime * 2.2 + actorSeed) * 0.032 : 0);
      const talkTurn = isActorSpeaking ? Math.cos(globalTime * 3.9 + actorSeed) * 0.055 : (mcSpeak > 0.1 ? Math.sin(globalTime * 1.6 + actorSeed) * 0.038 : 0);
      const yaw = clamp(lerp(prev.yaw, cur.yaw, lk) + talkTurn, -1.18, 1.18);
      const pitch = clamp(lerp(prev.pitch, cur.pitch, lk) + talkNod, -0.62, 0.62);
      const dartX = clamp(-(cur.yaw - yaw) * 1.4, -0.75, 0.75) * (1 - lk);
      const dartY = clamp((cur.pitch - pitch) * 1.2, -0.5, 0.5) * (1 - lk);
      const blink = a.ch.isBlinking(globalTime) || (st.emotionChanged && lt < 0.09) || (d.blinkAt != null && lt >= d.blinkAt && lt < d.blinkAt + 0.12);
      // Auto-upgrade stiff 'idle' gesture to animated 'talk' whenever this character is actively speaking!
      const effGesture = isActorSpeaking && st.gesture === 'idle' ? 'talk' : st.gesture;
      const effLean = (st.lean || 0) + (isActorSpeaking ? Math.sin(globalTime * 4.4 + actorSeed) * 0.045 : 0);
      a.ch.apply({
        t: globalTime,
        gesture: effGesture,
        gesturePrev: st.gesturePrev,
        gestureBlend: st.gestureBlend,
        walk: st.walk,
        pose: st.pose,
        emotion: st.emotion,
        mouth: ms.mouth,
        viseme: ms.viseme,
        blink,
        headYaw: yaw,
        headPitch: pitch,
        lookX: clamp(lerp(prev.eyeX, cur.eyeX, eyeLeadK) + dartX, -1, 1),
        lookY: clamp(lerp(prev.eyeY, cur.eyeY, eyeLeadK) + dartY, -1, 1),
        anim: st.anim,
        animU: st.animU,
        hold: st.hold,
        skinHex: st.skin,
        lean: effLean,
        handL: d.handL ?? null,
        handR: d.handR ?? null,
      });
      if (a.ch.root.userData.yOffset) a.ch.root.position.y += a.ch.root.userData.yOffset;
    }

    // ── Sky & weather follow camera ──────────────────
    this.sky.update(globalTime, camPos, dim * 0.7 - lightning * 0.6);
    for (const [type, w] of this.weathers) w.update(globalTime, camPos, type === ctx.weather ? ctx.weatherIntensity : 0);

    // ── FX: fades, flashes, eyelid blink, underwater submersion & seamless occlusion masks ──
    const fx = beat.fx || {};
    let uwAmt = 0;
    let waterRiseFrac = 0;
    if (typeof fx.underwater === 'number') {
      uwAmt = clamp01(fx.underwater);
    } else if (fx.underwater && typeof fx.underwater === 'object') {
      const uw = fx.underwater;
      uwAmt = clamp01(lerp(uw.from ?? 0, uw.to ?? 1, ease(uw.ease || 'inOutSine', u)));
      if (uw.riseFrom != null || uw.riseTo != null) {
        waterRiseFrac = clamp01(lerp(uw.riseFrom ?? 0, uw.riseTo ?? 1, ease(uw.ease || 'inOutSine', u)));
      }
    }
    if (typeof fx.waterRise === 'number') waterRiseFrac = clamp01(fx.waterRise);
    else if (fx.waterRise && typeof fx.waterRise === 'object') {
      waterRiseFrac = clamp01(lerp(fx.waterRise.from ?? 0, fx.waterRise.to ?? 1, ease(fx.waterRise.ease || 'inOutSine', u)));
    }

    // Underwater Snell's window dome + dense teal underwater fog override
    if (this.underwaterDome) {
      const showDome = fx.underwaterDome === false ? 0 : uwAmt;
      this.underwaterDome.update(globalTime, camPos, showDome);
    }
    if (uwAmt > 0.05) {
      const uwCol = new THREE.Color(fx.underwaterColor ?? 0x1a6872);
      if (!this.scene.fog) this.scene.fog = new THREE.Fog(uwCol, 2.5, 22);
      this.scene.fog.color.lerp(uwCol, uwAmt);
      this.scene.fog.near = lerp(this.scene.fog.near || 16, 1.8, uwAmt);
      this.scene.fog.far = lerp(this.scene.fog.far || 70, 17.5, uwAmt);
    }

    // ── POV rig (with speech-driven hand punctuation) ─
    this._applyPov(i, lt, globalTime, camVel, walkPhase, walkAmp, mcSpeak);

    let fade = 0;
    let fadeColor = fx.fadeColor ?? 0x000000;
    if (trans === 'fade' && lt < transDur) fade = Math.max(fade, 1 - EASE.inOutSine(lt / transDur));
    if (trans === 'flash' && lt < transDur) { fade = Math.max(fade, 1 - EASE.outCubic(lt / transDur)); fadeColor = 0xffffff; }
    // Seamless Non-Scene Occlusion Transitions ('submerge' / 'breach' / 'mask') hide env swaps organically!
    if ((trans === 'submerge' || trans === 'breach' || trans === 'mask') && lt < transDur) {
      const k = 1 - EASE.outCubic(lt / transDur);
      fade = Math.max(fade, k * (trans === 'breach' ? 0.65 : 0.88));
      fadeColor = trans === 'breach' ? 0xcff7f9 : (trans === 'submerge' ? 0x165e68 : (fx.maskColor ?? 0x12111a));
    }
    if (fx.fadeIn && lt < fx.fadeIn) fade = Math.max(fade, 1 - EASE.inOutSine(lt / fx.fadeIn));
    if (fx.fadeOut && lt > dur - fx.fadeOut) fade = Math.max(fade, EASE.inOutSine((lt - (dur - fx.fadeOut)) / fx.fadeOut));
    for (const f of fx.flash || []) {
      const dt = lt - f.at;
      if (dt >= 0 && dt < (f.dur ?? 0.25)) { fade = Math.max(fade, 1 - dt / (f.dur ?? 0.25)); fadeColor = f.color ?? 0xffffff; }
    }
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
    const rawBeatFish = beat.fisheye ?? this.fisheye;

    if (typeof beat.onAfterCamera === 'function') {
      this.camera.updateMatrixWorld(true);
      beat.onAfterCamera({ env, props: env.props || {}, camera: this.camera, localTime: lt, u, globalTime: globalTime });
    }

    return {
      usesGrade: true,
      fisheye: Math.max(0.35, rawBeatFish),
      zoom: beat.zoom ?? this.ep.post?.zoom ?? 1,
      blur: (beat.blur ?? 0) + whip * 0.6,
      dim,
      fade,
      fadeColor,
      grade: { ...(this.ep.post?.grade || {}), ...grade },
      ink: useInk
        ? {
            ...this.ink,
            ...(typeof beat.ink === 'object' ? beat.ink : {}),
            exclude: this._inkExclude || (this._inkExclude = [
              this.sky.mesh,
              this.underwaterDome.group,
              ...[...this.weathers.values()].map((w) => w.object),
            ]),
          }
        : null,
      vignette: 0,
      blinkAmount,
      underwaterTint: uwAmt,
      waterRiseFrac,
      locationStamp: beat.locationStamp !== undefined ? beat.locationStamp : (this.ep.locationStamp || null),
      recapChoice: beat.recapChoice !== undefined ? beat.recapChoice : (this.ep.recapChoice || null),
      choiceUI: beat.choiceUI ?? null,
      captionStyle: beat.captionStyle || this.ep.captionStyle || mood.caption.style,
      captionHighlight: mood.caption.highlight,
      hud: beat.hud !== undefined ? beat.hud : this.ep.hud || null,
    };
  }
}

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

/** Deterministic phonetic viseme ('ah' | 'ee' | 'oo' | 'fv') derived from spoken text & timestamp. */
export function speechViseme(text, t, dur, seed = 0) {
  const clean = String(text || '').replace(/[*]/g, '').trim();
  if (!clean || t < 0 || t >= dur) return 'ah';
  const words = clean.split(/\s+/).filter(Boolean);
  const weights = words.map((w) => w.replace(/[^A-Za-z0-9\u00C0-\u024F]/g, '').length + 2);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let k = 0; k < words.length; k++) {
    const w0 = (acc / total) * dur;
    acc += weights[k];
    const w1 = (acc / total) * dur;
    if (t < w1) {
      const letters = words[k].toLowerCase().replace(/[^a-z]/g, '');
      if (!letters) return 'ah';
      const wu = clamp01((t - w0) / Math.max(1e-3, w1 - w0));
      const ch = letters[Math.min(letters.length - 1, Math.floor(wu * letters.length))];
      if (ch === 'o' || ch === 'u' || ch === 'w' || ch === 'q') return 'oo';
      if (ch === 'e' || ch === 'i' || ch === 'y' || ch === 's' || ch === 'z') return 'ee';
      if (ch === 'f' || ch === 'v') return 'fv';
      return ((k + Math.round(seed)) % 5 === 0) ? 'ee' : 'ah';
    }
  }
  return 'ah';
}

export { SKY_PRESETS };
