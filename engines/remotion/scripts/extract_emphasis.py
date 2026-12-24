#!/usr/bin/env python3
"""读 emphasis.json 的 region 定义 + 句子 PNG，复用 batch_linework.extract 生成 linework v2。

v2 = 原 linework 格式 + regions（按路径质心矩形分区，paths 为 main 的子集，可多归属）。
保留 main 使旧 LineArtShot 无需改动即可渲染。输出同时落 data/linework/sentences/ 与
assets/linework/sentences/（后者由 sync_assets.py 默认同步到 public）。

启动前强校验：entry.fromFrame/toFrame 必须与 props.json 对应 scene 严格一致；
sceneId 数字与 sentence 一致；PNG 必须为 1080x1920（viewBox 与 region 坐标同空间）。
失败即报错不出数据。

用法：
    python extract_emphasis.py --ids s009,s012,s137
"""
import argparse
import json
import re
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).parent))
import batch_linework as B

DEFAULT_EPISODE = r'd:\今日头条\projects\china-industry-map\episodes\yichang'
EXPECTED_SIZE = (1080, 1920)


def path_centroid(d: str):
    """解析 SVG 折线取顶点均值作为质心；坐标空间即 PNG 像素空间。"""
    nums = [int(n) for n in re.findall(r'-?\d+', d)]
    points = [(nums[i], nums[i + 1]) for i in range(0, len(nums) - 1, 2)]
    if not points:
        return None
    x = sum(p[0] for p in points) / len(points)
    y = sum(p[1] for p in points) / len(points)
    return x, y


def region_key(motion: dict, counts: dict) -> str:
    """语义短名：flow->river / grow->skyline / draw->arrow(sequential->chain) / dim->focus。"""
    kind = motion.get('kind')
    if kind == 'draw' and motion.get('sequential'):
        base = 'chain'
    else:
        base = {
            'flow': 'river',
            'grow': 'skyline',
            'draw': 'arrow',
            'dim': 'focus',
            'pushIn': 'paper',
        }.get(kind, 'region')
    index = counts.get(base, 0)
    counts[base] = index + 1
    return base if index == 0 else f'{base}{index + 1}'


def rect_list(rect: dict) -> list:
    return [rect['x'], rect['y'], rect['w'], rect['h']]


def validate(emphasis: dict, props: dict, ids: list) -> None:
    """帧号/句号/坐标空间强校验，不一致直接抛错。"""
    if emphasis.get('coordSpace') != 'viewbox:0 0 1080 1920':
        raise ValueError('coordSpace 必须为 viewbox:0 0 1080 1920')
    scenes = {scene['id']: scene for scene in props.get('scenes', [])}
    for entry in emphasis.get('entries', []):
        if entry['sceneId'] not in ids:
            continue
        scene = scenes.get(entry['sceneId'])
        if scene is None:
            raise ValueError(f'props.json 缺 scene {entry["sceneId"]}')
        if scene.get('fromFrame') != entry['fromFrame'] or scene.get('toFrame') != entry['toFrame']:
            raise ValueError(
                f'帧号不一致 {entry["sceneId"]}: emphasis '
                f'[{entry["fromFrame"]},{entry["toFrame"]}) vs props '
                f'[{scene.get("fromFrame")},{scene.get("toFrame")})'
            )
        if int(entry['sceneId'][1:]) != entry['sentence']:
            raise ValueError(f'句号与 sceneId 不一致：{entry["sceneId"]}')


def build_v2(png: Path, entry: dict, args) -> dict:
    """复用 batch_linework.extract 算 main，再按 focus/motion 的 rect 分配质心子集。"""
    data = B.extract(
        png,
        threshold=args.threshold,
        epsilon=args.epsilon,
        min_len=args.min_len,
        max_main=args.max_main,
    )
    with Image.open(png) as image:
        if image.size != EXPECTED_SIZE:
            raise ValueError(f'{png.name} 尺寸 {image.size} != {EXPECTED_SIZE}')

    regions = {
        'focus': {'rect': rect_list(entry['focus']['region']), 'paths': []},
    }
    counts = {}
    for motion in entry.get('motions', []):
        rect = motion.get('region')
        if not rect:
            continue
        key = region_key(motion, counts)
        if key in regions:
            continue  # dim 与 focus.region 同区，复用 focus 键，不重复分配
        regions[key] = {'rect': rect_list(rect), 'paths': []}

    for d in data['main']:
        centre = path_centroid(d)
        if centre is None:
            continue
        cx, cy = centre
        for spec in regions.values():
            x, y, w, h = spec['rect']
            if x <= cx <= x + w and y <= cy <= y + h:
                spec['paths'].append(d)

    data['regions'] = regions
    return data


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('--episode', default=DEFAULT_EPISODE)
    ap.add_argument('--emphasis', default='', help='默认 <episode>/data/emphasis.json')
    ap.add_argument('--props', default='', help='默认 <episode>/props.json')
    ap.add_argument('--ids', default='s009,s012,s137', help='逗号分隔的 sceneId')
    ap.add_argument('--threshold', type=int, default=B.THRESHOLD)
    ap.add_argument('--epsilon', type=float, default=B.EPSILON)
    ap.add_argument('--min-len', type=int, default=B.MIN_LEN)
    ap.add_argument('--max-main', type=int, default=B.MAX_MAIN)
    args = ap.parse_args()
    args.ids = [part.strip() for part in args.ids.split(',') if part.strip()]

    root = Path(args.episode)
    emphasis_path = Path(args.emphasis) if args.emphasis else root / 'data' / 'emphasis.json'
    props_path = Path(args.props) if args.props else root / 'props.json'
    emphasis = json.loads(emphasis_path.read_text(encoding='utf-8'))
    props = json.loads(props_path.read_text(encoding='utf-8'))
    validate(emphasis, props, args.ids)

    out_data = root / 'data' / 'linework' / 'sentences'
    out_assets = root / 'assets' / 'linework' / 'sentences'
    out_data.mkdir(parents=True, exist_ok=True)
    out_assets.mkdir(parents=True, exist_ok=True)

    entries = {entry['sceneId']: entry for entry in emphasis['entries']}
    for scene_id in args.ids:
        entry = entries.get(scene_id)
        if entry is None:
            raise ValueError(f'emphasis.json 缺条目：{scene_id}')
        png = root / 'assets' / 'sentences' / f'{scene_id}.png'
        if not png.exists():
            raise FileNotFoundError(png)
        data = build_v2(png, entry, args)
        text = json.dumps(data, ensure_ascii=False)
        (out_data / f'{scene_id}.json').write_text(text, encoding='utf-8')
        (out_assets / f'{scene_id}.json').write_text(text, encoding='utf-8')
        region_info = ', '.join(
            f'{key}={len(spec["paths"])}' for key, spec in data['regions'].items()
        )
        print(f'{scene_id}: viewBox={data["viewBox"]} main={data["mainCount"]} '
              f'all={data["allCount"]} regions[{region_info}]')
        # 分区 0 路径 = motion.region 坐标错位（种子值待校准）；必须显式告警，不再静默兜底。
        empty = [
            f'{key}{spec["rect"]}' for key, spec in data['regions'].items() if not spec['paths']
        ]
        if empty:
            print(f'WARN {scene_id}: 以下分区 0 路径，坐标可能错位，请校准 emphasis.json：'
                  f'{"; ".join(empty)}')
    print(f'done: {len(args.ids)} emphasis linework v2 files')
    return 0


if __name__ == '__main__':
    sys.exit(main())
