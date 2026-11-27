import * as THREE from 'three';

/**
 * CINEMATIC POST PIPELINE (deterministic, frame-seeded)
 *
 *   scene ─► MSAA supersampled HDR target ─► bright-pass ─► 2× separable blur (bloom)
 *         ─► composite: fisheye · chromatic aberration · bloom · exposure · white balance
 *            lift/gain split-tone · contrast · saturation · sRGB · sharpen · vignette
 *            film grain · VHS · letterbox · fade/flash · dim · freeze blur
 *
 * `legacy: true` reproduces the original POV3D fisheye-only look (no sRGB encode, no grade)
 * so older episodes (e.g. dont-smile-back) render the same as before.
 */

const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const brightFrag = /* glsl */ `
  uniform sampler2D tSrc;
  uniform float uThreshold;
  uniform vec2 uTexel;
  varying vec2 vUv;
  void main() {
    vec3 c = vec3(0.0);
    c += texture2D(tSrc, vUv + uTexel * vec2(-1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2( 1.0, -1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2(-1.0,  1.0)).rgb;
    c += texture2D(tSrc, vUv + uTexel * vec2( 1.0,  1.0)).rgb;
    c *= 0.25;
    float l = max(c.r, max(c.g, c.b));
    float knee = 0.18;
    float soft = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    float contrib = max(soft, l - uThreshold) / max(l, 1e-4);
    gl_FragColor = vec4(c * contrib, 1.0);
  }
`;

