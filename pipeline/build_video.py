# 【build_video.py】把 SRT 字幕 + 音频 + B-roll 装配成 HyperFrames index.html（每期工程在 projects/daily-recap/episodes/<期>/hf）。
"""用法：
  python pipeline/build_video.py --date 20261218 [--project projects/daily-recap/episodes/20261218_recap/hf]
  python pipeline/build_video.py --date 20261218 --force      # 绕过防旧稿/时长拦截（醒目警告）

规则：字幕逐句跟 SRT 时间；B-roll 只在句1和句末；深色底/红涨绿跌/克制动画。
- --date 必须显式传入，不默认取今天；--project 缺省 = projects/daily-recap/episodes/<date>_recap/hf
- 目标目录不存在则从 engines/hyperframes 初始化；目标位于 engines/ 之下则拒绝运行（旧线专用）
- 缺 assets/subs.json、assets/voice.wav、assets/breadth_crop.png 时报错并指出缺哪个
- 防旧稿：本期 hf/assets/subs.json、voice.wav 与上一期 recap 任一哈希相同即中止（--force 可绕）
- 时长校验：voice.wav 时长 vs subs 最后一条结束时间，容差 --tol（默认 1 秒）
- 品牌文字读 config/brand.py，日期由 --date 推导
"""
import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths, guards, hf, vi
from config.brand import BRAND


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--date", required=True, help="YYYYMMDD（必须显式）")
    ap.add_argument("--project", default=None, help="工程目录（默认 projects/daily-recap/episodes/<date>_recap/hf）")
    ap.add_argument("--tol", type=float, default=1.0, help="wav 时长与 subs 末条的容差秒（默认 1.0）")
    ap.add_argument("--force", action="store_true", help="绕过防旧稿与时长拦截")
    args = ap.parse_args()
    if len(args.date) != 8 or not args.date.isdigit():
        print("--date 必须是 YYYYMMDD")
        return 2

    project = Path(args.project).resolve() if args.project else Path(paths.episode_dir(args.date, "recap")) / "hf"
    eng = Path(paths.ENGINES).resolve()
    try:
        project.relative_to(eng)
        print("拒绝运行：工程目录位于 engines/ 之下（engines/ 只保留 template）: %s" % project)
        return 2
    except ValueError:
        pass

    hf.ensure_project(project)

    missing = [n for n in ("assets/subs.json", "assets/voice.wav", "assets/breadth_crop.png")
               if not (project / n).is_file()]
    if missing:
        print("缺素材（%s）：%s" % (project, ", ".join(missing)))
        return 2

    # 防旧稿：与上一期 recap 同名 hf/assets 文件比哈希，任一相同即中止
    forced = False
    ep = project.parent
    if guards.episode_meta(ep)[0]:
        prel = project.relative_to(ep).as_posix()
        same = guards.compare_with_prev(ep, ["%s/assets/subs.json" % prel, "%s/assets/voice.wav" % prel])
        hits = [k for k, v in same.items() if v is True]
        if hits:
            pdate, _ = guards.prev_recap(args.date)
            msg = "防旧稿拦截：%s 与上一期 %s 完全相同（%s）" % (args.date, pdate, ", ".join(hits))
            if not args.force:
                print(msg + "；确认本期已换稿/换音再加 --force")
                return 2
            forced = True
            print("⚠⚠ --force 已忽略拦截：" + msg)

    subs_path = project / "assets" / "subs.json"
    wav_path = project / "assets" / "voice.wav"
    subs = json.load(open(subs_path, encoding="utf-8"))
    if not subs:
        print("subs.json 为空")
        return 2

    # 时长校验：wav vs subs 末条结束
    wav_dur = guards.wav_duration(wav_path)
    last_end = float(subs[-1]["end"])
    if abs(wav_dur - last_end) > args.tol:
        msg = "时长不符：voice.wav %.2fs vs subs 末条结束 %.2fs（差 %.2fs > 容差 %.2fs）" % (
            wav_dur, last_end, abs(wav_dur - last_end), args.tol)
        if not args.force:
            print(msg)
            return 2
        forced = True
        print("⚠⚠ --force 已忽略拦截：" + msg)

    WAV = "assets/voice.wav"
    BROLL = "assets/breadth_crop.png"
    DUR = last_end + 0.4
    mm = str(int(args.date[4:6]))
    dd = str(int(args.date[6:8]))
    brand_line = "%s · %s/%s 收盘" % (BRAND, mm, dd)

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
  :root { __VARS__ }
  :root{ --sub:var(--ink); }
  *{margin:0;padding:0;box-sizing:border-box}
  html,body{margin:0;width:1080px;height:1920px;overflow:hidden;background:var(--ground)}
  #root{width:100%;height:100%;position:relative;font-family:var(--font);color:var(--ink)}
  .clip{position:absolute}
  .broll{top:340px;left:0;width:1080px;height:618px;overflow:hidden;border:2px solid var(--line);border-radius:8px}
  .broll img{width:1080px;height:618px;object-fit:cover;display:block}
  .bar{top:0;left:0;width:1080px;height:10px;background:var(--accent);opacity:.95}
  .brand{top:150px;left:64px;font-size:30px;font-weight:700;color:var(--muted);letter-spacing:.12em}
  .rule{position:absolute;top:1040px;left:470px;width:140px;height:3px;background:var(--accent);opacity:.95}
  .sub{top:1150px;left:70px;width:940px;text-align:center;font-size:52px;font-weight:700;
       line-height:1.45;color:var(--sub);text-shadow:0 4px 24px rgba(0,0,0,.6)}
  .foot{bottom:180px;left:0;width:1080px;text-align:center;font-size:30px;color:var(--muted)}
</style>
</head>
<body>
<div id="root" data-composition-id="main" data-start="0" data-duration="__DUR__" data-width="1080" data-height="1920">
  <div id="bar" class="bar" data-start="0" data-duration="__DUR__" style="position:absolute"></div>
  <div id="brand" class="clip brand" data-start="0" data-duration="__DUR__" style="position:absolute">__BRAND__</div>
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
           .replace("__WAV__", WAV)
           .replace("__BRAND__", brand_line)
           .replace("__VARS__", vi.css_vars()))
    p = os.path.join(str(project), "index.html")
    open(p, "w", encoding="utf-8").write(out)
    print(json.dumps({"index": p, "date": args.date, "duration": DUR, "subs": len(subs),
                          "broll": len(broll_segments), "wav_dur": round(wav_dur, 3),
                          "forced": forced}, ensure_ascii=False))


if __name__ == "__main__":
    sys.exit(main())
