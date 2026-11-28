import * as THREE from 'three';
import { makeRng } from '../core/noise.js';

/**
 * LIGNE CLAIRE PROCEDURAL CANVAS TEXTURES
 *
 * Flat gouache local colors + crisp dark India-ink (`#181722`) hand-drawn linework:
 *  - `grass`: warm sage-meadow green + comic `M`-shaped grass tufts & ink ticks
 *  - `sand` / `dirtPath`: warm terracotta-ochre path + short horizontal ink ground strokes & outlined pebbles
 *  - `treeBark`: warm chestnut-terracotta trunk + vertical comic bark ink strokes
 *  - `woodPlanks`, `tiles`, `brick`, `stone`, `pavers`, `wallpaper`, `facade`: zero noisy pixel static,
 *    pure clean Franco-Belgian pen-and-ink line clarity!
 */

const cache = new Map();
const INK_HEX = '#181722';

const hex = (n) => `#${(n >>> 0).toString(16).padStart(6, '0')}`;
function shade(color, amt) {
  const c = new THREE.Color(color);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)));
  return `#${c.getHexString()}`;
}

function canvasTex(key, w, h, draw, { repeat = [1, 1], nearest = false } = {}) {
  const k = `${key}|${repeat.join('x')}`;
  if (cache.has(k)) return cache.get(k);
  const scale = Math.max(1, Math.min(2, Math.floor(1024 / Math.max(w, h))));
  const canvas = document.createElement('canvas');
  canvas.width = w * scale;
  canvas.height = h * scale;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  draw(ctx, w, h);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 16;
  if (nearest) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
  }
  tex.needsUpdate = true;
  cache.set(k, tex);
  return tex;
}

