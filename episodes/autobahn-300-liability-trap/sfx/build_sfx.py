#!/usr/bin/env python3
"""
Deterministic 44.1kHz Stereo SFX & Autobahn GT Supercar Soundscape for:
  "300 km/h on the Autobahn Has a Hidden Catch" (68.417s @ 24fps = 1642 frames)

Audio layers synced to exact Agent 2 VO timestamps:
  - Twin-turbo German flat-six sports car engine howl (294 -> 302 km/h redline -> ABS brake -> 130 km/h purr)
  - High-speed Autobahn aerodynamic wind rush & Doppler overhead gantry whooshes
  - Crisp paddle-shift upshift snap + exhaust pop at 21.4s
  - Electronic German cockpit '130 ADV' HUD chime at 12.45s & 47.2s
  - Violent ABS chatter + screeching tires + horn blast on silver hatchback cut-in (27.3–31.8s)
  - Authentic German Polizei Martinshorn (A4–D5 hi-lo) chirp + electric window motor whirr (33.0–37.8s)
  - Subtle twilight synth pulse bed + crisp choiceUI bass drop at 65.78s
"""

import argparse, math, struct, wave

SR = 44100
DUR = 68.417
N = int(round(DUR * SR))

def clamp(x, lo=-1.0, hi=1.0):
    return lo if x < lo else (hi if x > hi else x)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    L = [0.0] * N
    R = [0.0] * N

    # Deterministic LCG PRNG for wind / tire / road texture
    state = 20260317
    def randf():
        nonlocal state
        state = (1103515245 * state + 12345) & 0x7FFFFFFF
        return (state / 1073741824.0) - 1.0

    # ── 1. Continuous Twin-Turbo Flat-Six Engine + High-Speed Wind Bed ──
    ph1 = ph2 = ph3 = ph_turbo = 0.0
    lp_wind_l = lp_wind_r = 0.0

    for i in range(N):
        t = i / SR

        # Dynamic RPM / speed curve locked to exact beats!
        if t < 21.3:
            rpm = 7200.0 + 220.0 * math.sin(t * 0.8)  # 294 km/h 6th gear scream
            wind_amp = 0.14
        elif t < 21.7:
            # Paddle shift dip & snap to 7th gear!
            u = (t - 21.3) / 0.4
            rpm = 7400.0 - 900.0 * math.sin(u * math.pi) + 1200.0 * u
            wind_amp = 0.16
        elif t < 27.9:
            # Surging to 302 km/h redline!
            u = min(1.0, (t - 21.7) / 4.5)
            rpm = 7700.0 + 1150.0 * u
            wind_amp = 0.17 + 0.04 * u
        elif t < 32.8:
            # Violent ABS braking drop!
            u = (t - 27.9) / 4.9
            rpm = 8850.0 * (1.0 - u) + 3400.0 * u
            wind_amp = 0.21 * (1.0 - u) + 0.07 * u
        elif t < 53.0:
            # Steady ~135 km/h beside Polizei (window open 36–55s -> slightly warmer open-air wind)
            rpm = 3350.0 + 90.0 * math.sin(t * 1.1)
            wind_amp = 0.095 if 36.2 <= t <= 55.5 else 0.065
        else:
            # Relaxed 130 km/h legal cruise purr!
            rpm = 3150.0 + 60.0 * math.sin(t * 0.7)
            wind_amp = 0.055

        # Duck engine slightly during spoken clarity beats (still punchy & alive!)
        eng_gain = 0.16 if t < 27.9 else (0.14 if t < 32.8 else 0.085)

        # Flat-six firing fundamental (3 ignitions per rev -> rpm/20 Hz) + harmonics
        f0 = rpm / 20.0
        ph1 += 2.0 * math.pi * f0 / SR
        ph2 += 2.0 * math.pi * (f0 * 1.5) / SR
        ph3 += 2.0 * math.pi * (f0 * 2.0) / SR
        ph_turbo += 2.0 * math.pi * (920.0 + rpm * 0.24) / SR

        eng = (
            0.52 * math.sin(ph1)
            + 0.26 * math.sin(ph2)
            + 0.16 * math.sin(ph3)
            + 0.06 * math.sin(ph1 * 3.0)
        )
        # Subtle twin-turbo whistle above 6500 RPM
        turbo = 0.045 * math.sin(ph_turbo) * max(0.0, (rpm - 5800.0) / 3000.0)
        sig_e = (eng + turbo) * eng_gain

        # Filtered stereo wind rush (1-pole lowpass noise)
        wl = randf()
        wr = randf()
        alpha = 0.065 if t < 28.0 else 0.045
        lp_wind_l += alpha * (wl - lp_wind_l)
        lp_wind_r += alpha * (wr - lp_wind_r)

        L[i] += sig_e * 0.95 + lp_wind_l * wind_amp
        R[i] += sig_e * 1.05 + lp_wind_r * wind_amp

    # Helper: Add Doppler gantry / truck whoosh
    def add_whoosh(t_center, dur=0.75, amp=0.32, pan=0.0):
        i0 = max(0, int((t_center - dur / 2) * SR))
        i1 = min(N, int((t_center + dur / 2) * SR))
        lp = 0.0
        for i in range(i0, i1):
            u = (i - i0) / max(1, i1 - i0)
            env = math.sin(u * math.pi) ** 2
            alpha = 0.03 + 0.18 * (1.0 - abs(2.0 * u - 1.0))
            lp += alpha * (randf() - lp)
            tone = math.sin(2.0 * math.pi * (160.0 - 95.0 * u) * (i / SR)) * 0.25
            s = (lp * 1.6 + tone) * env * amp
            L[i] += s * (1.0 - max(0.0, pan))
            R[i] += s * (1.0 + min(0.0, pan))

    # Gantry & truck Doppler whooshes timed to visuals!
    for tw, pan, amp in [
        (1.8, 0.35, 0.26), (4.2, -0.1, 0.22), (8.2, 0.0, 0.34),
        (13.8, 0.0, 0.28), (18.5, 0.4, 0.24), (24.6, 0.35, 0.30),
        (43.2, 0.45, 0.20), (49.2, 0.0, 0.22),
    ]:
        add_whoosh(tw, 0.68, amp, pan)

    # Helper: Electronic cockpit chime (dual harmonic bell ping for 130 ADV HUD!)
    def add_chime(t0, freqs=(1046.5, 1318.5), dur=0.55, amp=0.28):
        for k, f in enumerate(freqs):
            ts = t0 + k * 0.11
            i0 = int(ts * SR)
            i1 = min(N, int((ts + dur) * SR))
            for i in range(i0, i1):
                dt = (i - i0) / SR
                env = math.exp(-dt * 7.5) * min(1.0, dt * 120.0)
                s = (0.75 * math.sin(2.0 * math.pi * f * dt) + 0.25 * math.sin(2.0 * math.pi * f * 2.0 * dt)) * env * amp
                L[i] += s * 0.9
                R[i] += s * 1.1

    add_chime(12.42, (987.8, 1318.5), 0.55, 0.30)  # Beat 3 HUD 130 ADV chime!
    add_chime(46.80, (987.8, 1318.5), 0.55, 0.24)  # Beat 8 clue payoff chime!
    add_chime(60.30, (784.0, 1046.5), 0.50, 0.20)  # Beat 9b 130 locked chime!

    # ── 2. Paddle-Shift Upshift Snap & Exhaust Crackle at 21.35s ──
    i0 = int(21.35 * SR)
    i1 = min(N, int(21.72 * SR))
    for i in range(i0, i1):
        dt = (i - i0) / SR
        pop = math.exp(-dt * 26.0) * (math.sin(2.0 * math.pi * 115.0 * dt) + 0.7 * randf())
        L[i] += pop * 0.38
        R[i] += pop * 0.38

    # ── 3. Violent ABS Braking Chatter + Tire Screech + Horn Blast (27.35–31.85s) ──
    i0 = int(27.35 * SR)
    i1 = min(N, int(31.85 * SR))
    for i in range(i0, i1):
        dt = (i - i0) / SR
        u = dt / 4.5
        env = min(1.0, dt * 8.0) * max(0.0, 1.0 - max(0.0, (u - 0.78) / 0.22))
        # High-pitched rubber tire squeal + 18Hz ABS pedal thump
        squeal = (
            math.sin(2.0 * math.pi * (1480.0 - 240.0 * u + 45.0 * math.sin(dt * 32.0)) * dt) * 0.45
            + math.sin(2.0 * math.pi * (2190.0 - 310.0 * u) * dt) * 0.25
        ) * (0.65 + 0.35 * math.sin(2.0 * math.pi * 16.0 * dt))
        abs_thump = math.sin(2.0 * math.pi * 58.0 * dt) * (0.5 + 0.5 * math.sin(2.0 * math.pi * 14.0 * dt)) * 0.45
        s = (squeal * 0.24 + abs_thump * 0.30) * env
        L[i] += s * 1.08
        R[i] += s * 0.92

    # Crisp dual-tone European GT car horn (400Hz + 500Hz) at 28.05–29.05s!
    i0 = int(28.05 * SR)
    i1 = min(N, int(29.05 * SR))
    for i in range(i0, i1):
        dt = (i - i0) / SR
        env = min(1.0, dt * 35.0) * min(1.0, (1.0 - dt) * 25.0)
        horn = (math.sin(2.0 * math.pi * 410.0 * dt) + math.sin(2.0 * math.pi * 515.0 * dt)) * 0.14 * env
        L[i] += horn
        R[i] += horn

    # ── 4. Authentic German Polizei Martinshorn Chirp (A4 440Hz -> D5 587Hz) on Beat 6! ──
    for t_siren, f_siren, dur_s in [(33.4, 440.0, 0.36), (33.78, 587.3, 0.38), (34.18, 440.0, 0.34), (34.54, 587.3, 0.36)]:
        i0 = int(t_siren * SR)
        i1 = min(N, int((t_siren + dur_s) * SR))
        for i in range(i0, i1):
            dt = (i - i0) / SR
            env = min(1.0, dt * 40.0) * min(1.0, (dur_s - dt) * 30.0)
            s = (0.7 * math.sin(2.0 * math.pi * f_siren * dt) + 0.3 * math.sin(2.0 * math.pi * f_siren * 3.0 * dt)) * 0.18 * env
            L[i] += s * 0.65
            R[i] += s * 1.35  # panned right toward passenger window!

    # Electric passenger window motor whirr (36.1–38.2s)
    i0 = int(36.1 * SR)
    i1 = min(N, int(38.2 * SR))
    for i in range(i0, i1):
        dt = (i - i0) / SR
        env = min(1.0, dt * 15.0) * min(1.0, (2.1 - dt) * 15.0)
        whirr = (math.sin(2.0 * math.pi * 245.0 * dt) * 0.5 + math.sin(2.0 * math.pi * 490.0 * dt) * 0.25) * 0.09 * env
        L[i] += whirr * 0.45
        R[i] += whirr * 1.25

    # ── 5. Dramatic Low Sub-Bass Hit on Legal Twist (41.4s) & ChoiceUI Drop (65.78s) ──
    for t_hit, f_hi, f_lo, amp in [(41.45, 92.0, 42.0, 0.36), (47.55, 88.0, 40.0, 0.30), (65.78, 110.0, 46.0, 0.42)]:
        i0 = int(t_hit * SR)
        i1 = min(N, int((t_hit + 1.35) * SR))
        ph = 0.0
        for i in range(i0, i1):
            dt = (i - i0) / SR
            f = f_lo + (f_hi - f_lo) * math.exp(-dt * 4.5)
            ph += 2.0 * math.pi * f / SR
            env = math.exp(-dt * 2.6) * min(1.0, dt * 80.0)
            s = math.sin(ph) * env * amp
            L[i] += s
            R[i] += s

    # Soft master limiter & 16-bit stereo WAV export
    out_bytes = bytearray(N * 4)
    for i in range(N):
        sl = math.tanh(L[i] * 0.92)
        sr = math.tanh(R[i] * 0.92)
        struct.pack_into("<hh", out_bytes, i * 4, int(clamp(sl) * 32700), int(clamp(sr) * 32700))

    with wave.open(args.out, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(out_bytes)
    print(f"Wrote Autobahn GT stereo SFX: {args.out} ({DUR:.3f}s, {len(out_bytes)//1024} KB)")

if __name__ == "__main__":
    main()
