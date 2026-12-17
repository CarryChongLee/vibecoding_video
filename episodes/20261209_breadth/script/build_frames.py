# -*- coding: utf-8 -*-
"""【build_frames.py】按素白 + NYT 数据帧 / 瑞士网格数据帧两套版式，批量生成 13 个场景帧。
节拍一律取 frames/<id>.beats.js 的完整块文本（前缀匹配最稳），改词后重跑本脚本即可。"""
import io
import os
import re

PROJ = r"D:\今日头条\breadth_1209"
FR = os.path.join(PROJ, "frames")

CSS = """
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1920px;height:1080px;overflow:hidden;background:var(--bg-0);
  font-family:'Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Source Han Sans SC',sans-serif;
  color:var(--text);-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:var(--bg-radial)}
.grid{position:absolute;inset:0;opacity:.55;background-image:
  linear-gradient(var(--line-soft) 1px,transparent 1px),
  linear-gradient(90deg,var(--line-soft) 1px,transparent 1px);background-size:96px 96px}
.kicker{position:absolute;left:120px;top:78px;font-size:24px;font-weight:800;
  letter-spacing:.3em;color:var(--signal)}
.chap{position:absolute;right:120px;top:80px;font-size:22px;letter-spacing:.2em;color:var(--text-faint)}
.stage{position:absolute;left:120px;right:120px;top:170px;bottom:190px;
  display:flex;flex-direction:column;justify-content:center;gap:24px}
.hero{font-size:246px;font-weight:900;line-height:1;letter-spacing:-.045em}
.hero .u{font-size:96px;color:var(--signal);letter-spacing:0}
.big{font-size:74px;font-weight:800;line-height:1.34}
.huge{font-size:118px;font-weight:900;line-height:1.22}
.em{color:var(--signal)}
.sub{font-size:33px;color:var(--text-dim);line-height:1.6}
.note{font-size:26px;color:var(--text-faint);line-height:1.6;
  border-left:4px solid var(--signal);padding-left:22px}
.hr{height:4px;width:400px;background:var(--signal);transform-origin:left center}
.metrics{display:flex;gap:26px}
.m{flex:1;background:var(--card-bg);border:1px solid var(--line);border-radius:14px;
  padding:24px 30px;display:flex;flex-direction:column;gap:10px}
.m b{font-size:62px;font-weight:900;line-height:1}
.m span{font-size:24px;color:var(--text-dim)}
.m.down b{color:var(--down)}
.bars{display:flex;flex-direction:column;gap:18px}
.brow{display:flex;align-items:center;gap:24px;font-size:28px}
.brow>span{width:150px;color:var(--text-dim)}
.brow b{width:130px;text-align:right;font-size:38px;font-weight:900}
.bar{flex:1;height:20px;background:var(--accent-soft);border:1px solid var(--line);
  border-radius:10px;overflow:hidden}
.bar i{display:block;height:100%;background:var(--signal);transform-origin:left center}
.w19 i{width:19%}.w93 i{width:93%}.w69 i{width:69%}.w31 i{width:31%}.w15 i{width:15%}
.range{display:flex;gap:20px;align-items:stretch}
.tick{flex:1;background:var(--card-bg);border:1px solid var(--line);border-radius:16px;
  padding:26px 30px;display:flex;flex-direction:column;gap:12px}
.tick b{font-size:72px;font-weight:900;line-height:1}
.tick span{font-size:24px;color:var(--text-dim)}
.tick.mid{border-color:var(--signal)}
.tick.mid b{color:var(--signal)}
.tbl{display:flex;flex-direction:column;gap:9px}
.tr{display:flex;align-items:center;gap:24px;background:var(--card-bg);
  border:1px solid var(--line);border-radius:10px;padding:14px 26px;font-size:29px}
.tr span{flex:1;color:var(--text-dim)}
.tr b{width:170px;text-align:right;font-weight:900;font-size:35px}
.checks{display:flex;flex-direction:column;gap:16px}
.c{display:flex;gap:26px;align-items:flex-start;background:var(--card-bg);
  border:1px solid var(--line);border-left:5px solid var(--signal);border-radius:12px;padding:20px 28px}
.c b{font-size:42px;color:var(--signal);font-weight:900}
.c span{font-size:29px;line-height:1.5}
""" + """
/* ===== 9:16 竖版重排（抖音投放）=====
 * 采用「后置覆盖」而非改写上面的横屏规则：删掉本段 + 把 project.json 改回
 * 1920×1080 即可一键回到横版；SCENES 内容与节拍引用完全不变。
 * 布局约束：右侧 150px 让开抖音交互栏；顶部 210px 让开平台信息层；
 * 内容底边 ≤ y1350，字幕带抬到 y1500 附近，底部 360px 留给标题栏。 */
html,body{width:1080px;height:1920px}
.kicker{left:80px;top:210px;font-size:26px;letter-spacing:.24em}
.chap{right:150px;top:212px;font-size:21px}
.stage{left:80px;right:150px;top:310px;bottom:570px;gap:34px}
.hero{font-size:168px}
.hero .u{font-size:62px}
.big{font-size:50px}
.huge{font-size:72px}
.sub{font-size:30px}
.note{font-size:26px;padding-left:20px}
.hr{width:300px}
/* 横向多栏一律改竖排堆叠：窄画幅放不下并排卡片 */
.metrics{flex-direction:column;gap:16px}
.m{flex:none;flex-direction:row;align-items:baseline;justify-content:space-between;
  padding:18px 28px;gap:20px}
.m b{font-size:56px}
.m span{font-size:26px;text-align:right}
.bars{gap:20px}
.brow{gap:18px;font-size:26px}
.brow>span{width:110px}
.brow b{width:150px;font-size:32px}
.bar{height:18px}
.range{flex-direction:column;gap:14px}
.tick{flex:none;flex-direction:row;align-items:baseline;justify-content:space-between;
  padding:18px 28px;gap:20px}
.tick b{font-size:56px}
.tick span{font-size:26px;text-align:right}
.tbl{gap:10px}
.tr{gap:16px;padding:14px 22px;font-size:27px}
.tr b{width:120px;font-size:30px}
.checks{gap:16px}
.c{gap:20px;padding:18px 24px}
.c b{font-size:40px}
.c span{font-size:27px}
"""

