import * as THREE from 'three';
import { outlinedMesh, toonMat } from '../utils/toon-materials.js';
import { makeRng } from '../core/noise.js';
import { TEX } from './textures.js';
import { PROPS, box, cyl, sphere, plane, glowMat } from './props.js';
import { DETAIL } from './detail-kit.js';

/**
 * POV3D — 4-LAYER DETAILED SCENE TEMPLATE COMPOSER (`scene-kit-template.js`)
 *
 * Declarative template kit so any episode can assemble rich, non-generic
 * Ligne Claire 3D worlds across 4 structured depth layers:
 *   Layer 1 — Sky & Multi-Depth Parallax Backdrops (2-tone mountains, serrated treeline, skyline, mistBank, farLandmarks)
 *   Layer 2 — Sculpted Terrain / Winding Stone-Bordered Paths / Architecture
 *   Layer 3 — Hero Landmarks (framing trees, stone gates, torii, signposts, utility poles + power lines, camps)
 *   Layer 4 — Micro Set-Dressing & Atmospheric Depth (crag clusters, ferns, logs, glowing mushrooms, mist ribbons, light shafts)
 *
 * Every placed object snaps automatically to sculpted terrain height (`heightAt(x, z)`)
 * and respects path & landmark clearance zones so nothing blocks sightlines or actors.
 */

function resolveTexture(spec) {
  if (!spec) return TEX.forestFloor();
  if (spec instanceof THREE.Texture) return spec;
  const { type = 'forestFloor', base, moss, dirt, stone, color, accent, repeat = [1, 1] } = spec;
  if (type === 'forestFloor') return TEX.forestFloor(base ?? 0x3b5742, moss ?? 0x4f7553, repeat);
  if (type === 'cobblePath') return TEX.cobblePath(dirt ?? base ?? 0x856a58, stone ?? 0x6f7787, repeat);
  if (type === 'wetAsphalt') return TEX.wetAsphalt(base ?? 0x393f4c, repeat);
  if (type === 'mossyStone') return TEX.mossyStone(base ?? 0x6b7382, moss ?? 0x3b6349, repeat);
  if (type === 'grass') return TEX.grass(base ?? 0x6f944e, repeat);
  if (type === 'sand') return TEX.sand(base ?? 0xc98a63, repeat);
  if (type === 'pavers') return TEX.pavers(base ?? 0xc7bfb2, repeat);
  if (type === 'woodPlanks') return TEX.woodPlanks(base ?? 0xc69264, repeat);
  if (type === 'wallpaper') return TEX.wallpaper(color ?? base ?? 0xf3e7d3, accent ?? 0xe5d4b7, spec.style || 'wainscot', repeat);
  if (type === 'brick') return TEX.brick(base ?? 0xb86248, accent ?? 0xe7dac7, repeat);
  return TEX.forestFloor(base ?? 0x3b5742, moss ?? 0x4f7553, repeat);
}

function buildSignpost({ topText = 'POS 3 • ANGKER', bottomText = 'HATI-HATI KABUT', lanternColor = 0xf59e0b } = {}) {
  const sg = new THREE.Group();
  sg.add(box(0.11, 2.08, 0.11, 0x5c3e2b, { inkGroup: 'tpl_sign_post' }));
  sg.add(box(0.16, 0.06, 0.16, 0x452d1e, { y: 2.09, inkGroup: 'tpl_sign_cap' }));

  const board1 = box(0.98, 0.30, 0.05, 0x4a3222, { y: 1.74, inkGroup: 'tpl_sign_b1' });
  board1.rotation.z = 0.04;
  sg.add(board1);
  const f1 = plane(0.94, 0.27, new THREE.MeshBasicMaterial({ map: TEX.sign(topText, 0x3b2a1e, 0xfef08a, 320, 96) }), { noInk: true });
  f1.position.set(0, 1.74, 0.028);
  f1.rotation.z = 0.04;
  sg.add(f1);

  if (bottomText) {
    const board2 = box(0.86, 0.24, 0.05, 0x7f1d1d, { y: 1.38, inkGroup: 'tpl_sign_b2' });
    board2.rotation.z = -0.05;
    sg.add(board2);
    const f2 = plane(0.82, 0.21, new THREE.MeshBasicMaterial({ map: TEX.sign(bottomText, 0x991b1b, 0xfef2f2, 280, 80) }), { noInk: true });
    f2.position.set(0, 1.38, 0.028);
    f2.rotation.z = -0.05;
    sg.add(f2);
  }

  // Hanging lantern hook + glowing amber lantern
  const hook = box(0.24, 0.035, 0.035, 0x334155, { ol: 0.004, y: 1.24, inkGroup: 'tpl_sign_hook' });
  hook.position.set(-0.14, 1.24, 0.02);
  sg.add(hook);
  const lGlow = glowMat(lanternColor, 1.2);
  const bulb = sphere(0.06, lGlow, { ol: 0 });
  bulb.position.set(-0.22, 1.12, 0.04);
  bulb.userData.noInk = true;
  sg.add(bulb);
  const sl = new THREE.PointLight(lanternColor, 0.9, 5.5, 1.5);
  sl.position.set(-0.24, 1.15, 0.22);
  sg.add(sl);
  sg.add(DETAIL.groundShadow(0.38, 0.38, 0.28));
  sg.userData.practical = { light: sl, base: 0.9, flicker: 0.16, emissiveMats: [lGlow] };
  return sg;
}

