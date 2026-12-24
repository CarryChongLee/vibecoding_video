# -*- coding: utf-8 -*-
"""30 秒样片分镜（SRT 句 1-15，切点取句帧号）。
三层：真实截图贴纸(M/B) + 情绪互动(K 评论区/花字/表情包) + MG 动效(弹性花字/贴纸/装饰)。
不画没证的技术指标与凭空数字；截图上真实有的数字才用。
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
    cues.append({"ff": round(a*FPS), "tf": round(z*FPS), "text": ''.join(rows[2:])})
cues = cues[:15]  # 前 15 句，到 29.23s
LAST_FRAME = cues[14]["tf"]  # 877，下一组起 885；用 885 收尾更完整
LAST_FRAME = 885

GROUPS = [
  (1, 2, {"scene":"M","title":"一下午都在开会","sub":"个人炒股日记 · 12/22 收盘",
          "img":"s02_sh_index_intraday.jpg","huazi":"没盯盘","huaziSize":60,
          "quote":["15日卖，今日接回，完美避开下跌","东方财富股吧"],
          "ask":"家人们，今儿你们盯盘了没？"}),
  (3, 4, {"scene":"K","title":"刷了下昨天那条视频","sub":"好多家人们跑底下笑话我",
          "quotes":[["丢人！上涨没有你，下跌挣前排！","东方财富股吧"],["卖不卖卖不卖","东方财富股吧"]]}),
  (5, 7, {"scene":"M","light":True,"title":"今儿冬至","sub":"先开开心心过节哈",
          "img":"s01_market_overview.jpg","huazi":"冬至快乐","huaziSize":60,
          "quote":["做个好人，买好股，睡好觉","东方财富股吧"],
          "ask":"评论区打出来：吃饺子还是汤圆？"}),
  (8, 9, {"scene":"M","title":"账还是得记一笔","sub":"昨天我说看两件事",
          "img":"s03_sh_index_daily.jpg","huazi":"记一笔","huaziSize":60,
          "quote":["好公司不怕跌，亏的钱早晚能赚回来","东方财富股吧"],
          "ask":"昨天的两件事，还记得不？"}),
  (10, 11, {"scene":"C","light":True,"title":"昨天我说看两件事","sub":"先别急着下结论",
          "items":[["第一件","十日线站上"],["第二件","量能不能续"]]}),
  (12, 13, {"scene":"M","title":"今天答案来了","sub":"上证指数分时 · 12/22",
          "img":"s02_sh_index_intraday.jpg","huazi":"方向往下","huaziSize":60,
          "quote":["丢人！上涨没有你，下跌挣前排！","东方财富股吧"],
          "ask":"量续上了，可价格没接住……我认"}),
  (14, 15, {"scene":"B","title":"上证收 3603","sub":"上证指数 · 12/22 收盘",
          "img":"s02_sh_index_intraday.jpg","cards":[["上证","3603.06","▼0.58%","down"]]}),
]

shots = []
for i, (s, e, d) in enumerate(GROUPS):
    f0 = 0 if i == 0 else cues[s-1]["ff"]
    f1 = cues[e]["ff"] if e < len(cues) else LAST_FRAME
    sh = {"fromFrame": f0, "toFrame": f1, "sentences": [s, e],
          "caption": ''.join(c["text"] for c in cues[s-1:e])}
    sh.update(d)
    shots.append(sh)

out = {"fps": FPS, "width": 1080, "height": 1920,
       "note": "30s样片；切点取SRT句帧号；三层：真实截图贴纸+情绪互动+MG动效",
       "shots": shots}
(HERE / "storyboard.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
for sh in shots:
    print(f"  {sh['fromFrame']:4d}-{sh['toFrame']:4d} 句{sh['sentences'][0]:2d}-{sh['sentences'][1]:2d} [{sh['scene']}] {sh['title']}")
