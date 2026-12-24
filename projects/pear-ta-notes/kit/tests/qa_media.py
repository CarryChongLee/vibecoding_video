# -*- coding: utf-8 -*-
"""QA 成片/抽帧像素级校验（PIL + 纯 Python 解析 MP4 盒结构；不依赖 ffprobe）。

校验：
 M01 out/episode.mp4 容器：mvhd 时长、视频轨样本数（=帧数）、像素尺寸
 M02 10 张 still-*.png 尺寸 1080x1920、底色 == terminal.ground
 M03 每张抽帧：左上品牌角标（accent）+ EP 编号（muted）在位；底部常驻免责在位
 M04 版面分区：主视觉底 1380 / 字幕带 ≤1520 / 免责自 1560 起；三条"空白隔离带"必须纯底色
 M05 字幕：有字幕的帧，字幕区底边 ≤ 1520 且存在 ink 像素；无字幕帧（1780）字幕区为空
 M06 四边不留裁切物：左/右/上/下边缘带必须纯底色
 M07 回放段 K 线配色：按 taFrame 公式复算 60 根几何，逐根采样实体像素颜色 == SEMANTIC.up/down（PRD #13）
 M08 示意段 K 线配色：3 根示意 candle 像素颜色 == SEMANTIC.up/down（含 step3 叠在区间带上的两根）
 M09 回放段标头/刻度：价格刻度文字区存在 muted 像素；日期轴存在 muted 像素（粗检）

运行：python projects/pear-ta-notes/kit/tests/qa_media.py
"""
from __future__ import annotations

import json
import os
import struct
import sys

from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
EP = os.path.join(ROOT, "projects", "pear-ta-notes", "episodes", "long-upper-shadow")
OUT = os.path.join(EP, "out")

GROUND = (11, 14, 20)       # terminal #0B0E14
INK = (230, 234, 242)       # #E6EAF2
ACCENT = (61, 245, 200)     # #3DF5C8
MUTED = (124, 135, 154)     # #7C879A
UP = (226, 75, 74)          # SEMANTIC.up   #E24B4A
DOWN = (61, 155, 122)       # SEMANTIC.down #3D9B7A

RESULTS = []


def ok(cid, name, cond, ok_detail="", fail_detail=""):
    RESULTS.append((cid, "PASS" if cond else "FAIL", "[%s] %s — %s" % (cid, name, ok_detail if cond else fail_detail)))
    return bool(cond)


def dist(c1, c2):
    return max(abs(c1[0] - c2[0]), abs(c1[1] - c2[1]), abs(c1[2] - c2[2]))


def count_near(img, box, target, tol=40):
    x0, y0, x1, y1 = box
    px = img.load()
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            if dist(px[x, y][:3], target) <= tol:
                n += 1
    return n


def count_not_ground(img, box, tol=3):
    x0, y0, x1, y1 = box
    px = img.load()
    n = 0
    for y in range(y0, y1):
        for x in range(x0, x1):
            if dist(px[x, y][:3], GROUND) > tol:
                n += 1
    return n


# ---------------- MP4 盒解析 ----------------
def walk_boxes(data, start, end):
    """yield (type, payload_start, payload_end)"""
    i = start
    while i + 8 <= end:
        size = struct.unpack(">I", data[i:i + 4])[0]
        typ = data[i + 4:i + 8].decode("latin1")
        hdr = 8
        if size == 1:
            size = struct.unpack(">Q", data[i + 8:i + 16])[0]
            hdr = 16
        elif size == 0:
            size = end - i
        if size < hdr or i + size > end:
            break
        yield typ, i + hdr, i + size
        i += size


def parse_mp4(path):
    data = open(path, "rb").read()
    info = {"duration": None, "tracks": []}

    def descend(start, end, ctx):
        for typ, s, e in walk_boxes(data, start, end):
            if typ == "moov":
                descend(s, e, "moov")
            elif typ == "trak":
                info["tracks"].append({})
                descend(s, e, "trak")
            elif typ == "mdia":
                descend(s, e, "mdia")
            elif typ == "minf":
                descend(s, e, "minf")
            elif typ == "stbl":
                descend(s, e, "stbl")
            elif typ == "mvhd":
                ver = data[s]
                if ver == 1:
                    timescale, duration = struct.unpack(">IQ", data[s + 20:s + 32])
                else:
                    timescale, duration = struct.unpack(">II", data[s + 12:s + 20])
                info["duration"] = duration / float(timescale)
                info["timescale"] = timescale
            elif typ == "stsz":
                sample_size, sample_count = struct.unpack(">II", data[s + 4:s + 12])
                if info["tracks"]:
                    info["tracks"][-1]["samples"] = sample_count
                    info["tracks"][-1]["sample_size"] = sample_size
            elif typ == "tkhd":
                ver = data[s]
                off = s + (84 if ver == 1 else 76)
                w, h = struct.unpack(">II", data[off:off + 8])
                if info["tracks"]:
                    info["tracks"][-1]["w"] = w / 65536.0
                    info["tracks"][-1]["h"] = h / 65536.0
            elif typ == "hdlr":
                handler = data[s + 8:s + 12].decode("latin1")
                if info["tracks"]:
                    info["tracks"][-1]["handler"] = handler

    descend(0, len(data), "")
    return info


