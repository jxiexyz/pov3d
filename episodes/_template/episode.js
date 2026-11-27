/**
 * ─────────────────────────────────────────────────────────────────────────────
 *  POV3D — STARTER TEMPLATE  (copy folder ini → episodes/<slug-cerita-kamu>/)
 * ─────────────────────────────────────────────────────────────────────────────
 *
 *  Template ini cuma ngunci STYLE kit-nya. Isi cerita 100% bebas.
 *
 *  ✅ STYLE (yang bikin "look" kit ini — sebaiknya jangan diubah):
 *     - Kamera = mata penonton (first-person), tinggi mata ±1.55 m (duduk ±1.2 m)
 *     - Lensa lebar + cembung kuat:  fov 128, post.fisheye 1.4 (+ outline tinta anime: post.ink)
 *     - Kamera geraknya kayak kepala/badan orang: nengok, jalan, handheld. Bukan orbit 3rd-person.
 *     - Background selalu dunia 3D (env + sky + backdrop), bukan warna flat.
 *
 *  🎨 BEBAS (tergantung cerita):
 *     - Genre / mood, environment, langit, cuaca  → per episode ATAU per beat
 *     - Tangan POV: DEFAULT TIDAK KELIHATAN. Nyalain cuma di beat yang butuh:
 *         pov: 'idle' | 'phone_closeup' | 'reach_hand' | 'hold_strap' | 'flashlight' | 'sprint_run' | 'front_stand'
 *       Matikan lagi: pov: 'none'
 *     - Karakter boleh liat ke kamera (look:'camera') atau ke tempat lain — sesuai adegan
 *     - Caption, title card, HUD (rec/cctv), transisi, durasi beat — semua opsional
 *
 *  Render:
 *     bash make.sh <slug> stills      # QA cepat: contact sheet + determinism check
 *     bash make.sh <slug> full        # MP4 penuh (frames otomatis = duration × fps)
 * ─────────────────────────────────────────────────────────────────────────────
 */

/* 1) CAST — tokoh-tokoh di cerita. Tambah/hapus sesukanya. */
const CAST = [
  {
    id: 'a', name: 'Aya',
    look: { body: 'teen', hair: 'bob', hairColor: 0x2b1d14, skin: 0xf6cfa8, top: 0x60a5fa, outfit: 'hoodie', bottom: 0x1f2937, eyeStyle: 'anime', eyeColor: 0x5b3a1e },
    pos: [0, -3], facing: 'camera',
  },
];

/* 2) BEATS — potongan adegan. Pakai helper `beat()` biar start/end otomatis berurutan. */
let t = 0;
function beat(id, dur, spec) {
  const b = { id, start: t, end: t + dur, ...spec };
  t += dur;
  return b;
}

const beats = [
  // Adegan biasa: tanpa tangan, karakter ngomong ke kamera.
  beat('b01_intro', 3.5, {
    world: { env: 'cafe' },
    actors: { a: { pos: [0, -2.6], facing: 'camera', look: 'camera', gesture: 'talk', emotion: 'happy' } },
    cam: { from: { pos: [0, 1.2, 0.4], look: [0, 1.25, -2.6] }, to: { pos: [0, 1.2, 0.1], look: [0, 1.28, -2.6] } },
    captions: [{ start: 0.4, end: 3.3, who: 'a', text: 'Kamu *harus* denger ini.' }],
  }),

  // Contoh tangan ON hanya karena ceritanya butuh: MC lihat HP.
  beat('b02_phone', 3.0, {
    pov: 'phone_closeup', phoneAlert: true,
    actors: { a: { pos: [0, -2.6], facing: 'camera', look: 'camera', emotion: 'worried' } },
    cam: { from: { pos: [0, 1.2, 0.1], look: [0, 1.0, -2.6] }, to: { pos: [0, 1.2, 0.1], look: [0, 0.95, -2.6] } },
    captions: [{ start: 0.5, end: 2.8, text: '1 pesan baru: *"jangan pulang."*' }],
  }),

  // Ganti dunia & genre di tengah cerita — tangan otomatis hilang lagi (default 'none').
  beat('b03_outside', 3.5, {
    genre: 'mystery',
    world: { env: 'city_street', weather: 'rain' },
    actors: { a: { pos: [0.4, -5], path: [[0.4, -9]], walk: 'walk', look: [0.4, 1.5, -14], emotion: 'determined' } },
    cam: { from: { pos: [0, 1.55, 0], look: [0.3, 1.5, -10] }, to: { pos: [0, 1.55, -2.5], look: [0.3, 1.5, -10] }, walk: 'walk' },
    transition: 'fade',
  }),
];

/* 3) EPISODE — STYLE dikunci di sini, sisanya bebas. */
export default {
  id: '_template',
  stageId: 'universal',
  title: 'POV3D Starter Template',
  duration: t,
  genre: 'slice_of_life',          // mood default; beat boleh override
  world: { env: 'cafe' },          // env default; beat boleh override

  // ── STYLE (house look) ──
  fov: 128,
  post: { fisheye: 1.4, ink: { width: 2.2 } },   // lensa cembung kuat + outline tinta anime

  // ── Tangan POV (opsional) ──
  // defaultPov: 'none',           // default = tangan tidak kelihatan. Set 'idle' kalau ceritanya mau tangan selalu ada.
  pov: {
    sleeveColor: 0x1f2937, skinColor: 0xeec299,          // warna lengan/kulit kalau tangan dipakai
    phone: {                                              // isi layar HP — ganti sesuai cerita
      timeText: '21:04', lockSender: 'Mama', lockPreview: 'jangan pulang dulu',
      alertBanner: 'PESAN BARU', alertTitle: 'DARI: MAMA', alertHighlight: '"JANGAN PULANG."',
      alertLine1: 'ada yang nungguin', alertLine2: 'di depan rumah', alertLine3: '', liveTag: '● 1 baru',
    },
  },
  // pov: false,                   // hapus rig tangan sama sekali

  cast: CAST,
  beats,
  audio: {
    masterVolume: 0.9,
    ambienceTracks: [{ presetId: 'env_room_tone', start: 0, end: t, volume: 0.3 }],
    events: [],
  },
};
