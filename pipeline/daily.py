# 【daily.py】每日视频流水线总控：拉数→读上期承诺生成写稿简报→读稿判定B-roll截图。
"""用法：
python pipeline/daily.py pull 20261217      # 拉盘面+股评情绪
python pipeline/daily.py brief 20261217     # 读上期稿提承诺，出写稿简报
python pipeline/daily.py broll 20261217     # 读当日voice_prompt，判B-roll并截图
python pipeline/daily.py new 20261218       # 只建期目录骨架+从上一期复制 groups/scenes
python pipeline/daily.py all 20261217       # pull + brief
python pipeline/daily.py check 20261217     # 只做路径/文件/上期解析检查，不拉数不渲染

写稿由模型完成，落盘到 output/voice_prompt_YYYYMMDD.md，
脚本不写稿，只读稿判定画面。
"""
import argparse
import glob
import json
import os
import re
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from config import paths, guards

ROOT = str(paths.ROOT)
PIPE = str(paths.PIPELINE)
VOICE_PROMPT_DIR = str(paths.OUTPUT)
PY = sys.executable

# B-roll 判定规则：稿子里出现这些词 → 截对应模块
BRULE = [
    ("s02_baidu_breadth", ["涨跌", "上涨", "下跌", "家", "跌停", "涨停", "红", "绿"]),
    ("s03_baidu_flow", ["资金", "净流入", "净流出", "主力", "抱团"]),
    ("s04_baidu_boards", ["行业", "板块", "消费", "科技", "分化"]),
    ("s05_baidu_rank", ["接力", "连板", "排名", "热搜"]),
]
# 上期承诺提取关键词
PROMISE = ["盯", "看", "确认", "明天", "下周", "我判", "跌破", "站上", "观察", "我就"]


def run(script, day):
    p = subprocess.run([PY, os.path.join(PIPE, script), day], capture_output=True,
                       text=True, encoding="utf-8", errors="ignore")
    return {"script": script, "rc": p.returncode,
            "tail": (p.stdout or p.stderr).strip().splitlines()[-3:]}


def prev_script(day):
    """找最近一期已写的稿：优先 output/voice_prompt_*.md，退回 projects/daily-recap/episodes/<date>_recap/narration.json。

    episodes 目录名约定 <YYYYMMDD>_<slug>；只取 slug=="recap"（排除 sample 等），
    且日期严格早于 day，取最近一期。
    """
    mds = sorted(glob.glob(os.path.join(VOICE_PROMPT_DIR, "voice_prompt_*.md")))
    mds = [m for m in mds if os.path.basename(m)[13:21] < day]
    if mds:
        p = mds[-1]
        return os.path.basename(p)[13:21], open(p, encoding="utf-8").read(), "voice_prompt"
    cands = []
    for root in paths.episode_roots():
        for p in glob.glob(os.path.join(str(root), "*", "narration.json")):
            m = re.match(r"^(\d{8})_(\w+)$", os.path.basename(os.path.dirname(p)))
            if m and m.group(2) == "recap" and m.group(1) < day:
                cands.append((m.group(1), p))
    if not cands:
        return None, "", None
    d, p = max(cands)
    j = json.load(open(p, encoding="utf-8"))
    txt = "\n".join(x.get("text", "") for x in j) if isinstance(j, list) else json.dumps(j, ensure_ascii=False)
    return d, txt, "narration"


def promises(text):
    """从旧稿里抽出含承诺/判断的句子。"""
    lines = re.split(r"[。！？\n]", text)
    out = []
    for ln in lines:
        s = ln.strip().strip('"“”| ').replace("|", "")
        if 6 <= len(s) <= 90 and any(k in s for k in PROMISE):
            out.append(s)
    return out[:10]


def cmd_pull(day):
    r = [run("pull_close.py", day), run("pull_sentiment.py", day)]
    print(json.dumps({"stage": "pull", "date": day, "results": r}, ensure_ascii=False, indent=1))
    return 0 if all(x["rc"] == 0 for x in r) else 2


