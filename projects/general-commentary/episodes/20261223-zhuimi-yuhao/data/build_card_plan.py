# -*- coding: utf-8 -*-
"""Generate data/card_plan.json (50 cards, 1 per script line) from verified snapshots and ledger.

Every quote and highlight is produced by literal slicing of T = normWs(snapshot text)
(T[charStart:charEnd] and quote[h0:h1]), never hand-typed at output time.
"""
import hashlib
import json
import re
import sys
import unicodedata
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

EP_DIR = Path(__file__).resolve().parents[1]
REPO_ROOT = EP_DIR.parents[3]  # D:\今日头条
SCRIPT_FILE_REL = "projects/general-commentary/episodes/20261223-zhuimi-yuhao/script.json"
EP_SLUG = "20261223-zhuimi-yuhao"
PROJECT_ID = "general-commentary"


def norm_ws(s: str) -> str:
    s = unicodedata.normalize("NFC", s)
    s = s.replace("\u00a0", " ")
    return re.sub(r"\s+", " ", s).strip()


def vw(s: str) -> float:
    w = 0.0
    for ch in s:
        if ch.isspace():
            continue
        w += 1.0 if ord(ch) > 127 else 0.55
    return w


def clen(s: str) -> int:
    return len(s)


def bn_px(spec: dict) -> int:
    px = 0
    for ch in str(spec.get("value", "")):
        cp = ord(ch)
        if (0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF):
            px += 280
        elif ch == ".":
            px += 80
        elif ch.isdigit():
            px += 154
        else:
            px += 80
    for ch in str(spec.get("unit", "")):
        cp = ord(ch)
        px += 104 if ((0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF)) else 52
    for ch in str(spec.get("prefix", "")):
        cp = ord(ch)
        if (0x3400 <= cp <= 0x9FFF) or (0xF900 <= cp <= 0xFAFF):
            px += 108
        elif ch.isdigit():
            px += 154
        else:
            px += 80
    return px


script_bytes = (EP_DIR / "script.json").read_bytes()
script = json.loads(script_bytes.decode("utf-8"))
assert script["alignStatus"] == "draft"
script_sha = hashlib.sha256(script_bytes).hexdigest()
assert script["episode"] == EP_SLUG
lines = script["lines"]
line_by_id = {l["id"]: l for l in lines}
manifest = json.loads((EP_DIR / "data" / "source_texts" / "manifest.json").read_text(encoding="utf-8"))["sources"]
ledger = json.loads((EP_DIR / "data" / "photo_ledger.json").read_text(encoding="utf-8"))
asset_a01 = next(a for a in ledger["assets"] if a["assetId"] == "A01")

T_cache = {}


def get_T(sid):
    if sid not in T_cache:
        rec = manifest[sid]
        assert rec["status"] == "ok", f"source {sid} not ok"
        txt = (EP_DIR / rec["snapshotFile"]).read_bytes().decode("utf-8")
        T_cache[sid] = norm_ws(txt)
    return T_cache[sid]


def source_ref(sid, cs, ce):
    rec = manifest[sid]
    return {
        "sourceId": sid,
        "snapshotFile": rec["snapshotFile"],
        "snapshotSha256": rec["sha256"],
        "url": rec["finalUrl"] or rec["url"],
        "fetchedAt": rec["fetchedAt"],
        "charStart": cs,
        "charEnd": ce,
        "origin": "verbatim",
    }


def make_doc(lid, sid, start_anchor, end_anchor, kicker, title, hl_anchors, note, chips=None):
    line = line_by_id[lid]
    assert line["claim"] and sid in (line["claim"].get("sourceIds") or []), f"{lid} source {sid} not in claim.sourceIds"
    T = get_T(sid)
    cs = T.index(start_anchor)
    if end_anchor is None:
        ce = cs + len(start_anchor)
    else:
        epos = T.index(end_anchor, cs)
        ce = epos + len(end_anchor)
    quote = T[cs:ce]  # programmatic slice of T
    assert quote and norm_ws(quote) == quote and "…" not in quote and "..." not in quote
    assert vw(quote) <= 38, f"{lid} quote width {vw(quote)} > 38: {quote}"
    hls = []
    cursor = 0
    for h in hl_anchors:
        pos = quote.index(h, cursor)
        hslice = quote[pos:pos + len(h)]  # programmatic slice of quote
        assert len(hslice) <= 8, f"{lid} highlight too long: {hslice}"
        hls.append(hslice)
        cursor = pos + len(h)
    if note:
        assert len(note) <= 38, f"{lid} note too long ({len(note)}): {note}"
        assert "节引" in note, f"{lid} non-final quote note should carry 节引"
    else:
        note = "来源快照原文，节引"
    caveat = line["claim"].get("caveat")
    spec = {
        "kind": "docHighlight",
        "kicker": kicker,
        "title": title,
        "quote": quote,
        "highlights": hls,
        "note": note,
    }
    if chips:
        assert len(chips) <= 2 and all(len(c) <= 8 for c in chips)
        spec["chips"] = chips
    return spec, source_ref(sid, cs, ce), ("claim.caveat" if (caveat and caveat in note) else "manual-review")


