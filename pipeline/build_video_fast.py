# 【build_video_fast.py】高频切镜版：每句字幕配一张证据图，按语义硬切。
"""学参考视频的剪辑节奏：平均3-4秒一镜，60%镜头<4秒，每镜配一张证据图。
用法：python pipeline/build_video_fast.py <工程目录>
"""
import json
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths

PROJ = sys.argv[1] if len(sys.argv) > 1 else str(paths.ENGINES / "hyperframes_fast")
A = os.path.join(PROJ, "assets")
subs = json.load(open(os.path.join(A, "subs.json"), encoding="utf-8"))

# 素材映射：字幕关键词 → 图。按优先级匹配
MAP = [
    ("flow_rank", ["资金", "流入", "流出", "主力", "量能", "1.35", "1.5万亿", "成交"]),
    ("industry_rank", ["行业", "板块", "消费电子", "通信设备", "科技", "抱团", "指数"]),
    ("concept_rank", ["概念", "题材", "连板", "智能音箱", "热点"]),
    ("breadth", ["涨", "跌", "家", "上证", "3616", "3632", "卡住", "盘"]),
]
DEFAULT = "breadth"

# 给每条字幕选图
picks = []
for s in subs:
    txt = s["text"]
    chosen = DEFAULT
    best = 0
    for img, kws in MAP:
        n = sum(txt.count(k) for k in kws)
        if n > best:
            best, chosen = n, img
    picks.append(chosen)

# 合并连续相同图的镜头（避免同一图硬切到自己，无意义）
segments = []
i = 0
while i < len(subs):
    img = picks[i]
    j = i
    while j + 1 < len(subs) and picks[j + 1] == img:
        j += 1
    a, b = subs[i]["start"], subs[j]["end"]
    segments.append({"img": img, "start": a, "end": b,
                     "lines": list(range(i, j + 1))})
    i = j + 1

# 如果某段太长(>6s)，递归切到每段都<6s；相邻镜头换图制造真实切换
ALL_IMGS = ["breadth", "industry_rank", "concept_rank", "flow_rank"]
def chop(start, end, img, lines):
    if end - start <= 6:
        return [{"start": start, "end": end, "img": img, "lines": lines}]
    mid = round(start + (end - start) / 2, 2)
    others = [x for x in ALL_IMGS if x != img]
    alt = others[0] if others else img
    return chop(start, mid, img, lines) + chop(mid, end, alt, lines)
split = []
for seg in segments:
    split.extend(chop(seg["start"], seg["end"], seg["img"], seg["lines"]))
segments = split

# 生成 HTML
subs_html, anim, shots_html = [], [], []
for i, s in enumerate(subs):
    txt = s["text"].replace('"', "&quot;")
    st, dur = s["start"], round(s["end"] - s["start"], 2)
    subs_html.append('      <div id="sub%02d" class="clip sub" data-start="%.2f" data-duration="%.2f" data-track-index="3">%s</div>' % (i + 1, st, dur, txt))
    anim.append('      tl.fromTo("#sub%02d",{opacity:0,y:16},{opacity:1,y:0,duration:0.15,ease:"power2.out"},%.2f);' % (i + 1, st))

for j, seg in enumerate(segments):
    st = seg["start"]
    du = round(seg["end"] - st, 2)
    shots_html.append('      <div id="shot%02d" class="clip shot" data-start="%.2f" data-duration="%.2f" data-track-index="1"><img src="assets/%s.png" alt="证据图"/></div>' % (j + 1, st, du, seg["img"]))
    # 微推近：每张图从1.0到1.05，缓慢，制造"活"的感觉
    anim.append('      tl.fromTo("#shot%02d img",{scale:1.0},{scale:1.05,duration:%.2f,ease:"none"},%.2f);' % (j + 1, du, st))

DUR = subs[-1]["end"] + 0.4
HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=1080,height=1920"/>
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
  :root{--ground:#0d1117;--ink:#f5f6f8;--sub:#e9edf2;--up:#e8483f;--font:"Microsoft YaHei","PingFang SC",sans-serif}
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:var(--ground)}
  #root{width:100%;height:100%;position:relative;font-family:var(--font);color:var(--ink)}
  .clip{position:absolute}
  .shot{top:180px;left:40px;width:1000px;height:840px;overflow:hidden;border:2px solid #2b3440;border-radius:10px;background:#0a0e14}
  .shot img{width:100%;height:100%;object-fit:cover;display:block}
  .bar{top:0;left:0;width:1080px;height:10px;background:var(--up);opacity:.85}
  .brand{top:70px;left:60px;font-size:28px;color:#7b8794;letter-spacing:.1em}
  .sub{top:1120px;left:60px;width:960px;text-align:center;font-size:52px;font-weight:600;line-height:1.45;color:var(--sub);text-shadow:0 4px 24px rgba(0,0,0,.7)}
  .foot{bottom:120px;left:0;width:1080px;text-align:center;font-size:30px;color:#5c6672}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="__DUR__" data-width="1080" data-height="1920">
  <div id="bar" class="clip bar" data-start="0" data-duration="__DUR__" style="position:absolute"></div>
  <div id="brand" class="clip brand" data-start="0" data-duration="__DUR__" style="position:absolute">个人炒股日记 · 12/17 收盘</div>
__SHOTS__
__SUBS__
  <div id="foot" class="clip foot" data-start="0" data-duration="__DUR__" style="position:absolute">不构成投资建议</div>
  <audio id="voice" src="assets/voice.wav" data-has-audio="true" data-start="0" data-duration="__DUR__" preload="auto"></audio>
</div>
<script>
const tl=gsap.timeline({paused:true});
__ANIM__
window.__timelines["main"]=tl;
tl.seek(0);
</script>
</body>
</html>
"""
out = (HTML.replace("__DUR__", "%.2f" % DUR)
       .replace("__SHOTS__", "\n".join(shots_html))
       .replace("__SUBS__", "\n".join(subs_html))
       .replace("__ANIM__", "\n".join(anim)))
open(os.path.join(PROJ, "index.html"), "w", encoding="utf-8").write(out)

durs = [round(s["end"] - s["start"], 1) for s in segments]
print(json.dumps({"镜头数": len(segments), "平均镜头长": round(sum(durs) / len(durs), 1),
                  "镜头时长": durs, "素材": [s["img"] for s in segments]}, ensure_ascii=False))
