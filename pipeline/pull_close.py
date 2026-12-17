# 【pull_close.py】收盘一次性拉数：指数/成交/情绪/涨停溢价/外盘，落盘为当日快照。
"""用法：python D:/今日头条/pipeline/pull_close.py 20261217
15:00 后跑一次；之后全链路只用这份快照，不再读实时页面。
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

BASE = str(paths.DATA)
IDX = ["sh000001", "sz399001", "sz399006", "sh000688", "sh000300", "sh000905", "sh000852", "hkHSI"]
ctx = ssl.create_default_context()
ctx.check_hostname = False
ctx.verify_mode = ssl.CERT_NONE
H = {"Referer": "https://gu.qq.com/", "User-Agent": "Mozilla/5.0"}


def g(u, h=H, enc="gbk"):
    return urllib.request.urlopen(urllib.request.Request(u, headers=h), timeout=15, context=ctx).read().decode(enc, "ignore")


def rt(codes):
    out = {}
    for i in range(0, len(codes), 8):
        b = codes[i:i + 8]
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
                out[code] = dict(name=f[1], price=n(3), pct=n(32), amt=n(37) / 1e4, vr=n(49), t=f[30])
        except Exception as e:
            out["err_" + str(i)] = str(e)[:80]
        time.sleep(0.1)
    return out


def ma(code):
    j = json.loads(g("https://web.ifzq.gtimg.cn/appstock/app/fqkline/get?param=%s,day,,,80,qfq" % code, H, "utf-8"))
    rows = j["data"][code].get("qfqday") or j["data"][code].get("day")
    cl = [float(r[2]) for r in rows]
    return {m: round(sum(cl[-m:]) / m, 2) for m in (5, 10, 20, 60)}


def main():
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.now().strftime("%Y%m%d")
    os.makedirs(BASE, exist_ok=True)
    res = {"date": day, "pull_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
           "source": "腾讯 qt.gtimg.cn / akshare 乐咕·东财"}
    q = rt(IDX)
    res["index"] = [dict(code=c, **q[c]) for c in IDX if c in q]
    try:
        res["ma_sh"] = ma("sh000001")
    except Exception as e:
        res["ma_sh_err"] = str(e)[:80]
    for key, fn, proc in [
        ("activity", lambda: __import__("akshare").stock_market_activity_legu(), lambda d: d.to_dict("records")),
        ("zt_prev", lambda: __import__("akshare").stock_zt_pool_previous_em(date=day),
         lambda d: dict(n=len(d), mean=round(float(d["涨跌幅"].mean()), 2) if len(d) else None,
                        win=round(float((d["涨跌幅"] > 0).sum() / len(d) * 100), 1) if len(d) else None)),
        ("zt_today", lambda: __import__("akshare").stock_zt_pool_em(date=day),
         lambda d: dict(n=len(d), max_lb=int(d["连板数"].max()) if len(d) and "连板数" in d else None)),
    ]:
        try:
            res[key] = proc(fn())
        except Exception as e:
            res[key + "_err"] = str(e)[:120]
    p = os.path.join(BASE, "close_%s.json" % day)
    json.dump(res, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("saved", p)
    print(json.dumps(res, ensure_ascii=False, indent=1)[:4000])


if __name__ == "__main__":
    main()
