"""【build_from_srt.py】用「外部录音 + SRT」构建对齐工程（不调用 TTS）。

为什么不用现成流水线：
  · tts_build.py 只能合成，不能接收现成音频；
  · timeline_build.py 在 gap=0 时会插入 `-t 0` 的 anullsrc 段 → ffmpeg 认为「不限时长」
    → 音轨无限增长。所以本脚本自己切段、自己拼 layout.json。

对齐口径（重要）：
  · 场景切点 = 该场**第一句字幕的实际起点**，不是静音中点。
    因为 subs.py 会把每场第一个块强制钉在 0.0s（为 TTS 场景设计），
    切点若早于首句，首句字幕就会提前显示。
  · 成片音轨 = 录音去掉开头静音后整体编码，不切片、不重排 → 时间轴与录音同一坐标系。
  · 每个字幕块的起止 = SRT cue 的原始起止（全局），块与 cue 一一对应。

用法：
  python scripts/build_from_srt.py --srt <srt路径> --wav <wav路径>
"""
import argparse
import json
import os
import re
import subprocess

import imageio_ffmpeg

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FF = imageio_ffmpeg.get_ffmpeg_exe()

# 场景划分：按 SRT cue 序号分组（1-based，闭区间）
GROUPS = [
    ('hook', 1, 1, 'hook'),             # 今天这盘就俩字：卡住了
    ('review', 2, 7, 'body'),           # 昨天三件事：跌停37→25兑现；上证3616/十日线3632未站上；量1.35万亿没到1.5万亿 → 只兑现一件
    ('relay', 8, 12, 'body'),           # 昨涨停今天平均+2.8%、胜率59%；接力赚到了，可指数不往上走
    ('comments', 13, 17, 'body'),       # 评论：温水煮青蛙连跌20多天 / 今天又亏一百多 / 大胆买入起飞咯
    ('contrast', 18, 20, 'body'),       # 同一个盘，有人怕有人冲；我不评判谁对
    ('rule', 21, 24, 'body'),           # 量没跟上时冲进去的，往往是明天发帖问怎么办的那个
    ('tomorrow', 25, 27, 'cta'),        # 明天还盯三个数，一个没变；3632站不上、量回不来 = 门口的假动作
]


def parse_srt(path):
    raw = re.findall(
        r'(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})\n(.+?)\n',
        open(path, encoding='utf-8-sig').read())

    def sec(h, m, s, ms):
        return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000

    return [(sec(a, b, c, d), sec(e, f, g, hh), t.strip()) for a, b, c, d, e, f, g, hh, t in raw]


def probe(path):
    r = subprocess.run([FF, '-hide_banner', '-i', path], capture_output=True, text=True,
                       encoding='utf-8', errors='ignore')
    m = re.search(r'Duration: (\d+):(\d+):([\d.]+)', r.stderr)
    return int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--srt', required=True)
    ap.add_argument('--wav', required=True)
    ap.add_argument('--fps', type=int, default=30)
    args = ap.parse_args()

    cues = parse_srt(args.srt)
    origin = cues[0][0]                      # 去掉录音开头的静音
    total_audio = probe(args.wav)
    end = total_audio

    # 切点：每场第一句起点（相对 origin）
    cuts = [0.0]
    for k in range(len(GROUPS) - 1):
        cuts.append(round(cues[GROUPS[k + 1][1] - 1][0] - origin, 3))
    cuts.append(round(end - origin, 3))

    audio_dir = os.path.join(ROOT, 'audio')
    os.makedirs(audio_dir, exist_ok=True)

    # 成片音轨：整条录音（去头静音）单次编码
    full = os.path.join(audio_dir, 'narration-full.mp3')
    subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-ss', f'{origin:.3f}',
                    '-i', args.wav, '-ac', '1', '-ar', '44100',
                    '-c:a', 'libmp3lame', '-b:a', '192k', full], check=True)
    audio_total = probe(full)

    items = []
    for i, (sid, a, b, role) in enumerate(GROUPS):
        st, en = cuts[i], cuts[i + 1]
        out = os.path.join(audio_dir, sid + '.mp3')
        subprocess.run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-ss', f'{st:.3f}',
                        '-t', f'{en - st:.3f}', '-i', full, '-ac', '1', '-ar', '44100',
                        '-c:a', 'libmp3lame', '-b:a', '128k', out], check=True)
        cd = probe(out)
        csel = cues[a - 1:b]
        bounds = [{'text': t,
                   'offset_sec': round(cs - origin - st, 3),
                   'duration_sec': round(ce - cs, 3)} for cs, ce, t in csel]
        speech_end = round(csel[-1][1] - origin - st, 3)
        items.append({
            'id': sid, 'path': os.path.abspath(out).replace('\\', '/'),
            'bytes': os.path.getsize(out), 'voice': 'user-recording', 'rate': '',
            'spoken_text': '|'.join(t for _, _, t in csel),
            'original_text': '|'.join(t for _, _, t in csel),
            'duration_sec': round(en - st, 3), 'lead_cut_sec': 0.0,
            'container_duration_sec': round(cd, 3), 'speech_start_sec': 0.0,
            'speech_end_sec': speech_end,
            'tail_pad_sec': round(max(0.0, cd - speech_end), 3),
            'boundaries': bounds})

    man = {'provider': 'external-file', 'voice': 'user-recording', 'rate': '', 'trimmed': True,
           'engine': f'srt+external wav, origin={origin:.3f}s', 'items': items}
    json.dump(man, open(os.path.join(ROOT, 'audio-manifest.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=2)

    narr = [{'id': sid, 'text': '|'.join(t for _, _, t in cues[a - 1:b]), 'role': role}
            for sid, a, b, role in GROUPS]
    json.dump(narr, open(os.path.join(ROOT, 'narration.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=2)

    pj = {'slug': 'recap_1217', 'lang': 'zh', 'fps': args.fps, 'width': 1080, 'height': 1920,
          'gap': 0.0, 'order': [g[0] for g in GROUPS], 'theme': '素白', 'progress': True,
          'provider': 'external', 'voice': 'user-recording', 'rate': ''}
    json.dump(pj, open(os.path.join(ROOT, 'project.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=2)

    layout, cursor = {}, 0.0
    for nid in [g[0] for g in GROUPS]:
        it = next(x for x in items if x['id'] == nid)
        d = round(it['duration_sec'], 3)
        layout[nid] = {'start_sec': round(cursor, 3), 'duration_sec': d}
        cursor += d
    total = round(cursor, 3)
    layout['_total'] = {'audio_duration_sec': round(audio_total, 3), 'video_duration_sec': total,
                        'gap_sec': 0.0, 'fps': args.fps,
                        'total_frames': int(round(total * args.fps))}
    json.dump(layout, open(os.path.join(ROOT, 'layout.json'), 'w', encoding='utf-8'),
              ensure_ascii=False, indent=2)

    print(f'[srt] 去掉开头静音 {origin:.3f}s · 录音 {total_audio:.3f}s → 音轨 {audio_total:.3f}s')
    print(f'[srt] {len(GROUPS)} 段 · 视频 {total:.3f}s / {layout["_total"]["total_frames"]} 帧 '
          f'· 音画差 {audio_total - total:+.3f}s')
    for nid in layout:
        if nid != '_total':
            print(f'  {nid:<12} start {layout[nid]["start_sec"]:>7.3f}  dur {layout[nid]["duration_sec"]:>6.3f}')


if __name__ == '__main__':
    main()
