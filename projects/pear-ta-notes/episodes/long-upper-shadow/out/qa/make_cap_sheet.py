# -*- coding: utf-8 -*-
"""QA 临时物：把 6 张切点抽帧的字幕带（y 1395..1525）裁出来纵向拼成一张图，供目检字幕切点。"""
import os
from PIL import Image

QA = os.path.dirname(os.path.abspath(__file__))
frames = [65, 66, 239, 240, 1739, 1740]
crops = []
for f in frames:
    im = Image.open(os.path.join(QA, "cap-%04d.png" % f)).convert("RGB")
    crops.append(im.crop((0, 1395, 1080, 1525)))
W, H = 1080, 130
sheet = Image.new("RGB", (W, (H + 8) * len(crops)), (40, 40, 40))
for i, c in enumerate(crops):
    sheet.paste(c, (0, i * (H + 8)))
dst = os.path.join(QA, "cap-boundaries.png")
sheet.save(dst)
print("wrote", dst, "order=", frames)
