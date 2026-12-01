# 02 — 4-Layer Detailed Scene Kit (`sceneKit` + `DETAIL` + `BACKDROPS`)

Use this guide whenever you want a **custom, non-generic 3D background** without writing raw Three.js boilerplate.

## How to Use Declarative 4-Layer `sceneKit`

Pass a blueprint object directly in `episode.world` or any `beat.world`:

```js
world: { sceneKit: MY_BLUEPRINT }
```

Or register it globally for reuse across episodes:
```js
import { registerEnvironment } from '../../src/world/environments.js';
registerEnvironment('my_custom_env', MY_BLUEPRINT, 'twilight');
```

## Complete 4-Layer Blueprint Schema

```js
const MY_BLUEPRINT = {
  id: 'my_twilight_shrine',
  interior: false,
  defaults: { sky: 'twilight', weather: 'fireflies', fog: [16, 78] },
  cam: { pos: [0, 1.56, 2.2], look: [0, 1.45, -10.5] },
  anchors: { gate: [0.35, 1.7, -9.8], signpost: [1.55, 1.6, -3.1] },

  // ── LAYER 1: Sky & Multi-Depth Parallax Backdrops ──
  layer1_backdrops: [
    // 2-tone sculpted alpine peaks with lit/shadow slopes, ridge seams & valley mist
    { kind: 'mountains', radius: 122, layers: 3, height: 34, color: 0x4c4476, snow: true, mist: 0.52, seed: 14 },
    // Continuous serrated conifer or broadleaf treeline wall (zero floating triangles)
    { kind: 'treeline', radius: 48, color: 0x26423d, kindTree: 'pine', seed: 9 },
    // Drifting translucent atmospheric valley fog rings
    { kind: 'mistBank', radius: 34, layers: 2, height: 7.5, y: 1.5, opacity: 0.44, color: 0xaab4db },
    // Distant storytelling landmarks: 'radio_tower' (blinking beacon) | 'village_lights'
    { kind: 'farLandmarks', landmark: 'radio_tower', azimuthDeg: 21, radius: 94, y: 12 },
    // Also available: { kind: 'skyline', radius: 105, count: 80, minH: 20, maxH: 64, litRatio: 0.5 }
    //                 { kind: 'hills', radius: 84, color: 0x6ea85e, height: 9 }
    //                 { kind: 'ocean', z0: -78, radius: 75 }
  ],

  // ── LAYER 2: Sculpted Terrain, Winding Path, or Interior Room ──
  layer2_terrain: {
    kind: 'sculpted_trail', // 'sculpted_trail' | 'flat_ground' | 'interior_room'
    size: 145,
    groundTex: { type: 'forestFloor', base: 0x355442, moss: 0x4d7353 },
    // Available texture types: 'forestFloor', 'cobblePath', 'wetAsphalt', 'mossyStone',
    // 'grass', 'sand', 'pavers', 'woodPlanks', 'wallpaper', 'brick'
    path: {
      points: [[0, 6], [-0.22, -1.5], [0.35, -9.8], [-0.62, -19.5], [0.35, -33]],
      width: 2.55,
      dirtColor: 0x8d6e5a,
      stoneColor: 0x6f7687,
      borderStones: true,
    },
    relief: {
      flatHalfWidth: 2.35,  // Flat corridor around path center
      bankRise: 1.95,       // Side embankment rise height
      bankSpan: 6.2,        // Horizontal transition width into hills
      noiseAmp: 0.62,
      seed: 23,
      clearings: [{ x: 0.35, z: -9.8, r: 3.4 }, { x: -2.05, z: -5.1, r: 2.5 }],
    },
  },

  // ── LAYER 3: Focal Hero Landmarks (auto-snap to terrain height!) ──
  layer3_landmarks: [
    { kind: 'framing_trees', xOffset: 2.7, z: -1.15, leaf: 0x3b644a, trunk: 0x6b4532, size: 1.42, hangingMoss: true },
    { kind: 'signpost', pos: [1.55, -3.1], ry: -0.42, topText: 'KUIL SENJA • 2100M', bottomText: 'JALUR KERAMAT' },
    { kind: 'campfire', pos: [-2.05, -5.1], intensity: 1.65 },
    { kind: 'torii', pos: [0.35, -9.8], ry: -0.05, color: 0xc22727, lanternColor: 0xfbbf24 },
    // Urban landmarks also supported:
    // { kind: 'detailed_building', pos: [-12, -10], ry: Math.PI/2, w: 7, h: 14, d: 6, color: 0x7c8699, accent: 0xdc2626 }
    // { kind: 'utility_line', poles: [[-5.6, 2], [-5.6, -12], [-5.6, -26]], lamp: true, sag: 0.72 }
    // { kind: 'vending_machine', pos: [5.5, -8], ry: -Math.PI/2, color: 0xdc2626 }
    // { kind: 'bench', pos: [-2.2, -6], ry: Math.PI/2 }
  ],

  // ── LAYER 4: Micro Set-Dressing & Atmospheric Depth ──
  layer4_dressing: {
    seed: 51,
    // Automatic exclusion zones so trees/rocks never block actors, paths, or focal landmarks!
    clearanceZones: [{ x: 0.35, z: -9.8, r: 3.4 }, { x: -2.05, z: -5.1, r: 2.5 }, { x: 1.55, z: -3.1, r: 1.8 }],
    trees: { count: 62, kind: 'mixed', minDistFromPath: 3.4, maxSpread: 22, leafPalette: [0x2a4f40, 0x35614e, 0x244237], hangingMoss: true },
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
};
```

