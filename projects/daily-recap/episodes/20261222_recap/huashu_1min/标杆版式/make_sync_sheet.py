# -*- coding: utf-8 -*-
from pathlib import Path
from PIL import Image, ImageDraw
D = Path(__file__).resolve().parent
times = [2.5, 10, 25, 34.5, 40, 46, 53, 59]
W, H = 270, 480
sheet = Image.new("RGB", (W*4, H*2), (255,255,255))
draw = ImageDraw.Draw(sheet)
for i, t in enumerate(times):
    p = D / f"sync_t{t}.png"
    if not p.exists(): continue
    im = Image.open(p).convert("RGB").resize((W,H))
    x, y = (i%4)*W, (i//4)*H
    sheet.paste(im, (x,y))
    draw.rectangle([x,y,x+70,y+22], fill=(0,0,0))
    draw.text((x+4,y+4), f"{t}s", fill=(255,80,80))
sheet.save(D / "sync_联系表.png")
print("saved", sheet.size)
