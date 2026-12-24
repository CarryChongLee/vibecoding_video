# -*- coding: utf-8 -*-
"""A6 Amber Noir 样片（animatic）：逐镜首帧 + 轻微缓动 + 常驻标题/VO 字幕/激活词/出处小字。

用法：python projects/web-coding-awards/kit/make_animatic.py
依赖：ffmpeg + 文泉驿微米黑。产物 out/a6_animatic_30s.mp4（无声 animatic，不入库，发布到看板）。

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
TITLE = '幸福者退让原则'
FOOT = '叙事示意，非统计口径 · 网络流行语，非正统心理学概念'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400])
        print(r.stderr[-1800:])
        sys.exit(r.returncode)


def main():
    sb = json.load(open(EP / 'data/storyboard.json', encoding='utf-8'))
    tmp = EP / 'out/_segments'
    tmp.mkdir(parents=True, exist_ok=True)
    segs = []
    for i, s in enumerate(sb['shots']):
        t0, t1 = s['editorialTime']
        dur = t1 - t0
        vo, kw = SHOT_TEXT[s['id']]
        files = {}
        for name, text in [('title', TITLE), ('vo', vo), ('kw', kw or ' '), ('foot', FOOT)]:
            p = tmp / ('%s_%s.txt' % (s['id'], name))
            p.write_text(text, encoding='utf-8')
            files[name] = p
        vf = [
            'scale=1920:1080',
            "zoompan=z='min(zoom+0.0004,1.05)':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1920x1080:fps=30",
            'drawtext=fontfile=%s:textfile=%s:fontcolor=white:fontsize=44:x=60:y=48:borderw=1:bordercolor=0x2A1B33'
            % (FONT, files['title']),
            'drawtext=fontfile=%s:textfile=%s:fontcolor=white:fontsize=54:x=(w-text_w)/2:y=880:'
            'borderw=4:bordercolor=0x1A1026:box=1:boxcolor=0x1A1026@0.42:boxborderw=18'
            % (FONT, files['vo']),
            'drawtext=fontfile=%s:textfile=%s:fontcolor=0xE8A33D:fontsize=38:x=(w-text_w)/2:y=826:'
            'borderw=2:bordercolor=0x1A1026' % (FONT, files['kw']),
            'drawtext=fontfile=%s:textfile=%s:fontcolor=0xCFC3D4:fontsize=26:x=(w-text_w)/2:y=1030'
            % (FONT, files['foot']),
            'fade=t=in:st=0:d=0.3',
        ]
        out = tmp / ('seg%s.mp4' % s['id'][1:])
        run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', '30',
             '-i', str(EP / s['firstFrame']), '-t', str(dur), '-vf', ','.join(vf),
             '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-r', '30', str(out)])
        segs.append(out)
        print('segment', s['id'], '%.1fs' % dur, vo[:24])
    lst = tmp / 'concat.txt'
    lst.write_text(''.join("file '%s'\n" % p.resolve() for p in segs), encoding='utf-8')
    dest = EP / 'out/a6_animatic_30s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0',
         '-i', str(lst), '-c', 'copy', str(dest)])
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'format=duration,size:stream=width,height,r_frame_rate',
                           '-of', 'json', str(dest)], capture_output=True, text=True)
    print('saved', dest)
    print(info.stdout.strip())


if __name__ == '__main__':
    main()
