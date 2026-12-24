# -*- coding: utf-8 -*-
"""单期合规与一致性自检（唯一实现）-> 写 <期目录>/data/compliance.json；任一项 fail 则非 0 退出。

用法：
  python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --allow-placeholder
  python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --sync-next

--sync-next：从 kit/schedule.json 派生 props.isFinale / props.nextEpisode 并写回 props.json（不手写预告文案）。
--allow-placeholder：口播/配音尚未产出、alignStatus=placeholder 时放行（打印 warn），正式交付不得带此开关。
"""
from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))
KIT = os.path.join(ROOT, "projects", "pear-ta-notes", "kit")
SCHEDULE_PATH = os.path.join(KIT, "schedule.json")
WORDS_PATH = os.path.join(KIT, "compliance_words.json")

CANVAS = {"w": 1080, "h": 1920, "fps": 30}
DURATION = 1800
MAX_CAPTION_CHARS = 16
BARS_MIN, BARS_MAX = 40, 80
MIN_BUSINESS_DAYS = 30
STATIC_MIN, STATIC_MAX = 30, 120
SCENE_IDS = {"s-title", "s-schematic", "s-replay", "s-keypoints", "s-finale"}
SCHEMATIC_NOTE = "示意 · 非统计口径"
ISO_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HEX_RE = re.compile(r"#[0-9A-Fa-f]{6}\b")
ABS_PATH_RE = re.compile(r"(?:[A-Za-z]:[\\/]|^/|\\\\[A-Za-z])")
COLOR_KEY_RE = re.compile(r"(color|colour|fill|stroke|hex|background|bg)", re.IGNORECASE)
SRT_TIME_RE = re.compile(r"(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})")

# ta 模板源码里写死、但同样会上屏的文案常量（与 templates/ta/*.tsx 保持一致），C11 一并扫。
FIXED_ON_SCREEN_TEXTS = [
    ("template.fixed.placeholderNote", "字幕为草稿占位 · 待接 SRT 后重出"),
    ("template.fixed.finaleTitle", "下一期正在路上 · 你点题我来做"),
    ("template.fixed.followNext", "关注 · 下期继续"),
    ("template.fixed.followFinale", "关注 · 你点题我来做"),
    ("template.fixed.schematicFallbackNote", "示意 · 非统计口径"),
    ("template.fixed.nextLabel", "下期 ·"),
    ("template.fixed.finaleNextLabel", "NEXT"),
]


def resolve_episode(arg: str) -> str:
    cand = os.path.abspath(arg)
    if os.path.isdir(cand):
        return cand
    cand2 = os.path.join(ROOT, arg)
    if os.path.isdir(cand2):
        return cand2
    raise SystemExit("找不到期目录：%s" % arg)


def n_chars(text: str) -> int:
    return len("".join(str(text).split()))


def business_days_after(start_iso: str, end_iso: str) -> int:
    a = dt.date.fromisoformat(start_iso)
    b = dt.date.fromisoformat(end_iso)
    if b <= a:
        return 0
    n = 0
    cur = a + dt.timedelta(days=1)
    while cur <= b:
        if cur.weekday() < 5:
            n += 1
        cur += dt.timedelta(days=1)
    return n


def collect_texts(props: dict) -> list[tuple[str, str]]:
    """全部会上屏 / 会上口播的文本（C11 / C12 / C13 / C17 的统一扫描清单）。

    覆盖 ta 模板真正渲染的每一处文本字段：
      episodeTitle、brand、captions[].text、scene.headline/sub、points[]、
      schematic.note / steps[].label / marks[].label、
      replay.name / symbol / paramLabel / markers[].label、
      nextEpisode.title / screenText / voiceHook、disclaimer 三段、
      以及模板源码里写死的上屏常量（FIXED_ON_SCREEN_TEXTS）。
    """
    out: list[tuple[str, str]] = []
    for key in ("episodeTitle", "brand"):
        if props.get(key):
            out.append((key, str(props[key])))
    for i, c in enumerate(props.get("captions") or []):
        out.append(("captions[%d]" % i, str(c.get("text", ""))))
    for i, s in enumerate(props.get("scenes") or []):
        if s.get("headline"):
            out.append(("scenes[%d].headline" % i, str(s["headline"])))
        if s.get("sub"):
            out.append(("scenes[%d].sub" % i, str(s["sub"])))
        for j, p in enumerate(s.get("points") or []):
            out.append(("scenes[%d].points[%d]" % (i, j), str(p)))
        sch = s.get("schematic") or {}
        if sch.get("note"):
            out.append(("scenes[%d].schematic.note" % i, str(sch["note"])))
        for j, st in enumerate(sch.get("steps") or []):
            if st.get("label"):
                out.append(("scenes[%d].schematic.steps[%d].label" % (i, j), str(st["label"])))
        for j, m in enumerate(sch.get("marks") or []):
            if m.get("label"):
                out.append(("scenes[%d].schematic.marks[%d].label" % (i, j), str(m["label"])))
        rp = s.get("replay") or {}
        for key in ("name", "symbol", "paramLabel"):
            if rp.get(key):
                out.append(("scenes[%d].replay.%s" % (i, key), str(rp[key])))
        for j, m in enumerate(rp.get("markers") or []):
            if m.get("label"):
                out.append(("scenes[%d].replay.markers[%d].label" % (i, j), str(m["label"])))
    nxt = props.get("nextEpisode")
    if isinstance(nxt, dict):
        for key in ("title", "screenText", "voiceHook"):
            if nxt.get(key):
                out.append(("nextEpisode.%s" % key, str(nxt[key])))
    disc = props.get("disclaimer") or {}
    for key in ("persistent", "finaleCard", "dataSourceLabel"):
        out.append(("disclaimer.%s" % key, str(disc.get(key, ""))))
    out.extend(FIXED_ON_SCREEN_TEXTS)
    return out