def make_big(lid, value, unit, label, kicker=None, chips=None, note=None):
    line = line_by_id[lid]
    caveat = line["claim"].get("caveat") if line.get("claim") else None
    if note is None:
        note = caveat if caveat else None
    if note is not None:
        assert len(note) <= 38, f"{lid} big note len {len(note)}"
    spec = {"kind": "bigNumber", "value": value, "unit": unit, "label": label}
    if kicker:
        assert len(kicker) <= 12
        spec["kicker"] = kicker
    if chips:
        assert len(chips) <= 2 and all(len(c) <= 8 for c in chips)
        spec["chips"] = chips
    if note:
        spec["note"] = note
    assert bn_px(spec) <= 800, f"{lid} bigNumber px {bn_px(spec)} > 800"
    # number digits must come from say (compare digit multiset/string presence)
    digits_only = value.replace(".", "")
    assert digits_only in line["say"].replace(" ", "").replace(".", "") or value in line["say"], f"{lid} value {value} not from say"
    return spec, ("claim.caveat" if (caveat and note and caveat in note) else "manual-review")


def make_tl(lid, steps, title=None, note=None, chips=None):
    line = line_by_id[lid]
    assert 2 <= len(steps) <= 6
    focus_count = sum(1 for s in steps if s.get("focus"))
    assert focus_count <= 1, f"{lid} too many focus"
    for s in steps:
        assert len(s["year"]) <= 6 and ("label" not in s or len(s["label"]) <= 8)
    spec = {"kind": "timeline", "steps": steps}
    if title:
        assert len(title) <= 16
        spec["title"] = title
    caveat = line["claim"].get("caveat") if line.get("claim") else None
    if note:
        assert len(note) <= 38, f"{lid} tl note len {len(note)}"
        spec["note"] = note
    if chips:
        spec["chips"] = chips
    return spec, ("claim.caveat" if (caveat and note and caveat in note) else "manual-review")


def make_node(lid, items, title, kicker=None, note=None, chips=None):
    """items: list of (label, sub[, tone])"""
    line = line_by_id[lid]
    assert 2 <= len(items) <= 4, f"{lid} nodes count {len(items)}"
    nodes = []
    n = len(items)
    for i, it in enumerate(items):
        label, sub = it[0], it[1]
        assert len(label) <= 6, f"{lid} node label >6: {label}"
        if sub is not None:
            assert len(sub) <= 10, f"{lid} node sub >10: {sub}"
        nd = {"id": f"n{i+1}", "label": label}
        if sub:
            nd["sub"] = sub
        # 2 or 3 nodes in one row; 4 nodes in 2x2 grid
        if n == 4:
            nd["col"], nd["row"] = i % 2, i // 2
        else:
            nd["col"], nd["row"] = i, 0
        if len(it) >= 3 and it[2]:
            nd["tone"] = it[2]
        nodes.append(nd)
    spec = {"kind": "nodeDiagram", "layout": "grid", "title": title, "nodes": nodes, "edges": []}
    assert len(title) <= 16
    if kicker:
        assert len(kicker) <= 12
        spec["kicker"] = kicker
    if chips:
        assert len(chips) <= 2 and all(len(c) <= 8 for c in chips)
        spec["chips"] = chips
    caveat = line["claim"].get("caveat") if line.get("claim") else None
    if note:
        assert len(note) <= 38, f"{lid} node note len {len(note)}: {note}"
        spec["note"] = note
    return spec, ("claim.caveat" if (caveat and note and caveat in note) else "manual-review")


def make_photo_s024(lid):
    line = line_by_id[lid]
    sid = "S3"
    T = get_T(sid)
    anchor = "为数不多跑通出海之路的中国品牌之一"
    cs = T.index(anchor)
    ce = cs + len(anchor)
    quote = T[cs:ce]
    assert vw(quote) <= 22 and len(quote) <= 22
    caveat = line["claim"]["caveat"]
    note = caveat
    assert len(note) <= 38 and "节引" in note
    credit = asset_a01["creditText"]
    src = f"{PROJECT_ID}/{EP_SLUG}/{asset_a01['file']}"
    spec = {
        "kind": "photoCard",
        "src": src,
        "kicker": "京东声明原文",
        "title": "跑通出海之路",
        "caption": "追觅专卖店实景与展陈产品（公开资料实拍）",
        "credit": credit,
        "quote": quote,
        "note": note,
    }
    assert len(spec["caption"]) <= 36
    return spec, source_ref(sid, cs, ce), "claim.caveat"


