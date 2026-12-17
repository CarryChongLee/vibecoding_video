# 【pull_sentiment.py】抓东财热门个股吧的散户原话，生成当日股民情绪样本。
"""用法：python D:/今日头条/pipeline/pull_sentiment.py 20261217
输出：D:/今日头条/data/sentiment_YYYYMMDD.json
依赖可见 Edge 已开调试端口 9222（capture_screenshots.py 会自动拉起）。
"""
import json
import os
import re
import sys
import time
from datetime import datetime
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from config import paths
import capture_screenshots as cs

BASE = str(paths.DATA)
PORT = 9222
HOT_BARS = ["000001", "600519", "300750", "002594", "601318", "600036",
            "000858", "002230", "300308", "688256", "000977", "601012"]

JS = """JSON.stringify((()=>{const t=document.body.innerText;
const i=t.indexOf('最新评论'); const j=t.indexOf('发帖',i+20);
const seg=t.slice(i, j>i?j:i+4000);
return seg.split('\\n').map(x=>x.trim()).filter(x=>x&&!/^[0-9.]+万?$|^[0-9]+$/.test(x));})())"""


def grab(code):
    cs.cdp("goto", {"url": "https://guba.eastmoney.com/list,%s.html" % code, "timeout": 20000}, PORT)
    time.sleep(0.6)
    r = cs.cdp("eval", {"js": JS}, PORT)
    try:
        lines = json.loads(r.get("value", "[]"))
    except Exception:
        lines = []
    # 表头/资讯行过滤
    bad = ("最新评论", "最新发帖", "阅读", "评论", "标题", "作者", "最后更新")
    out = []
    lines = [x for x in lines if x and x not in bad]
    # 结构：阅读 \t 评论 \t 标题 \t 作者 \t 时间 —— 作者的后一行是时间，标题是作者前一行
    for i, x in enumerate(lines):
        if re.match(r"^\d{2}-\d{2} \d{2}:\d{2}$", x) and i >= 2:
            title = lines[i - 2]
            if title.startswith("资讯") or "股吧" in title or title.startswith("$"):
                continue
            if len(title) >= 2 and not re.match(r"^[\d.]+万?$", title):
                out.append(title)
    return out[:30]


def main():
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.now().strftime("%Y%m%d")
    os.makedirs(BASE, exist_ok=True)
    cs.ensure_edge(PORT)
    posts = {}
    for c in HOT_BARS:
        try:
            posts[c] = grab(c)
        except Exception as e:
            posts[c] = ["[ERR] " + str(e)[:80]]
    allp = [p for v in posts.values() for p in v if not p.startswith("[ERR")]
    kw = ["套", "割", "亏", "跌", "涨", "买", "卖", "抄底", "加仓", "减仓", "跑", "慌", "怕",
          "服了", "难受", "后悔", "赚钱", "回本", "割肉", "地板", "接盘", "韭菜", "躺平", "观望",
          "家人", "怀疑人生", "阴跌", "拿住", "满仓", "空仓", "心疼", "别慌", "完了", "稳住"]
    hits = {k: sum(1 for p in allp if k in p) for k in kw}
    hits = dict(sorted(((k, v) for k, v in hits.items() if v), key=lambda x: -x[1]))
    res = {"date": day, "pull_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
           "source": "东方财富个股吧公开帖（可见Edge/CDP）", "bars": HOT_BARS,
           "n_posts": len(allp), "kw_hits": hits, "posts": posts, "sample": allp[:120]}
    p = os.path.join(BASE, "sentiment_%s.json" % day)
    json.dump(res, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("saved", p, "posts", len(allp))
    print("kw", json.dumps(hits, ensure_ascii=False))
    print("sample:\n" + "\n".join(allp[:30]))


if __name__ == "__main__":
    main()