function buildToriiGate({ color = 0xb91c1c, capColor = 0x1e293b, lanternColor = 0xfbbf24 } = {}) {
  const tg = new THREE.Group();
  const baseMat = toonMat(0x2d3340, { steps: 2 });
  const redMat = toonMat(color, { steps: 2 });
  const capMat = toonMat(capColor, { steps: 2 });

  for (const side of [-1, 1]) {
    const px = side * 1.48;
    const foot = cyl(0.24, 0.28, 0.55, baseMat, { seg: 12, inkGroup: `torii_f_${side}` });
    foot.position.x = px;
    tg.add(foot);
    const col = cyl(0.16, 0.20, 3.65, redMat, { seg: 14, y: 2.1, inkGroup: `torii_p_${side}` });
    col.position.x = px;
    col.rotation.z = -side * 0.03;
    tg.add(col);

    // Stone shrine lantern flanking each pillar
    const lg = new THREE.Group();
    lg.add(box(0.42, 0.92, 0.42, 0x64748b, { ol: 0.01, inkGroup: `torii_lan_p_${side}` }));
    const fm = glowMat(lanternColor, 1.25);
    const fire = box(0.24, 0.30, 0.24, fm, { ol: 0.005, y: 1.07, inkGroup: `torii_lan_f_${side}` });
    lg.add(fire);
    const roof = outlinedMesh(new THREE.ConeGeometry(0.42, 0.28, 4), toonMat(0x475569, { steps: 2 }), { outline: 0.01, inkGroup: `torii_lan_r_${side}` });
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 1.36;
    lg.add(roof);
    const pl = new THREE.PointLight(lanternColor, 1.35, 6.5, 1.45);
    pl.position.set(0, 1.15, 0.2);
    lg.add(pl);
    lg.add(DETAIL.groundShadow(0.48, 0.48, 0.30));
    lg.userData.practical = { light: pl, base: 1.35, flicker: 0.22, emissiveMats: [fm] };
    lg.position.set(px + side * 0.58, 0, 0.72);
    tg.add(lg);
  }

  // Lower crossbeam (nuki) & upper curved lintel (kasagi)
  const nuki = box(3.85, 0.22, 0.16, redMat, { ol: 0.012, y: 3.18, inkGroup: 'torii_nuki' });
  tg.add(nuki);
  const plaque = box(0.46, 0.62, 0.09, capMat, { ol: 0.008, y: 3.55, inkGroup: 'torii_plaque' });
  tg.add(plaque);
  const kasagi = box(4.55, 0.26, 0.28, redMat, { ol: 0.014, y: 3.88, inkGroup: 'torii_kasagi' });
  tg.add(kasagi);
  const topCap = box(4.78, 0.14, 0.34, capMat, { ol: 0.012, y: 4.08, inkGroup: 'torii_topcap' });
  tg.add(topCap);

  // Mossy stone threshold steps
  tg.add(box(2.8, 0.10, 1.0, toonMat(0xffffff, { map: TEX.mossyStone(0x6b7382, 0x3b6349), steps: 2 }), { ol: 0.01, y: 0.05, inkGroup: 'torii_step' }));
  return tg;
}

/**
 * Builds an environment function compatible with `ENVIRONMENTS` / `registerEnvironment`
 * from a declarative 4-Layer Detailed Scene Blueprint.
 */
