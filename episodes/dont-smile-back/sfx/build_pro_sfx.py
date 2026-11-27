#!/usr/bin/env python3
"""
Cinema-grade deterministic 44.1kHz STEREO horror soundscape & SFX renderer
for 'Don't Smile Back' (61.60s).
Includes:
- Realistic rolling subway bogie rumble + rhythmic steel rail clack-clack
- Authentic high-pitched subway brake squeal + pneumatic air-brake hiss (19.0-21.0s)
- Electric traction motor acceleration whine (29.8-34.0s)
- Classic metro 2-tone door chime + pneumatic sliding doors + warning door-close beeps
- Realistic EAS Emergency Alert dual-tone squawk (853Hz+960Hz) + smartphone buzz
- Bowed-metal dissonant horror stingers + massive sub-bass drops + stereo cavern reverb
- Guard knocking on cab door glass (43.5s & 51.3s) + sneakers-on-train-floor sprint footsteps
- Dynamic racing heartbeat (34.5s -> 56.5s) + fluorescent ballast buzz & flicker snap
- Lingering suspense cliffhanger drone (56.6-61.6s)
"""
import math
import os
import struct
import wave

SR = 44100
DUR = 61.60
N = int(round(DUR * SR))

L = [0.0] * N
R = [0.0] * N

# Deterministic PRNG (xorshift32)
_seed = 0x5EED1337
def rand():
    global _seed
    _seed ^= (_seed << 13) & 0xFFFFFFFF
    _seed ^= (_seed >> 17) & 0xFFFFFFFF
    _seed ^= (_seed << 5) & 0xFFFFFFFF
    return (_seed / 2147483648.0) - 1.0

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

def env_ad(u, a=0.05, d_pow=1.8):
    att = min(1.0, u / max(1e-5, a))
    dec = pow(max(0.0, 1.0 - u), d_pow)
    return att * dec

def make_reverb(mono, decay=0.48, wet=0.45):
    """Simple crisp deterministic stereo Schroeder comb+allpass cavern reverb."""
    delays_l = [int(SR * 0.037), int(SR * 0.053), int(SR * 0.079), int(SR * 0.113)]
    delays_r = [int(SR * 0.041), int(SR * 0.059), int(SR * 0.083), int(SR * 0.119)]
    tail = int(SR * 1.1)
    tot = len(mono) + tail
    out_l = [0.0] * tot
    out_r = [0.0] * tot
    for i in range(len(mono)):
        out_l[i] = mono[i] * (1.0 - wet * 0.35)
        out_r[i] = mono[i] * (1.0 - wet * 0.35)
    for dl, dr in zip(delays_l, delays_r):
        bl = [0.0] * tot
        br = [0.0] * tot
        for i in range(tot):
            x = mono[i] if i < len(mono) else 0.0
            bl[i] = x + (bl[i - dl] * decay if i >= dl else 0.0)
            br[i] = x + (br[i - dr] * decay if i >= dr else 0.0)
            out_l[i] += bl[i] * (wet * 0.28)
            out_r[i] += br[i] * (wet * 0.28)
    return out_l, out_r

