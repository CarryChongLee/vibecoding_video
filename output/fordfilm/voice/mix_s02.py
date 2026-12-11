# voice/mix_s02.py —— 把第二镜三句云健旁白拼成音轨 + 生成 SRT
# 与 mix_edge.py 同一套逻辑：前奏 + 均匀停顿自动累加，语速改了不用手改时间轴。
import json
import wave

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
LEAD, GAP = 0.5, 0.6
WRAP = {
    's1': ('一根绳子拖着底盘，', '在地上走。'),
    's2': ('工人站原地，', '等它过来。'),
    's3': ('十二个半小时，', '变成九十三分钟。'),
}
TOTAL = 13.0

rows = {r['id']: r for r in json.load(open('voice/lines_s02.json', encoding='utf-8'))}
ORDER = ['s1', 's2', 's3']
PLANS, at = [], LEAD
for sid in ORDER:
    PLANS.append((sid, at))
    at += rows[sid]['sec'] + GAP

sr = 22050
buf = bytearray(int(sr * TOTAL) * 2)
for sid, at in PLANS:
    with wave.open(rows[sid]['wav']) as w:
        data = w.readframes(w.getnframes())
    off = int(at * sr) * 2
    buf[off:off + len(data)] = data
with wave.open('voice/narration_s02.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes(bytes(buf))
print('narration_s02.wav', TOTAL, 's')


def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')


out = []
for i, (sid, at) in enumerate(PLANS, 1):
    a, b = WRAP[sid]
    out.append(f'{i}\n{ts(at)} --> {ts(at + rows[sid]["sec"] - 0.06)}\n{a}\\N{b}\n')
open('voice/sub_s02.srt', 'w', encoding='utf-8').write('\n'.join(out))
print('sub_s02.srt', len(PLANS), 'cues')
for sid, at in PLANS:
    print(f'  {sid} {at:.2f}s + {rows[sid]["sec"]:.2f}s')
