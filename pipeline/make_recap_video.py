# -*- coding: utf-8 -*-
"""12/25 收盘复盘口播成片 · 墨金 VI 版。

视觉层严格取 `shared/vi/themes.json` 的 **ink_gold 墨金**令牌：
墨绿黑 #0E1512 / 暖纸白 #E9E2D0 / 古金 #C9A45C / 鼠尾草灰 #8FA095，
思源宋体，1080×1920 / 30fps，左上金色细框方标签、圆环加一点 logo、
底部墨绿底条 + 金色下划线字幕，涨红跌绿只用于数字与方向。

- 时间轴：音频静音段实测 + v4 稿 13 句按字数比例吸附，零重叠零空隙
- 画面：`画面 = f(t)` 代码逐帧；数据生长 + 逐字字幕 + 光层呼吸，无文生视频
- 音轨：直接复用 1225v3收盘复盘口播.wav，不调用任何 TTS
- 输出：out/recap_1225.mp4（单进程逐帧 pipe 给 ffmpeg 一次混流）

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
THEMES = ROOT / 'shared/vi/themes.json'
OUT = ROOT / 'out'
DEST = OUT / 'recap_1225.mp4'

# ---- VI 令牌：唯一来源 themes.json，不写死色值 ----
_vi = json.load(open(THEMES, encoding='utf-8'))
T = _vi['themes']['ink_gold']['colors']
SEM = _vi['semantic']
CANVAS = _vi['canvas']
RHYTHM = _vi['rhythm']
W, H, FPS = CANVAS['w'], CANVAS['h'], CANVAS['fps']


def hexrgb(s):
    s = s.lstrip('#')
    return tuple(int(s[i:i + 2], 16) for i in (0, 2, 4))


GROUND = hexrgb(T['ground'])       # 墨绿黑
INK = hexrgb(T['ink'])             # 暖纸白
GOLD = hexrgb(T['accent'])         # 古金
MUTED = hexrgb(T['muted'])         # 鼠尾草灰
UP = hexrgb(SEM['up'])             # 涨红
DOWN = hexrgb(SEM['down'])         # 跌绿
GOLD_L = tuple(min(255, int(c * 1.16)) for c in GOLD)  # 提亮古金（仅用于极细线）

# 字体：墨金 rules 指定思源宋体（标题 Black 900 / 字幕 Bold 700）
SERIF_BLACK = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Black.ttc'
SERIF_BOLD = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Bold.ttc'
SERIF_REG = '/usr/share/fonts/opentype/noto/NotoSerifCJK-Regular.ttc'


def font(path, size):
    return ImageFont.truetype(path, size)


F = {k: font(p, s) for k, p, s in [
    ('huge', SERIF_BLACK, 132), ('title', SERIF_BLACK, 92), ('big', SERIF_BLACK, 72),
    ('mid', SERIF_BLACK, 56), ('num', SERIF_BLACK, 62),
    ('label', SERIF_BOLD, 30), ('sub', SERIF_BOLD, RHYTHM['subtitle_max_chars'] and 56),
    ('small', SERIF_REG, 26), ('tiny', SERIF_REG, 21), ('tag', SERIF_BOLD, 26),
]}


def ease(u):
    u = max(0.0, min(1.0, u))
    return 1 - (1 - u) ** 3


def rgba(c, a):
    return tuple(int(x * a) for x in c)


# ---- 固定底：背景 60% / 文字 30% / 强调 10%，只变亮度不变位置 ----
_YY, _XX = np.mgrid[0:H, 0:W]
HALO = np.exp(-(((_XX - W / 2) / (W * .62)) ** 2 + ((_YY - H * .36) / (H * .40)) ** 2)).astype(np.float32)
_rng = np.random.default_rng(1225)
PTS = [(int(_rng.integers(80, W - 80)), int(_rng.integers(260, 1360)), float(_rng.random()))
       for _ in range(54)]


def atmosphere(t):
    b = .5 + .5 * np.sin(2 * np.pi * t / 1.7)
    a = np.zeros((H, W, 3), dtype=np.float32)
    a[:] = np.array(GROUND, dtype=np.float32) * (1 + .012 * b)
    a += (HALO * (4 + 14 * b))[..., None] * np.array([1.0, .78, .42], dtype=np.float32)
    for x, y, ph in PTS:
        q = .5 + .5 * np.sin(2 * np.pi * (t / 1.3 + ph))
        a[y - 2:y + 3, x - 2:x + 3] += np.array([11, 8, 3], dtype=np.float32) * (.12 + .36 * q)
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
    shots = [{'i': i, 'role': s['role'], 'text': s['text'],
              'a': bounds[i], 'b': bounds[i + 1]} for i, s in enumerate(sents)]
    pulses = [((a + b) / 2) for a, b, d in sil if d >= .45]
    return dur, shots, pulses, sil


DUR, SHOTS, PULSES, SILENCES = build_shots()


# ---------------- 绘制工具 ----------------

def txt(d, xy, s, f, fill=INK, anchor=None):
    d.text(xy, s, font=f, fill=fill, anchor=anchor)


def wrap(d, s, f, maxw, limit=None):
    """墨金 rhythm.subtitle_max_chars=16：折行按字数上限，宽度只作兜底。

    数字/百分号串是口径本身，绝不从中间劈行（上一版把 12264.97 拆成
    「两市 1」+「2264.97 亿」是明显错读），按不可分 token 整体落行。
    """
    import re as _re
    toks = _re.findall(r'[0-9]+(?:\.[0-9]+)?%?|[^\d]', s)
    lines, cur = [], ''
    for tk in toks:
        too_long = limit and len(cur) >= limit
        if (too_long or d.textlength(cur + tk, font=f) > maxw) and cur:
            lines.append(cur)
            cur = tk
        else:
            cur += tk
    if cur:
        lines.append(cur)
    # 中文排版：行首不留标点/空格，回收到上一行末尾（宁可该行多 1 字）
    punct = '，。、！？；：…）》」'
    for j in range(1, len(lines)):
        while lines[j] and (lines[j][0] in punct or lines[j][0] == ' '):
            lines[j - 1] += lines[j][0]
            lines[j] = lines[j][1:]
    return [x.rstrip() for x in lines if x.strip()]


def line(d, x1, y1, x2, y2, c, w=2):
    d.line([x1, y1, x2, y2], fill=c, width=w)


def glow_dot(d, x, y, r, c, a=1.0):
    for k in range(3, 0, -1):
        rr = r * k / 1.6
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=rgba(c, a * .10 / k))
    d.ellipse([x - r, y - r, x + r, y + r], fill=rgba(c, a))


SUB_TOP = 1430          # 墨绿底条顶
SUB_BOT = 1810          # 底条底
SUB_LINE = 66           # 行高
SUB_MAX_LINES = 5


def frame_base(d, t, pulse, breath):
    # 顶部古金条（墨金装帧层）
    d.rectangle([0, 0, W, 10], fill=GOLD)
    # 左上金色细框方标签，常驻
    d.rounded_rectangle([60, 150, 300, 214], radius=4, outline=rgba(GOLD, .85), width=2)
    txt(d, (76, 160), '每日复盘 · 12/25', F['tag'], rgba(GOLD, .95))
    # 圆环加一点 logo（右上，留白 ≥ 环半径）
    cx, cy, r = W - 130, 182, 30
    d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=rgba(GOLD, .9), width=4)
    d.ellipse([cx + r * .55 - 5, cy - 5, cx + r * .55 + 5, cy + 5], fill=rgba(GOLD, .95))
    # 期号与副标
    txt(d, (60, 240), '已收盘结构描述', F['small'], rgba(MUTED, .9))
    line(d, 60, 288, W - 60, 288, rgba(GOLD, .26 + .30 * pulse + .08 * breath), 1)
    # 底部墨绿底条 + 金色下划线
    d.rectangle([0, SUB_TOP, W, SUB_BOT], fill=rgba(GROUND, .97))
    line(d, 60, SUB_TOP + 8, W - 60, SUB_TOP + 8, rgba(GOLD, .75), 2)
    line(d, 0, SUB_BOT, W, SUB_BOT, rgba(GOLD, .45), 2)
    # 来源标注（鼠尾草灰）
    txt(d, (60, 1834), '数据来源：腾讯自选股 / 已收盘快照 2026-12-25 15:38 · 画面由代码逐帧生成',
        F['tiny'], rgba(MUTED, .72))
    txt(d, (W - 60, 1834), '不构成建议', F['tiny'], rgba(MUTED, .72), anchor='ra')
    # 进度条
    line(d, 60, 1884, W - 60, 1884, rgba(MUTED, .28), 2)
    line(d, 60, 1884, 60 + (W - 120) * (t / DUR), 1884, rgba(GOLD, .85), 2)
    # 四角定点（每点独立相位已入 atmosphere，这里只留常驻微光）
    for x, y in ((44, 44), (W - 44, 44), (44, H - 44), (W - 44, H - 44)):
        glow_dot(d, x, y, 3, GOLD, .38 + .22 * pulse)


def subtitle(d, shot, u):
    """底部墨绿底条 + 金色下划线 + 思源宋体 Bold 56px，每行 ≤16 字，逐字显现。"""
    a = ease(min(1.0, u * 6))
    lines = wrap(d, shot['text'], F['sub'], W - 140, RHYTHM['subtitle_max_chars'])
    lines = lines[:SUB_MAX_LINES]
    shown = int(len(shot['text']) * ease(min(1.0, u * 3.4)))
    y0 = SUB_TOP + 34 + (1 - a) * 10
    used = 0
    for k, ln in enumerate(lines):
        take = max(0, min(len(ln), shown - used))
        if take:
            txt(d, (W // 2, y0 + k * SUB_LINE), ln[:take], F['sub'], rgba(INK, .94 * a), anchor='ma')
        used += len(ln)
    txt(d, (W // 2, SUB_BOT - 30), '%02d / %02d' % (shot['i'] + 1, len(SHOTS)),
        F['tiny'], rgba(GOLD, .6 * a), anchor='ma')


def counter(v, u):
    return v * ease(u)


# ---------------- 13 张数据卡（竖版坐标） ----------------

def card_thesis(d, u):
    txt(d, (80, 340), '12/25 收盘', F['label'], rgba(MUTED, .9))
    txt(d, (80, 400), '3557.74', F['huge'], rgba(INK, ease(u * 2.2)))
    txt(d, (80, 580), '−0.72%', F['title'], rgba(DOWN, ease(max(0, u * 2.2 - .3))))
    rng = np.random.default_rng(1225)
    for k in range(46):
        x0, y0 = 620 + rng.uniform(0, 300), 360 + rng.uniform(0, 620)
        dx, dy = rng.uniform(-90, 170), rng.uniform(-60, 190)
        q = ease(max(0, min(1, u * 1.6 - k * .008)))
        glow_dot(d, x0 + dx * q, y0 + dy * q, 4, GOLD, .22 + .42 * q)
    txt(d, (80, 1280), '指数没咋动，人先散了半屋子', F['label'], rgba(MUTED, .8))


def card_floor(d, u):
    txt(d, (80, 330), '上回留的那个数', F['label'], rgba(MUTED, .9))
    txt(d, (80, 390), '1.2 万亿', F['huge'], rgba(GOLD, ease(u * 2)))
    x, base, hh = 620, 1120, 480
    ratio = 282.27 / 12264.97
    d.rounded_rectangle([x, base - hh, x + 260, base], radius=8, outline=rgba(MUTED, .5), width=3)
    q = ease(min(1, u * 1.8))
    top = base - hh * ((1 - ratio) * q)
    d.rounded_rectangle([x, top, x + 260, base], radius=8, fill=rgba(GOLD, .18))
    d.rectangle([x, top, x + 260, top + (hh * ratio * q)], fill=rgba(GOLD, .9))
    txt(d, (x, 1150), '12264.97 亿  +282.27', F['small'], rgba(GOLD_L, .95))
    txt(d, (80, 1240), '1.2 万亿 → 12264.97 亿', F['label'], rgba(MUTED, .85))


def card_breadth_gap(d, u):
    q = ease(min(1, u * 1.6))
    txt(d, (80, 330), '4788', F['huge'], rgba(DOWN, q))
    txt(d, (80, 500), '家跌', F['title'], rgba(INK, q))
    txt(d, (620, 330), '67', F['huge'], rgba(GOLD, ease(max(0, u * 1.6 - .3))))
    txt(d, (620, 500), '点 · 二十日线与收盘', F['label'], rgba(MUTED, .9))
    y1, y2 = 820, 1020
    line(d, 80, y1, 80 + 820 * q, y1, rgba(GOLD, .85), 4)
    line(d, 80, y2, 80 + 820 * q, y2, rgba(MUTED, .7), 4)
    txt(d, (80, y1 - 52), 'MA20  3625.04', F['small'], rgba(GOLD_L, .95))
    txt(d, (80, y2 + 18), '收盘  3557.74', F['small'], rgba(INK, .92))
    x = 950
    line(d, x, y1, x, y1 + (y2 - y1) * q, rgba(GOLD, .9), 3)
    txt(d, (x + 18, (y1 + y2) / 2), '67.30', F['small'], rgba(GOLD, .95), anchor='lm')


def card_life(d, u):
    q = ease(min(1, u * 1.4))
    txt(d, (80, 330), '推送 × 2', F['title'], rgba(INK, ease(u * 2)))
    line(d, 80, 1080, W - 80, 1080, rgba(MUTED, .35 * q), 3)
    cx, cy = 300, 700
    d.ellipse([cx - 24, cy - 24, cx + 24, cy + 24], fill=rgba(INK, .75 * q))
    line(d, cx, cy + 24, cx, cy + 180, rgba(INK, .65 * q), 10)
    line(d, cx, cy + 70, cx - 70, cy + 140, rgba(INK, .55 * q), 9)
    line(d, cx, cy + 70, cx + 70, cy + 140, rgba(INK, .55 * q), 9)
    for k in range(2):
        bx = 600 + k * 200
        a = ease(max(0, min(1, u * 3 - k * .7)))
        d.rounded_rectangle([bx, 480, bx + 160, 900], radius=12,
                            fill=rgba(GOLD, .06 * a), outline=rgba(GOLD, .6 * a), width=3)
        for j in range(4):
            line(d, bx + 26, 570 + j * 62, bx + 134 - j * 18, 570 + j * 62,
                 rgba(INK, .42 * a), 4)


def card_volume(d, u):
    q = ease(min(1, u * 1.7))
    txt(d, (80, 330), '两市成交', F['label'], rgba(MUTED, .9))
    txt(d, (80, 390), '12264.97 亿', F['title'], rgba(GOLD, ease(min(1, u * 2.2))))
    x, base = 200, 1120
    ratio = 282.27 / 12264.97
    for k, (v, lab, c) in enumerate([(1 - ratio, '昨', MUTED), (1.0, '今', GOLD)]):
        bx = x + k * 360
        hh = 520 * v
        a = q if k == 0 else ease(max(0, min(1, u * 2 - .35)))
        d.rounded_rectangle([bx, base - hh * a, bx + 220, base], radius=10, fill=rgba(c, .26))
        d.rectangle([bx, base - hh * a, bx + 220, base - hh * a + 6], fill=rgba(c, .9))
        txt(d, (bx + 110, base + 22), lab, F['small'], rgba(INK, .8), anchor='ma')
    txt(d, (80, 1250), '环比 +282.27 亿', F['label'], rgba(MUTED, .85))


def card_breadth(d, u):
    q = ease(min(1, u * 1.6))
    total = 735 + 4788
    txt(d, (80, 330), '735 涨 / 4788 跌', F['title'], rgba(INK, q))
    bw = int(880 * q)
    w_up = int(bw * 735 / total)
    d.rounded_rectangle([80, 560, 80 + bw, 720], radius=8, outline=rgba(MUTED, .4), width=3)
    d.rectangle([80, 560, 80 + w_up, 720], fill=rgba(UP, .85))
    d.rectangle([80 + w_up, 560, 80 + bw, 720], fill=rgba(DOWN, .7))
    txt(d, (80, 780), '涨 13%  ·  跌 87%', F['label'], rgba(GOLD, ease(max(0, u * 1.8 - .4))))
    # 跌幅分布：2380 家在 2–5 个点这一档
    for k in range(5):
        a = ease(max(0, min(1, u * 2 - k * .18)))
        hh = [90, 150, 320, 210, 100][k]
        bx = 130 + k * 175
        d.rounded_rectangle([bx, 1120 - hh * a, bx + 120, 1120], radius=6, fill=rgba(DOWN, .30))
        d.rectangle([bx, 1120 - hh * a, bx + 120, 1120 - hh * a + 5], fill=rgba(DOWN, .8))
    txt(d, (80, 1250), '跌幅 2–5 个点 2380 家 · 分布里最挤的一档', F['small'], rgba(MUTED, .8))


def card_ma(d, u):
    txt(d, (80, 330), '六条均线 · 一条比一条高', F['label'], rgba(MUTED, .9))
    # 台账只说排列关系、未给各均线点位：只画示意阶梯并标周期名，不补写数字
    for k in range(6):
        a = ease(max(0, min(1, u * 2.4 - k * .22)))
        y = 1120 - k * 110
        line(d, 80, y, 80 + 760 * a, y, rgba(GOLD if k else INK, .55 + .3 * a), 4)
        txt(d, (870, y), 'MA%d' % ([5, 10, 20, 60, 120, 250][k]), F['small'],
            rgba(MUTED, .8 * a), anchor='lm')
    txt(d, (80, 1260), 'MA5 ↔ 收盘  31.74 点', F['label'], rgba(GOLD, .95))


def card_diverge(d, u):
    q = ease(min(1, u * 1.7))
    txt(d, (80, 330), '沪深300  −0.68', F['title'], rgba(UP, q))
    txt(d, (80, 450), '中证1000  −2.21', F['title'], rgba(DOWN, ease(max(0, u * 1.7 - .25))))
    x, base = 240, 1120
    for k, (v, c) in enumerate([(.68, UP), (2.21, DOWN)]):
        bx = x + k * 340
        hh = 480 * v / 2.21
        a = ease(max(0, min(1, u * 2 - k * .3)))
        d.rounded_rectangle([bx, base - hh * a, bx + 220, base], radius=10, fill=rgba(c, .28))
        d.rectangle([bx, base - hh * a, bx + 220, base - hh * a + 6], fill=rgba(c, .9))
    txt(d, (80, 1250), '差 1.53 个点', F['label'], rgba(GOLD, ease(max(0, u * 1.5 - .4))))


def card_boll(d, u):
    q = ease(min(1, u * 1.6))
    txt(d, (80, 330), '布林下轨 ↔ 收盘', F['label'], rgba(MUTED, .85))
    y1, y2 = 700, 980
    line(d, 80, y1, 80 + 820 * q, y1, rgba(GOLD, .85), 4)
    line(d, 80, y2, 80 + 820 * q, y2, rgba(MUTED, .65), 4)
    txt(d, (80, y1 - 56), '布林下轨  3566.10', F['small'], rgba(GOLD_L, .95))
    txt(d, (80, y2 + 20), '收盘  3557.74', F['small'], rgba(INK, .92))
    x = 950
    line(d, x, y1, x, y1 + (y2 - y1) * q, rgba(GOLD, .9), 3)
    txt(d, (x + 18, (y1 + y2) / 2), '低 8.36 点', F['small'], rgba(GOLD, .95), anchor='lm')
    txt(d, (80, 1250), '中轨与二十日线是同一个数', F['label'], rgba(MUTED, .8))


def card_emotion(d, u):
    x = 540 + 260 * np.sin(2 * np.pi * (u * 2.2))
    glow_dot(d, x, 620, 12, GOLD, .9)
    line(d, 80, 860, W - 80, 860, rgba(MUTED, .3), 3)
    txt(d, (80, 330), '0.72', F['huge'], rgba(MUTED, .6))
    txt(d, (80, 980), '看一眼 · 放一下 · 又想看一眼', F['label'], rgba(GOLD, .9))
    txt(d, (80, 1250), '事实先摆这儿', F['label'], rgba(MUTED, .8))


def card_short(d, u, main, sub):
    a = ease(min(1, u * 2.2))
    txt(d, (W // 2, 720), main, F['huge'], rgba(INK, a), anchor='mm')
    _ = sub  # 副标与口播字幕重复，去掉；大字只做卡点强调
    for k in range(9):
        q = ease(max(0, min(1, u * 2 - k * .12)))
        glow_dot(d, 190 + k * 90, 1000, 5, GOLD, .45 * q)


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
    frame_base(d, t, pulse, breath)
    # 卡点：主区与字幕条之间一条细线自中心生长，不位移任何图层
    near = min((abs(t - p) for p in PULSES), default=9)
    if near < .32:
        q = 1 - near / .32
        line(d, W // 2 - 440 * q, 1400, W // 2 + 440 * q, 1400, rgba(GOLD, .55 * q), 3)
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
        if k % 300 == 0:
            print('frame %d/%d (%.1fs)' % (k, N, k / FPS), flush=True)
    p.stdin.close()
    rc = p.wait()
    if rc != 0:
        raise SystemExit('ffmpeg rc=%d' % rc)
    print('saved', DEST, DEST.stat().st_size, 'bytes')
    render(34.0).save(OUT / 'recap_1225_cover.png')
    spec = {'audio': str(WAV), 'duration': DUR, 'fps': FPS, 'size': [W, H],
            'theme': 'ink_gold', 'themeSource': 'shared/vi/themes.json',
            'colors': T, 'semantic': SEM,
            'script': str(SCRIPT.relative_to(ROOT)),
            'shots': [{'i': s['i'], 'role': s['role'], 'a': round(s['a'], 2),
                       'b': round(s['b'], 2), 'text': s['text']} for s in SHOTS],
            'pulses': len(PULSES), 'silences': len(SILENCES),
            'note': '墨金 VI 竖版：令牌取 themes.json 的 ink_gold；边界由音频静音段实测 + 稿句字数比例吸附；画面 = f(t) 代码逐帧，未用文生视频'}
    (OUT / 'recap_1225_spec.json').write_text(
        json.dumps(spec, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('shots', len(SHOTS), '| pulses', len(PULSES), '| silences', len(SILENCES))


if __name__ == '__main__':
    main()
