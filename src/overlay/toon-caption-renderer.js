import { clamp01, easeOutBack, easeOutCubic, lerp } from '../utils/math.js';

/**
 * LIGNE CLAIRE CAPTION & DIEGETIC UI RENDERER
 *
 * Crisp Franco-Belgian comic book lettering:
 *  - Clean bold typography with crisp dark India-ink stroke (`#16151d`) + solid comic drop-offset shadow
 *  - Comic pill speaker tags, clean graphic title cards, eyelid blinks, and A/B interactive cards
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
    vignette = 0.0,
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

    if (vignette > 0.005) {
      const grad = ctx.createRadialGradient(
        W * 0.5, H * 0.5, Math.min(W, H) * 0.45,
        W * 0.5, H * 0.5, Math.max(W, H) * 0.8
      );
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(1, `rgba(14,14,24,${clamp01(vignette)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }

    if (hud) this._drawHud(hud, globalTime);

    if (blinkAmount > 0.005) {
      const b = clamp01(blinkAmount);
      ctx.save();
      ctx.fillStyle = '#12111a';
      const cover = b * (H * 0.56);
      const curve = (1 - b) * (H * 0.14);
      ctx.beginPath();
      ctx.moveTo(0, 0); ctx.lineTo(W, 0); ctx.lineTo(W, cover);
      ctx.quadraticCurveTo(W * 0.5, Math.max(0, cover - curve), 0, cover);
      ctx.closePath(); ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0, H); ctx.lineTo(W, H); ctx.lineTo(W, H - cover);
      ctx.quadraticCurveTo(W * 0.5, Math.min(H, H - cover + curve), 0, H - cover);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    if (choiceUI) {
      ctx.save();
      const fade = clamp01(choiceUI.alpha ?? 1);
      ctx.globalAlpha = fade;
      ctx.fillStyle = 'rgba(22, 21, 29, 0.42)';
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const titleRaw = choiceUI.title || 'What would you do?';
      const titleLines = titleRaw.includes('\n') ? titleRaw.split('\n') : [titleRaw];
      const titleFs = titleLines.length > 1 ? Math.round(W * 0.056) : Math.round(W * 0.066);
      ctx.font = `900 ${titleFs}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#16151d';
      const baseTitleY = titleLines.length > 1 ? H * 0.338 : H * 0.375;
      titleLines.forEach((ln, li) => {
        const ty = baseTitleY + li * (titleFs * 1.24);
        ctx.strokeText(ln, cx, ty, W * 0.90);
        ctx.fillStyle = li === 0 && titleLines.length > 1 ? '#fde047' : '#fffbeb';
        ctx.fillText(ln, cx, ty, W * 0.90);
      });

      const drawOption = (opt, yPos, fillHex, accentHex) => {
        const bw = W * 0.86;
        const bh = H * 0.082;
        const bx = cx - bw * 0.5;
        const by = yPos - bh * 0.5;
        const r = 20;

        // Solid Ligne Claire comic offset shadow
        ctx.fillStyle = '#16151d';
        ctx.beginPath();
        ctx.roundRect(bx + 5, by + 6, bw, bh, r);
        ctx.fill();

        ctx.fillStyle = fillHex;
        ctx.strokeStyle = '#16151d';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.roundRect(bx, by, bw, bh, r);
        ctx.fill();
        ctx.stroke();

        const badgeR = bh * 0.31;
        const badgeX = bx + bh * 0.52;
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.arc(badgeX, yPos, badgeR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = accentHex;
        ctx.font = `900 ${Math.round(bh * 0.42)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(opt.key, badgeX, yPos + 1);

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'left';
        ctx.font = `800 ${Math.round(W * 0.044)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.fillText(opt.label, badgeX + badgeR + 18, yPos + 1, bw - (badgeR * 2 + 64));
      };

      if (choiceUI.optionA) drawOption(choiceUI.optionA, H * 0.478, choiceUI.colorA || '#ea580c', choiceUI.accentA || '#c2410c');
      if (choiceUI.optionB) drawOption(choiceUI.optionB, H * 0.585, choiceUI.colorB || '#0d9488', choiceUI.accentB || '#0f766e');
      if (choiceUI.footer) {
        ctx.font = `800 ${Math.round(W * 0.036)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#16151d';
        ctx.strokeText(choiceUI.footer, cx, H * 0.665);
        ctx.fillStyle = '#fde047';
        ctx.fillText(choiceUI.footer, cx, H * 0.665);
      }
      ctx.restore();
    }

    if (ageBadge && ageBadge.label) {
      ctx.save();
      const bx = W * 0.5;
      const by = H * 0.085;
      const bw = Math.round(W * 0.56);
      const bh = ageBadge.sub ? 88 : 58;
      ctx.fillStyle = ageBadge.bg || '#fffbeb';
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.roundRect(bx - bw * 0.5, by - bh * 0.5, bw, bh, 18);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#16151d';
      ctx.font = `900 ${Math.round(W * 0.045)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.fillText(ageBadge.label, bx, ageBadge.sub ? by - 14 : by + 2);
      if (ageBadge.sub) {
        ctx.fillStyle = '#475569';
        ctx.font = `700 ${Math.round(W * 0.028)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.fillText(ageBadge.sub, bx, by + 20);
      }
      ctx.restore();
    }

    if (titleCard) this._drawTitleCard(titleCard, beatLocalTime, beatDuration, globalTime);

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

  _tokens(raw, highlight, base = '#fffef7') {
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

  _drawCleanCaption(raw, captionLocalTime, yFrac, highlight = '#fde047') {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    const fontSize = Math.max(24, Math.round(W * 0.052));
    const maxTextW = W * 0.84;
    ctx.font = `800 ${fontSize}px "DejaVu Sans", "Liberation Sans", Arial, sans-serif`;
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
    const lw = Math.max(7, Math.round(fontSize * 0.22));
    for (const tok of tokens) {
      const w = ctx.measureText(tok.word).width;
      // Crisp hard comic drop-offset + India-ink outline (zero muddy blur!)
      ctx.lineWidth = lw;
      ctx.strokeStyle = '#16151d';
      ctx.strokeText(tok.word, x + 2, 4);
      ctx.strokeText(tok.word, x, 0);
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
    const col = speaker.nameColor || (speaker.look?.top != null ? `#${speaker.look.top.toString(16).padStart(6, '0')}` : '#facc15');
    ctx.save();
    const fs = Math.round(W * 0.030);
    ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    const tw = ctx.measureText(name.toUpperCase()).width;
    const pw = tw + fs * 1.5;
    const ph = fs * 1.65;
    // Hard comic shadow + crisp outlined speech tag
    ctx.fillStyle = '#16151d';
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - pw / 2 + 2, y - ph / 2 + 3, pw, ph, ph / 2);
    ctx.fill();

    ctx.fillStyle = col;
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - pw / 2, y - ph / 2, pw, ph, ph / 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.5;
    ctx.strokeStyle = '#16151d';
    ctx.strokeText(name.toUpperCase(), W * 0.5, y + 1);
    ctx.fillText(name.toUpperCase(), W * 0.5, y + 1);
    ctx.restore();
  }

  _drawStyledCaption(raw, { style, t, dur, yFrac, highlight, speaker, globalTime }) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const upper = style === 'pop' || style === 'bold';
    const tokens = this._tokens(raw, highlight).map((tk) => ({ ...tk, word: upper ? tk.word.toUpperCase() : tk.word }));
    const weight = style === 'typewriter' ? 700 : 900;
    const family = style === 'typewriter' ? '"DejaVu Sans Mono", "Liberation Mono", monospace' : '"DejaVu Sans", "Liberation Sans", Arial, sans-serif';
    let fontSize = Math.round(W * (style === 'bold' ? 0.066 : style === 'pop' ? 0.060 : style === 'typewriter' ? 0.044 : 0.05));
    const maxW = W * 0.86;
    ctx.save();
    const setFont = (fs) => { ctx.font = `${weight} ${fs}px ${family}`; };
    setFont(fontSize);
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
    const lineH = fontSize * 1.24;
    const cy = H * yFrac - ((lines.length - 1) * lineH) / 2;

    const total = tokens.length;
    const revealDur = Math.max(0.2, (dur || 1) * 0.72);
    const wordIdxAt = Math.min(total - 1, Math.floor((t / revealDur) * total));
    const charsTotal = raw.replace(/\*/g, '').length;
    const charsShown = style === 'typewriter' ? Math.floor(clamp01(t / Math.max(0.2, (dur || 1) * 0.6)) * charsTotal) : Infinity;

    if (speaker) this._drawSpeakerTag(speaker, cy - lineH * 0.5 - fontSize * 0.78);

    if (style === 'boxed' || style === 'typewriter') {
      // Ligne Claire comic caption cartouche box!
      const padX = fontSize * 0.65;
      const padY = fontSize * 0.45;
      const bw = widest + padX * 2;
      const bh = lines.length * lineH + padY * 2 - (lineH - fontSize);
      const a = easeOutCubic(clamp01(t / 0.12));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#16151d';
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - bw / 2 + 4, cy - fontSize * 0.5 - padY + 4, bw, bh, 12);
      ctx.fill();
      ctx.fillStyle = '#1e2230';
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(W * 0.5 - bw / 2, cy - fontSize * 0.5 - padY, bw, bh, 12);
      ctx.fill();
      ctx.stroke();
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
          if (k === wordIdxAt && t < revealDur + 0.2) { color = tk.hl ? '#ffffff' : highlight; scale *= 1.06; }
        } else if (style === 'bold') {
          const pu = clamp01(t / 0.18);
          scale = lerp(1.2, 1, easeOutCubic(pu));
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
          ctx.lineWidth = Math.max(7, Math.round(fontSize * 0.25));
          ctx.strokeStyle = '#16151d';
          ctx.strokeText(text, tx + 2, 4);
          ctx.strokeText(text, tx, 0);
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

  _drawTitleCard(card, lt, dur, globalTime) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const tin = card.in ?? 0;
    const tout = card.out ?? dur;
    if (lt < tin || lt > tout) return;
    const fi = clamp01((lt - tin) / 0.4);
    const fo = clamp01((tout - lt) / 0.4);
    const a = easeOutCubic(Math.min(fi, fo));
    const y = H * (card.y ?? 0.42);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';

    // Ligne Claire comic album banner style across all title cards
    const fs = Math.round(W * 0.072);
    const s = lerp(0.92, 1, easeOutBack(fi));
    ctx.translate(W / 2, y);
    ctx.scale(s, s);
    ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    ctx.lineWidth = fs * 0.22;
    ctx.strokeStyle = '#16151d';
    const titleStr = (card.text || '').toUpperCase();
    ctx.strokeText(titleStr, 3, 4, W * 0.9);
    ctx.strokeText(titleStr, 0, 0, W * 0.9);
    ctx.fillStyle = card.color || (card.style === 'horror' ? '#f87171' : card.style === 'cute' ? '#fbcfe8' : '#fef08a');
    ctx.fillText(titleStr, 0, 0, W * 0.9);
    if (card.sub) {
      ctx.font = `800 ${Math.round(fs * 0.38)}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineWidth = fs * 0.12;
      ctx.strokeText(card.sub, 0, fs * 0.82, W * 0.9);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(card.sub, 0, fs * 0.82, W * 0.9);
    }
    ctx.restore();
  }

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
    const m = W * 0.06;
    const L = W * 0.08;
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 6;
    for (const [x, y, sx, sy] of [[m, m * 1.6, 1, 1], [W - m, m * 1.6, -1, 1], [m, H - m * 1.6, 1, -1], [W - m, H - m * 1.6, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
    }
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 3;
    for (const [x, y, sx, sy] of [[m, m * 1.6, 1, 1], [W - m, m * 1.6, -1, 1], [m, H - m * 1.6, 1, -1], [W - m, H - m * 1.6, -1, -1]]) {
      ctx.beginPath(); ctx.moveTo(x, y + sy * L); ctx.lineTo(x, y); ctx.lineTo(x + sx * L, y); ctx.stroke();
    }
    const secs = Math.floor(globalTime + (opts.offset ?? 0));
    const ts = `${String(Math.floor(secs / 3600)).padStart(2, '0')}:${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    if (type === 'rec') {
      if (Math.floor(globalTime * 1.6) % 2 === 0) {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#16151d';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(m + fs * 0.9, m * 1.6 + fs * 1.4, fs * 0.38, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      }
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 4;
      ctx.textAlign = 'left';
      ctx.strokeText('REC', m + fs * 1.6, m * 1.6 + fs * 1.4);
      ctx.fillText('REC', m + fs * 1.6, m * 1.6 + fs * 1.4);
      ctx.textAlign = 'right';
      ctx.strokeText(ts, W - m - fs * 0.5, m * 1.6 + fs * 1.4);
      ctx.fillText(ts, W - m - fs * 0.5, m * 1.6 + fs * 1.4);
    } else if (type === 'cctv') {
      ctx.fillStyle = '#f8fafc';
      ctx.textAlign = 'left';
      ctx.fillText(opts.label || 'CAM 03', m + fs * 0.5, m * 1.6 + fs * 1.4);
      ctx.textAlign = 'right';
      ctx.fillText(ts, W - m - fs * 0.5, m * 1.6 + fs * 1.4);
    }
    ctx.restore();
  }
}
