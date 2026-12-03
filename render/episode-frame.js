import * as THREE from 'three';
import { clamp, createToonStage, ToonCaptionOverlayRenderer, PostPipeline, getAlexSpeaker, auditEpisodeTimeline } from '../src/index.js';

const q = new URLSearchParams(location.search);
const slug = q.get('episode') || 'buried-clay-pots';
const fps = Number(q.get('fps') || 24);
const W = Number(q.get('w') || 720);
const H = Number(q.get('h') || 1280);

const epMod = await import(`../episodes/${slug}/episode.js`);
const episode = epMod.default || epMod.episode;
const duration = Number(episode.duration || 50);
const frames = Number(q.get('frames') || Math.round(duration * fps));

window.__meta = {
  episode: slug,
  title: episode.title || slug,
  frames,
  fps,
  width: W,
  height: H,
  beats: (episode.beats || []).map((b) => ({
    id: b.id,
    label: b.label || b.id,
    start: b.start,
    end: b.end,
    midFrame: Math.min(frames - 1, Math.max(0, Math.round(((b.start + b.end) * 0.5) * fps))),
  })),
};

window.__ready = (async () => {
  Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });

  const viewport = document.querySelector('#viewport');
  const stageEl = document.querySelector('#stage');
  const overlayCanvas = document.querySelector('#overlay');
  viewport.style.width = `${W}px`;
  viewport.style.height = `${H}px`;

  const is2D = episode.renderer === '2d';
  let scene = null;
  let camera = null;
  let renderer = null;
  let canvas2D = null;
  let ctx2D = null;

  if (is2D) {
    canvas2D = document.createElement('canvas');
    canvas2D.width = W;
    canvas2D.height = H;
    canvas2D.style.width = '100%';
    canvas2D.style.height = '100%';
    canvas2D.style.display = 'block';
    stageEl.appendChild(canvas2D);
    ctx2D = canvas2D.getContext('2d');
  } else {
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(42, W / H, 0.08, 280);
    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(W, H, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    stageEl.appendChild(renderer.domElement);
  }

  const stage = is2D
    ? createToonStage(episode.stageId || 'dont-smile-back-2d', ctx2D, { width: W, height: H, canvas: canvas2D }, null, episode)
    : createToonStage(episode.stageId || 'universal', scene, renderer, camera, episode);
  const overlay = new ToonCaptionOverlayRenderer(overlayCanvas);
  overlay.resize(W, H);

  // Post pipeline:
  //  - universal stage => full cinematic grade (bloom, LUT-style grade, grain, VHS, letterbox, fades)
  //  - legacy POV episodes with `postProcess.fisheye` => original fisheye/blur/dim look (bit-compatible style)
  const graded = !is2D && Boolean(stage.usesGrade);
  const legacyPost = !is2D && !graded && Boolean(episode.postProcess?.fisheye || episode.fisheye);
  const post = graded || legacyPost
    ? new PostPipeline(renderer, W, H, { legacy: legacyPost, supersample: episode.post?.supersample ?? 2.05, inkSupersample: episode.post?.inkSupersample ?? 2.50 })
    : null;

  const beats = episode.beats || [];

  window.__frame = (f) => {
    if (!Number.isInteger(f) || f < 0 || f >= frames) {
      throw new RangeError(`Expected frame 0-${frames - 1}, got ${f}`);
    }
    const t = clamp(f / fps, 0, Math.max(0, duration - 1e-4));

    let idx = beats.findIndex((b) => t >= b.start && t < b.end);
    if (idx === -1) idx = Math.max(0, beats.length - 1);
    const beat = beats[idx];
    const beatDur = Math.max(0.05, (beat.end ?? duration) - (beat.start ?? 0));
    const localTime = clamp(t - (beat.start ?? 0), 0, beatDur);

    let caption = null;
    let captionLocalTime = 1.0;
    let captionDur = 1.0;
    let captionWho = null;
    let captionColor = null;
    if (Array.isArray(beat.captions)) {
      for (const cue of beat.captions) {
        const cs = cue.start ?? 0;
        const ce = cue.end ?? beatDur;
        if (localTime >= cs && localTime < ce) {
          caption = cue.text;
          captionLocalTime = Math.max(0, localTime - cs);
          captionDur = Math.max(0.05, ce - cs);
          captionWho = cue.who || null;
          captionColor = cue.color || null;
          break;
        }
      }
    }

    // Optional white-flash cut into Explainer Mode (exact reference 00:37 cue!)
    let flashAlpha = 0;
    if (beat.flashIn && localTime < beat.flashIn) {
      flashAlpha = 1 - localTime / beat.flashIn;
    }

    const stageState = stage.evaluateBeat(beat, localTime, t, f) || {};
    if (!is2D) {
      if (post) {
        post.render(scene, camera, {
          fisheye: stageState.fisheye ?? beat.fisheye ?? episode.postProcess?.fisheye ?? (legacyPost ? 0.34 : 0),
          zoom: stageState.zoom ?? beat.zoom ?? episode.postProcess?.zoom ?? (legacyPost ? 0.84 : 1),
          blur: stageState.blur ?? beat.blur ?? 0.0,
          dim: stageState.dim ?? beat.dim ?? 0.0,
          fade: stageState.fade ?? 0,
          fadeColor: stageState.fadeColor ?? 0x000000,
          grade: stageState.grade,
          ink: stageState.ink || null,
          frame: f,
        });
      } else {
        renderer.render(scene, camera);
      }
    }
    const baseSpeaker = captionWho
      ? ((episode.cast || []).find((c) => c.id === captionWho)
        || (String(captionWho).toLowerCase() === 'alex' ? getAlexSpeaker() : { id: captionWho, name: String(captionWho).toUpperCase() }))
      : null;
    const resolvedSpeaker = captionColor
      ? { ...(baseSpeaker || {}), captionColor }
      : baseSpeaker;

    overlay.render({
      caption,
      captionLocalTime,
      captionDur,
      vignette: stageState.vignette ?? beat.vignette ?? 0.08,
      yFrac: beat.captionY ?? episode.captionY ?? 0.77,
      flashAlpha,
      flashColor: beat.flashColor || '#ffffff',
      ageBadge: beat.ageBadge || null,
      blinkAmount: stageState.blinkAmount ?? beat.blinkAmount ?? 0,
      choiceUI: stageState.choiceUI ?? beat.choiceUI ?? null,
      captionStyle: stageState.captionStyle ?? beat.captionStyle ?? episode.captionStyle ?? 'clean',
      highlight: stageState.captionHighlight ?? '#fde047',
      speaker: resolvedSpeaker,
      titleCard: beat.titleCard || null,
      beatLocalTime: localTime,
      beatDuration: beatDur,
      hud: stageState.hud ?? beat.hud ?? null,
      globalTime: t,
      speedLines: stageState.speedLines ?? beat.speedLines ?? 0,
      underwaterTint: stageState.underwaterTint ?? 0,
      waterRiseFrac: stageState.waterRiseFrac ?? 0,
      locationStamp: stageState.locationStamp ?? beat.locationStamp ?? null,
      recapChoice: stageState.recapChoice ?? beat.recapChoice ?? null,
    });
  };

  window.__auditTimeline = (opts = {}) => {
    if (is2D) {
      return { ok: true, skipped: '2d-episode', framesAudited: 0, violationCount: 0, violations: [] };
    }
    return auditEpisodeTimeline({
      stage,
      scene,
      camera,
      episode,
      frames,
      fps,
      step: opts.step ?? 1,
      minPenetration: opts.minPenetration ?? 0.08,
      maxFrameJump: opts.maxFrameJump ?? 5.8,
      nearTeleportRadius: opts.nearTeleportRadius ?? 38.0,
    });
  };

  window.__frame(0);
  return true;
})();
