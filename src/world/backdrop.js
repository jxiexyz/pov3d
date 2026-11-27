import * as THREE from 'three';
import { makeRng, noise2 } from '../core/noise.js';
import { TEX } from './textures.js';

/**
 * LIGNE CLAIRE FAR-DISTANCE PARALLAX BACKDROPS
 *
 * Every ridge layer, hill contour, distant tree cluster, and skyline tower
 * carries a clean `inkGroup` ID so the screen-space Ligne Claire pass draws
 * crisp Franco-Belgian ink outlines all the way to the horizon!
 */

let _bdSeq = 1;
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function ridgeRing({ radius, baseY = -2, height = 14, jag = 1, seed = 1, color, segments = 140, arc = [0, 360], inkGroup }) {
  const pos = [];
  const idx = [];
  const a0 = (arc[0] * Math.PI) / 180;
  const a1 = (arc[1] * Math.PI) / 180;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    // Clean geometric Ligne Claire mountain peaks (low-frequency comic ridges, zero noisy micro-jaggies!)
    const cx = Math.cos(a) * 2.1 * jag + 9.0, cz = Math.sin(a) * 2.1 * jag + 9.0;
    const n = noise2(cx, cz, seed) * 0.74 + noise2(cx * 2.1 + 3.7, cz * 2.1 + 1.9, seed + 5) * 0.26;
    const h = baseY + height * (0.32 + n * 0.88);
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    pos.push(x, baseY - 22, z, x, h, z);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = -5;
  m.userData.inkGroup = inkGroup || `bd_ridge_${_bdSeq++}`;
  return m;
}

