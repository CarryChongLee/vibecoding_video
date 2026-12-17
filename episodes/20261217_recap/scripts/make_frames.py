# -*- coding: utf-8 -*-
"""【make_frames.py】生成 recap_1217 的 7 个场景帧与 9:16 封面（素白主题，涨红跌青绿）。
节拍引用全部取字幕块开头，保证 B() 前缀匹配；改字幕后重跑本脚本 + subs.py 即可。"""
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
.stage{{position:absolute;left:80px;right:150px;top:330px;bottom:570px;display:flex;flex-direction:column;justify-content:center;gap:26px}}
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
.node{{background:var(--card-bg);border:1px solid var(--line);border-radius:14px;padding:18px 26px;
  display:flex;gap:20px;align-items:center}}
.node i{{font-style:normal;font-size:28px;color:var(--signal);font-weight:900;min-width:48px}}
.node .txt{{display:flex;flex-direction:column;gap:4px;flex:1;min-width:0}}
.node .txt small{{font-size:24px;color:var(--text-dim)}}
.node .txt b{{font-size:46px;font-weight:900;line-height:1.1}}
.st{{font-size:24px;font-weight:800;padding:6px 16px;border-radius:999px;white-space:nowrap;border:1px solid var(--line)}}
.st.ok{{color:var(--up);border-color:var(--up);background:rgba(226,75,74,.14)}}
.st.no{{color:var(--text-dim);background:rgba(255,255,255,.05)}}
.q{{background:var(--card-bg);border:1px solid var(--line);border-left:5px solid var(--line);border-radius:14px;
  padding:22px 30px;display:flex;flex-direction:column;gap:8px}}
.q b{{font-size:46px;font-weight:900;line-height:1.25}}
.q span{{font-size:27px;color:var(--text-dim)}}
.q.down{{border-left-color:var(--down)}}.q.down b{{color:var(--down)}}
.q.up{{border-left-color:var(--up)}}.q.up b{{color:var(--up)}}
.cols{{display:flex;gap:24px}}
.col{{flex:1;background:var(--card-bg);border:1px solid var(--line);border-radius:18px;padding:34px 20px;
  text-align:center;display:flex;flex-direction:column;gap:8px;align-items:center}}
.col span{{font-size:30px;color:var(--text-dim)}}
.col b{{font-size:150px;font-weight:900;line-height:1.05}}
.col.down{{border-color:rgba(61,155,122,.55)}}.col.down b{{color:var(--down)}}
.col.up{{border-color:rgba(226,75,74,.55)}}.col.up b{{color:var(--up)}}
.chips{{display:flex;gap:18px}}
.chip{{flex:1;background:var(--card-bg);border:1px solid var(--line);border-radius:14px;padding:20px 8px;text-align:center}}
.chip b{{display:block;font-size:46px;font-weight:900;line-height:1.2}}
.chip span{{font-size:24px;color:var(--text-dim)}}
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


def line(sel, beat, ease='power3.out', off=0.0):
    if off:
        return ("tl.fromTo('%s',{opacity:0,y:28},{opacity:1,y:0,duration:.6,ease:'%s'},B('%s')+%s);"
                % (sel, ease, beat, off))
    return ("tl.fromTo('%s',{opacity:0,y:28},{opacity:1,y:0,duration:.6,ease:'%s'},B('%s'));"
            % (sel, ease, beat))


SCENES = []

# 01 hook —— 今天这盘，就俩字：卡住了
SCENES.append(dict(
    sid='hook', kicker='1217 收盘复盘', chap='01 / 一句话',
    body="""<div class="big r1">今天这盘，就俩字</div>
<div class="hero r2 em">卡住了</div>
<div class="hr r3"></div>""",
    anim='\n'.join([
        line('.r1', '家人们今天这盘'),
        line('.r2', '就俩字', 'back.out(1.5)'),
        "tl.fromTo('.hr',{scaleX:0},{scaleX:1,duration:.5,ease:'power2.out'},B('就俩字')+0.45);",
    ]),
))

# 02 review —— 昨天三件事，只兑现一件
SCENES.append(dict(
    sid='review', kicker='三件事对账', chap='02 / 兑现了几件',
    body="""<div class="big r0">昨天让你们盯的三件事</div>
<div class="node r1"><i>01</i><span class="txt"><small>跌停家数</small><b data-k="ld">37 → 25</b></span><span class="st ok s1">兑现</span></div>
<div class="node r2"><i>02</i><span class="txt"><small>上证 · 十日线</small><b><span data-k="sh">3616</span> · <span data-k="ma10">3632</span></b></span><span class="st no s2">没站上</span></div>
<div class="node r3"><i>03</i><span class="txt"><small>量能 · 说好的</small><b><span data-k="vol">1.35万亿</span> · <span data-k="vt">1.5万亿</span></b></span><span class="st no s3">没到</span></div>
<div class="big r4" style="margin-top:8px">三件事，只兑现 <span class="em" data-k="delivered">1</span> 件</div>""",
    anim='\n'.join([
        line('.r0', '昨天我让你们盯三件事'),
        line('.r1', '跌停从37掉到25'),
        line('.s1', '这个算兑现了', 'back.out(1.8)'),
        line('.r2', '上证3616'),
        line('.s2', '十日线3632还是没站上'),
        line('.r3', '十日线3632还是没站上', off=2.35),
        line('.s3', '说好的1.5万亿没到'),
        line('.r4', '说好的1.5万亿没到', 'back.out(1.5)', off=2.25),
    ]),
))

