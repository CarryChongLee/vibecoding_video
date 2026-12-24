# -*- coding: utf-8 -*-
"""写稿简报构建（P0-4 输入）：close + sentiment + ledger → data/brief_<date>.json。

T1：把 ledger.pending_receipts(date) 与 recent(date, N=7) 写入简报；
同时汇总 9 条写稿硬规则、Q1 数据口径、市场/情绪数据，供 generate_script.py 消费。
"""
import json
import os
import sys
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "pipeline"))
sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
import ledger

RULES = [
    "R1 第一句抛论点，不铺垫",
    "R2 回执上期的承诺/判断，兑现或认事实（认事实不硬认错）",
    "R3 引真实股民高赞原话（逐字，标来源），不自己编",
    "R4 埋 >=1 个下期钩子（末 3 句内出现）",
    "R5 气口标注 >=3 处，覆盖开头/中段/结尾， >=2 类",
    "R6 以股民情绪价值为中心，引入生活细节，不是纯盘面术语罗列",
    "R7 可玩股民梗但不硬塞，全篇 <=2 处且不与近 7 期重复",
    "R8 不点具体标的/代码（行业/板块名允许）",
    "R9 与最近 7 期观点/钩子/梗不重复",
]


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def build(date):
    """构建并返回 Brief dict（不落盘）。"""
    close = load_json(paths.data_file(date, "close"))
    sent = load_json(paths.data_file(date, "sentiment"))
    ledger_data = ledger.load()
    pending = ledger.pending_receipts(date)
    recent = ledger.recent(date)
    rules_cfg = load_json(paths.SCRIPT_RULES)

    idx = {x.get("name"): x for x in close.get("index", [])}
    act = {x.get("item"): x.get("value") for x in close.get("activity", [])}
    market = {
        "指数": {k: {"点位": idx[k].get("price"), "涨跌%": idx[k].get("pct"),
                     "成交额亿": idx[k].get("amt"), "量比": idx[k].get("vr"),
                     "source": idx[k].get("source"), "as_of": idx[k].get("as_of")}
                for k in ("上证指数", "深证成指", "创业板指", "科创50") if k in idx},
        "均线": close.get("ma_sh", {}),
        "涨跌家数": {"上涨": act.get("上涨"), "下跌": act.get("下跌"),
                 "平盘": act.get("平盘"), "停牌": act.get("停牌"), "活跃度": act.get("活跃度")},
        "涨停跌停": {"涨停": act.get("涨停"), "真实涨停": act.get("真实涨停"),
                 "跌停": act.get("跌停"), "真实跌停": act.get("真实跌停")},
        "接力": close.get("zt_prev", {}),
        "今日涨停": close.get("zt_today", {}),
        "板块强弱": close.get("sectors", []),
        "资金流": close.get("capital_flow", {}),
        "close_1500": close.get("close_1500", {}),
        "after_hours_pricing": close.get("after_hours_pricing", {}),
        "时间戳": act.get("统计日期") or close.get("pull_time"),
    }
    sentiment = {
        "词频": sent.get("kw_hits", {}),
        "情绪标签": sent.get("emotion_tags", {}),
        "高赞原话": sent.get("top_quotes", []),
        "样本帖": sent.get("samples", []),
        "来源": sent.get("sources", []),
        "清洗": sent.get("cleaned", {}),
    }
    scope = close.get("price_scope", "full_day_with_after_hours_pricing")
    return {
        "date": date,
        "pull_time": close.get("pull_time"),
        "price_scope": scope,
        "数据口径": {
            "price_scope": scope,
            "时间戳": "%s / %s" % (close.get("close_1500", {}).get("as_of", ""),
                                  (close.get("sources", {}).get("sectors", {}) or {}).get("as_of", "")),
            "说明": "稿件数字优先 15:00 收盘价；成交额用全量并标口径；盘后固定价格交易单列",
        },
        "market": market,
        "sentiment": sentiment,
        "上期承诺回执候选": [{"id": p.get("id"), "text": p.get("text"),
                          "dueDate": p.get("dueDate"), "type": p.get("type")} for p in pending],
        "近N期去重": {
            "N": int(rules_cfg.get("dedupWindow", 7)),
            "观点": recent["观点"], "钩子": recent["钩子"], "梗": recent["梗"],
            "原话": recent["原话"], "日期": recent["日期"],
        },
        "写稿硬规则": RULES,
        "去重阈值": rules_cfg.get("dedupSimilarityLimit", 0.45),
        "输出位置": str(paths.episode_script(date)),
    }


def main():
    date = sys.argv[1] if len(sys.argv) > 1 else datetime.now().strftime("%Y%m%d")
    for kind in ("close", "sentiment"):
        if not paths.data_file(date, kind).exists():
            print("缺 %s，先跑 pull" % kind)
            return 2
    brief = build(date)
    p = paths.data_file(date, "brief")
    p.parent.mkdir(parents=True, exist_ok=True)
    with open(p, "w", encoding="utf-8") as f:
        json.dump(brief, f, ensure_ascii=False, indent=1)
    print("saved", p)
    print(json.dumps({"date": date, "回执候选": brief["上期承诺回执候选"],
                      "近N期": brief["近N期去重"],
                      "高赞原话": brief["sentiment"]["高赞原话"][:3]}, ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
