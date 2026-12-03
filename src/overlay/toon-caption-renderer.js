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
    speedLines = 0,
    underwaterTint = 0,
    waterRiseFrac = 0,
    locationStamp = null,
    recapChoice = null,
  } = {}) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (underwaterTint > 0.01 || waterRiseFrac > 0.01) {
      this._drawUnderwaterTint(clamp01(underwaterTint), clamp01(waterRiseFrac), globalTime);
    }

    if (speedLines > 0.02) {
      this._drawSpeedLines(clamp01(speedLines), globalTime);
    }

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
    if (locationStamp) this._drawLocationStamp(locationStamp);
    if (recapChoice) this._drawRecapChoice(recapChoice);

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
      ctx.fillStyle = `rgba(16, 17, 24, ${choiceUI.backdropAlpha ?? 0.62})`;
      ctx.fillRect(0, 0, W, H);

      const cx = W * 0.5;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (choiceUI.kicker) {
        ctx.font = `800 ${Math.round(W * 0.032)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#16151d';
        ctx.strokeText(String(choiceUI.kicker).toUpperCase(), cx, H * 0.285, W * 0.88);
        ctx.fillStyle = '#fde047';
        ctx.fillText(String(choiceUI.kicker).toUpperCase(), cx, H * 0.285, W * 0.88);
      }

      const titleRaw = choiceUI.title || 'WHAT WOULD\nYOU DO?';
      const titleLines = titleRaw.includes('\n') ? titleRaw.split('\n') : [titleRaw];
      const titleFs = titleLines.length > 1 ? Math.round(W * 0.068) : Math.round(W * 0.066);
      ctx.font = `900 ${titleFs}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineJoin = 'round';
      ctx.lineWidth = 10;
      ctx.strokeStyle = '#16151d';
      const baseTitleY = choiceUI.kicker ? H * 0.342 : (titleLines.length > 1 ? H * 0.338 : H * 0.375);
      titleLines.forEach((ln, li) => {
        const ty = baseTitleY + li * (titleFs * 1.18);
        ctx.strokeText(ln, cx, ty, W * 0.90);
        ctx.fillStyle = choiceUI.kicker ? '#ffffff' : (li === 0 && titleLines.length > 1 ? '#fde047' : '#fffbeb');
        ctx.fillText(ln, cx, ty, W * 0.90);
      });

      const drawOption = (opt, yPos, fillHex, accentHex) => {
        const bw = W * 0.86;
        const bh = H * 0.078;
        const bx = cx - bw * 0.5;
        const by = yPos - bh * 0.5;
        const r = 18;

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

        const hasKey = Boolean(opt.key);
        if (hasKey) {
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
          ctx.font = `900 ${Math.round(W * 0.044)}px "DejaVu Sans", Arial, sans-serif`;
          ctx.fillText(opt.label, badgeX + badgeR + 18, yPos + 1, bw - (badgeR * 2 + 64));
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.textAlign = 'center';
          ctx.font = `900 ${Math.round(W * 0.046)}px "DejaVu Sans", Arial, sans-serif`;
          ctx.fillText(opt.label, cx, yPos + 1, bw - 36);
        }
      };

      const yA = choiceUI.orLabel ? H * 0.470 : H * 0.478;
      const yB = choiceUI.orLabel ? H * 0.600 : H * 0.585;
      if (choiceUI.optionA) drawOption(choiceUI.optionA, yA, choiceUI.colorA || '#2563eb', choiceUI.accentA || '#1d4ed8');
      if (choiceUI.orLabel) {
        ctx.textAlign = 'center';
        ctx.font = `900 ${Math.round(W * 0.036)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = 6;
        ctx.strokeStyle = '#16151d';
        ctx.strokeText(choiceUI.orLabel, cx, (yA + yB) * 0.5);
        ctx.fillStyle = '#fde047';
        ctx.fillText(choiceUI.orLabel, cx, (yA + yB) * 0.5);
      }
      if (choiceUI.optionB) drawOption(choiceUI.optionB, yB, choiceUI.colorB || '#dc2626', choiceUI.accentB || '#b91c1c');
      if (choiceUI.footer) {
        ctx.textAlign = 'center';
        ctx.font = `800 ${Math.round(W * 0.036)}px "DejaVu Sans", Arial, sans-serif`;
        ctx.lineWidth = 7;
        ctx.strokeStyle = '#16151d';
        ctx.strokeText(choiceUI.footer, cx, yB + H * 0.088);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(choiceUI.footer, cx, yB + H * 0.088);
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
    if (captionStyle === 'survival' || captionStyle === 'color_clean') {
      this._drawSurvivalCaption(raw, captionLocalTime, yFrac, highlight, speaker);
      return;
    }
    if (captionStyle && captionStyle !== 'clean') {
      this._drawStyledCaption(raw, { style: captionStyle, t: captionLocalTime, dur: captionDur, yFrac, highlight, speaker, globalTime });
      return;
    }
    this._drawCleanCaption(raw, captionLocalTime, yFrac, highlight, speaker);
  }

  _tokens(raw, highlight, base = '#fffef7') {
    // Parse *highlighted* spans while keeping punctuation attached to adjacent words (zero stray spaces before ! ? . ,)
    const parts = [];
    const regex = /\*([^*]+)\*/g;
    let last = 0;
    let m;
    while ((m = regex.exec(raw)) !== null) {
      if (m.index > last) parts.push({ text: raw.slice(last, m.index), color: base, hl: false });
      parts.push({ text: m[1], color: highlight, hl: true });
      last = regex.lastIndex;
    }
    if (last < raw.length) parts.push({ text: raw.slice(last), color: base, hl: false });

    const words = [];
    let current = [];
    const flush = () => {
      if (current.length) {
        words.push({
          word: current.map((s) => s.text).join(''),
          segs: current,
          hl: current.some((s) => s.hl),
          color: current.find((s) => s.hl)?.color || current[0].color,
        });
        current = [];
      }
    };
    for (const p of parts) {
      const pieces = p.text.split(/(\s+)/);
      for (const piece of pieces) {
        if (!piece) continue;
        if (/^\s+$/.test(piece)) {
          flush();
        } else {
          current.push({ text: piece, color: p.color, hl: p.hl });
        }
      }
    }
    flush();
    return words;
  }

  _drawWordToken(tok, x, y, { drawOutline = true, lw = 8, colorOverride = null, textOverride = null } = {}) {
    const ctx = this.ctx;
    if (textOverride != null) {
      if (drawOutline) {
        ctx.lineWidth = lw;
        ctx.strokeStyle = '#16151d';
        ctx.strokeText(textOverride, x + 2, y + 4);
        ctx.strokeText(textOverride, x, y);
      }
      ctx.fillStyle = colorOverride || tok.color;
      ctx.fillText(textOverride, x, y);
      return;
    }
    let cx = x;
    const segs = tok.segs || [{ text: tok.word, color: tok.color }];
    if (drawOutline) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = '#16151d';
      ctx.strokeText(tok.word, x + 2, y + 4);
      ctx.strokeText(tok.word, x, y);
    }
    for (const s of segs) {
      ctx.fillStyle = colorOverride || s.color;
      ctx.fillText(s.text, cx, y);
      cx += ctx.measureText(s.text).width;
    }
  }

  _wrapTokens(tokens, maxW) {
    const ctx = this.ctx;
    const spaceW = ctx.measureText(' ').width;
    const measure = (arr) => arr.reduce((acc, tk, k) => acc + ctx.measureText(tk.word).width + (k ? spaceW : 0), 0);
    if (measure(tokens) <= maxW || tokens.length <= 1) return [tokens];
    let best = 1;
    let bestDiff = Infinity;
    for (let k = 1; k < tokens.length; k++) {
      const w0 = measure(tokens.slice(0, k));
      const w1 = measure(tokens.slice(k));
      const over = Math.max(0, w0 - maxW) + Math.max(0, w1 - maxW);
      const score = over * 4 + Math.abs(w0 - w1);
      if (score < bestDiff) { bestDiff = score; best = k; }
    }
    return [tokens.slice(0, best), tokens.slice(best)];
  }

  _drawCleanCaption(raw, captionLocalTime, yFrac, highlight = '#fde047', speaker = null) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    let fontSize = Math.max(25, Math.round(W * 0.052));
    const maxTextW = W * 0.86;
    const setFont = (fs) => { ctx.font = `900 ${fs}px "DejaVu Sans", "Liberation Sans", Arial, sans-serif`; };
    setFont(fontSize);
    const tokens = this._tokens(raw, highlight);
    let lines = this._wrapTokens(tokens, maxTextW);
    const spaceW = () => ctx.measureText(' ').width;
    const measure = (arr) => arr.reduce((acc, tk, k) => acc + ctx.measureText(tk.word).width + (k ? spaceW() : 0), 0);
    let widest = Math.max(...lines.map(measure));
    if (widest > maxTextW) {
      fontSize = Math.max(20, Math.floor(fontSize * (maxTextW / widest)));
      setFont(fontSize);
    }
    const lineH = fontSize * 1.24;
    const cy = H * yFrac - ((lines.length - 1) * lineH) * 0.5;

    if (speaker) this._drawSpeakerTag(speaker, cy - lineH * 0.5 - fontSize * 0.72);

    const fadeU = clamp01((Number.isFinite(captionLocalTime) ? captionLocalTime : 1.0) / 0.10);
    const alpha = lerp(0.25, 1.0, easeOutCubic(fadeU));
    const scale = lerp(0.94, 1.0, easeOutBack(fadeU));
    ctx.globalAlpha = alpha;
    ctx.translate(W * 0.5, cy);
    ctx.scale(scale, scale);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const lw = Math.max(8, Math.round(fontSize * 0.24));
    const sw = spaceW();
    lines.forEach((line, li) => {
      const totalW = measure(line);
      let x = -totalW * 0.5;
      const y = li * lineH;
      for (const tok of line) {
        const w = ctx.measureText(tok.word).width;
        this._drawWordToken(tok, x, y, { drawOutline: true, lw });
        x += w + sw;
      }
    });
    ctx.restore();
  }

  _drawSpeakerTag(speaker, y) {
    const ctx = this.ctx;
    const W = this.width;
    const name = speaker.name || speaker.id;
    if (!name) return;
    const isAlex = speaker.isMC || String(speaker.id || name).toLowerCase() === 'alex';
    const col = speaker.nameColor || (isAlex ? '#38bdf8' : (speaker.look?.top != null ? `#${speaker.look.top.toString(16).padStart(6, '0')}` : '#facc15'));
    ctx.save();
    const fs = Math.round(W * 0.030);
    ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    const label = name.toUpperCase();
    const tw = ctx.measureText(label).width;
    const extraW = isAlex ? fs * 0.65 : 0;
    const pw = tw + fs * 1.55 + extraW;
    const ph = fs * 1.68;
    const rx = W * 0.5 - pw / 2;
    const ry = y - ph / 2;

    // Hard comic offset shadow
    ctx.fillStyle = '#16151d';
    ctx.beginPath();
    ctx.roundRect(rx + 2.5, ry + 3.5, pw, ph, ph / 2);
    ctx.fill();

    // Pill body + clean studio top gloss band
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, ph / 2);
    ctx.fillStyle = col;
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(rx, ry, pw, ph * 0.42);
    ctx.restore();

    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, ph / 2);
    ctx.stroke();

    // Signature amber POV dot for Alex MC branding
    let textX = W * 0.5;
    if (isAlex) {
      const dotX = rx + fs * 0.72;
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = '#16151d';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(dotX, y, fs * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      textX = W * 0.5 + fs * 0.24;
    }

    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 4.6;
    ctx.strokeStyle = '#16151d';
    ctx.strokeText(label, textX, y + 1);
    ctx.fillText(label, textX, y + 1);
    ctx.restore();
  }

  _drawStyledCaption(raw, { style, t, dur, yFrac, highlight, speaker, globalTime }) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const upper = style === 'pop' || style === 'bold';
    const tokens = this._tokens(raw, highlight).map((tk) => ({
      ...tk,
      word: upper ? tk.word.toUpperCase() : tk.word,
      segs: (tk.segs || [{ text: tk.word, color: tk.color, hl: tk.hl }]).map((s) => ({
        ...s,
        text: upper ? s.text.toUpperCase() : s.text,
      })),
    }));
    const weight = style === 'typewriter' ? 700 : 900;
    const family = style === 'typewriter' ? '"DejaVu Sans Mono", "Liberation Mono", monospace' : '"DejaVu Sans", "Liberation Sans", Arial, sans-serif';
    let fontSize = Math.round(W * (style === 'bold' ? 0.064 : style === 'pop' ? 0.058 : style === 'typewriter' ? 0.044 : 0.05));
    const maxW = W * 0.86;
    ctx.save();
    const setFont = (fs) => { ctx.font = `${weight} ${fs}px ${family}`; };
    setFont(fontSize);
    const spaceW = () => ctx.measureText(' ').width;
    const measure = (arr) => arr.reduce((acc, tk, k) => acc + ctx.measureText(tk.word).width + (k ? spaceW() : 0), 0);
    let lines = this._wrapTokens(tokens, maxW);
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
        const drawOutline = style !== 'boxed' && style !== 'typewriter';
        const strokeW = Math.max(7, Math.round(fontSize * 0.25));
        const popActive = style === 'pop' && k === wordIdxAt && t < revealDur + 0.2;
        this._drawWordToken(tk, tx, 0, {
          drawOutline,
          lw: strokeW,
          colorOverride: popActive ? color : null,
          textOverride: style === 'typewriter' ? text : null,
        });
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

  _drawSpeedLines(intensity, globalTime) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const cx = W * 0.5;
    const cy = H * 0.44;
    const maxR = Math.hypot(W, H) * 0.68;
    const count = 28;
    const tick = Math.floor(globalTime * 18);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const h = Math.sin(i * 12.9898 + tick * 4.1414) * 43758.5453;
      const frac = h - Math.floor(h);
      if (frac > 0.35 + intensity * 0.55) continue;
      const angle = (i / count) * Math.PI * 2 + (frac - 0.5) * 0.14;
      const r0 = maxR * (0.58 + (1 - intensity) * 0.14 + (frac * 0.16));
      const r1 = maxR * 1.06;
      const x0 = cx + Math.cos(angle) * r0;
      const y0 = cy + Math.sin(angle) * r0;
      const x1 = cx + Math.cos(angle) * r1;
      const y1 = cy + Math.sin(angle) * r1;
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.22 + intensity * 0.34).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, (1.6 + frac * 2.2) * (W / 540));
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Color-coded ultra-clean reactive dialogue subtitle (no heavy speaker pill box — exact FDDFG.mp4 style!).
   * Uses speaker.captionColor or speaker.nameColor (defaulting to white for MC / yellow for companion).
   */
  _drawSurvivalCaption(raw, captionLocalTime, yFrac, highlight = '#fde047', speaker = null) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    let fontSize = Math.max(26, Math.round(W * 0.056));
    const maxTextW = W * 0.88;
    const setFont = (fs) => { ctx.font = `900 ${fs}px "DejaVu Sans", "Liberation Sans", Arial, sans-serif`; };
    setFont(fontSize);

    const isAlex = speaker && (speaker.isMC || String(speaker.id || speaker.name || '').toLowerCase() === 'alex');
    const baseCol = speaker
      ? (speaker.captionColor || (isAlex ? '#ffffff' : (speaker.nameColor || '#fde047')))
      : '#ffffff';
    const tokens = this._tokens(raw, highlight, baseCol);
    const lines = this._wrapTokens(tokens, maxTextW);
    const spaceW = () => ctx.measureText(' ').width;
    const measure = (arr) => arr.reduce((acc, tk, k) => acc + ctx.measureText(tk.word).width + (k ? spaceW() : 0), 0);
    const widest = Math.max(...lines.map(measure));
    if (widest > maxTextW) {
      fontSize = Math.max(20, Math.floor(fontSize * (maxTextW / widest)));
      setFont(fontSize);
    }
    const lineH = fontSize * 1.22;
    const cy = H * yFrac - ((lines.length - 1) * lineH) * 0.5;
    const fadeU = clamp01((Number.isFinite(captionLocalTime) ? captionLocalTime : 1.0) / 0.08);
    ctx.globalAlpha = lerp(0.85, 1.0, easeOutCubic(fadeU));
    ctx.translate(W * 0.5, cy);
    ctx.scale(lerp(0.95, 1.0, easeOutBack(fadeU)), lerp(0.95, 1.0, easeOutBack(fadeU)));
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const lw = Math.max(8, Math.round(fontSize * 0.25));
    const sw = spaceW();
    lines.forEach((line, li) => {
      const totalW = measure(line);
      let x = -totalW * 0.5;
      const y = li * lineH;
      for (const tok of line) {
        const w = ctx.measureText(tok.word).width;
        this._drawWordToken(tok, x, y, { drawOutline: true, lw });
        x += w + sw;
      }
    });
    ctx.restore();
  }

  /**
   * Top-left crisp location + timestamp stamp (e.g. "MARLIN BEACH • 6:42 PM" / "Miami • Part 2").
   */
  _drawLocationStamp(stamp) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const title = typeof stamp === 'string' ? stamp : (stamp.title || '');
    const sub = typeof stamp === 'object' ? (stamp.sub || '') : '';
    if (!title && !sub) return;
    ctx.save();
    const x = W * 0.048;
    const y = H * 0.058;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.lineJoin = 'round';
    const fs = Math.round(W * 0.036);
    if (title) {
      ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineWidth = Math.max(5, Math.round(fs * 0.22));
      ctx.strokeStyle = '#16151d';
      ctx.strokeText(title, x, y, W * 0.88);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(title, x, y, W * 0.88);
    }
    if (sub) {
      const sfs = Math.round(W * 0.026);
      ctx.font = `700 ${sfs}px "DejaVu Sans", Arial, sans-serif`;
      ctx.lineWidth = Math.max(4, Math.round(sfs * 0.22));
      ctx.strokeStyle = '#16151d';
      ctx.strokeText(sub, x, y + fs * 1.24, W * 0.88);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(sub, x, y + fs * 1.24, W * 0.88);
    }
    ctx.restore();
  }

  /**
   * Top-center series recap choice pill (e.g. "YOU CHOSE" / "THE HATCH").
   */
  _drawRecapChoice(recap) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    const kicker = typeof recap === 'object' ? (recap.kicker || 'YOU CHOSE') : 'YOU CHOSE';
    const label = typeof recap === 'string' ? recap : (recap.label || '');
    if (!label) return;
    const bg = (typeof recap === 'object' && recap.bg) || '#dc2626';
    ctx.save();
    const cx = W * 0.5;
    const cy = H * 0.165;
    const fs = Math.round(W * 0.044);
    const kfs = Math.round(W * 0.024);
    ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    const tw = ctx.measureText(label.toUpperCase()).width;
    const pw = Math.min(W * 0.78, Math.max(W * 0.44, tw + fs * 1.6));
    const ph = fs * 2.05;
    const rx = cx - pw * 0.5;
    const ry = cy - ph * 0.5;

    ctx.fillStyle = '#16151d';
    ctx.beginPath();
    ctx.roundRect(rx + 4, ry + 5, pw, ph, 18);
    ctx.fill();

    ctx.fillStyle = bg;
    ctx.strokeStyle = '#16151d';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.roundRect(rx, ry, pw, ph, 18);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fecaca';
    ctx.font = `800 ${kfs}px "DejaVu Sans", Arial, sans-serif`;
    ctx.fillText(kicker.toUpperCase(), cx, ry + ph * 0.28, pw - 24);

    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${fs}px "DejaVu Sans", Arial, sans-serif`;
    ctx.fillText(label.toUpperCase(), cx, ry + ph * 0.68, pw - 28);
    ctx.restore();
  }

  /**
   * Translucent cel-shaded submersion / rising floodwater screen overlay.
   */
  _drawUnderwaterTint(underwaterTint, waterRiseFrac, globalTime) {
    const ctx = this.ctx;
    const W = this.width;
    const H = this.height;
    ctx.save();
    if (waterRiseFrac > 0.01 && waterRiseFrac < 0.99) {
      const yLine = H * (1 - waterRiseFrac);
      ctx.beginPath();
      ctx.moveTo(0, H);
      ctx.lineTo(0, yLine);
      for (let x = 0; x <= W; x += 24) {
        const wave = Math.sin(x * 0.022 + globalTime * 6.5) * 9;
        ctx.lineTo(x, yLine + wave);
      }
      ctx.lineTo(W, H);
      ctx.closePath();
      ctx.fillStyle = 'rgba(26, 118, 124, 0.36)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(218, 250, 250, 0.85)';
      ctx.lineWidth = 6;
      ctx.stroke();
    }
    if (underwaterTint > 0.01) {
      const a = 0.34 * underwaterTint;
      ctx.fillStyle = `rgba(22, 108, 118, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
      // Subtle deep-water edge vignette
      const grad = ctx.createRadialGradient(W * 0.5, H * 0.35, W * 0.2, W * 0.5, H * 0.5, H * 0.82);
      grad.addColorStop(0, 'rgba(140, 232, 236, 0.08)');
      grad.addColorStop(1, `rgba(10, 48, 58, ${(0.42 * underwaterTint).toFixed(3)})`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }
}
