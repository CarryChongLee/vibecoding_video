# -*- coding: utf-8 -*-
"""诊断 WAV 逐句能量包络：确认静音长度与语音活动边界（只读）。"""
import array
import math
import os
import re
import wave

EP = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FR = 24000
TIME_RE = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})")


def rms(a):
    return math.sqrt(sum(float(v) * v for v in a) / len(a)) if a else 0.0


def parse():
    with open(os.path.join(EP, "data", "subtitles.srt"), encoding="utf-8-sig") as f:
        raw = f.read().replace("\r\n", "\n")
    out = []
    for blk in [b.strip() for b in re.split(r"\n\s*\n", raw) if b.strip()]:
        lines = [ln.strip() for ln in blk.split("\n") if ln.strip()]
        tl = next((ln for ln in lines if TIME_RE.search(ln)), None)
        if not tl:
            continue
        m = TIME_RE.search(tl)
        h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
        st = int(h1) * 3600000 + int(m1) * 60000 + int(s1) * 1000 + int(ms1)
        en = int(h2) * 3600000 + int(m2) * 60000 + int(s2) * 1000 + int(ms2)
        out.append((st / 1000.0, en / 1000.0, " ".join(l for l in lines if not TIME_RE.search(l) and not l.isdigit())))
    return out


with wave.open(os.path.join(EP, "assets", "voice.wav"), "rb") as w:
    n = w.getnframes()
    raw = w.readframes(n)
smp = array.array("h")
smp.frombytes(raw)
rows = parse()

print("=== 前 3 句 每 100ms RMS（dBFS） ===")
for i in range(3):
    a, b, t = rows[i]
    print("\n句%d %.3f-%.3f %s" % (i + 1, a, b, t))
    for j in range(0, int((b - a) * 10) + 1):
        lo = int((a + j * 0.1) * FR)
        hi = min(int((a + (j + 1) * 0.1) * FR), len(smp))
        r = rms(smp[lo:hi])
        db = 20 * math.log10(r / 32768) if r > 0 else -999
        print("  +%.1fs %8.1f %7.1f%s" % (j * 0.1, r, db, " ." if r < 3 else (" :" if r < 30 else "")))

print("\n=== 逐句 语音活动边界（多阈值，20ms 窗） ===")
print("%-3s %-7s %-7s %-8s %-8s %-8s %-8s %-8s %-8s" % ("#", "start", "end", "len", "on1%", "off1%", "on5%", "off5%", "silence_after"))
for i, (a, b, t) in enumerate(rows):
    lo, hi = int(a * FR), int(b * FR)
    seg = smp[lo:hi]
    overall = rms(seg)
    w = int(FR * 0.02)
    defs = []
    for pct in (0.01, 0.05):
        thr = max(3.0, overall * pct)
        first = last = None
        for j in range(0, len(seg) - w + 1, w):
            if rms(seg[j:j + w]) >= thr:
                if first is None:
                    first = j
                last = j + w
        defs.append((first / FR if first is not None else -1, last / FR if last is not None else -1))
    print("%-3d %-7.3f %-7.3f %-8.3f %-8.3f %-8.3f %-8.3f %-8.3f %-8.3f" % (
        i + 1, a, b, b - a, defs[0][0], defs[0][1], defs[1][0], defs[1][1], (b - a) - defs[0][1]))

print("\n=== 全片非静音占比（不同阈值，样本级） ===")
for th in (3, 10, 30, 100, 300):
    active = sum(1 for v in smp if abs(v) >= th)
    print("  |sample|>=%d : %d/%d = %.2f%%" % (th, active, len(smp), active * 100.0 / len(smp)))
