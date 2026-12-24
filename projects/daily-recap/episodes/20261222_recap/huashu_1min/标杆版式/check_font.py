# -*- coding: utf-8 -*-
from playwright.sync_api import sync_playwright
from pathlib import Path
html = """<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:'VNotoSerif';src:url('file:///C:/Windows/Fonts/NotoSerifSC-VF.ttf') format('truetype');font-weight:100 900}
@font-face{font-family:'VNotoSans';src:url('file:///C:/Windows/Fonts/NotoSansSC-VF.ttf') format('truetype');font-weight:100 900}
</style></head><body><canvas id="c" width="1080" height="200"></canvas>
<script>
window.test=async()=>{
  await document.fonts.ready;
  const names=['Source Han Serif SC','Noto Serif SC','SimSun','STSong','VNotoSerif','VNotoSans','Microsoft YaHei'];
  const out={};
  for(const n of names){
    out[n]=document.fonts.check(`900 92px "${n}"`);
  }
  return out;
}
</script></body></html>"""
p = Path(__file__).resolve().parent / "font_test.html"
p.write_text(html, encoding="utf-8")
with sync_playwright() as pw:
    b = pw.chromium.launch(args=["--disable-web-security"])
    pg = b.new_page()
    pg.goto(p.as_uri())
    print(pg.evaluate("() => window.test()"))
    b.close()
