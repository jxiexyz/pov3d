import * as THREE from 'three';

let _gradientMap1 = null;
let _gradientMap2 = null;
let _gradientMap3 = null;
let _gradientMap4 = null;

/**
 * Ligne Claire gouache cel-shading DataTextures:
 *  - steps = 1: Pure flat comic gouache color (ideal for faces & graphic elements — zero nose shadow seams).
 *  - steps = 2: Classic Franco-Belgian Ligne Claire (84% subtle shadow tone + 100% crisp flat local color).
 *  - steps = 3: Gentle 3-step comic illustration cel (78% / 92% / 100%).
 *  - steps = 4: Soft 4-step architectural cel.
 */
export function getToonGradientMap(steps = 2) {
  if (steps === 1) {
    if (_gradientMap1) return _gradientMap1;
    const data = new Uint8Array([252, 251, 255, 255, 255, 255, 255, 255]);
    const tex = new THREE.DataTexture(data, 2, 1, THREE.RGBAFormat);
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    _gradientMap1 = tex;
    return tex;
  }
  if (steps === 2) {
    if (_gradientMap2) return _gradientMap2;
    // Studio Ligne Claire 2-step gouache: cool-indigo shadow (~79%) + crisp bright local color (100%)
    const data = new Uint8Array([
      198, 194, 214, 255,
      255, 255, 255, 255,
    ]);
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
      176, 174, 194, 255,
      210, 208, 224, 255,
      240, 239, 246, 255,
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
  // Studio 3-step comic cel: cool shadow (76%) -> clean midtone (93%) -> crisp highlight (100%)
  const data = new Uint8Array([
    190, 186, 208, 255,
    236, 235, 243, 255,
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
    gradientMap: getToonGradientMap(opts.steps ?? 2),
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
export function getOutlineMaterial(color = 0x17161f) {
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
 * Adds an inverted-hull ink outline mesh (used by legacy non-post stages;
 * tagged `isInvertedHull = true` so Ligne Claire screen-space ink stages
 * cleanly suppress double-outlines and distance blobbing).
 */
export function addOutline(mesh, thickness = 0.018, color = 0x17161f) {
  if (!mesh || !mesh.geometry) return mesh;
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
  const bb = mesh.geometry.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);

  const sx = size.x > 0.001 ? 1 + (thickness * 2) / size.x : 1.04;
  const sy = size.y > 0.001 ? 1 + (thickness * 2) / size.y : 1.04;
  const sz = size.z > 0.001 ? 1 + (thickness * 2) / size.z : 1.04;

  const outline = new THREE.Mesh(mesh.geometry, getOutlineMaterial(color));
  outline.scale.set(
    Math.min(sx, 1.32),
    Math.min(sy, 1.32),
    Math.min(sz, 1.32)
  );
  outline.castShadow = false;
  outline.receiveShadow = false;
  outline.userData.isInvertedHull = true;
  mesh.add(outline);
  return mesh;
}

export function outlinedMesh(geometry, material, {
  outline = 0.018,
  outlineColor = 0x17161f,
  castShadow = true,
  receiveShadow = true,
  inkGroup = null,
  noInk = false,
} = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = castShadow;
  mesh.receiveShadow = receiveShadow;
  if (inkGroup != null) mesh.userData.inkGroup = inkGroup;
  if (noInk) mesh.userData.noInk = true;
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
  tex.anisotropy = 16;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  if (repeatX !== 1 || repeatY !== 1) {
    tex.repeat.set(repeatX, repeatY);
  }
  if (nearest) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
  }
  tex.needsUpdate = true;
  return tex;
}

export function applySceneAtmosphere(scene, {
  fogColor = 0xdbeafe,
  fogNear = 18,
  fogFar = 68,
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
    hemiSky: 0xf4f8ff, hemiGround: 0x8b95a5, hemiInt: 1.22,
    keyColor: 0xfffaf0, keyInt: 1.25, keyPos: [7, 13, 8],
    rimColor: 0xbae6fd, rimInt: 0.45, rimPos: [-7, 7, -8],
    fogColor: 0xdbeafe, fogNear: 20, fogFar: 68,
  },
  golden_hour: {
    hemiSky: 0xfef0c7, hemiGround: 0x8c6448, hemiInt: 1.18,
    keyColor: 0xfed7aa, keyInt: 1.32, keyPos: [10, 8, 6],
    rimColor: 0xfef08a, rimInt: 0.52, rimPos: [-8, 6, -7],
    fogColor: 0xfed7aa, fogNear: 18, fogFar: 64,
  },
  cozy_interior: {
    hemiSky: 0xfff7ed, hemiGround: 0x7c5c43, hemiInt: 1.16,
    keyColor: 0xffedd5, keyInt: 1.20, keyPos: [4, 9, 7],
    rimColor: 0xfdba74, rimInt: 0.42, rimPos: [-5, 4, -4],
    fogColor: 0x5c3418, fogNear: 22, fogFar: 65,
  },
  arctic_twilight: {
    hemiSky: 0xbfdbfe, hemiGround: 0x475569, hemiInt: 1.10,
    keyColor: 0xe0f2fe, keyInt: 1.12, keyPos: [6, 10, 7],
    rimColor: 0x7dd3fc, rimInt: 0.58, rimPos: [-6, 6, -8],
    fogColor: 0x334155, fogNear: 16, fogFar: 56,
  },
  storm_dramatic: {
    hemiSky: 0x94a3b8, hemiGround: 0x334155, hemiInt: 0.98,
    keyColor: 0xe2e8f0, keyInt: 1.05, keyPos: [5, 11, 6],
    rimColor: 0xfbbf24, rimInt: 0.55, rimPos: [-7, 5, -6],
    fogColor: 0x334155, fogNear: 14, fogFar: 52,
  },
  neon_night: {
    hemiSky: 0xa5b4fc, hemiGround: 0x312e81, hemiInt: 1.05,
    keyColor: 0xe0e7ff, keyInt: 1.08, keyPos: [5, 10, 8],
    rimColor: 0x67e8f9, rimInt: 0.65, rimPos: [-7, 6, -7],
    fogColor: 0x1e1b4b, fogNear: 16, fogFar: 58,
  },
  studio_navy: {
    hemiSky: 0xe0f2fe, hemiGround: 0x334155, hemiInt: 1.20,
    keyColor: 0xfffbeb, keyInt: 1.25, keyPos: [6, 12, 9],
    rimColor: 0x7dd3fc, rimInt: 0.50, rimPos: [-6, 6, -7],
    fogColor: 0x1e293b, fogNear: 20, fogFar: 64,
  },
};

export function createThreePointToonLights(scene, initialPreset = 'daylight_warm') {
  const hemi = new THREE.HemisphereLight(0xf4f8ff, 0x8b95a5, 1.22);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xfffaf0, 1.25);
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

  const rim = new THREE.DirectionalLight(0xbae6fd, 0.45);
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
 * Crisp Ligne Claire comic ground contact shadow (clean oval with crisp edge, not blurry smoke).
 */
export function createContactShadow(radiusX = 0.42, radiusZ = 0.34, opacity = 0.32) {
  if (!_contactShadowTex) {
    _contactShadowTex = makeCanvasTexture(128, 128, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(26, 22, 38, 0.88)';
      ctx.beginPath();
      ctx.ellipse(W * 0.5, H * 0.5, W * 0.45, H * 0.45, 0, 0, Math.PI * 2);
      ctx.fill();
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
  mesh.userData.noInk = true;
  return mesh;
}
