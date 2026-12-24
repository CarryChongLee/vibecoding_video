# -*- coding: utf-8 -*-
"""把 A6 场景卡的手帧合成 10 秒无声样片（帧 + 硬字幕 + 轻微推近）。

用法：python projects/vibe-knowledge/kit/make_sample.py projects/vibe-knowledge/episodes/<期>
依赖：ffmpeg、文泉驿微米黑字体。产物 out/sample_10s.mp4（无配音，只验画面/字幕/节奏）。
"""
import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:300])
        print(r.stderr[-1500:])
        sys.exit(r.returncode)


def main():
    ep = Path(sys.argv[1] if len(sys.argv) > 1 else
              'projects/vibe-knowledge/episodes/20261224-xingfuzhe-tuirang')
    if not ep.is_absolute():
        ep = ROOT / ep
    sc = json.load(open(ep / 'data/scenes.json', encoding='utf-8'))
    r = sc['rhythm']
    sec, fps = r['secondsPerFrame'], r['fps']
    tmp = ep / 'out/_segments'
    tmp.mkdir(parents=True, exist_ok=True)
    segs = []
    for i, f in enumerate(sc['frames']):
        txt = tmp / ('sub%02d.txt' % (i + 1))
        txt.write_text(f['subtitle'], encoding='utf-8')
        out = tmp / ('seg%02d.mp4' % (i + 1))
        vf = (
            "zoompan=z='min(zoom+0.0012,1.06)':d=1:"
            "x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=1080x1920:fps=%d,"
            "drawtext=fontfile=%s:textfile=%s:fontcolor=0x1D2126:fontsize=62:"
            "x=(w-text_w)/2:y=1620:box=1:boxcolor=0xF7F5F0@0.72:boxborderw=18,"
            "fade=t=in:st=0:d=0.22" % (fps, FONT, str(txt))
        )
        run(['ffmpeg', '-y', '-loglevel', 'error', '-loop', '1', '-framerate', str(fps),
             '-i', str(ep / f['clean']), '-t', str(sec), '-vf', vf,
             '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-r', str(fps), str(out)])
        segs.append(out)
        print('segment', i + 1, '/', len(sc['frames']), f['id'], f['subtitle'])
    lst = tmp / 'concat.txt'
    lst.write_text(''.join("file '%s'\n" % s.resolve() for s in segs), encoding='utf-8')
    dest = ep / sc['sample']['path']
    run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0',
         '-i', str(lst), '-c', 'copy', str(dest)])
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'format=duration,size:stream=width,height,r_frame_rate,codec_name',
                           '-of', 'json', str(dest)], capture_output=True, text=True)
    print('saved', dest)
    print(info.stdout.strip())


if __name__ == '__main__':
    main()
