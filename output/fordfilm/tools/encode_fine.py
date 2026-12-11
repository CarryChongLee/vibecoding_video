# tools/encode_fine.py —— 把逐帧 PNG 编码成无声动态源片
# 用法: python tools/encode_fine.py [01 02 ...]
import json
import os
import subprocess
import sys
from pathlib import Path

import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = Path(__file__).resolve().parent.parent
TL = json.loads((ROOT / 'voice' / 'sb' / 'timeline.json').read_text(encoding='utf-8'))
FPS = 24
FRAMES = ROOT / 'frames' / 'fine_frames'
OUT = ROOT / 'frames' / 'dyn_raw'
OUT.mkdir(parents=True, exist_ok=True)

ids = sys.argv[1:] or [f'{i:02d}' for i in range(1, 29)]
for sid in ids:
    src = FRAMES / sid
    if not src.exists() or not any(src.glob('*.png')):
        raise SystemExit(f'缺少帧序列: {src}')
    dst = OUT / f'{sid}.mp4'
    cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error',
           '-framerate', str(FPS), '-start_number', '1', '-i', str(src / '%05d.png'),
           '-frames:v', str(int(float(TL[sid]['duration']) * FPS)),
           '-vf', 'scale=1080:1920:flags=lanczos',
           '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
           '-pix_fmt', 'yuv420p', '-r', str(FPS), '-an', str(dst)]
    subprocess.run(cmd, check=True)
    print('OK', sid, dst.stat().st_size // 1024, 'KB', flush=True)
print('ENCODE_DONE')
