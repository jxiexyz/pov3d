#!/usr/bin/env python3
"""
Deterministic 44.1kHz STEREO Motorcycle SFX synthesizer for 'moto-night-30s' (30.00s):
  - High-revving inline-4 sportbike exhaust scream (7,000 -> 13,500 RPM)
  - Crisp quickshifter upshift pops + rushing helmet wind
  - Doppler traffic whooshes as Alex overtakes cars
  - ABS / Front Brake Failure high-pitch cockpit chime
  - High-speed tire wobble screech + looming cargo truck air horn + freeze bass drop
"""
import argparse
import math
import os
import struct
import wave

SR = 44100
DUR = 30.00
N = int(round(DUR * SR))

L = [0.0] * N
R = [0.0] * N

_seed = 0x9070B14E
def rand():
    global _seed
    _seed ^= (_seed << 13) & 0xFFFFFFFF
    _seed ^= (_seed >> 17) & 0xFFFFFFFF
    _seed ^= (_seed << 5) & 0xFFFFFFFF
    return (_seed / 2147483648.0) - 1.0

def clamp(x, lo=-1.0, hi=1.0):
    return lo if x < lo else (hi if x > hi else x)

def add_stereo(t_start, arr_l, arr_r=None, gain=1.0, pan=0.0):
    i0 = int(round(t_start * SR))
    if arr_r is None:
        arr_r = arr_l
    gl = gain * (1.0 - max(0.0, pan))
    gr = gain * (1.0 + min(0.0, pan))
    for k in range(len(arr_l)):
        idx = i0 + k
        if 0 <= idx < N:
            L[idx] += arr_l[k] * gl
            R[idx] += arr_r[k] * gr

def kmh_at(t):
    tt = min(t, 26.4)
    if tt < 4.2:
        return 132.0 + (tt / 4.2) * 33.0
    if tt < 8.4:
        return 165.0 + ((tt - 4.2) / 4.2) * 19.0
    if tt < 12.2:
        return 184.0 + ((tt - 8.4) / 3.8) * 12.0
    return 196.0 + math.sin(tt * 2.4) * 2.0

def synth_moto_engine_and_wind():
    ph1 = 0.0
    ph2 = 0.0
    lp_l = 0.0
    lp_r = 0.0
    for i in range(N):
        t = i / SR
        env_f = max(0.0, 1.0 - (t - 26.4) * 3.8) if t >= 26.4 else 1.0
        kmh = kmh_at(t)
        # Quickshifter RPM drop pops at 4.6s (4->5) and 8.7s (5->6)
        shift_dip = 1.0
        if 4.55 <= t <= 4.78:
            shift_dip = 0.78
        elif 8.65 <= t <= 8.88:
            shift_dip = 0.80
        # Inline-4 firing frequency (~140 Hz -> 285 Hz scream!)
        f0 = (138.0 + (kmh - 125.0) * 2.05) * shift_dip
        ph1 += 2.0 * math.pi * f0 / SR
        ph2 += 2.0 * math.pi * (f0 * 1.995) / SR
        eng = (
            0.40 * math.sin(ph1)
            + 0.34 * math.sin(ph2)
            + 0.18 * math.sin(ph1 * 3.0)
            + 0.10 * math.sin(ph1 * 4.0)
        )
        eng = math.tanh(eng * 1.65) * 0.21
        # Helmet wind rush (wider stereo)
        nl, nr = rand(), rand()
        alpha = 0.075 + 0.05 * clamp((kmh - 130.0) / 70.0, 0.0, 1.0)
        lp_l += alpha * (nl - lp_l)
        lp_r += alpha * (nr - lp_r)
        wg = 0.22 * clamp((kmh - 90.0) / 110.0, 0.25, 1.0)
        L[i] += (eng + lp_l * wg) * env_f
        R[i] += (eng * 0.97 + lp_r * wg) * env_f

def synth_whoosh(t_center, pan_start=-0.7, pan_end=0.7, dur=0.75, gain=0.38):
    n = int(round(dur * SR))
    al = [0.0] * n
    ar = [0.0] * n
    lp = 0.0
    for k in range(n):
        u = k / max(1, n - 1)
        env = math.sin(u * math.pi) ** 1.6
        a = 0.04 + 0.18 * env
        lp += a * (rand() - lp)
        pan = pan_start + (pan_end - pan_start) * u
        al[k] = lp * env * (1.0 - max(0.0, pan))
        ar[k] = lp * env * (1.0 + min(0.0, pan))
    add_stereo(t_center - dur * 0.5, al, ar, gain=gain)

