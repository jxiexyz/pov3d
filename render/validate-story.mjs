#!/usr/bin/env node
/**
 * POV3D Hard-Fail Story, Anti-AI-Slop & Shorts Retention Validator Harness.
 *
 * Audits `episodes/<slug>/01-story-brief.json` and `episodes/<slug>/02-vo-package.json`
 * BEFORE burning TTS credits or rendering 3D frames — catching the exact retention killers
 * that cap YouTube Shorts / Reels at ~70% instead of 95–115%+:
 *   1. DURATION_BLOAT       — totalDurationSec > 58s (ideal viral sweet spot: 42–54s)
 *   2. LECTURE_MONOLOGUE    — single speaker talks > 9.5s continuously without interruption/action
 *   3. DEAD_SILENCE_ENDING  — > 1.3s trailing silence / silent blurred card at end of video
 *   4. SLOW_HOOK_START      — first spoken hook starts later than 0.35s
 *   5. AI_SLOP_PHRASING     — banned GPT openers, buzzwords, summary punchlines ("is the world's ...")
 *   6. TEXTBOOK_DOUBLE_Q    — character dumps >= 2 textbook questions in a single line
 *   7. EM_DASH_FORBIDDEN    — em-dash (—) or en-dash (–) in spoken text or captions
 *   8. CAPTION_BLOAT        — caption chunk > 7 words or > 52 chars
 *
 * Usage:
 *   node render/validate-story.mjs --episode <slug> [--max-sec 58] [--warn-only]
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const arg = (name, fallback = null) => {
  const i = argv.indexOf(`--${name}`);
  return i === -1 ? fallback : argv[i + 1];
};
const hasFlag = (name) => argv.includes(`--${name}`);

const slug = arg('episode');
if (!slug) {
  console.error('Usage: node render/validate-story.mjs --episode <slug> [--max-sec 58]');
  process.exit(2);
}

const maxSec = Number(arg('max-sec', 58));
const minSec = Number(arg('min-sec', 28));
const maxMonoSec = Number(arg('max-monologue', 9.5));
const maxEndSilence = Number(arg('max-end-silence', 1.3));
const warnOnly = hasFlag('warn-only');

const epDir = path.join('episodes', slug);
const briefPath = path.join(epDir, '01-story-brief.json');
const voPath = path.join(epDir, '02-vo-package.json');

const violations = [];
const warnings = [];

function fail(type, where, detail) {
  violations.push({ type, where, detail });
}
function warn(type, where, detail) {
  warnings.push({ type, where, detail });
}

const BANNED_PATTERNS = [
  { re: /\bdid you know\b/i, label: 'banned opener "Did you know"' },
  { re: /\bhave you ever wondered\b/i, label: 'banned opener "Have you ever wondered"' },
  { re: /\bwelcome back\b|\bin today'?s video\b|\blet'?s dive in\b|\bbuckle up\b/i, label: 'banned YouTube-essay opener' },
  { re: /\bhere'?s the wild part\b|\bbelieve it or not\b|\bit turns out that\b/i, label: 'banned AI transition cliché' },
  { re: /\b(delve|tapestry|unravel|mind-?blowing|breathtaking|embark|fascinatingly|remarkably)\b/i, label: 'banned AI buzzword' },
  { re: /\blittle did (they|he|she|we|i) know\b|\bchilling mystery\b/i, label: 'banned AI narrator cliché' },
  { re: /\b(is|was)\s+(the\s+world'?s|nature'?s)\s+(strongest|deadliest|ultimate|weirdest|best|worst)\b/i, label: 'AI summary thesis punchline ("is the world\'s ...")' },
  { re: /\bthat'?s like\s+(two|three|four|five|ten|a hundred)\s+(full-?grown\s+)?(elephants|school buses|football fields|blue whales)\b/i, label: 'forced AI trivia analogy ("like two full-grown elephants")' },
  { re: /\bso basically\b|\bin conclusion\b|\bthe moral of the story\b/i, label: 'AI summary wrapper' },
];

function stripTags(str) {
  return String(str || '').replace(/\[[^\]]+\]/g, '').trim();
}

function scanTextForSlop(text, where) {
  const raw = String(text || '');
  const clean = stripTags(raw);
  if (/[—–]/.test(raw)) {
    fail('EM_DASH_FORBIDDEN', where, `Contains forbidden em/en-dash: "${clean.slice(0, 70)}"`);
  }
  for (const pat of BANNED_PATTERNS) {
    if (pat.re.test(clean)) {
      fail('AI_SLOP_PHRASING', where, `${pat.label}: "${clean.slice(0, 90)}"`);
    }
  }
  const qMarks = (clean.match(/\?/g) || []).length;
  if (qMarks >= 2 && clean.split(/\s+/).length >= 12) {
    fail('TEXTBOOK_DOUBLE_Q', where, `Multiple textbook questions crammed into 1 line (${qMarks} '?'s): "${clean.slice(0, 95)}"`);
  }
}

// 1. Audit 01-story-brief.json (if present)
if (existsSync(briefPath)) {
  const brief = JSON.parse(readFileSync(briefPath, 'utf8'));
  if (brief.targetDurationSec && brief.targetDurationSec > maxSec) {
    fail('DURATION_BLOAT', '01-story-brief.json', `targetDurationSec=${brief.targetDurationSec}s exceeds Shorts retention ceiling (${maxSec}s — aim for 42–54s!)`);
  }
  if (brief.factCore?.hook) {
    scanTextForSlop(brief.factCore.hook, '01-story-brief.json:hook');
  }
  if (!brief.factCore?.foreshadowingClue) {
    warn('MISSING_CLUE', '01-story-brief.json', 'No foreshadowingClue defined for rewatch payoff.');
  }
  const bList = brief.beats || [];
  const totalApprox = bList.reduce((acc, b) => acc + Number(b.approxSec || 0), 0);
  if (totalApprox > maxSec + 2) {
    fail('DURATION_BLOAT', '01-story-brief.json:beats', `Planned beats sum to ${totalApprox.toFixed(1)}s (> ${maxSec}s Shorts ceiling). Cut filler & tighten to 42–54s!`);
  }
  const hasLateTwist = bList.some((b, idx) =>
    (b.phase === 'twist' || b.phase === 'double_twist' || /twist|catch|reveal/i.test(b.id || '')) &&
    idx >= Math.floor(bList.length * 0.55)
  );
  if (bList.length >= 4 && !hasLateTwist) {
    warn('EARLY_CLIMAX_RISK', '01-story-brief.json:beats', 'No twist/catch placed in the final 45% of beats — risk of mid-video swipe-off!');
  }
}

// 2. Audit 02-vo-package.json (primary hard-fail runtime + dialogue + retention audit)
if (!existsSync(voPath)) {
  if (!existsSync(briefPath)) {
    console.log(`STORY AUDIT SKIPPED (${slug}: no 01-story-brief.json or 02-vo-package.json found — legacy/manual episode)`);
    process.exit(0);
  }
} else {
  const pkg = JSON.parse(readFileSync(voPath, 'utf8'));
  const totalDur = Number(pkg.totalDurationSec || 0);
  const dlg = Array.isArray(pkg.dialogue) ? pkg.dialogue : [];

  if (totalDur > maxSec) {
    fail('DURATION_BLOAT', '02-vo-package.json', `totalDurationSec=${totalDur.toFixed(2)}s exceeds viral Shorts ceiling (${maxSec}s). Tighten script to 42–54s for 90%+ retention!`);
  } else if (totalDur > 0 && totalDur < minSec) {
    warn('SHORT_RUNTIME', '02-vo-package.json', `totalDurationSec=${totalDur.toFixed(2)}s is below ${minSec}s.`);
  }

  if (dlg.length > 0) {
    const firstStart = Number(dlg[0].startSec ?? 0);
    if (firstStart > 0.35) {
      fail('SLOW_HOOK_START', dlg[0].id || 'd01', `First spoken hook starts at ${firstStart.toFixed(2)}s (> 0.35s) — dead air at 0s kills scroll-stop!`);
    }

    const lastEnd = Math.max(...dlg.map((d) => Number(d.endSec ?? 0)));
    const tailSilence = totalDur - lastEnd;
    if (tailSilence > maxEndSilence) {
      fail(
        'DEAD_SILENCE_ENDING',
        '02-vo-package.json',
        `${tailSilence.toFixed(2)}s of dead silence at end of video (last VO ends ${lastEnd.toFixed(2)}s, video ends ${totalDur.toFixed(2)}s; max ${maxEndSilence}s). Use seamless loop or <= 1.2s voiced sting!`
      );
    }

    // Track continuous single-speaker lecture duration (Anti-Mode-Dosen Gate!)
    let runSpeaker = null;
    let runStart = 0;
    let runEnd = 0;
    let runIds = [];
    const flushRun = () => {
      if (!runSpeaker) return;
      const runDur = runEnd - runStart;
      if (runDur > maxMonoSec) {
        fail(
          'LECTURE_MONOLOGUE',
          runIds.join('+'),
          `Speaker "${runSpeaker}" monologues continuously for ${runDur.toFixed(1)}s (> ${maxMonoSec}s max) — break up lectures with skeptical interruptions or physical action!`
        );
      }
    };

    for (const line of dlg) {
      const id = line.id || 'line';
      scanTextForSlop(line.text, id);

      const s = Number(line.startSec ?? 0);
      const e = Number(line.endSec ?? s);
      if (line.speaker === runSpeaker) {
        runEnd = e;
        runIds.push(id);
      } else {
        flushRun();
        runSpeaker = line.speaker;
        runStart = s;
        runEnd = e;
        runIds = [id];
      }

      // Check caption chunks
      for (const ch of line.captionChunks || []) {
        const rawC = String(ch.text || '');
        const cleanC = rawC.replace(/\*/g, '').trim();
        const words = cleanC ? cleanC.split(/\s+/).length : 0;
        if (/[—–]/.test(rawC)) {
          fail('EM_DASH_FORBIDDEN', `${id}:caption`, `Em/en-dash in caption: "${rawC}"`);
        }
        if (words > 7 || cleanC.length > 52) {
          fail('CAPTION_BLOAT', `${id}:caption`, `Caption chunk too long (${words} words / ${cleanC.length} chars; max 7w/52c): "${cleanC}"`);
        }
      }
    }
    flushRun();

    // Verify last-quarter payoff presence (check if final 3 lines still carry tension/twist instead of filler)
    const lastLineText = stripTags(dlg[dlg.length - 1]?.text || '');
    if (/still keeping my|guess i'?ll|note to self|lesson learned/i.test(lastLineText) && tailSilence > 0.8) {
      warn('SOFT_ENDING', dlg[dlg.length - 1]?.id || 'last', `Soft filler closing line ("${lastLineText}") — consider a sharper twist cut or seamless loop back to 0.00s!`);
    }
  }
}

if (warnings.length) {
  for (const w of warnings) {
    console.warn(`  [WARN] ${w.type} | ${w.where}: ${w.detail}`);
  }
}

if (violations.length === 0) {
  console.log(`STORY & RETENTION AUDIT OK (${slug}: 0 AI-slop / 0 lecture-monologue / 0 dead-ending violations, ${warnings.length} warning(s))`);
  process.exit(0);
}

console.error(`\n=== STORY & RETENTION AUDIT FAILED (${violations.length} violation(s) in ${slug}) ===`);
for (const v of violations) {
  console.error(`  [FAIL] ${v.type} | ${v.where}\n         ${v.detail}`);
}
console.error('Fix ALL script/pacing/AI-slop violations before TTS or 3D production!\n');
process.exit(warnOnly ? 0 : 1);
