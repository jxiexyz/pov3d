import * as THREE from 'three';
import { registerEnvironment } from '../../src/world/environments.js';
import { DETAIL } from '../../src/world/detail-kit.js';
import { box, cyl, sphere, plane, glowMat } from '../../src/world/props.js';
import { toonMat } from '../../src/utils/toon-materials.js';
import { makeRng } from '../../src/core/noise.js';
import {
  makeStudioCanvasTex,
  makeWatchDialTex,
  buildAlexSteeringHand,
} from '../../src/world/vehicle-cockpit-kit.js';
import {
  makeAirlineFabricTex,
  buildAirlineSeat,
  buildGalleyServiceCart,
  buildPressurizedPlugDoor,
  buildPressureForceArrows,
} from '../../src/world/aircraft-cabin-kit.js';

/**
 * 35,000 FT PRESSURIZED COMMERCIAL AIRLINER EXIT-ROW CABIN (`airliner_exit_cabin`)
 * 100% Pure Ligne Claire Studio 3D Environment:
 *   - Layer 1: Twilight sky + drifting violet/gold cloud deck + swept jet wing + flashing strobe
 *   - Layer 2: Closed curved fuselage cabin, glowing amber aisle LED strips, overhead luggage bins & bulkheads
 *   - Layer 3: Hero beveled aerospace Plug Door + rotating red lever + 3x HD pressurization display + galley cart
 *   - Layer 4: 3D animated outward air-pressure force arrows + sculpted 5-finger Alex MC reach hand
 */

function makeCabinCarpetTex() {
  return makeStudioCanvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#1b2640';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#243356';
    for (let y = 0; y < h; y += 16) {
      for (let x = 0; x < w; x += 16) {
        if (((x + y) / 16) % 2 === 0) ctx.fillRect(x, y, 12, 6);
      }
    }
    ctx.fillStyle = '#38bdf8';
    for (let y = 8; y < h; y += 64) {
      for (let x = 8; x < w; x += 64) ctx.fillRect(x, y, 4, 4);
    }
  }, [6, 16]);
}

function makeTelemetryScreenTex(mode = 'normal') {
  return makeStudioCanvasTex(640, 420, (ctx, w, h) => {
    ctx.fillStyle = '#090f1d';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = mode === 'locked' ? '#38bdf8' : mode === 'runway' ? '#f59e0b' : '#475569';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (mode === 'normal') {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(24, 24, w - 48, 66);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('CABIN PRESSURIZATION STATUS', w / 2, 58);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 72px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('35,000 FT', w / 2, 162);

      // Split PSI cards
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(36, 224, 268, 152);
      ctx.fillRect(336, 224, 268, 152);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '800 26px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('OUTSIDE AIR', 170, 260);
      ctx.fillText('CABIN INSIDE', 470, 260);
      ctx.fillStyle = '#60a5fa';
      ctx.font = '900 54px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('3.5 PSI', 170, 326);
      ctx.fillStyle = '#fde047';
      ctx.fillText('11.8 PSI', 470, 326);
    } else if (mode === 'locked') {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(24, 24, w - 48, 70);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 36px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('PLUG DOOR DIFFERENTIAL ΔP', w / 2, 60);

      ctx.fillStyle = '#fde047';
      ctx.font = '900 94px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('20,000 LBS', w / 2, 186);

      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 38px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ΔP 8.3 PSI  •  10 TONS FORCE', w / 2, 276);

      ctx.fillStyle = '#16a34a';
      ctx.fillRect(92, 320, w - 184, 64);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('PHYSICALLY SEALED', w / 2, 353);
    } else {
      ctx.fillStyle = '#b45309';
      ctx.fillRect(24, 24, w - 48, 66);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ALTITUDE vs DOOR FORCE', w / 2, 58);

      // Top bar: 35,000 FT
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(36, 118, w - 72, 118);
      ctx.fillStyle = '#38bdf8';
      ctx.font = '900 44px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('35,000 FT CRUISE', w / 2, 156);
      ctx.fillStyle = '#fde047';
      ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ΔP 8.3 PSI  →  20,000 LBS LOCKED', w / 2, 206);

      // Bottom bar: 700 FT
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(36, 258, w - 72, 122);
      ctx.fillStyle = '#fca5a5';
      ctx.font = '900 44px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('700 FT APPROACH', w / 2, 298);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('ΔP 0.0 PSI  →  UNPRESSURIZED!', w / 2, 348);
    }
  }, [1, 1], true);
}

