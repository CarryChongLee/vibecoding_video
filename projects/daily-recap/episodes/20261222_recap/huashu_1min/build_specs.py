# -*- coding: utf-8 -*-
"""按镜头表生成 15 个 y2_vox 参数化片段 spec。
修订：去掉屏上字标签（q.text），字幕已完整承载口播文字，标签与字幕重叠且末位被裁。
仅保留真实截图 + 荧光笔/红圈/红线解释标注。片尾镜15延长到 7.5s 容纳落点句。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# (镜号, 时长, 素材, 高亮区域 [x,y,w,h] 或 None, 高亮起始秒)
SHOTS = [
    (1,  3,   's01_market_overview.jpg',   [0.08, 0.40, 0.84, 0.13], 0.5),
    (2,  3,   's01_market_overview.jpg',   [0.30, 0.29, 0.40, 0.07], 0.5),
    (3,  3,   's02_sh_index_intraday.jpg', [0.08, 0.39, 0.84, 0.15], 0.5),
    (4,  3,   's03_sh_index_daily.jpg',    [0.05, 0.34, 0.90, 0.17], 0.5),
    (5,  3,   's10_bull_bear.jpg',         [0.05, 0.16, 0.90, 0.11], 0.5),
    (6,  3,   's02_sh_index_intraday.jpg', [0.05, 0.50, 0.90, 0.09], 0.5),
    (7,  3,   's03_sh_index_daily.jpg',    [0.30, 0.34, 0.55, 0.08], 0.5),
    (8,  4,   's04_sz_index_intraday.jpg', [0.08, 0.39, 0.84, 0.16], 0.6),
    (9,  4,   's02_sh_index_intraday.jpg', [0.05, 0.26, 0.60, 0.13], 0.6),
    (10, 5,   's06_cyb_index_intraday.jpg',[0.08, 0.39, 0.84, 0.16], 0.7),
    (11, 4,   's10_bull_bear.jpg',         [0.28, 0.29, 0.64, 0.15], 0.6),
    (12, 5,   's08_cyb50_intraday.jpg',    [0.08, 0.39, 0.84, 0.16], 0.7),
    (13, 6,   's03_sh_index_daily.jpg',    [0.05, 0.32, 0.90, 0.20], 0.8),
    (14, 6,   's03_sh_index_daily.jpg',    [0.05, 0.26, 0.90, 0.22], 0.8),
    (15, 7.5, 's10_bull_bear.jpg',         [0.05, 0.76, 0.90, 0.18], 0.8),
]

for idx, dur, img, rect, at in SHOTS:
    cues = [{'at': 0.0, 'kind': 'image', 'image': f'assets/{img}'}]
    if rect:
        cues.append({'at': at, 'kind': 'highlight', 'data': {'rect': rect}})
    spec = {
        'grammar': 'y2_vox',
        'duration': dur,
        'fps': 30,
        'width': 1080,
        'height': 1920,
        'theme': 'ink',
        'cues': cues,
    }
    out = ROOT / f'镜{idx:02d}.json'
    out.write_text(json.dumps(spec, ensure_ascii=True, indent=2), encoding='utf-8')
    print(f'{out.name}: {dur}s {img}')
