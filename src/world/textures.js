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
  // Up to 3x supersampled crisp Ligne Claire textures (2048px ceiling) so close-up signs & facades stay razor-sharp
  const scale = Math.max(1, Math.min(3, Math.floor(2048 / Math.max(w, h))));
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
  } else {
    tex.generateMipmaps = true;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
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
    return canvasTex(`lc_facade2_${base}-${litColor}-${darkColor}-${litRatio}-${seed}-${cols}x${rows}`, 256, 512, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(seed);
      const cw = W / cols;
      const rh = H / rows;

      // Subtle architectural vertical pilaster bands between window columns
      ctx.fillStyle = shade(base, -0.05);
      for (let c = 0; c <= cols; c++) {
        ctx.fillRect(c * cw - 2.5, 0, 5, H);
      }

      // Subtle stone/concrete horizontal floor belt-courses
      for (let r = 0; r < rows; r++) {
        const y0 = r * rh;
        ctx.fillStyle = shade(base, 0.06);
        ctx.fillRect(0, y0, W, Math.max(3, rh * 0.07));
        ctx.fillStyle = shade(base, -0.10);
        ctx.fillRect(0, y0 + Math.max(3, rh * 0.07), W, 2.5);
        ctx.strokeStyle = INK_HEX;
        ctx.globalAlpha = 0.55;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, y0 + Math.max(3, rh * 0.07));
        ctx.lineTo(W, y0 + Math.max(3, rh * 0.07));
        ctx.stroke();
        ctx.globalAlpha = 1;

        for (let c = 0; c < cols; c++) {
          const lit = rng() < litRatio;
          const wx = c * cw + cw * 0.16;
          const wy = y0 + rh * 0.20;
          const ww = cw * 0.68;
          const wh = rh * 0.58;

          // Recessed shadow header above window
          ctx.fillStyle = shade(base, -0.16);
          ctx.fillRect(wx - 2, wy - 4, ww + 4, 5);

          // Window glass fill
          ctx.fillStyle = lit ? hex(litColor) : hex(darkColor);
          ctx.fillRect(wx, wy, ww, wh);

          // Interior blinds / warm room depth hint on lit windows
          if (lit) {
            ctx.fillStyle = shade(litColor, -0.14);
            const blindH = wh * (0.18 + rng() * 0.25);
            ctx.fillRect(wx + 1, wy + 1, ww - 2, blindH);
            if (rng() < 0.45) {
              // Subtle silhouette curtain on one edge
              ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
              ctx.fillRect(wx + 1, wy + 1, ww * 0.24, wh - 2);
            }
          }

          // Crisp Ligne Claire diagonal glass glint
          ctx.fillStyle = lit ? 'rgba(255,255,255,0.32)' : 'rgba(186,230,253,0.18)';
          ctx.beginPath();
          ctx.moveTo(wx + 2, wy + wh * 0.65);
          ctx.lineTo(wx + ww * 0.54, wy + 2);
          ctx.lineTo(wx + ww * 0.78, wy + 2);
          ctx.lineTo(wx + 2, wy + wh * 0.88);
          ctx.closePath();
          ctx.fill();

          // Window mullions & crisp frame
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.2;
          ctx.strokeRect(wx, wy, ww, wh);
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(wx + ww * 0.5, wy);
          ctx.lineTo(wx + ww * 0.5, wy + wh);
          ctx.moveTo(wx, wy + wh * 0.56);
          ctx.lineTo(wx + ww, wy + wh * 0.56);
          ctx.stroke();

          // Projecting concrete window sill
          ctx.fillStyle = shade(base, 0.10);
          ctx.fillRect(wx - 3, wy + wh, ww + 6, Math.max(3, rh * 0.065));
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 1.6;
          ctx.strokeRect(wx - 3, wy + wh, ww + 6, Math.max(3, rh * 0.065));
        }
      }
    }, { repeat: [1, 1] });
  },

  /** Rich Ligne Claire woodland moss & forest floor texture with layered tufts, roots, and pebbles */
  forestFloor(base = 0x3b5742, moss = 0x4f7553, repeat = [1, 1]) {
    return canvasTex(`lc_ff_${base}_${moss}`, 512, 512, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng((base ^ moss) % 997);

      // Soft organic moss & soil patches (gouache washes, clean edges)
      for (let i = 0; i < 16; i++) {
        const px = rng() * W;
        const py = rng() * H;
        const rx = 28 + rng() * 58;
        const ry = 20 + rng() * 44;
        ctx.fillStyle = i % 3 === 0 ? shade(base, -0.07) : hex(moss);
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, rng() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Scattered fallen pine needles / leaf flecks
      ctx.strokeStyle = shade(base, -0.22);
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 65; i++) {
        const x = 8 + rng() * (W - 16);
        const y = 8 + rng() * (H - 16);
        const ang = rng() * Math.PI * 2;
        const len = 7 + rng() * 11;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }

      // Hand-inked comic grass M-tufts
      ctx.strokeStyle = INK_HEX;
      for (let i = 0; i < 28; i++) {
        const x = 18 + rng() * (W - 36);
        const y = 20 + rng() * (H - 32);
        const s = 0.7 + rng() * 0.65;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(x - 10 * s, y);
        ctx.lineTo(x - 6 * s, y - 10 * s);
        ctx.lineTo(x - 1 * s, y - 3 * s);
        ctx.lineTo(x + 2 * s, y - 13 * s);
        ctx.lineTo(x + 6 * s, y - 3 * s);
        ctx.lineTo(x + 10 * s, y - 9 * s);
        ctx.lineTo(x + 12 * s, y);
        ctx.stroke();
      }

      // Outlined moss pebbles & tiny clover/leaf clusters
      for (let i = 0; i < 12; i++) {
        const px = 20 + rng() * (W - 40);
        const py = 20 + rng() * (H - 40);
        const rx = 5 + rng() * 8;
        const ry = 3.5 + rng() * 5;
        ctx.fillStyle = shade(base, 0.08);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(px, py, rx, ry, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }, { repeat });
  },

  /** Stepping-stone & packed-earth trail texture with hand-drawn border stones and comic contour strokes */
  cobblePath(dirt = 0x8a6d59, stone = 0x767c8a, repeat = [1, 1]) {
    return canvasTex(`lc_cobble_${dirt}_${stone}`, 512, 512, (ctx, W, H) => {
      ctx.fillStyle = hex(dirt);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng((dirt ^ stone) % 977);

      // Subtle wheel/foot-worn lighter center track
      const grad = ctx.createLinearGradient(0, 0, W, 0);
      grad.addColorStop(0, shade(dirt, -0.10));
      grad.addColorStop(0.18, hex(dirt));
      grad.addColorStop(0.5, shade(dirt, 0.06));
      grad.addColorStop(0.82, hex(dirt));
      grad.addColorStop(1, shade(dirt, -0.10));
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Embedded flat stepping flagstones along the path
      for (let i = 0; i < 14; i++) {
        const px = W * (0.20 + rng() * 0.60);
        const py = (i + 0.5) * (H / 14) + (rng() - 0.5) * 14;
        const rx = 20 + rng() * 24;
        const ry = 10 + rng() * 12;
        ctx.fillStyle = shade(stone, (rng() - 0.5) * 0.08);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.roundRect(px - rx, py - ry, rx * 2, ry * 2, 9);
        ctx.fill();
        ctx.stroke();
        // Tiny stone highlight bevel
        ctx.strokeStyle = shade(stone, 0.14);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(px - rx + 7, py - ry + 4);
        ctx.lineTo(px + rx - 10, py - ry + 4);
        ctx.stroke();
      }

      // Comic dirt contour dashes & gravel pebbles
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 32; i++) {
        const x = 16 + rng() * (W - 50);
        const y = 10 + rng() * (H - 20);
        const len = 10 + rng() * 22;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.quadraticCurveTo(x + len * 0.5, y - 2, x + len, y);
        ctx.stroke();
      }
      for (let i = 0; i < 18; i++) {
        const px = 14 + rng() * (W - 28);
        const py = 14 + rng() * (H - 28);
        ctx.fillStyle = shade(dirt, -0.12);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(px, py, 4 + rng() * 4, 2.5 + rng() * 2.5, rng(), 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }, { repeat });
  },

  /** Mossy carved volcanic stone masonry with ink cracks & weathered lichen */
  mossyStone(base = 0x6b7382, moss = 0x3b6349, repeat = [1, 1]) {
    return canvasTex(`lc_mstone_${base}_${moss}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = shade(base, -0.14);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng((base + moss) % 947);
      const rows = 6;
      const bh = H / rows;
      for (let r = 0; r < rows; r++) {
        let x = -(rng() * 32);
        while (x < W) {
          const bw = 44 + rng() * 38;
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.08);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.8;
          ctx.beginPath();
          ctx.roundRect(x + 2, r * bh + 2, bw - 4, bh - 4, 4);
          ctx.fill();
          ctx.stroke();

          // Carved inner relief line on some blocks
          if (rng() < 0.35) {
            ctx.strokeStyle = shade(base, -0.16);
            ctx.lineWidth = 1.6;
            ctx.strokeRect(x + 7, r * bh + 7, bw - 14, bh - 14);
          }
          // Moss patch clinging to mortar joint
          if (rng() < 0.32) {
            ctx.fillStyle = hex(moss);
            ctx.beginPath();
            ctx.ellipse(x + bw * 0.35, r * bh + bh - 4, 10 + rng() * 10, 4 + rng() * 3, 0, 0, Math.PI * 2);
            ctx.fill();
          }
          x += bw;
        }
      }
    }, { repeat });
  },

  /** Wet city asphalt with road seams, fine cracks & rain-sheen streaks */
  wetAsphalt(base = 0x393f4c, repeat = [1, 1]) {
    return canvasTex(`lc_wasph_${base}`, 512, 512, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rng = makeRng(base % 919);

      // Subtle darker tire-track wear bands
      ctx.fillStyle = shade(base, -0.05);
      ctx.fillRect(W * 0.18, 0, W * 0.14, H);
      ctx.fillRect(W * 0.68, 0, W * 0.14, H);

      // Subtle glossy rain-wet sheen streaks
      ctx.fillStyle = shade(base, 0.09);
      ctx.globalAlpha = 0.35;
      for (let i = 0; i < 12; i++) {
        const px = rng() * W;
        const py = rng() * H;
        ctx.beginPath();
        ctx.ellipse(px, py, 12 + rng() * 28, 35 + rng() * 65, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Crisp comic tar cracks & expansion seam
      ctx.strokeStyle = INK_HEX;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        let cx = rng() * W;
        let cy = rng() * H;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        for (let s = 0; s < 5; s++) {
          cx += (rng() - 0.5) * 36;
          cy += 12 + rng() * 28;
          ctx.lineTo(cx, cy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }, { repeat });
  },

  /** Overlapping Franco-Belgian roof tiles */
  roofTiles(base = 0xb4533c, repeat = [2, 2]) {
    return canvasTex(`lc_roof_${base}`, 256, 256, (ctx, W, H) => {
      ctx.fillStyle = hex(base);
      ctx.fillRect(0, 0, W, H);
      const rows = 8;
      const cols = 6;
      const rh = H / rows;
      const cw = W / cols;
      const rng = makeRng(base % 883);
      for (let r = 0; r < rows; r++) {
        const off = (r % 2) * cw * 0.5;
        for (let c = -1; c <= cols; c++) {
          const x = c * cw + off;
          const y = r * rh;
          ctx.fillStyle = shade(base, (rng() - 0.5) * 0.08);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + cw, y);
          ctx.lineTo(x + cw, y + rh * 0.72);
          ctx.quadraticCurveTo(x + cw * 0.5, y + rh * 1.15, x, y + rh * 0.72);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }, { repeat });
  },

  /** Detailed Ligne Claire Japanese/Urban Vending Machine front display */
  vendingFront(accent = 0xef4444) {
    return canvasTex(`lc_vend_${accent}`, 256, 384, (ctx, W, H) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 5;
      ctx.strokeRect(4, 4, W - 8, H - 8);

      // 3 rows of colorful beverage cans/bottles behind glass
      const cans = ['#ef4444', '#38bdf8', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#facc15'];
      for (let row = 0; row < 3; row++) {
        const ry = 22 + row * 94;
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(14, ry, W - 28, 76);
        ctx.strokeStyle = INK_HEX;
        ctx.lineWidth = 3;
        ctx.strokeRect(14, ry, W - 28, 76);

        for (let c = 0; c < 6; c++) {
          const cx = 24 + c * 36;
          const col = cans[(row * 5 + c) % cans.length];
          ctx.fillStyle = col;
          ctx.fillRect(cx, ry + 18, 24, 38);
          ctx.strokeStyle = INK_HEX;
          ctx.lineWidth = 2.2;
          ctx.strokeRect(cx, ry + 18, 24, 38);
          // White label band
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(cx + 2, ry + 28, 20, 10);
          // Glowing red/blue selection button under can
          ctx.fillStyle = c % 2 === 0 ? '#ef4444' : '#3b82f6';
          ctx.fillRect(cx + 3, ry + 61, 18, 9);
          ctx.strokeRect(cx + 3, ry + 61, 18, 9);
        }
      }

      // Lower illuminated header & pickup chute
      ctx.fillStyle = hex(accent);
      ctx.fillRect(14, 308, W - 28, 22);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(20, 338, W - 40, 34);
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.strokeRect(20, 338, W - 40, 34);
    }, { repeat: [1, 1] });
  },

  /** Illustrated framed Ligne Claire landscape painting for interiors */
  framedLandscape(skyA = 0x60a5fa, skyB = 0xfde68a, mtn = 0x5c6f94, seed = 1) {
    return canvasTex(`lc_art_${skyA}_${skyB}_${mtn}_${seed}`, 256, 192, (ctx, W, H) => {
      const g = ctx.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, hex(skyA));
      g.addColorStop(0.65, hex(skyB));
      g.addColorStop(1, '#f8fafc');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);

      // Sun
      ctx.fillStyle = '#fffbeb';
      ctx.strokeStyle = INK_HEX;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(W * 0.72, H * 0.30, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Mountain silhouette
      ctx.fillStyle = hex(mtn);
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, H * 0.62);
      ctx.lineTo(W * 0.28, H * 0.36);
      ctx.lineTo(W * 0.54, H * 0.58);
      ctx.lineTo(W * 0.78, H * 0.42);
      ctx.lineTo(W, H * 0.60);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Foreground hill
      ctx.fillStyle = '#4d7c52';
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.quadraticCurveTo(W * 0.45, H * 0.62, W, H * 0.78);
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }, { repeat: [1, 1] });
  },

  /** Soft drifting valley mist / ground fog ribbon texture (noInk transparent plane) */
  mistBand(color = 0x9fb5d4, seed = 1) {
    return canvasTex(`lc_mist_${color}_${seed}`, 512, 128, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      const c = new THREE.Color(color);
      const r = Math.round(c.r * 255);
      const g = Math.round(c.g * 255);
      const b = Math.round(c.b * 255);
      const rng = makeRng(seed * 31 + (color % 97));

      // Layered soft cloud-like mist wisps fading smoothly to 0 at edges
      for (let i = 0; i < 16; i++) {
        const cx = W * (0.12 + rng() * 0.76);
        const cy = H * (0.38 + rng() * 0.36);
        const rx = 55 + rng() * 95;
        const ry = 20 + rng() * 34;
        const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, rx);
        grad.addColorStop(0, `rgba(${r},${g},${b},0.34)`);
        grad.addColorStop(0.55, `rgba(${r},${g},${b},0.16)`);
        grad.addColorStop(1, `rgba(${r},${g},${b},0)`);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(1, ry / rx);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }, { repeat: [1, 1] });
  },

  /** Diagonal stylized volumetric moonbeam / sunbeam light shaft */
  lightShaft(color = 0xc7d9ff) {
    return canvasTex(`lc_shaft_${color}`, 128, 256, (ctx, W, H) => {
      ctx.clearRect(0, 0, W, H);
      const c = new THREE.Color(color);
      const r = Math.round(c.r * 255);
      const g = Math.round(c.g * 255);
      const b = Math.round(c.b * 255);
      const gradV = ctx.createLinearGradient(0, 0, 0, H);
      gradV.addColorStop(0, `rgba(${r},${g},${b},0.36)`);
      gradV.addColorStop(0.55, `rgba(${r},${g},${b},0.16)`);
      gradV.addColorStop(1, `rgba(${r},${g},${b},0.0)`);
      ctx.fillStyle = gradV;
      ctx.fillRect(0, 0, W, H);

      // Soft side feathering using destination-in
      ctx.globalCompositeOperation = 'destination-in';
      const gradH = ctx.createLinearGradient(0, 0, W, 0);
      gradH.addColorStop(0, 'rgba(255,255,255,0)');
      gradH.addColorStop(0.28, 'rgba(255,255,255,1)');
      gradH.addColorStop(0.72, 'rgba(255,255,255,1)');
      gradH.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gradH;
      ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'source-over';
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
