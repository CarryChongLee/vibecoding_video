# -*- coding: utf-8 -*-
"""Flash 式动态分镜引擎：把静态代表帧当舞台位图，用帧驱动动效层让它动起来。

用法：python pipeline/make_dynamic_storyboard.py
输入：references/gongkai-chengno/shot_spec.json + 代表帧图集（从外部分镜总览按 5x5 裁出）
产物：out/gongkai_dynamic_60s.mp4（960x540 / 24fps / 60.5s / 带音）

实现原理（= 没有 Flash 的 Flash）：
  · 时间轴 / 播放头：按 25 镜 a-b 切点逐帧前进
  · 关键帧 + 补间：每镜 startFrame/durationFrames 派生 u，interpolate 出 scale/位移/alpha
  · 显示列表 / 分层：装帧层、字幕层（代表帧内嵌，不动）、动效层、通用星尘层、转场层互不读写
  · 遮罩 hole / 区域：region 归一化矩形，dim 压暗区外、draw 描区内、pushIn 局部裁剪层 ≤1.06
  · 元件 / 实例：星尘点集、光晕、描边矩形为可复用原语，逐镜开关
  · 脚本驱动：画面 = f(t)，无随机、无时钟、可复现；离线算完每帧再烘焙成 H.264

不用文生视频、不用视频模型；位图无图层的对策来自「分镜动效系统-架构设计」Q1 裁决：
矩形分区 + 遮罩 hole，不依赖分层图。
"""
import json
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SPEC = ROOT / 'references/gongkai-chengno/shot_spec.json'
ATLAS = Path('/data/workspace/gongkai_frames')
OUT = ROOT / 'out'
OUT.mkdir(exist_ok=True)

sp = json.load(open(SPEC, encoding='utf-8'))
W, H, FPS = sp['width'], sp['height'], sp['fps']
TOTAL = sp['runtime']
N = int(TOTAL * FPS)
SHOTS = sp['shots']
SR = 44100

GOLD = np.array([240.0, 184.0, 64.0], dtype=np.float32)
BLUE = np.array([70.0, 130.0, 210.0], dtype=np.float32)
WARM = np.array([255.0, 190.0, 110.0], dtype=np.float32)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease(u):
    """线性/缓出，无 overshoot、无弹跳（架构文档 §1.2 动效语言）"""
    return u * u * (3 - 2 * u)


def run(cmd):
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        print('FFMPEG FAIL:', ' '.join(cmd)[:400]); print(r.stderr[-1600:]); sys.exit(r.returncode)


# ---------------- 舞台：25 张代表帧（位图，无图层） ----------------
FRAMES = []
for sh in SHOTS:
    p = ATLAS / (sh['id'] + '.jpg')
    FRAMES.append(np.asarray(Image.open(p).convert('RGB'), dtype=np.float32))
print('载入代表帧', len(FRAMES), flush=True)

# ---------------- 预渲染元件（一次生成，逐帧复用） ----------------
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
cx, cy = W / 2, H / 2
rad = np.sqrt(((xx - cx) / (W * 0.62)) ** 2 + ((yy - cy) / (H * 0.72)) ** 2)
VIGNETTE = np.clip(1.0 - rad ** 2 * 0.34, 0.55, 1.0)
GLOW = np.clip(1.0 - np.sqrt(((xx - cx) / (W * 0.42)) ** 2 + ((yy - cy) / (H * 0.52)) ** 2), 0, 1) ** 2

# 星尘点集：固定种子，预渲染成一张 RGBA 亮度图，逐帧用相位横移 + 明灭
rng = np.random.default_rng(1980)
DUST = np.zeros((H, W), dtype=np.float32)
for _ in range(260):
    x = int(rng.uniform(0, W)); y = int(rng.uniform(0, H))
    r = float(rng.uniform(0.6, 2.1)); a = float(rng.uniform(0.25, 0.9))
    x0, x1 = max(0, int(x - r * 3)), min(W, int(x + r * 3))
    y0, y1 = max(0, int(y - r * 3)), min(H, int(y + r * 3))
    if x1 > x0 and y1 > y0:
        DUST[y0:y1, x0:x1] += a * np.clip(1 - np.sqrt(
            ((np.arange(x0, x1)[None, :] - x) / (r * 2)) ** 2 +
            ((np.arange(y0, y1)[:, None] - y) / (r * 2)) ** 2), 0, 1)