SCENES = [
    dict(id="hook", kicker="12/09 收盘 · 全市场", chap="01 / 开篇", body="""
<div class="hero rv">19<span class="u">%</span></div>
<div class="sub rv">活跃度 · 前天这个数字还是 93%</div>
<div class="metrics rv">
  <div class="m"><b>993</b><span>上涨家数</span></div>
  <div class="m down"><b>4140</b><span>下跌家数</span></div>
  <div class="m"><b>93%</b><span>前天活跃度</span></div>
</div>
<div class="bars rv">
  <div class="brow"><span>今天</span><div class="bar w19"><i></i></div><b>19%</b></div>
  <div class="brow"><span>前天</span><div class="bar w93"><i></i></div><b>93%</b></div>
</div>"""),

    dict(id="thesis", kicker="论点", chap="02 / 不是二选一", body="""
<div class="big rv">不是「强还是弱」二选一</div>
<div class="big rv">是两件事<span class="em">同时发生</span></div>
<div class="hr rv"></div>
<div class="huge rv">又弱，<span class="em">又窄</span></div>
<div class="sub rv">重心在往下 · 差距在拉大</div>"""),

    dict(id="breadth_def", kicker="论据一 · 弱", chap="03 / 宽度是什么", body="""
<div class="big rv">宽度 = 多少股票<span class="em">收盘站上自己的均线</span></div>
<div class="hero rv">39.33<span class="u">%</span></div>
<div class="sub rv">今天站上 20 日线的比例 · 位置，不是流量</div>"""),

    dict(id="threshold_noise", kicker="论据一 · 阈值敏感性", chap="04 / 为什么不能单看", body="""
<div class="big rv">39% 的股票挤在<span class="em"> ±2% 缓冲带</span>里</div>
<div class="sub rv">一分钱就能跨线 · 换个阈值，宽度可以完全不同</div>
<div class="range rv">
  <div class="tick"><b>24%</b><span>阈值上移</span></div>
  <div class="tick mid"><b>39.33%</b><span>当前口径</span></div>
  <div class="tick"><b>63%</b><span>阈值下移</span></div>
</div>
<div class="note rv">宽度是二元计数指标 · 价格贴线密集时会被杠杆放大</div>"""),

    dict(id="weak_ma60", kicker="论据一 · 换口径", chap="05 / 60 日线", body="""
<div class="big rv">换一条口径：60 日线</div>
<div class="hero rv">17.24<span class="u">%</span></div>
<div class="sub rv">五只里不到一只 · 贴线噪声远小于 20 日线</div>"""),

    dict(id="trend_check", kicker="论据一 · 上界约束", chap="06 / 不写净变动", body="""
<div class="big rv">上界约束，不是净变动</div>
<div class="range rv">
  <div class="tick"><b>26.50%</b><span>11/11 · 前 20 交易日</span></div>
  <div class="tick mid"><b>17.24%</b><span>今天</span></div>
</div>
<div class="huge rv">始终没回到 <span class="em">26.50%</span></div>
<div class="note rv">只声称上界未被突破 · 不声称单边下行</div>"""),

    dict(id="narrow_dist", kicker="论据二 · 窄", chap="07 / 31 个申万一级行业", body="""
<div class="big rv">宽度分布被整体拉开，不是<span class="em">极值</span>讲故事</div>
<div class="bars rv">
  <div class="brow"><span>计算机</span><div class="bar w69"><i></i></div><b>69%</b></div>
  <div class="brow"><span>中位数</span><div class="bar w31"><i></i></div><b>30.95%</b></div>
  <div class="brow"><span>传媒</span><div class="bar w15"><i></i></div><b>14.7%</b></div>
</div>
<div class="metrics rv">
  <div class="m"><b>15pt</b><span>标准差</span></div>
  <div class="m"><b>46pt</b><span>去掉最高最低后</span></div>
  <div class="m"><b>54pt</b><span>极差</span></div>
</div>"""),

    dict(id="independence", kicker="论据三 · 信源", chap="08 / 什么才算独立", body="""
<div class="big rv">全市场宽度 + 行业宽度</div>
<div class="big rv">= <span class="em">同一份数据的两个切面</span></div>
<div class="huge rv">不算两个信源</div>
<div class="hr rv"></div>
<div class="sub rv">真正独立的一组证据：ETF 成交</div>"""),

    dict(id="etf", kicker="论据三 · 量比分化", chap="09 / 同一指数两只 ETF", body="""
<div class="big rv">量比分化 · 同一指数，两只 ETF</div>
<div class="tbl rv">
  <div class="tr"><span>中证500 · 嘉实</span><b>52 亿</b><b class="em">15×</b></div>
  <div class="tr"><span>中证500 · 南方</span><b>—</b><b>0.76×</b></div>
  <div class="tr"><span>科创50 · 易方达</span><b>109 亿</b><b class="em">2.09×</b></div>
  <div class="tr"><span>科创50 · 华夏</span><b>—</b><b>0.83×</b></div>
  <div class="tr"><span>沪深300 · 华泰</span><b>21 亿</b><b>0.29×</b></div>
</div>
<div class="note rv">量比各自对自身 5 日均量 · 只说「分化」，不推断资金主体</div>"""),

    dict(id="etf_caveat", kicker="论据三 · 边界", chap="10 / 成交额答不了什么", body="""
<div class="big rv">成交额不区分买卖，也不回答主体</div>
<div class="sub rv">大额申赎 / 期现对冲 / 配置盘 —— 三种可能</div>
<div class="huge rv">得看 <span class="em">份额</span></div>"""),

    dict(id="recap", kicker="回扣论点", chap="11 / 又弱，又窄", body="""
<div class="huge rv">又弱，<span class="em">又窄</span></div>
<div class="metrics rv">
  <div class="m"><b>17%</b><span>站上 60 日线</span></div>
  <div class="m"><b>30%</b><span>多数行业宽度附近</span></div>
</div>
<div class="sub rv">强度集中在少数行业 · 多数还在 30% 附近</div>"""),

    dict(id="verify", kicker="明天 · 可证伪", chap="12 / 三件事", body="""
<div class="big rv">明天验证三件事，都不靠猜</div>
<div class="checks rv">
  <div class="c"><b>01</b><span>科技行业内部宽度有没有扩散<br>还是只有几只权重</span></div>
  <div class="c"><b>02</b><span>中证500 / 科创50 ETF 份额有没有续增<br>份额比成交额更能分清申购与套利</span></div>
  <div class="c"><b>03</b><span>过滤掉贴线噪声之后<br>宽度还稳不稳</span></div>
</div>
<div class="note rv">今晚美联储议息 · 12/09 收盘口径</div>"""),

    dict(id="outro", kicker="一句话", chap="13 / 收尾", body="""
<div class="huge rv">宽度没回到一半之前</div>
<div class="huge rv">别把少数股票的强</div>
<div class="huge rv">当成<span class="em">整个市场的转向</span></div>
<div class="sub rv">现在不缺方向，缺的是宽度</div>"""),
]


