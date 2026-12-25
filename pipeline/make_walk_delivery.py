# -*- coding: utf-8 -*-
"""把 Blender 渲出的帧序列合成 mp4 + 关键帧拼版 + 骨架示意图。

用法：python3 pipeline/make_walk_delivery.py（在 make_blender_walk.py 之后）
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
OUT = ROOT / 'out' / 'blender_walk'
FR = OUT / 'frames'
META = json.load(open(OUT / 'walk_meta.json', encoding='utf-8'))
FPS, NF = META['fps'], META['frames']
DUR = NF / FPS
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'

# ---------------- 1) 音轨：75 BPM 轻节拍（步周期 0.8s），抬手段收掉 ----------------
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
dest = OUT / 'walk_raise_hand.mp4'
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
print('成片', dest, dest.stat().st_size, 'B')

# ---------------- 2) 关键帧拼版 ----------------
sel = [1, 7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 91, 97, 103, 109, 118]
TW, TH = 480, 270
sheet = Image.new('RGB', (4 * TW, 5 * (TH + 18)), 'white')
d = ImageDraw.Draw(sheet)
F = ImageFont.truetype(FONT, 12); FB = ImageFont.truetype(FONT, 12)
for i, k in enumerate(sel):
    im = Image.open(FR / ('f%04d.png' % k)).convert('RGB').resize((TW, TH), Image.LANCZOS)
    x, y = (i % 4) * TW, (i // 4) * (TH + 18)
    sheet.paste(im, (x, y))
    stage = '走路' if k <= 72 else ('站稳' if k <= 84 else '抬手挥手')
    d.text((x + 4, y + TH + 1), 'f%03d  t=%.2fs  %s' % (k, (k - 1) / FPS, stage), font=F, fill='black')
sheet.save(OUT / 'walk_contact.png')
print('拼版', OUT / 'walk_contact.png', sheet.size)

# ---------------- 3) 骨架示意图（结构说明，不是贴图） ----------------
BONES = META['bones']
# 与 make_blender_walk.py 中 BONES 一致的坐标
SPEC = [
    ('pelvis', (0, .95), (0, 1.10)), ('spine', (0, 1.10), (0, 1.55)),
    ('head', (0, 1.55), (0, 1.86)),
    ('upper_arm.L', (.24, 1.50), (.24, 1.20)), ('forearm.L', (.24, 1.20), (.24, .93)),
    ('upper_arm.R', (-.24, 1.50), (-.24, 1.20)), ('forearm.R', (-.24, 1.20), (-.24, .93)),
    ('thigh.L', (.12, .95), (.12, .52)), ('shin.L', (.12, .52), (.12, .10)),
    ('thigh.R', (-.12, .95), (-.12, .52)), ('shin.R', (-.12, .52), (-.12, .10)),
]
plt.rcParams['font.family'] = 'WenQuanYi Micro Hei'
fig, ax = plt.subplots(figsize=(7, 7), dpi=150)
ax.set_facecolor('#fbfaf7')
for n, (x0, z0), (x1, z1) in SPEC:
    c = '#b2762b' if 'arm' in n or 'forearm' in n else ('#7a4b8c' if 'thigh' in n or 'shin' in n else '#2a1b33')
    ax.plot([x0, x1], [z0, z1], '-o', color=c, lw=3.2, ms=7)
    ax.text((x0 + x1) / 2 + .035, (z0 + z1) / 2, n, fontsize=8.5, color=c, va='center')
ax.set_xlim(-.65, .75); ax.set_ylim(-.05, 2.05)
ax.set_aspect('equal'); ax.axis('off')
ax.set_title('11 根 edit_bone · 蒙皮顶点组按骨骼距离自动分配\n走路=髋/膝/踝关节旋转，抬手=肩/肘旋转', fontsize=12, color='#1d2126')
fig.tight_layout(); fig.savefig(OUT / 'rig_diagram.png', facecolor='#fbfaf7'); plt.close(fig)
print('骨架图', OUT / 'rig_diagram.png')

json.dump({'meta': META, 'movie': str(dest.name), 'contact': 'walk_contact.png',
           'rig': 'rig_diagram.png', 'duration': DUR, 'audio': '75 BPM 程序化节拍（与 0.8s 步周期同拍）'},
          open(OUT / 'delivery.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