export function composeDetailedScene(blueprint) {
  return function buildFromBlueprint(b, overrides = {}) {
    const bp = { ...blueprint, ...overrides };
    const layer1 = bp.layer1_backdrops || [];
    const layer2 = bp.layer2_terrain || {};
    const layer3 = bp.layer3_landmarks || [];
    const layer4 = bp.layer4_dressing || {};

    // ── LAYER 2: Terrain & Winding Path (compute heightFn first so all layers snap to ground!) ──
    let heightFn = () => 0;
    let pathCurve = null;
    const pathCenterX = (z) => {
      if (!pathCurve) return 0;
      const pts = layer2.path?.points || [[0, 6], [0, -35]];
      const z0 = pts[0][1];
      const z1 = pts[pts.length - 1][1];
      const t = Math.max(0, Math.min(1, (z - z0) / Math.max(-1e-4, z1 - z0)));
      return pathCurve.getPointAt(t).x;
    };

    if (layer2.path?.points?.length >= 2) {
      pathCurve = new THREE.CatmullRomCurve3(layer2.path.points.map((p) => new THREE.Vector3(p[0], 0, p[1])));
    }

    if (layer2.kind === 'sculpted_trail') {
      const rel = layer2.relief || {};
      heightFn = DETAIL.makeTrailTerrainHeight({
        pathCenterX,
        flatHalfWidth: rel.flatHalfWidth ?? 2.3,
        bankRise: rel.bankRise ?? 1.75,
        bankSpan: rel.bankSpan ?? 6.5,
        noiseAmp: rel.noiseAmp ?? 0.55,
        slopeZ: rel.slopeZ ?? 0,
        seed: rel.seed ?? 17,
        clearings: rel.clearings || layer4.clearanceZones || [],
      });

      const groundTex = resolveTexture(layer2.groundTex || { type: 'forestFloor' });
      const terrain = DETAIL.sculptedTerrain({
        width: layer2.size ?? 145,
        depth: layer2.size ?? 145,
        segX: 74,
        segZ: 74,
        tile: layer2.tile ?? 3.2,
        material: toonMat(0xffffff, { map: groundTex, steps: 2 }),
        heightFn,
        centerZ: layer2.centerZ ?? -24,
        inkGroup: `${bp.id || 'tpl'}_terrain`,
      });
      b.group.add(terrain);

      if (layer2.path?.points?.length >= 2) {
        const p = layer2.path;
        const pathTex = TEX.cobblePath(p.dirtColor ?? 0x856a58, p.stoneColor ?? 0x6f7787, [1, 1]);
        const wp = DETAIL.windingPath({
          points: p.points,
          width: p.width ?? 2.45,
          segments: p.segments ?? 90,
          material: toonMat(0xffffff, { map: pathTex, steps: 2 }),
          heightFn,
          borderStones: p.borderStones !== false,
          stoneColor: p.stoneColor ?? 0x5c6475,
          mossColor: p.mossColor ?? 0x3b5f45,
          seed: p.seed ?? 19,
          inkGroup: `${bp.id || 'tpl'}_path`,
        });
        b.group.add(wp);
      }
    } else if (layer2.kind === 'flat_ground') {
      b.ground(layer2.size ?? 140, resolveTexture(layer2.groundTex), { tile: layer2.tile ?? 3.0 });
    } else if (layer2.kind === 'interior_room') {
      const rc = layer2.room || {};
      b.room({
        w: rc.w ?? 6.4,
        d: rc.d ?? 6.2,
        h: rc.h ?? 2.9,
        z: rc.z ?? -2.0,
        floor: resolveTexture(rc.floor || { type: 'woodPlanks' }),
        wall: resolveTexture(rc.wall || { type: 'wallpaper' }),
        ceiling: rc.ceiling ?? 0xf8fafc,
        trim: rc.trim ?? 0xf8fafc,
        openings: rc.openings || [],
        floorTile: rc.floorTile ?? 1.6,
        wallTile: rc.wallTile ?? 2.6,
      });
      if (rc.moldings !== false) {
        b.group.add(DETAIL.roomMoldings({
          w: rc.w ?? 6.4,
          d: rc.d ?? 6.2,
          h: rc.h ?? 2.9,
          z: rc.z ?? -2.0,
          trimColor: rc.trim ?? 0xf8fafc,
          beamColor: rc.beamColor ?? 0x5c3e2b,
          beams: rc.beams !== false,
        }));
      }
    }

    const placeOnGround = (obj, x, z, ry = 0, yOff = 0) => {
      b.add(obj, x, heightFn(x, z) + yOff, z, ry);
      return obj;
    };

    // ── LAYER 1: Multi-Depth Parallax Backdrops ─────────────────────────────
    for (const bd of layer1) {
      const { kind, landmark, kindTree, ...rest } = bd;
      if (kind === 'treeline') b.backdrop('treeline', { kind: kindTree || rest.style || 'pine', ...rest });
      else if (kind === 'farLandmarks') b.backdrop('farLandmarks', { kind: landmark || 'radio_tower', ...rest });
      else b.backdrop(kind, rest);
    }

    // ── LAYER 3: Focal Hero Landmarks & Architecture ────────────────────────
    for (const lm of layer3) {
      const [lx, lz] = lm.pos || [0, -8];
      if (lm.kind === 'framing_trees') {
        const xo = lm.xOffset ?? 2.65;
        const fz = lm.z ?? -1.1;
        placeOnGround(DETAIL.detailedTree({ framing: true, leaf: lm.leaf ?? 0x3b6348, trunk: lm.trunk ?? 0x6b4736, size: lm.size ?? 1.38, seed: 401, hangingMoss: Boolean(lm.hangingMoss) }), -xo, fz, 0.26);
        placeOnGround(DETAIL.detailedTree({ framing: true, leaf: lm.leaf ?? 0x3b6348, trunk: lm.trunk ?? 0x6b4736, size: lm.size ?? 1.38, seed: 402, hangingMoss: Boolean(lm.hangingMoss) }), xo, fz, -0.26);
      } else if (lm.kind === 'torii') {
        placeOnGround(buildToriiGate(lm), lx, lz, lm.ry ?? 0);
      } else if (lm.kind === 'signpost') {
        placeOnGround(buildSignpost(lm), lx, lz, lm.ry ?? -0.4);
      } else if (lm.kind === 'campfire') {
        placeOnGround(PROPS.campfire({ intensity: lm.intensity ?? 1.6 }), lx, lz, 0);
      } else if (lm.kind === 'bench') {
        placeOnGround(PROPS.bench({ color: lm.color ?? 0x8b5e3c }), lx, lz, lm.ry ?? 0);
      } else if (lm.kind === 'detailed_building') {
        placeOnGround(DETAIL.detailedBuilding(lm), lx, lz, lm.ry ?? 0);
      } else if (lm.kind === 'vending_machine') {
        placeOnGround(DETAIL.detailedVendingMachine(lm), lx, lz, lm.ry ?? 0);
      } else if (lm.kind === 'utility_line' && Array.isArray(lm.poles)) {
        const builtPoles = [];
        for (const [idx, pSpec] of lm.poles.entries()) {
          const [px, pz, ry = 0] = pSpec;
          const pole = DETAIL.utilityPole({
            h: lm.h ?? 7.4,
            lamp: lm.lamp && idx % 2 === 0,
            lightColor: lm.lightColor ?? 0xffe49e,
            intensity: lm.intensity ?? 1.7,
            transformer: idx % 2 === 1,
          });
          placeOnGround(pole, px, pz, ry);
          builtPoles.push(pole);
        }
        for (let i = 0; i < builtPoles.length - 1; i++) {
          b.group.add(DETAIL.powerLineSpan(builtPoles[i], builtPoles[i + 1], { sag: lm.sag ?? 0.72 }));
        }
      }
    }

    // ── LAYER 4: Micro Set-Dressing & Atmospheric Depth ─────────────────────
    const rng = makeRng(layer4.seed ?? 42);
    const clearances = layer4.clearanceZones || [];
    const isClear = (x, z, minPathDist = 2.0) => {
      if (Math.abs(x - pathCenterX(z)) < minPathDist) return false;
      for (const c of clearances) {
        if (Math.hypot(x - c.x, z - c.z) < (c.r ?? 2.5)) return false;
      }
      return true;
    };

    // Organic scatter trees
    if (layer4.trees) {
      const tc = layer4.trees;
      const count = tc.count ?? 48;
      const palette = tc.leafPalette || [0x2c5242, 0x34614d, 0x244539];
      const trunk = tc.trunk ?? 0x5e3e2f;
      const minD = tc.minDistFromPath ?? 3.5;
      const maxX = tc.maxSpread ?? 22;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = (tc.zMax ?? 4) - rng() * (tc.zSpan ?? 54);
        const x = pathCenterX(z) + side * (minD + rng() * (maxX - minD));
        if (!isClear(x, z, minD * 0.9)) continue;
        const leaf = palette[i % palette.length];
        const sz = (tc.minSize ?? 0.95) + rng() * ((tc.maxSize ?? 1.65) - (tc.minSize ?? 0.95));
        const tree = (tc.kind === 'round' || (tc.kind === 'mixed' && i % 3 === 0))
          ? DETAIL.detailedTree({ leaf, trunk, size: sz, seed: i + 50, hangingMoss: Boolean(tc.hangingMoss) })
          : DETAIL.detailedPine({ leaf, trunk, size: sz, seed: i + 50 });
        placeOnGround(tree, x, z, rng() * Math.PI * 2);
      }
    }

    // Faceted crag boulder clusters
    if (layer4.crags) {
      const cc = layer4.crags;
      const count = cc.count ?? 12;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = 1 - rng() * 24;
        const x = pathCenterX(z) + side * (1.75 + rng() * 4.5);
        if (!isClear(x, z, 1.65)) continue;
        placeOnGround(
          DETAIL.cragRockCluster({ color: cc.color ?? 0x626b7d, moss: cc.moss ?? 0x416b4c, size: 0.72 + rng() * 0.58, seed: i + 80 }),
          x, z, rng() * Math.PI * 2
        );
      }
    }

    // Woodland ferns flanking trail & embankments
    if (layer4.ferns) {
      const fc = layer4.ferns;
      const count = fc.count ?? 24;
      for (let i = 0; i < count; i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = 2.5 - rng() * 22;
        const x = pathCenterX(z) + side * (1.45 + rng() * 3.8);
        if (!isClear(x, z, 1.35)) continue;
        placeOnGround(
          DETAIL.fernCluster({ color: fc.color ?? 0x45754e, size: 0.72 + rng() * 0.55, seed: i + 120 }),
          x, z, rng() * Math.PI * 2
        );
      }
    }

    // Mossy fallen logs
    if (layer4.logs) {
      const lc = layer4.logs;
      for (let i = 0; i < (lc.count ?? 2); i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -3.2 - i * 5.8;
        const x = pathCenterX(z) + side * (2.6 + rng() * 1.4);
        if (!isClear(x, z, 1.9)) continue;
        placeOnGround(DETAIL.fallenLog({ seed: i + 200 }), x, z, side * 0.42);
      }
    }

    // Woodland mushrooms (optionally bioluminescent!)
    if (layer4.mushrooms) {
      const mc = layer4.mushrooms;
      for (let i = 0; i < (mc.count ?? 5); i++) {
        const side = i % 2 === 0 ? -1 : 1;
        const z = -1.5 - rng() * 14;
        const x = pathCenterX(z) + side * (1.55 + rng() * 1.4);
        if (!isClear(x, z, 1.4)) continue;
        placeOnGround(DETAIL.mushroomCluster({ cap: mc.cap ?? 0x38bdf8, glow: Boolean(mc.glow), size: 0.9 + rng() * 0.4, seed: i + 300 }), x, z, rng() * 6);
      }
    }

    // Midground drifting mist ribbons
    for (const [idx, mr] of (layer4.mistRibbons || []).entries()) {
      const [mx, my, mz] = mr.pos || [0, 1.2, -8];
      const ribbon = DETAIL.mistRibbon({
        width: mr.width ?? 14,
        height: mr.height ?? 2.6,
        color: mr.color ?? 0x9cb4d6,
        opacity: mr.opacity ?? 0.38,
        seed: idx + 11,
        drift: mr.drift ?? 0.45,
      });
      ribbon.position.set(mx, heightFn(mx, mz) + my, mz);
      b.group.add(ribbon);
      if (ribbon.userData?.update) b.animators.push(ribbon.userData.update);
    }

    // Stylized diagonal light shafts
    for (const ls of layer4.lightShafts || []) {
      const [sx, sy, sz] = ls.pos || [0, 4.5, -8];
      const shaft = DETAIL.lightShaft({
        width: ls.width ?? 3.0,
        height: ls.height ?? 8.5,
        color: ls.color ?? 0xcfe2ff,
        opacity: ls.opacity ?? 0.18,
        tiltZ: ls.tiltZ ?? 0.28,
      });
      shaft.position.set(sx, sy, sz);
      b.group.add(shaft);
    }

    b.anchors = bp.anchors || { center: [0, 0, -8] };
    return b.finish({
      interior: Boolean(bp.interior),
      defaults: bp.defaults || { sky: 'twilight', weather: 'fireflies', fog: [16, 78] },
      cam: bp.cam || { pos: [0, 1.56, 2.0], look: [0, 1.35, -10] },
      shadow: { center: [0, 0, -6], size: 18 },
    });
  };
}

