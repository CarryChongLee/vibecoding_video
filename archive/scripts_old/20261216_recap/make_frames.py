# -*- coding: utf-8 -*-
"""【make_frames.py】生成 recap_1216 的 9 个场景帧与 9:16 封面（素白主题，涨红跌青绿）。
节拍引用全部取字幕块全文，保证 B() 前缀匹配；改字幕后重跑本脚本 + subs.py 即可。"""
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FR = os.path.join(ROOT, 'frames')

BASE = """<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>{sid}</title>
<link rel="stylesheet" href="../theme.css"><style>*{{margin:0;padding:0;box-sizing:border-box}}
html,body{{width:1080px;height:1920px;overflow:hidden;background:var(--bg-0);
  font-family:'Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Source Han Sans SC',sans-serif;
  color:var(--text);-webkit-font-smoothing:antialiased}}
.bg{{position:absolute;inset:0;background:var(--bg-radial)}}
.grid{{position:absolute;inset:0;opacity:.5;background-image:
  linear-gradient(var(--line-soft) 1px,transparent 1px),
  linear-gradient(90deg,var(--line-soft) 1px,transparent 1px);background-size:90px 90px}}
.kicker{{position:absolute;left:80px;top:210px;font-size:26px;font-weight:800;letter-spacing:.24em;color:var(--signal)}}
.chap{{position:absolute;right:150px;top:212px;font-size:21px;letter-spacing:.16em;color:var(--text-faint)}}
.stage{{position:absolute;left:80px;right:150px;top:330px;bottom:570px;display:flex;flex-direction:column;justify-content:center;gap:28px}}
.hero{{font-size:168px;font-weight:900;line-height:1;letter-spacing:-.045em}}
.hero.sm{{font-size:100px}}
.huge{{font-size:96px;font-weight:900;line-height:1.16}}
.big{{font-size:52px;font-weight:800;line-height:1.34}}
.sub{{font-size:30px;color:var(--text-dim);line-height:1.55}}
.note{{font-size:26px;color:var(--text-faint);line-height:1.5;border-left:4px solid var(--signal);padding-left:20px}}
.hr{{height:4px;width:300px;background:var(--signal);transform-origin:left center}}
.up{{color:var(--up)}}.down{{color:var(--down)}}.em{{color:var(--signal)}}
.row{{display:flex;align-items:baseline;justify-content:space-between;gap:20px;background:var(--card-bg);
  border:1px solid var(--line);border-radius:14px;padding:20px 28px}}
.row b{{font-size:64px;font-weight:900;line-height:1}}
.row span{{font-size:28px;color:var(--text-dim);text-align:right}}
.row.xl b{{font-size:88px}}
.node{{background:var(--card-bg);border:1px solid var(--line);border-radius:14px;padding:20px 28px;
  display:flex;gap:22px;align-items:center}}
.node i{{font-style:normal;font-size:28px;color:var(--signal);font-weight:900;min-width:52px}}
.node span{{font-size:34px;line-height:1.35}}
.node b{{font-weight:900}}
</style></head><body>
<div class="bg"></div><div class="grid"></div>
<div class="kicker">{kicker}</div><div class="chap">{chap}</div>
<div class="stage">
{body}
</div>
<script src="../assets/gsap.min.js"></script><script src="{sid}.beats.js"></script><script>
(function(){{if(!window.gsap)return;var tl=gsap.timeline({{paused:true}});
tl.fromTo('.kicker,.chap',{{opacity:0,x:-22}},{{opacity:1,x:0,duration:.5,ease:'power3.out'}},0.05);
tl.fromTo('.stage',{{opacity:0}},{{opacity:1,duration:.28,ease:'power2.out'}},0);
tl.to('.stage',{{opacity:0,duration:.28,ease:'power2.in'}},Math.max(0,window.__SEG__.speech_end-0.20));
{anim}
window.__tl=tl;if(!window.__MG_RENDER__)requestAnimationFrame(function(){{requestAnimationFrame(function(){{tl.play(0);}});}});
}})();</script></body></html>"""