DUST = np.clip(DUST, 0, 1)


def region_mask(reg, invert=False):
    """矩形分区 + 遮罩 hole：dim 区外压暗 / draw 区内描边，都靠它。"""
    x, y, w, h = reg
    m = np.zeros((H, W), dtype=np.float32)
    x0, y0, x1, y1 = int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)
    m[y0:y1, x0:x1] = 1.0
    return (1.0 - m) if invert else m


def scaled(base, k, dx=0.0, dy=0.0):
    """局部裁剪层 ≤1.06 倍（Q3 裁决：整图禁 scale，只允许局部裁剪放大）。"""
    if abs(k - 1.0) < 1e-4 and dx == 0 and dy == 0:
        return base
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')
    sw, sh = int(W * k), int(H * k)
    im = im.resize((sw, sh), Image.BILINEAR)
    ox = (sw - W) // 2 + int(dx * W)
    oy = (sh - H) // 2 + int(dy * H)
    ox = max(0, min(sw - W, ox)); oy = max(0, min(sh - H, oy))
    return np.asarray(im.crop((ox, oy, ox + W, oy + H)), dtype=np.float32)


def draw_region(base, reg, prog, color):
    """draw 原语：区域描边按进度发光，随后稳定（无闪烁）。"""
    if prog <= 0:
        return base
    im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    g = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(g)
    x, y, w, h = reg
    x0, y0, x1, y1 = int(x * W), int(y * H), int((x + w) * W), int((y + h) * H)
    p = ease(clamp(prog))
    # 四边按进度展开
    d.line([(x0, y0), (x0 + int((x1 - x0) * p), y0)], fill=tuple(color.astype(int)) + (220,), width=2)
    d.line([(x1, y1), (x1 - int((x1 - x0) * p), y1)], fill=tuple(color.astype(int)) + (220,), width=2)
    d.line([(x0, y0), (x0, y0 + int((y1 - y0) * p))], fill=tuple(color.astype(int)) + (170,), width=2)
    d.line([(x1, y1), (x1, y1 - int((y1 - y0) * p))], fill=tuple(color.astype(int)) + (170,), width=2)
    gb = g.filter(ImageFilter.GaussianBlur(7))
    gb.putalpha(gb.split()[3].point(lambda v: int(v * 0.7)))
    im.alpha_composite(gb); im.alpha_composite(g)
    return np.asarray(im.convert('RGB'), dtype=np.float32)


# ---------------- 对象实例层：人物 / 小物件独立运动 ----------------
def heal(base, x0, y0, x1, y1):
    """原区域背景修补：局部高斯模糊 + 压暗，抹掉被抠走的物件，避免残影。"""
    pad = 18
    bx0, by0 = max(0, x0 - pad), max(0, y0 - pad)
    bx1, by1 = min(W, x1 + pad), min(H, y1 + pad)
    patch = Image.fromarray(np.clip(base[by0:by1, bx0:bx1], 0, 255).astype(np.uint8))
    patch = patch.filter(ImageFilter.GaussianBlur(7))
    pa = np.asarray(patch, dtype=np.float32)
    base[y0:y1, x0:x1] = pa[y0-by0:y1-by0, x0-bx0:x1-bx0] * 0.96