def synth_impact(t_start, freq=82.0, dur=0.5, gain=0.65):
    n = int(round(dur * SR))
    out = [0.0] * n
    ph = 0.0
    for k in range(n):
        t = k / SR
        env = math.exp(-t * 7.2)
        f = freq * (0.45 + 0.55 * math.exp(-t * 9.0))
        ph += 2.0 * math.pi * f / SR
        out[k] = (math.sin(ph) * 0.78 + rand() * 0.30 * math.exp(-t * 16.0)) * env
    add_stereo(t_start, out, out, gain=gain)

def synth_beep(t_start, freq=1760.0, dur=0.10, gain=0.22, pan=0.0):
    n = int(round(dur * SR))
    out = [0.0] * n
    for k in range(n):
        t = k / SR
        env = min(1.0, t / 0.008) * min(1.0, (dur - t) / 0.014)
        out[k] = (0.72 * math.sin(2.0 * math.pi * freq * t) + 0.28 * math.sin(4.0 * math.pi * freq * t)) * env
    add_stereo(t_start, out, out, gain=gain, pan=pan)

def synth_tire_screech(t_start, dur=3.5, gain=0.25):
    n = int(round(dur * SR))
    al = [0.0] * n
    ar = [0.0] * n
    ph = 0.0
    for k in range(n):
        t = k / SR
        u = t / dur
        env = math.sin(min(1.0, u * 1.15) * math.pi)
        f = 900.0 + 180.0 * math.sin(t * 9.0)
        ph += 2.0 * math.pi * f / SR
        s = (0.52 * math.sin(ph) + 0.24 * math.sin(ph * 1.5) + 0.22 * rand()) * env
        al[k] = s * (0.85 + 0.15 * math.sin(t * 6.0))
        ar[k] = s * (0.85 - 0.15 * math.sin(t * 6.0))
    add_stereo(t_start, al, ar, gain=gain)

def synth_truck_horn(t_start, dur=2.2, gain=0.44):
    n = int(round(dur * SR))
    out = [0.0] * n
    for k in range(n):
        t = k / SR
        env = min(1.0, t / 0.12) * min(1.0, (dur - t) / 0.24)
        s = (
            0.42 * math.sin(2.0 * math.pi * 154.0 * t)
            + 0.38 * math.sin(2.0 * math.pi * 194.0 * t)
            + 0.20 * math.sin(2.0 * math.pi * 308.0 * t)
        )
        out[k] = math.tanh(s * 1.35) * env
    add_stereo(t_start, out, out, gain=gain)

def synth_heartbeat(t_start, t_end, bpm_start=105.0, bpm_end=165.0, gain=0.36):
    t = t_start
    while t < t_end:
        u = clamp((t - t_start) / max(0.1, t_end - t_start), 0.0, 1.0)
        bpm = bpm_start + (bpm_end - bpm_start) * u
        synth_impact(t, freq=58.0, dur=0.14, gain=gain)
        synth_impact(t + 0.16, freq=48.0, dur=0.14, gain=gain * 0.72)
        t += 60.0 / bpm

def build(out_path):
    synth_moto_engine_and_wind()
    # Quickshifter exhaust pops
    synth_impact(4.65, freq=145.0, dur=0.18, gain=0.42)
    synth_impact(8.75, freq=160.0, dur=0.18, gain=0.45)
    # Overtaking traffic whooshes
    synth_whoosh(6.1, pan_start=0.65, pan_end=-0.65, dur=0.65, gain=0.42)
    synth_whoosh(10.2, pan_start=-0.65, pan_end=0.65, dur=0.60, gain=0.44)
    # ABS / Front Brake Failure alarm chimes
    synth_impact(12.20, freq=108.0, dur=0.35, gain=0.50)
    for k in range(20):
        synth_beep(12.30 + k * 0.36, freq=1860.0 if k % 2 == 0 else 1420.0, dur=0.09, gain=0.20)
    # High-speed wobble screech
    synth_tire_screech(17.0, dur=3.6, gain=0.26)
    # Looming truck horn + racing heartbeat
    synth_truck_horn(21.4, dur=2.0, gain=0.42)
    synth_truck_horn(24.0, dur=2.2, gain=0.48)
    synth_heartbeat(20.6, 26.35, bpm_start=110.0, bpm_end=168.0, gain=0.36)
    # Cliffhanger freeze boom
    synth_impact(26.40, freq=50.0, dur=1.9, gain=0.86)
    synth_beep(26.45, freq=880.0, dur=0.32, gain=0.24)

    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    with wave.open(out_path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        buf = bytearray(N * 4)
        for i in range(N):
            sl = int(clamp(math.tanh(L[i] * 1.15), -0.98, 0.98) * 32767)
            sr = int(clamp(math.tanh(R[i] * 1.15), -0.98, 0.98) * 32767)
            struct.pack_into('<hh', buf, i * 4, sl, sr)
        wf.writeframes(buf)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    args = ap.parse_args()
    build(args.out)
    print(f'SFX rendered: {args.out} ({DUR:.2f}s @ {SR}Hz stereo)')
