# -*- coding: utf-8 -*-
"""A6 Amber Noir · 代码逐帧动画（画面 = f(t)），不是静态首帧 + 推近。

用法：python projects/web-coding-awards/kit/make_animated.py
产物：out/a6_animated_12s.mp4（1280x720 / 24fps / 12s / 4 clip × 3s / 8 字幕卡点）

纯函数式：每一帧画面只由帧号 t 决定，无随机、无系统时钟、无外部素材。
角色按 A6 cast lock 简笔重绘：哑光黑圆头 + 短黑脖子 + 两点奶油白眼点 +
紧凑线嘴 + 简化黑色四肢；阿让深墨蓝大衣 + 琥珀长围巾 + 牛皮纸袋，
陌生人深梅色短夹克；琥珀壁灯 + 深梅紫阴影 + 分层全彩场景。

4 段真的有动作：
  S01 陌生人迎面走近撞上，纸袋晃，阿让停住转头
  S02 近景：手抬到半途 → 收回按住纸袋，手机屏亮起，肩松下来
  S03 相框逐个亮起，阿让侧身让半步，陌生人从左侧走过通道
  S04 背影走向家门、推门、暖光铺地、门合上走廊恢复暗

中文文字层仍由 ffmpeg drawtext 叠加（文泉驿微米黑），帧内不生成任何文字。
"""
import math
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[3]
EP = ROOT / 'projects/web-coding-awards/episodes/20261224-xingfuzhe-tuirang'
FONT = '/usr/share/fonts/truetype/wqy/wqy-microhei.ttc'

W, H, FPS = 1280, 720, 24
CLIP = 3.0
TOTAL = 12.0
N = int(TOTAL * FPS)

# ---- A6 色板 ----
NOIR = (26, 16, 38)
WALL = (58, 37, 64)
FLOOR = (36, 23, 45)
DEEP = (42, 27, 51)
AMBER = (232, 163, 61)
AMBER_SOFT = (196, 128, 62)
PLUM = (74, 32, 60)
INK = (17, 13, 22)
CREAM = (245, 238, 220)
COAT = (30, 42, 68)
SCARF = (214, 146, 54)
JACKET = (86, 38, 66)
PAPER = (196, 158, 106)

TITLE = '幸福者退让原则'
FOOT = '叙事示意，非统计口径 · 网络流行语，非正统心理学概念'
VOS = [
    '深夜十一点，电梯门合上。', '一个满身酒气的人，撞了你一下。',
    '那句顶回去的话，已经到嘴边。', '你忽然想起，家里那盏还亮着的灯。',
    '你赢，只赢一口气；', '你输，可能输掉一整座城。',
    '于是你侧过身，让开半步。', '让步不是认输，是我不玩这局。',
]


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


def make_bg():
    """深梅紫渐变 + 墙板/地砖分层，纯函数，预计算一次。"""
    yy = np.linspace(0, 1, H)[:, None, None]
    top = np.array(WALL, dtype=float)
    bot = np.array(FLOOR, dtype=float)
    arr = top * (1 - yy) + bot * yy
    arr = np.repeat(arr, W, axis=1)
    # 轻微横向暗角
    xx = np.linspace(-1, 1, W)[None, :, None]
    arr = arr * (1 - 0.16 * xx ** 2)
    return np.clip(arr, 0, 255).astype(np.uint8)


BG = make_bg()


