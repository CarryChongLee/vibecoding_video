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

# ── 生成候选池（均为具象短句，不含个股/代码） ──────────────────────────
THESIS_POOL = [
    "高开别追，量说了算",
    "跌得没脾气，手别痒",
    "红是红了，别急着乐",
    "指数装睡，个股装死",
    "今天这盘，专治手痒",
    "账户绿了，心别跟着绿",
    "涨的总是别人的",
    "缩量反包多是假动作",
    "量没回来，谁涨都白搭",
    "跌停少了，也别高兴太早",
]
HOOK_POOL = [
    "下回量真回来，我再看",
    "下周盯3632，一个字不多说",
    "成交额上1.5万亿，再说",
    "下回跌停再破二十，我认输",
    "板块轮到谁，下回聊",
    "周末翻完账户，咱们接着聊",
    "哪天缩量新高，我才动手",
]
MEME_POOL = ["戒掉随手单", "说一半", "认事实", "我先把手机扔一边", "手痒是病", "别装"]
RECEIPT_MARKERS = ["我认", "认事实", "兑现", "少了", "我记着", "说一半"]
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


class ScriptGenerator:
    """稿生成器 + 校验器（对应类图 ScriptGenerator.generate/validate/approve）。"""

    def __init__(self, date):
        self.date = str(date)
        self.brief = load_json(paths.data_file(self.date, "brief"))
        self.sent = load_json(paths.data_file(self.date, "sentiment"))
        self.close = load_json(paths.data_file(self.date, "close"))
        self.rules = load_json(paths.SCRIPT_RULES)
        self.ledger_data = ledger.load()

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
        receipt_ids = [r["id"] for r in receipts if r.get("id")]
        receipt_text = receipts[0].get("text", "") if receipts else "上期那两个数"
        receipt_short = receipt_text[:10]
        # 回执句：兑现或认事实（说一半，不下满结论）
        receipt_line = "%s，我认。" % receipt_short if len(receipt_short) >= 4 else "上期那两个，我认。"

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
        life = "下班路上刷手机，手又痒了"
        emo_line = "说白了都是%s，我懂。" % top_emotion if top_emotion in self.rules["emotionLabels"] else "说白了都是自嘲，我懂。"

        act = {x.get("item"): x.get("value") for x in self.close.get("activity", [])}
        dt = act.get("跌停")
        zt = act.get("涨停")
        data_line = ("跌停%s家，量还没回来。" % int(dt)) if dt is not None else "数字你们自己看吧。"

        sentences = [
            {"breath": "随口，像刚坐下来跟人聊天", "emotion": "带点自嘲，语速不匀", "text": thesis + "。", "role": "thesis"},
            {"breath": "轻吸气", "emotion": "随意带过，不铺陈", "text": receipt_line, "role": "receipt"},
            {"breath": "短吸气", "emotion": "压低，像在回想", "text": life, "role": "life"},
            {"breath": "", "emotion": "平淡，不下满结论", "text": data_line, "role": "data"},
            {"breath": "随口接", "emotion": "像刷到评论，念出来，别演", "text": quote_text, "role": "quote"},
            {"breath": "叹气", "emotion": "聊到情绪，松下来", "text": emo_line, "role": "emotion"},
            {"breath": "", "emotion": "自嘲，别夸张", "text": meme + "。", "role": "meme"},
            {"breath": "", "emotion": "聊天快结束，突然收住", "text": hook + "。", "role": "hook"},
            {"breath": "放空停顿", "emotion": "像刚想起手机还在手里", "text": "就到这儿，散了。", "role": "end"},
        ]

        meta = {
            "date": self.date,
            "status": "draft",
            "sources": ["close_%s.json" % self.date, "brief_%s.json" % self.date,
                        "sentiment_%s.json" % self.date, "ledger.json"],
            "thesis": thesis,
            "receipt_of": receipt_ids,
            "receipt_texts": [receipt_line],
            "new_hooks": ["hk-%s-01" % self.date],
            "new_hook_texts": [hook],
            "memes": [meme],
            "viewpoints": [thesis, data_line.rstrip("。")],
            "quote_source": "%s · %s" % (quote.get("source", "股吧公开帖"), quote_text[:12]),
            "broll_tags": ["breadth", "flow_rank", "industry_rank"],
            "breath_coverage": ["开头", "中段", "结尾"],
            "rule_check": {},
        }
        return {"meta": meta, "sentences": sentences,
                "voice_prompt_header": ("近距离麦克风，安静室内，无背景音乐。说话人是参考我上传的语音音色，用 seedvoice1.0。"
                                        "模拟真人股民对着镜头即兴聊天，拒绝顺滑机械朗读；允许自然吸气、短叹气、"
                                        "淡淡的气声轻笑，允许短暂放空停顿，不要戏剧化表演。")}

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
        errors = {("R%d" % i): [] for i in range(1, 10)}

        # R1 第一句抛论点
        if not sents or normalize(meta.get("thesis", "@@never@@")) not in normalize(texts[0] if texts else ""):
            errors["R1"].append("首句未含 thesis")
        if texts and any(w in texts[0] for w in self.rules.get("paddedOpeners", [])):
            errors["R1"].append("首句命中铺垫白名单")

        # R2 回执上期（ID 必须在 ledger open 列表；正文含兑现/认事实）
        pend_ids = {p["id"] for p in ledger.pending_receipts(self.date)}
        # 审批后复审：台账里已被本期核销(fulfilledBy==date)的承诺也算合法回执来源，
        # 否则 commit 之后再跑 --validate-only 会把 R2 误判成「指向非 open 承诺」。
        if str(meta.get("status")) == "approved":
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

        check = {("R%d" % i): (len(errors["R%d" % i]) == 0) for i in range(1, 10)}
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
            waived_ids = {w["rule"] for w in doc["meta"]["waivers"]}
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
        print(json.dumps({"date": a.date, "rule_check": check, "errors": errs,
                          "passed": not errs}, ensure_ascii=False, indent=1))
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
