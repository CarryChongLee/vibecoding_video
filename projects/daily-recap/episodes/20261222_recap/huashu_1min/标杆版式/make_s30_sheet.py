# -*- coding: utf-8 -*-
from pathlib import Path
from PIL import Image, ImageDraw
D=Path(__file__).resolve().parent
times=[2.5,7.5,11,17,23,28]
W,H=270,480
sheet=Image.new("RGB",(W*3,H*2),(255,255,255))
d=ImageDraw.Draw(sheet)
for i,t in enumerate(times):
    p=D/f"s30_t{t}.png"
    if not p.exists(): continue
    im=Image.open(p).convert("RGB").resize((W,H),Image.LANCZOS)
    x,y=(i%3)*W,(i//3)*H
    sheet.paste(im,(x,y))
    d.rectangle([x,y,x+70,y+22],fill=(0,0,0))
    d.text((x+4,y+4),f"{t}s",fill=(255,80,80))
sheet.save(D/"S30_联系表.png")
print("saved")
