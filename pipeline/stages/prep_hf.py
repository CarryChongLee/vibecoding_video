# -*- coding: utf-8 -*-
"""【prep_hf.py】为 HyperFrames 成片准备素材：SRT→subs.json、复制 wav、裁 breadth 截图。

用法：
  python pipeline/stages/prep_hf.py --date 20261218 --srt <srt> --wav <wav> \
      --breadth <截图png> [--crop-h 670]

产物（projects/daily-recap/episodes/<date>_recap/hf/assets/）：
  subs.json         SRT cue → [{start,end,text}]，start/end 秒保留两位
  voice.wav         复制自 --wav
  breadth_crop.png  从 --breadth 裁顶部 --crop-h 像素（默认 670，去掉下方个股名）
同时保证 hf/ 目录有模板骨架（engines/hyperframes）。旧线专用。
"""
import argparse
import json
import os
import re
import shutil
import sys
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import paths, hf

SRT_RE = re.compile(
    r"(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2})[,.](\d{3})\s*\n(.+?)(?:\n\s*\n|\Z)",
    re.S)


def parse_srt(path):
    raw = open(path, encoding="utf-8-sig").read().replace("\r\n", "\n")

    def sec(h, m, s, ms):
        return int(h) * 3600 + int(m) * 60 + int(s) + int(ms) / 1000

    out = []
    for m in SRT_RE.finditer(raw.strip() + "\n\n"):
        start = round(sec(m.group(1), m.group(2), m.group(3), m.group(4)), 2)
        end = round(sec(m.group(5), m.group(6), m.group(7), m.group(8)), 2)
        text = " ".join(x.strip() for x in m.group(9).splitlines() if x.strip())
        out.append({"start": start, "end": end, "text": text})
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="YYYYMMDD（必须显式）")
    ap.add_argument("--srt", required=True)
    ap.add_argument("--wav", required=True)
    ap.add_argument("--breadth", required=True, help="breadth 手机截图 png 路径")
    ap.add_argument("--crop-h", type=int, default=670, help="breadth 裁剪高度（像素，默认 670）")
    a = ap.parse_args()
    if len(a.date) != 8 or not a.date.isdigit():
        print("--date 必须是 YYYYMMDD")
        return 2

    srcs = {"--srt": a.srt, "--wav": a.wav, "--breadth": a.breadth}
    missing = [k for k, v in srcs.items() if not os.path.isfile(v)]
    if missing:
        print("缺源文件：%s" % ", ".join("%s=%s" % (k, srcs[k]) for k in missing))
        return 2

    ep = Path(paths.episode_dir(a.date, "recap"))
    hf_dir = ep / "hf"
    hf.ensure_project(hf_dir)
    assets = hf_dir / "assets"
    assets.mkdir(parents=True, exist_ok=True)

    # 1) SRT → subs.json
    subs = parse_srt(a.srt)
    if not subs:
        print("SRT 解析为 0 条：%s" % a.srt)
        return 2
    bad = [i for i, s in enumerate(subs) if not s["text"] or s["end"] <= s["start"]]
    if bad:
        print("subs 校验失败：第 %s 条文本为空或 end<=start" % ",".join(str(i + 1) for i in bad[:10]))
        return 2
    sub_path = assets / "subs.json"
    json.dump(subs, open(sub_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("SRT→subs.json：%d 条（首条 %.2f-%.2f，末条 %.2f-%.2f）→ %s" % (
        len(subs), subs[0]["start"], subs[0]["end"], subs[-1]["start"], subs[-1]["end"], sub_path))

    # 2) wav 复制
    wav_dst = assets / "voice.wav"
    if os.path.abspath(a.wav) != os.path.abspath(wav_dst):
        shutil.copy2(a.wav, wav_dst)
    print("voice.wav：%d bytes → %s" % (os.path.getsize(wav_dst), wav_dst))

    # 3) breadth 截图裁剪（默认顶部 670px）
    from PIL import Image
    im = Image.open(a.breadth)
    w, h = im.size
    ch = min(int(a.crop_h), h)
    crop = im.crop((0, 0, w, ch))
    crop_path = assets / "breadth_crop.png"
    crop.save(crop_path)
    print("breadth_crop.png：%dx%d（源 %dx%d，crop-h=%d）→ %s" % (
        w, ch, w, h, a.crop_h, crop_path))

    print(json.dumps({"date": a.date, "hf": str(hf_dir), "subs": len(subs),
                      "wav_bytes": os.path.getsize(wav_dst), "crop": [w, ch]}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())
