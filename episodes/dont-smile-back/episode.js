export default {
  id: 'dont-smile-back',
  stageId: 'dont-smile-back',
  title: "Don't Smile Back — Midnight Metro POV Horror",
  duration: 61.60,
  postProcess: {
    fisheye: 0.42,
    zoom: 1.0,
  },
  beats: [
    // 1. HOOK (0.00 - 5.35s): Look across at normal guy + gray woman -> pan left to Girl in Yellow Hat!
    {
      id: 'b01_hook_warning',
      start: 0.0,
      end: 5.35,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'normal_down',
      girlMode: 'beside_mc',
      girlUrgent: false,
      crowdStaring: false,
      guardVisible: false,
      vignette: 0.14,
      povCam: {
        startPos: [-0.28, 1.56, 0.62],
        endPos: [-0.08, 1.54, 0.35],
        startLook: [1.24, 1.16, 0.72],
        endLook: [-0.42, 1.04, 1.25],
        fov: 94,
        easing: 'easeInOutCubic',
      },
      captions: [
        { start: 0.15, end: 2.35, text: "Hey. Don't look across from you." },
        { start: 2.35, end: 5.20, text: "Whatever you do, *don't smile back.*" },
      ],
    },

    // 2. MC CONFUSED (5.35 - 6.75s): "Wait, what?" -> pans back to green-jacket guy
    {
      id: 'b02_mc_huh',
      start: 5.35,
      end: 6.75,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'normal_down',
      girlMode: 'beside_mc',
      vignette: 0.14,
      povCam: {
        startPos: [-0.08, 1.54, 0.35],
        endPos: [-0.28, 1.56, 0.64],
        startLook: [-0.42, 1.04, 1.25],
        endLook: [1.24, 1.18, 0.72],
        fov: 92,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.05, end: 1.25, text: 'Wait, what?' },
      ],
    },

    // 3. VISUAL PROOF — INSTANT INFECTION (6.75 - 9.45s): Green-jacket guy smiles politely -> SNAPS GRAY + RED EYES!
    {
      id: 'b03_instant_infection',
      start: 6.75,
      end: 9.45,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'infecting',
      girlMode: 'beside_mc',
      vignette: 0.20,
      povCam: {
        startPos: [-0.28, 1.56, 0.64],
        endPos: [-0.22, 1.54, 0.68],
        startLook: [1.24, 1.18, 0.72],
        endLook: [1.24, 1.20, 0.72],
        fov: 90,
        easing: 'easeOutCubic',
      },
      captions: [],
    },

    // 4. GIRL CONFIRMS (9.45 - 12.85s): "See? It spreads the second you react." (Real audio lip-sync!)
    {
      id: 'b04_girl_see',
      start: 9.45,
      end: 12.85,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      vignette: 0.18,
      povCam: {
        startPos: [-0.15, 1.54, 0.52],
        endPos: [-0.08, 1.54, 0.35],
        startLook: [0.35, 1.10, 0.95],
        endLook: [-0.42, 1.04, 1.25],
        fov: 96,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.10, end: 1.15, text: 'See?' },
        { start: 1.15, end: 3.30, text: 'It *spreads* the second you react.' },
      ],
    },

    // 5. CRITICAL FORESHADOWING (12.85 - 15.70s): MC glances front -> DRIVER CAB WINDOW IS COMPLETELY EMPTY!
    {
      id: 'b05_empty_cab_clue',
      start: 12.85,
      end: 15.70,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      guardVisible: false, // EMPTY CAB CLUE!
      vignette: 0.18,
      povCam: {
        startPos: [-0.08, 1.55, 0.32],
        endPos: [-0.05, 1.56, 0.28],
        startLook: [0.55, 1.35, -3.5],
        endLook: [0.0, 1.48, -8.6],
        fov: 94,
        easing: 'easeInOutCubic',
      },
      captions: [
        { start: 0.25, end: 2.65, text: 'Wait... is this some kind of prank?' },
      ],
    },

    // 6. FULL FROZEN CAR (15.70 - 20.45s): Pan back down crowded aisle of gray frozen riders!
    {
      id: 'b06_crowd_back_car',
      start: 15.70,
      end: 20.45,
      trainSpeed: 0.9,
      stationMode: 'tunnel',
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      crowdStaring: false,
      vignette: 0.20,
      povCam: {
        startPos: [-0.05, 1.56, 0.32],
        endPos: [-0.08, 1.55, 0.35],
        startLook: [-0.25, 1.25, 4.8],
        endLook: [-0.36, 1.14, 2.2],
        fov: 96,
        easing: 'easeInOutCubic',
      },
      captions: [
        { start: 0.20, end: 2.65, text: "Nobody's moved for *four stops.*" },
        { start: 2.65, end: 4.65, text: "It's just *us* now." },
      ],
    },

    // 7. CENTRAL STATION ARRIVAL (20.45 - 23.50s): Doors slide OPEN -> Red-Coat Figure outside on platform!
    {
      id: 'b07_central_doors_open',
      start: 20.45,
      end: 23.50,
      trainSpeed: 0.15,
      stationMode: 'arriving',
      doorAnim: 'open',
      redCoatClose: false,
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      vignette: 0.16,
      povCam: {
        startPos: [-0.08, 1.55, 0.25],
        endPos: [-0.04, 1.55, -0.35],
        startLook: [1.65, 1.32, -1.65],
        endLook: [3.2, 1.36, -1.85],
        fov: 94,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.60, end: 2.95, text: "*Central Station!* Let's get off!" },
      ],
    },

    // 8. DON'T LOOK! (23.50 - 27.10s): Girl raises warning hands shouting -> MC pitches head DOWN away from eyes!
    {
      id: 'b08_girl_dont_look',
      start: 23.50,
      end: 27.10,
      trainSpeed: 0.0,
      stationMode: 'stopped',
      doorOpen: 1.0,
      redCoatClose: false,
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      girlUrgent: true,
      girlGesture: 'warn_hands',
      vignette: 0.24,
      povCam: {
        startPos: [-0.04, 1.55, -0.25],
        endPos: [-0.06, 1.52, -0.10],
        startLook: [-0.42, 0.92, 0.95],
        endLook: [-0.36, 0.85, 1.15],
        fov: 98,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.10, end: 1.15, text: "*Don't look!*" },
        { start: 1.15, end: 3.45, text: 'There are way more *outside.*' },
      ],
    },

    // 9. RED COAT PRESSED ON GLASS (27.10 - 30.15s): Doors shut -> Red-Coat teleported RIGHT AGAINST THE GLASS!
    {
      id: 'b09_red_coat_glass',
      start: 27.10,
      end: 30.15,
      trainSpeed: 0.0,
      stationMode: 'stopped',
      doorAnim: 'close',
      redCoatClose: true,
      armMode: 'hold_strap',
      victimState: 'infected_pair',
      girlMode: 'beside_mc',
      vignette: 0.25,
      povCam: {
        startPos: [-0.06, 1.54, -0.10],
        endPos: [-0.04, 1.55, -0.25],
        startLook: [1.55, 1.38, -1.75],
        endLook: [1.95, 1.48, -1.85],
        fov: 92,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.75, end: 2.85, text: "He's *closer* than before." },
      ],
    },

    // 10. DIEGETIC PHONE ALERT + BEHIND-PHONE HEAD SNAP (30.15 - 34.15s)!
    {
      id: 'b10_phone_alert_snap',
      start: 30.15,
      end: 34.15,
      trainSpeed: 1.0,
      stationMode: 'departing',
      doorOpen: 0.0,
      ledEnd: true,
      armMode: 'phone_closeup',
      phoneAlert: true,
      victimState: 'snap_at_camera',
      girlMode: 'beside_mc',
      vignette: 0.20,
      povCam: {
        startPos: [-0.22, 1.54, 0.68],
        endPos: [-0.22, 1.54, 0.68],
        startLook: [1.24, 1.22, 0.72],
        endLook: [1.24, 1.26, 0.72],
        fov: 88,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 1.00, end: 3.10, text: 'Across the *whole city?*' },
      ],
    },

    // 11. EVERYONE IS STARING (34.15 - 38.65s)
    {
      id: 'b11_everyone_staring',
      start: 34.15,
      end: 38.65,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'phone_closeup',
      phoneAlert: true,
      phoneAlreadyUp: true,
      victimState: 'stare_at_camera',
      girlMode: 'beside_mc',
      crowdStaring: true,
      vignette: 0.26,
      povCam: {
        startPos: [-0.22, 1.54, 0.68],
        endPos: [-0.24, 1.54, 0.70],
        startLook: [1.24, 1.26, 0.72],
        endLook: [1.18, 1.28, 0.78],
        fov: 86,
        easing: 'easeInOutCubic',
      },
      captions: [
        { start: 0.15, end: 1.45, text: "*Don't move.*" },
        { start: 1.45, end: 4.35, text: 'Every single one is *staring* at us.' },
      ],
    },

    // 12. THE BLINK TELEPORT! (38.65 - 43.20s): Pan to full aisle -> BLACK EYELID BLINK -> CROWD TELEPORTS CLOSER!
    {
      id: 'b12_blink_teleport',
      start: 38.65,
      end: 43.20,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'hold_strap',
      victimState: 'stare_at_camera',
      girlMode: 'beside_mc',
      girlUrgent: true,
      girlGesture: 'point_front',
      crowdStaring: true,
      crowdAdvance: 0.0,
      blinkAt: 0.65,
      crowdAdvanceAfterBlink: 2.35,
      vignette: 0.30,
      povCam: {
        startPos: [-0.08, 1.55, 0.32],
        endPos: [-0.08, 1.54, 0.10],
        startLook: [-0.05, 1.38, 4.6],
        endLook: [-0.05, 1.38, 3.2],
        fov: 96,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 1.00, end: 3.65, text: "They only move when *you aren't looking!*" },
        { start: 3.65, end: 4.45, text: '*Run!*' },
      ],
    },

    // 13. SPRINT TO FRONT CAB (43.20 - 47.20s): ZERO teleported girl ahead! Guard waving + lip-syncing behind glass!
    {
      id: 'b13_sprint_guard_cab',
      start: 43.20,
      end: 47.20,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'sprint_run', // Natural running edge arm pump (no phantom strap, no floating center egg!)
      sprintBob: true,
      guardVisible: true,
      girlMode: 'hidden_behind', // Running right behind MC — ZERO teleported tiny girl ahead!
      crowdStaring: true,
      crowdAdvance: 4.5,
      vignette: 0.24,
      povCam: {
        startPos: [0.0, 1.52, -1.8],
        endPos: [0.0, 1.52, -6.25],
        startLook: [0.0, 1.48, -8.8],
        endLook: [0.0, 1.52, -9.2],
        fov: 94,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.55, end: 2.25, text: '*Over here!*' },
        { start: 2.25, end: 3.90, text: "Inside the cab, *you'll be safe!*" },
      ],
    },

    // 14. GIRL RUNS UP BESIDE MC AT FRONT CAB (47.20 - 51.45s): Enters smoothly from behind-left warning about empty cab!
    {
      id: 'b14_girl_cab_empty',
      start: 47.20,
      end: 51.45,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'front_stand', // Standing by cab door — no phantom strap!
      guardVisible: true,
      girlMode: 'run_up_beside', // Runs up logically from behind-left to stop beside MC!
      girlUrgent: true,
      crowdStaring: true,
      crowdAdvance: 5.2,
      vignette: 0.26,
      povCam: {
        startPos: [0.02, 1.48, -6.15],
        endPos: [0.02, 1.50, -6.25],
        startLook: [-0.52, 0.98, -7.28],
        endLook: [-0.04, 1.46, -9.20],
        fov: 92,
        easing: 'easeInOutCubic',
      },
      captions: [
        { start: 0.10, end: 1.05, text: '*Stop!*' },
        { start: 1.05, end: 4.10, text: 'That cab was *completely empty* a minute ago!' },
      ],
    },

    // 15a. GUARD SHOUTS + SPIN BACK + LIGHT FLICKER CROWD TELEPORT (51.45 - 53.15s)
    {
      id: 'b15a_flicker_crowd',
      start: 51.45,
      end: 53.15,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'front_stand',
      guardVisible: true,
      girlMode: 'side_door_reach', // Girl already stepping aside toward right wall/door (out of aisle path!)
      girlUrgent: true,
      crowdStaring: true,
      crowdAdvance: 6.4,
      flickerAt: 0.90, // Fluorescent lights cut OFF at 52.35s -> crowd leaps forward!
      crowdAdvanceAfterFlicker: 8.1,
      vignette: 0.34,
      povCam: {
        startPos: [0.0, 1.50, -6.35],
        endPos: [0.0, 1.50, -6.45],
        startLook: [0.0, 1.40, -2.0],
        endLook: [0.0, 1.40, -2.2],
        fov: 96,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.10, end: 1.65, text: '*Hurry up!* Open it!' },
      ],
    },

    // 15b. TURN SIDEWAYS TO GIRL — "GRAB MY HAND!" (53.15 - 56.60s): 100% CLEAN, ZERO ZOMBIES BEHIND HER FACE!
    {
      id: 'b15b_girl_grab_hand',
      start: 53.15,
      end: 56.60,
      trainSpeed: 1.0,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'reach_hand', // MC's 3D right arm reaches hesitantly toward her hand!
      guardVisible: true,
      girlMode: 'side_door_reach', // Facing MC cleanly against the side wall/window — NO zombies popping in!
      girlUrgent: true,
      crowdStaring: true,
      crowdAdvance: 8.1,
      vignette: 0.24,
      povCam: {
        startPos: [-0.36, 1.44, -6.35],
        endPos: [-0.28, 1.42, -6.30],
        startLook: [0.72, 1.06, -5.95],
        endLook: [0.72, 1.04, -5.95],
        fov: 88,
        easing: 'easeOutCubic',
      },
      captions: [
        { start: 0.0, end: 1.65, text: '*Close your eyes!*' },
        { start: 1.65, end: 3.40, text: "Grab my hand, *I'll lead you out!*" },
      ],
    },

    // 16. INTERACTIVE CLIFFHANGER A vs B CHOICE SCREEN (56.60 - 61.60s)
    {
      id: 'b16_choice_cliffhanger',
      start: 56.60,
      end: 61.60,
      trainSpeed: 0.2,
      stationMode: 'tunnel',
      ledEnd: true,
      armMode: 'hide_all',
      guardVisible: true,
      girlMode: 'hidden_behind',
      crowdStaring: true,
      crowdAdvance: 9.65,
      blur: 0.85,
      dim: 0.10,
      vignette: 0.40,
      povCam: {
        startPos: [0.02, 1.50, -6.65],
        endPos: [0.02, 1.50, -6.65],
        startLook: [0.0, 1.32, -4.6],
        endLook: [0.0, 1.32, -4.6],
        fov: 94,
      },
      choiceUI: {
        title: 'What would you do?',
        optionA: { key: 'A', label: 'Trust the guard in the cab' },
        optionB: { key: 'B', label: 'Close your eyes with the girl' },
        footer: 'Tell us in the comments ▼',
      },
      captions: [],
    },
  ],

  audio: {
    masterVolume: 0.94,
    voiceActive: true,
    busVolumes: {
      sfx_primary: 0.88,
      sfx_secondary: 0.65,
      ambience: 0.42,
      transition: 0.78,
    },
    customPresets: [
      {
        id: 'subway_rumble_loop',
        name: 'Subway Train Rumble & Rail Clack',
        category: 'environment',
        duration: 4.0,
        loopable: true,
        bus: 'ambience',
        defaultVolume: 0.44,
        synthesize(buf, sr, { nextNoise }) {
          let lp = 0;
          let lp2 = 0;
          for (let i = 0; i < buf.length; i++) {
            const t = i / sr;
            const n = nextNoise();
            lp += 0.018 * (n - lp);
            lp2 += 0.006 * (lp - lp2);
            const hum = Math.sin(2 * Math.PI * 52 * t) * 0.14 + Math.sin(2 * Math.PI * 104 * t) * 0.06;
            const beat = t % 1.25;
            const clack1 = Math.exp(-Math.pow((beat - 0.12) / 0.018, 2));
            const clack2 = Math.exp(-Math.pow((beat - 0.28) / 0.018, 2));
            const clack = (clack1 + clack2 * 0.8) * n * 0.35;
            buf[i] = lp2 * 1.65 + hum + clack;
          }
        },
      },
      {
        id: 'horror_stinger_snap',
        name: 'Metallic Horror Infection Stinger',
        category: 'emotional',
        duration: 1.6,
        bus: 'sfx_primary',
        defaultVolume: 0.92,
        synthesize(buf, sr, { addTone, addNoise }) {
          addTone(95, 32, 0.0, 1.35, 0.75, 'sine');
          addTone(587, 612, 0.0, 1.10, 0.28, 'soft_square');
          addTone(830, 868, 0.02, 1.05, 0.24, 'triangle');
          addTone(1244, 1180, 0.0, 0.65, 0.18, 'sine');
          addNoise(0.0, 0.22, 0.55, 0.45, 0.08, false);
        },
      },
      {
        id: 'station_door_chime',
        name: 'Metro Door Chime & Pneumatic Slide',
        category: 'objects',
        duration: 1.8,
        bus: 'sfx_secondary',
        defaultVolume: 0.65,
        synthesize(buf, sr, { addTone, addNoise }) {
          addTone(880, 880, 0.0, 0.28, 0.36, 'sine');
          addTone(659.25, 659.25, 0.30, 0.42, 0.36, 'sine');
          addNoise(0.55, 0.95, 0.32, 0.35, 0.12, true);
        },
      },
      {
        id: 'phone_alert_buzz',
        name: 'Emergency Phone Alert Vibrate + Beep',
        category: 'ui',
        duration: 1.1,
        bus: 'sfx_secondary',
        defaultVolume: 0.68,
        synthesize(buf, sr, { addTone }) {
          addTone(140, 136, 0.0, 0.24, 0.42, 'soft_square');
          addTone(140, 136, 0.34, 0.24, 0.42, 'soft_square');
          addTone(960, 960, 0.05, 0.18, 0.26, 'triangle');
          addTone(853, 853, 0.05, 0.18, 0.26, 'triangle');
        },
      },
      {
        id: 'blink_teleport_thud',
        name: 'Eyelid Blink Teleport Sub-Hit',
        category: 'emotional',
        duration: 1.1,
        bus: 'sfx_primary',
        defaultVolume: 0.95,
        synthesize(buf, sr, { addTone, addNoise }) {
          addTone(120, 28, 0.0, 0.95, 0.85, 'sine');
          addTone(440, 466, 0.04, 0.72, 0.25, 'soft_square');
          addNoise(0.0, 0.18, 0.48, 0.30, 0.05, false);
        },
      },
      {
        id: 'light_flicker_zap',
        name: 'Fluorescent Light Flicker Snap + Boom',
        category: 'emotional',
        duration: 0.75,
        bus: 'sfx_primary',
        defaultVolume: 0.85,
        synthesize(buf, sr, { addTone, addNoise }) {
          addNoise(0.0, 0.12, 0.60, 0.75, 0.25, false);
          addTone(110, 34, 0.05, 0.62, 0.72, 'sine');
          addTone(60, 60, 0.0, 0.35, 0.32, 'soft_square');
        },
      },
      {
        id: 'dread_drone_choice',
        name: 'Suspense Cliffhanger Drone',
        category: 'emotional',
        duration: 5.0,
        bus: 'sfx_primary',
        defaultVolume: 0.65,
        synthesize(buf, sr, { addTone }) {
          addTone(46, 44, 0.0, 4.9, 0.55, 'sine');
          addTone(69, 71, 0.0, 4.9, 0.26, 'triangle');
          addTone(233, 246, 0.2, 4.6, 0.14, 'sine');
        },
      },
    ],
    ambienceTracks: [
      { presetId: 'subway_rumble_loop', start: 0.0, end: 21.8, volume: 0.36 },
      { presetId: 'subway_rumble_loop', start: 30.2, end: 61.5, volume: 0.38 },
    ],
    events: [
      { time: 8.02, presetId: 'horror_stinger_snap', volume: 0.92 },
      { time: 20.55, presetId: 'station_door_chime', volume: 0.68 },
      { time: 27.15, presetId: 'station_door_chime', volume: 0.58, pitch: 0.92 },
      { time: 27.80, presetId: 'blink_teleport_thud', volume: 0.78 },
      { time: 30.35, presetId: 'phone_alert_buzz', volume: 0.70 },
      { time: 31.98, presetId: 'horror_stinger_snap', volume: 0.94, pitch: 1.08 },
      { time: 39.28, presetId: 'blink_teleport_thud', volume: 0.95 },
      { time: 43.30, presetId: 'char_footsteps_run', volume: 0.52 },
      { time: 43.65, presetId: 'char_footsteps_run', volume: 0.52 },
      { time: 44.00, presetId: 'char_footsteps_run', volume: 0.52 },
      { time: 44.35, presetId: 'char_footsteps_run', volume: 0.52 },
      { time: 44.70, presetId: 'char_footsteps_run', volume: 0.52 },
      { time: 52.35, presetId: 'light_flicker_zap', volume: 0.92 },
      { time: 56.58, presetId: 'horror_stinger_snap', volume: 0.82, pitch: 0.86 },
      { time: 56.75, presetId: 'dread_drone_choice', volume: 0.66 },
    ],
  },
};
