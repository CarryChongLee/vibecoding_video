# -*- coding: utf-8 -*-
# 【extract_material_needs.py】定稿之后、broll 之前：口播句 → 素材需求单（可解释、可脚本化）。
"""用法：
  python pipeline/extract_material_needs.py projects/daily-recap/episodes/20261223_recap
  python pipeline/extract_material_needs.py --episode <期目录> --script <稿路径> [--out <json>]

输入：已定稿口播稿（期私有 assets/script_<date>.md，或 output/voice_prompt_<date>.md）
输出：<期>/data/material_needs.json，契约见 shared/schema/material-needs.schema.json

设计要点：
- 稿是唯一源头：每条需求都带 cue.id / cue.index / cue.text，改稿后可 diff。
- 规则表 RULE_TABLE 与 shared/schema/extract_material_needs.prompt.md 的 RULE_TABLE 一一对应：
  同一套语义，既能脚本跑，也能喂给 AI，二者产物进同一张看板。
- sources[].channel 优先复用仓库已跑通的 broll_interfaces.INTERFACES / capture_screenshots.SHOTS id，
  以及 engines/remotion/src/explainer/spec.ts 的 8 个 kind，避免"每次现搜"。
- 只做需求，不做素材：不下载、不截图、不渲染，帧号留 null 由 align.json 回填。
"""
import argparse
import json
import re
import sys
from datetime import datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
VERSION = "material-rules/1.0"
# 情绪括号在历史稿里可省略（如 12/23 的「[一条条理账，别急] "…"」），故设为可选。
# 必须逐句不漏地解析：cue.index 要与 SRT cue / align.sentences 下标同源。
LINE_RE = re.compile(r'^\[([^\]]*)\]\s*(?:\(([^)]*)\)\s*)?"(.*?)"\s*(?:#([A-Za-z][\w.-]*))?\s*$')

# ── 渠道字典：channel → 去哪找 / 期望 / 合规边界 / 授权口径 ──────────────
CHANNELS = {
    "breadth": dict(where="python pipeline/capture_screenshots.py --date <date> --only s01_baidu_index（或读 broll_interfaces.py: breadth）",
                    expect="上证/深证/创业板大字、涨跌家数红绿条，无个股名",
                    compliance="取景到『沪深京市场』标题为止；下方涨幅榜有个股名，不用",
                    license="自用行情截图，需标 source + asOf"),
    "industry_rank": dict(where="broll_interfaces.py INTERFACES['industry_rank'] → wap.eastmoney.com/quote/bankuailist.html",
                          expect="行业板块涨幅榜：板块名 + 涨幅，整屏可用",
                          compliance="只有板块名，无个股名；板块名仅作事实叙述，不作投资指向",
                          license="自用行情截图，需标 source + asOf"),
    "concept_rank": dict(where="broll_interfaces.py INTERFACES['concept_rank']",
                         expect="概念板块涨幅榜",
                         compliance="只有板块名与代码（板块代码非个股代码），不露个股",
                         license="自用行情截图，需标 source + asOf"),
    "flow_rank": dict(where="broll_interfaces.py INTERFACES['flow_rank']（点击『主力净流入』）",
                      expect="行业板块按主力净流入排序：板块名 + 金额",
                      compliance="只有板块名和金额，无个股名，整屏可用",
                      license="自用行情截图，需标 source + asOf"),
    "s02_baidu_breadth": dict(where="capture_screenshots.py SHOTS['s02_baidu_breadth'] → https://finance.baidu.com/ scroll 790",
                              expect="A股涨跌分布与成交额",
                              compliance="核对页面日期与 15:00 口径；不截涨幅榜个股",
                              license="自用行情截图，需标 source + asOf"),
    "s03_baidu_flow": dict(where="capture_screenshots.py SHOTS['s03_baidu_flow']",
                           expect="A股主力净流入",
                           compliance="核对页面日期；不截个股资金流明细",
                           license="自用行情截图，需标 source + asOf"),
    "s04_baidu_boards": dict(where="capture_screenshots.py SHOTS['s04_baidu_boards']",
                             expect="A股热门板块",
                             compliance="只取板块名，不取领涨股",
                             license="自用行情截图，需标 source + asOf"),
    "close_snapshot": dict(where="data/close_<date>.json（腾讯 qt.gtimg.cn / akshare 快照，pull_close.py 产出）",
                           expect="指数点位/涨跌/成交额/均线，逐项带 source + as_of",
                           compliance="数字优先引 15:00 收盘价；amt_total 若是『指数成交额之和』回退值必须作废",
                           license="自有数据，自制数字卡无版权风险"),
    "remotion_explainer": dict(where="engines/remotion/src/explainer/spec.ts 的 8 个 kind（photoCard/bigNumber/timeline/docHighlight/nodeDiagram/scaleLadder/bigNumberCompare/mapHighlight）",
                               expect="与稿的数字/结构对应的自研版式卡",
                               compliance="示意画面标注『叙事示意，非统计口径』；数字/事实带 source",
                               license="自制无版权风险"),
    "official_press_kit": dict(where="该公司/机构官网 Media / Press / 新闻中心栏目（官方发布素材）",
                               expect="官方产品图、发布会图、logo 使用规范",
                               compliance="按官方使用条款；不得裁切成误导性背书；登记 publisher + url + asOf",
                               license="官方发布可引用（以页面条款为准）"),
    "licensed_news_wire": dict(where="新华社 / 财联社 / 中证网 / 科创板日报 等原文页（已有 evidence 台账可复用：data/*sources*、docs_ledger.json）",
                               expect="带明确发布机构与时间的原图/原视频帧",
                               compliance="必须可标注 publisher + url + asOf；未在授权台账登记不得进成片",
                               license="需授权登记，默认不可商用"),
    "official_document": dict(where="发布机构官网原文（央行公告 / 发改委 / 工信部指南 / 交易所公告）",
                              expect="文件标题、发文号、发布日期、关键段落截图",
                              compliance="核对版本与发布时间；截图保留出处抬头；不得断章取义",
                              license="官方公开文件，引用需标 source + asOf"),
    "stock_broll_library": dict(where="项目级通用空镜库（期私有 assets/ 之外的复用池，需新建授权台账）",
                                expect="城市空镜 / 手划手机 / 屏幕光 / 桌面咖啡等无标识通用镜头",
                                compliance="每条登记授权来源与有效期；不得出现品牌 logo、个股名、行情数字",
                                license="需授权登记"),
    "a_roll_capture": dict(where="本机补拍：固定机位 A-roll 口播 / 补拍空镜（不进流水线自动下载）",
                           expect="真人出镜或自拍空镜",
                           compliance="真人出镜需肖像授权自查；画面不出现后台账户与个股",
                           license="自有拍摄"),
    "self_redraw": dict(where="自研重绘：Remotion 版式卡 / 几何示意 / 文字卡",
                        expect="不依赖外部版权的替代画面",
                        compliance="标注『叙事示意，非统计口径』；不得模仿官方文件造成误认",
                        license="自制无版权风险"),
}