def glow(img, cx, cy, r, color, strength=0.55):
    """琥珀壁灯光晕：小渐变图模糊后叠上去。"""
    s = r * 2
    g = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    for k in range(18, 0, -1):
        rr = int(r * k / 18)
        a = int(255 * strength * (1 - k / 18) ** 1.6)
        d.ellipse([r - rr, r - rr, r + rr, r + rr], fill=color + (a,))
    g = g.filter(ImageFilter.GaussianBlur(r // 8))
    img.paste(Image.new('RGB', (s, s), color), (cx - r, cy - r), g.split()[3].point(lambda v: int(v * 0.34)))
    img.paste(g, (cx - r, cy - r), g.split()[3])


def stickman(img, p):
    """按 A6 cast lock 画一个火柴人；p 是 t 的纯函数结果。"""
    d = ImageDraw.Draw(img)
    x, y = p['x'], p['y']
    s = p.get('s', 1.0)
    coat = p.get('coat', COAT)
    alpha = p.get('dim', False)
    fg = INK if not alpha else (48, 33, 55)
    eyes = CREAM if not alpha else (110, 96, 116)
    sc = coat if not alpha else (48, 40, 60)
    lw = max(2, int(9 * s))
    hy = y - int(210 * s)                     # 头中心
    hr = int(34 * s)
    ny = y - int(160 * s)                     # 肩线

    # 腿（先画，压在衣服下）
    for ang in (p['legL'], p['legR']):
        dx = math.sin(ang) * 62 * s
        d.line([(x - 12 * s, ny + 96 * s), (x - 12 * s + dx, y)], fill=fg, width=lw)
    # 大衣 / 夹克
    body_bot = y - int(46 * s) if p.get('short', False) else y - int(18 * s)
    d.polygon([(x - 46 * s, ny + 4), (x + 46 * s, ny + 4),
               (x + 40 * s, body_bot), (x - 40 * s, body_bot)], fill=sc)
    d.line([(x, ny + 8 * s), (x, body_bot - 6 * s)], fill=(20, 15, 28), width=max(1, int(3 * s)))
    # 围巾
    if p.get('scarf'):
        d.line([(x - 30 * s, ny + 6), (x + 8 * s, ny + 30 * s + p['bag'] * 6)],
               fill=AMBER_SOFT if not alpha else (70, 52, 50), width=max(3, int(13 * s)))
        d.line([(x + 8 * s, ny + 28 * s), (x + 20 * s, ny + 84 * s)],
               fill=AMBER if not alpha else (70, 52, 50), width=max(2, int(9 * s)))
    # 手臂
    for ang in (p['armL'], p['armR']):
        ex = x + math.sin(ang) * 76 * s
        ey = ny + 22 * s + math.cos(ang) * 52 * s
        d.line([(x + (-38 if ang < 0 else 38) * s, ny + 14 * s), (ex, ey)], fill=fg, width=lw)
    # 短脖子 + 圆头
    d.line([(x, ny - 6), (x, hy + hr - 3)], fill=fg, width=max(2, int(11 * s)))
    d.ellipse([x - hr, hy - hr, x + hr, hy + hr], fill=fg)
    # 眼点 + 紧凑线嘴（背影不画）
    if not p.get('back'):
        off = p.get('look', 0) * 7 * s
        for ex in (x - 12 * s, x + 12 * s):
            d.ellipse([ex + off - 4 * s, hy - 6 * s - 4 * s, ex + off + 4 * s, hy - 6 * s + 4 * s], fill=eyes)
        d.line([(x - 8 * s + off, hy + 14 * s), (x + 8 * s + off, hy + 14 * s)], fill=eyes, width=max(1, int(2 * s)))
    # 牛皮纸袋 + 长棍面包 + 花束
    if p.get('bag_on'):
        bx = x + 44 * s + p['bag'] * 10
        by = ny + 56 * s + p['bag'] * 5
        d.polygon([(bx - 26 * s, by), (bx + 26 * s, by), (bx + 20 * s, by + 62 * s), (bx - 20 * s, by + 62 * s)], fill=PAPER if not alpha else (70, 58, 58))
        d.line([(bx - 8 * s, by - 30 * s), (bx + 2 * s, by + 4 * s)], fill=(226, 198, 148), width=max(2, int(7 * s)))
        d.ellipse([bx + 8 * s, by - 26 * s, bx + 22 * s, by - 12 * s], fill=AMBER if not alpha else (70, 58, 58))
    # 手机屏
    if p.get('phone', 0) > 0:
        a = int(255 * p['phone'])
        px, py = x + 54 * s, ny + 40 * s
        d.rectangle([px, py, px + 30 * s, py + 46 * s], fill=(28, 24, 36), outline=AMBER)
        d.rectangle([px + 4 * s, py + 6 * s, px + 26 * s, py + 32 * s],
                    fill=tuple(int(c * p['phone']) for c in (245, 206, 130)))


def base_scene(img, t, clip, lamps=True):
    d = ImageDraw.Draw(img)
    # 地砖透视线
    for i in range(1, 9):
        yy = 430 + i * i * 4.2
        d.line([(0, yy), (W, yy)], fill=(52, 34, 60), width=2)
    for xx in range(-6, 14):
        d.line([(W // 2 + xx * 46, 430), (W // 2 + xx * 210, H)], fill=(48, 31, 56), width=1)
    # 墙板
    d.rectangle([0, 0, W, 430], outline=(76, 50, 82), width=3)
    for xx in range(80, W, 190):
        d.line([(xx, 40), (xx, 420)], fill=(68, 44, 76), width=2)
    if lamps:
        for cx in (170, 1110):
            glow(img, cx, 190, 150, AMBER, 0.5)
            d.ellipse([cx - 13, 178, cx + 13, 204], fill=(250, 206, 128))
    return d


def door(img, x, y, w, h, light=1.0):
    d = ImageDraw.Draw(img)
    glow(img, x + w // 2, y + h // 2, int(w * 1.1), AMBER, 0.35 * light)
    d.rectangle([x, y, x + w, y + h], fill=tuple(int(c * light) for c in (150, 96, 46)), outline=AMBER)
    d.line([(x, y), (x, y + h)], fill=(96, 60, 34), width=4)
    d.ellipse([x + w - 18, y + h // 2 - 4, x + w - 10, y + h // 2 + 4], fill=AMBER)


def frames_of(t):
    """返回该帧画面：纯函数 f(t)。"""
    img = Image.fromarray(BG.copy())
    clip = int(t // CLIP)
    u = t - clip * CLIP            # clip 内时间 0..3
    d = base_scene(img, t, clip)

    if clip == 0:  # S01 电梯厅 · 迎面撞上
        d.rectangle([40, 60, 520, 430], fill=(72, 54, 78), outline=(122, 100, 128), width=4)
        d.line([(280, 60), (280, 430)], fill=(110, 90, 118), width=3)
        door(img, 1080, 210, 92, 220, 0.75)
        hit = smooth(0.9, 1.35, u)
        settle = smooth(1.35, 1.9, u)
        bag = math.sin(u * 9) * math.exp(-2.2 * (u - 1.3) ** 2)
        stranger = dict(x=lerp(1180, 690, hit) - 24 * settle, y=560, s=1.0, coat=JACKET,
                        short=True, legL=0.18 * (1 - hit), legR=-0.18 * (1 - hit),
                        armL=-0.5, armR=0.42, lean=0, bag=0, look=-1)
        arang = dict(x=560, y=560, s=1.0, coat=COAT, scarf=True, bag_on=True, bag=bag,
                     legL=0.02, legR=-0.02, armL=0.55, armR=-0.45,
                     look=smooth(1.3, 1.7, u))
        stickman(img, stranger)
        stickman(img, arang)
        # 撞击瞬间的一圈琥珀涟漪
        if 1.15 < u < 1.75:
            a = int(150 * (1 - abs(u - 1.4) / 0.6))
            d.arc([640 - 70, 400 - 70, 640 + 70, 400 + 70], 200, 340, fill=(232, 163, 61, a), width=4)

    elif clip == 1:  # S02 近景 · 手抬到半途又收回，手机屏亮
        glow(img, 640, 240, 380, AMBER, 0.36)
        glow(img, 1080, 300, 200, PLUM, 0.4)
        # 背景虚化的陌生人
        stickman(img, dict(x=1070, y=620, s=0.9, coat=JACKET, short=True, dim=True,
                           legL=0, legR=0, armL=-0.3, armR=0.3, bag=0, look=-1))
        phone = smooth(0.9, 1.7, u)
        raise_u = smooth(0.25, 0.9, u)
        drop_u = smooth(1.3, 2.1, u)
        arm = lerp(0.5, 1.75, raise_u) * (1 - drop_u) + (-0.5) * drop_u
        arang = dict(x=600, y=760, s=1.75, coat=COAT, scarf=True, bag_on=True, bag=0,
                     legL=0, legR=0, armL=arm, armR=-0.45,
                     look=smooth(0.8, 1.5, u) * 0.7, phone=phone)
        stickman(img, arang)
        # 视线落向手机的一束琥珀光
        if phone > 0.1:
            d.line([(600, 436), (668, 500)], fill=(232, 163, 61), width=3)

    elif clip == 2:  # S03 相框墙 · 侧身让半步，陌生人走过
        # 三个相框逐个亮
        for k, (px, lab) in enumerate([(240, '灯'), (470, '景'), (700, '猫')]):
            on = smooth(0.3 + k * 0.45, 0.8 + k * 0.45, u)
            glow(img, px + 45, 215, 110, AMBER, 0.42 * on)
            d.rectangle([px, 140, px + 90, 290], fill=tuple(int(c * on) for c in (96, 66, 52)),
                        outline=(180, 132, 74), width=5)
            if on > 0.2:
                if lab == '灯':
                    d.ellipse([px + 30, 185, px + 60, 215], fill=(245, 200, 120))
                elif lab == '景':
                    d.polygon([(px + 10, 260), (px + 45, 195), (px + 80, 260)], fill=(104, 76, 96))
                else:
                    d.ellipse([px + 30, 200, px + 62, 232], fill=(40, 30, 44))
                    d.polygon([(px + 32, 202), (px + 38, 184), (px + 46, 202)], fill=(40, 30, 44))
        step = smooth(0.9, 2.0, u)
        walk = smooth(1.2, 2.9, u)
        bag = math.sin(u * 7) * 0.5 * (1 - step)
        stranger = dict(x=lerp(300, 60, walk), y=560, s=1.0, coat=JACKET, short=True,
                        legL=0.3 * math.sin(u * 10), legR=-0.3 * math.sin(u * 10),
                        armL=-0.4, armR=0.4, bag=0, look=1)
        arang = dict(x=lerp(820, 900, step), y=560, s=1.0, coat=COAT, scarf=True, bag_on=True,
                     bag=bag, legL=-0.12 * step, legR=0.14 * step,
                     armL=0.5, armR=-0.45, look=-1)
        stickman(img, stranger)
        stickman(img, arang)
        # 右侧让出的通道
        d.rectangle([960, 430, 1240, 700], outline=(96, 66, 104), width=2)

    else:  # S04 门前背影 · 推门、暖光铺地、门合上
        open_u = smooth(0.8, 2.0, u)
        walk_u = smooth(0.5, 2.5, u)
        close_u = smooth(2.4, 3.0, u)
        # 门缝暖光铺地（随开门扩大）
        ww = int(20 + 190 * open_u * (1 - close_u))
        glow(img, 760, 320, 240, AMBER, 0.5 * (1 - close_u))
        d.polygon([(700, 430), (700 + ww, 430), (760 + ww * 1.5, 720), (640, 720)],
                  fill=tuple(int(c * (1 - close_u * 0.7)) for c in (168, 108, 52)))
        d.rectangle([680, 120, 860, 430], fill=(58, 36, 44), outline=AMBER, width=5)
        d.rectangle([680, 120, 680 + int(180 * open_u * (1 - close_u)), 430],
                    fill=tuple(int(c * (1 - close_u * 0.8)) for c in (216, 150, 74)))
        arang = dict(x=lerp(540, 745, walk_u), y=lerp(660, 560, walk_u),
                     s=lerp(1.0, 0.72, walk_u), coat=COAT, scarf=True, back=True,
                     bag_on=True, bag=0, legL=0.16 * math.sin(u * 8), legR=-0.16 * math.sin(u * 8),
                     armL=0.3, armR=lerp(-0.3, 0.9, open_u), look=0)
        stickman(img, arang)

    # 镜间硬切闪白（每 clip 前 0.1s）
    if u < 0.1 and clip > 0:
        a = int(210 * (1 - u / 0.1))
        img = Image.blend(img, Image.new('RGB', (W, H), (255, 250, 240)), a / 255)
    return img


def main():
    out = EP / 'out/_anim_frames'
    out.mkdir(parents=True, exist_ok=True)
    for i in range(N):
        t = i / FPS
        frames_of(t).save(out / ('f%04d.png' % i))
        if i % 48 == 0:
            print('frame', i, '/', N, 't=%.2f' % t, flush=True)
    # 文字层：8 个字幕卡点，每 1.5s
    tmp = EP / 'out/_segments'
    tmp.mkdir(parents=True, exist_ok=True)
    vf = []
    for i, v in enumerate(VOS):
        p = tmp / ('av%02d.txt' % i)
        p.write_text(v, encoding='utf-8')
        en = "between(t\\,%.2f\\,%.2f)" % (i * 1.5, (i + 1) * 1.5 - 0.06)
        vf.append('drawtext=fontfile=%s:textfile=%s:fontcolor=white:fontsize=40:'
                  'x=(w-text_w)/2:y=586:borderw=3:bordercolor=0x1A1026:'
                  'box=1:boxcolor=0x1A1026@0.42:boxborderw=14:enable=%s' % (FONT, p, en))
    for name, text, size, color, yy in [
        ('title', TITLE, 32, 'white', 34),
        ('kw1', '一口气 · 一整座城', 28, '0xE8A33D', 540),
        ('kw2', '不玩这局', 28, '0xE8A33D', 540),
        ('foot', FOOT, 18, '0xCFC3D4', 686),
    ]:
        p = tmp / ('a_%s.txt' % name)
        p.write_text(text, encoding='utf-8')
        en = ''
        if name == 'kw1':
            en = ':enable=between(t\\,6.0\\,9.0)'
        elif name == 'kw2':
            en = ':enable=between(t\\,10.5\\,12.0)'
        vf.append('drawtext=fontfile=%s:textfile=%s:fontcolor=%s:fontsize=%d:'
                  'x=%s:y=%d%s' % (FONT, p, color, size,
                                   '60' if name == 'title' else '(w-text_w)/2', yy, en))
    dest = EP / 'out/a6_animated_12s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(out / 'f%04d.png'), '-vf', ','.join(vf),
         '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p',
         '-r', str(FPS), str(dest)])
    info = subprocess.run(['ffprobe', '-v', 'error', '-show_entries',
                           'format=duration,size:stream=width,height,r_frame_rate',
                           '-of', 'json', str(dest)], capture_output=True, text=True)
    print('saved', dest)
    print(info.stdout.strip())


if __name__ == '__main__':
    main()
