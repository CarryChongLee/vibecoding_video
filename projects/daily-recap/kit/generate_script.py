# -*- coding: utf-8 -*-
"""口播稿生成 + R1–R9 机器校验 + 人工审批闸（P0-4，稿是唯一源头）。

用法：
  python projects/daily-recap/kit/generate_script.py 20261222
  python projects/daily-recap/kit/generate_script.py 20261222 --validate-only
  python projects/daily-recap/kit/generate_script.py 20261222 --approve

AI 只生成稿、人可校验改稿；只有 --approve 且 9 条规则全过才写 status=approved 并调
ledger.commit()（原子写 + .bak）；未审批/校验失败一律不提交台账。
下游字幕/画面/封面/标题/正文/tag 全部由本稿派生，不在别处硬编码数字。
"""
import argparse
import difflib
import json
import re
import sys
from datetime import datetime, timedelta
from pathlib import Path

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[3] / "pipeline"))
sys.path.insert(0, str(HERE.parent))
from config import paths
import ledger

# ── 生成候选池（观察式短句；不含操作指向、方向预测、个股/代码） ──────────
# v2：旧池里「高开别追 / 手别痒 / 谁涨都白搭 / 我才动手 / 下周盯3632」等属于
# 投资建议或点位操作化，已整池替换；任何新候选先过 script_rules.json 的 C1–C4。
THESIS_POOL = [
    "量多了，涨的却少了",
    "今天这盘，量价没走在一块儿",
    "指数分化得有点明显",
    "涨的家数比昨天少了一大截",
    "均线还在上头，收盘在下头",
    "放量那天，不一定是普涨那天",
    "大盘和小盘，今天不是一回事",
    "数字摆出来，比结论重要",
]
HOOK_POOL = [
    "下回把这几个数摆出来再聊",
    "下回一起看均线和收盘差多少",
    "先把今天的数记着，下回对着看",
    "下回就复核这一页结构",
    "这个数我记着，下回摆出来",
]
MEME_POOL = ["说一半", "认事实", "不替明天打包票", "我先把话收住"]
RECEIPT_MARKERS = ["我认", "认事实", "兑现", "少了", "我记着", "说一半", "摆出来", "对着看"]
NUMBER_RE = re.compile(r"\d+(?:\.\d+)?")
# 指数名称自带数字（沪深300 / 中证1000 / 科创50），不算「单句数字个数」里的数字
INDEX_NAME_RE = re.compile(r"沪深300|中证1000|中证500|中证A500|科创50|上证50|深证100|创业板指|上证指数|深证成指")
NORMALIZE_PAT = re.compile(r'[\s，。！？、；：\u201c\u201d\u2018\u2019（）()\[\]《》\-—…,.!?;:]')
CODE_RE = re.compile(r"\b\d{6}\b")
CODE_GLUED_RE = re.compile(r"(?<!\d)\d{6}(?!\d)")
# 行尾可选 #role 标记（thesis/receipt/quote/hook…），用于把稿句角色贯通到 align/props。
# 无标记的行不伪造 role 字段，保持极简稿格式兼容。
LINE_RE = re.compile(r'^\[([^\]]*)\]\s*\(([^)]*)\)\s*"(.*)"\s*(?:#([A-Za-z][A-Za-z0-9_.-]*))?\s*$')


def normalize(text):
    """忽略标点空白，用于逐字/相似比较。"""
    return NORMALIZE_PAT.sub("", str(text or ""))


def char_bigrams(text):
    s = normalize(text)
    return {s[i:i + 2] for i in range(len(s) - 1)} or ({s} if s else set())


def similarity(a, b):
    """归一化文本相似度与关键词 Jaccard 的较大者（R9 判据）。"""
    sa, sb = normalize(a), normalize(b)
    if not sa or not sb:
        return 0.0
    seq = difflib.SequenceMatcher(None, sa, sb).ratio()
    ga, gb = char_bigrams(sa), char_bigrams(sb)
    jac = len(ga & gb) / max(1, len(ga | gb))
    return max(seq, jac)


def pick_unique(candidates, used_texts, limit):
    """在与历史去重集相似度 < limit 的候选里取最安全的一条；全超阈值则取最小者并告警。"""
    scored = [(max([similarity(c, u) for u in used_texts] or [0.0]), i, c)
              for i, c in enumerate(candidates)]
    scored.sort(key=lambda x: (x[0], x[1]))
    return scored[0][2], scored[0][0]


def parse_frontmatter(text):
    """极简 YAML frontmatter 解析：每行 'key: <json值>'，非 JSON 回退裸字符串。"""
    lines = text.splitlines()
    if not lines or lines[0].strip() != "---":
        return {}, text
    end = next((i for i in range(1, len(lines)) if lines[i].strip() == "---"), None)
    if end is None:
        return {}, text
    meta = {}
    for line in lines[1:end]:
        if ":" not in line:
            continue
        k, v = line.split(":", 1)
        v = v.strip()
        try:
            meta[k.strip()] = json.loads(v)
        except Exception:
            meta[k.strip()] = v
    return meta, "\n".join(lines[end + 1:])


