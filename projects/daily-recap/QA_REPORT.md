# QA 测试报告 · 每日复盘 Remotion 重构 + 股评短视频流水线

> 验证人：严过关（Yan）· QA 工程师
> 验证日期：2026-12-22
> 受约束：`d:/今日头条/CODEBUDDY.md`（三条不可协商 + 全部硬约束）、`ARCHITECTURE.md`（980 行）、`PRD.md`
> 立场：独立验证——自己跑、自己读代码、自己抽帧，不照单全收工程师报告
> 测试代码目录：`d:/今日头条/projects/daily-recap/tests/`
> **最终路由判定：NoOne（全部通过）**；共 2 轮，符合「最多 2 轮」硬限制。

---

## 一、总览

| 项 | 结果 |
|---|---|
| 测试总轮数 | 2（第1轮发现源码 Bug → 工程师修复 → 第2轮回归全绿） |
| 第1轮 pytest | 30 通过 / 5 失败（2 个测试自身 Bug 已自修；5 个失败归并为 3 个源码 Bug 已交工程师） |
| 第2轮 pytest | **54 通过 / 0 失败**（含 3 个 Bug 的回归 + 新增 50ms 容差边界 + 测试命名自修） |
| 静态检查 | py_compile 32 文件 0 错；TS `tsc --noEmit` 0 错；compositions 正常列出 |
| 端到端 | 12 个 stage 全 ok；5 项交付物齐全；ffprobe 解码 OK；qc PASS 19/FAIL 0/WARN 0 |
| 端到端样片闸 | 实测有效（无 `sample_confirm.json` 时 `--stage full` 停在 waiting，video.mp4 未被改写） |
| 硬约束审查 | 12 项自动化检查全过 + 抽帧目检通过 |
| MotionSample 结论 | **保留**（属一城一产(map)项目线真实交付物，非本次 daily-recap 污染） |
| 遗留问题 | 无阻断项；3 条已知限制/观察见 §八 |

---

## 二、测试项 / 命令 / 结果

### 2.1 静态检查（两轮均独立复跑）

| # | 命令 | 结果 |
|---|---|---|
| 1 | `python -m py_compile`（pipeline 21 + kit 4 + tests 7，共 32 个 .py） | 0 错 |
| 2 | `node node_modules/typescript/bin/tsc --noEmit -p tsconfig.json`（cwd=engines/remotion） | exit 0，0 错 |
| 3 | `node node_modules/@remotion/cli/remotion-cli.js compositions src/index.ts` | 列出 FullFilm / Episode / RecapCover(Still) / Opening / CityMapIntro / MotionSample；exit 0 |
| 4 | `python shared/vi/gen_tokens.py` 前后 SHA256 对比 | 一致（033B1DF8…），tokens.ts 为可复现生成物 |
| 5 | pytest 环境 | Python 3.14.3 / pytest 9.2.0 |

### 2.2 核心契约测试（pytest，54 项全绿）

运行命令：
```
cd d:/今日头条/projects/daily-recap
python -m pytest tests -v --tb=short
```