# ---------------- 几何复算（与 taFrame.ts 同式） ----------------
CHART = {"x": 60, "y": 262, "w": 870, "h": 1118}
PAD = {"left": 100, "right": 10, "top": 116, "bottom": 92}
PLOT = {"x": CHART["x"] + PAD["left"], "y": CHART["y"] + PAD["top"],
        "w": CHART["w"] - PAD["left"] - PAD["right"], "h": CHART["h"] - PAD["top"] - PAD["bottom"]}
VOL_H, VOL_GAP = 168, 26
PRICE_BOX = {"x": PLOT["x"], "y": PLOT["y"], "w": PLOT["w"], "h": PLOT["h"] - VOL_H - VOL_GAP}
VOL_BOX = {"x": PLOT["x"], "y": PRICE_BOX["y"] + PRICE_BOX["h"] + VOL_GAP, "w": PLOT["w"], "h": VOL_H}


def price_to_y(price, lo, hi, box):
    span = hi - lo
    r = (hi - price) / span
    return box["y"] + max(0.0, min(1.0, r)) * box["h"]


def index_to_x(i, n, box):
    return box["x"] + ((i + 0.5) / n) * box["w"]


def body_width(n, box, ratio=0.62):
    return max(3.0, min(26.0, (box["w"] / n) * ratio))