def line(sel, beat, ease='power3.out'):
    return ("tl.fromTo('%s',{opacity:0,y:28},{opacity:1,y:0,duration:.6,ease:'%s'},B('%s'));"
            % (sel, ease, beat))


SCENES = []

# 01 hook
SCENES.append(dict(
    sid='hook', kicker='1216 收盘复盘', chap='01 / 一句话',
    body="""<div class="row r1"><b class="up" data-k="amount">1.4万亿</b><span>放量</span></div>
<div class="row r2"><b class="down" data-k="fall_n">近3700只</b><span>股票在跌</span></div>
<div class="big r3" style="margin-top:18px">今天收盘的第一反应：</div>
<div class="hero sm em r4">这不像普涨</div>
<div class="hr r5"></div>""",
    anim='\n'.join([
        line('.r1', '放量1.4万亿'),
        line('.r2', '近3700只股票在跌'),
        line('.r3', '今天收盘'),
        line('.r4', '这不像普涨', 'back.out(1.5)'),
        "tl.fromTo('.hr',{scaleX:0},{scaleX:1,duration:.5,ease:'power2.out'},B('这不像普涨')+0.35);",
    ]),
))

# 02 index
SCENES.append(dict(
    sid='index', kicker='指数表现', chap='02 / 上证 · 创业板',
    body="""<div class="big r1">先看指数</div>
<div class="row xl r2"><b data-k="sh">3622</b><span>上证收盘</span></div>
<div class="row xl r3"><b class="down" data-k="sh_pct">−0.15%</b><span>上证 · 跌幅</span></div>
<div class="row xl r4"><b class="up" data-k="cyb_pct">+1.29%</b><span>创业板 · 涨幅</span></div>""",
    anim='\n'.join([
        line('.r1', '先看指数'),
        line('.r2', '上证收3622'),
        line('.r3', '跌0.15%'),
        line('.r4', '创业板涨1.29%', 'back.out(1.5)'),
    ]),
))

# 03 volume
SCENES.append(dict(
    sid='volume', kicker='量能与结构', chap='03 / 钱够不够',
    body="""<div class="row r1"><b data-k="amount">1.4万亿</b><span>成交额</span></div>
<div class="row r2"><b class="up" data-k="add">+500亿</b><span>比昨天多</span></div>
<div class="row r3"><b class="down" data-k="below_ma5">低于五日均量</b><span>量能</span></div>
<div class="big r4" style="margin-top:14px">权重和科技硬件<br>把指数撑住了</div>
<div class="big em r5">个股在退</div>""",
    anim='\n'.join([
        line('.r1', '成交额1.4万亿'),
        line('.r2', '比昨天多了500亿'),
        line('.r3', '但还是低于五日均量'),
        line('.r4', '权重和科技硬件把指数撑住了'),
        line('.r5', '个股在退', 'back.out(1.5)'),
    ]),
))

# 04 breadth
SCENES.append(dict(
    sid='breadth', kicker='涨跌家数', chap='04 / 情绪',
    body="""<div class="big r1">再看情绪</div>
<div class="row xl r2"><b class="up" data-k="up_n">1416家</b><span>上涨</span></div>
<div class="row xl r3"><b class="down" data-k="down_n">3699家</b><span>下跌</span></div>""",
    anim='\n'.join([
        line('.r1', '再看情绪'),
        line('.r2', '上涨1416家'),
        line('.r3', '下跌3699家', 'back.out(1.5)'),
    ]),
))

