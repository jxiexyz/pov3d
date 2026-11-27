import * as THREE from 'three';

/**
 * Procedural cel-shaded SKY DOME (replaces flat `scene.background` colors).
 *
 * Features (all deterministic, driven only by `uTime`):
 *  - 3-stop zenith / horizon / ground gradient with optional toon banding
 *  - Sun disc + soft glow + warm horizon scatter toward the sun azimuth
 *  - Moon disc with crescent phase
 *  - Twinkling hashed star field
 *  - Anime-style thresholded clouds (2-tone lit/shadow) drifting slowly
 *  - Aurora curtains + space nebula for fantasy / sci-fi niches
 */

const vert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w; // push to far plane
  }
`;

const frag = /* glsl */ `
  uniform vec3 uZenith;
  uniform vec3 uHorizon;
  uniform vec3 uGround;
  uniform float uHorizonSharp;
  uniform float uBands;
  uniform vec3 uSunDir;
  uniform vec3 uSunColor;
  uniform float uSunSize;
  uniform float uSunGlow;
  uniform float uSunVisible;
  uniform vec3 uMoonDir;
  uniform vec3 uMoonColor;
  uniform float uMoonSize;
  uniform float uMoonPhase;
  uniform float uMoonVisible;
  uniform float uStars;
  uniform float uCloudCover;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShade;
  uniform float uCloudScale;
  uniform float uCloudSpeed;
  uniform float uAurora;
  uniform vec3 uAuroraA;
  uniform vec3 uAuroraB;
  uniform float uNebula;
  uniform vec3 uNebulaA;
  uniform vec3 uNebulaB;
  uniform float uTime;
  uniform float uDim;
  varying vec3 vDir;

  float hash12(vec2 p) {
    vec3 p3 = fract(vec3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
  }
  float hash13(vec3 p3) {
    p3 = fract(p3 * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    return fract((p3.x + p3.y) * p3.z);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash12(i);
    float b = hash12(i + vec2(1.0, 0.0));
    float c = hash12(i + vec2(0.0, 1.0));
    float d = hash12(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float s = 0.0;
    float a = 0.5;
    for (int i = 0; i < 5; i++) {
      s += vnoise(p) * a;
      p = p * 2.03 + vec2(17.1, 9.2);
      a *= 0.5;
    }
    return s;
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    // ── Base gradient ──────────────────────────────────────────
    float up = pow(clamp(h, 0.0, 1.0), uHorizonSharp);
    if (uBands > 0.5) up = floor(up * uBands + 0.5) / uBands;
    vec3 col = mix(uHorizon, uZenith, up);
    float down = smoothstep(0.0, 0.18, -h);
    col = mix(col, uGround, down);

    // Warm horizon scatter toward the sun azimuth
    vec3 sd = normalize(uSunDir);
    float sunDot = dot(d, sd);
    float az = clamp(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(sd.x, 0.0, sd.z) + 1e-5)), 0.0, 1.0);
    float horizonBand = exp(-abs(h) * 7.0);
    col += uSunColor * pow(az, 6.0) * horizonBand * 0.35 * uSunGlow * uSunVisible;

    // ── Nebula (space / fantasy) ───────────────────────────────
    if (uNebula > 0.001) {
      vec2 np = vec2(atan(d.z, d.x) * 1.6, d.y * 3.2);
      float n1 = fbm(np * 1.3 + vec2(3.1, 1.7));
      float n2 = fbm(np * 2.6 - vec2(5.2, 0.4));
      float neb = smoothstep(0.45, 0.85, n1) * 0.9;
      col += mix(uNebulaA, uNebulaB, n2) * neb * uNebula;
    }

    // ── Stars ──────────────────────────────────────────────────
    if (uStars > 0.001 && h > -0.02) {
      vec3 sp = d * 160.0;
      vec3 cell = floor(sp);
      float r = hash13(cell);
      if (r > 0.965) {
        vec3 center = cell + vec3(hash13(cell + 1.3), hash13(cell + 7.1), hash13(cell + 3.7));
        float dist = length(sp - center);
        float tw = 0.65 + 0.35 * sin(uTime * (1.5 + r * 4.0) + r * 60.0);
        float star = smoothstep(0.42, 0.0, dist) * tw;
        col += vec3(star) * uStars * smoothstep(-0.02, 0.18, h) * (0.6 + (r - 0.965) * 12.0);
      }
    }

    // ── Aurora curtains ────────────────────────────────────────
    if (uAurora > 0.001 && h > 0.0) {
      float ang = atan(d.z, d.x);
      float wave = sin(ang * 5.0 + uTime * 0.15 + sin(ang * 11.0 + uTime * 0.1) * 0.6);
      float band = exp(-pow((h - 0.38 - wave * 0.07) * 7.0, 2.0));
      float streak = 0.55 + 0.45 * sin(ang * 70.0 + wave * 3.0);
      vec3 ac = mix(uAuroraA, uAuroraB, smoothstep(0.25, 0.6, h + wave * 0.05));
      col += ac * band * streak * uAurora;
    }

    // ── Sun disc + glow ───────────────────────────────────────
    if (uSunVisible > 0.001) {
      float glow = pow(max(sunDot, 0.0), 24.0) * 0.55 + pow(max(sunDot, 0.0), 220.0) * 0.8;
      col += uSunColor * glow * uSunGlow * uSunVisible;
      float disc = smoothstep(uSunSize, uSunSize + 0.0015, sunDot);
      col = mix(col, uSunColor * 1.15 + 0.25, disc * uSunVisible);
    }

    // ── Moon disc with crescent ───────────────────────────────
    if (uMoonVisible > 0.001) {
      vec3 md = normalize(uMoonDir);
      float mDot = dot(d, md);
      float disc = smoothstep(uMoonSize, uMoonSize + 0.0008, mDot);
      vec3 side = normalize(cross(md, vec3(0.0, 1.0, 0.0)));
      vec3 md2 = normalize(md + side * uMoonPhase * 0.035);
      float cut = smoothstep(uMoonSize, uMoonSize + 0.0008, dot(d, md2));
      float lit = disc * (1.0 - cut * step(0.001, abs(uMoonPhase)));
      col += uMoonColor * pow(max(mDot, 0.0), 120.0) * 0.35 * uMoonVisible;
      col = mix(col, uMoonColor, lit * uMoonVisible);
    }

    // ── Anime cel clouds ──────────────────────────────────────
    if (uCloudCover > 0.001 && h > 0.0) {
      vec2 cp = d.xz / (h + 0.12) * uCloudScale + vec2(uTime * uCloudSpeed, uTime * uCloudSpeed * 0.35);
      float n = fbm(cp);
      float thr = 1.0 - uCloudCover;
      float mask = smoothstep(thr, thr + 0.035, n);
      // Shade: sample offset toward sun for self-shadowing two-tone look
      float n2 = fbm(cp + sd.xz * 0.35);
      // Lit side where density falls off toward the sun, shadowed underside elsewhere
      float shade = step(n2, n - 0.012);
      vec3 cc = mix(uCloudShade, uCloudColor, clamp(shade + 0.15, 0.0, 1.0));
      cc += uSunColor * pow(max(sunDot, 0.0), 8.0) * 0.25 * uSunVisible;
      float fadeH = smoothstep(0.0, 0.12, h);
      col = mix(col, cc, mask * fadeH);
    }

    col *= (1.0 - uDim);
    // Ordered dithering kills 8-bit gradient banding on big skies
    col += (hash12(gl_FragCoord.xy) - 0.5) / 255.0;
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`;

const deg = Math.PI / 180;
export function dirFromAngles(azimuthDeg, elevationDeg) {
  const az = azimuthDeg * deg;
  const el = elevationDeg * deg;
  return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
}

/**
 * Sky presets. Azimuth 0 = toward -Z (default camera forward), 90 = +X.
 */
export const SKY_PRESETS = {
  day_clear: {
    zenith: 0x3d8fe0, horizon: 0xbfe3ff, ground: 0x8aa0b3, sharp: 0.55,
    sun: { az: 35, el: 52, color: 0xfff6dc, size: 0.9994, glow: 0.8 },
    clouds: { cover: 0.32, color: 0xffffff, shade: 0xc5d6ea, scale: 0.9, speed: 0.012 },
  },
  day_cloudy: {
    zenith: 0x5f8fbf, horizon: 0xd6e4ef, ground: 0x8995a0, sharp: 0.7,
    sun: { az: 30, el: 48, color: 0xfff3d6, size: 0.9994, glow: 0.45 },
    clouds: { cover: 0.62, color: 0xf8fafc, shade: 0xa9b6c6, scale: 0.75, speed: 0.016 },
  },
  golden_hour: {
    zenith: 0x4a6fb0, horizon: 0xffc58a, ground: 0x7a5a4a, sharp: 0.45,
    sun: { az: -25, el: 9, color: 0xffb35c, size: 0.9990, glow: 1.25 },
    clouds: { cover: 0.34, color: 0xffd9a8, shade: 0xc77a6a, scale: 0.85, speed: 0.01 },
  },
  sunset: {
    zenith: 0x2e2a6b, horizon: 0xff7a4d, ground: 0x4a2c3a, sharp: 0.4,
    sun: { az: -10, el: 3, color: 0xff6a3d, size: 0.9988, glow: 1.5 },
    clouds: { cover: 0.38, color: 0xff9f7a, shade: 0x6b3a6b, scale: 0.8, speed: 0.008 },
  },
  dusk: {
    zenith: 0x1b2350, horizon: 0xc46aa0, ground: 0x2a2238, sharp: 0.5, stars: 0.35,
    sun: { az: -15, el: -2, color: 0xff8a6a, size: 0.9990, glow: 0.8 },
    moon: { az: 40, el: 30, color: 0xf3f0ff, size: 0.99965, phase: 0.6 },
    clouds: { cover: 0.22, color: 0xd88ab0, shade: 0x4a3a6b, scale: 0.8, speed: 0.006 },
  },
  dawn: {
    zenith: 0x6b8fd6, horizon: 0xffc2c8, ground: 0x8a7a8a, sharp: 0.55,
    sun: { az: 60, el: 5, color: 0xffd0a8, size: 0.9990, glow: 1.0 },
    clouds: { cover: 0.3, color: 0xffe2e8, shade: 0xb79ac0, scale: 0.8, speed: 0.008 },
  },
  night_clear: {
    zenith: 0x060b1f, horizon: 0x1c2c55, ground: 0x0a0f1d, sharp: 0.6, stars: 1.0,
    moon: { az: 25, el: 34, color: 0xeef2ff, size: 0.99955, phase: 0.0 },
    clouds: { cover: 0.12, color: 0x3a4a72, shade: 0x141c33, scale: 0.8, speed: 0.004 },
  },
  night_city: {
    zenith: 0x0b0f24, horizon: 0x4a3550, ground: 0x120f18, sharp: 0.5, stars: 0.25,
    moon: { az: -30, el: 28, color: 0xffeedd, size: 0.99965, phase: 0.7 },
    clouds: { cover: 0.3, color: 0x5a4060, shade: 0x1e1828, scale: 0.7, speed: 0.006 },
  },
  overcast_rain: {
    zenith: 0x4a5563, horizon: 0x8a96a3, ground: 0x3b434c, sharp: 0.8,
    clouds: { cover: 0.85, color: 0x9aa5b1, shade: 0x5b6672, scale: 0.6, speed: 0.03 },
  },
  storm: {
    zenith: 0x1a1f2b, horizon: 0x4c5566, ground: 0x15181f, sharp: 0.7,
    clouds: { cover: 0.9, color: 0x5d6678, shade: 0x22283a, scale: 0.55, speed: 0.05 },
  },
  blood_moon: {
    zenith: 0x12030a, horizon: 0x5a0f1c, ground: 0x0d0508, sharp: 0.55, stars: 0.5,
    moon: { az: 10, el: 26, color: 0xff3b2f, size: 0.9993, phase: 0.0 },
    clouds: { cover: 0.25, color: 0x5a1a24, shade: 0x1a060c, scale: 0.8, speed: 0.008 },
  },
  foggy_dread: {
    zenith: 0x2a3036, horizon: 0x6d7578, ground: 0x2a2e30, sharp: 0.9,
    clouds: { cover: 0.7, color: 0x7a8286, shade: 0x40474b, scale: 0.6, speed: 0.01 },
  },
  space: {
    zenith: 0x02030a, horizon: 0x0a0c1f, ground: 0x02030a, sharp: 1.0, stars: 1.4,
    nebula: { amount: 0.7, a: 0x6b2bd9, b: 0x1fb5c9 },
    sun: { az: 70, el: 12, color: 0xfff1d0, size: 0.99975, glow: 0.6 },
  },
  aurora: {
    zenith: 0x040a1a, horizon: 0x123048, ground: 0x081018, sharp: 0.6, stars: 0.9,
    aurora: { amount: 0.85, a: 0x2bff9e, b: 0x8a4dff },
    moon: { az: -40, el: 20, color: 0xe8f4ff, size: 0.9997, phase: 0.5 },
  },
  fantasy_pastel: {
    zenith: 0x8fb8ff, horizon: 0xffd6f0, ground: 0xa58fc9, sharp: 0.5, bands: 7,
    sun: { az: 20, el: 30, color: 0xfff0c2, size: 0.9991, glow: 0.9 },
    clouds: { cover: 0.4, color: 0xffffff, shade: 0xd9b8ff, scale: 0.7, speed: 0.01 },
  },
  toxic_green: {
    zenith: 0x0f1f0f, horizon: 0x6f8f2a, ground: 0x1a1f10, sharp: 0.55,
    sun: { az: 0, el: 14, color: 0xd9ff6a, size: 0.9992, glow: 0.9 },
    clouds: { cover: 0.45, color: 0x8fa54a, shade: 0x2f3a18, scale: 0.7, speed: 0.02 },
  },
};

export function createSkyDome(radius = 150) {
  const uniforms = {
    uZenith: { value: new THREE.Color(0x3d8fe0) },
    uHorizon: { value: new THREE.Color(0xbfe3ff) },
    uGround: { value: new THREE.Color(0x8aa0b3) },
    uHorizonSharp: { value: 0.55 },
    uBands: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    uSunColor: { value: new THREE.Color(0xffffff) },
    uSunSize: { value: 0.9994 },
    uSunGlow: { value: 0.8 },
    uSunVisible: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    uMoonColor: { value: new THREE.Color(0xffffff) },
    uMoonSize: { value: 0.9996 },
    uMoonPhase: { value: 0 },
    uMoonVisible: { value: 0 },
    uStars: { value: 0 },
    uCloudCover: { value: 0 },
    uCloudColor: { value: new THREE.Color(0xffffff) },
    uCloudShade: { value: new THREE.Color(0xcccccc) },
    uCloudScale: { value: 0.8 },
    uCloudSpeed: { value: 0.01 },
    uAurora: { value: 0 },
    uAuroraA: { value: new THREE.Color(0x2bff9e) },
    uAuroraB: { value: new THREE.Color(0x8a4dff) },
    uNebula: { value: 0 },
    uNebulaA: { value: new THREE.Color(0x6b2bd9) },
    uNebulaB: { value: new THREE.Color(0x1fb5c9) },
    uTime: { value: 0 },
    uDim: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: vert,
    fragmentShader: frag,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;

  let current = null;

  const apply = (presetOrName, overrides = {}) => {
    const base = typeof presetOrName === 'string' ? (SKY_PRESETS[presetOrName] || SKY_PRESETS.day_clear) : (presetOrName || SKY_PRESETS.day_clear);
    const p = { ...base, ...overrides };
    current = p;
    uniforms.uZenith.value.setHex(p.zenith);
    uniforms.uHorizon.value.setHex(p.horizon);
    uniforms.uGround.value.setHex(p.ground ?? p.horizon);
    uniforms.uHorizonSharp.value = p.sharp ?? 0.55;
    uniforms.uBands.value = p.bands ?? 0;
    uniforms.uStars.value = p.stars ?? 0;

    if (p.sun) {
      uniforms.uSunVisible.value = p.sun.el > -4 ? 1 : 0;
      uniforms.uSunDir.value.copy(dirFromAngles(p.sun.az ?? 0, p.sun.el ?? 30));
      uniforms.uSunColor.value.setHex(p.sun.color ?? 0xffffff);
      uniforms.uSunSize.value = p.sun.size ?? 0.9994;
      uniforms.uSunGlow.value = p.sun.glow ?? 0.8;
    } else {
      uniforms.uSunVisible.value = 0;
    }
    if (p.moon) {
      uniforms.uMoonVisible.value = 1;
      uniforms.uMoonDir.value.copy(dirFromAngles(p.moon.az ?? 0, p.moon.el ?? 30));
      uniforms.uMoonColor.value.setHex(p.moon.color ?? 0xffffff);
      uniforms.uMoonSize.value = p.moon.size ?? 0.9996;
      uniforms.uMoonPhase.value = p.moon.phase ?? 0;
    } else {
      uniforms.uMoonVisible.value = 0;
    }
    if (p.clouds) {
      uniforms.uCloudCover.value = p.clouds.cover ?? 0.3;
      uniforms.uCloudColor.value.setHex(p.clouds.color ?? 0xffffff);
      uniforms.uCloudShade.value.setHex(p.clouds.shade ?? 0xcccccc);
      uniforms.uCloudScale.value = p.clouds.scale ?? 0.8;
      uniforms.uCloudSpeed.value = p.clouds.speed ?? 0.01;
    } else {
      uniforms.uCloudCover.value = 0;
    }
    if (p.aurora) {
      uniforms.uAurora.value = p.aurora.amount ?? 0.8;
      uniforms.uAuroraA.value.setHex(p.aurora.a ?? 0x2bff9e);
      uniforms.uAuroraB.value.setHex(p.aurora.b ?? 0x8a4dff);
    } else {
      uniforms.uAurora.value = 0;
    }
    if (p.nebula) {
      uniforms.uNebula.value = p.nebula.amount ?? 0.6;
      uniforms.uNebulaA.value.setHex(p.nebula.a ?? 0x6b2bd9);
      uniforms.uNebulaB.value.setHex(p.nebula.b ?? 0x1fb5c9);
    } else {
      uniforms.uNebula.value = 0;
    }
  };

  apply('day_clear');

  return {
    mesh,
    uniforms,
    apply,
    get preset() { return current; },
    /** Horizon color (THREE.Color) — use for fog so geometry melts into the sky. */
    horizonColor() { return uniforms.uHorizon.value.clone(); },
    sunDirection() { return uniforms.uSunVisible.value > 0 ? uniforms.uSunDir.value.clone() : uniforms.uMoonDir.value.clone(); },
    update(time, cameraPosition, dim = 0) {
      uniforms.uTime.value = time;
      uniforms.uDim.value = dim;
      if (cameraPosition) mesh.position.copy(cameraPosition);
    },
  };
}
