#!/usr/bin/env python3
"""
Reusable multi-voice lip-sync extractor & voice.mp3 mixer for ToonKit 3D POV Horror episodes.

Usage:
  python3 render/extract-lipsync.py \
    --schedule episodes/<slug>/vo/schedule.json \
    --out-lipsync episodes/<slug>/lipsync.js \
    --out-voice episodes/<slug>/voice.mp3

Schedule JSON format:
{
  "fps": 24,
  "duration": 61.6,
  "clips": [
    {"id": "d01", "file": "d01.mp3", "speaker": "companion", "start": 0.15, "volume": 1.18},
    {"id": "d12", "file": "d12.mp3", "speaker": "stranger",  "start": 43.75, "volume": 1.35, "filter": "glass"}
  ]
}
Filters: "none" (default), "glass" (muffled behind door/window), "pa" (tinny overhead intercom + echo).
"""
import argparse
import json
import math
import os
import struct
import subprocess
from pathlib import Path

SR_ENV = 16000

def smooth(arr):
    out = []
    n = len(arr)
    for i in range(n):
        p = arr[i - 1] if i > 0 else 0.0
        c = arr[i]
        nx = arr[i + 1] if i + 1 < n else 0.0
        v = 0.25 * p + 0.55 * c + 0.20 * nx
        out.append(0 if v < 0.07 else round(min(1.0, v), 2))
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--schedule', required=True)
    ap.add_argument('--out-lipsync', required=True)
    ap.add_argument('--out-voice', required=True)
    args = ap.parse_args()

    sched_path = Path(args.schedule)
    vo_dir = sched_path.parent
    cfg = json.loads(sched_path.read_text())
    fps = int(cfg.get('fps', 24))
    dur = float(cfg['duration'])
    total_frames = int(round(dur * fps))
    clips = cfg['clips']

    speakers = sorted({c['speaker'] for c in clips})
    envs = {sp: [0.0] * total_frames for sp in speakers}
    samples_per_frame = SR_ENV // fps

    ff_inputs = ['-f', 'lavfi', '-t', f'{dur:.3f}', '-i', 'anullsrc=r=44100:cl=stereo']
    filter_parts = []
    mix_labels = ['[0:a]']

    for idx, c in enumerate(clips, start=1):
        mp3 = vo_dir / c['file']
        if not mp3.is_file():
            raise FileNotFoundError(f'Missing voice clip: {mp3}')
        raw = subprocess.check_output([
            'ffmpeg', '-v', 'error', '-i', str(mp3),
            '-ac', '1', '-ar', str(SR_ENV), '-f', 's16le', 'pipe:1'
        ])
        n = len(raw) // 2
        samples = struct.unpack(f'<{n}h', raw)
        rms_list = []
        for i in range(0, n, samples_per_frame):
            ch = samples[i:i + samples_per_frame]
            if not ch:
                continue
            rms_list.append(math.sqrt(sum(s * s for s in ch) / len(ch)) / 32768.0)
        nz = sorted([r for r in rms_list if r > 0.008])
        ref = max(nz[int(len(nz) * 0.85)] if nz else 0.08, 0.02)

        start_f = int(round(float(c['start']) * fps))
        target = envs[c['speaker']]
        for k, rms in enumerate(rms_list):
            fi = start_f + k
            if 0 <= fi < total_frames:
                v = min(1.0, max(0.0, (rms - 0.010) / (ref * 0.95)))
                target[fi] = max(target[fi], round(v, 2))

        ff_inputs += ['-i', str(mp3)]
        vol = float(c.get('volume', 1.18))
        delay_ms = int(round(float(c['start']) * 1000))
        flt = c.get('filter', 'none')
        chain = ['aresample=44100', 'aformat=channel_layouts=stereo']
        if flt == 'glass':
            chain += ['highpass=f=320', 'lowpass=f=2900']
        elif flt == 'pa':
            chain += ['highpass=f=450', 'lowpass=f=2400', 'aecho=0.8:0.65:48:0.24']
        chain += [f'volume={vol:.2f}', f'adelay={delay_ms}|{delay_ms}']
        lbl = f'[a{idx}]'
        filter_parts.append(f'[{idx}:a]' + ','.join(chain) + lbl)
        mix_labels.append(lbl)

    data = {'fps': fps, 'frames': total_frames}
    for sp in speakers:
        data[sp] = smooth(envs[sp])

    out_ls = Path(args.out_lipsync)
    out_ls.parent.mkdir(parents=True, exist_ok=True)
    out_ls.write_text(
        '// Auto-extracted 24fps audio RMS lip-sync envelopes from ElevenLabs dialogue clips.\n'
        'export const LIPSYNC = ' + json.dumps(data, separators=(',', ':')) + ';\n'
    )

    out_vo = Path(args.out_voice)
    out_vo.parent.mkdir(parents=True, exist_ok=True)
    fc = '; '.join(filter_parts) + f'; {"".join(mix_labels)}amix=inputs={len(mix_labels)}:duration=first:normalize=0,alimiter=limit=0.95[out]'
    subprocess.check_call([
        'ffmpeg', '-y', '-v', 'error',
        *ff_inputs,
        '-filter_complex', fc,
        '-map', '[out]', '-c:a', 'libmp3lame', '-b:a', '192k', str(out_vo)
    ])
    print(f'Lip-sync written: {out_ls} | Master VO mixed: {out_vo}')

if __name__ == '__main__':
    main()
