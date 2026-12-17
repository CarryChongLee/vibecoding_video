# -*- coding: utf-8 -*-
"""【build_frames.py】12/10「宽而弱」：素白 + NYT 数据帧 / 瑞士网格数据帧，13 场景批量生成。
节拍取 frames/<id>.beats.js 的完整块文本；已含 9:16 竖版后置覆盖 CSS，删掉该段即回横版。"""
import io
import os
import re

PROJ = r"D:\今日头条\breadth_1210"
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
    dict(id="hook", kicker="12/10 收盘 · 宽而弱", chap="01 / 不是反转", body="""
<div class="huge rv">今天不是反转</div>
<div class="huge rv">是<span class="em">宽而弱</span></div>
<div class="hr rv"></div>
<div class="big rv">宽度修了，价格没守住</div>"""),

    dict(id="thesis", kicker="论点 · 两拨人", chap="02 / 同一天", body="""
<div class="big rv">同一天，两拨人感受相反</div>
<div class="metrics rv">
  <div class="m"><b>欢喜</b><span>早盘就在场内</span></div>
  <div class="m down"><b>发愁</b><span>把冲高当突破</span></div>
</div>
<div class="note rv">不是涨跌家数的问题，是谁笑到了收盘</div>"""),

    dict(id="intraday", kicker="论据一 · 盘中回落", chap="03 / 冲高之后", body="""
<div class="big rv">冲高之后，全线回落</div>
<div class="tbl rv">
  <div class="tr"><span>上证</span><b>1.05%</b><b>0.49%</b></div>
  <div class="tr"><span>创业板</span><b>3.28%</b><b>1.52%</b></div>
  <div class="tr"><span>科创50</span><b>4.15%</b><b>0.44%</b></div>
</div>
<div class="note rv">盘中冲高，不等于收盘守住</div>"""),

    dict(id="chip_etf", kicker="论据一 · 追高代价", chap="04 / 芯片 ETF", body="""
<div class="big rv">芯片 ETF：追进去就浮亏</div>
<div class="range rv">
  <div class="tick"><b>0.947</b><span>盘中</span></div>
  <div class="tick mid"><b>0.911</b><span>收盘</span></div>
</div>
<div class="huge rv">浮亏 <span class="em">3.8%</span></div>"""),

    dict(id="semi", kicker="论据一 · 板块回落", chap="05 / 半导体设备", body="""
<div class="big rv">半导体设备：冲高回落</div>
<div class="range rv">
  <div class="tick"><b>7.82%</b><span>盘中高点</span></div>
  <div class="tick mid"><b>2.81%</b><span>收盘</span></div>
</div>
<div class="note rv">盘中冲得多高，收盘就还回去多少</div>"""),

    dict(id="breadth_flow", kicker="论据一 · 家数收缩", chap="06 / 盘中到收盘", body="""
<div class="big rv">涨跌家数也在缩</div>
<div class="tbl rv">
  <div class="tr"><span>上涨</span><b>4760</b><b>4362</b></div>
  <div class="tr"><span>下跌</span><b>387</b><b>747</b></div>
</div>
<div class="note rv">上涨在缩，下跌在增</div>"""),

    dict(id="who", kicker="回扣 · 谁笑到最后", chap="07 / 别看热闹", body="""
<div class="huge rv">不是有多少人笑</div>
<div class="huge rv">是谁<span class="em">笑到了收盘</span></div>
<div class="hr rv"></div>
<div class="sub rv">欢喜的是早盘就在场内的人</div>"""),

    dict(id="ma20", kicker="论据二 · 宽度修复", chap="08 / 20 日线", body="""
<div class="big rv">20 日线宽度：看着很猛</div>
<div class="hero rv">60.90<span class="u">%</span></div>
<div class="metrics rv">
  <div class="m"><b>+21.57pp</b><span>单日变化</span></div>
</div>"""),

    dict(id="buffer", kicker="论据二 · 地基很松", chap="09 / 缓冲上界", body="""
<div class="big rv">但缓冲上界只有</div>
<div class="hero rv">37.39<span class="u">%</span></div>
<div class="note rv">严格值几乎被贴线股决定；一天完成的集体穿线，不是趋势级别的分布平移</div>"""),

    dict(id="ma60", kicker="论据二 · 中期未确认", chap="10 / 60 日线", body="""
<div class="big rv">60 日线宽度</div>
<div class="hero rv">20.59<span class="u">%</span></div>
<div class="metrics rv">
  <div class="m"><b>-2.43pp</b><span>月变化</span></div>
</div>
<div class="note rv">短期热闹，中期没确认</div>"""),

    dict(id="levels", kicker="论据三 · 位置", chap="11 / 不是突破", body="""
<div class="big rv">位置还没走出来</div>
<div class="range rv">
  <div class="tick"><b>2403.86</b><span>创业板 · 仍在下方</span></div>
  <div class="tick mid"><b>3641.27</b><span>上证 · 只是守住</span></div>
</div>
<div class="huge rv">不是<span class="em">突破</span></div>"""),

    dict(id="discipline", kicker="操作 · 别上头", chap="12 / 买点区", body="""
<div class="huge rv">买点区提示</div>
<div class="huge rv">不等于<span class="em">下单信号</span></div>
<div class="note rv">三条件没凑齐之前，别把观察当成扣扳机</div>"""),

    dict(id="outro", kicker="一句话", chap="13 / 收尾", body="""
<div class="huge rv">宽度，给提前蹲对的人</div>
<div class="huge rv">弱，留给午盘追高的人</div>
<div class="hr rv"></div>
<div class="big rv">等放量确认，<span class="em">再动手</span></div>"""),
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
