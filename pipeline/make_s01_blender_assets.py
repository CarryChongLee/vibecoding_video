# -*- coding: utf-8 -*-
"""为 Blender 对比版导出 sprite 资产与场景规格（与 numpy 复刻同源，保证公平对比）。

输入：/data/inputs/shot01_contact_10fps_10d66e18.png（23 格 / 10fps）
      /data/inputs/F001..F010（0.000–0.300s，用于翻页中间态）
产物：out/s01_blender/sprites/*.png、out/s01_blender/scene_spec.json

两种引擎（PIL 逐像素合成 vs Blender Object+F-Curve）使用完全相同的静态层、
人物精灵、日历状态帧、便签精灵、字幕精灵与光斑，唯一差别是「谁来合成」。
"""
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = Path('/data/inputs')
OUT = ROOT / 'out' / 's01_blender'
SPR = OUT / 'sprites'
SPR.mkdir(parents=True, exist_ok=True)
CW, CH = 490, 276
FPS, DUR = 30, 2.30
PERIOD = 0.4

contact = Image.open(SRC / 'shot01_contact_10fps_10d66e18.png').convert('RGB')
CWp, CHp = contact.size[0] / 4, contact.size[1] / 6
REF = []
for i in range(23):
    box = (int((i % 4) * CWp), int((i // 4) * CHp),
           int((i % 4) * CWp + CW), int((i // 4) * CHp + CH))
    REF.append(np.asarray(contact.crop(box), dtype=np.float32))
STACK = np.stack(REF, axis=0)

TEN = [np.asarray(Image.open(f).convert('RGB'), dtype=np.float32)
       for f in sorted(SRC.glob('F0*.png'))]


def soft_rect(w, h, fe=6.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return np.minimum.reduce([np.clip(xx / fe, 0, 1), np.clip((w - 1 - xx) / fe, 0, 1),
                              np.clip(yy / fe, 0, 1), np.clip((h - 1 - yy) / fe, 0, 1)])


def save_rgba(name, rgb, alpha):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8), 'L'))
    im.save(SPR / name)
    return name


def heal(base, x0, y0, x1, y1, blur=9, scale=0.97):
    pad = 16
    bx0, by0 = max(0, x0 - pad), max(0, y0 - pad)
    bx1, by1 = min(CW, x1 + pad), min(CH, y1 + pad)
    patch = Image.fromarray(np.clip(base[by0:by1, bx0:bx1], 0, 255).astype(np.uint8))
    patch = patch.filter(ImageFilter.GaussianBlur(blur))
    pa = np.asarray(patch, dtype=np.float32)
    base[y0:y1, x0:x1] = pa[y0-by0:y1-by0, x0-bx0:x1-bx0] * scale


# ---- 1. 静态层 ----
STATIC = np.median(STACK, axis=0).astype(np.float32)
STATIC[int(.80 * CH):, :] = REF[0][int(.80 * CH):, :]
for (a, b, c, d) in [(328, 118, 396, 182), (0, 200, 130, CH)]:
    STATIC[b:d, a:c] = REF[0][b:d, a:c]

# ---- 2. 人物精灵（先抠再 heal） ----
PB = (238, 50, 348, 226)
px0, py0, px1, py1 = PB
person_rgb = REF[0][py0:py1, px0:px1].copy()
person_alpha = soft_rect(px1 - px0, py1 - py0, fe=7) * 0.98
save_rgba('person.png', person_rgb, person_alpha)
heal(STATIC, px0, py0, px1, py1, blur=10, scale=0.98)

# ---- 3. 日历状态帧 ----
CB = (92, 50, 148, 122)
cx0, cy0, cx1, cy1 = CB
CAL_A = soft_rect(cx1 - cx0, cy1 - cy0, fe=3)
cal_files = []
for k, i in enumerate((0, 4, 8, 13, 17, 21)):
    n = 'cal_%02d.png' % k
    save_rgba(n, REF[i][cy0:cy1, cx0:cx1], CAL_A)
    cal_files.append(n)
tb = (int(cx0 * 480 / CW), int(cy0 * 270 / CH), int(cx1 * 480 / CW), int(cy1 * 270 / CH))
FLIP = np.asarray(Image.fromarray(np.clip(TEN[2][tb[1]:tb[3], tb[0]:tb[2]], 0, 255).astype(np.uint8))
                  .resize((cx1 - cx0, cy1 - cy0), Image.BILINEAR), dtype=np.float32)
save_rgba('flip.png', FLIP, CAL_A * .75)
heal(STATIC, cx0, cy0, cx1, cy1, blur=7, scale=0.97)

# ---- 4. 便签精灵 ----
NB = [(135, 118, 165, 150, 5), (158, 122, 188, 152, 7), (174, 172, 204, 202, 9)]
note_files = []
for k, (a, b, c, d, fi) in enumerate(NB):
    A, B, C, D = [int(v * (CW / 480 if idx % 2 == 0 else CH / 270))
                  for idx, v in enumerate((a, b, c, d))]
    rgb = np.asarray(Image.fromarray(np.clip(TEN[fi][b:d, a:c], 0, 255).astype(np.uint8))
                     .resize((C - A, D - B), Image.BILINEAR), dtype=np.float32)
    dif = np.abs(rgb - STATIC[B:D, A:C]).mean(axis=2)
    al = np.clip((dif - 18) / 46, 0, 1)
    al = np.asarray(Image.fromarray((al * 255).astype(np.uint8), 'L')
                    .filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255
    al *= soft_rect(C - A, D - B, fe=3)
    note_files.append(save_rgba('note_%d.png' % k, rgb, al))

# ---- 5. 独立字幕层 ----
SB = (118, 226, 382, 264)
sx0, sy0, sx1, sy1 = SB
SUB_A = save_rgba('sub_a.png', REF[9][sy0:sy1, sx0:sx1],
                  np.clip((REF[9][sy0:sy1, sx0:sx1].mean(axis=2) - 145) / 90, 0, 1)
                  * soft_rect(sx1 - sx0, sy1 - sy0, fe=4))
SUB_B = save_rgba('sub_b.png', REF[18][sy0:sy1, sx0:sx1],
                  np.clip((REF[18][sy0:sy1, sx0:sx1].mean(axis=2) - 145) / 90, 0, 1)
                  * soft_rect(sx1 - sx0, sy1 - sy0, fe=4))

# ---- 6. 手中光斑（白 / 蓝两态）与星尘 ----
yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)
GX, GY = 372, 161
rr = np.sqrt((xx - GX) ** 2 + (yy - GY) ** 2)
halo = np.clip(1 - rr / 9, 0, 1) ** 2
gb = (GX - 12, GY - 12, GX + 12, GY + 12)
for tag, col in [('white', (255, 255, 255)), ('blue', (90, 160, 255))]:
    rgb = np.zeros((24, 24, 3), np.float32)
    rgb[:, :] = col
    save_rgba('dot_%s.png' % tag, rgb, halo[gb[1]:gb[3], gb[0]:gb[2]] * .8)
rng = np.random.default_rng(1980)
DUST = np.zeros((CH, CW), np.float32)
for _ in range(180):
    x, y = rng.uniform(0, CW), rng.uniform(0, CH)
    r, a = rng.uniform(.4, 1.3), rng.uniform(.2, .7)
    a0, a1 = max(0, int(x - r * 3)), min(CW, int(x + r * 3))
    b0, b1 = max(0, int(y - r * 3)), min(CH, int(y + r * 3))
    if a1 > a0 and b1 > b0:
        DUST[b0:b1, a0:a1] += a * np.clip(1 - np.sqrt(
            ((np.arange(a0, a1)[None, :] - x) / (r * 2)) ** 2 +
            ((np.arange(b0, b1)[:, None] - y) / (r * 2)) ** 2), 0, 1)
DUST = np.clip(DUST, 0, 1)
save_rgba('dust.png', np.tile(np.array([215, 220, 235], np.float32), (CH, CW, 1)), DUST * .06)

# ---- 7. 静态底图 ----
Image.fromarray(np.clip(STATIC, 0, 255).astype(np.uint8), 'RGB').save(SPR / 'bg.png')

# ---- 8. 场景规格（两引擎共用） ----
TRACK = json.load(open(ROOT / 'references/gongkai-chengno/s01_person_track.json', encoding='utf-8'))
spec = {
    'schema': 's01.blender.scene/v1',
    'stage': {'w': CW, 'h': CH, 'fps': FPS, 'duration': DUR, 'period': PERIOD},
    'camera': {'type': 'ORTHO', 'ortho_scale': 2.0, 'z': 10.0},
    'layers': [
        {'name': 'bg', 'sprite': 'bg.png', 'box': [0, 0, CW, CH], 'z': 0.00, 'static': True},
        {'name': 'cal', 'sprites': cal_files, 'box': list(CB), 'z': 0.10},
        {'name': 'flip', 'sprite': 'flip.png', 'box': list(CB), 'z': 0.11},
        {'name': 'notes', 'sprites': note_files, 'z': 0.20},
        {'name': 'papers', 'sprites': note_files, 'z': 0.21},
        {'name': 'person', 'sprite': 'person.png', 'box': list(PB), 'z': 0.30},
        {'name': 'dot_white', 'sprite': 'dot_white.png', 'box': list(gb), 'z': 0.40},
        {'name': 'dot_blue', 'sprite': 'dot_blue.png', 'box': list(gb), 'z': 0.41},
        {'name': 'dust', 'sprite': 'dust.png', 'box': [0, 0, CW, CH], 'z': 0.50},
        {'name': 'sub_a', 'sprite': SUB_A, 'box': list(SB), 'z': 0.60},
        {'name': 'sub_b', 'sprite': SUB_B, 'box': list(SB), 'z': 0.61},
    ],
    'notePath': {'x': [128, 62, 14], 'y': [84, 96], 'rot': [-14, 34]},
    'papers': [[30, 246, -26], [58, 240, 12], [82, 254, -8]],
    'subtitleSwitch': {'fadeIn': 0.10, 'outStart': 1.40, 'switch': 1.50, 'bFade': 1.45},
    'track': TRACK,
    'note': '两引擎共用同一 sprite 集合与 23 点关键帧曲线；差别只在合成器（PIL 逐像素 vs Blender Object/F-Curve/渲染器）'
}
json.dump(spec, open(OUT / 'scene_spec.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('sprites:', len(list(SPR.glob('*.png'))), '| spec:', OUT / 'scene_spec.json')
for f in sorted(SPR.glob('*.png')):
    print(' ', f.name, f.stat().st_size, 'B')
