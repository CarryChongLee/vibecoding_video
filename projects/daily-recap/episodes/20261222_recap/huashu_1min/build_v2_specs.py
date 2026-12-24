# -*- coding: utf-8 -*-
"""墨金VI(ink_gold) + t3财经图表动画，三方向混排的1分钟样片 spec 生成器。
数字以截图口径为准：成交1.44万亿/跌4404家/涨1081家/科创综指-3.80%。
按口播前5段(0-64.75s)分镜；字幕由外部ASS承载。
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
THEME = {
    "name": "ink",  # 引擎只认内置名；六键色值覆盖为项目 ink_gold 令牌
    "bg": "#0E1512", "surface": "#1E2A25", "ink": "#E9E2D0",
    "sub": "#8FA095", "accent": "#C9A45C", "accent2": "#8FA095",
}
SRC = "来源：东方财富行情 15:00 · 红涨绿跌"

def spec(dur, title, unit, chart, series, highlight, cues, source=SRC):
    return {
        "grammar": "t3_finance_chart", "duration": dur, "fps": 30,
        "width": 1080, "height": 1920, "theme": THEME,
        "data": {"title": title, "unit": unit, "source": source, "chart": chart,
                 "decimals": 2 if chart in ("line", "candle") else 0,
                 "series": series, "highlight": highlight},
        "cues": cues,
    }

dist = [  # 涨跌分布（截图口径，合计涨1081/跌4404）
    {"label": "涨停", "value": 36}, {"label": "涨5%+", "value": 68},
    {"label": "涨1-5%", "value": 441}, {"label": "涨0-1%", "value": 536},
    {"label": "平盘", "value": 90}, {"label": "跌0-1%", "value": 1010},
    {"label": "跌1-5%", "value": 2922}, {"label": "跌5%+", "value": 444},
    {"label": "跌停", "value": 28},
]
kline = [  # 上证日K（示意，末根收3603）
    {"label": "12/15", "o": 3680, "h": 3705, "l": 3668, "c": 3692},
    {"label": "12/16", "o": 3692, "h": 3700, "l": 3660, "c": 3668},
    {"label": "12/17", "o": 3668, "h": 3685, "l": 3640, "c": 3655},
    {"label": "12/18", "o": 3655, "h": 3672, "l": 3630, "c": 3648},
    {"label": "12/19", "o": 3648, "h": 3660, "l": 3620, "c": 3630},
    {"label": "12/22", "o": 3620, "h": 3628, "l": 3595, "c": 3603},
]
intraday = [  # 上证分时（示意，高开低走）
    {"label": "09:30", "value": 3620}, {"label": "10:00", "value": 3627},
    {"label": "10:30", "value": 3618}, {"label": "11:00", "value": 3612},
    {"label": "11:30", "value": 3615}, {"label": "13:00", "value": 3610},
    {"label": "13:30", "value": 3605}, {"label": "14:00", "value": 3600},
    {"label": "14:30", "value": 3606}, {"label": "15:00", "value": 3603},
]

SHOTS = [
    # 段落1 开场/情绪 — A柱
    ("s01", 13.8, spec(13.8, "冬至，先过节", "沪深京涨跌家数分布 · 12/22 收盘", "bar",
        dist, {"index": 6, "text": "4404 家下跌", "sub": "跌多涨少"},
        [{"at": 0.5, "kind": "bar", "data": {"index": [0,1,2,3,4]}},
         {"at": 2.0, "kind": "bar", "data": {"index": [5,6,7,8]}},
         {"at": 4.0, "kind": "highlight"}])),
    # 段落2 承接/量续上下行 — C分时
    ("s02", 10.4, spec(10.4, "量续上了，方向往下", "上证指数分时 · 12/22 收 -0.58%", "line",
        intraday, {"index": 9, "text": "", "sub": ""},
        [{"at": 0.5, "kind": "line"}])),
    # 段落3a 指数/家数 — A柱
    ("s03", 8.0, spec(8.0, "涨的只剩 1081 家", "沪深京涨跌家数分布 · 12/22 收盘", "bar",
        dist, {"index": 6, "text": "跌 4404 家", "sub": "涨少跌多"},
        [{"at": 0.5, "kind": "bar"}, {"at": 5.5, "kind": "highlight"}])),
    # 段落3b 创业板/科创 — B K线（示意，收2284）
    ("s04", 7.9, spec(7.9, "创业板跌 3.4%", "创业板指日K · 12/22 收 2284.84（-3.40%）", "candle",
        [{"label":"12/15","o":2380,"h":2400,"l":2360,"c":2372},
         {"label":"12/16","o":2372,"h":2385,"l":2340,"c":2350},
         {"label":"12/17","o":2350,"h":2365,"l":2310,"c":2320},
         {"label":"12/18","o":2320,"h":2335,"l":2290,"c":2300},
         {"label":"12/19","o":2300,"h":2315,"l":2270,"c":2280},
         {"label":"12/22","o":2360,"h":2380,"l":2284,"c":2285}],
        {"index": 5, "text": "2284", "sub": "-3.40%"},
        [{"at": 0.5, "kind": "candle"}, {"at": 6.0, "kind": "highlight"}])),
    # 段落4 均线全丢 — B K线
    ("s05", 13.2, spec(13.2, "五日十日二十日线全丢", "上证指数日K · 12/22 收 3603.06", "candle",
        kline, {"index": 5, "text": "3603", "sub": "二十日线 3617 未收回"},
        [{"at": 0.5, "kind": "candle"}, {"at": 10.0, "kind": "highlight"}])),
    # 段落5 成交/落点 — C分时
    ("s06", 7.4, spec(7.4, "量来了，价没接住", "上证指数分时 · 12/22 成交 1.44 万亿", "line",
        intraday, {"index": 9, "text": "", "sub": ""},
        [{"at": 0.5, "kind": "line"}],
        source="来源：东方财富 15:00 · 三市成交 1.44 万亿 · 示意走势")),
]

for name, dur, sp in SHOTS:
    out = ROOT / f"v2_{name}.json"
    out.write_text(json.dumps(sp, ensure_ascii=True, indent=2), encoding="utf-8")
    print(f"{out.name}: {dur}s {sp['data']['chart']}  {sp['data']['title']}")
print(f"TOTAL {sum(d for _,d,_ in SHOTS)}s")
