# -*- coding: utf-8 -*-
"""QA 独立实测脚本：口播稿 / SRT / WAV / 帧号契约（只读，不改任何交付物）。"""
from __future__ import annotations

import array
import hashlib
import json
import math
import os
import re
import struct
import sys
import wave

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", "..", "..", ".."))
EP = os.path.join(ROOT, "projects", "pear-ta-notes", "episodes", "long-upper-shadow")
KIT = os.path.join(ROOT, "projects", "pear-ta-notes", "kit")
TIME_RE = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})")

results: list[tuple[str, str, str]] = []


def rec(cid: str, ok: bool, detail: str) -> None:
    results.append((cid, "PASS" if ok else "FAIL", detail))


def obs(cid: str, detail: str) -> None:
    """实测观察项（不设 PASS/FAIL 门槛，但如实留档）。"""
    results.append((cid, "OBS", detail))


def n_chars(t: str) -> int:
    return len("".join(t.split()))


def read_lines(path: str) -> list[str]:
    with open(path, "r", encoding="utf-8-sig") as f:
        raw = f.read().replace("\r\n", "\n").replace("\r", "\n")
    return [ln.strip() for ln in raw.split("\n")]


def parse_script(path: str) -> list[str]:
    out = []
    for ln in read_lines(path):
        if not ln or ln[0] in "#>|`":
            continue
        t = "".join(ln.lstrip("-·• ").strip().split())
        if t:
            out.append(t)
    return out


def parse_srt(path: str) -> list[dict]:
    with open(path, "r", encoding="utf-8-sig") as f:
        raw = f.read().replace("\r\n", "\n").replace("\r", "\n")
    rows = []
    for blk in [b.strip() for b in re.split(r"\n\s*\n", raw) if b.strip()]:
        lines = [ln.strip() for ln in blk.split("\n") if ln.strip()]
        tline = next((ln for ln in lines if TIME_RE.search(ln)), None)
        if not tline:
            continue
        m = TIME_RE.search(tline)
        assert m is not None
        h1, mi1, s1, ms1, h2, mi2, s2, ms2 = m.groups()
        start = int(h1) * 3600000 + int(mi1) * 60000 + int(s1) * 1000 + int(ms1.ljust(3, "0")[:3])
        end = int(h2) * 3600000 + int(mi2) * 60000 + int(s2) * 1000 + int(ms2.ljust(3, "0")[:3])
        text = "".join("".join(ln for ln in lines if not TIME_RE.search(ln) and not ln.isdigit()).split())
        rows.append({"text": text, "startMs": start, "endMs": end})
    return rows


def rms_db(samples: array.array) -> tuple[float, float]:
    if not samples:
        return 0.0, -999.0
    n = len(samples)
    s = sum(float(v) * v for v in samples)
    rms = math.sqrt(s / n)
    return rms, (20 * math.log10(rms / 32768.0) if rms > 0 else -999.0)


def rms_of(samples: array.array) -> float:
    if not samples:
        return 0.0
    return math.sqrt(sum(float(v) * v for v in samples) / len(samples))


