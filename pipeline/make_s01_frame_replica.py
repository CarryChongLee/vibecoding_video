# -*- coding: utf-8 -*-
"""S01 单镜逐帧复刻：从用户抽出的 10 帧反推「什么动、什么不动」，再按帧重建。

输入：/data/inputs/F001..F010（480x270 / 30fps / 0.000–0.300s，《公开承诺》S01）
产物：out/s01_replica_10/ 逐帧 PNG、out/s01_replica_contact.png 对照拼版
     out/s01_replica_2s.mp4（同语法拉成 S01 镜长 2.30s 的循环成片）

结论（由 10 帧累计差 + ROI 差实测）：
  · 完全静止：人物剪影、沙发、台灯与光柱、柜子、窗帘、右上「十月Archive」
  · 独立在动：日历 20→21（含翻页纸与撕下飞出的蓝纸）、一串带数字的便签沿曲线
    路径 stagger 飘落、左下纸片堆、手中物件的白→蓝光点、字幕 alpha 淡入
  · 没有整帧推近、没有相机运镜、没有全局光晕呼吸

实现（= Flash 的三档同时用上）：
  1. 静态层锁死：10 帧逐像素中值 = 背景建模，自动滤掉所有 transient 物件
  2. 逐帧动画档：日历区域做背景差分成 sprite 序列，按帧号索引（数字变化补间算不出来）
  3. 元件/实例档：一张便签 sprite 沿曲线路径，N 个 stagger 实例各自旋转位移
  4. 独立字幕层：alpha 曲线 0→0.5→1，不写进底图
  5. 星尘/光点：常驻轻闪 + 蓝点渐变
不新增文字、不改角标、不动人物；全部由 t 派生，无随机、无时钟。
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = Path('/data/inputs')
OUT = ROOT / 'out'
OUT.mkdir(exist_ok=True)
W, H = 480, 270
FPS = 30
DT = 1 / 30

FILES = sorted(SRC.glob('F0*.png'))
assert len(FILES) == 10, len(FILES)
FR = [np.asarray(Image.open(f).convert('RGB'), dtype=np.float32) for f in FILES]

# ---------------- 1. 静态层：逐像素中值背景建模 ----------------
stack = np.stack(FR, axis=0)
STATIC = np.median(stack, axis=0).astype(np.float32)

# 中值里字幕可能残留（后 8 帧都有字幕）→ 用 F001 的字幕带覆盖，F001 无字幕
STATIC[int(.80 * H):, :] = FR[0][int(.80 * H):, :]
# 日历框用 F001 的干净「20」固定住，后续只叠变化部分
CAL = (90, 54, 134, 114)          # x0,y0,x1,y1
cx0, cy0, cx1, cy1 = CAL
STATIC[cy0:cy1, cx0:cx1] = FR[0][cy0:cy1, cx0:cx1]
# 中值建模会糊掉「静止但细」的物件 → 用 F001 补回手中三角、左下纸片堆
for (a, b, c, d) in [(328, 118, 396, 182), (0, 200, 130, 270)]:
    STATIC[b:d, a:c] = FR[0][b:d, a:c]


def soft_alpha(diff, thr=26, feather=1.5):
    """背景差分抠像：变化越大越不透明，边缘柔化避免硬边。"""
    a = np.clip((np.abs(diff).mean(axis=2) - thr) / 46.0, 0, 1)
    if feather:
        im = Image.fromarray((a * 255).astype(np.uint8), 'L').filter(ImageFilter.GaussianBlur(feather))
        a = np.asarray(im, dtype=np.float32) / 255.0
    return a


# ---------------- 2. 日历：逐帧动画档（state frames） ----------------
CAL_SPRITES = []
# 软边矩形 alpha：日历框位置固定，只换内容 → Flash 的「逐帧动画」档
_yy, _xx = np.mgrid[0:cy1-cy0, 0:cx1-cx0].astype(np.float32)
_fe = 3.0
_fa = np.minimum.reduce([np.clip(_xx/_fe,0,1), np.clip((cx1-cx0-1-_xx)/_fe,0,1),
                         np.clip(_yy/_fe,0,1), np.clip((cy1-cy0-1-_yy)/_fe,0,1)])
for i, f in enumerate(FR):
    CAL_SPRITES.append((f[cy0:cy1, cx0:cx1].copy(), _fa.copy()))

# ---------------- 3. 便签元件：从 F006 抠一张干净纸片当 sprite ----------------
NOTE_BOXES = [(135, 120, 165, 150, 5), (158, 122, 188, 152, 7), (174, 172, 204, 202, 9)]
NOTES = []
for (nx0, ny0, nx1, ny1, fi) in NOTE_BOXES:
    note_rgb = FR[fi][ny0:ny1, nx0:nx1].copy()
    note_a = soft_alpha(note_rgb - STATIC[ny0:ny1, nx0:nx1], thr=20, feather=0.8)
    im = Image.fromarray(np.clip(note_rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    im.putalpha(Image.fromarray((note_a * 255).astype(np.uint8), 'L'))
    NOTES.append(im)
NOTE = NOTES[0]

# 曲线路径：从日历下方往中下，实测热区 gx=2..3 / gy=2..5
def note_path(p):
    """p∈[0,1] → (x,y,rot)，沿轻弯曲线下落并缓慢自转。"""
    x = 128 + 62 * p + 14 * np.sin(np.pi * p)
    y = 84 + 96 * p
    rot = -14 + 34 * p
    return x, y, rot


def paste_sprite(base, spr, x, y, rot=0.0, op=1.0):
    s = spr.copy()
    if rot:
        s = s.rotate(float(rot), resample=Image.BILINEAR, expand=False)
    arr = np.asarray(s, dtype=np.float32)
    a = np.clip(arr[:, :, 3:4] / 255.0 * op, 0, 1)
    rgb = arr[:, :, :3]
    sw, sh = s.size
    px, py = int(x - sw / 2), int(y - sh / 2)
    tx0, ty0, tx1, ty1 = max(0, px), max(0, py), min(W, px + sw), min(H, py + sh)
    if tx1 <= tx0 or ty1 <= ty0: return
    sx0, sy0 = tx0 - px, ty0 - py
    aa = a[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
    blk = rgb[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
    base[ty0:ty1, tx0:tx1] = blk * aa + base[ty0:ty1, tx0:tx1] * (1 - aa)


# ---------------- 4. 独立字幕层：从 F010 抠字，按 alpha 曲线淡入 ----------------
SUB_BOX = (140, 226, 340, 262)
sx0, sy0, sx1, sy1 = SUB_BOX
f10 = FR[9]
sub_rgb = f10[sy0:sy1, sx0:sx1]
sub_a = soft_alpha(sub_rgb - FR[0][sy0:sy1, sx0:sx1], thr=30, feather=1.0)
SUB = Image.fromarray(np.clip(sub_rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
SUB.putalpha(Image.fromarray((sub_a * 255).astype(np.uint8), 'L'))


def subtitle_alpha(t):
    """0.000 无 → 0.033 半透 → 0.100 全亮，之后稳定。"""
    return float(np.clip(t / 0.10, 0, 1)) ** 0.7


# ---------------- 5. 星尘 + 手中光点 ----------------
rng = np.random.default_rng(1980)
DUST = np.zeros((H, W), np.float32)
for _ in range(180):
    x, y = rng.uniform(0, W), rng.uniform(0, H)
    r, a = rng.uniform(.4, 1.3), rng.uniform(.2, .7)
    x0, x1 = max(0, int(x - r * 3)), min(W, int(x + r * 3))
    y0, y1 = max(0, int(y - r * 3)), min(H, int(y + r * 3))
    if x1 > x0 and y1 > y0:
        DUST[y0:y1, x0:x1] += a * np.clip(1 - np.sqrt(
            ((np.arange(x0, x1)[None, :] - x) / (r * 2)) ** 2 +
            ((np.arange(y0, y1)[:, None] - y) / (r * 2)) ** 2), 0, 1)
DUST = np.clip(DUST, 0, 1)


def render(t, frame_i=None):
    """frame_i 给定时走 10 帧状态序列；否则按 t 用同一套语法生成。"""
    base = STATIC.copy()

    # 3. 便签：N 个 stagger 实例沿同一条曲线路径
    N = 3
    for i in range(N):
        p = (t / 2.3 * 0.85 + i / N) % 1.0
        x, y, rot = note_path(p)
        op = 0.82 + 0.18 * np.sin(np.pi * p)
        paste_sprite(base, NOTES[i % len(NOTES)], x, y, rot, op)
    # 左下纸片堆：实测也在轻微翻动/新增纸片（原帧累计差 16.86）
    for i, (x, y, r0) in enumerate([(30, 246, -26), (58, 240, 12), (82, 254, -8)]):
        paste_sprite(base, NOTES[i % len(NOTES)], x, y, r0 + 5 * np.sin(t * 3 + i), .40)

    # 2. 日历：逐帧动画档
    idx = frame_i if frame_i is not None else min(9, int(t / DT))
    crgb, ca = CAL_SPRITES[int(np.clip(idx, 0, 9))]
    aa = ca[:, :, None]
    base[cy0:cy1, cx0:cx1] = crgb * aa + base[cy0:cy1, cx0:cx1] * (1 - aa)

    # 5. 手中白→蓝光点
    gx, gy = 346, 161
    blue = float(np.clip(t / 0.28, 0, 1))
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    rr = np.sqrt((xx - gx) ** 2 + (yy - gy) ** 2)
    halo = np.clip(1 - rr / 9, 0, 1) ** 2
    col = np.array([255, 255, 255], np.float32) * (1 - blue) + np.array([90, 160, 255], np.float32) * blue
    base += halo[:, :, None] * col[None, None, :] * 0.82

    # 星尘轻闪
    d = np.roll(DUST, int(t * 6) % W, axis=1)
    base += d[:, :, None] * np.array([215, 220, 235], np.float32)[None, None, :] * (0.045 + 0.02 * np.sin(t * 5) ** 2)

    # 4. 独立字幕层
    sa = subtitle_alpha(t)
    if sa > 0:
        s = SUB.copy(); s.putalpha(s.getchannel('A').point(lambda v: int(v * sa)))
        arr = np.asarray(s, dtype=np.float32)
        a = arr[:, :, 3:4] / 255.0
        base[sy0:sy1, sx0:sx1] = arr[:, :, :3] * a + base[sy0:sy1, sx0:sx1] * (1 - a)

    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')


def main():
    d = OUT / 's01_replica_10'; d.mkdir(exist_ok=True)
    for i in range(10):
        render(i * DT, frame_i=i).save(d / ('R%03d.png' % (i + 1)))

    # 并排对照：上原帧、下复刻
    tw, th = 480, 270
    contact = Image.new('RGB', (5 * tw, 2 * (th + 18)), 'white')
    dr = ImageDraw.Draw(contact)
    for i in range(10):
        x = (i % 5) * tw
        contact.paste(Image.open(FILES[i]).convert('RGB'), (x, 0))
        contact.paste(Image.open(d / ('R%03d.png' % (i + 1))), (x, th + 18))
        dr.text((x + 4, th + 2), '原帧 F%03d  %.3fs' % (i + 1, i * DT), fill='black')
        dr.text((x + 4, 2 * th + 20), '复刻 R%03d' % (i + 1), fill='black')
    contact.save(OUT / 's01_replica_contact.png')

    # S01 镜长 2.30s 循环成片（30fps，69 帧），2 倍放大后输出
    vd = OUT / '_frames_s01'; vd.mkdir(exist_ok=True)
    N = int(2.30 * FPS)
    for i in range(N):
        render(i / FPS).resize((960, 540), Image.LANCZOS).save(vd / ('f%04d.png' % i))
    silent = OUT / '_silent_s01.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                    '-i', str(vd / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
                    '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)], check=True)
    # 克制节拍
    SR = 44100; n = int(2.30 * SR); aud = np.zeros(n)
    for b in range(5):
        i0 = b * int(.5 * SR)
        tt = np.arange(int(.2 * SR)) / SR
        sig = .5 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 26) + 46) / SR) * np.exp(-tt * 15)
        aud[i0:i0 + len(sig)] += sig[:n - i0] if i0 + len(sig) > n else sig
    aud = aud / max(1e-6, np.abs(aud).max()) * .7
    wav = OUT / '_beat_s01.wav'
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((aud * 32767).astype(np.int16).tobytes())
    dest = OUT / 's01_replica_2s.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
    print('saved', dest)


if __name__ == '__main__':
    main()