## Interior Blueprint Example (`kind: 'interior_room'`)

```js
layer2_terrain: {
  kind: 'interior_room',
  room: {
    w: 7, d: 6.5, h: 2.9, z: -2.2,
    floor: { type: 'woodPlanks', base: 0xb88458 },
    wall: { type: 'wallpaper', color: 0xf5ebd9, accent: 0xe2d2b5, style: 'wainscot' },
    trim: 0xf8fafc,
    beamColor: 0x5c3e2b,
    moldings: true, // Auto crown molding + corner pilasters + overhead rafters
    beams: true,
    openings: [
      { side: 'n', at: 0, w: 2.4, h: 1.5, y: 0.85, kind: 'window', curtains: 0xd97706 },
    ],
  },
}
```

## Direct JS Kit Exports (`src/world/detail-kit.js`)

If writing a custom builder function via `registerEnvironment(name, (b, opts) => { ... })`, import `DETAIL` from `src/world/detail-kit.js`:
- **Grounding & Atmosphere:** `DETAIL.groundShadow`, `DETAIL.mistRibbon`, `DETAIL.lightShaft`
- **Terrain:** `DETAIL.makeTrailTerrainHeight`, `DETAIL.sculptedTerrain`, `DETAIL.windingPath`
- **Nature:** `DETAIL.detailedPine` (5-tier scalloped), `DETAIL.detailedTree` (3-tone + hanging moss), `DETAIL.cragRockCluster`, `DETAIL.fernCluster`, `DETAIL.fallenLog`, `DETAIL.mushroomCluster`
- **Urban:** `DETAIL.detailedBuilding` (storefront + awning + balconies + AC + drainpipe + rooftop props), `DETAIL.utilityPole`, `DETAIL.powerLineSpan`, `DETAIL.detailedVendingMachine`, `DETAIL.STREET_PROPS` (`fireHydrant`, `bollard`, `manhole`, `puddle`, `roadSign`)
- **Interior:** `DETAIL.roomMoldings`, `DETAIL.pleatedCurtains`, `DETAIL.framedArtwork`, `DETAIL.acSplitUnit`, `DETAIL.wallShelf`, `DETAIL.tableClutter`