# 05 sentiment
SCENES.append(dict(
    sid='sentiment', kicker='情绪 · 退潮', chap='05 / 五个数',
    body="""<div class="row r1"><b class="down" data-k="premium">转负</b><span>昨日涨停 · 今日平均溢价</span></div>
<div class="row r2"><b class="down" data-k="win">38%</b><span>胜率</span></div>
<div class="row r3"><b class="down" data-k="boards">3板</b><span>最高连板</span></div>
<div class="row r4"><b class="down" data-k="newlow">42→74只</b><span>创新低个股</span></div>
<div class="big em r5" style="margin-top:12px">就是退潮第二天</div>
<div class="note r6">别把修复想得太早</div>""",
    anim='\n'.join([
        line('.r1', '今天平均溢价转负'),
        line('.r2', '胜率只有38%'),
        line('.r3', '最高连板只有3板'),
        line('.r4', '创新低的个股从42只增加到74只'),
        line('.r5', '就是退潮第二天', 'back.out(1.5)'),
        line('.r6', '别把修复想得太早'),
    ]),
))

# 06 sectors
SCENES.append(dict(
    sid='sectors', kicker='板块', chap='06 / 124个二级行业',
    body="""<div class="big r1">124 个二级行业</div>
<div class="hero r2"><span class="em" data-k="red">14</span> 个收红</div>
<div class="hr r3"></div>
<div class="node r4"><i>抱团</i><span>科技硬件 · 资源</span></div>
<div class="node r5"><i>杀跌</i><span>消费全线</span></div>
<div class="node r6"><i>失效</i><span>红利防御</span></div>
<div class="note r7">最怕的错觉：把创业板反弹当全面回暖</div>""",
    anim='\n'.join([
        line('.r1', '板块上124个二级行业只有14个收红'),
        "tl.fromTo('.r2',{opacity:0,scale:.92},{opacity:1,scale:1,duration:.6,ease:'back.out(1.6)'},B('板块上124个二级行业只有14个收红')+0.25);",
        "tl.fromTo('.r3',{scaleX:0},{scaleX:1,duration:.45,ease:'power2.out'},B('板块上124个二级行业只有14个收红')+0.55);",
        line('.r4', '科技硬件和资源在抱团'),
        line('.r5', '消费全线杀跌'),
        line('.r6', '红利防御也失效了'),
        line('.r7', '是把创业板反弹当成全面回暖'),
    ]),
))

# 07 checklist
SCENES.append(dict(
    sid='checklist', kicker='明天的三个确认', chap='07 / 确认之前',
    body="""<div class="big r1">明天只盯三个确认</div>
<div class="node r2"><i>01</i><span>量能回到 <b class="em" data-k="t1">1.5万亿</b></span></div>
<div class="node r3"><i>02</i><span>跌停继续减少</span></div>
<div class="node r4"><i>03</i><span>上证收复十日线 <b class="signal" data-k="t2">3632</b></span></div>
<div class="note r5">三个没确认之前：只当结构性抱团</div>""",
    anim='\n'.join([
        line('.r1', '明天我只盯三个确认'),
        line('.r2', '量能能不能回到1.5万亿'),
        line('.r3', '跌停能不能继续减少'),
        line('.r4', '上证能不能收复十日线3632'),
        line('.r5', '三个没确认之前'),
    ]),
))

# 08 risk
SCENES.append(dict(
    sid='risk', kicker='回撤纪律', chap='08 / 触发条件',
    body="""<div class="big r1">如果出现这两个信号</div>
<div class="row r2"><b class="down" data-k="r1">3603</b><span>上证跌破 · 二十日线</span></div>
<div class="row r3"><b class="down" data-k="r2">30家+</b><span>跌停又回到</span></div>
<div class="big em r4" style="margin-top:14px">先控制回撤</div>
<div class="note r5">这只是我自己的预案，不是说市场一定这样</div>""",
    anim='\n'.join([
        line('.r1', '如果上证跌破二十日线3603'),
        line('.r2', '如果上证跌破二十日线3603'),
        line('.r3', '跌停又回到30家以上'),
        line('.r4', '我的纪律是先控制回撤', 'back.out(1.5)'),
        line('.r5', '这只是我自己的预案'),
    ]),
))

