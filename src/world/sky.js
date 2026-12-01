import * as THREE from 'three';

/**
 * LIGNE CLAIRE PROCEDURAL SKY DOME
 *
 *  - Rich gouache sky gradients (cerulean day, golden hour, twilight purple-magenta, nocturne)
 *  - Stylized flat-bottom puffy Ligne Claire clouds with CRISP BLACK INDIA-INK OUTLINES
 *  - Crisp ink-outlined sun & crescent moon discs
 *  - Clean comic dot starfield
 *  - Optional Ligne Claire glowing ink-outlined oval UFOs / mystery sky lights (`ufos: 1`)
 */

const vert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w;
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
  uniform float uUfos;
  uniform float uTime;
  uniform float uDim;
  varying vec3 vDir;

  const vec3 INK = vec3(0.006, 0.005, 0.011);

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
    float a = 0.52;
    for (int i = 0; i < 4; i++) {
      s += vnoise(p) * a;
      p = p * 2.02 + vec2(17.1, 9.2);
      a *= 0.48;
    }
    return s;
  }

  float cloudMaskAt(vec2 cp, float h, float thr) {
    float n = fbm(cp * vec2(1.0, 1.75));
    float bandShape = smoothstep(0.05, 0.15, h) * (1.0 - smoothstep(0.34, 0.56, h));
    float flatBot = smoothstep(0.07, 0.12, h);
    float density = n * (0.62 + 0.52 * bandShape) * (0.55 + 0.45 * flatBot);
    return smoothstep(thr, thr + 0.012, density);
  }

  // Stylized Ligne Claire tilted oval UFO disc with crisp black India-ink border
  void drawUfo(inout vec3 col, vec2 skyAng, vec2 center, vec2 radii, float tilt) {
    vec2 d = skyAng - center;
    float c = cos(tilt), s = sin(tilt);
    vec2 rot = vec2(d.x * c - d.y * s, d.x * s + d.y * c);
    vec2 q = rot / radii;
    float r = length(q);
    float outer = 1.0 - smoothstep(0.96, 1.04, r);
    float inner = 1.0 - smoothstep(0.76, 0.84, r);
    float inkRing = clamp(outer - inner, 0.0, 1.0);
    vec3 ufoFill = mix(vec3(0.99, 0.92, 0.36), vec3(0.96, 0.78, 0.22), smoothstep(-0.6, 0.8, -q.y));
    col = mix(col, ufoFill, inner);
    col = mix(col, INK, inkRing);
  }

  void main() {
    vec3 d = normalize(vDir);
    float h = d.y;

    // ── Gouache sky gradient ───────────────────────────────────
    float up = pow(clamp(h, 0.0, 1.0), uHorizonSharp);
    if (uBands > 0.5) up = floor(up * uBands + 0.5) / uBands;
    vec3 col = mix(uHorizon, uZenith, up);
    float down = smoothstep(0.0, 0.16, -h);
    col = mix(col, uGround, down);

    vec3 sd = normalize(uSunDir);
    float sunDot = dot(d, sd);
    float az = clamp(dot(normalize(vec3(d.x, 0.0, d.z) + 1e-5), normalize(vec3(sd.x, 0.0, sd.z) + 1e-5)), 0.0, 1.0);
    float horizonBand = exp(-abs(h) * 7.5);
    col += uSunColor * pow(az, 6.0) * horizonBand * 0.24 * uSunGlow * uSunVisible;

    if (uNebula > 0.001) {
      vec2 np = vec2(atan(d.z, d.x) * 1.6, d.y * 3.2);
      float n1 = fbm(np * 1.3 + vec2(3.1, 1.7));
      float n2 = fbm(np * 2.6 - vec2(5.2, 0.4));
      float neb = smoothstep(0.48, 0.82, n1) * 0.85;
      col += mix(uNebulaA, uNebulaB, n2) * neb * uNebula;
    }

    // ── Crisp Ligne Claire pinpoint stars (stays sharp even under strong fisheye) ──
    if (uStars > 0.001 && h > 0.02) {
      vec3 sp = d * 215.0;
      vec3 cell = floor(sp);
      float r = hash13(cell);
      if (r > 0.972) {
        vec3 center = cell + vec3(0.25) + 0.5 * vec3(hash13(cell + 1.3), hash13(cell + 7.1), hash13(cell + 3.7));
        float dist = length(sp - center);
        float tw = 0.84 + 0.16 * sin(uTime * (1.8 + r * 3.0) + r * 60.0);
        float star = (1.0 - smoothstep(0.08, 0.20, dist)) * tw;
        col = mix(col, vec3(1.0, 0.99, 0.94), clamp(star * uStars * smoothstep(0.02, 0.16, h), 0.0, 1.0));
      }
    }

    if (uAurora > 0.001 && h > 0.0) {
      float ang = atan(d.z, d.x);
      float wave = sin(ang * 5.0 + uTime * 0.15 + sin(ang * 11.0 + uTime * 0.1) * 0.6);
      float band = exp(-pow((h - 0.38 - wave * 0.07) * 7.0, 2.0));
      vec3 ac = mix(uAuroraA, uAuroraB, smoothstep(0.25, 0.6, h + wave * 0.05));
      col += ac * band * 0.75 * uAurora;
    }

    // ── Ink-outlined Sun disc ──────────────────────────────────
    if (uSunVisible > 0.001) {
      float disc = smoothstep(uSunSize, uSunSize + 0.0005, sunDot);
      float rim = smoothstep(uSunSize - 0.0008, uSunSize - 0.0002, sunDot) - disc;
      col = mix(col, uSunColor, disc * uSunVisible);
      col = mix(col, INK, clamp(rim * 1.2 * uSunVisible, 0.0, 1.0));
    }

    // ── Ink-outlined Moon disc with soft atmospheric halo ──────
    if (uMoonVisible > 0.001) {
      vec3 md = normalize(uMoonDir);
      float mDot = dot(d, md);
      // Soft atmospheric moonlight halo glow around the moon
      float halo = pow(clamp((mDot - 0.96) / 0.04, 0.0, 1.0), 4.0) * 0.28;
      col += uMoonColor * halo * uMoonVisible;

      float disc = smoothstep(uMoonSize, uMoonSize + 0.00022, mDot);
      vec3 side = normalize(cross(md, vec3(0.0, 1.0, 0.0)));
      vec3 md2 = normalize(md + side * uMoonPhase * 0.032);
      float cut = smoothstep(uMoonSize, uMoonSize + 0.00022, dot(d, md2));
      float lit = disc * (1.0 - cut * step(0.001, abs(uMoonPhase)));
      float rim = (smoothstep(uMoonSize - 0.00024, uMoonSize - 0.00004, mDot) - disc) * (1.0 - cut * step(0.001, abs(uMoonPhase)) * 0.85);
      col = mix(col, uMoonColor, lit * uMoonVisible);
      col = mix(col, INK, clamp(rim * 0.85 * uMoonVisible, 0.0, 1.0));
    }

    // ── Ligne Claire Ink-Outlined Stylized Clouds (spatial dilation -> ZERO floating grey smudges!) ──
    if (uCloudCover > 0.001 && h > 0.04) {
      float azAng = atan(d.x, -d.z);
      vec2 cp = vec2(azAng * 2.5, (h - 0.04) * 5.0) * uCloudScale + vec2(uTime * uCloudSpeed, 0.0);
      float thr = 0.98 - uCloudCover * 0.56;

      float fillMask = cloudMaskAt(cp, h, thr);
      vec2 e = vec2(0.013, 0.020) * uCloudScale;
      float dil = fillMask;
      dil = max(dil, cloudMaskAt(cp + vec2( e.x, 0.0), h, thr));
      dil = max(dil, cloudMaskAt(cp + vec2(-e.x, 0.0), h, thr));
      dil = max(dil, cloudMaskAt(cp + vec2(0.0,  e.y), h + 0.004, thr));
      dil = max(dil, cloudMaskAt(cp + vec2(0.0, -e.y), h - 0.004, thr));
      dil = max(dil, cloudMaskAt(cp + e * 0.72, h + 0.003, thr));
      dil = max(dil, cloudMaskAt(cp - e * 0.72, h - 0.003, thr));
      float inkBorder = clamp(dil - fillMask, 0.0, 1.0);

      float nHere = fbm(cp * vec2(1.0, 1.75));
      float nAbove = fbm((cp + vec2(0.0, 0.16)) * vec2(1.0, 1.75));
      float twoTone = step(nAbove, nHere + 0.02);
      vec3 cc = mix(uCloudShade, uCloudColor, clamp(twoTone * 0.85 + 0.15, 0.0, 1.0));

      float horizonFade = smoothstep(0.04, 0.09, h);
      col = mix(col, cc, fillMask * horizonFade);
      col = mix(col, INK, inkBorder * horizonFade);
    }

    // ── Optional Ligne Claire Glowing Oval UFOs (matches reference art!) ──
    if (uUfos > 0.001 && h > 0.05) {
      float azAng = atan(d.x, -d.z);
      float elAng = asin(clamp(h, -1.0, 1.0));
      vec2 skyAng = vec2(azAng, elAng);
      float drift = sin(uTime * 0.9) * 0.018;
      drawUfo(col, skyAng, vec2(-0.17 + drift, 0.43 + cos(uTime * 1.1) * 0.01), vec2(0.058, 0.026),  0.18);
      drawUfo(col, skyAng, vec2( 0.15 - drift * 0.8, 0.39 + sin(uTime * 1.3) * 0.012), vec2(0.078, 0.032), -0.16);
      drawUfo(col, skyAng, vec2(-0.02 + drift * 0.5, 0.27), vec2(0.029, 0.014),  0.08);
      drawUfo(col, skyAng, vec2( 0.02 - drift * 0.4, 0.23), vec2(0.022, 0.011), -0.06);
    }

    col *= (1.0 - uDim);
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

export const SKY_PRESETS = {
  day_clear: {
    zenith: 0x4a9ae8, horizon: 0xc8e8ff, ground: 0x9ab4c7, sharp: 0.58,
    sun: { az: 35, el: 52, color: 0xfff7d6, size: 0.9992, glow: 0.4 },
    clouds: { cover: 0.42, color: 0xfffdf9, shade: 0xdbeafe, scale: 0.85, speed: 0.01 },
  },
  day_cloudy: {
    zenith: 0x6b9ac7, horizon: 0xdce8f2, ground: 0x9aa6b2, sharp: 0.7,
    sun: { az: 30, el: 48, color: 0xfff3d6, size: 0.9993, glow: 0.25 },
    clouds: { cover: 0.65, color: 0xf8fafc, shade: 0xcbd5e1, scale: 0.78, speed: 0.014 },
  },
  golden_hour: {
    zenith: 0x4f74b8, horizon: 0xffc994, ground: 0x8c6a56, sharp: 0.48,
    sun: { az: -25, el: 11, color: 0xffbe6b, size: 0.9988, glow: 0.75 },
    clouds: { cover: 0.40, color: 0xffe8c8, shade: 0xe09f87, scale: 0.85, speed: 0.009 },
  },
  sunset: {
    zenith: 0x3b2f78, horizon: 0xff8566, ground: 0x5c3a4a, sharp: 0.45,
    sun: { az: -10, el: 5, color: 0xff7a52, size: 0.9987, glow: 0.85 },
    clouds: { cover: 0.42, color: 0xffcab8, shade: 0x9d6b8c, scale: 0.82, speed: 0.008 },
  },
  twilight: {
    // Exact Ligne Claire twilight palette from reference illustration!
    zenith: 0x2b1d54, horizon: 0xd95b96, ground: 0x3b2648, sharp: 0.52, stars: 1.0,
    clouds: { cover: 0.36, color: 0xfde2d4, shade: 0xe2b4c8, scale: 0.82, speed: 0.006 },
  },
  dusk: {
    zenith: 0x282358, horizon: 0xc96ca4, ground: 0x342845, sharp: 0.52, stars: 0.85,
    moon: { az: 36, el: 30, color: 0xfef9c3, size: 0.9995, phase: 0.55 },
    clouds: { cover: 0.34, color: 0xf5c6d6, shade: 0x7c5a8f, scale: 0.8, speed: 0.006 },
  },
  dawn: {
    zenith: 0x7296dc, horizon: 0xffcbd2, ground: 0x9a8898, sharp: 0.55,
    sun: { az: 60, el: 7, color: 0xffd6b0, size: 0.9990, glow: 0.6 },
    clouds: { cover: 0.36, color: 0xfff0f3, shade: 0xd8b4ce, scale: 0.8, speed: 0.008 },
  },
  night_clear: {
    zenith: 0x161d3f, horizon: 0x334778, ground: 0x141a30, sharp: 0.6, stars: 1.0,
    moon: { az: 25, el: 34, color: 0xfef9c3, size: 0.99945, phase: 0.35 },
    clouds: { cover: 0.24, color: 0x526699, shade: 0x2b3960, scale: 0.8, speed: 0.005 },
  },
  night_city: {
    zenith: 0x1b1e42, horizon: 0x5b426b, ground: 0x1c1828, sharp: 0.52, stars: 0.55,
    moon: { az: -30, el: 28, color: 0xfef3c7, size: 0.99955, phase: 0.6 },
    clouds: { cover: 0.32, color: 0x765888, shade: 0x3b2d4d, scale: 0.75, speed: 0.006 },
  },
  overcast_rain: {
    zenith: 0x5c6b7c, horizon: 0x9caab8, ground: 0x4b5663, sharp: 0.78,
    clouds: { cover: 0.78, color: 0xb8c4d0, shade: 0x7c8b99, scale: 0.68, speed: 0.024 },
  },
  storm: {
    zenith: 0x2c3448, horizon: 0x5c687d, ground: 0x232938, sharp: 0.7,
    clouds: { cover: 0.82, color: 0x738096, shade: 0x3f4a5e, scale: 0.62, speed: 0.038 },
  },
  blood_moon: {
    zenith: 0x240b18, horizon: 0x781d32, ground: 0x1a0912, sharp: 0.55, stars: 0.7,
    moon: { az: 10, el: 26, color: 0xf87171, size: 0.9992, phase: 0.0 },
    clouds: { cover: 0.32, color: 0x882c3e, shade: 0x3b101c, scale: 0.8, speed: 0.008 },
  },
  foggy_dread: {
    zenith: 0x424b52, horizon: 0x859094, ground: 0x3a4246, sharp: 0.85,
    clouds: { cover: 0.68, color: 0x9aa4a8, shade: 0x5c666b, scale: 0.65, speed: 0.01 },
  },
  space: {
    zenith: 0x0b0e26, horizon: 0x1c2048, ground: 0x0b0e26, sharp: 1.0, stars: 1.3,
    nebula: { amount: 0.55, a: 0x7c3aed, b: 0x38bdf8 },
    sun: { az: 70, el: 12, color: 0xfff1d0, size: 0.9996, glow: 0.35 },
  },
  aurora: {
    zenith: 0x101c38, horizon: 0x24486b, ground: 0x101a2c, sharp: 0.6, stars: 0.95,
    aurora: { amount: 0.75, a: 0x4ade80, b: 0xa855f7 },
    moon: { az: -40, el: 20, color: 0xfef9c3, size: 0.9996, phase: 0.5 },
  },
  fantasy_pastel: {
    zenith: 0x8bb8ff, horizon: 0xffd6f0, ground: 0xb29ad6, sharp: 0.52,
    sun: { az: 20, el: 30, color: 0xfff3c4, size: 0.9990, glow: 0.5 },
    clouds: { cover: 0.44, color: 0xffffff, shade: 0xe9d5ff, scale: 0.78, speed: 0.01 },
  },
  toxic_green: {
    zenith: 0x1e3320, horizon: 0x84a838, ground: 0x24301c, sharp: 0.55,
    sun: { az: 0, el: 14, color: 0xd9f99d, size: 0.9991, glow: 0.5 },
    clouds: { cover: 0.45, color: 0xbef264, shade: 0x4d6b2a, scale: 0.75, speed: 0.018 },
  },
};

export function createSkyDome(radius = 165) {
  const uniforms = {
    uZenith: { value: new THREE.Color(0x4a9ae8) },
    uHorizon: { value: new THREE.Color(0xc8e8ff) },
    uGround: { value: new THREE.Color(0x9ab4c7) },
    uHorizonSharp: { value: 0.58 },
    uBands: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    uSunColor: { value: new THREE.Color(0xffffff) },
    uSunSize: { value: 0.9992 },
    uSunGlow: { value: 0.4 },
    uSunVisible: { value: 0 },
    uMoonDir: { value: new THREE.Vector3(0, 0.5, -1).normalize() },
    uMoonColor: { value: new THREE.Color(0xffffff) },
    uMoonSize: { value: 0.9995 },
    uMoonPhase: { value: 0 },
    uMoonVisible: { value: 0 },
    uStars: { value: 0 },
    uCloudCover: { value: 0 },
    uCloudColor: { value: new THREE.Color(0xffffff) },
    uCloudShade: { value: new THREE.Color(0xdbeafe) },
    uCloudScale: { value: 0.82 },
    uCloudSpeed: { value: 0.01 },
    uAurora: { value: 0 },
    uAuroraA: { value: new THREE.Color(0x4ade80) },
    uAuroraB: { value: new THREE.Color(0xa855f7) },
    uNebula: { value: 0 },
    uNebulaA: { value: new THREE.Color(0x7c3aed) },
    uNebulaB: { value: new THREE.Color(0x38bdf8) },
    uUfos: { value: 0 },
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
  mesh.userData.noInk = true;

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
    uniforms.uUfos.value = p.ufos ? 1 : 0;

    if (p.sun) {
      uniforms.uSunVisible.value = p.sun.el > -4 ? 1 : 0;
      uniforms.uSunDir.value.copy(dirFromAngles(p.sun.az ?? 0, p.sun.el ?? 30));
      uniforms.uSunColor.value.setHex(p.sun.color ?? 0xffffff);
      uniforms.uSunSize.value = p.sun.size ?? 0.9992;
      uniforms.uSunGlow.value = p.sun.glow ?? 0.45;
    } else {
      uniforms.uSunVisible.value = 0;
    }
    if (p.moon) {
      uniforms.uMoonVisible.value = 1;
      uniforms.uMoonDir.value.copy(dirFromAngles(p.moon.az ?? 0, p.moon.el ?? 30));
      uniforms.uMoonColor.value.setHex(p.moon.color ?? 0xffffff);
      uniforms.uMoonSize.value = p.moon.size ?? 0.9995;
      uniforms.uMoonPhase.value = p.moon.phase ?? 0;
    } else {
      uniforms.uMoonVisible.value = 0;
    }
    if (p.clouds) {
      uniforms.uCloudCover.value = p.clouds.cover ?? 0.35;
      uniforms.uCloudColor.value.setHex(p.clouds.color ?? 0xffffff);
      uniforms.uCloudShade.value.setHex(p.clouds.shade ?? 0xdbeafe);
      uniforms.uCloudScale.value = p.clouds.scale ?? 0.82;
      uniforms.uCloudSpeed.value = p.clouds.speed ?? 0.01;
    } else {
      uniforms.uCloudCover.value = 0;
    }
    if (p.aurora) {
      uniforms.uAurora.value = p.aurora.amount ?? 0.75;
      uniforms.uAuroraA.value.setHex(p.aurora.a ?? 0x4ade80);
      uniforms.uAuroraB.value.setHex(p.aurora.b ?? 0xa855f7);
    } else {
      uniforms.uAurora.value = 0;
    }
    if (p.nebula) {
      uniforms.uNebula.value = p.nebula.amount ?? 0.55;
      uniforms.uNebulaA.value.setHex(p.nebula.a ?? 0x7c3aed);
      uniforms.uNebulaB.value.setHex(p.nebula.b ?? 0x38bdf8);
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
    horizonColor() { return uniforms.uHorizon.value.clone(); },
    sunDirection() { return uniforms.uSunVisible.value > 0 ? uniforms.uSunDir.value.clone() : uniforms.uMoonDir.value.clone(); },
    update(time, cameraPosition, dim = 0) {
      uniforms.uTime.value = time;
      uniforms.uDim.value = dim;
      if (cameraPosition) mesh.position.copy(cameraPosition);
    },
  };
}
