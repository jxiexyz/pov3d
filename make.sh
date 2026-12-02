#!/usr/bin/env bash
# POV3D — Ligne Claire + Convex Fisheye Render CLI
# Usage:
#   bash make.sh <episode-slug> story-audit
#   bash make.sh <episode-slug> audit  [frames] [fps]
#   bash make.sh <episode-slug> stills [frames] [fps] [WxH]
#   bash make.sh <episode-slug> full   [frames] [fps] [WxH]
set -euo pipefail
cd "$(dirname "$0")"

EPISODE="${1:?Usage: bash make.sh <episode-slug> [story-audit|audit|stills|full] [frames] [fps] [WxH]}"
MODE="${2:-stills}"

if [ "$MODE" = "story-audit" ]; then
  node render/validate-story.mjs --episode "$EPISODE"
  exit $?
fi
FRAMES="${3:-}"
FPS="${4:-24}"
SIZE="${5:-720x1280}"

W="${SIZE%x*}"
H="${SIZE#*x}"
PORT="${PORT:-5176}"
STARTED_VITE_PID=""
cleanup() {
  if [[ -n "$STARTED_VITE_PID" ]]; then
    kill "$STARTED_VITE_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT

if curl -sf -o /dev/null "http://127.0.0.1:$PORT/render/"; then
  if ! curl -sf "http://127.0.0.1:$PORT/render/episode-frame.js" | grep -q '__meta'; then
    echo "Port $PORT is occupied by another server. Set PORT=<free port> and retry." >&2
    exit 1
  fi
else
  npx vite --host 127.0.0.1 --port "$PORT" --strictPort < /dev/null > vite.log 2>&1 &
  STARTED_VITE_PID=$!
  for _ in $(seq 1 40); do
    curl -sf -o /dev/null "http://127.0.0.1:$PORT/render/" && break
    sleep 0.4
  done
fi

[ "$MODE" = "full" ] && rm -rf frames
[ "$MODE" = "stills" ] && rm -rf stills

FRAME_ARGS=()
if [ -n "$FRAMES" ]; then
  FRAME_ARGS=(--frames "$FRAMES")
fi

node render/capture.mjs "$MODE" \
  --episode "$EPISODE" \
  "${FRAME_ARGS[@]}" \
  --fps "$FPS" \
  --w "$W" \
  --h "$H" \
  --url "http://127.0.0.1:$PORT"

if [ "$MODE" = "stills" ]; then
  cmp -s stills/determinism/fmida.png stills/determinism/fmidb.png &&
  cmp -s stills/determinism/fmida.png stills/determinism/fmidafterlast.png &&
  echo "DETERMINISM OK (bit-identical A/B + mid-after-last)" ||
  { echo "DETERMINISM CHECK FAILED!" >&2; exit 1; }
fi

if [ "$MODE" = "full" ]; then
  mkdir -p out
  SFX_WAV="out/${EPISODE}-sfx.wav"
  OUT_MP4="out/${EPISODE}.mp4"
  VOICE_FILE="episodes/${EPISODE}/voice.mp3"
  FRAME_PATTERN="frames/f%04d.png"
  [ -f frames/f0000.jpg ] && FRAME_PATTERN="frames/f%04d.jpg"

  if [ -f "episodes/${EPISODE}/sfx/build_sfx.py" ]; then
    python3 "episodes/${EPISODE}/sfx/build_sfx.py" --out "$SFX_WAV"
  else
    node render/render-sfx.mjs --episode "$EPISODE" --out "$SFX_WAV"
  fi

  if [ -f "$VOICE_FILE" ]; then
    echo "Muxing VO ($VOICE_FILE) + SFX ($SFX_WAV)..."
    ffmpeg -y -v error \
      -framerate "$FPS" -i "$FRAME_PATTERN" \
      -i "$VOICE_FILE" \
      -i "$SFX_WAV" \
      -filter_complex "[1:a]aresample=44100,volume=1.08[vo];[2:a]aresample=44100,volume=0.88[sfx];[vo][sfx]amix=inputs=2:duration=first:normalize=0:dropout_transition=2,alimiter=limit=0.95[aout]" \
      -map 0:v:0 -map "[aout]" \
      -c:v libx264 -profile:v high -preset slow -crf 15 -pix_fmt yuv420p \
      -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
      -c:a aac -b:a 192k -shortest \
      -movflags +faststart "$OUT_MP4"
  else
    ffmpeg -y -v error \
      -framerate "$FPS" -i "$FRAME_PATTERN" \
      -i "$SFX_WAV" \
      -c:v libx264 -profile:v high -preset slow -crf 15 -pix_fmt yuv420p \
      -color_range tv -colorspace bt709 -color_primaries bt709 -color_trc bt709 \
      -c:a aac -b:a 160k -shortest \
      -movflags +faststart "$OUT_MP4"
  fi

  ffprobe -v error -show_entries stream=codec_type,width,height,r_frame_rate,nb_read_frames,duration \
    -count_frames -of default=nw=1 "$OUT_MP4"
fi
