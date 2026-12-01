#!/usr/bin/env python3
"""
POV3D Google Colab NVIDIA Tesla T4 Hardware WebGL Render Runner (100% Pure v3 Anti-Burik HD)

Unlocks real hardware NVIDIA EGL/ANGLE WebGL inside Google Colab Chromium
(`ANGLE (NVIDIA Corporation, Tesla T4/PCIe/SSE2, OpenGL ES 3.2)` — ~15x faster than CPU SwiftShader
with ZERO `fastCpu` quality compromises: full 4x MSAA, 2.05x supersample, 2.50x inkSupersample, CRF 15).

Usage inside Colab (best run detached via `start_new_session=True` + 4-minute kernel heartbeat):
  python3 render/colab-t4-render.py --episode autobahn-300-liability-trap --mode stills --frames 1642 --size 720x1280
  python3 render/colab-t4-render.py --episode autobahn-300-liability-trap --mode full --frames 1642 --size 1080x1920 --workers 3
"""
import argparse, glob, json, os, shutil, subprocess, sys, time

T0 = time.time()
def log(*a):
    print(f"[{time.time()-T0:6.1f}s]", *a, flush=True)

def run(cmd, cwd=None, env=None):
    log("$", cmd)
    e = dict(os.environ)
    if env:
        e.update(env)
    r = subprocess.run(cmd, shell=True, cwd=cwd, env=e)
    if r.returncode != 0:
        raise RuntimeError(f"Command failed ({r.returncode}): {cmd}")

def register_nvidia_egl():
    """Register Colab's NVIDIA 580+ EGL & Vulkan ICDs so headless Chromium uses real Tesla T4 WebGL."""
    os.makedirs("/usr/share/glvnd/egl_vendor.d", exist_ok=True)
    with open("/usr/share/glvnd/egl_vendor.d/10_nvidia.json", "w") as f:
        json.dump({
            "file_format_version": "1.0.0",
            "ICD": {"library_path": "/usr/lib64-nvidia/libEGL_nvidia.so.0"},
        }, f)
    os.makedirs("/usr/share/vulkan/icd.d", exist_ok=True)
    with open("/usr/share/vulkan/icd.d/nvidia_icd.json", "w") as f:
        json.dump({
            "file_format_version": "1.0.0",
            "ICD": {"library_path": "/usr/lib64-nvidia/libGLX_nvidia.so.0", "api_version": "1.3.289"},
        }, f)
    with open("/etc/ld.so.conf.d/00-nvidia-colab.conf", "w") as f:
        f.write("/usr/lib64-nvidia\n")
    run("ldconfig")

def find_chromium():
    cands = sorted(
        glob.glob("/root/.cache/ms-playwright/chromium-*/chrome-linux*/chrome")
        + glob.glob("/root/.cache/ms-playwright/**/chrome", recursive=True)
    )
    if not cands:
        raise RuntimeError("Playwright Chromium not found. Run: npx playwright install chromium && npx playwright install-deps chromium")
    return cands[0]

def verify_webgl(work_dir, env):
    p = subprocess.run(
        ["node", "-e", """
          import('playwright-core').then(async ({chromium}) => {
            const b = await chromium.launch({
              executablePath: process.env.CHROME_PATH,
              headless: true,
              args: ["--no-sandbox","--disable-gpu-sandbox","--disable-dev-shm-usage","--use-gl=angle","--use-angle=gl-egl","--enable-webgl","--ignore-gpu-blocklist"]
            });
            const page = await b.newPage();
            const info = await page.evaluate(() => {
              const gl = document.createElement('canvas').getContext('webgl2');
              const ext = gl?.getExtension('WEBGL_debug_renderer_info');
              return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'no-gl';
            });
            console.log('VERIFIED_WEBGL_RENDERER:', info);
            await b.close();
          });
        """],
        cwd=work_dir, env=env, capture_output=True, text=True
    )
    out = p.stdout.strip()
    log(out or p.stderr.strip())
    if "NVIDIA" not in out and "Tesla" not in out and "T4" not in out:
        log("WARNING: NVIDIA hardware WebGL not detected; check 10_nvidia.json & GPU runtime!")

def main():
    ap = argparse.ArgumentParser(description="POV3D Colab Tesla T4 Hardware WebGL Renderer")
    ap.add_argument("--episode", required=True)
    ap.add_argument("--mode", default="full", choices=["audit", "stills", "full"])
    ap.add_argument("--frames", type=int, required=True)
    ap.add_argument("--fps", type=int, default=24)
    ap.add_argument("--size", default="1080x1920")
    ap.add_argument("--workdir", default=os.getcwd())
    ap.add_argument("--done-file", default="/content/render.done")
    args = ap.parse_args()

    try:
        run("nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader")
        register_nvidia_egl()
        chrome_bin = find_chromium()
        log("CHROME_BIN:", chrome_bin)

        env = dict(os.environ)
        env["POV3D_GPU"] = "1"
        env["CHROME_PATH"] = chrome_bin
        env["LD_LIBRARY_PATH"] = "/usr/lib64-nvidia:" + env.get("LD_LIBRARY_PATH", "")
        env["__EGL_VENDOR_LIBRARY_FILENAMES"] = "/usr/share/glvnd/egl_vendor.d/10_nvidia.json"
        env["VK_ICD_FILENAMES"] = "/usr/share/vulkan/icd.d/nvidia_icd.json"

        verify_webgl(args.workdir, env)

        p = subprocess.Popen(
            f"bash make.sh {args.episode} {args.mode} {args.frames} {args.fps} {args.size}",
            shell=True, cwd=args.workdir, env=env,
            stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, bufsize=1
        )
        for line in p.stdout:
            print(f"[{time.time()-T0:6.1f}s] {line}", end="", flush=True)
        rc = p.wait()
        if rc != 0:
            raise RuntimeError(f"make.sh failed ({rc})")

        if args.mode == "full":
            out_mp4 = os.path.join(args.workdir, "out", f"{args.episode}.mp4")
            run(f"ffprobe -v error -show_entries stream=codec_type,codec_name,profile,pix_fmt,width,height,r_frame_rate,nb_frames,duration,bit_rate -of default=nw=1 {out_mp4}")
            run(f"ffmpeg -v info -i {out_mp4} -af volumedetect -f null - 2>&1 | grep -E 'mean_volume|max_volume' || true")

        if args.done_file:
            with open(args.done_file, "w") as f:
                f.write("OK\n")
        log("=== COLAB T4 RENDER DONE ===")
    except Exception as e:
        if args.done_file:
            with open(args.done_file, "w") as f:
                f.write(f"FAIL: {e}\n")
        raise

if __name__ == "__main__":
    main()
