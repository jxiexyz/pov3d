import { clamp01, easeOutCubic, lerp } from '../utils/math.js';

/**
 * Clean, minimalist 2-4 word white-with-dark-outline subtitle renderer
 * matching the reference 3D toon explainer style (no heavy pill/box),
 * plus crisp white-flash / fade transition overlay for World <-> Studio cuts.
 */
export class ToonCaptionOverlayRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 720;
    this.height = 1280;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
  }

  render({
    caption = null,
    captionLocalTime = 1.0,
    vignette = 0.08,
    yFrac = 0.77,
    flashAlpha = 0,
    flashColor = '#ffffff',
    ageBadge = null,
    blinkAmount = 0,
    choiceUI = null,
  } = {}) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Subtle edge vignette
    if (vignette > 0.005) {
      const grad = ctx.createRadialGradient(
        W * 0.5,
        H * 0.5,
        Math.min(W, H) * 0.42,
        W * 0.5,
        H * 0.5,
        Math.max(W, H) * 0.78
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(6,10,20,${clamp01(vignette)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    // POV Eyelid Blink overlay (curved upper + lower black eyelids closing in)
    if (blinkAmount > 0.005) {
      const b = clamp01(blinkAmount);
      ctx.save();
      ctx.fillStyle = '#040508';
      const cover = b * (H * 0.56);
      const curve = (1 - b) * (H * 0.14);
      // Upper eyelid
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, cover);
      ctx.quadraticCurveTo(W * 0.5, Math.max(0, cover - curve), 0, cover);
      ctx.closePath();
      ctx.fill();
      // Lower eyelid
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(W, H);
      ctx.lineTo(W, H - cover);
      ctx.quadraticCurveTo(W * 0.5, Math.min(H, H - cover + curve), 0, H - cover);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Interactive Cliffhanger A/B Choice UI (reference POV horror ending)
    if (choiceUI) {
      ctx.save();
      const fade = clamp01(choiceUI.alpha ?? 1);
      ctx.globalAlpha = fade;

      // Subtle dark scrim so buttons pop cleanly over blurred freeze-frame
      ctx.fillStyle = 'rgba(10, 14, 24, 0.46)';
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5;
      // Title question
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(W * 0.068)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.strokeText(choiceUI.title || 'What would you do?', cx, H * 0.375);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(choiceUI.title || 'What would you do?', cx, H * 0.375);

      const drawOption = (opt, yPos, fillHex, accentHex) => {
        const bw = W * 0.86;
        const bh = H * 0.082;
        const bx = cx - bw * 0.5;
        const by = yPos - bh * 0.5;
        const r = 20;

        // Soft drop shadow
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,0.55)';
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 6;
        ctx.fillStyle = fillHex;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, r);
        ctx.fill();
        ctx.restore();

        // Crisp dark ink border
        ctx.strokeStyle = '#11161f';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, r);
        ctx.stroke();

        // White circular letter badge
        const badgeR = bh * 0.31;
        const badgeX = bx + bh * 0.52;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(badgeX, yPos, badgeR, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = accentHex;
        ctx.font = `900 ${Math.round(bh * 0.42)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(opt.key, badgeX, yPos + 1);

        // Option text
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = `800 ${Math.round(W * 0.044)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.fillText(opt.label, badgeX + badgeR + 18, yPos + 1, bw - (badgeR * 2 + 64));
      };

      if (choiceUI.optionA) {
        drawOption(choiceUI.optionA, H * 0.478, '#e68a19', '#c4710c');
      }
      if (choiceUI.optionB) {
        drawOption(choiceUI.optionB, H * 0.585, '#1d8f99', '#146f78');
      }

      if (choiceUI.footer) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `700 ${Math.round(W * 0.042)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = 'rgba(0,0,0,0.85)';
        ctx.strokeText(choiceUI.footer, cx, H * 0.682);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillText(choiceUI.footer, cx, H * 0.682);
      }

      ctx.restore();
    }

    // Crisp cel-shaded Age / Year milestone pill (top-center safe zone for "Born As..." stories)
    if (ageBadge && ageBadge.label) {
      ctx.save();
      const bx = W * 0.5;
      const by = H * 0.085;
      const bw = Math.round(W * 0.56);
      const bh = ageBadge.sub ? 88 : 58;
      ctx.fillStyle = ageBadge.bg || 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = '#111827';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 22);
      ctx.fill();
      ctx.stroke();

      // Colored accent stripe on left edge
      ctx.fillStyle = ageBadge.color || '#22c55e';
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5 + 8, by - bh * 0.5 + 8, 12, bh - 16, 6);
      ctx.fill();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = ageBadge.color || '#fde047';
      ctx.font = `900 ${Math.round(W * 0.046)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.fillText(ageBadge.label, bx + 6, ageBadge.sub ? by - 14 : by + 2);

      if (ageBadge.sub) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = `700 ${Math.round(W * 0.028)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.fillText(ageBadge.sub, bx + 6, by + 22);
      }
      ctx.restore();
    }

    // White/color flash transition (e.g., Story -> Explainer Studio cut)
    if (flashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = clamp01(flashAlpha);
      ctx.fillStyle = flashColor;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    if (!caption) return;

    const raw = String(caption).trim();
    if (!raw) return;

    ctx.save();
    // Clean, legible subtitle matching reference (~36-40px on 720px width)
    const fontSize = Math.max(24, Math.round(W * 0.052));
    const maxTextW = W * 0.84;
    ctx.font = `700 ${fontSize}px "DejaVu Sans", "Liberation Sans", "Segoe UI", Arial, sans-serif`;

    // Support optional *highlight* in warm yellow while keeping standard words crisp white
    const tokens = [];
    const regex = /\*([^*]+)\*/g;
    let last = 0;
    let m;
    while ((m = regex.exec(raw)) !== null) {
      if (m.index > last) {
        for (const w of raw.slice(last, m.index).trim().split(/\s+/).filter(Boolean)) {
          tokens.push({ word: w, color: '#ffffff' });
        }
      }
      for (const w of m[1].trim().split(/\s+/).filter(Boolean)) {
        tokens.push({ word: w, color: '#fde047' });
      }
      last = regex.lastIndex;
    }
    if (last < raw.length) {
      for (const w of raw.slice(last).trim().split(/\s+/).filter(Boolean)) {
        tokens.push({ word: w, color: '#ffffff' });
      }
    }

    const fadeU = clamp01((Number.isFinite(captionLocalTime) ? captionLocalTime : 1.0) / 0.08);
    const alpha = lerp(0.35, 1.0, easeOutCubic(fadeU));
    const scale = lerp(0.95, 1.0, easeOutCubic(fadeU));

    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, H * yFrac);
    ctx.scale(scale, scale);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    const spaceW = ctx.measureText(' ').width;
    const fullStr = tokens.map((t) => t.word).join(' ');
    const totalW = ctx.measureText(fullStr).width;
    const fit = totalW > maxTextW ? maxTextW / totalW : 1;
    ctx.scale(fit, 1);

    let x = -totalW * 0.5;
    for (const tok of tokens) {
      const w = ctx.measureText(tok.word).width;
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.82)';
      ctx.shadowBlur = Math.round(fontSize * 0.18);
      ctx.shadowOffsetY = Math.round(fontSize * 0.08);
      ctx.lineWidth = Math.max(6, Math.round(fontSize * 0.2));
      ctx.strokeStyle = '#090b10';
      ctx.strokeText(tok.word, x, 0);
      ctx.restore();

      ctx.fillStyle = tok.color;
      ctx.fillText(tok.word, x, 0);
      x += w + spaceW;
    }
    ctx.restore();
  }
}
