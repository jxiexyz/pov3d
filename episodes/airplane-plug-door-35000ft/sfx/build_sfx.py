#!/usr/bin/env python3
"""
Deterministic 44.1kHz Stereo Aviation Cabin SFX Synthesizer for `airplane-plug-door-35000ft`.
Reads exact `beatTimings` from `../02-vo-package.json` so every chime, cart rumble,
lever lock clunk, pneumatic bass swell, and seatbelt click hits on the EXACT frame!
"""
import argparse, json, math, os, struct, wave

SR = 44100


def make_rng(seed=35000):
    s = seed & 0xFFFFFFFF
    def nxt():
        nonlocal s
        s = (1664525 * s + 1013904223) & 0xFFFFFFFF
        return s / 4294967296.0
    return nxt


def add_stereo(bufL, bufR, start_sec, samplesL, samplesR=None, gain=1.0):
    i0 = int(round(start_sec * SR))
    n = len(bufL)
    if samplesR is None:
        samplesR = samplesL
    for k in range(len(samplesL)):
        idx = i0 + k
        if 0 <= idx < n:
            bufL[idx] += samplesL[k] * gain
            bufR[idx] += samplesR[k] * gain


def synth_airline_chime(dur=1.1, freq1=1046.5, freq2=783.99):
    """Authentic two-tone commercial aircraft overhead seatbelt/call chime (ding-dong!)."""
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        v = 0.0
        # First note: Ding (C6)
        if t < 0.65:
            env = math.exp(-t * 6.5) * min(1.0, t / 0.008)
            v += env * (0.70 * math.sin(2 * math.pi * freq1 * t) + 0.22 * math.sin(2 * math.pi * freq1 * 2.0 * t))
        # Second note: Dong (G5) at t = 0.34s
        if t >= 0.34:
            t2 = t - 0.34
            env2 = math.exp(-t2 * 5.2) * min(1.0, t2 / 0.008)
            v += env2 * (0.75 * math.sin(2 * math.pi * freq2 * t2) + 0.18 * math.sin(2 * math.pi * freq2 * 2.0 * t2))
        out[i] = v * 0.32
    return out


def synth_cart_roll(dur=3.4, rng=None):
    """Stainless-steel galley trolley wheels rolling smoothly down carpeted cabin aisle + brake click."""
    n = int(SR * dur)
    outL, outR = [0.0] * n, [0.0] * n
    lp = 0.0
    for i in range(n):
        t = i / SR
        u = t / dur
        env = math.sin(math.pi * min(1.0, u / 0.88)) if u < 0.88 else 0.0
        noise = (rng() * 2 - 1)
        lp = lp * 0.86 + noise * 0.14
        rattle = 0.25 * math.sin(2 * math.pi * (46 + 8 * math.sin(t * 7)) * t) * (0.4 + 0.6 * abs(math.sin(t * 11)))
        val = (lp * 0.42 + rattle * 0.16) * env
        # Slight right-aisle stereo pan
        outL[i] = val * 0.72
        outR[i] = val * 1.15
        # Crisp metallic wheel-lock click at 90%
        if 0.89 <= u <= 0.94:
            tc = (u - 0.89) * dur
            clk = math.exp(-tc * 65.0) * (0.6 * math.sin(2 * math.pi * 1450 * tc) + 0.4 * (rng() * 2 - 1))
            outL[i] += clk * 0.22
            outR[i] += clk * 0.32
    return outL, outR


def synth_lever_clunk(dur=0.95, rng=None):
    """Heavy aerospace aluminum plug-door handle clunking solidly against 20,000 lbs pressure."""
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        # Heavy metallic thud at t=0.05 and second tug at t=0.45
        v = 0.0
        for t0, amp in [(0.04, 1.0), (0.46, 0.82)]:
            if t >= t0:
                dt = t - t0
                thud = math.exp(-dt * 24.0) * math.sin(2 * math.pi * (145 * math.exp(-dt * 6) + 58) * dt)
                ring = math.exp(-dt * 18.0) * 0.28 * math.sin(2 * math.pi * 620 * dt)
                creak = math.exp(-dt * 9.0) * 0.12 * math.sin(2 * math.pi * (240 + 40 * math.sin(dt * 30)) * dt)
                v += (thud * 0.55 + ring + creak) * amp
        out[i] = v * 0.45
    return out


def synth_pressure_swell(dur=2.6, base_hz=68.0):
    """Deep pneumatic pressurized bass swell + subtle harmonic shimmer."""
    n = int(SR * dur)
    outL, outR = [0.0] * n, [0.0] * n
    for i in range(n):
        t = i / SR
        u = t / dur
        env = math.sin(math.pi * u) ** 1.3
        sub = math.sin(2 * math.pi * (base_hz + 14 * u) * t)
        padL = math.sin(2 * math.pi * (base_hz * 3.0) * t)
        padR = math.sin(2 * math.pi * (base_hz * 3.015) * t)
        outL[i] = env * (0.28 * sub + 0.12 * padL)
        outR[i] = env * (0.28 * sub + 0.12 * padR)
    return outL, outR


def synth_digital_ping(dur=0.55, freq=1320.0):
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        env = math.exp(-t * 8.5) * min(1.0, t / 0.005)
        out[i] = env * 0.24 * (math.sin(2 * math.pi * freq * t) + 0.3 * math.sin(2 * math.pi * freq * 1.5 * t))
    return out


