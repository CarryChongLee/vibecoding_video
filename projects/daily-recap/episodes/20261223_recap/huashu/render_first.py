# -*- coding: utf-8 -*-
"""生成调整后的首图（开场帧）+ 一加 Ace 3 Pro 全屏裁剪模拟图。不渲染视频。"""
import json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE / "output"
OUT.mkdir(exist_ok=True)
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
FRAME = 66  # 开场镜 lt=2.2s：标题/贴纸/花字/互动气泡都已入场

with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-web-security"])
    pg = b.new_page(viewport={"width": 2160, "height": 3840}, device_scale_factor=1)
    pg.goto((HERE / "film.html").as_uri())
    pg.evaluate("(sb) => window.initFilm(sb)", sb)
    pg.evaluate("(fr) => window.renderFrame(fr)", FRAME)
    raw = OUT / "_first_2x.png"
    pg.locator("#c").screenshot(path=str(raw))
    b.close()

im = Image.open(raw).convert("RGB").resize((1080, 1920), Image.LANCZOS)
first = OUT / "首图_调整后_1080x1920.png"
im.save(first)

# 一加 Ace 3 Pro: 1264×2780, 9:16 铺满屏高 → 宽 1564 → 左右各裁 150px（逻辑 104）
scaled = im.resize((1564, 2780), Image.LANCZOS)
left = (1564 - 1264) // 2
phone = scaled.crop((left, 0, left + 1264, 2780))
phone.save(OUT / "首图_一加Ace3Pro全屏预览_1264x2780.png")
raw.unlink()
print("saved:", first.name, phone.name)
