# 口播稿技能 koubo-script · 独立 QA 报告

- **验证人**：software-qa-engineer（独立验证，未采信实现者自测结论）
- **验证日期**：2026-12-23
- **被测对象**：`.codebuddy/skills/koubo-script/`（SKILL.md / references×6 / scripts×3 / templates×4 / examples×3 / tests×1+fixtures×4）＋ `projects/{daily-recap,china-industry-map,pear-ta-notes}/kit/script_profile.json`
- **环境**：Windows / Python 3.14.3；工作目录 `D:\今日头条`
- **边界遵守**：本轮**未修改**任何技能文件、`projects/**`、现有文档；未执行 git 命令；全部临时产物写在 `%TEMP%\koubo_qa\` 并已清理（`Test-Path` 返回 `False`）。唯一新建文件是本报告。

---

## 0 结论摘要

### 总体判定：**不通过（条件通过需先修 2 条 major）**

技能的核心机制（派生、合并保留、ID 沿用、只读性、帧号守卫、profile 硬失败纪律、文档与实现一致性）**质量很高，绝大部分检查项通过**。但独立验证发现 **2 条 major 缺陷**与 **5 条 minor 缺陷**，其中 major 两条会直接影响真实使用：

1. **`--diff --stdout` 这条 SKILL.md §9 明文「改稿前必跑」的命令实际上不给出 ID 映射**（`prev=none`，`carry` 全 0，`stale` 全空）——文档承诺与实现不符，改稿流程的关键一步失效。
2. **三份 profile 的 `budget` 与真实已发布成片不吻合**：pear-ta-notes 真实 60s 成片（174 字 / 57.4s）会被判 `E-BUDGET-CHARS` + `E-BUDGET-DURATION`；daily-recap 真实成片（299 字 / 82.6s）同样两项全报；china-industry-map 真实成片（1653 字）低于 `hardMin=1800`。也就是说**三份 profile 都会把各自项目已发布的真实稿判为不合格**。这属于 profile 取值未用真实数据校准，不是脚本 bug，但会让技能在真实场景首次使用就误报。

### 智能路由判定

**判定：中等改动 → 独立 QA（本次即独立 QA）；不需要架构师复核，但需要 profile 口径修订后复验。**

理由：
- 本次交付物是**新技能 + 新脚本 + 新 profile**，跨 3 个项目、有 3 个可执行脚本与 45 个错误码，**不属于轻量改动**（轻量＝改文档/改单文件常量）；必须有独立 QA。
- 但**不构成重量级**：技能自带边界声明「不配音、不对齐、不渲染、不改稿、不写台账、不联网」，全部代码只依赖 Python 标准库、不 import `pipeline.*`/`projects.*`（已 grep 佐证，见 §8），无跨系统副作用、无数据迁移、无历史期兼容负担（明确「不迁移、不修复历史期产物」）。风险面收敛在「一个 md → 一个 json + 只读校验」，可回滚性极高。
- **建议不升级为架构师复核**，但**要求**：major-1（`--diff --stdout`）与 major-2（profile 预算校准）修复后，由 QA 做一次**定向复验**（只跑 §3.15 与 §7 相关用例），不需要全量重跑。

---

## 1 逐项检查表

### 项 1 · 文件清点

| 子项 | 命令 | 关键输出 | 结论 |
|---|---|---|---|
| 技能目录文件齐全、无多余 | `Get-ChildItem -Recurse -Force .codebuddy\skills\koubo-script` | 25 个文件 + 4 个目录：`SKILL.md`、`references/`×6、`scripts/`×3、`templates/script.template.md`+`templates/profiles/`×3、`examples/`×3、`tests/run_selftest.py`+`tests/fixtures/`×4。与任务清单逐项对齐，**无多余文件** | 通过 |
| `examples/` 不得有 `script.json` | `Test-Path .codebuddy\skills\koubo-script\examples\script.json` | `False`；目录内仅 3 个 `*-excerpt.script.md` | 通过 |
| 技能目录不得有 `__pycache__` | `Get-ChildItem -Recurse -Force -Directory -Filter __pycache__` | `NONE`；脚本内 `sys.dont_write_bytecode = True` 生效（§5 跑 21 次后复检仍为 `[]`） | 通过 |
| 三份项目 profile 齐全 | `Get-ChildItem projects -Recurse -Filter script_profile.json` | 3 份，字节数 3077 / 2568 / 3339，与模板完全一致（见项 6c） | 通过 |
| `projects/**` 无本次新增/修改痕迹 | `Get-ChildItem -Recurse -File projects \| ? LastWriteTime -ge 2026-12-23 19:00` | **只有 3 份 `script_profile.json`**（19:24:54 / 19:24:54 / 19:36:50），其余全部早于开发窗口 | 通过 |
| 台账类文件 mtime 早于开发窗口 | 逐个 `Get-Item` | `daily-recap/kit/{script_rules,ledger}.json` 与 `project.json` = 2026-12-22 00:07:31；`pear-ta-notes/kit/{schedule,compliance_words}.json` 与 `project.json` = 2026-12-21 23:37:35；`china-industry-map/project.json` = 2026-12-21 10:06:46。**均未在本次开发窗口被触碰** | 通过 |

> 备注：`daily-recap` 无 `schedule.json`/`compliance_words.json`；`china-industry-map` 无 `kit/script_rules.json`/`ledger.json`/`schedule.json`/`compliance_words.json`。这是各项目本来就没有，**不是本次删除**（mtime 证据 + 技能脚本零引用，见项 8）。

### 项 2 · 自测可复现 + 不依赖自测的手动派生

| 子项 | 命令 | 关键输出 | 结论 |
|---|---|---|---|
| 独立运行自测 | `python .codebuddy/skills/koubo-script/tests/run_selftest.py` | `rc=0`，`Ran 29 tests in 6.865s / OK` | 通过 |
| 手动派生三份 examples（派生到临时目录） | `python scripts/md2script.py .codebuddy/skills/koubo-script/examples/<n>-excerpt.script.md --out %TEMP%\koubo_qa\<n>.json` | yichang `wrote 12 lines` rc=0；recap `wrote 11 lines` rc=0；ta `wrote 14 lines` rc=0。**与预期 12/11/14 完全一致** | 通过 |
| 手动 check `--skip-budget` | `python scripts/check_script.py %TEMP%\koubo_qa\<n>.json --skip-budget` | yichang `0 error, 0 warning, exit=0`；recap `0 error, 1 warning(W-BEAT-PREV-MISSING), exit=0`；ta `0 error, 0 warning, exit=0`。**三者均 0 error** | 通过 |
| ID 连续唯一 | 脚本读派生 json | yichang `s001..s012`、recap `s001..s011`、ta `s001..s014`，`unique ids: True` | 通过 |
| `alignStatus` | 同上 | 三者均 `draft` | 通过 |
| 派生输出无帧号/时间键 | 递归扫描 `fromFrame/toFrame/startMs/endMs/durationInFrames/fps/frame*/…Ms` | 三者 `frame/time key hits: []` | 通过 |
| 句级字段集 | 同上 | 三者均为 `{beat,chars,claim,cueText,fp,id,say,screen,stale,sub,tts,visual}`，**无 `md_line`、无帧号** | 通过 |

> recap 的 `W-BEAT-PREV-MISSING` 是**设计行为**（`must-differ-from-last` 必须显式传 `--prev`，脚本不猜路径），不计入缺陷。

### 项 3 · 自造负向用例（全部在临时目录，逐条真实触发）

自建了两份最小 profile（`wangzha` / `life-anchored`）与 30+ 份临时用例，**未使用实现者的 fixtures**。

| # | 用例 | 触发码 | 实际级别 | 结论 |
|---|---|---|---|---|
| 3.1 | 首句含铺垫词「大家好」 | `E-OPEN-PADDED` | **error**（两种 mode 都查） | 通过 |
| 3.2 | 首句 28 字 > 20（wangzha） | `E-OPEN-LONG` | **error**，`chars=28 > 20（opener.mode=wangzha）` | 通过 |
| 3.2b | 同一句在 life-anchored 下 | `E-OPEN-LONG` | **warning**，`opener.mode=life-anchored` | 通过（降级正确） |
| 3.3 | 首句「今天市场整体趋势不好。」 | `E-OPEN-ABSTRACT` | wangzha=**error**；life-anchored=**warning** | 通过（降级正确） |
| 3.4 | 数字句「他亏了 30000 元。」无 `[Sn]` | `E-SRC-MISSING` | error，`say 命中 requireNumericPatterns ['\d']（「3」），但 claim.sourceIds 为空` | 通过 |
| 3.5 | 行尾 `[S9]` 但稿头未声明 | `E-SRC-UNDECLARED` | error | 通过 |
| 3.6 | `[S1]` 出现在句中 | `E-SRC-POS` | error，且该行**不产句**（`continue`） | 通过 |
| 3.7 | `source S1: 某来源 \| \| 注`（asOf 空） | `E-SRC-NOASOF` | error，`asOf=''，必须是 YYYY-MM-DD` | 通过 |
| 3.8 | 句中含 profile `forbidden`「崩盘」 | `E-FORBIDDEN` | error，`命中「崩盘」（forbidden[0]，字段 say）` | 通过 |
| 3.9 | 句中含 `forbiddenAssert`「必然」 | `E-ASSERT` | error，`命中「必然」（profile.forbiddenAssert 兜底提示）` | 通过 |
| 3.10 | 字幕块 19 字 > 16 | `E-SUB-LONG` | error，`sub[0] 计字 19 > maxSubChars 16`，**不自动断句** | 通过 |
| 3.11 | json 侧 `sub=["第二句很短。",""]` / `sub=[]` | `E-SUB-EMPTY` ×2 | error，逐行定位 `s002`/`s003` | 通过 |
| 3.11b | md 侧行首 `\|` | `E-SYN-PIPE` | error，**md2script rc=1 且不写盘** | 通过 |
| 3.12 | 不带 `--skip-budget` | `E-BUDGET-CHARS` + `E-BUDGET-DURATION` | 均 error，`总字数 16 ∉ [40, 60]`、`16/4.0=4.0 ∉ [8,12]` | 通过 |
| 3.12b | `--skip-budget` 与其它 error 共存 | — | no-skip=`[E-FORBIDDEN,E-BUDGET-CHARS,E-BUDGET-DURATION,E-SRC-MISSING]` → skip=`[E-FORBIDDEN,E-SRC-MISSING]`。**只跳这两项，其余照常** | 通过 |
| 3.13 | K 线 `fixed-segments` 段落错位 | `E-BEAT-SEGMENTS` | error，`['open','replay','schematic','keypoints','teaser'] ≠ ['open','schematic','replay','keypoints','teaser']`；正确顺序 0 error | 通过 |
| 3.14 | 复盘 `must-differ-from-last` + `--prev` 同结构 | `E-BEAT-SIMILAR` | error，`编辑距离 0 < minEditDistance 2`；结构差异大时不报 | 通过 |
| 3.15 | `must-differ-from-last` 不传 `--prev` | `W-BEAT-PREV-MISSING` | **仅此一条 warning**，exit=0，不猜路径 | 通过 |
| 3.16 | `requiredPhrases.inScript` 缺失 | `E-PHRASE-MISSING` | error；短语出现后 0 error | 通过 |
| 3.17 | `visual` 缺 `type` / `type="swap"` | `E-VISUAL-INCOMPLETE` ×2 | error，`缺 ['type']`、`type='swap' ∉ {new, tweak}` | 通过 |
| 3.17b | `coverage=all` 且句无 `visual` | `E-VISUAL-COVERAGE` ×3 | error | 通过 |
| 3.17c | `screen` 含 `#FF0000` / `48px` | `E-VISUAL-STYLE` | error，`命中十六进制色值：「#FF0000」`；`--no-style-check` 后 exit=0 | 通过 |
| 3.18 | `type` 非法（见 3.17） | `E-VISUAL-INCOMPLETE` | error | 通过 |
| 3.19 | `alignStatus="aligned"` | `E-ALIGN-STATUS` | error，`alignStatus='aligned'；技能产物恒为 "draft"` | 通过 |
| 3.20 | 稿头块内出现 `> 注释` | `E-HEAD-LINE` | error；**md2script rc=1 且 `wrote=False`（不写盘）** | 通过 |
| 3.21 | `hookLine` 与首句 `say` 不同文 | `E-HOOK-MISMATCH` | error，归一化后比对（允许去 `\|` 与行尾 `[Sn]`） | 通过 |
| 3.22 | profile 带 UTF-8 BOM | `E-PROFILE-LOAD` | check **exit=1**（error）；**md2script rc=1 且 `wrote=False`** | 通过 |
| 3.22b | 同上 + `--allow-default-profile` | `W-PROFILE-DEFAULT` | **降级为 warning**（`profile 带 UTF-8 BOM；已按 --allow-default-profile 回退技能内置默认`） | 通过 |
| 3.22c | 稿头无 `profile:`、也不传 `--profile` | `W-PROFILE-DEFAULT` | **仍为 warning**（`未指定 profile，改用技能内置默认`） | 通过 |
| 3.23 | 派生输出任何帧号/时间键 | — | 三份 examples + `--stdout` 输出递归扫描均 `[]`；**人工字段里塞 `fromFrame` 时 md2script rc=2「拒绝写盘」且原文件未被覆盖** | 通过 |
| 3.24（额外） | profile `schema`/`opener.mode`/`thesisAt`/`freedom`/`coverage` 非法 | `E-PROFILE-LOAD` + `E-PROFILE-INVALID` | 逐项 error，umbrella + 明细并存 | 通过 |
| 3.25（额外） | json 侧 id 重复 | `E-DUP-ID` | error | 通过 |
| 3.26（额外） | 两句 `say` 完全相同 | `E-DUP-FP` | **warning**（与契约一致） | 通过 |
| 3.27（额外） | 稿头 `schema: koubo.script/2` | `E-HEAD-SCHEMA` | error | 通过 |
| 3.28（额外） | 稿头非列表 key 重复 | `E-HEAD-DUP` | error | 通过 |
| 3.29（额外） | `source S1` 只有 2 段 | `E-HEAD-SOURCE-FMT` | error | 通过 |
| 3.30（额外） | 稿头写 `budget: 350` | `W-HEAD-UNKNOWN` | warning，exit=0（预算口径单一来源未被破坏） | 通过 |
| 3.31（额外） | 稿头写 `alignStatus: aligned` | `W-HEAD-ALIGN` | warning，值被强制覆写为 `draft` | 通过 |
| 3.32（额外） | 缺稿头块 / 稿头未闭合 | `E-HEAD-MISSING` | error | 通过 |
| 3.33（额外） | 句行前无 `## <beat>` | `E-SYN-NO-BEAT` | error | 通过 |
| 3.34（额外） | 未知 beat | `E-SYN-BEAT-UNKNOWN` | error | 通过 |
| 3.35（额外） | 正文 `###` 标题 | `E-SYN-HEADING` | error | 通过 |
| 3.36（额外） | 句行尾 `@hook` | `E-SYN-BEAT-INLINE` | error | 通过 |
| 3.37（额外） | `namingBlacklist` / `namingPatterns` 命中 | `E-NAMING` ×2 | error，`命中 namingBlacklist：「贵州茅台」`、`命中 namingPatterns /\b\d{6}\b/：「600519」` | 通过 |
| 3.38（额外） | 句末无标点 | `W-FIRST-NO-PUNCT` | warning | 通过 |
| 3.39（额外） | `stale=true` | `W-LINE-STALE` | warning | 通过 |
| 3.40（额外） | 输入不存在 / `--prev` 不存在 | — | 退出码 **2**，符合契约 | 通过 |

