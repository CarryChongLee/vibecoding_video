# 【pull_close.py】收盘一次性拉数（15:30 触发）：指数/均线/涨跌家数/涨停溢价/板块强弱/资金流。
"""用法：python pipeline/pull_close.py 20261222

15:30 后跑一次；之后全链路只用这份快照，不再读实时页面。

Q1 口径（冻结）：price_scope = full_day_with_after_hours_pricing（取全量并分层）。
- 稿件数字优先引用 15:00 连续竞价收盘价（close_1500 / index[].price 的 as_of 为 15:00）；
- 成交额引用全量并标口径；15:05–15:30 盘后固定价格交易单列 after_hours_pricing。
每个数据块都带 source + as_of，绝不出现无来源数字。
"""
import json
import os
import ssl
import sys
import time
import urllib.request
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths

IDX = ["sh000001", "sz399001", "sz399006", "sh000688", "sh000300", "sh000905", "sh000852", "hkHSI"]
IDX_SOURCE = "腾讯 qt.gtimg.cn"
MA_SOURCE = "腾讯 ifzq.gtimg.cn"
ACTIVITY_SOURCE = "akshare 乐咕·东财"
SECTOR_SOURCE = "东方财富行业板块（akshare）"
FLOW_SOURCE = "东方财富资金流（akshare）"
PRICE_SCOPE = "full_day_with_after_hours_pricing"
SCOPE_NOTE = "15:00 连续竞价收盘 + 15:05–15:30 盘后固定价格交易；稿件数字优先引 15:00 收盘价，成交额用全量并标口径"

ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
H = {"Referer": "https://gu.qq.com/", "User-Agent": "Mozilla/5.0"}


def g(u, h=H, enc="gbk"):
    """带忽略 SSL 校验的 GET（行情站点证书链在部分环境不可验证）。"""
    return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=15, context=ctx).read().decode(enc, "ignore")


def as_of_from_t(t):
    """腾讯 qt 时间戳 → ISO 风格 'YYYY-MM-DD HH:MM:SS'；异常时回退拉取时刻。"""
    s = str(t or "")
    if len(s) >= 14 and s[:8].isdigit():
        return f"{s[0:4]}-{s[4:6]}-{s[6:8]} {s[8:10]}:{s[10:12]}:{s[12:14]}"
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def fetch_index():
    """7 个 A 股指数 + 恒生：点位/涨跌/成交额/量比，逐项带 source + as_of。"""
    out = {}
    for i in range(0, len(IDX), 8):
        b = IDX[i:i + 8]
        try:
            raw = g("https://qt.gtimg.cn/q=" + ",".join(b))
            for line in raw.split(";"):
                if '"' not in line:
                    continue
                f = line.split('"')[1].split("~")
                if len(f) < 50:
                    continue
                code = next((c for c in b if c.endswith(f[2])), f[2])
                n = lambda j: float(f[j]) if f[j] else 0.0
                out[code] = {
                    "code": code,
                    "name": f[1],
                    "price": n(3),
                    "pct": n(32),
                    "amt": n(37) / 1e4,       # 亿元
                    "vr": n(49),
                    "t": f[30],
                    "as_of": as_of_from_t(f[30]),
                    "source": IDX_SOURCE,
                }
        except Exception as e:
            out["err_" + str(i)] = str(e)[:80]
        time.sleep(0.1)
    return out


def fetch_ma():
    """上证 MA5/10/20/60（前复权日线）。"""
    j = json.loads(g("https://ifzq.gtimg.cn/appstock/app/fqkline/get?param=sh000001,day,,,80,qfq", H, "utf-8"))
    rows = j["data"]["sh000001"].get("qfqday") or j["data"]["sh000001"].get("day")
    cl = [float(r[2]) for r in rows]
    return {str(m): round(sum(cl[-m:]) / m, 2) for m in (5, 10, 20, 60)}


def fetch_activity():
    """涨跌家数 / 涨停跌停 / 活跃度（akshare 乐咕）。"""
    return __import__("akshare").stock_market_activity_legu().to_dict("records")


def fetch_zt_prev(day):
    """昨涨停接力：n / 均值 / 胜率。"""
    d = __import__("akshare").stock_zt_pool_previous_em(date=day)
    return dict(n=len(d),
                mean=round(float(d["涨跌幅"].mean()), 2) if len(d) else None,
                win=round(float((d["涨跌幅"] > 0).sum() / len(d) * 100), 1) if len(d) else None)


def fetch_zt_today(day):
    """今日涨停：n / 最高连板。"""
    d = __import__("akshare").stock_zt_pool_em(date=day)
    return dict(n=len(d), max_lb=int(d["连板数"].max()) if len(d) and "连板数" in d else None)


def fetch_sectors():
    """板块强弱 / 行业涨跌幅排名：头尾各 5 个，逐项带 as_of + source。"""
    ak = __import__("akshare")
    d = ak.stock_board_industry_name_em()
    col_pct = next((c for c in ("涨跌幅", "涨跌幅(%)", "涨幅") if c in d.columns), None)
    col_name = next((c for c in ("板块名称", "名称", "行业名称") if c in d.columns), None)
    if col_pct is None or col_name is None:
        raise RuntimeError("行业板块表列名无法识别：%s" % list(d.columns))
    rows = d[[col_name, col_pct]].copy()
    rows[col_pct] = rows[col_pct].astype(float)
    rows = rows.sort_values(col_pct, ascending=False)
    as_of = datetime.now().strftime("%Y-%m-%d 15:30:00")
    def pack(r):
        return {"name": str(r[col_name]), "pct": round(float(r[col_pct]), 2),
                "flow_net": None, "as_of": as_of, "source": SECTOR_SOURCE}
    top = [pack(r) for _, r in rows.head(5).iterrows()]
    bottom = [pack(r) for _, r in rows.tail(5).iterrows()]
    return top + bottom