# 09 cta
SCENES.append(dict(
    sid='cta', kicker='留个问题', chap='09 / 最后',
    body="""<div class="big r1">今天是</div>
<div class="hero sm r2">退潮第二天</div>
<div class="hr r3"></div>
<div class="big r4">还是反弹前的</div>
<div class="hero sm em r5">最后一杀？</div>""",
    anim='\n'.join([
        line('.r1', '你觉得今天是退潮第二天'),
        line('.r2', '你觉得今天是退潮第二天', 'back.out(1.5)'),
        "tl.fromTo('.hr',{scaleX:0},{scaleX:1,duration:.5,ease:'power2.out'},B('还是反弹前的最后一杀')-0.1);",
        line('.r4', '还是反弹前的最后一杀'),
        line('.r5', '还是反弹前的最后一杀', 'back.out(1.5)'),
    ]),
))

for sc in SCENES:
    html = BASE.format(**sc)
    with open(os.path.join(FR, sc['sid'] + '.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('frame', sc['sid'])

# ---------- 9:16 封面（独立排版，三段式）----------
COVER = """<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>cover_916 · 1216收盘复盘</title>
<link rel="stylesheet" href="../theme.css"><style>
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden;background:var(--bg-0);
 font-family:'Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Source Han Sans SC',sans-serif;color:var(--text);-webkit-font-smoothing:antialiased}
.bg{position:absolute;inset:0;background:var(--bg-radial)}
.grid{position:absolute;inset:0;opacity:.3;background-image:linear-gradient(var(--line-soft) 1px,transparent 1px),linear-gradient(90deg,var(--line-soft) 1px,transparent 1px);background-size:90px 90px}
.glow{position:absolute;left:50%;top:420px;width:900px;height:900px;transform:translateX(-50%);background:radial-gradient(circle,var(--accent-glow) 0%,transparent 62%);opacity:.15}
.kicker{position:absolute;left:90px;top:210px;font-size:28px;font-weight:800;letter-spacing:.22em;color:var(--signal)}
.tag{position:absolute;right:90px;top:214px;font-size:23px;letter-spacing:.16em;color:var(--text-faint)}
.paradox{position:absolute;left:90px;right:90px;top:420px;display:flex;flex-direction:column;gap:24px}
.prow{background:var(--card-bg);border:1px solid var(--line);border-left:6px solid var(--down);border-radius:14px;padding:24px 30px;display:flex;align-items:baseline;justify-content:space-between}
.prow.up{border-left-color:var(--up)}
.prow b{font-size:88px;font-weight:900;line-height:1.05;color:var(--down)}
.prow.up b{color:var(--up)}
.prow span{font-size:28px;color:var(--text-dim);text-align:right}
.split{position:absolute;left:90px;right:90px;top:800px;height:3px;background:linear-gradient(90deg,transparent,var(--down),var(--up),transparent);opacity:.6}
.hook{position:absolute;left:90px;right:90px;top:940px}
.hook .l1{display:block;font-size:146px;font-weight:900;line-height:1.14;letter-spacing:-.03em;color:var(--text)}
.hook .l2{display:block;font-size:146px;font-weight:900;line-height:1.14;letter-spacing:-.03em;color:var(--signal)}
.info{position:absolute;left:90px;right:90px;top:1660px;font-size:29px;color:var(--text-dim);letter-spacing:.06em;line-height:1.6}
</style></head><body>
<div class="bg"></div><div class="grid"></div><div class="glow"></div>
<div class="kicker">1216 收盘复盘</div><div class="tag">这不像普涨</div>
<div class="paradox">
 <div class="prow"><b>1.4万亿</b><span>放量 · 近3700只在跌</span></div>
 <div class="prow up"><b>+1.29%</b><span>创业板 · 上证 −0.15%</span></div>
</div>
<div class="split"></div>
<div class="hook"><span class="l1">这不像</span><span class="l2">普涨</span></div>
<div class="info">124个二级行业只有14个收红<br>退潮第二天，别把修复想得太早</div>
</body></html>
"""
with open(os.path.join(FR, 'cover_916.html'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(COVER)
print('cover_916')