def walk_keys(obj, path="") -> list[tuple[str, str]]:
    """递归收集 (路径, 键/值) 以便扫描色值字面量"""
    hits: list[tuple[str, str]] = []
    if isinstance(obj, dict):
        for k, v in obj.items():
            p = "%s.%s" % (path, k) if path else str(k)
            hits.append((p, "key:" + str(k)))
            hits.extend(walk_keys(v, p))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            hits.extend(walk_keys(v, "%s[%d]" % (path, i)))
    elif isinstance(obj, str):
        hits.append((path, "val:" + obj))
    return hits


def main() -> int:
    ap = argparse.ArgumentParser(description="单期合规与一致性自检")
    ap.add_argument("episode", help="期目录")
    ap.add_argument("--allow-placeholder", action="store_true", help="允许 alignStatus=placeholder（正式交付不得带）")
    ap.add_argument("--sync-next", action="store_true", help="从 schedule.json 派生 isFinale/nextEpisode 并写回 props.json")
    a = ap.parse_args()

    ep = resolve_episode(a.episode)
    props_path = os.path.join(ep, "props.json")
    if not os.path.isfile(props_path):
        raise SystemExit("找不到 props.json：%s" % props_path)
    with open(props_path, "r", encoding="utf-8") as f:
        props = json.load(f)
    with open(SCHEDULE_PATH, "r", encoding="utf-8") as f:
        schedule = json.load(f)
    with open(WORDS_PATH, "r", encoding="utf-8") as f:
        words = json.load(f)

    items = schedule["items"]
    total = int(schedule["total"])
    no = int(props.get("episodeNo", 0) or 0)

    # ---- --sync-next：预告文案不手写，从排期表派生 ----
    if a.sync_next:
        if not (1 <= no <= total):
            raise SystemExit("episodeNo 非法：%s" % no)
        item = items[no - 1]
        props["isFinale"] = bool(item["isFinale"])
        if item["isFinale"]:
            props["nextEpisode"] = None
        else:
            if no >= total:
                raise SystemExit("episodeNo=%d 已是末位，排期表却未标 isFinale" % no)
            nxt = items[no]
            props["nextEpisode"] = {
                "no": no + 1,
                "title": nxt["title"],
                "slug": nxt["slug"],
                "voiceHook": nxt["teaser"],
                "screenText": "下期 · " + nxt["title"],
            }
        with open(props_path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(props, f, ensure_ascii=False, indent=2)
            f.write("\n")
        print("[sync-next] isFinale=%s nextEpisode=%s" % (
            props["isFinale"], (props["nextEpisode"] or {}).get("slug")))

    results: list[dict] = []

    def add(cid: str, name: str, status: str, detail: str) -> None:
        results.append({"id": cid, "name": name, "status": status, "detail": detail})

    def ok(cid: str, name: str, cond: bool, ok_detail: str = "", fail_detail: str = "") -> bool:
        add(cid, name, "pass" if cond else "fail", ok_detail if cond else fail_detail)
        return bool(cond)

    # ---------- C01 基础规格 ----------
    spec_bad = []
    if props.get("template") != "ta":
        spec_bad.append("template=%r != 'ta'" % props.get("template"))
    if props.get("projectId") != "pear-ta-notes":
        spec_bad.append("projectId=%r" % props.get("projectId"))
    if props.get("brand") != "梨子的技术笔记":
        spec_bad.append("brand=%r != '梨子的技术笔记'" % props.get("brand"))
    if props.get("fps") != CANVAS["fps"]:
        spec_bad.append("fps=%r" % props.get("fps"))
    if props.get("width") != CANVAS["w"] or props.get("height") != CANVAS["h"]:
        spec_bad.append("size=%sx%s" % (props.get("width"), props.get("height")))
    if props.get("durationInFrames") != DURATION:
        spec_bad.append("durationInFrames=%r" % props.get("durationInFrames"))
    if not props.get("theme") or props.get("theme") == "aurora":
        spec_bad.append("theme=%r（aurora 为骨架主题，不可渲染）" % props.get("theme"))
    ok("C01", "基础规格（template/theme/brand/规格）", not spec_bad,
       "OK: template=ta, theme=%s, %dx%d@%d, %d 帧" % (
           props.get("theme"), props.get("width"), props.get("height"), props.get("fps"), props.get("durationInFrames")),
       "; ".join(spec_bad))

    # ---------- C02 期号 / 排期一致 ----------
    bad = []
    slug = str(props.get("slug", ""))
    if props.get("date") != slug:
        bad.append("date=%r != slug=%r" % (props.get("date"), slug))
    if props.get("episodeTotal") != total:
        bad.append("episodeTotal=%r != schedule.total=%d" % (props.get("episodeTotal"), total))
    if not (1 <= no <= total):
        bad.append("episodeNo=%r 越界" % no)
    else:
        if schedule["order"][no - 1] != slug:
            bad.append("schedule.order[%d]=%r != slug=%r" % (no - 1, schedule["order"][no - 1], slug))
        if items[no - 1]["slug"] != slug:
            bad.append("items[%d].slug=%r != slug=%r" % (no - 1, items[no - 1]["slug"], slug))
        if items[no - 1]["no"] != no:
            bad.append("items[%d].no=%r != %d" % (no - 1, items[no - 1]["no"], no))
    ok("C02", "期号与排期表逐字一致", not bad, "OK: EP%02d %s" % (no, slug), "; ".join(bad))

    # ---------- C03 场景连续性 ----------
    scenes = props.get("scenes") or []
    bad = []
    if not scenes:
        bad.append("scenes 为空")
    else:
        if scenes[0].get("fromFrame") != 0:
            bad.append("首段 fromFrame=%r != 0" % scenes[0].get("fromFrame"))
        if scenes[-1].get("toFrame") != DURATION:
            bad.append("末段 toFrame=%r != %d" % (scenes[-1].get("toFrame"), DURATION))
        for i, s in enumerate(scenes):
            if not isinstance(s.get("fromFrame"), int) or not isinstance(s.get("toFrame"), int):
                bad.append("scenes[%d] 缺整数 fromFrame/toFrame" % i)
            elif s["toFrame"] <= s["fromFrame"]:
                bad.append("scenes[%d] 时长为 0（%d..%d）" % (i, s["fromFrame"], s["toFrame"]))
            if i > 0 and s.get("fromFrame") != scenes[i - 1].get("toFrame"):
                bad.append("scenes[%d].fromFrame=%r != scenes[%d].toFrame=%r" % (
                    i, s.get("fromFrame"), i - 1, scenes[i - 1].get("toFrame")))
        types = [s.get("type") for s in scenes]
        for need in ("ta.schematic", "ta.replay"):
            if need not in types:
                bad.append("缺场景类型 %s" % need)
    ok("C03", "场景首尾相接（首 0 / 尾 %d / 零空隙零重叠 / 含示意与回放）" % DURATION, not bad,
       "OK: %d 段 %s" % (len(scenes), [s.get("type") for s in scenes]), "; ".join(bad))

    # ---------- C04 场景 id 命名 ----------
    ids = [s.get("id") for s in scenes]
    bad = []
    if len(set(ids)) != len(ids):
        bad.append("场景 id 有重复：%s" % ids)
    for i in ids:
        if i not in SCENE_IDS:
            bad.append("场景 id=%r 不在允许集合 %s" % (i, sorted(SCENE_IDS)))
    ok("C04", "场景 id 命名（s-title/s-schematic/s-replay/s-keypoints/s-finale）", not bad, "OK: %s" % ids,
       "; ".join(bad))

    # ---------- C05 示意段 steps 连续性与声明 ----------
    bad = []
    sch_scenes = [s for s in scenes if s.get("type") == "ta.schematic"]
    if not sch_scenes:
        bad.append("无 ta.schematic 场景")
    for s in sch_scenes:
        sch = s.get("schematic") or {}
        steps = sch.get("steps") or []
        if not (2 <= len(steps) <= 4):
            bad.append("steps 数量=%d（要求 2–4）" % len(steps))
        if steps:
            if steps[0].get("fromFrame") != s.get("fromFrame"):
                bad.append("steps[0].fromFrame=%r != scene.fromFrame=%r" % (
                    steps[0].get("fromFrame"), s.get("fromFrame")))
            if steps[-1].get("toFrame") != s.get("toFrame"):
                bad.append("steps[-1].toFrame=%r != scene.toFrame=%r" % (
                    steps[-1].get("toFrame"), s.get("toFrame")))
            for i in range(1, len(steps)):
                if steps[i].get("fromFrame") != steps[i - 1].get("toFrame"):
                    bad.append("steps[%d].fromFrame=%r != steps[%d].toFrame=%r" % (
                        i, steps[i].get("fromFrame"), i - 1, steps[i - 1].get("toFrame")))
            for i, st in enumerate(steps):
                for j, it in enumerate(st.get("items") or []):
                    if "kind" not in it:
                        bad.append("steps[%d].items[%d] 缺 kind" % (i, j))
        if sch.get("note") != SCHEMATIC_NOTE:
            bad.append("schematic.note=%r 必须逐字为 %r" % (sch.get("note"), SCHEMATIC_NOTE))
        for k, m in enumerate(sch.get("marks") or []):
            f = m.get("fromFrame")
            if not isinstance(f, int) or f < (s.get("fromFrame") or 0) or f > (s.get("toFrame") or 0):
                bad.append("marks[%d].fromFrame=%r 超出场景区间" % (k, f))
        sc = sch.get("scale") or {}
        if not (isinstance(sc.get("priceMin"), (int, float)) and isinstance(sc.get("priceMax"), (int, float))
                and sc["priceMax"] > sc["priceMin"]):
            bad.append("schematic.scale 非法：%r" % sc)
    ok("C05", "示意段 steps 覆盖场景区间 + 声明逐字 + 标注帧在区间内", not bad,
       "OK: %d 个示意场景" % len(sch_scenes), "; ".join(bad))

    # ---------- C06 字幕连续性 / 字数 ----------
    caps = props.get("captions") or []
    bad = []
    if not caps:
        bad.append("captions 为空")
    else:
        if caps[0].get("fromFrame") != 0:
            bad.append("首句 fromFrame=%r != 0" % caps[0].get("fromFrame"))
        for i, c in enumerate(caps):
            if not isinstance(c.get("fromFrame"), int) or not isinstance(c.get("toFrame"), int):
                bad.append("captions[%d] 缺整数帧号" % i)
                continue
            if c["toFrame"] <= c["fromFrame"]:
                bad.append("captions[%d] 帧区间非法 %d..%d" % (i, c["fromFrame"], c["toFrame"]))
            if i > 0 and c["fromFrame"] != caps[i - 1].get("toFrame"):
                bad.append("captions[%d].fromFrame=%r != 上句 toFrame=%r（须零重叠相接）" % (
                    i, c.get("fromFrame"), caps[i - 1].get("toFrame")))
            if n_chars(c.get("text", "")) > MAX_CAPTION_CHARS:
                bad.append("captions[%d] %d 字 > %d：「%s」" % (
                    i, n_chars(c.get("text", "")), MAX_CAPTION_CHARS, c.get("text")))
    ok("C06", "字幕零重叠相接 / 首句 0 起 / 每句 <=16 字", not bad,
       "OK: %d 句，末句 toFrame=%s" % (len(caps), caps[-1].get("toFrame") if caps else None), "; ".join(bad))

    # ---------- C07 片尾静帧窗口 ----------
    last_to = caps[-1].get("toFrame") if caps else 0
    window = DURATION - int(last_to or 0)
    if window < STATIC_MIN:
        add("C07", "片尾静帧窗口（2s 资料卡）", "fail",
            "静帧窗口=%d 帧 < %d（须保留片尾静帧；口播不应讲到最后一帧）" % (window, STATIC_MIN))
    elif window > STATIC_MAX:
        add("C07", "片尾静帧窗口（2s 资料卡）", "warn",
            "静帧窗口=%d 帧 > %d，片尾静帧过长（建议 ~60 帧）" % (window, STATIC_MAX))
    else:
        add("C07", "片尾静帧窗口（2s 资料卡）", "pass", "OK: 静帧 %d 帧（%.1fs）" % (window, window / CANVAS["fps"]))

    # ---------- C08 bars.json 完整性 ----------
    bars_path = os.path.join(ep, "data", "bars.json")
    bars_doc = None
    bad = []
    if not os.path.isfile(bars_path):
        bad.append("缺 data/bars.json")
    else:
        with open(bars_path, "r", encoding="utf-8") as f:
            bars_doc = json.load(f)
        bars = bars_doc.get("bars") or []
        if bars_doc.get("schemaVersion") != 1:
            bad.append("schemaVersion=%r" % bars_doc.get("schemaVersion"))
        if bars_doc.get("adjust") != "qfq":
            bad.append("adjust=%r != 'qfq'" % bars_doc.get("adjust"))
        if bars_doc.get("count") != len(bars):
            bad.append("count=%r != len(bars)=%d" % (bars_doc.get("count"), len(bars)))
        if not (BARS_MIN <= len(bars) <= BARS_MAX):
            bad.append("根数=%d 不在 %d–%d" % (len(bars), BARS_MIN, BARS_MAX))
        for key in ("symbol", "name", "startDate", "endDate", "fetchedAt", "source"):
            if not bars_doc.get(key):
                bad.append("缺 %s" % key)
        for key in ("startDate", "endDate", "fetchedAt"):
            v = str(bars_doc.get(key, ""))
            if not ISO_RE.match(v):
                bad.append("%s=%r 不是 ISO 8601" % (key, v))
        if bars:
            if bars[0].get("d") != bars_doc.get("startDate"):
                bad.append("bars[0].d=%r != startDate=%r" % (bars[0].get("d"), bars_doc.get("startDate")))
            if bars[-1].get("d") != bars_doc.get("endDate"):
                bad.append("bars[-1].d=%r != endDate=%r" % (bars[-1].get("d"), bars_doc.get("endDate")))
            prev = ""
            for i, b in enumerate(bars):
                d = str(b.get("d", ""))
                if not ISO_RE.match(d):
                    bad.append("bars[%d].d=%r 不是 ISO 8601" % (i, d))
                    continue
                if d <= prev:
                    bad.append("bars[%d].d=%s 非严格递增" % (i, d))
                prev = d
                try:
                    o, h, l, c_, v = float(b["o"]), float(b["h"]), float(b["l"]), float(b["c"]), float(b["v"])
                except Exception:
                    bad.append("bars[%d] 缺 o/h/l/c/v" % i)
                    continue
                if h < max(o, c_) or l > min(o, c_) or h < l:
                    bad.append("bars[%d] OHLC 关系非法" % i)
                if v < 0:
                    bad.append("bars[%d] 成交量为负" % i)
    ok("C08", "data/bars.json 完整性（schema/根数 40–80/日期递增/OHLC 合法/前复权）", not bad,
       "OK: %d 根 %s~%s" % (len((bars_doc or {}).get("bars") or []), (bars_doc or {}).get("startDate"),
                            (bars_doc or {}).get("endDate")), "; ".join(bad))

    # ---------- C09 区间终点纪律 ----------
    if bars_doc and ISO_RE.match(str(bars_doc.get("endDate", ""))) and ISO_RE.match(str(bars_doc.get("fetchedAt", ""))):
        gap = business_days_after(str(bars_doc["endDate"]), str(bars_doc["fetchedAt"]))
        ok("C09", "区间终点 <= fetchedAt - 30 个工作日", gap >= MIN_BUSINESS_DAYS,
           "OK: endDate=%s 距 fetchedAt=%s %d 个工作日" % (bars_doc["endDate"], bars_doc["fetchedAt"], gap),
           "endDate=%s 距 fetchedAt=%s 仅 %d 个工作日（要求 >= %d）" % (
               bars_doc["endDate"], bars_doc["fetchedAt"], gap, MIN_BUSINESS_DAYS))
    else:
        add("C09", "区间终点 <= fetchedAt - 30 个工作日", "fail", "bars.json 缺合法 endDate/fetchedAt")

    # ---------- C10 replay 与 bars 三元一致 + markers ----------
    bad = []
    rep_scenes = [s for s in scenes if s.get("type") == "ta.replay"]
    if not rep_scenes:
        bad.append("无 ta.replay 场景")
    for s in rep_scenes:
        rp = s.get("replay") or {}
        if bars_doc:
            for key in ("symbol", "name", "adjust", "startDate", "endDate"):
                if str(rp.get(key, "")) != str(bars_doc.get(key, "")):
                    bad.append("replay.%s=%r != bars.%s=%r" % (key, rp.get(key), key, bars_doc.get(key)))
        if rp.get("dataFile") != "data/bars.json":
            bad.append("replay.dataFile=%r != 'data/bars.json'" % rp.get("dataFile"))
        mk = rp.get("markers") or []
        if not (1 <= len(mk) <= 2):
            bad.append("replay.markers 数量=%d（P0-7 要求 1–2 个）" % len(mk))
        dates = {b.get("d") for b in ((bars_doc or {}).get("bars") or [])}
        for i, m in enumerate(mk):
            if m.get("date") not in dates:
                bad.append("markers[%d].date=%r 不在 bars[].d 中" % (i, m.get("date")))
            if not m.get("label"):
                bad.append("markers[%d] 缺 label" % i)
    ok("C10", "replay 与 bars.json 三元一致 + markers 真实命中", not bad,
       "OK: %d 个回放场景" % len(rep_scenes), "; ".join(bad))

    # ---------- C11 避雷词 A 类 ----------
    texts = collect_texts(props)
    hits = []
    for cat in words["forbiddenA"]:
        for w in cat["words"]:
            for where, text in texts:
                if w in text:
                    hits.append({"word": w, "category": cat["category"], "where": where, "text": text})
    ok("C11", "A 类避雷词命中数 = 0", not hits, "OK: 0 命中（扫描 %d 条上屏文本）" % len(texts),
       "命中 %d 处：%s" % (len(hits), hits[:5]))

    # ---------- C12 必现合规表达 ----------
    missing = []
    counts = {}
    for phrase in words["requiredPhrases"]:
        n = sum(1 for _, t in texts if phrase in t)
        counts[phrase] = n
        if n < 1:
            missing.append(phrase)
    ok("C12", "必现合规表达各 >=1 次", not missing,
       "OK: %s" % counts, "缺：%s（实际计数 %s）" % (missing, counts))

    # ---------- C13 对齐状态（证据校验：不采信 props 自证标记） ----------
    # placeholder -> 仅 --allow-placeholder 放行（warn），否则 FAIL；
    # aligned     -> 必须同时具备三项硬证据，否则 FAIL：
    #                ① data/subtitles.srt 存在且可解析；
    #                ② SRT 句数 == captions 句数，且逐句 fromFrame/toFrame 与 SRT 换算（×fps）误差 <= 1 帧；
    #                ③ assets/voice.wav 存在，且 props.audioSrc 非空、无绝对路径、指向本期 assets。
    align = props.get("alignStatus")
    C13_NAME = "alignStatus 纪律（未接 SRT 不得声称对齐；aligned 须有 SRT + 配音证据）"
    claims_aligned = any("已对齐" in t for _, t in texts)
    align_evidence: dict = {
        "alignStatus": align,
        "srt": {"path": "data/subtitles.srt", "exists": os.path.isfile(os.path.join(ep, "data", "subtitles.srt"))},
        "voice": {"path": "assets/voice.wav", "exists": os.path.isfile(os.path.join(ep, "assets", "voice.wav"))},
        "problems": [],
    }

    def check_aligned_evidence() -> list[str]:
        """aligned 的三项硬证据核对，返回问题清单（空 = 证据齐全）。"""
        problems: list[str] = []
        caps = props.get("captions") or []
        fps = int(props.get("fps") or 30)
        srt_path = os.path.join(ep, "data", "subtitles.srt")
        rows: list[dict] = []
        if not os.path.isfile(srt_path):
            problems.append("缺 data/subtitles.srt（无 SRT 不得 aligned）")
        else:
            with open(srt_path, "r", encoding="utf-8-sig") as f:
                raw = f.read().replace("\r\n", "\n").replace("\r", "\n")
            for blk in [b.strip() for b in re.split(r"\n\s*\n", raw) if b.strip()]:
                m = None
                for ln in blk.split("\n"):
                    m = SRT_TIME_RE.search(ln)
                    if m:
                        break
                if not m:
                    continue
                h1, mi1, s1, ms1, h2, mi2, s2, ms2 = m.groups()
                rows.append({
                    "startMs": int(h1) * 3600000 + int(mi1) * 60000 + int(s1) * 1000 + int(ms1.ljust(3, "0")[:3]),
                    "endMs": int(h2) * 3600000 + int(mi2) * 60000 + int(s2) * 1000 + int(ms2.ljust(3, "0")[:3]),
                })
            align_evidence["srt"]["sentences"] = len(rows)
            if not rows:
                problems.append("data/subtitles.srt 解析后 0 句")
            elif len(rows) != len(caps):
                problems.append("SRT 句数 %d != captions 句数 %d" % (len(rows), len(caps)))
            else:
                for i, (r, cap) in enumerate(zip(rows, caps)):
                    ef0 = int(round(r["startMs"] / 1000.0 * fps))
                    ef1 = int(round(r["endMs"] / 1000.0 * fps))
                    af0 = cap.get("fromFrame")
                    af1 = cap.get("toFrame")
                    if not isinstance(af0, int) or not isinstance(af1, int):
                        problems.append("captions[%d] 缺整数 fromFrame/toFrame" % i)
                    elif abs(ef0 - af0) > 1 or abs(ef1 - af1) > 1:
                        problems.append("captions[%d] 帧号 %s..%s 与 SRT 换算 %d..%d 相差 >1 帧" % (
                            i, af0, af1, ef0, ef1))
        audio = str(props.get("audioSrc") or "")
        align_evidence["voice"]["audioSrc"] = audio
        if not os.path.isfile(os.path.join(ep, "assets", "voice.wav")):
            problems.append("缺 assets/voice.wav（无配音不得 aligned）")
        if not audio:
            problems.append("props.audioSrc 为空")
        elif ABS_PATH_RE.search(audio):
            problems.append("props.audioSrc 含绝对路径：%r" % audio)
        else:
            expect_prefix = "%s/%s/assets/" % (props.get("projectId") or "", slug)
            if not audio.startswith(expect_prefix) or not audio.endswith(".wav"):
                problems.append("props.audioSrc=%r 未指向本期 assets（应形如 %svoice.wav）" % (audio, expect_prefix))
        align_evidence["captions"] = len(props.get("captions") or [])
        return problems

    if align not in ("aligned", "placeholder"):
        align_evidence["problems"] = ["alignStatus=%r 非法（只允许 aligned / placeholder）" % align]
        add("C13", C13_NAME, "fail", align_evidence["problems"][0])
    elif align == "placeholder":
        if claims_aligned:
            align_evidence["problems"] = ["文本中出现对齐声称字样"]
            add("C13", C13_NAME, "fail",
                "alignStatus=placeholder 但文本中出现对齐声称字样，已拦截（未接 SRT 不得声称对齐）")
        elif a.allow_placeholder:
            add("C13", C13_NAME, "warn",
                "alignStatus=placeholder：口播/配音/字幕尚未接 SRT（本次带 --allow-placeholder 放行）；"
                "正式交付前须出 SRT+voice.wav，用 make_captions.py --srt 重出并改为 aligned")
        else:
            align_evidence["problems"] = ["alignStatus=placeholder 且未带 --allow-placeholder"]
            add("C13", C13_NAME, "fail",
                "alignStatus=placeholder：口播/配音/字幕尚未接 SRT；正式交付不得带 --allow-placeholder，"
                "需先出 SRT 并重出 captions")
    else:  # aligned
        problems = check_aligned_evidence()
        align_evidence["problems"] = problems
        if problems:
            add("C13", C13_NAME, "fail", "alignStatus=aligned 但证据不足：" + "；".join(problems[:6]))
        elif claims_aligned:
            add("C13", C13_NAME, "pass", "OK: aligned，证据已实测通过")
        else:
            add("C13", C13_NAME, "pass",
                "OK: aligned，证据已实测通过（SRT 句数与 captions 一致、逐句帧号误差 <=1 帧、"
                "assets/voice.wav 存在、audioSrc 指向本期 assets）")

    # ---------- C14 排期 / 预告一致性 ----------
    bad = []
    nxt = props.get("nextEpisode")
    if 1 <= no <= total:
        item = items[no - 1]
        is_finale = bool(props.get("isFinale"))
        if is_finale != bool(item["isFinale"]):
            bad.append("isFinale=%r != schedule.items[%d].isFinale=%r" % (is_finale, no - 1, item["isFinale"]))
        if is_finale != (no == total):
            bad.append("isFinale=%r 与 episodeNo==total 不一致" % is_finale)
        if is_finale != (nxt is None):
            bad.append("isFinale=%r 与 nextEpisode=%r 不一致（isFinale 必须 <-> nextEpisode=null）"
                       % (is_finale, nxt is not None and nxt.get("slug")))
        if not is_finale:
            if not isinstance(nxt, dict):
                bad.append("非收口期必须给 nextEpisode")
            else:
                if nxt.get("no") != no + 1:
                    bad.append("nextEpisode.no=%r != %d" % (nxt.get("no"), no + 1))
                if no >= total:
                    bad.append("episodeNo=%d 已到末位，不能再指向下一期" % no)
                else:
                    ref = items[no]
                    if nxt.get("slug") != ref["slug"]:
                        bad.append("nextEpisode.slug=%r != schedule.items[%d].slug=%r" % (
                            nxt.get("slug"), no, ref["slug"]))
                    if nxt.get("title") != ref["title"]:
                        bad.append("nextEpisode.title=%r 与排期表下一期标题不逐字一致：%r" % (
                            nxt.get("title"), ref["title"]))
                    if nxt.get("screenText") != "下期 · " + ref["title"]:
                        bad.append("nextEpisode.screenText=%r != '下期 · %s'" % (
                            nxt.get("screenText"), ref["title"]))
                    if nxt.get("voiceHook") != ref["teaser"]:
                        bad.append("nextEpisode.voiceHook 与 schedule.items[%d].teaser 不逐字一致" % no)
    ok("C14", "isFinale/nextEpisode 与排期表逐字一致", not bad,
       "OK: %s" % ("isFinale 收口期" if props.get("isFinale") else "下期 -> %s" % (nxt or {}).get("slug")),
       "; ".join(bad))

    # ---------- C15 收口期禁「下期讲」 ----------
    bad = []
    if props.get("isFinale"):
        for where, text in texts:
            if "下期讲" in text:
                bad.append("%s 出现『下期讲』：%s" % (where, text))
    ok("C15", "isFinale=true 时全文不得出现「下期讲」", not bad,
       "OK: %s" % ("收口期未出现" if props.get("isFinale") else "非收口期，不适用（已跳过）"), "; ".join(bad))

    # ---------- C16 插队校验（上一期预告必须指向本期） ----------
    prev_slug = schedule["order"][no - 2] if no >= 2 else None
    if not prev_slug:
        add("C16", "插队校验（上一期预告指向本期）", "skip", "本期是首批开篇，无上一期")
    else:
        prev_props = os.path.join(os.path.dirname(ep), prev_slug, "props.json")
        if not os.path.isfile(prev_props):
            add("C16", "插队校验（上一期预告指向本期）", "skip",
                "上一期 %s 尚未建期（%s 不存在），无法比对" % (prev_slug, prev_props))
        else:
            with open(prev_props, "r", encoding="utf-8") as f:
                prev = json.load(f)
            pnext = prev.get("nextEpisode") or {}
            if pnext.get("slug") != slug:
                add("C16", "插队校验（上一期预告指向本期）", "fail",
                    "上一期 %s 的 nextEpisode.slug=%r != 本期 %r —— 需重录上一期预告并重渲染上一期"
                    % (prev_slug, pnext.get("slug"), slug))
            else:
                add("C16", "插队校验（上一期预告指向本期）", "pass", "OK: %s -> %s" % (prev_slug, slug))

    # ---------- C17 时间副词（现在/当下/目前） ----------
    # 注：「今天讲…」是 PRD §3.8 的 S0 开场句式（讲本期），不算行情时间副词；
    #     「今天大盘」这类当下行情表述已由 C11（A 类避雷词）拦截。
    hits = []
    for word in ("目前", "现在", "当下"):
        for where, text in texts:
            if word in text:
                hits.append({"word": word, "where": where, "text": text})
    ok("C17", "不出现当下行情类时间副词（目前/现在/当下）", not hits,
       "OK: 0 命中", "命中：%s" % hits[:6])

    # ---------- C18 免责文案逐字 ----------
    bad = []
    disc = props.get("disclaimer") or {}
    for key in ("persistent", "finaleCard", "dataSourceLabel"):
        expect = words["disclaimer"][key]
        if disc.get(key) != expect:
            bad.append("disclaimer.%s 与 kit/compliance_words.json 不逐字一致" % key)
    ok("C18", "免责文案逐字取自合规词表", not bad, "OK: persistent/finaleCard/dataSourceLabel 逐字一致",
       "; ".join(bad))

    # ---------- C19 数据里不得出现色值 / 示意色值纪律 ----------
    hits = []
    for path, s in walk_keys(props.get("scenes") or []):
        if s.startswith("key:") and COLOR_KEY_RE.search(s[4:]):
            hits.append("%s 出现颜色字段" % path)
        elif s.startswith("val:") and (HEX_RE.search(s[4:]) or "rgb(" in s[4:]):
            hits.append("%s 出现色值字面量" % path)
    ok("C19", "示意图元数据无色值字段（颜色由代码 kind 决定）", not hits, "OK: 0 命中", "; ".join(hits[:5]))

    # ---------- C20 props 无绝对路径 ----------
    hits = []
    for path, s in walk_keys(props):
        if s.startswith("val:"):
            v = s[4:]
            if ABS_PATH_RE.search(v) or v.startswith("file:"):
                hits.append("%s=%r" % (path, v))
    ok("C20", "props.json 无绝对路径", not hits, "OK: 0 命中", "命中：%s" % hits[:5])

    failed = [r for r in results if r["status"] == "fail"]
    warned = [r for r in results if r["status"] == "warn"]

    # 明确写清合规扫描事实（A 类命中全文列表 + 扫描范围条数）
    a_hits = []
    for cat in words["forbiddenA"]:
        for w in cat["words"]:
            for where, text in texts:
                if w in text:
                    a_hits.append({"word": w, "category": cat["category"], "where": where})

    # compliance 记录里的对齐结论必须由证据支撑：placeholder 如实写 placeholder，aligned 写实测核对结果
    if props.get("alignStatus") == "aligned" and not align_evidence.get("problems"):
        align_note = (
            "alignStatus=aligned，证据实测通过：data/subtitles.srt 与 captions 同句数、"
            "逐句起止帧号误差 <=1 帧、assets/voice.wav 存在、audioSrc 指向本期 assets"
        )
    elif props.get("alignStatus") == "aligned":
        align_note = (
            "alignStatus=aligned 但证据不足（%s）：切点不可视为 SRT 句帧号，须补齐证据后重跑"
            % "；".join(align_evidence.get("problems") or [])[:300]
        )
    else:
        align_note = (
            "alignStatus=placeholder（口播稿/配音尚未产出；切点由 make_captions.py --draft 按字数估算，"
            "非 SRT 句帧号）；接 SRT 后必须重出 captions 并去掉 --allow-placeholder 再交付"
        )

    summary = {
        "schemaVersion": 1,
        "episode": slug,
        "episodeNo": no,
        "alignStatus": props.get("alignStatus"),
        "alignEvidence": align_evidence,
        "allowPlaceholder": bool(a.allow_placeholder),
        "passed": not failed,
        "failCount": len(failed),
        "warnCount": len(warned),
        "scannedTextCount": len(texts),
        "forbiddenHits": a_hits,
        "requiredPhraseCounts": counts,
        "checks": results,
        "note": align_note,
    }

    data_dir = os.path.join(ep, "data")
    os.makedirs(data_dir, exist_ok=True)
    out = os.path.join(data_dir, "compliance.json")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        json.dump(summary, f, ensure_ascii=False, indent=2)
        f.write("\n")

    for r in results:
        print("[%-4s] %s %s — %s" % (r["status"], r["id"], r["name"], r["detail"]))
    print("----")
    print("fail=%d warn=%d -> %s" % (len(failed), len(warned), "PASS" if not failed else "FAIL"))
    print("写入 %s" % out)
    return 0 if not failed else 1


if __name__ == "__main__":
    sys.exit(main())
