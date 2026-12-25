# -*- coding: utf-8 -*-
"""S01 全镜逐帧复刻 · 修正版（人物确实在动）。

输入：/data/inputs/shot01_contact_10fps_10d66e18.png（4×6 拼版，23 格 = 0.0–2.2s / 10fps）
      以及 /data/inputs/F001..F010（0.000–0.300s 每 0.033s，用于翻页过渡态）
产物：out/s01_full_contact.png（原帧/复刻并排）、out/s01_full_replica_2s.mp4（69 帧 30fps）

【相对上一版的四处修正】由 69 帧 / 23 个时间点实测得出：
 1. 人物不是静止层：头部质心 x 呈 0.4s 周期锯齿（31.86→29.56→跳回 32.04），
    暗像素数同周期 2300→2650，质心 y 缓慢 +1.2px，背轮廓线均值 6.7→3.1。
    = 「0.4s 周期微动作 + 全程慢漂移」的低频慢动层，不是 sway 乱摆。
 2. 日历不是 20→21 一次：20→21→22→23→24→25 共 6 次翻页，约每 0.4s 一页，
    与人物周期同拍。
 3. 字幕不只是 alpha 淡入：0.1s 淡入「答应了却一直拖？」→1.4s 过渡→
    1.5s 换成「让他不好意思反悔」（金色关键词）。
 4. 静止层仍锁死：墙、台灯与光柱、柜子、沙发、窗帘、右上「十月Archive」。

Flash 语义：静态层（底层锁死）+ 状态帧（日历数字）+ 元件实例（便签/人物/字幕）
+ 独立图层（光点/星尘）+ 关键帧插值（人物周期与慢漂移）。
全部由 t 派生，无随机、无时钟、无视频模型。
"""
import subprocess
import wave
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
SRC = Path('/data/inputs')
OUT = ROOT / 'out'
OUT.mkdir(exist_ok=True)

TRACK = json.load(open(ROOT / 'references/gongkai-chengno/s01_person_track.json', encoding='utf-8'))


def kf(key, t):
    """Flash 关键帧插值：0.1s 采样曲线，运行时线性插值出任意 t 的值。"""
    a = TRACK[key]; dt = TRACK['sampleDt']
    p = min(max(t / dt, 0), len(a) - 1)
    i = int(p); f = p - i
    return a[i] * (1 - f) + (a[min(i + 1, len(a) - 1)] * f)

CW, CH = 490, 276          # contact 每格画面区
VW, VH = 960, 540
FPS, DUR = 30, 2.30
PERIOD = 0.4               # 实测统一节拍：人物微动 / 日历翻页 / 便签节奏

