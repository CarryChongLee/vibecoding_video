# tools/mux.py —— 把 frames/seq 的逐帧 PNG 与 voice/narration.wav、voice/sub.srt 合成成片
# 用法：python tools/mux.py [输出文件名]
# 注意两条分辨率：帧已是 1080x1920；libass 的字号/边距是按 384x288 的 PlayRes 缩放的，别按像素写。
import subprocess
import sys
import os
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
OUT = sys.argv[1] if len(sys.argv) > 1 else '福特01-拆墙-v2.mp4'
# 多镜头共用：帧目录 / 音轨 / 字幕都用环境变量指定，默认是第一镜的老路径
FRAMES = os.environ.get('FRAMES', 'frames/seq')
NARR = os.environ.get('NARR', 'voice/narration.wav')
SRT = os.environ.get('SRT', 'voice/sub.srt')

STYLE = ','.join([
    # 华文中宋：宋体骨架 + 字重够，配纸艺复古调；雅黑那种无衬线在暖色泥地上发糊
    'FontName=STZhongsong',
    'FontSize=10.2',         # 10.2 * 1920 / 288 ≈ 68px
    'PrimaryColour=&H00FFFFFF',
    'OutlineColour=&H60000000',   # 60% 不透明的黑，柔边不脏
    'Outline=0.5',           # ≈ 3.3px
    'Shadow=0',
    'Alignment=2',
    'MarginV=34',            # ≈ 227px 底边距（旧版观感）
    'Spacing=0.6',           # 中文加一点字距才舒展
])

cmd = [
    FF, '-y',
    '-framerate', '30', '-i', FRAMES + '/%05d.png',
    '-i', NARR,
    '-vf', f"scale=1080:1920,subtitles={SRT}:force_style='{STYLE}'",
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '1',
    '-shortest', '-movflags', '+faststart',
    OUT,
]
print(' '.join(cmd))
subprocess.run(cmd, check=True)
print(os.path.abspath(OUT), os.path.getsize(OUT) // 1024, 'KB')
