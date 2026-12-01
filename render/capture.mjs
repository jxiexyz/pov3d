// Deterministic headless Chromium frame capture for POV3D (multi-worker CPU parallel in `full` mode).
import { chromium } from 'playwright-core';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';

const argv = process.argv.slice(2);
const mode = argv[0] ?? 'stills';
const arg = (name, fallback) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};

const episode = arg('episode', 'ligne-claire-showcase');
const framesArg = arg('frames', null);
const fps = Number(arg('fps', 24));
const width = Number(arg('w', 720));
const height = Number(arg('h', 1280));
const base = arg('url', 'http://127.0.0.1:5176');
const workersArg = Number(arg('workers', Math.min(3, Math.max(1, os.cpus().length))));
const chromePath = [
  process.env.CHROME_PATH,
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
].find((p) => p && existsSync(p)) || '/usr/bin/chromium';

const url = `${base}/render/index.html?episode=${encodeURIComponent(episode)}${framesArg ? `&frames=${framesArg}` : ''}&fps=${fps}&w=${width}&h=${height}`;

const useGpu = process.env.POV3D_GPU === '1' || process.env.POV3D_GPU === 'true';
const launchArgs = useGpu
  ? [
      '--no-sandbox',
      '--disable-gpu-sandbox',
      '--disable-dev-shm-usage',
      '--use-gl=angle',
      '--use-angle=gl-egl',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ]
  : [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--disable-gpu',
    ];

async function openReadyBrowser() {
  const browser = await chromium.launch({ executablePath: chromePath, headless: true, args: launchArgs });
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
  page.on('pageerror', (err) => console.error('PAGEERROR', err.message));
  page.on('console', (msg) => msg.type() === 'error' && console.error('CONSOLE', msg.text()));
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__ready !== undefined, { timeout: 30000 });
  await page.evaluate(() => window.__ready);
  return { browser, page };
}

const primary = await openReadyBrowser();

