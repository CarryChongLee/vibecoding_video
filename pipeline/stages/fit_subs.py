# -*- coding: utf-8 -*-
"""【fit_subs.py】按块文本长度重设 9:16 字幕字号（subs 生成之后跑）。
原因：theme.css 不写死 52px，改由 subs.json 每块 size 决定；默认 52px，
超长句（SRT 一条 cue 20+ 字）收字号，避免横向溢出被裁边。只改 size，不动时间与文本。"""
import argparse
import json
import os


def size_for(t):
    n = len(t)
    if n <= 17:
        return 52
    if n <= 20:
        return 46
    return 42


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', default='.')
    args = ap.parse_args()
    root = os.path.abspath(args.project)
    p = os.path.join(root, 'subs.json')
    s = json.load(open(p, encoding='utf-8'))
    for seg in s['segments']:
        for b in seg['blocks']:
            b['size'] = size_for(b['text'])
            print(seg['id'], b['size'], len(b['text']), b['text'])
    json.dump(s, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('subs.json sizes updated')


if __name__ == '__main__':
    main()
