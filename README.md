# 今日头条 · 视频工作台

> **口播稿是唯一源头，画面从稿长出来。**
> 项目制的财经 / 商业短视频制作工作台：数据拉取、口播定稿、素材需求、对齐、打板、渲染交付，全部围绕一份稿展开。
> 视觉由 `shared/vi/themes.json` 的令牌决定「穿什么」，不决定「画什么」；素材、配音、数据一律期私有。

`CODEBUDDY.md` 是本仓库的**唯一约束入口**，动手前先读它。本 README 只负责让人快速看懂结构、跑通流程。

---

## 一、仓库里有什么

| 目录 | 层级 | 作用 |
| --- | --- | --- |
| `CODEBUDDY.md` | 约束层 | 唯一约束入口：分层、硬约束、内容判据、合规词表 |
| `shared/` | ① 公用层 | 只放规则：`vi/` VI 令牌、`explainer/` 信息图版式契约、`schema/` 素材需求单契约与提示词模板 |
| `engines/remotion/` | ① 公用引擎 | 两个项目共用。`templates/{recap,map}/`、`src/explainer/` 8 个版式、`src/components/`、`scripts/sync_assets.py` |
| `projects/<项目>/` | ② 项目层 | `project.json` 项目身份 + `kit/` 项目级共用（简报、稿规则、跨期台账） |
| `projects/<项目>/episodes/<期>/` | ③ 期层 | 期私有，绝不共用：`assets/` 素材、`data/` 快照与产物、`out/` 成片与验收、`props.json` 渲染入参 |
| `pipeline/` | 工具层 | 拉取、截图、对齐、建 props、渲染、编排、质检等阶段脚本（路径统一在 `config/paths.py`） |
| `output/` | 人看副本 | `voice_prompt_<日期>.md` 等可直接拿去配音的稿 |
| `apps/` `docs/` `references/` `archive/` | 外围 | 独立工具、规范文档、参考素材、归档 |

**当前项目**（`CODEBUDDY.md` 的项目表登记了前两个，其余为已落地的新项目）：

| 项目 | 目录 | 分期方式 | 主题 / 模板 |
| --- | --- | --- | --- |
| 每日复盘 | `projects/daily-recap/` | 按日期 `<YYYYMMDD>_recap` | `amber` / `recap` |
| 中国产业电子地图册（一城一产） | `projects/china-industry-map/` | 按地区，如 `yichang` | `paper` / `map` |
| 商业评论 | `projects/general-commentary/` | 按日期 + slug，如 `20261223-zhuimi-yuhao` | `paper` / `commentary` |
| 梨子的技术笔记 | `projects/pear-ta-notes/` | 按日期 + slug | `terminal` / `ta` |
| Vibe Coding 知识大赏 | `projects/vibe-knowledge/` | 按日期 + slug，如 `20261224-xingfuzhe-tuirang` | `paper` / `explainer` |
| Web Coding 知识大赏 | `projects/web-coding-awards/` | 按日期 + slug | `amber-noir` / `a6-amber-noir` |

**知识大赏两个项目、同一选题，A6 有两版，别混用**：

