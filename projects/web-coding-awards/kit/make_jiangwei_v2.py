# -*- coding: utf-8 -*-
"""第 02 期《降维匹配》v2：按参考片视觉重做——浅色实验报告 + 扁平矢量具象物 + 大字排版。

用法：python projects/web-coding-awards/kit/make_jiangwei_v2.py
产物：out/jiangwei_v2_32s.mp4（1280x720 / 24fps / 32s / BPM120 / 64 拍 / 带音）

v1 的问题（对照参考片诊断）：
  深梅紫暗底 + 火柴人线条 = 叙事分镜质感，不是知识短片质感；
  抽象「区间尺」代替具象物（大衣/围巾/手表/巧克力）；
  角标栏与出处条长期占版面；字重单一、无排版层级；全屏闪白太工程感。

v2 改动：
  米白纸底 + 墨黑大字 + 金黄单一强调、朱红只用于「反转」；
  一屏一个「实验界面」卡；具象物扁平矢量绘制；
  无角标栏、出处集中片尾；弹入动效改为元素级缩放/位移，不做整屏闪白；
  数字滚动、价格标签、层级条、勾选与反转箭头全部随拍卡点。
事实纪律仍见 data/facts.md，音轨仍是 120 BPM 程序化电子节拍（无旁白、无人声）。
"""
import math
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
EP = ROOT / 'projects/web-coding-awards/episodes/20261224-jiangwei-pipei'
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'

W, H, FPS = 1280, 720, 24
TOTAL, BEAT = 32.0, 0.5
N = int(TOTAL * FPS)
SR = 44100

# ---- 浅色「实验报告」色板 ----
PAPER = (245, 242, 234)
WHITE = (255, 255, 255)
INK = (26, 26, 28)
INK2 = (78, 76, 72)
MUTE = (140, 136, 128)
LINE = (223, 218, 207)
GOLD = (240, 168, 52)
GOLD_L = (252, 213, 132)
GOLD_D = (176, 112, 30)
RED = (208, 68, 56)
SOFT = (238, 233, 222)
DARK = (26, 26, 30)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, t):
    u = clamp((t - a) / (b - a))
    return u * u * (3 - 2 * u)


def lerp(a, b, u):
    return a + (b - a) * u


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400])
        print(r.stderr[-1800:])
        sys.exit(r.returncode)


_FC = {}


def font(sz):
    if sz not in _FC:
        _FC[sz] = ImageFont.truetype(FONT, sz)
    return _FC[sz]


def text(d, s, xy, sz, color=INK, anchor='mm', bold=0, alpha=255, pop=1.0):
    """大字排版：bold 用 stroke 模拟加粗；pop 做元素级弹入缩放。"""
    if alpha <= 2 or pop <= 0.05:
        return
    f = font(max(8, int(sz * pop)))
    fill = tuple(int(c * alpha / 255) for c in color) if alpha < 255 else color
    kw = dict(font=f, fill=fill, anchor=anchor)
    if bold:
        kw.update(stroke_width=bold, stroke_fill=fill)
    d.text(xy, s, **kw)


def pop(bt):
    u = clamp(bt / 0.16)
    return 1.16 - 0.16 * (u * u * (3 - 2 * u))


def rrect(d, box, r=18, fill=WHITE, outline=LINE, width=2):
    d.rounded_rectangle(box, radius=r, fill=fill, outline=outline, width=width)


