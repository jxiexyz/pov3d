#!/usr/bin/env python3
"""
Cinema-grade deterministic 44.1kHz STEREO SFX renderer for:
  '200 MPH AND EVERYTHING IS FAILING' (62.00s @ 24fps)
"""
import argparse
import math
import os
import struct
import wave

SR = 44100
DUR = 62.00
N = int(round(DUR * SR))

L = [0.0] * N
R = [0.0] * N

_seed = 0x200CAF1E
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
    ln = len(arr_l)
    for k in range(ln):
        idx = i0 + k
        if 0 <= idx < N:
            L[idx] += arr_l[k] * gl
            R[idx] += arr_r[k] * gr

def mph_at(t):
    if t < 4.5:
        return 120.0 + (t / 4.5) * 48.0
    if t < 11.8:
        return 168.0 + ((t - 4.5) / 7.3) * 14.0
    if t < 17.4:
        return 182.0 + ((t - 11.8) / 5.6) * 18.0
    if t < 36.8:
        return 200.0 + ((t - 17.4) / 19.4) * 4.0
    return 204.0

def make_reverb(mono, decay=0.40, wet=0.35):
    delays_l = [int(SR * 0.023), int(SR * 0.037), int(SR * 0.053)]
    delays_r = [int(SR * 0.029), int(SR * 0.041), int(SR * 0.061)]
    tail = int(SR * 0.65)
    tot = len(mono) + tail
    out_l = [0.0] * tot
    out_r = [0.0] * tot
    for i in range(len(mono)):
        out_l[i] = mono[i] * (1.0 - wet * 0.3)
        out_r[i] = mono[i] * (1.0 - wet * 0.3)
    for dl, dr in zip(delays_l, delays_r):
        bl = [0.0] * tot
        br = [0.0] * tot
        for i in range(tot):
            x = mono[i] if i < len(mono) else 0.0
            bl[i] = x + (bl[i - dl] * decay if i >= dl else 0.0)
            br[i] = x + (br[i - dr] * decay if i >= dr else 0.0)
            out_l[i] += bl[i] * (wet * 0.30)
            out_r[i] += br[i] * (wet * 0.30)
    return out_l, out_r

def synth_tone(f0, f1, dur, amp=0.5, wave_type="sine", att=0.01, dec_pow=1.4):
    n = int(round(dur * SR))
    out = [0.0] * n
    ph = 0.0
    for i in range(n):
        u = i / max(1, n - 1)
        f = f0 + (f1 - f0) * u
        ph += 2.0 * math.pi * f / SR
        if wave_type == "sine":
            s = math.sin(ph)
        elif wave_type == "tri":
            s = (2.0 / math.pi) * math.asin(math.sin(ph))
        elif wave_type == "saw":
            s = 2.0 * ((ph / (2.0 * math.pi)) % 1.0) - 1.0
        else:
            s = math.tanh(2.5 * math.sin(ph))
        env = min(1.0, (i / SR) / max(1e-4, att)) * pow(max(0.0, 1.0 - u), dec_pow)
        out[i] = s * env * amp
    return out

ph_eng = ph_sub = ph_turbo = 0.0
lp_wind_l = lp_wind_r = lp_road = 0.0
dist_m = 0.0

for i in range(N):
    t = i / SR
    mph = mph_at(t)
    speed_ms = mph * 0.44704
    dist_m += speed_ms / SR
    freeze_fade = 1.0 if t < 57.60 else max(0.08, math.exp(-(t - 57.60) * 5.0))

    if t < 3.4:
        rpm_f = 68.0 + (t / 3.4) * 44.0
    elif t < 3.65:
        rpm_f = 112.0 - ((t - 3.4) / 0.25) * 26.0
    elif t < 12.1:
        rpm_f = 86.0 + ((t - 3.65) / 8.45) * 34.0
    elif t < 12.38:
        rpm_f = 120.0 - ((t - 12.1) / 0.28) * 18.0
    elif t < 17.5:
        rpm_f = 102.0 + ((t - 12.38) / 5.12) * 36.0
    else:
        rpm_f = 138.0 + ((min(t, 57.6) - 17.5) / 40.1) * 18.0

    sputter = 1.0
    if 17.45 <= t < 57.60:
        sputter = 1.0 - 0.22 * max(0.0, math.sin(t * 28.0)) * (0.4 + 0.6 * min(1.0, (t - 17.45) / 18.0))
        rpm_f += math.sin(t * 33.0) * 3.2

    ph_eng += 2.0 * math.pi * rpm_f / SR
    ph_sub += 2.0 * math.pi * (rpm_f * 0.5) / SR
    ph_turbo += 2.0 * math.pi * (rpm_f * 13.5 + 1400.0) / SR

    eng = (
        0.44 * math.sin(ph_sub)
        + 0.56 * math.sin(ph_eng)
        + 0.34 * math.sin(2.0 * ph_eng + 0.4)
        + 0.22 * math.sin(3.0 * ph_eng + 0.9)
        + 0.11 * math.sin(4.0 * ph_eng)
    )
    eng = math.tanh(eng * 1.45) * 0.24 * sputter
    turbo = math.sin(ph_turbo) * (0.032 if (12.1 <= t <= 17.5) else 0.010)

    n1 = rand()
    n2 = rand()
    lp_road = lp_road * 0.94 + n1 * 0.06
    lp_wind_l = lp_wind_l * 0.84 + n1 * 0.16
    lp_wind_r = lp_wind_r * 0.84 + n2 * 0.16

    road_g = 0.14 * (mph / 180.0)
    wind_g = 0.10 * ((mph / 180.0) ** 1.4)
    pole_frac = (dist_m % 24.0) / 24.0
    pole_whoosh = math.exp(-((pole_frac - 0.5) ** 2) / 0.0022) * 0.11
    pan_w = math.sin(dist_m * 0.13) * 0.3

    L[i] += (eng + turbo + lp_road * road_g + lp_wind_l * (wind_g + pole_whoosh * (1.0 - pan_w))) * freeze_fade
    R[i] += (eng + turbo + lp_road * road_g + lp_wind_r * (wind_g + pole_whoosh * (1.0 + pan_w))) * freeze_fade

