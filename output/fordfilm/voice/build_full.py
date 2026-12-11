# voice/build_full.py —— 按新 script.md 全片配音（edge-tts 云健，200 字/分）
# 合成 20 段台词 → 按 9 镜拼音轨 + SRT，输出 voice/full/。
import asyncio
import json
import math
import os
import subprocess
import wave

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
LEAD, GAP, TAIL = 0.5, 0.55, 0.5

# (id, 台词原文含 / 换气符, 镜号)
CUES = [
    ('c01', '高考结束那天，/ 爸妈送你一张，/ 去南方工厂的单程票。', 'A'),
    ('c02', '你站上流水线，/ 一天拧三千个螺丝。', 'A'),
    ('c03', '你大概会想：/ 这种活法，/ 是谁发明的？', 'A'),
    ('c04', '答案在一九一三年，/ 底特律，/ 高地公园工厂。', 'B'),
    ('c05', '在那之前，/ 装一辆T型车，/ 要十二个半小时的人工。', 'B'),
    ('c06', '工人不是不会干。/ 时间全花在，/ 找零件、搬零件上。', 'B'),
    ('c07', '福特只改了一件事：/ 让人站着不动，/ 用一根绳子，/ 把底盘拖到工人面前。', 'C'),
    ('c08', '一九一四年初，/ 十二个半小时，/ 压成了九十三分钟。', 'C'),
    ('c09', '这办法不是福特首创，/ 灵感来自，/ 芝加哥的屠宰场。', 'D'),
    ('c10', '但这条线有代价。/ 一九一三年，/ 为了留住一万四千个工人，/ 福特招了五万多人。', 'E'),
    ('c11', '一九一四年一月，/ 他给符合条件的工人，/ 开出日薪五美元，/ 比同行高出一倍多。', 'E'),
    ('c12', '不是发善心，/ 是要把人留住。', 'E'),
    ('c13', '这套办法，/ 叫福特主义：/ 把活拆成小块，/ 不用手艺，/ 也能上手。', 'F'),
    ('c14', 'T型车的价格，/ 从八百五十美元，/ 降到不足三百。/ 十九年，/ 造了一千五百多万辆。', 'G1'),
    ('c15', '汽车第一次，/ 从富人的玩具，/ 变成普通人家的工具。', 'G1'),
    ('c16', '一九二七年，/ 第一千五百万辆T型车，/ 驶出高地公园工厂，/ 成了它的象征性终点。', 'G2'),
    ('c17', '但那套办法，/ 没停。', 'G2'),
    ('c18', '它进了电子厂，/ 进了芯片厂的洁净间，/ 进了你拆快递时，/ 那条传送带。', 'G2'),
    ('c19', '福特真正造出来的，/ 不是车。/ 是一种活法：/ 把一件事，拆成一百件，/ 让每个人，只做一件。', 'H'),
    ('c20', '所以回到开头那个问题：/ 你是那个拆事的人，/ 还是那件事里，/ 一百件之一？', 'H'),
]

SHOTS = ['A', 'B', 'C', 'D', 'E', 'F', 'G1', 'G2', 'H']


def dur(p):
    out = subprocess.run([FF, '-i', p], capture_output=True, text=True, errors='ignore').stderr
    for line in out.splitlines():
        if 'Duration:' in line:
            t = line.split('Duration:')[1].split(',')[0].strip()
            h, m, s = t.split(':')
            return round(int(h) * 3600 + int(m) * 60 + float(s), 3)
    return 0.0


def ts(t):
    h, m, s = int(t // 3600), int(t % 3600 // 60), t % 60
    return f'{h:02d}:{m:02d}:{s:06.3f}'.replace('.', ',')


async def main():
    os.makedirs('voice/full', exist_ok=True)
    rows = {}
    for cid, text, _shot in CUES:
        tts_text = text.replace('/', '').replace('  ', '')
        mp3 = f'voice/full/{cid}.mp3'
        wav = f'voice/full/{cid}.wav'
        if not os.path.exists(wav):
            await edge_tts.Communicate(tts_text, VOICE, rate=RATE, pitch=PITCH, proxy=PROXY).save(mp3)
            subprocess.run([FF, '-y', '-i', mp3, '-ar', '22050', '-ac', '1', wav],
                           capture_output=True, check=True)
        d = dur(wav)
        rows[cid] = {'id': cid, 'text': text, 'tts': tts_text, 'wav': os.path.abspath(wav), 'sec': d}
        print(cid, f'{d:5.2f}s', tts_text)

    timeline = {}
    for shot in SHOTS:
        cues = [r for r in CUES if r[2] == shot]
        at, plans = LEAD, []
        for cid, _text, _s in cues:
            plans.append((cid, at))
            at += rows[cid]['sec'] + GAP
        total = math.ceil((at - GAP + TAIL) * 10) / 10

        sr = 22050
        buf = bytearray(int(sr * total) * 2)
        for cid, start in plans:
            with wave.open(rows[cid]['wav']) as w:
                data = w.readframes(w.getnframes())
            off = int(start * sr) * 2
            buf[off:off + len(data)] = data
        wav_out = f'voice/full/{shot}_narr.wav'
        with wave.open(wav_out, 'wb') as w:
            w.setnchannels(1)
            w.setsampwidth(2)
            w.setframerate(sr)
            w.writeframes(bytes(buf))

        srt = []
        for i, (cid, start) in enumerate(plans, 1):
            line = rows[cid]['text'].replace('/ ', '\\N').replace('/', '\\N')
            srt.append(f'{i}\n{ts(start)} --> {ts(start + rows[cid]["sec"] - 0.06)}\n{line}\n')
        srt_out = f'voice/full/{shot}.srt'
        open(srt_out, 'w', encoding='utf-8').write('\n'.join(srt))
        timeline[shot] = {'duration': total, 'cues': [c[0] for c in cues]}
        print(f'[{shot}] {total:5.1f}s  {len(plans)} cues -> {wav_out}')

    json.dump({'rate': RATE, 'cues': rows, 'shots': timeline},
              open('voice/full/timeline.json', 'w', encoding='utf-8'),
              ensure_ascii=False, indent=1)
    print('TOTAL', round(sum(v['duration'] for v in timeline.values()), 1), 's')


asyncio.run(main())