- **`web-coding-awards`（真 A6）**：`A6 · Amber Noir / 暖金暗影风`，风格契约来自 `doorlessai/stickman-video-director · references/amber-noir.md`（MIT）。16:9 / 30 秒 / 4 clip，逐镜首帧引导 + 独立中文旁白。第 01 期《让开半步》讲幸福者退让原则：`data/storyboard.json` 分镜表、`data/director_proposal.md` 导演提案与旁白逐字稿、`data/facts.md` 事实台账、`data/prompts/first_frame_and_motion.md` 可直接粘进生图/Flow 的逐镜提示词、`assets/first_frames/` 4 张去水印首帧、`kit/make_animatic.py` 合成 30 秒 animatic。发布在[A6 样片页](https://carrychonglee.github.io/vibecoding-live-board/sample/a6/)。
- **`vibe-knowledge`（自建场景卡）**：技能市场与公开 44 套风格库里都没有名为「火柴人 Skill」且编号为 A6 的既有定义，这一版把口述诉求落成自有 `id: A6` 场景卡，走「画给你看：手 + 笔」手法，9:16 竖版 6 张手帧 + 9.6 秒样片。`data/scenes.json` 定义视觉锚点与字幕/节奏，`kit/prepare_frames.py` 去水印统一 1080×1920，`kit/make_sample.py` 合成样片。发布在[手帧样片页](https://carrychonglee.github.io/vibecoding-live-board/sample/)。

**A6 三版样片，默认播动态版**：

- `kit/make_animated.py` → **12 秒代码逐帧动画（当前默认）**：288 帧由代码按 `画面 = f(t)` 绘制，无随机、无时钟、无外部视频模型。角色简笔骨骼动画，4 段各有动作（迎面撞上 / 抬手收回 / 侧身让半步 / 推门暖光铺地），保留 8 字幕卡点、琥珀激活词、常驻标题与出处小字。这是「代码逐帧成片」的原生形态，人物真的在动。
- `kit/make_animatic.py --fast` → 12 秒快剪 animatic（4 镜 × 3s、8 字幕卡点、推近 1.00→1.12、硬切闪白）
- `kit/make_animatic.py` → 30 秒原版 animatic（4 镜 7.2–8.0s、4 字幕）

后两版是「首帧图 + 相机推近」，人物不动，只作节奏与镜头顺序对照；三版旁白逐字内容与风格契约完全一致。

### 第 02 期《降维匹配》（`episodes/20261224-jiangwei-pipei/`）

形态换成**无旁白、纯卡点**：32 秒 / 120 BPM / 64 拍，每 0.5 秒一个视觉事件，画面（`画面 = f(t)`）与音轨（numpy 合成 kick/hat/bass/换幕 impact）全部代码生成，无随机漂移、无外部视频或音乐模型、无人声。不演剧情，画概念本身——两条品类区间尺、价格光点、层级翻转、结论卡。

- `data/beatmap.json`：6 幕 × 64 拍卡点表，与音轨换幕点严格对齐
- `data/facts.md`：Hsee 1998 评估性假说台账；不放样本量与均值，联合评价反转、2023 复现局限、「举例」标注全部进片
- `kit/make_jiangwei_v4.py`（**当前默认版 · 逐幕严格复刻**）：按原片逐秒抽帧实测的版式骨架重绘——每幕框结构（单卡/双列/无框）、字号、坐标、颜色、小人形态（实心发光点 + 半圆拱）、对话气泡、X 叉号、两行小字字幕、品类区间滑块全部落位。修掉 v3 的大字加粗、重复文字、自创幕内容、双卡替单卡与小字糊成色块
- `kit/make_jiangwei_v3.py`（v3 复刻初版）：720×960 竖版 / 52 秒，逐帧复刻视频号「Kumi拆解人性」那套视觉——黑底 + 四角青绿发光点、顶部两行常驻发光标题、左上金框标签、极简发光细线图标、发光描边卡、品类区间滑块、底部琥珀橙发光字幕每 2 秒卡点。复刻依据写在 `data/visual_spec.md`（从原片逐秒拆解），可当后续各期通用模板
- `kit/make_jiangwei_v2.py`（v2 浅色实验界面）：按参考片视觉重做——米白纸底 + 墨黑大字 + 金黄单一强调、一屏一个实验界面卡、扁平矢量具象物（大衣/围巾/手表/巧克力/礼盒/金币）、字重分层、出处集中片尾、元素级弹入不做整屏闪白
- `kit/make_jiangwei.py`：v1 暗色对照版（深梅紫 + 抽象品类区间尺），音轨、卡点表、事实台账与 v2 完全相同
- 四版带音成片都发布在[看板样片页](https://carrychonglee.github.io/vibecoding-live-board/sample/jiangwei/)；MP4 按 `.gitignore` 不入库

音轨是**程序化电子节拍，不是成品 BGM**：视觉已按 120 BPM 对齐，后续可直接替换成真人编曲音轨。

两版样片都**无配音、无 BGM**：真视频需 Veo/Flow 逐镜生视频 + Puck 中文 TTS + SFX 混音，成片 MP4 按 `.gitignore` 不入库。`CODEBUDDY.md` 的项目表暂只登记前两个财经/产业项目，这 4 个新项目尚未进约束层表格，后续统一时补。

---

## 二、流水线

```
取数 → 简报 → 定稿(口播稿) → 素材需求 → 对齐 → 打板 → 交付
pull   brief   script/approve   material   align   broll/sample   full/pack/qc
```

编排器 `pipeline/run_episode.py` 把阶段串起来，状态写期私有 `state.json`：

```bash
# 跑全流程（--retry 从首个未完成段续跑）
python pipeline/run_episode.py --date 20261224 --stage all

# 单跑一个阶段
python pipeline/run_episode.py --date 20261224 --stage material
```

**三条不可协商**：切点只取 SRT/`align.json` 的句帧号，不按秒硬分、不按字数配额；VI 令牌全项目共用、模板只读 `getTheme(props.theme)`；素材与配音跟着期走，`shared/` 不放任何素材文件。

---

## 三、素材需求单系统（定稿之后、打板之前）

解决「这一句需要什么画面」：可追溯、可分级风险、可执行，而不是每次现搜。产物是**需求**，不是素材本身——不下载、不渲染、不写帧号。

| 文件 | 作用 |
| --- | --- |
| `shared/schema/material-needs.schema.json` | 契约（JSON Schema 2020-12，注释写在 `description` / `$comment`） |
| `shared/schema/extract_material_needs.prompt.md` | 可喂给 AI 的提示词模板，`RULE_TABLE` 与脚本一一对应 |
| `pipeline/extract_material_needs.py` | 规则引擎：句卡 → `<期>/data/material_needs.json` |
| `pipeline/fetch_material_assets.py` | 按来源登记抓素材、期私有落盘、回写需求单 evidence/status、出报告 |
| `<期>/data/material_sources_<date>.json` | 来源登记：`publisher + url + asOf` 三要素、授权口径、受阻原因 |
| `<期>/data/material_fetch_report_<date>.md` | 抓取报告（人看） |

```bash
# 1) 从已定稿的稿拆需求（自动找 assets/script_<date>.md，回退 output/voice_prompt_<date>.md）
python pipeline/extract_material_needs.py projects/daily-recap/episodes/20261224_recap

# 2) 按来源登记抓素材并回写状态
python pipeline/fetch_material_assets.py projects/daily-recap/episodes/20261224_recap
```

**需求单长什么样**：一期一份，`needs[]` 每条带 `id`（`MN-<日期>-<句序>-<句内序号>`）、`cue`（句 ID / 序号 / 原文逐字复制）、`type`（事实证据 / 概念解释 / 情绪节奏空镜 / 人物品牌 / 自己拍）、`subtype`、按优先级的 `sources[]`、`risk`（低/中/高 + 为什么 + 规避）、`mustSelfProduce`、`allowPlaceholder`、`status`（待找 / 已找到 / 已生成 / 放弃）、`evidence`、`rule`（哪条规则、命中词）、`downstream`（brollInterface / remotionScene / 帧号留 null）。

**规则表**（脚本与提示词模板同版 `material-rules/1.0`，每句最多 2 条需求）：

| 规则 | 触发 | 输出 | 风险 |
| --- | --- | --- | --- |
| M4 | 具名公司 / 人物 / 产品 | 人物品牌 · 官方 press kit | 高 |
| M1 | 指数 / 点位 / 涨跌 / 成交额 / 家数 / 均线 | 事实证据 · 盘面截图 | 低 |
| M2 | 机制 / 结构 / 算账 | 概念解释 · 自研 MG | 低 |
| M5 | 发布 / 标准 / 指南 / 定价 | 事实证据 · 官方文件 | 中 |
| M6 | 板块 / 行业 / 资金 | 事实证据 · 盘面截图 | 中 |
| M3 | 情绪共情 / 气口停顿 | 情绪节奏空镜 · 通用 B-roll | 中 |
| M7 | 回执 / 下期钩子 | 概念解释 · 时间线 | 低 |
| M8 | 兜底占位 | 通用 B-roll，交人工复核 | 中 |

`sources[].channel` 优先复用仓库里**已跑通、已视觉核准、无个股名**的界面：`breadth / industry_rank / concept_rank / flow_rank`（`pipeline/broll_interfaces.py`）、`s01…s05_baidu_*`（`pipeline/capture_screenshots.py`）、`close_snapshot`（`pipeline/pull_close.py`）、`remotion_explainer`（`engines/remotion/src/explainer/spec.ts` 的 8 个 kind）。其余渠道为官方 press kit / 授权新闻源 / 官方文件 / 空镜授权库 / 自拍 / 自研重绘。

---

## 四、主编台看板

**https://carrychonglee.github.io/vibecoding-live-board/**

独立的静态站仓库 `CarryChongLee/vibecoding-live-board`：项目分组 → 按期查看 → 六个页签（写稿输入 / 口播稿 / **素材** / 分镜 / 视频 / 台账）+ 六段流水线状态灯。移动优先、零框架零构建、单 HTML 内嵌数据。

「素材」页对应 `material` 阶段：按句分组查看需求、按类型筛选、标记状态（存本机浏览器）、一键复制「去哪里找」工单；已核来源与落盘件数直接显示在卡片上。看板是**只读呈现**，状态回写与素材上传需在本仓库脚本或人工流程里完成。

---

## 五、数据口径与合规

财经口播的硬约束，写稿、拆需求、截图、渲染四道都要过：

1. **不点具体 A 股个股名称 / 6 位代码**做投资指向；板块名与行业名允许，但只作事实叙述。
2. 数字 / 事实带 `source + as_of`；15:00 连续竞价收盘优先，15:05–15:30 盘后固定价格交易单列；`amt_total` 若为「指数成交额之和」回退值**作废**；两套口径不混用、不互相印证。
3. 新闻画面与官方文件必须能标 `publisher + url + asOf`；未取得就留空，**禁止编造 URL 或机构名**；央媒配图与媒体图表默认「需授权登记，不可商用」，落盘仅作参考件。
4. 具名人物 / 公司 / 商标一律高风险，优先官方 press kit；拿不到就自研重绘并标「叙事示意，非统计口径」，不得裁切成误导性背书。
5. 涨红跌绿只用于涨跌数字与方向；示意画面标 AIGC 与「叙事示意，非统计口径」，标识只在起始画面右下角一次。
6. 合规词表沿用 `projects/daily-recap/kit/script_rules.json` 与 `CODEBUDDY.md`：不写「崩 / 完了 / 退潮 / 割肉 / 没救 / 快跑」，不唱衰、不劝退、不嘲讽散户。
7. 占位一律标「占位·不可发布」，成片前替换或登记「放弃」并写原因；跨期时间线只画已发生事实，不画预测。

**稿的审批闸**：`projects/daily-recap/kit/generate_script.py --approve` 校验 R1–R9 全过才置 `approved` 并原子提交 `ledger.json`。当数据源客观不可得（如情绪采集需 Windows + Edge CDP）时走**人工豁免**：

```bash
python projects/daily-recap/kit/generate_script.py 20261224 --approve \
  --waive R3 --waive-note "采集需 win32api + Edge CDP 9222，不编股民原话"
```

豁免规则在 `rule_check` 里仍为 `false`，另记 `waivers`（理由、审批人、时间）写进 frontmatter——可追溯，不伪造数据。

---

## 六、环境依赖与已知边界

- **Python 3.12+**；Remotion 渲染需 Node 与 `engines/remotion/node_modules`。
- `pipeline/capture_screenshots.py`、`pull_sentiment.py` 依赖 `win32api` / Edge 调试端口 9222，需在**本机 Windows** 执行；Linux 沙盒跑不了，对应需求单会标「受阻」并保留快照或占位。
- 东财 / 乐咕 / 百度财经等源在部分网络环境被出口策略 403 挡；此时不编盘面数字，用 `close_<date>.json` 快照与已核收评口径补录并逐条标源。
- 成片 MP4 与配音 WAV **不在仓库里**（`.gitignore` 排除大媒体）；验收报告引用的是本机路径，需人工导入 `assets/voice.wav` + `voice.srt` 才能跑 `align_srt.py`。
- voice-prompt 是**长句卡**，SRT / `align.json` 是**短 cue**：素材需求单的 `cue.index` 对齐长句卡序号，下游帧号回填要按 `cue.text` 前缀映射，别直接当 SRT 序号用。
- `engines/hyperframes/` 旧线已退役，历史只读保留；`apps/douyin_dashboard/` 是独立工具。
- 第三方素材（新闻配图、媒体图表、官方 press kit）授权另行登记，本仓库开源不等于这些素材可商用。

---

## 七、外部参考复现 · Flash 式动态分镜

把用户提供的《公开承诺》25 镜分镜总览（外部参考，1920×1080 / 30fps / 60.50s 成片的场景切点代表帧）复现成**会动的**分镜，验证「不用文生视频也能让位图动起来」：

- `references/gongkai-chengno/shot_spec.json`：25 镜 a–b 切点、字幕、动效 kind、region 归一化矩形；注明原片与拼版不入库
- `pipeline/make_dynamic_storyboard.py`：从总览图 5×5 网格裁出 25 张代表帧当舞台位图，输出 960×540 / 24fps / 60.50s / 1452 帧带音成片
- 发布在[动态分镜复现页](https://carrychonglee.github.io/vibecoding-live-board/sample/gongkai/)，主编台顶栏有入口

**实现 = 没有 Flash 的 Flash**：时间轴播放头 → 关键帧 `ease(u)` 插值 → **对象实例层** → 遮罩 hole 做区域压暗与句首 ≤6 帧揭示 → 星尘元件相位横移与明灭 → 光晕节拍呼吸 → 切点短转场 → 离线算完每帧再烘焙 H.264。装帧层（左上「人性定律◆第十一期」、右上「十月Archive」）与代表帧内嵌字幕常驻不动，对象层只读像素、不新增文字。舞台动效 `pushIn / slowPush / reveal / dim / draw / flow / glowPulse / colorShift / frame` 与 `engines/remotion/src/motion/` 的 `EmphasisStage` 六种 `MotionKind` 同构。

**人物与小物件是独立动的**，不是整帧推近：`shot_spec.json` 每镜带 `objects`（共 48 对象 / 81 实例），`render_objects()` 按 region 抠出软边实例 → `heal()` 局部模糊补背景消除残影 → 逐实例做 `sway / bob / drift / fall / flip / glow / orbit / reveal` → 贴回。沙发剪影微侧身、日历翻页、纸片下落旋转、kWh 表盘绕圈、窗格依次亮、串灯与蜡烛明灭、三脚架相机轻晃、门局部生长、群像分 stagger 摆动。两阶段「先全抠出再统一贴回」保证 region 重叠不互相抹掉，`tiles` 内侧不羽化避免拼接暗缝。

**位图无图层的对策**取自 `projects/china-industry-map/kit/分镜动效系统-架构设计.md` Q1 裁决：矩形分区 + 遮罩 hole，不依赖分层图；局部裁剪层 ≤1.06 倍（Q3）。音轨为克制的程序化 120 BPM 节拍，只为让卡点可见，可替换。

抽样 75 对镜内相邻帧，74 对存在像素变化（平均差 1.262），1 对接近静止（相位节点）；S10 电表区帧差为区外 3.2 倍、S16 人物区 4.5 倍，证明动的是局部实例而非整帧。

### S01 全镜逐帧校正（69 帧 · 修正版）

> 上版只基于 0.000–0.300s 的 10 帧，把低频慢动误判为静止。用户补齐 69 帧后结论全部修正，旧诊断 `s01_frame_analysis.md` 已标注为误判样本，**勿再引用**。

- **人物确实在动**：头部剪影质心 x 呈 0.4s 周期锯齿（峰峰 3.00px）、暗像素数同周期 2300→2650，头 y 慢漂移 +0.79px，背轮廓线均值 6.7→3.1 且含非刚体转头/肩线变化；幅度 1–3px，克制卡拍
- **统一 0.4s 节拍**：日历 20→21→22→23→24→25 共 6 次翻页、人物周期微动、便签 stagger 飘落同拍
- **字幕会换句**：0.1s 淡入「答应了却一直拖？」→ 1.4s 过渡 → 1.5s「让他不好意思反悔」
- **光色非全静止**：台灯/光柱区 123.0→133.7 渐亮、人物区 38.1→30.6 渐暗（局部对比度渐变）；真正不动的只有墙、窗帘、柜子、沙发、右上「十月Archive」

完整诊断 `references/gongkai-chengno/s01_full_analysis.md`；23 点关键帧曲线 `s01_person_track.json`；引擎 `pipeline/make_s01_full_replica.py` 用曲线**线性插值驱动独立人物精灵**（Flash 关键帧档，非解析正弦，软边羽化按 2.4 倍标定补偿）。产物 `out/s01_full_contact.png`（23 点对照）与 `out/s01_full_replica_2s.mp4`（69 帧成片）发布在[动态分镜页](https://carrychonglee.github.io/vibecoding-live-board/sample/gongkai/)。

验证：头 x 质心相关 **0.973**（峰峰 2.22 / 原 3.00）、暗像素数相关 **0.969**、头 y 漂移 +0.21 / 原 +0.80、累计差图相关 0.442。`shot_spec.json` 的 `S01.replica` 已升级为 v2，`replicaSyntax` 增 `keyframeTrack` 与 `beat`。

**边界**：规律级复刻非像素级还原；25 镜成片 `gongkai_dynamic_60s.mp4` 仍是区域块近似版。

### S01 双引擎对比（numpy vs Blender 3.0.1）

把同一套 S01 语法搬进 Blender 做了对照：两版共用 `out/s01_blender/sprites/` 17 张 sprite、`scene_spec.json` 场景规格、`s01_person_track.json` 23 点关键帧曲线与同一条音轨，唯一变量是合成器。

- `pipeline/make_s01_blender_assets.py`：导出 sprite 与场景规格
- `pipeline/make_s01_blender.py`：`xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P`，**20 Object / 11 Collection / 40 F-Curve / 757 关键帧**，Collection=图层、Object=元件、`keyframe_insert()`=补间；F-Curve 用 LINEAR 保 0.4s 锯齿、CONSTANT 管日历状态帧，字幕走材质 Value 节点 alpha 关键帧。EEVEE 8 samples，无灯光/Cycles/物理模拟，70 帧 48.7s（0.531s/帧）
- `pipeline/s01_compare_engines.py`：8 时间点三行拼版 + 量化指标

**结果**：头部质心 x 相关 numpy **0.973** / Blender 0.944；累计差图相关 numpy 0.442 / Blender **0.484**；平均绝对差 7.65 / 10.18。像素贴合 numpy 略胜（PIL 无二次采样），但"哪里在动"的分布 Blender 更准，且图层/曲线/相机都是可编辑原生对象，差距全在采样插值、色彩管理与位移标定这些可调参数上。此前为绕开位图无图层造的 `heal()`、软边羽化 + 2.4 倍位移补偿、tiles 消暗缝、手算 `f(t)`，在 Blender 里全是原生能力。

详见 `references/gongkai-chengno/s01_blender_compare.md` 与[对比页](https://carrychonglee.github.io/vibecoding-live-board/sample/gongkai/s01/compare.html)。

**边界**：需 `xvfb-run`（无 X 直连会 SIGABRT）；便携安装缺 OCIO 回退 `Standard` 导致偏亮；两版均为规律级复刻。

### Blender 骨骼角色动画（走路 + 抬手挥手）

针对「前几版是图层在动，不是角色在动」做的原理验证：`pipeline/make_blender_walk.py` 用 **11 根 edit_bone + 3554 顶点连续网格 + ARMATURE 蒙皮形变**，走路=髋/膝/踝关节旋转，抬手=肩/肘旋转；44 F-Curve / 5280 关键帧，EEVEE 16 samples，120 帧 4.0s。交付页见 [sample/blender-walk](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/)。

- `xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk.py`
- `python3 pipeline/make_walk_delivery.py`（合成 mp4 + 20 帧拼版 + 骨架示意图）

屈膝方向已修正：小腿只在摆动期向 −Y 后折（角度取负、相位取 `cos>0`），支撑期伸直；原版取正号 + `-cos` 造成膝盖前弯且峰值落在支撑期。两个关键实现：骨骼父子链 + **共同父级 Root Empty 承载整体位移**（否则 ARMATURE modifier 把 `arm⁻¹·body` 里的位移当成人物相对骨架的偏移，关节旋转时把胳膊甩飞）；部件级刚性顶点组 + 关节球遮缝（距离反比软权重在大角度下会把圆柱撕成锥状）。详见 `references/gongkai-chengno/blender_rig_walk.md`。

这是动作原理 demo，不是成片：简笔关节人、无表情无叙事、音轨为程序化节拍。

### v2 精细角色（造型精度升级）

针对「人物能不能再精细一点」：`pipeline/make_blender_walk_v2.py` 把简笔关节人做成有设计感的角色，**14 骨骼 / 56 部件 / 13536 顶点 / 4 材质**，56 F-Curve / 6720 关键帧，EEVEE 24 samples。动作解析式、步周期、相机与音轨与 v1 完全一致，便于同帧对照。交付页见 [sample/blender-walk/v2](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/v2/)。

- 自绘 `lathe()` 锥台胶囊肢体（5 段 profile / 24 分段）取代等半径圆柱；胸廓+腰段+肩三角分段躯干
- 蛋形头带下颌收窄、脖子、耳、眉、鼻梁、A6 奶油白眼点；手掌+拇指+四指、带鞋头的鞋
- 衣领 / 门襟 / 纽扣 / 袖口 / 袜口琥珀金属件；4 材质槽（眼点自发光、细节件微发光）、4 盏灯
- 材质分配用「部件级 `MAT_<索引>` 临时顶点组 → join 后回填 material_index」避免槽位错位

精修排掉两处穿帮：肩三角球改绑 `upper_arm.*`（否则抬手时肩缝裂开）；取消独立 `hand.*` 腕骨、手部部件刚性跟随 `forearm.*`（否则父链累积旋转把手掌甩出画面）。详见 `references/gongkai-chengno/blender_rig_walk_v2.md`。

复跑：`xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_v2.py` + `python3 pipeline/make_walk_v2_delivery.py`。仍是造型/动作原理 demo，无表情、无布料物理、无手指动画。

### v3 角色完成度（继续人物）

针对「继续人物啊」：`pipeline/make_blender_walk_v3.py` 把 v2 的精细造型补成能看的角色，**80 部件 / 15074 顶点 / 14 骨骼 / 4 材质**，56 F-Curve + 1 条眨眼 F-Curve。动作、步周期、相机、音轨与 v1/v2 逐字节一致。交付页见 [sample/blender-walk/v3](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/v3/)。

- **A6 棱角化发型块**：4 个自绘低面数 `wedge()` 截棱楔形（6–7 边形、上窄下宽），哑光黑圆头有了轮廓识别
- **面部表情件**：弧眉、眼下结构线、鼻尖奶油白高光、微张嘴 + 内侧琥珀点
- **外套分层**：两片斜翻领 `plate()`、琥珀肩章、胸袋、门襟双线、裤缝、鞋底、鞋带
- **平滑关节**：关节球改**双骨 50/50 混合权重**、肢体主体仍刚性单骨；既消硬接缝，又不会像全肢体软权重那样被大角度撕成锥状
- **Fresnel 描边**：`Layer Weight.Facing → ColorRamp → Emission Strength` 琥珀色，不额外加灯
- **眨眼**：Cream 材质 `Emission Strength` 打 CONSTANT 关键帧（f40 / f96 各一次），**不新增任何对象**，保持单连续网格

详见 `references/gongkai-chengno/blender_rig_walk_v3.md`。复跑：`xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_v3.py` + `python3 pipeline/make_walk_v3_delivery.py`。仍是造型/动作原理 demo，无口型同步、无布料物理、无表情肌；眨眼是发光明灭而非眼皮几何。

### v3 角色完成度与双档渲染

`pipeline/make_blender_walk_v3.py` 在 v2 造型上补齐四块：**14 骨骼 / 80 部件 / 15074 顶点**，A6 棱角化发型块、面部表情件、外套分层、关节球双骨 50/50 平滑权重、Fresnel 琥珀描边、眨眼 F-Curve（Cream 材质 Emission Strength，CONSTANT 插值）。动作、相机、音轨与 v2 一致，详见 `references/gongkai-chengno/blender_rig_walk_v3.md`。交付页 [sample/blender-walk/v3](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/v3/)。

针对「渲染卡半天」，`pipeline/bench_blender_render.py` 量化 4 个档位，`pipeline/make_blender_walk_render.py` 把档位参数化（`--samples / --pct / --frames / --out / --engine`），`pipeline/make_render_delivery.py` 出成片与对照图。**精修档 709.7s（5.82s/帧）→ 预览档 306.0s（2.51s/帧），省 57%**，8 帧同帧对照平均绝对差仅 0.47/255。造型/骨架/动作/材质由 importlib 复用 v3，唯一变量是渲染参数；v3 原脚本未改。详见 `references/gongkai-chengno/blender_render_tiers.md` 与 [交付页](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/preview/)。

```bash
# 双档：先跑预览档看动作构图，确认后跑精修档
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/make_blender_walk_render.py -- \
    --samples 8 --pct 75 --frames 120 --out out/blender_walk_preview
python3 pipeline/make_render_delivery.py --out out/blender_walk_preview
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/bench_blender_render.py   # 档位量化
```

无 X 直接 `blender -b` 会 SIGABRT 134，必须 `xvfb-run`；便携 wrapper 在沙盒会话间可能丢失，用 `cp /data/workspace/bin_blender /usr/local/bin/blender` 恢复。缺 OCIO 回退 `Standard`，暗部偏暖棕；帧序列 PNG 与 *.mp4 按仓库约定不进主工程；成片、对照图、拼版发布在看板仓库的 sample/ 页，主工程只放脚本、诊断与元数据 JSON。

### 视觉自检（强制一步）

此前只做数值自检（帧数、帧差、Pages 状态），把「双档数值接近」误当成「画面能看」，导致 v3 侧脸取景 + 强暖光棕灰画面交付。`pipeline/check_render_frames.py` 补上像素级回归闸门：抽 8 帧断言眼点数量与水平度、眼点居中、暗调占比、暖棕区上边界，不通过返回 2。阈值由 v3 坏画面与 a6 修正画面两档标定，是回归闸门不是审美裁判。`--preset a6` 固化了 3/4 正面取景与 A6 照明参数；试片用 `--frames 1|8` 目视后再跑全片。详见 `references/gongkai-chengno/blender_render_tiers.md` 第九节与 [自检交付页](https://carrychonglee.github.io/vibecoding-live-board/sample/blender-walk/a6/)。

### 现成资产库接入（不再自己捏角色）

Blender 3.0+ 自带 **Asset Browser**，但它只是资产库的管理机制，本身不带角色库。可用来源分三层：官方内置 Essentials（CC0，笔刷/节点为主）、官方扩展平台与 Blender Studio 开源电影资产（Charge Open Movie Library，2026 年由 CC BY 调整为 CC0）、第三方 CC0 库（Kenney / Quaternius / KayKit / Poly Pizza / Gobkit / Poly Haven / ambientCG）与免费可商用平台（Mixamo、BlenderKit）。逐站授权、格式、沙盒可达性与适配度见 `references/gongkai-chengno/asset_libraries.md` 与机器可读清单 `assets/3d/asset_sources.json`。

**已端到端跑通**：`assets/3d/CesiumMan.glb`（CC BY 4.0 © 2017 Cesium，438KB，19 骨骼 / 1 个自带 walk Action / PBR 贴图）→ `pipeline/probe_asset_import.py` → `pipeline/render_asset_demo.py`（导入 + bbox 归一化 + a6 取景照明）→ `pipeline/make_asset_delivery.py`。几何、蒙皮、动画全部来自 GLB，工程不写 F-Curve；48 帧渲染 194.6s，帧差验证 1.647。交付页 https://carrychonglee.github.io/vibecoding-live-board/sample/asset/ 。

```bash
xvfb-run -a -s "-screen 0 1280x720x24" blender -b -P pipeline/render_asset_demo.py -- \
    --asset assets/3d/CesiumMan.glb --frames 48 --out out/asset_cesiumman
python3 pipeline/make_asset_delivery.py
```

**纪律**：下载前打开资产页的 License / Legal 并在 `assets/3d/LICENSES.md` 登记；CC BY 逐条署名；Mixamo / Quaternius QAL / BlenderKit Royalty Free 允许成片商用但**不允许再分发原始 GLB/FBX**，开源主工程只放 CC0 或 CC BY 项。沙盒出口对 polyhaven / kenney / poly.pizza / quaternius / extensions.blender.org / blenderkit 等一律 403，只有 GitHub raw 与 API 可达，其余需本机下载后放进 `assets/3d/`。换资产后 `check_render_frames.py` 的阈值必须按新风格重新标定，不能用 `--no-fail` 蒙过去。

### 每日复盘写稿工程 v2（技术面 / 人味 / 合规闸）

针对「稿子没人味、合规性差一点、想多讲走势又要合规」的改造，规则表升级为 `daily-recap.script-rules/2`：原 R1–R9 之外新增 **C1–C6 合规硬闸、T1–T3 技术面覆盖、H1–H4 人味结构**，共 22 条。

- `projects/daily-recap/kit/tech_analysis.py`：从 `westock_<date>.json` + `close_<date>.json` 派生 `tech_<date>.json`，12/25 实跑 17 条观测 / 16 维度，逐条带 `source / asOf / qualifier`。**技术面只等于已收盘结构的几何描述**，禁用 26 个信号术语，不产方向判断。
- `generate_script.py`：候选池整池替换为观察式短句（旧池含「高开别追 / 我才动手 / 下周盯3632」等操作指向）；新增 `speak_tech()` 口语化与 `humanize_receipt()` 两句短回执；`validate()` 实施 C/T/H 系列；**C 系列不可豁免**，`approve()` 忽略任何 C 前缀 waiver；`quote_source` 缺测留空不伪造。
- `test_compliance_gate.py`：10 个负例 + 2 个豁免阻断 + 1 个 R3 豁免路径测试，全部通过且不写稿、不改台账。
- 提示词模板 `shared/schema/daily_recap_script.prompt.md`（以后喂 AI 用），工程说明 `references/daily-recap-script-v2.md`，对照页 https://carrychonglee.github.io/vibecoding-live-board/sample/script-v2/ 。

量化（12/25 同一天数据）：平均句长 **48.11 → 17.13 字**，短句 2 → 7 句，单句最多数字 5 → 3，技术维度 0 → 5。v2 样稿 `output/voice_prompt_20261225_v2_preview.md` 仅预览，**不覆盖 12/25 已定稿正稿、不进 ledger**；v2 是下一期起的生成规则。

```bash
python3 projects/daily-recap/kit/tech_analysis.py 20261225
python3 projects/daily-recap/kit/generate_script.py 20261225 --validate-only
python3 projects/daily-recap/kit/test_compliance_gate.py 20261225
```

合规闸是词表 + 正则 + 溯源检查，**不替代人工合规审核**；新增术语须同步更新规则表并补负例。

**v3 修正（撤掉指标化人味）**：v2 把平均句长/短句数/连接词计数当「人味」判据、T2 用句子相似度逼稿子复读台账，结果更像机器人。现 `humanTone` 降级为可读性下限，H2 改「有人在场」（第一人称/场景动作/对数字的反应/改口）、H5 防连续纯数据句，T2 改数值溯源；提示词模板整节重写并附 v2 反例。人味版样稿 `output/voice_prompt_20261225_v3_preview.md`，三稿量化 `out/script_v3_metrics.json`。**H 系列不是人味评分，最终判据是主编通读一遍。**

**v4 声线版**：方向收敛到「东北式俏皮话，慢半拍、先拿自己开涮、损盘面是轻损、不咋呼不卖萌」。俏皮只改措辞节奏，不把中性几何描述换成带方向的隐喻；声线由分寸决定，不由方言词/emoji 密度决定。样稿 `output/voice_prompt_20261225_v4_preview.md`（13 句、C 系列全过、23 条过 22），五稿量化 `out/script_v4_metrics.json`；提示词模板已补声线说明与反例。另修了两处规则误报（点位正则单字「到/看/破」、克制声明口语变体），13/13 负例仍全阻断。

**v5 标志锚点版**：一期一处「自问自答 + 歇后语收口」，句式期期固定、内容由当天台账数值自造，学喜剧结构不搬他人已成标志的原句。样稿 `output/voice_prompt_20261225_v5_preview.md`（14 句、23 条过 22、C 系列全过），六稿量化 `out/script_v5_metrics.json`。**刻意不做成第 24 条硬规则**——指标化会让标志句变成满篇填空；`script_rules.json` 的 `voiceSignature` 是声线契约，`pipeline/check_voice_signature.py` 只做诊断不阻断审批（v5 实跑 11/11）。

**v6 音频听感复核**：`references/audio-review-1225.md`（113.41s wav 实测：66 处停顿、静音 35.2%、有效语速 6.17 字/s）。气口确实被 TTS 执行，但「慢半拍」被做成了「一行一停」的均匀朗读，属逐行合成链路而非文案问题。标志句改短脆版（去长小数、口语量词化），`voiceSignature.must` 改为「若出现数值必须可溯源」；样稿 `output/voice_prompt_20261225_v6_preview.md`。另修了对照页规则状态区读空 `rule_check` 渲染成空块的 bug。

**口播成片**：`pipeline/make_recap_video.py` 把 12/25 期直接出成 `out/recap_1225.mp4`（1280×720 / 24fps / 113.41s），看板 `sample/recap-video/` 可播。音轨复用主编发回的 wav，画面是代码逐帧的 13 张数据卡（音频静音段吸附切点、39 处卡点、逐字字幕、光层呼吸），无文生视频、无整帧推近；**视觉层严格取 `shared/vi/themes.json` 的 `ink_gold` 墨金令牌**（1080×1920/30fps、思源宋体、墨绿黑/暖纸白/古金/鼠尾草灰、左上金框标签、圆环加一点 logo、底部墨绿底条+金色下划线）。数值只取 tech/close 台账，均线未给的点位不补写。详见 `references/daily-recap-script-v2.md` 第十一节。
