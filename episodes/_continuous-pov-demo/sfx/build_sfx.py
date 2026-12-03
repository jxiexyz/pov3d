#!/usr/bin/env python3
"""Procedural stereo SFX for `_continuous-pov-demo` using `render/sfx_studio_lib.py`."""
import argparse
import os
import sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'render'))

from sfx_studio_lib import (
    SR_DEFAULT,
    make_stereo_buffer,
    apply_underwater_lowpass,
    add_heartbeat,
    add_bubbles,
    add_hatch_clang,
    add_water_spray,
    add_surf_breach_splash,
    add_tsunami_roar,
    add_helicopter_rotor,
    add_tension_riser,
    write_stereo_wav,
)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    args = ap.parse_args()

    sr = SR_DEFAULT
    left, right = make_stereo_buffer(16.7, sr)

    # Beat 1 (0.0-3.5s): Beach tsunami roar + hatch slam
    add_tsunami_roar(left, right, sr, 0.0, 3.8, gain=0.38)
    add_hatch_clang(left, right, sr, 3.45, gain=0.68)

    # Beat 2 (3.5-7.5s): Pressurized water leaks + rising panic heartbeat
    add_water_spray(left, right, sr, 3.6, 7.5, gain=0.26, pan=-0.2)
    add_water_spray(left, right, sr, 4.2, 7.5, gain=0.22, pan=0.3, seed=57)
    add_heartbeat(left, right, sr, 5.5, 11.4, bpm=118.0, gain=0.42)

    # Beat 3 (7.5-11.5s): Hatch blast + underwater bubbles + muffled low-pass
    add_hatch_clang(left, right, sr, 7.50, gain=0.58)
    add_bubbles(left, right, sr, 7.5, 11.5, rate_hz=9.0, gain=0.26)
    apply_underwater_lowpass(left, right, sr, 6.8, 11.55, cutoff_hz=320.0)

    # Beat 4-5 (11.5-16.7s): Surface breach splash + 2nd tsunami roar + chopper + riser
    add_surf_breach_splash(left, right, sr, 11.50, gain=0.60)
    add_tsunami_roar(left, right, sr, 12.2, 16.7, gain=0.32, seed=89)
    add_helicopter_rotor(left, right, sr, 13.0, 16.7, pan=0.25, gain=0.30)
    add_tension_riser(left, right, sr, 14.5, 16.6, gain=0.36)

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    write_stereo_wav(args.out, left, right, sr)


if __name__ == '__main__':
    main()
