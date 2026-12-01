# 05 — Instabox Cloud Render & QA Workflow

> **HARD RULE:** NEVER run `bash make.sh ...` locally on the user's machine. Always sync to **Instabox (`rea-video:/data/home/pov3d`)**, render in the cloud, and pull finished stills/MP4s back locally.

## 1. Local Syntax Pre-Check (Fast, Zero Render)

Before pushing to Instabox, always verify JS syntax locally:
```bash
node --check episodes/<slug>/episode.js
```

## 2. Ensure Instabox Sandbox `rea-video` is Running

```bash
# Requires INSTABOX_API_KEY in env (or prior `instabox login`)
instabox start rea-video
```
*(Free plan allows 1 active sandbox; `rea-video` already has Node v22, Chromium, FFmpeg, and `/data/home/pov3d` with `node_modules` installed.)*

## 3. Sync Modified Files to Instabox

> **Quirk:** When pushing a folder into an *existing* remote directory, `instabox push` places the folder inside it (`src/src`). Push individual files or flatten right after push:

```bash
# Push episode folder (new or updated)
instabox push rea-video -p --all ./episodes/<slug> /data/home/pov3d/episodes/<slug>

# If src/ was also modified, push & flatten safely:
instabox push rea-video -p --all ./src /data/home/pov3d/src
instabox exec rea-video -- bash -c '
  cd /data/home/pov3d
  [ -d src/src ] && cp -a src/src/. src/ && rm -rf src/src
  [ -d episodes/<slug>/<slug> ] && cp -a episodes/<slug>/<slug>/. episodes/<slug>/ && rm -rf episodes/<slug>/<slug>
'
```

## 4. Mandatory Pass 1 — Stills QA + Determinism Gate (Instabox)

Always pass `--timeout 300` (default exec timeout is 60s, which is too short for Chromium SwiftShader):

```bash
instabox exec --timeout 300 rea-video -- bash -c \
  'cd /data/home/pov3d && bash make.sh <slug> stills <frames> 24 720x1280'

# Pull contact sheet locally for visual inspection
instabox pull rea-video /data/home/pov3d/stills/contact-sheet.png ./stills/contact-sheet.png
```

Verify BOTH before proceeding to full MP4:
1. Output prints **`DETERMINISM OK (bit-identical A/B + mid-after-last)`**.
2. Visually inspect `stills/contact-sheet.png`: framing, fisheye depth, background detail, zero hand clipping, readable captions.

## 5. Pass 2 — Detached Full MP4 Render (`nohup`, Stream-Safe!)

> **ANTI-BURIK HARD RULE:** **NEVER** disable MSAA (`samples`), **NEVER** lower `supersample` / `inkSupersample` below defaults, and **NEVER** patch a `fastCpu` shortcut! Disabling supersampling under convex fisheye causes severe center blur ("burik") and jagged staircase black ink outlines.
> Use **`720x1280`** as the minimum standard render resolution (or **`1080x1920`** for final publish).
>
> **STREAM SAFETY:** Do NOT keep a long `instabox exec` stream open for multi-minute MP4 renders (HTTP/2 streams can reset mid-render and kill foreground jobs). Always launch **detached with `nohup`**!

```bash
# Launch detached HD render (720x1280 standard, 1080x1920 publish)
instabox exec rea-video -- bash -c '
  cd /data/home/pov3d
  rm -f /tmp/pov3d_render.log /tmp/pov3d_render.done
  nohup bash -c "bash make.sh <slug> full <frames> 24 720x1280 && echo OK > /tmp/pov3d_render.done || echo FAIL > /tmp/pov3d_render.done" </dev/null >/tmp/pov3d_render.log 2>&1 &
'
```

### Check Progress (via `schedule` timer, never tight loop):
```bash
instabox exec rea-video -- bash -c '
  cd /data/home/pov3d
  echo "STATUS: $(cat /tmp/pov3d_render.done 2>/dev/null || echo RUNNING)"
  echo "FRAMES: $(ls -1 frames 2>/dev/null | wc -l)/<frames>"
  tail -n 6 /tmp/pov3d_render.log 2>/dev/null
'
```

### Pull Finished MP4 Locally:
```bash
instabox pull rea-video /data/home/pov3d/out/<slug>.mp4 ./out/<slug>.mp4
```
