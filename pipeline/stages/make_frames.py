# -*- coding: utf-8 -*-
"""【make_frames.py】生成一期的场景帧与 9:16 封面（素白主题，涨红跌青绿）。

参数化版（由 projects/daily-recap/episodes/20261217_recap/scripts 的 1217 版迁入）：
  --project  期工程目录（默认 .）
  --scenes   场景文案 JSON（默认 <project>/scenes.json；含 scenes[] 与 cover）

节拍引用取字幕块开头，保证 B() 前缀匹配；改字幕后重跑本脚本即可。
"""
import argparse
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from config import guards


def load_scenes(path):
    d = json.load(open(path, encoding='utf-8'))
    return d['scenes'], d['cover']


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



def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--project', default='.')
    ap.add_argument('--scenes', default=None, help='场景 JSON（默认 <project>/scenes.json）')
    ap.add_argument('--force', action='store_true', help='绕过 scenes 相同拦截')
    args = ap.parse_args()
    root = os.path.abspath(args.project)
    if guards.episode_meta(root)[0]:
        cmp = guards.compare_with_prev(root, ['scenes.json', 'groups.json', 'content.json'])
        if cmp.get('scenes.json') is True:
            msg = '防旧稿拦截：%s 的 scenes.json 与上一期 recap 完全相同' % os.path.basename(root)
            if not args.force:
                print(msg + '；确认已改文案再加 --force')
                return 2
            print('⚠⚠ --force 已忽略：' + msg)
        for n in ('groups.json', 'content.json'):
            if cmp.get(n) is True:
                print('⚠ 提示：%s 与上一期 recap 相同（可能未改）' % n)
    fr = os.path.join(root, 'frames')
    os.makedirs(fr, exist_ok=True)
    scenes, cover = load_scenes(args.scenes or os.path.join(root, 'scenes.json'))
    for sc in scenes:
        html = BASE.format(**sc)
        with open(os.path.join(fr, sc['sid'] + '.html'), 'w', encoding='utf-8', newline='\n') as f:
            f.write(html)
        print('frame', sc['sid'])
    with open(os.path.join(fr, 'cover_916.html'), 'w', encoding='utf-8', newline='\n') as f:
        f.write(cover)
    print('cover_916')
    return 0


if __name__ == '__main__':
    sys.exit(main())