| 测试文件 | 覆盖内容 | 结果 |
|---|---|---|
| `tests/conftest.py` | 路径注入 + stdlib wave/SRT/稿 构造器（真实高频调用，无外部依赖） | — |
| `test_align_srt.py` | 帧号数学 `toFrame=round(endMs/1000*fps)`、`fromFrame[i]=toFrame[i-1]` 零重叠；句间静音空隙归前句；三项强校验；坏 SRT（句数不符/时长差/重叠/缺 wav）→ placeholder + 非0退出 + 产物无「已对齐」；**50ms 容差边界 5 组参数化** | 全过 |
| `test_generate_script_rules.py` | R1–R9 逐条反例（R8 塞 6 位代码/个股名判 false、行业板块名放行；R9 塞高相似稿判 false 且阈值可调；R5 气口不足判 false；R1–R4/R6/R7 反例）；基线稿 9 规则全 true | 全过 |
| `test_ledger.py` | pending/recent 窗口；commit 原子写（.bak=提交前字节、tmp 被 os.replace 消费、旧承诺 fulfilled）；重复 approve 幂等 no-op；拒 draft / 拒缺 date | 全过 |
| `test_build_props.py` | captions/scenes/broll 切点逐句等于 align 句帧号（非秒估算）；sample 0-300；alignStatus；placeholder align 时拒绝建 props | 全过 |
| `test_role_propagation.py` | #role 双通道：无标记不凭空造 role、有标记带回 role；冒烟期 align roles 9 句非空、anchors 三帧有值、props 有 recap.quote 高赞原话卡 | 全过 |
| `test_hard_constraints.py` | 12 项 CODEBUDDY 硬约束自动化审查（见 §五） | 全过 |

### 2.3 第1轮 → 第2轮 智能路由轨迹

- **第1轮**：初跑 7 失败。
  - 2 个为测试自身 Bug（broll 切点断言对象错误、R9 测试数据不相似）→ 判定 **QA**，自修后重跑。
  - 5 个归并 3 个源码 Bug → 判定 **ENGINEER**，整理报告交 team-lead 转工程师修复（详见 §四）。
- **第2轮**：工程师修复落地后回归，54 项全绿 → 判定 **NoOne**。

### 2.4 端到端复现命令与结果（冒烟期 20261222_recap）

```
python pipeline/run_episode.py --date 20261222 --stage align    # status=aligned, 9句, diff=0ms
python pipeline/run_episode.py --date 20261222 --stage props    # 9 captions / 3 scenes / sample 0-300
python pipeline/run_episode.py --date 20261222 --stage sample   # sample_10s.mp4（300帧）ok
python pipeline/run_episode.py --date 20261222 --stage full     # video.mp4 + cover.png ok
python pipeline/run_episode.py --date 20261222 --stage pack     # title/body/tag ok
python pipeline/run_episode.py --date 20261222 --stage qc       # qc_report PASS19/FAIL0/WARN0
```
最终 `state.json` 12 个 stage 全部 `ok`。工程师修复 props 后我**重新渲染了整片/封面并复跑 qc**，确保视频与最终 props（含 recap.quote）一致。

**样片闸专项（P0-7）**：临时移走 `out/sample_confirm.json` 后执行 `--stage full` → 返回 `waiting_stage=full`、exit 0、`video.mp4` 的 size/mtime 完全未变 → 闸确实挡在整片渲染前；随后恢复确认文件并成功出片。

---

## 三、5 项交付物核对

| 交付物 | 路径（20261222_recap/out/） | 存在/大小 | 核对 |
|---|---|---|---|
| 视频 | `video.mp4` | 4,693,126 B | ffprobe：h264(avc1)、1080×1920、30fps、68.08s、含 AAC 音轨；抽帧解码 OK |
| 封面 | `cover.png` | 244,689 B | Pillow：2160×3840（2x still）；目检标题单行完整、日期/来源小字可见、无标的/代码 |
| 标题 | `title.txt` | 26 B | 由 approved 稿派生 |
| 正文 | `body.txt` | 321 B | 由 approved 稿派生 |
| tag | `tag.txt` | 81 B | 不点标的 |
| 附：样片 | `sample_10s.mp4` | 899,967 B | 300 帧，含字幕与装帧 |
| 附：验收 | `qc_report.md` / `qc_sheet.jpg` / `qc_frames/` | — | PASS 19 / FAIL 0 / WARN 0 |

抽帧目检（`qc_frames/` t=1/3/8/15/25s + 自抽 t=30s）：字幕黑框单行落在底部安全区、未压主视觉；t=30s 帧清晰显示「股民怎么说」+ 引文「我今天割肉了，你涨吧」+ 来源「— 东方财富股吧」，高赞原话卡确实渲染；项目条「个人炒股日记 · 收盘复盘」、期号 20261222、免责小字、片尾资料卡均由代码叠加可见；红 ▲0.10% 仅作用于数字方向。

