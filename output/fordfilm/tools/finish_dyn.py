# tools/finish_dyn.py —— 把 WebCodecs 录制的动态无声视频合成旁白/字幕/画面文字
# 用法：python tools/finish_dyn.py [01 02 ...]   不带参数则处理 01..28
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
TL = json.loads((ROOT / 'voice' / 'sb' / 'timeline.json').read_text(encoding='utf-8'))
FPS = 24
TMP = ROOT / 'frames' / f'dyn_tmp_{os.getpid()}'
OUT = ROOT / 'frames' / 'dyn'
OUT.mkdir(parents=True, exist_ok=True)

FONT = 'C:/Windows/Fonts/STZHONGS.TTF'
f72 = ImageFont.truetype(FONT, 72)
f56 = ImageFont.truetype(FONT, 56)
POS = {
    '01': [(540, 300)],
    '03': [(540, 270)],
    '04': [(540, 260)],
    '05': [(540, 300)],
    '10': [(540, 300)],
    '12': [(300, 430), (780, 430)],
    '13': [(540, 300)],
    '16': [(300, 420), (780, 420)],
    '17': [(540, 300)],
    '19': [(540, 300)],
}

STYLE = ','.join([
    'FontName=STZhongsong',
    'FontSize=10.2',
    'PrimaryColour=&H00FFFFFF',
    'OutlineColour=&H60000000',
    'Outline=0.5',
    'Shadow=0',
    'Alignment=2',
    'MarginV=34',
    'Spacing=0.6',
])


def overlay_frames(shot, overlays):
    files = sorted(TMP.glob('*.png'))
    n = len(files)
    for idx, p in enumerate(files):
        im = Image.open(p).convert('RGB')
        d = ImageDraw.Draw(im)
        for i, text in enumerate(overlays):
            if shot in POS and i < len(POS[shot]):
                x, y = POS[shot][i]
            elif len(overlays) == 2:
                x, y = [(300, 420), (780, 420)][i]
            else:
                x, y = (540, 300)
            font = f72 if len(text) <= 8 else f56
            w = d.textbbox((0, 0), text, font=font)[2]
            x -= w / 2
            d.text((x + 3, y + 3), text, font=font, fill=(20, 16, 10))
            d.text((x, y), text, font=font, fill=(255, 244, 214))
        if shot == '28' and n > 2:
            u = idx / (n - 1)
            k = max(0.0, (u - 0.72) / 0.28) * 0.34
            if k > 0.001:
                im = Image.blend(im, Image.new('RGB', im.size, (10, 8, 6)), k)
        im.save(p)


def run(argv):
    r = subprocess.run(argv, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if r.returncode:
        raise RuntimeError(' '.join(argv[:6]) + '\n' + r.stderr[-1500:])


def finish(sid):
    entry = TL[sid]
    dur = float(entry['duration'])
    src = ROOT / 'frames' / 'dyn_raw' / f'{sid}.mp4'
    dst = OUT / f'{sid}.mp4'
    if not src.exists():
        raise SystemExit(f'缺少动态源片 {src}')

    if TMP.exists():
        shutil.rmtree(TMP)
    TMP.mkdir(parents=True)
    run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-i', str(src), '-fps_mode', 'passthrough', str(TMP / '%05d.png')])
    overlay_frames(sid, entry.get('overlay', []))

    srt = ROOT / 'voice' / 'sb' / f'{sid}.srt'
    rel_srt = srt.relative_to(Path.cwd()).as_posix() if srt.is_relative_to(Path.cwd()) else srt.as_posix()
    vf = ('subtitles=' + rel_srt + ":force_style='" + STYLE + "',format=yuv420p"
          if srt.exists() and srt.stat().st_size > 0 else 'format=yuv420p')
    wav = ROOT / (entry.get('narr') or f'voice/sb/{sid}_narr.wav')
    run([FF, '-y', '-hide_banner', '-loglevel', 'error', '-framerate', str(FPS), '-start_number', '1',
         '-i', str(TMP / '%05d.png'), '-i', str(wav), '-t', f'{dur:.3f}', '-r', str(FPS),
         '-vf', vf, '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
         '-c:a', 'aac', '-b:a', '128k', '-ac', '1', '-shortest', '-movflags', '+faststart', str(dst)])
    shutil.rmtree(TMP)
    print('OK', sid, dst.stat().st_size // 1024, 'KB', flush=True)


ids = sys.argv[1:] or [f'{i:02d}' for i in range(1, 29)]
for sid in ids:
    finish(sid)
print('FINISH_DONE')