export const BACKDROPS = {
  skyline(horizon, { radius = 95, count = 64, minH = 8, maxH = 40, color = 0x475569, lit = 0xfde68a, litRatio = 0.35, haze = 0.32, seed = 5, arc = [0, 360], yOffset = 0 } = {}) {
    const g = new THREE.Group();
    g.position.y = yOffset;
    const rng = makeRng(seed);
    const tint = mixHex(color, horizon, haze);
    const a0 = (arc[0] * Math.PI) / 180;
    const a1 = (arc[1] * Math.PI) / 180;
    const baseUid = _bdSeq++;
    for (let i = 0; i < count; i++) {
      const a = a0 + (a1 - a0) * ((i + rng() * 0.6) / count);
      const r = radius + (rng() - 0.5) * 14;
      const w = 5.5 + rng() * 8.5;
      const h = minH + Math.pow(rng(), 1.6) * (maxH - minH);
      const tex = TEX.facade(tint.getHex(), lit, mixHex(0x1e293b, horizon, haze * 0.5).getHex(), litRatio, seed * 100 + i, Math.max(2, Math.round(w / 2.2)), Math.max(3, Math.round(h / 3)));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ map: tex, fog: false, color: 0xffffff }));
      mesh.position.set(Math.sin(a) * r, h / 2 - 1, -Math.cos(a) * r);
      mesh.lookAt(0, h / 2 - 1, 0);
      mesh.renderOrder = -4;
      mesh.userData.inkGroup = `bd_bldg_${baseUid}_${i}`;
      g.add(mesh);
    }
    return g;
  },

  mountains(horizon, { radius = 122, layers = 2, height = 24, color = 0x7c6891, haze = 0.24, seed = 2, arc = [0, 360], snow = false } = {}) {
    const g = new THREE.Group();
    const baseUid = _bdSeq++;
    for (let l = 0; l < layers; l++) {
      const t = layers === 1 ? 0 : l / (layers - 1);
      const r = radius - l * 14;
      const c = mixHex(color, horizon, haze + (1 - t) * 0.25);
      const ridge = ridgeRing({
        radius: r,
        height: height * (1 - t * 0.28),
        jag: 0.85 + l * 0.3,
        seed: seed + l * 5,
        color: c,
        arc,
        inkGroup: `bd_mtn_${baseUid}_${l}`,
      });
      ridge.renderOrder = -6 + l;
      g.add(ridge);
      if (snow && l === 0) {
        const cap = ridgeRing({ radius: r - 0.2, height: height * 1.0, jag: 0.85, seed, color: mixHex(0xffffff, horizon, 0.2), arc, inkGroup: `bd_snow_${baseUid}` });
        cap.position.y = 0.02;
        cap.renderOrder = -6;
        g.add(cap);
        const under = ridgeRing({ radius: r - 0.4, height: height * 0.84, jag: 0.85, seed, color: c, arc, inkGroup: `bd_mtn_${baseUid}_${l}` });
        under.renderOrder = -5;
        g.add(under);
      }
    }
    return g;
  },

  hills(horizon, { radius = 82, color = 0x6ea85e, haze = 0.22, seed = 9, height = 7.5, arc = [0, 360] } = {}) {
    const g = new THREE.Group();
    const baseUid = _bdSeq++;
    g.add(ridgeRing({ radius, height, jag: 0.42, seed, color: mixHex(color, horizon, haze + 0.18), arc, inkGroup: `bd_hill_${baseUid}_0` }));
    g.add(ridgeRing({ radius: radius - 18, height: height * 0.72, jag: 0.5, seed: seed + 4, color: mixHex(color, horizon, haze), arc, inkGroup: `bd_hill_${baseUid}_1` }));
    return g;
  },

  treeline(horizon, { radius = 56, count = 110, color = 0x5c8058, accentColor = 0xf49ac2, accentRatio = 0.18, haze = 0.20, seed = 3, minH = 5.5, maxH = 11.5, arc = [0, 360], kind = 'pine' } = {}) {
    const g = new THREE.Group();
    const rng = makeRng(seed);
    const c = mixHex(color, horizon, haze);
    const c2 = mixHex(color, horizon, haze + 0.14);
    const cPink = mixHex(accentColor, horizon, haze * 0.7);
    const a0 = (arc[0] * Math.PI) / 180;
    const a1 = (arc[1] * Math.PI) / 180;
    const geoCone = new THREE.ConeGeometry(1, 1, 12);
    const geoBlob = new THREE.SphereGeometry(1, 12, 10);
    const baseUid = _bdSeq++;
    for (let i = 0; i < count; i++) {
      const a = a0 + (a1 - a0) * rng();
      const back = rng() < 0.48;
      const isAccent = !back && rng() < accentRatio;
      const r = radius + (back ? 7 : 0) + rng() * 5;
      const h = minH + rng() * (maxH - minH);
      const useBlob = isAccent || kind !== 'pine';
      const m = new THREE.Mesh(useBlob ? geoBlob : geoCone, new THREE.MeshBasicMaterial({ color: isAccent ? cPink : (back ? c2 : c), fog: false }));
      if (!useBlob) m.scale.set(h * 0.30, h, h * 0.30);
      else m.scale.set(h * 0.42, h * 0.48, h * 0.42);
      m.position.set(Math.sin(a) * r, !useBlob ? h / 2 - 0.5 : h * 0.44, -Math.cos(a) * r);
      m.renderOrder = back ? -4 : -3;
      // Group adjacent distant trees slightly or individually for clean Ligne Claire horizon silhouettes
      m.userData.inkGroup = `bd_tree_${baseUid}_${i}`;
      g.add(m);
    }
    return g;
  },

  ocean(horizon, { color = 0x3898d4, deep = 0x1d5f96, y = -0.05, radius = 140, z0 = -6 } = {}) {
    const uniforms = {
      uNear: { value: new THREE.Color(color) },
      uFar: { value: new THREE.Color(horizon) },
      uDeep: { value: new THREE.Color(deep) },
      uTime: { value: 0 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms,
      fog: false,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `
        uniform vec3 uNear; uniform vec3 uFar; uniform vec3 uDeep; uniform float uTime; varying vec3 vW;
        void main(){
          float d = length(vW.xz);
          vec3 col = mix(uNear, uDeep, step(24.0, d));
          col = mix(col, uFar, smoothstep(55.0, 135.0, d));
          float w = sin(vW.z * 1.5 + uTime * 1.2 + sin(vW.x * 0.35) * 2.0);
          float stripe = step(0.92, w) * (1.0 - smoothstep(12.0, 68.0, d));
          col = mix(col, vec3(0.98, 0.99, 1.0), stripe * 0.75);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, z0);
    mesh.renderOrder = -2;
    mesh.userData.inkGroup = `bd_ocean_${_bdSeq++}`;
    mesh.userData.update = (t) => { uniforms.uTime.value = t; };
    return mesh;
  },
};