# ── 1. CONTINUOUS SUBWAY TRAIN AMBIENCE + BRAKES + ELECTRIC MOTOR ────────────
lp1 = lp2 = lp_r1 = lp_r2 = 0.0
for i in range(N):
    t = i / SR
    # Determine train speed profile across timeline:
    # 0..18.5: cruising (1.0)
    # 18.5..21.2: braking into Central (1.0 -> 0.0)
    # 21.2..29.8: stopped at Central (0.0)
    # 29.8..33.5: accelerating out (0.0 -> 1.0)
    # 33.5..61.6: cruising fast (1.05)
    if t < 18.5:
        spd = 1.0
    elif t < 21.2:
        spd = max(0.0, 1.0 - (t - 18.5) / 2.7)
    elif t < 29.8:
        spd = 0.0
    elif t < 33.5:
        spd = min(1.05, (t - 29.8) / 3.7 * 1.05)
    else:
        spd = 1.05

    # Quiet cabin room tone even while stopped (HVAC + fluorescent hum)
    n_l = rand()
    n_r = rand()
    lp1 += 0.025 * (n_l - lp1)
    lp2 += 0.008 * (lp1 - lp2)
    lp_r1 += 0.025 * (n_r - lp_r1)
    lp_r2 += 0.008 * (lp_r1 - lp_r2)

    hvac = 0.035 * (lp1 + 0.35 * math.sin(2 * math.pi * 60 * t))
    if spd > 0.01:
        # Deep rolling bogie rumble
        rumble_l = lp2 * 1.45 * spd + 0.075 * spd * math.sin(2 * math.pi * (44 + 14 * spd) * t)
        rumble_r = lp_r2 * 1.45 * spd + 0.075 * spd * math.sin(2 * math.pi * (44.6 + 14 * spd) * t)

        # Rhythmic double rail-joint clack-clack (ka-chunk... ka-chunk)
        period = max(0.65, 1.18 / max(0.35, spd))
        ph = (t * spd) % period
        c1 = math.exp(-((ph - 0.14) / 0.016) ** 2)
        c2 = math.exp(-((ph - 0.31) / 0.016) ** 2)
        clack = (c1 + 0.85 * c2) * (0.28 * spd) * (lp1 * 2.2 + 0.45 * math.sin(2 * math.pi * 165 * t))

        # Subtle tunnel air rush
        rush = lp1 * 0.14 * spd

        L[i] += hvac + rumble_l + clack + rush
        R[i] += hvac + rumble_r + clack * 0.92 + rush
    else:
        L[i] += hvac
        R[i] += hvac

# Subway metallic brake squeal + pneumatic air-brake hiss arriving at Central (18.6 - 21.3s)
brake_len = int(SR * 2.7)
br_m = [0.0] * brake_len
bp = 0.0
for k in range(brake_len):
    u = k / brake_len
    t = k / SR
    # Squealing steel brake pads (2600 -> 1950 Hz + harmonic)
    env_sq = math.sin(min(1.0, u / 0.82) * math.pi) * (1.0 if u < 0.85 else 0.0)
    f_sq = 2580 - 620 * u + 35 * math.sin(2 * math.pi * 7.5 * t)
    squeal = (math.sin(2 * math.pi * f_sq * t) * 0.065 + math.sin(2 * math.pi * f_sq * 1.49 * t) * 0.03) * env_sq
    # Pneumatic air brake hiss at the very end (u = 0.72..1.0)
    hiss = 0.0
    if u > 0.72:
        hu = (u - 0.72) / 0.28
        n = rand()
        bp += 0.28 * (n - bp)
        hiss = (n - bp) * 0.24 * math.sin(hu * math.pi)
    br_m[k] = squeal + hiss
bl, br = make_reverb(br_m, decay=0.35, wet=0.35)
add_stereo(18.65, bl, br, gain=0.95, pan=0.15)

# Electric traction motor inverter acceleration whine departing Central (29.8 - 33.8s)
mot_len = int(SR * 4.0)
mot = [0.0] * mot_len
ph1 = ph2 = 0.0
for k in range(mot_len):
    u = k / mot_len
    f = 180 + 540 * (u ** 1.35)
    ph1 += 2 * math.pi * f / SR
    ph2 += 2 * math.pi * (f * 2.01) / SR
    env = math.sin(u * math.pi) ** 0.7
    mot[k] = (math.sin(ph1) * 0.065 + math.sin(ph2) * 0.025) * env
add_stereo(29.8, mot, mot, gain=0.85)

# ── 2. SUBTLE EERIE HORROR SCORE DRONE (builds after 8.0s infection!) ────────
for i in range(int(8.0 * SR), N):
    t = i / SR
    # Fade in after infection, dip softly at station arrival, swell hard after 32s!
    if t < 10.0:
        lvl = (t - 8.0) / 2.0 * 0.12
    elif t < 31.5:
        lvl = 0.10
    elif t < 39.0:
        lvl = 0.14 + 0.08 * ((t - 31.5) / 7.5)
    elif t < 56.5:
        lvl = 0.20 + 0.08 * ((t - 39.0) / 17.5)
    else:
        lvl = 0.26 * max(0.15, 1.0 - (t - 56.5) / 5.5)

    # Dark minor-second / tritone cinematic cello pad
    d1 = math.sin(2 * math.pi * 55.0 * t) * 0.55
    d2 = math.sin(2 * math.pi * 58.27 * t + 0.4) * 0.28 # ominous minor 2nd beating!
    d3 = math.sin(2 * math.pi * 110.0 * t) * 0.18
    d4 = math.sin(2 * math.pi * 155.56 * t) * 0.12 # tritone tension
    L[i] += (d1 + d2 + d3 + d4) * lvl
    R[i] += (d1 + d2 * 0.9 + d3 + d4 * 1.1) * lvl

