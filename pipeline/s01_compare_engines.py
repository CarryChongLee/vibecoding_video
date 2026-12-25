# -*- coding: utf-8 -*-
"""S01 双引擎对比：原帧 / numpy(PIL 逐像素) / Blender(Object+F-Curve+EEVEE)。

产物：out/s01_engine_compare.png（8 时间点 × 3 行并排）
      out/s01_engine_compare.json（量化指标）
用法：python3 pipeline/s01_compare_engines.py
"""
import json
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
SRC = Path('/data/inputs')
OUT = ROOT / 'out'
CW, CH = 490, 276
POINTS = [0, 3, 6, 9, 12, 15, 18, 21]     # 23 个实测点里抽 8 个（0.0–2.1s）

# --- 原帧 23 格 ---
contact = Image.open(SRC / 'shot01_contact_10fps_10d66e18.png').convert('RGB')
cw, ch = contact.size[0] / 4, contact.size[1] / 6
ORIG = []
for i in range(23):
    box = (int((i % 4) * cw), int((i // 4) * ch), int((i % 4) * cw + CW), int((i // 4) * ch + CH))
    ORIG.append(np.asarray(contact.crop(box), dtype=np.float32))

# --- numpy 复刻 23 帧 ---
NUMPY = [np.asarray(Image.open(OUT / 's01_full_frames' / ('R%02d.png' % i)).convert('RGB'),
                    dtype=np.float32) for i in range(23)]

# --- Blender 复刻：从成片按对应时间抽帧再缩回 490x276 ---
BL = []
for i in range(23):
    t = i * 0.1
    p = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '%.4f' % t,
                        '-i', str(OUT / 's01_blender_replica_2s.mp4'), '-frames:v', '1',
                        '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], capture_output=True)
    im = Image.frombytes('RGB', (960, 540), p.stdout)
    BL.append(np.asarray(im.resize((CW, CH), Image.LANCZOS), dtype=np.float32))


def cum(A):
    d = np.zeros((CH, CW), np.float32)
    for x in A[1:]:
        d += np.abs(x - A[0]).mean(axis=2)
    return d / (len(A) - 1)


def roi(d, r):
    x, y, X, Y = r
    return float(d[int(y * CH):int(Y * CH), int(x * CW):int(X * CW)].mean())


def head(A):
    x0, y0, x1, y1 = int(.495 * CW), int(.19 * CH), int(.60 * CW), int(.42 * CH)
    g = A[y0:y1, x0:x1].mean(axis=2); m = g < 62
    yy, xx = np.where(m)
    return (float(xx.mean()) if len(xx) else 0, float(yy.mean()) if len(yy) else 0,
            int(len(xx)), float(g[m].mean()) if m.any() else 0)


ROIS = {
    '人物头': (.495, .19, .60, .42), '台灯': (.32, .18, .44, .38),
    '柜子': (.0, .45, .29, .78), '右上档案': (.84, .02, 1., .10),
    '日历': (.19, .19, .30, .45), '字幕带': (.24, .80, .78, .98),
    '中央飘纸': (.27, .30, .42, .78),
}
co, cn, cb = cum(ORIG), cum(NUMPY), cum(BL)
ho = np.array([head(x) for x in ORIG]); hn = np.array([head(x) for x in NUMPY])
hb = np.array([head(x) for x in BL])

res = {
    'schema': 's01.engine-compare/v1',
    'setup': '同一 sprite 集合 + 同一 23 点关键帧曲线 s01_person_track.json；'
             '差别仅合成器 PIL 逐像素 vs Blender 3.0.1 Object/F-Curve/EEVEE',
    'samplePoints': ['%.1fs' % (i * .1) for i in POINTS],
    'headXCorr': {'numpy': float(np.corrcoef(ho[:, 0], hn[:, 0])[0, 1]),
                  'blender': float(np.corrcoef(ho[:, 0], hb[:, 0])[0, 1])},
    'headXPeakToPeak': {'orig': float(np.ptp(ho[:, 0])), 'numpy': float(np.ptp(hn[:, 0])),
                        'blender': float(np.ptp(hb[:, 0]))},
    'headPixelsCorr': {'numpy': float(np.corrcoef(ho[:, 2], hn[:, 2])[0, 1]),
                       'blender': float(np.corrcoef(ho[:, 2], hb[:, 2])[0, 1])},
    'headYDrift': {'orig': float(ho[-1, 1] - ho[0, 1]), 'numpy': float(hn[-1, 1] - hn[0, 1]),
                   'blender': float(hb[-1, 1] - hb[0, 1])},
    'cumDiffMapCorr': {'numpy': float(np.corrcoef(co.ravel(), cn.ravel())[0, 1]),
                       'blender': float(np.corrcoef(co.ravel(), cb.ravel())[0, 1])},
    'meanAbsDiffVsOrig': {
        'numpy': float(np.mean([np.abs(NUMPY[i] - ORIG[i]).mean() for i in range(23)])),
        'blender': float(np.mean([np.abs(BL[i] - ORIG[i]).mean() for i in range(23)])),
    },
    'roiCumDiff': {k: {'orig': roi(co, r), 'numpy': roi(cn, r), 'blender': roi(cb, r)}
                   for k, r in ROIS.items()},
    'engine': {
        'numpy': {'name': 'PIL 逐像素合成', 'script': 'pipeline/make_s01_full_replica.py',
                  'layers': '手工 heal + 软边 alpha 贴回', 'keyframes': 'Python 线性插值',
                  'scene': '无显式 Object 层级', 'render': 'PIL → ffmpeg'},
        'blender': {'name': 'Blender 3.0.1 EEVEE', 'script': 'pipeline/make_s01_blender.py',
                    'objects': 20, 'collections': 11, 'fcurves': 40, 'keyframes': 757,
                    'layers': 'Collection = 图层', 'keyframes_type': 'keyframe_insert F-Curve (LINEAR/CONSTANT)',
                    'render': 'xvfb-run + EEVEE 8 samples → PNG 序列 → ffmpeg',
                    'buildSec': 11.5, 'renderSec': 37.14, 'secPerFrame': 0.531, 'totalSec': 48.7},
    },
}
json.dump(res, open(OUT / 's01_engine_compare.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

# --- 8 时间点 × 3 行拼版 ---
TW, TH = 490, 276
sheet = Image.new('RGB', (4 * TW, 2 * (3 * (TH + 16))), 'white')
d = ImageDraw.Draw(sheet)
FONT = ImageFont.truetype('/usr/share/fonts/truetype/wqy/wqy-microhei.ttc', 13)
rows = [('原帧', ORIG), ('numpy / PIL 逐像素', NUMPY), ('Blender / Object + F-Curve', BL)]
for qi, pi in enumerate(POINTS):
    col, pair = qi % 4, qi // 4
    x = col * TW; y0 = pair * (3 * (TH + 16))
    d.text((x + 4, y0), 't = %.1fs' % (pi * .1), font=FONT, fill='black')
    for ri, (label, A) in enumerate(rows):
        y = y0 + ri * (TH + 16)
        sheet.paste(Image.fromarray(np.clip(A[pi], 0, 255).astype(np.uint8)), (x, y))
        d.text((x + 4, y + TH + 1), label, font=FONT, fill='black')
sheet.save(OUT / 's01_engine_compare.png')
print('拼版', sheet.size)
print('头x相关  numpy %.3f | blender %.3f' % (res['headXCorr']['numpy'], res['headXCorr']['blender']))
print('头x峰峰  原 %.2f | numpy %.2f | blender %.2f' % tuple(res['headXPeakToPeak'].values()))
print('累计差图相关 numpy %.3f | blender %.3f' % (res['cumDiffMapCorr']['numpy'], res['cumDiffMapCorr']['blender']))
print('平均绝对差 numpy %.2f | blender %.2f' % (res['meanAbsDiffVsOrig']['numpy'], res['meanAbsDiffVsOrig']['blender']))
