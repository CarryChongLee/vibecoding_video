# -*- coding: utf-8 -*-
"""把期私有地图数据 + 真实 SRT 字幕拼成 DreameMapDemo 独立原型的 props.json（不改主样片 props）。"""
import json
from pathlib import Path

EP = Path(r'D:\今日头条\projects\general-commentary\episodes\20261223-zhuimi-yuhao')
OUT = EP / 'out/prototype'
OUT.mkdir(parents=True, exist_ok=True)

map_data = json.loads((EP / 'data/world_map_paths.json').read_text(encoding='utf-8'))
points_data = json.loads((EP / 'data/dreame_map_points.json').read_text(encoding='utf-8'))
sources = json.loads((EP / 'data/map_demo_sources.json').read_text(encoding='utf-8'))
align = json.loads((EP / 'data/align.json').read_text(encoding='utf-8'))
pin_svg = EP / 'assets/photos/dreame_pin.svg'
icon_svg = pin_svg.read_text(encoding='utf-8') if pin_svg.exists() else None

fps = 30
duration = 150
# s025 在 align 的句首帧 4770，此处 150 帧原型对应 s025 的 5 秒窗口
shift = next(s['fromFrame'] for s in align['sentences'] if s['id'] == 's025')
captions = []
for c in align['cues']:
    f0 = c['fromFrame'] - shift
    f1 = c['toFrame'] - shift
    if f1 <= 0 or f0 >= duration:
        continue
    captions.append({
        'text': c['text'],
        'startMs': max(0, c['startMs'] - round(shift * 1000 / fps)),
        'endMs': min(round(duration * 1000 / fps), c['endMs'] - round(shift * 1000 / fps)),
        'fromFrame': max(0, f0),
        'toFrame': min(duration, f1),
    })

demo_props = {
    'theme': 'paper',
    'brand': '商业观察',
    'fps': fps,
    'durationInFrames': duration,
    'width': 1080,
    'height': 1920,
    'captions': captions,
    'map': {
        'viewBox': map_data['viewBox'],
        'countries': map_data['countries'],
    },
    'points': points_data['points'],
    'claim': points_data['claim'],
    'disclaimer': points_data['disclaimer'],
    'iconSvg': icon_svg,
}

out_path = OUT / 'dreame_map_demo_props.json'
out_path.write_text(json.dumps(demo_props, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('wrote', out_path, 'size', out_path.stat().st_size, 'countries', len(map_data['countries']),
      'points', len(points_data['points']), 'captions', len(captions), 'iconSvg', bool(icon_svg))
