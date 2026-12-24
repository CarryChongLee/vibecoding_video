# -*- coding: utf-8 -*-
"""SRT / 草稿口播稿 -> props.json 的 captions[]（含 fromFrame/toFrame）。

用法（在仓库任意目录执行）：
  # 配音对齐后的正式路径（必须先有 SRT；未接 SRT 前不得写「已对齐」）
  python projects/pear-ta-notes/kit/make_captions.py projects/pear-ta-notes/episodes/long-upper-shadow --srt <xxx.srt>
  # 尚未配音时的占位路径（按口播稿字数估算，alignStatus=placeholder）
  python projects/pear-ta-notes/kit/make_captions.py projects/pear-ta-notes/episodes/long-upper-shadow \
      --draft projects/pear-ta-notes/episodes/long-upper-shadow/data/script.draft.md

规则：
- --srt：帧号 = round(毫秒/1000*fps)；强制零重叠（后句 fromFrame = 前句 toFrame），首句 fromFrame=0；
- --draft：按句字数比例把 [0, durationInFrames - tailFrames] 分给各句（草稿估算，非正式切点）；
  片尾留 tailFrames 帧静帧（默认 60 = 2s），静帧起点 = 全部字幕的最大 toFrame；
- 每句 <= 16 字（RHYTHM.subtitle_max_chars），超了直接报错；
- 结果写回 <期目录>/props.json 的 captions[] 与 alignStatus。
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
MAX_CHARS = 16
TAIL_FRAMES_DEFAULT = 60

TIME_RE = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})")


def resolve_episode(arg: str) -> str:
    cand = os.path.abspath(arg)
    if os.path.isdir(cand):
        return cand
    cand2 = os.path.join(ROOT, arg)
    if os.path.isdir(cand2):
        return cand2
    raise SystemExit("找不到期目录：%s" % arg)


def resolve_file(arg: str) -> str:
    cand = os.path.abspath(arg)
    if os.path.isfile(cand):
        return cand
    cand2 = os.path.join(ROOT, arg)
    if os.path.isfile(cand2):
        return cand2
    raise SystemExit("找不到文件：%s" % arg)


def n_chars(text: str) -> int:
    """字幕屏宽口径：所有非空白字符（含标点）各算 1 字。"""
    return len("".join(text.split()))


def parse_srt(path: str) -> list[dict]:
    with open(path, "r", encoding="utf-8-sig") as f:
        raw = f.read().replace("\r\n", "\n").replace("\r", "\n")
    blocks = [b.strip() for b in re.split(r"\n\s*\n", raw) if b.strip()]
    out: list[dict] = []
    for blk in blocks:
        lines = [ln.strip() for ln in blk.split("\n") if ln.strip()]
        if not lines:
            continue
        tline = ""
        for ln in lines:
            if TIME_RE.search(ln):
                tline = ln
                break
        if not tline:
            continue
        m = TIME_RE.search(tline)
        assert m is not None
        h1, m1, s1, ms1, h2, m2, s2, ms2 = m.groups()
        start_ms = int(h1) * 3600000 + int(m1) * 60000 + int(s1) * 1000 + int(ms1.ljust(3, "0")[:3])
        end_ms = int(h2) * 3600000 + int(m2) * 60000 + int(s2) * 1000 + int(ms2.ljust(3, "0")[:3])
        text = " ".join(ln for ln in lines if not TIME_RE.search(ln) and not ln.isdigit())
        text = "".join(text.split())
        if not text:
            continue
        out.append({"text": text, "startMs": start_ms, "endMs": end_ms})
    if not out:
        raise SystemExit("SRT 解析后没有可用句：%s" % path)
    return out


def parse_draft(path: str) -> list[str]:
    """草稿口播稿：一行一句；'#' 分段标记 / '>' 引用说明 / '|' 表格行都跳过，不进字幕。"""
    with open(path, "r", encoding="utf-8-sig") as f:
        lines = [ln.strip() for ln in f.read().replace("\r\n", "\n").split("\n")]
    texts: list[str] = []
    for ln in lines:
        if not ln or ln[0] in "#>|`":
            continue
        t = ln.lstrip("-·• ").strip()
        t = "".join(t.split())
        if t:
            texts.append(t)
    if not texts:
        raise SystemExit("草稿稿解析后没有句子：%s" % path)
    return texts


def captions_from_srt(rows: list[dict], fps: int) -> list[dict]:
    caps: list[dict] = []
    prev_to = 0
    for i, r in enumerate(rows):
        f0 = 0 if i == 0 else prev_to
        f1 = int(round(r["endMs"] / 1000.0 * fps))
        if f1 <= f0:
            f1 = f0 + 8
        caps.append(
            {
                "text": r["text"],
                "startMs": int(round(f0 / fps * 1000)),
                "endMs": int(round(f1 / fps * 1000)),
                "fromFrame": f0,
                "toFrame": f1,
            }
        )
        prev_to = f1
    return caps


def captions_from_draft(texts: list[str], fps: int, span_frames: int, min_frames: int = 20) -> list[dict]:
    chars = [max(1, n_chars(t)) for t in texts]
    total = float(sum(chars))
    bounds = [0]
    acc = 0
    for c in chars:
        acc += c
        bounds.append(int(round(acc / total * span_frames)))
    for i in range(1, len(bounds)):
        lo = bounds[i - 1] + min_frames
        if bounds[i] < lo:
            bounds[i] = lo
    bounds[-1] = span_frames
    caps: list[dict] = []
    for i, t in enumerate(texts):
        f0 = bounds[i]
        f1 = bounds[i + 1]
        caps.append(
            {
                "text": t,
                "startMs": int(round(f0 / fps * 1000)),
                "endMs": int(round(f1 / fps * 1000)),
                "fromFrame": f0,
                "toFrame": f1,
            }
        )
    return caps


def main() -> int:
    ap = argparse.ArgumentParser(description="生成 captions[] 并写回 props.json")
    ap.add_argument("episode", help="期目录")
    ap.add_argument("--srt", default="", help="配音对齐后的 SRT（正式路径，alignStatus=aligned）")
    ap.add_argument("--draft", default="", help="草稿口播稿（一行一句；占位路径，alignStatus=placeholder）")
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--tail-frames", type=int, default=TAIL_FRAMES_DEFAULT,
                    help="草稿模式下片尾留给静帧的帧数（默认 60 = 2s）")
    ap.add_argument("--no-write", action="store_true", help="只打印不写回 props.json")
    a = ap.parse_args()

    if bool(a.srt) == bool(a.draft):
        raise SystemExit("必须且只能给 --srt 或 --draft 之一")

    ep = resolve_episode(a.episode)
    props_path = os.path.join(ep, "props.json")
    if not os.path.isfile(props_path):
        raise SystemExit("找不到 props.json：%s（先建期）" % props_path)
    with open(props_path, "r", encoding="utf-8") as f:
        props = json.load(f)
    duration = int(props.get("durationInFrames", 1800))
    fps = int(a.fps or props.get("fps", 30))

    if a.srt:
        rows = parse_srt(resolve_file(a.srt))
        caps = captions_from_srt(rows, fps)
        align_status = "aligned"
        mode = "srt:%s" % os.path.basename(a.srt)
    else:
        texts = parse_draft(resolve_file(a.draft))
        span = duration - max(0, a.tail_frames)
        caps = captions_from_draft(texts, fps, span)
        align_status = "placeholder"
        mode = "draft:%s" % os.path.basename(a.draft)

    # 每句 <= 16 字
    bad = [(i, c["text"], n_chars(c["text"])) for i, c in enumerate(caps) if n_chars(c["text"]) > MAX_CHARS]
    if bad:
        for i, t, n in bad:
            print("[fail] 第 %d 句 %d 字 > %d：「%s」" % (i + 1, n, MAX_CHARS, t), file=sys.stderr)
        raise SystemExit(1)

    # 零重叠 + 连续 + 首句 0 起
    for i, c in enumerate(caps):
        if i > 0 and c["fromFrame"] != caps[i - 1]["toFrame"]:
            raise SystemExit("句间时间不连续：第 %d 句 fromFrame=%d != 上句 toFrame=%d" % (
                i + 1, c["fromFrame"], caps[i - 1]["toFrame"]))
    if caps[0]["fromFrame"] != 0:
        raise SystemExit("首句 fromFrame 必须为 0，实际 %d" % caps[0]["fromFrame"])
    if caps[-1]["toFrame"] > duration:
        raise SystemExit("末句 toFrame=%d 超过 durationInFrames=%d" % (caps[-1]["toFrame"], duration))

    print("模式：%s（alignStatus=%s），共 %d 句，末句 toFrame=%d / %d" % (
        mode, align_status, len(caps), caps[-1]["toFrame"], duration))
    print("%-4s %-7s %-7s %-4s %s" % ("#", "from", "to", "字", "文本"))
    for i, c in enumerate(caps):
        print("%-4d %-7d %-7d %-4d %s" % (i + 1, c["fromFrame"], c["toFrame"], n_chars(c["text"]), c["text"]))

    if a.no_write:
        return 0

    props["captions"] = caps
    props["alignStatus"] = align_status
    with open(props_path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(props, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("[ok] 已写回 %s（captions x %d，alignStatus=%s）" % (props_path, len(caps), align_status))
    return 0


if __name__ == "__main__":
    sys.exit(main())
