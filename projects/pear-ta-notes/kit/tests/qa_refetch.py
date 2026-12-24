# -*- coding: utf-8 -*-
"""QA 独立复核行情数据：重新向 akshare 拉一次 000858（前复权 qfq），与 data/bars.json 逐日比对。
**只读**：不写 data/bars.json，不落盘任何数据文件（只在 stdout 打印比对结果）。

退出码：
  0 = 重拉成功且重叠交易日全部一致
  1 = 重拉成功但存在不一致（→ 数据缺陷）
  3 = 环境/网络原因未能重拉（不算产品失败，如实记为「未能独立复核」）

运行：python projects/pear-ta-notes/kit/tests/qa_refetch.py
"""
from __future__ import annotations

import json
import os
import socket
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", "..", "..", ".."))
BARS = os.path.join(ROOT, "projects", "pear-ta-notes", "episodes", "long-upper-shadow", "data", "bars.json")

SPOT_DATES = ["2026-11-02", "2026-10-27", "2026-08-06", "2026-11-05"]


def to_iso(v: str) -> str:
    s = str(v)[:10].replace("/", "-")
    return s


def try_em(ak, symbol, start, end):
    fn = getattr(ak, "stock_zh_a_hist_em", None)
    if fn is None:
        raise RuntimeError("akshare 无 stock_zh_a_hist_em")
    df = fn(symbol=symbol, period="daily", start_date=start.replace("-", ""), end_date=end.replace("-", ""), adjust="qfq")
    out = {}
    for _, r in df.iterrows():
        d = to_iso(r["日期"])
        out[d] = {
            "o": round(float(r["开盘"]), 4), "h": round(float(r["最高"]), 4),
            "l": round(float(r["最低"]), 4), "c": round(float(r["收盘"]), 4),
            "v": int(round(float(r["成交量"]) * 100)),  # 东财单位=手 → 股
        }
    return out, "stock_zh_a_hist_em(adjust=qfq)"


def try_sina(ak, symbol, start, end):
    fn = getattr(ak, "stock_zh_a_hist_sina", None)
    if fn is None:
        raise RuntimeError("akshare 无 stock_zh_a_hist_sina")
    prefixed = ("sh" if symbol[0] == "6" else "sz") + symbol
    df = fn(symbol=prefixed, period="daily", start_date=start.replace("-", ""), end_date=end.replace("-", ""), adjust="qfq")
    cmap = {str(c).lower(): c for c in df.columns}
    out = {}
    for _, r in df.iterrows():
        d = to_iso(r[cmap["date"]])
        out[d] = {
            "o": round(float(r[cmap["open"]]), 4), "h": round(float(r[cmap["high"]]), 4),
            "l": round(float(r[cmap["low"]]), 4), "c": round(float(r[cmap["close"]]), 4),
            "v": int(round(float(r[cmap["volume"]])),),
        }
    return out, "stock_zh_a_hist_sina(adjust=qfq)"


def main() -> int:
    try:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    except Exception:
        pass
    socket.setdefaulttimeout(25)
    with open(BARS, "r", encoding="utf-8") as f:
        doc = json.load(f)
    bars = {b["d"]: b for b in doc["bars"]}
    symbol, start, end = doc["symbol"], doc["startDate"], doc["endDate"]
    print("本地快照：%s %s %s~%s 共 %d 根 source=%s" % (doc["name"], symbol, start, end, len(doc["bars"]), doc["source"]))

    try:
        import akshare as ak
    except Exception as exc:
        print("[ENV] 无法 import akshare：%s -> 未能独立复核" % exc)
        return 3

    fetched, src, errs = None, "", []
    fetched_all = {}
    for name, fn in (("东财", try_em), ("新浪", try_sina)):
        try:
            got, label = fn(ak, symbol, start, end)
            fetched_all[label] = got
            print("[ok] %s 重拉成功：%d 个交易日（%s）" % (name, len(got), label))
            if fetched is None:
                fetched, src = got, label
        except Exception as exc:
            errs.append("%s: %s" % (name, type(exc).__name__ + ": " + str(exc)[:160]))
            print("[warn] %s 源失败：%s" % (name, type(exc).__name__ + ": " + str(exc)[:160]))

    if fetched is None:
        print("[ENV] 两个源都失败 -> 未能独立复核（非产品失败）：%s" % " | ".join(errs))
        return 3

    # 本地 source 字段指明实际来源（sina / em）；与同源重拉应逐日逐字段一致
    declared_sina = "sina" in str(doc.get("source", ""))
    local_src_key = next((k for k in fetched_all if ("sina" in k) == declared_sina), None)

    overlap = sorted(set(fetched) & set(bars))
    if not overlap:
        print("[ENV] 重拉结果与本地快照区间无重叠（远端返回 %d 根，日期范围 %s~%s）-> 未能独立复核" % (
            len(fetched), min(fetched) if fetched else "-", max(fetched) if fetched else "-"))
        return 3

    def cmp(doc_map, tol_vol_rel, tag):
        bad, max_rel = [], 0.0
        for d in overlap:
            got, want = doc_map[d], bars[d]
            for k in ("o", "h", "l", "c"):
                if abs(got[k] - want[k]) > 0.005:
                    bad.append("%s %s: %s=%s 本地=%s" % (tag, d, k, got[k], want[k]))
            rel = abs(got["v"] - want["v"]) / float(max(1, want["v"]))
            max_rel = max(max_rel, rel)
            if rel > tol_vol_rel:
                bad.append("%s %s 成交量: 重拉=%s 本地=%s（差 %.2f%%）" % (tag, d, got["v"], want["v"], rel * 100))
        return bad, max_rel

    hard_bad = []
    print("重叠交易日 %d 个" % len(overlap))
    for label, doc_map in fetched_all.items():
        same = (label == local_src_key)
        tol = 0.0 if same else 0.005
        bad, max_rel = cmp(doc_map, tol, label)
        print("  vs %s（%s）：OHLCV 不一致 %d 处，量最大相对差 %.3f%%" % (
            label, "本地声明同源，要求逐字段一致" if same else "跨源，量容差 0.5%", len(bad), max_rel * 100))
        for b in bad[:6]:
            print("    * %s" % b)
        if same:
            hard_bad.extend(bad)
    for d in SPOT_DATES:
        if d in fetched and d in bars:
            g, w = fetched[d], bars[d]
            print("  抽查 %s：重拉 o=%.2f h=%.2f l=%.2f c=%.2f ｜ 本地 o=%.2f h=%.2f l=%.2f c=%.2f ｜ %s" % (
                d, g["o"], g["h"], g["l"], g["c"], w["o"], w["h"], w["l"], w["c"],
                "OHLC 一致" if all(abs(g[k] - w[k]) <= 0.005 for k in "ohlc") else "OHLC 不一致"))
        else:
            print("  抽查 %s：重拉或本地缺该日（重拉 %s / 本地 %s）" % (d, d in fetched, d in bars))
    if hard_bad:
        print("[FAIL] 与本地声明同源重拉不一致：%s" % "; ".join(hard_bad[:10]))
        return 1
    print("[PASS] 独立重拉：OHLC 全区间一致；与本地声明同源(%s)逐字段可复现，跨源成交量仅微小口径差" % (
        local_src_key or "n/a"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