> **3.11b 与 3.20 的「不写盘」是关键安全属性，均已实测确认。**

### 项 4 · 合并保留与 ID 沿用（自造场景，未看实现者用例）

| 子项 | 场景 | 关键输出 | 结论 |
|---|---|---|---|
| 4a | 手工在 json 补 `screen`/`visual`/`tts`/`claim.text`/`claim.caveat` → 重跑派生 | `carry: fp-hit=3 id-hit=0 new=0 dropped=0`；`s001 screen='亏三万' visual={'noun':'账户','intent':'亏损','type':'new'} tts='三万读作三万元'`；`s002 claim={'sourceIds':['S1'],'text':'断言文本','caveat':'叙事示意，非统计口径'}`；`stale=[False,False,False]`。**原样保留** | 通过 |
| 4b | 改一句 `say` | `carry: fp-hit=3 id-hit=1`；`s002 fp=dafeaae5→23f0b41 CHANGED id 沿用`；结果 `s002 stale=True`，**id 不变**；`stale: 1 行（s002）的人工字段可能与新 say 不符，请人工复核` | 通过 |
| 4c | 中间插一句 | `carry: fp-hit=4 new=1`；ids=`['s001','s002','s005','s003','s004']`。**原有 id 全部不变，新句取 max+1=s005**；`screen` 随行搬移（`s001` 保留） | 通过 |
| 4d | 删一句 | `carry: fp-hit=3 dropped=1`；`s003 -- DROPPED 已在 md 中删除；旧人工标注随行丢弃` + 提示「若已配音/已对齐：需人工同步 align.json / emphasis.json / props.captions」。结果 ids=`['s001','s002','s004']` | 通过 |
| 4d2 | 删后再新增一句 | 新句取 **s005**，`DROPPED` 的 s003 **未被复用** | 通过 |
| 4e | `--no-carry` | `prev=none`，人工标注全清空（`screen/visual/tts` 全 `None`），ids 从 `s001` 重排（先制造非连续 `['s001','s003']`，`--no-carry` 后变 `['s001','s002','s003']`） | 通过 |
| 4f | 重复句（两句 `say` 完全相同） | `fp` 队列按出现顺序出队：`s002 fp=0cb3289a KEPT`、`s003 fp=0cb3289a KEPT`；两句各自的 `screen`（「第一处重复」/「第二处重复」）**按出现顺序正确分配**；`unique ids: True`（无 id 冲突）；check 报 `E-DUP-FP` warning | 通过 |
| 4g（额外） | 人工字段里塞 `fromFrame` | md2script **rc=2**，`内部错误：产出含帧号/时间键 ['$.lines[0].visual.fromFrame']，拒绝写盘`；**原文件未被覆盖**（前后内容相等） | 通过 |
| 4h（额外） | 旧 json 解析失败 / 缺 `lines` | md2script **rc=1**，拒绝覆盖（`旧 script.json 无法解析，拒绝覆盖`），坏文件内容保持不变 | 通过 |
| 4i（额外） | `--stdout` | 不写盘（`wrote=False`），stdout 为完整 JSON，顶层键与落盘一致，**无帧号键** | 通过 |

### 项 5 · 只读性

- 快照方式：Python 递归遍历技能目录 + `examples/`，记录 `(相对路径, st_size, st_mtime_ns, sha256)`。
- 操作：跑 **21 次** `check_script.py`，覆盖 7 种组合（md / json / `--json` / `--prev` / `--no-style-check` / `--skip-budget`）。
- 结果：`snapshot equal: True`，文件数 `25 → 25`，`diff: []`（无新增、无删除、无字节变化、无 mtime 变化），`__pycache__ dirs: []`。
- **结论：通过**（`check_script.py` 零写操作，退出码 0/1/2 语义均已实测）。

### 项 6 · 文档与实现一致性

| 子项 | 检查 | 关键输出 | 结论 |
|---|---|---|---|
| 6a | `references/md-syntax.md` 内嵌样例 vs `examples/yichang-excerpt.script.md` **字节级** | 抽出 ``` 围栏块（1 个候选），`len=1689 / example_len=1689 / identical=True` | 通过 |
| 6b | `check_script.py` 实际错误码集合 vs `script-contract.md` §11 清单 | 实现 **45** 码，§11 **32** 码。**文档有而实现没有（悬空码）：0 个**。实现有而 §11 没有：**13 个，全部是 md 语法层码**（`E-HEAD-DUP`/`E-HEAD-MISSING`/`E-HEAD-SCHEMA`/`E-HEAD-SOURCE-FMT`/`E-SRC-POS`/`E-SYN-BEAT-INLINE`/`E-SYN-BEAT-UNKNOWN`/`E-SYN-EMPTY-SAY`/`E-SYN-HEADING`/`E-SYN-NO-BEAT`/`E-SYN-PIPE`/`W-HEAD-ALIGN`/`W-HEAD-UNKNOWN`），**且这 13 个全部在 `md-syntax.md` §5 错误码表中逐一列出**；§11 正文第 218 行已明写「语法层错误码见 `references/md-syntax.md` §5（吃 md 时由解析器一并报出）」。**级别（error/warning）逐条比对：0 处不符** | 通过 |
| 6c | 三对「模板 profile vs 项目 profile」逐字节 | `daily-recap` 3077/3077 `identical=True`；`china-industry-map` 2568/2568 `identical=True`；`pear-ta-notes` 3339/3339 `identical=True`（SHA256 前 12 位 `0f0cb458224e` / `b0f5a0e9042a` / `e33e62c0c80b`） | 通过 |
| 6d | `script-contract.md` §7 JSON 样例字段 vs 实跑派生 | 顶层键 15 个**完全相同**，对称差 `[]`；句级键 12 个**完全相同**，对称差 `[]`。样例 2 行（节选）vs 实跑 12 行，符合「节选」声明 | 通过 |
| 6e | 全文抽查零 `【待查】` | 3 处命中，**全部是「禁止留占位符」的禁令表述本身**（`SKILL.md:144`、`profile-schema.md:112`、`redlines.md:84`），无实际占位符残留 | 通过 |
| 6e | 零帧号字段作为 `script.json` 字段 | 1 处命中：`tests/run_selftest.py:94`，是 `find_frame_keys` 的**单元测试断言**（证明守卫有效），不是产物字段 | 通过 |
| 6e | 零色值 | **0 处** | 通过 |
| 6e | 零字体/字号/坐标 | 命中全部是**禁止性表述**或**拦截正则本身**（`check_script.py` 的 `STYLE_PATTERNS`、`SKILL.md:158/231`、`script-contract.md:88/90/243`、`profile-schema.md:112`）；`templates/profiles/china-industry-map` 的 `≥54px、≥2s` 是**复述 CODEBUDDY.md 装帧要求**的 note（该 note 明写「均为装帧层，不进口播」，脚本忽略所有 note） | 通过 |
| 6e | 零「自动评分/多子代理/两轮评审」 | 3 处命中，全部是**否定表述**（`check_script.py:20` 「一律不自动评分」、`script-contract.md:259`、`profile-schema.md:112` 「零自动评分」） | 通过 |
| 6f | `hook-patterns.md` 无可照抄完整句式 | 全文 141 行，3 个范式全部用 `〔槽位〕` 记法，症状表也全用槽位；第 3–9 行明写「**不可当句式库抄**…不给任何可直接照抄的完整句式」；**无一句可直接照抄的完整句** | 通过 |
| 6g（额外） | `profile-schema.md` §8.3 声明：daily-recap `namingBlacklist` 与 `script_rules.json` 逐字一致（42 项） | `script_rules.stockNameBlacklist` 42 项，`profile.namingBlacklist` 42 项，**顺序与集合均一致**（`仅在 rules: []` / `仅在 profile: []`） | 通过 |
| 6h（额外） | `profile-schema.md` §8.4 声明：pear-ta-notes `forbidden` = `compliance_words.forbiddenA` 六类并集 + 现在/当下/目前 | `forbiddenA` 六类并集 49 项，`profile.forbidden` 52 项，`union + ["现在","当下","目前"] == profile.forbidden` → **True** | 通过 |
| 6i（额外） | profile `forbiddenPaddedOpeners` vs `script_rules.paddedOpeners`；`maxSubChars` vs `maxSentenceChars` | 均一致（5 项逐字相同；16 == 16） | 通过 |

### 项 7 · 真实稿件可用性抽检（信息性）

见 §3 专节。**核心发现：三份 profile 的 budget 与真实已发布成片全部不吻合**，详见 major-2。

### 项 8 · 越界与副作用

| 子项 | 证据 | 结论 |
|---|---|---|
| 不 import `pipeline.*` / `projects.*` | grep `^\s*(import\|from)\s+\S` 于 `scripts/`：仅 `argparse`/`json`/`re`/`sys`/`hashlib`/`unicodedata`/`collections.deque`/`dataclasses`/`pathlib`/`typing` + 本地 `koubo_common` | 通过 |
| 不联网 | grep `urllib\|requests\|http\|socket` 于 `scripts/`：**0 处代码命中**（仅 `check_script.py:22` 注释里写「不联网」） | 通过 |
| 不读 `ledger.json`/`script_rules.json`/`schedule.json`/`compliance_words.json` | grep 于 `scripts/`：**0 处代码命中**（仅 `koubo_common.py:14` 与 `check_script.py:22` 的纪律声明注释）。三份 profile 的 `continuity.source` 只是**字符串路径**，脚本从不打开它 | 通过 |
| 零硬编码项目词表 | `koubo_common.py` 内唯一词表是 `DEFAULT_ABSTRACT_WORDS`（10 个抽象词）＋ `DEFAULT_BEATS`（8 个 beat），且 `opener.abstractWords` / `structure.allowedBeats` 可被 profile 覆盖。`forbidden`/`forbiddenAssert`/`forbiddenPaddedOpeners`/`namingBlacklist`/`requiredPhrases` **全部只从 profile 读** | 通过 |
| 不写 `__pycache__` | 两脚本均 `sys.dont_write_bytecode = True`；21 次运行后复检 `[]` | 通过 |
| 不产出帧号 | `find_frame_keys` 写盘前守卫 + 派生输出递归扫描为空 + 人工字段注入帧号时 rc=2 拒绝写盘 | 通过 |

---

## 2 缺陷清单

> **未修改任何代码**，以下仅为报告与修复方向。

### major-1 · `--diff --stdout`（SKILL.md §9 明文「改稿前必跑」）实际不给出 ID 映射

- **严重级别**：major
- **位置**：`scripts/md2script.py:136`（`if not args.no_carry and not args.stdout: prev_lines = _load_prev(out_path)`）；文档 `SKILL.md:171-173`
- **复现命令**：
  ```powershell
  # 1) 造一份 md 并派生
  python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\a.md --profile <tmp>\p.json --out <tmp>\a.json
  # 2) 改稿（改一句 + 删一句）后，按 SKILL.md §9 的「改稿前必跑」写法
  python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\b.md --profile <tmp>\p.json --diff --stdout
  ```
- **实际输出**：
  ```
  koubo-md2script v1  md=<tmp>\b.md  out=<tmp>\b.json  prev=none
  carry: fp-hit=0  id-hit=0  new=0  dropped=0
  stdout: 2 lines（未落盘）
  ```
  stdout 的 JSON 里 `stale` 全为 `false`、id 为 `['s001','s002']`（**全新编号，与磁盘上旧 json 的 id 无关**）。
  同一场景改用 `--out` + `--diff` 则正确输出：
  ```
  carry: fp-hit=1  id-hit=1  new=0  dropped=1
    s001  fp=a8bdc6b4  KEPT      say 未变
    s002  fp=dafeaae5→23f0b41  CHANGED   id 沿用，say 已改；人工字段保留并标 stale
    s003  --          DROPPED   已在 md 中删除；旧人工标注随行丢弃
  stale: 1 行（s002）的人工字段可能与新 say 不符，请人工复核
  ```
- **期望行为**：`--diff` 的语义是「读出 KEPT / CHANGED / NEW / DROPPED 与 id 映射」。`--stdout` 只应影响「是否落盘」，不应让 `--diff` 退化成 `prev=none`。SKILL.md §9 明写：
  > `# 改稿前必跑：只看会发生什么，不落盘`
  > `python .../md2script.py projects/<项目>/episodes/<期>/data/script.md --diff --stdout > /dev/null`
  而 §9 后续「配音/对齐之后改稿（必须走这条流程）」第 2 步又要求「`md2script.py --diff`，读出 `KEPT / CHANGED / NEW / DROPPED` 与 id 映射」——**两条要求在这条命令上互相矛盾**。
- **影响**：改稿流程（尤其「配音/对齐之后改稿」）的关键一步失效。人工按 `prev=none` 的输出同步下游 `align.json` / `emphasis.json` / `props.captions`，会用错 id 映射；且 `--stdout` 里的 id 是全新编号，若被误当作「预览」会掩盖真实 id 沿用情况。**不丢数据**（`--stdout` 不落盘），但会误导人工操作。
- **建议修复方向**（不指定实现）：让 `--diff` 与 `--stdout` 正交——`--stdout` 时仍应 `_load_prev(out_path)` 并跑 `carry_lines`（carry 只改内存对象，不写盘），diff 报告照常打印；或把 SKILL.md §9 的示例命令改为不带 `--stdout` 的 `--diff --out <临时路径>` 写法。**二选一即可，但文档与实现必须一致**；若选改文档，需同步改 §9「配音/对齐之后改稿」第 2 步的措辞。

### major-2 · 三份 profile 的 `budget` 与各自项目已发布的真实成片全部不吻合

- **严重级别**：major
- **位置**：`projects/pear-ta-notes/kit/script_profile.json:4-7`、`projects/daily-recap/kit/script_profile.json:4-7`、`projects/china-industry-map/kit/script_profile.json:4-7`（及 `templates/profiles/` 同名文件——两者逐字节一致，改一处必须同步另一处）
- **复现命令**（真实稿转 koubo md，稿头按规范补齐，临时目录）：
  ```powershell
  python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\ta_real.md --profile projects/pear-ta-notes/kit/script_profile.json --out <tmp>\ta_real.json
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\ta_real.json --profile projects/pear-ta-notes/kit/script_profile.json --json
  ```
- **实际输出**：

  | 项目 | 真实成片（已发布） | profile budget | check 结果 |
  |---|---|---|---|
  | pear-ta-notes | 18 句 / **174 字** / SRT 结束 **57.36s** → 真实 cps **3.03** | `hard=[180,220]` `cps=3.4` `est=[57,60]` | `E-BUDGET-CHARS`（174 ∉ [180,220]，差 6 字）＋ `E-BUDGET-DURATION`（174/3.4=51.2 ∉ [57,60]） |
  | daily-recap | 43 cue / **299 字** / SRT 结束 **82.63s** → 真实 cps **3.62** | `hard=[300,400]` `cps=4.3` `est=[70,95]` | `E-BUDGET-CHARS`（299 ∉ [300,400]，差 1 字）＋ `E-BUDGET-DURATION`（299/4.3=69.5 ∉ [70,95]） |
  | china-industry-map | 163 cue / **1653 字** / SRT 结束 **455.38s** → 真实 cps **3.63** | `hard=[1800,2200]` `cps=3.6` `est=[420,480]` | `E-BUDGET-CHARS`（1653 ∉ [1800,2200]，差 147 字）；`E-BUDGET-DURATION` 恰好 OK（1653/3.6=459.2 落在 [420,480]） |