# ── 3. HORROR STINGERS & SUB-DROPS (Cinema-grade metallic screech + boom) ────
def add_horror_stinger(t_at, gain=0.90, pitch=1.0, sub_only=False):
    dur = 1.65
    cnt = int(SR * dur)
    mono = [0.0] * cnt
    p_sub = p1 = p2 = p3 = 0.0
    lp = 0.0
    for k in range(cnt):
        u = k / cnt
        # Punchy sub-bass drop (105Hz -> 28Hz)
        f_sub = (105 * (1 - u) ** 2 + 28) * (0.9 + 0.1 * pitch)
        p_sub += 2 * math.pi * f_sub / SR
        sub = math.sin(p_sub) * 0.85 * env_ad(u, 0.015, 1.45)

        screech = 0.0
        if not sub_only:
            # Bowed dissonant metallic horror strings (tritone + minor 2nd glide)
            f1 = (587 + 42 * u) * pitch
            f2 = (622 - 28 * u) * pitch
            f3 = (831 + 55 * u) * pitch
            p1 += 2 * math.pi * f1 / SR
            p2 += 2 * math.pi * f2 / SR
            p3 += 2 * math.pi * f3 / SR
            raw_s = math.tanh(math.sin(p1) * 2.4) * 0.24 + math.tanh(math.sin(p2) * 2.1) * 0.20 + math.sin(p3) * 0.16
            screech = raw_s * env_ad(u, 0.025, 1.9)

        # Impact air transient
        n = rand()
        lp += 0.32 * (n - lp)
        hit = lp * 0.45 * env_ad(u, 0.008, 4.5)
        mono[k] = sub + screech + hit
    sl, sr_a = make_reverb(mono, decay=0.52, wet=0.50)
    add_stereo(t_at, sl, sr_a, gain=gain)

# Instant infection snap (8.02s!)
add_horror_stinger(8.02, gain=0.88, pitch=1.0)
# Girl warns "Don't look!" (23.50s) subtle dread hit
add_horror_stinger(23.50, gain=0.52, pitch=0.85, sub_only=True)
# Red coat pressed against closed glass (27.78s!)
add_horror_stinger(27.78, gain=0.78, pitch=0.90)
# Behind-phone dual head snap (31.98s!)
add_horror_stinger(31.98, gain=0.92, pitch=1.12)
# Eyelid BLINK teleport slam (39.32s!)
add_horror_stinger(39.32, gain=0.95, pitch=0.95)
# Cliffhanger freeze-frame drop (56.58s!)
add_horror_stinger(56.58, gain=0.88, pitch=0.82)

# ── 4. METRO PA CHIME + SLIDING DOORS + WARNING DOOR-CLOSE BEEPS ─────────────
def add_metro_chime(t_at, notes=(880.0, 659.25), gain=0.45):
    tot = int(SR * 1.4)
    m = [0.0] * tot
    for idx, freq in enumerate(notes):
        off = int(idx * 0.28 * SR)
        ln = int(0.65 * SR)
        for k in range(ln):
            if off + k < tot:
                u = k / ln
                val = (math.sin(2 * math.pi * freq * k / SR) + 0.25 * math.sin(4 * math.pi * freq * k / SR))
                m[off + k] += val * 0.5 * env_ad(u, 0.015, 2.4)
    cl, cr = make_reverb(m, decay=0.38, wet=0.40)
    add_stereo(t_at, cl, cr, gain=gain)

