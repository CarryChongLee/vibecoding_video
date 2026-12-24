# -*- coding: utf-8 -*-
"""1223 期分镜（57 句 / 103.7s）：切点取 SRT 句帧号。
三层：真实截图贴纸(含裁剪)/视频帧 + 情绪互动(评论区/花字/原话) + MG 动效。
"""
import json, re
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE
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
print("SRT 句数:", len(cues))
LAST = cues[-1]["tf"]

KW1223 = [["跌",43],["买",34],["涨",32],["卖",15],["亏",9],["割",8],["加仓",8],["割肉",7],["套",6],["怕",5],["满仓",5],["跑",4],["抄底",3],["回本",3],["减仓",2]]

GROUPS = [
  # 段1 消息面
  (1, 4, {"scene":"M","title":"今天消息面真挺挤","sub":"国外星舰","img":"star_4.jpg",
          "huazi":"一塔双捕","huaziSize":64,"ask":"马斯克：下回还要再飞"}),
  (5, 6, {"scene":"M","landscape":True,"title":"京东出手给追觅注资","sub":"帮它把经营先稳住",
          "img":"s01_yuhao.png","huazi":"京东注资","huaziSize":64,"ask":"京东出手，先稳住经营"}),
  (7, 8, {"scene":"P","title":"一个往远处飞，一个往回收","sub":"两件事，一个理",
          "left":{"img":"star_4.jpg","label":"往远处飞 · 还能收回来"},
          "right":{"img":"s01_yuhao.png","label":"摊子铺大了 · 先往回收"},
          "huazi":"一收一放","huaziSize":74,"ask":"你品，你细品"}),
  # 段2 AI
  (9, 13, {"scene":"M","landscape":True,"title":"中间还夹着一排 AI 的事","sub":"新模型一个接一个发",
          "img":"s02_arena.png","crop":[0,0,1,0.62],"huazi":"价格没往上抬","huaziSize":62,
          "ask":"额度怎么算、按量收费，都上了热搜"}),
  (14, 16, {"scene":"N","title":"你看，绕来绕去","sub":"","num":"同一笔账","numLabel":"大家都在算",
          "note":"怎么把成本收回来"}),
  # 段3 盘面
  (17, 19, {"scene":"C","light":True,"title":"再看咱们盘面","sub":"昨天那句『明天就看二十日线』",
          "items":[["昨天","明天就看二十日线"],["今天","不用猜了"]]}),
  (20, 22, {"scene":"N","title":"那条线挪到 3622","sub":"","num":"3622","numLabel":"二十日线",
          "note":"上证收 3578 · 差四十来个点"}),
  (23, 24, {"scene":"N","title":"没收回来，还往后退了一截","sub":"","num":"这个我认","numLabel":""}),
  # 段4 数据
  (25, 26, {"scene":"M","title":"两市成交 1.31 万亿","sub":"比昨天少了 1200 多亿",
          "img":"s03_bull_bear.jpg","crop":[0,0.52,1,0.47],"huazi":"缩量","huaziSize":64}),
  (27, 29, {"scene":"M","title":"涨的 717 家，跌的 4815 家","sub":"上涨占比 12%",
          "img":"s03_bull_bear.jpg","crop":[0,0.145,1,0.33],"huazi":"只占 12%","huaziSize":46}),
  (30, 31, {"scene":"P","stack":True,"title":"创业板、科创50 领跌","sub":"12/23 收盘",
          "left":{"img":"s04_cyb.jpg","crop":[0,0.05,1,0.22],"label":"创业板 -2.52%"},
          "right":{"img":"s05_kc50.jpg","crop":[0,0.05,1,0.22],"label":"科创50 -2.67%"},
          "huazi":"全线走弱","huaziSize":74}),
  (32, 36, {"scene":"C","title":"四条线，一条都没站上","sub":"上证指数均线 · 12/23",
          "items":[["五日线","3608"],["十日线","3620"],["二十日线","3622"],["六十日线","3667"]]}),
  # 段5 钱往哪去
  (37, 39, {"scene":"C","light":True,"title":"更有意思的是钱往哪去","sub":"涨幅排前头的是",
          "items":[["第一","渔业"],["第二","银行"],["第三","保险"]]}),
  (40, 40, {"scene":"M","title":"主力资金都是净流出","sub":"板块主力净流入（亿）· 12/23",
          "img":"s07_sector_flow.jpg","crop":[0,0.20,1,0.38],"huazi":"净流出","huaziSize":64,
          "ask":"元件 -55.54 · 半导体 -70.93 · 通信设备 -82.09"}),
  (41, 43, {"scene":"N","title":"外头在讲怎么把成本收回来","sub":"","num":"收的是风险","numLabel":"盘面也在收"}),
  # 段6 涨停那批
  (44, 47, {"scene":"C","title":"昨天涨停那批","sub":"36 只里，今天还有将近六成是红的",
          "items":[["涨停 36 只","近六成红"],["跌停","35 家"]]}),
  (48, 49, {"scene":"N","title":"盘面是窄","sub":"","num":"不是一锅端","numLabel":"倒也不是"}),
  # 段7 情绪
  (50, 53, {"scene":"K","title":"这两天账户往回缩","sub":"谁心里都不好受","keywords":KW1223,
          "quotes":[["怕你补跌，卖了，你怎么就涨了","东方财富股吧"],["有46跑的吗？真是钝刀子割肉啊","东方财富股吧"]],
          "emotionText":"情绪分布（392 帖）：吐槽 83.2% · 贪婪 12.2% · 恐慌 4.3%"}),
  # 段8 明天
  (54, 57, {"scene":"C","light":True,"title":"明天就看两样","sub":"别的，咱慢慢看",
          "items":[["第一样","二十日线3622 能不能收上去"],["第二样","涨停那批 成色还在不在"]]}),
]

shots = []
for i, (s, e, d) in enumerate(GROUPS):
    f0 = 0 if i == 0 else cues[s-1]["ff"]
    f1 = cues[e]["ff"] if e < len(cues) else LAST
    sh = {"fromFrame": f0, "toFrame": f1, "sentences": [s, e],
          "caption": ''.join(c["text"] for c in cues[s-1:e])}
    sh.update(d)
    shots.append(sh)

out = {"fps": FPS, "width": 1080, "height": 1920, "date": "12/23",
       "note": "1223期；切点取SRT句帧号；三层混排",
       "shots": shots}
(HERE / "storyboard.json").write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
for sh in shots:
    print(f"  {sh['fromFrame']:4d}-{sh['toFrame']:4d} 句{sh['sentences'][0]:2d}-{sh['sentences'][1]:2d} [{sh['scene']}] {sh['title']}")