def x_to_px(x, box):
    return box["x"] + max(0.0, min(1.0, x)) * box["w"]


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    with open(os.path.join(EP, "props.json"), "r", encoding="utf-8") as f:
        props = json.load(f)
    with open(os.path.join(EP, "data", "bars.json"), "r", encoding="utf-8") as f:
        bars = json.load(f)["bars"]

    # ---------- M01 MP4 ----------
    mp4 = parse_mp4(os.path.join(OUT, "episode.mp4"))
    vtrack = mp4["tracks"][0] if mp4["tracks"] else {}
    samples = vtrack.get("samples")
    ok("M01", "episode.mp4 容器：60.0s / 1800 帧 / 1080x1920（纯 Python 读 mvhd+stsz，不经 ffprobe）",
       mp4["duration"] is not None and abs(mp4["duration"] - 60.0) <= 0.5
       and samples is not None and abs(samples - 1800) <= 15
       and vtrack.get("w") == 1080 and vtrack.get("h") == 1920,
       "duration=%.2fs samples(帧)=%s %sx%s tracks=%d(handler=%s)" % (
           mp4["duration"], samples, vtrack.get("w"), vtrack.get("h"), len(mp4["tracks"]), vtrack.get("handler")),
       "duration=%s samples=%s w=%s h=%s" % (mp4["duration"], samples, vtrack.get("w"), vtrack.get("h")))

    # ---------- 抽帧清单 ----------
    stills = sorted(f for f in os.listdir(OUT) if f.startswith("still-") and f.endswith(".png"))
    frames = [int(f[6:10]) for f in stills]

    def caption_at(frame):
        for c in props["captions"]:
            if c["fromFrame"] <= frame < c["toFrame"]:
                return c
        return None

    # ---------- M02 尺寸 + 底色 ----------
    bad = []
    imgs = {}
    for f in stills:
        img = Image.open(os.path.join(OUT, f)).convert("RGB")
        imgs[f] = img
        if img.size != (1080, 1920):
            bad.append("%s size=%s" % (f, img.size))
        elif dist(img.getpixel((2, 2)), GROUND) > 2:
            bad.append("%s 底色=%s != %s" % (f, img.getpixel((2, 2)), GROUND))
    ok("M02", "%d 张抽帧全为 1080x1920 且底色 == terminal.ground #0B0E14" % len(stills), not bad and len(stills) >= 10,
       "%s 全部通过" % stills, "; ".join(bad))

    # ---------- M03 装帧层在位 ----------
    bad = []
    for f in stills:
        img = imgs[f]
        n_badge = count_near(img, (60, 160, 360, 216), ACCENT)
        n_ep = count_near(img, (60, 224, 240, 262), MUTED, tol=45)
        n_disc = count_near(img, (60, 1560, 900, 1660), MUTED, tol=45)
        if n_badge < 80:
            bad.append("%s 角标 accent 像素=%d < 80" % (f, n_badge))
        if n_ep < 40:
            bad.append("%s EP 编号 muted 像素=%d < 40" % (f, n_ep))
        if n_disc < 400:
            bad.append("%s 常驻免责 muted 像素=%d < 400" % (f, n_disc))
    ok("M03", "每张抽帧：左上品牌角标(accent 框) + EP.01/20(muted) + 底部常驻免责(muted) 均在位（含 f0）", not bad,
       "%d 张全部在位" % len(stills), "; ".join(bad[:5]))

    # ---------- M04 版面分区隔离带 ----------
    bad = []
    for f in stills:
        img = imgs[f]
        top_gap = count_not_ground(img, (55, 153, 1030, 158))       # 顶边(SAFE.top=160)之上
        chart_cap = count_not_ground(img, (0, 1382, 1080, 1416))    # 主视觉底 1380 → 字幕顶 ~1419
        cap_disc = count_not_ground(img, (0, 1522, 1080, 1558))     # 字幕底 1520 → 免责顶 1560
        if top_gap:
            bad.append("%s y∈[153,158] 非底色 %d px" % (f, top_gap))
        if chart_cap:
            bad.append("%s 主视觉/字幕隔离带 y∈[1382,1416] 非底色 %d px" % (f, chart_cap))
        if cap_disc:
            bad.append("%s 字幕/免责隔离带 y∈[1522,1558] 非底色 %d px" % (f, cap_disc))
    ok("M04", "版面分区隔离带纯底色：顶 160 / 主视觉底 1380 / 字幕底 1520 / 免责顶 1560（零压字）", not bad,
       "3 条隔离带 × %d 帧均无像素越界" % len(stills), "; ".join(bad[:5]))

    # ---------- M05 字幕区 ----------
    bad = []
    heights = []
    for f in stills:
        frame = int(f[6:10])
        img = imgs[f]
        px = img.load()
        max_y = -1
        n_ink = 0
        for y in range(1418, 1521):
            for x in range(0, 1080):
                if dist(px[x, y][:3], GROUND) > 6:
                    if y > max_y:
                        max_y = y
                    if dist(px[x, y][:3], INK) <= 40:
                        n_ink += 1
        cap = caption_at(frame)
        expect_caption = cap is not None and frame >= 4  # 0–3 帧字幕淡入中（opacity<1）
        if max_y > 1520:
            bad.append("%s 字幕底边 y=%d > 1520" % (f, max_y))
        if expect_caption:
            if max_y < 1495 or n_ink < 300:
                bad.append("%s 应有字幕(%r)但字幕区底边=%d ink=%d" % (f, cap["text"], max_y, n_ink))
            else:
                heights.append((f, max_y, cap["text"]))
        else:
            if max_y >= 0:
                bad.append("%s 不应有字幕（placeholder 静态片尾/首帧淡入）但字幕区有像素到底边 %d" % (f, max_y))
    ok("M05", "字幕带底边 <= 1520 且不漏不溢（有字幕帧见 ink 像素；f0 淡入中 / f1780 片尾静帧无字幕为空）", not bad,
       "字幕底边实测：%s；f0/f1780 字幕区为空" % [(h[0], h[1]) for h in heights], "; ".join(bad[:5]))

    # ---------- M06 四边裁切 ----------
    bad = []
    for f in stills:
        img = imgs[f]
        for name, box in (("左缘 x<55", (0, 0, 55, 1920)), ("右缘 x>1025", (1025, 0, 1080, 1920)),
                          ("下缘 y>1830", (0, 1830, 1080, 1920))):
            n = count_not_ground(img, box)
            if n:
                bad.append("%s %s 非底色 %d px" % (f, name, n))
    ok("M06", "四边无裁切/出界元素（左 0–55 / 右 1025–1080 / 下 1830–1920 纯底色）", not bad,
       "%d 张抽帧三边均纯底色" % len(stills), "; ".join(bad[:5]))

    # ---------- M07 回放段 K 线配色（still-1300，全 60 根揭示完） ----------
    img = imgs.get("still-1300.png")
    lo = min(b["l"] for b in bars)
    hi = max(b["h"] for b in bars)
    span = hi - lo
    pmin, pmax = lo - span * 0.06, hi + span * 0.06
    n = len(bars)
    bw = body_width(n, PRICE_BOX)
    px = img.load()
    mismatches = []
    checked = 0
    up_n = down_n = 0
    for i, b in enumerate(bars):
        cx = int(round(index_to_x(i, n, PRICE_BOX)))
        y_top = price_to_y(max(b["o"], b["c"]), pmin, pmax, PRICE_BOX)
        y_bot = price_to_y(min(b["o"], b["c"]), pmin, pmax, PRICE_BOX)
        if y_bot - y_top < 4:
            continue
        if b["c"] > b["o"]:
            want, tag = UP, "up"
        elif b["c"] < b["o"]:
            want, tag = DOWN, "down"
        else:
            want, tag = MUTED, "flat"
        hits = 0
        for frac in (0.25, 0.5, 0.75):
            y = int(round(y_top + (y_bot - y_top) * frac))
            got = px[cx, y][:3]
            if dist(got, want) <= 3:
                hits += 1
        checked += 1
        if hits >= 2:
            if tag == "up":
                up_n += 1
            elif tag == "down":
                down_n += 1
        else:
            got = px[cx, int(round((y_top + y_bot) / 2))][:3]
            mismatches.append("%s(d=%s %s->%s) want=%s got=%s@(%d,%d)" % (
                i, b["d"], b["o"], b["c"], want, got, cx, int(round((y_top + y_bot) / 2))))
    ok("M07", "回放段 K 线实体像素颜色 == SEMANTIC.up(涨红)/down(跌绿)（60 根逐根采样，采样 %d 根）" % checked,
       not mismatches and checked >= 50,
       "采样 %d 根全部命中：涨红 %d / 跌绿 %d / 平盘 0 错色（bodyW=%.2fpx）" % (checked, up_n, down_n, bw),
       "错色/被遮挡 %d 处：%s" % (len(mismatches), mismatches[:8]))

    # ---------- M08 示意段 K 线配色 ----------
    sch = [s for s in props["scenes"] if s["type"] == "ta.schematic"][0]["schematic"]
    smin, smax = sch["scale"]["priceMin"], sch["scale"]["priceMax"]
    bad = []
    info = []
    for fname, items in (("still-0200.png", [(9.16, 9.24, 0.58)]),
                         ("still-0600.png", [(9.16, 9.24, 0.58), (9.5, 9.3, 0.20), (9.3, 9.14, 0.32)])):
        im = imgs.get(fname)
        p2 = im.load()
        for o, c, x in items:
            cx = int(round(x_to_px(x, PLOT)))
            y_top = price_to_y(max(o, c), smin, smax, PLOT)
            y_bot = price_to_y(min(o, c), smin, smax, PLOT)
            want = UP if c > o else DOWN if c < o else MUTED
            y = int(round((y_top + y_bot) / 2))
            got = p2[cx, y][:3]
            info.append("%s x=%.2f o=%s c=%s want=%s got=%s" % (fname, x, o, c, want, got))
            if dist(got, want) > 3:
                bad.append("%s 示意 candle x=%.2f o=%s c=%s want=%s got=%s @(%d,%d)" % (fname, x, o, c, want, got, cx, y))
    ok("M08", "示意段 candle 实体像素颜色 == SEMANTIC.up/down（含叠在区间带上的两根）", not bad,
       "%d 个采样点全部命中" % len(info), "; ".join(bad))

    # ---------- M09 回放段标头/刻度/日期轴 ----------
    bad = []
    im = imgs.get("still-1300.png")
    n_head = count_near(im, (60, 268, 700, 318), INK, tol=45)          # 名称行 ink
    n_sub = count_near(im, (60, 322, 700, 356), MUTED, tol=45)         # 前复权/区间 muted
    n_tick = count_near(im, (60, 370, 152, 1100), MUTED, tol=45)       # 价格刻度
    n_date = count_near(im, (150, 1290, 930, 1345), MUTED, tol=45)     # 日期轴
    # 量柱绘在 ground 上、opacity=0.55 → 与底色混合后的实色
    vol_up = tuple(int(round(0.55 * u + 0.45 * g)) for u, g in zip(UP, GROUND))
    vol_dn = tuple(int(round(0.55 * u + 0.45 * g)) for u, g in zip(DOWN, GROUND))
    n_vol = count_near(im, (150, 1120, 930, 1290), vol_up, tol=14) + count_near(im, (150, 1120, 930, 1290), vol_dn, tol=14)
    if n_head < 300:
        bad.append("名称标头 ink 像素=%d" % n_head)
    if n_sub < 100:
        bad.append("区间/前复权 muted 像素=%d" % n_sub)
    if n_tick < 100:
        bad.append("价格刻度 muted 像素=%d" % n_tick)
    if n_date < 100:
        bad.append("日期轴 muted 像素=%d" % n_date)
    if n_vol < 2000:
        bad.append("成交量带红/绿像素=%d" % n_vol)
    ok("M09", "回放段标头（名称/前复权/区间）+ 价格刻度 + 日期轴 + 成交量带均存在", not bad,
       "ink=%d 区间=%d 刻度=%d 日期=%d 量带=%d" % (n_head, n_sub, n_tick, n_date, n_vol), "; ".join(bad))

    fails = [r for r in RESULTS if r[1] == "FAIL"]
    for cid, status, detail in RESULTS:
        print("[%-4s] %s" % (status, detail))
    print("---- qa_media: total=%d pass=%d fail=%d" % (len(RESULTS), len(RESULTS) - len(fails), len(fails)))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
