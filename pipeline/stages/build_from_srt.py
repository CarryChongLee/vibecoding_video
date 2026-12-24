"""【build_from_srt.py】用「外部录音 + SRT」构建对齐工程（不调用 TTS）。

参数化版（由 projects/daily-recap/episodes/*/scripts/build_from_srt.py 的 1217 版迁入）：
  --project  期工程目录（默认 .），不再由 __file__ 推 ROOT
  --groups   场景分组 JSON（默认 <project>/groups.json），不再写死在代码里
  --slug     project.json 的 slug（默认从期目录名推导，如 20261217_recap → recap_1217）

对齐口径（重要）：
  · 场景切点 = 该场**第一句字幕的实际起点**，不是静音中点。
  · 成片音轨 = 录音去掉开头静音后整体编码，不切片、不重排 → 时间轴与录音同一坐标系。
  · 每个字幕块的起止 = SRT cue 的原始起止（全局），块与 cue 一一对应。

用法：
  python pipeline/stages/build_from_srt.py --project projects/daily-recap/episodes/20261217_recap \
      --srt <srt路径> --wav <wav路径>
"""
import argparse
import json
import os
import re
import subprocess

import imageio_ffmpeg
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import guards

FF = imageio_ffmpeg.get_ffmpeg_exe()


def load_groups(path):
    """groups.json: [{sid,start,end,role}, ...] → [(sid, start, end, role), ...]"""
    data = json.load(open(path, encoding='utf-8'))
    return [(g['sid'], int(g['start']), int(g['end']), g['role']) for g in data]


def derive_slug(root):
    m = re.match(r'^(\d{8})_(\w+)$', os.path.basename(root))
    if m:
        return '%s_%s' % (m.group(2), m.group(1)[-4:])
    return os.path.basename(root)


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
    ap.add_argument('--project', default='.', help='期工程目录')
    ap.add_argument('--srt', required=True)
    ap.add_argument('--wav', required=True)
    ap.add_argument('--fps', type=int, default=30)
    ap.add_argument('--groups', default=None, help='场景分组 JSON（默认 <project>/groups.json）')
    ap.add_argument('--slug', default=None, help='project.json slug（默认从期目录名推导）')
    ap.add_argument('--force', action='store_true', help='绕过 scenes 相同拦截')
    args = ap.parse_args()

    ROOT = os.path.abspath(args.project)
    # 防旧稿（旧线）：scenes.json 与上一期 recap 相同 → 中止；groups/content 相同 → 仅警告
    if guards.episode_meta(ROOT)[0]:
        cmp = guards.compare_with_prev(ROOT, ['scenes.json', 'groups.json', 'content.json'])
        if cmp.get('scenes.json') is True:
            msg = '防旧稿拦截：%s 的 scenes.json 与上一期 recap 完全相同' % os.path.basename(ROOT)
            if not args.force:
                print(msg + '；确认已改文案再加 --force')
                return 2
            print('⚠⚠ --force 已忽略：' + msg)
        for n in ('groups.json', 'content.json'):
            if cmp.get(n) is True:
                print('⚠ 提示：%s 与上一期 recap 相同（可能未改）' % n)
    GROUPS = load_groups(args.groups or os.path.join(ROOT, 'groups.json'))
    slug = args.slug or derive_slug(ROOT)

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

    pj = {'slug': slug, 'lang': 'zh', 'fps': args.fps, 'width': 1080, 'height': 1920,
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
    return 0


if __name__ == '__main__':
    sys.exit(main())
