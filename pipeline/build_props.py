# -*- coding: utf-8 -*-
"""依据 align.json（唯一帧号真源）+ broll + 稿 构建 props.json（喂 engines/remotion）。

用法：python pipeline/build_props.py projects/daily-recap/episodes/20261222_recap

冻结契约：
- captions / scenes / sample 的切点全部取 align.json 句帧号，禁止按秒硬分或字数均分；
- 资源路径为 public 相对路径 daily-recap/<期>/assets/...（sync_assets.py 同步后的落点）；
- alignStatus 只在 align.status=aligned 时写 aligned，否则 placeholder；
- sample = {enabled:true, fromFrame:0, toFrame:300}。
"""
import argparse
import json
import re
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
sys.path.insert(0, str(paths.KIT))
from generate_script import parse_frontmatter, parse_spoken

SAMPLE_TO_FRAME = 300


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def short_headline(text, lo=8, hi=12):
    """封面/场景标题 8–12 字：去标点，超长截断，不足补语气词。"""
    s = re.sub(r"[，。！？、；：\s]", "", str(text or ""))
    if len(s) > hi:
        return s[:hi]
    while len(s) < lo and s:
        s += "啊" if len(s) % 2 else "呢"
    return s or "收盘复盘"


def build(episode_dir):
    """返回 (props, broll_manifest)；broll 句帧号由 align 回填。"""
    ep = Path(episode_dir).resolve()
    date_m = re.search(r"(\d{8})_recap", ep.name)
    date = date_m.group(1) if date_m else datetime.now().strftime("%Y%m%d")
    align = load_json(paths.episode_align(date))
    if align.get("status") != "aligned":
        raise ValueError("align.json 未通过强校验（status=%s），禁止据此建 props；先跑 align_srt.py" %
                         align.get("status"))

    project = load_json(paths.DAILY_RECAP / "project.json")
    close = load_json(paths.data_file(date, "close"))
    sent = load_json(paths.data_file(date, "sentiment"))
    script_path = paths.episode_script(date)
    meta, body = parse_frontmatter(script_path.read_text(encoding="utf-8")) if script_path.exists() else ({}, "")
    spoken = parse_spoken(body)

    slug = "%s_recap" % date
    public_prefix = "daily-recap/%s/assets/" % slug
    duration = int(align.get("durationInFrames") or 1)
    fps = int(align.get("fps") or 30)
    sentences = align["sentences"]

    captions = [{"text": s["text"], "startMs": s["startMs"], "endMs": s["endMs"],
                 "fromFrame": s["fromFrame"], "toFrame": s["toFrame"]} for s in sentences]

    # broll：截图清单（期私有路径）；切点由 align 句帧号回填
    broll_path = paths.data_file(date, "broll")
    broll = load_json(broll_path) if broll_path.exists() else {"date": date, "shots": [], "count": 0}
    shots = broll.get("shots", [])
    scenes = []
    spans = align.get("scenes") or []
    sh = next((x for x in close.get("index", []) if x.get("code") == "sh000001"), {})
    flow = close.get("capital_flow", {}) or {}
    src_note = " / ".join(filter(None, [sh.get("source"),
                                        flow.get("source") if flow.get("main_net_inflow") is not None else None,
                                        "雪球 · 东财股吧"]))

    for i, span in enumerate(spans):
        ids = span.get("sentenceIndices", [])
        group = [sentences[j] for j in ids if 0 <= j < len(sentences)]
        if not group:
            continue
        from_frame, to_frame = group[0]["fromFrame"], group[-1]["toFrame"]
        shot = shots[i % len(shots)] if shots else None
        if shot is not None:
            shot["fromFrame"] = from_frame
            shot["toFrame"] = to_frame
            shot["scriptSentenceIndex"] = group[0]["index"]
        quote_sent = next((s for s in group if s.get("role") == "quote"), None)
        headline = short_headline(meta.get("thesis", "")) if i == 0 else (
            "股民怎么说" if quote_sent else "盘面说了什么")
        scene = {
            "id": span.get("id") or "sc%02d" % (i + 1),
            "type": "recap.quote" if quote_sent else ("recap.data" if shot else "recap.thesis"),
            "startMs": group[0]["startMs"],
            "endMs": group[-1]["endMs"],
            "fromFrame": from_frame,
            "toFrame": to_frame,
            "headline": headline,
        }
        if shot:
            scene["visual"] = public_prefix + str(shot["file"]).replace("\\", "/").split("assets/")[-1]
            scene["brollId"] = shot["id"]
        pct = sh.get("pct")
        if pct is not None:
            scene["metric"] = {"label": "上证指数", "value": "%.2f" % float(pct) + "%",
                               "tone": "up" if pct > 0 else ("down" if pct < 0 else "neutral")}
        top = (sent.get("top_quotes") or [{}])[0]
        if quote_sent:
            scene["quote"] = {"text": quote_sent["text"], "source": top.get("source", "雪球 · 东财股吧")}
        scene["sourceNote"] = "腾讯 qt.gtimg.cn · 15:00 / 雪球 · 东财股吧"
        scenes.append(scene)

    if broll.get("shots"):
        broll["shots"] = shots
        broll["count"] = len(shots)
        json.dump(broll, open(broll_path, "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    thesis = str(meta.get("thesis", ""))
    date_obj = datetime.strptime(date, "%Y%m%d")
    props = {
        "template": "recap",
        "theme": project.get("theme", "amber"),
        "brand": project.get("series", "个人炒股日记"),
        "date": date,
        "projectId": project.get("id", "daily-recap"),
        "slug": slug,
        "audioSrc": "%svoice.wav" % public_prefix,
        "alignStatus": "aligned" if align.get("status") == "aligned" else "placeholder",
        "durationInFrames": duration,
        "fps": fps,
        "width": 1080,
        "height": 1920,
        "sample": {"enabled": True, "fromFrame": 0, "toFrame": SAMPLE_TO_FRAME},
        "cover": {
            "headline": short_headline(thesis),
            "dateLabel": "%d/%d 收盘" % (date_obj.month, date_obj.day),
            "sourceNote": src_note,
        },
        "framing": {
            "projectBar": "%s · 收盘复盘" % project.get("series", "个人炒股日记"),
            "episodeLabel": date,
            "aiMark": False,
            "aiMarkText": "",
            "disclaimer": "不构成投资建议",
            "sourceCard": "数据来源：%s" % src_note,
        },
        "captions": captions,
        "scenes": scenes,
    }
    return props, broll


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", default=None)
    ap.add_argument("--date", default=None)
    a = ap.parse_args()
    ep = Path(a.episode) if a.episode else paths.episode_dir(a.date or datetime.now().strftime("%Y%m%d"))
    try:
        props, broll = build(ep)
    except Exception as e:
        print("props 构建失败：%s" % e)
        return 2
    out = paths.episode_props(re.search(r"(\d{8})", ep.name).group(1)) if re.search(r"(\d{8})", ep.name) else ep / "props.json"
    json.dump(props, open(out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("saved", out)
    print(json.dumps({"alignStatus": props["alignStatus"], "durationInFrames": props["durationInFrames"],
                      "captions": len(props["captions"]), "scenes": len(props["scenes"]),
                      "screenshots": broll.get("count", 0), "sample": props["sample"]},
                     ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