export const TEX = {
  woodPlanks(base = 0xc69264, repeat = [2, 2]) {
    return canvasTex(`lc_wood${base}`, 256, 256, (ctx, W, H) => {
      const rng = makeRng(base % 997);
      const rows = 4;
      const rh = H / rows;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * W * 0.5;
        for (let x = -W; x < W * 2; x += W * 0.5) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.04);
          ctx.fillRect(x + offset, r * rh, W * 0.5, rh);
          // Minimal comic wood grain ink stroke
          ctx.strokeStyle = shade(base, -0.16);
          ctx.lineWidth = 2;
          const gy = r * rh + rh * (0.38 + rng() * 0.24);
          ctx.beginPath();
          ctx.moveTo(x + offset + 18, gy);
          ctx.quadraticCurveTo(x + offset + W * 0.25, gy + (rng() - 0.5) * 5, x + offset + W * 0.5 - 18, gy);
          ctx.stroke();

          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(x + offset, r * rh);
          ctx.lineTo(x + offset, (r + 1) * rh);
          ctx.stroke();
        }
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, r * rh);
        ctx.lineTo(W, r * rh);
        ctx.stroke();
      }
    }, { repeat });
  },

  treeBark(base = 0xa8643e, repeat = [1, 1]) {
    return canvasTex(`lc_bark${base}`, 128, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = shade(base, -0.07);
      ctx.fillRect(W * 0.62, 0, W * 0.38, H);
      const rng = makeRng(base % 911);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        const x = 14 + rng() * (W - 28);
        const y = 16 + rng() * (H - 64);
        const len = 26 + rng() * 44;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + (rng() - 0.5) * 6, y + len * 0.5, x, y + len);
        ctx.stroke();
      }
    }, { repeat });
  },

  tiles(base = 0xedf1f5, grout = 0x94a3b8, repeat = [4, 4], count = 4) {
    return canvasTex(`lc_tiles${base}-${grout}-${count}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const s = W / count;
      const rng = makeRng(base % 991);
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.025);
          ctx.fillRect(x * s, y * s, s, s);
          ctx.strokeStyle = INK_HEX;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x * s, y * s, s, s);
          ctx.globalAlpha = 1;
        }
      }
    }, { repeat });
  },

  checker(a = 0xf8fafc, b = 0x3b4254, repeat = [4, 4]) {
    return canvasTex(`lc_checker${a}-${b}`, 128, 128, (ctx, W, H) => {
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          ctx.fillStyle = hex((x + y) % 2 ? b : a);
          ctx.fillRect((x * W) / 2, (y * H) / 2, W / 2, H / 2);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.5;
          ctx.strokeRect((x * W) / 2, (y * H) / 2, W / 2, H / 2);
        }
      }
    }, { repeat });
  },

  carpet(base = 0x8b74ad, repeat = [2, 2]) {
    return canvasTex(`lc_carpet${base}`, 128, 128, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = shade(base, -0.12);
      ctx.lineWidth = 3;
      ctx.strokeRect(6, 6, W - 12, H - 12);
    }, { repeat });
  },

  wallpaper(base = 0xf5ebd9, accent = 0xe7d7be, style = 'stripe', repeat = [3, 1]) {
    return canvasTex(`lc_wallpaper${base}-${accent}-${style}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = hex(accent);
      if (style === 'stripe') {
        for (let x = 0; x < W; x += 32) ctx.fillRect(x, 0, 12, H);
      } else if (style === 'dots') {
        for (let y = 16; y < H; y += 32) {
          for (let x = (y / 32) % 2 ? 32 : 16; x < W; x += 32) {
            ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
          }
        }
      } else if (style === 'wainscot') {
        ctx.fillRect(0, H * 0.62, W, H * 0.38);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.62);
        ctx.lineTo(W, H * 0.62);
        ctx.stroke();
        ctx.lineWidth = 2.5;
        for (let x = 18; x < W; x += 64) {
          ctx.strokeRect(x, H * 0.67, 42, H * 0.27);
        }
      } else if (style === 'grid') {
        ctx.strokeStyle = shade(accent, -0.08);
        ctx.lineWidth = 2;
        for (let x = 0; x < W; x += 64) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
        for (let y = 0; y < H; y += 64) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      }
    }, { repeat });
  },

  brick(base = 0xb86248, mortar = 0xe7dac7, repeat = [3, 3]) {
    return canvasTex(`lc_brick${base}-${mortar}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(mortar);
      ctx.fillRect(0, 0, W, H);
      const rows = 8;
      const bh = H / rows;
      const bw = W / 4;
      const rng = makeRng(base % 983);
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * bw * 0.5;
        for (let x = -bw; x < W + bw; x += bw) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.06);
          ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
    }, { repeat });
  },

  stone(base = 0x9496a1, repeat = [3, 3]) {
    return canvasTex(`lc_stone${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = shade(base, -0.10);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 971);
      const rows = 5;
      const bh = H / rows;
      for (let r = 0; r < rows; r++) {
        let x = -(rng() * 40);
        while (x < W) {
          const bw = 54 + rng() * 46;
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.06);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.roundRect(x + 3, r * bh + 3, bw - 6, bh - 6, 8);
          ctx.fill();
          ctx.stroke();
          x += bw;
        }
      }
    }, { repeat });
  },

  concrete(base = 0xa8b0ba, repeat = [3, 3]) {
    return canvasTex(`lc_concrete${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = INK_HEX;
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(1.5, 1.5, W - 3, H - 3);
      ctx.globalAlpha = 1;
    }, { repeat });
  },

  asphalt(base = 0x434956, repeat = [2, 8]) {
    return canvasTex(`lc_asphalt${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 953);
      ctx.strokeStyle = shade(base, -0.12);
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 14; i++) {
        const x = rng() * (W - 30);
        const y = rng() * H;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + 12 + rng() * 14, y);
        ctx.stroke();
      }
    }, { repeat });
  },

  pavers(base = 0xc7bfb2, repeat = [4, 4]) {
    return canvasTex(`lc_pavers${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 947);
      const s = W / 4;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.04);
          ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.5;
          ctx.strokeRect(x * s + 2, y * s + 2, s - 4, s - 4);
        }
      }
    }, { repeat });
  },

  /**
   * Ligne Claire Meadow Grass: flat warm sage-olive green + crisp hand-inked `M` grass tufts!
   */
  grass(base = 0x6c9a56, repeat = [8, 8]) {
    return canvasTex(`lc_grass${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 941);
      ctx.strokeStyle = INK_HEX;
      // Hand-drawn comic M-tufts matching reference illustration!
      for (let i = 0; i < 18; i++) {
        const x = 18 + rng() * (W - 36);
        const y = 20 + rng() * (H - 32);
        const s = 0.75 + rng() * 0.55;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(x - 10 * s, y);
        ctx.lineTo(x - 6 * s, y - 10 * s);
        ctx.lineTo(x - 1 * s, y - 3 * s);
        ctx.lineTo(x + 2 * s, y - 12 * s);
        ctx.lineTo(x + 6 * s, y - 3 * s);
        ctx.lineTo(x + 10 * s, y - 9 * s);
        ctx.lineTo(x + 12 * s, y);
        ctx.stroke();
      }
      // Tiny comic ink ticks
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 24; i++) {
        const x = 10 + rng() * (W - 20);
        const y = 10 + rng() * (H - 20);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 4, y - 5);
        ctx.stroke();
      }
    }, { repeat });
  },

  /**
   * Ligne Claire Dirt / Sand Path: warm terracotta-ochre + crisp ink ground strokes & outlined pebbles!
   */
  sand(base = 0xc98a63, repeat = [8, 8]) {
    return canvasTex(`lc_sand${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 937);
      // Short comic horizontal ground ink dashes (exact match to reference path!)
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 2.8;
      for (let i = 0; i < 22; i++) {
        const x = 14 + rng() * (W - 44);
        const y = 12 + rng() * (H - 24);
        const len = 10 + rng() * 20;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5, y - 1.5, x + len, y);
        ctx.stroke();
      }
      // Outlined comic pebbles
      for (let i = 0; i < 7; i++) {
        const px = 20 + rng() * (W - 40);
        const py = 20 + rng() * (H - 40);
        const rx = 5 + rng() * 6;
        const ry = 3 + rng() * 3.5;
        ctx.fillStyle = shade(base, -0.08);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, (rng() - 0.5) * 0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }, { repeat });
  },

  metalPanel(base = 0x6b7688, repeat = [2, 2]) {
    return canvasTex(`lc_metal${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3.5;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.beginPath();
      ctx.moveTo(W * 0.5, 4);
      ctx.lineTo(W * 0.5, H - 4);
      ctx.stroke();
      ctx.fillStyle = shade(base, 0.12);
      for (const [x, y] of [[16, 16], [W - 16, 16], [16, H - 16], [W - 16, H - 16]]) {
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
    }, { repeat });
  },

  chalkboard(text = 'Today: Chapter 7', repeat = [1, 1]) {
    return canvasTex(`lc_chalk${text}`, 512, 256, (ctx, W, H) => {
      ctx.fillStyle = '#2d5242';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(text, 30, 72);
      ctx.font = '600 24px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('x² + 2x + 1 = 0', 30, 132);
      ctx.fillText('(x + 1)² = 0', 30, 178);
    }, { repeat });
  },

  facade(base = 0x767f8f, litColor = 0xfef08a, darkColor = 0x283244, litRatio = 0.4, seed = 1, cols = 4, rows = 8) {
    return canvasTex(`lc_facade${base}-${litColor}-${darkColor}-${litRatio}-${seed}-${cols}x${rows}`, 128, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      const cw = W / cols;
      const rh = H / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = rng() < litRatio;
          const wx = c * cw + cw * 0.18;
          const wy = r * rh + rh * 0.2;
          const ww = cw * 0.64;
          const wh = rh * 0.58;
          ctx.fillStyle = lit ? hex(litColor) : hex(darkColor);
          ctx.fillRect(wx, wy, ww, wh);
          // Crisp Ligne Claire diagonal glass glint
          ctx.fillStyle = lit ? 'rgba(255,255,255,0.28)' : 'rgba(186,230,253,0.16)';
          ctx.beginPath();
          ctx.moveTo(wx + 2, wy + wh * 0.65);
          ctx.lineTo(wx + ww * 0.58, wy + 2);
          ctx.lineTo(wx + ww * 0.85, wy + 2);
          ctx.lineTo(wx + 2, wy + wh * 0.92);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2;
          ctx.strokeRect(wx, wy, ww, wh);
        }
      }
    }, { repeat: [1, 1] });
  },

  books(seed = 3) {
    return canvasTex(`lc_books${seed}`, 256, 64, (ctx, W, H) => {
      ctx.fillStyle = '#4a3525';
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      const palette = ['#dc2626', '#2563eb', '#16a34a', '#f59e0b', '#7c3aed', '#fef3c7', '#0d9488', '#ea580c'];
      let x = 3;
      while (x < W - 6) {
        const bw = 10 + rng() * 12;
        const bh = H * (0.68 + rng() * 0.26);
        ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
        ctx.fillRect(x, H - bh, bw - 2, bh);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 2;
        ctx.strokeRect(x, H - bh, bw - 2, bh);
        x += bw;
      }
    });
  },

  poster(title = 'DREAM', bg = 0x2563eb, fg = 0xfde047, seed = 5) {
    return canvasTex(`lc_poster${title}-${bg}-${fg}`, 128, 180, (ctx, W, H) => {
      ctx.fillStyle = hex(bg);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      ctx.fillStyle = shade(bg, 0.16);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(W * 0.5, H * 0.42, 34 + rng() * 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = hex(fg);
      ctx.font = '900 26px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeText(title, W * 0.5, H * 0.86);
      ctx.fillText(title, W * 0.5, H * 0.86);
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    });
  },

  sign(text = 'EXIT', bg = 0x16a34a, fg = 0xffffff, w = 256, h = 96) {
    return canvasTex(`lc_sign${text}-${bg}-${fg}-${w}x${h}`, w, h, (ctx, W, H) => {
      ctx.fillStyle = hex(bg);
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
      ctx.fillStyle = hex(fg);
      ctx.font = `900 ${Math.round(H * 0.5)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, W * 0.5, H * 0.54, W * 0.88);
    });
  },

  screenGlow(top = 0x60a5fa, bottom = 0x2563eb, lines = true) {
    return canvasTex(`lc_screen${top}-${bottom}-${lines}`, 128, 96, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hex(top));
      g.addColorStop(1, hex(bottom));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (lines) {
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        for (let i = 0; i < 5; i++) ctx.fillRect(10, 14 + i * 14, 30 + ((i * 37) % 70), 5);
      }
    });
  },

  softDot() {
    return canvasTex('lc_softdot', 64, 64, (ctx, W, H) => {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(W / 2, H / 2, W * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  },

  petal() {
    return canvasTex('lc_petal', 64, 64, (ctx, W, H) => {
      ctx.fillStyle = '#fbcfe8';
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(W / 2, H / 2, W * 0.34, H * 0.22, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
  },

  lightCone() {
    return canvasTex('lc_lightcone', 64, 128, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(254, 240, 138, 0.62)');
      g.addColorStop(0.65, 'rgba(253, 224, 71, 0.32)');
      g.addColorStop(1, 'rgba(253, 224, 71, 0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
  },
};
