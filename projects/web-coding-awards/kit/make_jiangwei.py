# -*- coding: utf-8 -*-
"""第 02 期《降维匹配》：无旁白、纯卡点、代码逐帧信息动画（画面 = f(t)）。

用法：python projects/web-coding-awards/kit/make_jiangwei.py
产物：out/jiangwei_32s.mp4（1280x720 / 24fps / 32s / BPM120 / 64 拍）

形态对齐参考片：没有旁白、没有人声，靠「每拍一个视觉事件 + 程序化电子节拍」推进。
不演剧情，画的是概念本身——两条品类区间尺、价格光点、层级翻转。
画面与节拍全部由代码合成，无随机、无系统时钟、无外部视频/音乐模型。

事实纪律见 data/facts.md：Hsee 1998 评估性假说；不放样本量与均值；
联合评价反转必须进片；200 元手表/巧克力标「举例」；片尾带复现局限。
"""
import math
import struct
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
TOTAL, BEAT, BPM = 32.0, 0.5, 120
N = int(TOTAL * FPS)
SR = 44100

NOIR = (26, 16, 38)
WALL = (58, 37, 64)
FLOOR = (36, 23, 45)
AMBER = (232, 163, 61)
AMBER_L = (250, 208, 130)
AMBER_D = (150, 96, 40)
PLUM = (74, 32, 60)
INK = (17, 13, 22)
CREAM = (245, 238, 220)
MUTE = (150, 132, 160)
CARD = (44, 29, 54)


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


def font(sz):
    return ImageFont.truetype(FONT, sz)


F = {s: font(s) for s in (18, 22, 26, 30, 36, 44, 56, 72, 96)}


def make_bg():
    yy = np.linspace(0, 1, H)[:, None, None]
    arr = np.array(WALL, dtype=float) * (1 - yy) + np.array(FLOOR, dtype=float) * yy
    arr = np.repeat(arr, W, axis=1)
    xx = np.linspace(-1, 1, W)[None, :, None]
    arr = arr * (1 - 0.18 * xx ** 2)
    return np.clip(arr, 0, 255).astype(np.uint8)


BG = make_bg()


