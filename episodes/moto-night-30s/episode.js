/**
 * MOTO NIGHT 30s — Alex (MC POV) & Maya boncengan ngebut malam di jalan tol
 * 30.0s @ 24fps = 720 frames (540x960 vertical 9:16, razor-sharp anti-burik pipeline)
 */

const CAST = [
  { id: 'alex', name: 'Alex', nameColor: '#38bdf8', isMC: true },
  { id: 'maya', name: 'Maya', nameColor: '#f97316' },
];

// Continuous rider helmet POV anchors (with right-shoulder turn midpoint so camera never clips sideways!)
const POS = [0.0, 1.48, -0.02];
const POS_BACK = [0.06, 1.44, 0.02];
const LOOK_ROAD = [0.0, 1.18, -14.0];
const LOOK_DASH = [0.0, 1.13, -0.62];
const LOOK_SIDE_R = [4.2, 1.34, 0.0];
const LOOK_MAYA = [0.20, 1.41, 0.80];

export default {
  id: 'moto-night-30s',
  stageId: 'moto-speed',
  title: 'NGEBUT NAIK MOTOR 196 KM/H MALAM BERDUA',
  duration: 30.0,
  fov: 108,
  post: {
    supersample: 2.0,
    inkSupersample: 2.25,
    fisheye: 0.78,
  },
  events: {
    brakeWarnAt: 12.2,
    wobbleStart: 16.8,
    wobbleDur: 4.4,
    truckStart: 20.4,
    truckDur: 5.8,
    freezeAt: 26.4,
  },
  cast: CAST,
  beats: [
    // 1. HOOK: Ngebut di jalan tol malam, Alex nengok cepat ke Maya di belakang!
    {
      id: 'b01_moto_hook',
      start: 0.0,
      end: 4.2,
      shake: 0.14,
      speedLinesScale: 0.5,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 1.0, pos: POS, look: LOOK_ROAD },
          { at: 1.35, pos: POS_BACK, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 1.75, pos: POS_BACK, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 4.2, pos: POS_BACK, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'hold', emotion: 'worried', headYaw: -0.06, headPitch: 0.0, lookX: -0.08, lean: 0.14 },
      captions: [
        { start: 0.5, end: 4.0, who: 'maya', text: 'Alex!! Pelan dikit, ini udah *165 KM/H*!!' },
      ],
    },
    // 2. Alex hadap depan, puntir gas penuh & miring salip mobil!
    {
      id: 'b02_throttle_weave',
      start: 4.2,
      end: 8.4,
      throttle: true,
      shake: 0.18,
      speedLinesScale: 0.85,
      cam: {
        keys: [
          { at: 0.0, pos: POS_BACK, look: LOOK_MAYA },
          { at: 0.3, pos: POS, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 0.65, pos: POS, look: LOOK_ROAD, ease: 'outCubic' },
          { at: 4.2, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'scared', emotion: 'surprised', headYaw: 0.0, headPitch: 0.0, lookX: 0.0, lean: 0.20 },
      captions: [
        { start: 0.4, end: 3.9, who: 'alex', text: 'Pegangan yang erat, Maya! Jalan lagi *kosong*!' },
      ],
    },
    // 3. Tembus 190+ KM/H, salip mobil lagi, lalu nengok ke Maya yang makin panik
    {
      id: 'b03_high_speed_panic',
      start: 8.4,
      end: 12.2,
      shake: 0.24,
      speedLinesScale: 1.0,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.7, pos: POS, look: LOOK_ROAD },
          { at: 1.05, pos: POS_BACK, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 1.45, pos: POS_BACK, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 3.8, pos: POS_BACK, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'scared', emotion: 'scared', headYaw: -0.05, headPitch: -0.02, lookX: -0.05, lean: 0.18 },
      captions: [
        { start: 0.5, end: 3.6, who: 'maya', text: 'ALEX! Itu *kecepatan* udah hampir 200!!' },
      ],
    },
    // 4. Lampu merah ABS / FRONT BRAKE FAILURE nyala di TFT -> Alex cek dash & pompa rem!
    {
      id: 'b04_brake_failure',
      start: 12.2,
      end: 16.8,
      brakePump: true,
      shake: 0.30,
      speedLinesScale: 0.75,
      cam: {
        keys: [
          { at: 0.0, pos: POS_BACK, look: LOOK_MAYA },
          { at: 0.3, pos: POS, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 0.65, pos: POS, look: LOOK_DASH, ease: 'outCubic' },
          { at: 2.9, pos: POS, look: LOOK_DASH },
          { at: 3.7, pos: POS, look: LOOK_ROAD, ease: 'inOutCubic' },
          { at: 4.6, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'scared', emotion: 'scared', headYaw: 0.0, headPitch: 0.04, lookX: 0.0, lean: 0.20 },
      captions: [
        { start: 0.5, end: 4.3, who: 'alex', text: 'Waduh... rem depannya *ngempos*, Maya!!' },
      ],
    },
    // 5. Motor oleng keras saat menghindar, nengok Maya nangis ketakutan!
    {
      id: 'b05_speed_wobble',
      start: 16.8,
      end: 21.0,
      brakePump: true,
      shake: 0.40,
      speedLinesScale: 1.0,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.9, pos: POS, look: LOOK_ROAD },
          { at: 1.25, pos: POS_BACK, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 1.65, pos: POS_BACK, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 4.2, pos: POS_BACK, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: -0.06, headPitch: 0.0, lookX: -0.08, lean: 0.20 },
      captions: [
        { start: 0.4, end: 3.9, who: 'maya', text: 'JANGAN JATUH! *AWAS* DI DEPAN, ALEX!!' },
      ],
    },
    // 6. Truk kargo besar muncul di jalur depan — jarak makin mepet!
    {
      id: 'b06_truck_looming',
      start: 21.0,
      end: 26.4,
      brakePump: true,
      shake: 0.34,
      speedLinesScale: 1.0,
      cam: {
        keys: [
          { at: 0.0, pos: POS_BACK, look: LOOK_MAYA },
          { at: 0.3, pos: POS, look: LOOK_SIDE_R, ease: 'inCubic' },
          { at: 0.65, pos: POS, look: LOOK_ROAD, ease: 'outCubic' },
          { at: 5.4, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: 0.0, headPitch: 0.0, lookX: 0.0, lean: 0.22 },
      captions: [
        { start: 0.4, end: 2.7, who: 'alex', text: 'TRUK BESAR DI DEPAN — *REM BLONG*!!' },
        { start: 2.9, end: 5.2, who: 'alex', text: 'Banting ke *celah kiri* atau *engine brake*?!' },
      ],
    },
    // 7. Freeze-frame cliffhanger interaktif A / B
    {
      id: 'b07_choice_freeze',
      start: 26.4,
      end: 30.0,
      shake: 0.0,
      blur: 0.24,
      speedLinesScale: 0.0,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 3.6, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: 0.0, headPitch: 0.0, lookX: 0.0, lean: 0.22 },
      choiceUI: {
        alpha: 1,
        title: 'CUMA 3 DETIK!\nPILIHAN KAMU?',
        optionA: { key: 'A', label: 'BANTING KE CELAH KIRI' },
        optionB: { key: 'B', label: 'TURUN GIGI + ENGINE BRAKE' },
        footer: 'KOMEN A ATAU B ▼',
      },
    },
  ],
};
