import * as THREE from 'three';
import { clamp, createToonStage, ToonCaptionOverlayRenderer } from '../src/index.js';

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
    camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 220);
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
    ? createToonStage(episode.stageId || 'dont-smile-back-2d', ctx2D, { width: W, height: H, canvas: canvas2D }, null)
    : createToonStage(episode.stageId || 'buried-clay-pots', scene, renderer, camera);
  const overlay = new ToonCaptionOverlayRenderer(overlayCanvas);
  overlay.resize(W, H);

  // Optional deterministic Fisheye + Blur + Dimming WebGL post-pass (for 3D POV episodes)
  const usePostPass = !is2D && Boolean(episode.postProcess?.fisheye || episode.fisheye);
  let rt = null;
  let postScene = null;
  let postCamera = null;
  let postUniforms = null;
  if (usePostPass) {
    // Supersample render target slightly so warped cel outlines stay razor sharp
    const rtW = Math.round(W * 1.35);
    const rtH = Math.round(H * 1.35);
    rt = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
    });
    postScene = new THREE.Scene();
    postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    postUniforms = {
      tDiffuse: { value: rt.texture },
      uAspect: { value: W / H },
      uStrength: { value: Number(episode.postProcess?.fisheye ?? episode.fisheye ?? 0.34) },
      uZoom: { value: Number(episode.postProcess?.zoom ?? 0.84) },
      uBlur: { value: 0.0 },
      uDim: { value: 0.0 },
      uTexelSize: { value: new THREE.Vector2(1 / rtW, 1 / rtH) },
    };
    const postMat = new THREE.ShaderMaterial({
      uniforms: postUniforms,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        uniform sampler2D tDiffuse;
        uniform float uAspect;
        uniform float uStrength;
        uniform float uZoom;
        uniform float uBlur;
        uniform float uDim;
        uniform vec2 uTexelSize;
        varying vec2 vUv;

        vec2 fisheyeUv(vec2 uv) {
          vec2 p = uv * 2.0 - 1.0;
          vec2 pa = vec2(p.x * uAspect, p.y);
          float r2 = dot(pa, pa);
          float r2Max = uAspect * uAspect + 1.0;
          float f = 1.0 + uStrength * r2 + (uStrength * 0.22) * r2 * r2;
          float fMax = 1.0 + uStrength * r2Max + (uStrength * 0.22) * r2Max * r2Max;
          vec2 d = p * (f / fMax) * uZoom;
          return d * 0.5 + 0.5;
        }

        vec4 sampleSafe(vec2 uv) {
          if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
            return vec4(0.03, 0.04, 0.06, 1.0);
          }
          return texture2D(tDiffuse, uv);
        }

        void main() {
          vec2 baseUv = fisheyeUv(vUv);
          vec4 col = sampleSafe(baseUv);
          if (uBlur > 0.005) {
            vec4 acc = col * 0.16;
            float rad = uBlur * 11.0;
            vec2 stepUv = uTexelSize * rad;
            acc += sampleSafe(baseUv + vec2( 1.0,  0.0) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2(-1.0,  0.0) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2( 0.0,  1.0) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2( 0.0, -1.0) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2( 0.7,  0.7) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2(-0.7,  0.7) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2( 0.7, -0.7) * stepUv) * 0.105;
            acc += sampleSafe(baseUv + vec2(-0.7, -0.7) * stepUv) * 0.105;
            col = acc;
          }
          col.rgb *= (1.0 - clamp(uDim, 0.0, 0.96));
          gl_FragColor = col;
        }
      `,
    });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
    postScene.add(quad);
  }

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
    if (Array.isArray(beat.captions)) {
      for (const cue of beat.captions) {
        const cs = cue.start ?? 0;
        const ce = cue.end ?? beatDur;
        if (localTime >= cs && localTime < ce) {
          caption = cue.text;
          captionLocalTime = Math.max(0, localTime - cs);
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
      if (usePostPass) {
        postUniforms.uStrength.value = stageState.fisheye ?? beat.fisheye ?? episode.postProcess?.fisheye ?? 0.34;
        postUniforms.uZoom.value = stageState.zoom ?? beat.zoom ?? episode.postProcess?.zoom ?? 0.84;
        postUniforms.uBlur.value = stageState.blur ?? beat.blur ?? 0.0;
        postUniforms.uDim.value = stageState.dim ?? beat.dim ?? 0.0;
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        renderer.render(postScene, postCamera);
      } else {
        renderer.render(scene, camera);
      }
    }
    overlay.render({
      caption,
      captionLocalTime,
      vignette: stageState.vignette ?? beat.vignette ?? 0.08,
      yFrac: beat.captionY ?? 0.77,
      flashAlpha,
      flashColor: beat.flashColor || '#ffffff',
      ageBadge: beat.ageBadge || null,
      blinkAmount: stageState.blinkAmount ?? beat.blinkAmount ?? 0,
      choiceUI: stageState.choiceUI ?? beat.choiceUI ?? null,
    });
  };

  window.__frame(0);
  return true;
})();
