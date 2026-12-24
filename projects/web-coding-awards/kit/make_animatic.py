# -*- coding: utf-8 -*-
"""A6 Amber Noir 样片（animatic）：逐镜首帧 + 缓动 + 常驻标题/VO 字幕/激活词/出处小字。

用法：
  python projects/web-coding-awards/kit/make_animatic.py            # 30 秒原版（导演提案节奏）
  python projects/web-coding-awards/kit/make_animatic.py --fast     # 12 秒快剪版（4镜×3s，8字幕卡点）
依赖：ffmpeg + 文泉驿微米黑。产物在 out/，不入库，发布到看板。

两版差异（只改动效与字幕卡点，不改首帧、不改旁白逐字内容）：
  原版  每镜 7.2~8.0s，4 镜 30s，zoom 1.00→1.01，4 个字幕
  快剪  每镜 3.0s，4 镜 12s，zoom 1.00→1.12，8 个字幕（每 1.5s 卡一次），硬切闪白

边界：本沙盒无 Flow/Veo 生视频、无 Puck TTS，故按 director_proposal.md 的约定交付 animatic；
真视频需在 Flow 里逐镜提交首帧 + motionPrompt，再独立配音与混音。
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
EP = ROOT / 'projects/web-coding-awards/episodes/20261224-xingfuzhe-tuirang'
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'

# 与 data/director_proposal.md 的「旁白逐字稿」及「字幕与声音」逐字一致
SHOT_TEXT = {
    'S01': ('深夜十一点，电梯门合上。一个满身酒气的人，撞了你一下。', ''),
    'S02': ('那句顶回去的话，已经到嘴边。你忽然想起，家里那盏还亮着的灯。', ''),
    'S03': ('你赢，只赢一口气；你输，可能输掉一整座城。', '一口气 · 一整座城'),
    'S04': ('于是你侧过身，让开半步。让步不是认输，是我不玩这局。', '不玩这局'),
}
# 快剪版：每段 VO 拆成两个卡点（逐字内容不变，只切分）
SHOT_TEXT_FAST = {
    'S01': ('深夜十一点，电梯门合上。', '一个满身酒气的人，撞了你一下。'),
    'S02': ('那句顶回去的话，已经到嘴边。', '你忽然想起，家里那盏还亮着的灯。'),
    'S03': ('你赢，只赢一口气；', '你输，可能输掉一整座城。'),
    'S04': ('于是你侧过身，让开半步。', '让步不是认输，是我不玩这局。'),
}
TITLE = '幸福者退让原则'
FOOT = '叙事示意，非统计口径 · 网络流行语，非正统心理学概念'
FAST_DUR = 3.0
FAST_CUT = FAST_DUR / 2


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400])
        print(r.stderr[-1800:])
        sys.exit(r.returncode)


def txt(sid, name, text, fast):
    p = EP / 'out/_segments' / ('%s_%s%s.txt' % (sid, name, '_fast' if fast else ''))
    p.write_text(text, encoding='utf-8')
    return p


def draw_vo(font, path, enable=''):
    # filtergraph 里逗号是分隔符，enable 表达式内的逗号必须转义
    en = enable.replace(',', r'\,') if enable else ''
    return ('drawtext=fontfile=%s:textfile=%s:fontcolor=white:fontsize=54:x=(w-text_w)/2:y=880:'
            'borderw=4:bordercolor=0x1A1026:box=1:boxcolor=0x1A1026@0.42:boxborderw=18%s'
            % (font, path, (':enable=' + en) if en else ''))


def main():
    fast = '--fast' in sys.argv
    sb = json.load(open(EP / 'data/storyboard.json', encoding='utf-8'))
    tmp = EP / 'out/_segments'
    tmp.mkdir(parents=True, exist_ok=True)
    segs = []
    for s in sb['shots']:
        sid = s['id']
        dur = FAST_DUR if fast else (s['editorialTime'][1] - s['editorialTime'][0])
        vo, kw = SHOT_TEXT[sid]
        files = {'title': txt(sid, 'title', TITLE, fast),
                 'foot': txt(sid, 'foot', FOOT, fast),
                 'kw': txt(sid, 'kw', kw or ' ', fast)}
        vf = [
            'scale=1920:1080',
            ("zoompan=z='min(zoom+0.0015,1.12)':d=1:x='iw/2-(iw/zoom/2)':"
             "y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30" if fast else
             "zoompan=z='min(zoom+0.0004,1.05)':d=1:x='iw/2-(iw/zoom/2)':"
             "y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30"),
            'drawtext=fontfile=%s:textfile=%s:fontcolor=white:fontsize=44:x=60:y=48:borderw=1:bordercolor=0x2A1B33'
            % (FONT, files['title']),
        ]
        if fast:
            a, b = SHOT_TEXT_FAST[sid]
            fa, fb = txt(sid, 'vo_a', a, True), txt(sid, 'vo_b', b, True)
            vf.append(draw_vo(FONT, fa, "between(t,0,%.2f)" % (FAST_CUT - 0.06)))
            vf.append(draw_vo(FONT, fb, "between(t,%.2f,%.2f)" % (FAST_CUT, FAST_DUR)))
        else:
            vf.append(draw_vo(FONT, txt(sid, 'vo', vo, False)))
        vf.append('drawtext=fontfile=%s:textfile=%s:fontcolor=0xE8A33D:fontsize=38:x=(w-text_w)/2:y=826:'
                  'borderw=2:bordercolor=0x1A1026' % (FONT, files['kw']))
        vf.append('drawtext=fontfile=%s:textfile=%s:fontcolor=0xCFC3D4:fontsize=26:x=(w-text_w)/2:y=1030'
                  % (FONT, files['foot']))
        vf.append('fade=t=in:st=0:d=%s%s' % ('0.1:color=white' if fast else '0.3', ''))
        out = tmp / ('seg%s%s.mp4' % (sid[1:], '_fast' if fast else ''))
        run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30',
             '-i', str(EP / s['firstFrame']), '-t', str(dur), '-vf', ','.join(vf),
             '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', '30', str(out)])
        segs.append(out)
        print('segment', sid, '%.1fs' % dur, ('快剪 2 卡点' if fast else vo[:24]))
    lst = tmp / ('concat%s.txt' % ('_fast' if fast else ''))
    lst.write_text(''.join("file '%s'\n" % p.resolve() for p in segs), encoding='utf-8')
    dest = EP / ('out/a6_animatic_fast_12s.mp4' if fast else 'out/a6_animatic_30s.mp4')
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0',
         '-i', str(lst), '-c', 'copy', str(dest)])
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'format=duration,size:stream=width,height,r_frame_rate',
                           '-of', 'json', str(dest)], capture_output=True, text=True)
    print('saved', dest)
    print(info.stdout.strip())


if __name__ == '__main__':
    main()
