# -*- coding: utf-8 -*-
"""手帧图后处理：去右下角 AI 水印、统一 1080x1920、输出到 assets/frames_clean/。

用法：python projects/vibe-knowledge/kit/prepare_frames.py projects/vibe-knowledge/episodes/<期>
读该期 data/scenes.json 的 frames，幂等（已存在且尺寸正确则跳过）。
去水印用同一行左侧、点阵周期整数倍的纸纹覆盖，保证点阵连续。
"""
import json
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
CANVAS = (1080, 1920)
# 原图 1152x2048 上水印框（右下角），相对坐标
WM = (1010, 1940, 1152, 2048)
DOT_PERIOD = 64  # 点阵周期（原图像素），用整数倍平移保持点阵对齐
SHIFT = DOT_PERIOD * 8  # 512px


def main():
    ep = Path(sys.argv[1] if len(sys.argv) > 1 else
              'projects/vibe-knowledge/episodes/20261224-xingfuzhe-tuirang')
    if not ep.is_absolute():
        ep = ROOT / ep
    sc = json.load(open(ep / 'data/scenes.json', encoding='utf-8'))
    outdir = ep / 'assets/frames_clean'
    outdir.mkdir(parents=True, exist_ok=True)
    for f in sc['frames']:
        src, dst = ep / f['file'], ep / f['clean']
        if dst.exists() and Image.open(dst).size == CANVAS:
            print('skip', dst.name)
            continue
        im = Image.open(src).convert('RGB')
        # 水印区域用同一 y、左侧 512px 处的纸纹覆盖（8 个点阵周期，点阵连续）
        box = (WM[0] - SHIFT, WM[1], WM[2] - SHIFT, WM[3])
        patch = im.crop(box)
        im.paste(patch, (WM[0], WM[1]))
        im = im.resize(CANVAS, Image.LANCZOS)
        im.save(dst, optimize=True)
        print('clean', dst.name, im.size)


if __name__ == '__main__':
    main()
