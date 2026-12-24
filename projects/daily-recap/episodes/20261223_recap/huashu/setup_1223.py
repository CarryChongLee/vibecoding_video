# -*- coding: utf-8 -*-
"""1223 期 huashu 工程初始化：归位素材、裁星舰竖图、复制渲染器基础。"""
import shutil
from pathlib import Path
from PIL import Image

HERE = Path(__file__).resolve().parent
EP = HERE.parent                      # 20261223_recap
OLD = EP.parent / "20261222_recap" / "huashu_1min" / "标杆版式"  # 复用 1222 已验证渲染器
DL = Path(r"C:\Users\HUAWEI\Downloads")
TMP = Path(r"C:\Users\HUAWEI\AppData\Local\Temp")
ASSETS = HERE / "assets"
ASSETS.mkdir(parents=True, exist_ok=True)

# 1) 音频/字幕/时间轴
shutil.copy2(DL / "1223收盘复盘口播.wav", HERE / "audio.wav")
shutil.copy2(DL / "1223收盘复盘口播.srt" / "1223收盘复盘口播.srt", HERE / "subs.srt")
shutil.copy2(DL / "1223收盘复盘口播_时间轴.csv", HERE / "timeline.csv")

# 2) 7 张截图归位（语义命名）
imgs = {
    "s01_yuhao.png":       TMP / "image.e0afc34d0e.png",
    "s02_arena.png":       TMP / "image_1.f8550dc215.png",
    "s03_bull_bear.jpg":   TMP / "cf392b3c428acb1a52dd452e230f2cd7.7cd0837214.jpg",
    "s04_cyb.jpg":         TMP / "be12b33d5df9485fe725b22a033ee236.478e4569a6.jpg",
    "s05_kc50.jpg":        TMP / "b96ef31b3b3de447ffb5da871bcf6b12.5ac4c049c8.jpg",
    "s06_industry.jpg":    TMP / "25348bc5dcffa4525b1cc3ee036e968f.de2764dd9f.jpg",
    "s07_sector_flow.jpg": TMP / "698ecb8e5fbe47b1c271a90e92daa54e.fe2852b9bb.jpg",
}
for name, src in imgs.items():
    shutil.copy2(src, ASSETS / name)
    print("asset", name, Image.open(ASSETS / name).size)

# 3) 星舰视频抽帧 + 裁竖图（塔+火箭区域，1920x1080 → 竖 620x1080）
import subprocess
FF = r"C:\Users\HUAWEI\AppData\Local\Temp\ffbin\ffmpeg.exe"
vid = DL / "spacex - Search X.mp4"
probe = HERE / "probe"
probe.mkdir(exist_ok=True)
for t in (2, 4, 8, 12, 16):
    raw = probe / f"spx_{t}.png"
    subprocess.run([FF, "-y", "-loglevel", "error", "-ss", str(t), "-i", str(vid), "-frames:v", "1", str(raw)], check=True)
    im = Image.open(raw).convert("RGB")
    # 竖裁：中心偏右 640 宽（塔与火箭在 x≈900-1200 区域）→ 取 x 700..1340
    crop = im.crop((700, 0, 1340, 1080))
    crop.save(ASSETS / f"star_{t}.jpg", quality=92)
print("star frames:", sorted(p.name for p in ASSETS.glob("star_*")))

# 4) 复制 1222 验证过的渲染器/脚本作基础
for f in ("film.html", "render_film.py", "audit_sync.py"):
    shutil.copy2(OLD / f, HERE / f)
print("copied renderer base from", OLD)
