#!/usr/bin/env python3
"""
POV3D Studio Procedural Stereo SFX Library (Pure Python Stdlib, 100% Deterministic).

Reusable disaster, survival, continuous-POV & underwater audio primitives for any
`episodes/<slug>/sfx/build_sfx.py`:
  - `apply_underwater_lowpass`: Smooth crossfaded low-pass muffling during underwater beats
  - `add_heartbeat`: Tense lub-dub cardiac pulse (submersion / panic / countdown)
  - `add_bubbles`: Deterministic ascending underwater bubble chirps
  - `add_hatch_clang`: Heavy metallic hatch slam / valve lock impact
  - `add_water_spray`: Pressurized water-leak hiss
  - `add_surf_breach_splash`: Bursting out of water surface splash + gasp air rush
  - `add_tsunami_roar`: Deep ocean wave rumble
  - `add_helicopter_rotor`: Rhythmic stereo helicopter blade chop
  - `add_tension_riser`: Rising sub + filtered noise swell into twist / choice card
  - `write_stereo_wav`: Soft-limited 44.1kHz 16-bit stereo WAV writer
"""

import array
import math
import wave

SR_DEFAULT = 44100


def _hash01(i: int, seed: int = 17) -> float:
    x = math.sin(i * 12.9898 + seed * 78.233) * 43758.5453123
    return x - math.floor(x)


def make_stereo_buffer(duration_s: float, sr: int = SR_DEFAULT):
    n = max(1, int(round(duration_s * sr)))
    return [0.0] * n, [0.0] * n


def _pan_gains(pan: float):
    p = max(-1.0, min(1.0, pan))
    ang = (p + 1.0) * 0.25 * math.pi
    return math.cos(ang), math.sin(ang)


def apply_underwater_lowpass(left, right, sr: int, start_s: float, end_s: float, cutoff_hz: float = 340.0, fade_s: float = 0.18):
    """Muffles stereo buffer over [start_s, end_s] with a 2-pole cascaded low-pass filter."""
    n = len(left)
    i0 = max(0, int(start_s * sr))
    i1 = min(n, int(end_s * sr))
    if i1 <= i0:
        return
    dt = 1.0 / sr
    rc = 1.0 / (2.0 * math.pi * max(60.0, cutoff_hz))
    alpha = dt / (rc + dt)
    fade_n = max(1, int(fade_s * sr))

    for ch in (left, right):
        lp1 = ch[i0]
        lp2 = ch[i0]
        for i in range(i0, i1):
            x = ch[i]
            lp1 += alpha * (x - lp1)
            lp2 += alpha * (lp1 - lp2)
            # Smooth dry/wet crossfade at submersion entry & surface breach
            w_in = min(1.0, (i - i0) / fade_n)
            w_out = min(1.0, (i1 - 1 - i) / fade_n)
            wet = min(w_in, w_out)
            ch[i] = x * (1.0 - wet) + lp2 * 0.92 * wet


def add_heartbeat(left, right, sr: int, start_s: float, end_s: float, bpm: float = 112.0, gain: float = 0.45):
    """Adds tense double-thump lub-dub heartbeat pulses across [start_s, end_s]."""
    n = len(left)
    period = 60.0 / max(40.0, bpm)
    t = start_s
    while t < end_s:
        for offset, amp, f0, f1 in ((0.0, 1.0, 74.0, 38.0), (0.16, 0.72, 62.0, 34.0)):
            b0 = int((t + offset) * sr)
            blen = int(0.14 * sr)
            for k in range(blen):
                idx = b0 + k
                if idx < 0 or idx >= n:
                    continue
                u = k / blen
                env = math.sin(min(1.0, u / 0.15) * math.pi * 0.5) * math.exp(-u * 6.5)
                freq = f0 + (f1 - f0) * u
                val = math.sin(2.0 * math.pi * freq * (k / sr)) * env * gain * amp
                left[idx] += val
                right[idx] += val
        t += period


def add_bubbles(left, right, sr: int, start_s: float, end_s: float, rate_hz: float = 7.5, gain: float = 0.22, seed: int = 11):
    """Adds deterministic rising pitch-chirp underwater air bubbles."""
    n = len(left)
    dur = max(0.05, end_s - start_s)
    count = max(1, int(dur * rate_hz))
    for k in range(count):
        bt = start_s + _hash01(k * 3, seed) * dur
        pan = (_hash01(k * 7, seed + 2) * 2.0 - 1.0) * 0.65
        gl, gr = _pan_gains(pan)
        f_start = 240.0 + _hash01(k * 5, seed + 5) * 320.0
        f_end = f_start * (1.8 + _hash01(k * 11, seed + 9) * 0.9)
        blen = int((0.045 + _hash01(k * 13, seed) * 0.045) * sr)
        i0 = int(bt * sr)
        phase = 0.0
        for j in range(blen):
            idx = i0 + j
            if idx < 0 or idx >= n:
                continue
            u = j / blen
            env = math.sin(u * math.pi)
            freq = f_start + (f_end - f_start) * (u * u)
            phase += 2.0 * math.pi * freq / sr
            s = math.sin(phase) * env * gain * 0.55
            left[idx] += s * gl
            right[idx] += s * gr


