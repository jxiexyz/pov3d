/**
 * POV3D — STUDIO CHARACTER KIT v2 SHOWCASE (Turnaround, Wardrobe & Expressions)
 *
 * Verifies the upgraded non-stickman ~3.8-head stylized Ligne Claire character rig:
 *  - Beat 1: Male (`male_casual`) & Female (`female_casual`) Reference Turnaround Duo
 *  - Beat 2: Story Wardrobe Lineup (`male_suit`, `female_office`, `casual_tee`, `street_hoodie`)
 *  - Beat 3: Close-Up Studio Expressions (deadpan half-lidded, happy, angry, awkward sweatdrop)
 *  - Beat 4: Side & Back Turnaround Verification (hair volume, wavy drape, sneakers, trousers)
 */

import { createPresetCharacterDef } from '../../src/characters/toon-character.js';

const CAST = [
  createPresetCharacterDef('male_casual', {
    id: 'leo',
    name: 'LEO',
    speakerBg: '#1e3f78',
    pos: [-0.52, -2.5],
    facing: 'camera',
  }),
  createPresetCharacterDef('female_casual', {
    id: 'hana',
    name: 'HANA',
    speakerBg: '#d94b43',
    pos: [0.52, -2.5],
    facing: 'camera',
  }),
  createPresetCharacterDef('male_suit', {
    id: 'exec',
    name: 'DIRECTOR',
    speakerBg: '#1e293b',
    pos: [-1.15, -3.2],
    facing: 'camera',
    visible: false,
  }),
  createPresetCharacterDef('female_office', {
    id: 'claire',
    name: 'CLAIRE',
    speakerBg: '#475569',
    pos: [-0.38, -3.2],
    facing: 'camera',
    visible: false,
  }),
  createPresetCharacterDef('casual_tee', {
    id: 'kai',
    name: 'KAI',
    speakerBg: '#2563eb',
    pos: [0.38, -3.2],
    facing: 'camera',
    visible: false,
  }),
  createPresetCharacterDef('street_hoodie', {
    id: 'ren',
    name: 'REN',
    speakerBg: '#ea580c',
    pos: [1.15, -3.2],
    facing: 'camera',
    visible: false,
  }),
];

const BEATS = [
  {
    id: 'b1_duo_front',
    start: 0,
    end: 4,
    world: { env: 'city_street', sky: 'day_crisp', genre: 'slice_of_life', weather: 'none' },
    pov: 'none',
    cam: {
      from: { pos: [0, 1.34, 0.35], look: [0, 1.10, -2.5] },
      to: { pos: [0.22, 1.38, -0.05], look: [0, 1.18, -2.5] },
    },
    actors: {
      leo:    { visible: true, pos: [-0.52, -2.5], facing: 15,  emotion: 'neutral', gesture: 'thumbs_up', look: 'camera' },
      hana:   { visible: true, pos: [ 0.52, -2.5], facing: -15, emotion: 'happy',   gesture: 'wave',      look: 'camera' },
      exec:   { visible: false },
      claire: { visible: false },
      kai:    { visible: false },
      ren:    { visible: false },
    },
    captions: [{ start: 0.2, end: 3.6, who: 'leo', text: 'Character Kit v2: *Male* & *Female* Studio Rig.' }],
  },
  {
    id: 'b2_wardrobe_lineup',
    start: 4,
    end: 8,
    world: { env: 'city_street', sky: 'day_crisp', genre: 'slice_of_life', weather: 'none' },
    pov: 'none',
    cam: {
      from: { pos: [-0.25, 1.38, 0.55], look: [0, 1.12, -3.2] },
      to: { pos: [0.25, 1.38, 0.25], look: [0, 1.15, -3.2] },
    },
    actors: {
      leo:    { visible: false },
      hana:   { visible: false },
      exec:   { visible: true, pos: [-1.15, -3.2], facing: 12,  emotion: 'smirk',   gesture: 'point',     look: 'camera' },
      claire: { visible: true, pos: [-0.38, -3.2], facing: 4,   emotion: 'neutral', gesture: 'present',   look: 'camera' },
      kai:    { visible: true, pos: [ 0.38, -3.2], facing: -4,  emotion: 'happy',   gesture: 'thumbs_up', look: 'camera' },
      ren:    { visible: true, pos: [ 1.15, -3.2], facing: -12, emotion: 'angry',   gesture: 'fist_pump', look: 'camera' },
    },
    captions: [{ start: 0.2, end: 3.6, who: 'exec', text: 'Modular Wardrobe: *Suit*, *Blazer*, *Tee*, *Hoodie*.' }],
  },
  {
    id: 'b3_expression_closeup',
    start: 8,
    end: 12,
    world: { env: 'cafe', sky: 'day_warm', genre: 'slice_of_life', weather: 'none' },
    pov: 'none',
    cam: {
      from: { pos: [-0.08, 1.46, -1.05], look: [0, 1.46, -2.5] },
      to: { pos: [0.08, 1.48, -1.25], look: [0, 1.48, -2.5] },
    },
    actors: {
      leo:    { visible: true, pos: [-0.46, -2.5], facing: 12,  emotion: 'awkward',   gesture: 'shrug', look: 'camera' },
      hana:   { visible: true, pos: [ 0.46, -2.5], facing: -12, emotion: 'surprised', gesture: 'talk',  look: 'camera' },
      exec:   { visible: false },
      claire: { visible: false },
      kai:    { visible: false },
      ren:    { visible: false },
    },
    captions: [{ start: 0.2, end: 3.6, who: 'hana', text: '*HD Expressions*: half-lidded, *sweatdrop*, lip-sync!' }],
  },
  {
    id: 'b4_turnaround_side_back',
    start: 12,
    end: 16,
    world: { env: 'city_street', sky: 'golden', genre: 'slice_of_life', weather: 'none' },
    pov: 'none',
    cam: {
      from: { pos: [0, 1.34, 0.35], look: [0, 1.10, -2.5] },
      to: { pos: [-0.18, 1.38, -0.05], look: [0, 1.16, -2.5] },
    },
    actors: {
      leo:    { visible: true, pos: [-0.52, -2.5], facing: 95,  emotion: 'neutral', gesture: 'idle' },
      hana:   { visible: true, pos: [ 0.52, -2.5], facing: 175, emotion: 'neutral', gesture: 'idle' },
      exec:   { visible: false },
      claire: { visible: false },
      kai:    { visible: false },
      ren:    { visible: false },
    },
    captions: [{ start: 0.2, end: 3.6, who: 'leo', text: '*Side & Back* Turnaround: full sculpted hair & shoes.' }],
  },
];

export default {
  id: '_character-showcase',
  title: 'Character Kit v2 Showcase',
  duration: 16,
  fov: 112,
  defaultPov: 'none',
  post: {
    supersample: 2.05,
    inkSupersample: 2.50,
    fisheye: 1.18,
    ink: { width: 2.15 },
  },
  cast: CAST,
  beats: BEATS,
};
