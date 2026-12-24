# -*- coding: utf-8 -*-
"""第 02 期《降维匹配》v4 · 参考片逐幕严格复刻。

用法：python projects/web-coding-awards/kit/make_jiangwei_v4.py
产物：out/jiangwei_v4_52s.mp4（720x960 / 3:4 / 24fps / 52s / 带音）

v3 失败原因：提取了「视觉元素清单」，却按自己的大字报习惯重排——
字号放大、元素加粗、重复文字、自创幕内容、双卡替单卡、图标走样成色块。
v4 改为按原片逐秒抽帧实测的版式骨架重绘：
  · 每幕的实际框结构（单卡 / 双列 / 无框）、字号、坐标、颜色
  · 小人是「实心发光点 + 半圆拱线」，不是空心圆头+眼+嘴
  · 所有细线图标统一柔光；小字清晰不糊
  · 两行小字字幕在主体下方，不做底部大字
  · 一幕只放原片那一幕真实有的元素，无重复、无自创
复刻依据：data/visual_spec.md + 原片逐秒帧（沙盒内对照，不入库）。
无旁白、无人声，120 BPM 程序化电子节拍；事实纪律见 data/facts.md。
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

W, H, FPS = 720, 960, 24
TOTAL, BEAT = 52.0, 0.5
N = int(TOTAL * FPS)
SR = 44100

BG = (8, 9, 14)
WHITE = (255, 255, 255)
GOLD = (240, 184, 64)
GREEN = (61, 220, 151)
ORANGE = (255, 140, 66)
GREY = (138, 138, 150)
DIM = (98, 100, 112)
PINK = (255, 78, 130)
RED = (240, 62, 92)
BLUE = (74, 155, 255)

TITLE = '送礼买普通大衣，还是最好的围巾?'
SUBTITLE = '人性用法 第4招 · 少即是多'
BRAND = 'KUMI · 人性用法'

_FC, _TC, _LC = {}, {}, {}


def font(sz):
    if sz not in _FC:
        _FC[sz] = ImageFont.truetype(FONT, sz)
    return _FC[sz]


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, t):
    u = clamp((t - a) / (b - a))
    return u * u * (3 - 2 * u)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400]); print(r.stderr[-1600:]); sys.exit(r.returncode)


def tx(s, sz, color, small=False):
    """发光文字层：大字柔光外扩、小字近乎清晰。缓存。"""
    key = (s, sz, color, small)
    if key in _TC:
        return _TC[key]
    f = font(sz)
    bb = f.getbbox(s)
    pad = 26 if small else 40
    w, h = bb[2] - bb[0] + pad * 2, bb[3] - bb[1] + pad * 2
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.text((pad - bb[0], pad - bb[1]), s, font=f, fill=color + (255,))
    if small:
        b = layer.filter(ImageFilter.GaussianBlur(3))
        b.putalpha(b.split()[3].point(lambda v: int(v * 0.62)))
    else:
        b = layer.filter(ImageFilter.GaussianBlur(15))
        b.putalpha(b.split()[3].point(lambda v: int(v * 0.88)))
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(b); out.alpha_composite(layer)
    _TC[key] = out
    return out


def put(img, s, xy, sz, color=WHITE, anchor='mm', alpha=255, small=False, pop=1.0):
    if alpha <= 2 or pop <= 0.05:
        return
    g = tx(s, max(8, int(sz * pop)), color, small)
    if alpha < 255:
        g = g.copy(); g.putalpha(g.split()[3].point(lambda v: int(v * alpha / 255)))
    x, y = xy
    if anchor == 'mm': x -= g.width // 2; y -= g.height // 2
    elif anchor == 'rm': x -= g.width; y -= g.height // 2
    elif anchor == 'lm': y -= g.height // 2
    img.paste(g, (int(x), int(y)), g)


def lines(img, fn, color, blur=5, power=0.75, width=2):
    """发光细线：画到透明层 → 模糊柔光 → 叠原层。fn(d) 用绝对坐标画。"""
    g = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    fn(d)
    b = g.filter(ImageFilter.GaussianBlur(blur))
    b.putalpha(b.split()[3].point(lambda v: int(v * power)))
    img.alpha_composite(b)
    img.alpha_composite(g)


def box(img, rect, color, r=10, w=2, fill=None):
    """发光描边圆角框。"""
    if fill:
        d = ImageDraw.Draw(img); d.rounded_rectangle(rect, radius=r, fill=fill)
    def fn(d):
        d.rounded_rectangle(rect, radius=r, outline=color + (255,), width=w)
    lines(img, fn, color, blur=8, power=0.85)


def base_canvas():
    yy = np.linspace(-1, 1, H)[:, None]; xx = np.linspace(-1, 1, W)[None, :]
    r = np.sqrt(xx ** 2 + (yy * 0.7) ** 2)
    lift = np.clip(1 - r, 0, 1) ** 2 * 8
    arr = np.zeros((H, W, 3), dtype=float); arr[:] = np.array(BG, dtype=float)
    arr += lift[:, :, None]
    arr += np.random.default_rng(1998).normal(0, 1.0, (H, W, 1))
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    dots = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dd = ImageDraw.Draw(dots)
    for cx, cy in [(39, 43), (W - 39, 43), (39, H - 39), (W - 39, H - 39)]:
        for rr, a in [(17, 20), (10, 55), (5, 190), (2, 255)]:
            dd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=GREEN + (a,))
    dbl = dots.filter(ImageFilter.GaussianBlur(10))
    dbl.putalpha(dbl.split()[3].point(lambda v: int(v * 0.8)))
    img.alpha_composite(dbl); img.alpha_composite(dots)
    put(img, TITLE, (W // 2, 97), 40, WHITE)
    put(img, SUBTITLE, (W // 2, 180), 43, GOLD)
    put(img, BRAND, (W // 2, 887), 29, GREY, small=True)
    return img


BASE = base_canvas()


def tag(img, s, x=22, y=287, color=GOLD):
    f = font(15); bb = f.getbbox(s)
    w = bb[2] - bb[0] + 26
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([x, y, x + w, y + 27], radius=6, outline=color + (255,), width=2)
    d.text((x + 13, y + 5), s, font=f, fill=color + (255,))


def head(img, s, note=None, y=337):
    put(img, s, (W // 2, y), 27, WHITE)
    if note:
        for i, ln in enumerate(note.split('\n')):
            put(img, ln, (W // 2, 362 + i * 19), 15, GREY, small=True)


def person(img, cx, cy, color, label=None):
    """参考片小人：实心发光点 + 半圆拱线。cy = 拱的圆心 y。"""
    def fn(d):
        d.arc([cx - 36, cy - 36, cx + 36, cy + 36], 180, 360, fill=color + (255,), width=4)
    lines(img, fn, color, blur=8, power=1.0)
    # 头：柔光实心点
    hy = cy - 36
    for rr, a in [(23, 26), (15, 80), (11, 240)]:
        ImageDraw.Draw(img).ellipse([cx - rr, hy - rr, cx + rr, hy + rr], fill=color + (a,))
    ImageDraw.Draw(img).ellipse([cx - 10, hy - 10, cx + 10, hy + 10], fill=(248, 246, 255, 255))
    if label:
        put(img, label, (cx, cy + 50), 23, color, small=True)


def dot_cap(img, cx, cy, s):
    """蓝色对话胶囊。"""
    f = font(14); bb = f.getbbox(s)
    w = bb[2] - bb[0] + 26
    x0, y0 = cx - w // 2, cy - 15
    box(img, [x0, y0, x0 + w, y0 + 30], BLUE, r=15, w=2)
    ImageDraw.Draw(img).text((x0 + 13, y0 + 6), s, font=f, fill=BLUE + (255,))


def x_mark(img, cx, cy, color=PINK):
    def fn(d):
        d.line([(cx - 20, cy - 20), (cx + 20, cy + 20)], fill=color + (255,), width=5)
        d.line([(cx + 20, cy - 20), (cx - 20, cy + 20)], fill=color + (255,), width=5)
    lines(img, fn, color, blur=8, power=0.8)


def slash(img, cx, cy, color=PINK):
    def fn(d):
        d.line([(cx - 20, cy - 20), (cx + 20, cy + 20)], fill=color + (255,), width=5)
    lines(img, fn, color, blur=8, power=0.8)


def coat(img, cx, cy, color=GOLD, s=1.0):
    """发光细线大衣（参考片形状：V 领 + 两袖 + 中缝）。"""
    P = lambda x, y: (cx + x * s, cy + y * s)
    def fn(d):
        body = [P(-24, -40), P(-40, -26), P(-52, 8), P(-38, 14), P(-34, -2),
                P(-30, 52), P(30, 52), P(34, -2), P(38, 14), P(52, 8),
                P(40, -26), P(24, -40), P(0, -18), P(-24, -40)]
        d.line(body, fill=color + (255,), width=3, joint='curve')
        d.line([P(0, -18), P(0, 52)], fill=color + (200,), width=2)
        for yy in (-4, 16, 36):
            d.ellipse([P(6, yy - 2), P(10, yy + 2)], fill=color + (255,))
    lines(img, fn, color, blur=7, power=0.95)


def scarf(img, cx, cy, color=GREEN, s=1.0):
    """发光细线围巾（横椭圆领 + 两条垂带 + 流苏）。"""
    P = lambda x, y: (cx + x * s, cy + y * s)
    def fn(d):
        d.ellipse([P(-26, -42), P(26, -18)], outline=color + (255,), width=3)
        d.line([P(-14, -20), P(-16, 40)], fill=color + (255,), width=3)
        d.line([P(-4, -20), P(-6, 40)], fill=color + (255,), width=3)
        d.line([P(8, -20), P(10, 40)], fill=color + (255,), width=3)
        d.line([P(20, -20), P(22, 40)], fill=color + (255,), width=3)
        for dx in (-16, -6, 10, 22):
            d.line([P(dx, 40), P(dx, 50)], fill=color + (220,), width=2)
    lines(img, fn, color, blur=7, power=0.95)


def heart(img, cx, cy, color, s=1.0):
    r = 20 * s
    def fn(d):
        d.ellipse([cx - r, cy - r * 0.8, cx, cy + r * 0.2], fill=color + (255,))
        d.ellipse([cx, cy - r * 0.8, cx + r, cy + r * 0.2], fill=color + (255,))
        d.polygon([(cx - r, cy + r * 0.02), (cx + r, cy + r * 0.02), (cx, cy + r * 1.05)],
                  fill=color + (255,))
    lines(img, fn, color, blur=10, power=0.9)


def slider(img, x, y, w, lo, hi, u, color):
    def fn(d):
        d.line([(x, y), (x + w, y)], fill=GREY + (190,), width=2)
        mx = x + w * clamp(u)
        for rr, a in [(13, 30), (8, 80), (4, 255)]:
            d.ellipse([mx - rr, y - rr, mx + rr, y + rr], fill=color + (a,))
    lines(img, fn, color, blur=5, power=0.4)
    d = ImageDraw.Draw(img)
    d.text((x - 4, y + 11), '$%d' % lo, font=font(13), fill=GREY + (255,))
    bb = d.textbbox((0, 0), '$%d' % hi, font=font(13))
    d.text((x + w - (bb[2] - bb[0]) + 4, y + 11), '$%d' % hi, font=font(13), fill=GREY + (255,))


# ---------------- 幕（按原片逐秒实测） ----------------
def act_open(img, t):
    tag(img, 'KUMI · 人性用法 第4招')
    box(img, [78, 372, 642, 500], GOLD, r=8, w=2)
    put(img, '少即是多', (W // 2, 410), 46, GOLD)
    put(img, '原来大方不看花了多少，而看落在哪个层', (W // 2, 458), 14, GREY, small=True)
    put(img, '花得更少', (W // 2, 528), 20, RED, small=True)
    put(img, '还是更好呢?', (W // 2, 556), 18, RED, small=True)
    put(img, '送礼花得更少，反而更大方?', (W // 2, 607), 24, ORANGE)


def act_coat(img, t):
    tag(img, 'KUMI · 人性用法 第4招')
    head(img, '大件里的基础款', '举个例子（不是实验）')
    person(img, 217, 523, PINK, '你')
    person(img, 503, 523, BLUE, '朋友')
    coat(img, 360, 473, GOLD, 1.06)
    put(img, '基础款大衣', (360, 536), 13, GOLD, small=True)
    if 6 <= t < 9:
        slash(img, 360, 425, PINK)
    else:
        x_mark(img, 360, 425, PINK)
        dot_cap(img, 502, 430, '谢谢，挺实用')
    put(img, '大件里的基础款：只够到入门线', (W // 2, 607), 25, RED)
    put(img, '预算只够基础款，他笑着说谢谢' if t >= 6 else '你想显得体面，挑了件大衣',
        (W // 2, 643), 24, ORANGE)


def act_scarf(img, t):
    tag(img, 'KUMI · 人性用法 第4招')
    head(img, '小件里的顶配', '同样的预算，换个选法')
    person(img, 217, 523, PINK, '你')
    person(img, 503, 523, BLUE, '朋友')
    scarf(img, 360, 480, GREEN, 0.98)
    put(img, '?', (495, 440), 30, WHITE, small=True)
    if t >= 14:
        dot_cap(img, 502, 430, '这个选得用心')
    put(img, '送围巾，朋友：?', (W // 2, 607), 25, RED)
    put(img, '送围巾，朋友会更开心?', (W // 2, 643), 24, ORANGE)


def act_transition(img, t):
    tag(img, 'HSEE 1998 · AMBER NOIR')
    put(img, '大家想象收到礼物，只看一件', (W // 2, 520), 26, RED)
    put(img, '1998 年有个实验，只看其中一件', (W // 2, 607), 24, ORANGE)


def act_exp(img, t):
    tag(img, 'HSEE 1998 · AMBER NOIR')
    head(img, '1998 · 送礼评价实验',
         'Hsee 1998 · Journal of Behavioral Decision Making\n全文未获，据摘要，故不画人数和均值')
    if t < 24:
        # 单张青绿框：一组看 $45 围巾 + 围巾 + 区间滑块
        box(img, [67, 410, 400, 590], GREEN, r=8, w=2)
        put(img, '一组看：$45 围巾', (233, 434), 16, GREEN, small=True)
        scarf(img, 233, 490, GREEN, 0.82)
        slider(img, 100, 560, 266, 5, 50, (45 - 5) / 45, GREEN)
    else:
        # 双列：围巾 / 大衣 各一张小框
        for (x0, x1, col, lab, ico, lo, hi, price) in [
            (67, 350, GREEN, '一组看 $45 围巾', 'scarf', 5, 50, 45),
            (370, 653, GOLD, '另一组 $55 大衣', 'coat', 50, 500, 55)]:
            box(img, [x0, 410, x1, 590], col, r=8, w=2)
            put(img, lab, ((x0 + x1) // 2, 434), 15, col, small=True)
            if ico == 'scarf': scarf(img, (x0 + x1) // 2, 490, GREEN, 0.78)
            else: coat(img, (x0 + x1) // 2, 490, GOLD, 0.78)
            slider(img, x0 + 26, 560, (x1 - x0) - 52, lo, hi,
                   (price - lo) / (hi - lo), col)
    put(img, '45美元围巾，价位5到50' if t < 24 else '45美元大衣，价位50到500',
        (W // 2, 643), 24, ORANGE)


def act_result(img, t):
    tag(img, 'HSEE 1998 · AMBER NOIR')
    head(img, '1998 · 送礼评价实验',
         '各自只看一件礼物（分组分开评价）\n两颗心一样大：只用颜色和字标方向，不画原始分数')
    box(img, [67, 410, 653, 580], GREEN, r=8, w=2)
    d = ImageDraw.Draw(img)
    d.line([(360, 410), (360, 580)], fill=(70, 110, 100, 160), width=1)
    put(img, '$45 围巾', (213, 438), 18, GREEN, small=True)
    put(img, '$55 大衣', (507, 438), 18, GREY, small=True)
    heart(img, 213, 495, GREEN, 1.0)
    heart(img, 507, 495, GREY, 1.0)
    put(img, '单独评价，更慷慨', (213, 552), 14, GREEN, small=True)
    put(img, '单独评价，不如围巾', (507, 552), 14, GREY, small=True)
    put(img, '两件摆一起，才反过来', (W // 2, 607), 22, GREY, small=True)
    put(img, '结果，看围巾的评价更慷慨', (W // 2, 643), 24, ORANGE)


def act_why(img, t):
    tag(img, 'HSEE 1998 · AMBER NOIR')
    head(img, '为什么：相对位置更好判断',
         '评估性假说 · 单独评价下的效应稳健（Vonasch 等 2023 复现）')
    for (x0, x1, col, lab, rng, u) in [
        (67, 350, GREEN, '$45 围巾', '品类 $5–$50', (45 - 5) / 45),
        (370, 653, GOLD, '$55 大衣', '品类 $50–$500', (55 - 50) / 450)]:
        box(img, [x0, 410, x1, 570], col, r=8, w=2)
        put(img, lab, ((x0 + x1) // 2, 438), 18, col, small=True)
        put(img, rng, ((x0 + x1) // 2, 464), 13, GREY, small=True)
        slider(img, x0 + 30, 528, (x1 - x0) - 60, 0, 100, u, col)
    if t >= 40:
        put(img, '排在顶层', (208, 552), 15, GREEN, small=True)
        put(img, '排在底层', (511, 552), 15, GOLD, small=True)
    put(img, '单独看一件，人很难判断真实价值', (W // 2, 607), 23, RED)
    put(img, '只能看它在同类里算好还是差', (W // 2, 643), 24, ORANGE)


def act_rule(img, t):
    tag(img, 'KUMI · 人性用法 第4招')
    if t < 46:
        head(img, '为什么：相对位置更好判断',
             '评估性假说 · 单独评价下的效应稳健（Vonasch 等 2023 复现）')
        put(img, '隔着品类，很难一眼看出绝对价值', (W // 2, 480), 20, ORANGE, small=True)
        put(img, '只能看它在同类里算好还是差', (W // 2, 607), 24, ORANGE)
    elif t < 48:
        head(img, '记住这招', '注：仅单独送礼时适用，当面并列比较会反转（Hsee, 1998）')
        put(img, '别送大件里的普通款', (W // 2, 470), 28, WHITE)
        put(img, '记住这招：别送大件里的普通款', (W // 2, 530), 15, GREY, small=True)
        put(img, '别送大件里的普通款', (W // 2, 607), 23, RED)
        put(img, '送小件里的顶配', (W // 2, 643), 24, ORANGE)
    else:
        head(img, '记住这招', '注：仅单独送礼时适用，当面并列比较会反转（Hsee, 1998）')
        put(img, '别送大件里的普通款', (W // 2, 460), 26, WHITE)
        box(img, [230, 505, 490, 555], GOLD, r=8, w=2)
        put(img, '送小件里的顶配', (W // 2, 530), 20, GOLD)
        put(img, '送小件里的顶配', (W // 2, 607), 24, ORANGE)
        put(img, '怕问问题显得笨?  关注，下回见', (W // 2, 643), 18, GREY, small=True)


def act_next(img, t):
    tag(img, 'KUMI · 人性用法 第4招')
    put(img, '怕问问题显得笨?', (W // 2, 460), 30, WHITE)
    put(img, BRAND, (W // 2, 520), 18, GREY, small=True)
    put(img, '下一招：怕问问题显得笨?', (W // 2, 607), 23, RED)
    put(img, '关注，下回见', (W // 2, 643), 18, ORANGE, small=True)
    put(img, '画面与配乐由代码生成 · 叙事示意，非统计口径',
        (W // 2, 700), 13, DIM, small=True)


ACTS = [
    (0, 4, act_open), (4, 12, act_coat), (12, 18, act_scarf),
    (18, 20, act_transition), (20, 26, act_exp), (26, 34, act_result),
    (34, 42, act_why), (42, 50, act_rule), (50, 52, act_next),
]


def frame(t):
    img = BASE.copy()
    for a, b, fn in ACTS:
        if a <= t < b:
            fn(img, t); break
    return img.convert('RGB')


def build_audio(path):
    n = int(TOTAL * SR); out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(1998)
    def add(start, sig):
        i = int(start * SR); j = min(n, i + len(sig))
        if i < n: out[i:j] += sig[:j - i]
    def kick(dur=0.20):
        tt = np.arange(int(dur * SR)) / SR
        return 0.85 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 26) + 46) / SR) * np.exp(-tt * 15)
    def hat(dur=0.045, amp=0.16):
        tt = np.arange(int(dur * SR)) / SR
        return amp * np.diff(np.concatenate([[0], rng.standard_normal(len(tt))])) * np.exp(-tt * 90)
    def bass(freq, dur=0.34):
        tt = np.arange(int(dur * SR)) / SR
        return 0.28 * (np.sin(2 * np.pi * freq * tt) + .3 * np.sin(4 * np.pi * freq * tt)) * np.exp(-tt * 5)
    def impact():
        tt = np.arange(int(.55 * SR)) / SR
        return (.30 * np.sin(2 * np.pi * (180 + 900 * tt) * tt) * np.exp(-tt * 4)
                + rng.standard_normal(len(tt)) * np.exp(-tt * 22) * .18)
    starts = [a[0] for a in ACTS]; caps = [0, 2, 4, 6, 9, 12, 15, 18, 20, 22, 24, 26, 30,
                                          34, 38, 40, 42, 44, 46, 48, 50]
    roots = [55, 58, 62, 58, 65, 58, 62, 58, 55]
    for b in range(int(TOTAL / BEAT)):
        t0 = b * BEAT
        act = max(i for i, a in enumerate(starts) if a <= t0 + 1e-6)
        heavy = t0 in caps
        add(t0, kick(.24 if heavy else .20))
        add(t0, hat(amp=.20 if heavy else (.12 if b % 4 else .17)))
        add(t0 + BEAT / 2, hat(amp=.10)); add(t0 + BEAT * .75, hat(amp=.055))
        if b % 2 == 0: add(t0, bass(roots[act] if (b // 2) % 4 < 2 else roots[act] * 1.5))
    for a in starts[1:]: add(a - .22, impact())
    out[-int(.6 * SR):] *= np.linspace(1, 0, int(.6 * SR))
    out = out / np.max(np.abs(out)) * .88
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())


def main():
    frames = EP / 'out/_frames_v4'; frames.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        frame(i / FPS).save(frames / ('f%04d.png' % i))
        if i % 120 == 0: print('frame', i, '/', N, flush=True)
    silent = EP / 'out/_silent_v4.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(frames / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
         '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)])
    wav = EP / 'out/_beat_v4.wav'; build_audio(wav)
    dest = EP / 'out/jiangwei_v4_52s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', str(dest)])
    print('saved', dest)


if __name__ == '__main__':
    main()
