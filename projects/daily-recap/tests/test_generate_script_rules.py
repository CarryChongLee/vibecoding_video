# -*- coding: utf-8 -*-
"""generate_script.py R1–R9 逐条反例测试：证明每条判据不是摆设。"""
import copy
import json

import pytest

import generate_script as gs

QUOTE = "今天这盘真磨人"


@pytest.fixture
def rules():
    return json.loads(gs.paths.SCRIPT_RULES.read_text(encoding="utf-8"))


@pytest.fixture
def validator(monkeypatch, rules):
    """纯校验器：绕开 __init__ 的文件 IO，注入可控的 ledger 查询与情绪数据。"""
    gen = object.__new__(gs.ScriptGenerator)
    gen.date = "20261222"
    gen.rules = rules
    gen.sent = {"top_quotes": [{"text": QUOTE, "source": "雪球", "likes": 10}]}
    monkeypatch.setattr(gs.ledger, "pending_receipts", lambda d: [
        {"id": "pr-old-01", "text": "上期判断", "dueDate": "20261222", "type": "promise"}
    ])
    monkeypatch.setattr(gs.ledger, "recent", lambda d, n=None: {
        "N": 7, "日期": [],
        "观点": ["昨天的旧观点"], "钩子": ["上次的旧钩子"],
        "梗": ["戒掉随手单"], "原话": [], "数据": [], "ids": [],
    })
    return gen


@pytest.fixture
def base_doc():
    """一条 9 句、R1–R9 全过的稿。气口分布：开头 0-3 / 中段 4-5 / 结尾 6-8。"""
    return {
        "meta": {
            "date": "20261222",
            "status": "draft",
            "thesis": "指数装睡，个股装死",
            "receipt_of": ["pr-old-01"],
            "new_hooks": ["hk-20261222-01"],
            "new_hook_texts": ["周末翻完账户，咱们接着聊"],
            "memes": ["说一半"],
            "viewpoints": ["指数装睡，个股装死", "跌停22家，量还没回来"],
            "quote_source": "雪球 · 今天这盘真磨人",
        },
        "sentences": [
            {"breath": "随口", "emotion": "带点自嘲", "text": "指数装睡，个股装死。"},
            {"breath": "轻吸气", "emotion": "随意带过", "text": "上期那两个数，我认。"},
            {"breath": "短吸气", "emotion": "压低", "text": "下班路上刷手机，手又痒了"},
            {"breath": "", "emotion": "平淡", "text": "跌停22家，量还没回来。"},
            {"breath": "随口接", "emotion": "念出来", "text": QUOTE},
            {"breath": "叹气", "emotion": "松下来", "text": "说白了都是吐槽，我懂。"},
            {"breath": "", "emotion": "自嘲", "text": "说一半。"},
            {"breath": "", "emotion": "突然收住", "text": "周末翻完账户，咱们接着聊。"},
            {"breath": "放空停顿", "emotion": "放空", "text": "就到这儿，散了。"},
        ],
        "voice_prompt_header": "模拟真人股民聊天。",
    }


def test_base_doc_passes_all_rules(validator, base_doc):
    check, errors = validator.validate(base_doc)
    assert errors == [], "基线稿应全过，实际错误：%s" % errors
    assert all(check.values()), check


# ── 逐条反例 ──────────────────────────────────────────────────────────
def _r1(doc):
    doc["sentences"][0]["text"] = "大家好，指数装睡，个股装死。"


def _r2(doc):
    doc["meta"]["receipt_of"] = []


def _r3(doc):
    doc["sentences"][4]["text"] = "随便说一句不相干的话"


def _r4(doc):
    doc["sentences"][7]["text"] = "今天内容就到这里，谢谢观看。"


def _r5(doc):
    # 只在开头留 1 处气口，中段/结尾全空
    for i, s in enumerate(doc["sentences"]):
        s["breath"] = "轻吸气" if i == 0 else ""


def _r6(doc):
    doc["sentences"][2]["text"] = "指数窄幅震荡。"
    doc["sentences"][5]["text"] = "盘面缩量整理。"


def _r7(doc):
    doc["meta"]["memes"] = ["说一半", "编出来的怪梗"]


def _r9(doc):
    doc["meta"]["viewpoints"] = ["昨天的旧观点"]


@pytest.mark.parametrize("rule, mutate", [
    ("R1", _r1), ("R2", _r2), ("R3", _r3), ("R4", _r4),
    ("R5", _r5), ("R6", _r6), ("R7", _r7), ("R9", _r9),
])
def test_rule_rejects_counterexample(validator, base_doc, rule, mutate):
    doc = copy.deepcopy(base_doc)
    mutate(doc)
    check, errors = validator.validate(doc)
    assert check[rule] is False, "%s 反例未被判 false：errors=%s" % (rule, errors)
    assert any(e.startswith(rule) for e in errors)


@pytest.mark.parametrize("bad_text", ["600519", "我买了贵州茅台", "代码000001"])
def test_r8_rejects_stock_code_and_name(validator, base_doc, bad_text):
    """R8：6 位代码与个股名黑名单必须判 false（行业/板块名允许）。"""
    doc = copy.deepcopy(base_doc)
    doc["sentences"][3]["text"] = bad_text
    check, errors = validator.validate(doc)
    assert check["R8"] is False, "R8 反例 %r 未被拦住" % bad_text
    assert any("R8" in e for e in errors)


def test_r8_allows_industry_and_sector_names(validator, base_doc):
    """R8：行业/板块名允许，不应误杀。"""
    doc = copy.deepcopy(base_doc)
    doc["sentences"][3]["text"] = "半导体板块走强，成交额近1.5万亿。"
    check, errors = validator.validate(doc)
    assert check["R8"] is True, errors


def test_r9_threshold_is_configurable(validator, base_doc, monkeypatch):
    """R9 阈值来自 script_rules.json：近似稿在低阈值被拒、高阈值放行。"""
    doc = copy.deepcopy(base_doc)
    doc["meta"]["viewpoints"] = ["昨天的旧观点啊"]  # 与历史高度相似
    validator.rules = dict(validator.rules, dedupSimilarityLimit=0.01)
    strict, strict_err = validator.validate(doc)
    assert strict["R9"] is False, strict_err
    validator.rules = dict(validator.rules, dedupSimilarityLimit=0.99)
    loose, _ = validator.validate(doc)
    assert loose["R9"] is True, "高阈值下不应再判重复"
