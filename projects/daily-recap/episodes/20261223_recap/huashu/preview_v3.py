# -*- coding: utf-8 -*-
"""预览 v3（满高+左右安全区+去来源行+底部字幕+stack P+K简化）。"""
import json
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))
S = 2
FR = [400, 560, 800, 1420, 1570, 1800, 2060, 2800, 2960]
with sync_playwright() as p:
    b = p.chromium.launch(args=["--disable-web-security"])
    pg = b.new_page(viewport={"width":1080*S,"height":1920*S}, device_scale_factor=1)
    pg.goto((HERE / "film.html").as_uri())
    pg.evaluate("(sb)=>window.initFilm(sb)", sb)
    for f in FR:
        pg.evaluate("(fr)=>window.renderFrame(fr)", f)
        pg.locator("#c").screenshot(path=str(HERE / "probe" / f"pv3_{f}.png"))
    b.close()
W,H = 270,480
cols = 3
rows = (len(FR)+cols-1)//cols
sheet = Image.new("RGB",(W*cols,H*rows),(30,30,30))
d = ImageDraw.Draw(sheet)
for i,f in enumerate(FR):
    im = Image.open(HERE/"probe"/f"pv3_{f}.png").convert("RGB").resize((W,H),Image.LANCZOS)
    x,y = (i%cols)*W,(i//cols)*H
    sheet.paste(im,(x,y))
    d.rectangle([x,y,x+62,y+18],fill=(0,0,0)); d.text((x+3,y+3),f"{f}",fill=(255,90,90))
sheet.save(HERE/"probe"/"pv3_sheet.png")
print("saved")
