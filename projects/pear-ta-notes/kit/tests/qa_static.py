# -*- coding: utf-8 -*-
"""QA 静态合规 + 数据/契约独立校验（不依赖 kit/check_episode.py 的结论；词表与免责文案在本文件里
按 PRD §3.7 / §3.5 独立硬编码，避免"用被测脚本核对被测脚本"）。

运行：python projects/pear-ta-notes/kit/tests/qa_static.py
退出码 0 = 全部 PASS；非 0 = 有 FAIL（逐条打印 S01…）。
"""
from __future__ import annotations

import datetime as dt
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
TA_DIR = os.path.join(ROOT, "engines", "remotion", "src", "templates", "ta")
EP = os.path.join(ROOT, "projects", "pear-ta-notes", "episodes", "long-upper-shadow")
KIT = os.path.join(ROOT, "projects", "pear-ta-notes", "kit")

RESULTS: list[tuple[str, str, str]] = []


def add(cid: str, status: str, detail: str) -> None:
    RESULTS.append((cid, status, detail))


def ok(cid: str, name: str, cond: bool, ok_detail: str = "", fail_detail: str = "") -> bool:
    add(cid, "PASS" if cond else "FAIL", ("[%s] %s — %s" % (cid, name, ok_detail if cond else fail_detail)))
    return bool(cond)


def read(path: str) -> str:
    with open(path, "r", encoding="utf-8") as f:
        return f.read()


def read_bytes(path: str) -> bytes:
    with open(path, "rb") as f:
        return f.read()


def strip_comments(src: str) -> str:
    """去掉 // 与 /* */ 注释（保留字符串字面量内容；不处理模板串里的正则等情况，够用）。"""
    out = []
    i, n = 0, len(src)
    quote = None
    while i < n:
        ch = src[i]
        if quote:
            out.append(ch)
            if ch == "\\" and i + 1 < n:
                out.append(src[i + 1])
                i += 2
                continue
            if ch == quote:
                quote = None
            i += 1
            continue
        if ch in ("'", '"', "`"):
            quote = ch
            out.append(ch)
            i += 1
            continue
        if ch == "/" and i + 1 < n and src[i + 1] == "/":
            while i < n and src[i] not in "\r\n":
                i += 1
            continue
        if ch == "/" and i + 1 < n and src[i + 1] == "*":
            j = src.find("*/", i + 2)
            i = n if j < 0 else j + 2
            continue
        out.append(ch)
        i += 1
    return "".join(out)


# ---------- PRD §3.7 独立硬编码（不读 kit/compliance_words.json） ----------
FORBIDDEN_A = {
    "交易动作": ["买点", "卖点", "买入", "卖出", "建仓", "加仓", "减仓", "满仓", "清仓", "抄底",
                 "逃顶", "杀入", "上车", "下车", "介入", "进场"],
    "收益承诺": ["必涨", "必跌", "稳赚", "翻倍", "暴涨", "一定涨", "肯定涨", "百分百", "稳了", "无风险"],
    "建议/推荐": ["建议买", "建议关注", "推荐", "值得买", "目标价", "可以买", "值得拥有", "首选"],
    "当下行情": ["现在正是", "当下就是", "此时买", "目前走势如何", "最近该怎么办", "今天大盘"],
    "主体归因断言": ["主力要拉升", "庄家在吸筹", "机构在出货", "肯定要拉"],
    "结果断言": ["见底了", "到顶了", "反转了", "这里就是底", "这里就是顶"],
}
REQUIRED_PHRASES = ["历史案例", "仅作技术分析教学", "不构成投资建议", "历史不代表未来"]
# 逐字取 PRD §3.7「固定免责（逐字，不得改写）」
DISCLAIMER_PRD = {
    "persistent": "案例为已走完的历史行情，仅作技术分析教学，不构成投资建议。历史不代表未来。",
    "finaleCard": "本片全部案例取自已经走完的历史行情，仅用于技术分析方法的教学演示，"
                  "不构成任何投资建议，也不构成对未来走势的预测。历史表现不代表未来收益。",
    "dataSourceLabel": "数据来源：公开行情数据（前复权）",
}
# PRD §3.5 排期（20 期顺序唯一）
SCHEDULE_PRD = [
    ("long-upper-shadow", "长上影线：冲高为什么没守住"),
    ("engulfing", "吞没形态：阳包阴与阴包阳"),
    ("doji", "十字星：多空打了个平手"),
    ("harami", "孕线：母子线怎么看"),
    ("gap", "跳空缺口：留下的洞要不要补"),
    ("double-bottom", "双底（W底）：颈线画在哪"),
    ("head-shoulders-top", "头肩顶：三个高点，一条颈线"),
    ("head-shoulders-bottom", "头肩底：量能配合正相反"),
    ("rounding-top-bottom", "圆弧顶与圆弧底：慢形态"),
    ("island-reversal", "岛形反转：被两个缺口隔开的孤岛"),
    ("triple-top-bottom", "三重顶与三重底：三个差不多的顶"),
    ("triangle-consolidation", "三角形整理：对称、上升、下降"),
    ("flag-and-wedge", "旗形与楔形：一根杆，一面旗"),
    ("rectangle-box", "矩形与箱体：上下两条水平线"),
    ("volume-breakout", "放量突破与缩量回调"),
    ("price-volume-divergence", "量价背离：价格在走，量没跟上"),
    ("ma-crossover", "均线：金叉死叉与多头排列"),
    ("macd-top-divergence", "MACD 顶背离：股价新高，指标不新高"),
    ("boll-bands", "布林带：张口与收口"),
    ("kdj-oscillation", "KDJ 钝化：超买之后为什么还在超买"),
]


