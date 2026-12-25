# -*- coding: utf-8 -*-
"""v3 角色完成度交付：帧序列 → mp4 + 20 帧拼版 + 骨架图 + 与 v1 的同帧对照。

用法：python3 pipeline/make_walk_v3_delivery.py（在 make_blender_walk_v3.py 之后）
"""
import json
import subprocess
import wave
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'out' / 'blender_walk_v3'
V2 = ROOT / 'out' / 'blender_walk_v2'
FR = OUT / 'frames'
META = json.load(open(OUT / 'v3_meta.json', encoding='utf-8'))
FPS, NF = META['fps'], META['frames']
DUR = NF / FPS
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'

# ---------------- 音轨：与 v1 完全相同的 75 BPM 节拍（控制变量） ----------------
SR = 44100
n = int(DUR * SR)
aud = np.zeros(n)
beat = .8
for b in range(int(DUR / beat) + 1):
    i0 = int(b * beat * SR)
    tt = np.arange(int(.22 * SR)) / SR
    k = .55 * np.sin(2 * np.pi * np.cumsum(110 * np.exp(-tt * 24) + 48) / SR) * np.exp(-tt * 14)
    seg = k[:max(0, n - i0)]
    aud[i0:i0 + len(seg)] += seg
    if b * beat < 2.4:
        ht = np.arange(int(.045 * SR)) / SR
        aud[i0:i0 + len(ht)] += .10 * np.random.default_rng(75 + b).standard_normal(len(ht)) * np.exp(-ht * 70)
aud = aud / max(1e-6, np.abs(aud).max()) * .62
wav = OUT / '_beat.wav'
with wave.open(str(wav), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes((aud * 32767).astype(np.int16).tobytes())

silent = OUT / '_silent.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                '-i', str(FR / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
                '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)], check=True)
dest = OUT / 'walk_v3_4s.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
print('成片', dest, dest.stat().st_size, 'B')

# ---------------- 20 帧关键帧拼版 ----------------
sel = [1, 7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 91, 97, 103, 109, 118]
TW, TH = 480, 270
sheet = Image.new('RGB', (4 * TW, 5 * (TH + 18)), 'white')
d = ImageDraw.Draw(sheet)
F = ImageFont.truetype(FONT, 12)
for i, k in enumerate(sel):
    im = Image.open(FR / ('f%04d.png' % k)).convert('RGB').resize((TW, TH), Image.LANCZOS)
    x, y = (i % 4) * TW, (i // 4) * (TH + 18)
    sheet.paste(im, (x, y))
    stage = '走路' if k <= 72 else ('站稳' if k <= 84 else '抬手挥手')
    d.text((x + 4, y + TH + 1), 'f%03d  t=%.2fs  %s' % (k, (k - 1) / FPS, stage), font=F, fill='black')
sheet.save(OUT / 'walk_v3_contact.png')
print('拼版', OUT / 'walk_v3_contact.png', sheet.size)

# ---------------- v1 / v2 同帧对照（8 帧 × 2 行） ----------------
cmp_sel = [1, 7, 13, 25, 73, 91, 97, 109]
cmp = Image.new('RGB', (4 * TW, 2 * (TH + 18)), 'white')
dc = ImageDraw.Draw(cmp)
for i, k in enumerate(cmp_sel):
    x, col = (i % 4) * TW, i // 4
    for row, (label, base) in enumerate((('v2 · 精细角色', V2 / 'frames'), ('v3 · 角色完成度', FR))):
        p = base / ('f%04d.png' % k)
        if not p.exists():
            continue
        im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
        y = col * 2 * (TH + 18) + row * (TH + 18)
        cmp.paste(im, (x, y))
        dc.text((x + 4, y + TH + 1), 'f%03d  %s' % (k, label), font=F, fill='black')
cmp.save(OUT / 'v2_v3_compare.png')
print('对照', OUT / 'v2_v3_compare.png', cmp.size)

# ---------------- 骨架示意图 ----------------
SPEC = [
    ('pelvis', (0, .95), (0, 1.10)), ('spine', (0, 1.10), (0, 1.54)),
    ('neck', (0, 1.54), (0, 1.63)), ('head', (0, 1.63), (0, 1.88)),
    ('upper_arm.L', (.245, 1.49), (.245, 1.20)), ('forearm.L', (.245, 1.20), (.245, .945)),
    ('upper_arm.R', (-.245, 1.49), (-.245, 1.20)), ('forearm.R', (-.245, 1.20), (-.245, .945)),
    ('thigh.L', (.12, .95), (.12, .52)), ('shin.L', (.12, .52), (.12, .105)),
    ('foot.L', (.12, .105), (.12, .055)),
    ('thigh.R', (-.12, .95), (-.12, .52)), ('shin.R', (-.12, .52), (-.12, .105)),
    ('foot.R', (-.12, .105), (-.12, .055)),
]
plt.rcParams['font.family'] = 'WenQuanYi Micro Hei'
fig, ax = plt.subplots(figsize=(7, 7), dpi=150)
ax.set_facecolor('#fbfaf7')
for n, (x0, z0), (x1, z1) in SPEC:
    c = '#b2762b' if 'arm' in n else ('#7a4b8c' if 'thigh' in n or 'shin' in n or 'foot' in n else '#2a1b33')
    ax.plot([x0, x1], [z0, z1], '-o', color=c, lw=3.0, ms=6)
    ax.text((x0 + x1) / 2 + .035, (z0 + z1) / 2, n, fontsize=8, color=c, va='center')
ax.set_xlim(-.70, .80); ax.set_ylim(-.05, 2.05)
ax.set_aspect('equal'); ax.axis('off')
ax.set_title('14 根骨骼 · 80 部件 · 15074 顶点 · 4 材质\n发型块 / 面部表情件 / 外套分层 / 平滑关节 / Fresnel 描边',
             fontsize=11.5, color='#1d2126')
fig.tight_layout(); fig.savefig(OUT / 'v3_rig_diagram.png', facecolor='#fbfaf7'); plt.close(fig)
print('骨架图', OUT / 'v3_rig_diagram.png')

json.dump({'meta': META, 'movie': dest.name, 'contact': 'walk_v3_contact.png',
           'compare': 'v2_v3_compare.png', 'rig': 'v3_rig_diagram.png',
           'duration': DUR, 'audio': '与 v1/v2 逐字节相同的 75 BPM 程序化节拍'},
          open(OUT / 'delivery.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