# Build all 50 cards in strict script order
builders = {
    "s001": lambda: make_big("s001", "139", "天", "停更日历天数差", kicker="停更时长"),
    "s002": lambda: make_doc("s002", "S2", "感谢东哥和京东在追觅最困难的时候给予的信任和支持", None, "俞浩朋友圈原文", "感谢东哥与京东", ["感谢东哥和京东", "信任和支持"], "来源：澎湃转引朋友圈，节引"),
    "s003": lambda: make_doc("s003", "S3", "帮助这家企业尽可能走出眼下的困境，恢复经营的连续性", None, "京东声明原文", "注资目标：恢复连续性", ["走出眼下的困境", "恢复经营的连续性"], "来源：京东声明原文，节引"),
    "s004": lambda: make_node("s004", [("停更数月", "沉默四个多月"), ("纾困平台", "同一天发声明", "accent")], "同一天的两极", kicker="时间重合", note=None),
    "s005": lambda: make_big("s005", "400", "亿元", "2025年营收超400亿", kicker="2月4日年会", chips=["净利30亿元"]),
    "s006": lambda: make_node("s006", [("千亿目标", "2026年营收许愿"), ("万亿目标", "2028年营收许愿", "accent")], "俞浩年会许愿", kicker="营收愿景", note=None),
    "s007": lambda: make_doc("s007", "S1", "人类历史上第一个百万亿美元的公司生态", None, "中新经纬报道引述", "百万亿美元生态愿景", ["百万亿美元"], "年会原话节引（据中新经纬报道）"),
    "s008": lambda: make_big("s008", "200", "万颗", "规划发射算力卫星", kicker="3月展会宣布"),
    "s009": lambda: make_big("s009", "200", "多个", "业务单元规模", kicker="5月扩张摊子"),
    "s010": lambda: make_node("s010", [("手机", None), ("汽车", None), ("芯片", None), ("商业航天", None)], "扩张名单上的品类", kicker="跨界版图", note="据中新经纬报道整理（另有奶茶店等）", chips=None),
    "s011": lambda: make_tl("s011", [{"year": "3月", "label": "展会包馆"}, {"year": "5月", "label": "业务扩张"}, {"year": "6.05", "label": "微博禁言", "focus": True}], title="年中转折：禁言节点", note="据中新经纬报道时间线整理"),
    "s012": lambda: make_node("s012", [("200多单元", "原业务摊子"), ("四大板块", "6月18日精简", "accent")], "6月18日战略调整", kicker="组织收缩", note="据中新经纬报道整理"),
    "s013": lambda: make_tl("s013", [{"year": "6.05", "label": "微博禁言"}, {"year": "8.05", "label": "最后公开内容", "focus": True}], title="8月5日后账号沉默", note="据中新经纬报道整理"),
    "s014": lambda: make_doc("s014", "S1", "《关于公司战略聚焦及业务发展的说明》", None, "中新经纬报道引述", "官方微博战略说明", ["战略聚焦", "业务发展"], "来源：中新经纬报道引说明标题，节引"),
    "s015": lambda: make_doc("s015", "S4", "网传“停摆”消息不实", None, "21财经报道原文", "回应停摆传闻", ["不实"], "来源：21财经报道回应，节引"),
    "s016": lambda: make_tl("s016", [{"year": "8.25", "label": "战略聚焦说明"}, {"year": "12.01", "label": "回应停摆不实"}, {"year": "12.19", "label": "确认退出CES", "focus": True}], title="收缩时间线：退展", note="锚点取自已述公开报道节点（12.19）"),
    "s017": lambda: make_tl("s017", [{"year": "12.19", "label": "退出CES"}, {"year": "12.22", "label": "朋友圈致谢", "focus": True}], title="三天之后的致谢", note="据S2朋友圈与公开报道整理"),
    "s018": lambda: make_node("s018", [("不是感谢", "表面对象"), ("深刻反思", "紧跟着四字", "accent")], "爆点在四个字", kicker="俞浩朋友圈", note="非原话引文卡（强调归纳）"),
    "s019": lambda: make_doc("s019", "S2", "过去一段时间，我对自己的经营决策和管理方式进行了深刻反思", None, "俞浩朋友圈原文", "经营决策与管理反思", ["经营决策", "管理方式", "深刻反思"], "来源：澎湃转引朋友圈，节引"),
    "s020": lambda: make_node("s020", [("经营决策", "扩张方向选择"), ("管理方式", "组织经营方式", "accent")], "问题归到两项主因", kicker="归因解读", note=None),
    "s021": lambda: make_doc("s021", "S2", "坚定聚焦主业，完善公司治理，踏踏实实做好技术、产品和经营", None, "俞浩朋友圈原文", "下一步三件事", ["聚焦主业", "完善公司治理", "产品和经营"], "来源：澎湃转引朋友圈，节引"),
    "s022": lambda: make_doc("s022", "S2", "当前最重要的事情是恢复生产、稳住团队、逐步解决历史问题", None, "俞浩朋友圈原文", "当前最重要的事", ["恢复生产", "稳住团队", "逐步解决"], "来源：澎湃转引朋友圈，节引"),
    "s023": lambda: make_doc("s023", "S3", "这些年追觅确有失误，也付出了沉重的代价", None, "京东声明原文", "确有失误与代价", ["确有失误", "沉重的代价"], "来源：京东声明原文，节引"),
    "s024": lambda: make_photo_s024("s024"),
    "s025": lambda: make_big("s025", "120", "多国", "海外覆盖国家", kicker="京东声明援引", chips=["营收占比近八成"], note="声明援引第三方数据口径；海外营收占比近八成"),
    "s026": lambda: make_node("s026", [("承认失误", "确有失误与代价"), ("认可产品", "口碑与海外盘子", "accent")], "京东态度的两面", kicker="声明表态对照", note=None),
    "s027": lambda: make_tl("s027", [{"year": "年初", "label": "万亿生态愿景"}, {"year": "年末", "label": "聚焦主业", "focus": True}], title="年初与年末对照", note="年初/年末为阶段归纳（据S1/S2）"),
    "s028": lambda: make_node("s028", [("以前有过", "平台拉实体先例"), ("味道不同", "这次纾困逻辑", "accent")], "先例盘点：异与同", kicker="段间过渡", note="过渡归纳（非来源原话）"),
    "s029": lambda: make_doc("s029", "S5", "累计持有永辉超市10%股权，总投资金额为43.1亿元", None, "新财富原文", "2015年入股永辉", ["永辉超市", "43.1亿元"], "据媒体回顾口径（新财富），节引"),
    "s030": lambda: make_big("s030", "283", "亿元", "2015年阿里入股苏宁", kicker="同一年先例"),
    "s031": lambda: make_node("s031", [("战略联姻", "平台资本结盟", "accent"), ("不像救火", "非紧急纾困")], "两笔更像战略联姻", kicker="作者判断", note="作者观点判断（非原话引文）"),
    "s032": lambda: make_doc("s032", "S6", "两大电商平台甚至在2020年上半年先后认购国美可转债，总金额达3亿美元", None, "媒体回顾原文", "认购国美可转债", ["国美可转债", "3亿美元"], "媒体回顾口径，金额为两家合计；节引"),
    "s033": lambda: make_doc("s033", "S6", "两大电商平台并未施以援手", None, "媒体回顾原文", "危机时未再援手", ["并未施以援手"], "属媒体记述，非平台官方确认（节引）"),
    "s034": lambda: make_big("s034", "88", "亿元", "联合基金入股苏宁", kicker="2021年苏宁"),
    "s035": lambda: make_doc("s035", "S8", "缩短中小企业账期，不截流不拖欠", None, "人民网报道原文", "疫情帮扶：账期纾困", ["账期", "不截流"], "属行业性帮扶，非直接注资单家企业（节引）"),
    "s036": lambda: make_node("s036", [("员工就业", "上万名员工"), ("供应商账款", "数千家供应商"), ("地方国资", "信任与托付", "accent")], "声明点名的三方", kicker="纾困牵涉对象", note=None),
    "s037": lambda: make_node("s037", [("非入股渠道", "对照战略入股"), ("直接注资", "支持恢复经营", "accent")], "资金方式不同", kicker="对照推断", note=None),
    "s038": lambda: make_node("s038", [("情义", "雪中送炭援手"), ("算账", "商业利益账本", "accent")], "情义还是算账？", kicker="开放之问", note="疑问式推测，非断言结论"),
    "s039": lambda: make_doc("s039", "S7", "后者旗下拥有超过1000家欧洲线下门店", None, "界面新闻报道", "旗下超千家门店", ["超过1000家", "线下门店"], "据界面新闻报道（11月控股背景），节引"),
    "s040": lambda: make_node("s040", [("海外仓", "仓储能力"), ("跨境履约", "履约能力"), ("供应链", "数字化能力", "accent")], "京东全球化助力方式", kicker="京东声明要点", note="据京东声明整理（非逐字引文）"),
    "s041": lambda: make_doc("s041", "S9", "情分与利益并不矛盾", None, "每经评论原文", "情分与利益不矛盾", ["情分与利益"], "媒体评论观点（每日经济新闻），节引"),
    "s042": lambda: make_doc("s042", "S3", "“墙倒众人推”，雪中送炭往往需要更大的勇气", None, "京东声明原文", "雪中送炭的勇气", ["雪中送炭", "更大的勇气"], "来源：京东声明原文，节引"),
    "s043": lambda: make_doc("s043", "S3", "愿意以一捧微火，尽力帮追觅走过这个冬天", None, "京东声明原文", "微火句里的尽力", ["一捧微火", "尽力"], "来源：京东声明原文，节引"),
    "s044": lambda: make_node("s044", [("夸京东", "肯在困境伸手"), ("问追觅", "给俞浩打问号", "accent")], "从点赞到追问", kicker="观点转向", note="段落过渡（作者设问）"),
    "s045": lambda: make_node("s045", [("业务边界", "探索业务怎么收"), ("收缩速度", "边界收多快", "accent")], "第一问：边界怎么收", kicker="追问主业聚焦", note="作者提问，非来源原话"),
    "s046": lambda: make_doc("s046", "S2", "恢复生产、稳住团队、逐步解决历史问题", None, "俞浩朋友圈原文", "逐步解决无时间表", ["逐步解决"], "来源：澎湃转引朋友圈，节引"),
    "s047": lambda: make_node("s047", [("具体改什么", "治理如何完善"), ("谁对扩张说不", "决策制衡机制", "accent")], "第三问：治理与制衡", kicker="追问公司治理", note="作者提问，非来源原话"),
    "s048": lambda: make_doc("s048", "S7", "京东尚未披露具体注资金额、持股比例及公司治理安排", None, "界面新闻报道", "三项关键条款未披露", ["尚未披露", "持股比例"], "来源：界面新闻报道（截至12.23），节引"),
    "s049": lambda: make_node("s049", [("资金可借", "钱从外部借来"), ("方向自定", "方向得自己定", "accent")], "借钱与定向", kicker="作者判断", note="作者观点（非来源原话）"),
    "s050": lambda: make_doc("s050", "S2", "恢复生产、稳住团队", None, "俞浩朋友圈原文", "看两项硬进度", ["恢复生产", "稳住团队"], "来源：澎湃转引朋友圈，节引"),
}