const blurFrag = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uDir;
  varying vec2 vUv;
  void main() {
    vec3 c = texture2D(tSrc, vUv).rgb * 0.227027;
    c += texture2D(tSrc, vUv + uDir * 1.3846).rgb * 0.3162162;
    c += texture2D(tSrc, vUv - uDir * 1.3846).rgb * 0.3162162;
    c += texture2D(tSrc, vUv + uDir * 3.2308).rgb * 0.0702703;
    c += texture2D(tSrc, vUv - uDir * 3.2308).rgb * 0.0702703;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const compFrag = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float uAspect;
  uniform float uStrength;
  uniform float uZoom;
  uniform float uBlur;
  uniform float uDim;
  uniform vec2 uTexel;
  uniform float uLegacy;
  uniform float uBloom;
  uniform float uExposure;
  uniform float uContrast;
  uniform float uSaturation;
  uniform float uTemperature;
  uniform float uTint;
  uniform vec3 uLift;
  uniform vec3 uGain;
  uniform float uVignette;
  uniform float uGrain;
  uniform float uCA;
  uniform float uVHS;
  uniform float uLetterbox;
  uniform float uSharpen;
  uniform float uFrame;
  uniform vec3 uFadeColor;
  uniform float uFade;
  uniform float uShake;
  uniform sampler2D tInkN;
  uniform sampler2D tInkD;
  uniform float uInk;
  uniform float uInkWidth;
  uniform vec3 uInkColor;
  uniform float uNear;
  uniform float uFar;
  varying vec2 vUv;

  float linDepth(float d) {
    float z = d * 2.0 - 1.0;
    return (2.0 * uNear * uFar) / (uFar + uNear - z * (uFar - uNear));
  }

  // Screen-space anime ink: uniform-width lines on silhouettes (depth jumps) and creases (normal jumps).
  float inkAt(vec2 uv) {
    float d0 = linDepth(texture2D(tInkD, uv).x);
    vec3 n0 = texture2D(tInkN, uv).xyz * 2.0 - 1.0;
    float e = 0.0;
    float facing = clamp(abs(n0.z), 0.15, 1.0);
    for (int k = 0; k < 8; k++) {
      float a = float(k) * 0.7853982;
      vec2 o = vec2(cos(a), sin(a)) * uTexel * uInkWidth;
      float d = linDepth(texture2D(tInkD, uv + o).x);
      vec3 n = texture2D(tInkN, uv + o).xyz * 2.0 - 1.0;
      // depth edge relative to distance; grazing surfaces (floors) get a looser threshold
      float rel = (d - d0) / max(min(d, d0), 1e-3);
      e = max(e, smoothstep(0.035 / facing, 0.07 / facing, rel));
      e = max(e, smoothstep(0.28, 0.5, 1.0 - dot(n, n0)) * step(d0, uFar * 0.9));
    }
    // fade ink with distance so far scenery stays clean
    return e * (1.0 - smoothstep(uFar * 0.25, uFar * 0.6, d0));
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec2 fisheyeUv(vec2 uv) {
    vec2 p = uv * 2.0 - 1.0;
    if (uStrength < 0.001) return (p * uZoom) * 0.5 + 0.5;
    vec2 pa = vec2(p.x * uAspect, p.y);
    float r2 = dot(pa, pa);
    float r2Max = uAspect * uAspect + 1.0;
    float f = 1.0 + uStrength * r2 + (uStrength * 0.22) * r2 * r2;
    float fMax = 1.0 + uStrength * r2Max + (uStrength * 0.22) * r2Max * r2Max;
    vec2 d = p * (f / fMax) * uZoom;
    return d * 0.5 + 0.5;
  }

  vec4 sampleSafe(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.03, 0.04, 0.06, 1.0);
    return texture2D(tScene, uv);
  }

  vec3 linearToSRGB(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  vec3 softClip(vec3 c) {
    // Gentle highlight shoulder: keeps toon colors exact below ~0.8, rolls off bloom/hot lights
    vec3 x = max(c - 0.8, 0.0);
    return min(c, 0.8) + x / (1.0 + x * 2.5);
  }

  void main() {
    vec2 uv = vUv;

    // VHS horizontal line jitter + tracking band
    if (uVHS > 0.001) {
      float row = floor(uv.y * 240.0);
      float j = (hash12(vec2(row, floor(uFrame * 0.5))) - 0.5) * 0.004 * uVHS;
      float band = smoothstep(0.0, 0.03, abs(fract(uv.y * 0.6 - uFrame * 0.004) - 0.5) - 0.44);
      uv.x += j + (1.0 - band) * 0.012 * uVHS * (hash12(vec2(uFrame, row)) - 0.5);
    }

    vec2 baseUv = fisheyeUv(uv);
    vec4 col;
    if (uCA > 0.0001) {
      vec2 dir = (baseUv - 0.5);
      float r = sampleSafe(baseUv + dir * uCA * 2.0).r;
      float g = sampleSafe(baseUv).g;
      float b = sampleSafe(baseUv - dir * uCA * 2.0).b;
      col = vec4(r, g, b, 1.0);
    } else {
      col = sampleSafe(baseUv);
    }

    if (uSharpen > 0.001 && uBlur < 0.005) {
      vec3 n = sampleSafe(baseUv + vec2(uTexel.x, 0.0)).rgb + sampleSafe(baseUv - vec2(uTexel.x, 0.0)).rgb
             + sampleSafe(baseUv + vec2(0.0, uTexel.y)).rgb + sampleSafe(baseUv - vec2(0.0, uTexel.y)).rgb;
      col.rgb += (col.rgb - n * 0.25) * uSharpen;
    }

    if (uBlur > 0.005) {
      vec4 acc = col * 0.16;
      float rad = uBlur * 11.0;
      vec2 stepUv = uTexel * rad;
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

    vec3 c = col.rgb;

    if (uInk > 0.001 && baseUv.x > 0.0 && baseUv.x < 1.0 && baseUv.y > 0.0 && baseUv.y < 1.0) {
      vec2 h = uTexel * 0.5;
      float e = 0.25 * (inkAt(baseUv + vec2(-h.x, -h.y)) + inkAt(baseUv + vec2(h.x, -h.y))
                      + inkAt(baseUv + vec2(-h.x, h.y)) + inkAt(baseUv + vec2(h.x, h.y)));
      c = mix(c, uInkColor, e * uInk);
    }

    if (uLegacy < 0.5) {
      // Bloom (linear space)
      if (uBloom > 0.001) c += texture2D(tBloom, baseUv).rgb * uBloom;
      c *= uExposure;
      // White balance: temperature (blue<->amber) + tint (green<->magenta)
      c *= vec3(1.0 + uTemperature * 0.35, 1.0 - uTint * 0.25, 1.0 - uTemperature * 0.35);
      c = softClip(c);
      // Display encode, then grade in perceptual space
      c = linearToSRGB(c);
      c = c * uGain + uLift * (1.0 - c);
      c = (c - 0.5) * uContrast + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSaturation);
      // VHS chroma bleed + scanlines
      if (uVHS > 0.001) {
        float sl = 0.5 + 0.5 * sin(vUv.y * 1280.0 * 1.5);
        c *= 1.0 - sl * 0.08 * uVHS;
        c = mix(c, vec3(l) * vec3(1.02, 1.0, 0.95), 0.15 * uVHS);
      }
      // Vignette
      vec2 vp = vUv - 0.5;
      vp.x *= uAspect * 1.35;
      float vig = smoothstep(0.85, 0.2, length(vp));
      c *= mix(1.0 - uVignette, 1.0, vig);
      // Film grain (animated, deterministic per frame)
      if (uGrain > 0.0001) {
        float n = hash12(vUv * vec2(1931.0, 2713.0) + uFrame * 17.13) - 0.5;
        c += n * uGrain * (1.0 - l * 0.5);
      }
    }

    c = mix(c, uFadeColor, clamp(uFade, 0.0, 1.0));
    c *= (1.0 - clamp(uDim, 0.0, 0.96));

    // Letterbox bars
    if (uLetterbox > 0.001) {
      float bar = uLetterbox * 0.5;
      if (vUv.y < bar || vUv.y > 1.0 - bar) c = vec3(0.0);
    }

    // Dither to avoid gradient banding (skipped in legacy mode to stay bit-identical to the original look)
    if (uLegacy < 0.5) c += (hash12(gl_FragCoord.xy + uFrame) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export const DEFAULT_GRADE = {
  exposure: 1.0, contrast: 1.0, saturation: 1.0, temperature: 0.0, tint: 0.0,
  lift: [0, 0, 0], gain: [1, 1, 1],
  vignette: 0.0, grain: 0.0, bloom: 0.0, bloomThreshold: 0.85, ca: 0.0, vhs: 0.0, letterbox: 0.0, sharpen: 0.0,
};

export class PostPipeline {
  constructor(renderer, W, H, { supersample = 1.35, legacy = false, msaa = 4 } = {}) {
    this.renderer = renderer;
    this.W = W;
    this.H = H;
    this.legacy = legacy;
    const gl = renderer.getContext();
    const canFloat = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    const type = !legacy && canFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const rtW = Math.round(W * supersample);
    const rtH = Math.round(H * supersample);
    const maxSamples = renderer.capabilities.maxSamples || 0;
    this.sceneRT = new THREE.WebGLRenderTarget(rtW, rtH, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      type,
      depthBuffer: true,
      samples: legacy ? 0 : Math.min(msaa, maxSamples),
    });
    const bw = Math.max(2, Math.round(W / 2));
    const bh = Math.max(2, Math.round(H / 2));
    const mk = () => new THREE.WebGLRenderTarget(bw, bh, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type, depthBuffer: false });
    this.bloomA = mk();
    this.bloomB = mk();
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.scene = new THREE.Scene();
    this.scene.add(this.quad);

    this.brightMat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: this.sceneRT.texture }, uThreshold: { value: 0.85 }, uTexel: { value: new THREE.Vector2(1 / rtW, 1 / rtH) } },
      vertexShader: quadVert, fragmentShader: brightFrag, depthTest: false, depthWrite: false,
    });
    this.blurMat = new THREE.ShaderMaterial({
      uniforms: { tSrc: { value: null }, uDir: { value: new THREE.Vector2() } },
      vertexShader: quadVert, fragmentShader: blurFrag, depthTest: false, depthWrite: false,
    });
    this.u = {
      tScene: { value: this.sceneRT.texture },
      tBloom: { value: this.bloomA.texture },
      uAspect: { value: W / H },
      uStrength: { value: 0 },
      uZoom: { value: 1 },
      uBlur: { value: 0 },
      uDim: { value: 0 },
      uTexel: { value: new THREE.Vector2(1 / rtW, 1 / rtH) },
      uLegacy: { value: legacy ? 1 : 0 },
      uBloom: { value: 0 },
      uExposure: { value: 1 },
      uContrast: { value: 1 },
      uSaturation: { value: 1 },
      uTemperature: { value: 0 },
      uTint: { value: 0 },
      uLift: { value: new THREE.Vector3() },
      uGain: { value: new THREE.Vector3(1, 1, 1) },
      uVignette: { value: 0 },
      uGrain: { value: 0 },
      uCA: { value: 0 },
      uVHS: { value: 0 },
      uLetterbox: { value: 0 },
      uSharpen: { value: 0 },
      uFrame: { value: 0 },
      uFadeColor: { value: new THREE.Color(0, 0, 0) },
      uFade: { value: 0 },
      uShake: { value: 0 },
      tInkN: { value: null },
      tInkD: { value: null },
      uInk: { value: 0 },
      uInkWidth: { value: 2.5 },
      uInkColor: { value: new THREE.Color(0x14161c) },
      uNear: { value: 0.05 },
      uFar: { value: 400 },
    };
    this.compMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: quadVert, fragmentShader: compFrag, depthTest: false, depthWrite: false });
    this.bw = bw;
    this.bh = bh;
    this.rtW = rtW;
    this.rtH = rtH;
    this.inkRT = null;
    void gl;
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Anime ink pass: renders view-space normals + depth of OPAQUE geometry only
   * (transparent glass, inverted-hull outlines, particles, lines, sky dome are skipped),
   * then the composite draws uniform-width lines from depth/normal discontinuities.
   */
  _renderInk(scene, camera, ink) {
    if (!this.inkRT) {
      const depthTexture = new THREE.DepthTexture(this.rtW, this.rtH);
      depthTexture.type = THREE.UnsignedIntType;
      this.inkRT = new THREE.WebGLRenderTarget(this.rtW, this.rtH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        depthTexture,
      });
      this.normalMat = new THREE.MeshNormalMaterial();
    }
    const swapped = [];
    const hidden = [];
    const exclude = new Set(ink.exclude || []);
    scene.traverseVisible((o) => {
      if (o === scene) return;
      if (exclude.has(o)) { hidden.push(o); return; }
      if (o.isPoints || o.isLine || o.isSprite) { hidden.push(o); return; }
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.side === THREE.BackSide || m.depthWrite === false || m.visible === false) { hidden.push(o); return; }
      swapped.push([o, o.material]);
    });
    for (const o of hidden) o.visible = false;
    for (const [o] of swapped) o.material = this.normalMat;
    const bg = scene.background;
    const fog = scene.fog;
    scene.background = null;
    scene.fog = null;
    this.renderer.setRenderTarget(this.inkRT);
    this.renderer.render(scene, camera);
    scene.background = bg;
    scene.fog = fog;
    for (const [o, m] of swapped) o.material = m;
    for (const o of hidden) o.visible = true;

    const u = this.u;
    u.tInkN.value = this.inkRT.texture;
    u.tInkD.value = this.inkRT.depthTexture;
    u.uInk.value = ink.strength ?? 1;
    u.uInkWidth.value = (ink.width ?? 2.2) * (this.rtW / this.W);
    u.uInkColor.value.set(ink.color ?? 0x14161c);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
  }

  /**
   * @param {THREE.Scene} scene
   * @param {THREE.Camera} camera
   * @param {object} p { fisheye, zoom, blur, dim, frame, fade, fadeColor, grade:{...} }
   */
  render(scene, camera, p = {}) {
    const g = { ...DEFAULT_GRADE, ...(p.grade || {}) };
    const u = this.u;
    u.uStrength.value = p.fisheye ?? 0;
    u.uZoom.value = p.zoom ?? 1;
    u.uBlur.value = p.blur ?? 0;
    u.uDim.value = p.dim ?? 0;
    u.uFrame.value = p.frame ?? 0;
    u.uFade.value = p.fade ?? 0;
    u.uFadeColor.value.set(p.fadeColor ?? 0x000000);
    if (!this.legacy) {
      u.uBloom.value = g.bloom;
      u.uExposure.value = g.exposure;
      u.uContrast.value = g.contrast;
      u.uSaturation.value = g.saturation;
      u.uTemperature.value = g.temperature;
      u.uTint.value = g.tint;
      u.uLift.value.set(...g.lift);
      u.uGain.value.set(...g.gain);
      u.uVignette.value = g.vignette;
      u.uGrain.value = g.grain;
      u.uCA.value = g.ca;
      u.uVHS.value = g.vhs;
      u.uLetterbox.value = g.letterbox;
      u.uSharpen.value = g.sharpen;
    }

    this.renderer.setRenderTarget(this.sceneRT);
    this.renderer.render(scene, camera);

    const ink = !this.legacy && p.ink && (p.ink.strength ?? 1) > 0.001 ? p.ink : null;
    u.uInk.value = 0;
    if (ink) this._renderInk(scene, camera, ink);

    if (!this.legacy && g.bloom > 0.001) {
      this.brightMat.uniforms.uThreshold.value = g.bloomThreshold;
      this._pass(this.brightMat, this.bloomA);
      for (let i = 0; i < 2; i++) {
        const r = 1 + i * 1.5;
        this.blurMat.uniforms.tSrc.value = this.bloomA.texture;
        this.blurMat.uniforms.uDir.value.set(r / this.bw, 0);
        this._pass(this.blurMat, this.bloomB);
        this.blurMat.uniforms.tSrc.value = this.bloomB.texture;
        this.blurMat.uniforms.uDir.value.set(0, r / this.bh);
        this._pass(this.blurMat, this.bloomA);
      }
    }
    this._pass(this.compMat, null);
  }
}
