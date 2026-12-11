# -*- coding: utf-8 -*-
"""【build_frames.py】12/11「钱在跑，人气没跑」：素白 + NYT 数据帧 / 瑞士网格数据帧，11 场景批量生成。
节拍取 frames/<id>.beats.js 的完整块文本；已含 9:16 竖版后置覆盖 CSS，删掉该段即回横版。"""
import io
import os
import re

PROJ = r"D:\今日头条\breadth_1211"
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
 * 后置覆盖：删掉本段 + project.json 改回 1920×1080 即回横版。
 * 右侧 150px 让开交互栏；顶部 210px 让开平台信息层；内容底边 ≤ y1350。 */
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
    dict(id="hook", kicker="12/11 收盘 · 反直觉", chap="01 / 指数跌，宽度新高", body="""
<div class="big rv">指数全线跌</div>
<div class="big rv">站上 20 日线的占比</div>
<div class="hero rv">68.7<span class="u">%</span></div>
<div class="sub rv">这轮反弹的新高 · 严格值口径</div>"""),

    dict(id="thesis", kicker="结论", chap="02 / 退潮，不是崩盘", body="""
<div class="huge rv">不是崩盘</div>
<div class="huge rv">是<span class="em">退潮</span></div>
<div class="hr rv"></div>
<div class="big rv">钱在跑，人气没跑</div>"""),

    dict(id="intraday", kicker="论据一 · 恐慌被接住", chap="03 / 低点拉回", body="""
<div class="big rv">创业板盘中最低</div>
<div class="hero rv">-3.3<span class="u">%</span></div>
<div class="metrics rv">
  <div class="m down"><b>-0.96%</b><span>收盘 · 拉回 2.4 点</span></div>
  <div class="m"><b>3629</b><span>上证收盘 · 最低 3604</span></div>
</div>"""),

    dict(id="limitup", kicker="论据一 · 定性", chap="04 / 退潮非踩踏", body="""
<div class="big rv">恐慌盘有没有？有</div>
<div class="big rv">但低点<span class="em">被接住了</span></div>
<div class="hr rv"></div>
<div class="huge rv">退潮，<span class="em">不是踩踏</span></div>"""),

    dict(id="turn", kicker="论据二 · 赚钱效应翻转", chap="05 / 昨日涨停today", body="""
<div class="big rv">昨天涨停 53 只</div>
<div class="range rv">
  <div class="tick"><b>+2.82%</b><span>今日平均涨幅</span></div>
  <div class="tick mid"><b>62%</b><span>今日胜率</span></div>
</div>
<div class="metrics rv">
  <div class="m down"><b>44%</b><span>前日胜率</span></div>
  <div class="m down"><b>-0.56%</b><span>前日中位收益</span></div>
</div>
<div class="note rv">两天翻转</div>"""),

    dict(id="breadth", kicker="论据二 · 拐点", chap="06 / 两个条件", body="""
<div class="big rv">赚钱效应两个拐点</div>
<div class="checks rv">
  <div class="c"><b>01</b><span>涨停溢价连续三天为正</span></div>
  <div class="c"><b>02</b><span>R20 收益回升</span></div>
</div>
<div class="huge rv">第一次<span class="em">同时成立</span></div>
<div class="sub rv">按上一交易日数据 · 跌的是指数，活的是人气</div>"""),

    dict(id="trap", kicker="论据三 · 宽度陷阱", chap="07 / 68.7% 不是普涨", body="""
<div class="big rv">68.7% 别当成普涨</div>
<div class="note rv">它只说明：昨天站上线的，今天这点跌幅还没打回线下</div>
<div class="huge rv">票还在线上</div>
<div class="huge rv">钱已<span class="em">不在场内</span></div>"""),

    dict(id="tech", kicker="论据三 · 宽度测什么", chap="08 / 位置不是钱流", body="""
<div class="big rv">宽度测的是</div>
<div class="huge rv">价格站在<span class="em">哪儿</span></div>
<div class="big rv">不是钱流到哪儿</div>
<div class="hr rv"></div>
<div class="note rv">上证 / 创业板 / 科创50 · 昨日关键位今日全部失守</div>"""),

    dict(id="discipline", kicker="论据三 · 形态破", chap="09 / 逻辑对≠买对", body="""
<div class="big rv">芯片 ETF 跌破 10 日线</div>
<div class="hero rv">-7<span class="u">%</span></div>
<div class="sub rv">从周四高点下来 · 近 7 个点</div>
<div class="huge rv">逻辑对<span class="em">≠</span>现在买对</div>"""),

    dict(id="weekend", kicker="操作", chap="10 / 三层没对齐", body="""
<div class="huge rv">所以今天不动</div>
<div class="metrics rv">
  <div class="m"><b>人气在</b><span>赚钱效应翻转</span></div>
  <div class="m down"><b>资金退</b><span>宽度不等于钱流</span></div>
  <div class="m down"><b>形态破</b><span>关键位失守</span></div>
</div>
<div class="big rv">三层没对齐，<span class="em">空仓也是操作</span></div>
<div class="sub rv">今天周五 · 市场关门两天，账户不会跑</div>"""),

    dict(id="outro", kicker="一句话", chap="11 / 周末", body="""
<div class="huge rv">最好的操作</div>
<div class="huge rv">不是复盘到深夜</div>
<div class="huge rv">是<span class="em">睡两个好觉</span></div>
<div class="hr rv"></div>
<div class="sub rv">人气在慢慢回来，不差这两天 · 周一它还在，你也还在</div>"""),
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