def cmd_brief(day):
    cl = str(paths.data_file(day, "close"))
    se = str(paths.data_file(day, "sentiment"))
    if not (os.path.exists(cl) and os.path.exists(se)):
        print("缺数据，先跑 pull"); return 2
    c = json.load(open(cl, encoding="utf-8"))
    s = json.load(open(se, encoding="utf-8"))
    pd, ptxt, pkind = prev_script(day)
    idx = {x["name"]: x for x in c.get("index", [])}
    act = {x["item"]: x["value"] for x in c.get("activity", [])}
    brief = {
        "date": day,
        "pull_time": c.get("pull_time"),
        "market": {
            "指数": {k: {"点位": idx[k]["price"], "涨跌%": idx[k]["pct"]}
                   for k in ["上证指数", "深证成指", "创业板指"] if k in idx},
            "均线": c.get("ma_sh"),
            "涨跌家数": {"上涨": act.get("上涨"), "下跌": act.get("下跌"), "活跃度": act.get("活跃度")},
            "涨停跌停": {"涨停": act.get("涨停"), "跌停": act.get("跌停")},
            "接力": c.get("zt_prev"), "今日涨停": c.get("zt_today"),
            "时间戳": act.get("统计日期"),
        },
        "sentiment": {
            "词频": s.get("kw_hits"),
            "高赞原话": [p for v in s.get("posts", {}).values() for p in v][:40],
        },
        "上一期": {"日期": pd, "来源": pkind, "承诺与判断": promises(ptxt)},
        "写稿硬规则": [
            "生活化起头，自拟人设「我 chovy」，第二段再抛论点",
            "必须回执上一期的承诺/判断，兑现或认事实",
            "评论与股评只用于定调，不念原文、不编动作；收盘复盘非生活 vlog",
            "共情不嘲讽：不唱衰 A 股、不劝退、不嘲讽散户，说一半不下满结论",
            "结构每天不同构，写前对比上一期，同构即重写",
            "鸡腿是信号灯（能吃=好，吃不着=亏），可出现可不出现，说法每次换",
            "技术分析给均线位置与量价关系；短句+句末标点制造气口，不手写斜杠",
            "不点具体标的/代码，不写具体星期场景，周末/节假日指向下一交易日",
        ],
        "输出位置": os.path.join(VOICE_PROMPT_DIR, "voice_prompt_%s.md" % day),
    }
    p = str(paths.data_file(day, "brief"))
    json.dump(brief, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"brief": p, "上一期": pd, "承诺数": len(brief["上一期"]["承诺与判断"]),
                      "承诺": brief["上一期"]["承诺与判断"], "词频": brief["sentiment"]["词频"]},
                     ensure_ascii=False, indent=1))
    return 0


