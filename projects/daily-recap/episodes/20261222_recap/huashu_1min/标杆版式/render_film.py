# -*- coding: utf-8 -*-
"""逐帧渲染 film.html（2× 超采样），单次编码直接出带字幕+音频成片。
修复字体糊：2160×3840 渲染 → lanczos 缩到 1080×1920 → 同一次 ffmpeg 烧字幕+混音，
避免二次有损压缩与低码率。帧号驱动、确定性。
"""
import json, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FFMPEG = r"C:\Users\HUAWEI\AppData\Local\Temp\ffbin\ffmpeg.exe"
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
fps = sb["fps"]
nframes = sb["shots"][-1]["toFrame"]
out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "output" / "成片_30s.mp4"
S = 2  # 超采样倍数，与 film.html 一致

cmd = [FFMPEG, "-y", "-loglevel", "error",
       "-f", "image2pipe", "-vcodec", "png", "-r", str(fps), "-i", "-",
       "-i", str(ROOT / "audio.wav"),
       "-filter_complex",
       f"[0:v]scale={sb['width']}:{sb['height']}:flags=lanczos,ass=v2_subs.ass[v]",
       "-map", "[v]", "-map", "1:a:0",
       "-c:v", "libx264", "-preset", "slow", "-crf", "16", "-pix_fmt", "yuv420p",
       "-c:a", "aac", "-b:a", "192k", "-t", f"{nframes/fps:.3f}", "-shortest",
       str(out)]
proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, cwd=str(ROOT))

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--disable-web-security"])
    page = browser.new_page(viewport={"width": sb["width"]*S, "height": sb["height"]*S}, device_scale_factor=1)
    page.goto((HERE / "film.html").as_uri())
    page.evaluate("(sb) => window.initFilm(sb)", sb)
    canvas = page.locator("#c")
    for f in range(nframes):
        page.evaluate("(fr) => window.renderFrame(fr)", f)
        proc.stdin.write(canvas.screenshot(type="png"))
        if f % 300 == 0:
            print(f"frame {f}/{nframes}", flush=True)
    browser.close()
proc.stdin.close()
rc = proc.wait()
print("ffmpeg rc", rc, "out", out, out.stat().st_size if out.exists() else 0)