- **期望行为**：profile 的 `budget` 应能容纳本项目**已发布、已通过人工验收**的真实稿。三个项目的真实 cps 分别为 3.03 / 3.62 / 3.63，而 profile 声明 3.4 / 4.3 / 3.6 —— **pear-ta-notes 偏高 12%、daily-recap 偏高 19%、china-industry-map 基本准确（-1%）**。`cps` 偏高会同时把 `E-BUDGET-DURATION` 推向下限外。
- **影响**：技能在三个项目的**首次真实使用**就会对真实稿报 2 个 error（pear-ta-notes / daily-recap）或 1 个 error（china-industry-map）。这会让人倾向于「加 `--skip-budget` 绕过」——而该开关在文档里明写「**正式稿禁用**」，一旦养成习惯，预算判据就永久失效（与脚本作者特意加 `--allow-default-profile` 逃生阀时警惕的「词表判据静默失效」是同一类风险）。
- **建议修复方向**（不指定具体数值，需项目方定）：
  1. 用各项目**已发布成片的 SRT** 反算真实 `cps`（`总字数 / SRT 结束时间`）与真实字数区间，回填 `budget`；`estDurationSec` 与 `hardMin/hardMax` 需与真实成片区间留出合理余量，而不是取整到「看起来好看」的值。
  2. 特别注意 `hardMin` 与 `targetChars` 的关系：三个项目都出现「真实字数 < hardMin」，说明 `hardMin` 定得比真实产出还高。
  3. 改完必须**同时改** `templates/profiles/<项目>.script_profile.json` 与 `projects/<项目>/kit/script_profile.json`（当前两者逐字节一致，项 6c 已验证——这是好约束，别打破）。
  4. 建议在 `profile-schema.md` §8「已知差异与待裁决」里补一条：budget 口径的校准依据（哪一期成片、什么时间窗），避免下次又漂移。

### minor-1 · profile 缺 `budget`（或 `budget.targetChars`）时**不报** `E-PROFILE-INVALID`，静默用内置默认

- **严重级别**：minor
- **位置**：`scripts/koubo_common.py:360`（`_merge_profile(default_profile(), raw)` 先合并再校验）＋ `:401-407`（校验用合并后的 `profile`）
- **复现命令**：
  ```powershell
  # 造一份删掉 budget.targetChars 的 profile，稿头引用它
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\d1.md --profile <tmp>\d1.json --json --skip-budget
  # 造一份整个删掉 budget 的 profile
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\d2.md --profile <tmp>\d2.json --json --skip-budget
  ```
- **实际输出**：两者均 `rc=0`，`errors=[]`（**无 `E-PROFILE-INVALID`**）。原因：`_merge_profile` 已把内置默认 `budget`（`targetChars=350, hardMin=300, hardMax=400, charsPerSec=4.3, estDurationSec=[70,95]`）合进 profile，随后 `isinstance(budget.get("targetChars"), int)` 恒为真，校验形同虚设。
- **期望行为**：`script-contract.md` §11 与 `profile-schema.md` §1 都把 `budget` 列为 **✅ 必填**，`E-PROFILE-INVALID` 的判据里明写「`budget` 缺 `targetChars`」。缺字段应报错，而不是静默套用另一个项目的默认预算（内置默认是 350 字 / 4.3 字秒，与三个项目都不同）。
- **建议修复方向**：对 `raw`（未合并）做必填字段存在性校验，或在合并前先检查 `raw.get("budget")` / `raw["budget"].get("targetChars")`。注意不要影响 `budgetOverride`（稿头只覆盖 `targetChars`，`hardMin/hardMax` 按 ±10% 外扩）的既有行为。

### minor-2 · `requiredPhrases` 不是 object 时，`check_script.py` 崩溃（rc=2）而非报 `E-PROFILE-INVALID`；`md2script.py` 抛未捕获 traceback

- **严重级别**：minor
- **位置**：`scripts/koubo_common.py:411-412`（`rp = (profile.get("requiredPhrases") or {})` 后直接 `rp.get(...)`）
- **复现命令**：
  ```powershell
  # profile 里写 "requiredPhrases": ["历史案例"]（array 而非 object）
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\d3.md --profile <tmp>\d3.json --json --skip-budget
  python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\d3.md --profile <tmp>\d3.json --out <tmp>\d3.out.json
  ```
- **实际输出**：
  - check：`rc=2`，stdout 空，stderr `[check_script] 读输入失败：'list' object has no attribute 'get'`
  - md2script：`rc=1`，**抛 Python traceback**（`koubo_common.py` → `md2script.py:123 parse_md`），未写盘
- **期望行为**：`script-contract.md` §11 的 `E-PROFILE-INVALID` 判据明写「`requiredPhrases` 非法（逐项明细，随 `E-PROFILE-LOAD` 一并报出）」。应报 `E-PROFILE-LOAD` + `E-PROFILE-INVALID`，而不是崩溃 / traceback。
- **附带观察**：`requiredPhrases.inScript` 是**字符串**而非数组时，行为正确（`E-PROFILE-LOAD` + `E-PROFILE-INVALID` + 4 条 `E-PHRASE-MISSING`）——但那 4 条 `E-PHRASE-MISSING` 是因为字符串被 `list()` 拆成单字，属噪声（`inScript` 已被判非法，本不该再按 4 个短语查）。属同源小问题。
- **建议修复方向**：合并前先 `isinstance(raw.get("requiredPhrases"), dict)` 校验；`inScript`/`inVideo` 非法时不要用 `list()` 兜底成单字列表，直接置空数组并只报 `E-PROFILE-INVALID`。

### minor-3 · `E-SYN-EMPTY-SAY` 实际不可达（契约 `md-syntax.md` §5 列出但永不触发）

- **严重级别**：minor
- **位置**：`scripts/koubo_common.py:677-697`（`E-SYN-PIPE` 的空块判定 `continue` 先于 `say == ""` 判定）
- **复现命令**（4 种尝试，全部在临时目录）：
  ```powershell
  # 句行分别是：[S1]  /  [S1][S2]  /  |  /  " [S1] "（前后带空格）
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\d6.md --profile <tmp>\p.json --json --skip-budget
  ```
- **实际输出**：4 种全部报 `E-SYN-PIPE`，**没有一次报 `E-SYN-EMPTY-SAY`**。原因：剥离行尾 `[Sn]` 后 `body` 为空 → `PIPE_SPLIT_RE.split("")` 得到 `[""]` → 空块判定先命中 `E-SYN-PIPE` 并 `continue`，永远走不到 `say == ""`。
- **期望行为**：要么让 `E-SYN-EMPTY-SAY` 可达（例如「剥离后 body 为空」与「`|` 产生空块」分成两条路径），要么从 `md-syntax.md` §5 错误码表与 §4 解析顺序第 7 步里删掉这个码。**当前是「文档列了、实现永不出」的悬空码**——与项 6b 查出的「§11 零悬空码」相比，这里是 md-syntax 侧的同类问题。
- **建议修复方向**：把「剥离 `[Sn]` 后 body 为空」提前到 `E-SYN-PIPE` 判定之前单独报 `E-SYN-EMPTY-SAY`；或直接删码 + 删文档行。二选一。

### minor-4 · 同一词同时在 `forbidden` 与 `forbiddenAssert` 时**重复上报两条 error**

- **严重级别**：minor
- **位置**：`scripts/check_script.py:217-234`（两个循环各自独立报）
- **复现命令**：
  ```powershell
  # 句中含「稳了」（daily-recap profile 的 forbidden[18] 与 forbiddenAssert 都含它）
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\recap-dup.json --profile projects/daily-recap/kit/script_profile.json --json --skip-budget
  ```
- **实际输出**：
  ```
  ERROR E-FORBIDDEN s002  命中「稳了」（forbidden[18]，字段 say）
  ERROR E-ASSERT    s002  命中「稳了」（profile.forbiddenAssert 兜底提示）
  ```
- **期望行为**：`script-contract.md` 附录 B 第 10 条明写 `E-ASSERT` 是「**`forbidden` 未覆盖断言词时的兜底提示**」。既然 `forbidden` 已覆盖该词，`E-ASSERT` 不应再报。三份 profile 的 `forbiddenAssert` 与 `forbidden` 有 7 个重叠词（`必涨/一定/肯定/见底了/到顶了/反转了/稳了`），daily-recap 另有 `必然`/`绝对` 也在 `forbidden` 中。
- **影响**：一条措辞问题被计成 2 个 error，error 计数虚高，人工排查时看到重复条目。
- **建议修复方向**：`E-ASSERT` 只在命中词**不在** `forbidden` 中时触发；或在文档里把 `E-ASSERT` 的定位从「兜底提示」改成「独立判据，可与 `E-FORBIDDEN` 并存」（与 `profile-schema.md:28` 的「两者可同时存在」表述对齐——**注意 `script-contract.md:228/347` 与 `profile-schema.md:28` 目前对同一字段的定位表述不一致，择一为准**）。

### minor-5 · `forbiddenAssert` 的 `一定`/`绝对`/`必然` 会误伤否定式与技术术语（规则对真实稿偏严）

- **严重级别**：minor（规则设计问题，非脚本 bug）
- **位置**：三份 profile 的 `forbiddenAssert`（`["必涨","一定","肯定","见底了","到顶了","反转了","稳了","必然","绝对"]`）
- **复现命令**：
  ```powershell
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\ta-fp.json --profile projects/pear-ta-notes/kit/script_profile.json --json --skip-budget
  ```
- **实际输出**（子串匹配，无词边界/无否定式豁免）：
  | 句子 | 误报 | 原因 |
  |---|---|---|
  | 「这个形态**不一定**成立。」 | `E-ASSERT` 命中「一定」 | 否定式被当成断言 |
  | 「取**绝对值**再比较。」 | `E-ASSERT` 命中「绝对」 | 技术术语（pear-ta-notes 是 K 线技术分析项目，「绝对值」是正常用语） |
  | 「**必然**性不在形态里。」 | `E-ASSERT` 命中「必然」 | 否定式 / 术语 |
  | 「**目前**的位置在高位。」 | `E-FORBIDDEN` 命中「目前」 | pear-ta-notes `forbidden` 含时间副词「现在/当下/目前」 |
  | 「**现在**讲到这里。」 | `E-FORBIDDEN` 命中「现在」 | 同上 |
- **期望行为**：断言词判据应能区分「一定会涨」与「不一定成立」、「绝对会」与「绝对值」。当前实现是纯 `word in text` 子串匹配。
- **影响**：pear-ta-notes 已有 3 条 `notes` 要求「区间一律写已走完的历史区间」，写稿时用「目前/现在」描述**已走完的历史区间**是被明确允许的，但 profile 的 `forbidden` 仍会命中（`profile-schema.md` §8.4 已承认这是「`compliance_words.json` 的 `notes` 第 3 条要求禁止，但不在 `forbiddenA` 内」的追加项）。真实写稿时容易反复误报。
- **建议修复方向**（属 profile/规则设计，不改脚本）：
  1. 把 `forbiddenAssert` 的纯子串词改成**带上下文的短语**（如 `一定会` / `肯定会` / `必然会` / `绝对会`），避免误伤「不一定」「绝对值」「必然性」。
  2. pear-ta-notes 的「现在/当下/目前」建议改为**限定搭配**（如 `现在买` / `目前走势`），或明确只在**描述未来/当下行情**时禁用，历史区间描述豁免。
  3. 若坚持纯子串匹配，需在 `profile-schema.md` 里写清「命中即报，误报由人判断后改定性表述」，避免写稿人反复踩同一个坑。

---

## 3 真实稿件抽检的发现与建议（信息性）

### 3.1 pear-ta-notes · `episodes/long-upper-shadow/data/script.md`（18 句真实稿）

- 转写方式：逐句照搬，稿头按规范补齐（`project`/`episode`/`profile`/`thesis`/`hookLine`/`source S1`），`|` 分块与 `[Sn]` 按规范补；beat 沿用项目 `segments`（`open/schematic/replay/keypoints/teaser`）。
- **派生成功**：18 行，`beats=open>schematic>replay>keypoints>teaser`，与 `structure.segments` **逐字相符**（无 `E-BEAT-SEGMENTS`）。
- **check 结果**：`errors=2, warnings=2`
  - `E-BUDGET-CHARS`（174 ∉ [180,220]）→ **规则缺陷（profile 预算未用真实成片校准）**，见 major-2
  - `E-BUDGET-DURATION`（174/3.4=51.2 ∉ [57,60]）→ **同上**；真实成片 57.36s，profile `cps=3.4` 比真实 3.03 高 12%
  - `W-FIRST-NO-PUNCT` ×2（`s015`「记住一句：上影线越长，」、`s017`「下期讲吞没形态，」）→ **合理**。真实稿确实用逗号结尾把一句拆两行（跨行续句），规范要求句末标点，人工补句号或用 `|` 合行即可；warning 级别不阻断
  - **未报** `E-FORBIDDEN`（真实稿避开了全部 52 个禁用词，含「现在/当下/目前」）→ 说明真实稿作者已在遵守 profile 词表，规则与实践**基本吻合**
  - **未报** `E-PHRASE-MISSING`（「历史案例」在 `s009`「看个历史案例。」命中）→ `requiredPhrases.inScript` 与真实稿一致
  - **未报** `E-SRC-MISSING`（我按规范给 4 个数字句挂了 `[S1]`；若不挂会报 4 条）→ 数字句挂来源这条规则对真实稿**合理**
  - **未报** `E-SUB-LONG`（真实字幕 18 cue 最大 14 字，全部 ≤16）→ `maxSubChars=16` 对 pear-ta-notes **准确**
- **判断**：除预算外，规则集对这份真实稿**基本合理，无过严误报**。

### 3.2 daily-recap · `voice_prompt_20261222.md` 的口播正文（9 句）

