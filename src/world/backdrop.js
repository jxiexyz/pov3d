import * as THREE from 'three';
import { makeRng, noise2 } from '../core/noise.js';
import { TEX } from './textures.js';

/**
 * LIGNE CLAIRE STUDIO — DETAILED FAR-DISTANCE PARALLAX BACKDROPS (v2)
 *
 * Replaces flat monochrome horizon bands and floating cones with:
 *  - Sculpted alpine mountain ranges with 2-tone Ligne Claire lit/shadow ridge faces,
 *    hand-inked ridge spine seams, optional snow caps, and soft valley mist gradients
 *  - Continuous serrated conifer / broadleaf forest canopy walls (zero goofy floating cones!)
 *  - Architectural city skylines with stepped setbacks, rooftop penthouses, antennas & beacons
 *  - Drifting multi-layer atmospheric valley mist banks (`mistBank`)
 *  - Distant storytelling horizon landmarks (`farLandmarks`)
 */

let _bdSeq = 1;
const mixHex = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

function ridgedNoise(x, z, seed) {
  const n1 = 1.0 - Math.abs(noise2(x, z, seed) * 2.0 - 1.0);
  const n2 = 1.0 - Math.abs(noise2(x * 2.15 + 4.3, z * 2.15 + 1.7, seed + 11) * 2.0 - 1.0);
  const n3 = noise2(x * 4.4 - 2.1, z * 4.4 + 6.8, seed + 23);
  return Math.pow(Math.max(0, n1), 1.35) * 0.62 + Math.pow(Math.max(0, n2), 1.45) * 0.28 + n3 * 0.10;
}

/**
 * Sculpted Ligne Claire mountain ring with 2-tone lit/shadow slope facets,
 * interior ridge-line ink shading, and vertical valley mist fade.
 */
