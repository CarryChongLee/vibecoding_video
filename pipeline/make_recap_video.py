# -*- coding: utf-8 -*-
"""12/25 收盘复盘口播成片：用户 wav 作音轨 + 代码逐帧信息卡（画面 = f(t)）。

- 时间轴：音频静音段实测 + v4 稿 13 句按字数比例吸附，零重叠零空隙
- 画面：每句一张数据卡，动的是数字计数 / 条形生长 / 均线依次亮起 / 点阵，
        不是整帧推近、不是图层平移
- 音轨：直接复用 1225v3收盘复盘口播.wav，不调用任何 TTS
- 输出：out/recap_1225.mp4（无声帧流与音频一次混流，不落盘 PNG 序列）

用法：python3 pipeline/make_recap_video.py
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'projects/daily-recap/kit'))
import generate_script as gs  # noqa: E402

WAV = Path('/data/inputs/1225v3收盘复盘口播.wav')
SCRIPT = ROOT / 'output/voice_prompt_20261225_v4_preview.md'
TECH = ROOT / 'projects/daily-recap/episodes/20261225_recap/data/tech_20261225.json'
OUT = ROOT / 'out'
DEST = OUT / 'recap_1225.mp4'
FPS = 24
W, H = 1280, 720

F_HEAVY = '/usr/share/fonts/truetype/misans/MiSans-Heavy.ttf'
F_REG = '/usr/share/fonts/truetype/alibaba-puhuiti/AlibabaPuHuiTi-2-55-Regular.ttf'
F_SEMI = '/usr/share/fonts/truetype/alibaba-puhuiti/AlibabaPuHuiTi-2-75-SemiBold.ttf'
F_SERIF = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'


def font(path, size):
    return ImageFont.truetype(path, size)


F = {k: font(p, s) for k, p, s in [
    ('huge', F_HEAVY, 104), ('big', F_HEAVY, 74), ('mid', F_HEAVY, 52),
    ('num', F_HEAVY, 64), ('label', F_SEMI, 27), ('sub', F_REG, 33),
    ('small', F_REG, 21), ('tiny', F_REG, 18), ('serif', F_SERIF, 40),
]}

INK = (238, 232, 220)
MUT = (150, 142, 132)
AMBER = (224, 168, 86)
AMBER_L = (244, 204, 132)
UP = (216, 96, 90)
DOWN = (86, 168, 152)
PLUM = (58, 38, 62)


def ease(u):
    u = max(0.0, min(1.0, u))
    return 1 - (1 - u) ** 3


def rgba(c, a):
    return tuple(int(x * a) for x in c)


def bg_image():
    yy = np.linspace(0, 1, H)[:, None, None]
    top = np.array([26, 19, 31], dtype=np.float32)
    bot = np.array([15, 12, 20], dtype=np.float32)
    a = (top[None, None, :] * (1 - yy) + bot[None, None, :] * yy)
    a = np.repeat(np.repeat(a, W, axis=1), 1, axis=2).astype(np.uint8)
    a = np.broadcast_to(a, (H, W, 3)).copy()
    return a


BG = bg_image()
# 固定的暖光晕形状（只变亮度、不变位置）与定点明灭相位
_YY, _XX = np.mgrid[0:H, 0:W]
HALO = np.exp(-(((_XX - 640) / 700.0) ** 2 + ((_YY - 320) / 430.0) ** 2)).astype(np.float32)
_rng = np.random.default_rng(1225)
PTS = [(int(_rng.integers(120, W - 120)), int(_rng.integers(140, 520)), float(_rng.random()))
       for _ in range(48)]


def atmosphere(t):
    """照明呼吸 + 每点独立相位的明灭：帧驱动的光层，不是图层位移。"""
    b = .5 + .5 * np.sin(2 * np.pi * t / 1.7)
    a = BG.astype(np.float32) * (1 + .014 * b)
    a += (HALO * (6 + 22 * b))[..., None] * np.array([1.0, .62, .28], dtype=np.float32)
    for x, y, ph in PTS:
        q = .5 + .5 * np.sin(2 * np.pi * (t / 1.3 + ph))
        a[y - 2:y + 3, x - 2:x + 3] += np.array([16, 10, 4], dtype=np.float32) * (.15 + .45 * q)
    return np.clip(a, 0, 255).astype(np.uint8)


# ---------------- 时间轴 ----------------

def audio_timeline():
    w = wave.open(str(WAV), 'rb')
    n, sr, ch = w.getnframes(), w.getframerate(), w.getnchannels()
    a = np.frombuffer(w.readframes(n), dtype=np.int16).astype(np.float64) / 32768
    if ch > 1:
        a = a.reshape(-1, ch).mean(1)
    dur = n / sr
    hop = int(sr * .02)
    nf = len(a) // hop
    rms = np.array([np.sqrt((a[i * hop:(i + 1) * hop] ** 2).mean()) for i in range(nf)])
    v = rms > rms.max() * .035
    silences = []
    i = 0
    while i < nf:
        if not v[i]:
            j = i
            while j < nf and not v[j]:
                j += 1
            if (j - i) * .02 >= .18:
                silences.append((i * .02, j * .02, (j - i) * .02))
            i = j
        else:
            i += 1
    return dur, silences


def build_shots():
    _, body = gs.parse_frontmatter(SCRIPT.read_text(encoding='utf-8'))
    sents = gs.parse_spoken(body)
    dur, sil = audio_timeline()
    lens = [len(s['text']) for s in sents]
    tot = sum(lens)
    raw, acc = [], 0
    for L in lens[:-1]:
        acc += L
        raw.append(acc / tot * dur)
    anchors = [((a + b) / 2, b - a) for a, b, d in sil if d >= .30]
    snap, prev = [], 0.0
    for x in raw:
        c = min(anchors, key=lambda s: abs(s[0] - x))[0]
        c = max(prev + 1.0, c)
        snap.append(c)
        prev = c
    bounds = [0.0] + snap + [dur]
    shots = []
    for i, s in enumerate(sents):
        shots.append({'i': i, 'role': s['role'], 'text': s['text'],
                      'a': bounds[i], 'b': bounds[i + 1]})
    pulses = [((a + b) / 2) for a, b, d in sil if d >= .45]
    return dur, shots, pulses, sil


DUR, SHOTS, PULSES, SILENCES = build_shots()


# ---------------- 绘制工具 ----------------

def txt(d, xy, s, f, fill=INK, anchor=None):
    d.text(xy, s, font=f, fill=fill, anchor=anchor)


def wrap(d, s, f, maxw):
    lines, cur = [], ''
    for ch in s:
        if d.textlength(cur + ch, font=f) > maxw and cur:
            lines.append(cur)
            cur = ch
        else:
            cur += ch
    if cur:
        lines.append(cur)
    return lines


def line(d, x1, y1, x2, y2, c, w=2):
    d.line([x1, y1, x2, y2], fill=c, width=w)


def glow_dot(d, x, y, r, c, a=1.0):
    for k in range(3, 0, -1):
        rr = r * k / 1.6
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=rgba(c, a * .10 / k))
    d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(c, a))


def frame_base(d, t, pulse):
    # 细网格
    for x in range(80, W, 80):
        line(d, x, 0, x, H, (34, 27, 38), 1)
    for y in range(80, H, 80):
        line(d, 0, y, W, y, (34, 27, 38), 1)
    # 四角光点（常驻识别符）
    breath = .5 + .5 * np.sin(2 * np.pi * t / 1.7)
    for x, y in ((44, 44), (W - 44, 44), (44, H - 44), (W - 44, H - 44)):
        glow_dot(d, x, y, 4, AMBER, .45 + .25 * pulse + .20 * breath)
    # 顶栏
    txt(d, (76, 40), '每日复盘  ·  12/25', F['label'], rgba(AMBER_L, .92))
    txt(d, (W - 76, 44), '已收盘结构描述  ·  不构成建议', F['small'], rgba(MUT, .8), anchor='ra')
    line(d, 76, 86, W - 76, 86, rgba(AMBER, .28 + .40 * pulse + .10 * breath), 1)
    # 进度条
    line(d, 76, 690, W - 76, 690, (48, 40, 52), 2)
    line(d, 76, 690, 76 + (W - 152) * (t / DUR), 690, rgba(AMBER, .85), 2)
    txt(d, (76, 660), '数据来源：腾讯自选股 / 已收盘快照 2026-12-25 15:38', F['tiny'], rgba(MUT, .55))
    txt(d, (W - 76, 660), '画面由代码逐帧生成', F['tiny'], rgba(MUT, .55), anchor='ra')


def subtitle(d, shot, u):
    """当前口播句，淡入上移，最多两行。"""
    a = ease(min(1.0, u * 6))
    f = F['sub']
    lines = wrap(d, shot['text'], f, W - 200)
    if len(lines) > 2:
        f = F['label']
        lines = wrap(d, shot['text'], f, W - 200)
    lines = lines[:2]
    # 逐字显现：位置按完整句折行固定，只让字符依次出现，排版不跳
    shown = int(len(shot['text']) * ease(min(1.0, u * 3.4)))
    y0 = 556 + (1 - a) * 14
    used = 0
    for k, ln in enumerate(lines):
        take = max(0, min(len(ln), shown - used))
        if take:
            txt(d, (W // 2, y0 + k * 46), ln[:take], f, rgba(INK, .92 * a), anchor='ma')
        used += len(ln)
    txt(d, (W // 2, 636), '%02d / %02d' % (shot['i'] + 1, len(SHOTS)), F['tiny'],
        rgba(AMBER, .55 * a), anchor='ma')


def counter(v, u):
    return v * ease(u)


# ---------------- 各卡的主体 ----------------

def card_thesis(d, u):
    txt(d, (96, 168), '12/25 收盘', F['label'], rgba(MUT, .85))
    txt(d, (96, 214), '3557.74', F['huge'], rgba(INK, ease(u * 2.2)))
    txt(d, (96, 340), '−0.72%', F['mid'], rgba(DOWN, ease(max(0, u * 2.2 - .3))))
    # 点阵：半个屋子的人散开（信息动，不是图层平移）
    rng = np.random.default_rng(1225)
    for k in range(46):
        x0, y0 = 830 + rng.uniform(0, 300), 170 + rng.uniform(0, 330)
        dx, dy = rng.uniform(-70, 190), rng.uniform(-50, 130)
        q = ease(max(0, min(1, u * 1.6 - k * .008)))
        glow_dot(d, x0 + dx * q, y0 + dy * q, 3.2, rgba(AMBER, .55), .25 + .5 * q)
    txt(d, (96, 430), '收盘 · 上证 3557.74 / −0.72%', F['label'], rgba(MUT, .85))


def card_floor(d, u):
    txt(d, (96, 150), '上回留的那个数', F['label'], rgba(MUT, .9))
    txt(d, (96, 196), '1.2 万亿', F['huge'], rgba(AMBER_L, ease(u * 2)))
    # 量能柱：11983 → 12264.97
    x, base, hh = 760, 470, 260
    ratio = 282.27 / 12264.97  # 只用台账两数算视觉比例，不显示推算绝对值
    d.rounded_rectangle([x, base - hh, x + 92, base], radius=8, outline=rgba(MUT, .5), width=2)
    q = ease(min(1, u * 1.8))
    top = base - hh * ((1 - ratio) * q)
    d.rounded_rectangle([x, top, x + 92, base], radius=8, fill=rgba(AMBER, .20))
    d.rectangle([x, top, x + 92, top + (hh * ratio * q)], fill=rgba(AMBER_L, .9))
    txt(d, (x, 492), '12264.97 亿  ·  +282.27', F['small'], rgba(AMBER_L, .9))
    txt(d, (96, 400), '1.2 万亿 → 12264.97 亿', F['serif'], rgba(MUT, .8))


def card_breadth_gap(d, u):
    q = ease(min(1, u * 1.6))
    txt(d, (96, 156), '4788', F['huge'], rgba(DOWN, q))
    txt(d, (96, 286), '家跌', F['mid'], rgba(INK, q))
    txt(d, (700, 156), '67', F['huge'], rgba(AMBER_L, ease(max(0, u * 1.6 - .3))))
    txt(d, (700, 286), '点 · 二十日线与收盘', F['label'], rgba(MUT, .9))
    # 两条水平线 + 间距生长
    y1, y2 = 420, 500
    line(d, 96, y1, 96 + 900 * q, y1, rgba(AMBER, .8), 3)
    line(d, 96, y2, 96 + 900 * q, y2, rgba(MUT, .7), 3)
    txt(d, (96, y1 - 34), 'MA20  3625.04', F['small'], rgba(AMBER_L, .9))
    txt(d, (96, y2 + 12), '收盘  3557.74', F['small'], rgba(INK, .9))
    x = 1090
    line(d, x, y1, x, y1 + (y2 - y1) * q, rgba(AMBER_L, .9), 2)
    txt(d, (x + 16, (y1 + y2) / 2), '67.30', F['small'], rgba(AMBER_L, .9), anchor='lm')


def card_life(d, u):
    q = ease(min(1, u * 1.4))
    # 路口等灯：一条地平线、一个站着的小人、两块推送屏
    line(d, 96, 470, W - 96, 470, rgba(MUT, .35 * q), 2)
    cx, cy = 300, 350
    d.ellipse([cx - 16, cy - 16, cx + 16, cy + 16], fill=rgba(INK, .75 * q))
    line(d, cx, cy + 16, cx, cy + 96, rgba(INK, .65 * q), 7)
    line(d, cx, cy + 40, cx - 40, cy + 76, rgba(INK, .55 * q), 6)
    line(d, cx, cy + 40, cx + 40, cy + 76, rgba(INK, .55 * q), 6)
    for k in range(2):
        bx = 720 + k * 230
        a = ease(max(0, min(1, u * 3 - k * .7)))
        d.rounded_rectangle([bx, 230, bx + 150, 400], radius=14,
                            fill=rgba(AMBER, .07 * a), outline=rgba(AMBER_L, .55 * a), width=2)
        for j in range(3):
            line(d, bx + 24, 280 + j * 36, bx + 126 - j * 18, 280 + j * 36,
                 rgba(INK, .45 * a), 3)
    txt(d, (96, 150), '推送 × 2', F['mid'], rgba(INK, ease(u * 2)))


def card_volume(d, u):
    q = ease(min(1, u * 1.7))
    txt(d, (96, 150), '两市成交', F['label'], rgba(MUT, .9))
    txt(d, (96, 196), '12264.97 亿', F['big'], rgba(AMBER_L, ease(min(1, u * 2.2))))
    x, base = 760, 480
    ratio = 282.27 / 12264.97
    for k, (v, lab, c) in enumerate([(1 - ratio, '昨', MUT), (1.0, '今', AMBER)]):
        bx = x + k * 190
        hh = 260 * v
        a = q if k == 0 else ease(max(0, min(1, u * 2 - .35)))
        d.rounded_rectangle([bx, base - hh * a, bx + 120, base], radius=8, fill=rgba(c, .28))
        d.rectangle([bx, base - hh * a, bx + 120, base - hh * a + 4], fill=rgba(c, .9))
        txt(d, (bx + 60, base + 18), lab, F['small'], rgba(INK, .8), anchor='ma')
    txt(d, (96, 400), '环比 +282.27 亿', F['serif'], rgba(MUT, .8))


def card_breadth(d, u):
    q = ease(min(1, u * 1.6))
    total = 735 + 4788
    y = 220
    txt(d, (96, 140), '735 涨 / 4788 跌', F['mid'], rgba(INK, q))
    bw = int(1000 * q)
    w_up = int(bw * 735 / total)
    d.rounded_rectangle([96, y, 96 + bw, y + 92], radius=8, outline=rgba(MUT, .4), width=2)
    d.rectangle([96, y, 96 + w_up, y + 92], fill=rgba(UP, .85))
    d.rectangle([96 + w_up, y, 96 + bw, y + 92], fill=rgba(DOWN, .7))
    txt(d, (96, y + 114), '涨的占 13%', F['label'], rgba(AMBER_L, ease(max(0, u * 1.8 - .4))))
    txt(d, (96, 420), '涨 13%  ·  跌 87%', F['serif'], rgba(MUT, .8))


def card_ma(d, u):
    txt(d, (96, 140), '六条均线 · 一条比一条高', F['label'], rgba(MUT, .9))
    # 台账只说「依次一条比一条高、收盘在最下面」，未给各均线数值：
    # 这里只画六条示意阶梯并标周期名，绝不补写具体点位。
    for k in range(6):
        a = ease(max(0, min(1, u * 2.4 - k * .22)))
        y = 470 - k * 56
        x2 = 1080
        line(d, 96, y, 96 + (x2 - 96) * a, y, rgba(AMBER if k else INK, .55 + .3 * a), 3)
        txt(d, (x2 + 12, y), 'MA%d' % ([5, 10, 20, 60, 120, 250][k]), F['tiny'],
            rgba(MUT, .8 * a), anchor='lm')
    txt(d, (96, 505), 'MA5 ↔ 收盘  31.74 点', F['label'], rgba(AMBER_L, .95))


def card_diverge(d, u):
    q = ease(min(1, u * 1.7))
    txt(d, (96, 140), '沪深300  −0.68', F['mid'], rgba(UP, q))
    txt(d, (96, 240), '中证1000  −2.21', F['mid'], rgba(DOWN, ease(max(0, u * 1.7 - .25))))
    x, base = 760, 470
    for k, (v, c) in enumerate([(.68, UP), (2.21, DOWN)]):
        bx = x + k * 190
        hh = 240 * v / 2.21
        a = ease(max(0, min(1, u * 2 - k * .3)))
        d.rounded_rectangle([bx, base - hh * a, bx + 120, base], radius=8, fill=rgba(c, .30))
        d.rectangle([bx, base - hh * a, bx + 120, base - hh * a + 4], fill=rgba(c, .9))
    txt(d, (96, 400), '差 1.53 个点', F['serif'], rgba(AMBER_L, ease(max(0, u * 1.5 - .4))))


def card_boll(d, u):
    q = ease(min(1, u * 1.6))
    y1, y2 = 250, 400
    line(d, 96, y1, 96 + 900 * q, y1, rgba(AMBER, .85), 3)
    line(d, 96, y2, 96 + 900 * q, y2, rgba(MUT, .6), 3)
    txt(d, (96, y1 - 42), '布林下轨  3566.10', F['label'], rgba(AMBER_L, .95))
    txt(d, (96, y2 + 14), '收盘  3557.74', F['label'], rgba(INK, .9))
    x = 1080
    line(d, x, y1, x, y1 + (y2 - y1) * q, rgba(AMBER_L, .9), 2)
    txt(d, (x + 16, (y1 + y2) / 2), '低 8.36 点', F['small'], rgba(AMBER_L, .95), anchor='lm')
    txt(d, (96, 150), '布林下轨 ↔ 收盘', F['serif'], rgba(MUT, .8))


def card_emotion(d, u):
    # 一个点来回晃：看一眼、放一下、又想看一眼
    q = ease(min(1, u))
    x = 640 + 300 * np.sin(2 * np.pi * (u * 2.2))
    glow_dot(d, x, 280, 9, AMBER_L, .9)
    line(d, 96, 380, W - 96, 380, rgba(MUT, .3), 2)
    txt(d, (96, 150), '0.72', F['huge'], rgba(MUT, .55))
    txt(d, (96, 430), '看一眼  ·  放一下  ·  又想看一眼', F['label'], rgba(AMBER_L, .9))


def card_short(d, u, main, sub):
    a = ease(min(1, u * 2.2))
    txt(d, (W // 2, 300), main, F['huge'], rgba(INK, a), anchor='mm')
    _ = sub  # 副标与口播字幕重复，去掉；大字只做卡点强调
    for k in range(7):
        q = ease(max(0, min(1, u * 2 - k * .12)))
        glow_dot(d, 420 + k * 73, 500, 3.5, AMBER, .5 * q)


CARDS = {
    0: card_thesis, 1: card_floor, 2: card_breadth_gap, 3: card_life,
    4: card_volume, 5: card_breadth, 6: card_ma, 7: card_diverge,
    8: card_boll, 9: card_emotion,
}


def render(t):
    shot = SHOTS[-1]
    for s in SHOTS:
        if s['a'] <= t < s['b']:
            shot = s
            break
    u = max(0.0, min(1.0, (t - shot['a']) / max(.001, shot['b'] - shot['a'])))
    pulse = max(0.0, 1 - min(1.0, min(abs(t - p) for p in PULSES) / .30)) if PULSES else 0
    breath = .5 + .5 * np.sin(2 * np.pi * t / 1.7)
    im = Image.fromarray(atmosphere(t), 'RGB')
    d = ImageDraw.Draw(im, 'RGBA')
    frame_base(d, t, pulse)
    # 卡点：主体与字幕之间一条细线自中心生长，不位移任何图层
    near = min((abs(t - p) for p in PULSES), default=9)
    if near < .32:
        q = 1 - near / .32
        line(d, W // 2 - 300 * q, 536, W // 2 + 300 * q, 536,
             rgba(AMBER, .55 * q), 2)
    i = shot['i']
    if i in CARDS:
        CARDS[i](d, u)
    elif i == 10:
        card_short(d, u, '认事实', '不替明天打包票')
    elif i == 11:
        card_short(d, u, '下回对着瞅', '这几个数我先记着')
    else:
        card_short(d, u, '散了吧', '就到这儿')
    subtitle(d, shot, u)
    return im


def main():
    OUT.mkdir(exist_ok=True)
    cmd = ['ffmpeg', '-y', '-loglevel', 'error',
           '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '%dx%d' % (W, H),
           '-r', str(FPS), '-i', '-',
           '-i', str(WAV),
           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23',
           '-pix_fmt', 'yuv420p', '-r', str(FPS),
           '-c:a', 'aac', '-b:a', '160k', '-shortest', str(DEST)]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    N = int(np.ceil(DUR * FPS))
    for k in range(N):
        p.stdin.write(render(k / FPS).tobytes())
        if k % 240 == 0:
            print('frame %d/%d (%.1fs)' % (k, N, k / FPS), flush=True)
    p.stdin.close()
    rc = p.wait()
    if rc != 0:
        raise SystemExit('ffmpeg rc=%d' % rc)
    print('saved', DEST, DEST.stat().st_size, 'bytes')
    # 封面
    render(34.0).save(OUT / 'recap_1225_cover.png')
    # 时间轴规格（复跑与人工核对用）
    spec = {'audio': str(WAV), 'duration': DUR, 'fps': FPS, 'size': [W, H],
            'script': str(SCRIPT.relative_to(ROOT)),
            'shots': [{'i': s['i'], 'role': s['role'], 'a': round(s['a'], 2),
                       'b': round(s['b'], 2), 'text': s['text']} for s in SHOTS],
            'pulses': len(PULSES), 'silences': len(SILENCES),
            'note': '边界由音频静音段实测 + 稿句字数比例吸附；画面 = f(t) 代码逐帧，未用文生视频'}
    (OUT / 'recap_1225_spec.json').write_text(
        json.dumps(spec, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('shots', len(SHOTS), '| pulses', len(PULSES), '| silences', len(SILENCES))


if __name__ == '__main__':
    main()
