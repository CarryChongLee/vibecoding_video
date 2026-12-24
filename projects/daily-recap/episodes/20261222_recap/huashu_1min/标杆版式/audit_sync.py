# -*- coding: utf-8 -*-
"""逐句自核：SRT 每句帧号 vs 分镜帧号，验证切点全落在句边界且语义匹配。"""
import json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FPS = 30
srt = (ROOT / "subs.srt").read_text(encoding="utf-8-sig")
sb = json.loads((HERE / "storyboard.json").read_text(encoding="utf-8"))

def parse(s):
    h, m, r = s.split(':'); sec, ms = r.split(',')
    return int(h)*3600 + int(m)*60 + int(sec) + int(ms)/1000

cues = []
for b in re.split(r'\n\s*\n', srt.strip()):
    rows = [r.strip() for r in b.splitlines() if r.strip()]
    if len(rows) < 3: continue
    m = re.search(r'(\d+:\d+:\d+,\d+)\s*-->\s*(\d+:\d+:\d+,\d+)', rows[1])
    if not m: continue
    a, z = parse(m.group(1)), parse(m.group(2))
    cues.append({"a": a, "z": z, "ff": round(a*FPS), "tf": round(z*FPS), "text": ''.join(rows[2:])})
end_frame = max(s["toFrame"] for s in sb["shots"])
cues = [c for c in cues if c["ff"] < end_frame]

# 1) 切点必须等于某句 fromFrame（或0/末句toFrame）
cut_frames = {s["fromFrame"] for s in sb["shots"]} | {s["toFrame"] for s in sb["shots"]}
sent_starts = {c["ff"] for c in cues}
bad_cuts = sorted(cut_frames - sent_starts - {0, cues[-1]["tf"]})
print(f"切点数 {len(cut_frames)}，非句边界切点: {bad_cuts if bad_cuts else '无 (全部对齐SRT句帧号)'}")

# 2) 逐句验证它落在声明的 sentences 范围内
errs = 0
for idx, c in enumerate(cues, 1):
    sh = next((s for s in sb["shots"] if c["ff"] >= s["fromFrame"] and c["ff"] < s["toFrame"]), None)
    ok = sh and sh["sentences"][0] <= idx <= sh["sentences"][1]
    if not ok: errs += 1
    flag = 'OK' if ok else 'MISMATCH'
    print(f"  {flag:8s} 句{idx:2d} [{c['ff']:4d}-{c['tf']:4d}] {c['text']:<26} -> [{sh['scene']}] {sh['title'] if sh else 'NONE'}")
print(f"\n逐句校验: {len(cues)-errs}/{len(cues)} 通过，错位 {errs} 句")
