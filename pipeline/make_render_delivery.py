# -*- coding: utf-8 -*-
"""双档渲染交付：预览档帧序列 → mp4 + 与 v3 精修档同帧对照 + 档位报告图。

用法：python3 pipeline/make_render_delivery.py --out out/blender_walk_preview
"""
import argparse
import json
from pathlib import Path

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
import numpy as np
import subprocess
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default='out/blender_walk_preview')
    a = ap.parse_args()
    OUT = ROOT / a.out
    FR = OUT / 'frames'
    M = json.load(open(OUT / 'render_meta.json', encoding='utf-8'))
    FPS, NF = M['fps'], M['frames']
    V3 = ROOT / 'out' / 'blender_walk_v3'
    BENCH = ROOT / 'out' / 'render_bench' / 'report.json'

    # 音轨：与 v1/v2/v3 逐字节相同（直接复用 wav，不重新合成）
    wav = V3 / '_beat.wav'
    silent = OUT / '_silent.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                    '-i', str(FR / 'f%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
                    '-c:v', 'libx264', '-preset', 'veryfast',
                    '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)], check=True)
    dest = OUT / 'walk_preview_4s.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
    print('成片', dest, dest.stat().st_size, 'B')

    # 与 v3 精修档同帧对照（8 帧 × 2 行）
    sel = [1, 7, 13, 25, 73, 91, 97, 109]
    TW, TH = 480, 270
    cmp = Image.new('RGB', (4 * TW, 2 * (TH + 20)), 'white')
    dc = ImageDraw.Draw(cmp)
    F = ImageFont.truetype(FONT, 12)
    for i, k in enumerate(sel):
        for row, (label, base) in enumerate((('v3 精修档 · EEVEE 24 / 100%', V3 / 'frames'),
                                            ('预览档 · EEVEE 8 / 75%', FR))):
            p = base / ('f%04d.png' % k)
            if not p.exists():
                continue
            im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
            x, y = (i % 4) * TW, (i // 4) * 2 * (TH + 20) + row * (TH + 20)
            cmp.paste(im, (x, y))
            dc.text((x + 4, y + TH + 1), 'f%03d  %s' % (k, label), font=F, fill='black')
    cmp.save(OUT / 'final_preview_compare.png')
    print('对照', OUT / 'final_preview_compare.png')

    # 20 帧拼版
    sheet_sel = [1, 7, 13, 19, 25, 31, 37, 43, 49, 55, 61, 67, 73, 79, 85, 91, 97, 103, 109, 118]
    sheet = Image.new('RGB', (4 * TW, 5 * (TH + 18)), 'white')
    d = ImageDraw.Draw(sheet)
    for i, k in enumerate(sheet_sel):
        p = FR / ('f%04d.png' % k)
        if not p.exists():
            continue
        im = Image.open(p).convert('RGB').resize((TW, TH), Image.LANCZOS)
        x, y = (i % 4) * TW, (i // 4) * (TH + 18)
        sheet.paste(im, (x, y))
        stage = '走路' if k <= 72 else ('站稳' if k <= 84 else '抬手挥手')
        d.text((x + 4, y + TH + 1), 'f%03d  t=%.2fs  %s' % (k, (k - 1) / FPS, stage), font=F, fill='black')
    sheet.save(OUT / 'preview_contact.png')
    print('拼版', OUT / 'preview_contact.png')

    # 档位报告图
    plt.rcParams['font.family'] = 'WenQuanYi Micro Hei'
    R = json.load(open(BENCH, encoding='utf-8'))
    names = [c['name'] for c in R['configs']]
    spf = [c['secPerFrame'] for c in R['configs']]
    est = [c['est120fSec'] / 60 for c in R['configs']]
    fig, ax = plt.subplots(figsize=(8, 4.2), dpi=150)
    bars = ax.bar(names, spf, color=['#b2762b', '#d0a35c', '#7a9a7e', '#8e93a0'])
    for b, v, e in zip(bars, spf, est):
        ax.text(b.get_x() + b.get_width() / 2, v + .2, '%.2fs/帧\n120帧≈%.1f分' % (v, e),
                ha='center', fontsize=9, color='#1d2126')
    ax.set_ylabel('单帧渲染耗时（秒）', fontsize=10)
    ax.set_title('渲染档位 benchmark · Blender 3.0.1 EEVEE · 同一进程 8 帧样本\n'
                 '首配置含 shader 编译开销；v3 精修档 120 帧实测 698s = 5.82s/帧', fontsize=10.5)
    ax.set_ylim(0, max(spf) * 1.28)
    ax.spines[['top', 'right']].set_visible(False)
    fig.tight_layout()
    fig.savefig(OUT / 'bench_report.png', facecolor='white')
    plt.close(fig)

    json.dump({'render_meta': M,
               'movie': dest.name, 'contact': 'preview_contact.png',
               'compare': 'final_preview_compare.png', 'bench': 'bench_report.png',
               'duration': NF / FPS,
               'audio': '与 v1/v2/v3 逐字节相同的 75 BPM 程序化节拍',
               'conclusion': '预览档 EEVEE 8 samples / 75% 分辨率，全片耗时见 render_meta.json；'
                             '造型、骨架、动作、材质、Fresnel 描边、眨眼与 v3 完全一致，仅渲染参数不同。'},
              open(OUT / 'delivery.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
    print('交付清单', OUT / 'delivery.json')


if __name__ == '__main__':
    main()