function buildExteriorWingAndClouds(rng) {
  const g = new THREE.Group();
  const wingSilver = toonMat(0xcbd5e1, { steps: 2 });
  const wingDark = toonMat(0x475569, { steps: 2 });
  const wingletRed = toonMat(0xe11d48, { steps: 2 });

  // Swept jet wing extending cleanly outside left fuselage windows (x = -2.4 .. -18.5)
  const wing = new THREE.Group();
  wing.position.set(-2.3, 0.88, -2.4);
  const mainSpan = box(16.0, 0.24, 3.6, wingSilver, { x: -8.0, y: 0, z: -1.4, ry: -0.24, inkGroup: 'jet_wing' });
  wing.add(mainSpan);
  // Flap track fairings + upswept red sharklet winglet
  for (const fx of [-4.5, -8.5, -12.5]) {
    wing.add(box(0.32, 0.28, 1.45, wingDark, { x: fx, y: -0.18, z: -0.3 + fx * 0.24, inkGroup: `jet_flap_${fx}` }));
  }
  const winglet = box(0.24, 2.3, 1.8, wingletRed, { x: -15.6, y: 1.05, z: -3.4, rz: 0.22, inkGroup: 'jet_winglet' });
  wing.add(winglet);
  // Under-wing turbofan engine nacelle
  const eng = cyl(0.92, 0.84, 3.2, wingSilver, { x: -4.8, y: -0.82, z: -2.6, rx: Math.PI / 2, inkGroup: 'jet_eng' });
  wing.add(eng);
  const engLip = cyl(0.95, 0.95, 0.26, wingletRed, { x: -4.8, y: -0.82, z: -4.15, rx: Math.PI / 2, inkGroup: 'jet_englip' });
  wing.add(engLip);

  // Flashing wingtip navigation & strobe lights!
  const redNav = sphere(0.18, glowMat(0xef4444, 2.8), { ol: 0 });
  redNav.position.set(-15.5, 2.15, -3.6);
  redNav.userData.noInk = true;
  const whiteStrobe = sphere(0.30, glowMat(0xf8fafc, 3.6), { ol: 0 });
  whiteStrobe.position.set(-15.5, 2.25, -3.2);
  whiteStrobe.userData.noInk = true;
  wing.add(redNav, whiteStrobe);
  g.add(wing);

  // Drifting twilight cloud sea below the wing (pure Ligne Claire stepped puffs!)
  const cloudPuffs = [];
  const cloudMatA = toonMat(0x5b4c82, { steps: 1 });
  const cloudMatB = toonMat(0x88629c, { steps: 1 });
  const cloudGold = toonMat(0xf59e8b, { steps: 1 });
  for (let i = 0; i < 24; i++) {
    const cx = -7 - rng() * 38;
    const cy = -1.2 - rng() * 2.2;
    const cz = 22 - i * 4.6;
    const sc = 2.6 + rng() * 3.4;
    const mat = i % 3 === 0 ? cloudGold : i % 2 === 0 ? cloudMatB : cloudMatA;
    const puff = new THREE.Mesh(new THREE.SphereGeometry(1.0, 10, 8), mat);
    puff.scale.set(sc * 1.4, sc * 0.42, sc * 1.8);
    puff.position.set(cx, cy, cz);
    puff.userData.noInk = true;
    g.add(puff);
    cloudPuffs.push({ mesh: puff, z0: cz });
  }

  const skyBand = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 48),
    new THREE.MeshBasicMaterial({ color: 0x2e1f5e, toneMapped: false })
  );
  skyBand.rotation.y = Math.PI / 2;
  skyBand.position.set(-48, 8, -10);
  skyBand.userData.noInk = true;
  g.add(skyBand);
  const horizonGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(140, 9),
    new THREE.MeshBasicMaterial({ color: 0xf472b6, toneMapped: false })
  );
  horizonGlow.rotation.y = Math.PI / 2;
  horizonGlow.position.set(-47, -1.5, -10);
  horizonGlow.userData.noInk = true;
  g.add(horizonGlow);
  return { group: g, wing, whiteStrobe, redNav, cloudPuffs };
}

