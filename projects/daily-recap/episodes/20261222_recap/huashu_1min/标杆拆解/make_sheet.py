# -*- coding: utf-8 -*-
"""把标杆视频抽帧拼成 4x3 联系表，带序号。"""
from pathlib import Path
from PIL import Image, ImageDraw

D = Path(__file__).resolve().parent
times = [5, 60, 150, 300, 450, 600, 750, 900, 1050, 1200, 1350, 1480]
W, H = 320, 180
sheet = Image.new("RGB", (W * 4, H * 3), (255, 255, 255))
draw = ImageDraw.Draw(sheet)
for i, t in enumerate(times):
    p = D / f"f_{t}.png"
    if not p.exists():
        continue
    im = Image.open(p).convert("RGB").resize((W, H))
    x, y = (i % 4) * W, (i // 4) * H
    sheet.paste(im, (x, y))
    draw.rectangle([x, y, x + 46, y + 22], fill=(0, 0, 0))
    draw.text((x + 4, y + 4), f"{t}s", fill=(255, 80, 80))
sheet.save(D / "联系表.png")
print("saved", sheet.size)
