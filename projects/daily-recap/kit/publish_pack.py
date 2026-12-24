# -*- coding: utf-8 -*-
"""发布文案包（P0-9）：由 approved 稿 + props 产出 out/{cover.png,title.txt,body.txt,tag.txt}。

稿是唯一源头：标题/正文/tag 全部从 script_<date>.md 的 frontmatter 与逐句正文派生，
不另写数字、不点具体标的/代码。封面用 Remotion RecapCover（2x still）渲染；
若外部已渲染 cover.png 则直接复用，不重复渲染。
"""
import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[3] / "pipeline"))
sys.path.insert(0, str(HERE.parent))
from config import paths
from build_props import short_headline
from generate_script import parse_frontmatter, parse_spoken, CODE_RE, NORMALIZE_PAT

NODE = Path(r"C:/Users/HUAWEI/.workbuddy/binaries/node/versions/24.14.0/node.exe")
CLI = paths.REMOTION / "node_modules" / "@remotion" / "cli" / "remotion-cli.js"
TAG_BASE = ["#A股", "#收盘复盘", "#股民情绪", "#每日复盘"]


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def assert_compliant(text, rules):
    """发布文案沿用 R8：不出现 6 位代码、不点个股名称。"""
    if CODE_RE.findall(text):
        raise ValueError("发布文案命中 6 位代码")
    norm = NORMALIZE_PAT.sub("", text)
    for name in rules.get("stockNameBlacklist", []):
        if name in norm:
            raise ValueError("发布文案命中个股名称：%s" % name)


def render_cover(date, props_path, cover_path):
    """RecapCover still（2x）；缺 node 时抛错，不静默写假封面。"""
    env = os.environ.copy()
    env["PATH"] = str(NODE.parent) + os.pathsep + env.get("PATH", "")
    cmd = [str(NODE), str(CLI), "still", "src/index.ts", "RecapCover", str(cover_path),
           "--scale=2", "--frame=0", "--props=%s" % props_path]
    p = subprocess.run(cmd, cwd=str(paths.REMOTION), env=env, capture_output=True,
                       text=True, encoding="utf-8", errors="replace", timeout=900)
    if p.returncode != 0 or not cover_path.exists():
        raise RuntimeError("封面渲染失败：%s" % (p.stderr or p.stdout or "")[-500:])


def build(date):
    """返回四项交付物（cover 路径 + 三个文本路径）。"""
    script = paths.episode_script(date)
    if not script.exists():
        raise FileNotFoundError("缺唯一源头稿：%s" % script)
    meta, body = parse_frontmatter(script.read_text(encoding="utf-8"))
    if meta.get("status") != "approved":
        raise ValueError("稿未 approved，禁止出发布包")
    sentences = parse_spoken(body)
    if not sentences:
        raise ValueError("稿无逐句正文")
    rules = load_json(paths.SCRIPT_RULES)
    sent = load_json(paths.data_file(date, "sentiment"))
    close = load_json(paths.data_file(date, "close"))

    out = paths.episode_out(date)
    out.mkdir(parents=True, exist_ok=True)
    props = paths.episode_props(date)

    cover = out / "cover.png"
    if not cover.exists():
        if not props.exists():
            raise FileNotFoundError("缺 props.json，先跑 build_props.py")
        render_cover(date, props, cover)

    thesis = str(meta.get("thesis", ""))
    title = short_headline(thesis)
    receipt = next((s["text"] for s in sentences if "我认" in s["text"] or "兑现" in s["text"]),
                   sentences[min(1, len(sentences) - 1)]["text"])
    hook = (meta.get("new_hook_texts") or [sentences[-1]["text"]])[0]
    quote = (sent.get("top_quotes") or [{}])[0]
    sh = next((x for x in close.get("index", []) if x.get("code") == "sh000001"), {})
    src = " / ".join(filter(None, [sh.get("source"), quote.get("source")]))

    body_text = "\n".join([
        thesis,
        "回执：%s" % receipt,
        ("股民说：%s（%s）" % (quote["text"], quote.get("source", ""))) if quote.get("text") else "",
        "下期：%s" % hook,
        "数据来源：%s；口径：%s" % (src or close.get("source", ""), close.get("price_scope", "")),
        meta.get("disclaimer", "不构成投资建议"),
    ]).strip()
    tags = " ".join(TAG_BASE + [t for t in meta.get("broll_tags", []) if t not in TAG_BASE][:3])

    for text, name in ((title, "title.txt"), (body_text, "body.txt"), (tags, "tag.txt")):
        assert_compliant(text, rules)
        (out / name).write_text(text.rstrip() + "\n", encoding="utf-8")
    return cover, out / "title.txt", out / "body.txt", out / "tag.txt"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("date", nargs="?", default=None)
    a = ap.parse_args()
    date = a.date or os.environ.get("DAILY_RECAP_DATE") or __import__("datetime").datetime.now().strftime("%Y%m%d")
    try:
        paths_out = build(date)
    except Exception as e:
        print("publish_pack 失败：%s" % e)
        return 2
    print(json.dumps({"date": date, "deliverables": [str(p) for p in paths_out]},
                     ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
