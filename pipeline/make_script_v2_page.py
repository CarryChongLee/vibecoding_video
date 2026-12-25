# -*- coding: utf-8 -*-
"""生成「写稿工程 v2」看板交付页（纯静态 HTML，数据从本地文件读，不内嵌凭证）。"""
import html
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = Path('/data/workspace/script_v2_page.html')
sys.path.insert(0, str(ROOT / 'projects/daily-recap/kit'))
import generate_script as gs


def esc(s):
    return html.escape(str(s), quote=True)


def prompt_lines(path):
    meta, body = gs.parse_frontmatter(Path(path).read_text(encoding='utf-8'))
    return meta, gs.parse_spoken(body)


def render_prompt(items):
    out = []
    for s in items:
        t = esc(s['text'])
        b, e, r = esc(s.get('breath', '')), esc(s.get('emotion', '')), esc(s.get('role', ''))
        out.append('<div class="pl"><span class="br">[%s]</span> <span class="em">(%s)</span> '
                   '<span class="tx">"%s"</span><span class="ro">#%s</span></div>' % (b, e, t, r))
    return '\n'.join(out)


M = json.load(open(ROOT / 'out/script_v2_metrics.json', encoding='utf-8'))
M3 = json.load(open(ROOT / 'out/script_v3_metrics.json', encoding='utf-8'))
M4 = json.load(open(ROOT / 'out/script_v4_metrics.json', encoding='utf-8'))
M5 = json.load(open(ROOT / 'out/script_v5_metrics.json', encoding='utf-8'))
G = json.load(open(ROOT / 'out/script_compliance_gate_test.json', encoding='utf-8'))
T = json.load(open(ROOT / 'projects/daily-recap/episodes/20261225_recap/data/tech_20261225.json', encoding='utf-8'))
R = json.load(open(ROOT / 'projects/daily-recap/kit/script_rules.json', encoding='utf-8'))
old_meta, old_s = prompt_lines('/data/workspace/_old_script_1225.md')
new_meta, new_s = prompt_lines(ROOT / 'output/voice_prompt_20261225_v2_preview.md')
v3_meta, v3_s = prompt_lines(ROOT / 'output/voice_prompt_20261225_v3_preview.md')
v4_meta, v4_s = prompt_lines(ROOT / 'output/voice_prompt_20261225_v4_preview.md')
v5_meta, v5_s = prompt_lines(ROOT / 'output/voice_prompt_20261225_v5_preview.md')
V = M5['versions']
hm = ''.join('<tr><td>%s</td>%s</tr>' %
             (esc(k), ''.join('<td%s>%s</td>' % (' class="ok"' if i == 5 else '', esc(v))
                              for i, v in enumerate(vals)))
             for k, vals in [
  ('平均句长（字）', [x['avgChars'] for x in V]),
  ('第一人称出现', [x['firstPerson'] for x in V]),
  ('具体场景动作', [x['sceneActions'] for x in V]),
  ('对数字的反应', [x['reactions'] for x in V]),
  ('改口 / 未完成', [x['hesitations'] for x in V]),
  ('emoji 个数', [x['emoji'] for x in V]),
  ('标志锚点（处）', [x['catchphrase'] for x in V]),
  ('C 系列全过', ['是' if x['CPass'] else '否' for x in V]),
])

rows = ''.join('<tr><td>%s</td><td>%s</td><td class="ok">%s</td></tr>' %
               (esc(k), esc(v[0]), esc(v[1])) for k, v in M['improvements'].items())
rules = ''.join('<tr><td>%s</td><td>%s</td><td>%s</td></tr>' %
                (esc(r['id']), esc(r['name']), esc(r['criterion'][:90])) for r in R['rules'])
tech = ''.join('<tr><td>%s</td><td>%s</td><td>%s</td><td class="src">%s</td></tr>' %
               (esc(o['id']), esc(o['dimension']), esc(o['observation']), esc(o['asOf'])) 
               for o in T['observations'])
cases = ''.join('<tr><td>%s</td><td>%s</td><td>%s</td><td class="%s">%s</td></tr>' %
                (esc(c['rule']), esc(c['label']), esc(c['inject'] or '删除克制声明'),
                 'ok' if c['blocked'] else 'no', '阻断' if c['blocked'] else '漏过')
                for c in G['cases'])
