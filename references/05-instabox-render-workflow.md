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

## 4. Mandatory Pass 1 — Full-Timeline Spatial Physics Audit + Stills QA + Determinism Gate (Instabox)

Every `stills` and `full` render (on Instabox AND Colab T4) **automatically executes the POV3D Full-Timeline 3D Spatial Collision & Physics Harness** (`src/core/spatial-audit.js`) across **ALL frames at 24fps (~0.7s)** BEFORE capturing a single image. You can also run it standalone in <2 seconds:

```bash
# Fast standalone full-timeline collision/ghosting/teleport check (~1s for 1,642 frames)
bash make.sh <slug> audit <frames> 24
```

The harness **hard-fails (`exit 1`)** and writes `stills/spatial-audit.json` if ANY frame has:
- `SOLID_COLLISION` or `SWEPT_TUNNELING_COLLISION` (solid props/vehicles overlapping or tunneling between frames)
- `CAMERA_PENETRATION` (POV camera entering an external solid vehicle/wall/prop)
- `LANE_GHOST_PASS` (a vehicle ahead crossing through the player car's lane without lateral clearance!)
- `ACTOR_OVERLAP` or `ACTOR_SOLID_CLIP` (actors clipping each other or solid obstacles)
- `MID_BEAT_TELEPORT` or `CROSS_BEAT_TELEPORT` (visible close-range pop-in / teleportation jumps)

**NEVER** bypass this gate (`POV3D_SKIP_AUDIT=1` is forbidden for production). Fix the root trajectory/collider bug until it prints **`SPATIAL AUDIT OK (... 0 collisions / 0 ghost-passes / 0 teleports)`**!

Always pass `--timeout 300` (default exec timeout is 60s, which is too short for Chromium SwiftShader):

```bash
instabox exec --timeout 300 rea-video -- bash -c \
  'cd /data/home/pov3d && bash make.sh <slug> stills <frames> 24 720x1280'

# Pull contact sheet locally for visual inspection
instabox pull rea-video /data/home/pov3d/stills/contact-sheet.png ./stills/contact-sheet.png
```

Verify ALL THREE before proceeding to full MP4:
1. Output prints **`SPATIAL AUDIT OK (... 0 collisions / 0 ghost-passes / 0 teleports)`**.
2. Output prints **`DETERMINISM OK (bit-identical A/B + mid-after-last)`**.
3. Visually inspect `stills/contact-sheet.png` + `stills/motion-check.png`: framing, fisheye depth, background detail, zero hand clipping, readable captions.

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

---

## 6. Fast GPU Option — Google Colab NVIDIA Tesla T4 (`1080x1920` Pure v3 Anti-Burik HD!)

For **FULL `1080x1920`** v3 Anti-Burik HD renders (`supersample: 2.05`, `inkSupersample: 2.50`, `4x MSAA`, `CRF 15`), CPU SwiftShader takes hours, whereas **Google Colab NVIDIA Tesla T4** renders **~72–78 frames/min (~15× faster -> ~20 min for 1,642 frames)** with **ZERO quality compromise** using `render/colab-t4-render.py` + `POV3D_GPU=1`!

### Why `render/colab-t4-render.py` Works (Colab Hardware WebGL Breakthrough)
Default headless Chromium on Colab falls back to Mesa `llvmpipe`/SwiftShader unless NVIDIA's EGL ICD is explicitly registered:
- Writes `/usr/share/glvnd/egl_vendor.d/10_nvidia.json` → `/usr/lib64-nvidia/libEGL_nvidia.so.0` + `ldconfig`
- Exports `POV3D_GPU=1` (activates `--disable-gpu-sandbox --use-gl=angle --use-angle=gl-egl --enable-webgl --ignore-gpu-blocklist` in `render/capture.mjs`) + `LD_LIBRARY_PATH=/usr/lib64-nvidia` + `__EGL_VENDOR_LIBRARY_FILENAMES=/usr/share/glvnd/egl_vendor.d/10_nvidia.json`
- Verifies `VERIFIED_WEBGL_RENDERER: ANGLE (NVIDIA Corporation, Tesla T4/PCIe/SSE2, OpenGL ES 3.2)` before capturing frames!

### Anti-Timeout + Anti-Idle-Reap Launch Pattern (via `google-colab-cli`)
- **NEVER** hold a single blocking `colab exec` open for 30+ minutes (can hit CLI/bridge `1800000ms` timeout).
- **NEVER** leave a detached Colab render unpinged for >10 minutes (Colab Free's idle-reaper terminates idle kernels).
- **GOLD PATTERN:** Spawn `render/colab-t4-render.py` detached (`start_new_session=True`, logging to `/content/render.log` & writing `/content/render.done`), then ping `colab exec -s pov3d` every **4 minutes** (a 2-second tail check) to keep the kernel alive until `/content/render.done` reads `OK`!
- **ALWAYS** run `colab stop -s pov3d` immediately after pulling/delivering the final MP4 to preserve GPU quota.
- **NEVER** run `killall node` inside Colab (kills Colab's own Node proxy); kill only `pkill -9 -f capture.mjs`.