function sculptedMountainRing({
  radius,
  baseY = -2,
  height = 24,
  jag = 1.0,
  seed = 1,
  color,
  horizon,
  mistAmount = 0.48,
  snow = false,
  rimHighlight = 0.14,
  segments = 200,
  arc = [0, 360],
  inkGroup,
}) {
  const pos = [];
  const uvs = []; // u = normH (0 base .. 1 crest), v = slope (-1..1)
  const peaks = []; // peak height normalized (0..1)
  const idx = [];
  const a0 = (arc[0] * Math.PI) / 180;
  const a1 = (arc[1] * Math.PI) / 180;

  // Precompute crest profile so we can calculate exact analytical slope derivatives
  const heights = new Float32Array(segments + 1);
  const normPeaks = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    const cx = Math.cos(a) * 2.6 * jag + 11.3;
    const cz = Math.sin(a) * 2.6 * jag + 7.9;
    const rn = ridgedNoise(cx, cz, seed);
    // Modulate with a slower alpine massif envelope so dramatic peaks alternate with valleys
    const massif = 0.55 + 0.45 * noise2(Math.cos(a) * 1.1 + 3.1, Math.sin(a) * 1.1 + 5.7, seed + 41);
    const hNorm = Math.min(1.0, Math.max(0.12, rn * massif * 1.18));
    normPeaks[i] = hNorm;
    heights[i] = baseY + height * (0.16 + hNorm * 0.94);
  }

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    const h = heights[i];
    const hPrev = heights[Math.max(0, i - 1)];
    const hNext = heights[Math.min(segments, i + 1)];
    // Signed slope along horizon arc: positive = rising left-to-right (lit face), negative = shadow face
    const slope = Math.max(-1, Math.min(1, ((hNext - hPrev) / Math.max(1, height)) * 18.0));
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;

    // 3 vertical vertices per slice (deep skirt, mid ridge, crest) for clean gradient interpolation
    pos.push(x, baseY - 22, z);
    uvs.push(0.0, slope);
    peaks.push(normPeaks[i]);

    pos.push(x, baseY + (h - baseY) * 0.42, z);
    uvs.push(0.42, slope);
    peaks.push(normPeaks[i]);

    pos.push(x, h, z);
    uvs.push(1.0, slope);
    peaks.push(normPeaks[i]);

    if (i < segments) {
      const k = i * 3;
      // Lower quad
      idx.push(k, k + 3, k + 1, k + 1, k + 3, k + 4);
      // Upper quad
      idx.push(k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('aPeak', new THREE.Float32BufferAttribute(peaks, 1));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const baseCol = new THREE.Color(color);
  const litCol = baseCol.clone().lerp(new THREE.Color(0xffffff), rimHighlight);
  const shadowCol = baseCol.clone().multiplyScalar(0.74);
  const snowCol = new THREE.Color(0xf8fafc).lerp(new THREE.Color(horizon), 0.22);

  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uLit: { value: litCol },
      uBase: { value: baseCol },
      uShadow: { value: shadowCol },
      uHorizon: { value: new THREE.Color(horizon) },
      uSnowCol: { value: snowCol },
      uSnow: { value: snow ? 1.0 : 0.0 },
      uMist: { value: mistAmount },
    },
    vertexShader: /* glsl */ `
      attribute float aPeak;
      varying vec2 vUv;
      varying float vPeak;
      void main() {
        vUv = uv;
        vPeak = aPeak;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLit;
      uniform vec3 uBase;
      uniform vec3 uShadow;
      uniform vec3 uHorizon;
      uniform vec3 uSnowCol;
      uniform float uSnow;
      uniform float uMist;
      varying vec2 vUv;
      varying float vPeak;

      void main() {
        float h = vUv.x;
        float slope = vUv.y;

        // Crisp 2-tone Franco-Belgian lit-slope vs shadow-slope ridge split
        float litMask = smoothstep(-0.08, 0.14, slope);
        vec3 col = mix(uShadow, uLit, litMask);

        // Subtle graphic ridge spine ink line along the shadow terminator near upper peaks
        float ridgeLine = (1.0 - smoothstep(0.0, 0.12, abs(slope))) * smoothstep(0.50, 0.92, h) * 0.22;
        col *= (1.0 - ridgeLine);

        // Optional crisp alpine snow cap near tall peaks
        if (uSnow > 0.5) {
          float snowEdge = 0.72 - vPeak * 0.22 + slope * 0.04;
          float snowMask = smoothstep(snowEdge, snowEdge + 0.04, h) * smoothstep(0.45, 0.65, vPeak);
          vec3 sCol = mix(uSnowCol * 0.85, uSnowCol, litMask);
          col = mix(col, sCol, snowMask);
        }

        // Atmospheric valley mist gradient dissolving lower slopes into horizon haze
        float valleyMist = (1.0 - smoothstep(0.18, 0.82, h)) * uMist;
        col = mix(col, uHorizon, valleyMist);

        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -6;
  m.userData.inkGroup = inkGroup || `bd_mtn_${_bdSeq++}`;
  return m;
}

/**
 * Continuous serrated conifer/woodland treeline silhouette ring (zero floating triangle cones!).
 */
function serratedTreelineRing({
  radius,
  baseY = -1.5,
  minH = 5.5,
  maxH = 12.5,
  color,
  horizon,
  haze = 0.24,
  seed = 3,
  kind = 'pine',
  segments = 240,
  arc = [0, 360],
  inkGroup,
}) {
  const pos = [];
  const uvs = [];
  const idx = [];
  const a0 = (arc[0] * Math.PI) / 180;
  const a1 = (arc[1] * Math.PI) / 180;
  const rng = makeRng(seed * 17 + 5);

  // Build organic serrated spire peaks (pine) or scalloped cloud crowns (round)
  const profile = new Float32Array(segments + 1);
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    const macro = 0.55 + 0.45 * noise2(Math.cos(a) * 3.8 + 4.1, Math.sin(a) * 3.8 + 2.3, seed);
    let serration;
    if (kind === 'pine') {
      // High-frequency irregular conifer crown teeth (varied widths & notches)
      const toothA = Math.abs(Math.sin(t * segments * 0.72 + seed));
      const toothB = Math.abs(Math.sin(t * segments * 1.37 + seed * 2.1));
      const spire = Math.pow(toothA * 0.65 + toothB * 0.35, 1.45);
      serration = 0.42 + spire * 0.58;
    } else {
      // Soft scalloped broadleaf tree canopy silhouette
      const puffA = Math.sqrt(Math.max(0, Math.abs(Math.sin(t * segments * 0.42 + seed))));
      const puffB = Math.abs(Math.cos(t * segments * 0.95 + seed * 1.7));
      serration = 0.54 + (puffA * 0.65 + puffB * 0.35) * 0.46;
    }
    const jitter = 0.92 + rng() * 0.16;
    profile[i] = minH + (maxH - minH) * macro * serration * jitter;
  }

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = a0 + (a1 - a0) * t;
    const h = profile[i];
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    const shadeVar = 0.88 + 0.24 * noise2(Math.cos(a) * 6.0, Math.sin(a) * 6.0, seed + 9);
    pos.push(x, baseY - 12, z, x, baseY + h, z);
    uvs.push(0, shadeVar, 1, shadeVar);
    if (i < segments) {
      const k = i * 2;
      idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();

  const colMain = mixHex(color, horizon, haze);
  const colDeep = colMain.clone().multiplyScalar(0.76);

  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uTop: { value: colMain },
      uBot: { value: colDeep },
      uHorizon: { value: new THREE.Color(horizon) },
      uMist: { value: Math.min(0.65, haze + 0.16) },
    },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform vec3 uTop; uniform vec3 uBot; uniform vec3 uHorizon; uniform float uMist;
      varying vec2 vUv;
      void main() {
        float h = vUv.x;
        vec3 col = mix(uBot, uTop, smoothstep(0.25, 0.85, h)) * clamp(vUv.y, 0.86, 1.08);
        float baseMist = (1.0 - smoothstep(0.10, 0.62, h)) * uMist;
        col = mix(col, uHorizon, baseMist);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -4;
  mesh.userData.inkGroup = inkGroup || `bd_treewall_${_bdSeq++}`;
  return mesh;
}

export const BACKDROPS = {
  /**
   * Architectural city skyline with stepped tower setbacks, rooftop penthouses,
   * illuminated spires with aviation beacons, and atmospheric depth layering.
   */
  skyline(horizon, {
    radius = 95,
    count = 68,
    minH = 10,
    maxH = 44,
    color = 0x475569,
    lit = 0xfde68a,
    litRatio = 0.38,
    haze = 0.30,
    seed = 5,
    arc = [0, 360],
    yOffset = 0,
  } = {}) {
    const g = new THREE.Group();
    g.position.y = yOffset;
    const rng = makeRng(seed);
    const a0 = (arc[0] * Math.PI) / 180;
    const a1 = (arc[1] * Math.PI) / 180;
    const baseUid = _bdSeq++;
    const beacons = [];

    for (let i = 0; i < count; i++) {
      const a = a0 + (a1 - a0) * ((i + rng() * 0.65) / count);
      const backLayer = i % 3 === 0;
      const r = radius + (backLayer ? 16 : 0) + (rng() - 0.5) * 12;
      const layerHaze = Math.min(0.75, haze + (backLayer ? 0.22 : 0));
      const tint = mixHex(color, horizon, layerHaze);
      const darkWin = mixHex(0x1e293b, horizon, layerHaze * 0.65);

      const w = 5.2 + rng() * 8.2;
      const d = 4.8 + rng() * 6.5;
      const h = (minH + Math.pow(rng(), 1.45) * (maxH - minH)) * (backLayer ? 1.18 : 1.0);

      const tower = new THREE.Group();
      const tex = TEX.facade(
        tint.getHex(),
        lit,
        darkWin.getHex(),
        litRatio * (backLayer ? 0.72 : 1.0),
        seed * 100 + i,
        Math.max(2, Math.round(w / 2.2)),
        Math.max(3, Math.round(h / 3.2))
      );
      const mainMat = new THREE.MeshBasicMaterial({ map: tex, fog: false, color: 0xffffff });
      const roofMat = new THREE.MeshBasicMaterial({ color: tint.clone().multiplyScalar(0.84), fog: false });
      const main = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mainMat);
      main.position.y = h / 2 - 1;
      main.renderOrder = backLayer ? -5 : -4;
      main.userData.inkGroup = `bd_bldg_${baseUid}_${i}`;
      tower.add(main);

      let topY = h - 1;

      // Stepped architectural setback crown on taller towers
      if (h > minH + (maxH - minH) * 0.42 && rng() < 0.62) {
        const sw = w * (0.56 + rng() * 0.22);
        const sd = d * (0.56 + rng() * 0.22);
        const sh = 3.2 + rng() * 7.0;
        const stepMesh = new THREE.Mesh(new THREE.BoxGeometry(sw, sh, sd), mainMat);
        stepMesh.position.y = topY + sh / 2;
        stepMesh.renderOrder = main.renderOrder;
        stepMesh.userData.inkGroup = `bd_bldg_${baseUid}_${i}_s`;
        tower.add(stepMesh);
        topY += sh;
      }

      // Rooftop mechanical penthouse / water tower / antenna spire
      const roofRoll = rng();
      if (roofRoll < 0.45) {
        const ph = new THREE.Mesh(new THREE.BoxGeometry(w * 0.38, 2.2, d * 0.36), roofMat);
        ph.position.set((rng() - 0.5) * w * 0.25, topY + 1.1, 0);
        ph.renderOrder = main.renderOrder;
        ph.userData.inkGroup = `bd_bldg_${baseUid}_${i}_ph`;
        tower.add(ph);
      }
      if (h > 22 && rng() < 0.42) {
        const spireH = 5 + rng() * 9;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.24, spireH, 6), roofMat);
        spire.position.set(0, topY + spireH / 2, 0);
        spire.renderOrder = main.renderOrder;
        spire.userData.inkGroup = `bd_bldg_${baseUid}_${i}_sp`;
        tower.add(spire);
        if (litRatio > 0.2) {
          const bMat = new THREE.MeshBasicMaterial({ color: 0xf87171, fog: false, toneMapped: false });
          const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.45, 8, 6), bMat);
          beacon.position.set(0, topY + spireH, 0);
          beacon.userData.noInk = true;
          tower.add(beacon);
          beacons.push({ mat: bMat, phase: rng() * Math.PI * 2 });
        }
      }

      // Occasional rooftop glowing billboard accent in foreground skyline
      if (!backLayer && litRatio > 0.25 && rng() < 0.22) {
        const neonColors = [0x38bdf8, 0xf43f5e, 0xfacc15, 0xa855f7, 0x34d399];
        const nc = neonColors[i % neonColors.length];
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.72, 2.6, 0.35),
          new THREE.MeshBasicMaterial({ color: nc, fog: false, toneMapped: false })
        );
        board.position.set(0, topY + 1.7, d * 0.36);
        board.renderOrder = main.renderOrder;
        board.userData.inkGroup = `bd_bldg_${baseUid}_${i}_bb`;
        tower.add(board);
      }

      tower.position.set(Math.sin(a) * r, 0, -Math.cos(a) * r);
      tower.lookAt(0, 0, 0);
      g.add(tower);
    }

    if (beacons.length) {
      g.userData.update = (t) => {
        for (const b of beacons) {
          const pulse = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.6 + b.phase));
          b.mat.color.setRGB(1.0 * pulse, 0.22 * pulse, 0.24 * pulse);
        }
      };
    }
    return g;
  },

  /**
   * Multi-layered sculpted Franco-Belgian alpine mountain ranges with
   * 2-tone lit/shadow faces and misty atmospheric valley separation.
   */
  mountains(horizon, {
    radius = 124,
    layers = 3,
    height = 28,
    color = 0x5c638a,
    haze = 0.22,
    seed = 2,
    arc = [0, 360],
    snow = false,
    mist = 0.52,
  } = {}) {
    const g = new THREE.Group();
    const baseUid = _bdSeq++;
    for (let l = 0; l < layers; l++) {
      const t = layers === 1 ? 0 : l / (layers - 1);
      const r = radius - l * 15;
      // Farther layers dissolve more into horizon color; nearer layers stay richer & deeper
      const layerHaze = Math.min(0.72, haze + (1 - t) * 0.32);
      const c = mixHex(color, horizon, layerHaze);
      const ridge = sculptedMountainRing({
        radius: r,
        baseY: -2.2,
        height: height * (1.06 - t * 0.34),
        jag: 0.92 + l * 0.34,
        seed: seed + l * 7,
        color: c,
        horizon,
        mistAmount: mist * (1.05 - t * 0.22),
        snow: snow && l === 0,
        rimHighlight: 0.14 + (1 - t) * 0.08,
        arc,
        inkGroup: `bd_mtn_${baseUid}_${l}`,
      });
      ridge.renderOrder = -7 + l;
      g.add(ridge);
    }
    return g;
  },

  /** Rolling multi-layer pastoral hills with soft valley mist */
  hills(horizon, { radius = 84, color = 0x6ea85e, haze = 0.22, seed = 9, height = 9.0, arc = [0, 360] } = {}) {
    const g = new THREE.Group();
    const baseUid = _bdSeq++;
    g.add(sculptedMountainRing({
      radius,
      height,
      jag: 0.42,
      seed,
      color: mixHex(color, horizon, haze + 0.18),
      horizon,
      mistAmount: 0.42,
      rimHighlight: 0.10,
      arc,
      inkGroup: `bd_hill_${baseUid}_0`,
    }));
    g.add(sculptedMountainRing({
      radius: radius - 18,
      height: height * 0.72,
      jag: 0.52,
      seed: seed + 4,
      color: mixHex(color, horizon, haze),
      horizon,
      mistAmount: 0.32,
      rimHighlight: 0.12,
      arc,
      inkGroup: `bd_hill_${baseUid}_1`,
    }));
    return g;
  },

  /**
   * Layered continuous serrated forest treeline (far + near depth bands)
   * with optional distant cherry-blossom / autumn accent clusters.
   */
  treeline(horizon, {
    radius = 52,
    count = 110,
    color = 0x3b634b,
    accentColor = 0xf49ac2,
    accentRatio = 0.14,
    haze = 0.22,
    seed = 3,
    minH = 5.5,
    maxH = 12.5,
    arc = [0, 360],
    kind = 'pine',
  } = {}) {
    const g = new THREE.Group();
    const baseUid = _bdSeq++;

    // Far misty treeline silhouette band
    const farWall = serratedTreelineRing({
      radius: radius + 12,
      minH: minH * 1.12,
      maxH: maxH * 1.18,
      color,
      horizon,
      haze: Math.min(0.68, haze + 0.22),
      seed: seed + 13,
      kind,
      arc,
      inkGroup: `bd_tl_far_${baseUid}`,
    });
    farWall.renderOrder = -5;
    g.add(farWall);

    // Nearer richer serrated treeline band
    const nearWall = serratedTreelineRing({
      radius,
      minH: minH * 0.85,
      maxH: maxH * 0.94,
      color,
      horizon,
      haze,
      seed,
      kind,
      arc,
      inkGroup: `bd_tl_near_${baseUid}`,
    });
    nearWall.renderOrder = -4;
    g.add(nearWall);

    // Optional soft blossom / broadleaf accent silhouette puffs along the forest edge
    if (accentRatio > 0.01 && kind !== 'pine') {
      const rng = makeRng(seed + 71);
      const cAccent = mixHex(accentColor, horizon, haze * 0.75);
      const a0 = (arc[0] * Math.PI) / 180;
      const a1 = (arc[1] * Math.PI) / 180;
      const geoBlob = new THREE.SphereGeometry(1, 12, 10);
      const accentCount = Math.min(28, Math.round(count * accentRatio));
      for (let i = 0; i < accentCount; i++) {
        const a = a0 + (a1 - a0) * rng();
        const r = radius - 1.5 + rng() * 4;
        const h = minH + rng() * (maxH - minH) * 0.65;
        const m = new THREE.Mesh(geoBlob, new THREE.MeshBasicMaterial({ color: cAccent, fog: false }));
        m.scale.set(h * 0.45, h * 0.36, h * 0.45);
        m.position.set(Math.sin(a) * r, h * 0.32, -Math.cos(a) * r);
        m.renderOrder = -3;
        m.userData.inkGroup = `bd_tl_acc_${baseUid}_${i}`;
        g.add(m);
      }
    }
    return g;
  },

  /**
   * Drifting layered atmospheric valley mist rings (`noInk: true`, animated smoothly).
   */
  mistBank(horizon, {
    radius = 38,
    layers = 2,
    height = 7.5,
    y = 1.6,
    color = null,
    opacity = 0.55,
    speed = 0.014,
    seed = 7,
  } = {}) {
    const g = new THREE.Group();
    const mistHex = color ?? new THREE.Color(horizon).lerp(new THREE.Color(0xcbd5e1), 0.35).getHex();
    const rings = [];
    for (let l = 0; l < layers; l++) {
      const r = radius + l * 22;
      const tex = TEX.mistBand(mistHex, seed + l * 3);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(4 + l * 2, 1);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        opacity: opacity * (1 - l * 0.18),
        depthWrite: false,
        side: THREE.BackSide,
        fog: false,
      });
      const cylGeo = new THREE.CylinderGeometry(r, r, height * (1 + l * 0.35), 48, 1, true);
      const mesh = new THREE.Mesh(cylGeo, mat);
      mesh.position.y = y + l * 1.8;
      mesh.renderOrder = -3 + l;
      mesh.userData.noInk = true;
      g.add(mesh);
      rings.push({ mesh, dir: l % 2 === 0 ? 1 : -1, spd: speed * (1 - l * 0.25) });
    }
    g.userData.update = (t) => {
      for (const r of rings) r.mesh.rotation.y = t * r.spd * r.dir;
    };
    return g;
  },

  /**
   * Distant horizon storytelling landmarks (radio tower with red beacon, hilltop village lights).
   */
  farLandmarks(horizon, {
    kind = 'radio_tower',
    radius = 88,
    azimuthDeg = 18,
    y = 8,
    color = 0x29324a,
    haze = 0.35,
  } = {}) {
    const g = new THREE.Group();
    const a = (azimuthDeg * Math.PI) / 180;
    const x = Math.sin(a) * radius;
    const z = -Math.cos(a) * radius;
    const col = mixHex(color, horizon, haze);
    const uid = _bdSeq++;

    if (kind === 'radio_tower') {
      const tg = new THREE.Group();
      const mat = new THREE.MeshBasicMaterial({ color: col, fog: false });
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 1.35, 18, 6), mat);
      mast.position.y = 9;
      mast.userData.inkGroup = `bd_lm_rt_${uid}`;
      tg.add(mast);
      for (const cy of [6, 11, 15]) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2 - cy * 0.12, 0.25, 0.25), mat);
        bar.position.y = cy;
        bar.userData.inkGroup = `bd_lm_rt_${uid}`;
        tg.add(bar);
      }
      const bMat = new THREE.MeshBasicMaterial({ color: 0xef4444, fog: false, toneMapped: false });
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 6), bMat);
      beacon.position.y = 18.2;
      beacon.userData.noInk = true;
      tg.add(beacon);
      tg.position.set(x, y, z);
      tg.lookAt(0, y, 0);
      g.add(tg);
      g.userData.update = (t) => {
        const p = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.8));
        bMat.color.setRGB(p, 0.18 * p, 0.2 * p);
      };
    } else if (kind === 'village_lights') {
      const rng = makeRng(azimuthDeg + 99);
      const vg = new THREE.Group();
      const matLit = new THREE.MeshBasicMaterial({ color: 0xfde68a, fog: false, toneMapped: false });
      for (let i = 0; i < 18; i++) {
        const dot = new THREE.Mesh(new THREE.BoxGeometry(0.65 + rng() * 0.5, 0.45, 0.45), matLit);
        dot.position.set((rng() - 0.5) * 26, (rng() - 0.5) * 4.5, (rng() - 0.5) * 6);
        dot.userData.noInk = true;
        vg.add(dot);
      }
      vg.position.set(x, y, z);
      vg.lookAt(0, y, 0);
      g.add(vg);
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
