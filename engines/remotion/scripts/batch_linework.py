#!/usr/bin/env python3
"""批量从分镜 PNG 提取主轮廓描线，输出 LineArtShot 需要的 JSON 格式。

复用 extract_svg_paths 的骨架算法，按 path 像素长度筛主轮廓（>= min-len），
输出 {viewBox, w, h, main, mainCount, allCount} 到期私有 assets/linework 与 data/linework。
动效只画主轮廓，细节留给原图淡入，避免短枝碎裂。

参数化（向后兼容）：
    python batch_linework.py                                      # 旧行为：shot01..shot15 -> linework/
    python batch_linework.py --pattern s### --input-dir sentences \
        --subdir sentences --ids s009,s012,s137                   # 打样三张 -> linework/sentences/
"""
import argparse
import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import extract_svg_paths as E

DEFAULT_EPISODE = r'd:\今日头条\projects\china-industry-map\episodes\yichang'
THRESHOLD = 200
EPSILON = 1.6
MIN_LEN = 40
MAX_MAIN = 220


def path_len(d: str) -> float:
    nums = [int(n) for n in re.findall(r'-?\d+', d)]
    pts = [(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]
    return sum(
        ((pts[i][0] - pts[i - 1][0]) ** 2 + (pts[i][1] - pts[i - 1][1]) ** 2) ** 0.5
        for i in range(1, len(pts))
    )


def extract(
    png: Path,
    threshold: int = THRESHOLD,
    epsilon: float = EPSILON,
    min_len: int = MIN_LEN,
    max_main: int = MAX_MAIN,
) -> dict:
    """从单张 PNG 提取主轮廓；供 extract_emphasis.py 直接复用。"""
    im = Image.open(png).convert('L')
    w, h = im.size
    binary = (np.asarray(im) < threshold).astype(np.uint8)
    skel = E.zhang_suen(binary)
    paths = E.trace_paths(skel)
    simplified = [E.rdp(p, epsilon) for p in paths]
    d_list = [E.to_svg(s) for s in simplified]
    d_list = [d for d in d_list if d]
    lens = [(d, path_len(d)) for d in d_list]
    mains = [d for d, length in lens if length >= min_len]
    mains.sort(key=lambda d: path_len(d), reverse=True)
    mains = mains[:max_main]
    return {
        'viewBox': f'0 0 {w} {h}',
        'w': w,
        'h': h,
        'main': mains,
        'mainCount': len(mains),
        'allCount': len(d_list),
    }


def names_from_pattern(pattern: str, count: int, ids: str = '') -> list:
    """shot## -> shot01..shot15；s### -> s001..s163；--ids 可再过滤。"""
    match = re.match(r'^(.*?)(#+)(.*)$', pattern)
    if not match:
        names = [pattern]
    else:
        prefix, hashes, suffix = match.group(1), match.group(2), match.group(3)
        width = len(hashes)
        names = [f'{prefix}{i:0{width}d}{suffix}' for i in range(1, max(1, count) + 1)]
    if ids:
        wanted = {part.strip() for part in ids.split(',') if part.strip()}
        names = [name for name in names if name in wanted]
    return names


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--episode', default=DEFAULT_EPISODE, help='期目录（默认宜昌）')
    ap.add_argument('--pattern', default='shot##', help='文件名模式，# 为序号占位')
    ap.add_argument('--count', type=int, default=15, help='序号上限（s### 用 163）')
    ap.add_argument('--input-dir', default='storyboard', help='assets/ 下的分镜子目录')
    ap.add_argument('--subdir', default='', help='输出子目录，如 sentences/；空串保持旧行为')
    ap.add_argument('--ids', default='', help='逗号分隔的过滤列表，如 s009,s012,s137')
    ap.add_argument('--threshold', type=int, default=THRESHOLD)
    ap.add_argument('--epsilon', type=float, default=EPSILON)
    ap.add_argument('--min-len', type=int, default=MIN_LEN)
    ap.add_argument('--max-main', type=int, default=MAX_MAIN)
    args = ap.parse_args()

    root = Path(args.episode)
    source = root / 'assets' / args.input_dir
    out_assets = root / 'assets' / 'linework' / args.subdir
    out_data = root / 'data' / 'linework' / args.subdir
    out_assets.mkdir(parents=True, exist_ok=True)
    out_data.mkdir(parents=True, exist_ok=True)

    rows = []
    for name in names_from_pattern(args.pattern, args.count, args.ids):
        png = source / f'{name}.png'
        if not png.exists():
            print(f'MISSING {png}')
            continue
        data = extract(
            png,
            threshold=args.threshold,
            epsilon=args.epsilon,
            min_len=args.min_len,
            max_main=args.max_main,
        )
        text = json.dumps(data, ensure_ascii=False)
        (out_assets / f'{name}.json').write_text(text, encoding='utf-8')
        (out_data / f'{name}.json').write_text(text, encoding='utf-8')
        rows.append((name, data['mainCount'], data['allCount']))
    for name, main_count, all_count in rows:
        print(f'{name}: main={main_count} all={all_count}')
    print(f'done: {len(rows)} shots')
    return 0


if __name__ == '__main__':
    sys.exit(main())
