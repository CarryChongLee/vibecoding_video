# 【build_video.py】把 SRT 字幕 + 音频 + B-roll 装配成 HyperFrames index.html。
"""用法：python pipeline/build_video.py <工程目录> <字幕json> <音频> <broll图>
规则：字幕逐句跟SRT时间；B-roll只在句1和句27出现；深色底/红涨绿跌/克制动画。
"""
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths

PROJ = sys.argv[1] if len(sys.argv) > 1 else str(paths.ENGINES / "hyperframes_sample")
SUBS_JSON = sys.argv[2] if len(sys.argv) > 2 else os.path.join(PROJ, "assets/subs.json")
WAV = sys.argv[3] if len(sys.argv) > 3 else "assets/voice.wav"
BROLL = sys.argv[4] if len(sys.argv) > 4 else "assets/breadth_crop.png"

subs = json.load(open(SUBS_JSON, encoding="utf-8"))
DUR = subs[-1]["end"] + 0.4

html_clips = []
anim = []
for i, s in enumerate(subs):
    st, en = s["start"], s["end"]
    dur = round(en - st, 2)
    txt = s["text"].replace('"', "&quot;")
    # 字幕：底部安全区，一条一句
    html_clips.append(
        '      <div id="sub%02d" class="clip sub" data-start="%.2f" data-duration="%.2f" data-track-index="3">%s</div>'
        % (i + 1, st, dur, txt))
    # 淡入 0.18s，不用 display/visibility
    anim.append('      tl.fromTo("#sub%02d",{opacity:0,y:18},{opacity:1,y:0,duration:0.18,ease:"power2.out"},%.2f);'
                % (i + 1, st))

# B-roll：句1(0-4.7) 和 句27(59.7-63.94) 出现，用 breadth_crop
broll_segments = [(subs[0]["start"], subs[0]["end"] + 0.5),
                  (subs[-1]["start"] - 0.2, subs[-1]["end"] + 0.4)]
broll_clips = []
for j, (a, b) in enumerate(broll_segments):
    broll_clips.append(
        '      <div id="broll%d" class="clip broll" data-start="%.2f" data-duration="%.2f" data-track-index="1">'
        '<img src="%s" alt="指数与涨跌家数" /></div>' % (j + 1, a, round(b - a, 2), BROLL))

HTML = """<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>
  :root {
    --ground:#0d1117; --ink:#f5f6f8; --sub:#e9edf2; --up:#e8483f; --down:#22a06b;
    --font:"Microsoft YaHei","PingFang SC",sans-serif;
  }
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:var(--ground)}
  #root{width:100%;height:100%;position:relative;font-family:var(--font);color:var(--ink)}
  .clip{position:absolute}
  .broll{top:340px;left:0;width:1080px;height:618px;overflow:hidden;border:2px solid #2b3440;border-radius:8px}
  .broll img{width:1080px;height:618px;object-fit:cover;display:block}
  .bar{top:0;left:0;width:1080px;height:10px;background:var(--up);opacity:.85}
  .brand{top:150px;left:64px;font-size:30px;color:#7b8794;letter-spacing:.12em}
  .rule{position:absolute;top:1040px;left:470px;width:140px;height:3px;background:var(--up);opacity:.7}
  .sub{top:1150px;left:70px;width:940px;text-align:center;font-size:52px;font-weight:600;
       line-height:1.45;color:var(--sub);text-shadow:0 4px 24px rgba(0,0,0,.6)}
  .foot{bottom:180px;left:0;width:1080px;text-align:center;font-size:30px;color:#5c6672}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="__DUR__" data-width="1080" data-height="1920">
  <div id="bar" class="bar" data-start="0" data-duration="__DUR__" style="position:absolute"></div>
  <div id="brand" class="clip brand" data-start="0" data-duration="__DUR__" style="position:absolute">个人炒股日记 · 12/17 收盘</div>
__BROLL__
  <div id="rule" class="clip rule" data-start="0" data-duration="__DUR__" style="position:absolute"></div>
__SUBS__
  <div id="foot" class="clip foot" data-start="0" data-duration="__DUR__" style="position:absolute">不构成投资建议</div>
  <audio id="voice" src="__WAV__" data-has-audio="true" data-start="0" data-duration="__DUR__" preload="auto"></audio>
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
       .replace("__BROLL__", "\n".join(broll_clips))
       .replace("__SUBS__", "\n".join(html_clips))
       .replace("__ANIM__", "\n".join(anim))
       .replace("__WAV__", WAV))
p = os.path.join(PROJ, "index.html")
open(p, "w", encoding="utf-8").write(out)
print(json.dumps({"index": p, "duration": DUR, "subs": len(subs), "broll": len(broll_segments)}, ensure_ascii=False))