# 实跑校验，不读样稿里留空的 frontmatter.rule_check（那会让规则状态区渲染成空块）
_g = gs.ScriptGenerator('20261225')
_v6doc = _g.parse((ROOT / 'output/voice_prompt_20261225_v6_preview.md').read_text(encoding='utf-8'))
check = _g.validate(_v6doc)[0]
checks = ''.join('<span class="chip %s">%s %s</span>' %
                 ('ok' if v else 'warn', esc(k), '✓' if v else '降级' if k == 'R3' else '✕')
                 for k, v in check.items())

HTML = '''<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>写稿工程 v2 · 主编台</title>
<style>
:root{--bg:#f7f5f0;--sf:#fff;--ink:#1d2126;--mut:#8b8578;--line:#e6e0d4;--acc:#b2762b;--soft:#f6ecd9;--warn:#b0543f;--ok:#3d7a58}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.75 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:lining-nums tabular-nums}
header{position:sticky;top:0;z-index:9;background:rgba(247,245,240,.96);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.hr{display:flex;align-items:center;gap:12px;padding:14px 28px}.brand{font:600 19px/1.2 "Songti SC","STSong","SimSun",serif}.brand em{font-style:normal;color:var(--acc)}.back{margin-left:auto;color:var(--acc);text-decoration:none;font-size:12.5px}
main{max-width:1180px;padding:26px 28px 80px}
h2{font:600 16px/1.4 sans-serif;letter-spacing:1px;margin:32px 0 12px;display:flex;align-items:center;gap:10px}h2:after{content:'';flex:1;height:1px;background:var(--line)}h2:first-child{margin-top:0}
.lead{font:400 22px/1.55 "Songti SC","STSong","SimSun",serif;margin:0 0 16px}
.note{background:var(--soft);border-left:3px solid var(--acc);padding:13px 16px;font-size:12.8px;color:#5c4a30;border-radius:0 12px 12px 0;margin:14px 0}
.bad{background:#f8eeeb;border-left:3px solid var(--warn);padding:13px 16px;font-size:12.8px;color:#6d3628;border-radius:0 12px 12px 0;margin:14px 0}
.card{background:var(--sf);border:1px solid var(--line);border-radius:12px;padding:18px 20px;box-shadow:0 1px 3px rgba(30,25,15,.05)}
table{border-collapse:collapse;width:100%;font-size:12.5px;background:var(--sf)}
th,td{padding:9px 11px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}th{font-size:11px;color:var(--mut);background:#fbfaf7}
.ok{color:var(--ok)}.no{color:var(--warn)}.warn{color:var(--warn)}
pre{background:#fbfaf7;border:1px solid var(--line);border-radius:12px;padding:14px 16px;font:11.5px/1.8 ui-monospace,Consolas,monospace;overflow-x:auto;color:#454b54}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}@media(max-width:900px){.two{grid-template-columns:1fr}}
.pt{min-height:300px}
.pt{font:12.5px/1.9 ui-monospace,Consolas,"PingFang SC",monospace;background:#fbfaf7;border:1px solid var(--line);border-radius:10px;padding:14px;min-height:340px}
.pl{margin-bottom:7px}.br{color:var(--mut);font-size:11px}.em{color:var(--mut);font-size:11px}.tx{color:var(--ink)}.ro{color:var(--acc);font-size:11px;margin-left:5px}
.chip{display:inline-block;font-size:11px;padding:3px 9px;border-radius:99px;margin:2px 4px 2px 0;background:#f0ece2}.chip.ok{background:#eaf3ec;color:var(--ok)}.chip.warn{background:#f8eeeb;color:var(--warn)}
.small{font-size:11.8px;color:var(--mut);margin-top:8px}.src{font-size:11px;color:var(--mut)}
ul{margin:8px 0 0;padding-left:20px}li{margin:5px 0}code{background:#f0ece2;padding:1px 5px;border-radius:4px;font-size:12px}
.kpi{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px;margin:14px 0}
.kpi div{background:var(--sf);border:1px solid var(--line);border-radius:12px;padding:13px 15px}.kpi .k{font-size:11px;color:var(--mut)}.kpi .v{font:600 21px/1.3 sans-serif;margin-top:4px}
</style></head><body>
<header><div class="hr"><div class="brand">写稿工程 <em>v2 · 技术面 / 人味 / 合规闸</em></div><a class="back" href="../">← 主编台</a></div></header>
<main>
<h2>一句话结论</h2>
<p class="lead">不是「有人味」，是「有个具体的人，用他自己的声线在说话」——而且他还得有一句期期都能认出来的标志包袱。</p>
<div class="bad"><b>认账：v2 把「人味」做成了可量化指标，是同一个坑又踩了一次。</b>用平均句长、短句数、口语连接词数、自我修正词数当判据，结果把稿切成「数据短句 + 模板化过渡句」，更像机器人念台账。而且 T2 用「句子与观测句相似度」做溯源，等于逼稿子复读台账原文。<b>数值自检通过了，通读这一遍没做</b>——跟之前「自检了没有」那次是同一类错。</div>
<div class="note"><b>现在收敛到具体声线：东北式俏皮话，慢半拍、先拿自己开涮、损盘面是轻损、不咋呼不卖萌。</b>v3 是「一个人在场」的工程下限，v4 是给这个人安上口音和分寸，v5 再给他一句**一期一处的自问自答 + 歇后语收口**当标志。合规硬闸 C1–C6 一字不动（13/13 负例仍全阻断），技术面仍只做已收盘的几何描述——俏皮话是<b>措辞节奏</b>，不是把中性结构改成带方向的隐喻，歇后语也不是合规豁免区。v6 是**拿实际合成的音频复核过**的微调版：标志句从带数字铺垫改成短脆收口，气口从括号搬进念法指令与破句位。</div>
<div class="kpi">
<div><div class="k">对数字的反应</div><div class="v">1 → 8</div><div class="small">v2 指标版 → v3 人味版</div></div>
<div><div class="k">技术维度覆盖</div><div class="v">0 → 5</div><div class="small">量能/广度/均线/分化/布林</div></div>
<div><div class="k">可溯源技术观测</div><div class="v">17 条</div><div class="small">16 维度，逐条带 source + asOf</div></div>
<div><div class="k">合规负例</div><div class="v">13 / 13</div><div class="small">10 负例 + 2 豁免阻断 + 1 豁免路径</div></div>
</div>

<h2>这种声线是怎么构成的</h2>
<div class="card"><ul>
<li><b>先拿自己开涮，不拿观众开涮</b>：4788 家下跌这天，自嘲可以，拿人亏的钱抖机灵不行。这是分寸，不是话术。</li>
<li><b>慢半拍、懒、话少但拐弯</b>：「我还纳闷呢，钱是来了，人呢？」「行吧，我不吱声了」——段子落在反应上，不落在形容词上。</li>
<li><b>比喻取最土最具体的生活事</b>：沙发、等灯、泡面、手揣兜里没舍得往外掏、收盘「搁最底下待着」。不取「小伞 / 小坑洞 / 双胞胎数字」那种萌化意象。</li>
<li><b>俏皮话与中性几何描述不冲突</b>：「六条均线一条比一条高，收盘搁最底下待着」既是几何关系也是人话；换成「底盘垫高了」「67 点的小坑洞」就带形态与方向暗示，正好顶到 C4 要拦的东西。</li>
<li><b>共情要收住</b>：「焦虑这玩意儿说不出口，我也不替谁下结论」——不灌鸡汤、不喊口号、不劝谁动。</li>
<li><b>一期留一处标志锚点</b>：短设问 →「这就叫」→ 当天 1–2 个真实数值摆出两头不对付 → 土味收口。句式期期固定、内容随数据自造，这是喜剧的标志包袱，不是每句都填的模板。</li>
</ul></div>
<div class="note"><b>标志锚点学的是结构，不是搬台词。</b>「家人们这叫啥啊」「一根筋两头堵」是别人已成标志的原句，不抄、不换近义词擦边；v5 自造的是「这叫啥呢，这就叫，量这头多了 282.27 亿，涨的那头剩 735 家，两头愣是没照上面儿啊」，两个数值都在台账里；<b>音频复核后 v6 改成短脆版</b>：「这叫啥呢，这就叫，量是多了一截，涨的剩一小撮，两头愣是没照上面儿啊」——句式不变、识别符还在，去掉长小数，同事实口语量词化、不带方向形态暗示。<b>歇后语不是合规豁免区</b>。<br><br><b>刻意不做成第 24 条硬规则</b>：一旦变成「命中标记数 >=1」的指标，下一版就会满篇自问自答，标志句当场作废——和 v2 凑短句数、emoji 版凑装饰密度是同一个错。<code>pipeline/check_voice_signature.py</code> 只做诊断（恰好 1 处 / 位置 / 数值溯源 / 无方向术语 / 不抄他人原句），不阻断审批；v5 实跑 11/11，多处锚点反例会挂 <code>exactly_one</code>。</div>
<div class="bad">用户那版 39 个 emoji + 叠词，方向是想热闹，但装饰密度不等于俏皮：平均句长被撑到 41.5 字、短句 0 句、对数字的反应 1 次，而且 4788 家下跌那天用「🥺 / 🤣 / 小调皮鬼 / 🎈」收尾，情绪是错位的。emoji 进 voice-prompt 会被 TTS 忽略或读怪、进字幕轨会出方块。</div>

<h2>稿面对照（12/25 同一天数据）</h2>
<div class="two">
<div class="card"><h3 style="margin:0 0 10px;font-size:13px">旧稿 · 已定稿（播报腔）</h3><div class="pt">__OLD__</div></div>
<div class="card"><h3 style="margin:0 0 10px;font-size:13px">v2 指标版（被否）</h3><div class="pt">__NEW__</div></div>
<div class="card"><h3 style="margin:0 0 10px;font-size:13px">v3 「一个人在场」</h3><div class="pt">__V3__</div></div>
<div class="card"><h3 style="margin:0 0 10px;font-size:13px">v4 东北俏皮话</h3><div class="pt">__V4__</div></div>
<div class="card" style="border-color:var(--acc)"><h3 style="margin:0 0 10px;font-size:13px;color:var(--acc)">v5 标志锚点版</h3><div class="pt">__V5__</div></div>
</div>
<div class="small">v5 样稿：<code>output/voice_prompt_20261225_v5_preview.md</code>，仅预览，不进 ledger、不覆盖 12/25 定稿。五段都是同一天同一批数据，唯一变量是「谁在说话」；<b>v4 → v5 只多了一处标志锚点</b>，适合直接 A/B 听差异。</div>

<h2>音频听感复核（1225v3 口播 wav · 113.41s）</h2>
<div class="card"><ul>
<li><b>先纠正一个预期</b>：气口标注与行间空行不是纯装饰，TTS 确实执行了——66 处停顿、静音占 35.2%、最长 1.86s 精确落在结尾「放空停顿两秒」处；前后段 RMS 0.0596 → 0.0508，「叹气，压低」有对应。</li>
<li><b>但「慢半拍」被做成了「一顿一顿」</b>：常规句间 0.35–0.8s 有 39 处共 21.52s，句内犹豫短顿只有 14 处；有声段中位 0.52s（约 3 字），有效语速 6.17 字/s 并不慢，整体听着慢是因为<b>每句都停差不多久</b>。东北式唠嗑该是连着说、偶尔愣一下。</li>
<li><b>转写暴露三处落地问题</b>：「我认。可我顺手」连读成「我认可」；「12264.97 亿」念成「1万千264.97亿」；「布林下轨/中轨」听成「下轴/中轴」、「焦虑」成「焦路」。稿里的精确数值不能改（C5/T2 要溯源、字幕也用它），只能加破句位与念法指令。</li>
<li><b>最像人话的两段</b>：「风还挺给面儿」「省得记俩」这类土味收口，以及「最磨人的不是那 0.72…看一眼、放一下、又想看一眼」整段共情——<b>声线方向对，问题在节奏形态不在措辞</b>。</li>
</ul></div>
<div class="note"><b>标志句式的决定：选短脆版。</b>声音里长小数已经吃力，v5 那句再塞两个数字会变成全片最难念的一句，包袱当场不脆。v6 压到 34 字、句式不变，契约 <code>voiceSignature.must</code> 改为「若出现数值必须可溯源」，诊断脚本同步允许口语量词化短脆版（带伪造数值仍会挂）。<br><br><b>别把链路的锅算到文案上</b>：「一行一停、匀着切」是逐行合成的产物，文案只能给破句位和念法指令；要真「连着唠、偶尔愣一下」，得靠支持 SSML/韵律控制的 TTS，或后期时间轴重排气口。全文实测与边界见 <code>references/audio-review-1225.md</code>。</div>
<div class="small">v6 样稿：<code>output/voice_prompt_20261225_v6_preview.md</code> —— 在 v5 上只动四处（header 念法指令、锚点短脆化、两处破折号断句位）。23 条过 22、C 系列全过、锚点诊断 11/11、13/13 负例仍全阻断。</div>

<h2>六稿量化（回归下限，不是人味分数）</h2>
<div class="card" style="overflow-x:auto"><table><thead><tr><th>指标</th><th>旧稿</th><th>v2 指标</th><th>v3 人味</th><th>emoji 版</th><th>v4 俏皮</th><th>v5 锚点</th></tr></thead><tbody>__HM__</tbody></table></div>
<div class="small">v5 平均句长 33.14、对数字的反应与改口不减、emoji 0 个、标志锚点 1 处、C 系列全过、23 条规则过 22 条（唯一降级 R3 数据缺口）。用户 emoji 版的 15/23 里含「没补 frontmatter / 没带 #role」导致的结构项，不是稿子内容违规。</div>

<h2>量化对照（旧稿 → v2 指标版，仅供诊断，不作为写稿目标）</h2>
<table><thead><tr><th>指标</th><th>旧稿</th><th>v2 指标版</th></tr></thead><tbody>__ROWS__</tbody></table>
<div class="small">这一张表就是上一轮我拿来当「人味改善」证据的东西——短句变多、句长变短、维度变多，但<b>没有一项能证明有人味</b>。真正的差别在上面那张「人味在哪里」。</div>

<h2>23 条规则状态（v6 样稿）</h2>
<div class="card">__CHECKS__<div class="small">唯一降级项 <b>R3</b>：股民高赞原话需 Windows + Edge CDP 采集，本期缺测。按人工豁免闸处理，<code>quote_source</code> 留空并写说明，不编原话。v2 指标版在新规则下会多挂一项 H2「对数字的反应不足」，正是「没有一点人味」的量化位置。</div></div>

<h2>新增合规硬闸 C1–C6</h2>
<div class="card"><ul>
<li><b>C1</b> 无投资建议与操作指向（含「我才 / 再说 / 盯着」这类隐含操作词）</li>
<li><b>C2</b> 无方向预测、目标位、未来方向正则、点位操作化与点位锚定正则</li>
<li><b>C3</b> 无绝对化收益与煽动唱衰（稳赚 / 崩了 / 快跑 / 韭菜）</li>
<li><b>C4</b> 技术面只做中性几何描述，26 个信号术语（支撑位/突破/金叉/底背离/多头排列…）一律禁用</li>
<li><b>C5</b> 技术事实可溯源：<code>techRefs</code> 必须指向真实观测，数值覆盖 ≥0.5</li>
<li><b>C6</b> 稿内至少 1 处克制声明</li>
</ul></div>
<div class="bad"><b>C 系列不可豁免</b>：<code>--waive C1</code> 会被直接拒绝并提示「请改稿而不是豁免」；<code>approve()</code> 也会忽略 frontmatter 里任何 C 前缀的 waiver。R3 这类数据源客观不可得的人工豁免闸保留。</div>
<div class="note"><b>顺带修了两处规则误报（没放水）</b>：<code>pointActionPattern</code> 旧版首组含单字「到 / 看 / 破」，把「冲到12264.97亿」「多蹦出」误判成点位操作；现只留明确带行动触发语义的动词，去掉的部分由 C1/C2 词表与 <code>pointAnchorPattern</code> 覆盖。<code>requiredDisclaimerMarkers</code> 补了「先不 / 不搞 / 也不劝」等口语变体，避免把有克制语义的东北口语误判成无声明。收紧后 13/13 负例仍全阻断。</div>

<h2>合规负例回归（全部阻断）</h2>
<table><thead><tr><th>规则</th><th>用例</th><th>注入句</th><th>结果</th></tr></thead><tbody>__CASES__</tbody></table>
<div class="small">另有 2 个「试图豁免 C1」用例被阻断、1 个 R3 豁免路径未被误伤的用例；测试不写稿、不改台账。报告：<code>out/script_compliance_gate_test.json</code>。</div>

<h2>技术面观测台账（17 条 · 16 维度）</h2>
<div class="card" style="overflow-x:auto"><table><thead><tr><th>ID</th><th>维度</th><th>观测句（可直接进稿）</th><th>asOf</th></tr></thead><tbody>__TECH__</tbody></table></div>
<div class="small">每条 <code>qualifier</code> 固定为「仅描述已收盘的客观结构关系与数值，不含信号解读、方向预测或操作含义」；数值不自行拼算，直接取 westock/close 快照。</div>

<h2>人味：一个具体的人，在具体场景里，带着自己的反应说话</h2>
<div class="card"><ul>
<li><b>有场景</b>：等灯、手机弹了两次推送、回家泡上面才把软件打开、风一吹把围巾往上拽了拽——是连续的生活流，不是散落的「生活细节词」。</li>
<li><b>有第一人称视角</b>：数字是「我翻到的」，不是栏目念给观众听的。</li>
<li><b>有对数字的反应</b>：「我还愣了一下，量多了啊」「说白了，同一天里大小盘根本不是一回事」「看一眼、放一下、又想看一眼」。</li>
<li><b>有说话的节奏</b>：长短句交错，允许说到一半改口、省略号、未完成句、把话收住；气口不匀。</li>
<li>技术数字嵌进叙述流，不一行一句摆观测句、不照抄 observation 原文；克制声明自然融进话里，不贴标签式单列。</li>
<li>工程侧只留<b>下限</b>：平均句长 ≤40、短句 ≥3、单句数字 ≤4、抽象名词密度 ≤0.34、不得连续 ≥3 句纯数据句。<b>最终判据是主编通读一遍。</b></li>
</ul></div>
<div class="bad">反例（v2 指标版）：<code>[轻吸气] (像自己把话收住) "可先别急着下结论，一条一条摆。"</code> —— 数字摆完就下一句，没有人在场；过渡句像模板填空。</div>

<h2>复跑命令</h2>
<pre>cd /data/workspace/vibecoding_video
python3 projects/daily-recap/kit/tech_analysis.py 20261225
python3 projects/daily-recap/kit/generate_script.py 20261225
python3 projects/daily-recap/kit/generate_script.py 20261225 --validate-only
python3 projects/daily-recap/kit/test_compliance_gate.py 20261225
# 人工改稿后（R3 可豁免，C 系列绝不可）
python3 projects/daily-recap/kit/generate_script.py 20261225 --approve \\
  --waive R3 --waive-note "sentiment 高赞原话不可得，不编原话"</pre>
<div class="small">以后喂 AI 用：<code>shared/schema/daily_recap_script.prompt.md</code>（已把「人味」一节改成「一个人在场」，含 v2 反例与通读自检）。工程说明：<code>references/daily-recap-script-v2.md</code>。</div>

<h2>边界</h2>
<div class="card"><ul>
<li><b>H1–H5 只是可读性下限与防播报腔闸门，不是人味评分</b>；「像不像人话」仍需主编通读一遍，这次我通读了，以后也不拿指标糊弄。</li>
<li>技术面仍只是结构描述，不回答「明天会不会涨 / 该不该动」——这是合规要求，不是能力不足。</li>
<li>缺 westock 快照时对应观测自动跳过，T1/T2 可能不达标并阻断审批：宁可不写，不编数。</li>
<li>R3 仍缺测（股民原话需 Windows + Edge CDP），<code>quote_source</code> 留空；合规闸是词表 + 正则 + 溯源检查，<b>不替代人工合规审核</b>；标志锚点诊断同样不替代通读。</li>
<li>标志句是<b>一期一处</b>的声线契约，不是可批量复制的模板；照抄他人已成标志的固定台词不在这个工程的做法里。</li>
</ul></div>
</main></body></html>'''

HTML = (HTML.replace('__OLD__', render_prompt(old_s))
        .replace('__NEW__', render_prompt(new_s))
        .replace('__V3__', render_prompt(v3_s))
        .replace('__V4__', render_prompt(v4_s))
        .replace('__V5__', render_prompt(v5_s))
        .replace('__ROWS__', rows).replace('__HM__', hm).replace('__RULES__', rules)
        .replace('__TECH__', tech).replace('__CASES__', cases)
        .replace('__CHECKS__', checks))
OUT.write_text(HTML, encoding='utf-8')
print('wrote', OUT, len(HTML), 'chars')