def S(*channels):
    """按优先级生成 sources 数组。"""
    return [dict(priority=i + 1, channel=c, **CHANNELS[c]) for i, c in enumerate(channels)]

# ── 规则表（与提示词模板 RULE_TABLE 一一对应）──────────────────────────
# 顺序 = 一句命中多条时的取用顺序；每句最多 MAX_PER_CUE 条，避免需求爆炸。
RULE_TABLE = [
    dict(id="M4", name="具名公司/人物/产品 → 高风险，优先官方或重绘",
         words=["马斯克", "京东", "追觅", "星舰", "SpaceX", "Figure", "派拓", "英伟达",
                "OpenAI", "Anthropic", "苹果", "谷歌", "Meta", "大摩", "高盛", "俞浩"],
         type="人物品牌", subtype="官方press kit",
         why="出现具名公司/人物/产品，肖像、商标与新闻图多数不可商用，且容易被读成背书或投资指向",
         risk="高",
         risk_reasons=["具名人物肖像与公司商标，新闻图多数仅 editorial use，不可商用",
                       "财经口播里出现公司名容易被理解为投资指向或背书联想"],
         mitigation="优先官方 press kit 并取得 publisher+url+asOf；拿不到就重绘为示意图并标『叙事示意，非统计口径』；画面不出现 A 股个股名称/代码",
         must_self=False, placeholder=True,
         placeholder_note="先用文字卡/几何示意占位（标『占位·不可发布』），取得授权或重绘后替换",
         sources=S("official_press_kit", "licensed_news_wire", "self_redraw"),
         downstream={"remotionScene": "photoCard"}),
    dict(id="M1", name="具体指数/点位/涨跌 → 事实证据-盘面",
         words=["上证", "深成", "创业板", "科创50", "沪深300", "中证", "成交额", "成交", "万亿",
                "上涨占比", "涨停", "跌停", "均线", "五日线", "十日线", "二十日线", "六十日线", "MA"],
         # 不收「\d+亿」：585亿逆回购这类流动性金额会被误判成盘面截图，应归 M5 官方文件
         regex=[r"\d+\.\d+%", r"\d+家", r"\d+个点"],
         type="事实证据", subtype="盘面截图",
         why="句子给了具体指数/点位/涨跌/成交额，必须用可追溯的盘面证据，不能用氛围图糊过去",
         risk="低",
         risk_reasons=["自有数据快照与已核准的行情界面，source 与 as_of 齐备",
                       "界面已视觉核准不露个股名，合规边界明确"],
         mitigation="数字优先引 15:00 收盘价并标口径；盘后固定价格交易单列；回退值不进稿",
         must_self=False, placeholder=True,
         placeholder_note="可先用 close 快照 + Remotion bigNumber 数字卡占位，正式发布前换成带 asOf 的界面截图",
         sources=S("breadth", "close_snapshot", "s02_baidu_breadth"),
         downstream={"brollInterface": "breadth", "remotionScene": "bigNumber"}),
    dict(id="M2", name="机制/结构/算账 → 概念解释-自研 MG",
         words=["为什么", "机制", "结构", "绕来绕去", "算同一笔账", "怎么把", "成本收回来",
                "其实是", "说白了", "原因是", "逻辑", "靠什么", "怎么算", "收的是风险", "更有意思的是"],
         type="概念解释", subtype="自研MG",
         why="句子在解释关系或算账，没有现成新闻画面能对上，必须由稿派生自研信息图",
         risk="低",
         risk_reasons=["自制版式，无第三方版权风险", "数字来自 close 快照，可标 source"],
         mitigation="示意画面标『叙事示意，非统计口径』；节点/时间轴的每个数字都回到稿与快照核对",
         must_self=True, placeholder=True,
         placeholder_note="先用几何节点或时间轴占位（标『占位·不可发布』），风格随 10 秒样片确认后补动效",
         sources=S("remotion_explainer", "self_redraw"),
         downstream={"remotionScene": "nodeDiagram"}),
    dict(id="M5", name="发布/文件/标准/定价 → 事实证据-官方文件",
         words=["新模型", "发布", "标准", "指南", "方案", "公告", "报告", "声明", "定价",
                "按量收费", "额度", "规划", "央行", "发改委", "工信部", "深交所", "九部门", "八部门",
                "逆回购", "成品油", "汽柴油", "下调", "预警", "发文", "建设指南"],
         type="事实证据", subtype="官方文件",
         why="句子提到可查证的发布物或政策文件，优先给文件截图并标出处，胜过二手转述图",
         risk="中",
         risk_reasons=["文件截图需核对版本、发文号与发布时间，转述容易失真",
                       "引用需登记 publisher + url + asOf，不能只写『据报道』"],
         mitigation="截图保留出处抬头与日期；未核到原文前用 docHighlight 文字卡占位，不编 URL",
         must_self=False, placeholder=True,
         placeholder_note="用 docHighlight 文字卡占位，标『待核原文·不可发布』",
         sources=S("official_document", "licensed_news_wire", "remotion_explainer"),
         downstream={"remotionScene": "docHighlight"}),
    dict(id="M6", name="板块/行业/资金 → 事实证据-盘面（板块界面）",
         words=["板块", "行业", "资金", "净流入", "净流出", "主力", "抱团", "涨幅排前", "分化", "排行"],
         type="事实证据", subtype="盘面截图",
         why="句子在讲板块强弱与资金方向，仓库已有只含板块名的核准界面可直接脚本化截图",
         risk="中",
         risk_reasons=["截图含板块代码与金额，需核 asOf；板块名只作事实叙述，不作投资指向",
                       "接口偶发 403/502，源被挡时需降级并把缺口写进需求单"],
         mitigation="只用 industry_rank / flow_rank 这类无个股名界面；不截首页涨幅榜；源被挡则标待找不编数字",
         must_self=False, placeholder=True,
         placeholder_note="用 close 快照的板块字段 + 文字卡占位，标『源待补』",
         sources=S("industry_rank", "flow_rank", "concept_rank"),
         downstream={"brollInterface": "industry_rank", "remotionScene": "scaleLadder"}),
    dict(id="M3", name="情绪共情/气口停顿 → 情绪节奏空镜",
         words=["最磨人", "不好受", "谁心里", "没个准信", "焦虑", "共情", "放空停顿", "叹气",
                "气声轻笑", "松弛", "散了", "慢慢看", "账户往回缩", "别慌"],
         type="情绪节奏空镜", subtype="通用B-roll",
         why="句子承担共情与气口，画面应让位给语气，用无信息量的正版空镜或自拍空镜做节奏",
         risk="中",
         risk_reasons=["正版空镜需逐条登记授权来源与有效期",
                       "空镜里若带品牌 logo、行情数字或个股名会破坏合规与共情"],
         mitigation="只用无标识通用镜头；授权台账未登记的一律占位；共情不嘲讽、不劝退",
         must_self=False, placeholder=True,
         placeholder_note="用纯色/渐变底 + 字幕的静止帧占位，标『占位·不可发布』",
         sources=S("stock_broll_library", "a_roll_capture"),
         downstream={}),
    dict(id="M7", name="回执/下期钩子/看确认 → 时间线或数字卡",
         # 不收「下回」：句 1「马斯克说下回还要再飞」会被误判成跨期回执
         words=["明天", "能不能收上去", "就看两样", "回执", "兑现", "我认", "确认", "成色", "再看"],
         type="概念解释", subtype="时间线",
         why="句子在做跨期回执或埋钩子，适合用时间线/前后对比把『上次说→这次答』结构画出来",
         risk="低",
         risk_reasons=["自制版式，复用 ledger.json 的承诺/钩子文本，无外部版权",
                       "不下满结论，仅呈现已发生的确认点"],
         mitigation="时间线只放已发生的事实，不画预测；与 ledger 的 dueDate / fulfilledBy 对齐",
         must_self=True, placeholder=True,
         placeholder_note="用两行文字卡占位，标『占位·不可发布』",
         sources=S("remotion_explainer", "close_snapshot"),
         downstream={"remotionScene": "timeline"}),
]
MAX_PER_CUE = 2
FALLBACK = dict(id="M8", name="兜底占位",
                type="情绪节奏空镜", subtype="通用B-roll",
                why="未命中具体事实/概念/情绪规则，先给通用空镜占位，交人工复核，不强行编画面",
                risk="中",
                risk_reasons=["该句语义需人工判断，来源未定时不宜擅自指定新闻图或公司素材",
                              "通用空镜授权需登记"],
                mitigation="人工在『素材』页签确认语义后改判类型，并补齐来源",
                must_self=False, placeholder=True,
                placeholder_note="纯色底 + 字幕静止帧，标『占位·不可发布·待人工判读』",
                sources=S("stock_broll_library", "self_redraw"),
                downstream={})


