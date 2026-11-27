import * as THREE from 'three';

let _gradientMap3 = null;
let _gradientMap2 = null;
let _gradientMap4 = null;

/**
 * Crisp cel-shading DataTexture (2, 3, or 4 steps)
 * matching Blender Eevee Toon / NPR stylized storytelling look.
 */
export function getToonGradientMap(steps = 3) {
  if (steps === 2) {
    if (_gradientMap2) return _gradientMap2;
    const data = new Uint8Array([165, 165, 165, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _gradientMap2 = tex;
    return tex;
  }
  if (steps === 4) {
    if (_gradientMap4) return _gradientMap4;
    const data = new Uint8Array([
      125, 125, 125, 255,
      178, 178, 178, 255,
      228, 228, 228, 255,
      255, 255, 255, 255,
    ]);
    const tex = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _gradientMap4 = tex;
    return tex;
  }
  if (_gradientMap3) return _gradientMap3;
  const data = new Uint8Array([
    158, 158, 158, 255,
    220, 220, 220, 255,
    255, 255, 255, 255,
  ]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  _gradientMap3 = tex;
  return tex;
}

export function toonMat(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: getToonGradientMap(opts.steps ?? 3),
    map: opts.map || null,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1,
    side: opts.side ?? THREE.FrontSide,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    depthWrite: opts.depthWrite ?? true,
  });
}

const _outlineMatCache = new Map();
export function getOutlineMaterial(color = 0x161412) {
  if (!_outlineMatCache.has(color)) {
    _outlineMatCache.set(
      color,
      new THREE.MeshBasicMaterial({
        color,
        side: THREE.BackSide,
      })
    );
  }
  return _outlineMatCache.get(color);
}

/**
 * Adds an inverted-hull ink outline mesh as a child of the target mesh.
 * Scale-based inflation works great on convex/rounded toon shapes;
 * for thin boxes we inflate evenly using bounding box proportions.
 */
export function addOutline(mesh, thickness = 0.025, color = 0x181512) {
  if (!mesh || !mesh.geometry) return mesh;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);

  const sx = size.x > 0.001 ? 1 + (thickness * 2) / size.x : 1.05;
  const sy = size.y > 0.001 ? 1 + (thickness * 2) / size.y : 1.05;
  const sz = size.z > 0.001 ? 1 + (thickness * 2) / size.z : 1.05;

  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(color));
  outline.scale.set(
    Math.min(sx, 1.45),
    Math.min(sy, 1.45),
    Math.min(sz, 1.45)
  );
  outline.castShadow = false;
  outline.receiveShadow = false;
  mesh.add(outline);
  return mesh;
}

export function outlinedMesh(geometry, material, {
  outline = 0.022,
  outlineColor = 0x181512,
  castShadow = true,
  receiveShadow = true,
} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (outline > 0) addOutline(mesh, outline, outlineColor);
  return mesh;
}