for t_shift in [3.38, 12.08]:
    add_stereo(t_shift, synth_tone(125, 42, 0.26, amp=0.45, wave_type="sine", att=0.004, dec_pow=1.8), gain=0.85)

clunk_len = int(0.42 * SR)
clunk = [
    math.sin(2 * math.pi * 168 * (k / SR)) * math.exp(-(k / clunk_len) * 14.0) * 0.85
    + math.sin(2 * math.pi * 412 * (k / SR)) * math.exp(-(k / clunk_len) * 22.0) * 0.55
    + rand() * math.exp(-(k / clunk_len) * 9.0) * 0.35
    for k in range(clunk_len)
]
cl_l, cl_r = make_reverb(clunk, decay=0.32, wet=0.25)
add_stereo(17.50, cl_l, cl_r, gain=0.95)
hiss = [rand() * 0.22 * math.exp(-((k / SR) / 0.55)) for k in range(int(0.95 * SR))]
add_stereo(17.65, hiss, hiss, gain=0.75)

def add_car_chime(t0, f_a=1320.0, f_b=1760.0, count=3, gap=0.19, dur=0.11, gain=0.65):
    for c in range(count):
        tc = t0 + c * gap
        t1 = synth_tone(f_a, f_a, dur, amp=0.55, wave_type="tri", att=0.004, dec_pow=1.2)
        t2 = synth_tone(f_b, f_b, dur * 0.8, amp=0.30, wave_type="sine", att=0.004, dec_pow=1.3)
        mix = [t1[k] + (t2[k] if k < len(t2) else 0.0) for k in range(len(t1))]
        add_stereo(tc, mix, mix, gain=gain)

add_car_chime(17.90, 1480.0, 2220.0, count=3, gap=0.18, dur=0.11, gain=0.72)
add_car_chime(21.15, 1480.0, 2220.0, count=2, gap=0.16, dur=0.10, gain=0.60)
add_car_chime(25.40, 988.0, 1976.0, count=4, gap=0.15, dur=0.095, gain=0.78)

glitch_len = int(0.85 * SR)
gl_l = [0.0] * glitch_len
gl_r = [0.0] * glitch_len
for k in range(glitch_len):
    u = k / glitch_len
    t_loc = k / SR
    burst = 1.0 if int(t_loc * 26) % 2 == 0 else 0.25
    z = (math.sin(2 * math.pi * (420 + 900 * ((k * 7) % 13) / 13.0) * t_loc) * 0.45 + rand() * 0.55)
    env = math.exp(-u * 2.2) * burst
    gl_l[k] = z * env * 0.55
    gl_r[k] = -z * env * 0.55
add_stereo(30.05, gl_l, gl_r, gain=0.85)

for k in range(16):
    t_beep = 30.20 + k * 0.92
    if t_beep < 45.2:
        add_car_chime(t_beep, 1175.0, 2350.0, count=2, gap=0.13, dur=0.08, gain=0.58)

pedal_thud = synth_tone(135, 38, 0.22, amp=0.82, wave_type="sine", att=0.003, dec_pow=2.0)
snap = [rand() * math.exp(-(k / SR) * 38.0) * 0.7 + math.sin(2 * math.pi * 620 * (k / SR)) * math.exp(-k / (0.04 * SR)) * 0.5 for k in range(int(0.28 * SR))]
hiss_b = [rand() * math.exp(-(k / SR) * 4.2) * 0.42 for k in range(int(0.55 * SR))]
add_stereo(36.75, pedal_thud, pedal_thud, gain=0.95)
add_stereo(36.82, snap, snap, gain=0.85)
add_stereo(36.86, hiss_b, hiss_b, gain=0.80)

