import * as THREE from 'three';
import { makeRng, noise2 } from '../core/noise.js';
import { TEX } from './textures.js';

/**
 * Far-distance parallax BACKDROP layers (city skyline, mountain ridges, treeline,
 * rolling hills, ocean) so every window / exterior shot has real depth instead of
 * a flat background color. Layers use unlit materials pre-mixed toward the sky
 * horizon color (aerial perspective) and ignore scene fog.
 */

const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function ridgeRing({ radius, baseY = -2, height = 12, jag = 1, seed = 1, color, segments = 160, arc = [0, 360] }) {
  const pos = [];
  const idx = [];
  const a0 = (arc[0] * Math.PI) / 180;
  const a1 = (arc[1] * Math.PI) / 180;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    const n = noise2(t * 9 * jag, seed, seed) * 0.6 + noise2(t * 23 * jag, seed + 3, seed) * 0.3 + noise2(t * 61 * jag, seed + 7, seed) * 0.1;
    const h = baseY + height * (0.35 + n * 0.85);
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    pos.push(x, baseY - 20, z, x, h, z);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, fog: false }));
  m.renderOrder = -5;
  return m;
}

export const BACKDROPS = {
  /** Distant city skyline ring with lit windows. */
  skyline(horizon, { radius = 95, count = 70, minH = 8, maxH = 42, color = 0x3b4252, lit = 0xffd27a, litRatio = 0.35, haze = 0.45, seed = 5, arc = [0, 360], yOffset = 0 } = {}) {
    const g = new THREE.Group();
    g.position.y = yOffset;
    const rng = makeRng(seed);
    const tint = mixHex(color, horizon, haze);
    const a0 = (arc[0] * Math.PI) / 180;
    const a1 = (arc[1] * Math.PI) / 180;
    for (let i = 0; i < count; i++) {
      const a = a0 + (a1 - a0) * ((i + rng() * 0.6) / count);
      const r = radius + (rng() - 0.5) * 14;
      const w = 5 + rng() * 9;
      const h = minH + Math.pow(rng(), 1.6) * (maxH - minH);
      const tex = TEX.facade(tint.getHex(), lit, mixHex(0x111827, horizon, haze * 0.6).getHex(), litRatio, seed * 100 + i, Math.max(2, Math.round(w / 2.2)), Math.max(3, Math.round(h / 3)));
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), new THREE.MeshBasicMaterial({ map: tex, fog: false, color: 0xffffff }));
      mesh.position.set(Math.sin(a) * r, h / 2 - 1, -Math.cos(a) * r);
      mesh.lookAt(0, h / 2 - 1, 0);
      mesh.renderOrder = -4;
      g.add(mesh);
      if (rng() < 0.15) {
        const ant = new THREE.Mesh(new THREE.BoxGeometry(0.25, 4, 0.25), new THREE.MeshBasicMaterial({ color: tint, fog: false }));
        ant.position.set(mesh.position.x, h + 1, mesh.position.z);
        g.add(ant);
        const blink = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff3b3b, fog: false }));
        blink.position.set(mesh.position.x, h + 3.1, mesh.position.z);
        g.add(blink);
      }
    }
    return g;
  },

  mountains(horizon, { radius = 120, layers = 3, height = 26, color = 0x4b5a7a, haze = 0.35, seed = 2, arc = [0, 360], snow = false } = {}) {
    const g = new THREE.Group();
    for (let l = 0; l < layers; l++) {
      const t = layers === 1 ? 0 : l / (layers - 1);
      const r = radius - l * 14;
      const c = mixHex(color, horizon, haze + (1 - t) * 0.45);
      const ridge = ridgeRing({ radius: r, height: height * (1 - t * 0.35), jag: 1 + l * 0.4, seed: seed + l * 3, color: c, arc });
      ridge.renderOrder = -6 + l;
      g.add(ridge);
      if (snow && l === 0) {
        const cap = ridgeRing({ radius: r - 0.2, height: height * 1.0, jag: 1, seed, color: mixHex(0xffffff, horizon, 0.3), arc });
        cap.scale.y = 1.0;
        cap.position.y = 0.01;
        cap.material.color = mixHex(0xf8fafc, horizon, 0.35);
        cap.renderOrder = -6;
        // keep only the top: clip by rendering the base ridge slightly lower in front
        g.add(cap);
        const under = ridgeRing({ radius: r - 0.4, height: height * 0.86, jag: 1, seed, color: c, arc });
        under.renderOrder = -5;
        g.add(under);
      }
    }
    return g;
  },

  hills(horizon, { radius = 80, color = 0x5d9a55, haze = 0.3, seed = 9, height = 7, arc = [0, 360] } = {}) {
    const g = new THREE.Group();
    g.add(ridgeRing({ radius, height, jag: 0.45, seed, color: mixHex(color, horizon, haze + 0.25), arc }));
    g.add(ridgeRing({ radius: radius - 18, height: height * 0.7, jag: 0.55, seed: seed + 4, color: mixHex(color, horizon, haze), arc }));
    return g;
  },

  treeline(horizon, { radius = 60, count = 140, color = 0x2f5d3a, haze = 0.35, seed = 3, minH = 5, maxH = 11, arc = [0, 360], kind = 'pine' } = {}) {
    const g = new THREE.Group();
    const rng = makeRng(seed);
    const c = mixHex(color, horizon, haze);
    const c2 = mixHex(color, horizon, haze + 0.18);
    const a0 = (arc[0] * Math.PI) / 180;
    const a1 = (arc[1] * Math.PI) / 180;
    const geoCone = new THREE.ConeGeometry(1, 1, 7);
    const geoBlob = new THREE.SphereGeometry(1, 8, 6);
    for (let i = 0; i < count; i++) {
      const a = a0 + (a1 - a0) * rng();
      const back = rng() < 0.5;
      const r = radius + (back ? 8 : 0) + rng() * 6;
      const h = minH + rng() * (maxH - minH);
      const m = new THREE.Mesh(kind === 'pine' ? geoCone : geoBlob, new THREE.MeshBasicMaterial({ color: back ? c2 : c, fog: false }));
      if (kind === 'pine') m.scale.set(h * 0.28, h, h * 0.28);
      else m.scale.set(h * 0.45, h * 0.5, h * 0.45);
      m.position.set(Math.sin(a) * r, kind === 'pine' ? h / 2 - 0.5 : h * 0.45, -Math.cos(a) * r);
      m.renderOrder = back ? -4 : -3;
      g.add(m);
    }
    return g;
  },

  /** Large toon ocean disc with animated stripe highlights (call `update(t)`). */
  ocean(horizon, { color = 0x1f7fb8, deep = 0x0d3f66, y = -0.05, radius = 140, z0 = -6 } = {}) {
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
          vec3 col = mix(uNear, uDeep, smoothstep(6.0, 40.0, d));
          col = mix(col, uFar, smoothstep(30.0, 135.0, d));
          float w = sin(vW.z * 1.6 + uTime * 1.3 + sin(vW.x * 0.35) * 2.0);
          float stripe = step(0.93, w) * (1.0 - smoothstep(10.0, 70.0, d));
          col = mix(col, vec3(1.0), stripe * 0.55);
          gl_FragColor = vec4(col, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 64), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(0, y, z0);
    mesh.renderOrder = -2;
    mesh.userData.update = (t) => { uniforms.uTime.value = t; };
    return mesh;
  },
};