export function makeCanvasTexture(width, height, drawFn, { repeatX = 1, repeatY = 1, nearest = false } = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  drawFn(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  if (nearest) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Applies smooth depth fog so foreground hero action pops cleanly from background depth layers.
 */
export function applySceneAtmosphere(scene, {
  fogColor = 0xdbeafe,
  fogNear = 10,
  fogFar = 42,
  bgColor = null,
} = {}) {
  if (fogColor != null && fogFar > fogNear) {
    scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);
  } else {
    scene.fog = null;
  }
  if (bgColor != null) {
    scene.background = new THREE.Color(bgColor);
  }
}

const LIGHT_PRESETS = {
  daylight_warm: {
    hemiSky: 0xe0f2fe, hemiGround: 0x4b5563, hemiInt: 0.92,
    keyColor: 0xfff8dc, keyInt: 1.45, keyPos: [7, 13, 8],
    rimColor: 0x7dd3fc, rimInt: 0.65, rimPos: [-7, 7, -8],
    fogColor: 0xcfe8ff, fogNear: 14, fogFar: 48,
  },
  golden_hour: {
    hemiSky: 0xfde68a, hemiGround: 0x5c3416, hemiInt: 0.90,
    keyColor: 0xfdba74, keyInt: 1.55, keyPos: [10, 8, 6],
    rimColor: 0xfef08a, rimInt: 0.78, rimPos: [-8, 6, -7],
    fogColor: 0xfed7aa, fogNear: 13, fogFar: 46,
  },
  cozy_interior: {
    hemiSky: 0xfef3c7, hemiGround: 0x4a2c15, hemiInt: 0.88,
    keyColor: 0xffedd5, keyInt: 1.38, keyPos: [4, 9, 7],
    rimColor: 0xfb923c, rimInt: 0.58, rimPos: [-5, 4, -4],
    fogColor: 0x451a03, fogNear: 16, fogFar: 45,
  },
  arctic_twilight: {
    hemiSky: 0x93c5fd, hemiGround: 0x1e293b, hemiInt: 0.84,
    keyColor: 0xe0f2fe, keyInt: 1.25, keyPos: [6, 10, 7],
    rimColor: 0x38bdf8, rimInt: 0.85, rimPos: [-6, 6, -8],
    fogColor: 0x1e3a5f, fogNear: 10, fogFar: 36,
  },
  storm_dramatic: {
    hemiSky: 0x64748b, hemiGround: 0x1e1b2e, hemiInt: 0.72,
    keyColor: 0xcbd5e1, keyInt: 1.18, keyPos: [5, 11, 6],
    rimColor: 0xf59e0b, rimInt: 0.82, rimPos: [-7, 5, -6],
    fogColor: 0x1e293b, fogNear: 9, fogFar: 32,
  },
  neon_night: {
    hemiSky: 0x6366f1, hemiGround: 0x0f172a, hemiInt: 0.78,
    keyColor: 0xe0e7ff, keyInt: 1.15, keyPos: [5, 10, 8],
    rimColor: 0x22d3ee, rimInt: 0.95, rimPos: [-7, 6, -7],
    fogColor: 0x0f172a, fogNear: 11, fogFar: 38,
  },
  studio_navy: {
    hemiSky: 0xbae6fd, hemiGround: 0x0f172a, hemiInt: 0.95,
    keyColor: 0xfffbeb, keyInt: 1.48, keyPos: [6, 12, 9],
    rimColor: 0x38bdf8, rimInt: 0.75, rimPos: [-6, 6, -7],
    fogColor: 0x0b1930, fogNear: 16, fogFar: 48,
  },
};

/**
 * Creates a reusable 3-point cel-shading rig (Hemisphere + Shadow Key + Rim Backlight)
 * with instant deterministic mood switching via setPreset(name).
 */
export function createThreePointToonLights(scene, initialPreset = 'daylight_warm') {
  const hemi = new THREE.HemisphereLight(0xe0f2fe, 0x4b5563, 0.92);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfff8dc, 1.45);
  key.position.set(7, 13, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  const d = 14;
  key.shadow.camera.left = -d;
  key.shadow.camera.right = d;
  key.shadow.camera.top = d;
  key.shadow.camera.bottom = -d;
  key.shadow.bias = -0.0008;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0x7dd3fc, 0.65);
  rim.position.set(-7, 7, -8);
  scene.add(rim);

  const setPreset = (name, { applyFog = true } = {}) => {
    const p = LIGHT_PRESETS[name] || LIGHT_PRESETS.daylight_warm;
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiInt;
    key.color.setHex(p.keyColor);
    key.intensity = p.keyInt;
    key.position.set(...p.keyPos);
    rim.color.setHex(p.rimColor);
    rim.intensity = p.rimInt;
    rim.position.set(...p.rimPos);
    if (applyFog) {
      applySceneAtmosphere(scene, {
        fogColor: p.fogColor,
        fogNear: p.fogNear,
        fogFar: p.fogFar,
      });
    }
  };

  setPreset(initialPreset, { applyFog: false });
  return { hemi, key, rim, setPreset };
}

let _contactShadowTex = null;
/**
 * Soft radial ground contact shadow grounding characters, furniture, and vehicles.
 */
export function createContactShadow(radiusX = 0.42, radiusZ = 0.36, opacity = 0.34) {
  if (!_contactShadowTex) {
    _contactShadowTex = makeCanvasTexture(128, 128, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, W * 0.48);
      g.addColorStop(0.0, 'rgba(12, 14, 22, 0.92)');
      g.addColorStop(0.55, 'rgba(12, 14, 22, 0.48)');
      g.addColorStop(1.0, 'rgba(12, 14, 22, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(radiusX * 2, radiusZ * 2),
    new THREE.MeshBasicMaterial({
      map: _contactShadowTex,
      transparent: true,
      opacity,
      depthWrite: false,
    })
  );
  mesh.rotation.x = -Math.PI * 0.5;
  mesh.position.y = 0.012;
  return mesh;
}
