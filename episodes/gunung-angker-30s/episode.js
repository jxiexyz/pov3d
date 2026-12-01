/**
 * GUNUNG ANGKER 30s — Alex (MC POV) & Maya berpetualang malam di gunung angker
 * 30.0s @ 24fps = 720 frames (540x960 vertical 9:16, razor-sharp anti-burik Ligne Claire Studio)
 */

export default {
  id: 'gunung-angker-30s',
  stageId: 'universal',
  genre: 'horror',
  title: 'BERPETUALANG DI GUNUNG ANGKER — POS 3',
  duration: 30.0,
  fov: 110,
  post: {
    supersample: 2.0,
    inkSupersample: 2.25,
    fisheye: 0.82,
    ink: { width: 2.1, strength: 1.0, color: 0x16151d },
  },
  // Atmospheric yet crisp Ligne Claire nocturne moonlight (clear silhouettes, zero muddy blackness)
  mood: {
    lights: {
      hemiSky: 0xb8c9ea,
      hemiGround: 0x525e78,
      hemi: 1.18,
      keyColor: 0xdbe8ff,
      key: 0.92,
      rimColor: 0x7dd3fc,
      rim: 0.48,
      practical: 1.18,
    },
    fog: { scale: 1.0, color: 0x1b2238 },
    grade: {
      exposure: 1.02,
      contrast: 1.05,
      saturation: 1.0,
      temperature: -0.06,
      lift: [0.012, 0.018, 0.036],
      vignette: 0.06,
      grain: 0.0,
      bloom: 0.06,
    },
    caption: { style: 'horror', highlight: '#fde047' },
  },
  world: {
    env: 'haunted_mountain',
    sky: 'night_clear',
    weather: 'fireflies',
    weatherIntensity: 0.95,
    fog: [12, 46],
  },
  pov: {
    phone: {
      timeText: '23:47',
      dateText: 'Sabtu, 13 Nov',
      lockSender: 'POS 3 — SINYAL HILANG',
      alertBanner: 'PERINGATAN GUNUNG',
      alertTitle: 'JANGAN MENOLEH',
      alertHighlight: '"SUARA GAMELAN"',
      alertLine1: 'KABUT TEBAL • POS 3',
      alertLine2: 'JANGAN IKUTI SOSOK',
      alertLine3: 'DI BALIK GAPURA',
      liveTag: 'DARURAT',
    },
  },
  cast: [
    {
      id: 'maya',
      name: 'Maya',
      nameColor: '#f97316',
      pos: [-0.52, -2.1],
      facing: 180,
      look: {
        body: 'adult',
        skin: 0xf6c696,
        top: 0xea580c,
        bottom: 0x263859,
        shoes: 0x334155,
        outfit: 'jacket',
        accent: 0xfef3c7,
        hair: 'ponytail',
        hairColor: 0x1d1a1a,
        ribbon: 0xfacc15,
      },
      emotion: 'worried',
      gesture: 'flashlight',
      hold: 'flashlight',
    },
    {
      id: 'sosok',
      name: 'Sosok',
      nameColor: '#ef4444',
      pos: [0.0, -9.8],
      facing: 0,
      visible: false,
      look: {
        body: 'tall',
        skin: 0xdce7f5,
        top: 0x1c2036,
        bottom: 0x131524,
        shoes: 0x0f111c,
        outfit: 'robe',
        hair: 'long',
        hairColor: 0x10111a,
      },
      emotion: 'creepy',
      gesture: 'idle',
    },
  ],
  beats: [
    // 1. HOOK: Jalan menanjak melewati papan POS 3 • ANGKER di kabut malam
    {
      id: 'b01_pos3_hook',
      start: 0.0,
      end: 4.5,
      pov: 'flashlight',
      flashlightIntensity: 6.8,
      cam: {
        walk: 'walk',
        handheld: 0.34,
        keys: [
          { at: 0.0, pos: [0.0, 1.56, 1.15], look: [0.32, 1.48, -2.75], fov: 110 },
          { at: 1.8, pos: [0.0, 1.56, 0.35], look: [0.18, 1.45, -2.95], fov: 110 },
          { at: 4.5, pos: [0.0, 1.56, -0.55], look: [-0.22, 1.42, -3.2], fov: 110 },
        ],
      },
      actors: {
        maya: {
          path: [[-0.62, -3.15]],
          arrive: 0.45,
          facing: 'camera',
          look: 'camera',
          emotion: 'worried',
          gesture: 'flashlight',
          hold: 'flashlight',
        },
        sosok: { visible: false },
      },
      captions: [
        { start: 0.35, end: 4.3, who: 'maya', text: 'Alex! Kabutnya makin tebal... *jam berapa* sekarang?!' },
      ],
    },

    // 2. Alex angkat HP: sinyal mati total + muncul peringatan aneh gunung
    {
      id: 'b02_phone_warning',
      start: 4.5,
      end: 8.8,
      pov: 'phone_closeup',
      phoneAlert: true,
      cam: {
        handheld: 0.25,
        keys: [
          { at: 0.0, pos: [0.0, 1.56, -0.55], look: [-0.22, 1.42, -3.2], fov: 108 },
          { at: 4.3, pos: [0.0, 1.56, -0.75], look: [-0.15, 1.44, -4.0], fov: 108 },
        ],
      },
      actors: {
        maya: {
          pos: [-0.62, -3.15],
          facing: 'camera',
          look: 'camera',
          emotion: 'worried',
          gesture: 'talk',
          hold: 'flashlight',
        },
        sosok: { visible: false },
      },
      captions: [
        { start: 0.4, end: 4.1, who: 'alex', text: 'Jam 11 malam, Maya. Sinyal *mati total*... ada peringatan aneh!' },
      ],
    },

    // 3. Mendekati Gapura Batu Angker + lentera merah berkedip, suara gamelan gaib terdengar!
    {
      id: 'b03_gapura_gamelan',
      start: 8.8,
      end: 13.5,
      pov: 'flashlight',
      flashlightIntensity: 7.2,
      cam: {
        walk: 'walk',
        handheld: 0.36,
        keys: [
          { at: 0.0, pos: [0.0, 1.56, -0.75], look: [-0.15, 1.44, -4.0], fov: 110 },
          { at: 1.4, pos: [0.0, 1.56, -1.45], look: [0.0, 1.56, -9.8], fov: 110 },
          { at: 4.7, pos: [0.0, 1.56, -2.75], look: [0.0, 1.56, -9.8], fov: 108 },
        ],
      },
      actors: {
        maya: {
          path: [[-0.85, -4.85]],
          arrive: 0.55,
          facing: [0.0, -9.8],
          look: [0.0, 1.6, -9.8],
          emotion: 'scared',
          gesture: 'point',
          hold: null,
        },
        sosok: {
          visible: true,
          pos: [0.0, -9.55],
          facing: 'camera',
          look: 'camera',
          emotion: 'creepy',
          gesture: 'idle',
        },
      },
      captions: [
        { start: 0.45, end: 4.4, who: 'maya', text: 'Sttt! Lo denger suara *gamelan* dari balik gapura?!' },
      ],
    },

    // 4. Push-in tegang: Sosok tinggi berdiri kaku di tengah gapura batu!
    {
      id: 'b04_sosok_appears',
      start: 13.5,
      end: 18.2,
      pov: 'point_warn',
      flashlightIntensity: 6.5,
      cam: {
        handheld: 0.28,
        keys: [
          { at: 0.0, pos: [0.0, 1.56, -2.75], look: [0.0, 1.56, -9.8], fov: 108 },
          { at: 4.7, pos: [0.0, 1.54, -4.35], look: [0.0, 1.62, -9.55], fov: 94 },
        ],
      },
      actors: {
        maya: {
          pos: [-0.95, -5.25],
          facing: [0.0, -9.55],
          look: 'sosok',
          emotion: 'scared',
          gesture: 'scared',
          hold: null,
        },
        sosok: {
          visible: true,
          pos: [0.0, -9.35],
          facing: 'camera',
          look: 'camera',
          emotion: 'creepy',
          gesture: 'idle',
          anim: 'creep',
        },
      },
      captions: [
        { start: 0.4, end: 4.4, who: 'alex', text: 'Maya... jangan gerak. Ada *sosok* berdiri di tengah jalur!' },
      ],
    },

    // 5. FLICKER BLACKOUT! Lentera & senter kedap-kedip — Sosok teleport melayang makin dekat!
    {
      id: 'b05_flicker_teleport',
      start: 18.2,
      end: 22.4,
      pov: 'flashlight',
      flashlightIntensity: 7.8,
      light: {
        flicker: [
          { at: 0.35, dur: 0.52 },
          { at: 1.55, dur: 0.34 },
          { at: 3.1, dur: 0.26 },
        ],
        unstable: 0.52,
      },
      cam: {
        handheld: 0.58,
        shake: [
          { at: 0.4, amp: 0.72, freq: 28, decay: 6 },
          { at: 1.6, amp: 0.62, freq: 30, decay: 6.5 },
        ],
        keys: [
          { at: 0.0, pos: [0.0, 1.54, -4.35], look: [0.0, 1.62, -9.35], fov: 96 },
          { at: 0.6, pos: [0.04, 1.53, -3.95], look: [0.06, 1.72, -6.35], fov: 108, ease: 'outCubic' },
          { at: 4.2, pos: [0.06, 1.52, -3.75], look: [0.06, 1.74, -6.15], fov: 108 },
        ],
      },
      actors: {
        maya: {
          pos: [-1.18, -5.05],
          facing: 'sosok',
          look: 'sosok',
          emotion: 'cry',
          gesture: 'scared',
          anim: 'shiver',
        },
        sosok: {
          visible: true,
          pos: [0.08, -6.25],
          facing: 'camera',
          look: 'camera',
          emotion: 'creepy',
          gesture: 'reach_both',
          anim: 'float',
        },
      },
      captions: [
        { start: 0.55, end: 4.0, who: 'maya', text: 'ITU BUKAN *PENDAKI*, ALEX!! DIA MELAYANG KE SINI!!' },
      ],
    },

    // 6. Mundur panik! Sosok melayang mengejar, tenda oranye & api unggun terlihat di kiri
    {
      id: 'b06_panic_retreat',
      start: 22.4,
      end: 26.4,
      pov: 'panic_grip',
      light: {
        flicker: [{ at: 1.15, dur: 0.28 }, { at: 2.75, dur: 0.24 }],
        unstable: 0.45,
      },
      cam: {
        walk: 'run',
        handheld: 0.68,
        shake: 0.34,
        keys: [
          { at: 0.0, pos: [0.06, 1.52, -3.75], look: [0.06, 1.74, -6.15], fov: 108 },
          { at: 2.0, pos: [0.24, 1.50, -3.05], look: [-0.22, 1.62, -5.15], fov: 112 },
          { at: 4.0, pos: [0.18, 1.48, -2.55], look: [0.04, 1.68, -4.35], fov: 112 },
        ],
      },
      actors: {
        maya: {
          path: [[-1.55, -4.55]],
          walk: 'run',
          arrive: 0.75,
          facing: 'sosok',
          look: 'sosok',
          emotion: 'cry',
          gesture: 'scared',
        },
        sosok: {
          visible: true,
          pos: [0.08, -6.15],
          path: [[0.06, -4.35]],
          speed: 0.55,
          arrive: 1.0,
          facing: 'camera',
          look: 'camera',
          emotion: 'creepy',
          gesture: 'reach_both',
          anim: 'float',
        },
      },
      captions: [
        { start: 0.2, end: 1.98, who: 'alex', text: 'DIA MAKIN DEKAT — SENTER *KEDAP-KEDIP*!!' },
        { start: 1.98, end: 3.9, who: 'alex', text: 'LARI TURUN ATAU *SEMBUNYI* DI TENDA?!' },
      ],
    },

    // 7. Freeze-frame cliffhanger interaktif A / B
    {
      id: 'b07_choice_freeze',
      start: 26.4,
      end: 30.0,
      pov: 'panic_grip',
      blur: 0.28,
      cam: {
        handheld: 0.0,
        shake: 0.0,
        keys: [
          { at: 0.0, pos: [0.18, 1.48, -2.55], look: [0.04, 1.68, -4.35], fov: 112 },
          { at: 3.6, pos: [0.18, 1.48, -2.55], look: [0.04, 1.68, -4.35], fov: 112 },
        ],
      },
      actors: {
        maya: {
          pos: [-1.55, -4.55],
          facing: 'sosok',
          look: 'sosok',
          emotion: 'cry',
          gesture: 'scared',
        },
        sosok: {
          visible: true,
          pos: [0.06, -4.22],
          facing: 'camera',
          look: 'camera',
          emotion: 'creepy',
          gesture: 'reach_both',
          anim: 'float',
        },
      },
      choiceUI: {
        alpha: 1,
        title: 'CUMA 3 DETIK!\nPILIHAN KAMU?',
        optionA: { key: 'A', label: 'LARI TURUN LEWAT KABUT' },
        optionB: { key: 'B', label: 'SEMBUNYI & MATIKAN SENTER' },
        footer: 'KOMEN A ATAU B ▼',
      },
    },
  ],
};
