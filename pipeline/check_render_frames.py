# -*- coding: utf-8 -*-
"""视觉自检：对渲染帧做像素级断言 + 出拼版，作为流水线的强制一步。

之前只做数值自检（帧差/帧数/JS 语法/Pages status），把"双档数值接近"误当成
"画面没问题"，导致 v3 侧脸取景 + 棕糊糊照明的坏画面一路交付。本脚本补上这一层。

用法：
  python3 pipeline/check_render_frames.py --frames out/blender_walk_a6/frames --label a6修正档
  python3 pipeline/check_render_frames.py --frames out/blender_walk_v3/frames --label v3原档 --no-fail

断言（不通过返回 2）：
  · 非眨眼帧白色高光块恰好 2 个，且两块同一水平线 → 正脸、无穿帮亮点
  · 眼点质心 x 在 0.40~0.60（人物居中）
  · 暗调占比 >=0.85，暖棕区上边界 >=0.15 → 暗紫底色，不是被暖光烧成棕糊糊
阈值由 v3 坏画面与 a6 目视确认画面两档标定，属回归闸门而非通用审美裁判。
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'
SAMPLE = [1, 7, 13, 25, 55, 73, 91, 109]   # 109 是抬手段（非眨眼帧）
BLINK = {40, 96, 98}                        # 已知眨眼关键点


def white_blobs(a):
    """Cream 眼点：高亮低饱和小点，返回连通块质心列表（4 邻域简易 flood fill）。"""
    mask = (a[:, :, 0] > 195) & (a[:, :, 1] > 180) & (a[:, :, 2] > 155)
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    blobs = []
    for y, x in zip(*np.where(mask)):
        if seen[y, x]:
            continue
        stack = [(y, x)]
        seen[y, x] = True
        pts = []
        while stack:
            cy, cx = stack.pop()
            pts.append((cy, cx))
            for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if 4 <= len(pts) <= 3000:
            blobs.append((float(np.mean([p[1] for p in pts])) / w,
                          float(np.mean([p[0] for p in pts])) / h, len(pts)))
    return blobs


def metrics(path):
    a = np.asarray(Image.open(path).convert('RGB'), dtype=np.float32)
    h, w = a.shape[:2]
    lum = a.mean(axis=2)
    dark = lum < 60
    dr = float(dark.mean())
    db = float(a[:, :, 2][dark].mean()) if dark.any() else 0
    dR = float(a[:, :, 0][dark].mean()) if dark.any() else 1
    purple = db / max(1e-6, dR)
    blobs = white_blobs(a)
    # 暖棕色区（人物+被暖光照的地面）与上方暗紫天空的分界
    warm = (a[:, :, 0] - a[:, :, 2]) > 3.0
    ys, xs = np.where(warm)
    warm_top = float(ys.min() / h) if len(ys) else 1.0
    warm_ratio = float(warm.mean())
    # 两只眼点应处在同一水平线（正脸），侧脸时白点会一高一低或出现额外高光块
    eyes = sorted(blobs, key=lambda b: b[0])[:2]
    pair_dy = abs(eyes[0][1] - eyes[1][1]) if len(eyes) == 2 else None
    center_x = float(np.mean([b[0] for b in blobs])) if blobs else None
    return {'whiteBlobs': len(blobs), 'eyeX': round(center_x, 3) if center_x else None,
            'eyePairDY': round(pair_dy, 3) if pair_dy is not None else None,
            'darkRatio': round(dr, 3), 'purpleBias': round(purple, 3),
            'warmTopY': round(warm_top, 3), 'warmRatio': round(warm_ratio, 3),
            'centerX': round(center_x, 3) if center_x else None}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', required=True)
    ap.add_argument('--label', default='')
    ap.add_argument('--out', default=None)
    ap.add_argument('--no-fail', action='store_true')
    a = ap.parse_args()
    FR = ROOT / a.frames if not Path(a.frames).is_absolute() else Path(a.frames)
    OUT = (ROOT / a.out) if a.out else FR.parent / 'visual_check'
    OUT.mkdir(parents=True, exist_ok=True)
    rows = []
    for k in SAMPLE:
        p = FR / ('f%04d.png' % k)
        if not p.exists():
            continue
        m = metrics(p)
        m['frame'] = k
        m['isBlinkFrame'] = k in BLINK
        rows.append(m)
        print('[check] f%03d blobs=%d eyeX=%s pairDY=%s dark=%.3f warmTop=%.3f'
              % (k, m['whiteBlobs'], m['eyeX'], m['eyePairDY'], m['darkRatio'], m['warmTopY']), flush=True)
    assert rows, '没有可检查的帧'
    non_blink = [r for r in rows if not r['isBlinkFrame']]
    agg = {
        'label': a.label or FR.parent.name,
        'framesChecked': len(rows),
        'eyeX': round(float(np.mean([r['eyeX'] for r in non_blink if r['eyeX'] is not None])), 3),
        'whiteBlobsMedian': float(np.median([r['whiteBlobs'] for r in non_blink])),
        'darkRatio': round(float(np.mean([r['darkRatio'] for r in rows])), 3),
        'purpleBias': round(float(np.mean([r['purpleBias'] for r in rows])), 3),
        'warmTopY': round(float(np.mean([r['warmTopY'] for r in rows])), 3),
        'warmRatio': round(float(np.mean([r['warmRatio'] for r in rows])), 3),
        'eyePairDY': round(float(np.mean([r['eyePairDY'] for r in non_blink if r['eyePairDY'] is not None])), 3),
    }
    # 阈值在「v3 坏画面 / a6 目视确认画面」两档上标定，是回归闸门，不是审美裁判
    checks = {
        '非眨眼帧只有 2 个白色高光块（两只眼点，无穿帮亮点）': agg['whiteBlobsMedian'] == 2,
        '两眼同一水平线（正脸，不是侧脸）': agg['eyePairDY'] < .04,
        '眼点居中 0.40~0.60': .40 <= agg['eyeX'] <= .60,
        '暗调占比 >=0.85（A6 哑光黑/深梅紫）': agg['darkRatio'] >= .85,
        '上方至少 15% 是暗紫天空（不是棕地面糊满全屏）': agg['warmTopY'] >= .15,
    }
    agg['checks'] = checks
    agg['passed'] = all(checks.values())
    json.dump({'aggregate': agg, 'frames': rows},
              open(OUT / 'visual_check.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)

    # 8 帧拼版
    TW, TH = 480, 270
    sheet = Image.new('RGB', (4 * TW, 2 * (TH + 20)), 'white')
    d = ImageDraw.Draw(sheet)
    F = ImageFont.truetype(FONT, 12)
    for i, r in enumerate(rows):
        p = FR / ('f%04d.png' % r['frame'])
        im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
        x, y = (i % 4) * TW, (i // 4) * (TH + 20)
        sheet.paste(im, (x, y))
        d.text((x + 4, y + TH + 1),
               'f%03d  eyeX=%s  blobs=%d  dark=%.2f  warmTop=%.2f' % (r['frame'], r['eyeX'], r['whiteBlobs'], r['darkRatio'], r['warmTopY']),
               font=F, fill='black')
    sheet.save(OUT / 'visual_check_sheet.png')
    print('[check] %s → %s | passed=%s' % (agg['label'], OUT / 'visual_check.json', agg['passed']), flush=True)
    for k, v in checks.items():
        print('[check]   %s %s' % ('✓' if v else '✕', k), flush=True)
    return 0 if agg['passed'] or a.no_fail else 2


if __name__ == '__main__':
    raise SystemExit(main())
