# -*- coding: utf-8 -*-
"""渲染 v2.html 三版式样帧并拼成对比图。"""
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SCENES = [
    ("A", '冬至，先过节，账还得记一笔'),
    ("B", '今天答案来了——量续上了，'),
    ("C", '五日线3617、十日线3626、'),
]
outs = []
with sync_playwright() as p:
    browser = p.chromium.launch(args=["--disable-web-security"])
    page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page.goto((HERE / "v2.html").as_uri())
    page.evaluate("() => window.ready")
    for name, sub in SCENES:
        page.evaluate(f"() => window.renderScene('{name}', 30, {sub!r})")
        out = HERE / f"v2_{name}.png"
        page.locator("#c").screenshot(path=str(out))
        outs.append(out)
    browser.close()
# 拼对比图 3 列
ims = [Image.open(o).convert("RGB").resize((360, 640)) for o in outs]
sheet = Image.new("RGB", (1080, 640), (255, 255, 255))
for i, im in enumerate(ims):
    sheet.paste(im, (i * 360, 0))
sheet.save(HERE / "v2_三版式对比.png")
print("saved", HERE / "v2_三版式对比.png")
