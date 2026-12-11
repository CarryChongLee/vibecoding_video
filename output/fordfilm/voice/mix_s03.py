# voice/mix_s03.py —— 把第三镜三句云健旁白拼成音轨 + 生成 SRT
# 与 mix_s02.py 同逻辑：前奏 + 均匀停顿自动累加；时长按最后一句结束 + 尾留白自动算。
import json
import math
import wave

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
LEAD, GAP, TAIL = 0.5, 0.6, 0.6
WRAP = {
    's1': ('流水线不是福特发明的。',),
    's2': ('芝加哥的屠宰场，', '早就在这么干。'),
    's3': ('福特只是把它搬进了汽车厂，', '然后做到了极致。'),
}
ORDER = ['s1', 's2', 's3']

rows = {r['id']: r for r in json.load(open('voice/lines_s03.json', encoding='utf-8'))}
PLANS, at = [], LEAD
for sid in ORDER:
    PLANS.append((sid, at))
    at += rows[sid]['sec'] + GAP
TOTAL = math.ceil((at - GAP + TAIL) * 10) / 10

sr = 22050
buf = bytearray(int(sr * TOTAL) * 2)
for sid, at in PLANS:
    with wave.open(rows[sid]['wav']) as w:
        data = w.readframes(w.getnframes())
    off = int(at * sr) * 2
    buf[off:off + len(data)] = data
with wave.open('voice/narration_s03.wav', 'wb') as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(sr)
    w.writeframes(bytes(buf))
print('narration_s03.wav', TOTAL, 's')


def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')


out = []
for i, (sid, at) in enumerate(PLANS, 1):
    text = '\\N'.join(WRAP[sid])
    out.append(f'{i}\n{ts(at)} --> {ts(at + rows[sid]["sec"] - 0.06)}\n{text}\n')
open('voice/sub_s03.srt', 'w', encoding='utf-8').write('\n'.join(out))
print('sub_s03.srt', len(PLANS), 'cues')
for sid, at in PLANS:
    print(f'  {sid} {at:.2f}s + {rows[sid]["sec"]:.2f}s')
