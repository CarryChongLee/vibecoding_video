#!/usr/bin/env python3
"""从浅底深线分镜 PNG 提取 SVG 描线路径（真矢量中心线，非遮罩）。

原理：灰度阈值二值化 -> Zhang-Suen 细化到单像素骨架 -> 端点/分叉跟踪成折线
-> Douglas-Peucker 简化 -> 输出 SVG path 字符串。供 Remotion PathDraw 逐笔描线。

用法：
    python extract_svg_paths.py <png> [--threshold 200] [--epsilon 1.6]
                                [--min-len 6] [--out <json>] [--preview <svg>]

输出 JSON：
    {"viewBox": "0 0 W H", "w": W, "h": H, "paths": ["M ... L ...", ...], "stats": {...}}
"""
import argparse
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def zhang_suen(img: np.ndarray) -> np.ndarray:
    """Zhang-Suen 细化。img: 0/1 uint8，1=前景线条。返回单像素骨架。"""
    p = np.pad(img.astype(np.uint8), 1, mode='constant')
    seq = None
    while True:
        removed = 0
        for step in (1, 2):
            P1 = p[1:-1, 1:-1]
            P2 = p[:-2, 1:-1]; P3 = p[:-2, 2:]; P4 = p[1:-1, 2:]; P5 = p[2:, 2:]
            P6 = p[2:, 1:-1]; P7 = p[2:, :-2]; P8 = p[1:-1, :-2]; P9 = p[:-2, :-2]
            B = P2 + P3 + P4 + P5 + P6 + P7 + P8 + P9
            seq = [(P2, P3), (P3, P4), (P4, P5), (P5, P6),
                   (P6, P7), (P7, P8), (P8, P9), (P9, P2)]
            A = np.zeros_like(P1, dtype=np.uint8)
            for a, b in seq:
                A += ((a == 0) & (b == 1)).astype(np.uint8)
            base = (P1 > 0) & (B >= 2) & (B <= 6) & (A == 1)
            if step == 1:
                m = base & (P2 * P4 * P6 == 0) & (P4 * P6 * P8 == 0)
            else:
                m = base & (P2 * P4 * P8 == 0) & (P2 * P6 * P8 == 0)
            core = p[1:-1, 1:-1]
            core[m] = 0
            removed += int(m.sum())
        if removed == 0:
            break
    return p[1:-1, 1:-1]


def trace_paths(skel: np.ndarray) -> list[list[tuple[int, int]]]:
    """从骨架跟踪折线。返回 [(y,x), ...] 列表。端点起、分叉止、闭合环兜底。"""
    ys, xs = np.where(skel > 0)
    pts = {(int(y), int(x)) for y, x in zip(ys, xs)}

    def nbrs(p):
        y, x = p
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy == 0 and dx == 0:
                    continue
                q = (y + dy, x + dx)
                if q not in pts:
                    continue
                # 对角边若存在共同正交邻居则冗余，跳过以消除 8-邻域的三角捷径
                if dy != 0 and dx != 0:
                    if (y + dy, x) in pts or (y, x + dx) in pts:
                        continue
                yield q

    used: set[tuple[tuple[int, int], tuple[int, int]]] = set()
    paths: list[list[tuple[int, int]]] = []

    def walk(start):
        path = [start]
        prev = None
        cur = start
        while True:
            ns = [n for n in nbrs(cur) if n != prev]
            if not ns:
                break
            unused = [n for n in ns if tuple(sorted((cur, n))) not in used]
            cand = unused if unused else ns
            if prev is not None:
                dy, dx = cur[0] - prev[0], cur[1] - prev[1]

                def straightness(n):
                    my, mx = n[0] - cur[0], n[1] - cur[1]
                    dot = dy * my + dx * mx
                    norm = (dy * dy + dx * dx) ** 0.5 * (my * my + mx * mx) ** 0.5
                    return dot / norm if norm else 0.0

                cand = sorted(cand, key=straightness, reverse=True)
            nxt = cand[0]
            edge = tuple(sorted((cur, nxt)))
            if edge in used:
                break
            used.add(edge)
            path.append(nxt)
            prev, cur = cur, nxt
        return path

    endpoints = [p for p in pts if sum(1 for _ in nbrs(p)) == 1]
    for ep in endpoints:
        w = walk(ep)
        if len(w) >= 2:
            paths.append(w)

    for p0 in list(pts):
        if any(tuple(sorted((p0, n))) not in used for n in nbrs(p0)):
            w = walk(p0)
            if len(w) >= 2:
                paths.append(w)
    return paths


