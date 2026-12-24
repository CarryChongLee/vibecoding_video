# -*- coding: utf-8 -*-
"""从 SRT 生成显式 1080x1920 ASS 字幕，控制在底部安全区。"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
srt = (ROOT / 'subs.srt').read_text(encoding='utf-8-sig')
blocks = re.split(r'\n\s*\n', srt.strip())

def parse_ts(s):
    h, m, rest = s.split(':')
    sec, ms = rest.split(',')
    return int(h) * 3600 + int(m) * 60 + int(sec) + int(ms) / 1000

def ass_ts(t):
    h = int(t // 3600)
    m = int((t % 3600) // 60)
    s = int(t % 60)
    cs = int(round((t - int(t)) * 100))
    return f'{h}:{m:02d}:{s:02d}.{cs:02d}'

header = """[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,Microsoft YaHei,46,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,-1,0,0,0,100,100,0,0,1,3,0,2,60,60,110,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

lines = [header]
count = 0
for b in blocks:
    rows = [r.strip() for r in b.splitlines() if r.strip()]
    if len(rows) < 3:
        continue
    m = re.search(r'(\d+:\d+:\d+,\d+)\s*-->\s*(\d+:\d+:\d+,\d+)', rows[1])
    if not m:
        continue
    a, z = parse_ts(m.group(1)), parse_ts(m.group(2))
    if a >= 62.5:
        break
    z = min(z, 62.5)
    text = ''.join(rows[2:]).replace('{', '').replace('}', '')
    lines.append(f'Dialogue: 0,{ass_ts(a)},{ass_ts(z)},Default,,0,0,0,,{text}\n')
    count += 1

(ROOT / 'subs.ass').write_text(''.join(lines), encoding='utf-8')
print(f'ASS written: {count} cues')

