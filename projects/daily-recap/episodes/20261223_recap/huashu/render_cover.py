# -*- coding: utf-8 -*-
"""渲染 1223 封面（2× → 2160×3840），输出 output/cover_916.png。"""
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
out = HERE / "output" / "cover_916.png"
out.parent.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=2)
    pg.goto((HERE / "cover_916.html").as_uri())
    pg.wait_for_timeout(300)
    pg.screenshot(path=str(out))
    b.close()
print("cover ->", out, out.stat().st_size)