def object_params(o, t, u, tile_i):
    """逐实例独立变换参数：无随机、无时钟，全部由 t 与镜内进度 u 派生。"""
    period = o.get('period', 2.4)
    ph = tile_i * 0.55
    s = np.sin(2 * np.pi * t / period + ph)
    c = np.cos(2 * np.pi * t / period + ph)
    amp = o['amp']; kind = o['kind']
    dx = dy = rot = bright = 0.0; kx = ky = 1.0; op = 1.0
    if kind == 'sway':            # 人物微侧身 / 头部轻转
        rot = 2.4 * s; dx = amp * 0.30 * s
    elif kind == 'bob':           # 相机、杯子、电表轻微上下
        dy = amp * s; rot = 0.8 * c
    elif kind == 'drift':         # 排屋、金框、纸张缓慢漂浮
        dx = amp * s; dy = amp * 0.35 * c; rot = 1.0 * s
    elif kind == 'fall':          # 纸片持续下落 + 旋转 + 明灭
        cyc = (t / period + ph / 6.2832) % 1.0
        dy = amp * (cyc - 0.5) * 2; rot = 30 * cyc; op = 0.72 + 0.28 * np.sin(np.pi * cyc)
    elif kind == 'flip':          # 日历翻页：横向压缩再展开 + 一道亮
        tri = abs(((t / period + ph / 6.2832) % 1.0) * 2 - 1)
        e = tri * tri * (3 - 2 * tri)
        kx = 1 - 0.84 * (1 - e); bright = 0.10 * (1 - tri)
    elif kind == 'glow':          # 窗格 / 蜡烛 / 卡片依次亮
        g = 0.5 + 0.5 * s
        op = 0.60 + 0.40 * g; bright = 0.17 * g
    elif kind == 'orbit':         # 便签 / 表盘绕小圈
        dx = amp * c; dy = amp * 0.6 * s; rot = 14 * s
    elif kind == 'reveal':        # 门 / 相框局部生长
        ky = 0.86 + 0.14 * ease(clamp(u / 0.5)); op = 0.92
    return dx, dy, rot, kx, ky, op, bright