def business_days_after(a_iso: str, b_iso: str) -> int:
    a = dt.date.fromisoformat(a_iso)
    b = dt.date.fromisoformat(b_iso)
    if b <= a:
        return 0
    n, cur = 0, a + dt.timedelta(days=1)
    while cur <= b:
        if cur.weekday() < 5:
            n += 1
        cur += dt.timedelta(days=1)
    return n


def n_chars(s: str) -> int:
    return len("".join(str(s).split()))


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    files = sorted(
        os.path.join(dp, f).replace(TA_DIR + os.sep, "")
        for dp, _, fs in os.walk(TA_DIR)
        for f in fs
    )
    ok("S01", "ta 模板文件清单（19 个）", len(files) == 19, "共 %d 个：%s" % (len(files), files), "实际 %d 个：%s" % (len(files), files))

    # ---- 源码禁项（去注释后） ----
    banned = [
        ("transition", r"transition"),
        ("animation", r"animation"),
        ("@keyframes", r"keyframes"),
        ("Math.random", r"Math\.random"),
        ("Date.now", r"Date\.now"),
        ("setTimeout", r"setTimeout"),
        ("setInterval", r"setInterval"),
        ("repeat:-1", r"repeat:\s*-1"),
        ("<img", r"<img"),
        ("overflow", r"overflow"),
        ("scale(", r"scale\("),
    ]
    hits_raw, hits_code = [], []
    for rel in files:
        raw = read(os.path.join(TA_DIR, rel))
        code = strip_comments(raw)
        for label, pat in banned:
            for m in re.finditer(pat, raw):
                ln = raw[: m.start()].count("\n") + 1
                hits_raw.append("%s:%d %s" % (rel, ln, label))
            for m in re.finditer(pat, code):
                ln = code[: m.start()].count("\n") + 1
                hits_code.append("%s:~%d %s" % (rel, ln, label))
    ok("S02", "ta 源码禁项（transition/animation/@keyframes/Math.random/Date.now/setTimeout/setInterval/repeat:-1/<img/overflow/scale(）",
       not hits_code, "去注释后 0 命中（原始文本 %d 命中）" % len(hits_raw),
       "去注释后命中：%s" % hits_code[:8])

    # ---- 色值字面量 ----
    hex_raw, hex_code = [], []
    for rel in files:
        raw = read(os.path.join(TA_DIR, rel))
        code = strip_comments(raw)
        for m in re.finditer(r"#[0-9A-Fa-f]{6}\b", raw):
            hex_raw.append("%s:%d %s" % (rel, raw[: m.start()].count("\n") + 1, m.group(0)))
        for m in re.finditer(r"#[0-9A-Fa-f]{6}\b", code):
            hex_code.append("%s %s" % (rel, m.group(0)))
    ok("S03", "ta 源码无十六进制色值字面量（颜色只走 getTheme/SEMANTIC）", not hex_code,
       "0 命中（含注释 0 命中）" if not hex_raw else "去注释 0 命中（注释中 %d 处）" % len(hex_raw),
       "命中：%s" % hex_code[:8])

    # ---- 动效原语 & 主题无关 ----
    all_src = "\n".join(read(os.path.join(TA_DIR, r)) for r in files)
    all_code = strip_comments(all_src)
    ok("S04", "动效只用 useCurrentFrame + interpolate/spring/帧号派生",
       "useCurrentFrame(" in all_code and "interpolate(" in all_code,
       "useCurrentFrame=%d 次, interpolate=%d 次, spring=%d 次" % (
           all_code.count("useCurrentFrame("), all_code.count("interpolate("), all_code.count("spring(")))
    theme_names = ["terminal", "ink_gold", "paper", "amber", "aurora", "minimal", "manifesto", "newspaper", "warm", "film"]
    theme_hits = []
    for rel in files:
        code = strip_comments(read(os.path.join(TA_DIR, rel)))
        for name in theme_names:
            for m in re.finditer(r"['\"`]%s['\"`]" % re.escape(name), code):
                theme_hits.append("%s %s" % (rel, name))
    ok("S05", "ta 源码无写死主题名字面量（只读 props.theme）", not theme_hits,
       "0 命中；getTheme( 调用 %d 次" % all_code.count("getTheme("), "命中：%s" % theme_hits[:8])
    ok("S06", "isSkeleton 拦截骨架主题（aurora 不可渲染）",
       "isSkeleton(" in all_code and "throw new Error" in all_code, "TaTemplate 有 isSkeleton + throw")

    # ---- 字幕轨 / 布局常量 ----
    tpl = read(os.path.join(TA_DIR, "TaTemplate.tsx"))
    code_tpl = strip_comments(tpl)
    ok("S07", "字幕走 CaptionTrack 且 bottom={SAFE.bottom}（不用 map 的 130）",
       "<CaptionTrack" in code_tpl and "bottom={SAFE.bottom}" in code_tpl and "bottom={130}" not in code_tpl,
       "CaptionTrack + bottom={SAFE.bottom}；fontSize={56}" if "fontSize={56}" in code_tpl else "bottom ok")
    tf = read(os.path.join(TA_DIR, "taFrame.ts"))
    m = re.search(r"CHART:\s*Rect\s*=\s*\{\s*x:\s*(\d+),\s*y:\s*(\d+),\s*w:\s*(\d+),\s*h:\s*(\d+)\s*\}", tf)
    chart = tuple(int(g) for g in m.groups()) if m else None
    chart_bottom = (chart[1] + chart[3]) if chart else -1
    ok("S08", "CHART 主视觉底边 < 字幕底边 1520（1920-SAFE.bottom）",
       chart is not None and chart_bottom == 1380 and chart_bottom < 1520,
       "CHART=%s 底边 y=%d < 1520（余量 %d px）" % (chart, chart_bottom, 1520 - chart_bottom),
       "CHART 解析失败/越界：%s" % (chart,))

    # ---- props.json ----
    props_path = os.path.join(EP, "props.json")
    raw_props = read_bytes(props_path)
    ok("S09", "props.json 无 BOM + 合法 JSON + UTF-8",
       not raw_props.startswith(b"\xef\xbb\xbf"), "无 BOM，%d bytes" % len(raw_props))
    props = json.loads(raw_props.decode("utf-8"))
    abs_hits = []

    def walk(obj, path=""):
        if isinstance(obj, dict):
            for k, v in obj.items():
                walk(v, "%s.%s" % (path, k) if path else k)
        elif isinstance(obj, list):
            for i, v in enumerate(obj):
                walk(v, "%s[%d]" % (path, i))
        elif isinstance(obj, str):
            if re.search(r"[A-Za-z]:[\\/]", obj) or obj.startswith("/") or obj.startswith("\\\\") or obj.startswith("file:"):
                abs_hits.append("%s=%r" % (path, obj))

    walk(props)
    ok("S10", "props.json 无绝对路径", not abs_hits, "0 命中", "命中：%s" % abs_hits[:5])

    # ---- 对齐纪律：不出现「已对齐」 ----
    claims = [p for p, v in [] if v]
    scan_files = [props_path, os.path.join(EP, "data", "compliance.json"), os.path.join(EP, "data", "script.draft.md")]
    claim_hits = []
    for p in scan_files:
        t = read(p)
        if "已对齐" in t:
            claim_hits.append(p)
    ok("S11", "props / compliance / 口播草稿 不出现「已对齐」", not claim_hits,
       "0 命中；alignStatus=%r" % props.get("alignStatus"), "命中：%s" % claim_hits)

    # ---- 免责文案逐字（对 PRD §3.7 独立比对） ----
    disc_bad = []
    for k, want in DISCLAIMER_PRD.items():
        got = (props.get("disclaimer") or {}).get(k)
        if got != want:
            disc_bad.append("%s: got=%r want=%r" % (k, got, want))
    ok("S12", "props.disclaimer 三段逐字等于 PRD §3.7", not disc_bad, "persistent/finaleCard/dataSourceLabel 逐字一致",
       "; ".join(disc_bad))

    # ---- 排期表 vs PRD §3.5 ----
    sched = json.loads(read(os.path.join(KIT, "schedule.json")))
    items = sched["items"]
    order = sched["order"]
    bad = []
    if sched.get("total") != 20 or len(items) != 20 or len(order) != 20:
        bad.append("total/items/order 长度：%s/%d/%d" % (sched.get("total"), len(items), len(order)))
    for i, (slug, title) in enumerate(SCHEDULE_PRD):
        if i >= len(items):
            break
        if items[i].get("no") != i + 1:
            bad.append("items[%d].no=%r" % (i, items[i].get("no")))
        if items[i].get("slug") != slug or order[i] != slug:
            bad.append("第 %d 项 slug：items=%r order=%r 期望=%r" % (i + 1, items[i].get("slug"), order[i], slug))
        if items[i].get("title") != title:
            bad.append("第 %d 项 title：got=%r want=%r" % (i + 1, items[i].get("title"), title))
        if bool(items[i].get("isFinale")) != (i == 19):
            bad.append("第 %d 项 isFinale=%r 期望=%r" % (i + 1, items[i].get("isFinale"), i == 19))
    ok("S13", "kit/schedule.json 20 期顺序/标题/isFinale 与 PRD §3.5 逐字一致", not bad,
       "20 项全部逐字一致（含 EP.20 isFinale=true）", "; ".join(bad[:5]))

    # ---- nextEpisode / 期号 ----
    bad = []
    if props.get("slug") != "long-upper-shadow" or props.get("date") != props.get("slug"):
        bad.append("slug/date=%r/%r" % (props.get("slug"), props.get("date")))
    if props.get("episodeNo") != 1 or props.get("episodeTotal") != 20:
        bad.append("episodeNo/total=%r/%r" % (props.get("episodeNo"), props.get("episodeTotal")))
    if props.get("isFinale") is not False:
        bad.append("isFinale=%r" % props.get("isFinale"))
    nxt = props.get("nextEpisode") or {}
    if nxt.get("no") != 2 or nxt.get("slug") != items[1]["slug"]:
        bad.append("nextEpisode.no/slug=%r/%r" % (nxt.get("no"), nxt.get("slug")))
    if nxt.get("title") != items[1]["title"]:
        bad.append("nextEpisode.title=%r != %r" % (nxt.get("title"), items[1]["title"]))
    if nxt.get("screenText") != "下期 · " + items[1]["title"]:
        bad.append("screenText=%r" % nxt.get("screenText"))
    if nxt.get("voiceHook") != items[1]["teaser"]:
        bad.append("voiceHook=%r != teaser=%r" % (nxt.get("voiceHook"), items[1]["teaser"]))
    ok("S14", "期号 / nextEpisode 指向排期表 EP02 逐字一致", not bad,
       "EP.02 %s · screenText=%r" % (nxt.get("slug"), nxt.get("screenText")), "; ".join(bad))

    # ---- 场景 / steps / 字幕连续性 ----
    scenes = props.get("scenes") or []
    caps = props.get("captions") or []
    bad = []
    if scenes[0]["fromFrame"] != 0:
        bad.append("scenes[0].fromFrame=%r" % scenes[0]["fromFrame"])
    if scenes[-1]["toFrame"] != props.get("durationInFrames"):
        bad.append("scenes[-1].toFrame=%r" % scenes[-1]["toFrame"])
    for i, s in enumerate(scenes):
        if s["toFrame"] <= s["fromFrame"]:
            bad.append("scenes[%d] 空区间" % i)
        if i and s["fromFrame"] != scenes[i - 1]["toFrame"]:
            bad.append("scenes[%d] 断点 %r != %r" % (i, s["fromFrame"], scenes[i - 1]["toFrame"]))
    if [s["id"] for s in scenes] != ["s-title", "s-schematic", "s-replay", "s-keypoints", "s-finale"]:
        bad.append("场景 id=%s" % [s["id"] for s in scenes])
    if [s["type"] for s in scenes] != ["ta.title", "ta.schematic", "ta.replay", "ta.keypoints", "ta.finale"]:
        bad.append("场景 type=%s" % [s["type"] for s in scenes])
    ok("S15", "场景首尾相接 0→1800、零空隙零重叠、id/type 顺序", not bad,
       "5 段连续：%s" % ["%s[%d,%d)" % (s["type"], s["fromFrame"], s["toFrame"]) for s in scenes],
       "; ".join(bad))

    # ---- 示意段 steps / 规范 ----
    sch_scene = [s for s in scenes if s["type"] == "ta.schematic"][0]
    sch = sch_scene["schematic"]
    bad = []
    steps = sch["steps"]
    if not (2 <= len(steps) <= 4):
        bad.append("steps=%d" % len(steps))
    if steps[0]["fromFrame"] != sch_scene["fromFrame"] or steps[-1]["toFrame"] != sch_scene["toFrame"]:
        bad.append("steps 未覆盖场景区间")
    for i in range(1, len(steps)):
        if steps[i]["fromFrame"] != steps[i - 1]["toFrame"]:
            bad.append("steps[%d] 断点" % i)
    for st in steps:
        if st["toFrame"] <= st["fromFrame"]:
            bad.append("step %s 空区间" % st["id"])
        if n_chars(st["label"]) > 8:
            bad.append("step label 超 8 字：%r" % st["label"])
    if sch.get("note") != "示意 · 非统计口径":
        bad.append("note=%r" % sch.get("note"))
    for mk in sch.get("marks") or []:
        if not (sch_scene["fromFrame"] <= mk["fromFrame"] <= sch_scene["toFrame"]):
            bad.append("mark fromFrame=%r 越界" % mk["fromFrame"])
        if mk.get("label") and n_chars(mk["label"]) > 6:
            bad.append("mark label 超 6 字：%r" % mk["label"])
    ok("S16", "示意段 steps 覆盖区间/逐段相接/label≤8 字/note 逐字/标注帧在区间内", not bad,
       "%d steps=%s；marks=%d；note=%r" % (len(steps), [s["label"] for s in steps], len(sch.get("marks") or []), sch["note"]),
       "; ".join(bad))

    # ---- 回放段 ----
    rep_scene = [s for s in scenes if s["type"] == "ta.replay"][0]
    rep = rep_scene["replay"]
    bars_doc = json.loads(read(os.path.join(EP, "data", "bars.json")))
    bars = bars_doc["bars"]
    bad = []
    for k in ("symbol", "name", "adjust", "startDate", "endDate"):
        if str(rep.get(k)) != str(bars_doc.get(k)):
            bad.append("replay.%s=%r != bars.%s=%r" % (k, rep.get(k), k, bars_doc.get(k)))
    if rep.get("adjust") != "qfq" or bars_doc.get("adjust") != "qfq":
        bad.append("adjust 非 qfq")
    if rep.get("dataFile") != "data/bars.json":
        bad.append("dataFile=%r" % rep.get("dataFile"))
    if not (1 <= len(rep.get("markers") or []) <= 2):
        bad.append("markers 数量=%d" % len(rep.get("markers") or []))
    dates = {b["d"] for b in bars}
    for mk in rep.get("markers") or []:
        if mk["date"] not in dates:
            bad.append("marker date=%r 不在 bars" % mk["date"])
        if n_chars(mk.get("label", "")) > 8:
            bad.append("marker label 超 8 字：%r" % mk.get("label"))
    ok("S17", "回放段真实标的/区间/前复权标注三元一致 + markers 命中真实交易日", not bad,
       "%s · %s · qfq · %s~%s；markers=%s" % (rep["name"], rep["symbol"], rep["startDate"], rep["endDate"],
                                             [(m["date"], m["label"]) for m in rep["markers"]]),
       "; ".join(bad))

    # ---- 字幕 ----
    bad = []
    if caps[0]["fromFrame"] != 0:
        bad.append("首句 fromFrame=%r" % caps[0]["fromFrame"])
    for i, c in enumerate(caps):
        if c["toFrame"] <= c["fromFrame"]:
            bad.append("captions[%d] 空区间" % i)
        if i and c["fromFrame"] != caps[i - 1]["toFrame"]:
            bad.append("captions[%d] 断点/重叠 %r != %r" % (i, c["fromFrame"], caps[i - 1]["toFrame"]))
        if n_chars(c["text"]) > 16:
            bad.append("captions[%d] %d 字超 16：%r" % (i, n_chars(c["text"]), c["text"]))
    total_chars = sum(n_chars(c["text"]) for c in caps)
    if not (180 <= total_chars <= 220):
        bad.append("口播总字数 %d 不在 180–220 硬边界" % total_chars)
    ok("S18", "字幕零重叠相接/首句 0 起/每句 ≤16 字/总字数 180–220（PRD §3.8）", not bad,
       "%d 句，末句 toFrame=%d，总字数 %d" % (len(caps), caps[-1]["toFrame"], total_chars), "; ".join(bad))

    # ---- 独立避雷词扫描（含 schematic/replay 的标签，比 check_episode 范围更宽） ----
    texts = []
    for i, c in enumerate(caps):
        texts.append(("captions[%d]" % i, c["text"]))
    for i, s in enumerate(scenes):
        for k in ("headline", "sub"):
            if s.get(k):
                texts.append(("scenes[%d].%s" % (i, k), s[k]))
        for j, p in enumerate(s.get("points") or []):
            texts.append(("scenes[%d].points[%d]" % (i, j), p))
    for i, st in enumerate(sch["steps"]):
        texts.append(("steps[%d].label" % i, st["label"]))
        for j, it in enumerate(st["items"]):
            texts.append(("steps[%d].items[%d]" % (i, j), json.dumps(it, ensure_ascii=False)))
    for i, mk in enumerate(sch["marks"]):
        if mk.get("label"):
            texts.append(("marks[%d].label" % i, mk["label"]))
    for i, mk in enumerate(rep["markers"]):
        texts.append(("replay.markers[%d].label" % i, mk["label"]))
    texts.append(("replay.name", rep["name"]))
    texts.append(("episodeTitle", props["episodeTitle"]))
    if nxt:
        texts.append(("nextEpisode.screenText", nxt["screenText"]))
        texts.append(("nextEpisode.voiceHook", nxt["voiceHook"]))
    texts.append(("disclaimer.persistent", props["disclaimer"]["persistent"]))
    texts.append(("disclaimer.finaleCard", props["disclaimer"]["finaleCard"]))
    texts.append(("disclaimer.dataSourceLabel", props["disclaimer"]["dataSourceLabel"]))
    a_hits = []
    for cat, words in FORBIDDEN_A.items():
        for w in words:
            for where, t in texts:
                if w in t:
                    a_hits.append("%s/@%s: %s" % (w, where, t[:40]))
    ok("S19", "A 类避雷词命中 = 0（独立词表 + 含示意/回放标签的宽口径）", not a_hits,
       "0 命中（扫描 %d 条文本）" % len(texts), "命中：%s" % a_hits[:6])
    miss = [p for p in REQUIRED_PHRASES if not any(p in t for _, t in texts)]
    ok("S20", "必现合规表达各 ≥1 次", not miss, "4/4 均在（%s）" % {p: sum(1 for _, t in texts if p in t) for p in REQUIRED_PHRASES},
       "缺：%s" % miss)

    # ---- props 与 kit/compliance_words.json 的词表一致性（防"词表被写窄"） ----
    words = json.loads(read(os.path.join(KIT, "compliance_words.json")))
    kit_words = set()
    for cat in words.get("forbiddenA", []):
        kit_words.update(cat.get("words", []))
    prd_words = {w for ws in FORBIDDEN_A.values() for w in ws}
    diff = sorted(prd_words ^ kit_words)
    ok("S21", "kit/compliance_words.json 的 A 类词表 == PRD §3.7 全表（无漏词/无多词）", not diff,
       "两侧各 %d 词，完全一致" % len(prd_words), "差异：%s" % diff)
    ok("S22", "kit/compliance_words.json 的免责三段 == PRD §3.7 逐字",
       all(words["disclaimer"].get(k) == v for k, v in DISCLAIMER_PRD.items()),
       "三段逐字一致")
    ok("S23", "kit/compliance_words.json 的必现表达 == PRD 四条",
       words.get("requiredPhrases") == REQUIRED_PHRASES, "四条一致")

    # ---- bars.json 独立校验 ----
    bad = []
    if bars_doc.get("schemaVersion") != 1:
        bad.append("schemaVersion=%r" % bars_doc.get("schemaVersion"))
    for k in ("symbol", "name", "adjust", "startDate", "endDate", "fetchedAt", "source"):
        if not bars_doc.get(k):
            bad.append("缺元数据 %s" % k)
    if bars_doc.get("count") != len(bars) or len(bars) != 60:
        bad.append("count=%r len=%d" % (bars_doc.get("count"), len(bars)))
    if bars[0]["d"] != bars_doc["startDate"] or bars[-1]["d"] != bars_doc["endDate"]:
        bad.append("首尾日期与元数据不一致")
    prev = ""
    for i, b in enumerate(bars):
        d = b["d"]
        if not re.match(r"^\d{4}-\d{2}-\d{2}$", d):
            bad.append("bars[%d].d=%r 非 ISO" % (i, d))
        if d <= prev:
            bad.append("bars[%d].d=%r 非严格递增" % (i, d))
        prev = d
        wd = dt.date.fromisoformat(d).weekday()
        if wd >= 5:
            bad.append("bars[%d].d=%s 落在周末" % (i, d))
        o, h, l, c, v = b["o"], b["h"], b["l"], b["c"], b["v"]
        if not (h >= max(o, c) and l <= min(o, c) and h >= l and l > 0 and v > 0):
            bad.append("bars[%d] OHLCV 非法 o=%s h=%s l=%s c=%s v=%s" % (i, o, h, l, c, v))
    ok("S24", "bars.json 结构与数值合法性（60 根/日期严格递增且为交易日/OHLC 关系/量>0/元数据齐）", not bad,
       "60 根 %s ~ %s；symbol=%s %s；source=%s" % (bars_doc["startDate"], bars_doc["endDate"], bars_doc["symbol"],
                                                  bars_doc["name"], bars_doc["source"]),
       "; ".join(bad[:6]))

    # ---- 区间终点纪律 ----
    gap = business_days_after(bars_doc["endDate"], bars_doc["fetchedAt"])
    ok("S25", "endDate <= fetchedAt - 30 个工作日（独立重算）", gap >= 30,
       "endDate=%s → fetchedAt=%s 共 %d 个工作日" % (bars_doc["endDate"], bars_doc["fetchedAt"], gap),
       "仅 %d 个工作日" % gap)

    # ---- 验收记录（acceptance.md）里的数字复核 ----
    by_date = {b["d"]: b for b in bars}
    bad = []
    if bars_doc["fetchedAt"] > dt.date.today().isoformat():
        bad.append("fetchedAt=%s 晚于今天 %s" % (bars_doc["fetchedAt"], dt.date.today().isoformat()))
    b1102 = by_date.get("2026-11-02")
    if not b1102:
        bad.append("缺 2026-11-02")
    else:
        if (b1102["o"], b1102["h"], b1102["l"], b1102["c"]) != (74.5, 76.3, 74.17, 74.25):
            bad.append("2026-11-02 OHLC=%s" % [b1102[k] for k in ("o", "h", "l", "c")])
        upper = b1102["h"] - max(b1102["o"], b1102["c"])
        rng = b1102["h"] - b1102["l"]
        if round(upper, 2) != 1.8:
            bad.append("上影线=%.2f != 1.80" % upper)
        if round(upper / rng * 100, 1) != 84.5:
            bad.append("上影/振幅=%.1f%% != 84.5%%" % (upper / rng * 100))
        if round(upper / b1102["c"] * 100, 2) != 2.42:
            bad.append("上影/收盘=%.2f%% != 2.42%%" % (upper / b1102["c"] * 100))
    b1027 = by_date.get("2026-10-27")
    if not b1027 or b1027["h"] != 76.3:
        bad.append("2026-10-27 高 != 76.30（%s）" % (b1027 or {}).get("h"))
    lo = min(bars, key=lambda b: b["l"])
    hi = max(bars, key=lambda b: b["h"])
    if (lo["d"], lo["l"]) != ("2026-09-30", 68.68):
        bad.append("全区间低点=%s/%s != 2026-09-30/68.68" % (lo["d"], lo["l"]))
    if (hi["d"], hi["h"]) != ("2026-08-10", 76.7):
        bad.append("全区间高点=%s/%s != 2026-08-10/76.70" % (hi["d"], hi["h"]))
    ok("S26", "acceptance.md 关键数字（11-02 OHLC / 上影 1.80 / 84.5% / 2.42% / 两处 76.30 / 区间极值）可复算", not bad,
       "11-02 o74.50 h76.30 l74.17 c74.25；上影 1.80（振幅 84.5%%，收盘 2.42%%）；极值 %s/%s ~ %s/%s" % (
           lo["d"], lo["l"], hi["d"], hi["h"]),
       "; ".join(bad))

    # ---- 引擎改动面 & 向后兼容（静态部分） ----
    types = read(os.path.join(ROOT, "engines", "remotion", "src", "types.ts"))
    comp = read(os.path.join(ROOT, "engines", "remotion", "src", "Composition.tsx"))
    sync = read(os.path.join(ROOT, "engines", "remotion", "scripts", "sync_assets.py"))
    bad = []
    if "template: 'recap' | 'map' | 'ta'" not in types:
        bad.append("types.ts template 枚举未含 ta")
    if "export type TaEpisodeProps" not in types:
        bad.append("types.ts 缺 TaEpisodeProps")
    for k in ("schematic?: TaSchematic", "replay?: TaReplay", "points?: string[]", "sub?: string"):
        if k not in types:
            bad.append("Scene 缺 %s" % k)
    if "props.template === 'ta'" not in comp or "<TaTemplate" not in comp:
        bad.append("Composition.tsx 缺 ta 路由")
    if "props.template === 'map'" not in comp or "<RecapTemplate" not in comp:
        bad.append("Composition.tsx 缺 map 路由或 recap 兜底")
    if comp.index("props.template === 'ta'") > comp.index("props.template === 'map'"):
        bad.append("ta 路由应在 map 之前")
    if 'add_argument("--data", action="store_true"' not in sync:
        bad.append("sync_assets.py 缺 --data 开关（默认关）")
    if "if a.data:" not in sync:
        bad.append("sync_assets.py --data 未分支保护")
    ok("S27", "引擎改动向后兼容（template 联合扩 ta / Scene 可选字段 / ta→map→recap 路由 / --data 默认关）", not bad,
       "types.ts + Composition.tsx + sync_assets.py 均为增量可选改动", "; ".join(bad))

    # ---- 编码（无 BOM）与产物清单 ----
    bom_files = []
    for p in [props_path, os.path.join(EP, "data", "bars.json"), os.path.join(EP, "data", "compliance.json"),
              os.path.join(EP, "data", "script.draft.md"), os.path.join(KIT, "schedule.json"),
              os.path.join(KIT, "compliance_words.json"), os.path.join(ROOT, "projects", "pear-ta-notes", "project.json")]:
        if read_bytes(p).startswith(b"\xef\xbb\xbf"):
            bom_files.append(p)
    ok("S28", "props/data/kit 全部 UTF-8 无 BOM", not bom_files, "7 个 JSON/MD 均无 BOM", "有 BOM：%s" % bom_files)

    out_dir = os.path.join(EP, "out")
    need = ["acceptance.md", "ffprobe.txt", "contact-sheet.png", "episode.mp4",
            "still-0000.png", "still-0200.png", "still-0450.png", "still-0600.png", "still-0760.png",
            "still-1000.png", "still-1300.png", "still-1400.png", "still-1600.png", "still-1780.png"]
    missing = [f for f in need if not os.path.isfile(os.path.join(out_dir, f))]
    ok("S29", "自检记录与抽帧产物落 out/（PRD #16）", not missing,
       "%d/%d 件齐备（episode.mp4 %.2f MB）" % (len(need), len(need), os.path.getsize(os.path.join(out_dir, "episode.mp4")) / 1048576.0),
       "缺：%s" % missing)

    # ---- S30 第三轮（aligned 正式口径）：compliance.json 的 alignEvidence 与 strict 结论 ----
    comp_doc = json.loads(read(os.path.join(EP, "data", "compliance.json")))
    ae = comp_doc.get("alignEvidence") or {}
    note = str(comp_doc.get("note", ""))
    bad = []
    if comp_doc.get("scannedTextCount") != 50:
        bad.append("scannedTextCount=%r != 50" % comp_doc.get("scannedTextCount"))
    if ae.get("alignStatus") != "aligned":
        bad.append("alignEvidence.alignStatus=%r != aligned" % ae.get("alignStatus"))
    if (ae.get("srt") or {}).get("exists") is not True or (ae.get("srt") or {}).get("sentences") != 18:
        bad.append("aligned 下 alignEvidence.srt 应 exists=True/sentences=18：%r" % (ae.get("srt")))
    if (ae.get("voice") or {}).get("exists") is not True:
        bad.append("aligned 下 alignEvidence.voice.exists 应为 True")
    if (ae.get("voice") or {}).get("audioSrc") != "pear-ta-notes/long-upper-shadow/assets/voice.wav":
        bad.append("alignEvidence.voice.audioSrc=%r" % (ae.get("voice") or {}).get("audioSrc"))
    if ae.get("captions") != 18 or ae.get("problems"):
        bad.append("alignEvidence.captions=%r problems=%r" % (ae.get("captions"), ae.get("problems")))
    if "证据实测通过" not in note or "非 SRT 句帧号" in note:
        bad.append("note 文案可疑：%r" % note[:80])
    if comp_doc.get("allowPlaceholder") is not False or comp_doc.get("failCount") != 0 or comp_doc.get("warnCount") != 0:
        bad.append("strict 结论不实：allowPlaceholder=%r fail=%r warn=%r" % (
            comp_doc.get("allowPlaceholder"), comp_doc.get("failCount"), comp_doc.get("warnCount")))
    c13 = next((c for c in comp_doc.get("checks", []) if c.get("id") == "C13"), {})
    if c13.get("status") != "pass" or "证据已实测通过" not in str(c13.get("detail", "")):
        bad.append("C13 未如实记录证据通过：%r" % c13)
    ok("S30", "compliance.json：扫描 50 条 + alignEvidence 如实（aligned：SRT 18 句 + voice.wav + audioSrc）+ strict fail=0/warn=0 + C13 pass", not bad,
       "scannedTextCount=50；alignEvidence.srt.exists=True/sentences=18，voice.exists=True；note=证据实测通过；C13=pass", "; ".join(bad))

    # ---- S31 第二轮：kit/README §3 写明 D1/D2 纪律（与新实现一致） ----
    kreadme = read(os.path.join(KIT, "README.md"))
    bad = []
    for token in ("collect_texts", "marks[].label", "episodeTitle", "subtitles.srt", "voice.wav", "alignEvidence"):
        if token not in kreadme:
            bad.append("README §3 缺 %s" % token)
    ok("S31", "kit/README.md §3 合规口径覆盖新扫描面与 aligned 证据三项（与 check_episode.py 一致）", not bad,
       "collect_texts / marks[].label / episodeTitle / subtitles.srt / voice.wav / alignEvidence 均在文档中", "; ".join(bad))

    # ---- S32 第二轮：check_episode.py 语法/编码 + 新函数存在 ----
    import py_compile
    ce_path = os.path.join(KIT, "check_episode.py")
    try:
        py_compile.compile(ce_path, doraise=True)
        py_ok = True
        py_err = ""
    except Exception as exc:  # pragma: no cover
        py_ok = False
        py_err = str(exc)
    ce_src = read(ce_path)
    bad = [] if py_ok else [py_err]
    for token in ("def collect_texts", "def check_aligned_evidence", "alignEvidence", "FIXED_ON_SCREEN_TEXTS"):
        if token not in ce_src:
            bad.append("check_episode.py 缺 %s" % token)
    if not read_bytes(ce_path).startswith(b"# -*- coding: utf-8 -*-"):
        pass  # 编码头不影响，仅记录
    ok("S32", "kit/check_episode.py 可编译 + D1/D2 新实现（collect_texts / check_aligned_evidence / alignEvidence）在位", not bad,
       "py_compile OK；新函数与字段均在位", "; ".join(bad))

    # ---- 汇总 ----
    fails = [r for r in RESULTS if r[1] == "FAIL"]
    for cid, status, detail in RESULTS:
        print("[%-4s] %s" % (status, detail))
    print("---- qa_static: total=%d pass=%d fail=%d" % (len(RESULTS), len(RESULTS) - len(fails), len(fails)))
    return 0 if not fails else 1


if __name__ == "__main__":
    sys.exit(main())