def synth_seatbelt_click(dur=0.30, rng=None):
    """Crisp two-stage airline metal buckle snap!"""
    n = int(SR * dur)
    out = [0.0] * n
    for i in range(n):
        t = i / SR
        v = 0.0
        for t0, f, amp in [(0.02, 2100, 0.7), (0.09, 2850, 1.0)]:
            if t >= t0:
                dt = t - t0
                v += amp * math.exp(-dt * 95.0) * (0.65 * math.sin(2 * math.pi * f * dt) + 0.35 * (rng() * 2 - 1))
        out[i] = v * 0.35
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    args = ap.parse_args()

    here = os.path.dirname(os.path.abspath(__file__))
    vo_pkg_path = os.path.join(here, '..', '02-vo-package.json')
    if os.path.exists(vo_pkg_path):
        pkg = json.load(open(vo_pkg_path))
        dur = float(pkg.get('totalDurationSec', 60.0))
        bt = pkg.get('beatTimings', {})
    else:
        dur = 60.0
        bt = {}

    def bstart(bid, fallback):
        return float(bt.get(bid, {}).get('start', fallback))

    n = int(round(dur * SR))
    bufL = [0.0] * n
    bufR = [0.0] * n
    rng = make_rng(35000)

    # 1. Continuous pressurized commercial jet cabin ambient bed (turbofan hum + smooth air-pack hiss)
    lpL = lpR = 0.0
    for i in range(n):
        t = i / SR
        # Smooth fade in/out
        edge = min(1.0, t / 0.4) * min(1.0, (dur - t) / 0.6)
        # Dual-engine 82Hz + 164Hz subtle stereo detune
        engL = 0.048 * math.sin(2 * math.pi * 82.0 * t) + 0.022 * math.sin(2 * math.pi * 164.0 * t)
        engR = 0.048 * math.sin(2 * math.pi * 82.6 * t) + 0.022 * math.sin(2 * math.pi * 165.1 * t)
        # Filtered warm pink cabin air rush
        nL = rng() * 2 - 1
        nR = rng() * 2 - 1
        lpL = lpL * 0.93 + nL * 0.07
        lpR = lpR * 0.93 + nR * 0.07
        # Subtle atmospheric twilight chord bed (F# minor / A major airy synth)
        chord = 0.016 * (
            math.sin(2 * math.pi * 185.0 * t)
            + 0.7 * math.sin(2 * math.pi * 220.0 * t)
            + 0.5 * math.sin(2 * math.pi * 277.18 * t)
        ) * (0.75 + 0.25 * math.sin(2 * math.pi * 0.14 * t))
        bufL[i] = (engL + lpL * 0.11 + chord) * edge
        bufR[i] = (engR + lpR * 0.11 + chord) * edge

    # 2. Beat-synced cinematic aviation SFX hits
    chime = synth_airline_chime()
    add_stereo(bufL, bufR, bstart('b01_hook', 0.0) + 0.08, chime, chime, 0.80)

    # Subtle clue telemetry ping
    ping1 = synth_digital_ping(0.55, 1180.0)
    add_stereo(bufL, bufR, bstart('b02_setup_clue', 5.0) + 2.8, ping1, ping1, 0.75)

    # Galley cart rolling down aisle on b03
    cL, cR = synth_cart_roll(3.2, rng)
    add_stereo(bufL, bufR, bstart('b03_marcus_cart', 12.0) + 0.15, cL, cR, 0.95)

    # Heavy red handle pull clunk on b04 (panned slightly left toward Plug Door!)
    clunk = synth_lever_clunk(0.95, rng)
    add_stereo(bufL, bufR, bstart('b04_pull_test', 18.5) + 0.55, clunk, [x * 0.65 for x in clunk], 1.0)

    # Deep pneumatic pressure swell on b05 & b06
    swL, swR = synth_pressure_swell(2.8, 66.0)
    add_stereo(bufL, bufR, bstart('b05_plug_reveal', 24.0) + 0.8, swL, swR, 0.90)
    sw2L, sw2R = synth_pressure_swell(3.0, 74.0)
    add_stereo(bufL, bufR, bstart('b06_math_reveal', 32.0) + 1.2, sw2L, sw2R, 1.0)
    ping2 = synth_digital_ping(0.65, 1480.0)
    add_stereo(bufL, bufR, bstart('b06_math_reveal', 32.0) + 3.2, ping2, ping2, 0.85)

    # Runway 700ft reveal ping on b08
    ping3 = synth_digital_ping(0.60, 987.77)
    add_stereo(bufL, bufR, bstart('b08_runway_catch', 45.0) + 2.6, ping3, ping3, 0.90)

    # Seatbelt click + gentle cabin chime resolve on b09 & b10
    sb = synth_seatbelt_click(0.30, rng)
    add_stereo(bufL, bufR, bstart('b09_punchline', 53.0) + 2.2, [x * 0.65 for x in sb], sb, 0.95)
    add_stereo(bufL, bufR, bstart('b10_choice_ui', 57.5) + 0.05, chime, chime, 0.55)

    # Soft limiter & 16-bit PCM WAV export
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with wave.open(args.out, 'wb') as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        frames = bytearray()
        for i in range(n):
            l = math.tanh(bufL[i])
            r = math.tanh(bufR[i])
            frames += struct.pack('<hh', int(l * 31000), int(r * 31000))
        wf.writeframes(frames)
    print(f'SFX_WAV_READY: {args.out} ({dur:.2f}s)')


if __name__ == '__main__':
    main()