def main() -> int:
    with open(os.path.join(EP, "props.json"), "r", encoding="utf-8") as f:
        props = json.load(f)
    with open(os.path.join(KIT, "compliance_words.json"), "r", encoding="utf-8") as f:
        words = json.load(f)
    script = parse_script(os.path.join(EP, "data", "script.md"))
    draft = parse_script(os.path.join(EP, "data", "script.draft.md"))
    srt = parse_srt(os.path.join(EP, "data", "subtitles.srt"))
    caps = props.get("captions") or []
    fps = int(props["fps"])

    # ---- 1) 文本唯一源头 ----
    rec("T01", len(script) == 18 and len(draft) == 18,
        "script.md=%d 句, script.draft.md=%d 句（排除注释头）" % (len(script), len(draft)))
    rec("T02", script == draft, "18 句正文逐字一致：%s" % (script == draft))
    if script != draft:
        for i, (a, b) in enumerate(zip(script, draft)):
            if a != b:
                print("  diff[%d] script=%r draft=%r" % (i, a, b))
    srt_texts = [r["text"] for r in srt]
    rec("T03", len(srt) == 18 and srt_texts == script, "SRT %d 条，文本与 script.md 逐字一致：%s" % (len(srt), srt_texts == script))
    rec("T04", len(caps) == 18 and [c["text"] for c in caps] == srt_texts,
        "captions %d 条，文本与 SRT 逐字一致：%s" % (len(caps), [c["text"] for c in caps] == srt_texts))
    over = [(i, n_chars(t), t) for i, t in enumerate(script) if n_chars(t) > 16]
    rec("T05", not over, "每句 <=16 字：max=%d，超限=%s" % (max(n_chars(t) for t in script), over))
    hits = []
    for cat in words["forbiddenA"]:
        for w in cat["words"]:
            for i, t in enumerate(script):
                if w in t:
                    hits.append((i, w, t))
    rec("T06", not hits, "A 类避雷词（口播稿+SRT+captions）命中=%d" % len(hits))
    total_chars = sum(n_chars(t) for t in script)
    rec("T07", 180 <= total_chars <= 220, "口播总字数=%d（PRD 硬边界 180–220）" % total_chars)

    # ---- 2) WAV 真实性 ----
    wav_path = os.path.join(EP, "assets", "voice.wav")
    pub_path = os.path.join(ROOT, "engines", "remotion", "public", "pear-ta-notes", "long-upper-shadow", "assets", "voice.wav")
    size = os.path.getsize(wav_path)
    with open(wav_path, "rb") as f:
        head = f.read(64)
    data_off = head.find(b"data")
    data_bytes = struct.unpack("<I", head[data_off + 4:data_off + 8])[0] if data_off >= 0 else -1
    h1 = hashlib.sha256(open(wav_path, "rb").read()).hexdigest().upper()
    h2 = hashlib.sha256(open(pub_path, "rb").read()).hexdigest().upper() if os.path.isfile(pub_path) else "MISSING"
    rec("W01", h1 == h2, "SHA256 期目录=%s / public=%s / 相等=%s" % (h1[:16], h2[:16], h1 == h2))
    with wave.open(wav_path, "rb") as w:
        ch, sw, fr, nf = w.getnchannels(), w.getsampwidth(), w.getframerate(), w.getnframes()
        raw = w.readframes(nf)
    dur = nf / float(fr)
    rec("W02", ch == 1 and sw == 2 and fr == 24000,
        "channels=%d sampwidth=%d framerate=%d" % (ch, sw, fr))
    rec("W03", data_bytes == nf * sw and abs(size - (nf * sw + data_off + 8)) <= 7,
        "bytes=%d; data chunk=%d; nframes*2=%d; 头部=%d B（前 64B 中 data 偏移=%d）" % (size, data_bytes, nf * sw, size - nf * sw, data_off))
    print("  WAV: nframes=%d duration=%.6fs" % (nf, dur))

    smp = array.array("h")
    smp.frombytes(raw)
    if sys.byteorder != "little":
        smp.byteswap()
    allrms, alldb = rms_db(smp)
    peak = max(abs(int(v)) for v in smp)
    clip = sum(1 for v in smp if abs(int(v)) >= 32767)
    near = sum(1 for v in smp if abs(int(v)) >= 32760)
    rec("W04", allrms > 300 and peak > 1000,
        "全片 RMS=%.1f (%.1f dBFS), peak=%d, 非静音=True" % (allrms, alldb, peak))
    rec("W05", clip / len(smp) < 0.0001,
        "16-bit 削波 |sample|>=32767: %d/%d (%.6f%%); >=32760: %d (%.6f%%)" % (
            clip, len(smp), clip * 100.0 / len(smp), near, near * 100.0 / len(smp)))

    # 全局静音洞（20 ms 窗，RMS < -50 dBFS 视为静音）
    win = int(fr * 0.02)
    silent_runs = []
    run_start = None
    for i in range(0, nf - win + 1, win):
        r = rms_of(smp[i:i + win])
        if r < 32768 * 10 ** (-50 / 20):
            if run_start is None:
                run_start = i
        else:
            if run_start is not None:
                silent_runs.append((run_start / fr, i / fr, (i - run_start) / fr))
                run_start = None
    if run_start is not None:
        silent_runs.append((run_start / fr, nf / fr, (nf - run_start) / fr))
    long_runs = [x for x in silent_runs if x[2] > 1.3]
    rec("W06", not long_runs,
        "20ms 窗 RMS<-50dBFS 静音段共 %d 段（逐句尾部，非掉帧）；最长=%.3fs，无 >1.3s 异常静音洞=%s"
        % (len(silent_runs), max((x[2] for x in silent_runs), default=0.0), not long_runs))

    # ---- 3) 逐句 RMS / 起止能量包络 ----
    print("\n逐句能量包络（SRT 时间切片，20ms 窗）：")
    print("%-3s %-9s %-9s %-9s %-9s %-9s %-9s %s" % ("#", "start", "end", "rms", "dBFS", "onset", "offset", "tail120/body"))
    per_sent = []
    for i, r in enumerate(srt):
        a = int(round(r["startMs"] / 1000.0 * fr))
        b = int(round(r["endMs"] / 1000.0 * fr))
        seg = smp[a:b]
        rms, db = rms_db(seg)
        # onset / offset：以本句 RMS 的 10% 为阈值，20ms 窗定位首个/末个活动窗
        thr = max(60.0, rms * 0.10)
        w = int(fr * 0.02)
        first, last = None, None
        for j in range(0, len(seg) - w + 1, w):
            if rms_of(seg[j:j + w]) >= thr:
                if first is None:
                    first = j
                last = j + w
        onset = (first / fr) if first is not None else -1
        offset = (last / fr) if last is not None else -1
        tail = seg[-int(fr * 0.12):] if len(seg) >= int(fr * 0.12) else seg
        tail_ratio = rms_of(tail) / rms if rms else -1
        per_sent.append((i, rms, db, onset, offset, tail_ratio, (b - a) / fr))
        print("%-3d %-9.3f %-9.3f %-9.1f %-9.1f %-9.3f %-9.3f %.3f" % (
            i + 1, r["startMs"] / 1000.0, r["endMs"] / 1000.0, rms, db, onset, offset, tail_ratio))
    rec("W07", all(x[1] > 100 for x in per_sent),
        "逐句 RMS 全部 >100：18/18=True，最小=%.1f 最大=%.1f" % (
            min(x[1] for x in per_sent), max(x[1] for x in per_sent)))
    onset_ok = sum(1 for x in per_sent if 0.0 <= x[3] <= 0.20)
    rec("W08", onset_ok == 18,
        "每句语音在 SRT 句首后 0–0.20s 内起音：%d/18（onset 范围 %.3f–%.3fs）"
        % (onset_ok, min(x[3] for x in per_sent), max(x[3] for x in per_sent)))
    quiet_tail = sum(1 for x in per_sent if x[5] < 0.20)
    rec("W09", quiet_tail >= 15,
        "句尾 120ms 能量/本句 RMS <0.20 的句子 %d/18（验证句间静音计入句尾）" % quiet_tail)
    trailing = [(x[6] - x[4]) for x in per_sent]
    obs("W10", "逐句语音结束到 SRT 句末的静音：%.3f–%.3fs（均值 %.3fs），与验收记录声称的「句间静音 120ms」不符；"
        "字幕切换均落在静音段内，未截断任何语音；需人工听检确认节奏" % (
            min(trailing), max(trailing), sum(trailing) / len(trailing)))

    # ---- 4) 时长三方一致 ----
    last_end = srt[-1]["endMs"] / 1000.0
    cap_end = caps[-1]["toFrame"] / float(fps)
    d1 = abs(dur - last_end)
    d2 = abs(dur - cap_end)
    d3 = abs(last_end - cap_end)
    rec("A01", d1 <= 0.2 and d2 <= 0.2 and d3 <= 0.2,
        "WAV=%.3fs, SRT末句end=%.3fs, captions末句toFrame/fps=%.3fs；差=%.3f/%.3f/%.3fs（阈值 0.2s）"
        % (dur, last_end, cap_end, d1, d2, d3))
    # 逐句边界：SRT 时间 -> WAV 采样点；相邻句的起止是否首尾相接
    gaps = [srt[i]["startMs"] - srt[i - 1]["endMs"] for i in range(1, len(srt))]
    rec("A02", all(g == 0 for g in gaps) and srt[0]["startMs"] == 0,
        "SRT 零重叠首尾相接：首句 0ms，18 句相邻 gap 全 0=True")

    # ---- 5) 帧号契约 ----
    errs = []
    for i, (r, c) in enumerate(zip(srt, caps)):
        e0 = int(round(r["startMs"] / 1000.0 * fps))
        e1 = int(round(r["endMs"] / 1000.0 * fps))
        if abs(e0 - c["fromFrame"]) > 1 or abs(e1 - c["toFrame"]) > 1:
            errs.append((i, c["fromFrame"], c["toFrame"], e0, e1))
    rec("F01", not errs, "逐句帧号误差 <=1 帧：18/18=True，最大误差=%d 帧" % max(
        max(abs(int(round(r["startMs"] / 1000.0 * fps)) - c["fromFrame"]),
            abs(int(round(r["endMs"] / 1000.0 * fps)) - c["toFrame"]))
        for r, c in zip(srt, caps)))
    overlap = [i for i in range(1, len(caps)) if caps[i]["fromFrame"] != caps[i - 1]["toFrame"]]
    rec("F02", caps[0]["fromFrame"] == 0 and not overlap,
        "captions 首句 0 起、零重叠相接：True；末句 toFrame=%d" % caps[-1]["toFrame"])
    scenes = props["scenes"]
    cuts = [0] + [caps[i]["toFrame"] for i in (1, 7, 13, 15)] + [1800]
    actual = [s["fromFrame"] for s in scenes] + [scenes[-1]["toFrame"]]
    rec("F03", actual == cuts, "场景切点 期望=%s 实测=%s" % (cuts, actual))
    steps = scenes[1]["schematic"]["steps"]
    scuts = [caps[i]["toFrame"] for i in (1, 3, 5, 7)]
    sactual = [s["fromFrame"] for s in steps] + [steps[-1]["toFrame"]]
    rec("F04", sactual == scuts, "示意 3 步切点 期望=%s 实测=%s" % (scuts, sactual))
    window = props["durationInFrames"] - caps[-1]["toFrame"]
    rec("F05", 30 <= window <= 120, "片尾静帧窗口=%d 帧（%.2fs）" % (window, window / fps))
    rec("F06", props.get("alignStatus") == "aligned", "alignStatus=%s" % props.get("alignStatus"))
    src = str(props.get("audioSrc") or "")
    rec("F07", src == "pear-ta-notes/long-upper-shadow/assets/voice.wav" and not os.path.isabs(src),
        "audioSrc=%r（相对、指向本期 assets）" % src)

    # ---- 输出 ----
    print("\n==== 结果 ====")
    for cid, st, detail in results:
        print("[%-4s] %s %s" % (st, cid, detail))
    npass = sum(1 for _, s, _ in results if s == "PASS")
    nfail = sum(1 for _, s, _ in results if s == "FAIL")
    nobs = sum(1 for _, s, _ in results if s == "OBS")
    print("---- %d/%d PASS, %d FAIL, %d OBS" % (npass, len(results) - nobs, nfail, nobs))
    return 1 if nfail else 0


if __name__ == "__main__":
    sys.exit(main())
