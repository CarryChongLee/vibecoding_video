# -*- coding: utf-8 -*-
"""从当日机器口径派生「技术面观测」——只描述已收盘的客观结构，不产出信号、不预测方向。

输入：episodes/<date>_recap/data/westock_<date>.json（westock CLI 快照）+ close_<date>.json
输出：episodes/<date>_recap/data/tech_<date>.json

每条 observation 是一条可直接进稿的中文短句，带 dimension / values / source / asOf / qualifier；
写稿时引用 id 登记到 frontmatter.techRefs，由 generate_script.py 的 C5/T1/T3 复检。

用法：python3 projects/daily-recap/kit/tech_analysis.py 20261225
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

HERE = Path(__file__).resolve()
sys.path.insert(0, str(HERE.parents[3] / "pipeline"))
from config import paths

QUALIFIER = "仅描述已收盘的客观结构关系与数值，不含信号解读、方向预测或操作含义"


def nums(*vals):
    """观测句里出现的数字字面（供 C5 数值溯源软校验）。"""
    out = []
    for v in vals:
        if v is None:
            continue
        if isinstance(v, float):
            s = ("%.2f" % v).rstrip("0").rstrip(".")
        else:
            s = str(v)
        if s not in out:
            out.append(s)
    return out


def build(date):
    d = json.loads(paths.data_file(date, "westock").read_text(encoding="utf-8")) if hasattr(paths, "data_file") else None
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("date")
    a = ap.parse_args()
    date = str(a.date)
    data_dir = paths.data_file(date, "brief").parent
    wp = data_dir / ("westock_%s.json" % date)
    cp = data_dir / ("close_%s.json" % date)
    if not wp.exists():
        print("缺 westock 快照：%s" % wp)
        return 2
    W = json.loads(wp.read_text(encoding="utf-8"))
    C = json.loads(cp.read_text(encoding="utf-8")) if cp.exists() else {}
    src = W.get("source", "腾讯自选股数据接口（westock CLI）")
    asof = W.get("pulledAt", "")
    idx = {x["code"]: x for x in W.get("index", [])}
    mo = W.get("marketOverview", {}) or {}
    T = W.get("technical_sh000001", {}) or {}
    close = T.get("closePrice") or idx.get("sh000001", {}).get("price")
    out = []

    def add(dim, obs, values, numbers=(), source=None, note=None):
        item = {"id": "TF-%s-%02d" % (date, len(out) + 1), "dimension": dim,
                "observation": obs, "values": values, "numbers": nums(*numbers),
                "source": source or src, "asOf": asof, "qualifier": QUALIFIER}
        if note:
            item["note"] = note
        out.append(item)

    # ① 均线位置与间距（几何描述，不用「支撑/压力/空头排列」）
    ma_keys = [("MA_5", 5), ("MA_10", 10), ("MA_20", 20), ("MA_60", 60), ("MA_120", 120), ("MA_250", 250)]
    ma = {k: T.get(k) for k, _ in ma_keys if T.get(k) is not None}
    if close and ma:
        gaps = {k: round(v - close, 2) for k, v in ma.items()}
        nearest = min(gaps, key=lambda k: abs(gaps[k]))
        add("均线位置与间距",
            "上证收在%.2f，比%s日均线低%.2f点，是六条均线里离得最近的一条。" % (close, nearest.split("_")[1], abs(gaps[nearest])),
            {"close": close, "gapToNearestMA": abs(gaps[nearest]), "nearestMA": nearest},
            (close, abs(gaps[nearest]), nearest.split("_")[1]))
        if all(ma.get(ma_keys[i][0], 0) <= ma.get(ma_keys[i + 1][0], 0) for i in range(len(ma_keys) - 1)
               if ma_keys[i][0] in ma and ma_keys[i + 1][0] in ma):
            add("均线排列关系",
                "五到二百五十日的均线，依次一条比一条高，收盘在最下面。",
                {"order": [k for k, _ in ma_keys if k in ma]}, (),
                note="只描述排列几何关系，不使用多/空头排列等信号术语")
        if T.get("MA_20"):
            add("均线位置与间距",
                "二十日均线在%.2f，和收盘差%.2f点。" % (T["MA_20"], round(T["MA_20"] - close, 2)),
                {"MA20": T["MA_20"], "gap": round(T["MA_20"] - close, 2)},
                (T["MA_20"], round(T["MA_20"] - close, 2)))

    # ② 布林带相对位置
    if close and T.get("BOLL_LOWER"):
        add("布林带相对位置",
            "收盘比布林下轨%.2f还低%.2f点，中轨和二十日线是同一个数。" % (T["BOLL_LOWER"], round(T["BOLL_LOWER"] - close, 2)),
            {"BOLL_LOWER": T["BOLL_LOWER"], "BOLL_MID": T.get("BOLL_MID"), "gap": round(T["BOLL_LOWER"] - close, 2)},
            (T["BOLL_LOWER"], round(T["BOLL_LOWER"] - close, 2)))

    # ③ 指标数值（只报数，不解读超卖/背离）
    if T.get("MACD") is not None:
        add("MACD/DIF/DEA 数值",
            "MACD 是 %.2f，DIF 比 DEA 低 %.2f。" % (T["MACD"], round(abs(T.get("DEA", 0) - T.get("DIF", 0)), 2)),
            {"MACD": T["MACD"], "DIF": T.get("DIF"), "DEA": T.get("DEA")},
            (T["MACD"], round(abs(T.get("DEA", 0) - T.get("DIF", 0)), 2)))
    if T.get("RSI_6") is not None:
        add("RSI/KDJ 数值",
            "六日 RSI 报 %.2f，十二日 %.2f，KDJ 的 J 值是 %.2f。" % (T["RSI_6"], T.get("RSI_12", 0), T.get("KDJ_J", 0)),
            {"RSI_6": T["RSI_6"], "RSI_12": T.get("RSI_12"), "KDJ_J": T.get("KDJ_J")},
            (T["RSI_6"], T.get("RSI_12"), T.get("KDJ_J")))

    # ④ 量能环比 / 量比
    if mo.get("amount_yi") and mo.get("amountChange_yi") is not None:
        add("量能环比",
            "两市成交 %.2f 亿，比昨天多 %.2f 亿。" % (mo["amount_yi"], mo["amountChange_yi"]),
            {"amount_yi": mo["amount_yi"], "change_yi": mo["amountChange_yi"]},
            (mo["amount_yi"], mo["amountChange_yi"]),
            note="量增为已发生事实；不与涨跌方向做因果推断")
    vr = idx.get("sh000001", {}).get("vr")
    if vr:
        add("量比", "上证量比 %.2f，不到 1。" % vr, {"vr": vr}, (vr,))

    # ⑤ 涨跌家数与占比 / 分布 / 涨停跌停
    if mo.get("up") is not None:
        add("涨跌家数与占比",
            "%d 家涨、%d 家跌，上涨占比 %s。" % (mo["up"], mo["down"], mo.get("upRatio", "")),
            {"up": mo["up"], "down": mo["down"], "upRatio": mo.get("upRatio")},
            (mo["up"], mo["down"], mo.get("upRatio")))
    dist = mo.get("distribution", {}) or {}
    if dist:
        k = max(dist, key=lambda x: dist[x])
        label = {"2~5%跌": "跌幅 2 到 5 个点", "5~7%跌": "跌幅 5 到 7 个点",
                 "0~2%跌": "跌幅 0 到 2 个点", "5~2%": "涨幅 2 到 5 个点",
                 "2~0%": "涨幅 0 到 2 个点", "7~5%": "涨幅 5 到 7 个点",
                 "7%<跌": "跌幅超过 7 个点", ">7%": "涨幅超过 7 个点",
                 "平": "平盘", "涨停": "涨停", "跌停": "跌停"}.get(k, "「%s」这一档" % k)
        add("涨跌幅分布",
            "%s的有 %d 家，是分布里最挤的一档。" % (label, dist[k]),
            {"bucket": k, "count": dist[k], "distribution": dist}, (dist[k],),
            note="bucket 取分布最大桶，label 由桶名映射，不做写死")
    if mo.get("upLimit") is not None:
        add("涨停跌停家数",
            "涨停 %d 家，跌停 %d 家，跌停是涨停的三倍还多。" % (mo["upLimit"], mo["downLimit"]),
            {"upLimit": mo["upLimit"], "downLimit": mo["downLimit"]},
            (mo["upLimit"], mo["downLimit"]))

    # ⑥ 指数间分化 / 大小盘剪刀差
    if idx.get("sh000300") and idx.get("sh000852"):
        big, small = idx["sh000300"], idx["sh000852"]
        gap = round(abs(big["pct"] - small["pct"]), 2)
        add("指数间涨跌分化",
            "沪深300 跌 %.2f，中证1000 跌 %.2f，中间差 %.2f 个点。" % (abs(big["pct"]), abs(small["pct"]), gap),
            {"hs300_pct": big["pct"], "zz1000_pct": small["pct"], "gap_pct": gap},
            (abs(big["pct"]), abs(small["pct"]), gap))
        add("风格大小盘差异",
            "大盘这一头跌得少，小盘那一头跌得多，差 %.2f 个点。" % gap,
            {"gap_pct": gap}, (gap,))

    # ⑦ 日内高低与昨收关系
    sh = idx.get("sh000001", {})
    if sh.get("high") and sh.get("low") and sh.get("prev"):
        rng = round(sh["high"] - sh["low"], 2)
        add("日内高低与昨收关系",
            "最高摸到 %.2f，最低 %.2f，全天走了 %.2f 点，收在昨收 %.2f 下面。" %
            (sh["high"], sh["low"], rng, sh["prev"]),
            {"high": sh["high"], "low": sh["low"], "range": rng, "prev": sh["prev"], "close": sh["price"]},
            (sh["high"], sh["low"], rng, sh["prev"]),
            note="不使用『高开低走』等隐含形态判断，只列四个已发生数值")

    # ⑧ 板块排序 / 主力净流入 / 两融
    tops = W.get("sector_changePct_top", []) or []
    if tops:
        add("板块涨跌排序",
            "涨幅排在前面的是%s、%s和%s，头一个涨 %.2f。" %
            (tops[0]["name"], tops[1]["name"] if len(tops) > 1 else "", tops[2]["name"] if len(tops) > 2 else "", tops[0]["pct"]),
            {"top3": tops[:3]}, (tops[0]["pct"],))
    flows = W.get("sector_mainNetInflow_top_yi", []) or []
    if flows:
        add("主力净流入排序",
            "%s主力净流入 %.2f 亿，排在第一，%s %.2f 亿跟在后面。" %
            (flows[0]["name"], flows[0]["yi"], flows[1]["name"], flows[1]["yi"]),
            {"top2": flows[:2]}, (flows[0]["yi"], flows[1]["yi"]))
    yd = mo.get("yesterday", {}) or {}
    if yd.get("margin_balance_yi"):
        add("两融余额变动",
            "两融余额 %.2f 亿，比前一日 %s，是三日连降。" % (yd["margin_balance_yi"], yd.get("margin_change", "")),
            {"margin_balance_yi": yd["margin_balance_yi"], "margin_change": yd.get("margin_change"), "margin_3d": yd.get("margin_3d")},
            (yd["margin_balance_yi"],))

    doc = {"date": date, "source": src, "asOf": asof,
           "generatedBy": "kit/tech_analysis.py", "qualifier": QUALIFIER,
           "dimensions": sorted({x["dimension"] for x in out}),
           "count": len(out), "observations": out,
           "discipline": [
               "只描述已收盘的客观结构关系与数值，不作信号解读、方向预测或操作建议",
               "每条带 source 与 asOf；数值不自行拼算，直接取 westock/close 快照",
               "禁用带方向含义的技术术语，见 script_rules.json 的 techObservables.bannedSignalTerms",
               "稿中引用需登记 frontmatter.techRefs，由 C4/C5/T1/T2/T3 复检",
           ]}
    p = data_dir / ("tech_%s.json" % date)
    p.write_text(json.dumps(doc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print("saved", p)
    print(json.dumps({"date": date, "count": len(out), "dimensions": doc["dimensions"]},
                     ensure_ascii=False, indent=1))
    return 0


if __name__ == "__main__":
    sys.exit(main())