def add_sliding_door(t_at, closing=False, gain=0.55):
    dur = 1.25
    cnt = int(SR * dur)
    m = [0.0] * cnt
    lp = 0.0
    for k in range(cnt):
        u = k / cnt
        n = rand()
        lp += (0.22 if not closing else 0.18) * (n - lp)
        # Pneumatic hiss + metallic track slide
        slide = (n * 0.35 + lp * 0.65) * math.sin(u * math.pi) * 0.42
        # Mechanical latch/slam clunk
        clunk = 0.0
        if (not closing and u < 0.09) or (closing and u > 0.88):
            cu = u / 0.09 if not closing else (u - 0.88) / 0.12
            clunk = math.sin(2 * math.pi * (95 - 40 * cu) * cu * 0.1) * 0.85 * env_ad(cu, 0.05, 2.5)
        m[k] = slide + clunk
    add_stereo(t_at, m, m, gain=gain, pan=0.25)

# PA chime right before ElevenLabs PA announcement at 12.7s!
add_metro_chime(12.20, notes=(784.0, 659.25, 523.25), gain=0.42)
# Arriving Central door chime + doors slide open (20.55s)
add_metro_chime(20.50, notes=(880.0, 659.25), gain=0.46)
add_sliding_door(20.95, closing=False, gain=0.58)

# Door-closing warning beeps (26.55, 26.85, 27.15) + pneumatic door slam!
for bt in (26.50, 26.80, 27.10):
    blen = int(SR * 0.16)
    bm = [math.sin(2 * math.pi * 1050 * k / SR) * 0.28 * env_ad(k / blen, 0.08, 0.9) for k in range(blen)]
    add_stereo(bt, bm, bm, gain=0.72, pan=0.20)
add_sliding_door(27.15, closing=True, gain=0.65)

# ── 5. REALISTIC SMARTPHONE BUZZ + EAS EMERGENCY ALERT DUAL-TONE ─────────────
eas_len = int(SR * 1.45)
eas = [0.0] * eas_len
for k in range(eas_len):
    t = k / SR
    # Double haptic phone buzz (0.0-0.25, 0.38-0.63)
    vib = 0.0
    if (0.0 <= t <= 0.24) or (0.36 <= t <= 0.60):
        vib = math.tanh(math.sin(2 * math.pi * 155 * t) * 3.0) * 0.25
    # Authentic US/Metro EAS dual-tone alert (853Hz + 960Hz) pulsing cleanly
    tone = 0.0
    if (0.12 <= t <= 0.48) or (0.62 <= t <= 1.05):
        tone = (math.sin(2 * math.pi * 853 * t) + math.sin(2 * math.pi * 960 * t)) * 0.16
    eas[k] = vib + tone
add_stereo(30.25, eas, eas, gain=0.78, pan=-0.15)

# ── 6. WHOOSHES FOR SHARP POV HEAD TURNS ─────────────────────────────────────
def add_whoosh(t_at, dur=0.32, gain=0.40, pan=0.0):
    cnt = int(SR * dur)
    m = [0.0] * cnt
    lp = 0.0
    for k in range(cnt):
        u = k / cnt
        alpha = 0.05 + 0.28 * math.sin(u * math.pi)
        lp += alpha * (rand() - lp)
        m[k] = lp * math.sin(u * math.pi)
    add_stereo(t_at, m, m, gain=gain, pan=pan)

add_whoosh(5.30, 0.30, 0.34, 0.2)
add_whoosh(23.48, 0.26, 0.44, -0.2)
add_whoosh(38.62, 0.32, 0.48, -0.3)
add_whoosh(51.42, 0.28, 0.50, 0.25)
add_whoosh(53.12, 0.26, 0.46, 0.3)

# ── 7. SPRINT FOOTSTEPS + GUARD KNOCKING ON CAB GLASS + GIRL RUNNING UP ──────
def add_footstep(t_at, gain=0.55, pitch=1.0, pan=0.0):
    cnt = int(SR * 0.14)
    m = [0.0] * cnt
    lp = 0.0
    for k in range(cnt):
        u = k / cnt
        thud = math.sin(2 * math.pi * (125 - 65 * u) * pitch * k / SR) * 0.65 * env_ad(u, 0.04, 2.8)
        lp += 0.26 * (rand() - lp)
        scuff = lp * 0.45 * env_ad(u, 0.05, 3.2)
        m[k] = thud + scuff
    add_stereo(t_at, m, m, gain=gain, pan=pan)

