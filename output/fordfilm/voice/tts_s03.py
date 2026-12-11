# voice/tts_s03.py —— 第三镜（芝加哥屠宰场）旁白：Edge 云健
# 与 tts_s02.py 同一条链路（代理 7897 + 显式 proxy 参数），语速 200 字/分。
import asyncio
import json
import os
import subprocess

PROXY = 'http://127.0.0.1:7897'
for k in ('HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'):
    os.environ.pop(k, None)

import edge_tts  # noqa: E402
import imageio_ffmpeg  # noqa: E402

FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = 'zh-CN-YunjianNeural'
PITCH = '-2Hz'
CPM = 200.0
RATE = f'{(CPM - 213) / 2.11:+.0f}%'

LINES = [
    ('s1', '流水线不是福特发明的。'),
    ('s2', '芝加哥的屠宰场，早就在这么干。'),
    ('s3', '福特只是把它搬进了汽车厂，然后做到了极致。'),
]


def dur(p):
    out = subprocess.run([FF, '-i', p], capture_output=True, text=True, errors='ignore').stderr
    for line in out.splitlines():
        if 'Duration:' in line:
            t = line.split('Duration:')[1].split(',')[0].strip()
            h, m, s = t.split(':')
            return round(int(h) * 3600 + int(m) * 60 + float(s), 3)
    return 0.0


async def main():
    os.makedirs('voice/clips', exist_ok=True)
    rows = []
    for sid, text in LINES:
        mp3 = f'voice/clips/s3_{sid}.mp3'
        wav = f'voice/clips/s3_{sid}.wav'
        await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, proxy=PROXY).save(mp3)
        subprocess.run([FF, '-y', '-i', mp3, '-ar', '22050', '-ac', '1', wav],
                       capture_output=True, check=True)
        d = dur(wav)
        rows.append({'id': sid, 'text': text, 'wav': os.path.abspath(wav), 'sec': d})
        print(f'{sid} {d:5.2f}s  {text}')
    json.dump(rows, open('voice/lines_s03.json', 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('total', round(sum(r['sec'] for r in rows), 2), 's  rate=', RATE)


asyncio.run(main())