export function registerCustomScenes() {
  registerEnvironment('airliner_exit_cabin', (b, o) => {
    const rng = makeRng(35000);

    // ── LAYER 1: Twilight Cloud Deck, Jet Wing & Flashing Strobe Outside Left Windows ──
    const ext = buildExteriorWingAndClouds(rng);
    b.group.add(ext.group);

    // ── LAYER 2: Completely Closed Pressurized Fuselage Cabin (Zero Open Roof / Wall Gaps!) ──
    const cabinCream = toonMat(0xe7ecf4, { steps: 2 });
    const cabinTrim = toonMat(0x94a3b8, { steps: 2 });
    const binMat = toonMat(0xdbe4f0, { steps: 2 });
    const darkBulkhead = toonMat(0x28344a, { steps: 2 });
    const carpetMat = toonMat(0xffffff, { map: makeCabinCarpetTex(), steps: 2 });
    const seatFab = toonMat(0xffffff, { map: makeAirlineFabricTex('#1e3a5f', '#38bdf8'), steps: 2 });
    const seatTrim = toonMat(0x334155, { steps: 2 });
    const seatCloth = toonMat(0xf8fafc, { steps: 1 });

    // Cabin Floor (z = -8.4 .. +4.4, x = -2.05 .. +2.45)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 13.0), carpetMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0.20, 0.0, -2.0);
    floor.userData.inkGroup = 'cab_floor';
    b.group.add(floor);

    // Glowing Amber Floor Emergency Aisle Guide Strips (flanking 1.20m center aisle!)
    for (const ax of [0.06, 1.20]) {
      const strip = box(0.04, 0.012, 12.2, glowMat(0xfde047, 1.7), { x: ax, y: 0.008, z: -2.0, ol: 0 });
      strip.userData.noInk = true;
      b.group.add(strip);
    }

    // Closed Curved Ceiling Vault + Structural Rib Arches + Warm Amber Indirect LED Cove Lighting!
    b.group.add(box(4.65, 0.14, 13.2, cabinCream, { x: 0.20, y: 2.54, z: -2.0, inkGroup: 'cab_ceiling' }));
    // Slanted upper fuselage shoulder panels connecting side walls seamlessly to ceiling
    b.group.add(box(0.55, 0.14, 13.0, cabinCream, { x: -1.80, y: 2.34, z: -2.0, rz: 0.52, inkGroup: 'cab_cove_l' }));
    b.group.add(box(0.55, 0.14, 13.0, cabinCream, { x:  2.20, y: 2.34, z: -2.0, rz: -0.52, inkGroup: 'cab_cove_r' }));

    for (const cx of [-0.15, 1.38]) {
      const cove = box(0.06, 0.04, 12.4, glowMat(0xfef3c7, 1.7), { x: cx, y: 2.44, z: -2.0, ol: 0 });
      cove.userData.noInk = true;
      b.group.add(cove);
    }

    // Sculpted Overhead Luggage Bins on BOTH Left & Right Sides (leaving center aisle open 0.05..1.20!)
    b.group.add(box(1.12, 0.42, 12.4, binMat, { x: -1.36, y: 2.20, z: -2.0, inkGroup: 'cab_bins_l' }));
    b.group.add(box(1.10, 0.42, 12.4, binMat, { x:  1.86, y: 2.20, z: -2.0, inkGroup: 'cab_bins_r' }));
    // Metallic overhead bin latch handles + structural divider ribs every 1.35m
    for (let z = -7.6; z <= 3.6; z += 1.35) {
      b.group.add(box(4.5, 0.07, 0.08, cabinTrim, { x: 0.20, y: 2.45, z, inkGroup: `cab_rib_${z}` }));
      b.group.add(box(0.06, 0.04, 0.26, seatTrim, { x: -0.78, y: 2.02, z, inkGroup: `cab_bl_${z}` }));
      b.group.add(box(0.06, 0.04, 0.26, seatTrim, { x:  1.30, y: 2.02, z, inkGroup: `cab_br_${z}` }));
    }

    // Right Fuselage Wall (solid interior sidewall with illuminated window shades)
    b.group.add(box(0.14, 2.35, 13.0, cabinCream, { x: 2.44, y: 1.18, z: -2.0, inkGroup: 'cab_wall_r' }));
    for (const wz of [1.45, 0.20, -1.15, -2.55, -3.85, -5.15, -6.45]) {
      b.group.add(box(0.05, 0.48, 0.36, cabinTrim, { x: 2.36, y: 1.24, z: wz, inkGroup: `rwin_${wz}` }));
      const shade = plane(0.28, 0.40, new THREE.MeshBasicMaterial({ color: 0x3b2d59, toneMapped: false }), { ol: 0 });
      shade.rotation.y = -Math.PI / 2;
      shade.position.set(2.33, 1.24, wz);
      shade.userData.noInk = true;
      b.group.add(shade);
    }

    // Left Fuselage Wall (REAL cutouts for open twilight windows + Plug Door bay at z = -1.72..-0.58!)
    // Lower fuselage dado sill running continuously below windows (y = 0..0.96)
    b.group.add(box(0.16, 0.98, 13.0, cabinCream, { x: -1.98, y: 0.49, z: -2.0, inkGroup: 'cab_lw_bot' }));
    // Upper header running continuously above windows (y = 1.56..2.32)
    b.group.add(box(0.16, 0.76, 13.0, cabinCream, { x: -1.98, y: 1.94, z: -2.0, inkGroup: 'cab_lw_top' }));
    // Solid wall piers BETWEEN windows (leaving real open cutouts at z = +0.25, -2.55, -3.85, -5.15, -6.45!)
    const pierSpans = [
      [1.0, 4.4],
      [-0.58, -0.08],
      [-2.22, -1.72],
      [-3.52, -2.88],
      [-4.82, -4.18],
      [-6.12, -5.48],
      [-8.40, -6.78],
    ];
    pierSpans.forEach(([z0, z1], idx) => {
      const d = Math.abs(z1 - z0);
      const zm = (z0 + z1) * 0.5;
      b.group.add(box(0.16, 0.62, d, cabinCream, { x: -1.98, y: 1.26, z: zm, inkGroup: `cab_lpier_${idx}` }));
    });
    // Rounded metallic oval window bezels around each REAL open left window (revealing twilight wing & clouds!)
    for (const wz of [0.25, -2.55, -3.85, -5.15, -6.45]) {
      b.group.add(box(0.18, 0.06, 0.68, cabinTrim, { x: -1.95, y: 0.96, z: wz, inkGroup: `lwb_b_${wz}` }));
      b.group.add(box(0.18, 0.06, 0.68, cabinTrim, { x: -1.95, y: 1.56, z: wz, inkGroup: `lwb_t_${wz}` }));
      b.group.add(box(0.18, 0.60, 0.06, cabinTrim, { x: -1.95, y: 1.26, z: wz - 0.34, inkGroup: `lwb_f_${wz}` }));
      b.group.add(box(0.18, 0.60, 0.06, cabinTrim, { x: -1.95, y: 1.26, z: wz + 0.34, inkGroup: `lwb_r_${wz}` }));
    }

    // Closed Forward Cabin Bulkhead (Cockpit Armored Door + Warm Galley Arch at z = -8.2)
    b.group.add(box(4.6, 2.55, 0.20, darkBulkhead, { x: 0.20, y: 1.28, z: -8.2, inkGroup: 'cab_fwd_bulk' }));
    b.group.add(box(0.92, 1.98, 0.10, cabinTrim, { x: 0.62, y: 1.00, z: -8.08, inkGroup: 'cab_cockpit_door' }));
    const galleySign = box(0.70, 0.16, 0.06, glowMat(0x38bdf8, 1.4), { x: 0.62, y: 2.15, z: -8.06, ol: 0 });
    galleySign.userData.noInk = true;
    b.group.add(galleySign);

    // Closed Aft Cabin Bulkhead (z = +4.2)
    b.group.add(box(4.6, 2.55, 0.20, darkBulkhead, { x: 0.20, y: 1.28, z: 4.2, inkGroup: 'cab_aft_bulk' }));

    // ── Passenger Seat Banks (Exact `pose: 'sit'` Clearance!) ──
    // Exit Row 14 Left: Alex (14A at x=-1.25, z=0.25) + Chloe (14B at x=-0.52, z=0.22)
    b.group.add(buildAirlineSeat(-1.25, 0.25, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: 's14a' }));
    b.group.add(buildAirlineSeat(-0.52, 0.22, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: 's14b' }));
    // Aft Left Row 15
    b.group.add(buildAirlineSeat(-1.25, 1.65, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: 's15a' }));
    b.group.add(buildAirlineSeat(-0.52, 1.65, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: 's15b' }));
    // Forward Left Rows (leaving wide 1.6m Exit Row vestibule from z = -0.35..-2.05!)
    for (const [ri, rz] of [[-2.65, 13], [-3.95, 12], [-5.25, 11], [-6.55, 10]].map((v, i) => [v[1], v[0]])) {
      b.group.add(buildAirlineSeat(-1.25, rz, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: `sl${ri}a` }));
      b.group.add(buildAirlineSeat(-0.52, rz, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: `sl${ri}b` }));
    }
    // Right Seat Bank (across 1.20m center aisle -> x = +1.56 & +2.16)
    for (const [ri, rz] of [[15, 1.65], [14, 0.22], [13, -1.15], [12, -2.65], [11, -3.95], [10, -5.25], [9, -6.55]]) {
      b.group.add(buildAirlineSeat(1.56, rz, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: `sr${ri}c` }));
      b.group.add(buildAirlineSeat(2.14, rz, { fabricMat: seatFab, trimMat: seatTrim, whiteMat: seatCloth, tag: `sr${ri}d` }));
    }

    // ── LAYER 3: HERO BEVELED PLUG DOOR, TELEMETRY DISPLAY, GALLEY CART & 3D FORCE ARROWS ──
    const plugDoor = buildPressurizedPlugDoor();
    plugDoor.group.position.set(-1.92, 0.0, -1.15);
    b.group.add(plugDoor.group);

    // Wall-mounted 3x HD Cabin Pressurization Telemetry Screen beside plug door!
    const screenFrame = box(0.08, 0.56, 0.80, darkBulkhead, { x: -1.88, y: 1.50, z: -0.22, ry: 0.22, inkGroup: 'cab_tel_frame' });
    b.group.add(screenFrame);
    const panelPlates = {};
    for (const mode of ['normal', 'locked', 'runway']) {
      const p = plane(0.72, 0.48, new THREE.MeshBasicMaterial({ map: makeTelemetryScreenTex(mode), toneMapped: false }), { ol: 0 });
      p.position.set(-1.82, 1.50, -0.22);
      p.rotation.y = Math.PI / 2 + 0.22;
      p.userData.noInk = true;
      p.visible = mode === 'normal';
      b.group.add(p);
      panelPlates[mode] = p;
    }

    // 3D Animated Outward Air-Pressure Force Arrows (visualize 8.3 PSI / 20,000 LBS pushing outward!)
    const pressureArrows = buildPressureForceArrows();
    pressureArrows.position.set(-1.74, 0.0, -1.15);
    pressureArrows.visible = false;
    pressureArrows.userData.noCollider = true; // Holographic physics force visualizer
    b.group.add(pressureArrows);

    // Animated Stainless-Steel Galley Service Cart (rolls cleanly down x = +0.64 center aisle!)
    const galleyCart = buildGalleyServiceCart({ stripeColor: 0x2563eb });
    galleyCart.position.set(0.64, 0.0, -6.60);
    b.group.add(galleyCart);
    // Register explicit solid collider for the rolling galley cart!
    b.collider('galleyCart', galleyCart, { kind: 'obstacle', shrink: [0.04, 0.04, 0.04] });

    // ── LAYER 4: Sculpted 5-Finger Alex MC Left Reach Hand (Grabs the Red Plug Door Lever!) ──
    const sleeveMat = toonMat(0x262d42, { steps: 2 });
    const cuffMat = toonMat(0x181d2b, { steps: 2 });
    const skinMat = toonMat(0xf2c6a0, { steps: 2 });
    const stitchAmber = toonMat(0xf97316, { steps: 1 });
    const creamStripe = toonMat(0xfef3c7, { steps: 1 });
    const watchDialTex = makeWatchDialTex();

    const alexReachHand = buildAlexSteeringHand(-1, {
      skinMat, sleeveMat, cuffMat, stripeOrange: stitchAmber, stripeCream: creamStripe, watchDialTex,
    });
    alexReachHand.position.set(-1.46, 1.00, -0.45);
    alexReachHand.rotation.set(0.18, 0.58, -0.15);
    alexReachHand.visible = false;
    alexReachHand.userData.noCollider = true; // POV hand rig
    b.group.add(alexReachHand);

    // Warm Cabin Fill Lights (soft twilight golden-amber interior + cool twilight sky spill from windows!)
    const mainFill = new THREE.PointLight(0xffdfba, 1.35, 9.0, 1.3);
    mainFill.position.set(0.2, 2.25, -0.5);
    b.group.add(mainFill);

    const doorSpot = new THREE.PointLight(0xdbeafe, 1.15, 5.5, 1.3);
    doorSpot.position.set(-1.1, 1.85, -1.0);
    b.group.add(doorSpot);

    const aisleWarm = new THREE.PointLight(0xffd29d, 1.10, 10.0, 1.3);
    aisleWarm.position.set(0.6, 2.20, -4.5);
    b.group.add(aisleWarm);

    // Expose named animatable props for beat.animate (100% deterministic!)
    b.props = {
      doorLever: plugDoor.leverPivot,
      pressureArrows,
      panelNormal: panelPlates.normal,
      panelLocked: panelPlates.locked,
      panelRunway: panelPlates.runway,
      galleyCart,
      alexReachHand,
    };

    // Pure deterministic continuous animations (drifting clouds + jet wingtip strobe + subtle cabin vibration!)
    b.animators.push((t) => {
      // Clouds drift smoothly aft (+Z) at cruising jet speed
      for (const c of ext.cloudPuffs) {
        let z = c.z0 + ((t * 9.5) % 110);
        if (z > 24) z -= 110;
        c.mesh.position.z = z;
      }
      // Authentic double-flash white aviation wingtip strobe every 1.4s!
      const cyc = t % 1.4;
      const strobeOn = (cyc < 0.08) || (cyc > 0.18 && cyc < 0.25);
      ext.whiteStrobe.visible = strobeOn;
      // Subtle aerodynamic wing flex at 35,000 ft
      ext.wing.rotation.z = Math.sin(t * 2.4) * 0.009;
      // Rhythmic outward pulse on 3D pressure arrows when visible
      if (pressureArrows.visible) {
        const pulse = Math.sin(t * 7.5) * 0.055;
        pressureArrows.position.x = -1.72 + pulse;
      }
    });

    b.anchors = {
      plugDoor: [-1.82, 1.10, -1.15],
      doorLever: [-1.72, 1.02, -0.93],
      cabinPanel: [-1.82, 1.50, -0.22],
      windowWing: [-2.40, 1.24, -2.55],
      chloeSeat: [-0.52, 1.08, 0.22],
      aisleSpot: [0.62, 1.35, -1.15],
    };

    return b.finish({
      interior: true,
      defaults: { sky: 'twilight', weather: null, fog: [24, 140] },
      cam: { pos: [-1.25, 1.24, 0.25], look: [-1.72, 1.08, -1.05] },
    });
  }, 'twilight');
}
