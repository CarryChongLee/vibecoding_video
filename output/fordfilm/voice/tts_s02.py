# voice/tts_s02.py —— 第二镜（1913 装配线）旁白：Edge 云健
# 与 tts_edge.py 同一条链路（代理 7897 + 显式 proxy 参数），只是台词、输出文件、语速段位不同。
# 这一段在成片里属于"主体"，按 200 字/分（rate ≈ -6%）。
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
    ('s1', '一根绳子拖着底盘，在地上走。'),
    ('s2', '工人站原地，等它过来。'),
    ('s3', '十二个半小时，变成九十三分钟。'),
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
        mp3 = f'voice/clips/s2_{sid}.mp3'
        wav = f'voice/clips/s2_{sid}.wav'
        await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, proxy=PROXY).save(mp3)
        subprocess.run([FF, '-y', '-i', mp3, '-ar', '22050', '-ac', '1', wav],
                       capture_output=True, check=True)
        d = dur(wav)
        rows.append({'id': sid, 'text': text, 'wav': os.path.abspath(wav), 'sec': d})
        print(f'{sid} {d:5.2f}s  {text}')
    json.dump(rows, open('voice/lines_s02.json', 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('total', round(sum(r['sec'] for r in rows), 2), 's  rate=', RATE)


asyncio.run(main())
