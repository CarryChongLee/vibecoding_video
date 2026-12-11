# voice/measure_rate.py —— 标定云健的 rate 参数到底对应多少「字/分钟」
# 目的：rate 是相对百分比（+0%），不是字/分；但可以用实测把两者对上。
# 口径两种：
#   含停顿 = 整条音频时长（句读、句首句尾静音都算）—— 接近人耳"这段念得挺快/慢"的直觉
#   纯发音 = 掐掉首尾静音后的时长 —— 反映声带真实吐字速度
import asyncio
import array
import os
import subprocess
import wave

import imageio_ffmpeg

for k in ('HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'http_proxy', 'https_proxy', 'all_proxy'):
    os.environ.pop(k, None)
import edge_tts  # noqa: E402

FF = imageio_ffmpeg.get_ffmpeg_exe()
PROXY = 'http://127.0.0.1:7897'
TEXT = '一八九六年，底特律。福特造好了他的第一辆车。'
CHARS = 19          # 汉字数，标点不计
RATES = ['-24%', '-16%', '-8%', '+0%', '+8%', '+16%', '+24%']


def voiced_span(p):
    """掐掉首尾静音后的有声时长（秒）"""
    with wave.open(p) as w:
        sr, n = w.getframerate(), w.getnframes()
        a = array.array('h', w.readframes(n))
    peak = max(1, max(abs(x) for x in a))
    thr = peak * 0.02
    first = next((i for i, x in enumerate(a) if abs(x) > thr), 0)
    last = next((i for i in range(len(a) - 1, -1, -1) if abs(a[i]) > thr), 0)
    return (last - first) / sr


def dur(p):
    out = subprocess.run([FF, '-i', p], capture_output=True, text=True, errors='ignore').stderr
    for line in out.splitlines():
        if 'Duration:' in line:
            t = line.split('Duration:')[1].split(',')[0].strip()
            h, m, s = t.split(':')
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


async def main():
    os.makedirs('voice/clips/cal', exist_ok=True)
    print(f'{"rate":>6} {"总长":>7} {"有声":>7} {"含停顿字/分":>11} {"纯发音字/分":>11}')
    rows = []
    for r in RATES:
        mp3 = f'voice/clips/cal/{r.replace("%", "").replace("+", "p").replace("-", "m")}.mp3'
        wav = mp3[:-4] + '.wav'
        await edge_tts.Communicate(TEXT, 'zh-CN-YunjianNeural', rate=r, proxy=PROXY).save(mp3)
        subprocess.run([FF, '-y', '-i', mp3, '-ar', '22050', '-ac', '1', wav],
                       capture_output=True, check=True)
        d, v = dur(wav), voiced_span(wav)
        a, b = CHARS / d * 60, CHARS / v * 60
        rows.append((r, d, v, a, b))
        print(f'{r:>6} {d:7.2f} {v:7.2f} {a:11.0f} {b:11.0f}')
    # 线性拟合：把「含停顿字/分」换算回 rate（两点足够，用最小二乘更稳）
    xs = [float(r.strip('%')) for r, *_ in rows]
    ys = [a for *_, a, _ in rows]
    n = len(xs)
    mx, my = sum(xs) / n, sum(ys) / n
    k = sum((x - mx) * (y - my) for x, y in zip(xs, ys)) / sum((x - mx) ** 2 for x in xs)
    b0 = my - k * mx
    print(f'\n拟合：字/分 ≈ {b0:.0f} + {k:.2f} × rate(%)')
    for target in (190, 200, 220, 240):
        print(f'  {target} 字/分 → rate ≈ {(target - b0) / k:+.0f}%')


asyncio.run(main())
