import { clamp01, easeOutBack, easeOutCubic, lerp } from '../utils/math.js';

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
    captionDur = 1.0,
    captionStyle = 'clean',
    highlight = '#fde047',
    speaker = null,
    titleCard = null,
    beatLocalTime = 0,
    beatDuration = 1,
    hud = null,
    globalTime = 0,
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

    // Diegetic HUDs (found-footage REC camera, CCTV, etc.)
    if (hud) this._drawHud(hud, globalTime);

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
        drawOption(choiceUI.optionA, H * 0.478, choiceUI.colorA || '#e68a19', choiceUI.accentA || '#c4710c');
      }
      if (choiceUI.optionB) {
        drawOption(choiceUI.optionB, H * 0.585, choiceUI.colorB || '#1d8f99', choiceUI.accentB || '#146f78');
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

    if (titleCard) this._drawTitleCard(titleCard, beatLocalTime, beatDuration, globalTime);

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
    if (captionStyle && captionStyle !== 'clean') {
      this._drawStyledCaption(raw, { style: captionStyle, t: captionLocalTime, dur: captionDur, yFrac, highlight, speaker, globalTime });
      return;
    }
    if (speaker) this._drawSpeakerTag(speaker, H * yFrac - Math.round(W * 0.075));
    this._drawCleanCaption(raw, captionLocalTime, yFrac, highlight);
  }

  _tokens(raw, highlight, base = '#ffffff') {
    const tokens = [];
    const regex = /\*([^*]+)\*/g;
    let last = 0;
    let m;
    while ((m = regex.exec(raw)) !== null) {
      if (m.index > last) for (const w of raw.slice(last, m.index).trim().split(/\s+/).filter(Boolean)) tokens.push({ word: w, color: base, hl: false });
      for (const w of m[1].trim().split(/\s+/).filter(Boolean)) tokens.push({ word: w, color: highlight, hl: true });
      last = regex.lastIndex;
    }
    if (last < raw.length) for (const w of raw.slice(last).trim().split(/\s+/).filter(Boolean)) tokens.push({ word: w, color: base, hl: false });
    return tokens;
  }

  /** Original clean white subtitle (unchanged look for legacy episodes). */
  _drawCleanCaption(raw, captionLocalTime, yFrac, highlight = '#fde047') {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    const fontSize = Math.max(24, Math.round(W * 0.052));
    const maxTextW = W * 0.84;
    ctx.font = `700 ${fontSize}px "DejaVu Sans", "Liberation Sans", "Segoe UI", Arial, sans-serif`;
    const tokens = this._tokens(raw, highlight);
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

  _drawSpeakerTag(speaker, y) {
    const ctx = this.ctx;
    const W = this.width;
    const name = speaker.name || speaker.id;
    if (!name) return;
    const col = speaker.nameColor || (speaker.look?.top != null ? `#${speaker.look.top.toString(16).padStart(6, '0')}` : '#38bdf8');
    ctx.save();
    const fs = Math.round(W * 0.03);
    ctx.font = `800 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    const tw = ctx.measureText(name.toUpperCase()).width;
    const pw = tw + fs * 1.4;
    const ph = fs * 1.6;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#0b0d12';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - pw / 2, y - ph / 2, pw, ph, ph / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.strokeText(name.toUpperCase(), W * 0.5, y + 1);
    ctx.fillText(name.toUpperCase(), W * 0.5, y + 1);
    ctx.restore();
  }

  /**
   * Styled captions: 'pop' (word-by-word karaoke bounce), 'bold' (heavy uppercase punch),
   * 'boxed' (dark pill), 'typewriter' (char reveal + cursor), 'horror' (jitter + red glow).
   */
  _drawStyledCaption(raw, { style, t, dur, yFrac, highlight, speaker, globalTime }) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const upper = style === 'pop' || style === 'bold';
    const tokens = this._tokens(raw, highlight).map((tk) => ({ ...tk, word: upper ? tk.word.toUpperCase() : tk.word }));
    const weight = style === 'typewriter' ? 700 : style === 'boxed' ? 750 : 900;
    const family = style === 'typewriter' ? '"DejaVu Sans Mono", "Liberation Mono", monospace' : '"DejaVu Sans", "Liberation Sans", Arial, sans-serif';
    let fontSize = Math.round(W * (style === 'bold' ? 0.068 : style === 'pop' ? 0.062 : style === 'typewriter' ? 0.045 : 0.05));
    const maxW = W * 0.86;
    ctx.save();
    const setFont = (fs) => { ctx.font = `${weight} ${fs}px ${family}`; };
    setFont(fontSize);
    // Line wrap (max 2 lines), shrink if still too wide
    const spaceW = () => ctx.measureText(' ').width;
    const measure = (arr) => arr.reduce((acc, tk, k) => acc + ctx.measureText(tk.word).width + (k ? spaceW() : 0), 0);
    let lines = [tokens];
    if (measure(tokens) > maxW && tokens.length > 1) {
      let best = 1;
      let bestDiff = Infinity;
      for (let k = 1; k < tokens.length; k++) {
        const d = Math.abs(measure(tokens.slice(0, k)) - measure(tokens.slice(k)));
        if (d < bestDiff) { bestDiff = d; best = k; }
      }
      lines = [tokens.slice(0, best), tokens.slice(best)];
    }
    let widest = Math.max(...lines.map(measure));
    if (widest > maxW) { fontSize = Math.floor(fontSize * (maxW / widest)); setFont(fontSize); widest = Math.max(...lines.map(measure)); }
    const lineH = fontSize * 1.22;
    const cy = H * yFrac - ((lines.length - 1) * lineH) / 2;

    // Timing for reveal styles
    const total = tokens.length;
    const revealDur = Math.max(0.2, (dur || 1) * 0.72);
    const wordIdxAt = Math.min(total - 1, Math.floor((t / revealDur) * total));
    const charsTotal = raw.replace(/\*/g, '').length;
    const charsShown = style === 'typewriter' ? Math.floor(clamp01(t / Math.max(0.2, (dur || 1) * 0.6)) * charsTotal) : Infinity;

    if (speaker) this._drawSpeakerTag(speaker, cy - lineH * 0.5 - fontSize * 0.75);

    if (style === 'boxed' || style === 'typewriter') {
      const padX = fontSize * 0.6;
      const padY = fontSize * 0.42;
      const bw = widest + padX * 2;
      const bh = lines.length * lineH + padY * 2 - (lineH - fontSize);
      const a = easeOutCubic(clamp01(t / 0.12));
      ctx.globalAlpha = a;
      ctx.fillStyle = style === 'typewriter' ? 'rgba(6,8,12,0.78)' : 'rgba(10,12,20,0.82)';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - bw / 2, cy - fontSize * 0.5 - padY, bw, bh, Math.min(22, fontSize * 0.5));
      ctx.fill();
      if (style === 'boxed') {
        ctx.fillStyle = highlight;
        ctx.fillRect(W * 0.5 - bw / 2 + 10, cy - fontSize * 0.5 - padY + bh - 6, bw - 20, 3);
      }
      ctx.globalAlpha = 1;
    }

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    let charCount = 0;
    let wordCounter = 0;
    let cursorPos = null;
    lines.forEach((line, li) => {
      const lw = measure(line);
      let x = W * 0.5 - lw / 2;
      const y = cy + li * lineH;
      for (const tk of line) {
        const k = wordCounter++;
        const w = ctx.measureText(tk.word).width;
        let scale = 1;
        let alpha = 1;
        let color = tk.color;
        let dy = 0;
        let dx = 0;
        if (style === 'pop') {
          const wStart = (k / total) * revealDur;
          const lu = clamp01((t - wStart) / 0.16);
          if (lu <= 0) { x += w + spaceW(); continue; }
          scale = easeOutBack(lu);
          alpha = clamp01(lu * 3);
          if (k === wordIdxAt && t < revealDur + 0.2) { color = tk.hl ? '#ffffff' : highlight; scale *= 1.08; }
        } else if (style === 'bold') {
          const pu = clamp01(t / 0.18);
          scale = lerp(1.25, 1, easeOutCubic(pu));
          alpha = clamp01(pu * 2.5);
        } else if (style === 'horror') {
          const fu = clamp01(t / 0.25);
          alpha = fu;
          dx = Math.sin(globalTime * 37 + k * 3.1) * 1.4;
          dy = Math.cos(globalTime * 29 + k * 2.3) * 1.2;
        } else if (style === 'boxed') {
          alpha = clamp01(t / 0.12);
        }
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(x + w / 2 + dx, y + dy);
        ctx.scale(scale, scale);
        let text = tk.word;
        if (style === 'typewriter') {
          const remain = charsShown - charCount;
          charCount += tk.word.length + 1;
          if (remain <= 0) { ctx.restore(); x += w + spaceW(); continue; }
          if (remain < tk.word.length) { text = tk.word.slice(0, remain); cursorPos = { x: x + ctx.measureText(text).width + 2, y }; }
          else cursorPos = { x: x + w + 2, y };
        }
        const tx = -w / 2;
        if (style !== 'boxed' && style !== 'typewriter') {
          ctx.shadowColor = style === 'horror' ? 'rgba(200,0,0,0.6)' : 'rgba(0,0,0,0.75)';
          ctx.shadowBlur = Math.round(fontSize * (style === 'horror' ? 0.5 : 0.15));
          ctx.shadowOffsetY = style === 'horror' ? 0 : Math.round(fontSize * 0.1);
          ctx.lineWidth = Math.max(6, Math.round(fontSize * (style === 'bold' || style === 'pop' ? 0.26 : 0.2)));
          ctx.strokeStyle = '#07080c';
          ctx.strokeText(text, tx, 0);
          ctx.shadowColor = 'transparent';
        }
        ctx.fillStyle = color;
        ctx.fillText(text, tx, 0);
        ctx.restore();
        x += w + spaceW();
      }
    });
    if (style === 'typewriter' && cursorPos && Math.floor(globalTime * 3) % 2 === 0) {
      ctx.fillStyle = highlight;
      ctx.fillRect(cursorPos.x, cursorPos.y - fontSize * 0.42, fontSize * 0.45, fontSize * 0.84);
    }
    ctx.restore();
  }

  /** Title / chapter cards: styles 'cinematic' | 'bold' | 'horror' | 'cute' | 'chapter'. */
  _drawTitleCard(card, lt, dur, globalTime) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const tin = card.in ?? 0;
    const tout = card.out ?? dur;
    if (lt < tin || lt > tout) return;
    const fi = clamp01((lt - tin) / 0.45);
    const fo = clamp01((tout - lt) / 0.45);
    const a = easeOutCubic(Math.min(fi, fo));
    const style = card.style || 'cinematic';
    const y = H * (card.y ?? 0.42);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (style === 'cinematic') {
      const fs = Math.round(W * 0.075);
      ctx.font = `300 ${fs}px "DejaVu Sans", Arial, sans-serif`;
      const text = (card.text || '').toUpperCase().split('').join('\u200A');
      ctx.fillStyle = card.color || '#f8fafc';
      ctx.shadowColor = 'rgba(0,0,0,0.7)';
      ctx.shadowBlur = 12;
      ctx.fillText(text, W / 2, y, W * 0.9);
      const lw = W * 0.5 * easeOutCubic(fi);
      ctx.fillRect(W / 2 - lw / 2, y + fs * 0.75, lw, 2);
      if (card.sub) {
        ctx.font = `600 ${Math.round(fs * 0.36)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.fillStyle = card.subColor || 'rgba(248,250,252,0.85)';
        ctx.fillText(card.sub.toUpperCase(), W / 2, y + fs * 1.25, W * 0.9);
      }
    } else if (style === 'bold' || style === 'chapter') {
      const fs = Math.round(W * (style === 'chapter' ? 0.06 : 0.1));
      const s = lerp(1.3, 1, easeOutBack(fi));
      ctx.translate(W / 2, y);
      ctx.scale(s, s);
      ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = fs * 0.22;
      ctx.strokeStyle = '#07080c';
      ctx.strokeText((card.text || '').toUpperCase(), 0, 0, W * 0.9);
      ctx.fillStyle = card.color || '#fde047';
      ctx.fillText((card.text || '').toUpperCase(), 0, 0, W * 0.9);
      if (card.sub) {
        ctx.font = `800 ${Math.round(fs * 0.38)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = fs * 0.1;
        ctx.strokeText(card.sub, 0, fs * 0.85, W * 0.9);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(card.sub, 0, fs * 0.85, W * 0.9);
      }
    } else if (style === 'horror') {
      const fs = Math.round(W * 0.09);
      const flick = Math.sin(globalTime * 31) > 0.85 ? 0.35 : 1;
      ctx.globalAlpha = a * flick;
      ctx.font = `900 ${fs}px "DejaVu Serif", Georgia, serif`;
      ctx.shadowColor = 'rgba(255,0,0,0.75)';
      ctx.shadowBlur = 24;
      ctx.fillStyle = card.color || '#dc2626';
      const jx = Math.sin(globalTime * 47) * 2;
      ctx.fillText((card.text || '').toUpperCase(), W / 2 + jx, y, W * 0.92);
      if (card.sub) {
        ctx.shadowBlur = 8;
        ctx.font = `600 ${Math.round(fs * 0.34)}px "DejaVu Serif", Georgia, serif`;
        ctx.fillStyle = '#f5f5f4';
        ctx.fillText(card.sub, W / 2, y + fs * 0.95, W * 0.9);
      }
    } else if (style === 'cute') {
      const fs = Math.round(W * 0.07);
      ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
      const tw = Math.min(W * 0.86, ctx.measureText(card.text || '').width + fs * 1.4);
      const s = lerp(0.6, 1, easeOutBack(fi));
      ctx.translate(W / 2, y);
      ctx.scale(s, s);
      ctx.fillStyle = card.bg || '#f472b6';
      ctx.strokeStyle = '#0b0d12';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.roundRect(-tw / 2, -fs * 0.85, tw, fs * 1.7, fs * 0.85);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = card.color || '#ffffff';
      ctx.fillText(card.text || '', 0, 2, tw - fs);
    }
    ctx.restore();
  }

  /** Diegetic HUD: 'rec' camcorder (found footage) or 'cctv' security cam. */
  _drawHud(hud, globalTime) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const type = typeof hud === 'string' ? hud : hud.type;
    const opts = typeof hud === 'object' ? hud : {};
    ctx.save();
    const fs = Math.round(W * 0.042);
    ctx.font = `700 ${fs}px "DejaVu Sans Mono", monospace`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.strokeStyle = 'rgba(248,250,252,0.9)';
    ctx.lineWidth = 3;
    const m = W * 0.06;
    const L = W * 0.08;
    // Corner brackets
    for (const [x, y, sx, sy] of [[m, m * 1.6, 1, 1], [W - m, m * 1.6, -1, 1], [m, H - m * 1.6, 1, -1], [W - m, H - m * 1.6, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(x, y + sy * L);
      ctx.lineTo(x, y);
      ctx.lineTo(x + sx * L, y);
      ctx.stroke();
    }
    const secs = Math.floor(globalTime + (opts.offset ?? 0));
    const ts = `${String(Math.floor(secs / 3600)).padStart(2, '0')}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    if (type === 'rec') {
      if (Math.floor(globalTime * 1.6) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.beginPath(); ctx.arc(m + fs * 0.9, m * 1.6 + fs * 1.4, fs * 0.38, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText('REC', m + fs * 1.6, m * 1.6 + fs * 1.4);
      ctx.textAlign = 'right';
      ctx.fillText(ts, W - m - fs * 0.5, m * 1.6 + fs * 1.4);
      // Battery
      const bx = W - m - fs * 2.6;
      const by = H - m * 1.6 - fs * 1.6;
      ctx.strokeRect(bx, by, fs * 2, fs * 0.9);
      ctx.fillRect(bx + fs * 2, by + fs * 0.25, fs * 0.18, fs * 0.4);
      ctx.fillStyle = (opts.battery ?? 0.25) < 0.3 ? '#ef4444' : '#f8fafc';
      ctx.fillRect(bx + 3, by + 3, (fs * 2 - 6) * (opts.battery ?? 0.25), fs * 0.9 - 6);
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(opts.label || 'SP', m + fs * 0.5, H - m * 1.6 - fs * 1.15);
    } else if (type === 'cctv') {
      ctx.textAlign = 'left';
      ctx.fillText(opts.label || 'CAM 03', m + fs * 0.5, m * 1.6 + fs * 1.4);
      ctx.textAlign = 'right';
      ctx.fillText(opts.date || '11-27-2026', W - m - fs * 0.5, m * 1.6 + fs * 1.4);
      ctx.fillText(ts, W - m - fs * 0.5, m * 1.6 + fs * 2.7);
    }
    ctx.restore();
  }
}