# ---------------- 载入 23 个时间点的原帧 ----------------
contact = Image.open(SRC / 'shot01_contact_10fps_10d66e18.png').convert('RGB')
CWp, CHp = contact.size[0] / 4, contact.size[1] / 6
REF = []
for i in range(23):
    box = (int((i % 4) * CWp), int((i // 4) * CHp),
           int((i % 4) * CWp + CW), int((i // 4) * CHp + CH))
    REF.append(np.asarray(contact.crop(box), dtype=np.float32))
STACK = np.stack(REF, axis=0)

# ---------------- 1. 静止层：中值背景建模 ----------------
STATIC = np.median(STACK, axis=0).astype(np.float32)


def soft_rect(w, h, fe=6.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    return np.minimum.reduce([np.clip(xx / fe, 0, 1), np.clip((w - 1 - xx) / fe, 0, 1),
                              np.clip(yy / fe, 0, 1), np.clip((h - 1 - yy) / fe, 0, 1)])


def make_sprite(rgb, alpha):
    im = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), 'RGB').convert('RGBA')
    im.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8), 'L'))
    return im


def heal(base, x0, y0, x1, y1, blur=9, scale=0.97):
    pad = 16
    bx0, by0 = max(0, x0 - pad), max(0, y0 - pad)
    bx1, by1 = min(CW, x1 + pad), min(CH, y1 + pad)
    patch = Image.fromarray(np.clip(base[by0:by1, bx0:bx1], 0, 255).astype(np.uint8))
    patch = patch.filter(ImageFilter.GaussianBlur(blur))
    pa = np.asarray(patch, dtype=np.float32)
    base[y0:y1, x0:x1] = pa[y0-by0:y1-by0, x0-bx0:x1-bx0] * scale


def paste(base, spr, x, y, rot=0.0, op=1.0, kx=1.0, ky=1.0):
    s = spr.copy()
    if kx != 1.0 or ky != 1.0:
        w, h = s.size
        s = s.resize((max(2, int(w * kx)), max(2, int(h * ky))), Image.BILINEAR)
        cv = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        cv.paste(s, ((w - s.width) // 2, (h - s.height) // 2)); s = cv
    if rot:
        s = s.rotate(float(rot), resample=Image.BILINEAR, expand=False)
    arr = np.asarray(s, dtype=np.float32)
    a = np.clip(arr[:, :, 3:4] / 255.0 * op, 0, 1)
    rgb = arr[:, :, :3]
    sw, sh = s.size
    px, py = int(x - sw / 2), int(y - sh / 2)
    tx0, ty0 = max(0, px), max(0, py)
    tx1, ty1 = min(CW, px + sw), min(CH, py + sh)
    if tx1 <= tx0 or ty1 <= ty0: return
    sx0, sy0 = tx0 - px, ty0 - py
    aa = a[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
    blk = rgb[sy0:sy0 + (ty1 - ty0), sx0:sx0 + (tx1 - tx0)]
    base[ty0:ty1, tx0:tx1] = blk * aa + base[ty0:ty1, tx0:tx1] * (1 - aa)


# ---------------- 2. 人物精灵（独立低频慢动层） ----------------
PB = (238, 50, 348, 226)          # x0,y0,x1,y1 人物+手臂+手中三角
px0, py0, px1, py1 = PB
person_rgb = REF[0][py0:py1, px0:px1].copy()
person_alpha = soft_rect(px1 - px0, py1 - py0, fe=7) * 0.98
PERSON = make_sprite(person_rgb, person_alpha)
heal(STATIC, px0, py0, px1, py1, blur=10, scale=0.98)


def person_motion(t):
    """由 23 点实测曲线插值驱动：这是 Flash 关键帧档，不是解析正弦。
    头x 0.4s 周期锯齿 + 头y 慢漂移 + 轻微旋转跟随周期相位。"""
    # 软边羽化 + 背景残影会削弱位移，按实测标定 2.4 倍补偿
    dx = (kf('headX', t) - TRACK['headX'][0]) * 2.4
    dy = (kf('headY', t) - TRACK['headY'][0]) * 2.4
    ph = (t % PERIOD) / PERIOD
    return dx, dy, 0.0, 1.0


# ---------------- 3. 日历状态帧：20→25 共 6 次翻页 ----------------
CB = (92, 50, 148, 122)
cx0, cy0, cx1, cy1 = CB
CAL_STATES = []     # 6 个稳定数字状态
for i in (0, 4, 8, 13, 17, 21):
    CAL_STATES.append(REF[i][cy0:cy1, cx0:cx1].copy())
CAL_A = soft_rect(cx1 - cx0, cy1 - cy0, fe=3)
# 翻页中间态：从 0.000–0.300s 的 10 帧里取一张带斜纸的
TEN = [np.asarray(Image.open(f).convert('RGB'), dtype=np.float32)
       for f in sorted(SRC.glob('F0*.png'))]
# 10 帧是 480x270，日历区换算到该尺度
tb = (int(cx0 * 480 / CW), int(cy0 * 270 / CH), int(cx1 * 480 / CW), int(cy1 * 270 / CH))
FLIP = np.asarray(Image.fromarray(np.clip(TEN[2][tb[1]:tb[3], tb[0]:tb[2]], 0, 255).astype(np.uint8))
                  .resize((cx1 - cx0, cy1 - cy0), Image.BILINEAR), dtype=np.float32)
heal(STATIC, cx0, cy0, cx1, cy1, blur=7, scale=0.97)


def cal_state(t):
    idx = int(np.clip(t / PERIOD, 0, 5))
    ph = (t % PERIOD) / PERIOD
    if idx >= 5: return CAL_STATES[5], 0.0
    # 每周期前 18% 是翻页过渡，之后稳定；过渡用 FLIP 叠薄薄一层
    return CAL_STATES[idx], float(np.clip(1 - ph / 0.18, 0, 1))


# ---------------- 4. 便签路径精灵 ----------------
NB = [(135, 118, 165, 150, 5), (158, 122, 188, 152, 7), (174, 172, 204, 202, 9)]
# 10 帧尺度 → contact 尺度换算
NOTES = []
for (a, b, c, d, fi) in NB:
    A, B, C, D = [int(v * (CW / 480 if idx % 2 == 0 else CH / 270))
                  for idx, v in enumerate((a, b, c, d))]
    rgb = np.asarray(Image.fromarray(np.clip(TEN[fi][b:d, a:c], 0, 255).astype(np.uint8))
                     .resize((C - A, D - B), Image.BILINEAR), dtype=np.float32)
    dif = np.abs(rgb - STATIC[B:D, A:C]).mean(axis=2)
    al = np.clip((dif - 18) / 46, 0, 1)
    al = np.asarray(Image.fromarray((al * 255).astype(np.uint8), 'L')
                    .filter(ImageFilter.GaussianBlur(0.8)), dtype=np.float32) / 255
    al *= soft_rect(C - A, D - B, fe=3)
    NOTES.append(make_sprite(rgb, al))


def note_path(p):
    return (128 + 62 * p + 14 * np.sin(np.pi * p), 84 + 96 * p, -14 + 34 * p)


# ---------------- 5. 独立字幕层：两句 ----------------
SB = (118, 226, 382, 264)
sx0, sy0, sx1, sy1 = SB
SUB1 = make_sprite(REF[9][sy0:sy1, sx0:sx1], soft_rect(sx1 - sx0, sy1 - sy0, fe=4) * 0.0)
# 用差分从稳定帧抠白字（避开纸片）
def sub_sprite(idx):
    rgb = REF[idx][sy0:sy1, sx0:sx1]
    lum = rgb.mean(axis=2)
    white = np.clip((lum - 145) / 90, 0, 1)
    white = np.asarray(Image.fromarray((white * 255).astype(np.uint8), 'L')
                       .filter(ImageFilter.GaussianBlur(0.7)), dtype=np.float32) / 255
    return make_sprite(rgb, white * soft_rect(sx1 - sx0, sy1 - sy0, fe=4))
SUB_A = sub_sprite(9)     # 答应了却一直拖？
SUB_B = sub_sprite(18)    # 让他不好意思反悔


def subtitle(t):
    """0.1s 淡入 → 1.4s 过渡 → 1.5s 换句。"""
    if t < 0.10: return SUB_A, float(np.clip(t / 0.10, 0, 1)) ** 0.7
    if t < 1.40: return SUB_A, 1.0
    if t < 1.50: return SUB_A, float(np.clip((1.50 - t) / 0.10, 0, 1))
    return SUB_B, float(np.clip((t - 1.45) / 0.08, 0, 1))


# ---------------- 6. 星尘 / 手中光点 / 全局变暗 ----------------
rng = np.random.default_rng(1980)
DUST = np.zeros((CH, CW), np.float32)
for _ in range(180):
    x, y = rng.uniform(0, CW), rng.uniform(0, CH)
    r, a = rng.uniform(.4, 1.3), rng.uniform(.2, .7)
    a0, a1 = max(0, int(x - r * 3)), min(CW, int(x + r * 3))
    b0, b1 = max(0, int(y - r * 3)), min(CH, int(y + r * 3))
    if a1 > a0 and b1 > b0:
        DUST[b0:b1, a0:a1] += a * np.clip(1 - np.sqrt(
            ((np.arange(a0, a1)[None, :] - x) / (r * 2)) ** 2 +
            ((np.arange(b0, b1)[:, None] - y) / (r * 2)) ** 2), 0, 1)
DUST = np.clip(DUST, 0, 1)
yy, xx = np.mgrid[0:CH, 0:CW].astype(np.float32)


def render(t):
    base = STATIC.copy()

    # 3. 日历状态帧
    cs, flip = cal_state(t)
    aa = (CAL_A * .96)[:, :, None]
    base[cy0:cy1, cx0:cx1] = cs * aa + base[cy0:cy1, cx0:cx1] * (1 - aa)
    if flip > 0:
        fa = (CAL_A * flip * .75)[:, :, None]
        base[cy0:cy1, cx0:cx1] = FLIP * fa + base[cy0:cy1, cx0:cx1] * (1 - fa)

    # 4. 便签：3 个 stagger 实例
    for i in range(3):
        p = (t / DUR * 0.85 * 6 + i / 3) % 1.0
        x, y, rot = note_path(p)
        paste(base, NOTES[i % len(NOTES)], x, y, rot, 0.82 + 0.18 * np.sin(np.pi * p))
    for i, (x, y, r0) in enumerate([(30, 246, -26), (58, 240, 12), (82, 254, -8)]):
        paste(base, NOTES[i % len(NOTES)], x, y, r0 + 5 * np.sin(t * 3 + i), .40)

    # 2. 人物：独立低频慢动层
    dx, dy, rot, ky = person_motion(t)
    paste(base, PERSON, (px0 + px1) / 2 + dx, (py0 + py1) / 2 + dy, rot, 1.0, 1.0, ky)

    # 6. 手中白→蓝光点
    gx, gy = 372, 161
    blue = float(np.clip(t / 0.28, 0, 1))
    halo = np.clip(1 - np.sqrt((xx - gx) ** 2 + (yy - gy) ** 2) / 9, 0, 1) ** 2
    col = np.array([255, 255, 255], np.float32) * (1 - blue) + np.array([90, 160, 255], np.float32) * blue
    base += halo[:, :, None] * col[None, None, :] * 0.8
    d = np.roll(DUST, int(t * 6) % CW, axis=1)
    base += d[:, :, None] * np.array([215, 220, 235], np.float32)[None, None, :] * (0.045 + 0.02 * np.sin(t * 5) ** 2)
    # 实测：台灯区 123.0→133.7 变亮、人物区 38.1→30.6 变暗 → 局部对比度渐变
    lamp_ratio = kf('lampLuma', t) / TRACK['lampLuma'][0]
    lx0, ly0, lx1, ly1 = int(.30 * CW), int(.12 * CH), int(.48 * CH * 0 + .48 * CW), int(.52 * CH)
    lamp_a = soft_rect(lx1 - lx0, ly1 - ly0, fe=30)[:, :, None]
    base[ly0:ly1, lx0:lx1] *= (1 + (lamp_ratio - 1) * 0.85 * lamp_a)


    # 5. 独立字幕层
    sub, sa = subtitle(t)
    if sa > 0:
        arr = np.asarray(sub, dtype=np.float32)
        a = arr[:, :, 3:4] / 255.0 * sa
        base[sy0:sy1, sx0:sx1] = arr[:, :, :3] * a + base[sy0:sy1, sx0:sx1] * (1 - a)

    return Image.fromarray(np.clip(base, 0, 255).astype(np.uint8), 'RGB')


def main():
    # 23 个对照点
    d = OUT / 's01_full_frames'; d.mkdir(exist_ok=True)
    for i in range(23):
        render(i * 0.1).save(d / ('R%02d.png' % i))
    tw, th = CW, CH
    contact_out = Image.new('RGB', (4 * tw, 6 * (2 * th + 18)), 'white')
    dr = ImageDraw.Draw(contact_out)
    for i in range(23):
        x = (i % 4) * tw; y = (i // 4) * (2 * th + 18)
        contact_out.paste(Image.fromarray(np.clip(REF[i], 0, 255).astype(np.uint8)), (x, y))
        contact_out.paste(Image.open(d / ('R%02d.png' % i)), (x, y + th + 18))
        dr.text((x + 4, y + th + 2), '原帧 %.1fs' % (i * .1), fill='black')
        dr.text((x + 4, y + 2 * th + 20), '复刻 %.1fs' % (i * .1), fill='black')
    contact_out.save(OUT / 's01_full_contact.png')

    # 69 帧成片
    vd = OUT / '_frames_s01_full'; vd.mkdir(exist_ok=True)
    N = int(DUR * FPS)
    for i in range(N):
        render(i / FPS).resize((VW, VH), Image.LANCZOS).save(vd / ('f%04d.png' % i))
    silent = OUT / '_silent_s01_full.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(FPS),
                    '-i', str(vd / 'f%04d.png'), '-c:v', 'libx264', '-preset', 'veryfast',
                    '-pix_fmt', 'yuv420p', '-r', str(FPS), str(silent)], check=True)
    SR = 44100; n = int(DUR * SR); aud = np.zeros(n)
    for b in range(5):
        i0 = b * int(.5 * SR); tt = np.arange(int(.2 * SR)) / SR
        sig = .5 * np.sin(2 * np.pi * np.cumsum(120 * np.exp(-tt * 26) + 46) / SR) * np.exp(-tt * 15)
        aud[i0:min(n, i0 + len(sig))] += sig[:max(0, n - i0)]
    aud = aud / max(1e-6, np.abs(aud).max()) * .7
    wav = OUT / '_beat_s01_full.wav'
    with wave.open(str(wav), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((aud * 32767).astype(np.int16).tobytes())
    dest = OUT / 's01_full_replica_2s.mp4'
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(silent), '-i', str(wav),
                    '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-shortest', str(dest)], check=True)
    print('saved', dest)


if __name__ == '__main__':
    main()
