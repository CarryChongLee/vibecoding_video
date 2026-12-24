# -*- coding: utf-8 -*-
"""渲染 frame.html 的一帧到 PNG（确定性）。"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
frame = int(sys.argv[1]) if len(sys.argv) > 1 else 30
out = Path(sys.argv[2]) if len(sys.argv) > 2 else HERE / "preview.png"

with sync_playwright() as p:
    browser = p.chromium.launch(args=["--disable-web-security"])
    page = browser.new_page(viewport={"width": 1080, "height": 1920}, device_scale_factor=1)
    page.goto((HERE / "frame.html").as_uri())
    page.evaluate("() => window.ready")
    page.evaluate(f"() => window.renderFrame({frame})")
    page.locator("#c").screenshot(path=str(out))
    browser.close()
print("saved", out)