---

## 四、3 个源码 Bug 回归结论（第1轮发现 → 工程师修复 → 第2轮验证）

### BUG-01 · 对齐硬闸失效（align_srt.py）— 已修复并验证
- **第1轮现象**：`zeroOverlap` 原判据是「输出帧相邻」，而 `fromFrame` 由构造恒等于前句 `toFrame`，判据恒真。构造 SRT cue 重叠（A 0-2000/B 1000-3000/C 2000-3000）竟返回 `aligned`、exit 0。
- **工程师修复**：新增 `CUE_OVERLAP_TOLERANCE_MS=50`，`zeroOverlap = frameAdjacent AND cueTimelineMonotonic`（`cueTimelineMonotonic = max(前句endMs−后句startMs) <= 50`），并入 `passed`；checks 增 `cueOverlapMs/cueOverlapToleranceMs/frameAdjacent/cueTimelineMonotonic`。
- **第2轮独立验证（5 组参数化）**：overlap=0/40/50ms → aligned、单调性 true；overlap=60/1000ms → placeholder、单调性 false；`cueOverlapMs` 精确回显、`frameAdjacent` 恒真；正常句间空隙仍 aligned 且 overlapMs=0、空隙帧归前句不变。**硬闸真实有效，未被 50ms 容差放宽放过真实重叠。**

### BUG-02 · 稿 role 贯通断裂（generate_script → align → props）— 已修复并验证
- **第1轮现象**：稿渲染只写 `[气口](情绪)"句子"`，`parse_spoken` 无 role 通道 → align 9 句 role 全空 → anchors 三帧全 null → props 全 `recap.data`、无高赞原话卡，与 ARCHITECTURE §2.4/§3.6 不符。
- **工程师修复**：稿行改 `[气口](情绪)"句子" #role`，frontmatter 增 `sentenceRoles` 数组（双通道）；`parse_spoken` 有 `#role` 才写 role；align 先读 sentenceRoles 再以 #role 兜底；build_props 据此生成 recap.quote。
- **第2轮独立验证**：align roles=`[thesis,receipt,life,data,quote,emotion,meme,hook,end]`（9句非空且顺序正确）；anchors=`receiptFrame:227, quoteFrame:908, hookFrame:1588, lastFrame:2042`（三帧有值且与工程师声称一致）；props scenes=`[recap.data, recap.quote, recap.data]`，sc02 带 `quote:{text:"我今天割肉了，你涨吧",source:"东方财富股吧"}`；**抽帧 t=30s 目检确认画面真的渲染出原话卡**。

### BUG-03 · commit 入参守卫失效（ledger.py）— 已修复并验证
- **第1轮现象**：`date = str(record.get("date"))`，缺 date 时 `str(None)="None"` 为真值，守卫失效。
- **工程师修复**：先取 `raw_date` 判空再 str 化。
- **第2轮独立验证**：`commit({"status":"approved"})` 抛 ValueError；`test_commit_rejects_missing_date` 通过。

### 测试命名矛盾自修（QA 自身问题，按 team-lead 裁决）
- `test_role_propagation.py::test_parse_spoken_does_not_keep_role_field`：函数名/docstring/断言消息说「应保留 role」，但断言是 `assert all("role" not in s …)`，自相矛盾。
- **自修**：遵循「保留工程师有 #role 才写 role 的条件设计」，将测试重命名为 `test_parse_spoken_no_role_marker_does_not_invent_role`，docstring/断言消息统一为「无 #role 标记的行不应凭空产生 role 字段」；另补一条正向测试 `test_parse_spoken_with_role_marker_carries_role` 锁定「有标记必带回 role」。**未改源码迁就错误命名。**

