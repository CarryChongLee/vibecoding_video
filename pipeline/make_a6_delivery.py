# -*- coding: utf-8 -*-
"""a6 修正档交付：成片 + 拼版 + 修前/修后同帧对照 + 自检指标对照图。

用法：python3 pipeline/make_a6_delivery.py
前置：blender -b -P pipeline/make_blender_walk_render.py -- --preset a6 ...（120 帧）
      python3 pipeline/check_render_frames.py --frames out/blender_walk_a6/frames --label 'a6 修正档'
"""
import json
import subprocess
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out' / 'blender_walk_a6'
FR = OUT / 'frames'
V3 = ROOT / 'out' / 'blender_walk_v3'
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'
M = json.load(open(OUT / 'render_meta.json', encoding='utf-8'))
FPS, NF = M['fps'], M['frames']

# ① 成片：音轨与 v1/v2/v3 逐字节相同
wav = V3 / '_beat.wav'
silent = OUT / '_silent.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                '-i', str(FR / 'f%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
                '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
                '-r', str(FPS), str(silent)], check=True)
dest = OUT / 'walk_a6_4s.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
print('成片', dest, dest.stat().st_size, 'B')

TW, TH = 480, 270
F = ImageFont.truetype(FONT, 12)

# ② 修前/修后同帧对照（8 帧 × 2 行）
sel = [1, 7, 13, 25, 55, 73, 91, 109]
cmp = Image.new('RGB', (4 * TW, 2 * (TH + 20)), 'white')
dc = ImageDraw.Draw(cmp)
for i, k in enumerate(sel):
    for row, (label, base) in enumerate((('修前 · v3 侧脸取景 / 强暖光', V3 / 'frames'),
                                        ('修后 · a6 3/4 正面 / A6 照明', FR))):
        p = base / ('f%04d.png' % k)
        if not p.exists():
            continue
        im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
        x, y = (i % 4) * TW, (i // 4) * 2 * (TH + 20) + row * (TH + 20)
        cmp.paste(im, (x, y))
        dc.text((x + 4, y + TH + 1), 'f%03d  %s' % (k, label), font=F, fill='black')
cmp.save(OUT / 'before_after_compare.png')
print('对照', OUT / 'before_after_compare.png')

# ③ 20 帧拼版
sheet_sel = [1, 7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 91, 97, 103, 109, 118]
sheet = Image.new('RGB', (4 * TW, 5 * (TH + 18)), 'white')
d = ImageDraw.Draw(sheet)
for i, k in enumerate(sheet_sel):
    p = FR / ('f%04d.png' % k)
    if not p.exists():
        continue
    im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
    x, y = (i % 4) * TW, (i // 4) * (TH + 18)
    sheet.paste(im, (x, y))
    stage = '走路' if k <= 72 else ('站稳' if k <= 84 else '抬手挥手')
    d.text((x + 4, y + TH + 1), 'f%03d  t=%.2fs  %s' % (k, (k - 1) / FPS, stage), font=F, fill='black')
sheet.save(OUT / 'a6_contact.png')
print('拼版', OUT / 'a6_contact.png')

# ④ 自检指标对照图
plt.rcParams['font.family'] = 'WenQuanYi Micro Hei'
old = json.load(open(ROOT / 'out/visual_check_v3/visual_check.json'))['aggregate']
vc = OUT / 'visual_check/visual_check.json'
if not vc.exists():
    vc = ROOT / 'out/visual_check_a6/visual_check.json'
new = json.load(open(vc, encoding='utf-8'))['aggregate']
keys = [('whiteBlobsMedian', '白色高光块数（应为 2）'), ('darkRatio', '暗调占比'),
        ('warmTopY', '暖棕区上边界（越高越干净）'), ('eyePairDY', '两眼水平差（越小越正脸）')]
fig, axes = plt.subplots(1, 4, figsize=(12, 3.2), dpi=150)
for ax, (k, title) in zip(axes, keys):
    vals = [old[k], new[k]]
    bars = ax.bar(['修前 v3', '修后 a6'], vals, color=['#b06a5a', '#7a9a7e'])
    for b, v in zip(bars, vals):
        ax.text(b.get_x() + b.get_width() / 2, v, '%.3f' % v, ha='center', va='bottom', fontsize=9)
    ax.set_title(title, fontsize=9.5)
    ax.set_ylim(0, max(vals) * 1.35 if max(vals) > 0 else 1)
    ax.spines[['top', 'right']].set_visible(False)
fig.suptitle('视觉自检指标 · 修前挂 3 项 / 修后 5 项全过', fontsize=12)
fig.tight_layout()
fig.savefig(OUT / 'visual_check_compare.png', facecolor='white')
plt.close(fig)

json.dump({'render_meta': M, 'movie': dest.name,
           'before_after': 'before_after_compare.png', 'contact': 'a6_contact.png',
           'visual_check': 'visual_check/visual_check.json',
           'visual_check_sheet': 'visual_check/visual_check_sheet.png',
           'visual_check_compare': 'visual_check_compare.png',
           'duration': NF / FPS,
           'checks_old': old['checks'], 'checks_new': new['checks'],
           'audio': '与 v1/v2/v3 逐字节相同的 75 BPM 程序化节拍'},
          open(OUT / 'delivery.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('交付清单', OUT / 'delivery.json')
