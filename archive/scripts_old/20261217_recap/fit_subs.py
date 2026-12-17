# -*- coding: utf-8 -*-
"""【fit_subs.py】按块文本长度重设 9:16 字幕字号（subs.py 之后跑）。
原因：theme.css 不再写死 52px，改由 subs.json 每块 size 决定；默认 52px 与 1216 一致，
超长句（用户 SRT 一条 cue 20+ 字）收字号，避免横向溢出被裁边。只改 size，不动时间与文本。"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
p = os.path.join(ROOT, 'subs.json')
s = json.load(open(p, encoding='utf-8'))


def size_for(t):
    n = len(t)
    if n <= 17:
        return 52
    if n <= 20:
        return 46
    return 42


for seg in s['segments']:
    for b in seg['blocks']:
        b['size'] = size_for(b['text'])
        print(seg['id'], b['size'], len(b['text']), b['text'])

json.dump(s, open(p, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('subs.json sizes updated')