def glow(img, cx, cy, r, color, strength=0.5):
    r = int(r)
    s = r * 2
    g = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    for k in range(16, 0, -1):
        rr = int(r * k / 16)
        a = int(255 * strength * (1 - k / 16) ** 1.7)
        gd.ellipse([r - rr, r - rr, r + rr, r + rr], fill=color + (a,))
    g = g.filter(ImageFilter.GaussianBlur(max(1, r // 9)))
    img.paste(g, (int(cx - r), int(cy - r)), g.split()[3])


# ---------------- 扁平矢量具象物 ----------------
def icon_person(d, cx, cy, s=1.0):
    """扁平人物：圆头 + 梯形身 + 手臂，抱礼盒。"""
    hr = 34 * s
    d.ellipse([cx - hr, cy - 190 * s - hr, cx + hr, cy - 190 * s + hr], fill=INK)
    d.polygon([(cx - 58 * s, cy - 150 * s), (cx + 58 * s, cy - 150 * s),
               (cx + 72 * s, cy + 10 * s), (cx - 72 * s, cy + 10 * s)], fill=(58, 62, 76))
    d.line([(cx - 48 * s, cy - 132 * s), (cx - 84 * s, cy - 36 * s)],
           fill=(76, 80, 96), width=int(20 * s))
    d.line([(cx + 48 * s, cy - 132 * s), (cx + 92 * s, cy - 60 * s)],
           fill=(76, 80, 96), width=int(20 * s))


def icon_gift(d, cx, cy, s=1.0):
    w = 62 * s
    rrect(d, [cx - w, cy - w * 0.72, cx + w, cy + w * 0.72], r=int(8 * s),
          fill=GOLD, outline=GOLD_D, width=3)
    rrect(d, [cx - w, cy - w * 0.92, cx + w, cy - w * 0.72], r=int(5 * s),
          fill=GOLD_L, outline=GOLD_D, width=2)
    d.rectangle([cx - 8 * s, cy - w * 0.92, cx + 8 * s, cy + w * 0.72], fill=RED)
    d.arc([cx - 32 * s, cy - w * 0.92 - 30 * s, cx, cy - w * 0.7], 180, 360, fill=RED, width=int(5 * s))
    d.arc([cx, cy - w * 0.92 - 30 * s, cx + 32 * s, cy - w * 0.7], 180, 360, fill=RED, width=int(5 * s))


def icon_coins(d, cx, cy, s=1.0, glow_img=None):
    if glow_img is not None:
        glow(glow_img, cx, cy, 190 * s, GOLD_L, 0.55)
    for i in range(9):
        x = cx + ((i % 3) - 1) * 52 * s
        y = cy - (i // 3) * 24 * s + (i % 2) * 8 * s
        r = 30 * s
        d.ellipse([x - r, y - r * 0.42, x + r, y + r * 0.42], fill=GOLD, outline=GOLD_D, width=3)
        d.ellipse([x - r * 0.62, y - r * 0.27, x + r * 0.62, y + r * 0.27], outline=GOLD_D, width=2)


def icon_scarf(d, cx, cy, s=1.0, col=GOLD):
    """围巾：两条带流苏的弯带。"""
    d.line([(cx - 30 * s, cy - 60 * s), (cx - 34 * s, cy + 20 * s),
            (cx + 6 * s, cy + 58 * s)], fill=col, width=int(30 * s), joint='curve')
    d.line([(cx + 30 * s, cy - 60 * s), (cx + 26 * s, cy + 8 * s),
            (cx + 44 * s, cy + 54 * s)], fill=col, width=int(30 * s), joint='curve')
    for dx in (-44, -30, -16, 32, 46, 60):
        d.line([(cx + dx * s, cy + 56 * s), (cx + dx * s, cy + 74 * s)], fill=GOLD_D, width=int(3 * s))


def icon_coat(d, cx, cy, s=1.0, col=(96, 100, 118)):
    """大衣：衣身 + 两袖 + 领 + 扣子。"""
    body = [(cx - 42 * s, cy - 62 * s), (cx + 42 * s, cy - 62 * s),
            (cx + 54 * s, cy + 72 * s), (cx - 54 * s, cy + 72 * s)]
    d.polygon(body, fill=col)
    d.polygon([(cx - 42 * s, cy - 60 * s), (cx - 78 * s, cy - 38 * s),
               (cx - 70 * s, cy + 34 * s), (cx - 44 * s, cy + 16 * s)], fill=col)
    d.polygon([(cx + 42 * s, cy - 60 * s), (cx + 78 * s, cy - 38 * s),
               (cx + 70 * s, cy + 34 * s), (cx + 44 * s, cy + 16 * s)], fill=col)
    d.polygon([(cx - 24 * s, cy - 64 * s), (cx, cy - 24 * s), (cx + 24 * s, cy - 64 * s)], fill=(220, 218, 210))
    d.line([(cx, cy - 24 * s), (cx, cy + 70 * s)], fill=(220, 218, 210), width=int(3 * s))
    for yy in (-4, 22, 48):
        d.ellipse([cx + 8 * s, cy + yy * s - 3, cx + 14 * s, cy + yy * s + 3], fill=GOLD_L)


def icon_watch(d, cx, cy, s=1.0):
    r = 40 * s
    d.rounded_rectangle([cx - 18 * s, cy - 78 * s, cx + 18 * s, cy - 30 * s], radius=8, fill=(96, 100, 118))
    d.rounded_rectangle([cx - 18 * s, cy + 30 * s, cx + 18 * s, cy + 78 * s], radius=8, fill=(96, 100, 118))
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=WHITE, outline=INK, width=int(4 * s))
    d.line([(cx, cy), (cx, cy - 24 * s)], fill=INK, width=int(4 * s))
    d.line([(cx, cy), (cx + 18 * s, cy + 8 * s)], fill=INK, width=int(4 * s))
    d.ellipse([cx - 4, cy - 4, cx + 4, cy + 4], fill=RED)


def icon_chocolate(d, cx, cy, s=1.0):
    w = 62 * s
    rrect(d, [cx - w, cy - 48 * s, cx + w, cy + 48 * s], r=int(10 * s), fill=RED, outline=(150, 42, 36), width=3)
    for r in range(2):
        for c in range(3):
            x = cx - w + 12 * s + c * 40 * s
            y = cy - 36 * s + r * 38 * s
            d.rectangle([x, y, x + 32 * s, y + 30 * s], fill=(104, 62, 48), outline=(190, 130, 96), width=2)
    d.line([(cx, cy - 48 * s), (cx, cy + 48 * s)], fill=(240, 200, 160), width=int(4 * s))


def tag(d, x, y, s, fill=GOLD, fg=INK, sz=30):
    f = font(sz)
    bb = d.textbbox((0, 0), s, font=f)
    w = bb[2] - bb[0] + 32
    rrect(d, [x, y, x + w, y + sz + 22], r=10, fill=fill, outline=fill, width=0)
    d.text((x + 16, y + 8), s, font=f, fill=fg)
    return w


def hairline(d, x1, y1, x2, y2):
    d.line([(x1, y1), (x2, y2)], fill=LINE, width=2)


# ---------------- 每帧画面 = f(t) ----------------
def frame(t):
    img = Image.new('RGB', (W, H), PAPER)
    d = ImageDraw.Draw(img)
    beat = int(t / BEAT)
    bt = t - beat * BEAT
    pp = pop(bt)
    # 每拍的节奏只体现在元素上，不做全屏闪白：顶部一条细进度条推进
    seg = (beat % 8) / 8
    d.rounded_rectangle([72, 40, W - 72, 46], radius=3, fill=LINE)
    d.rounded_rectangle([72, 40, 72 + (W - 144) * seg, 46], radius=3, fill=GOLD)

    # ============ A1 钩子 0–4s ============
    if t < 4:
        b = beat
        text(d, '为什么有的人送礼', (640, 112), 56, INK, bold=2,
             pop=pp if b == 0 else 1.0)
        if b >= 2:
            text(d, '明明花得更少', (640, 186), 76, INK, bold=2,
                 pop=pp if b == 2 else 1.0)
        if b >= 4:
            text(d, '却更显大方？', (640, 262), 76, GOLD_D, bold=3,
                 pop=pp if b == 4 else 1.0)
        icon_coins(d, 340, 520, 1.25, glow_img=img)
        icon_person(d, 840, 545, 1.15)
        icon_gift(d, 986, 470, 0.72)
        if b >= 6:
            tag(d, 92, 620, '1998 · 一个关于「怎么选」的实验', fill=SOFT, fg=INK2, sz=24)

    # ============ A2 实验界面 4–12s ============
    elif t < 12:
        b = beat - 8
        rrect(d, [96, 92, 1184, 636], r=24, fill=WHITE, outline=LINE, width=2)
        text(d, '降维匹配', (140, 140), 52, INK, anchor='lm', bold=2,
             pop=pp if b == 0 else 1.0)
        text(d, 'EXPERIMENT · 1998', (1140, 142), 26, MUTE, anchor='rm')
        hairline(d, 140, 184, 1140, 184)
        # 两行对比，逐拍画出
        rows = [
            dict(y=248, icon='scarf', name='围巾', price=45, lo=5, hi=50, lv='顶配', hot=True, b0=1),
            dict(y=424, icon='coat', name='大衣', price=55, lo=50, hi=500, lv='入门', hot=False, b0=5),
        ]
        for r in rows:
            if b < r['b0']:
                continue
            u = smooth(r['b0'], r['b0'] + 2, b) if b < r['b0'] + 2 else 1.0
            alpha = int(255 * u)
            dy = int((1 - u) * 26)
            y = r['y'] + dy
            box = [140, y - 62, 1140, y + 76]
            rrect(d, box, r=16, fill=(255, 249, 234) if r['hot'] else SOFT,
                  outline=GOLD if r['hot'] else LINE, width=3 if r['hot'] else 2)
            if r['icon'] == 'scarf':
                icon_scarf(d, 210, y + 4, 0.82)
            else:
                icon_coat(d, 210, y + 4, 0.82)
            text(d, r['name'], (280, y - 22), 34, INK, anchor='lm', bold=1, alpha=alpha)
            text(d, '品类 %d–%d 美元' % (r['lo'], r['hi']), (280, y + 26), 24, MUTE, anchor='lm', alpha=alpha)
            if b >= r['b0'] + 1:
                text(d, '$%d' % r['price'], (720, y + 2), 64,
                     GOLD_D if r['hot'] else INK2, bold=2, pop=pp if b == r['b0'] + 1 else 1.0)
            if b >= r['b0'] + 2:
                tag(d, 900, y - 22, r['lv'], fill=GOLD if r['hot'] else LINE, sz=32)
                # 层级条：光点在品类区间中的相对位置
                x0, x1 = 900, 1100
                d.rounded_rectangle([x0, y + 40, x1, y + 54], radius=7, fill=LINE)
                m = x0 + (x1 - x0) * clamp((r['price'] - r['lo']) / (r['hi'] - r['lo']))
                d.ellipse([m - 10, y + 37, m + 10, y + 57], fill=GOLD_D if r['hot'] else INK2)
        if b >= 12:
            text(d, '只看其中一件，你觉得哪份更用心？', (640, 594), 32, INK, bold=1)

    # ============ A3 单独 / 联合 12–20s ============
    elif t < 20:
        b = beat - 24
        single = b < 8
        rrect(d, [96, 92, 1184, 636], r=24, fill=WHITE, outline=LINE, width=2)
        text(d, '单独评价' if single else '联合评价 · 摆在一起',
             (140, 142), 48, INK, anchor='lm', bold=2, pop=pp if b in (0, 8) else 1.0)
        text(d, 'SINGLE' if single else 'JOINT', (1140, 144), 26, MUTE, anchor='rm')
        hairline(d, 140, 186, 1140, 186)
        # 两条结果行
        for i, (name, price, lv, hot) in enumerate([('围巾', 45, '顶配', single),
                                                    ('大衣', 55, '入门', not single)]):
            y = 280 + i * 176
            rrect(d, [140, y - 62, 1140, y + 76], r=16,
                  fill=(255, 249, 234) if hot else SOFT,
                  outline=GOLD if hot else LINE, width=3 if hot else 2)
            if i == 0:
                icon_scarf(d, 210, y + 4, 0.82)
            else:
                icon_coat(d, 210, y + 4, 0.82)
            text(d, name, (280, y - 20), 34, INK, anchor='lm', bold=1)
            text(d, '$%d' % price, (660, y + 2), 60, GOLD_D if hot else INK2, bold=2)
            tag(d, 860, y - 22, lv, fill=GOLD if hot else LINE, sz=30)
            if hot and b >= (3 if single else 9):
                text(d, '更慷慨 ✓', (1080, y + 44), 28,
                     RED if not single else GOLD_D, anchor='rm', bold=1,
                     pop=pp if b == (3 if single else 9) else 1.0)
        if single:
            if b >= 5:
                text(d, '人判断不了绝对价值，只能看它在同类里算好还是差',
                     (640, 594), 30, INK2)
        else:
            if b >= 11:
                # 右侧竖向反转箭头，不横穿卡片压住文字
                d.line([(1092, 268), (1092, 440)], fill=RED, width=5)
                d.polygon([(1092, 452), (1080, 430), (1104, 430)], fill=RED)
                text(d, '结论反转', (640, 594), 40, RED, bold=2,
                     pop=pp if b == 11 else 1.0)

    # ============ A4 第二个例子 20–26s ============
    elif t < 26:
        b = beat - 40
        text(d, '同样两百元', (640, 110), 56, INK, bold=2, pop=pp if b == 0 else 1.0)
        tag(d, 990, 96, '举例 · 不是实验内容', fill=SOFT, fg=INK2, sz=24)
        flip = smooth(4, 8, b)
        for i, (name, icon, top) in enumerate([('普通手表', 'watch', False),
                                               ('一小盒巧克力', 'chocolate', True)]):
            x = 150 + i * 520
            hot = (top and flip > 0.5) or (not top and flip < 0.5)
            rrect(d, [x, 200, x + 460, 560], r=22, fill=WHITE,
                  outline=GOLD if hot else LINE, width=4 if hot else 2)
            if icon == 'watch':
                icon_watch(d, x + 230, 320, 1.05)
            else:
                icon_chocolate(d, x + 230, 320, 1.05)
            text(d, name, (x + 230, 434), 38, INK, bold=1)
            d.rounded_rectangle([x + 70, 480, x + 390, 496], radius=8, fill=LINE)
            u = 0.16 if hot else 0.84
            m = x + 70 + 320 * u
            d.ellipse([m - 12, 476, m + 12, 500], fill=GOLD_D if hot else INK2)
            text(d, '顶配' if hot else '入门', (x + 230, 526), 30,
                 GOLD_D if hot else MUTE, bold=1)
        if b >= 9:
            text(d, '小品类里的顶配 > 大品类里的入门', (640, 626), 38, GOLD_D, bold=2)

    # ============ A5 招式与边界 26–30s ============
    elif t < 30:
        b = beat - 52
        rrect(d, [96, 100, 1184, 620], r=24, fill=DARK, outline=DARK, width=2)
        text(d, '真舍与假舍', (140, 158), 34, GOLD_L, anchor='lm', bold=1)
        if b >= 0:
            text(d, '别送大件里的普通款', (640, 268), 58, WHITE, bold=2,
                 pop=pp if b == 0 else 1.0)
        if b >= 2:
            text(d, '送小件里的顶配', (640, 360), 84, GOLD, bold=3,
                 pop=pp if b == 2 else 1.0)
        if b >= 4:
            text(d, '仅单独送礼时适用 · 对方不横向比价', (640, 448), 30, (200, 198, 192))
        if b >= 5:
            text(d, 'Hsee 1998 评估性假说 / Vonasch 等 2023 复现', (640, 524), 24, MUTE)
            text(d, '联合评价下的反转不如原实验稳定 · 片中不出现样本量与均值数字',
                 (640, 556), 22, MUTE)

    # ============ A6 答案与收尾 30–32s ============
    else:
        b = beat - 60
        text(d, '少花了钱，反而更大方？', (640, 130), 56, INK, bold=2)
        rrect(d, [180, 220, 1100, 520], r=24, fill=WHITE, outline=GOLD, width=4)
        text(d, '大衣起步价 $50', (640, 300), 46, INK2, bold=1)
        text(d, '$50 已是围巾品类的顶级', (640, 386), 52, GOLD_D, bold=2,
             pop=pp if b == 1 else 1.0)
        text(d, '同等价格下，选更高阶品类的次级产品，更显慷慨',
             (640, 462), 28, MUTE)
        text(d, '叙事示意，非统计口径 · 资料：Hsee 1998 / Vonasch 等 2023',
             (640, 596), 22, MUTE)
        if b >= 2:
            text(d, '下一招 →', (640, 662), 34, INK, bold=1)

    return img


def build_audio(path):
    """120 BPM 程序化电子节拍（与 v1 完全相同，便于 A/B 对照）。"""
    n = int(TOTAL * SR)
    out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(1998)

    def add(start, sig):
        i = int(start * SR)
        j = min(n, i + len(sig))
        if i < n:
            out[i:j] += sig[:j - i]

    def kick(dur=0.20):
        tt = np.arange(int(dur * SR)) / SR
        f = 120 * np.exp(-tt * 26) + 46
        return 0.85 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 15)

    def hat(dur=0.045, amp=0.16):
        tt = np.arange(int(dur * SR)) / SR
        hp = np.diff(np.concatenate([[0], rng.standard_normal(len(tt))]))
        return amp * hp * np.exp(-tt * 90)

    def bass(freq, dur=0.34):
        tt = np.arange(int(dur * SR)) / SR
        return 0.28 * (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(4 * np.pi * freq * tt)) * np.exp(-tt * 5)

    def impact():
        dur = 0.55
        tt = np.arange(int(dur * SR)) / SR
        return (0.30 * np.sin(2 * np.pi * (180 + 900 * tt) * tt) * np.exp(-tt * 4)
                + rng.standard_normal(len(tt)) * np.exp(-tt * 22) * 0.18)

    acts = [0.0, 4.0, 12.0, 20.0, 26.0, 30.0]
    roots = [55, 58, 62, 58, 65, 55]
    for b in range(int(TOTAL / BEAT)):
        t0 = b * BEAT
        act = max(i for i, a in enumerate(acts) if a <= t0 + 1e-6)
        add(t0, kick(0.22 if b % 8 == 0 else 0.20))
        add(t0, hat(amp=0.12 if b % 4 else 0.20))
        add(t0 + BEAT / 2, hat(amp=0.10))
        add(t0 + BEAT * 0.75, hat(amp=0.055))
        if b % 2 == 0:
            add(t0, bass(roots[act] if (b // 2) % 4 < 2 else roots[act] * 1.5))
    for a in acts[1:]:
        add(a - 0.22, impact())
    out[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
    peak = np.max(np.abs(out))
    out = out / peak * 0.88
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())


def main():
    frames = EP / 'out/_frames_v2'
    frames.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        frame(i / FPS).save(frames / ('f%04d.png' % i))
        if i % 96 == 0:
            print('frame', i, '/', N, flush=True)
    silent = EP / 'out/_silent_v2.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(frames / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
         '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)])
    wav = EP / 'out/_beat_v2.wav'
    build_audio(wav)
    dest = EP / 'out/jiangwei_v2_32s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', str(dest)])
    print('saved', dest)


if __name__ == '__main__':
    main()
