import { LIPSYNC } from './lipsync.js';

const CAST = [
  { id: 'alex', name: 'Alex', nameColor: '#38bdf8' },
  { id: 'maya', name: 'Maya', nameColor: '#f97316' },
];

// Reusable driver POV look anchors (100% continuous head turns — zero teleport cuts!)
const POS = [-0.38, 1.14, 0.06];
const LOOK_ROAD = [-0.18, 1.02, -14.0];
const LOOK_MAYA = [0.35, 1.04, -0.05];
const LOOK_CLUSTER = [-0.36, 0.96, -0.54];
const LOOK_SCREEN = [-0.02, 0.96, -0.50];

export default {
  id: '200-mph-failing',
  stageId: 'speeding-fail',
  title: '200 MPH AND EVERYTHING IS FAILING',
  duration: 62.0,
  fov: 124,
  post: {
    supersample: 1.5,
    inkSupersample: 2.0,
    fisheye: 1.46,
  },
  cast: CAST,
  lipsync: LIPSYNC,
  beats: [
    // ── SCENE 1: THE CRAZY RIDE ──────────────────────────────────────────────
    {
      id: 'b01_accel_hook',
      start: 0.0,
      end: 4.35,
      rightHand: 'wheel',
      shake: 0.14,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 1.25, pos: POS, look: LOOK_MAYA, ease: 'inOutCubic' },
          { at: 4.35, pos: POS, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'talk', emotion: 'worried', headYaw: 0.42, headPitch: 0.02, lookX: 0.35 },
      captions: [
        { start: 0.85, end: 4.22, who: 'maya', text: 'Alex! Are you seriously trying to *kill us*?!' },
      ],
    },
    {
      id: 'b02_alex_cocky',
      start: 4.35,
      end: 7.75,
      rightHand: 'wheel',
      shake: 0.16,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_MAYA },
          { at: 1.05, pos: POS, look: LOOK_ROAD, ease: 'inOutCubic' },
          { at: 3.40, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'shrug', emotion: 'disgusted', headYaw: 0.40, headPitch: 0.02, lookX: 0.35 },
      captions: [
        { start: 0.0, end: 3.25, who: 'alex', text: "Come on! We're *barely* even pushing this thing!" },
      ],
    },
    {
      id: 'b03_maya_180',
      start: 7.75,
      end: 11.75,
      rightHand: 'wheel',
      shake: 0.20,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.75, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 2.25, pos: POS, look: LOOK_MAYA },
          { at: 3.05, pos: POS, look: LOOK_CLUSTER, ease: 'inOutCubic' },
          { at: 4.00, pos: POS, look: LOOK_CLUSTER },
        ],
      },
      maya: { gesture: 'point', emotion: 'surprised', headYaw: 0.36, headPitch: 0.06, lookX: 0.32 },
      captions: [
        { start: 0.0, end: 3.88, who: 'maya', text: "Barely?! We're going *180 miles per hour*!" },
      ],
    },
    {
      id: 'b04_alex_laugh',
      start: 11.75,
      end: 14.30,
      rightHand: 'shifter',
      shake: 0.28,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_CLUSTER },
          { at: 0.85, pos: POS, look: LOOK_ROAD, ease: 'outCubic' },
          { at: 2.55, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'scared', emotion: 'scared', headYaw: 0.08, headPitch: 0.0, lookX: 0.0 },
      captions: [
        { start: 0.05, end: 2.35, who: 'alex', text: '*Ha ha ha!* Watch this!' },
      ],
    },
    {
      id: 'b05_maya_insane',
      start: 14.30,
      end: 17.45,
      rightHand: 'wheel',
      shake: 0.28,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.75, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 2.15, pos: POS, look: LOOK_MAYA },
          { at: 3.15, pos: POS, look: LOOK_ROAD, ease: 'inOutCubic' },
        ],
      },
      maya: { gesture: 'facepalm', emotion: 'worried', headYaw: 0.38, headPitch: 0.04, lookX: 0.35 },
      captions: [
        { start: 0.0, end: 2.35, who: 'maya', text: "You're actually *insane*..." },
      ],
    },

    // ── SCENE 2: SOMETHING IS WRONG ──────────────────────────────────────────
    {
      id: 'b06_clunk_temp_warn',
      start: 17.45,
      end: 19.85,
      rightHand: 'wheel',
      shake: 0.36,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.85, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 2.40, pos: POS, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'think', emotion: 'surprised', headYaw: 0.16, headPitch: 0.14, lookX: 0.28, lookY: 0.18 },
      captions: [
        { start: 0.80, end: 2.35, who: 'maya', text: "Wait... *what's that*?" },
      ],
    },
    {
      id: 'b07_maya_look_dash',
      start: 19.85,
      end: 23.00,
      rightHand: 'wheel',
      shake: 0.30,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_MAYA },
          { at: 1.55, pos: POS, look: LOOK_MAYA },
          { at: 2.45, pos: POS, look: LOOK_SCREEN, ease: 'inOutCubic' },
          { at: 3.15, pos: POS, look: LOOK_SCREEN },
        ],
      },
      maya: { gesture: 'point', emotion: 'surprised', headYaw: 0.32, headPitch: 0.08, lookX: 0.30 },
      captions: [
        { start: 0.0, end: 0.75, who: 'alex', text: '*What*?' },
        { start: 0.80, end: 2.95, who: 'maya', text: 'Your *dashboard*! Look!' },
      ],
    },
    {
      id: 'b08_alex_glances_dash',
      start: 23.00,
      end: 26.05,
      rightHand: 'wheel',
      shake: 0.34,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_SCREEN },
          { at: 1.20, pos: POS, look: LOOK_CLUSTER, ease: 'inOutSine' },
          { at: 2.15, pos: POS, look: LOOK_SCREEN, ease: 'inOutSine' },
          { at: 3.05, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
        ],
      },
      maya: { gesture: 'scared', emotion: 'scared', headYaw: 0.25, headPitch: 0.12, lookX: 0.30 },
      captions: [
        { start: 0.0, end: 2.40, who: 'alex', text: 'Oh, come on. *Not now*.' },
      ],
    },
    {
      id: 'b09_brake_malfunction',
      start: 26.05,
      end: 30.00,
      rightHand: 'wheel',
      shake: 0.38,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_MAYA },
          { at: 2.15, pos: POS, look: LOOK_MAYA },
          { at: 2.95, pos: POS, look: LOOK_SCREEN, ease: 'inOutCubic' },
          { at: 3.95, pos: POS, look: LOOK_SCREEN },
        ],
      },
      maya: { gesture: 'reach_both', emotion: 'scared', headYaw: 0.40, headPitch: 0.04, lookX: 0.35 },
      captions: [
        { start: 0.0, end: 2.22, who: 'maya', text: 'Alex, *slow down*!' },
        { start: 2.30, end: 3.70, who: 'alex', text: "I'm *trying*!" },
      ],
    },

    // ── SCENE 3: EVERYTHING BREAKS ───────────────────────────────────────────
    {
      id: 'b10_gps_glitch_cascade',
      start: 30.00,
      end: 34.45,
      rightHand: 'wheel',
      shake: 0.50,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_SCREEN },
          { at: 1.75, pos: POS, look: LOOK_SCREEN },
          { at: 2.55, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 4.45, pos: POS, look: LOOK_MAYA },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: 0.34, headPitch: 0.08, lookX: 0.30 },
      captions: [
        { start: 0.25, end: 2.86, who: 'maya', text: 'Why is everything turning *red*?!' },
        { start: 2.95, end: 4.30, who: 'alex', text: "I *DON'T KNOW*!" },
      ],
    },
    {
      id: 'b11_brakes_dead',
      start: 34.45,
      end: 40.45,
      rightHand: 'wheel',
      shake: 0.52,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_MAYA },
          { at: 1.55, pos: POS, look: LOOK_MAYA },
          { at: 2.35, pos: POS, look: LOOK_CLUSTER, ease: 'inOutCubic' },
          { at: 4.45, pos: POS, look: LOOK_CLUSTER },
          { at: 5.20, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 6.00, pos: POS, look: LOOK_SCREEN, ease: 'inOutSine' },
        ],
      },
      maya: { gesture: 'arms_up', emotion: 'cry', headYaw: 0.40, headPitch: 0.02, lookX: 0.35 },
      captions: [
        { start: 0.0, end: 2.10, who: 'maya', text: 'JUST *PULL OVER*!' },
        { start: 2.65, end: 5.18, who: 'alex', text: "Maya... the *brakes* aren't responding." },
        { start: 5.25, end: 5.95, who: 'maya', text: '*WHAT*?!' },
      ],
    },
    {
      id: 'b12_steering_fail_drift',
      start: 40.45,
      end: 45.65,
      rightHand: 'wheel',
      shake: 0.72,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_SCREEN },
          { at: 1.25, pos: POS, look: [-2.4, 0.85, -7.0], ease: 'inOutCubic' },
          { at: 3.35, pos: POS, look: [-3.2, 0.82, -5.5], ease: 'outSine' },
          { at: 5.20, pos: POS, look: LOOK_ROAD, ease: 'outCubic' },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: 0.25, headPitch: 0.02, lookX: 0.32 },
      captions: [
        { start: 0.45, end: 2.05, who: 'maya', text: 'OH MY GOD! *ALEX*!' },
        { start: 2.65, end: 4.70, who: 'maya', text: '*LOOK OUT! LOOK OUT*!' },
      ],
    },

    // ── SCENE 4: THE WORST POSSIBLE MOMENT ───────────────────────────────────
    {
      id: 'b13_truck_ahead',
      start: 45.65,
      end: 50.00,
      rightHand: 'wheel',
      shake: 0.65,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 1.65, pos: POS, look: LOOK_ROAD },
          { at: 2.35, pos: POS, look: LOOK_MAYA, ease: 'outCubic' },
          { at: 3.25, pos: POS, look: LOOK_ROAD, ease: 'inOutCubic' },
          { at: 4.35, pos: POS, look: LOOK_ROAD },
        ],
      },
      maya: { gesture: 'reach_both', emotion: 'cry', headYaw: -0.15, headPitch: 0.02, lookX: 0.0, lean: 0.24 },
      captions: [
        { start: 0.15, end: 1.60, who: 'maya', text: "THERE'S A *TRUCK*!" },
        { start: 1.65, end: 2.65, who: 'alex', text: 'I *SEE IT*!' },
        { start: 2.70, end: 4.25, who: 'maya', text: '*DO SOMETHING*!' },
      ],
    },
    {
      id: 'b14_emergency_menu',
      start: 50.00,
      end: 57.60,
      rightHand: 'hover_choice',
      shake: 0.48,
      cam: {
        keys: [
          { at: 0.0, pos: POS, look: LOOK_ROAD },
          { at: 0.75, pos: POS, look: LOOK_SCREEN, ease: 'outCubic' },
          { at: 2.35, pos: POS, look: LOOK_SCREEN },
          { at: 3.30, pos: POS, look: LOOK_MAYA, ease: 'inOutSine' },
          { at: 4.55, pos: POS, look: LOOK_SCREEN, ease: 'inOutCubic' },
          { at: 7.60, pos: POS, look: LOOK_SCREEN },
        ],
      },
      maya: { gesture: 'scared', emotion: 'cry', headYaw: 0.25, headPitch: 0.10, lookX: 0.28, lean: 0.20 },
      captions: [
        { start: 0.25, end: 2.30, who: 'maya', text: "Alex! There's an *emergency system*!" },
        { start: 2.35, end: 3.25, who: 'alex', text: '*Which one*?!' },
        { start: 3.30, end: 5.82, who: 'maya', text: "I DON'T KNOW! *JUST PICK ONE*!" },
        { start: 5.90, end: 7.55, who: 'alex', text: 'Okay... *what would you do*?' },
      ],
    },

    // ── FINAL INTERACTION: FREEZE + CHOICE UI ────────────────────────────────
    {
      id: 'b15_choice_freeze',
      start: 57.60,
      end: 62.0,
      rightHand: 'hover_choice',
      shake: 0.0,
      blur: 0.14,
      dim: 0.28,
      cam: {
        pos: POS,
        look: LOOK_SCREEN,
      },
      maya: { gesture: 'reach_both', emotion: 'cry', headYaw: 0.18, headPitch: 0.06, lookX: 0.22, lean: 0.20 },
      choiceUI: {
        title: "YOU HAVE 3 SECONDS.\nWHAT'S YOUR CHOICE?",
        optionA: { key: 'A', label: 'EMERGENCY ENGINE SHUTDOWN' },
        optionB: { key: 'B', label: 'ACTIVATE BACKUP CONTROL' },
        footer: 'COMMENT A OR B ▼',
      },
      captions: [],
    },
  ],
};
