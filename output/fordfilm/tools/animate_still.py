# tools/animate_still.py —— 把 papercraft 静帧做成带缓慢推/拉的运动镜头，并烧字幕、混旁白
# 用法：python tools/animate_still.py <still.png> <narr.wav> <sub.srt> <duration> <out.mp4> [in|out]
import os
import subprocess
import sys
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
still, wav, srt, dur, out = sys.argv[1:6]
direction = sys.argv[6] if len(sys.argv) > 6 else 'in'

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

zoom = ("min(1.0+0.0005*on,1.08)" if direction == 'in'
        else "max(1.08-0.0005*on,1.0)")
sub = (f"subtitles={srt}:force_style='{STYLE}',"
       if os.path.isfile(srt) and os.path.getsize(srt) > 0 else '')
vf = (
    "scale=1620:2880,"
    f"zoompan=z='{zoom}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
    f"d=1:s=1080x1920:fps=30,{sub}format=yuv420p"
)

cmd = [
    FF, '-y', '-hide_banner', '-loglevel', 'error', '-loop', '1', '-framerate', '30', '-i', still,
    '-i', wav,
    '-t', dur,
    '-vf', vf,
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k', '-ac', '1',
    '-shortest', '-movflags', '+faststart',
    out,
]
print(' '.join(cmd))
subprocess.run(cmd, check=True)
print('OK', out)
