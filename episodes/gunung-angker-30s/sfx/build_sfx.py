#!/usr/bin/env python3
"""
Deterministic 44.1 kHz Stereo Adventure-Horror SFX Builder for `gunung-angker-30s` (30.0s).
Pure Python standard library (`math`, `struct`, `wave`, `sys`, `os`) — bit-identical across runs.

Soundscape beats:
  0.0-30.0s : Howling mountain night wind + crickets + distant owl
  0.0-4.5s  : Crunchy gravel hiking footsteps passing POS 3 signpost
  4.5-8.8s  : Smartphone emergency alert chime & vibration
  8.8-26.4s : Haunting distant Javanese Pelog gamelan bells + deep echoing gong from behind Gapura
 13.5-18.2s : Rising sub-bass dread drone
 18.2-22.4s : Flashlight electrical flicker snaps + horror metal shriek stinger + pounding heartbeat
 22.4-26.4s : Frantic running gravel footsteps + horror tension riser
 26.4-30.0s : Cinematic freeze-frame bass drop + choice UI pop + 3-second countdown ticks
"""

import argparse
import math
import os
import struct
import sys
import wave

SR = 44100
DUR = 30.0
N = int(SR * DUR)


def clamp(v, lo=-1.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def lcg_noise(n, seed=1337):
    out = [0.0] * n
    x = seed & 0xFFFFFFFF
    for i in range(n):
        x = (1664525 * x + 1013904223) & 0xFFFFFFFF
        out[i] = ((x >> 8) / 8388608.0) - 1.0
    return out


def add_stereo(buf_l, buf_r, start_s, samples, gain=1.0, pan=0.0):
    idx0 = int(start_s * SR)
    gl = gain * math.cos((pan + 1.0) * math.pi * 0.25)
    gr = gain * math.sin((pan + 1.0) * math.pi * 0.25)
    end = min(N, idx0 + len(samples))
    for i in range(max(0, idx0), end):
        s = samples[i - idx0]
        buf_l[i] += s * gl
        buf_r[i] += s * gr


def synth_footstep(seed, hard=1.0):
    n = int(SR * 0.16)
    noise = lcg_noise(n, seed)
    out = [0.0] * n
    lp = 0.0
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 28.0) * (1.0 - math.exp(-t * 240.0))
        # Gravel crunch (band-shaped noise) + low heel thud
        lp += 0.24 * (noise[i] - lp)
        crunch = (noise[i] - lp) * 0.65 + lp * 0.55
        thud = math.sin(2.0 * math.pi * (92.0 - t * 240.0) * t) * math.exp(-t * 36.0) * 0.45
        out[i] = (crunch * 0.72 + thud) * env * hard
    return out


def synth_phone_alert():
    n = int(SR * 0.85)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        s = 0.0
        # Double urgent alert ping (A5 -> E6)
        if t < 0.34:
            e = math.exp(-t * 14.0)
            s += (math.sin(2.0 * math.pi * 880.0 * t) + 0.4 * math.sin(2.0 * math.pi * 1760.0 * t)) * e
        if t >= 0.19:
            dt = t - 0.19
            e = math.exp(-dt * 10.0)
            s += (math.sin(2.0 * math.pi * 1318.5 * dt) + 0.35 * math.sin(2.0 * math.pi * 2637.0 * dt)) * e
        # Subtle haptic buzz underneath
        if t < 0.26:
            s += math.sin(2.0 * math.pi * 145.0 * t) * 0.14 * math.sin(math.pi * t / 0.26)
        out[i] = s * 0.52
    return out


def synth_gamelan_bell(freq, dur=2.6, shimmer=1.0):
    n = int(SR * dur)
    out = [0.0] * n
    # Authentic metallic bronze gamelan beating pair + inharmonic partial
    for i in range(n):
        t = i / SR
        atk = 1.0 - math.exp(-t * 180.0)
        dec = math.exp(-t * 1.45)
        beat = math.sin(2.0 * math.pi * freq * t) + 0.72 * math.sin(2.0 * math.pi * (freq + 3.2) * t)
        p2 = 0.36 * math.sin(2.0 * math.pi * freq * 2.756 * t) * math.exp(-t * 3.1)
        p3 = 0.18 * math.sin(2.0 * math.pi * freq * 5.404 * t) * math.exp(-t * 5.5) * shimmer
        out[i] = (beat * 0.5 + p2 + p3) * atk * dec
    return out


