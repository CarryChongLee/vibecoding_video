# -*- coding: utf-8 -*-
"""拉真实 A 股历史日线（前复权 qfq） -> 写 episodes/<slug>/data/bars.json。

用法（在仓库任意目录执行）：
  python projects/pear-ta-notes/kit/fetch_bars.py projects/pear-ta-notes/episodes/long-upper-shadow \
      --symbol 000858 --name 五粮液 --start 2026-08-07 --end 2026-11-05 --tail 60
  python projects/pear-ta-notes/kit/fetch_bars.py <期目录> --from-csv <本地csv> --symbol 000858 --name 五粮液

纪律（ARCHITECTURE.md §3.2 / §4.1）：
- 一律前复权（adjust=qfq），画面必须标注；
- 只取已走完的历史：endDate 必须早于 fetchedAt 至少 30 个工作日，否则拒绝写盘；
- 根数 40–80（推荐 60），count/bars 必须自洽；
- 严禁编造或手改行情数字：抓不到就报错退出，不做任何插值/补洞。

akshare 1.20.65 起旧函数 stock_zh_a_hist 已移除，现行是 stock_zh_a_hist_em（本脚本两名字都试）。
akshare 返回的「成交量」单位是「手」，本脚本统一换算为「股」（×100）后落盘。
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))))

MIN_BARS = 40
MAX_BARS = 80
TAIL_DEFAULT = 60
MIN_BUSINESS_DAYS_AFTER_END = 30

CSV_ALIASES = {
    "d": ("date", "日期", "trade_date"),
    "o": ("open", "开盘", "开盘价"),
    "h": ("high", "最高", "最高价"),
    "l": ("low", "最低", "最低价"),
    "c": ("close", "收盘", "收盘价"),
    "v": ("volume", "成交量", "vol"),
    "amt": ("amount", "成交额", "turnover", "amt"),
}


def resolve_episode(arg: str) -> str:
    """把命令行给的期目录解析成绝对路径（先按 CWD，再按仓库根）。"""
    cand = os.path.abspath(arg)
    if os.path.isdir(cand):
        return cand
    cand2 = os.path.join(ROOT, arg)
    if os.path.isdir(cand2):
        return cand2
    raise SystemExit("找不到期目录：%s（已试 %s 与 %s）" % (arg, cand, cand2))


def business_days_after(start_iso: str, end_iso: str) -> int:
    """(start_iso, end_iso] 区间内的工作日数量（周一至周五，不含节假日调整）。"""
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


def norm_date(s: str) -> str:
    """把 20260807 / 2026-08-07 / 2026/08/07 统一成 ISO 8601。"""
    s = str(s).strip().replace("/", "-")
    if len(s) == 8 and s.isdigit():
        return "%s-%s-%s" % (s[0:4], s[4:6], s[6:8])
    parts = s.split("-")
    if len(parts) != 3:
        raise SystemExit("日期格式无法识别：%s（需要 YYYY-MM-DD 或 YYYYMMDD）" % s)
    return "%04d-%02d-%02d" % (int(parts[0]), int(parts[1]), int(parts[2]))


def fetch_from_em(symbol: str, start_iso: str, end_iso: str) -> tuple[list[dict], str]:
    """akshare 东方财富接口拉日线（前复权）。返回 (bars, source_label)。"""
    try:
        import akshare as ak  # noqa: PLC0415  仅此处需要第三方依赖
    except Exception as exc:  # pragma: no cover
        raise SystemExit("导入 akshare 失败：%s（可用 --from-csv 降级）" % exc)

    fn = getattr(ak, "stock_zh_a_hist_em", None) or getattr(ak, "stock_zh_a_hist", None)
    if fn is None:
        raise SystemExit("当前 akshare 版本没有 stock_zh_a_hist_em / stock_zh_a_hist，请用 --from-csv 降级")

    try:
        df = fn(
            symbol=symbol,
            period="daily",
            start_date=start_iso.replace("-", ""),
            end_date=end_iso.replace("-", ""),
            adjust="qfq",
        )
    except Exception as exc:  # pragma: no cover
        raise SystemExit("akshare(东财) 取数失败：%s" % exc)

    if df is None or len(df) == 0:
        raise SystemExit("akshare 返回空数据：symbol=%s %s~%s" % (symbol, start_iso, end_iso))

    need = {"日期", "开盘", "最高", "最低", "收盘", "成交量"}
    missing = need - set(str(c) for c in df.columns)
    if missing:
        raise SystemExit("akshare 返回列缺失：%s（实际列：%s）" % (sorted(missing), list(df.columns)))

    bars: list[dict] = []
    for _, row in df.iterrows():
        bars.append(
            {
                "d": norm_date(str(row["日期"])[:10]),
                "o": round(float(row["开盘"]), 4),
                "h": round(float(row["最高"]), 4),
                "l": round(float(row["最低"]), 4),
                "c": round(float(row["收盘"]), 4),
                # 东财日线成交量单位 = 手 -> 换算成股
                "v": int(round(float(row["成交量"]) * 100)),
                "amt": round(float(row["成交额"]), 1) if "成交额" in df.columns else 0.0,
            }
        )
    ver = getattr(ak, "__version__", "unknown")
    label = "akshare %s %s(period=daily, adjust=qfq)" % (
        ver,
        "stock_zh_a_hist_em" if getattr(ak, "stock_zh_a_hist_em", None) is not None else "stock_zh_a_hist",
    )
    return bars, label


def fetch_from_sina(symbol: str, start_iso: str, end_iso: str) -> tuple[list[dict], str]:
    """降级源：akshare 新浪接口（东财被限流时用）。volume 本身即「股」，不再换算。"""
    try:
        import akshare as ak  # noqa: PLC0415
    except Exception as exc:  # pragma: no cover
        raise SystemExit("导入 akshare 失败：%s（可用 --from-csv 降级）" % exc)

    fn = getattr(ak, "stock_zh_a_hist_sina", None) or getattr(ak, "stock_zh_a_daily", None)
    if fn is None:
        raise SystemExit("当前 akshare 版本没有 stock_zh_a_hist_sina，请用 --from-csv 降级")

    prefixed = ("sh" if symbol[0] == "6" else "sz") + symbol
    try:
        df = fn(
            symbol=prefixed,
            period="daily",
            start_date=start_iso.replace("-", ""),
            end_date=end_iso.replace("-", ""),
            adjust="qfq",
        )
    except Exception as exc:  # pragma: no cover
        raise SystemExit("akshare(新浪) 取数失败：%s（可重试或改用 --from-csv）" % exc)

    if df is None or len(df) == 0:
        raise SystemExit("akshare(新浪) 返回空数据：symbol=%s %s~%s" % (symbol, start_iso, end_iso))

    cmap = {str(c).lower(): c for c in df.columns}
    need = ["date", "open", "high", "low", "close", "volume"]
    missing = [k for k in need if k not in cmap]
    if missing:
        raise SystemExit("akshare(新浪) 返回列缺失：%s（实际列：%s）" % (missing, list(df.columns)))

    bars: list[dict] = []
    for _, row in df.iterrows():
        bars.append(
            {
                "d": norm_date(str(row[cmap["date"]])[:10]),
                "o": round(float(row[cmap["open"]]), 4),
                "h": round(float(row[cmap["high"]]), 4),
                "l": round(float(row[cmap["low"]]), 4),
                "c": round(float(row[cmap["close"]]), 4),
                "v": int(round(float(row[cmap["volume"]]))),
                "amt": round(float(row[cmap["amount"]]), 1) if "amount" in cmap else 0.0,
            }
        )
    ver = getattr(ak, "__version__", "unknown")
    return bars, "akshare %s stock_zh_a_hist_sina(period=daily, adjust=qfq)" % ver


def fetch_from_akshare(symbol: str, start_iso: str, end_iso: str) -> tuple[list[dict], str]:
    """主源东财，失败自动降级新浪（两者都是真实行情接口，source 字段如实记录用哪个）。"""
    try:
        return fetch_from_em(symbol, start_iso, end_iso)
    except SystemExit as em_err:
        print("[warn] 东财接口不可用：%s" % em_err, file=sys.stderr)
        print("[warn] 自动降级到新浪源（akshare stock_zh_a_hist_sina, adjust=qfq）…", file=sys.stderr)
        return fetch_from_sina(symbol, start_iso, end_iso)


def fetch_name_from_akshare(symbol: str) -> str:
    """只在没有 --name 时尝试取股票简称；失败返回空串（不阻塞）。"""
    try:
        import akshare as ak  # noqa: PLC0415

        info = ak.stock_individual_info_em(symbol=symbol)
        for _, row in info.iterrows():
            if str(row.iloc[0]).strip() in ("股票简称", "简称", "名称"):
                return str(row.iloc[1]).strip()
    except Exception:
        return ""
    return ""


def read_from_csv(path: str) -> list[dict]:
    """从本地 CSV 读日线（情绪阀门最严：缺列即报错，不做任何猜测）。volume 单位=股，amount 单位=元。"""
    if not os.path.isfile(path):
        raise SystemExit("找不到 CSV：%s" % path)
    with open(path, "r", encoding="utf-8-sig", newline="") as f:
        rows = list(csv.reader(f))
    if len(rows) < 2:
        raise SystemExit("CSV 内容为空：%s" % path)
    header = [h.strip() for h in rows[0]]
    idx: dict[str, int] = {}
    lower = [h.lower() for h in header]
    for key, aliases in CSV_ALIASES.items():
        for alias in aliases:
            if alias.lower() in lower:
                idx[key] = lower.index(alias.lower())
                break
    for key in ("d", "o", "h", "l", "c", "v"):
        if key not in idx:
            raise SystemExit("CSV 缺列：%s（表头=%s）" % (key, header))
    bars: list[dict] = []
    for r in rows[1:]:
        if not r or not r[idx["d"]].strip():
            continue
        rec = {
            "d": norm_date(r[idx["d"]].strip()),
            "o": round(float(r[idx["o"]]), 4),
            "h": round(float(r[idx["h"]]), 4),
            "l": round(float(r[idx["l"]]), 4),
            "c": round(float(r[idx["c"]]), 4),
            "v": int(round(float(r[idx["v"]]))),
        }
        if "amt" in idx and r[idx["amt"]].strip():
            rec["amt"] = round(float(r[idx["amt"]]), 1)
        bars.append(rec)
    bars.sort(key=lambda b: b["d"])
    return bars


def validate_bars(bars: list[dict]) -> None:
    """结构自检：同日唯一、OHLC 关系合法、量非负。"""
    prev = ""
    for b in bars:
        if b["d"] <= prev:
            raise SystemExit("bars 日期非严格递增：%s 之后出现 %s" % (prev, b["d"]))
        prev = b["d"]
        if b["h"] < max(b["o"], b["c"]) or b["l"] > min(b["o"], b["c"]) or b["h"] < b["l"]:
            raise SystemExit("OHLC 关系非法：%s %s" % (b["d"], b))
        if b["v"] < 0:
            raise SystemExit("成交量为负：%s" % b["d"])


def main() -> int:
    ap = argparse.ArgumentParser(description="拉 A 股日线（前复权）写 data/bars.json")
    ap.add_argument("episode", help="期目录，如 projects/pear-ta-notes/episodes/long-upper-shadow")
    ap.add_argument("--symbol", required=True, help="6 位股票代码，如 000858")
    ap.add_argument("--name", default="", help="股票名称（不填则尝试从 akshare 取简称）")
    ap.add_argument("--start", default="", help="起点（YYYY-MM-DD 或 YYYYMMDD）")
    ap.add_argument("--end", default="", help="终点（必须距拉取日 >= 30 个工作日）")
    ap.add_argument("--tail", type=int, default=TAIL_DEFAULT, help="保留最后 N 根（40–80，默认 60）")
    ap.add_argument("--from-csv", default="", help="降级路径：从本地 CSV 读（列：date,open,high,low,close,volume[,amount]）")
    a = ap.parse_args()

    if len(a.symbol) != 6 or not a.symbol.isdigit():
        raise SystemExit("symbol 必须是 6 位数字：%s" % a.symbol)
    if not (MIN_BARS <= a.tail <= MAX_BARS):
        raise SystemExit("--tail 必须在 %d–%d 之间（推荐 60）：%d" % (MIN_BARS, MAX_BARS, a.tail))

    ep = resolve_episode(a.episode)
    data_dir = os.path.join(ep, "data")
    os.makedirs(data_dir, exist_ok=True)
    fetched_at = dt.date.today().isoformat()

    if a.from_csv:
        csv_path = a.from_csv
        if not os.path.isfile(csv_path) and os.path.isfile(os.path.join(ROOT, csv_path)):
            csv_path = os.path.join(ROOT, csv_path)
        bars = read_from_csv(csv_path)
        source = "csv:%s" % os.path.basename(csv_path)
    else:
        if not a.start or not a.end:
            raise SystemExit("非 --from-csv 模式必须给 --start 与 --end")
        bars, source = fetch_from_akshare(a.symbol, norm_date(a.start), norm_date(a.end))

    if a.start and a.end:
        s_iso = norm_date(a.start)
        e_iso = norm_date(a.end)
        bars = [b for b in bars if s_iso <= b["d"] <= e_iso]
    if len(bars) == 0:
        raise SystemExit("区间内没有任何日线：%s~%s" % (a.start, a.end))

    bars = bars[-a.tail:]
    validate_bars(bars)

    start_iso = bars[0]["d"]
    end_iso = bars[-1]["d"]

    # 区间纪律：endDate 必须早于 fetchedAt 至少 30 个工作日（只用已走完的历史，不碰当下行情）
    gap = business_days_after(end_iso, fetched_at)
    if gap < MIN_BUSINESS_DAYS_AFTER_END:
        raise SystemExit(
            "拒绝写盘：endDate=%s 距 fetchedAt=%s 只有 %d 个工作日（要求 >= %d）。"
            "请把 --end 往前挪到已走完的历史区间。" % (end_iso, fetched_at, gap, MIN_BUSINESS_DAYS_AFTER_END)
        )

    name = a.name.strip() or fetch_name_from_akshare(a.symbol)
    if not name:
        raise SystemExit("缺 --name，且无法从 akshare 取到股票简称，请显式给 --name")

    payload = {
        "schemaVersion": 1,
        "symbol": a.symbol,
        "name": name,
        "adjust": "qfq",
        "startDate": start_iso,
        "endDate": end_iso,
        "fetchedAt": fetched_at,
        "source": source,
        "count": len(bars),
        "bars": bars,
    }
    out = os.path.join(data_dir, "bars.json")
    with open(out, "w", encoding="utf-8", newline="\n") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
        f.write("\n")
    print("[ok] %s / %s  %d 根  %s ~ %s  (fetchedAt=%s, end 距拉取日 %d 个工作日)" % (
        name, a.symbol, len(bars), start_iso, end_iso, fetched_at, gap))
    print("[ok] 写入 %s" % out)
    print("[next] 把 replay.startDate/endDate 与本文件对齐：%s ~ %s，symbol=%s，name=%s" % (
        start_iso, end_iso, a.symbol, name))
    return 0


if __name__ == "__main__":
    sys.exit(main())