# MC sprinting down aisle (43.25 - 46.20s)
for idx in range(9):
    ft = 43.25 + idx * 0.32
    add_footstep(ft, gain=0.58, pitch=0.96 + (idx % 2) * 0.08, pan=-0.12 if idx % 2 == 0 else 0.12)

# Girl's lighter footsteps running up beside MC (47.00 - 47.45s)
for idx in range(3):
    add_footstep(46.95 + idx * 0.18, gain=0.40, pitch=1.35, pan=-0.35)

# Guard knocking urgently on the front cab glass door (43.50s & 51.25s!)
def add_glass_knocks(t_at, count=3, gain=0.65):
    for j in range(count):
        cnt = int(SR * 0.11)
        m = [0.0] * cnt
        for k in range(cnt):
            u = k / cnt
            # Hollow thick glass thump (320Hz + 780Hz)
            v = (math.sin(2 * math.pi * 310 * k / SR) * 0.6 + math.sin(2 * math.pi * 760 * k / SR) * 0.3) * env_ad(u, 0.03, 3.8)
            m[k] = v
        kl, kr = make_reverb(m, decay=0.25, wet=0.28)
        add_stereo(t_at + j * 0.16, kl, kr, gain=gain)

add_glass_knocks(43.55, 3, 0.58)
add_glass_knocks(51.28, 2, 0.65)

# ── 8. FLUORESCENT LIGHT FLICKER ELECTRICAL BUZZ + SNAP + SWARM LUNGE (52.32s)
fl_len = int(SR * 0.85)
fl = [0.0] * fl_len
lp = 0.0
for k in range(fl_len):
    u = k / fl_len
    t = k / SR
    # Sharp electrical relay click + ballast buzz + sub drop
    snap = rand() * 0.75 * env_ad(u, 0.01, 14.0)
    buzz = math.tanh(math.sin(2 * math.pi * 120 * t) * 2.5) * 0.25 * (1.0 if u < 0.30 else 0.0)
    sub = math.sin(2 * math.pi * (95 - 60 * u) * t) * 0.72 * env_ad(u, 0.02, 2.0)
    lp += 0.4 * (rand() - lp)
    scrape = lp * 0.30 * env_ad(u, 0.08, 2.2)
    fl[k] = snap + buzz + sub + scrape
fll, flr = make_reverb(fl, decay=0.45, wet=0.40)
add_stereo(52.32, fll, flr, gain=0.92)

# ── 9. RACING TENSION HEARTBEAT (34.4s -> 56.5s, accelerating from 75 to 135 BPM!)
def add_heartbeat(t_at, gain=0.42):
    for off, amp, f0 in [(0.0, 1.0, 62.0), (0.16, 0.68, 52.0)]:
        cnt = int(SR * 0.14)
        m = [math.sin(2 * math.pi * (f0 - 20 * (k / cnt)) * k / SR) * amp * env_ad(k / cnt, 0.08, 2.6) for k in range(cnt)]
        add_stereo(t_at + off, m, m, gain=gain)

hb_t = 34.4
while hb_t < 56.3:
    prog = (hb_t - 34.4) / (56.3 - 34.4)
    interval = lerp_py = 0.82 - 0.36 * prog
    gain_hb = 0.28 + 0.34 * prog
    add_heartbeat(hb_t, gain=gain_hb)
    hb_t += interval

# ── 10. SOFT LIMITER & NORMALIZE STEREO WAV ──────────────────────────────────
peak = 1e-6
for i in range(N):
    L[i] = math.tanh(L[i] * 1.15) * 0.92
    R[i] = math.tanh(R[i] * 1.15) * 0.92
    peak = max(peak, abs(L[i]), abs(R[i]))

out_wav = '/srv/agy-workspaces/default/ToonKit/out/dont-smile-back-sfx-pro.wav'
os.makedirs(os.path.dirname(out_wav), exist_ok=True)
with wave.open(out_wav, 'wb') as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    frames = bytearray(N * 4)
    for i in range(N):
        sl = int(max(-32767, min(32767, L[i] * 32767)))
        sr_v = int(max(-32767, min(32767, R[i] * 32767)))
        struct.pack_into('<hh', frames, i * 4, sl, sr_v)
    wf.writeframes(frames)

print(f'Rendered stereo pro SFX WAV: {out_wav} ({DUR:.2f}s, peak={peak:.3f})')