def synth_gong(freq=68.0, dur=4.8):
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        atk = 1.0 - math.exp(-t * 35.0)
        dec = math.exp(-t * 0.65)
        ombak = 0.72 + 0.28 * math.sin(2.0 * math.pi * 1.65 * t)  # iconic Javanese gong wave ("ombak")
        s = (
            math.sin(2.0 * math.pi * freq * t)
            + 0.55 * math.sin(2.0 * math.pi * freq * 1.498 * t) * math.exp(-t * 0.8)
            + 0.28 * math.sin(2.0 * math.pi * freq * 2.38 * t) * math.exp(-t * 1.5)
        )
        out[i] = s * atk * dec * ombak * 0.65
    return out


def synth_flicker_snap(seed):
    n = int(SR * 0.11)
    noise = lcg_noise(n, seed)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        click = math.exp(-t * 95.0) * (noise[i] * 0.8 + math.sin(2.0 * math.pi * 2400.0 * t) * 0.5)
        buzz = math.sin(2.0 * math.pi * 120.0 * t) * math.exp(-t * 25.0) * 0.35
        out[i] = click + buzz
    return out


def synth_stinger(dur=1.9):
    n = int(SR * dur)
    noise = lcg_noise(n, 9001)
    out = [0.0] * n
    lp = 0.0
    for i in range(n):
        t = i / SR
        atk = 1.0 - math.exp(-t * 60.0)
        dec = math.exp(-t * 1.65)
        # Dissonant bowed-metal horror screech + sub slam
        f1 = 590.0 + t * 115.0 + math.sin(t * 29.0) * 14.0
        f2 = 626.0 + t * 92.0
        screech = (
            math.sin(2.0 * math.pi * f1 * t) * 0.42
            + math.sin(2.0 * math.pi * f2 * t) * 0.38
            + math.sin(2.0 * math.pi * f1 * 2.13 * t) * 0.22
        )
        slam = math.sin(2.0 * math.pi * (82.0 * math.exp(-t * 2.4) + 34.0) * t) * math.exp(-t * 2.6) * 0.95
        lp += 0.14 * (noise[i] - lp)
        out[i] = (screech * 0.55 + slam + lp * 0.35 * math.exp(-t * 3.0)) * atk * dec
    return out


def synth_heartbeat():
    n = int(SR * 0.42)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        s = 0.0
        if t < 0.16:
            s += math.sin(2.0 * math.pi * (58.0 - t * 90.0) * t) * math.exp(-t * 24.0)
        if t >= 0.15:
            dt = t - 0.15
            s += 0.72 * math.sin(2.0 * math.pi * (52.0 - dt * 80.0) * dt) * math.exp(-dt * 28.0)
        out[i] = s
    return out


def synth_owl():
    n = int(SR * 1.1)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        s = 0.0
        if t < 0.32:
            e = math.sin(math.pi * t / 0.32)
            s += math.sin(2.0 * math.pi * (410.0 - t * 65.0) * t) * e
        elif 0.45 <= t < 0.98:
            dt = t - 0.45
            e = math.sin(math.pi * dt / 0.53)
            s += math.sin(2.0 * math.pi * (385.0 - dt * 95.0) * dt) * e * 0.85
        out[i] = s * 0.22
    return out


def synth_ui_tick(freq=1120.0):
    n = int(SR * 0.09)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        out[i] = math.sin(2.0 * math.pi * freq * t) * math.exp(-t * 48.0)
    return out


def synth_freeze_boom():
    n = int(SR * 2.4)
    noise = lcg_noise(n, 7777)
    out = [0.0] * n
    lp = 0.0
    for i in range(n):
        t = i / SR
        freq = 94.0 * math.exp(-t * 3.8) + 34.0
        sub = math.sin(2.0 * math.pi * freq * t) * math.exp(-t * 1.45)
        lp += 0.08 * (noise[i] - lp)
        whoosh = lp * math.exp(-t * 3.5) * 0.65
        out[i] = (sub * 0.95 + whoosh) * (1.0 - math.exp(-t * 140.0))
    return out