def now_iso():
    return datetime.now(timezone(timedelta(hours=8))).isoformat(timespec="seconds")


def parse_script(path):
    """解析 [气口] (情绪) "句子" [#role] 行；返回句卡数组。"""
    out = []
    for line in path.read_text(encoding="utf-8", errors="replace").splitlines():
        m = LINE_RE.match(line.strip())
        if not m:
            continue
        out.append({"breath": m.group(1).strip(), "emotion": (m.group(2) or "").strip(),
                    "text": m.group(3).strip(), "role": (m.group(4) or "").strip()})
    return out


def find_script(ep, explicit=None):
    if explicit:
        return Path(explicit)
    date = re.search(r"(\d{8})", ep.name)
    date = date.group(1) if date else ""
    cands = [ep / ("assets/script_%s.md" % date), ROOT / ("output/voice_prompt_%s.md" % date)]
    for c in cands:
        if c.exists():
            return c
    raise FileNotFoundError("找不到定稿口播稿，试过：%s" % [str(c) for c in cands])


def match_rule(rule, text):
    hits = [w for w in rule.get("words", []) if w in text]
    hits += [p for p in rule.get("regex", []) if re.search(p, text)]
    return hits


def build_need(rule, cue, date, hits, seq):
    ch = rule["sources"][0]["channel"]
    hint = {
        "M4": "取官方素材或重绘示意：只交代事实，不做背书、不出现个股",
        "M1": "盘面证据卡或核准界面：数字带 source + as_of，涨红跌绿只用于数字与方向",
        "M2": "自研信息图：把稿里的关系/算账画成节点图或量级阶梯",
        "M5": "官方文件抬头 + 关键段落截图，保留出处与日期",
        "M6": "板块榜/资金榜整屏截图，只有板块名与金额",
        "M3": "无标识通用空镜，给共情句留气口",
        "M7": "时间线：上期承诺 → 本期确认点，不画预测",
        "M8": "静止帧占位，等待人工判读",
    }[rule["id"]]
    return {
        "id": "MN-%s-%02d-%02d" % (date, cue["index"], seq),
        "cue": {"id": "s%03d" % cue["index"], "index": cue["index"], "text": cue["text"],
                "breath": cue.get("breath", ""), "emotion": cue.get("emotion", "")},
        "shotHint": hint,
        "type": rule["type"], "subtype": rule["subtype"],
        "sources": rule["sources"],
        "risk": {"level": rule["risk"], "reasons": list(rule["risk_reasons"]),
                 "mitigation": rule["mitigation"]},
        "mustSelfProduce": rule["must_self"], "allowPlaceholder": rule["placeholder"],
        "placeholderNote": rule["placeholder_note"],
        "status": "待找",
        "evidence": {},
        "rule": {"id": rule["id"], "why": rule["why"], "matched": hits or ["（兜底/气口判定）"]},
        "downstream": dict({"brollInterface": None, "remotionScene": None,
                            "propsSceneIndex": None, "fromFrame": None, "toFrame": None},
                           **{k: v for k, v in rule["downstream"].items() if v}),
    }


