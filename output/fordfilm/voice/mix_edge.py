# voice/mix_edge.py —— 把云健四句拼成一条旁白轨，并生成 SRT
# 时长实测（rate=-4%）：s1 5.59 / s2 3.05 / s3 2.50 / s4 4.90，总 16.04s，片子 19s。
import json
import os
import subprocess
import wave

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
# 时间轴不再写死：改了语速就得重排，否则间隙被撑到 1 秒。按「前奏 + 均匀句间停顿」自动累加。
LEAD, GAP = 0.55, 0.62
WRAP = {
    's1': ('一八九六年，底特律。', '福特造好了他的第一辆车。'),
    's2': ('门太窄，车推不出去。', None),
    's3': ('他让人把墙拆了。', None),
    's4': ('很多年后他说，那面墙', '是他拆的第一样东西。'),
}

rows = {r['id']: r for r in json.load(open('voice/lines_edge.json', encoding='utf-8'))}
ORDER = ['s1', 's2', 's3', 's4']
PLANS, at = [], LEAD
for sid in ORDER:
    PLANS.append((sid, at))
    at += rows[sid]['sec'] + GAP

# ---- 拼轨 ----
sr = 22050
total = 19.0
buf = bytearray(int(sr * total) * 2)
for sid, at in PLANS:
    with wave.open(rows[sid]['wav']) as w:
        data = w.readframes(w.getnframes())
    off = int(at * sr) * 2
    buf[off:off + len(data)] = data
with wave.open('voice/narration.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes(bytes(buf))
print('narration.wav', total, 's')


# ---- SRT ----
def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')


out = []
for i, (sid, at) in enumerate(PLANS, 1):
    a, b = WRAP[sid]
    text = a if b is None else f'{a}\\N{b}'
    out.append(f'{i}\n{ts(at)} --> {ts(at + rows[sid]["sec"] - 0.06)}\n{text}\n')
open('voice/sub.srt', 'w', encoding='utf-8').write('\n'.join(out))
print('sub.srt', len(PLANS), 'cues')