def add_hatch_clang(left, right, sr: int, at_s: float, gain: float = 0.65, pan: float = 0.0):
    """Heavy metallic hatch / bulkhead slam with resonant steel overtones."""
    n = len(left)
    i0 = int(at_s * sr)
    blen = int(0.65 * sr)
    gl, gr = _pan_gains(pan)
    partials = [(118.0, 0.55, 7.5), (276.0, 0.38, 10.0), (542.0, 0.26, 13.0), (915.0, 0.16, 17.0)]
    for j in range(blen):
        idx = i0 + j
        if idx < 0 or idx >= n:
            continue
        t = j / sr
        thud = math.sin(2.0 * math.pi * (82.0 * math.exp(-t * 14.0) + 32.0) * t) * math.exp(-t * 12.0) * 0.85
        metal = sum(a * math.sin(2.0 * math.pi * f * t) * math.exp(-t * d) for f, a, d in partials)
        burst = (_hash01(j, 91) * 2.0 - 1.0) * math.exp(-t * 42.0) * 0.35
        val = (thud + metal + burst) * gain
        left[idx] += val * gl
        right[idx] += val * gr


def add_water_spray(left, right, sr: int, start_s: float, end_s: float, gain: float = 0.24, pan: float = 0.0, seed: int = 23):
    """Pressurized hissing water leak spray."""
    n = len(left)
    i0 = max(0, int(start_s * sr))
    i1 = min(n, int(end_s * sr))
    gl, gr = _pan_gains(pan)
    prev = 0.0
    for i in range(i0, i1):
        u = (i - i0) / max(1, i1 - i0)
        env = min(1.0, u / 0.08) * min(1.0, (1.0 - u) / 0.08)
        raw = _hash01(i, seed) * 2.0 - 1.0
        hp = raw - prev * 0.72
        prev = raw
        mod = 0.78 + 0.22 * math.sin(2.0 * math.pi * 6.5 * (i / sr))
        val = hp * env * mod * gain
        left[i] += val * gl
        right[i] += val * gr


def add_surf_breach_splash(left, right, sr: int, at_s: float, gain: float = 0.55):
    """Explosive water splash + air rush when breaching out of underwater."""
    n = len(left)
    i0 = int(at_s * sr)
    blen = int(0.95 * sr)
    lp = 0.0
    for j in range(blen):
        idx = i0 + j
        if idx < 0 or idx >= n:
            continue
        t = j / sr
        env = min(1.0, t / 0.03) * math.exp(-t * 3.8)
        w = _hash01(j, 47) * 2.0 - 1.0
        lp += 0.18 * (w - lp)
        val = (w * 0.55 + lp * 0.85) * env * gain
        left[idx] += val
        right[idx] += val * 0.96


def add_tsunami_roar(left, right, sr: int, start_s: float, end_s: float, gain: float = 0.34, seed: int = 31):
    """Deep rolling low-frequency tsunami/ocean wall roar."""
    n = len(left)
    i0 = max(0, int(start_s * sr))
    i1 = min(n, int(end_s * sr))
    lp = 0.0
    for i in range(i0, i1):
        u = (i - i0) / max(1, i1 - i0)
        env = min(1.0, u / 0.12) * min(1.0, (1.0 - u) / 0.12)
        w = _hash01(i, seed) * 2.0 - 1.0
        lp += 0.035 * (w - lp)
        sub = math.sin(2.0 * math.pi * 46.0 * (i / sr)) * 0.32
        val = (lp * 2.4 + sub) * env * gain
        left[i] += val
        right[i] += val


def add_helicopter_rotor(left, right, sr: int, start_s: float, end_s: float, pan: float = 0.0, gain: float = 0.34):
    """Rhythmic helicopter blade chop (~13.5 Hz thump + turbine whine)."""
    n = len(left)
    i0 = max(0, int(start_s * sr))
    i1 = min(n, int(end_s * sr))
    gl, gr = _pan_gains(pan)
    lp = 0.0
    for i in range(i0, i1):
        t = i / sr
        u = (i - i0) / max(1, i1 - i0)
        env = min(1.0, u / 0.14) * min(1.0, (1.0 - u) / 0.10)
        chop = max(0.0, math.sin(2.0 * math.pi * 13.5 * t)) ** 2.2
        w = _hash01(i, 73) * 2.0 - 1.0
        lp += 0.12 * (w - lp)
        thump = math.sin(2.0 * math.pi * 68.0 * t) * chop * 0.55
        blade = lp * (0.35 + 1.35 * chop)
        whine = math.sin(2.0 * math.pi * 410.0 * t) * 0.04
        val = (thump + blade + whine) * env * gain
        left[i] += val * gl
        right[i] += val * gr


def add_tension_riser(left, right, sr: int, start_s: float, end_s: float, gain: float = 0.36):
    """Cinematic rising tension pulse & sub swell into twist/cliffhanger."""
    n = len(left)
    i0 = max(0, int(start_s * sr))
    i1 = min(n, int(end_s * sr))
    phase = 0.0
    for i in range(i0, i1):
        u = (i - i0) / max(1, i1 - i0)
        freq = 55.0 + 185.0 * (u ** 2.1)
        phase += 2.0 * math.pi * freq / sr
        pulse = 0.65 + 0.35 * math.sin(2.0 * math.pi * (3.0 + 9.0 * u) * (i / sr))
        val = math.sin(phase) * (u ** 1.4) * pulse * gain
        left[i] += val
        right[i] += val


def write_stereo_wav(path: str, left, right, sr: int = SR_DEFAULT):
    """Soft-limits and writes 16-bit stereo PCM WAV."""
    interleaved = array.array('h')
    for l_val, r_val in zip(left, right):
        sl = math.tanh(l_val * 0.92)
        sr_v = math.tanh(r_val * 0.92)
        interleaved.append(max(-32767, min(32767, int(sl * 32767))))
        interleaved.append(max(-32767, min(32767, int(sr_v * 32767))))
    with wave.open(path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(interleaved.tobytes())