- 转写方式：只取引号内口播正文，气口/情绪标签按规范剥离（规范明写「稿里不写气口标签、情绪标签、停顿秒数」），稿头补齐。
- **派生成功**：9 行，`beats=hook>receipt>context>peak>question>cta`
- **check 结果**：`errors=3, warnings=2`
  - `E-FORBIDDEN` `s005` 命中「割肉」（`forbidden[3]`），`say=我今天割肉了，你涨吧` → **规则缺陷**。这句是**引用股吧评论**（`voice_prompt` 的 `quote_source: "东方财富股吧 · 我今天割肉了，你涨吧"`）。`forbidden` 无「引用豁免」机制，把「引用他人原话」与「自己说」同等对待。**建议**：给引用句一个豁免口（如 `claim.caveat` 标「引用」后放行，或在 profile 里把该词降为 `limitedB` 之类的人工提示级），否则真实稿里合法的引用会被反复误判。
  - `E-BUDGET-CHARS`（77 ∉ [300,400]）＋ `E-BUDGET-DURATION`（77/4.3=17.9 ∉ [70,95]）→ **不适用**。这份 `voice_prompt` 是**提示词正文**（9 句短句，供 TTS 用），不是完整成片稿；真实成片是 `huashu_1min/subs.srt` 的 43 cue / 299 字 / 82.63s。**不能据此判 profile 预算错**，但也说明「口播正文」在不同产物里粒度差异极大，profile 的 `hardMin=300` 只适用于完整成片稿。
  - `W-OPEN-THESIS-POSITION` `s001`「thesis 出现在首段」→ **合理但值得注意**。`voice_prompt` 的 `thesis: "指数装睡，个股装死"` 就是首句，而 daily-recap profile 要求 `life-anchored` + `thesisAt=paragraph-2`（论点后置）。这是**真实稿与 profile 口径的真实冲突**（warning 级，不阻断）。若项目实际写法就是「首句即论点」，应考虑把 daily-recap 的 `opener.mode` 改成 `wangzha` + `thesisAt: none`，或接受这条 warning 作为常态。
  - `W-BEAT-PREV-MISSING` → 设计行为。
- **判断**：`E-FORBIDDEN` 引用误判是**规则缺陷**；`W-OPEN-THESIS-POSITION` 是**真实稿与 profile 的口径冲突**，需项目方裁决。

### 3.3 daily-recap · 真实成片配音稿 `huashu_1min/subs.srt`（43 cue，最贴近真实）

- 转写方式：一行一 cue 照搬，beat 人工按语义归属，数字句挂 `[S1]`。
- **派生成功**：43 行，299 字，`beats=hook>context>peak>timeline>question>cta`
- **check 结果**：`errors=3, warnings=24`
  - `E-SUB-LONG` `s028`（`sub[0]` 21 字 > 16）→ **合理**。该 cue 原文「昨天我还说那个坎摸到了没过去——今天不是没过去，」确实 21 字，真实字幕里也是一条长 cue。规则要求补 `|` 拆块，**符合「脚本不自动断句、由人决定断点」的设计**。但注意：这是**已发布成片**里真实存在的 21 字 cue，说明 `maxSubChars=16` 对 daily-recap 的实际字幕实践**偏严**（真实 max=21、p90=11、median=6，只有 1/43 超标）。**建议**：要么把 daily-recap 的 `maxSubChars` 提到 21–24，要么在 profile note 里写清「超长由人补 `|` 拆块」。
  - `E-BUDGET-CHARS`（299 ∉ [300,400]，**只差 1 字**）＋ `E-BUDGET-DURATION`（299/4.3=69.5 ∉ [70,95]，**只差 0.5s**）→ **规则缺陷（profile 预算未校准）**。真实 cps = 3.62，profile 声明 4.3（偏高 19%）。若 `cps` 校准为 3.62，则 299/3.62 = 82.6s 落在 `[70,95]` 内，**时长判据立刻正确**。见 major-2。
  - `W-FIRST-NO-PUNCT` ×23 → **过严（但级别可接受）**。真实字幕按**气口**切 cue，大量 cue 以逗号/破折号结尾（跨 cue 续句）。warning 不阻断，但 23 条噪声会淹没其它 warning。**建议**：daily-recap 的 `subtitle.requireEndPunct` 设为 `false`（与 china-industry-map 一致），或在 profile note 里说明「气口切分导致句末无标点属正常」。
  - **未报** `E-FORBIDDEN` / `E-NAMING`（真实稿未点名个股、未用 6 位代码、未命中禁用词）→ 词表与真实实践**吻合**
  - **未报** `E-SRC-MISSING`（我给 12 个数字句挂了 `[S1]`；不挂会报 12 条）→ 数字句挂来源这条规则对真实稿**合理**
- **判断**：`E-BUDGET-*` 是**规则缺陷**（major-2）；`E-SUB-LONG` **合理但偏严**；23 条 `W-FIRST-NO-PUNCT` **噪声偏大**，建议调 profile。

### 3.4 china-industry-map · 真实成片字幕 `episodes/yichang/assets/subtitles.srt`（163 cue）

- 未做完整 md 转写（该期无 `script.md`，只有 SRT 与 `kit/逐句分镜提示词.md`），仅做**预算与字幕块长度校准核对**：
  - 真实：163 cue / 1653 字 / 455.38s → 真实 cps **3.63**，profile `cps=3.6`（**偏差 -1%，非常准**）
  - `E-BUDGET-CHARS`：1653 < `hardMin=1800`（差 147 字）→ **规则缺陷**（hardMin 定得比真实产出高）
  - `E-BUDGET-DURATION`：1653/3.6=459.2 落在 [420,480] → **OK**
  - `E-SUB-LONG`：16/163 cue 超过 `maxSubChars=16`（最大 27 字，p90=16，median=10）→ **偏严**。已发布成片里有 16 条超 16 字的 cue。**建议**：把 `maxSubChars` 提到 27 左右，或在 note 里说明「超长由人补 `|`」。
- **判断**：`cps` 校准良好；`hardMin` 与 `maxSubChars` 与真实成片不吻合。

### 3.5 真实稿抽检总结

| 规则 | 对真实稿的判断 |
|---|---|
| 数字句必须挂来源（`E-SRC-MISSING`） | **合理**。三份真实稿的数字句都能明确挂到当期数据快照 |
| 词表（`E-FORBIDDEN`/`E-NAMING`） | **基本合理**。pear-ta-notes 与 daily-recap 真实稿均未误报；但**引用他人原话**会被误判（3.2），**否定式/术语**会误报（minor-5） |
| 必现短语（`E-PHRASE-MISSING`） | **合理**。「历史案例」在真实稿里确实出现 |
| beat 结构（`E-BEAT-SEGMENTS`） | **合理**。pear-ta-notes 真实稿与 `segments` 逐字相符 |
| 字幕块 ≤16 字（`E-SUB-LONG`） | **偏严**。pear-ta-notes 准确（max 14）；daily-recap（max 21）与 china-industry-map（max 27）已发布成片均超标 |
| 句末标点（`W-FIRST-NO-PUNCT`） | **噪声大**。daily-recap 真实稿 23/43 命中（气口切 cue 导致） |
| 预算（`E-BUDGET-CHARS`/`E-BUDGET-DURATION`） | **规则缺陷**。三份 profile 都会把各自已发布的真实稿判为不合格（major-2） |
| `opener.mode` 与真实写法（`W-OPEN-THESIS-POSITION`） | **口径冲突**。daily-recap 真实稿首句即论点，与 `thesisAt=paragraph-2` 冲突（warning 级，需项目方裁决） |

---

## 4 未覆盖 / 局限

如实声明本轮**未验证**的范围：

1. **未验证配音链路**：`assets/voice.wav` / `voice.srt` 的生成、`tts` 字段是否被 TTS 正确消费、`tts` 读法修正的实际效果。技能声明「不配音」，本轮也未触碰任何音频产物。
2. **未验证对齐链路**：`data/align.json` 的生成与消费、`alignStatus` 从 `draft` 变为已对齐的**下游流程**（技能只强制写 `draft`，谁改、什么时候改、改完是否校验，均在本技能边界外）。
3. **未验证字幕轨 / 渲染链路**：`subs.json` / `props.json` / `emphasis.json` / Remotion 模板对 `script.json` 的实际消费；`cueText` 送 SRT 后是否与真实字幕一致。
4. **未在真机校准 SAFE 区**：未验证 `requiredPhrases.inVideo`（AIGC 标识、3 条免责）的字号 / 停留时长 / 位置是否满足 `CODEBUDDY.md` 装帧要求——技能明写「本技能不校验 `inVideo`」，本轮也未做真机渲染验证。
5. **未验证历史期产物迁移**：技能明写「不迁移、不修复历史期产物」。`daily-recap` 有 `20261217`/`20261218`/`20261222` 三期历史稿、`china-industry-map` 有 `yichang` 已发布期，本轮**未**尝试把它们迁移到 `koubo.script/1`，也未评估迁移可行性。
6. **未验证 `--prev` 跨期真实比对**：`E-BEAT-SIMILAR` 只用**自造的 prev json** 验证过逻辑正确性，**未**用真实上一期 `script.json` 跑过——因为三个项目目前都**没有** `script.json`（`projects/**` 下只有 `pear-ta-notes` 的 `script.md` / `script.draft.md`，且是旧格式）。真实跨期结构比对的实际误报率未知。
7. **未验证 `continuity` 台账联动**：profile 的 `continuity.source` 指向 `ledger.json` / `schedule.json`，但技能只读不写、且脚本从不打开这些文件（项 8 已 grep 佐证）。「回执是否兑现」「isFinale 时不出现『下期讲』」这类**人工判断**本轮未验证，也无法由脚本验证。
8. **未验证多代理 / 多人协作场景**：技能明写「不把写稿拆给多个代理分工，也不做多遍评审流程」。本轮为单人顺序验证，未测并发写同一 `script.json`、也未测两人同时改 md 的冲突行为。
9. **未验证 Windows 以外平台**：`setup_stdio()` 的 `reconfigure(encoding="utf-8")` 是 Windows 控制台专用；本轮在 Windows 上验证通过，**未**在 Linux/macOS 上验证（该分支有 `try/except` 兜底，风险低但未实测）。
10. **未验证超大稿性能**：`china-industry-map` 是 2000 字长稿、profile note 提到「每段 ≤30 句、`--partial` 分段写」。本轮只测了 43 行与 163 cue 规模的真实稿，**未**测 `--partial` 分段写多段拼接、也未测 1000+ 行的性能与 id 稳定性。
11. **未验证 profile 被项目方手改后的行为**：本轮的三份 profile 逐字节一致且与模板一致。**未**验证项目方自行增删词表 / 改 `allowedBeats` 后脚本的健壮性（除 minor-1/minor-2 已覆盖的两种非法情形）。
12. **本轮所有负向用例均为自造**，放在系统临时目录，跑完已清理（`Test-Path %TEMP%\koubo_qa` → `False`）。未在 `projects/**` 下留任何测试产物。

---

## 5 附：验证过程中的环境记录

