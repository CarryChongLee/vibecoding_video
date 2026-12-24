# -*- coding: utf-8 -*-
"""从 SRT 句帧号生成分镜表（CODEBUDDY 铁律1：切点取 SRT 句帧号，不按秒硬分）。
每组起止帧直接取该组首句 fromFrame 与下一组首句 fromFrame，保证切点落在句边界。
"""
import json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
FPS = 30
srt = (ROOT / "subs.srt").read_text(encoding="utf-8-sig")

def parse(s):
    h, m, r = s.split(':'); sec, ms = r.split(',')
    return int(h)*3600 + int(m)*60 + int(sec) + int(ms)/1000

cues = []
for b in re.split(r'\n\s*\n', srt.strip()):
    rows = [r.strip() for r in b.splitlines() if r.strip()]
    if len(rows) < 3: continue
    m = re.search(r'(\d+:\d+:\d+,\d+)\s*-->\s*(\d+:\d+:\d+,\d+)', rows[1])
    if not m: continue
    a, z = parse(m.group(1)), parse(m.group(2))
    cues.append({"a": a, "z": z, "fromFrame": round(a*FPS), "toFrame": round(z*FPS),
                 "text": ''.join(rows[2:])})
cues = [c for c in cues if c["a"] < 61.0]
print(f"SRT 句数: {len(cues)}")

# (首句序号1-based, 末句序号, 画面定义)
GROUPS = [
  (1, 2, {"scene":"B","title":"一下午都在开会","sub":"个人炒股日记 · 12/22 收盘",
          "img":"s02_sh_index_intraday.jpg","cards":[["上证","3603.06","▼0.58%","down"],["主力净流入","-622.88","亿","down"]],
          "banner":"没得时间盯盘"}),
  (3, 4, {"scene":"K","title":"刷了下昨天那条视频","sub":"好多家人们跑底下笑话我",
          "quotes":[["丢人！上涨没有你，下跌挣前排！","东方财富股吧"],["卖不卖卖不卖","东方财富股吧"]]}),
  (5, 7, {"scene":"C","title":"今儿冬至","sub":"先开开心心过节哈",
          "items":[["今天吃","饺子还是汤圆"],["评论区","打出来"]]}),
  (8, 11, {"scene":"C","light":True,"title":"账还是得记一笔","sub":"昨天我说看两件事",
          "items":[["第一件","十日线站上"],["第二件","量能不能续"]]}),
  (12, 13, {"scene":"B","title":"量续上了，方向往下","sub":"上证指数分时 · 12/22",
          "img":"s02_sh_index_intraday.jpg","cards":[["上证","3603.06","▼0.58%","down"],["量","1.43 万亿","比昨天多","neutral"]],
          "banner":"今天答案来了"}),
  (14, 15, {"scene":"B","title":"上证收 3603","sub":"上证指数 · 12/22 收盘",
          "img":"s02_sh_index_intraday.jpg","cards":[["上证","3603.06","▼0.58%","down"]]}),
  (16, 17, {"scene":"B","title":"创业板、科创50","sub":"指数全线走弱 · 12/22",
          "img":"s06_cyb_index_intraday.jpg","cards":[["创业板指","2284.84","▼3.40%","down"],["科创50","-3.73%","","down"]]}),
  (18, 19, {"scene":"A","title":"涨的只剩 1048 家","sub":"沪深京涨跌家数 · 12/22",
          "bars":[1048,4078],"labels":["上涨","下跌"],"max":4500,"tag":"跌的 4078 家"}),
  (20, 22, {"scene":"C","title":"昨天涨停那批","sub":"今天平均亏 1.6 个点",
          "items":[["平均","-1.6%"],["胜率","42%"]]}),
  (23, 27, {"scene":"C","light":True,"title":"位置上也简单","sub":"三条均线，全丢了",
          "items":[["五日线","3617"],["十日线","3626"],["二十日线","3617"]]}),
  (28, 29, {"scene":"B","title":"不是没过去，是退回来了","sub":"上证指数日K · 12/22",
          "img":"s03_sh_index_daily.jpg","cards":[["上证","3603.06","▼0.58%","down"],["二十日线","3617","未收回","neutral"]],
          "banner":"那个坎摸到了没过去"}),
  (30, 31, {"scene":"A","title":"成交 1.43 万亿","sub":"比昨天多 · 12/22",
          "bars":[1.36,1.43],"labels":["昨日","今日"],"max":1.6,"barSuffix":"万亿","tag":"量来了，价没接住"}),
]

shots = []
for i, (s, e, d) in enumerate(GROUPS):
    assert s <= e <= len(cues), (s, e, len(cues))
    f0 = 0 if i == 0 else cues[s-1]["fromFrame"]   # 第一组从 0 起，其余取首句帧号
    f1 = cues[e]["fromFrame"] if e < len(cues) else cues[-1]["toFrame"]
    sh = {"fromFrame": f0, "toFrame": f1,
          "from": round(f0/FPS, 3), "to": round(f1/FPS, 3),
          "sentences": [s, e],
          "caption": ''.join(c["text"] for c in cues[s-1:e])}
    sh.update(d)
    shots.append(sh)

out = {"fps": FPS, "width": 1080, "height": 1920,
       "note": "切点取SRT句帧号(round(ms/1000*fps))；画面数字统一口播口径",
       "shots": shots}
(HERE / "storyboard.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
for sh in shots:
    print(f"  {sh['fromFrame']:4d}-{sh['toFrame']:4d} 句{sh['sentences'][0]:2d}-{sh['sentences'][1]:2d} [{sh['scene']}] {sh['title']}")