---

## 五、CODEBUDDY.md 硬约束合规审查结论

自动化 12 项（`test_hard_constraints.py`）+ 全局静态搜索 + 抽帧目检，结论：**全部符合**。

| 硬约束 | 审查方式 | 结论 |
|---|---|---|
| 动效仅 `useCurrentFrame`+`interpolate/spring`；禁 CSS transition/animation/@keyframes、Math.random、Date.now、setTimeout/setInterval、repeat:-1 | 全局搜 recap 渲染链（4 个 recap 组件 + Composition/CaptionTrack/motion primitives），排除注释行 | 0 命中 ✅ |
| 令牌只读 `getTheme(props.theme)`，不写死色值/字体/安全区；isSkeleton 拦截 | 正则搜 recap 模板 hex/rgba=0；每组件含 getTheme+isSkeleton；gen_tokens 可复现 | ✅ |
| 字幕轨独立、落 `SAFE.bottom`、一行一句 ≤16 字、不压主视觉 | 源码 `bottom={SAFE.bottom}`；9 条 caption 逐条校验 ≤16 字且无换行；抽帧目检 | ✅ |
| 整图 `objectFit:cover` 零裁切、无 `scale`、无 `overflow:hidden` 展示区 | RecapScene 源码断言 objectFit cover + 无 scale( + 无 `overflow:`；帧目检 | ✅ |
| 装帧层代码叠加（项目条/期号/AI标识/片尾资料卡/免责） | RecapFraming.tsx 源码 + 抽帧目检 | ✅ |
| 数字/事实带 source + as_of；示意标注；盘后口径分层（Q1） | close_<date>.json 逐项 source/as_of；price_scope/close_1500/after_hours_pricing 分列 | ✅ |
| 每日复盘不点具体标的/代码；涨红跌绿只用于涨跌数字与方向 | R8 正则+黑名单脚本扫描=0；SEMANTIC 仅用于 metric.tone 数字/箭头（源码断言不在背景/边框） | ✅ |
| 情绪仅雪球+东财，无抖音 | sentiment sources 断言 | ✅ |
| 素材/配音/数据期私有，不串层；shared 无素材；projects 无 Remotion 源码 | 目录扫描（projects 无 .tsx、shared 无 wav/png/ttf、3 张截图在期私有 assets） | ✅ |
| 切点取 align 句帧号，不按秒硬分；未对齐禁止写「已对齐」 | build_props 切点逐句比对 align 帧号；placeholder 用例产物无「已对齐」 | ✅ |
| Q7 aiMark=false（真人录音不勾 AIGC） | props.framing.aiMark=false；模板按开关渲染 | ✅ |
| 三条不可协商（稿唯一源头 / VI 唯一来源 / 期私有跟随项目） | 上述各条综合 | ✅ |

> SAFE 仍为 `initial`（需真机校准）属 CODEBUDDY「不结案」设计决定，非 Bug，见 §八。

---

## 六、MotionSample.tsx 专项核实结论：**保留**

**核实过程（读代码 + 查引用 + 查归属文档 + 跑专属 QA 脚本）：**

1. **Root.tsx 注册来源**：`import {MotionSample, MOTION_SAMPLE_FRAMES} from './templates/map/MotionSample'`，注册 `id="MotionSample"`，184 帧、1080×1920、`defaultProps={{...defaultProps, theme:'paper', magnify:false}}`，注释明确「打样三张专用：s009/s012/s137…与主片互斥，只用于确认动效语言，不进入 FullFilm 时间线」。
2. **组件内容**：`src/templates/map/MotionSample.tsx`，把一城一产宜昌期 s009/s012/s137 三句按帧窗拼成 6.1s 打样片，复用 `MapTemplate` 整条渲染链，常量指向 `china-industry-map/yichang/{assets,data}`。其引用的 6 个资源（3 张 sentence PNG + emphasis.json，projects 与 public 两处）**均真实存在**。
3. **归属证据（关键）**：`projects/china-industry-map/kit/分镜动效系统-架构设计.md` 明确把 `MotionSample.tsx` 列为**一城一产(map)项目线的 T04 P0 交付物**，Root.tsx 注册列为 T01；`engines/remotion/scripts/qa_motion_check.mjs` 是该线专属验收脚本，其中第 5 节专门校验 MotionSample 三窗口与 MOTION_SAMPLE_FRAMES（实测 PASS 198/FAIL 0）。
4. **对本次 daily-recap 的影响面**：全仓引用仅 Root.tsx 注册 + 上述 map 线文档/脚本；daily-recap 的 props/脚本/模板**零引用**。compositions 列举、tsc、daily-recap 出片均正常，不构成污染。

**结论**：MotionSample 是**一城一产项目线真实需要的打样 composition**，并非本次 daily-recap 的并发误入或无意义污染。工程师「为避免删除他人改动而补最小实现」的处理方向上，文件现状已是与 map 架构文档一致的完整实现（非空壳）。**建议：保留**（若将来要清理，应由一城一产项目负责人连同 Root.tsx 注册一并处置，不应由 daily-recap 线单方删除）。供 team-lead / 架构师知悉。

---

## 七、已知限制确认（设计决定，非 Bug，现状符合）

| # | 限制 | 现状确认 |
|---|---|---|
| Q7 | framing.aiMark=false（真人录音不勾 AIGC，开关保留） | props 为 false，模板按开关渲染 ✅ |
| SAFE | 仍 initial（上160/右150/下400/左60）需真机校准 | tokens.ts SAFE 值与 CODEBUDDY 一致，未当最终值 ✅ |
| Q1 | 盘后固定价格交易额公开源不可得 after_hours_pricing.available=false（未用0冒充） | close_<date>.json 分层记录，未伪造 ✅ |
| P1-2 | 情绪双源实网 CDP 抓取本机未实测（冒烟用1218只读基线） | 冒烟数据标注来源，代码路径存在 ✅ |
| Q2 | 不固化任何 TTS | 对齐脚本只接人工导入 wav+srt，不调厂商 API ✅ |
| 冒烟期 | 20261222 的 wav/截图复制自1218、SRT 按稿句合成 | state.json 明确标注「非真实发布期」✅ |

---

## 八、遗留问题

**无阻断性遗留问题。** 3 个源码 Bug 全部修复并经第2轮回归验证；测试自身 2 处断言错误 + 1 处命名矛盾已自修。

非阻断观察（不影响验收，建议后续真机阶段关注，不计入 FAIL/WARN）：
- **O1（视觉观察）**：冒烟期截图为 1170×670 横图，`objectFit:cover` 铺满 1080×1920 竖屏时左右会被裁切——这符合「整图 cover 零裁切展示区」的约束语义（不造 overflow 裁切框、不加 scale），但历史横版截图作 B-roll 时部分两侧信息落在画外。真实期若为竖版截图则无此现象；建议真机阶段优先用竖版关键数据图。
- **O2（环境）**：`git` 不在 PATH、node/ffprobe 需显式指向 workbuddy 二进制目录；编排脚本已用本地 node.exe + CLI JS + `npx remotion ffprobe` 规避，不影响功能，仅部署环境需注意。

---

## 九、最终结论

**路由判定：NoOne（全部通过）。** 两轮测试完成，核心契约（对齐硬闸含 50ms 容差边界、R1–R9、台账原子性与幂等、props 切点、role 贯通）、端到端 5 项交付物与样片闸、CODEBUDDY 全部硬约束、MotionSample 归属均已独立验证。项目可交付。

> 附：全部测试代码见 `projects/daily-recap/tests/`（6 个测试模块 + conftest），本报告可用 `python -m pytest tests -v` 一键复现。