def main():
    ap = argparse.ArgumentParser(description='Synthesize deterministic stereo horror SFX for gunung-angker-30s')
    ap.add_argument('--out', dest='out_flag', default=None, help='Output WAV path')
    ap.add_argument('out_pos', nargs='?', default=None, help='Optional positional output WAV path')
    args = ap.parse_args()
    out_path = args.out_flag or args.out_pos or os.path.join(os.path.dirname(__file__), 'sfx.wav')
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)

    buf_l = [0.0] * N
    buf_r = [0.0] * N

    # 1. Continuous mountain night wind + crickets + sub-bass dread bed
    noise_l = lcg_noise(N, 101)
    noise_r = lcg_noise(N, 202)
    lp_l = lp_r = 0.0
    bp_l = bp_r = 0.0
    for i in range(N):
        t = i / SR
        # Gusting eerie wind
        gust = 0.55 + 0.45 * math.sin(2.0 * math.pi * 0.14 * t + 0.6)
        tension = 1.0 + (0.45 if t > 13.5 else 0.0)
        lp_l += 0.018 * (noise_l[i] - lp_l)
        lp_r += 0.018 * (noise_r[i] - lp_r)
        bp_l += 0.095 * ((noise_l[i] - lp_l) - bp_l)
        bp_r += 0.095 * ((noise_r[i] - lp_r) - bp_r)

        # Whistling wind harmonic through pines
        whistle_f = 310.0 + 75.0 * math.sin(2.0 * math.pi * 0.19 * t)
        whistle = math.sin(2.0 * math.pi * whistle_f * t) * 0.022 * gust * (0.4 + 0.6 * (t > 8.5))

        # Night mountain crickets (fade out when Sosok appears at 13.5s -> eerie silence!)
        cricket_gate = 1.0 if t < 12.5 else max(0.0, 1.0 - (t - 12.5) / 2.2)
        chirp = max(0.0, math.sin(2.0 * math.pi * 2.8 * t)) ** 6
        crick = (
            math.sin(2.0 * math.pi * 4320.0 * t) * 0.024
            + math.sin(2.0 * math.pi * 4480.0 * t) * 0.018
        ) * chirp * cricket_gate

        # Rising horror sub-bass dread drone from 13.2s to 26.4s
        drone = 0.0
        if 13.0 <= t < 26.5:
            du = clamp((t - 13.0) / 12.5, 0.0, 1.0)
            env = 0.12 + 0.36 * (du ** 1.35)
            drone = (
                math.sin(2.0 * math.pi * (46.0 + du * 12.0) * t) * 0.72
                + math.sin(2.0 * math.pi * (49.5 + du * 14.0) * t) * 0.45
            ) * env

        # Horror riser right before freeze-frame (22.6s -> 26.4s)
        riser = 0.0
        if 22.6 <= t < 26.4:
            ru = (t - 22.6) / 3.8
            rf = 140.0 + 680.0 * (ru ** 2.2)
            riser = math.sin(2.0 * math.pi * rf * t) * (ru ** 1.6) * 0.22

        # Freeze-frame dim of wind
        wind_mul = 0.42 if t >= 26.4 else 1.0
        buf_l[i] += (lp_l * 0.34 + bp_l * 0.12) * gust * tension * wind_mul + whistle + crick * 0.7 + drone + riser
        buf_r[i] += (lp_r * 0.34 + bp_r * 0.12) * gust * tension * wind_mul - whistle * 0.8 + crick * 1.1 + drone + riser

    # Distant owl hoot early on
    add_stereo(buf_l, buf_r, 2.55, synth_owl(), gain=0.45, pan=-0.55)

    # 2. Crunchy gravel footsteps (Beat 1 walking + Beat 3 approaching gapura + Beat 6 frantic retreat)
    step_t = 0.25
    step_idx = 0
    while step_t < 4.35:
        add_stereo(buf_l, buf_r, step_t, synth_footstep(300 + step_idx, 0.75), gain=0.48, pan=-0.16 if step_idx % 2 == 0 else 0.16)
        step_t += 0.56
        step_idx += 1

    step_t = 9.05
    while step_t < 13.3:
        add_stereo(buf_l, buf_r, step_t, synth_footstep(400 + step_idx, 0.68), gain=0.44, pan=-0.14 if step_idx % 2 == 0 else 0.14)
        step_t += 0.60
        step_idx += 1

    # Frantic running footsteps during Beat 6 (22.5s - 26.2s)
    step_t = 22.55
    while step_t < 26.25:
        add_stereo(buf_l, buf_r, step_t, synth_footstep(500 + step_idx, 1.15), gain=0.68, pan=-0.22 if step_idx % 2 == 0 else 0.22)
        step_t += 0.31
        step_idx += 1

    # 3. Phone emergency alert at Beat 2 (4.85s)
    add_stereo(buf_l, buf_r, 4.85, synth_phone_alert(), gain=0.58, pan=-0.25)

    # 4. Eerie distant Javanese Pelog Gamelan melody echoing behind the Gapura (8.9s - 25.8s)
    # Pelog bem pentatonic intervals: D4(293.7), Eb4(311.1), F4(349.2), A4(440.0), Bb4(466.2), D5(587.3)
    gamelan_seq = [
        (9.05, 440.0, 0.22, 0.35),
        (9.95, 349.2, 0.24, -0.30),
        (10.85, 311.1, 0.26, 0.28),
        (11.80, 293.7, 0.28, -0.20),
        (12.85, 466.2, 0.26, 0.42),
        (13.95, 440.0, 0.30, -0.35),
        (15.00, 311.1, 0.32, 0.22),
        (16.15, 293.7, 0.34, -0.18),
        (17.25, 587.3, 0.28, 0.32),
        # Uncanny warped bells during chase
        (20.10, 466.2, 0.30, -0.45),
        (21.15, 311.1, 0.34, 0.45),
        (23.10, 440.0, 0.26, -0.38),
        (24.30, 293.7, 0.32, 0.36),
    ]
    for gt, gf, gg, gp in gamelan_seq:
        bell = synth_gamelan_bell(gf, dur=2.5)
        add_stereo(buf_l, buf_r, gt, bell, gain=gg, pan=gp)
        # Misty mountain valley echo tap (+0.42s opposite pan)
        add_stereo(buf_l, buf_r, gt + 0.42, bell, gain=gg * 0.38, pan=-gp * 0.8)

    # Deep Javanese Gong strikes marking dread milestones
    add_stereo(buf_l, buf_r, 9.0, synth_gong(68.0, 4.6), gain=0.38, pan=0.0)
    add_stereo(buf_l, buf_r, 13.7, synth_gong(64.0, 4.8), gain=0.52, pan=0.05)
    add_stereo(buf_l, buf_r, 26.4, synth_gong(58.0, 3.6), gain=0.62, pan=0.0)

    # 5. Flashlight flicker snaps + jumpscare metal stinger at Beat 5 (18.55s)
    for fi, ft in enumerate([18.55, 18.78, 19.75, 21.30, 23.55, 25.15]):
        add_stereo(buf_l, buf_r, ft, synth_flicker_snap(800 + fi), gain=0.62, pan=0.28)
    add_stereo(buf_l, buf_r, 18.58, synth_stinger(2.1), gain=0.82, pan=0.0)

    # 6. Pounding racing heartbeat from 18.4s -> 26.3s
    hb_t = 18.45
    hb_dt = 0.56
    while hb_t < 26.2:
        add_stereo(buf_l, buf_r, hb_t, synth_heartbeat(), gain=0.62, pan=0.0)
        hb_t += hb_dt
        hb_dt = max(0.38, hb_dt - 0.015)

    # 7. Freeze-frame cinematic bass drop & 3-second choice countdown ticks (26.4s - 30.0s)
    add_stereo(buf_l, buf_r, 26.40, synth_freeze_boom(), gain=0.90, pan=0.0)
    add_stereo(buf_l, buf_r, 26.52, synth_ui_tick(980.0), gain=0.45, pan=0.0)
    add_stereo(buf_l, buf_r, 27.35, synth_ui_tick(1180.0), gain=0.36, pan=-0.12)
    add_stereo(buf_l, buf_r, 28.15, synth_ui_tick(1280.0), gain=0.38, pan=0.12)
    add_stereo(buf_l, buf_r, 28.95, synth_ui_tick(1480.0), gain=0.42, pan=0.0)

    # Soft-clip limiter + crisp 16-bit PCM WAV export
    peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
    norm = 0.92 / max(1.0, peak)
    frames = bytearray(N * 4)
    for i in range(N):
        # Smooth fade-in (0.2s) and fade-out (0.25s)
        env = 1.0
        if i < int(0.2 * SR):
            env = i / (0.2 * SR)
        elif i > N - int(0.25 * SR):
            env = (N - i) / (0.25 * SR)
        l_val = math.tanh(buf_l[i] * norm * 1.15) * env
        r_val = math.tanh(buf_r[i] * norm * 1.15) * env
        struct.pack_into('<hh', frames, i * 4, int(clamp(l_val) * 32767), int(clamp(r_val) * 32767))

    with wave.open(out_path, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(frames)

    print(f'[gunung-angker-30s] Wrote {out_path} ({DUR:.1f}s, {SR}Hz stereo, {len(frames)} bytes)')


if __name__ == '__main__':
    main()
