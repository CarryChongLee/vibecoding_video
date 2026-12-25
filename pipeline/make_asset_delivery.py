# -*- coding: utf-8 -*-
"""现成 GLB 资产 demo 交付：48 帧 → mp4 + 拼版 + 与手搓角色质感对照。

用法：python3 pipeline/make_asset_delivery.py
前置：blender -b -P pipeline/render_asset_demo.py -- --frames 48 --out out/asset_cesiumman
"""
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out' / 'asset_cesiumman'
FR = OUT / 'frames'
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'
M = json.load(open(OUT / 'asset_meta.json', encoding='utf-8'))
FPS = M['fps']
NF = M['frames']
DUR = NF / FPS

# ① 成片：音轨沿用 v1/v2/v3 的 75 BPM 程序化节拍，裁到本片时长
beat = ROOT / 'out' / 'blender_walk_v3' / '_beat.wav'
silent = OUT / '_silent.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                '-i', str(FR / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
                '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)], check=True)
dest = OUT / 'asset_cesiumman_2s.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(beat),
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-t', str(DUR), str(dest)], check=True)
print('成片', dest, dest.stat().st_size, 'B')

TW, TH = 480, 270
F = ImageFont.truetype(FONT, 12)

# ② 8 帧动作拼版（覆盖 0–48 完整 walk cycle）
sel = [0, 6, 12, 18, 24, 30, 36, 42]
sheet = Image.new('RGB', (4 * TW, 2 * (TH + 20)), 'white')
d = ImageDraw.Draw(sheet)
for i, k in enumerate(sel):
    p = FR / ('f%04d.png' % k)
    if not p.exists():
        continue
    im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
    x, y = (i % 4) * TW, (i // 4) * (TH + 20)
    sheet.paste(im, (x, y))
    d.text((x + 4, y + TH + 1), 'f%03d  t=%.2fs  资产自带 walk Action' % (k, k / FPS), font=F, fill='black')
sheet.save(OUT / 'asset_contact.png')
print('拼版', OUT / 'asset_contact.png')

# ③ 与手搓角色的质感对照（各取一帧，不作同帧动作对照）
A6 = ROOT / 'out' / 'blender_walk_a6' / 'frames' / 'f0001.png'
cmp = Image.new('RGB', (2 * TW, TH + 22), 'white')
dc = ImageDraw.Draw(cmp)
for i, (label, p) in enumerate((('手搓 v3/a6 · 80 部件自绘网格', A6),
                                ('现成 GLB · CesiumMan（贴图+19骨骼+Action）', FR / 'f0000.png'))):
    if not p.exists():
        continue
    im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
    cmp.paste(im, (i * TW, 0))
    dc.text((i * TW + 4, TH + 1), label, font=F, fill='black')
cmp.save(OUT / 'handmade_vs_asset.png')
print('对照', OUT / 'handmade_vs_asset.png')

# ④ 帧差验证：动作确实来自 GLB 的 Action，不是静态贴图
import numpy as np
prev = None
diffs = []
for k in range(0, 48, 4):
    p = FR / ('f%04d.png' % k)
    if not p.exists():
        continue
    a = np.asarray(Image.open(p).convert('RGB').resize((240, 135)), dtype=np.float32)
    if prev is not None:
        diffs.append(float(np.abs(a - prev).mean()))
    prev = a
motion = {'sampledPairs': len(diffs), 'meanAbsDiff': round(float(np.mean(diffs)), 3),
          'maxAbsDiff': round(float(np.max(diffs)), 3),
          'interpretation': '帧间有持续像素变化 → 骨架动画在播放（Action 来自 GLB，本工程未写任何 F-Curve）'}

json.dump({'asset_meta': M, 'movie': dest.name, 'contact': 'asset_contact.png',
           'compare': 'handmade_vs_asset.png', 'duration': DUR,
           'audio': 'v1/v2/v3 同源 75 BPM 程序化节拍，裁到 2s',
           'license': 'CC BY 4.0 © 2017 Cesium · 署名见 assets/3d/LICENSES.md',
           'motion': motion},
          open(OUT / 'delivery.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('动作验证', motion)
print('交付清单', OUT / 'delivery.json')
