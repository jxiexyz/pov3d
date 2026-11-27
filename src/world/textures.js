import * as THREE from 'three';
import { makeRng } from '../core/noise.js';

/**
 * Deterministic procedural canvas textures for toon environments.
 * Flat-shaded, low-noise, outline-friendly patterns (wood planks, tiles, brick,
 * grass, asphalt, building facades with lit windows, posters, books...).
 * Cached by key so environments can share GPU textures.
 */

const cache = new Map();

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
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  if (nearest) {
    tex.minFilter = THREE.NearestFilter;
    tex.magFilter = THREE.NearestFilter;
  }
  tex.needsUpdate = true;
  cache.set(k, tex);
  return tex;
}

export const TEX = {
  woodPlanks(base = 0xb7835a, repeat = [2, 2]) {
    return canvasTex(`wood${base}`, 256, 256, (ctx, W, H) => {
      const rng = makeRng(base % 997);
      const rows = 4;
      const rh = H / rows;
      for (let r = 0; r < rows; r++) {
        const offset = (r % 2) * W * 0.5;
        for (let x = -W; x < W * 2; x += W * 0.5) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.08);
          ctx.fillRect(x + offset, r * rh, W * 0.5, rh);
          // subtle grain streaks
          ctx.strokeStyle = shade(base, -0.06);
          ctx.globalAlpha = 0.35;
          ctx.lineWidth = 1;
          for (let g = 0; g < 3; g++) {
            const gy = r * rh + rh * (0.25 + g * 0.25) + (rng() - 0.5) * 4;
            ctx.beginPath();
            ctx.moveTo(x + offset + 6, gy);
            ctx.lineTo(x + offset + W * 0.5 - 6, gy + (rng() - 0.5) * 3);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = shade(base, -0.2);
          ctx.fillRect(x + offset, r * rh, 2, rh);
        }
        ctx.fillStyle = shade(base, -0.22);
        ctx.fillRect(0, r * rh, W, 2);
      }
    }, { repeat });
  },

  tiles(base = 0xe5e7eb, grout = 0xa3a9b3, repeat = [4, 4], count = 4) {
    return canvasTex(`tiles${base}-${grout}-${count}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(grout);
      ctx.fillRect(0, 0, W, H);
      const s = W / count;
      const rng = makeRng(base % 991);
      for (let y = 0; y < count; y++) {
        for (let x = 0; x < count; x++) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.04);
          ctx.fillRect(x * s + 2, y * s + 2, s - 4, s - 4);
          ctx.fillStyle = 'rgba(255,255,255,0.18)';
          ctx.fillRect(x * s + 4, y * s + 4, s * 0.35, 3);
        }
      }
    }, { repeat });
  },

  checker(a = 0xf1f5f9, b = 0x334155, repeat = [4, 4]) {
    return canvasTex(`checker${a}-${b}`, 128, 128, (ctx, W, H) => {
      for (let y = 0; y < 2; y++) {
        for (let x = 0; x < 2; x++) {
          ctx.fillStyle = hex((x + y) % 2 ? b : a);
          ctx.fillRect(x * W / 2, y * H / 2, W / 2, H / 2);
        }
      }
    }, { repeat });
  },

  carpet(base = 0x7c6a9a, repeat = [2, 2]) {
    return canvasTex(`carpet${base}`, 128, 128, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 977);
      for (let i = 0; i < 380; i++) {
        ctx.fillStyle = shade(base, (rng() - 0.5) * 0.08);
        ctx.fillRect(rng() * W, rng() * H, 2, 2);
      }
    }, { repeat });
  },

  wallpaper(base = 0xf1e6d6, accent = 0xe2d2bb, style = 'stripe', repeat = [3, 1]) {
    return canvasTex(`wallpaper${base}-${accent}-${style}`, 256, 256, (ctx, W, H) => {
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
        ctx.fillStyle = shade(accent, -0.15);
        ctx.fillRect(0, H * 0.62, W, 6);
        for (let x = 16; x < W; x += 64) ctx.fillRect(x, H * 0.68, 2, H * 0.28);
      } else if (style === 'grid') {
        for (let x = 0; x < W; x += 64) ctx.fillRect(x, 0, 2, H);
        for (let y = 0; y < H; y += 64) ctx.fillRect(0, y, W, 2);
      }
    }, { repeat });
  },

  brick(base = 0xa4513a, mortar = 0xd6c7b4, repeat = [3, 3]) {
    return canvasTex(`brick${base}-${mortar}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(mortar);
      ctx.fillRect(0, 0, W, H);
      const rows = 8;
      const bh = H / rows;
      const bw = W / 4;
      const rng = makeRng(base % 983);
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * bw * 0.5;
        for (let x = -bw; x < W + bw; x += bw) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.12);
          ctx.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
        }
      }
    }, { repeat });
  },

  stone(base = 0x8b8f98, repeat = [3, 3]) {
    return canvasTex(`stone${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = shade(base, -0.18);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 971);
      const rows = 5;
      const bh = H / rows;
      for (let r = 0; r < rows; r++) {
        let x = -(rng() * 40);
        while (x < W) {
          const bw = 50 + rng() * 50;
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.12);
          ctx.beginPath();
          ctx.roundRect(x + 3, r * bh + 3, bw - 6, bh - 6, 8);
          ctx.fill();
          x += bw;
        }
      }
    }, { repeat });
  },

  concrete(base = 0x9ca3af, repeat = [3, 3]) {
    return canvasTex(`concrete${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 967);
      for (let i = 0; i < 90; i++) {
        ctx.fillStyle = shade(base, (rng() - 0.5) * 0.06);
        const r = 4 + rng() * 18;
        ctx.beginPath(); ctx.arc(rng() * W, rng() * H, r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = shade(base, -0.12);
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, W - 2, H - 2);
    }, { repeat });
  },

  asphalt(base = 0x3a3f47, repeat = [2, 8]) {
    return canvasTex(`asphalt${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 953);
      for (let i = 0; i < 600; i++) {
        ctx.fillStyle = shade(base, (rng() - 0.5) * 0.1);
        ctx.fillRect(rng() * W, rng() * H, 2, 2);
      }
    }, { repeat });
  },

  pavers(base = 0xb8b2a7, repeat = [4, 4]) {
    return canvasTex(`pavers${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = shade(base, -0.2);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 947);
      const s = W / 4;
      for (let y = 0; y < 4; y++) {
        for (let x = 0; x < 4; x++) {
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.08);
          ctx.fillRect(x * s + 3, y * s + 3, s - 6, s - 6);
        }
      }
    }, { repeat });
  },

  grass(base = 0x5fa04e, repeat = [8, 8]) {
    return canvasTex(`grass${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 941);
      for (let i = 0; i < 260; i++) {
        const x = rng() * W;
        const y = rng() * H;
        ctx.strokeStyle = shade(base, (rng() - 0.3) * 0.16);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 4, y - 6 - rng() * 6);
        ctx.stroke();
      }
    }, { repeat });
  },

  sand(base = 0xe8d3a2, repeat = [8, 8]) {
    return canvasTex(`sand${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 937);
      ctx.strokeStyle = shade(base, -0.05);
      ctx.lineWidth = 2;
      for (let y = 10; y < H; y += 22) {
        ctx.beginPath();
        for (let x = 0; x <= W; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.05 + y) * 3);
        ctx.stroke();
      }
      for (let i = 0; i < 300; i++) {
        ctx.fillStyle = shade(base, (rng() - 0.5) * 0.12);
        ctx.fillRect(rng() * W, rng() * H, 1.5, 1.5);
      }
    }, { repeat });
  },

  metalPanel(base = 0x5b6576, repeat = [2, 2]) {
    return canvasTex(`metal${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = shade(base, -0.18);
      ctx.lineWidth = 4;
      ctx.strokeRect(4, 4, W - 8, H - 8);
      ctx.strokeRect(W * 0.5, 4, 0.1, H - 8);
      ctx.fillStyle = shade(base, 0.1);
      for (const [x, y] of [[16, 16], [W - 16, 16], [16, H - 16], [W - 16, H - 16]]) {
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(12, 12, W - 24, 18);
    }, { repeat });
  },

  chalkboard(text = 'Today: Chapter 7', repeat = [1, 1]) {
    return canvasTex(`chalk${text}`, 512, 256, (ctx, W, H) => {
      ctx.fillStyle = '#28473a';
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let i = 0; i < 6; i++) ctx.fillRect(20 + i * 80, 30 + (i % 3) * 50, 120, 30);
      ctx.fillStyle = '#f1f5f9';
      ctx.font = '700 34px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText(text, 30, 70);
      ctx.font = '600 24px "DejaVu Sans", Arial, sans-serif';
      ctx.fillText('x² + 2x + 1 = 0', 30, 130);
      ctx.fillText('(x + 1)² = 0', 30, 175);
    }, { repeat });
  },

  /** Building facade with deterministic lit / unlit windows. */
  facade(base = 0x6b7280, litColor = 0xffd98a, darkColor = 0x1f2937, litRatio = 0.4, seed = 1, cols = 4, rows = 8) {
    return canvasTex(`facade${base}-${litColor}-${darkColor}-${litRatio}-${seed}-${cols}x${rows}`, 128, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      const cw = W / cols;
      const rh = H / rows;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const lit = rng() < litRatio;
          ctx.fillStyle = lit ? hex(litColor) : hex(darkColor);
          ctx.fillRect(c * cw + cw * 0.18, r * rh + rh * 0.2, cw * 0.64, rh * 0.58);
          if (lit && rng() < 0.4) {
            ctx.fillStyle = 'rgba(0,0,0,0.25)';
            ctx.fillRect(c * cw + cw * 0.18, r * rh + rh * 0.2, cw * 0.3, rh * 0.58);
          }
        }
      }
    }, { repeat: [1, 1] });
  },

  books(seed = 3) {
    return canvasTex(`books${seed}`, 256, 64, (ctx, W, H) => {
      ctx.fillStyle = '#3b2a1e';
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      const palette = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#e8e1d0', '#16a085', '#d35400'];
      let x = 2;
      while (x < W - 4) {
        const bw = 8 + rng() * 12;
        const bh = H * (0.65 + rng() * 0.3);
        ctx.fillStyle = palette[Math.floor(rng() * palette.length)];
        ctx.fillRect(x, H - bh, bw - 1.5, bh);
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(x + 2, H - bh + 6, bw - 5, 2);
        x += bw;
      }
    });
  },

  poster(title = 'DREAM', bg = 0x1e3a8a, fg = 0xfde047, seed = 5) {
    return canvasTex(`poster${title}-${bg}-${fg}`, 128, 180, (ctx, W, H) => {
      ctx.fillStyle = hex(bg);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      ctx.fillStyle = shade(bg, 0.15);
      ctx.beginPath(); ctx.arc(W * 0.5, H * 0.42, 34 + rng() * 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = hex(fg);
      ctx.font = '900 26px "DejaVu Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title, W * 0.5, H * 0.86);
      ctx.strokeStyle = '#0b0d12';
      ctx.lineWidth = 6;
      ctx.strokeRect(3, 3, W - 6, H - 6);
    });
  },

  sign(text = 'EXIT', bg = 0x16a34a, fg = 0xffffff, w = 256, h = 96) {
    return canvasTex(`sign${text}-${bg}-${fg}-${w}x${h}`, w, h, (ctx, W, H) => {
      ctx.fillStyle = hex(bg);
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = hex(fg);
      ctx.font = `900 ${Math.round(H * 0.52)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, W * 0.5, H * 0.54, W * 0.9);
    });
  },

  screenGlow(top = 0x38bdf8, bottom = 0x1e40af, lines = true) {
    return canvasTex(`screen${top}-${bottom}-${lines}`, 128, 96, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hex(top));
      g.addColorStop(1, hex(bottom));
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      if (lines) {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 5; i++) ctx.fillRect(10, 14 + i * 14, 30 + ((i * 37) % 70), 5);
      }
    });
  },

  softDot() {
    return canvasTex('softdot', 64, 64, (ctx, W, H) => {
      const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.85)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
  },

  petal() {
    return canvasTex('petal', 64, 64, (ctx, W, H) => {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(W / 2, H / 2, W * 0.32, H * 0.2, 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
  },

  lightCone() {
    return canvasTex('lightcone', 64, 128, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(255,255,255,0.75)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
  },
};