def render_objects(base, sh, t, u):
    """从当前舞台位图按 region 抠出软边实例 → 修补背景 → 逐实例独立变换 → 贴回。

    两阶段：先全部抠出并 heal，再统一贴回，保证 region 重叠的实例不会互相抹掉。
    tiles 把区域横向等分成 n 个 stagger 实例（Flash 元件/实例语义）。
    """
    picked = []
    for o in sh.get('objects', []):
        x, y, w, h = o['region']; tiles = max(1, int(o.get('tiles', 1)))
        for i in range(tiles):
            sx = x + w * i / tiles; sw = w / tiles
            x0, y0 = int(sx * W), int(y * H)
            x1, y1 = int((sx + sw) * W), int((y + h) * H)
            if x1 - x0 < 8 or y1 - y0 < 8: continue
            crop = base[y0:y1, x0:x1].copy()
            heal(base, x0, y0, x1, y1)
            picked.append((o, i, crop, x0, y0, x1 - x0, y1 - y0, tiles))
    for (o, i, crop, x0, y0, cw, ch, tiles) in picked:
        dx, dy, rot, kx, ky, op, bright = object_params(o, t, u, i)
        yy, xx = np.mgrid[0:ch, 0:cw].astype(np.float32)
        fe = max(4, min(cw, ch) * 0.16)
        # tiles 内侧不羽化，避免相邻实例之间出现暗缝；只在整体区域外缘柔化
        fl = np.clip(xx / fe, 0, 1); fr = np.clip((cw - 1 - xx) / fe, 0, 1)
        if i > 0: fl = np.ones_like(fl)
        if i < tiles - 1: fr = np.ones_like(fr)
        fx = np.minimum(fl, fr)
        fy = np.clip(np.minimum(yy, ch - 1 - yy) / fe, 0, 1)
        ex = fx * fx * (3 - 2 * fx); ey = fy * fy * (3 - 2 * fy)
        alpha = np.clip(ex * ey * op, 0, 1)
        rgb = np.clip(crop + bright * WARM[None, None, :], 0, 255).astype(np.uint8)
        inst = Image.fromarray(rgb, 'RGB').convert('RGBA')
        inst.putalpha(Image.fromarray((alpha * 255).astype(np.uint8), 'L'))
        if kx != 1.0 or ky != 1.0:
            nw, nh = max(2, int(cw * kx)), max(2, int(ch * ky))
            inst = inst.resize((nw, nh), Image.BILINEAR)
            cv = Image.new('RGBA', (cw, ch), (0, 0, 0, 0))
            cv.paste(inst, ((cw - nw) // 2, (ch - nh) // 2)); inst = cv
        if rot != 0.0:
            inst = inst.rotate(float(rot), resample=Image.BILINEAR, expand=False)
        arr = np.asarray(inst, dtype=np.float32)
        a = arr[:, :, 3:4] / 255.0; rr = arr[:, :, :3]
        px, py = x0 + int(dx * W), y0 + int(dy * H)
        tx0, ty0, tx1, ty1 = max(0, px), max(0, py), min(W, px + cw), min(H, py + ch)
        if tx1 <= tx0 or ty1 <= ty0: continue
        sx0, sy0 = tx0 - px, ty0 - py
        aa = a[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
        block = rr[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
        base[ty0:ty1, tx0:tx1] = block * aa + base[ty0:ty1, tx0:tx1] * (1 - aa)


def frame_no(t):
    i = 0
    for k, sh in enumerate(SHOTS):
        if sh['a'] <= t < sh['b']:
            return k, sh
    return len(SHOTS) - 1, SHOTS[-1]


def render(t):
    k, sh = frame_no(t)
    base = FRAMES[k].copy()
    dur = sh['b'] - sh['a']
    local = t - sh['a']
    u = clamp(local / dur)
    lf = local * FPS           # 句内帧（0-based）
    ms = sh['motions']
    reg = sh['region']
    beat = int(t / 0.5)
    bt = t - beat * 0.5
    pulse = 0.65 + 0.35 * np.exp(-bt * 7)   # 节拍脉冲，与 kick 对齐

    # ---- 1. 关键帧插值：pushIn / slowPush（局部裁剪层 ≤1.06） ----
    if 'pushIn' in ms:
        kk = 1.0 + 0.055 * ease(clamp(u / 0.85))
        base = scaled(base, kk, dx=0.004 * ease(u))
    elif 'slowPush' in ms:
        kk = 1.0 + 0.028 * ease(u)
        base = scaled(base, kk, dx=-0.003 * ease(u))
    else:
        pass  # 无显式推镜的镜头保持静止，运动全部交给对象实例层

    # ---- 2. reveal 转场：句首 ≤6 帧遮罩揭示 ----
    reveal = clamp(lf / 6.0) if 'reveal' in ms else 1.0
    if reveal < 1.0:
        cut = int(W * ease(reveal))
        strip = base[:, :cut].copy()
        base[:, :cut] = base[:, :cut] * 0.52
        # 揭示边缘一道柔光
        if cut < W - 2:
            base[:, cut:cut + 2] += WARM * 0.55 * (1 - reveal)

    # ---- 3. dim：区域外压暗（遮罩 hole） ----
    if 'dim' in ms:
        m = region_mask(reg, invert=True)
        a = 0.32 * ease(clamp(u / 0.4)) * pulse
        base *= (1.0 - m[:, :, None] * a)

    # ---- 4. draw：区域描线原语 ----
    if 'draw' in ms:
        prog = clamp((lf - 2) / 12.0)
        base = draw_region(base, reg, prog, BLUE if 'colorShift' in ms else GOLD)

    # ---- 4.5 对象实例层：人物与小物件各自位移 / 旋转 / 翻页 / 明灭 ----
    render_objects(base, sh, t, u)

    # ---- 5. glowPulse：光晕呼吸 + 局部提亮（关键词高亮用 region 内提亮，不新增文字） ----
    if 'glowPulse' in ms:
        m = region_mask(reg)
        amp = (0.10 + 0.05 * pulse) * ease(clamp(u / 0.3))
        base += GLOW[:, :, None] * GOLD[None, None, :] * amp * (0.45 + 0.55 * m[:, :, None])
        base += m[:, :, None] * WARM[None, None, :] * 0.035 * ease(clamp(u / 0.5))

    # ---- 6. colorShift：冷蓝 → 暖金 光色转场 ----
    if 'colorShift' in ms:
        a = 0.16 * ease(u) * pulse
        base += (WARM - BLUE)[None, None, :] * a
        base *= (1.0 - BLUE[None, None, :] / 255.0 * 0.08 * (1 - u))

    # ---- 7. 通用星尘层：相位横移 + 明灭（flow 镜加强） ----
    shift = int((t * (14.0 if 'flow' in ms else 5.0)) % W)
    dust = np.roll(DUST, shift, axis=1)
    dust *= (0.50 + 0.50 * np.sin(t * 2.3 + shift * 0.01) ** 2)
    da = 0.13 if 'flow' in ms else 0.06
    base += dust[:, :, None] * (WARM if 'glowPulse' in ms else np.array([210, 220, 240], np.float32))[None, None, :] * da

    # ---- 8. 通用节拍脉冲（极轻，全片） ----
    base *= (0.985 + 0.015 * pulse + 0.006 * np.sin(t * 7.0))

    # ---- 9. 暗角 + frame 白相框收尾 ----
    base *= VIGNETTE[:, :, None]
    if 'frame' in ms:
        im = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')
        d = ImageDraw.Draw(im)
        p = ease(clamp(u / 0.5))
        m = 16
        d.rectangle([m, m, W - m, H - m], outline=(238, 234, 224), width=3)
        d.rectangle([m + 6, m + 6, W - m - 6, H - m - 6], outline=(120, 112, 98), width=1)
        base = np.asarray(im, dtype=np.float32) * (0.6 + 0.4 * p)

    # ---- 10. 切点短转场：镜末 3 帧轻微位移（displace），不做闪白 ----
    if dur - local < 3 / FPS and k < len(SHOTS) - 1:
        base = np.roll(base, 2, axis=1)

    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')


def build_audio(path):
    """克制版 120 BPM 电子节拍：只为让卡点可见，不盖过画面。"""
    n = int(TOTAL * SR); out = np.zeros(n, dtype=np.float64)
    rng = np.random.default_rng(1980)
    def add(start, sig):
        i = int(start * SR); j = min(n, i + len(sig))
        if i < n: out[i:j] += sig[:j - i]
    def kick(dur=0.20):
        tt = np.arange(int(dur * SR)) / SR
        return 0.62 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 26) + 46) / SR) * np.exp(-tt * 15)
    def hat(dur=0.045, amp=0.10):
        tt = np.arange(int(dur * SR)) / SR
        return amp * np.diff(np.concatenate([[0], rng.standard_normal(len(tt))])) * np.exp(-tt * 90)
    def bass(freq, dur=0.34):
        tt = np.arange(int(dur * SR)) / SR
        return 0.20 * (np.sin(2 * np.pi * freq * tt) + .3 * np.sin(4 * np.pi * freq * tt)) * np.exp(-tt * 5)
    for b in range(int(TOTAL / 0.5)):
        t0 = b * 0.5
        add(t0, kick()); add(t0, hat(amp=.14 if b % 4 == 0 else .08))
        add(t0 + .25, hat(amp=.06))
        if b % 2 == 0: add(t0, bass(55 if (b // 2) % 4 < 2 else 82.5))
    for sh in SHOTS[1:]:
        a = sh['a']; tt = np.arange(int(.4 * SR)) / SR
        add(a - .18, .18 * np.sin(2 * np.pi * (180 + 700 * tt) * tt) * np.exp(-tt * 5))
    out[-int(.6 * SR):] *= np.linspace(1, 0, int(.6 * SR))
    out = out / np.max(np.abs(out)) * .82
    with wave.open(str(path), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((out * 32767).astype(np.int16).tobytes())


def main():
    frames = OUT / '_frames_gongkai'; frames.mkdir(exist_ok=True)
    for i in range(N):
        render(i / FPS).save(frames / ('f%04d.png' % i))
        if i % 120 == 0: print('frame', i, '/', N, flush=True)
    silent = OUT / '_silent_gongkai.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
         '-i', str(frames / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
         '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)])
    wav = OUT / '_beat_gongkai.wav'; build_audio(wav)
    dest = OUT / 'gongkai_dynamic_60s.mp4'
    run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
         '-c:v', 'copy', '-c:a', 'aac', '-b:a', '144k', '-shortest', str(dest)])
    print('saved', dest)


if __name__ == '__main__':
    main()