add_stereo(40.45, synth_tone(740, 260, 0.72, amp=0.45, wave_type="saw", att=0.02, dec_pow=1.1), gain=0.75)

screech_dur = 2.90
sn = int(screech_dur * SR)
sc_l = [0.0] * sn
sc_r = [0.0] * sn
for k in range(sn):
    u = k / sn
    t_loc = k / SR
    env = math.sin(min(1.0, u / 0.18) * math.pi * 0.5) * math.sin(min(1.0, (1.0 - u) / 0.22) * math.pi * 0.5)
    f_sc = 1120.0 + 180.0 * math.sin(t_loc * 19.0) + 90.0 * math.sin(t_loc * 7.0)
    sc = math.sin(2 * math.pi * f_sc * t_loc) * 0.45 + math.sin(2 * math.pi * (f_sc * 1.49) * t_loc) * 0.28 + rand() * 0.28
    rumble = math.sin(2 * math.pi * 46.0 * t_loc) * (0.5 + 0.5 * math.sin(t_loc * 34.0)) * 0.55
    sc_l[k] = (sc * 0.42 + rumble * 0.55) * env
    sc_r[k] = (sc * 0.36 + rumble * 0.25) * env
add_stereo(42.15, sc_l, sc_r, gain=0.90)

horn_dur = 1.85
hn = int(horn_dur * SR)
horn_mono = [0.0] * hn
for k in range(hn):
    u = k / hn
    t_loc = k / SR
    dop = 1.0 + 0.045 * u
    h = (
        math.tanh(2.2 * math.sin(2 * math.pi * 277.2 * dop * t_loc)) * 0.42
        + math.tanh(2.2 * math.sin(2 * math.pi * 349.2 * dop * t_loc)) * 0.38
        + math.tanh(2.0 * math.sin(2 * math.pi * 415.3 * dop * t_loc)) * 0.24
    )
    horn_mono[k] = h * min(1.0, t_loc / 0.04) * pow(max(0.0, 1.0 - u), 0.55) * 0.65
h_l, h_r = make_reverb(horn_mono, decay=0.45, wet=0.40)
add_stereo(45.72, h_l, h_r, gain=0.92)
add_stereo(45.72, synth_tone(110, 32, 1.35, amp=0.88, wave_type="sine", att=0.008, dec_pow=1.6), gain=0.92)

add_car_chime(50.08, 880.0, 1318.5, count=2, gap=0.12, dur=0.14, gain=0.78)

hb_t = 50.40
hb_step = 0.52
while hb_t < 57.45:
    add_stereo(hb_t, synth_tone(72, 34, 0.14, amp=0.72, wave_type="sine", att=0.005, dec_pow=1.8), gain=0.78)
    add_stereo(hb_t + 0.16, synth_tone(64, 30, 0.12, amp=0.55, wave_type="sine", att=0.005, dec_pow=1.8), gain=0.65)
    hb_t += hb_step
    hb_step = max(0.32, hb_step * 0.94)

add_stereo(50.25, synth_tone(95, 580, 7.35, amp=0.26, wave_type="saw", att=1.2, dec_pow=0.25), gain=0.68)
add_stereo(57.60, synth_tone(140, 28, 1.6, amp=0.95, wave_type="sine", att=0.004, dec_pow=1.5), gain=1.0)
for tick_t in [58.20, 59.20, 60.20, 61.20]:
    add_stereo(tick_t, synth_tone(1560, 1200, 0.08, amp=0.68, wave_type="tri", att=0.002, dec_pow=2.2), gain=0.85)

drone_n = int(4.4 * SR)
dr_l = [0.0] * drone_n
dr_r = [0.0] * drone_n
for k in range(drone_n):
    u = k / drone_n
    t_loc = k / SR
    env = min(1.0, t_loc / 0.25) * (1.0 - 0.35 * u)
    d1 = math.sin(2 * math.pi * 46.2 * t_loc) * 0.55
    d2 = math.sin(2 * math.pi * 69.3 * t_loc) * 0.28
    d3 = math.sin(2 * math.pi * 233.1 * t_loc) * 0.10
    dr_l[k] = (d1 + d2 + d3) * env * 0.65
    dr_r[k] = (d1 + d2 - d3 * 0.7) * env * 0.65
add_stereo(57.60, dr_l, dr_r, gain=0.80)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    args = ap.parse_args()
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    peak = 0.0
    pcm = bytearray(N * 4)
    for i in range(N):
        sl = math.tanh(L[i] * 0.92) * 0.92
        sr = math.tanh(R[i] * 0.92) * 0.92
        peak = max(peak, abs(sl), abs(sr))
        struct.pack_into("<hh", pcm, i * 4, int(clamp(sl) * 32767.0), int(clamp(sr) * 32767.0))
    with wave.open(args.out, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(bytes(pcm))
    print(f"SFX WAV rendered: {args.out} ({DUR:.2f}s, {SR}Hz stereo, peak={peak:.4f})")

if __name__ == "__main__":
    main()