try {
  const { page } = primary;
  const meta = await page.evaluate(() => window.__meta || {});
  const total = Number(meta.frames || framesArg || 240);

  async function snapOn(p, f, folder, label = String(f).padStart(4, '0'), fmt = 'png') {
    await p.evaluate((frame) => window.__frame(frame), f);
    if (fmt === 'jpeg') {
      const outPath = `${folder}/f${label}.jpg`;
      await p.screenshot({ path: outPath, type: 'jpeg', quality: 94 });
      return outPath;
    }
    const outPath = `${folder}/f${label}.png`;
    await p.screenshot({ path: outPath, timeout: 180000 });
    return outPath;
  }

  async function runSpatialAuditGate() {
    if (process.env.POV3D_SKIP_AUDIT === '1') {
      console.warn('WARNING: POV3D_SKIP_AUDIT=1 set — bypassing Spatial & Physics Audit Harness!');
      return { ok: true, skipped: true };
    }
    // Static Source Determinism Scan (catches Math.random / Date.now in episode.js & scene.js!)
    const srcViolations = [];
    for (const rel of [`episodes/${episode}/episode.js`, `episodes/${episode}/scene.js`]) {
      if (!existsSync(rel)) continue;
      const code = await readFile(rel, 'utf8');
      const stripped = code.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
      if (/\bMath\.random\s*\(/.test(stripped)) {
        srcViolations.push({
          type: 'NONDETERMINISTIC_API',
          beatId: 'source',
          startFrame: 0,
          endFrame: 0,
          startTime: 0,
          endTime: 0,
          frameCount: 0,
          pair: rel,
          detail: 'Math.random() is forbidden — use makeRng(seed) from src/core/noise.js!',
        });
      }
      if (/\bDate\.now\s*\(|\bnew\s+Date\s*\(/.test(stripped)) {
        srcViolations.push({
          type: 'NONDETERMINISTIC_API',
          beatId: 'source',
          startFrame: 0,
          endFrame: 0,
          startTime: 0,
          endTime: 0,
          frameCount: 0,
          pair: rel,
          detail: 'Date.now()/new Date() is forbidden — animations must be pure functions of t!',
        });
      }
    }
    const auditStep = Number(arg('audit-step', 1));
    const report = await page.evaluate((step) => window.__auditTimeline({ step }), auditStep);
    if (srcViolations.length) {
      report.violations = [...srcViolations, ...(report.violations || [])];
      report.violationCount = report.violations.length;
      report.ok = false;
    }
    await mkdir('stills', { recursive: true });
    await writeFile('stills/spatial-audit.json', JSON.stringify(report, null, 2));
    if (report.ok) {
      console.log(
        `SPATIAL AUDIT OK (${report.framesAudited}/${report.totalFrames} frames in ${report.durationMs}ms, ${report.colliderCount} colliders, 0 collisions / 0 ghost-passes / 0 teleports)`
      );
      return report;
    }
    console.error(`\n=== SPATIAL & PHYSICS AUDIT FAILED (${report.violationCount} violation(s) across ${report.framesAudited} frames) ===`);
    for (const v of report.violations) {
      console.error(
        `  [FAIL] ${v.type} | beat=${v.beatId} | f${v.startFrame}..f${v.endFrame} (${v.startTime}s..${v.endTime}s, ${v.frameCount}f) | ${v.pair}\n         ${v.detail}`
      );
    }
    console.error('Saved full report to stills/spatial-audit.json. Fix ALL geometry/trajectory bugs before rendering!\n');
    throw new Error(`SPATIAL_AUDIT_FAILED: ${report.violationCount} physics/collision violation(s)`);
  }

  if (mode === 'audit') {
    await runSpatialAuditGate();
  } else if (mode === 'stills') {
    await runSpatialAuditGate();
    await mkdir('stills/determinism', { recursive: true });
    const seen = new Set();
    const sampleList = [];
    const hookF = Math.min(total - 1, Math.round(1.2 * fps));
    sampleList.push({ f: hookF, label: '01-hook' });
    seen.add(hookF);
    for (const b of meta.beats || []) {
      const f = Math.min(total - 1, Math.max(0, b.midFrame));
      if (!seen.has(f)) {
        sampleList.push({ f, label: b.id });
        seen.add(f);
      }
    }

    const captured = [];
    for (const item of sampleList) {
      const file = await snapOn(page, item.f, 'stills');
      captured.push({ ...item, file });
    }

    const mid = Math.floor(total / 2);
    await snapOn(page, mid, 'stills/determinism', 'mida');
    await snapOn(page, mid, 'stills/determinism', 'midb');
    await snapOn(page, total - 1, 'stills/determinism', 'last');
    await snapOn(page, mid, 'stills/determinism', 'midafterlast');

    const tiles = [];
    for (const c of captured) {
      const buf = await readFile(c.file);
      tiles.push({
        label: `${c.label} (f${c.f} / ${(c.f / fps).toFixed(1)}s)`,
        dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
      });
    }
    const sheetDataUrl = await page.evaluate(
      async ({ tiles, tileW, tileH }) => {
        const cols = Math.min(4, tiles.length);
        const rows = Math.ceil(tiles.length / cols);
        const pad = 14;
        const labelH = 26;
        const canvas = document.createElement('canvas');
        canvas.width = cols * tileW + (cols + 1) * pad;
        canvas.height = rows * (tileH + labelH) + (rows + 1) * pad;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#0f131c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        for (let i = 0; i < tiles.length; i++) {
          const img = new Image();
          img.src = tiles[i].dataUrl;
          await img.decode();
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = pad + col * (tileW + pad);
          const y = pad + row * (tileH + labelH + pad);
          ctx.drawImage(img, x, y, tileW, tileH);
          ctx.strokeStyle = '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(x, y, tileW, tileH);
          ctx.fillStyle = '#e2e8f0';
          ctx.font = '700 13px monospace';
          ctx.fillText(tiles[i].label, x + 4, y + tileH + 18, tileW - 8);
        }
        return canvas.toDataURL('image/png');
      },
      { tiles, tileW: Math.round(width * 0.5), tileH: Math.round(height * 0.5) }
    );
    await writeFile('stills/contact-sheet.png', Buffer.from(sheetDataUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));

    const allBeats = meta.beats || [];
    if (allBeats.length > 0) {
      const pickCount = Math.min(6, allBeats.length);
      const picked = [];
      for (let i = 0; i < pickCount; i++) {
        const bi = Math.round((i / Math.max(1, pickCount - 1)) * (allBeats.length - 1));
        if (!picked.includes(allBeats[bi])) picked.push(allBeats[bi]);
      }
      const motionTiles = [];
      for (const b of picked) {
        const dur = Math.max(0.1, (b.end ?? 1) - (b.start ?? 0));
        for (const [tag, frac] of [['START', 0.15], ['MID', 0.50], ['END', 0.85]]) {
          const mf = Math.min(total - 1, Math.max(0, Math.round((b.start + dur * frac) * fps)));
          const fPath = await snapOn(page, mf, 'stills', `m_${b.id}_${tag}`);
          const buf = await readFile(fPath);
          motionTiles.push({
            label: `${b.id} ${tag} (${(mf / fps).toFixed(1)}s)`,
            dataUrl: `data:image/png;base64,${buf.toString('base64')}`,
          });
        }
      }
      const motionUrl = await page.evaluate(
        async ({ tiles, tileW, tileH }) => {
          const cols = 3;
          const rows = Math.ceil(tiles.length / cols);
          const pad = 12;
          const labelH = 24;
          const canvas = document.createElement('canvas');
          canvas.width = cols * tileW + (cols + 1) * pad;
          canvas.height = rows * (tileH + labelH) + (rows + 1) * pad;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#0f131c';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          for (let i = 0; i < tiles.length; i++) {
            const img = new Image();
            img.src = tiles[i].dataUrl;
            await img.decode();
            const col = i % cols;
            const row = Math.floor(i / cols);
            const x = pad + col * (tileW + pad);
            const y = pad + row * (tileH + labelH + pad);
            ctx.drawImage(img, x, y, tileW, tileH);
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, tileW, tileH);
            ctx.fillStyle = '#e2e8f0';
            ctx.font = '700 12px monospace';
            ctx.fillText(tiles[i].label, x + 4, y + tileH + 17, tileW - 8);
          }
          return canvas.toDataURL('image/png');
        },
        { tiles: motionTiles, tileW: Math.round(width * 0.42), tileH: Math.round(height * 0.42) }
      );
      await writeFile('stills/motion-check.png', Buffer.from(motionUrl.replace(/^data:image\/png;base64,/, ''), 'base64'));
    }

    console.log(`stills: ${captured.map((c) => c.f).join(',')} (contact sheet: stills/contact-sheet.png + stills/motion-check.png)`);
  } else if (mode === 'full') {
    await runSpatialAuditGate();
    await mkdir('frames', { recursive: true });
    const nWorkers = Math.min(workersArg, total);
    const pool = [primary];
    for (let w = 1; w < nWorkers; w++) {
      pool.push(await openReadyBrowser());
    }
    try {
      let nextFrame = 0;
      let doneCount = 0;
      await Promise.all(
        pool.map(async ({ page: wp }) => {
          while (true) {
            const f = nextFrame++;
            if (f >= total) break;
            await snapOn(wp, f, 'frames', String(f).padStart(4, '0'), 'png');
            doneCount++;
            if (doneCount % 40 === 0 || doneCount === total) {
              console.log(`captured ${doneCount}/${total} (${nWorkers} workers)`);
            }
          }
        })
      );
    } finally {
      for (let w = 1; w < pool.length; w++) {
        await pool[w].browser.close();
      }
    }
  } else {
    throw new Error('Expected audit, stills, or full');
  }
} finally {
  await primary.browser.close();
}