def glow(img, cx, cy, r, color, strength=0.5):
    r = int(r)
    s = r * 2
    g = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    for k in range(16, 0, -1):
        rr = int(r * k / 16)
        a = int(255 * strength * (1 - k / 16) ** 1.7)
        d.ellipse([r - rr, r - rr, r + rr, r + rr], fill=color + (a,))
    g = g.filter(ImageFilter.GaussianBlur(max(1, r // 9)))
    img.paste(g, (int(cx - r), int(cy - r)), g.split()[3])


def text(d, s, xy, sz, color=CREAM, anchor='mm', alpha=255, pop=1.0):
    """居中文字，pop 控制逐拍弹出的缩放；alpha 控制淡入。"""
    if alpha <= 2:
        return
    f = F[sz] if sz in F else font(sz)
    if pop != 1.0:
        f = font(max(8, int(sz * pop)))
    fill = tuple(int(c * alpha / 255) for c in color) if alpha < 255 else color
    d.text(xy, s, font=f, fill=fill, anchor=anchor)


def pop(beat_t):
    """每拍开头 0.12s 的弹性缩放：1.18 → 1.0。"""
    u = clamp(beat_t / 0.16)
    return 1.18 - 0.18 * (u * u * (3 - 2 * u))


def card(d, box, accent=AMBER, fill=CARD, width=3):
    d.rounded_rectangle(box, radius=14, fill=fill, outline=accent, width=width)


def scale_bar(d, x, y, w, lo, hi, marker, label, prog, hot=False):
    """品类区间尺：lo–hi 区间条 + marker 光点 + 层级标注。prog 控制逐拍画出。"""
    if prog <= 0:
        return
    h = 22
    x2 = x + w * prog
    col = AMBER if hot else (110, 84, 112)
    d.rounded_rectangle([x, y, x + w, y + h], radius=11, fill=(52, 34, 60), outline=col, width=2)
    d.rounded_rectangle([x, y, x2, y + h], radius=11, fill=(68, 46, 74) if not hot else (96, 62, 46))
    # 刻度
    for k in range(0, 6):
        xx = x + w * k / 5
        d.line([(xx, y + h + 3), (xx, y + h + 10)], fill=MUTE, width=2)
    text(d, str(lo), (x, y + h + 24), 22, MUTE, anchor='mm')
    text(d, str(hi), (x + w, y + h + 24), 22, MUTE, anchor='mm')
    text(d, label, (x - 16, y + h // 2), 30, CREAM, anchor='rm')
    if prog > 0.92 and marker is not None:
        u = clamp((marker - lo) / (hi - lo))
        mx = x + w * u
        glow_marker = (d, mx, y + h // 2)
        d.ellipse([mx - 13, y + h // 2 - 13, mx + 13, y + h // 2 + 13], fill=AMBER_L)
        d.ellipse([mx - 5, y + h // 2 - 5, mx + 5, y + h // 2 + 5], fill=(255, 245, 220))
        text(d, '%d' % marker, (mx, y - 22), 26, AMBER_L, anchor='mm')


def coins(d, t, cx, cy, n=7):
    for i in range(n):
        a = i * 2.399 + t * 0.4
        rr = 30 + (i % 4) * 26
        x = cx + math.cos(a) * rr
        y = cy + math.sin(a) * rr * 0.42
        r = 15 + (i % 3) * 4
        d.ellipse([x - r, y - r, x + r, y + r], fill=AMBER if i % 2 else AMBER_L, outline=AMBER_D, width=2)
        d.ellipse([x - r * 0.55, y - r * 0.55, x + r * 0.55, y + r * 0.55], outline=AMBER_D, width=2)


def gift(d, cx, cy, s=1.0):
    w = 74 * s
    d.rectangle([cx - w, cy - w * 0.62, cx + w, cy + w * 0.62], fill=(86, 46, 74), outline=AMBER, width=3)
    d.rectangle([cx - w, cy - w * 0.78, cx + w, cy - w * 0.62], fill=(104, 58, 88), outline=AMBER, width=2)
    d.rectangle([cx - 9 * s, cy - w * 0.78, cx + 9 * s, cy + w * 0.62], fill=AMBER)
    d.arc([cx - 30 * s, cy - w * 0.78 - 26 * s, cx, cy - w * 0.62], 180, 360, fill=AMBER, width=4)
    d.arc([cx, cy - w * 0.78 - 26 * s, cx + 30 * s, cy - w * 0.62], 180, 360, fill=AMBER, width=4)


def frame(t):
    img = Image.fromarray(BG.copy())
    d = ImageDraw.Draw(img)
    beat = int(t / BEAT)
    bt = t - beat * BEAT                     # 拍内时间
    pp = pop(bt)
    # 每拍的节拍脉冲：背景轻亮 + 四角闪
    pulse = 1.0 - clamp(bt / 0.18)
    if pulse > 0:
        ov = Image.new('RGB', (W, H), AMBER)
        img = Image.blend(img, ov, 0.05 * pulse)
        d = ImageDraw.Draw(img)
        # 拍点四角短亮线，让节奏在画面上可见
        L = 26 + 34 * pulse
        for (x, y, dx, dy) in [(18, 78, 1, 1), (W - 18, 78, -1, 1),
                               (18, H - 54, 1, -1), (W - 18, H - 54, -1, -1)]:
            d.line([(x, y), (x + dx * L, y)], fill=AMBER_L, width=3)
            d.line([(x, y), (x, y + dy * L)], fill=AMBER_L, width=3)

    # ---- 常驻角标与出处条 ----
    text(d, '人性定律 · 第 02 期', (44, 36), 22, MUTE, anchor='lm')
    text(d, '降维匹配', (W - 44, 36), 26, AMBER_L, anchor='rm')
    d.line([(44, 62), (W - 44, 62)], fill=(70, 48, 78), width=2)
    text(d, '叙事示意，非统计口径 · 资料见片尾出处', (44, H - 30), 18, MUTE, anchor='lm')

    # ================= A1 钩子 0–4s =================
    if t < 4:
        b = beat - 0                          # 0..7
        glow(img, 640, 330, 330, AMBER, 0.30)
        card(d, [120, 130, 1160, 610], accent=(96, 66, 102), fill=(38, 25, 46), width=2)
        coins(d, t, 340, 390)
        gift(d, 880, 380, 1.0 + 0.04 * math.sin(t * 6))
        if b >= 1:
            text(d, '花得更少', (640, 210), 72, CREAM, pop=pp if b == 1 else 1.0)
        if b >= 3:
            text(d, '却更显大方？', (640, 520), 72, AMBER_L, pop=pp if b == 3 else 1.0)
        if b >= 5:
            text(d, '1998 · 一个关于「怎么选」的实验', (640, 585), 26, MUTE)

    # ================= A2 实验界面 4–12s =================
    elif t < 12:
        b = beat - 8                          # 0..15
        text(d, '1998 · 只看其中一件', (640, 106), 36, AMBER_L, pop=pp if b == 0 else 1.0)
        text(d, 'Hsee · Journal of Behavioral Decision Making', (640, 148), 22, MUTE)
        # 围巾尺（先出）
        p1 = smooth(1, 4, b) if b < 4 else 1.0
        p2 = smooth(5, 9, b) if b < 9 else 1.0
        scale_bar(d, 330, 268, 760, 5, 50, 45, '围巾', p1, hot=(b >= 10))
        scale_bar(d, 330, 428, 760, 50, 500, 55, '大衣', p2, hot=False)
        if b >= 10:
            text(d, '顶配', (1080, 268), 44, AMBER_L, anchor='lm', pop=pp if b == 10 else 1.0)
        if b >= 12:
            text(d, '入门', (1080, 428), 44, MUTE, anchor='lm', pop=pp if b == 12 else 1.0)
        if b >= 14:
            text(d, '同一笔钱，落在品类的哪一层？', (640, 560), 36, CREAM)

    # ================= A3 单独 / 联合 12–20s =================
    elif t < 20:
        b = beat - 24                         # 0..15
        single = b < 8
        text(d, '单独评价' if single else '联合评价 · 摆在一起', (640, 106), 44,
             AMBER_L if single else CREAM, pop=pp if b in (0, 8) else 1.0)
        # 两条简化尺
        hot = 1 if single else 2
        scale_bar(d, 330, 260, 700, 5, 50, 45, '围巾', 1.0, hot=(hot == 1))
        scale_bar(d, 330, 400, 700, 50, 500, 55, '大衣', 1.0, hot=(hot == 2))
        if single:
            if b >= 3:
                glow(img, 900, 260, 170, AMBER, 0.45)
                text(d, '更慷慨', (880, 200), 56, AMBER_L, pop=pp if b == 3 else 1.0)
            if b >= 5:
                text(d, '人判断不了绝对价值', (640, 540), 36, CREAM)
            if b >= 6:
                text(d, '只能看它在同类里算好还是差', (640, 588), 36, AMBER_L)
        else:
            if b >= 9:
                glow(img, 900, 400, 170, AMBER, 0.45)
                text(d, '结论反转', (880, 340), 56, AMBER_L, pop=pp if b == 9 else 1.0)
            if b >= 11:
                d.line([(330, 300), (1030, 440)], fill=AMBER, width=4)
                d.polygon([(1030, 440), (1004, 432), (1016, 416)], fill=AMBER)
            if b >= 13:
                text(d, '评估性假说 · 只在单独评价时成立', (640, 570), 34, CREAM)

    # ================= A4 第二个例子 20–26s =================
    elif t < 26:
        b = beat - 40                         # 0..11
        text(d, '举例 · 同样两百元', (640, 106), 40, AMBER_L, pop=pp if b == 0 else 1.0)
        text(d, '日常化举例，不是实验内容', (640, 150), 22, MUTE)
        flip = smooth(4, 7, b)
        # 两张对比卡随 flip 交换高亮
        c1 = [160, 220, 600, 560]
        c2 = [680, 220, 1120, 560]
        card(d, c1, accent=AMBER if flip < 0.5 else (96, 66, 102), width=4)
        card(d, c2, accent=(96, 66, 102) if flip < 0.5 else AMBER, width=4)
        text(d, '普通手表', (380, 290), 40, CREAM)
        text(d, '一小盒巧克力', (900, 290), 40, CREAM)
        # 层级条
        for (x0, top) in [(210, False), (730, True)]:
            y = 430
            d.rounded_rectangle([x0, y, x0 + 340, y + 26], radius=13, fill=(52, 34, 60), outline=MUTE, width=2)
            u = 0.18 if (top and flip > 0.5) or (not top and flip < 0.5) else 0.85
            mx = x0 + 340 * u
            d.ellipse([mx - 14, y - 1, mx + 14, y + 27], fill=AMBER_L)
            text(d, '入门' if u > 0.6 else '顶配', (x0 + 170, y + 58), 30,
                 AMBER_L if u < 0.6 else MUTE)
        if b >= 8:
            text(d, '小品类里的顶配 > 大品类里的入门', (640, 610), 36, CREAM)

    # ================= A5 招式与边界 26–30s =================
    elif t < 30:
        b = beat - 52                         # 0..7
        glow(img, 640, 340, 380, AMBER, 0.28)
        card(d, [110, 150, 1170, 570], accent=AMBER, width=4)
        if b >= 0:
            text(d, '别送大件里的普通款', (640, 270), 56, CREAM, pop=pp if b == 0 else 1.0)
        if b >= 2:
            text(d, '送小件里的顶配', (640, 360), 72, AMBER_L, pop=pp if b == 2 else 1.0)
        if b >= 4:
            text(d, '仅单独送礼时适用 · 对方不横向比价', (640, 440), 30, CREAM)
        if b >= 5:
            text(d, 'Hsee 1998 评估性假说 / Vonasch 等 2023 复现：单独评价效应稳健，联合评价反转不如原实验稳定',
                 (640, 510), 22, MUTE)
        if b >= 6:
            text(d, '本片不出现样本量与均值数字', (640, 542), 22, MUTE)

    # ================= A6 收尾 30–32s =================
    else:
        b = beat - 60                         # 0..3
        u = smooth(0, 3, b)
        cx = 640
        d.line([(200, 300 + 60 * u), (1080, 300 + 60 * u)], fill=(70, 48, 78), width=3)
        d.line([(200, 430 - 60 * u), (1080, 430 - 60 * u)], fill=(70, 48, 78), width=3)
        glow(img, cx, 365, 180 + 90 * (1 - u), AMBER, 0.5)
        d.ellipse([cx - 16, 349, cx + 16, 381], fill=AMBER_L)
        if b >= 2:
            text(d, '下一招 →', (640, 520), 44, CREAM, pop=pp if b == 2 else 1.0)

    return img


def build_audio(path):
    """程序化电子节拍：kick 每拍、hat 每半拍、bass 每 2 拍、每 8 拍幕切换 impact。
    无人声、无旁白、无成品 BGM；纯 numpy 合成 PCM。"""
    n = int(TOTAL * SR)
    out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(1998)  # 固定种子，可复现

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
        hp = rng.standard_normal(len(tt))
        # 简易高通：一阶差分压制低频
        hp = np.diff(np.concatenate([[0], hp]))
        return amp * hp * np.exp(-tt * 90)

    def bass(freq, dur=0.34):
        tt = np.arange(int(dur * SR)) / SR
        return 0.28 * (np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(4 * np.pi * freq * tt)) * np.exp(-tt * 5)

    def impact():
        dur = 0.55
        tt = np.arange(int(dur * SR)) / SR
        sweep = 0.30 * np.sin(2 * np.pi * (180 + 900 * tt) * tt) * np.exp(-tt * 4)
        noise = rng.standard_normal(len(tt)) * np.exp(-tt * 22) * 0.18
        return sweep + noise

    # 换幕点（与 beatmap.json 的 acts 对齐），每处给一次 riser + impact
    acts = [0.0, 4.0, 12.0, 20.0, 26.0, 30.0]
    roots = [55, 58, 62, 58, 65, 55]          # 每幕换根音，推进感
    for b in range(int(TOTAL / BEAT)):
        t0 = b * BEAT
        act = max(i for i, a in enumerate(acts) if a <= t0 + 1e-6)
        add(t0, kick(0.22 if b % 8 == 0 else 0.20))
        add(t0, hat(amp=0.12 if b % 4 else 0.20))
        add(t0 + BEAT / 2, hat(amp=0.10))
        add(t0 + BEAT * 0.75, hat(amp=0.055))  # 十六分碎拍，节奏更密
        if b % 2 == 0:
            add(t0, bass(roots[act] if (b // 2) % 4 < 2 else roots[act] * 1.5))
    for a in acts[1:]:
        add(a - 0.22, impact())
    # 尾部淡出
    fade = int(0.6 * SR)
    out[-fade:] *= np.linspace(1, 0, fade)
    peak = np.max(np.abs(out))
    if peak > 0:
        out = out / peak * 0.88
    pcm = (out * 32767).astype(np.int16)
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('audio', path.name, len(pcm), 'samples, peak', round(float(peak), 3))


def main():
    frames = EP / 'out/_frames'
    frames.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        frame(i / FPS).save(frames / ('f%04d.png' % i))
        if i % 96 == 0:
            print('frame', i, '/', N, flush=True)
    silent = EP / 'out/_silent.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(frames / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
         '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)])
    wav = EP / 'out/_beat.wav'
    build_audio(wav)
    dest = EP / 'out/jiangwei_32s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-shortest', str(dest)])
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'format=duration,size:stream=index,codec_type,codec_name,width,height,r_frame_rate',
                           '-of', 'json', str(dest)], capture_output=True, text=True)
    print('saved', dest)
    print(info.stdout.strip())


if __name__ == '__main__':
    main()
