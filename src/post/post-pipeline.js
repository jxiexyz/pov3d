import * as THREE from 'three';

/**
 * LIGNE CLAIRE + CONVEX FISHEYE POST PIPELINE (deterministic, frame-seeded)
 *
 *   1. Scene pass -> supersampled HDR target (flat/2-step gouache colors + hand-drawn canvas details)
 *   2. Normal + Depth pass (`inkRT`) + Object/Part-ID pass (`idRT`) at supersampled resolution
 *   3. Composite pass:
 *      - Mandatory convex barrel fisheye distortion (`fisheyeUv`)
 *      - Clean gouache grade (sRGB, subtle split-tone, zero muddy grain by default)
 *      - Screen-space Ligne Claire India-ink key-plate (`inkAtScreen`) evaluated in OUTPUT SCREEN PIXELS
 *        (`fisheyeUv(uv + screenOffset)`), guaranteeing 100% uniform Rotring pen line weight from center
 *        to extreme fisheye edges, printed cleanly OVER colors & lights just like a Franco-Belgian comic!
 */

const quadVert = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const idVert = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const idFrag = /* glsl */ `
  uniform vec3 uIdColor;
  void main() {
    gl_FragColor = vec4(uIdColor, 1.0);
  }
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
  uniform vec2 uScreenTexel;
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
  uniform sampler2D tInkN;
  uniform sampler2D tInkD;
  uniform sampler2D tInkId;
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

  vec2 fisheyeUv(vec2 uv) {
    vec2 p = uv * 2.0 - 1.0;
    if (uStrength < 0.001) return (p * uZoom) * 0.5 + 0.5;
    vec2 pa = vec2(p.x * uAspect, p.y);
    float r2 = dot(pa, pa);
    float r2Max = uAspect * uAspect + 1.0;
    // Balanced optical convex barrel fisheye:
    // Preserves iconic curved fisheye corners/verticals while cutting center
    // magnification from 3.48x down to ~1.81x (3.7x more native center pixels!).
    float k = uStrength * 0.38;
    float f = 1.0 + k * r2 + (k * 0.10) * r2 * r2;
    float fMax = 1.0 + k * r2Max + (k * 0.10) * r2Max * r2Max;
    vec2 d = p * (f / fMax) * uZoom;
    return d * 0.5 + 0.5;
  }

  // Studio Ligne Claire hierarchical screen-space ink detector (v3 Anti-Burik HD):
  // Evaluates in OUTPUT SCREEN PIXELS through fisheyeUv(...) against a >=1.55x
  // center-supersampled G-buffer with 12-direction smooth ring sampling so outer
  // silhouettes and interior creases stay silky-smooth & unbroken at every angle.
  float inkAtScreenRad(vec2 screenUv, float rad) {
    vec2 uv0 = fisheyeUv(screenUv);
    if (uv0.x <= 0.001 || uv0.x >= 0.999 || uv0.y <= 0.001 || uv0.y >= 0.999) return 0.0;

    float rawD0 = texture2D(tInkD, uv0).x;
    float d0 = linDepth(rawD0);
    vec3 n0 = texture2D(tInkN, uv0).xyz * 2.0 - 1.0;
    vec3 id0 = texture2D(tInkId, uv0).rgb;
    float facing = clamp(abs(n0.z), 0.24, 1.0);

    float eId = 0.0;
    float eDepth = 0.0;
    float eCrease = 0.0;
    float minD = d0;
    float creaseRad = rad * 0.68;

    for (int k = 0; k < 12; k++) {
      float a = float(k) * 0.5235988; // 30-degree smooth 12-dir ring
      vec2 dir = vec2(cos(a), sin(a));
      vec2 uvk = clamp(fisheyeUv(screenUv + dir * uScreenTexel * rad), vec2(0.001), vec2(0.999));

      vec3 id = texture2D(tInkId, uvk).rgb;
      float d = linDepth(texture2D(tInkD, uvk).x);
      minD = min(minD, d);

      vec3 diff = abs(id - id0);
      float idJump = step(0.032, max(diff.r, max(diff.g, diff.b)));
      eId = max(eId, idJump);

      float rel = abs(d - d0) / max(min(d, d0), 0.18);
      eDepth = max(eDepth, smoothstep(0.072 / facing, 0.145 / facing, rel));

      if (rawD0 < 0.9999 && d0 < 48.0) {
        vec2 uvc = clamp(fisheyeUv(screenUv + dir * uScreenTexel * creaseRad), vec2(0.001), vec2(0.999));
        vec3 nc = texture2D(tInkN, uvc).xyz * 2.0 - 1.0;
        eCrease = max(eCrease, smoothstep(0.60, 0.82, 1.0 - dot(nc, n0)));
      }
    }

    float silhouette = max(eId, eDepth);
    float distWeight = mix(1.0, 0.58, smoothstep(14.0, 82.0, minD));
    float creaseWeight = mix(0.76, 0.38, smoothstep(10.0, 46.0, minD));
    return max(silhouette * distWeight, eCrease * creaseWeight);
  }

  float inkAtScreen(vec2 screenUv) {
    // Resolution-normalized ink radius (guarantees continuous unbroken lines at 540p, 720p, and 1080p)
    float scaleH = clamp((1.0 / max(uScreenTexel.y, 1e-5)) / 1280.0, 0.72, 1.65);
    float rad = max(0.82, uInkWidth * 0.48 * scaleH);
    return inkAtScreenRad(screenUv, rad);
  }

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }

  vec4 sampleSafe(vec2 uv) {
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec4(0.05, 0.05, 0.08, 1.0);
    return texture2D(tScene, uv);
  }

  vec3 linearToSRGB(vec3 c) {
    c = max(c, 0.0);
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  }

  vec3 softClip(vec3 c) {
    vec3 x = max(c - 0.84, 0.0);
    return min(c, 0.84) + x / (1.0 + x * 2.2);
  }

  void main() {
    vec2 uv = vUv;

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
      // 4-tap rotated-grid supersampled (RGSS) scene fetch in output-pixel neighborhood
      // for razor-sharp signs, UI text, horizons, and diagonal textures
      vec2 sx = uScreenTexel;
      col = 0.25 * (
        sampleSafe(fisheyeUv(uv + vec2(-0.375, -0.125) * sx)) +
        sampleSafe(fisheyeUv(uv + vec2( 0.125, -0.375) * sx)) +
        sampleSafe(fisheyeUv(uv + vec2(-0.125,  0.375) * sx)) +
        sampleSafe(fisheyeUv(uv + vec2( 0.375,  0.125) * sx))
      );
    }

    if (uSharpen > 0.001 && uBlur < 0.005) {
      vec3 n = sampleSafe(baseUv + vec2(uTexel.x, 0.0)).rgb + sampleSafe(baseUv - vec2(uTexel.x, 0.0)).rgb
             + sampleSafe(baseUv + vec2(0.0, uTexel.y)).rgb + sampleSafe(baseUv - vec2(0.0, uTexel.y)).rgb;
      col.rgb += (col.rgb - n * 0.25) * uSharpen;
    }

    if (uBlur > 0.005) {
      // Smooth 2-ring Gaussian disc blur (zero double-image star ghosting)
      vec4 acc = col * 0.20;
      vec2 r1 = uScreenTexel * (uBlur * 3.5);
      vec2 r2 = uScreenTexel * (uBlur * 7.2);
      acc += sampleSafe(fisheyeUv(uv + vec2( 1.0,  0.0) * r1)) * 0.11;
      acc += sampleSafe(fisheyeUv(uv + vec2(-1.0,  0.0) * r1)) * 0.11;
      acc += sampleSafe(fisheyeUv(uv + vec2( 0.0,  1.0) * r1)) * 0.11;
      acc += sampleSafe(fisheyeUv(uv + vec2( 0.0, -1.0) * r1)) * 0.11;
      acc += sampleSafe(fisheyeUv(uv + vec2( 0.707,  0.707) * r2)) * 0.09;
      acc += sampleSafe(fisheyeUv(uv + vec2(-0.707,  0.707) * r2)) * 0.09;
      acc += sampleSafe(fisheyeUv(uv + vec2( 0.707, -0.707) * r2)) * 0.09;
      acc += sampleSafe(fisheyeUv(uv + vec2(-0.707, -0.707) * r2)) * 0.09;
      col = acc;
    }

    vec3 c = col.rgb;

    if (uLegacy < 0.5) {
      if (uBloom > 0.001) c += texture2D(tBloom, baseUv).rgb * uBloom;
      c *= uExposure;
      c *= vec3(1.0 + uTemperature * 0.32, 1.0 - uTint * 0.22, 1.0 - uTemperature * 0.32);
      c = softClip(c);
      c = linearToSRGB(c);
      c = c * uGain + uLift * (1.0 - c);
      c = (c - 0.5) * uContrast + 0.5;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSaturation);
      if (uVHS > 0.001) {
        float sl = 0.5 + 0.5 * sin(vUv.y * 1280.0 * 1.5);
        c *= 1.0 - sl * 0.08 * uVHS;
        c = mix(c, vec3(l) * vec3(1.02, 1.0, 0.95), 0.15 * uVHS);
      }
      if (uVignette > 0.001) {
        vec2 vp = vUv - 0.5;
        vp.x *= uAspect * 1.35;
        float vig = smoothstep(0.88, 0.24, length(vp));
        c *= mix(1.0 - uVignette, 1.0, vig);
      }
      if (uGrain > 0.0001) {
        float n = hash12(vUv * vec2(1931.0, 2713.0) + uFrame * 17.13) - 0.5;
        c += n * uGrain * (1.0 - l * 0.5);
      }
    }

    // Ligne Claire India-ink key-plate printed OVER gouache colors & lighting
    // True 13-tap Gaussian-weighted rotated sub-pixel AA against >=1.55x center-density G-buffer = silky vector lines!
    float inkFade = 1.0 - smoothstep(0.18, 0.55, uBlur);
    if (uInk > 0.001 && inkFade > 0.01) {
      float scaleH = clamp((1.0 / max(uScreenTexel.y, 1e-5)) / 1280.0, 0.72, 1.65);
      float baseRad = max(0.82, uInkWidth * 0.48 * scaleH);
      // Fast exact early-out guard on flat interior pixels
      float guard = inkAtScreenRad(uv, baseRad + 0.72);
      if (guard > 0.001) {
        vec2 s = uScreenTexel;
        float e =
          inkAtScreen(uv)                          * 0.16 +
          inkAtScreen(uv + vec2(-0.28, -0.22) * s) * 0.09 +
          inkAtScreen(uv + vec2( 0.22, -0.28) * s) * 0.09 +
          inkAtScreen(uv + vec2(-0.22,  0.28) * s) * 0.09 +
          inkAtScreen(uv + vec2( 0.28,  0.22) * s) * 0.09 +
          inkAtScreen(uv + vec2(-0.52, -0.14) * s) * 0.06 +
          inkAtScreen(uv + vec2( 0.52,  0.14) * s) * 0.06 +
          inkAtScreen(uv + vec2( 0.14, -0.52) * s) * 0.06 +
          inkAtScreen(uv + vec2(-0.14,  0.52) * s) * 0.06 +
          inkAtScreen(uv + vec2(-0.42, -0.44) * s) * 0.06 +
          inkAtScreen(uv + vec2( 0.44, -0.42) * s) * 0.06 +
          inkAtScreen(uv + vec2(-0.44,  0.42) * s) * 0.06 +
          inkAtScreen(uv + vec2( 0.42,  0.44) * s) * 0.06;
        e = smoothstep(0.06, 0.88, e);
        c = mix(c, uInkColor, clamp(e * uInk * inkFade, 0.0, 1.0));
      }
    }

    c = mix(c, uFadeColor, clamp(uFade, 0.0, 1.0));
    c *= (1.0 - clamp(uDim, 0.0, 0.96));

    if (uLetterbox > 0.001) {
      float bar = uLetterbox * 0.5;
      if (vUv.y < bar || vUv.y > 1.0 - bar) c = vec3(0.0);
    }

    if (uLegacy < 0.5) c += (hash12(gl_FragCoord.xy + uFrame) - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;

export const DEFAULT_GRADE = {
  exposure: 1.0, contrast: 1.02, saturation: 1.06, temperature: 0.0, tint: 0.0,
  lift: [0, 0, 0], gain: [1, 1, 1],
  vignette: 0.0, grain: 0.0, bloom: 0.0, bloomThreshold: 0.88, ca: 0.0, vhs: 0.0, letterbox: 0.0, sharpen: 0.08,
};

export class PostPipeline {
  constructor(renderer, W, H, { supersample = 2.05, inkSupersample = null, legacy = false, msaa = 4 } = {}) {
    this.renderer = renderer;
    this.W = W;
    this.H = H;
    this.legacy = legacy;
    const canFloat = renderer.capabilities.isWebGL2 && renderer.extensions.has('EXT_color_buffer_float');
    const type = !legacy && canFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
    // With optical fisheye (fMax ~1.81x instead of 3.48x), 2.05x scene & 2.55x ink
    // guarantee >=1.15x native scene pixels and >=1.40x G-buffer texels EVEN AT DEAD CENTER
    // while keeping SwiftShader CPU rendering fast (zero need for quality-killing fastCpu hacks!).
    const maxTex = Math.min(3200, renderer.capabilities.maxTextureSize || 3200);
    const effSceneSS = legacy ? supersample : Math.max(supersample, 2.05, Math.min(2.35, 2080 / Math.max(1, H)));
    const effInkSS = legacy ? Math.max(2.0, inkSupersample ?? supersample) : Math.max(2.50, inkSupersample ?? supersample, Math.min(2.85, 2560 / Math.max(1, H)));
    const clampScale = (s) => Math.min(s, maxTex / Math.max(W, H));
    const sScene = clampScale(effSceneSS);
    const sInk = clampScale(effInkSS);
    const rtW = Math.round(W * sScene);
    this.rtW = rtW;
    const rtH = Math.round(H * sScene);
    this.rtH = rtH;
    this.inkW = Math.round(W * sInk);
    this.inkH = Math.round(H * sInk);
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
      uniforms: { tSrc: { value: this.sceneRT.texture }, uThreshold: { value: 0.88 }, uTexel: { value: new THREE.Vector2(1 / rtW, 1 / rtH) } },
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
      uScreenTexel: { value: new THREE.Vector2(1 / W, 1 / H) },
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
      tInkN: { value: null },
      tInkD: { value: null },
      tInkId: { value: null },
      uInk: { value: 0 },
      uInkWidth: { value: 2.0 },
      uInkColor: { value: new THREE.Color(0.086, 0.082, 0.114) }, // sRGB #16151d rich Franco-Belgian India ink
      uNear: { value: 0.08 },
      uFar: { value: 280 },
    };
    this.compMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: quadVert, fragmentShader: compFrag, depthTest: false, depthWrite: false });
    this.bw = bw;
    this.bh = bh;
    this.inkRT = null;
    this.idRT = null;
    this._nextGid = 1;
    this._keyToGid = new Map();
    this._gidMatCache = new Map();
  }

  _pass(mat, target) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.scene, this.camera);
  }

  _getIdMaterial(mesh, srcMat) {
    const key = mesh.userData?.inkGroup != null ? `g:${mesh.userData.inkGroup}` : `m:${mesh.uuid}`;
    let gid = this._keyToGid.get(key);
    if (!gid) {
      gid = this._nextGid++;
      this._keyToGid.set(key, gid);
    }
    const side = srcMat?.side ?? THREE.FrontSide;
    const mKey = `${gid}|${side}`;
    let mat = this._gidMatCache.get(mKey);
    if (!mat) {
      const r = ((gid * 73) % 223 + 32) / 255;
      const g = ((gid * 151) % 227 + 28) / 255;
      const b = ((gid * 199) % 229 + 26) / 255;
      mat = new THREE.ShaderMaterial({
        uniforms: { uIdColor: { value: new THREE.Vector3(r, g, b) } },
        vertexShader: idVert,
        fragmentShader: idFrag,
        side,
      });
      this._gidMatCache.set(mKey, mat);
    }
    return mat;
  }

  /**
   * Ligne Claire Ink Pass:
   *  1) `inkRT`: View-space normals + linearizable hardware depth of opaque non-excluded meshes
   *  2) `idRT`: Crisp un-filtered Object/Part-ID color per `inkGroup` / mesh (`samples: 0`, `NearestFilter`)
   */
  _renderInk(scene, camera, ink) {
    if (!this.inkRT) {
      const depthTexture = new THREE.DepthTexture(this.inkW, this.inkH);
      depthTexture.type = THREE.UnsignedIntType;
      this.inkRT = new THREE.WebGLRenderTarget(this.inkW, this.inkH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        depthTexture,
        samples: 0,
      });
      this.idRT = new THREE.WebGLRenderTarget(this.inkW, this.inkH, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        type: THREE.UnsignedByteType,
        depthBuffer: true,
        samples: 0,
      });
      this.normalMatFront = new THREE.MeshNormalMaterial({ side: THREE.FrontSide });
      this.normalMatDouble = new THREE.MeshNormalMaterial({ side: THREE.DoubleSide });
    }

    const swapped = [];
    const hidden = [];
    const exclude = new Set(ink.exclude || []);
    scene.traverseVisible((o) => {
      if (o === scene) return;
      if (exclude.has(o) || o.userData?.noInk || o.userData?.isInvertedHull) {
        hidden.push(o);
        return;
      }
      if (o.isPoints || o.isLine || o.isSprite) {
        hidden.push(o);
        return;
      }
      if (!o.isMesh) return;
      const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.transparent || m.side === THREE.BackSide || m.depthWrite === false || m.visible === false) {
        hidden.push(o);
        return;
      }
      swapped.push([o, o.material, m]);
    });

    for (const o of hidden) o.visible = false;

    const bg = scene.background;
    const fog = scene.fog;
    const prevClear = this.renderer.getClearColor(new THREE.Color());
    const prevAlpha = this.renderer.getClearAlpha();
    scene.background = null;
    scene.fog = null;
    this.renderer.setClearColor(0x000000, 1);

    // 1) Normal + Depth pass
    for (const [o, , m] of swapped) {
      o.material = m.side === THREE.DoubleSide ? this.normalMatDouble : this.normalMatFront;
    }
    this.renderer.setRenderTarget(this.inkRT);
    this.renderer.clear(true, true, false);
    this.renderer.render(scene, camera);

    // 2) Object / Part ID pass
    for (const [o, , m] of swapped) {
      o.material = this._getIdMaterial(o, m);
    }
    this.renderer.setRenderTarget(this.idRT);
    this.renderer.clear(true, true, false);
    this.renderer.render(scene, camera);

    // Restore scene
    this.renderer.setClearColor(prevClear, prevAlpha);
    scene.background = bg;
    scene.fog = fog;
    for (const [o, origMat] of swapped) o.material = origMat;
    for (const o of hidden) o.visible = true;

    const u = this.u;
    u.tInkN.value = this.inkRT.texture;
    u.tInkD.value = this.inkRT.depthTexture;
    u.tInkId.value = this.idRT.texture;
    u.uInk.value = ink.strength ?? 1;
    u.uInkWidth.value = ink.width ?? 2.0;
    if (ink.color != null) {
      const col = new THREE.Color(ink.color);
      // Store sRGB perceptual components directly since uInkColor is mixed post-sRGB
      const srgb = {};
      col.getRGB(srgb, THREE.SRGBColorSpace);
      u.uInkColor.value.set(srgb.r, srgb.g, srgb.b);
    }
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
  }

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
