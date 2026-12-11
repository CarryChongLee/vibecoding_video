# tools/concat_all.py —— 拼接完整片
# 默认拼 9 镜版；sb 拼静帧推拉 28 镜版；dyn 拼真实动态 28 镜版。
# 路径按脚本所在目录解析，不依赖当前工作目录。
import os
import subprocess
import sys
import imageio_ffmpeg

FF = imageio_ffmpeg.get_ffmpeg_exe()
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODE = sys.argv[1] if len(sys.argv) > 1 else 'full'

if MODE == 'dyn':
    keys = [f'{i:02d}' for i in range(1, 29)]
    clips = [os.path.join(ROOT, 'frames', 'dyn', f'{k}.mp4') for k in keys]
    list_path = os.path.join(ROOT, 'concat_list_dyn.txt')
    out = os.path.join(ROOT, '福特·28镜动态版.mp4')
elif MODE == 'sb':
    keys = [f'{i:02d}' for i in range(1, 29)]
    clips = [os.path.join(ROOT, 'voice', 'sb', f'clip_{k}.mp4') for k in keys]
    list_path = os.path.join(ROOT, 'concat_list_sb.txt')
    out = os.path.join(ROOT, '福特·28镜完整版.mp4')
else:
    keys = ['A', 'B', 'C', 'D', 'E', 'F', 'G1', 'G2', 'H']
    clips = [os.path.join(ROOT, 'voice', 'full', f'clip_{k}.mp4') for k in keys]
    list_path = os.path.join(ROOT, 'concat_list.txt')
    out = os.path.join(ROOT, '福特·新文案完整版.mp4')

missing = [c for c in clips if not os.path.exists(c)]
if missing:
    raise SystemExit('缺少镜头: ' + ', '.join(os.path.relpath(c, ROOT) for c in missing))

with open(list_path, 'w', encoding='utf-8') as f:
    for c in clips:
        f.write("file '" + c.replace('\\', '/') + "'\n")

# 视频流直接复制；音频必须重编码：各镜 AAC 起点有几十毫秒偏移，纯 copy 会在镜界报非单调 DTS。
cmd = [FF, '-y', '-hide_banner', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', list_path,
       '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ac', '1',
       '-movflags', '+faststart', out]
subprocess.run(cmd, check=True)
print('OK', out, os.path.getsize(out) // 1024, 'KB')