def blocks(scene_id):
    p = os.path.join(FR, scene_id + ".beats.js")
    s = io.open(p, encoding="utf-8").read()
    return re.findall(r'"text":\s*"((?:[^"\\]|\\.)*)"', s)


def build(sc):
    sid = sc["id"]
    bs = blocks(sid)
    kinds = []
    counter = [0]

    def proc(m):
        cls = m.group(1)
        parts = cls.split()
        if "rv" not in parts:
            return m.group(0)
        counter[0] += 1
        cls = cls.replace("rv", "r%d" % counter[0])
        if "hero" in parts or "huge" in parts:
            kinds.append("scale")
        elif "hr" in parts:
            kinds.append("grow")
        else:
            kinds.append("fade")
        return 'class="%s"' % cls

    body = re.sub(r'class="([^"]*)"', proc, sc["body"])

    anims = []
    for i, kind in enumerate(kinds, 1):
        b = bs[min(i - 1, len(bs) - 1)]
        bj = b.replace("\\", "\\\\").replace('"', '\\"')
        sel = ".r%d" % i
        t = 'B("%s")' % bj
        if kind == "scale":
            anims.append("  tl.fromTo('%s',{opacity:0,scale:.86,y:22},"
                         "{opacity:1,scale:1,y:0,duration:.7,ease:'back.out(1.5)'},%s);" % (sel, t))
        elif kind == "grow":
            anims.append("  tl.fromTo('%s',{opacity:0,scaleX:0,transformOrigin:'left center'},"
                         "{opacity:1,scaleX:1,duration:.7,ease:'power3.out'},%s);" % (sel, t))
        else:
            anims.append("  tl.fromTo('%s',{opacity:0,y:28},"
                         "{opacity:1,y:0,duration:.6,ease:'power3.out'},%s);" % (sel, t))

    html = """<!DOCTYPE html>
<html lang="zh-CN">
<head><meta charset="utf-8"><title>%s</title>
<link rel="stylesheet" href="../theme.css">
<style>%s</style>
</head>
<body>
<div class="bg"></div><div class="grid"></div>
<div class="kicker">%s</div><div class="chap">%s</div>
<div class="stage">%s
</div>
<script src="../assets/gsap.min.js"></script>
<script src="%s.beats.js"></script>
<script>
(function(){
  if(!window.gsap){console.error('gsap missing');return;}
  var tl = gsap.timeline({paused:true});
  tl.fromTo('.kicker,.chap',{opacity:0,x:-22},{opacity:1,x:0,duration:.5,ease:'power3.out'},0.05);
%s
  window.__tl = tl;
  if(!window.__MG_RENDER__){requestAnimationFrame(function(){requestAnimationFrame(function(){tl.play(0);});});}
})();
</script>
</body></html>
""" % (sid, CSS, sc["kicker"], sc["chap"], body, sid, "\n".join(anims))

    out = os.path.join(FR, sid + ".html")
    io.open(out, "w", encoding="utf-8", newline="\n").write(html)
    return sid, len(kinds), len(bs)


if __name__ == "__main__":
    for s in SCENES:
        sid, n, nb = build(s)
        print("%-18s reveals=%d beats=%d" % (sid, n, nb))
    print("done:", len(SCENES), "frames")