/**
 * Ready-to-use Detailed Scene Kit Preset Blueprints (copy & customize in any episode!)
 */
export const SCENE_KIT_BLUEPRINTS = {
  twilight_shrine_trail: {
    id: 'twilight_shrine_trail',
    interior: false,
    defaults: { sky: 'twilight', weather: 'fireflies', fog: [16, 78] },
    cam: { pos: [0, 1.56, 2.2], look: [0, 1.45, -10.5] },
    anchors: { gate: [0, 1.8, -9.8], signpost: [1.6, 1.6, -3.1], camp: [-2.1, 0.5, -5.2] },

    layer1_backdrops: [
      { kind: 'mountains', radius: 122, layers: 3, height: 34, color: 0x4c4476, snow: true, seed: 14 },
      { kind: 'treeline', radius: 48, color: 0x26423d, kindTree: 'pine', seed: 9 },
      { kind: 'mistBank', radius: 34, layers: 2, height: 7.5, y: 1.5, opacity: 0.44, color: 0xaab4db },
      { kind: 'farLandmarks', landmark: 'radio_tower', azimuthDeg: 22, radius: 94, y: 12 },
    ],

    layer2_terrain: {
      kind: 'sculpted_trail',
      size: 145,
      groundTex: { type: 'forestFloor', base: 0x355442, moss: 0x4d7353 },
      path: {
        points: [[0, 6], [-0.25, -1.5], [0.42, -9.8], [-0.65, -19.5], [0.35, -33]],
        width: 2.55,
        dirtColor: 0x8d6e5a,
        stoneColor: 0x6f7687,
        borderStones: true,
      },
      relief: {
        flatHalfWidth: 2.35,
        bankRise: 1.95,
        bankSpan: 6.2,
        noiseAmp: 0.62,
        seed: 23,
        clearings: [{ x: 0.42, z: -9.8, r: 3.4 }, { x: -2.1, z: -5.2, r: 2.4 }],
      },
    },

    layer3_landmarks: [
      { kind: 'framing_trees', xOffset: 2.7, z: -1.15, leaf: 0x3b644a, trunk: 0x6b4532, size: 1.42, hangingMoss: true },
      { kind: 'signpost', pos: [1.55, -3.1], ry: -0.42, topText: 'KUIL SENJA • 2100M', bottomText: 'JALUR KERAMAT' },
      { kind: 'campfire', pos: [-2.05, -5.1], intensity: 1.65 },
      { kind: 'torii', pos: [0.42, -9.8], ry: -0.05, color: 0xc22727, lanternColor: 0xfbbf24 },
    ],

    layer4_dressing: {
      seed: 51,
      clearanceZones: [{ x: 0.42, z: -9.8, r: 3.4 }, { x: -2.05, z: -5.1, r: 2.5 }, { x: 1.55, z: -3.1, r: 1.8 }],
      trees: { count: 62, kind: 'mixed', minDistFromPath: 3.4, maxSpread: 22, leafPalette: [0x2a4f40, 0x35614e, 0x244237, 0x456e52], hangingMoss: true },
      crags: { count: 16, color: 0x636c7e, moss: 0x436d4d },
      ferns: { count: 32, color: 0x44754d },
      logs: { count: 3 },
      mushrooms: { count: 7, cap: 0x38bdf8, glow: true },
      mistRibbons: [
        { pos: [-0.2, 1.05, -6.8], width: 13, height: 2.3, opacity: 0.34, color: 0xaab4db },
        { pos: [0.5, 1.45, -14.2], width: 18, height: 3.4, opacity: 0.44, color: 0x9fa9d4 },
      ],
      lightShafts: [
        { pos: [-1.4, 4.6, -7.8], width: 3.4, height: 9.2, opacity: 0.16, color: 0xfde2d4, tiltZ: 0.24 },
      ],
    },
  },
};