def fetch_capital_flow():
    """主力净流入：全市场合计 + 行业净流入/净流出头尾，逐项带 source + as_of。"""
    ak = __import__("akshare")
    d = ak.stock_sector_fund_flow_rank(indicator="今日", sector_type="行业资金流")
    col_name = next((c for c in ("名称", "板块名称", "行业") if c in d.columns), None)
    col_net = next((c for c in ("主力净流入-净额", "主力净流入", "净额") if c in d.columns), None)
    if col_name is None or col_net is None:
        raise RuntimeError("资金流表列名无法识别：%s" % list(d.columns))
    rows = d[[col_name, col_net]].copy()
    rows[col_net] = rows[col_net].astype(float)
    rows = rows.sort_values(col_net, ascending=False)
    as_of = datetime.now().strftime("%Y-%m-%d 15:30:00")
    def pack(r, key):
        return {"name": str(r[col_name]), key: round(float(r[col_net]) / 1e8, 2)}
    top_in = [pack(r, "net") for _, r in rows.head(5).iterrows() if float(r[col_net]) > 0]
    top_out = [pack(r, "net") for _, r in rows.tail(5).iterrows() if float(r[col_net]) < 0]
    return {
        "main_net_inflow": round(float(rows[col_net].sum()) / 1e8, 2),
        "top_inflow": top_in,
        "top_outflow": top_out,
        "as_of": as_of,
        "source": FLOW_SOURCE,
    }


def fetch_amt_total():
    """全 A 成交额（亿元）；源不可得时回退为指数成交额之和并在 note 标明口径。"""
    try:
        d = __import__("akshare").stock_zh_a_spot_em()
        col = next((c for c in ("成交额", "金额") if c in d.columns), None)
        if col is not None:
            return round(float(d[col].sum()) / 1e8, 2), "全 A 个股成交额合计"
    except Exception:
        pass
    return None, "个股成交额源不可得，回退指数成交额之和（仅作参考）"


def main():
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.now().strftime("%Y%m%d")
    os.makedirs(paths.episode_data(day), exist_ok=True)
    pull_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    res = {
        "date": day,
        "pull_time": pull_time,
        "price_scope": PRICE_SCOPE,
        "scope_note": SCOPE_NOTE,
        "source": "腾讯 qt.gtimg.cn / akshare 乐咕·东财 / 东方财富行业板块与资金流",
        "sources": {
            "index": {"name": IDX_SOURCE, "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:00:00"},
            "ma_sh": {"name": MA_SOURCE, "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:30:00"},
            "activity": {"name": ACTIVITY_SOURCE, "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:00:00"},
            "sectors": {"name": SECTOR_SOURCE, "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:30:00"},
            "capital_flow": {"name": FLOW_SOURCE, "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:30:00"},
        },
    }

    q = fetch_index()
    res["index"] = [q[c] for c in IDX if c in q and "err_" not in c]

    try:
        res["ma_sh"] = fetch_ma()
    except Exception as e:
        res["ma_sh"] = {}
        res["ma_sh_err"] = str(e)[:120]

    for key, fn in (("activity", fetch_activity),
                    ("zt_prev", lambda: fetch_zt_prev(day)),
                    ("zt_today", lambda: fetch_zt_today(day))):
        try:
            res[key] = fn()
        except Exception as e:
            res[key] = [] if key == "activity" else {}
            res[key + "_err"] = str(e)[:120]

    try:
        res["sectors"] = fetch_sectors()
    except Exception as e:
        res["sectors"] = []
        res["sectors_err"] = str(e)[:120]

    try:
        res["capital_flow"] = fetch_capital_flow()
    except Exception as e:
        res["capital_flow"] = {"main_net_inflow": None, "top_inflow": [], "top_outflow": [],
                               "source": FLOW_SOURCE, "as_of": pull_time, "error": str(e)[:120]}

    sh = next((x for x in res["index"] if x["code"] == "sh000001"), None)
    amt_total, amt_note = fetch_amt_total()
    if amt_total is None:
        amt_total = round(sum(x["amt"] for x in res["index"] if x["code"].startswith(("sh", "sz"))), 2)
    res["close_1500"] = {
        "price_sh": sh["price"] if sh else None,
        "amt_total": amt_total,
        "amt_note": amt_note,
        "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:00:00",
        "source": IDX_SOURCE,
    }
    res["after_hours_pricing"] = {
        "available": False,
        "amt_total": 0.0,
        "note": "盘后固定价格交易额公开源不可得；本快照取全量口径但该分项记为不可得，不用 0 冒充收盘价",
        "as_of": f"{day[:4]}-{day[4:6]}-{day[6:8]} 15:30:00",
        "source": "公开源不可得",
    }

    p = str(paths.data_file(day, "close"))
    json.dump(res, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("saved", p)
    print(json.dumps({"date": day, "price_scope": PRICE_SCOPE,
                      "index": len(res["index"]), "sectors": len(res["sectors"]),
                      "capital_flow": res["capital_flow"].get("main_net_inflow"),
                      "close_1500": res["close_1500"]}, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
