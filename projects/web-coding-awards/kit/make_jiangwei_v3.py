# -*- coding: utf-8 -*-
"""第 02 期《降维匹配》v3 · 参考片视觉复刻版。

用法：python projects/web-coding-awards/kit/make_jiangwei_v3.py
产物：out/jiangwei_v3_52s.mp4（720x960 / 3:4 竖版 / 24fps / 52s / 带音）

复刻依据：data/visual_spec.md（从参考片 1080x1440 原片逐帧拆解）。
关键：黑底 + 四角青绿发光点 + 顶部两行常驻发光标题 + 左上金框小标签 +
幕标题/灰色出处注 + 极简发光细线图标 + 底部琥珀橙发光字幕每 2s 卡点 +
最底品牌条。无旁白、无人声，120 BPM 程序化电子节拍。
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

BG = (8, 8, 11)
WHITE = (255, 255, 255)
GOLD = (240, 184, 64)
GREEN = (61, 220, 151)
ORANGE = (255, 140, 66)
GREY = (138, 138, 150)
DIM = (96, 96, 108)
RED = (255, 90, 110)
BLUE = (74, 155, 255)

TITLE = '送礼买普通大衣，还是最好的围巾?'
SUBTITLE = '人性用法 第4招 · 少即是多'
BRAND = 'KUMI · 人性用法'

_FC = {}
_GC = {}


def font(sz):
    if sz not in _FC:
        _FC[sz] = ImageFont.truetype(FONT, sz)
    return _FC[sz]


def glow_text(s, sz, color, bold=0, blur=9, power=0.8):
    """预渲染发光文字 RGBA 图层，按 (s,sz,color,bold) 缓存。"""
    key = (s, sz, color, bold, blur, power)
    if key in _GC:
        return _GC[key]
    f = font(sz)
    bb = f.getbbox(s, stroke_width=bold)
    w, h = bb[2] - bb[0] + 44, bb[3] - bb[1] + 44
    layer = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    ld = ImageDraw.Draw(layer)
    ld.text((22 - bb[0], 22 - bb[1]), s, font=f, fill=color + (255,),
            stroke_width=bold, stroke_fill=color + (255,))
    b = layer.filter(ImageFilter.GaussianBlur(blur))
    b.putalpha(b.split()[3].point(lambda v: int(v * power)))
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    out.alpha_composite(b)
    out.alpha_composite(layer)
    _GC[key] = out
    return out


def put(img, s, xy, sz, color=WHITE, bold=0, anchor='mm', alpha=255, blur=9, power=0.8, pop=1.0):
    """贴图：anchor mm/lm/rm；alpha 淡入；pop 弹入缩放。"""
    if alpha <= 2 or pop <= 0.05:
        return
    if pop != 1.0:
        g = glow_text(s, int(sz * pop), color, bold, blur, power)
    else:
        g = glow_text(s, sz, color, bold, blur, power)
    if alpha < 255:
        g = g.copy()
        g.putalpha(g.split()[3].point(lambda v: int(v * alpha / 255)))
    x, y = xy
    if anchor == 'mm':
        x -= g.width // 2; y -= g.height // 2
    elif anchor == 'rm':
        x -= g.width; y -= g.height // 2
    elif anchor == 'lm':
        y -= g.height // 2
    img.paste(g, (int(x), int(y)), g)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, t):
    u = clamp((t - a) / (b - a))
    return u * u * (3 - 2 * u)


def pop(bt):
    u = clamp(bt / 0.18)
    return 1.10 - 0.10 * (u * u * (3 - 2 * u))


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400]); print(r.stderr[-1600:]); sys.exit(r.returncode)


def base_canvas():
    """黑底 + 中心淡晕 + 四角青绿发光点 + 常驻标题/品牌条。"""
    yy = np.linspace(-1, 1, H)[:, None]
    xx = np.linspace(-1, 1, W)[None, :]
    r = np.sqrt(xx ** 2 + (yy * 0.72) ** 2)
    lift = np.clip(1 - r, 0, 1) ** 2 * 7
    arr = np.zeros((H, W, 3), dtype=float)
    arr[:] = np.array(BG, dtype=float)
    arr += lift[:, :, None]
    # 细颗粒（固定种子，可复现）
    rng = np.random.default_rng(1998)
    arr += rng.normal(0, 1.1, (H, W, 1))
    img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    d = ImageDraw.Draw(img)
    # 四角青绿发光点（小而柔，带光晕，不做实心圆）
    dots = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dd = ImageDraw.Draw(dots)
    for cx, cy in [(36, 30), (W - 36, 30), (36, H - 30), (W - 36, H - 30)]:
        for rr, a in [(16, 22), (9, 60), (4, 200), (2, 255)]:
            dd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=GREEN + (a,))
    dbl = dots.filter(ImageFilter.GaussianBlur(9))
    dbl.putalpha(dbl.split()[3].point(lambda v: int(v * 0.75)))
    img.alpha_composite(dbl)
    img.alpha_composite(dots)
    # 常驻标题
    put(img, TITLE, (W // 2, 88), 41, WHITE, bold=2, blur=10, power=0.72)
    put(img, SUBTITLE, (W // 2, 168), 44, GOLD, bold=2, blur=13, power=0.95)
    put(img, BRAND, (W // 2, H - 58), 26, GREY, blur=5, power=0.35)
    return img


BASE = base_canvas()


def tag(d, text_s, x=32, y=222, col=GOLD, sz=15):
    """左上金框小标签。"""
    f = font(sz)
    bb = d.textbbox((0, 0), text_s, font=f)
    w = bb[2] - bb[0] + 24
    d.rounded_rectangle([x, y, x + w, y + 30], radius=8, outline=col + (255,), width=2)
    d.text((x + 12, y + 6), text_s, font=f, fill=col + (255,))


def hairline(d, y, col=GREY):
    d.line([(90, y), (W - 90, y)], fill=col + (90,), width=1)


# ---------- 极简发光细线图标 ----------
def arc_person(d, cx, cy, col, s=1.0, label=None, label_col=None):
    """弧线火柴小人：半圆身 + 圆头 + 两点眼。"""
    r = 26 * s
    d.arc([cx - r, cy - r, cx + r, cy + r], 180, 360, fill=col + (255,), width=int(4 * s))
    d.line([(cx - r, cy), (cx - r, cy + 16 * s)], fill=col + (255,), width=int(4 * s))
    d.line([(cx + r, cy), (cx + r, cy + 16 * s)], fill=col + (255,), width=int(4 * s))
    hr = 17 * s
    d.ellipse([cx - hr, cy - 48 * s - hr, cx + hr, cy - 48 * s + hr],
              outline=col + (255,), width=int(3 * s))
    for ex in (cx - 6 * s, cx + 6 * s):
        d.ellipse([ex - 2, cy - 50 * s - 2, ex + 2, cy - 50 * s + 2], fill=col + (255,))
    if label:
        put(BASE_IMG[0], label, (cx, cy + 40 * s), int(17 * s), label_col or col, bold=1, blur=6)


def line_coat(img, cx, cy, col=GOLD, s=1.0):
    """线稿大衣。"""
    d = ImageDraw.Draw(img)
    p = lambda x, y: (cx + x * s, cy + y * s)
    pts = [p(-26, -42), p(-14, -52), p(0, -44), p(14, -52), p(26, -42),
           p(38, -20), p(32, -4), p(28, -18), p(30, 52), p(-30, 52),
           p(-28, -18), p(-32, -4), p(-38, -20), p(-26, -42)]
    d.line(pts, fill=col + (255,), width=int(3 * s), joint='curve')
    d.line([p(0, -44), p(0, 50)], fill=col + (210,), width=int(2 * s))
    for yy in (-16, 6, 28):
        d.ellipse([p(7, yy - 2), p(11, yy + 2)], fill=col + (255,))


def line_scarf(img, cx, cy, col=GREEN, s=1.0):
    """线稿围巾（参考片同款：横椭圆 + 两条带流苏）。"""
    d = ImageDraw.Draw(img)
    p = lambda x, y: (cx + x * s, cy + y * s)
    d.ellipse([p(-30, -40), p(30, -14)], outline=col + (255,), width=int(3 * s))
    d.line([p(-14, -16), p(-16, 40), p(-10, 40), p(-8, -16)], fill=col + (255,), width=int(3 * s))
    d.line([p(12, -16), p(14, 40), p(20, 40), p(20, -16)], fill=col + (255,), width=int(3 * s))
    for dx in (-16, -11, 14, 19):
        d.line([p(dx, 40), p(dx, 52)], fill=col + (220,), width=int(2 * s))


def heart(d, cx, cy, col, s=1.0):
    r = 22 * s
    d.ellipse([cx - r, cy - r * 0.8, cx, cy + r * 0.2], fill=col + (255,))
    d.ellipse([cx, cy - r * 0.8, cx + r, cy + r * 0.2], fill=col + (255,))
    d.polygon([(cx - r, cy + r * 0.02), (cx + r, cy + r * 0.02), (cx, cy + r * 1.05)], fill=col + (255,))


def frame_box(img, box, col, w=2, r=10, fill=None):
    d = ImageDraw.Draw(img)
    if fill:
        d.rounded_rectangle(box, radius=r, fill=fill)
    d.rounded_rectangle(box, radius=r, outline=col + (255,), width=w)
    # 轻微外发光
    g = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(g)
    gd.rounded_rectangle(box, radius=r, outline=col + (255,), width=w + 2)
    gb = g.filter(ImageFilter.GaussianBlur(8))
    gb.putalpha(gb.split()[3].point(lambda v: int(v * 0.55)))
    img.alpha_composite(gb)


def slider(d, x, y, w, lo, hi, u, col):
    """品类区间滑块：细横线 + 两端小字 + 发光点落在相对位置。"""
    d.line([(x, y), (x + w, y)], fill=GREY + (170,), width=2)
    d.text((x, y + 10), '$%d' % lo, font=font(15), fill=GREY + (255,))
    bb = d.textbbox((0, 0), '$%d' % hi, font=font(15))
    d.text((x + w - (bb[2] - bb[0]), y + 10), '$%d' % hi, font=font(15), fill=GREY + (255,))
    mx = x + w * clamp(u)
    for rr, a in [(14, 30), (9, 70), (5, 240)]:
        d.ellipse([mx - rr, y - rr, mx + rr, y + rr], fill=col + (a,))


BASE_IMG = [None]

# ---------- 幕与字幕卡点 ----------
# 每幕 (start, end, 幕标题, 出处注, 标签)
ACTS = [
    (0, 6, '', '', 'KUMI · 人性用法 第4招'),
    (6, 12, '大件里的基础款', '想显得体面，预算只够入门', 'KUMI · 人性用法 第4招'),
    (12, 18, '小件里的顶配', '同样的预算，换个选法', 'KUMI · 人性用法 第4招'),
    (18, 26, '1998 · 送礼评价实验',
     'Hsee 1998 · Journal of Behavioral Decision Making\n全文未获，据摘要，故不画人数和均值',
     'HSEE 1998 · AMBER NOIR'),
    (26, 34, '1998 · 送礼评价实验',
     '各自只看一件礼物（分组分开评价）\n两颗心一样大：只用颜色和字标方向，不画原始分数',
     'HSEE 1998 · AMBER NOIR'),
    (34, 42, '为什么：相对位置更好判断',
     '评估性假说 · 单独评价下的效应稳健（Vonasch 等 2023 复现）',
     'HSEE 1998 · AMBER NOIR'),
    (42, 48, '记住这招', '注：仅单独送礼时适用，当面并列比较会反转（Hsee, 1998）',
     'KUMI · 人性用法 第4招'),
    (48, 52, '下一招', '画面与配乐由代码生成 · 叙事示意，非统计口径',
     'KUMI · 人性用法 第4招'),
]
CAPTIONS = [
    (0, 2, '为什么有人送礼花得更少，反而更大方？'),
    (2, 6, '人性用法 · 第4招：少即是多'),
    (6, 9, '你想显得体面，挑了件大衣'),
    (9, 12, '预算只够基础款，他笑着说谢谢'),
    (12, 15, '换个选法，同样的预算'),
    (15, 18, '买条高档围巾，哪份更显用心？'),
    (18, 22, '1998 年有个实验，只看其中一件'),
    (22, 24, '45美元围巾，价位5到50'),
    (24, 26, '55美元大衣，价位50到500'),
    (26, 30, '结果，看围巾的评价更慷慨'),
    (30, 34, '两件摆一起比，才反过来'),
    (34, 38, '研究者解释：单独看一件，人很难判断真实价值'),
    (38, 42, '只能看它在同类里算好还是差'),
    (42, 46, '别送大件里的普通款'),
    (46, 48, '送小件里的顶配'),
    (48, 52, '怕问问题显得笨？关注，下回见'),
]


def caption_at(t):
    for a, b, s in CAPTIONS:
        if a <= t < b:
            return s, t - a, b - a
    return '', 0, 2


def act_at(t):
    for a in ACTS:
        if a[0] <= t < a[1]:
            return a
    return ACTS[-1]


def frame(t):
    img = BASE.copy()
    BASE_IMG[0] = img
    d = ImageDraw.Draw(img)
    a0, a1, head, note, label = act_at(t)
    bt = t - round(t / BEAT) * BEAT
    pp = pop(bt)

    tag(d, label)
    if head:
        put(img, head, (W // 2, 300), 30, WHITE, bold=1, blur=8, power=0.5)
    if note:
        for i, ln in enumerate(note.split('\n')):
            put(img, ln, (W // 2, 334 + i * 22), 15, GREY, blur=3, power=0.25)

    # ---- 主体：每幕不同的极简发光图形 ----
    if a0 == 0:  # 开场金框卡
        u = smooth(0, 1.2, t)
        frame_box(img, [170, 400, 550, 610], GOLD, w=2)
        put(img, '少即是多', (W // 2, 470), 52, GOLD, bold=2, blur=14, power=1.0,
            alpha=int(255 * u), pop=pp if t < 0.5 else 1.0)
        put(img, '人性用法 · 每期一招', (W // 2, 530), 20, WHITE, alpha=int(255 * u))
        put(img, '背后都有真实研究', (W // 2, 566), 18, GREY, alpha=int(255 * u))
        # 三个小标题卡轮播
        cards = ['富兰克林效应', '马斯洛定律', '零头封刀', '费斯汀格认知失调']
        k = int(t // 1.5) % 4
        put(img, cards[k], (W // 2, 680), 22, GREEN, blur=7, pop=pp)

    elif a0 == 6:  # 大件里的基础款：两个弧线小人 + 金色大衣
        put(img, '大件里的基础款', (W // 2, 366), 24, GREEN, bold=1)
        arc_person(d, 215, 520, RED, 1.0, '你', RED)
        arc_person(d, 505, 520, BLUE, 1.0, '朋友', BLUE)
        line_coat(img, 360, 490, GOLD, 1.25)
        put(img, '只够入门', (360, 610), 22, RED, bold=1)
        if t >= 9:
            put(img, '预算只够基础款，他笑着没说话', (W // 2, 672), 20, ORANGE, blur=8)

    elif a0 == 12:  # 小件里的顶配：围巾 + 问号
        put(img, '同样的预算 · 换个选法', (W // 2, 366), 24, GREEN, bold=1)
        arc_person(d, 215, 540, RED, 1.0, '你', RED)
        arc_person(d, 505, 540, BLUE, 1.0, '朋友', BLUE)
        line_scarf(img, 360, 500, GREEN, 1.3)
        put(img, '?', (360, 420), 40, WHITE, bold=1, alpha=int(255 * smooth(14, 15, t)))
        if t >= 15:
            put(img, '这两份，哪份更显用心？', (W // 2, 672), 20, ORANGE, blur=8)

    elif a0 == 18:  # 1998 实验：两张发光描边卡 + 区间滑块
        items = [('一组看：$45 围巾', GREEN, 5, 50, 45, 'scarf'),
                 ('另一组：$55 大衣', GOLD, 50, 500, 55, 'coat')]
        for i, (lab, col, lo, hi, price, ico) in enumerate(items):
            x0, x1 = (48, 350) if i == 0 else (370, 672)
            on = t >= 18 + i * 2.2
            if not on:
                continue
            u = smooth(18 + i * 2.2, 18 + i * 2.2 + 0.7, t)
            frame_box(img, [x0, 386, x1, 660], col, w=2, fill=(12, 14, 16, 210))
            put(img, lab, ((x0 + x1) // 2, 416), 19, col, bold=1, alpha=int(255 * u))
            if ico == 'scarf':
                line_scarf(img, (x0 + x1) // 2, 505, GREEN, 0.82)
            else:
                line_coat(img, (x0 + x1) // 2, 505, GOLD, 0.82)
            slider(d, x0 + 26, 612, (x1 - x0) - 52, lo, hi,
                   (price - lo) / (hi - lo), col)

    elif a0 == 26:  # 结果：青绿心形 vs 灰心形
        put(img, '各自只看一件礼物（分组分开评价）', (W // 2, 366), 20, WHITE, bold=1)
        for i, (price, name, col, txt) in enumerate([
            ('$45 围巾', '围巾', GREEN, '单独评价：更慷慨'),
            ('$55 大衣', '大衣', GREY, '单独评价：不如围巾')]):
            x0, x1 = (48, 350) if i == 0 else (370, 672)
            frame_box(img, [x0, 410, x1, 640], col, w=2)
            put(img, price + ' ' + name, ((x0 + x1) // 2, 442), 21, col if i == 0 else WHITE, bold=1)
            heart(d, (x0 + x1) // 2, 522, col, 1.15)
            put(img, txt, ((x0 + x1) // 2, 596), 18, col if i == 0 else GREY, bold=1)
        if t >= 30:
            put(img, '两件摆一起比，才反过来', (W // 2, 690), 22, ORANGE, blur=8)

    elif a0 == 34:  # 为什么：相对位置
        put(img, '为什么：相对位置更好判断', (W // 2, 366), 22, WHITE, bold=1)
        for i, (lab, sub, col) in enumerate([
            ('$45 围巾', '排在顶层', GREEN), ('$55 大衣', '排在底层', GOLD)]):
            x0, x1 = (48, 350) if i == 0 else (370, 672)
            frame_box(img, [x0, 420, x1, 590], col, w=2)
            put(img, lab, ((x0 + x1) // 2, 456), 24, col, bold=1)
            if t >= 36 + i * 1.5:
                put(img, sub, ((x0 + x1) // 2, 532), 22, col, bold=1,
                    pop=pp if abs(t - (36 + i * 1.5)) < 0.5 else 1.0)
        if t >= 40:
            put(img, '围巾在顶层，大衣在底层', (W // 2, 660), 22, ORANGE, blur=8)

    elif a0 == 42:  # 记住这招
        put(img, '记住这招', (W // 2, 380), 20, GREY)
        put(img, '别送大件里的普通款', (W // 2, 456), 34, WHITE, bold=2, blur=8)
        if t >= 44:
            put(img, '送小件里的顶配', (W // 2, 524), 42, GOLD, bold=2, blur=12,
                pop=pp if t < 44.5 else 1.0)
        put(img, '注：仅单独送礼时适用，当面并列比较会反转（Hsee, 1998）',
            (W // 2, 592), 15, DIM, blur=3, power=0.2)

    else:  # 下一招
        put(img, '下一招', (W // 2, 400), 20, GREY)
        put(img, '怕问问题显得笨？', (W // 2, 470), 38, WHITE, bold=2, blur=9)
        put(img, BRAND, (W // 2, 540), 20, GREY)
        put(img, '关注，下回见', (W // 2, 590), 20, ORANGE, blur=7)
        put(img, '画面与配乐由代码生成 · 叙事示意，非统计口径',
            (W // 2, 660), 14, DIM, blur=3, power=0.2)

    # ---- 底部琥珀橙发光字幕（每 2s 卡点）----
    cap, ct, cdur = caption_at(t)
    if cap:
        u = smooth(0, 0.22, ct)
        put(img, cap, (W // 2, 748), 24, ORANGE, bold=1, blur=10, power=0.9,
            alpha=int(255 * u), pop=pp if ct < 0.25 else 1.0)
    return img.convert('RGB')


def build_audio(path):
    """120 BPM 电子节拍：每拍 kick+hat、每 2s 字幕卡点给一次重音、换幕 riser+impact。"""
    n = int(TOTAL * SR)
    out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(1998)

    def add(start, sig):
        i = int(start * SR); j = min(n, i + len(sig))
        if i < n:
            out[i:j] += sig[:j - i]

    def kick(dur=0.20):
        tt = np.arange(int(dur * SR)) / SR
        return 0.85 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 26) + 46) / SR) * np.exp(-tt * 15)

    def hat(dur=0.045, amp=0.16):
        tt = np.arange(int(dur * SR)) / SR
        return amp * np.diff(np.concatenate([[0], rng.standard_normal(len(tt))])) * np.exp(-tt * 90)

    def bass(freq, dur=0.34):
        tt = np.arange(int(dur * SR)) / SR
        return 0.28 * (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(4 * np.pi * freq * tt)) * np.exp(-tt * 5)

    def impact():
        tt = np.arange(int(0.55 * SR)) / SR
        return (0.30 * np.sin(2 * np.pi * (180 + 900 * tt) * tt) * np.exp(-tt * 4)
                + rng.standard_normal(len(tt)) * np.exp(-tt * 22) * 0.18)

    act_starts = [a[0] for a in ACTS]
    cap_starts = [c[0] for c in CAPTIONS]
    roots = [55, 58, 62, 58, 65, 58, 62, 55]
    for b in range(int(TOTAL / BEAT)):
        t0 = b * BEAT
        act = max(i for i, a in enumerate(act_starts) if a <= t0 + 1e-6)
        heavy = t0 in cap_starts
        add(t0, kick(0.24 if heavy else 0.20))
        add(t0, hat(amp=0.20 if heavy else (0.12 if b % 4 else 0.17)))
        add(t0 + BEAT / 2, hat(amp=0.10))
        add(t0 + BEAT * 0.75, hat(amp=0.055))
        if b % 2 == 0:
            add(t0, bass(roots[act] if (b // 2) % 4 < 2 else roots[act] * 1.5))
    for a in act_starts[1:]:
        add(a - 0.22, impact())
    out[-int(0.6 * SR):] *= np.linspace(1, 0, int(0.6 * SR))
    out = out / np.max(np.abs(out)) * 0.88
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())


def main():
    frames = EP / 'out/_frames_v3'
    frames.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        frame(i / FPS).save(frames / ('f%04d.png' % i))
        if i % 120 == 0:
            print('frame', i, '/', N, flush=True)
    silent = EP / 'out/_silent_v3.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(frames / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
         '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)])
    wav = EP / 'out/_beat_v3.wav'
    build_audio(wav)
    dest = EP / 'out/jiangwei_v3_52s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', str(dest)])
    print('saved', dest)


if __name__ == '__main__':
    main()