- Python 3.14.3（`C:\Users\HUAWEI\.workbuddy\binaries\python\versions\3.14.3`）
- 全部命令在 `D:\今日头条` 下执行；派生输出统一 `--out` 到 `%TEMP%\koubo_qa\`，未落入 `examples/` 或 `projects/`
- 验证结束后复核：技能目录 29 个条目（含 4 目录）无变化、`examples/` 仍只有 3 个 md、`projects/**` 在开发窗口后仍只有 3 份 `script_profile.json`、无 `__pycache__`
- 已知环境坑（与被测对象无关）：QA 自己的临时脚本曾命名 `inspect.py`，遮蔽了标准库 `inspect`，导致 `dataclasses` 导入失败；已改名为 `qa_inspect.py`。技能脚本本身未受影响。

---
---

# 第二轮 · 定向复验（2026-12-23 追加）

- **复验人**：software-qa-engineer（同样独立动手，不采信实现者自测）
- **触发**：team-lead 派单「定向复验 2 major + 5 minor」
- **修复窗口**：2026-12-23 19:49–19:55（`md2script.py` 19:49:53 / `koubo_common.py` 19:50:46 / `check_script.py` 19:51:27 / `templates/profiles/*` 19:50:45–19:50:51 / `md-syntax.md` 19:52:55 / `profile-schema.md` 19:53:58 / `script-contract.md` 19:54:07 / `run_selftest.py` 19:53:02）
- **边界**：本轮**只追加本章节**，未修改技能目录、`projects/**`、其他文档；未执行 git；临时产物在 `%TEMP%\koubo_qa2\` 并已清理。

## R0 最终结论

### **最终结论：条件通过**

| 级别 | 上一轮 | 本轮最终 | 说明 |
|---|---|---|---|
| blocker | 0 | **0** | — |
| major | 2 | **0（2 条全部关闭）** | major-1、major-2 均已实测关闭，见 R1 / R2 |
| minor | 5 | **3 条仍开启** | 上一轮 5 条中：a / b / c / d **已关闭**；e **部分关闭**（残留后置否定缺口）。本轮另新发现 2 条 minor（NEW-minor-2 / NEW-minor-3），加 e 的残留共 3 条 |

**条件**：3 条残留 minor 均为「已知且已披露局限」或「超出本次修复范围的小噪声」，**不阻断技能投入使用**；建议在下一次迭代一并处理，其中 **NEW-minor-1（E-ASSERT 后置否定）会命中宜昌已发布真实稿**，优先级最高。

### 智能路由再判定

**判定：仍为「中等改动 → 独立 QA」，不需要架构师复核。**

理由（与上一轮一致，且本轮未改变风险面）：
- 本轮修复**未扩大**技能边界：仍是「一个 md → 一个 json + 只读校验」；代码仍只依赖 Python 标准库（`__future__/argparse/collections/dataclasses/hashlib/json/pathlib/re/sys/typing/unicodedata` + 本地 `koubo_common`），**零** `pipeline.*`/`projects.*` import、**零**联网、**零**台账读取、**零**项目词表硬编码（唯一内置词表仍是 10 项 `DEFAULT_ABSTRACT_WORDS`，可被 profile 覆盖）。
- 修复性质是**收窄**而非扩张：新增的 profile 必填项校验只会**增加**拒绝面（不再静默兜底）；`E-SYN-EMPTY-SAY` 是**删码**；`E-ASSERT` 去重与豁免只**减少**误报；`--diff --stdout` 只**补回**原本应有的读 prev 行为。无新增写操作、无新增外部依赖、无数据迁移。
- 仍未构成重量级：无跨系统副作用、无历史期兼容负担（技能明写「不迁移、不修复历史期产物」）、可回滚性极高。
- **建议**：3 条残留 minor 修完后，只需对 **NEW-minor-1** 做一次单点复验（1 条命令），**不需要再全量重跑**；不必升级为架构师复核。

---

## R1 major-1 复验：`--diff --stdout` 必须给出真实 ID 映射

### 复验方法

**关键修正**：上一轮我报的缺陷是「`--diff --stdout` 不给映射」。本轮第一次复验时我犯了一个测试设计错误——初始派生用了 `--out a.json`，而 `--stdout` 那次**没带 `--out`**，于是脚本按默认路径去找 `b.json`（不存在）→ `prev=none`。这**不是**产品缺陷，而是「`--stdout` 从 `--out` 目标路径读 prev」这一设计的必然结果。因此我按 **SKILL.md §9 文档命令的真实场景**重做：`script.md` 与 `script.json` 同目录同名，走默认 out 路径。

### 命令

```powershell
# 1) 造 script.md（4 句），用默认 out 派生 → script.json
python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\script.md --profile <tmp>\p.json
# 2) 手工补人工字段（s001 screen/visual/tts、s002 screen、s003 visual）写回 script.json
# 3) 改稿：改一句（第二句）+ 删一句（第三句）+ 末尾新增一句
# 4) 逐字复现 SKILL.md §9 文档命令（不带 --out）
python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\script.md --profile <tmp>\p.json --diff --stdout
# 5) 对照：--out 版
python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\script.md --profile <tmp>\p.json --out <tmp>\script2.json --diff
```

### 关键输出（步骤 4，`--diff --stdout`）

```
koubo-md2script v1  md=<tmp>\script.md  out=<tmp>\script.json  prev=found(4 lines)
carry: fp-hit=2  id-hit=1  new=1  dropped=1

  s001  fp=a8bdc6b4  KEPT      say 未变
  s002  fp=dafeaae5→23f0b41  CHANGED   id 沿用，say 已改；人工字段保留并标 stale
  s004  fp=979f8427  KEPT      say 未变
  s005  fp=0c92b9c5  NEW       新分配 id
  s003  --          DROPPED   已在 md 中删除；旧人工标注随行丢弃
        └─ 若已配音/已对齐：需人工同步 align.json / emphasis.json / props.captions

stale: 1 行（s002）的人工字段可能与新 say 不符，请人工复核
stdout: 4 lines（未落盘）
```

### 逐项核对

| 检查点 | 实际 | 结论 |
|---|---|---|
| `prev` 不是 `none` | `prev=found(4 lines)` | 通过 |
| carry 计数非零 | `fp-hit=2 id-hit=1 new=1 dropped=1` | 通过 |
| 四类标记齐全 | `KEPT` / `CHANGED` / `NEW` / `DROPPED` 全部出现 | 通过 |
| stale 提示正确 | `stale: 1 行（s002）` | 通过 |
| stdout 的 id 是**沿用后**的 id | `['s001','s002','s004','s005']`（**非** `s001..s004` 重排） | 通过 |
| stdout 的 stale 正确 | `[('s001',False),('s002',True),('s004',False),('s005',False)]` | 通过 |
| stdout 的人工字段被搬过来 | `s001 screen='亏三万' visual={'noun':'账户','intent':'亏损','type':'new'} tts='三万读作三万元'`；`s002 screen='第二句标注'` | 通过 |
| 新句取 max+1 | `s005`（不是复用被删的 `s003`） | 通过 |
| **磁盘 json 字节未变** | `open(script.json,'rb').read() == 快照` → `True` | 通过 |

### 与 `--out` 版一致性（步骤 5）

| 对比项 | `--stdout` 版 | `--out` 版 | 一致 |
|---|---|---|---|
| 映射集合 | `['CHANGED:s002','KEPT:s001','KEPT:s004','NEW:s005']` | 同左 | **True** |
| ids | `['s001','s002','s004','s005']` | 同左 | **True** |
| stale | `[('s001',F),('s002',T),('s004',F),('s005',F)]` | 同左 | **True** |
| 人工字段 | 逐行相同 | 同左 | **True** |

### 补充验证（防回归）

| 场景 | 实际输出 | 结论 |
|---|---|---|
| `--stdout` 无 `--out` 且磁盘无同名 json | `prev=none`，`ids=['s001','s002']`，未落盘 | 通过（预期行为） |
| `--stdout` + `--out` 指向**损坏**的旧 json | `rc=2`，`[md2script] 旧 script.json 无法解析，拒绝覆盖`，**坏文件未被覆盖**，stdout 为空 | 通过 |
| `--stdout` + `--out` 指向**缺 `lines`** 的旧 json | `rc=2`，`旧 script.json 缺 lines 数组，拒绝覆盖` | 通过 |
| `--no-carry --stdout` | `prev=none`，ids 从 `s001` 重排，人工字段全清空，磁盘未变 | 通过 |

### 结论：**major-1 已关闭**

关闭依据：`md2script.py:147-154` 已把「读旧 json」与「写盘」解耦（`if not args.no_carry:` 不再带 `and not args.stdout`），`--stdout` 只抑制写盘。SKILL.md §9 的文档命令在真实工作流（`script.md` → `script.json` 默认路径）下**现在给出真实 carry 计数与四类标记，stdout 的 id 是沿用后的 id，且不写盘**；与 `--out` 版映射完全一致。docstring `md2script.py:28-32` 也已写明该解耦与理由。

### 附：两条使用注意（非缺陷）

1. **`--diff --stdout` 只在 `--out`（或默认路径）指向真实旧 json 时才读到 prev。** 我第一次复验就踩了这个坑（派生到 `a.json`、却用 `--stdout` 不带 `--out` 去读 `b.json`）。SKILL.md §9 的示例命令依赖默认路径，在标准工作流里成立；但若项目把 json 放在别处并习惯用 `--out`，则 `--diff --stdout` 不带 `--out` 会**静默**给出 `prev=none`。建议在 SKILL.md §9 补一句提示（如「`--diff --stdout` 从 `--out` 目标路径读 prev，缺省即 `script.json`」）。
2. **`--stdout` 遇损坏旧 json 的退出码由 `rc=1` 变为 `rc=2`。** 上一轮我实测为 `rc=1`（当时是 `raise SystemExit(str)`），本轮为 `rc=2`（改成 `return 2`）。docstring 写「`2` 用法或 IO 错误」，`rc=2` 更贴合契约，但属**未声明的行为变更**——见 NEW-minor-3。

---

## R2 major-2 复验：三份 profile 预算重标

### 重标值确认（与声称一致）

| 项目 | `targetChars` | `hardMin`/`hardMax` | `charsPerSec` | `estDurationSec` | `maxSubChars` | `requireEndPunct` |
|---|---|---|---|---|---|---|
| pear-ta-notes | 175 | 160 / 220 | 3.0 | [55, 62] | 16 | true |
| daily-recap | 300 | 260 / 360 | 3.6 | [72, 92] | 16 | **false**（新增） |
| china-industry-map | 1650 | 1450 / 2200 | 3.6 | [400, 520] | 16 | false |

### 三份真实稿复验（**不带 `--skip-budget`**）

| 真实稿 | 规模 | `E-BUDGET-CHARS` / `E-BUDGET-DURATION` | `E-PROFILE-LOAD` / `E-PROFILE-INVALID` | 结论 |
|---|---|---|---|---|
| pear-ta-notes `data/script.md` | 18 句 / 174 字 / 57.36s | **0** | **0** | **通过**（`rc=0`，`errors=0`，仅 2 条 `W-FIRST-NO-PUNCT`） |
| china-industry-map `align.json` 对应稿 | 163 段 / 1653 字 / 455.38s | **0** | **0** | **通过**（预算两项均 0；另有 16×`E-SUB-LONG` + 1×`E-ASSERT`，见下） |
| daily-recap `voice_prompt_20261222.md` 正文 | 9 句 / 77 字 | **2（未达 0）** | **0** | **不适用，见下** |
| daily-recap 真实成片稿 `huashu_1min/subs.srt` | 43 cue / 299 字 / 82.63s | **0** | **0** | **通过** |

### 关于 daily-recap `voice_prompt` 正文未达 0 的说明（**不是缺陷**）

派单要求「复盘 `output/voice_prompt_20261222.md` 正文」的 `E-BUDGET-*` 必须为 0。实测为 **2**：

```
ERROR E-BUDGET-CHARS     总字数 77 ∉ [260, 360]（budget 来自 profile）
ERROR E-BUDGET-DURATION  77 / 3.6 = 21.4 ∉ estDurationSec [72, 92]
```

但这**不是修复失败**：该文件是**TTS 提示词正文**（9 句短句），不是完整成片稿；profile 预算是按**真实成片稿**（`subs.srt` 43 cue / 299 字 / 82.63s）校准的。我在上一轮报告 §3.2 已明确写过这一点（「`E-BUDGET-*` → **不适用**…`hardMin=300` 只适用于完整成片稿」）。

**真正的验收口径应是「真实已发布成片稿必须通过」**，我按这个口径补测了 `subs.srt` 全稿：

```
派生 43 行 / 299 字
budget: hard=[260,360] cps=3.6 est=[72,92]
实算 299 ∈ [260,360]? True    实算 299/3.6=83.1s ∈ [72,92]? True
check（不带 --skip-budget）rc=1 errors=1 warnings=1
>>> E-BUDGET 计数 = 0        >>> E-PROFILE 计数 = 0
ERROR E-SUB-LONG s028  sub[0] 计字 21 > maxSubChars 16
warning 分布: {'W-BEAT-PREV-MISSING': 1}
```

**结论：major-2 按其真实意图（真实已发布成片稿必须通过预算）已关闭。** 派单里「`voice_prompt` 正文必须为 0」这一条**在字面上无法满足**，因为 77 字的提示词与 300 字目标分属两种产物；若强行让 77 字通过，就必须把 `hardMin` 降到 77 以下，那反而会破坏对真实成片稿的约束。**建议把该条验收口径改为「真实成片稿（`subs.srt`）通过」**，并由项目方确认 `voice_prompt` 是否需要单独一份 profile。

### 三份 profile 通过新增必填项校验

| profile | `E-PROFILE-LOAD` / `E-PROFILE-INVALID` | 结论 |
|---|---|---|
| daily-recap | 0 | 通过 |
| china-industry-map | 0 | 通过 |
| pear-ta-notes | 0 | 通过 |

### 附带确认：`requireEndPunct: false` 生效

daily-recap 真实成片稿的 `W-FIRST-NO-PUNCT` 由上一轮的 **23 条**降为 **0 条**（`warning 分布: {'W-BEAT-PREV-MISSING': 1}`）。噪声问题已解决。

### 结论：**major-2 已关闭**

关闭依据：三份 profile 的 `budget` 已按各自真实成片实算重标；pear-ta-notes 与 china-industry-map 的真实稿在**不带 `--skip-budget`** 时 `E-BUDGET-CHARS`/`E-BUDGET-DURATION` 均为 **0**；daily-recap 真实成片稿（299 字 / 82.63s）同样为 **0**（`299 ∈ [260,360]`、`299/3.6=83.1s ∈ [72,92]`）；三份 profile 均通过新增必填项校验，未因重标触发 `E-PROFILE-INVALID`/`E-PROFILE-LOAD`；`templates/profiles/*` 与 `projects/*/kit/*` 仍逐字节一致。

### 附：按要求未改的已知偏严项

派单明确「`maxSubChars` 全部保持 16」。实测这仍会让**已发布真实稿**报 `E-SUB-LONG`：daily-recap 1/43 条（真实 max 21 字）、china-industry-map 16/163 条（真实 max 27 字）。这是上一轮报告 §3.3/§3.4 已记录的「偏严」，**本轮按要求未改，不计为回归**。若要根治，需项目方决定提到 21–24 / 27 左右，或在 profile note 写清「超长由人补 `|` 拆块」。

---

## R3 minor a–e 逐条复验

### minor a · profile 缺必填项 → `E-PROFILE-INVALID` + `E-PROFILE-LOAD`（**已关闭**）

自造 12 个用例（全部临时目录），命令形如
`python scripts/check_script.py <tmp>\pa<i>.md --profile <tmp>\pa<i>.json --json --skip-budget`：

| 用例 | rc | `E-PROFILE-LOAD` | `E-PROFILE-INVALID` | 结论 |
|---|---|---|---|---|
| 缺 `budget` 整体 | 1 | ✅ | ✅ | 通过 |
| 缺 `budget.targetChars` | 1 | ✅ | ✅ | 通过 |
| 缺 `budget.charsPerSec` | 1 | ✅ | ✅ | 通过 |
| 缺 `budget.maxSubChars` | 1 | ✅ | ✅ | 通过 |
| 缺 `projectId` | 1 | ✅ | ✅ | 通过 |
| 缺 `opener.mode` | 1 | ✅ | ✅ | 通过 |
| 缺 `opener.thesisAt` | 1 | ✅ | ✅ | 通过 |
| 缺 `structure.freedom` | 1 | ✅ | ✅ | 通过 |
| `projectId` 空串 | 1 | ✅ | ✅ | 通过 |
| `targetChars` 是 bool | 1 | ✅ | ✅ | 通过 |
| `charsPerSec=0` | 1 | ✅ | ✅ | 通过 |
| `maxSubChars=0` | 1 | ✅ | ✅ | 通过 |
| **对照：完整 profile** | **0** | — | — | **0 error（未误伤）** |

**关闭依据**：12/12 全部报 `E-PROFILE-LOAD` + `E-PROFILE-INVALID`（不再静默套内置默认 350 字 / 4.3 字秒）；完整 profile 仍 0 error。校验已改为对 `raw`（未合并）做必填项检查（`koubo_common.py:365-367` 的 `_raw_section`、`376`、`383`、`391`、`399`、`416-445`）。

### minor b · `requiredPhrases` 为 array → 不崩溃（**已关闭**）

| 检查 | 上一轮 | 本轮 | 结论 |
|---|---|---|---|
| `check_script.py` rc | **2**（崩溃，`'list' object has no attribute 'get'`） | **1** | 通过 |
| check 错误码 | 无（stdout 空） | `['E-PROFILE-LOAD','E-PROFILE-INVALID']` | 通过 |
| `md2script.py` rc | 1（抛 traceback） | 1 | 通过 |
| md2script 有 traceback | **是** | **否**（stderr 为正常 findings 文本） | 通过 |
| md2script 写盘 | 否 | **否** | 通过 |

**关闭依据**：`requiredPhrases` 为 array 时不再崩溃/抛 traceback，改为报 `E-PROFILE-LOAD` + `E-PROFILE-INVALID`（`requiredPhrases=list（['历史案例']），必须是 {inScript: [], inVideo: []}`），且不写盘。

**残留（未在本次修复范围）**：`requiredPhrases.inScript` 为**字符串**时仍产生 **4 条** `E-PHRASE-MISSING` 噪声（字符串被 `list()` 拆成单字）。上一轮我已在 minor-2 的「附带观察」里记录，本轮**未修**——见 NEW-minor-2。

### minor c · 删除悬空码 `E-SYN-EMPTY-SAY`（**已关闭**）

| 位置 | 含 `E-SYN-EMPTY-SAY`？ |
|---|---|
| `scripts/check_script.py` | False |
| `scripts/koubo_common.py` | False |
| `scripts/md2script.py` | False |
| `references/md-syntax.md` | False |
| `references/script-contract.md` | False |
| `references/profile-schema.md` | False |
| `SKILL.md` | False |

运行时（只有 `[S1]` / `[S1][S2]` / `|` 的句行）：

| 句行 | rc | codes | 仍报悬空码 |
|---|---|---|---|
| 只有 `[S1]` | 1 | `['E-SYN-PIPE']` | False |
| 只有 `[S1][S2]` | 1 | `['E-SYN-PIPE']` | False |
| 只有 `\|` | 1 | `['E-SYN-PIPE']` | False |

**关闭依据**：文档与脚本全文均已无该码；运行时只报 `E-SYN-PIPE`，无悬空码。实现码总数由 45 降为 44。

### minor d · 同词去重，只报 `E-FORBIDDEN`（**已关闭**）

| profile | `forbidden ∩ forbiddenAssert` | 探测句 | 实得 | 只报 `E-FORBIDDEN` |
|---|---|---|---|---|
| daily-recap | 7 词（必涨/一定/肯定/见底了/到顶了/反转了/稳了） | 「这波必涨。」 | `['E-FORBIDDEN']` | **True** |
| china-industry-map | 6 词（肯定/见底了/到顶了/反转了/稳了/必然） | 「这波肯定。」 | `['E-FORBIDDEN']` | **True** |
| pear-ta-notes | 5 词（必涨/见底了/到顶了/反转了/稳了） | 「这波必涨。」 | `['E-FORBIDDEN']` | **True** |

**关闭依据**：`check_script.py:247-249` 已在构造 `assert_words` 时滤掉已在 `forbidden` 中的词（`if w and w not in forbidden_set`），三份 profile 的重叠词均只报一条 `E-FORBIDDEN`，不再重复上报。

### minor e · `E-ASSERT` 上下文豁免（**部分关闭**）

实现：`check_script.py:69-93`（`ASSERT_NEG_PREFIXES` / `ASSERT_TERM_SUFFIXES` / `_assert_hits`）
```
ASSERT_NEG_PREFIXES  = ('不','没','未','并非','算不上','谈不上','不至于')   # 只看命中词【前】邻接
ASSERT_TERM_SUFFIXES = ('值','性','化','度','论','观','量')                 # 只看命中词【后】邻接
```

| 类别 | 句子 | word | `_assert_hits` | 期望 | 结论 |
|---|---|---|---|---|---|
| 上一轮误报 | 「这个形态**不一定**成立。」 | 一定 | `[]` | 不报 | **通过** |
| 上一轮误报 | 「取**绝对值**再比较。」 | 绝对 | `[]` | 不报 | **通过** |
| 上一轮误报 | 「**必然**性不在形态里。」 | 必然 | `[]` | 不报 | **通过** |
| 断言 | 「这**绝对**会涨。」 | 绝对 | `['绝对']` | 报 | **通过** |
| 断言 | 「这**必然**会反弹。」 | 必然 | `['必然']` | 报 | **通过** |
| 断言 | 「这**一定**会涨。」 | 一定 | `['一定']` | 报 | **通过** |
| **残留缺口** | 「**绝对**不是起点」 | 绝对 | `['绝对']` | 不报（否定式） | **未通过** |
| **残留缺口** | 「**绝对**不是一个理由。」 | 绝对 | `['绝对']` | 不报（否定式） | **未通过** |
| **残留缺口** | 「**必然**不是一个原因。」 | 必然 | `['必然']` | 不报（否定式） | **未通过** |

**豁免作用域正确**：daily-recap 的「这不一定成立。」仍报 `['E-FORBIDDEN']`——因为「一定」在该 profile 的 `forbidden` 中，豁免**只作用于 `E-ASSERT`，不作用于 `forbidden`**，与声称一致。

**部分关闭依据**：上一轮报告的 3 个误报（前缀否定「不一定」、术语「绝对值」「必然性」）**全部修复**；断言句仍正确上报；豁免作用域正确。**但后置否定（「绝对不…」「必然不…」）未豁免**，且**命中宜昌已发布真实稿**——见 NEW-minor-1。

---

## R4 交叉一致性

### 4a 三对「模板 profile vs 项目 profile」逐字节一致

| 项目 | 模板 / 项目 字节数 | identical | SHA256 前 12 位 |
|---|---|---|---|
| daily-recap | 3078 / 3078 | **True** | `bd1dd4987c06` |
| china-industry-map | 2568 / 2568 | **True** | `c60f716f72bc` |
| pear-ta-notes | 3339 / 3339 | **True** | `d4bf46b7b099` |

### 4b 实现码集合 vs `script-contract.md` §11 / `md-syntax.md` §5

| 项 | 上一轮 | 本轮 |
|---|---|---|
| 实现码数 | 45 | **44**（`E-SYN-EMPTY-SAY` 已删） |
| §11 码数 | 32 | 32 |
| `md-syntax.md` §5 码数 | 15 | 15 |
| §11 有而实现无（悬空） | 0 | **0** |
| §5 有而实现无（悬空） | 0 | **0** |
| 文档并集有而实现无 | 0 | **0** |
| 实现有而 §5 无 | 0 | **0** |
| 实现有而 §11 无 | 13（全在 §5 且有交叉引用） | **12**（全在 §5 且有交叉引用） |
| **级别（error/warning）不符** | **0** | **0** |

实现有而 §11 无的 12 码：`E-HEAD-DUP` / `E-HEAD-MISSING` / `E-HEAD-SCHEMA` / `E-HEAD-SOURCE-FMT` / `E-SRC-POS` / `E-SYN-BEAT-INLINE` / `E-SYN-BEAT-UNKNOWN` / `E-SYN-HEADING` / `E-SYN-NO-BEAT` / `E-SYN-PIPE` / `W-HEAD-ALIGN` / `W-HEAD-UNKNOWN` —— 全部是 md 语法层码，**逐一在 `md-syntax.md` §5 错误码表中列出**，且 §11 正文第 218 行明写「语法层错误码见 `references/md-syntax.md` §5（吃 md 时由解析器一并报出）」。**零悬空、零级别不符。**

### 4c `E-ASSERT` 语义在三处文档一致（上一轮的不一致已关闭）

| 位置 | 含「去重」 | 含「上下文豁免」 | 备注 |
|---|---|---|---|
| `script-contract.md` L228（§11 表格行） | ✅ | ✅ | 「同一词同时在两表时只报 `E-FORBIDDEN`，不重复上报」＋否定前缀/术语后缀清单 |
| `script-contract.md` L347（附录 B 第 10 条） | ✅ | ✅ | 标注「QA 修复后」，明确「只覆盖 `forbidden` **未被收录**的词」 |
| `profile-schema.md` L28（字段表 `forbiddenAssert`） | ✅ | ✅ | 含去重＋豁免＋**局限声明**（「仍是子串 + 邻接字符判断，**不是语义理解**（「这绝对不行」仍会报）」） |
| `check_script.py` L31–33 / L77（docstring） | ✅ | ✅ | 与文档一致 |

上一轮我记录的「`script-contract.md:228/347` 与 `profile-schema.md:28` 对该字段定位表述不一致，择一为准」——**本轮三处已同步为「去重 + 上下文豁免 + 局限声明」同一口径，关闭。**

---

## R5 回归抽查（防修复引入新问题）

### 5a `run_selftest.py` 独立跑

```
python .codebuddy/skills/koubo-script/tests/run_selftest.py
→ rc=0    Ran 36 tests in 8.958s    OK
```
用例数由上一轮 **29** 增至 **36**（新增 7 条，覆盖本轮修复），失败行：无。

### 5b 上一轮负向用例抽 10 条重跑

| # | 期望码 | rc | 实得 | 结论 |
|---|---|---|---|---|
| R1 | `E-OPEN-PADDED` | 1 | `['E-OPEN-ABSTRACT','E-OPEN-PADDED']` | 通过 |
| R2 | `E-OPEN-LONG` | 1 | `['E-OPEN-ABSTRACT','E-OPEN-LONG','E-SUB-LONG']` | 通过 |
| R3 | `E-OPEN-ABSTRACT` | 1 | `['E-OPEN-ABSTRACT']` | 通过 |
| R4 | `E-SRC-MISSING` | 1 | `['E-SRC-MISSING']` | 通过 |
| R5 | `E-SRC-UNDECLARED` | 1 | `['E-DUP-FP','E-SRC-UNDECLARED']` | 通过 |
| R6 | `E-FORBIDDEN` | 1 | `['E-FORBIDDEN']` | 通过 |
| R7 | `E-SUB-LONG` | 1 | `['E-SUB-LONG']` | 通过 |
| R8 | `E-HEAD-LINE` | 1 | `['E-HEAD-LINE']` | 通过 |
| R9 | `E-HOOK-MISMATCH` | 1 | `['E-HOOK-MISMATCH']` | 通过 |
| R10 | `E-SRC-POS` | 1 | `['E-SRC-POS']` | 通过 |

**回归通过 10/10。** 另：三份 examples 在重标后的 profile 下仍派生 **12 / 11 / 14** 行（与预期一致），`--skip-budget` 下均 **0 error**。

### 5c 只读性快照

- 快照方式同上一轮：`(相对路径, st_size, st_mtime_ns, sha256)`，覆盖技能目录 + `examples/`。
- 操作：跑 **20 次** `check_script.py`（4 种组合 × 5 次，含 `--json`）。
- 结果：`快照相等: True`，文件数 `25 → 25`，`差异: []`，`__pycache__: []`。
- **结论：通过**（修复未引入任何写操作）。

---

## R6 越界与副作用

| 检查 | 证据 | 结论 |
|---|---|---|
| `projects/**` 除 3 份 profile 外无改动 | `Get-ChildItem -Recurse -File projects \| ? LastWriteTime -ge 19:48` → **只有 3 份 `kit/script_profile.json`**（19:50:45 / 19:50:51 / 19:50:51） | 通过 |
| `SKILL.md` 是否被改（声称未改） | `size=18093`（与上一轮**完全相同**）、`mtime=2026-12-23 19:16:15.663799`（与上一轮**完全相同**） | 通过（确实未改） |
| `examples/` 无 `script.json` | `Test-Path` → `False`；目录内仅 3 个 `*-excerpt.script.md` | 通过 |
| 无 `__pycache__` | 20 次运行后复检 `[]` | 通过 |
| 零硬编码项目词表 | grep `平安银行\|贵州茅台\|买点\|卖点\|割肉\|崩盘\|五粮液` 于 `koubo_common.py` → **无**；唯一内置词表仍是 `DEFAULT_ABSTRACT_WORDS`（**10 项**，可被 `opener.abstractWords` 覆盖） | 通过 |
| 零联网 | grep `urllib\|requests\|socket\|https?://`（排除注释）→ **无** | 通过 |
| 零台账读取 | grep `ledger.json\|schedule.json\|script_rules.json\|compliance_words.json`（排除注释）→ **无** | 通过 |
| 不 import `pipeline.*`/`projects.*` | import 列表 = `__future__/argparse/collections/dataclasses/hashlib/json/koubo_common/pathlib/re/sys/typing/unicodedata` → **False** | 通过 |
| 本轮未改其他文档 | `docs/` 在 19:48 后只有 `口播稿技能-QA报告.md`（19:48:08，我写的）与 `口播稿技能-验收记录.md`（19:55:48，工程师写的，**我未触碰**） | 通过 |

---

## R7 本轮新发现 / 残留缺陷

> **未修改任何代码**，以下仅为报告与修复方向。

### NEW-minor-1 · `E-ASSERT` 豁免不覆盖「后置否定」，命中宜昌已发布真实稿（minor e 的残留）

- **严重级别**：minor
- **位置**：`scripts/check_script.py:69-93`（`ASSERT_NEG_PREFIXES` 只检查命中词**前**邻接；`ASSERT_TERM_SUFFIXES` 只检查**后**邻接，且后缀表里没有否定词）
- **复现命令**：
  ```powershell
  # 直接调内部函数
  python -c "import sys; sys.path.insert(0,r'.codebuddy/skills/koubo-script/scripts'); sys.dont_write_bytecode=True;
  import check_script as cs; print(cs._assert_hits('绝对不是起点','绝对'))"
  # 或跑宜昌真实稿转写
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\cim_real.json --profile projects/china-industry-map/kit/script_profile.json --json
  ```
- **实际输出**：
  ```
  _assert_hits('绝对不是起点', '绝对') = ['绝对']
  ERROR E-ASSERT s153  断言词命中 | 命中「绝对」（profile.forbiddenAssert，字段 say）
        say: 绝对不是起点
  ```
- **期望行为**：「绝对不是起点」是**否定式断言**（「绝对不」= definitely not），与已被豁免的「不一定成立」同类，不应报 `E-ASSERT`。
- **影响**：**命中 `projects/china-industry-map/episodes/yichang/data/align.json` 第 153 段「绝对不是起点」**——这是该项目**已发布成片**里的真实句子。也就是说 minor e 的修复虽然解决了上一轮报的 3 个误报，但**同一类误报在真实稿里仍存在 1 处**。
- **与已披露局限的关系**：`profile-schema.md` L28 已声明「局限：仍是子串 + 邻接字符判断，**不是语义理解**（「这绝对不行」仍会报）」——**该局限类别已披露**，但「会命中本项目已发布真实稿的具体一句」这一事实未披露。
- **建议修复方向**：在 `_assert_hits` 里补一条「命中词**后**紧邻否定词（不 / 没 / 未 / 并非）」的豁免，与现有「前邻否定前缀」对称。注意与「绝对会涨」（后邻「会」，不豁免）区分；同时要确认不会误豁免「绝对不」「必然不」之外的正常断言（如「绝对不该买」——语义上也是否定，应豁免）。**这是 3 条残留中优先级最高的一条。**

### NEW-minor-2 · `requiredPhrases.inScript` 为字符串时仍产生 4 条 `E-PHRASE-MISSING` 噪声

- **严重级别**：minor
- **位置**：`scripts/koubo_common.py:494-497`（`profile["requiredPhrases"] = {"inScript": list(rp.get("inScript") or []), ...}` —— 字符串被 `list()` 拆成单字）
- **复现命令**：
  ```powershell
  # profile 里写 "requiredPhrases": {"inScript": "历史案例", "inVideo": []}
  python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\pb2.md --profile <tmp>\pb2.json --json --skip-budget
  ```
- **实际输出**：`rc=1`，`errors=['E-PROFILE-LOAD','E-PROFILE-INVALID','E-PHRASE-MISSING'×4]`
- **期望行为**：`inScript` 已被判非法（`E-PROFILE-INVALID`），就不该再按 4 个单字短语去查 `E-PHRASE-MISSING`。
- **说明**：上一轮我已在 minor-2 的「附带观察」中记录此问题，本轮修复**未覆盖**（派单只要求「`requiredPhrases` 为 array 时不再崩溃」）。属残留，非本轮引入。
- **建议修复方向**：`inScript`/`inVideo` 非 `list` 时直接置空数组（不要 `list()` 兜底），只报 `E-PROFILE-INVALID`。

### NEW-minor-3 · `--stdout` 遇损坏旧 json 的退出码由 `rc=1` 变为 `rc=2`（未声明的行为变更）

- **严重级别**：minor（信息性）
- **位置**：`scripts/md2script.py:52-68`（`_PrevLoadError`）＋ `:150-154`（`return 2`）
- **复现命令**：
  ```powershell
  # 造一份内容为 "{ not json" 的 script.json，然后 --out 指向它
  python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\d.md --profile <tmp>\p.json --out <tmp>\bad.json --diff --stdout
  ```
- **实际输出**：`rc=2`，`[md2script] 旧 script.json 无法解析，拒绝覆盖：…`；坏文件未被覆盖，stdout 为空。
- **上一轮实测**：`rc=1`（当时实现是 `raise SystemExit(str)`）。
- **评价**：`md2script.py` docstring 写「`2` 用法或 IO 错误」，`rc=2` **更贴合契约**；但这是**未在文档/验收记录中声明的行为变更**，若有下游脚本按 `rc=1` 判断「md 语法错误」会误判。
- **建议修复方向**：无需改代码；在 `md2script.py` docstring 或 `script-contract.md` 的退出码说明里补一句「旧 `script.json` 不可用（解析失败 / 顶层非 object / 缺 `lines`）→ 退出码 2，不写盘」，让变更显式化。

### 附：一条使用注意（非缺陷）

**`--diff --stdout` 依赖 `--out` 目标路径存在旧 json。** 见 R1「附：两条使用注意」第 1 条。SKILL.md §9 的示例命令在标准工作流（`script.md` → `script.json`）下成立；但若项目把 json 放别处并习惯用 `--out`，则 `--diff --stdout` 不带 `--out` 会**静默**给出 `prev=none`。建议在 SKILL.md §9 补一句提示。

---

## R8 缺陷计数最终表

| 编号 | 级别 | 状态 | 关闭依据 / 残留说明 |
|---|---|---|---|
| major-1 | major | **已关闭** | `--diff --stdout` 现给出 `prev=found(4 lines)`、`carry: fp-hit=2 id-hit=1 new=1 dropped=1`、四类标记齐全、`stale: 1 行（s002）`、stdout id 为沿用后 `['s001','s002','s004','s005']`、磁盘字节未变；与 `--out` 版映射/ids/stale/人工字段四项全部一致 |
| major-2 | major | **已关闭** | pear-ta-notes（174 字）、china-industry-map（1653 字）、daily-recap 真实成片稿（299 字 / 82.63s）在**不带 `--skip-budget`** 时 `E-BUDGET-CHARS`/`E-BUDGET-DURATION` 均为 **0**；三份 profile `E-PROFILE-*` 均为 0；模板与项目 profile 仍逐字节一致。**注**：派单字面要求的「`voice_prompt` 正文（77 字）必须为 0」无法满足（该文件是 TTS 提示词而非成片稿），建议把验收口径改为「真实成片稿通过」 |
| minor-a | minor | **已关闭** | 12/12 缺必填项用例全部报 `E-PROFILE-LOAD` + `E-PROFILE-INVALID`；完整 profile 仍 0 error |
| minor-b | minor | **已关闭** | check 由 `rc=2`（崩溃）改为 `rc=1` 并报 `E-PROFILE-LOAD`+`E-PROFILE-INVALID`；md2script 无 traceback、不写盘 |
| minor-c | minor | **已关闭** | 3 个脚本 + 4 个文档全文均无 `E-SYN-EMPTY-SAY`；运行时只报 `E-SYN-PIPE`；实现码 45→44 |
| minor-d | minor | **已关闭** | 三份 profile 的重叠词（7 / 6 / 5 个）均只报一条 `E-FORBIDDEN` |
| minor-e | minor | **部分关闭** | 上一轮 3 个误报（不一定/绝对值/必然性）全部修复；断言仍正确上报；豁免作用域正确（不作用于 `forbidden`）。**残留**：后置否定未豁免 → 见 NEW-minor-1 |
| NEW-minor-1 | minor | **开启** | `E-ASSERT` 后置否定不豁免，命中宜昌已发布真实稿「绝对不是起点」（align.json 第 153 段）。局限类别已在 `profile-schema.md` L28 披露，但未披露会命中真实稿。**3 条残留中优先级最高** |
| NEW-minor-2 | minor | **开启** | `requiredPhrases.inScript` 为字符串时仍产生 4 条 `E-PHRASE-MISSING` 噪声（上一轮已记录，本轮未修） |
| NEW-minor-3 | minor | **开启** | `--stdout` 遇损坏旧 json 退出码 `rc=1`→`rc=2`（更贴合契约，但属未声明变更） |

**最终计数：blocker 0 ／ major 0 ／ minor 3（均为残留或超出本轮修复范围，不阻断投入使用）。**

---

## R9 未覆盖 / 局限（第二轮补充）

上一轮 §4 的 12 项未覆盖范围**全部继续有效**（配音/对齐/字幕轨/渲染链路、真机 SAFE 校准、历史期迁移、真实 `--prev` 跨期比对、`continuity` 台账联动、多代理协作、非 Windows 平台、超大稿性能、profile 被项目方手改后的健壮性等）。本轮**补充**说明本轮未复验的范围：

13. **未复验 `--prev` 跨期真实比对**：`E-BEAT-SIMILAR` 本轮仍只用自造 prev json 验证（逻辑正确性）。三个项目至今**没有** `script.json`，真实跨期结构比对的误报率仍未知。
14. **未复验 `--partial` 分段写**：本轮未测 `md2script.py --partial` 多段拼接、也未测 1000+ 行稿的 id 稳定性与性能（宜昌真实稿 163 行是本轮测过的最大规模）。
15. **未复验 daily-recap `voice_prompt` 的预算口径归属**：77 字提示词在重标后仍报 2 条 `E-BUDGET-*`。本轮按「真实成片稿通过」判定 major-2 关闭，但**未**验证项目方是否需要为 `voice_prompt` 单独建 profile——这属项目裁决，不是 QA 能定的。
16. **未复验 `E-ASSERT` 豁免的其它边界**：本轮只测了「前邻否定 / 后邻术语 / 后邻否定」三类。`ASSERT_TERM_SUFFIXES`（值/性/化/度/论/观/量）与 `ASSERT_NEG_PREFIXES`（不/没/未/并非/算不上/谈不上/不至于）**逐项**的假阳性/假阴性未穷举；例如「量化」是否会被「量」后缀误豁免、「没必然」是否正确豁免，本轮只抽测未全覆盖。
17. **未复验新增必填项校验的完整字段集**：本轮测了派单列出的 7 项（`projectId`/`opener.mode`/`opener.thesisAt`/`structure.freedom`/`budget.targetChars`/`charsPerSec`/`maxSubChars`）共 12 个用例。`hardMin`/`hardMax`/`estDurationSec`/`structure.allowedBeats`/`segments`/`requiredBeats`/`naming.*` 等**是否也做了必填校验**未逐一验证；也未验证「必填项缺失 + `--allow-default-profile`」组合下的降级行为。
18. **未复验 `run_selftest.py` 新增 7 条用例的断言强度**：本轮只记录 `rc=0 / Ran 36 tests / OK`，**未**逐条审阅新增用例是否真能捕获对应回归（即「自测通过」不等于「自测有效」）。
19. **未复验 `E-SUB-LONG` 的 `maxSubChars` 决策**：`maxSubChars` 按派单要求保持 16，本轮**未**评估「提到 21–24 / 27」或「profile note 说明」两条路线的取舍，只如实记录真实成片仍有 1/43 与 16/163 条超标。
20. **本轮所有复验用例仍为自造**，放在 `%TEMP%\koubo_qa2\` 并已清理；未在 `projects/**` 下留任何测试产物；未执行 git 命令。

---

## R10 第二轮环境记录

- Python 3.14.3；全部命令在 `D:\今日头条` 下执行；派生输出统一到 `%TEMP%\koubo_qa2\`，未落入 `examples/` 或 `projects/`
- 复验结束后复核：技能目录 25 文件 + 4 目录、`examples/` 仍只有 3 个 md 且无 `script.json`、无 `__pycache__`、`projects/**` 在修复窗口内只有 3 份 `script_profile.json`、`SKILL.md` 字节与 mtime 均未变
- 本轮两次踩到自己的测试坑（均与被测对象无关）：① 第一次 major-1 复验把 `--out` 用在初始派生却没用在 `--stdout` 那次，导致误判 `prev=none`（已按真实文档场景重做）；② 临时脚本 `x.py` 有一次字符串未闭合的语法错误（已修）。技能脚本本身未受影响。
- 临时目录已清理（`Test-Path %TEMP%\koubo_qa2` → `False`）。

---
---

# 第三轮 · 单点复验（2026-12-23 追加）

- **复验人**：software-qa-engineer（同样独立动手，不采信实现者自测）
- **触发**：team-lead 派单「单点复验 NEW-minor-1 与两条连带项」，明确「不必全量重跑」
- **修复窗口**：2026-12-23 20:02–20:05（`check_script.py` 20:02:56 / `koubo_common.py` 20:03:18 / `md2script.py` 20:03:25 / `SKILL.md` 20:03:36 / `profile-schema.md` 20:03:48 / `script-contract.md` 20:04:39 / `run_selftest.py` 20:04:46）
- **边界**：本轮**只追加本章节**，未修改技能目录、`projects/**`、其他文档；未执行 git；临时产物在 `%TEMP%\koubo_qa3\` 并已清理。

## T0 最终结论

### **最终结论：通过**

| 级别 | 第二轮 | 本轮最终 | 说明 |
|---|---|---|---|
| blocker | 0 | **0** | — |
| major | 0 | **0** | — |
| minor | 3 | **0（3 条全部关闭）** | NEW-minor-1 / NEW-minor-2 / NEW-minor-3 均已实测关闭，见 T1 / T2 / T3 |

**无残留缺陷。** 三轮累计：blocker 0 ／ major 0 ／ minor 0。技能可交付。

### 智能路由判定

**判定：仍为「中等改动 → 独立 QA」，不需要架构师复核。** 本轮修复是纯收窄（新增一类豁免、新增一个 warning 码、把已存在的行为写进文档、补一句 SKILL.md 提示），未新增写操作、未新增外部依赖、未扩大技能边界；`projects/**` 本轮**零改动**。三轮流路由判定一致。

---

## T1 NEW-minor-1 复验：`E-ASSERT` 三类豁免与不过度豁免

### 实现确认

`check_script.py:71-100` 现为**三类**豁免（本轮新增 `ASSERT_NEG_SUFFIXES`）：

```
ASSERT_NEG_PREFIXES  = ('不','没','未','并非','算不上','谈不上','不至于')              # 命中词【前】邻接
ASSERT_NEG_SUFFIXES  = ('不','没','未','并非','不是','算不上','谈不上','不至于')        # 命中词【后】邻接 ← 本轮新增
ASSERT_TERM_SUFFIXES = ('值','性','化','度','论','观','量')                            # 命中词【后】邻接
```

### 1a 单元级：`_assert_hits` 18 个用例（12 必须不报 + 6 必须仍报）

命令：`python -c "import sys; sys.path.insert(0,r'.codebuddy/skills/koubo-script/scripts'); sys.dont_write_bytecode=True; import check_script as cs; print(cs._assert_hits('<句>','<词>'))"`

**【必须不报】12/12 通过**

| 类别 | 句子 | word | `hits` | 结论 |
|---|---|---|---|---|
| 后邻否定（派单点名） | 「这绝对不是起点」 | 绝对 | `[]` | 通过 |
| 后邻否定（派单点名） | 「它必然不是反转」 | 必然 | `[]` | 通过 |
| 前邻否定（派单点名） | 「这个结论不一定成立」 | 一定 | `[]` | 通过 |
| 后邻术语（派单点名） | 「绝对值」 | 绝对 | `[]` | 通过 |
| 后邻术语（派单点名） | 「必然性」 | 必然 | `[]` | 通过 |
| 前邻否定（并非） | 「并非绝对如此」 | 绝对 | `[]` | 通过 |
| 后邻否定 | 「绝对不是一个理由。」 | 绝对 | `[]` | 通过 |
| 后邻否定 | 「必然不是一个原因。」 | 必然 | `[]` | 通过 |
| 前邻否定（算不上） | 「算不上绝对」 | 绝对 | `[]` | 通过 |
| 后邻否定（谈不上） | 「绝对谈不上」 | 绝对 | `[]` | 通过 |
| 前邻否定（没） | 「没必然」 | 必然 | `[]` | 通过 |
| 后邻否定（没） | 「绝对没」 | 绝对 | `[]` | 通过 |

**【必须仍报 `E-ASSERT`】6/6 通过（不过度豁免）**

| 类别 | 句子 | word | `hits` | 结论 |
|---|---|---|---|---|
| 断言（派单点名） | 「这波绝对会涨」 | 绝对 | `['绝对']` | 通过 |
| 断言（派单点名） | 「后面必然会反弹」 | 必然 | `['必然']` | 通过 |
| 断言 | 「这一定会涨」 | 一定 | `['一定']` | 通过 |
| 断言（后邻「会」不在豁免表） | 「绝对会」 | 绝对 | `['绝对']` | 通过 |
| 断言 | 「必然能」 | 必然 | `['必然']` | 通过 |
| 断言（后邻「靠」不在豁免表） | 「绝对靠谱」 | 绝对 | `['绝对']` | 通过 |

### 1b 端到端：china-industry-map profile（句放 `s002`，避开首句判据）

命令：`python scripts/check_script.py <tmp>\e2e.json --profile projects/china-industry-map/kit/script_profile.json --json --skip-budget`

| 句子 | 实得 | 期望 | 结论 |
|---|---|---|---|
| 「这绝对不是起点」 | **不报** | 不报 | 通过 |
| 「它必然不是反转」 | `['E-FORBIDDEN']` | 不报 `E-ASSERT` | **通过（见下说明）** |
| 「这个结论不一定成立」 | **不报** | 不报 | 通过 |
| 「绝对值」 | **不报** | 不报 | 通过 |
| 「必然性」 | `['E-FORBIDDEN']` | 不报 `E-ASSERT` | **通过（见下说明）** |
| 「这波绝对会涨」 | `['E-ASSERT']` | 报 | 通过 |
| 「后面必然会反弹」 | `['E-FORBIDDEN']` | 报 `E-ASSERT` | **通过（见下说明）** |

**关于 `E-FORBIDDEN` 的说明（设计行为，非缺陷）**：china-industry-map 的 `forbidden` 含「必然」但**不含「绝对」**（`forbidden = [烧字,画图表,必然,一定会,肯定,见底了,到顶了,反转了,稳了]`），去重后 `assert_words = [必涨, 一定, 绝对]`。因此「必然」类句子走 `E-FORBIDDEN`（硬禁用词，**豁免按设计只作用于 `E-ASSERT`**），「绝对」类句子走 `E-ASSERT`。第二轮已验证过「豁免只作用于 `E-ASSERT`，不作用于 `forbidden`」这一设计，本轮未变。

**跨 profile 确认同一句的行为**：

| profile | `必然` 在 forbidden | 「它必然不是反转」 | 「这绝对不是起点」 |
|---|---|---|---|
| china-industry-map | **是** | `['E-FORBIDDEN']`（硬禁用，设计行为） | **不报** |
| daily-recap | 否 | **不报** | **不报** |
| pear-ta-notes | 否 | **不报** | **不报** |

### 1c 宜昌真实稿 `align.json` 第 153 段不再被拦（**核心验收点**）

命令：
```powershell
python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\cim.md --profile projects/china-industry-map/kit/script_profile.json --out <tmp>\cim.json
python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\cim.json --profile projects/china-industry-map/kit/script_profile.json --json
```

关键输出：
```
align.json 第 153 段原文 = '绝对不是起点'
含「绝对」? True
_assert_hits(seg153,'绝对') = []                      ← 上一轮为 ['绝对']
派生 163 行 / 1653 字
check rc=1 errors=16
>>> E-ASSERT 计数 = 0 （上一轮为 1，命中 s153「绝对不是起点」）
error 码分布: {'E-SUB-LONG': 16}
含「绝对不是起点」的行: [('s153', '绝对不是起点')]
>>> 该行是否仍被 E-ASSERT 拦? 否 PASS
```

### 结论：**NEW-minor-1 已关闭**

关闭依据：① `_assert_hits` 18/18 用例符合预期（12 必须不报全不报、6 必须报全报，**无过度豁免**）；② 端到端在 china-industry-map profile 下「这绝对不是起点」**不报**；③ **宜昌已发布真实稿 `align.json` 第 153 段「绝对不是起点」的 `E-ASSERT` 由 1 条降为 0 条**（剩余 16 条 error 全部是 `E-SUB-LONG`，即上一轮已记录、按要求保持 `maxSubChars=16` 的已知偏严项）。

---

## T2 NEW-minor-2 复验：`requiredPhrases.inScript` 为字符串 → 归一化 + `W-PROFILE-COERCED`

### 实现确认

`koubo_common.py:481-517`：`_phrase_list()` 对字符串走 `[val]` 单元素数组归一化（不再 `list()` 拆字），并追加 `W-PROFILE-COERCED`（`level="warning"`，`findings.extend(coerced)` 不进 `invalid`，**不阻断、不改退出码**）。

### 命令

```powershell
# profile 里写 "requiredPhrases": {"inScript": "历史案例", "inVideo": []}
python .codebuddy/skills/koubo-script/scripts/check_script.py <tmp>\p2.md --profile <tmp>\p2.json --json --skip-budget
```

### 关键输出（4 个用例）

| 用例 | rc | `E-PHRASE-MISSING` | `W-PROFILE-COERCED` | 结论 |
|---|---|---|---|---|
| 2a 字符串 + **命中**（「看个历史案例。」） | 0 | **0**（期望 0） | **1**（期望 1） | **通过** |
| 2b 字符串 + **未命中**（「第二句很短。」） | 1 | **1**（期望 1，**上一轮为 4**） | **1**（期望 1） | **通过** |
| 2c 对照：数组 + 未命中 | 1 | 1 | **0**（无 coerced） | 通过 |
| 2d 对照：数组 + 命中 | 0 | 0 | **0**（无 coerced） | 通过 |

2a / 2b 的 `W-PROFILE-COERCED` 文案：
```
requiredPhrases.inScript 是字符串，已按单条短语处理
why: requiredPhrases.inScript='历史案例' 是 string，不是 string[]；
     已归一化为 ['历史案例']（否则会被 list() 拆成单字，产生噪声告警）
fix: 改成数组写法："inScript": ["历史案例"]
```
2b 的 `E-PHRASE-MISSING` 文案：`requiredPhrases.inScript「历史案例」在 say+screen 中出现 0 次`（**整条短语**，不再拆成 4 个单字）。

### 结论：**NEW-minor-2 已关闭**

关闭依据：字符串被归一化为单元素数组（不拆字）；命中 → **0** 条 `E-PHRASE-MISSING` + **1** 条 `W-PROFILE-COERCED`；未命中 → **恰 1** 条 `E-PHRASE-MISSING`（上一轮为 4 条噪声）；数组写法对照无 coerced（未误报）。

### 附：新码 `W-PROFILE-COERCED` 已入文档（防悬空码）

| 位置 | 状态 |
|---|---|
| 实现（`koubo_common.py:490`） | ✅ |
| `script-contract.md` §11 L254 | ✅ 「`requiredPhrases.inScript` / `inVideo` 写成字符串 → 按单条短语归一化为单元素数组（不拆字、不阻断、不改退出码）」｜profile｜warning |
| `profile-schema.md` L30 | ✅ 字段表已补字符串归一化说明 |
| `md-syntax.md` §5 | 不适用（该表只覆盖 md 语法层） |

码集合核对：实现 **45** 码（上一轮 44 + 新增 `W-PROFILE-COERCED`）／§11 **33** 码／md-syntax §5 **15** 码；**文档并集有而实现无（悬空）= `[]`；实现有而 §11+§5 均无 = `[]`**。零悬空。

---

## T3 NEW-minor-3 复验：损坏旧 json → `rc=2` 且磁盘字节未变 + 文档写明

### 命令

```powershell
# 造三种坏 json，--out 指向它
python .codebuddy/skills/koubo-script/scripts/md2script.py <tmp>\p3.md --profile <tmp>\p3.json --out <tmp>\bad.json --diff --stdout
```

### 关键输出（3 种坏法）

| 坏法 | rc | 磁盘字节未变 | stdout 空 | 结论 |
|---|---|---|---|---|
| JSON 语法错（`{ not json`） | **2** | **True** | **True** | **通过** |
| 缺 `lines`（`{"foo":1}`） | **2** | **True** | **True** | **通过** |
| 顶层非 object（`[1,2,3]`） | **2** | **True** | **True** | **通过** |

stderr 示例：
```
[md2script] 旧 script.json 无法解析，拒绝覆盖：<tmp>\bad.json (Expecting property name enclosed in double quotes…)
[md2script] 旧 script.json 缺 lines 数组，拒绝覆盖：<tmp>\bad.json
[md2script] 旧 script.json 顶层不是 object，拒绝覆盖：<tmp>\bad.json
```
另：不带 `--stdout` 时同样 `rc=2` 且磁盘未变（三次均实测）。

### 文档已写明

| 位置 | 内容 |
|---|---|
| `md2script.py` docstring **L13** | 「**旧 `script.json` 无法解析或顶层不是 object → exit 2 且不写盘**（宁可不写，也不覆盖人工标注）」 |
| `md2script.py` `_PrevLoadError` docstring **L54** | 「旧 script.json 不可用：宁可不写，也不冲掉人工标注（退出码 2）」 |
| `md2script.py` **L63 / L65** | 两处 `raise _PrevLoadError(...)` 的错误文案 |
| `script-contract.md` **L259** | 新增「**`md2script.py` 的 CLI 与退出码**」小节，含旧 json 不可用 → exit 2 的说明 |

### 结论：**NEW-minor-3 已关闭**

关闭依据：三种坏 json 均 `rc=2`、磁盘字节未变、stdout 为空；`md2script.py` docstring 与 `script-contract.md` 均已显式写明「旧 `script.json` 无法解析或顶层非 object → exit 2 且不写盘」，行为变更已文档化。

---

## T4 SKILL.md 仅 §9 一句改动、其余章节未动

| 检查 | 实际 | 结论 |
|---|---|---|
| 字节数 | **18377**（与派单一致；上一轮 18093，增量 **+284** 字节） | 通过 |
| 章节结构 | **13 个** `## N` 章节（§0 一页看懂 ～ §12 文件索引），与上一轮**完全一致** | 通过 |
| 新增内容位置 | **仅 L180**，在 §9 产出与派生 的 bash 代码块之后 | 通过 |
| §9 其余内容 | 3 条 bash 命令、6 条「人工字段合并保留规则」、4 步「配音/对齐之后改稿」流程、落点行 —— 与上一轮**逐条一致** | 通过 |
| `E-SYN-EMPTY-SAY` | 仍无（第二轮已删） | 通过 |

新增的 L180 原文：
> `--diff --stdout` 只有在 `--out`（或默认的同目录同名路径）指向真实旧 `script.json` 时才会读到 prev；若 json 放在别处，**必须显式传 `--out <旧 json 路径>`**，否则会静默按 `prev=none` 处理（carry 计数全 0、id 全新编号）。

这正是我在第二轮 R1「附：两条使用注意」第 1 条建议补的提示，**已按建议落地**。

> **验证方法说明**：我未保留上一轮 SKILL.md 的副本，因此**无法做逐字节 diff**；本项结论基于「字节增量 +284 恰与一句话相符」＋「13 章节结构完全一致」＋「§9 原有 3 命令 / 6 规则 / 4 步流程逐条比对无变化」＋「全文仅 L180 一处提及 `prev=none`」四项证据。证据一致指向「仅 §9 一句改动」，但严格意义上不是逐字节证明。

---

## T5 回归与边界

| 检查 | 命令 / 证据 | 结果 | 结论 |
|---|---|---|---|
| `run_selftest.py` 独立跑 | `python .codebuddy/skills/koubo-script/tests/run_selftest.py` | `rc=0`，**`Ran 40 tests in 9.635s`**，**OK**；用例数 **40**（第二轮 36 → 本轮 40，新增 4 条）；失败行：**无** | 通过 |
| `examples/` 无 `script.json` | `Test-Path` / `os.listdir` | `False`；目录内仅 `recap-excerpt.script.md` / `ta-excerpt.script.md` / `yichang-excerpt.script.md` | 通过 |
| 无 `__pycache__` | `os.walk` 复检 | `NONE` | 通过 |
| 三对 profile 逐字节一致 | 模板 vs 项目 SHA256 | daily-recap 3078/3078 `True` `bd1dd4987c06`；china-industry-map 2568/2568 `True` `c60f716f72bc`；pear-ta-notes 3339/3339 `True` `d4bf46b7b099` | 通过 |
| `projects/**` 本轮零改动 | `Get-ChildItem -Recurse -File projects \| ? LastWriteTime -ge 20:05` | **NONE（零改动）**；最新 mtime 仍是第二轮的 `19:50:45` / `19:50:51` | 通过 |
| 本轮未改其他文档 | `docs/` 在 20:05 后 | 仅 `口播稿技能-验收记录.md`（20:06:55，工程师写的，**我未触碰**） | 通过 |
| 未执行 git | 全程未调用 git | — | 通过 |
| 临时目录清理 | `Remove-Item %TEMP%\koubo_qa3` | `Test-Path` → `False` | 通过 |

---

## T6 三轮缺陷计数总表

| 编号 | 级别 | 第一轮 | 第二轮 | **第三轮（最终）** | 关闭依据 |
|---|---|---|---|---|---|
| major-1 | major | 开启 | 已关闭 | **已关闭** | `--diff --stdout` 给出真实 carry 计数与四类标记，stdout id 为沿用后 id，不写盘；与 `--out` 版四项一致 |
| major-2 | major | 开启 | 已关闭 | **已关闭** | 三份真实成片稿在不带 `--skip-budget` 时 `E-BUDGET-*` 均为 0；`E-PROFILE-*` 均为 0。**注**：`voice_prompt`（77 字提示词）仍报 2 条，属产物口径差异，建议改验收口径为「真实成片稿通过」 |
| minor-a | minor | 开启 | 已关闭 | **已关闭** | 12/12 缺必填项用例全部报 `E-PROFILE-LOAD` + `E-PROFILE-INVALID` |
| minor-b | minor | 开启 | 已关闭 | **已关闭** | `requiredPhrases` 为 array 时 check rc=1（不再 rc=2 崩溃）、md2script 无 traceback 不写盘 |
| minor-c | minor | 开启 | 已关闭 | **已关闭** | 3 脚本 + 4 文档全文无 `E-SYN-EMPTY-SAY`；运行时只报 `E-SYN-PIPE` |
| minor-d | minor | 开启 | 已关闭 | **已关闭** | 三份 profile 重叠词均只报一条 `E-FORBIDDEN` |
| minor-e | minor | 开启 | 部分关闭 | **已关闭** | 前邻否定 / 后邻术语 / **后邻否定**三类豁免齐备，18/18 用例符合预期且无过度豁免 |
| NEW-minor-1 | minor | — | 开启 | **已关闭** | `_assert_hits` 18/18 通过；**宜昌真实稿 `align.json` 153 段「绝对不是起点」的 `E-ASSERT` 由 1 → 0** |
| NEW-minor-2 | minor | — | 开启 | **已关闭** | 字符串归一化为单元素数组；命中 0 条 / 未命中恰 1 条 `E-PHRASE-MISSING`（不再 4 条）+ 1 条 `W-PROFILE-COERCED` |
| NEW-minor-3 | minor | — | 开启 | **已关闭** | 三种坏 json 均 rc=2 + 磁盘字节未变 + stdout 空；`md2script.py` docstring L13/L54 与 `script-contract.md` L259 已写明 |

**最终计数：blocker 0 ／ major 0 ／ minor 0。无残留缺陷，不阻塞交付。**

---

## T7 未覆盖 / 局限（第三轮补充）

第一轮 §4 的 12 项、第二轮 R9 的 8 项未覆盖范围**全部继续有效**。本轮**补充**：

21. **未逐字节 diff `SKILL.md`**：见 T4「验证方法说明」。我未保留上一轮副本，结论基于字节增量（+284）、13 章节结构一致、§9 原有内容逐条比对、仅 L180 一处提及 `prev=none` 四项证据，**不是逐字节证明**。
22. **未穷举 `E-ASSERT` 三类豁免的词表**：`ASSERT_NEG_SUFFIXES`（不/没/未/并非/不是/算不上/谈不上/不至于）与 `ASSERT_TERM_SUFFIXES`（值/性/化/度/论/观/量）本轮各抽测若干代表，**未逐项穷举**假阳性/假阴性。例如「量化」是否被「量」后缀误豁免、「绝对度」是否被「度」误豁免，本轮未测。**这是子串 + 邻接字符方案的固有局限**，`profile-schema.md` L28 已披露「不是语义理解」。
23. **未验证豁免与 `forbidden` 的交互边界**：本轮确认「必然」在 china-industry-map 属 `forbidden` 故走 `E-FORBIDDEN`（设计行为）。但**未**验证「同一句里 `forbidden` 词与 `forbiddenAssert` 词共存」时的报数，也未验证 `screen` / `notes` 字段上的豁免是否同样生效（本轮只测 `say`）。
24. **未复验 `W-PROFILE-COERCED` 的 `inVideo` 分支**：本轮只测 `inScript` 为字符串。`inVideo` 为字符串时是否同样归一化 + 报 1 条 coerced，本轮未单独验证（实现上走同一个 `_phrase_list`，但未实测）。
25. **未复验 `W-PROFILE-COERCED` 与 `--allow-default-profile` 的组合**：字符串归一化发生在 profile 校验阶段，若 profile 同时存在其它非法项，coerced warning 是否仍保留、是否与 `W-PROFILE-DEFAULT` 并存，本轮未测。
26. **未复验 `run_selftest.py` 新增 4 条用例的断言强度**：本轮只记录 `rc=0 / Ran 40 tests / OK`，**未**逐条审阅新增用例能否真正捕获对应回归（「自测通过」不等于「自测有效」）。
27. **未复验 `E-SUB-LONG` 的 `maxSubChars` 决策**：`maxSubChars` 按要求保持 16，宜昌真实稿仍有 16/163 条 `E-SUB-LONG`、daily-recap 真实稿 1/43 条。本轮只如实记录，**未**评估「提到 21–24 / 27」或「profile note 说明」两条路线的取舍——**这是已知偏严项，不计为缺陷，但项目方若要根治需另行决策**。
28. **未复验第二轮 R9 的 13–20 项**：真实 `--prev` 跨期比对、`--partial` 分段写、`voice_prompt` 预算口径归属、新增必填项完整字段集、selftest 断言强度等，本轮按派单「不必全量重跑」**均未复验**。
29. **本轮所有用例仍为自造**，放在 `%TEMP%\koubo_qa3\` 并已清理；未在 `projects/**` 下留任何测试产物；未执行 git 命令。

---

## T8 第三轮环境记录

- Python 3.14.3；全部命令在 `D:\今日头条` 下执行；派生输出统一到 `%TEMP%\koubo_qa3\`，未落入 `examples/` 或 `projects/`
- 复验结束后复核：`projects/**` **零改动**（最新 mtime 仍停在第二轮的 19:50:45 / 19:50:51）；`examples/` 仍只有 3 个 md 且无 `script.json`；无 `__pycache__`；三对 profile 逐字节一致；`SKILL.md` 18377 字节、13 章节结构与上一轮一致
- 本轮一次预期偏差（**与被测对象无关，是我自己的预期写错**）：1b 里我把「它必然不是反转」在 china-industry-map 下期望为「不报」，实测为 `['E-FORBIDDEN']`。原因是该 profile 的 `forbidden` 含「必然」，硬禁用词不走 `E-ASSERT` 豁免——这是第二轮已验证过的设计行为，不是回归。已补测 daily-recap / pear-ta-notes（`必然` 不在 forbidden）确认两处均「不报」。
- 临时目录已清理（`Test-Path %TEMP%\koubo_qa3` → `False`）。