def cmd_broll(day):
    md = os.path.join(VOICE_PROMPT_DIR, "voice_prompt_%s.md" % day)
    if not os.path.exists(md):
        print("缺当日稿，先写 voice_prompt_%s.md" % day); return 2
    from broll_interfaces import INTERFACES
    text = open(md, encoding="utf-8").read()
    body = re.sub(r"\[[^\]]*\]\s*\([^)]*\)\s*", "", text)
    hit = []
    for it in INTERFACES:
        n = sum(body.count(w) for w in it["稿中触发词"])
        if n:
            hit.append({"id": it["id"], "name": it["name"], "hits": n})
    hit.sort(key=lambda x: -x["hits"])
    primary = [x["id"] for x in hit[:2]] or ["breadth"]
    # 手机模式一次截齐全部界面（清单驱动）
    r = subprocess.run([PY, os.path.join(PIPE, "shot_broll_all.py"), day],
                       capture_output=True, text=True, encoding="utf-8", errors="ignore")
    p = str(paths.data_file(day, "broll"))
    json.dump({"date": day, "稿命中": hit, "主用界面": primary,
               "截图": "projects/daily-recap/assets/broll/mobile/%s/" % day,
               "result": (r.stdout or r.stderr).strip()[-1200:]},
              open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print(json.dumps({"稿": md, "命中": hit, "主用": primary,
                      "截图目录": "projects/daily-recap/assets/broll/mobile/%s/" % day}, ensure_ascii=False, indent=1))
    return r.returncode


SKELETON_DIRS = ["data", "audio", "script", "out"]
TEMPLATE_FILES = ["groups.json", "scenes.json", "content.json"]


def _latest_episode_before(day, slug="recap"):
    """扫描项目内期目录，返回 date<day 的最近一期 (date, dir)，无则 (None, None)。"""
    cands = []
    for root in paths.episode_roots():
        for d in glob.glob(os.path.join(str(root), "*")):
            m = re.match(r"^(\d{8})_(\w+)$", os.path.basename(d))
            if m and m.group(2) == slug and m.group(1) < day and os.path.isdir(d):
                cands.append((m.group(1), d))
    if not cands:
        return None, None
    return max(cands)


def cmd_new(day):
    """只创建期目录骨架（data/ audio/ script/ out/），并从上一期复制 groups.json、scenes.json 作起点。
    期目录已存在则不覆盖。"""
    ep = paths.episode_dir(day)
    if ep.exists():
        print(json.dumps({"date": day, "episode": str(ep), "状态": "已存在，未覆盖"},
                         ensure_ascii=False, indent=1))
        return 0
    made = []
    for sub in SKELETON_DIRS:
        (ep / sub).mkdir(parents=True, exist_ok=True)
        made.append(sub + "/")
    prev_date, prev_dir = _latest_episode_before(day)
    copied, missing = [], []
    if prev_dir:
        for fn in TEMPLATE_FILES:
            src = os.path.join(prev_dir, fn)
            if os.path.exists(src):
                shutil.copy2(src, os.path.join(str(ep), fn))
                copied.append(fn)
            else:
                missing.append(fn)
    print(json.dumps({"date": day, "episode": str(ep), "状态": "已创建", "目录": made,
                      "模板来源": prev_dir, "已复制": copied, "缺失模板": missing},
                     ensure_ascii=False, indent=1))
    return 0


def cmd_check(day):
    """只解析路径、检查必需目录/文件、中文读写自测。不拉数、不渲染。"""
    ok, fail = [], []
    # 目录
    for d in paths.all_dirs():
        (ok if d.exists() else fail).append("目录 %s %s" % ("OK" if d.exists() else "缺失", d))
    # 脚本
    for s in ["pull_close.py", "pull_sentiment.py", "capture_screenshots.py",
              "shot_broll_all.py", "shot_mobile.py", "build_video.py",
              "stages/prep_hf.py"]:
        p = paths.PIPELINE / s
        (ok if p.exists() else fail).append("脚本 %s %s" % ("OK" if p.exists() else "缺失", s))
    # 期目录
    ep = paths.episode_dir(day)
    (ok if ep.exists() else fail).append("期目录 %s %s" % ("OK" if ep.exists() else "缺失", ep))
    # 必需数据文件
    for f in paths.required_files(day):
        (ok if f.exists() else fail).append("数据 %s %s" % ("OK" if f.exists() else "缺失", f.name))
    # new 子命令检查：本期（作为下一期 new 的模板来源）应有 groups.json / scenes.json
    tpl_hit = [f for f in TEMPLATE_FILES if (ep / f).exists()]
    if len(tpl_hit) == len(TEMPLATE_FILES):
        ok.append("new 骨架模板 OK %s (%s)" % (day, ", ".join(tpl_hit)))
    else:
        pd_t, pd_dir = _latest_episode_before(day)
        alt = pd_dir and all(os.path.exists(os.path.join(pd_dir, f)) for f in TEMPLATE_FILES)
        if alt:
            ok.append("new 骨架模板 OK 上期 %s (%s)" % (pd_t, ", ".join(TEMPLATE_FILES)))
        else:
            fail.append("new 骨架模板 缺失（groups.json/scenes.json/content.json 本期与上期都没有）")
    # 文案是否改过（仅提示，不判 FAIL）：与上一期 recap 的 groups/scenes/content 比字节
    prev_day, prev_dir = _latest_episode_before(day)
    if prev_dir:
        prev_dir = Path(prev_dir)
        same = [fn for fn in ("groups.json", "scenes.json", "content.json")
                if (ep / fn).is_file() and (prev_dir / fn).is_file()
                and (ep / fn).read_bytes() == (prev_dir / fn).read_bytes()]
        if same:
            ok.append("提示 文案未改（与上一期 %s 相同）: %s" % (prev_day, ", ".join(same)))
        else:
            ok.append("提示 文案已改（groups/scenes/content 与上一期不同）")
    else:
        ok.append("提示 无上一期 recap 可比（跳过文案改动提示）")
    # 上期稿解析（动态扫描 projects/daily-recap/episodes/<date>_recap/narration.json）
    pd, _, pk = prev_script(day)
    if pd and str(pd) < day:
        ok.append("上期稿解析 OK %s (%s)" % (pd, pk))
    else:
        fail.append("上期稿解析 失败 未找到早于 %s 的 recap 稿" % day)
    # 最新稿（可选）
    vp = paths.VOICE_PROMPT.with_name(paths.VOICE_PROMPT.name.format(date=day))
    (ok if vp.exists() else ok).append("口播稿 %s %s" % ("存在" if vp.exists() else "未写(正常)", vp))
    # 中文读写自测
    (ok if paths.selftest() else fail).append("中文路径读写 %s" % ("OK" if paths.selftest() else "失败"))
    print(json.dumps({"date": day, "root": str(paths.ROOT), "通过": ok, "失败": fail,
                      "结论": "PASS" if not fail else "FAIL"}, ensure_ascii=False, indent=1))
    return 0 if not fail else 2


def cmd_remotion(day, stage="all"):
    """转发到 Remotion 新线编排器（engine=remotion）；旧命令全部保持不动。"""
    r = subprocess.run([PY, os.path.join(PIPE, "run_episode.py"), "--date", day,
                        "--stage", stage], capture_output=True, text=True,
                       encoding="utf-8", errors="ignore")
    tail = (r.stdout or r.stderr or "").strip()
    print(tail[-4000:])
    return r.returncode


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("stage", choices=["pull", "brief", "broll", "all", "check", "new", "remotion"])
    ap.add_argument("date", nargs="?", default=datetime.now().strftime("%Y%m%d"))
    ap.add_argument("--stage", dest="remotion_stage", default="all",
                    help="仅 remotion 入口用：all/sample/full/pull/.../qc")
    a = ap.parse_args()
    if a.stage == "remotion":
        return cmd_remotion(a.date, a.remotion_stage)
    if a.stage == "check":
        return cmd_check(a.date)
    if a.stage == "new":
        return cmd_new(a.date)
    if a.stage == "pull":
        return cmd_pull(a.date)
    if a.stage == "brief":
        return cmd_brief(a.date)
    if a.stage == "broll":
        return cmd_broll(a.date)
    rc = cmd_pull(a.date)
    if rc == 0:
        rc = cmd_brief(a.date)
    return rc


if __name__ == "__main__":
    sys.exit(main())