def _dist_pt_seg(p, a, b):
    px, py = p[1], p[0]
    ax, ay = a[1], a[0]
    bx, by = b[1], b[0]
    dx, dy = bx - ax, by - ay
    if dx == 0 and dy == 0:
        return ((px - ax) ** 2 + (py - ay) ** 2) ** 0.5
    t = max(0.0, min(1.0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    cx, cy = ax + t * dx, ay + t * dy
    return ((px - cx) ** 2 + (py - cy) ** 2) ** 0.5


def rdp(points: list[tuple[int, int]], eps: float) -> list[tuple[int, int]]:
    if len(points) <= 2:
        return points
    a, b = points[0], points[-1]
    maxd, idx = 0.0, 0
    for i, p in enumerate(points[1:-1], 1):
        d = _dist_pt_seg(p, a, b)
        if d > maxd:
            maxd, idx = d, i
    if maxd > eps:
        return rdp(points[:idx + 1], eps)[:-1] + rdp(points[idx:], eps)
    return [a, b]


def to_svg(points: list[tuple[int, int]]) -> str:
    if len(points) < 2:
        return ''
    # (y,x) -> SVG (x,y)
    chunks = [f'M {points[0][1]} {points[0][0]}']
    chunks += [f'L {y_x[1]} {y_x[0]}' for y_x in points[1:]]
    return ' '.join(chunks)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument('png', type=str)
    ap.add_argument('--threshold', type=int, default=200)
    ap.add_argument('--epsilon', type=float, default=1.6)
    ap.add_argument('--min-len', type=int, default=6)
    ap.add_argument('--out', type=str, default='')
    ap.add_argument('--preview', type=str, default='')
    args = ap.parse_args()

    im = Image.open(args.png).convert('L')
    w, h = im.size
    gray = np.asarray(im)
    binary = (gray < args.threshold).astype(np.uint8)
    dark = int(binary.sum())

    skel = zhang_suen(binary)
    skel_px = int(skel.sum())
    paths = trace_paths(skel)
    simplified = []
    for p in paths:
        s = rdp(p, args.epsilon)
        if len(s) >= 2:
            simplified.append(s)
    d_list = [to_svg(s) for s in simplified]
    d_list = [d for d in d_list if d]

    stats = {
        'size': [w, h],
        'threshold': args.threshold,
        'dark_px': dark,
        'dark_ratio': round(dark / (w * h), 5),
        'skeleton_px': skel_px,
        'raw_paths': len(paths),
        'paths': len(d_list),
        'points_total': sum(len(s) for s in simplified),
        'paths_json_bytes': len(json.dumps(d_list, ensure_ascii=False).encode('utf-8')),
    }

    result = {
        'viewBox': f'0 0 {w} {h}',
        'w': w,
        'h': h,
        'paths': d_list,
        'stats': stats,
    }

    if args.out:
        Path(args.out).write_text(json.dumps(result, ensure_ascii=False), encoding='utf-8')
    if args.preview:
        body = '\n'.join(
            f'<path d="{d}" fill="none" stroke="#1F1A17" stroke-width="2" '
            f'stroke-linecap="round" stroke-linejoin="round"/>' for d in d_list
        )
        svg = (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" '
               f'width="{w}" height="{h}"><rect width="{w}" height="{h}" '
               f'fill="#F1E8D8"/>{body}</svg>')
        Path(args.preview).write_text(svg, encoding='utf-8')

    print(json.dumps(stats, ensure_ascii=False, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