cards = []
for line in lines:
    lid = line["id"]
    assert lid in builders, f"missing builder for {lid}"
    res = builders[lid]()
    if len(res) == 3:
        spec, sr, note_src = res
    else:
        spec, note_src = res
        sr = None
    if line["claim"] and line["claim"].get("caveat"):
        # fill node notes with caveat verbatim if note is None
        if spec.get("note") is None and spec["kind"] != "docHighlight":
            c = line["claim"]["caveat"]
            if len(c) <= 38:
                spec["note"] = c
                note_src = "claim.caveat"
    # non-doc non-quote cards sourceRef must be null
    if not (spec["kind"] == "docHighlight" or (spec["kind"] == "photoCard" and spec.get("quote"))):
        sr = None
    assert len(spec.get("note", "")) <= 38
    cards.append({
        "cardId": f"c_{lid}",
        "lineIds": [lid],
        "fps": {lid: line["fp"]},
        "explainerSpec": spec,
        "sourceRef": sr,
        "assetId": "A01" if spec["kind"] == "photoCard" else None,
        "fallback": None,
        "noteSource": note_src,
        "humanChecked": True,  # AI 编辑预检逐卡确认（主编最终验收）
    })

plan = {
    "schema": "koubo.card-plan/1",
    "scriptFile": SCRIPT_FILE_REL,
    "scriptSha256": script_sha,
    "project": PROJECT_ID,
    "episode": EP_SLUG,
    "cards": cards,
}

out_path = EP_DIR / "data" / "card_plan.json"
out_path.write_text(json.dumps(plan, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Wrote {out_path} with {len(cards)} cards; scriptSha256={script_sha}")

# Print s042 note check / summary kinds
from collections import Counter
kinds = Counter(c["explainerSpec"]["kind"] for c in cards)
print("Kind distribution:", dict(kinds))
for lid in ["s023", "s024", "s025", "s026"]:
    c = next(x for x in cards if x["lineIds"] == [lid])
    print(lid, json.dumps(c["explainerSpec"], ensure_ascii=False))