def build(ep, script_path):
    date_m = re.search(r"(\d{8})", ep.name)
    date = date_m.group(1) if date_m else datetime.now().strftime("%Y%m%d")
    cards = parse_script(script_path)
    if not cards:
        raise ValueError("稿里没解析到句卡，检查格式：[气口] (情绪) \"句子\"")
    project = ep.parent.parent.name if (ep.parent.parent / "project.json").exists() else ""
    needs = []
    for i, c in enumerate(cards, 1):
        cue = dict(c, index=i)
        picked = []
        for rule in RULE_TABLE:
            hits = match_rule(rule, c["text"])
            if hits or (rule["id"] == "M3" and c.get("breath") and any(
                    w in c["breath"] for w in ("放空", "叹气", "停顿", "轻笑"))):
                picked.append((rule, hits))
            if len(picked) >= MAX_PER_CUE:
                break
        if not picked:
            picked = [(FALLBACK, [])]
        for seq, (rule, hits) in enumerate(picked, 1):
            needs.append(build_need(rule, cue, date, hits, seq))
    counts = {"total": len(needs), "byType": {}, "byRisk": {}, "byStatus": {}}
    for n in needs:
        for key, val in (("byType", n["type"]), ("byRisk", n["risk"]["level"]), ("byStatus", n["status"])):
            counts[key][val] = counts[key].get(val, 0) + 1
    # 稿的审批状态随需求单带上：draft 稿派生的需求只供预览，审批后需重跑
    head = script_path.read_text(encoding="utf-8", errors="replace")[:400]
    sm = re.search(r'^status:\s*"?(approved|draft)"?', head, re.M)
    source_status = sm.group(1) if sm else "unknown"
    note = {
        "draft": "稿为 draft（未审批）：需求单仅供预览，人工改稿并 --approve 后重跑本脚本覆盖。",
        "approved": "稿已 approved，需求单可进入打板前的素材执行。",
        "unknown": "稿无 frontmatter 审批标记（历史人看稿格式），审批状态需人工确认。",
    }[source_status]
    return {
        "schema": "video-workbench.material-needs/1",
        "projectId": project, "episodeId": ep.name, "date": date,
        "scriptPath": str(script_path.relative_to(ROOT)).replace("\\", "/"),
        "generatedAt": now_iso(), "generator": "rule-based", "generatorVersion": VERSION,
        "sourceStatus": source_status, "note": note,
        "counts": counts, "needs": needs,
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("episode", nargs="?", help="期目录（相对仓库根或绝对路径）")
    ap.add_argument("--episode", dest="episode_opt")
    ap.add_argument("--script", help="显式指定口播稿路径")
    ap.add_argument("--out", help="输出 json，默认 <期>/data/material_needs.json")
    a = ap.parse_args()
    raw = a.episode_opt or a.episode
    if not raw:
        ap.error("需给期目录")
    ep = Path(raw)
    if not ep.is_absolute():
        ep = ROOT / ep
    ep = ep.resolve()
    script = find_script(ep, a.script)
    doc = build(ep, script.resolve())
    out = Path(a.out) if a.out else ep / "data/material_needs.json"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(doc, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print("saved", out)
    print(json.dumps({"script": doc["scriptPath"], "cues": doc["counts"]["total"],
                      "byType": doc["counts"]["byType"], "byRisk": doc["counts"]["byRisk"],
                      "hint": "去主编台『素材』页签按句复核；帧号由 align.json 回填"},
                     ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
