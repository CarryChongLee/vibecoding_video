# -*- coding: utf-8 -*-
"""预览 MG 场景静帧（2× 超采样缩回，验证清晰度与动效）。"""
import json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
S = 2
frames = [80, 220, 360, 720]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-web-security"])
    pg = b.new_page(viewport={"width":1080*S,"height":1920*S}, device_scale_factor=1)
    pg.goto((HERE / "film.html").as_uri())
    pg.evaluate("(sb)=>window.initFilm(sb)", sb)
    for f in frames:
        pg.evaluate("(fr)=>window.renderFrame(fr)", f)
        pg.locator("#c").screenshot(path=str(HERE / f"mg_raw_{f}.png"))
    b.close()
ims=[]
for f in frames:
    im=Image.open(HERE/f"mg_raw_{f}.png").convert("RGB").resize((360,640),Image.LANCZOS)
    ims.append(im)
sheet=Image.new("RGB",(360*4,640),(255,255,255))
for i,im in enumerate(ims): sheet.paste(im,(i*360,0))
sheet.save(HERE/"MG_预览.png")
print("saved")