# 03 relay —— 接力的人赚到了，可指数不往上走
SCENES.append(dict(
    sid='relay', kicker='接力的人', chap='03 / 赚钱与指数',
    body="""<div class="big r0">昨天涨停那批</div>
<div class="row xl r1"><b class="up" data-k="avg">+2.8个点</b><span>今天平均</span></div>
<div class="row xl r2"><b class="up" data-k="win">59%</b><span>胜率</span></div>
<div class="big em r3" style="margin-top:12px">接力的人，赚到了</div>
<div class="big down r4">可指数，就是不往上走</div>""",
    anim='\n'.join([
        line('.r0', '昨天涨停那批'),
        line('.r1', '今天平均还赚2.8个点'),
        line('.r2', '胜率59%'),
        line('.r3', '接力的人是赚到了', 'back.out(1.5)'),
        line('.r4', '可指数它就是不往上走'),
    ]),
))

# 04 comments —— 评论区两种声音
SCENES.append(dict(
    sid='comments', kicker='评论区', chap='04 / 两种声音',
    body="""<div class="big r0">我翻评论</div>
<div class="q down r1"><b>“每天温水煮青蛙”</b><span>有人说 · 连跌 <span data-k="days">20多天</span></span></div>
<div class="q down r2"><b>“今天又亏了一百多”</b><span>也有人说</span></div>
<div class="q up r3"><b>“大胆买入，起飞咯”</b><span>另一边在喊</span></div>""",
    anim='\n'.join([
        line('.r0', '我翻评论'),
        line('.r1', '有人说每天温水煮青蛙'),
        line('.r2', '也有人说今天又亏了一百多'),
        line('.r3', '另一边喊', 'back.out(1.5)'),
    ]),
))

# 05 contrast —— 同一个盘，有人怕有人冲
SCENES.append(dict(
    sid='contrast', kicker='同一个盘', chap='05 / 怕与冲',
    body="""<div class="big r0">同一个盘</div>
<div class="cols r1">
  <div class="col down"><span>有人</span><b>怕</b></div>
  <div class="col up"><span>有人</span><b>冲</b></div>
</div>
<div class="big em r2" style="margin-top:16px">我不评判谁对</div>""",
    anim='\n'.join([
        line('.r0', '同一个盘'),
        "tl.fromTo('.cols',{opacity:0,y:30,scale:.96},{opacity:1,y:0,scale:1,duration:.6,ease:'back.out(1.5)'},B('有人怕有人冲'));",
        line('.r2', '我不评判谁对'),
    ]),
))

# 06 rule —— 量没跟上，冲进去的是明天问“怎么办”的那个
SCENES.append(dict(
    sid='rule', kicker='我就知道', chap='06 / 谁在冲',
    body="""<div class="big r0">我就知道</div>
<div class="big em r1">量没跟上的时候</div>
<div class="big r2">冲进去的那个</div>
<div class="big r3" style="margin-top:8px">往往是明天发帖问</div>
<div class="hero sm em r4">“怎么办”</div>""",
    anim='\n'.join([
        line('.r0', '我就知道'),
        line('.r1', '量没跟上的时候'),
        line('.r2', '冲进去的那个'),
        line('.r3', '往往是明天发帖问'),
        line('.r4', '往往是明天发帖问', 'back.out(1.6)', off=1.15),
    ]),
))

# 07 tomorrow —— 明天还盯三个数，一个没变
SCENES.append(dict(
    sid='tomorrow', kicker='明天还盯三个数', chap='07 / 门口的假动作',
    body="""<div class="big r0">明天还盯那三个数</div>
<div class="chips r1">
  <div class="chip"><b>3632</b><span>十日线</span></div>
  <div class="chip"><b>1.5万亿</b><span>量能</span></div>
  <div class="chip"><b>跌停数</b><span>继续减少</span></div>
</div>
<div class="big r2"><span class="em">3632</span> 站不上 · 量回不来</div>
<div class="hero sm em r3">门口的假动作</div>""",
    anim='\n'.join([
        line('.r0', '明天我还盯那三个数'),
        "tl.fromTo('.chips',{opacity:0,y:26},{opacity:1,y:0,duration:.55,ease:'power3.out'},B('一个没变'));",
        line('.r2', '3632站不上'),
        line('.r3', '3632站不上', 'back.out(1.6)', off=2.9),
    ]),
))

for sc in SCENES:
    html = BASE.format(**sc)
    with open(os.path.join(FR, sc['sid'] + '.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(html)
    print('frame', sc['sid'])

# ---------- 9:16 封面（独立排版，三段式）----------
COVER = """<!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>cover_916 · 1217收盘复盘</title>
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
<div class="kicker">1217 收盘复盘</div><div class="tag">只兑现一件</div>
<div class="paradox">
 <div class="prow"><b>1.35万亿</b><span>量能 · 说好的1.5万亿没到</span></div>
 <div class="prow up"><b>+2.8个点</b><span>昨涨停今日平均 · 胜率59%</span></div>
</div>
<div class="split"></div>
<div class="hook"><span class="l1">卡住了</span><span class="l2">别急着冲</span></div>
<div class="info">上证3616，十日线3632还是没站上<br>量没跟上的时候，冲进去的是明天问“怎么办”的那个</div>
</body></html>
"""
with open(os.path.join(FR, 'cover_916.html'), 'w', encoding='utf-8', newline='\n') as f:
    f.write(COVER)
print('cover_916')
