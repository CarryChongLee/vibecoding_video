# -*- coding: utf-8 -*-
"""预览 K 场景（评论区关键词）三个时刻的静帧。"""
import json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
frames = [170, 210, 255]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-web-security"])
    pg = b.new_page(viewport={"width":1080,"height":1920}, device_scale_factor=1)
    pg.goto((HERE / "film.html").as_uri())
    pg.evaluate("(sb)=>window.initFilm(sb)", sb)
    for f in frames:
        pg.evaluate("(fr)=>window.renderFrame(fr)", f)
        pg.locator("#c").screenshot(path=str(HERE / f"K_f{f}.png"))
    b.close()
ims=[Image.open(HERE/f"K_f{f}.png").convert("RGB").resize((360,640)) for f in frames]
sheet=Image.new("RGB",(1080,640),(255,255,255))
for i,im in enumerate(ims): sheet.paste(im,(i*360,0))
sheet.save(HERE/"K_动效预览.png")
print("saved")
