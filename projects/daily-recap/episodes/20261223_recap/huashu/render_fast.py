# -*- coding: utf-8 -*-
"""快渲染器：多进程并行 + canvas.toDataURL(JPEG) 取帧（比 PNG 截图快 5-10 倍）。
每帧 2160x3840 渲染 → JPEG 落盘 → 全部完成后单次 ffmpeg（lanczos 缩到 1080x1920 + 烧 ASS 字幕 + 混音）。
用法：python render_fast.py [--probe N]
"""
import base64, json, subprocess, sys, time, shutil
from pathlib import Path
from multiprocessing import Pool

HERE = Path(__file__).resolve().parent
FFMPEG = r"C:\Users\HUAWEI\AppData\Local\Temp\ffbin\ffmpeg.exe"
FRAMES = HERE / "frames"
S = 2
QUALITY = 0.92

def _worker(args):
    start, end = args
    from playwright.sync_api import sync_playwright
    sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--disable-web-security"])
        pg = b.new_page(viewport={"width": sb["width"]*S, "height": sb["height"]*S}, device_scale_factor=1)
        pg.goto((HERE / "film.html").as_uri())
        pg.evaluate("(sb) => window.initFilm(sb)", sb)
        for f in range(start, end):
            pg.evaluate("(fr) => window.renderFrame(fr)", f)
            data = pg.evaluate("() => document.getElementById('c').toDataURL('image/jpeg', %s)" % QUALITY)
            raw = base64.b64decode(data.split(",", 1)[1])
            (FRAMES / f"f{f:05d}.jpg").write_bytes(raw)
        b.close()
    return end - start

def main():
    sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
    nframes = sb["shots"][-1]["toFrame"]
    if len(sys.argv) > 2 and sys.argv[1] == "--probe":
        n = int(sys.argv[2])
        FRAMES.mkdir(exist_ok=True)
        t0 = time.time()
        _worker((0, n))
        dt = time.time() - t0
        print(f"probe {n} frames in {dt:.1f}s => {dt/n*1000:.0f} ms/frame; est 1 worker {nframes*dt/n/60:.1f} min")
        return
    FRAMES.mkdir(exist_ok=True)
    # 不删旧帧：帧数相同会原地覆盖（沙箱对 unlink 有拦截，且 3111 个文件逐个删也慢）
    NW = 6
    step = (nframes + NW - 1) // NW
    ranges = [(i*step, min(nframes, (i+1)*step)) for i in range(NW)]
    t0 = time.time()
    with Pool(NW) as pool:
        done = 0
        for got in pool.imap_unordered(_worker, ranges):
            done += got
            print(f"progress {done}/{nframes}  ({time.time()-t0:.0f}s)", flush=True)
    print(f"render done in {time.time()-t0:.0f}s, frames={len(list(FRAMES.glob('f*.jpg')))}")

    out = HERE / "output" / "成片_1223.mp4"
    out.parent.mkdir(exist_ok=True)
    cmd = [FFMPEG, "-y", "-loglevel", "error",
           "-framerate", "30", "-i", str(FRAMES / "f%05d.jpg"),
           "-i", str(HERE / "audio.wav"),
           "-filter_complex", f"[0:v]scale={sb['width']}:{sb['height']}:flags=lanczos:in_range=full:out_range=tv,ass=subs.ass,format=yuv420p[v]",
           "-map", "[v]", "-map", "1:a:0",
           "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-color_range", "tv",
           "-c:a", "aac", "-b:a", "192k", "-t", f"{nframes/30:.3f}", "-shortest", str(out)]
    t1 = time.time()
    r = subprocess.run(cmd, cwd=str(HERE))
    print(f"encode rc={r.returncode} in {time.time()-t1:.0f}s -> {out} ({out.stat().st_size if out.exists() else 0} B)")

if __name__ == "__main__":
    main()
