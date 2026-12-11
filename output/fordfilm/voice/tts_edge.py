# voice/tts_edge.py —— 用 Edge 云健（zh-CN-YunjianNeural）合成旁白
# 网络：必须走本机 7897 混合端口，直连 speech.platform.bing.com 超时（被墙），
#       环境里默认的 9340 代理是坏的（502），必须显式覆盖。
# 输出：voice/clips/e_sN.mp3 → voice/clips/e_sN.wav（22050 单声道），并写 voice/lines_edge.json
import asyncio
import json
import os
import subprocess
import sys

PROXY = 'http://127.0.0.1:7897'
for k in ('HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'):
    os.environ.pop(k, None)   # 环境里的 9340 是坏代理，必须显式传 proxy 给 Communicate（ws_connect 不读 env）

import edge_tts  # noqa: E402
import imageio_ffmpeg  # noqa: E402

FF = imageio_ffmpeg.get_ffmpeg_exe()
VOICE = 'zh-CN-YunjianNeural'
PITCH = '-2Hz'
# rate 本身是相对百分比，不是字/分。用 voice/measure_rate.py 实测标定（含停顿口径，19 字样句）：
#   字/分 ≈ 213 + 2.11 × rate(%)   →   rate ≈ (目标字/分 - 213) / 2.11
# 口径必须先定死：含停顿（整条音频时长）vs 纯发音（掐掉首尾静音）差 25%，别混用。
CPM = 220.0                      # 目标：开头悬念段 220 字/分
RATE = f'{(CPM - 213) / 2.11:+.0f}%'

LINES = [
    ('s1', '一八九六年，底特律。福特造好了他的第一辆车。'),
    ('s2', '门太窄，车推不出去。'),
    ('s3', '他让人把墙拆了。'),
    ('s4', '很多年后他说，那面墙是他拆的第一样东西。'),
]
if len(sys.argv) > 1:
    RATE = sys.argv[1]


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
        mp3 = f'voice/clips/e_{sid}.mp3'
        wav = f'voice/clips/e_{sid}.wav'
        await edge_tts.Communicate(text, VOICE, rate=RATE, pitch=PITCH, proxy=PROXY).save(mp3)
        subprocess.run([FF, '-y', '-i', mp3, '-ar', '22050', '-ac', '1', wav],
                       capture_output=True, check=True)
        d = dur(wav)
        rows.append({'id': sid, 'text': text, 'wav': os.path.abspath(wav), 'sec': d})
        print(f'{sid} {d:5.2f}s  {text}')
    json.dump(rows, open('voice/lines_edge.json', 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('total', round(sum(r['sec'] for r in rows), 2), 's  rate=', RATE)


asyncio.run(main())