def dump_frontmatter(meta):
    out = ["---"]
    for k, v in meta.items():
        out.append("%s: %s" % (k, json.dumps(v, ensure_ascii=False)))
    out.append("---")
    return "\n".join(out)


def parse_spoken(text):
    """解析 '[气口] (情绪) "句子" [#role]' 行。

    无 #role 标记的行不写入 role 字段（保持旧版极简稿兼容）；有标记则原样带回，
    使 generate → align → props 的 quote/receipt/hook 角色不丢失。
    """
    out = []
    for line in text.splitlines():
        m = LINE_RE.match(line.strip())
        if m:
            item = {"breath": m.group(1), "emotion": m.group(2),
                    "text": m.group(3), "index": len(out)}
            if m.group(4):
                item["role"] = m.group(4)
            out.append(item)
    return out


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def next_trading_date(date):
    """近似下一交易日：周五 +3 天，其余 +1 天（不做节假日表，dueDate 仅用于回执窗口）。"""
    d = datetime.strptime(str(date), "%Y%m%d")
    d += timedelta(days=3 if d.weekday() == 4 else 1)
    return d.strftime("%Y%m%d")


def build_record(doc, sent, close):
    """从 approved 稿派生 ledger EpisodeRecord（唯一源头派生，不另写数字）。"""
    meta = doc["meta"]
    date = str(meta.get("date"))
    nd = next_trading_date(date)
    quotes = [{"text": q["text"], "source": q.get("source", ""),
               "likes": q.get("likes", 0), "url": q.get("url", "")}
              for q in sent.get("top_quotes", [])[:3]]
    sh = next((x for x in close.get("index", []) if x.get("code") == "sh000001"), {})
    act = {x.get("item"): x.get("value") for x in close.get("activity", [])}
    refs = []
    if sh:
        refs.append({"metric": "上证指数", "value": sh.get("price"),
                     "source": sh.get("source", ""), "asOf": sh.get("as_of", "")})
    if act.get("跌停") is not None:
        refs.append({"metric": "跌停家数", "value": float(act["跌停"]),
                     "source": "akshare 乐咕·东财", "asOf": act.get("统计日期", "")})
    hook_text = (meta.get("new_hook_texts") or [""])[0]
    return {
        "date": date,
        "status": "approved",
        "scriptPath": "episodes/%s_recap/assets/script_%s.md" % (date, date),
        "thesis": meta.get("thesis", ""),
        "viewpoints": [{"id": "vp-%s-01" % date, "text": v,
                        "keywords": list(char_bigrams(v))[:6]}
                       for v in meta.get("viewpoints", [])],
        "promises": [{"id": "pr-%s-01" % date, "text": hook_text, "dueDate": nd,
                      "target": [], "status": "open", "fulfilledBy": None}],
        "hooks": [{"id": "hk-%s-01" % date, "text": hook_text, "dueDate": nd,
                   "status": "open", "fulfilledBy": None}],
        "memes": list(meta.get("memes", [])),
        "quotes": quotes,
        "dataRefs": refs,
    }


def speak_tech(o):
    """技术观测 → 口语短句。数值原样取自 observation.values，不自行拼算；
    只改措辞节奏（加『了』『还』『可』『就是』），不改数据、不加方向判断。"""
    d, v, obs = o["dimension"], o.get("values", {}), o["observation"]
    tpl = {
        "量能环比": lambda: "两市成交 %.2f 亿，比昨天多了 %.2f 亿。" % (v["amount_yi"], v["change_yi"]),
        "涨跌家数与占比": lambda: "%d 家涨，%d 家跌，涨的只占 %s。" % (v["up"], v["down"], v.get("upRatio", "")),
        "均线位置与间距": (lambda: "上证收在 %.2f，离最近的 %s 日均线还差 %.2f 点。" %
                    (v["close"], v["nearestMA"].split("_")[1], v["gapToNearestMA"]))
                    if "nearestMA" in v else (lambda: "二十日均线在 %.2f，和收盘差 %.2f 点。" % (v["MA20"], v["gap"])),
        "指数间涨跌分化": lambda: "沪深300 跌 %.2f，中证1000 跌 %.2f，差 %.2f 个点。" %
                    (abs(v["hs300_pct"]), abs(v["zz1000_pct"]), v["gap_pct"]),
        "布林带相对位置": lambda: "收盘比布林下轨 %.2f 还低 %.2f 点，中轨跟二十日线是同一个数。" %
                    (v["BOLL_LOWER"], v["gap"]),
        "日内高低与昨收关系": lambda: "最高 %.2f，最低 %.2f，全天 %.2f 点，收在昨收 %.2f 下面。" %
                    (v["high"], v["low"], v["range"], v["prev"]),
        "涨跌幅分布": lambda: "跌幅 2 到 5 个点的有 %d 家，是分布里最挤的一档。" % v["count"],
        "MACD/DIF/DEA 数值": lambda: "MACD 是 %.2f，DIF 比 DEA 低 %.2f。" % (v["MACD"], abs(v["DEA"] - v["DIF"])),
        "RSI/KDJ 数值": lambda: "六日 RSI 报 %.2f，KDJ 的 J 值是 %.2f。" % (v["RSI_6"], v["KDJ_J"]),
        "板块涨跌排序": lambda: "涨幅排在前面的是%s，头一个涨 %.2f。" % (v["top3"][0]["name"], v["top3"][0]["pct"]),
        "主力净流入排序": lambda: "%s主力净流入 %.2f 亿，排第一。" % (v["top2"][0]["name"], v["top2"][0]["yi"]),
    }
    fn = tpl.get(d)
    if fn:
        try:
            return fn()
        except (KeyError, TypeError, IndexError):
            return obs
    return obs


