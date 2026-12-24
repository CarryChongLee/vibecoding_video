# 【pull_sentiment.py】股民情绪采集：仅雪球 + 东方财富股吧公开帖（无抖音）。
"""用法：python pipeline/pull_sentiment.py 20261222

输出 data/sentiment_<date>.json：
- 保留旧字段 source/bars/n_posts/kw_hits/posts/sample（兼容 daily.py 旧线）；
- 新增 sources / top_quotes / emotion_tags / samples / cleaned，供写稿引用真实高赞原话。
去广告、公司公告/研报标题、重复文本、纯代码/数字；情绪标签为关键词比例，不虚构来源。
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

PORT = 9222
HOT_BARS = ["000001", "600519", "300750", "002594", "601318", "600036",
            "000858", "002230", "300308", "688256", "000977", "601012"]
SOURCES = ["雪球公开帖", "东方财富股吧公开帖"]

GUBA_JS = """JSON.stringify((()=>{const t=document.body.innerText;
const i=t.indexOf('最新评论'); const j=t.indexOf('发帖',i+20);
const seg=t.slice(i, j>i?j:i+4000);
return seg.split('\\n').map(x=>x.trim()).filter(x=>x&&!/^[0-9.]+万?$|^[0-9]+$/.test(x));})())"""

XUEQIU_JS = """JSON.stringify((()=>{const nodes=[...document.querySelectorAll('.timeline__item,.status-content,.article__bd')];
if(nodes.length) return nodes.map(n=>n.innerText.replace(/\\s+/g,' ').trim()).filter(t=>t&&t.length>=6&&t.length<=180);
return document.body.innerText.split('\\n').map(x=>x.trim()).filter(x=>x&&x.length>=6&&x.length<=180);})())"""

KW = ["套", "割", "亏", "跌", "涨", "买", "卖", "抄底", "加仓", "减仓", "跑", "慌", "怕",
      "服了", "难受", "后悔", "赚钱", "回本", "割肉", "地板", "接盘", "韭菜", "躺平", "观望",
      "家人", "怀疑人生", "阴跌", "拿住", "满仓", "空仓", "心疼", "别慌", "完了", "稳住"]

EMOTION_LEXICON = {
    "恐慌": ["慌", "怕", "完了", "割肉", "阴跌", "怀疑人生", "砸", "崩"],
    "吐槽": ["服了", "太坏了", "主力", "韭菜", "恶心", "坑", "骗", "垃圾", "拉尾盘"],
    "绝望": ["躺平", "投降", "倾家荡产", "没救", "绝望", "更年期", "退市"],
    "贪婪": ["抄底", "加仓", "满仓", "翻倍", "买", "抢筹", "冲"],
}

AD_PAT = re.compile(r"(广告|推广|加微信|加群|VX|vx|扫码|开户返佣|直播间|点击进入|下载APP|免责声明)")
NOTICE_PAT = re.compile(r"(公告|研报|年报|季报|招股|说明会|接待|调研|荣获|签约仪式|投资者关系|第一届|提名|编号20\d{2}-)")
PURE_CODE_PAT = re.compile(r"^[\d.,%+\-—\s万亿]+$")


def grab_guba(code):
    """东财个股吧公开帖（保留旧抓取逻辑）。"""
    cs.cdp("goto", {"url": "https://guba.eastmoney.com/list,%s.html" % code, "timeout": 20000}, PORT)
    time.sleep(0.6)
    r = cs.cdp("eval", {"js": GUBA_JS}, PORT)
    try:
        lines = json.loads(r.get("value", "[]"))
    except Exception:
        lines = []
    bad = ("最新评论", "最新发帖", "阅读", "评论", "标题", "作者", "最后更新")
    lines = [x for x in lines if x and x not in bad]
    out = []
    for i, x in enumerate(lines):
        if re.match(r"^\d{2}-\d{2} \d{2}:\d{2}$", x) and i >= 2:
            title = lines[i - 2]
            if title.startswith("资讯") or "股吧" in title or title.startswith("$"):
                continue
            if len(title) >= 2 and not re.match(r"^[\d.]+万?$", title):
                out.append(title)
    return out[:30]


def grab_xueqiu():
    """雪球公开帖（CDP）；多 URL 兜底，全部失败返回空列表并记 error。"""
    errors = []
    for url in ("https://xueqiu.com/today", "https://xueqiu.com/hq"):
        try:
            cs.cdp("goto", {"url": url, "timeout": 20000}, PORT)
            time.sleep(1.0)
            r = cs.cdp("eval", {"js": XUEQIU_JS}, PORT)
            lines = json.loads(r.get("value", "[]"))
            if isinstance(lines, list) and lines:
                return [str(x) for x in lines if isinstance(x, str)][:60], url, None
        except Exception as e:
            errors.append(str(e)[:80])
    return [], "", " / ".join(errors) if errors else "雪球页面未取到公开帖"


def clean_and_filter(raw_posts):
    """去广告/公告/重复/纯代码；返回清洗后帖子与计数。"""
    seen = set()
    kept = []
    ads = notices = dups = codes = 0
    for text, source, url in raw_posts:
        s = re.sub(r"\s+", " ", str(text)).strip()
        if not s:
            continue
        if AD_PAT.search(s):
            ads += 1
            continue
        if NOTICE_PAT.search(s):
            notices += 1
            continue
        if PURE_CODE_PAT.match(s) or re.fullmatch(r"\d{6}", s):
            codes += 1
            continue
        key = re.sub(r"[^\u4e00-\u9fa5a-zA-Z0-9]", "", s)
        if key in seen:
            dups += 1
            continue
        seen.add(key)
        kept.append({"text": s, "source": source, "url": url, "likes": 0})
    return kept, {"ads_removed": ads, "notices_removed": notices,
                  "duplicates_removed": dups, "codes_removed": codes,
                  "filter_rules": ["广告/导流", "公司公告/研报标题", "重复文本", "纯代码/数字"]}


def tag_emotion(posts):
    """按情绪词典计数→比例；返回 {情绪: 比例} 与每帖主标签。"""
    counts = {k: 0 for k in EMOTION_LEXICON}
    tagged = []
    for p in posts:
        hits = {k: sum(1 for w in words if w in p["text"]) for k, words in EMOTION_LEXICON.items()}
        best = max(hits, key=lambda k: hits[k]) if hits else "吐槽"
        if hits[best] == 0:
            best = "吐槽"
        counts[best] += 1
        tagged.append(dict(p, emotion=best))
    total = max(1, len(posts))
    return {k: round(v / total, 3) for k, v in counts.items()}, tagged


def build_top_quotes(tagged, limit=8):
    """高赞原话：优先 6–20 字的可上屏短句（字幕一行一句<=16 字），再按情绪词命中数代理排序。

    源站不暴露点赞数时 likes=0；不虚构点赞。长句仍保留在 samples 里供参考。
    """
    def score(p):
        kws = sum(1 for k in KW if k in p["text"])
        return (kws * 3 + (1 if len(p["text"]) <= 16 else 0), -abs(len(p["text"]) - 12))

    concise = [p for p in tagged if 6 <= len(p["text"]) <= 20]
    pool = concise if concise else tagged
    ranked = sorted(pool, key=score, reverse=True)[:limit]
    return [{"text": p["text"], "source": p["source"], "likes": p["likes"],
             "url": p["url"], "emotion": p["emotion"]} for p in ranked]


def main():
    day = sys.argv[1] if len(sys.argv) > 1 else datetime.now().strftime("%Y%m%d")
    os.makedirs(paths.episode_data(day), exist_ok=True)
    try:
        cs.ensure_edge(PORT)
    except Exception as e:
        print("[warn] Edge CDP 未就绪：%s（本源将为空，另源继续）" % str(e)[:120])

    posts_by_bar = {}
    for c in HOT_BARS:
        try:
            posts_by_bar[c] = grab_guba(c)
        except Exception as e:
            posts_by_bar[c] = []
            print("[warn] 股吧 %s：%s" % (c, str(e)[:80]))

    xq, xq_url, xq_err = grab_xueqiu()

    raw = []
    for code, lines in posts_by_bar.items():
        for text in lines:
            raw.append((text, "东方财富股吧", "https://guba.eastmoney.com/list,%s.html" % code))
    for text in xq:
        raw.append((text, "雪球", xq_url or "https://xueqiu.com/today"))

    cleaned, clean_counts = clean_and_filter(raw)
    emotion_tags, tagged = tag_emotion(cleaned)
    top_quotes = build_top_quotes(tagged)
    kw_hits = {k: sum(1 for p in cleaned if k in p["text"]) for k in KW}
    kw_hits = dict(sorted(((k, v) for k, v in kw_hits.items() if v), key=lambda x: -x[1]))

    posts = {c: posts_by_bar[c] for c in HOT_BARS}
    posts["xueqiu"] = xq
    res = {
        "date": day,
        "pull_time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "source": "雪球公开帖 + 东方财富股吧公开帖（可见 Edge/CDP；无抖音）",
        "sources": SOURCES,
        "bars": HOT_BARS,
        "n_posts": len(cleaned),
        "kw_hits": kw_hits,
        "emotion_tags": emotion_tags,
        "top_quotes": top_quotes,
        "samples": [{k: p[k] for k in ("text", "source", "url", "likes", "emotion")} for p in tagged[:60]],
        "cleaned": clean_counts,
        "xueqiu_error": xq_err,
        "posts": posts,
        "sample": [p["text"] for p in cleaned[:120]],
    }

    p = str(paths.data_file(day, "sentiment"))
    json.dump(res, open(p, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("saved", p, "posts", len(cleaned),
          "guba", sum(len(v) for v in posts_by_bar.values()), "xueqiu", len(xq))
    print("emotion", json.dumps(emotion_tags, ensure_ascii=False))
    print("cleaned", json.dumps(clean_counts, ensure_ascii=False))
    print("top", json.dumps(top_quotes[:3], ensure_ascii=False))


if __name__ == "__main__":
    main()