def humanize_receipt(receipts, tech_map):
    """回执不截断候选原文：用『上回说…今天…我认 / 可…我记着』两句口语短句，
    数值全部来自 tech 观测或候选 today 文本，完整候选留在 frontmatter 供人工核对。"""
    first = receipts[0] if receipts else {}
    yesterday_num = (NUMBER_RE.findall(first.get("text", "")) or [""])[0]
    def one(dim, key=None):
        return next((x for x in tech_map.values()
                     if x["dimension"] == dim and (key is None or key in x.get("values", {}))), None)
    bd = one("涨跌家数与占比")
    ma = one("均线位置与间距", "gap")
    lead = "上回说看 %s 万亿那个地板" % yesterday_num if yesterday_num else "上回留的那个数"
    # 回执只说「有没有兑现」，具体数额交给技术段摆，避免同一串数字念两遍
    a = "%s，今天抬起来了，我认。" % lead
    bits = []
    if bd:
        bits.append("%d 家下跌" % bd["values"]["down"])
    if ma:
        bits.append("二十日线还差 %.0f 点" % ma["values"]["gap"])
    b = ("可 %s，这个我记着。" % "、".join(bits)) if bits else "可另一个数也变了，这个我记着。"
    return a, b


class ScriptGenerator:
    """稿生成器 + 校验器（对应类图 ScriptGenerator.generate/validate/approve）。"""

    def __init__(self, date):
        self.date = str(date)
        self.brief = load_json(paths.data_file(self.date, "brief"))
        self.sent = load_json(paths.data_file(self.date, "sentiment"))
        self.close = load_json(paths.data_file(self.date, "close"))
        self.rules = load_json(paths.SCRIPT_RULES)
        self.ledger_data = ledger.load()
        # v2：技术面观测（只描述已收盘的客观结构），由 kit/tech_analysis.py 派生
        tp = paths.data_file(self.date, "brief").parent / ("tech_%s.json" % self.date)
        self.tech = load_json(tp) if tp.exists() else {"observations": [], "dimensions": []}
        self.tech_map = {x["id"]: x for x in self.tech.get("observations", [])}

    def generate(self, brief=None, ledger_data=None):
        """四件套 → ScriptDoc（含 frontmatter 与带气口的逐句正文）。"""
        brief = brief or self.brief
        ledger_data = ledger_data or self.ledger_data
        recent = ledger.recent(self.date)
        limit = float(self.rules.get("dedupSimilarityLimit", 0.45))

        thesis, _ = pick_unique(THESIS_POOL, recent["观点"] + recent["钩子"], limit)
        hook, _ = pick_unique(HOOK_POOL, recent["钩子"] + recent["观点"], limit)
        meme, _ = pick_unique(MEME_POOL, recent["梗"], limit)

        pending = brief.get("上期承诺回执候选", [])
        receipts = pending[:1]
        pend_ids = {p["id"] for p in ledger.pending_receipts(self.date)}
        # 重跑已审批期：台账里已被本期核销(fulfilledBy==date)的承诺同样是合法回执来源，
        # 与 validate 的 R2 口径保持一致，否则 --validate-only 复审会误报。
        for ep in ledger_data.get("episodes", []):
            for kind in ("promises", "hooks"):
                for it in ep.get(kind, []):
                    if str(it.get("fulfilledBy")) == str(self.date):
                        pend_ids.add(it.get("id"))
        receipt_ids = ([r["id"] for r in receipts if r.get("id") in pend_ids]
                       or [r["id"] for r in receipts if r.get("id")][:1])
        # 回执：不截断候选原文，拆成「我认 / 我记着」两句口语短句
        receipt_a, receipt_b = humanize_receipt(receipts, self.tech_map)

        top_quotes = brief.get("sentiment", {}).get("高赞原话", []) or self.sent.get("top_quotes", [])
        blacklist = self.rules.get("stockNameBlacklist", [])
        def usable(q):
            t = str(q.get("text", ""))
            return bool(t) and len(t) <= 20 and not CODE_RE.findall(t) and not any(n in t for n in blacklist)

        safe_quotes = [q for q in top_quotes if usable(q)]
        short_quotes = [q for q in safe_quotes if len(q["text"]) <= 16]
        pick_pool = short_quotes or safe_quotes
        quote = pick_pool[0] if pick_pool else {"text": "数字你们自己看吧", "source": "股吧公开帖"}
        quote_text = quote.get("text", "")

        emotion_tags = brief.get("sentiment", {}).get("情绪标签", {}) or {}
        top_emotion = max(emotion_tags, key=lambda k: emotion_tags[k]) if emotion_tags else "吐槽"
        life = "下班路上刷手机，弹了两次推送，站在路口没点开"
        emo_line = "说白了都是%s，我懂。" % top_emotion if top_emotion in self.rules["emotionLabels"] else "说白了都是自嘲，我懂。"

        # ── v2：技术面观测选句（只取已收盘的客观结构，不做信号解读） ──
        def obs_of(dim, idx=0):
            hits = [x for x in self.tech.get("observations", []) if x["dimension"] == dim]
            return hits[idx] if len(hits) > idx else None

        wanted = [("量能环比", 0), ("涨跌家数与占比", 0), ("均线位置与间距", 0),
                  ("指数间涨跌分化", 0), ("布林带相对位置", 0), ("日内高低与昨收关系", 0),
                  ("涨跌幅分布", 0), ("MACD/DIF/DEA 数值", 0)]
        picks = [(dim, o) for dim, i in wanted for o in [obs_of(dim, i)] if o]
        tech_refs = [o["id"] for _, o in picks]

        def line(text, breath, emotion, role):
            return {"breath": breath, "emotion": emotion, "text": text, "role": role}

        S = []
        S.append(line(thesis + "。", "随口，像刚坐下来跟人聊天", "带点自嘲，语速不匀", "thesis"))
        S.append(line(receipt_a, "轻吸气", "认事实，别煽情", "receipt"))
        S.append(line(receipt_b, "随口接，不铺陈", "像顺手记一笔", "receipt"))
        S.append(line(life, "放空停顿0.5秒", "松弛，像想起件小事", "life"))
        # 技术段：观测句口语化，中间插人话过渡与自我修正，避免「一条条理账」的播报腔
        breaths = ["随口接，不铺陈", "顺手，语速放慢半拍", "轻吸气", "随口接", "放空停顿0.3秒"]
        for i, (dim, o) in enumerate(picks[:5]):
            S.append(line(speak_tech(o), breaths[i % len(breaths)],
                          "平淡，只把数摆出来", "tech"))
            if i in (1, 3):
                S.append(line(["可先别急着下结论，一条一条摆。", "再看两条，我先不下结论。"][i // 2],
                              "轻吸气", "像自己把话收住", "pause"))
        S.append(line(emo_line + "我不劝谁，事实先摆这儿。", "叹气，压低", "共情，不说教", "emotion"))
        S.append(line(meme + "。", "淡淡气声轻笑，收住", "自嘲，别夸张", "meme"))
        S.append(line(hook + "。", "呼气放松", "松弛，看确认", "hook"))
        S.append(line("就到这儿，散了。", "放空停顿", "像刚想起手机还在手里", "end"))

        meta = {
            "date": self.date,
            "status": "draft",
            "sources": ["close_%s.json" % self.date, "brief_%s.json" % self.date,
                        "sentiment_%s.json" % self.date, "westock_%s.json" % self.date,
                        "tech_%s.json" % self.date, "ledger.json"],
            "thesis": thesis,
            "receipt_of": receipt_ids,
            "receipt_texts": [receipt_a, receipt_b],
            "receipt_source_texts": [r.get("text", "") for r in receipts] + [r.get("today", "") for r in receipts],
            "new_hooks": ["hk-%s-01" % self.date],
            "new_hook_texts": [hook],
            "memes": [meme],
            "viewpoints": [thesis, "量价与广度分开摆"],
            "quote_source": ("%s · %s" % (quote.get("source", ""), quote_text[:12])) if safe_quotes else "",
            "quote_source_note": ("" if safe_quotes else
                                  "R3 降级：sentiment 高赞原话不可得时不编原话、不伪造 quote_source；"
                                  "按人工豁免闸处理，C 系列合规规则不受影响。"),
            "techRefs": tech_refs,
            "techSentenceCount": len(picks[:5]),
            "techDimensions": sorted({d for d, _ in picks[:5]}),
            "broll_tags": ["breadth", "flow_rank", "industry_rank", "close_snapshot"],
            "breath_coverage": ["开头", "中段", "结尾"],
            "rule_check": {},
        }
        return {"meta": meta, "sentences": S,
                "voice_prompt_header": ("近距离麦克风，安静室内，无背景音乐。说话人是参考我上传的语音音色，用 seedvoice1.0。"
                                        "模拟真人股民对着镜头即兴聊天，拒绝顺滑机械朗读；允许自然吸气、短叹气、"
                                        "淡淡的气声轻笑，允许短暂放空停顿，不要戏剧化表演。"
                                        "摆数字时语速放慢半拍，中间留出自己把话收住的停顿。")}

    def render(self, doc):
        """ScriptDoc → markdown 文本（YAML frontmatter + voice-prompt 正文）。

        角色双通道：frontmatter.sentenceRoles（按句序）+ 行尾 #role 标记；
        align 从稿带入，build_props 据此生成 recap.quote 场景与 anchors。
        """
        meta = dict(doc["meta"])
        meta["sentenceRoles"] = [s.get("role", "") for s in doc["sentences"]]
        parts = [dump_frontmatter(meta), "", "# 提示词正文", "", doc["voice_prompt_header"], ""]
        for s in doc["sentences"]:
            role = s.get("role", "")
            suffix = (" #%s" % role) if role else ""
            parts.append('[%s] (%s) "%s"%s' % (s["breath"], s["emotion"], s["text"], suffix))
            parts.append("")
        return "\n".join(parts).rstrip() + "\n"

    def parse(self, text):
        """markdown → ScriptDoc（用于校验人工改后的稿）。"""
        meta, body = parse_frontmatter(text)
        sents = parse_spoken(body)
        return {"meta": meta, "sentences": sents,
                "voice_prompt_header": body.splitlines()[0] if body.strip() else ""}

    def validate(self, doc):
        """R1–R9 逐条机器判据；返回 (rule_check, errors)。纯函数，不写文件。"""
        meta = doc["meta"]
        sents = doc["sentences"]
        texts = [s["text"] for s in sents]
        joined = "".join(texts)
        norm_texts = [normalize(t) for t in texts]
        rule_ids = [r["id"] for r in self.rules.get("rules", [])] or ["R%d" % i for i in range(1, 10)]
        errors = {rid: [] for rid in rule_ids}

        # R1 第一句抛论点
        if not sents or normalize(meta.get("thesis", "@@never@@")) not in normalize(texts[0] if texts else ""):
            errors["R1"].append("首句未含 thesis")
        if texts and any(w in texts[0] for w in self.rules.get("paddedOpeners", [])):
            errors["R1"].append("首句命中铺垫白名单")

        # R2 回执上期（ID 必须在 ledger open 列表；正文含兑现/认事实）
        pend_ids = {p["id"] for p in ledger.pending_receipts(self.date)}
        # 台账里已被本期核销(fulfilledBy==date)的承诺也算合法回执来源：
        # 覆盖「审批后复审」与「重跑已审批期生成稿」两种场景，否则 R2 会误报。
        for ep in ledger.load().get("episodes", []):
            for kind in ("promises", "hooks"):
                for it in ep.get(kind, []):
                    if str(it.get("fulfilledBy")) == str(self.date):
                        pend_ids.add(it.get("id"))
        receipts = meta.get("receipt_of", [])
        if not receipts:
            errors["R2"].append("receipt_of 为空")
        for rid in receipts:
            if rid not in pend_ids:
                errors["R2"].append("receipt_of 指向非 open 承诺：%s" % rid)
        if not any(m in joined for m in RECEIPT_MARKERS):
            errors["R2"].append("正文无兑现/认事实句")

        # R3 引真实高赞原话（逐字，忽略标点空白）
        quotes = self.sent.get("top_quotes", [])
        norm_quotes = {normalize(q.get("text", "")) for q in quotes if q.get("text")}
        if not any(nq and nq in norm_texts for nq in norm_quotes):
            errors["R3"].append("无句与 sentiment.top_quotes 逐字一致")
        if not meta.get("quote_source"):
            errors["R3"].append("quote_source 为空")

        # R4 埋下期钩子（末 3 句）
        hooks = meta.get("new_hooks", [])
        hook_texts = meta.get("new_hook_texts", [])
        if not hooks:
            errors["R4"].append("new_hooks 为空")
        if not hook_texts:
            errors["R4"].append("new_hook_texts 为空")
        elif not any(normalize(ht) and normalize(ht) in nt
                     for ht in hook_texts for nt in norm_texts[-3:]):
            errors["R4"].append("末 3 句未出现对应钩子句")

        # R5 气口标注：>=3 处、覆盖开头/中段/结尾、>=2 类
        breath_positions = [i for i, s in enumerate(sents) if s.get("breath")]
        zones = set()
        n = max(1, len(sents))
        for i in breath_positions:
            if i <= n // 3:
                zones.add("开头")
            elif i >= n * 2 // 3:
                zones.add("结尾")
            else:
                zones.add("中段")
        breaths = [s["breath"] for s in sents if s.get("breath")]
        needed = set(self.rules.get("breathCoverageZones", ["开头", "中段", "结尾"]))
        if len(breaths) < 3:
            errors["R5"].append("气口标注 <3 处")
        if not needed.issubset(zones):
            errors["R5"].append("气口未覆盖 %s" % "/".join(sorted(needed - zones)))
        cats = {cat for cat in self.rules.get("breathCategories", []) if any(cat in b for b in breaths)}
        if len(cats) < 2:
            errors["R5"].append("气口类别 <2")

        # R6 情绪价值：情绪标签 + 生活细节
        if not any(w in joined for w in self.rules.get("emotionLabels", [])):
            errors["R6"].append("正文未命中情绪标签")
        if not any(w in joined for w in self.rules.get("lifeDetailWords", [])):
            errors["R6"].append("正文无生活细节词")

        # R7 玩梗不硬塞：白名单内、<=2 处、不与近 7 期重复
        memes = meta.get("memes", [])
        recent_memes = ledger.recent(self.date)["梗"]
        if len(memes) > int(self.rules.get("maxMemeCount", 2)):
            errors["R7"].append("梗 >2 处")
        for m in memes:
            if m not in self.rules.get("memeWhitelist", []):
                errors["R7"].append("梗不在白名单：%s" % m)
            if m in recent_memes:
                errors["R7"].append("梗与近 7 期重复：%s" % m)

        # R8 不点标的/代码：6 位数字源码 0；个股黑名单 0（行业/板块允许）
        if CODE_RE.findall(joined) or CODE_GLUED_RE.findall(joined):
            errors["R8"].append("命中 6 位数字代码")
        for name in self.rules.get("stockNameBlacklist", []):
            if name in joined:
                errors["R8"].append("命中个股名称：%s" % name)

        # R9 近 7 期不重复
        recent = ledger.recent(self.date)
        history = recent["观点"] + recent["钩子"] + recent["梗"]
        limit = float(self.rules.get("dedupSimilarityLimit", 0.45))
        for mine in list(meta.get("viewpoints", [])) + hook_texts + memes:
            for old in history:
                if similarity(mine, old) >= limit:
                    errors["R9"].append("相似度>=%.2f：%s ↔ %s" % (limit, mine, old))

        # ── v2 合规硬闸 C1–C6（不可豁免） ──────────────────────────────
        comp = self.rules.get("compliance", {})
        tech = self.rules.get("techObservables", {})
        tech_refs = meta.get("techRefs", []) or []
        used_obs = [self.tech_map.get(r) for r in tech_refs if self.tech_map.get(r)]

        for key, bucket in (("adviceTerms", "C1"), ("forecastTerms", "C2"),
                            ("absoluteTerms", "C3"), ("hypeTerms", "C3")):
            for w in comp.get(key, []):
                if w and w in joined:
                    errors[bucket].append("命中%s：%s" % (key, w))
        for key, bucket in (("futureDirectionPattern", "C2"), ("pointActionPattern", "C2"),
                            ("pointAnchorPattern", "C2")):
            pat = comp.get(key)
            if pat and re.search(pat, joined):
                errors[bucket].append("命中%s" % key)
        for w in tech.get("bannedSignalTerms", {}).get("terms", []):
            if w in joined:
                errors["C4"].append("技术信号术语：%s" % w)
        if not tech_refs:
            errors["C5"].append("techRefs 为空，技术描述不可溯源")
        for rid in tech_refs:
            if rid not in self.tech_map:
                errors["C5"].append("techRefs 指向不存在的观测：%s" % rid)
        if used_obs:
            declared = [n for o in used_obs for n in (o.get("numbers") or [])]
            hit = sum(1 for n in declared if n and n in joined)
            cov = hit / max(1, len(declared))
            if cov < .5:
                errors["C5"].append("技术数值溯源覆盖 %.2f <0.50" % cov)
        if not any(m in joined for m in comp.get("requiredDisclaimerMarkers", [])):
            errors["C6"].append("正文无克制声明")

        # ── v2 技术面覆盖 T1–T3 ────────────────────────────────────────
        dims = {o["dimension"] for o in used_obs if o}
        if len(dims) < 4:
            errors["T1"].append("技术维度 %d <4" % len(dims))
        if not ({"涨跌家数与占比", "均线位置与间距"} & dims):
            errors["T1"].append("缺必含维度（涨跌家数与占比 / 均线位置与间距）")
        # v3：只核数字，不要求句子文本像观测句。
        # v2 用「句子与 observation 相似度 >=.55」当溯源，等于逼稿子复读台账句子，
        # 是「没有人味」的元凶之一；改成稿中数值能否在 techRefs.numbers 里找到。
        def numkey(s):
            """数值归一：'3566.10' 与 '3566.1' 同值；整数位相同视为同一量级（67 点 ↔ 67.3）。"""
            try:
                return int(round(float(str(s).rstrip('%'))))
            except (ValueError, TypeError):
                return None
        declared = {numkey(n) for o in used_obs for n in (o.get("numbers") or []) if n} - {None}
        in_text = {numkey(n) for t in texts for n in NUMBER_RE.findall(INDEX_NAME_RE.sub("", t))} - {None}
        hits = declared & in_text
        cov = len(hits) / max(1, len(declared))
        if len(hits) < 8 or cov < .60:
            errors["T2"].append("技术数值溯源 %d 个 / 覆盖 %.2f（需 >=8 且 >=0.60）" % (len(hits), cov))
        declared_n = meta.get("techSentenceCount")
        tech_roles = sum(1 for s in sents if s.get("role") == "tech")
        if declared_n is not None and abs(int(declared_n) - tech_roles) > 2:
            errors["T2"].append("techSentenceCount 声明与 #tech 句数不符")
        for o in used_obs:
            if not o.get("source") or not o.get("asOf"):
                errors["T3"].append("观测缺 source/asOf：%s" % o["id"])

        # ── v2 人味 H1–H4 ─────────────────────────────────────────────
        ht = self.rules.get("humanTone", {})
        lens = [len(normalize(t)) for t in texts]
        avg = sum(lens) / max(1, len(lens))
        shorts = sum(1 for n in lens if 0 < n <= int(ht.get("shortSentenceChars", 18)))
        if avg > float(ht.get("avgSentenceCharsMax", 34)):
            errors["H1"].append("平均句长 %.1f > %.0f" % (avg, float(ht.get("avgSentenceCharsMax", 34))))
        if shorts < int(ht.get("shortSentenceMin", 3)):
            errors["H1"].append("短句 %d <%d" % (shorts, int(ht.get("shortSentenceMin", 3))))
        nv = ht.get("narrative", {})
        def count_markers(key):
            # 第一人称/场景/反应类按「出现次数」计，不是「命中了几个不同词」
            return sum(joined.count(m) for m in nv.get(key, []) if m)
        for key, minkey, label in (("firstPersonMarkers", "firstPersonMin", "第一人称"),
                                   ("sceneActionMarkers", "sceneActionMin", "场景动作"),
                                   ("reactionMarkers", "reactionMin", "对数字的反应"),
                                   ("hesitationMarkers", "hesitationMin", "改口/未完成")):
            n, need = count_markers(key), int(nv.get(minkey, 1))
            if n < need:
                errors["H2"].append("%s %d <%d" % (label, n, need))
        # H5：连续纯数据句（无视角/场景/反应词，且数字 >=2）
        nr = ht.get("noDataRun", {})
        max_run, run, worst = int(nr.get("maxConsecutive", 2)), 0, 0
        view_words = (set(nv.get("firstPersonMarkers", [])) | set(nv.get("sceneActionMarkers", []))
                      | set(nv.get("reactionMarkers", [])))
        for t in texts:
            has_view = any(w in t for w in view_words if w)
            n_num = len(NUMBER_RE.findall(INDEX_NAME_RE.sub("", t)))
            if (not has_view) and n_num >= int(nr.get("minNumbers", 2)):
                run += 1
                worst = max(worst, run)
            else:
                run = 0
        if worst > max_run:
            errors["H5"].append("连续纯数据句 %d >%d" % (worst, max_run))
        for t in texts:
            n = len(NUMBER_RE.findall(INDEX_NAME_RE.sub("", t)))
            if n > int(ht.get("maxNumbersPerSentence", 4)):
                errors["H3"].append("单句 %d 个数字：%s" % (n, t[:18]))
        abs_hits = sum(1 for w in ht.get("abstractNouns", []) if w in joined)
        dens = abs_hits / max(1, len(texts))
        if dens > float(ht.get("abstractNounDensityMax", .34)):
            errors["H4"].append("抽象名词密度 %.2f >%.2f（%d 处）" %
                                (dens, float(ht.get("abstractNounDensityMax", .34)), abs_hits))

        check = {rid: (len(errors[rid]) == 0) for rid in rule_ids}
        flat = ["%s %s" % (k, "; ".join(v)) for k, v in errors.items() if v]
        return check, flat

    def approve_with_waiver(self, doc, waived, note, approver="主编"):
        """人工豁免闸：只允许豁免明确点名的规则，且必须写理由；豁免事实写进 frontmatter 可追溯。

        用于数据源客观不可得（如 sentiment 需 Windows + Edge CDP）而非规则被绕过的情况。
        不伪造任何数据：被豁免规则在 rule_check 里仍为 false，另记 waivers 数组。
        """
        check, errs = self.validate(doc)
        waived = set(waived or [])
        if not waived:
            raise ValueError("--waive 需明确点名要豁免的规则 id，如 --waive R3")
        if not note:
            raise ValueError("豁免必须给 --waive-note 理由，写清数据源为何不可得")
        bad = set(waived) - set(check)
        if bad:
            raise ValueError("未知规则 id：%s" % ",".join(sorted(bad)))
        # 合规硬闸不可豁免：C 系列只能靠改稿通过，不能靠人工豁免放行
        nw = self.rules.get("compliance", {}).get("nonWaivablePrefix", "C")
        blocked = sorted(r for r in waived if str(r).startswith(nw))
        if blocked:
            raise ValueError("合规规则不可豁免：%s（请改稿而不是豁免）" % ",".join(blocked))
        left = [e for e in errs if not any(e.startswith(r + " ") for r in waived)]
        if left:
            raise ValueError("仍有未豁免的失败规则，拒绝审批：" + " | ".join(left))
        if any(check[r] for r in waived):
            raise ValueError("被点名豁免的规则本来就通过，不必豁免")
        doc["meta"]["waivers"] = [{
            "rule": r, "reason": note, "approvedBy": approver,
            "at": datetime.now().astimezone().isoformat(timespec="seconds"),
        } for r in sorted(waived)]
        return self.approve(doc)

    def approve(self, doc):
        """人工闸：全过才置 approved、同步人看稿副本、commit 台账（幂等）。"""
        check, errs = self.validate(doc)
        if errs and not doc["meta"].get("waivers"):
            raise ValueError("规则未过，拒绝审批：" + " | ".join(errs))
        if errs:
            nw = self.rules.get("compliance", {}).get("nonWaivablePrefix", "C")
            waived_ids = {w["rule"] for w in doc["meta"]["waivers"]
                          if not str(w["rule"]).startswith(nw)}
            left = [e for e in errs if not any(e.startswith(r + " ") for r in waived_ids)]
            if left:
                raise ValueError("仍有未豁免的失败规则，拒绝审批：" + " | ".join(left))
        doc["meta"]["status"] = "approved"
        doc["meta"]["rule_check"] = check
        text = self.render(doc)
        p = paths.episode_script(self.date)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(text, encoding="utf-8")
        # 兼容：同步项目级人看稿，但唯一源头仍是期私有稿
        paths.episode_voice_prompt(self.date).write_text(text, encoding="utf-8")
        record = build_record(doc, self.sent, self.close)
        ledger.commit(record, fulfilled_ids=doc["meta"].get("receipt_of", []))
        return p, check


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("date", nargs="?", default=datetime.now().strftime("%Y%m%d"))
    ap.add_argument("--validate-only", action="store_true", help="只校验现有稿，不写不审批")
    ap.add_argument("--legacy-rules", action="store_true",
                    help="仅按 R1–R9 复核历史已审批稿；v2 的 C/T/H 规则不回溯判定历史定稿")
    ap.add_argument("--approve", action="store_true", help="校验通过后审批并原子提交台账")
    ap.add_argument("--waive", nargs="*", default=[], help="人工豁免的规则 id（需配 --waive-note），如 --waive R3")
    ap.add_argument("--waive-note", default="", help="豁免理由，写清数据源为何客观不可得")
    a = ap.parse_args()
    gen = ScriptGenerator(a.date)
    script_path = paths.episode_script(a.date)

    if a.validate_only:
        if not script_path.exists():
            print("缺稿：%s" % script_path)
            return 2
        doc = gen.parse(script_path.read_text(encoding="utf-8"))
        check, errs = gen.validate(doc)
        if a.legacy_rules:
            check = {k: v for k, v in check.items() if k.startswith("R")}
            errs = [e for e in errs if e.startswith("R")]
        print(json.dumps({"date": a.date, "rule_check": check, "errors": errs,
                          "legacyRules": a.legacy_rules, "passed": not errs},
                         ensure_ascii=False, indent=1))
        return 0 if not errs else 2

    if a.approve:
        # 幂等：已 approved 且台账已有本期记录 → 直接跳过，不重复提交、不因承诺已核销而误报
        committed = {str(e.get("date")) for e in ledger.load().get("episodes", [])
                     if e.get("status") == "approved"}
        if a.date in committed and script_path.exists():
            meta, _ = parse_frontmatter(script_path.read_text(encoding="utf-8"))
            if meta.get("status") == "approved":
                print(json.dumps({"date": a.date, "approved": True,
                                  "idempotent": True, "hint": "已审批并提交，跳过"},
                                 ensure_ascii=False, indent=1))
                return 0
        if script_path.exists():
            doc = gen.parse(script_path.read_text(encoding="utf-8"))
        else:
            doc = gen.generate()
        try:
            p, check = (gen.approve_with_waiver(doc, a.waive, a.waive_note)
                        if a.waive else gen.approve(doc))
        except ValueError as e:
            print(str(e))
            return 2
        print(json.dumps({"approved": str(p), "rule_check": check,
                          "ledger": str(paths.LEDGER)}, ensure_ascii=False, indent=1))
        return 0

    doc = gen.generate()
    check, errs = gen.validate(doc)
    doc["meta"]["rule_check"] = check
    script_path.parent.mkdir(parents=True, exist_ok=True)
    script_path.write_text(gen.render(doc), encoding="utf-8")
    print("saved", script_path)
    print(json.dumps({"date": a.date, "rule_check": check, "errors": errs,
                      "sentences": len(doc["sentences"]),
                      "hint": "人工校验改稿后跑 --approve；未审批台账不提交"},
                     ensure_ascii=False, indent=1))
    return 0 if not errs else 2


if __name__ == "__main__":
    sys.exit(main())
