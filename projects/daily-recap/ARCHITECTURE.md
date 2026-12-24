# 每日复盘 · 系统设计与任务分解（ARCHITECTURE）

> 输入：`projects/daily-recap/PRD.md`（v1，180 行）、`CODEBUDDY.md`、`engines/remotion/`（README + types.ts + Composition.tsx + templates/recap 现状）、`shared/vi/README.md` + `themes.json`、`pipeline/config/paths.py`、`pipeline/README_daily.md`、`pipeline/{pull_close,pull_sentiment,capture_screenshots,daily}.py`、历史期 `20261218_recap` 实测数据。
> 本文只做设计与任务分解，**不含实现代码**（接口签名 / JSON schema / 伪代码除外）。
> 落地主题：**`amber`**（写进 `projects/daily-recap/project.json.theme`）；引擎：**`remotion`**（`project.json.engine`）。第一版先出 10 秒样片经用户确认后铺整片。

---

## 0. 现状探测结论（实测，决定设计边界）

| 探测项 | 实测结果 | 对设计的影响 |
|---|---|---|
| `projects/daily-recap/project.json` | `theme="amber"`, `template="recap"`, `engine="hyperframes"` | 只需把 `engine` 改为 `remotion`，主题与模板名不动 |
| `engines/remotion` 依赖 | `package.json` 已有 `remotion@4.0.550`、`@remotion/cli`、`@remotion/paths`、`react@19.3.1`、`typescript@5.9.3`，`node_modules` 存在 | **不新增 npm 依赖**；`Root.tsx` 已有 `Composition id="Episode"` + `calculateMetadata` 直接回传 `durationInFrames/fps/width/height` |
| `src/templates/recap/RecapTemplate.tsx` | 仅为 37 行骨架：纯色底 + 顶部条 + brand + 一条横线 + `CaptionTrack` + 免责文字；**没有 scenes 渲染、没有装帧层、没有场景切换** | 需完整重写为满足 P0-6/P0-10 的模板，但可复用 `CaptionTrack` 与 `motion` 原语 |
| `src/components/CaptionTrack.tsx` | 已支持 `fromFrame/toFrame` 帧号匹配、空隙帧归上一句、`bottom=SAFE.bottom(400)`、按字数收敛字号、`isSkeleton` 导出 | **直接复用，不改** |
| `shared/vi/tokens.ts` | 由 `gen_tokens.py` 生成；`CANVAS{1080,1920,30}`、`SAFE{top160,bottom400,left60,right150,status:"initial"}`、`SEMANTIC{up:#E24B4A,down:#3D9B7A}`、`getTheme/isSkeleton` | 模板只读 `getTheme(props.theme)`，色值/字体/安全区零硬编码；改令牌只改 `themes.json` 再 `gen_tokens.py` |
| `sync_assets.py` | 已支持 `--clean` 与 `--data`（`<期>/assets/ → engines/remotion/public/<项目>/<期>/assets/`） | **不改**，直接复用；`props.json` 资源路径写 public 相对路径 |
| `pipeline/config/paths.py` | `ROOT=parents[2]`，`episode_dir(date,slug)`、`data_file(date,kind)`、`VOICE_PROMPT=DAILY_RECAP/voice_prompt_{date}.md` | 扩展 helper（LEDGER、期 assets/props/out/align），**不写死路径**；旧路径保留兼容历史期 |
| `pipeline/pull_close.py` | 已有 `index`(7A股+恒生)/`ma_sh`/`activity`/`zt_prev`/`zt_today`，顶层单一 `source`；**缺板块强弱、资金流、逐项 source+时间戳** | 原地增量扩展，不重构 |
| `pipeline/pull_sentiment.py` | 仅东财股吧 12 个热门吧 CDP 抓取；存在公告/重复帖；**无雪球、无高赞、无情绪标签** | 原地增量扩展：+雪球源、去广告公告重复、生成 `top_quotes`/`emotion_tags` |
| `pipeline/capture_screenshots.py` | CDP + Edge 9222，5 个百度财经界面，落点写死 `paths.BROLL`（项目级共用目录） | 加 `--out` 支持期私有落点，默认行为不变 |
| 历史期 `20261218_recap` | 有 `data/{close,sentiment,brief,broll}_20261218.json`、`out/recap_1218.srt`（32 cue）、`hf/assets/voice.wav`、`交付说明.md`（真人录音不勾 AIGC） | 作为**只读基线**：沿用 wav+srt 人工导入口径与稿件 voice-prompt 格式；历史期一律不重写 |
| Node / ffprobe on PATH | 不在 PATH；实际可用 `C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe`；`npx remotion ffprobe` 可用 | 编排脚本与文档中的渲染命令显式设置 PATH 或用 `npx remotion ffprobe` |

---

## Part A · 系统设计

### 1. 实现方案与框架选型

#### 1.1 核心难点与决策

| # | 难点 | 架构决策 |
|---|---|---|
| D1 | **音频-SRT-句帧对齐契约**（豆包 TTS 无法一步出音频+SRT+时间轴；切点禁止按秒硬分） | 定义 `align.json`（§3.3）为**唯一帧号真源**：`pipeline/align_srt.py` 输入人工导入的 `assets/voice.wav` + `assets/voice.srt`，输出 `data/align.json`、`data/subs.json`、`data/anchors.json`。帧号由 SRT cue 边界量化（30fps）+ 前句 `toFrame` 作后句 `fromFrame` 保证**零重叠零空隙**；强校验「句数一致（稿句=SRT cue=align sentences）、零重叠、音频与 SRT 末句时长差 <200ms」；仅通过时 `status="aligned"`，未接 SRT 前 `alignStatus="placeholder"`，**禁止写"已对齐"**。TTS 厂商不固化，任何能出 wav+srt 的来源都可接入（P1-2 桥接点就在此脚本） |
| D2 | **跨期连续性台账 `ledger.json`** | 项目级 `projects/daily-recap/kit/ledger.json`，记录每期 `thesis / viewpoints / promises / hooks / memes / quotes / dataRefs`，`config.dedupWindow=7`。读写时序冻结为 T0 读取待回执 + 近 7 期去重集 → T1 注入 `brief` → T2 生成稿并标注 `receipt_of` 与 `new_hooks` → T3 人工审批后原子提交（旧承诺置 `fulfilled`，新期追加），失败不提交（§3.2） |
| D3 | **口播稿生成与 9 条硬规则落地** | `kit/generate_script.py` 输入四件套 → `assets/script_<date>.md`（YAML frontmatter + voice-prompt 正文），按 `kit/script_rules.json` 做机器可核的 R1–R9 校验；AI 只生成稿，人工 `--approve` 后才进入对齐/合成。下游 B-roll、字幕、画面、封面、标题、正文、tag **全部由稿派生**，稿是唯一源头 |
| D4 | **样式令牌与分层** | `project.json` 落 `theme=amber, engine=remotion, template=recap`；模板只读 `getTheme(props.theme)`，`isSkeleton()` 拦截 `aurora`；色值只走 `colors.*` 与 `SEMANTIC.*`（涨红跌绿只用于涨跌数字与方向），字体只走 `fonts.*`，字幕落 `SAFE.bottom`。Remotion 源码只在 `engines/remotion/src/templates/recap/`；`projects/` 下只放数据/素材/props/out |
| D5 | **10 秒打样片闸** | `props.json` 带 `sample: {fromFrame:0, toFrame:300}`；`run_episode.py --stage sample` 渲染 `out/sample_10s.mp4`（`--frames=0-299`）后停机；`--stage full` 检查 `out/sample_confirm.json` 的 `approved:true` 方可铺整片（P0-7 + CODEBUDDY 新一期工作流第 4 步） |
| D6 | **5 项交付物** | `out/video.mp4`（Remotion Episode 1080×1920/30fps/H.264）、`out/cover.png`（`RecapCover` composition 2x still，标题取稿的 8–12 字论点）、`out/title.txt`、`out/body.txt`、`out/tag.txt`；另附 `out/qc_report.md`、`out/qc_frames/`、`out/sample_10s.mp4` |
| D7 | **Q1 盘后定价交易口径** | 15:30 触发取**全量**，但在 `close_<date>.json` 中把「15:00 连续竞价收盘」与「15:05–15:30 盘后固定价格交易」分开记录（`price_scope`/`close_1500`/`after_hours_pricing`/`as_of`）。稿件数字**优先引用 15:00 收盘价**，成交额引用全量并标口径，防止把盘后价当收盘价解读 |

#### 1.2 框架与库选型

- **渲染引擎**：Remotion `4.0.550` + React 19 + TypeScript 5.9（现有共用工程，零新增依赖）。
- **画面实现**：React 内联 style + `<img>` 整图 `objectFit:cover` + SVG/CSS 代码装帧；**不引入 UI 库、动画库、图表库**（硬约束要求动效仅 `useCurrentFrame()` + `interpolate/spring`，且整图零裁切）。
- **数据/编排层**：Python 3 标准库（`urllib/json/wave/hashlib/subprocess/schedule` 语义）+ 现有 `akshare`、`websocket-client`、`Pillow`、`pywin32`；不引入新 pip 包。
- **定时调度**：Windows 任务计划程序（`schtasks.exe` 由 `pipeline/schedule_1530.py` 注册，15:30 触发 `python pipeline/run_episode.py --date auto --stage all`），失败由编排器落 `state.json` 与错误日志并可重试；无需 APScheduler。
- **架构模式**：`Shell + Scene + Framing`（模板主壳按帧区间选 scene，字幕轨独立，装帧层代码叠加）+ 编排器状态机（Stage Pipeline：pull → sentiment → ledger/brief → script → approve → broll → align → props → sample → full → pack → qc）。纯校验逻辑（rules / align checks / dedup）抽成无副作用的纯函数，便于单测。

#### 1.3 分层纪律（违反即返工）

```text
shared/vi/                         ① 唯一令牌来源（themes.json → gen_tokens.py → tokens.ts），无素材
engines/remotion/src/templates/recap/  ① 唯一 Remotion 源码落点（新增/修改都在此）
projects/daily-recap/project.json  ② 项目身份（theme=amber / engine=remotion / template=recap）
projects/daily-recap/kit/          ② 项目级共用：ledger.json、规则与项目脚本（无期私有素材）
projects/daily-recap/episodes/<YYYYMMDD>_recap/  ③ 期私有：assets/ data/ props.json out/（历史期只读）
pipeline/                          阶段脚本原地增强 + 新增编排/对齐/Props/QC 脚本；路径全部取 config/paths.py
```

---

### 2. 文件列表（相对 `d:/今日头条/`，标注新增/修改）

#### 2.1 项目基础设施与配置

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `projects/daily-recap/project.json` | **修改** | `engine: "hyperframes" → "remotion"`；保持 `theme:"amber"`, `template:"recap"`, `episode_key:"date"`, `episode_format:"YYYYMMDD_recap"` |
| `pipeline/config/paths.py` | **修改** | 增加 `LEDGER`, `KIT`, `EPISODE_ASSETS`, `EPISODE_OUT`, `episode_props()`, `episode_align()`, `episode_subs()`, `episode_script()`, `data_file` 支持 `align/anchors`，`VOICE_PROMPT` 保留旧值并新增 `episode_voice_prompt(date)`；不改既有函数签名 |
| `projects/daily-recap/kit/ledger.json` | **新增** | 跨期连续性台账（初始空 episodes） |
| `projects/daily-recap/kit/script_rules.json` | **新增** | 9 条硬规则机器判据、气口标注词表、个股/代码禁词、去重阈值、N=7 |
| `pipeline/README_daily.md` | **修改** | 追加 Remotion 新线命令与「旧线只读」边界说明，不改旧线章节 |

#### 2.2 数据层（取数 / 情绪 / 简报 / 台账）

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `pipeline/pull_close.py` | **修改** | 保留原字段；新增 `sectors`（板块强弱/行业排名）、`capital_flow`（主力净流入）、`price_scope`、`close_1500`、`after_hours_pricing`、`sources{}` 与逐块 `as_of` 时间戳 |
| `pipeline/pull_sentiment.py` | **修改** | 仅雪球 + 东财股吧；去广告/公告/重复；新增 `sources`、`top_quotes`（含来源与赞数）、`emotion_tags`、`samples`、`cleaned`；保留 `kw_hits/posts/sample` 兼容 |
| `pipeline/capture_screenshots.py` | **修改** | 增 `--out <期目录>/assets/screenshots`，默认仍写 `paths.BROLL`；记录 `sourceUrl/capturedAt` |
| `projects/daily-recap/kit/ledger.py` | **新增** | `load/save/pending_receipts/recent/commit`；N=7 去重、承诺回执核销、原子写 + `.bak` |
| `projects/daily-recap/kit/build_brief.py` | **新增** | `close + sentiment + ledger` → `data/brief_<date>.json`（注入上期承诺回执候选 + 近 7 期去重清单 + 9 条规则 + 数据口径） |

#### 2.3 稿与对齐契约层

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `projects/daily-recap/kit/generate_script.py` | **新增** | 四件套输入 → `assets/script_<date>.md`（含 frontmatter 与 voice-prompt 气口标注），R1–R9 校验，`--validate-only` / `--approve` 人工闸，审批后调 `ledger.commit()` |
| `pipeline/align_srt.py` | **新增** | `assets/voice.wav + assets/voice.srt` → `data/align.json` + `data/subs.json` + `data/anchors.json`；句数/零重叠/时长差 <0.2s 强校验（**P0-8 / P1-2 桥接唯一入口**） |
| `pipeline/build_props.py` | **新增** | `align.json + broll_<date>.json + script_<date>.md` → `props.json`；`captions` 与 `scenes` 切点全部取句帧号，产出 `sample` 与 `alignStatus` |

#### 2.4 Remotion 引擎层（`engines/remotion/`）

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `src/types.ts` | **修改** | 新增 `RecapEpisodeProps`、`RecapScene`、`RecapQuoteCard`、`RecapFraming`、`RecapCoverProps`、`alignStatus`；保持 `EpisodeProps` 扁平兼容 |
| `src/Composition.tsx` | **修改** | 增加 `props.template === 'recap'` 显式分支（仍由 `RecapTemplate` 承接）；封面走独立 composition |
| `src/Root.tsx` | **修改** | 新增 `Composition id="RecapCover"`（封面 still 渲染入口，1080×1920，2x 导出 2160×3840） |
| `src/templates/recap/RecapTemplate.tsx` | **修改** | 完整主壳：`getTheme(props.theme)` + `isSkeleton` 拦截 + Audio + 按帧选 scene + `CaptionTrack` + `RecapFraming`；动效仅帧号驱动 |
| `src/templates/recap/RecapScene.tsx` | **新增** | 场景渲染器：整图 `objectFit:cover` 零裁切 + 论点大字/高赞原话卡/数字来源角标，涨红跌绿只作用于数字与方向 |
| `src/templates/recap/RecapFraming.tsx` | **新增** | 代码叠加装帧层：项目条/期号、AI 标识（按 `framing.aiMark`）、片尾资料卡、免责小字 |
| `src/templates/recap/RecapCover.tsx` | **新增** | 封面画面：8–12 字论点大字 + 日期 + 数据来源小字，纯 token 驱动 |

> **不改**：`src/components/CaptionTrack.tsx`、`src/motion/*`、`src/templates/map/*`、`src/templates/ta/*`、`scripts/sync_assets.py`、`shared/vi/*`、`engines/hyperframes/*`（旧线保留，历史期只读）。

#### 2.5 编排、交付与调度

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `pipeline/run_episode.py` | **新增** | 15:30 全链路编排器：按 stage 调起各脚本、写 `state.json`、失败明确报错并支持 `--retry`、样片确认闸 |
| `projects/daily-recap/kit/publish_pack.py` | **新增** | 由 approved 稿 + `RecapCover` 产出 `out/{cover.png,title.txt,body.txt,tag.txt}`，标签/标题不点标的 |
| `pipeline/qc_episode.py` | **新增** | 5 项交付物齐全、`ffprobe` 解码/参数校验、抽帧拼版、合规自检（稿唯一源头/令牌/期私有/来源/禁标的/对齐状态）→ `out/qc_report.md` |
| `pipeline/schedule_1530.py` | **新增** | Windows 任务计划 15:30 无人值守注册/查询/手动触发（P1-1），打样期可手动触发 |
| `pipeline/daily.py` | **修改** | 增 `remotion <date>` 入口转发到 `run_episode.py`；旧命令不动 |

#### 2.6 单期运行时产物（由脚本生成，不在源码库写死）

```text
projects/daily-recap/episodes/<YYYYMMDD>_recap/
├─ data/
│  ├─ close_<date>.json        sentiment_<date>.json       brief_<date>.json
│  ├─ broll_<date>.json        align.json                  subs.json
│  └─ anchors.json
├─ assets/
│  ├─ script_<date>.md         voice.wav                   voice.srt
│  └─ screenshots/*.png        (>=3 张关键数据截图，期私有)
├─ props.json
├─ state.json                  (编排器状态与重试记录)
└─ out/
   ├─ sample_10s.mp4           sample_confirm.json
   ├─ video.mp4                cover.png
   ├─ title.txt                body.txt                   tag.txt
   └─ qc_report.md             qc_frames/
```

---

### 3. 数据结构与接口

#### 3.1 类图（数据模型 + 服务）

```mermaid
classDiagram
    direction LR

    class CloseSnapshot {
        +str date
        +str pull_time
        +str price_scope
        +dict sources
        +list~IndexQuote~ index
        +dict ma_sh
        +list~ActivityItem~ activity
        +dict zt_prev
        +dict zt_today
        +list~SectorRank~ sectors
        +CapitalFlow capital_flow
        +AfterHours close_1500
        +AfterHours after_hours_pricing
    }
    class IndexQuote {
        +str code
        +str name
        +float price
        +float pct
        +float amt
        +float vr
        +str as_of
        +str source
    }
    class SectorRank {
        +str name
        +float pct
        +str flow_net
        +str as_of
        +str source
    }
    class CapitalFlow {
        +float main_net_inflow
        +list~SectorRank~ top_inflow
        +list~SectorRank~ top_outflow
        +str as_of
        +str source
    }
    class SentimentSnapshot {
        +str date
        +str pull_time
        +list~str~ sources
        +int n_posts
        +dict kw_hits
        +list~Quote~ top_quotes
        +dict emotion_tags
        +list~SamplePost~ samples
        +dict cleaned
    }
    class Quote {
        +str text
        +str source
        +int likes
        +str url
        +str emotion
    }
    class SamplePost {
        +str text
        +str source
        +str url
        +int likes
    }

    class Ledger {
        +str schema
        +str projectId
        +LedgerConfig config
        +list~EpisodeRecord~ episodes
    }
    class LedgerConfig {
        +int dedupWindow
        +str theme
        +float dedupSimilarityLimit
    }
    class EpisodeRecord {
        +str date
        +str status
        +str scriptPath
        +str thesis
        +list~Viewpoint~ viewpoints
        +list~Promise~ promises
        +list~Hook~ hooks
        +list~str~ memes
        +list~Quote~ quotes
        +list~DataRef~ dataRefs
    }
    class Promise {
        +str id
        +str text
        +str dueDate
        +list~str~ target
        +str status
        +str fulfilledBy
    }
    class Hook {
        +str id
        +str text
        +str dueDate
        +str status
        +str fulfilledBy
    }
    class Viewpoint {
        +str id
        +str text
        +list~str~ keywords
    }
    class DataRef {
        +str metric
        +float value
        +str source
        +str asOf
    }

    class Brief {
        +str date
        +str price_scope
        +dict market
        +dict sentiment
        +list~Promise~ 上期承诺回执候选
        +dict 近N期去重
        +list~str~ 写稿硬规则
        +str 输出位置
    }
    class ScriptDoc {
        +str date
        +str status
        +list~str~ receipt_of
        +list~str~ new_hooks
        +list~str~ broll_tags
        +dict rule_check
        +list~str~ sentences
        +str voice_prompt_header
        +list~str~ breath_tags
    }
    class AlignContract {
        +str schema
        +str date
        +str status
        +int fps
        +AudioInfo audio
        +SrtInfo srt
        +AlignChecks checks
        +list~SentenceFrame~ sentences
        +list~SceneSpan~ scenes
    }
    class SentenceFrame {
        +int index
        +str id
        +str text
        +int startMs
        +int endMs
        +int fromFrame
        +int toFrame
        +int srtCueIndex
        +str breath
        +str role
        +str sceneId
    }
    class SceneSpan {
        +str id
        +int fromFrame
        +int toFrame
        +list~int~ sentenceIndices
        +str brollId
    }
    class AlignChecks {
        +bool sentenceCountMatch
        +bool zeroOverlap
        +int durationDiffMs
        +int durationDiffLimitMs
        +bool passed
    }
    class EpisodeProps {
        +str template
        +str theme
        +str brand
        +str date
        +str projectId
        +str slug
        +str audioSrc
        +str alignStatus
        +int durationInFrames
        +int fps
        +int width
        +int height
        +SampleGate sample
        +CoverMeta cover
        +FramingMeta framing
        +list~Caption~ captions
        +list~RecapScene~ scenes
    }
    class RecapScene {
        +str id
        +str type
        +int fromFrame
        +int toFrame
        +str headline
        +str visual
        +Metric metric
        +QuoteCard quote
        +str sourceNote
        +str brollId
    }
    class PublishPack {
        +str cover
        +str title
        +str body
        +str tags
    }

    class PullCloseService {
        +fetch_index() list~IndexQuote~
        +fetch_ma() dict
        +fetch_activity() list~ActivityItem~
        +fetch_sectors() list~SectorRank~
        +fetch_capital_flow() CapitalFlow
        +run(date) CloseSnapshot
    }
    class SentimentService {
        +fetch_guba() list~SamplePost~
        +fetch_xueqiu() list~SamplePost~
        +dedup_and_filter() list~SamplePost~
        +tag_emotion() dict
        +run(date) SentimentSnapshot
    }
    class LedgerService {
        +load() Ledger
        +pending_receipts(date) list~Promise~
        +recent(date, N) dict
        +commit(record, fulfilledIds) Ledger
    }
    class BriefBuilder {
        +build(date) Brief
    }
    class ScriptGenerator {
        +generate(Brief, Ledger) ScriptDoc
        +validate(ScriptDoc, ScriptRules) list~str~
        +approve(date) ScriptDoc
    }
    class AlignBuilder {
        +parse_srt(path) list~SentenceFrame~
        +probe_wav(path) AudioInfo
        +build(episodeDir, fps) AlignContract
    }
    class PropsBuilder {
        +build(AlignContract, BrollManifest, ScriptDoc) EpisodeProps
    }
    class RenderService {
        +render_sample(EpisodeProps) str
        +render_full(EpisodeProps) str
        +render_cover(EpisodeProps) str
    }
    class QcService {
        +ffprobe(path) dict
        +extract_frames(path) list~str~
        +check_all(episodeDir) dict
    }
    class EpisodeOrchestrator {
        +run(date, stage) dict
        +gate_sample_confirm() bool
        +write_state(dict) void
    }

    CloseSnapshot "1" *-- "1..*" IndexQuote
    CloseSnapshot "1" *-- "0..*" SectorRank
    CloseSnapshot "1" *-- "0..1" CapitalFlow
    SentimentSnapshot "1" *-- "0..*" Quote
    SentimentSnapshot "1" *-- "0..*" SamplePost
    Ledger "1" *-- "0..*" EpisodeRecord
    Ledger "1" *-- "1" LedgerConfig
    EpisodeRecord "1" *-- "0..*" Promise
    EpisodeRecord "1" *-- "0..*" Hook
    EpisodeRecord "1" *-- "0..*" Viewpoint
    EpisodeRecord "1" *-- "0..*" DataRef
    AlignContract "1" *-- "1..*" SentenceFrame
    AlignContract "1" *-- "0..*" SceneSpan
    AlignContract "1" *-- "1" AlignChecks
    EpisodeProps "1" *-- "0..*" RecapScene

    PullCloseService ..> CloseSnapshot : produces
    SentimentService ..> SentimentSnapshot : produces
    LedgerService ..> Ledger : reads/writes
    BriefBuilder ..> Brief : produces
    BriefBuilder --> LedgerService : queries
    BriefBuilder --> CloseSnapshot : reads
    BriefBuilder --> SentimentSnapshot : reads
    ScriptGenerator ..> ScriptDoc : produces
    ScriptGenerator --> Brief : consumes
    ScriptGenerator --> LedgerService : dedup & commit
    AlignBuilder ..> AlignContract : produces
    AlignBuilder --> ScriptDoc : sentence count check
    PropsBuilder ..> EpisodeProps : produces
    PropsBuilder --> AlignContract : frame cutpoints
    PropsBuilder --> ScriptDoc : headlines & quotes
    RenderService --> EpisodeProps : consumes
    QcService --> EpisodeProps : validates
    QcService ..> PublishPack : checks
    EpisodeOrchestrator --> PullCloseService : stage 1
    EpisodeOrchestrator --> SentimentService : stage 2
    EpisodeOrchestrator --> BriefBuilder : stage 3
    EpisodeOrchestrator --> ScriptGenerator : stage 4
    EpisodeOrchestrator --> AlignBuilder : stage 6
    EpisodeOrchestrator --> PropsBuilder : stage 7
    EpisodeOrchestrator --> RenderService : stage 8-9
    EpisodeOrchestrator --> QcService : stage 11
```

#### 3.2 跨期台账 `kit/ledger.json`（P0-3）

```json
{
  "schema": "daily-recap.ledger/1",
  "projectId": "daily-recap",
  "config": {
    "dedupWindow": 7,
    "theme": "amber",
    "dedupSimilarityLimit": 0.45,
    "createdAt": "2026-12-22T15:00:00+08:00"
  },
  "episodes": [
    {
      "date": "20261222",
      "status": "approved",
      "scriptPath": "episodes/20261222_recap/assets/script_20261222.md",
      "thesis": "今天这盘，专治手痒——高开骗人，反包是假象",
      "viewpoints": [
        {"id": "vp-20261222-01", "text": "量没回来之前，高开都当假动作", "keywords": ["量能", "高开", "假动作"]}
      ],
      "promises": [
        {"id": "pr-20261222-01", "text": "下周一看3632和1.5万亿，一个没变就当门口假动作",
         "dueDate": "20261223", "target": ["上证3632", "成交额1.5万亿"], "status": "open", "fulfilledBy": null}
      ],
      "hooks": [
        {"id": "hk-20261222-01", "text": "下周一要是量真回来了，我倒要看看谁先慌",
         "dueDate": "20261223", "status": "open", "fulfilledBy": null}
      ],
      "memes": ["专治手痒", "手都放上去了"],
      "quotes": [
        {"text": "3600守住了，但多方的时间不多了", "source": "雪球", "likes": 128, "url": "https://xueqiu.com/..."}
      ],
      "dataRefs": [
        {"metric": "上证指数", "value": 3619.74, "source": "腾讯 qt.gtimg.cn", "asOf": "2026-12-22 15:00:00"}
      ]
    }
  ]
}
```

**读写时序（冻结）**

| 时点 | 操作 | 细节 |
|---|---|---|
| T0（15:30，写稿前） | `ledger.py load` | 返回 `pending_receipts(date)`：所有 `status=="open"` 且 `dueDate <= date` 的 `promises + hooks`（至少 1 条须被本期回执）；`recent(date, N=7)`：最近 7 期 `status=="approved"` 的 `viewpoints/hooks/memes/quotes/dataRefs` |
| T1 | `build_brief.py` | 把上述两项写入 `brief_<date>.json` 的 `上期承诺回执候选` 与 `近N期去重` |
| T2 | `generate_script.py` | 生成稿，frontmatter 显式声明 `receipt_of: [pr-..., hk-...]`（≥1）与 `new_hooks: [...]`（≥1），通过 R2/R4/R9 校验 |
| T3（人工审批） | `generate_script.py --approve` → `ledger.commit()` | 把 `receipt_of` 中的旧记录置 `status="fulfilled"`、`fulfilledBy=date`、`outcome="fulfilled"|"acknowledged"`；追加本期 `EpisodeRecord(status="approved")`；先写 `ledger.tmp.json` 再 `os.replace()` 原子替换，留 `ledger.bak.json` |
| 失败 / 未审批 | **不提交** | 台账不变；下一期仍读到同一批 open 承诺；重跑幂等（以 `(date, status)` 去重） |

#### 3.3 音频-SRT-句帧对齐契约 `data/align.json`（P0-8 / P1-2 核心）

```json
{
  "schema": "daily-recap.align/1",
  "date": "20261222",
  "status": "aligned",
  "fps": 30,
  "audio": {
    "path": "assets/voice.wav",
    "durationMs": 67330,
    "sampleRate": 48000,
    "channels": 1,
    "sha256": "..."
  },
  "srt": {
    "path": "assets/voice.srt",
    "cueCount": 32,
    "firstStartMs": 0,
    "lastEndMs": 67310,
    "sha256": "..."
  },
  "checks": {
    "sentenceCountMatch": true,
    "zeroOverlap": true,
    "durationDiffMs": 20,
    "durationDiffLimitMs": 200,
    "passed": true,
    "checkedAt": "2026-12-22T15:46:12+08:00"
  },
  "sentences": [
    {
      "index": 0, "id": "s01",
      "text": "今天这盘，专治手痒。",
      "startMs": 0, "endMs": 2433,
      "fromFrame": 0, "toFrame": 73,
      "srtCueIndex": 1,
      "breath": "[随口，像刚坐下来跟人聊天]",
      "role": "thesis",
      "sceneId": "sc01"
    }
  ],
  "scenes": [
    {"id": "sc01", "fromFrame": 0, "toFrame": 73, "sentenceIndices": [0, 1], "brollId": "s02_baidu_breadth"}
  ]
}
```

**`pipeline/align_srt.py` 定位与算法（唯一帧号真源）**

1. **输入**：期私有 `assets/voice.wav` + `assets/voice.srt`（人工从豆包导出导入；`--srt/--wav` 可覆盖；不调用任何 TTS 厂商 API）。
2. **解析**：SRT 支持 UTF-8 BOM / CRLF、`HH:MM:SS,mmm -->`，多行 cue 合并为一句；`wave` 模块读 wav 时长（失败回退 `npx remotion ffprobe`）。
3. **帧量化（非秒硬分、非字数配额）**：
   - `toFrame[i] = max(fromFrame[i] + 1, round(endMs[i] / 1000 * fps))`
   - `fromFrame[i] = 0` 若 `i == 0`，否则 `= toFrame[i-1]`
   - 句间的 SRT 静音空隙帧归前一句（与 `CaptionTrack` 既有「空隙帧归上一句」一致），保证 `[fromFrame, toFrame)` **零重叠、零空隙**；`startMs/endMs` 由帧号反算，供兼容字段使用。
4. **强校验（任一失败即退出码 ≠0 且 `status="placeholder"`，严禁写"已对齐"）**：
   - `sentenceCountMatch`：`len(align.sentences) == len(script.spoken_sentences) == srt.cueCount`
   - `zeroOverlap`：对所有 `i`，`sentences[i].toFrame == sentences[i+1].fromFrame`
   - `durationDiffMs = abs(audio.durationMs - srt.lastEndMs) < 200`
   - `durationInFrames = max(last.toFrame, round(audio.durationMs/1000*fps))`，且每句 `toFrame <= durationInFrames`
5. **产物**：`data/align.json`（契约真源）、`data/subs.json`（兼容旧线格式，含每句 `fromFrame/toFrame`）、`data/anchors.json`（场景/装帧关键帧锚点：首帧、回执句首帧、引用句首帧、钩子句首帧）。

#### 3.4 口播稿契约 `assets/script_<date>.md`（P0-4 / 稿唯一源头）

```md
---
date: 20261222
status: draft
sources: [close_20261222.json, brief_20261222.json, sentiment_20261222.json, ledger.json]
thesis: "今天这盘，专治手痒"
receipt_of: ["hk-20261215-01", "pr-20261215-01"]
new_hooks: ["hk-20261222-01"]
quote_source: "雪球 · 3600守住了，但多方的时间不多了"
broll_tags: ["breadth", "flow_rank", "industry_rank"]
breath_coverage: ["开头", "中段", "结尾"]
rule_check: {R1: true, R2: true, R3: true, R4: true, R5: true, R6: true, R7: true, R8: true, R9: true}
---

# 提示词正文

近距离麦克风，安静室内，无背景音乐。说话人是参考我上传的语音音色，用 seedvoice1.0。
模拟真人股民对着镜头即兴聊天，拒绝顺滑机械朗读；允许自然吸气、短叹气、
淡淡的气声轻笑，允许短暂放空停顿，不要戏剧化表演。

[随口，像刚坐下来跟人聊天] (带点自嘲，语速不匀) "今天这盘，专治手痒。"
...
[轻吸气] (随意带过，不铺陈) "上周我盯那两个数，跌停少了，量还是没回来。"
...
[呼气放松] (聊天快结束，突然收住) "量没回来，下周一再说。下周一要是量真回来了，我倒要看看谁先慌。"
```

**9 条硬规则 → 机器校验（`kit/script_rules.json` + `generate_script.py.validate`）**

| 规则 | 落地判据 |
|---|---|
| R1 第一句抛论点 | 首句含 `frontmatter.thesis`，禁用铺垫白名单（"大家好/今天我们先/话不多说"）为空 |
| R2 回执上期 | `len(receipt_of) >= 1`，且每 ID 存在于 ledger `open` 列表；正文含兑现或认事实句 |
| R3 引真实原话 | ≥1 句与 `sentiment.top_quotes` 逐字一致（忽略标点空白），且 `quote_source` 标明来源 |
| R4 埋下期钩子 | `len(new_hooks) >= 1`，末 3 句内出现对应钩子句 |
| R5 气口标注 | `[...]` 气口标签 ≥3 处，分别落在开头/中段/结尾；覆盖吸气/叹气/停顿/放空至少 2 类 |
| R6 情绪价值 | 命中 `brief.情绪标签` ≥1 个，且生活细节词（下班/周末/账户/手机…）≥1；不是纯盘面术语罗列 |
| R7 玩梗不硬塞 | 梗取自 ledger 历史或白名单；全篇梗 ≤2 处，且不与近 7 期梗重复 |
| R8 不点标的/代码 | 正则 `\b\d{6}\b` 命中 0；个股名称黑名单（由行情/情绪源高频个股名生成）命中 0；**行业/板块名允许** |
| R9 最近 N=7 期不重复 | `viewpoints/hooks/memes` 与近 7 期计算关键词 Jaccard 与归一化文本相似度，超 `dedupSimilarityLimit=0.45` 即拒 |

> 兼容：审批通过后同步一份 `projects/daily-recap/voice_prompt_<date>.md`（沿用 1218 期人看稿习惯），但**唯一源头仍是期私有 `assets/script_<date>.md`**。

#### 3.5 行情 / 情绪 / 简报 / B-roll JSON（增量兼容）

```json
// close_<date>.json（在原 schema 上增量，原字段全部保留）
{
  "date": "20261222", "pull_time": "2026-12-22 15:30:18",
  "price_scope": "full_day_with_after_hours_pricing",
  "scope_note": "15:00 连续竞价收盘 + 15:05–15:30 盘后固定价格交易；稿件数字优先引 15:00 收盘价",
  "sources": {
    "index": {"name": "腾讯 qt.gtimg.cn", "as_of": "2026-12-22 15:30:05"},
    "ma_sh": {"name": "腾讯 ifzq.gtimg.cn", "as_of": "2026-12-22 15:30:08"},
    "activity": {"name": "akshare 乐咕·东财", "as_of": "2026-12-22 15:00:00"},
    "sectors": {"name": "东方财富行业板块", "as_of": "2026-12-22 15:30:14"},
    "capital_flow": {"name": "东方财富资金流", "as_of": "2026-12-22 15:30:16"}
  },
  "index": [{"code": "sh000001", "name": "上证指数", "price": 3619.74, "pct": 0.1,
             "amt": 6204.2717, "vr": 0.91, "t": "20261222150000", "source": "腾讯 qt.gtimg.cn", "as_of": "2026-12-22 15:00:00"}],
  "ma_sh": {"5": 3623.61, "10": 3627.52, "20": 3610.03, "60": 3683.48},
  "activity": [{"item": "上涨", "value": 1585.0}],
  "zt_prev": {"n": 48, "mean": 1.71, "win": 56.2},
  "zt_today": {"n": 50, "max_lb": 3},
  "sectors": [{"name": "行业板块名", "pct": 1.52, "source": "东方财富行业板块", "as_of": "2026-12-22 15:30:14"}],
  "capital_flow": {
    "main_net_inflow": 123.45,
    "top_inflow": [{"name": "行业板块名", "net": 45.6}],
    "top_outflow": [{"name": "行业板块名", "net": -32.1}],
    "source": "东方财富资金流", "as_of": "2026-12-22 15:30:16"
  },
  "close_1500": {"price_sh": 3619.74, "amt_total": 13466.43, "as_of": "2026-12-22 15:00:00"},
  "after_hours_pricing": {"available": true, "amt_total": 0.0, "note": "盘后固定价格交易额，源不可得时 available=false", "as_of": "2026-12-22 15:30:00"}
}
```

```json
// sentiment_<date>.json（保留 kw_hits/posts/sample，新增规范化字段）
{
  "date": "20261222", "pull_time": "2026-12-22 15:31:40",
  "sources": ["雪球公开帖", "东方财富股吧公开帖"],
  "n_posts": 420,
  "kw_hits": {"涨": 32, "跌": 30, "套": 8},
  "emotion_tags": {"恐慌": 0.31, "吐槽": 0.42, "贪婪": 0.18, "绝望": 0.09},
  "top_quotes": [
    {"text": "3600守住了，但多方的时间不多了", "source": "雪球", "likes": 128, "url": "...", "emotion": "吐槽"}
  ],
  "samples": [{"text": "...", "source": "东方财富股吧", "url": "...", "likes": 3}],
  "cleaned": {"ads_removed": 41, "notices_removed": 28, "duplicates_removed": 63,
              "filter_rules": ["广告/导流", "公司公告/研报标题", "重复文本", "纯代码/数字"]},
  "posts": {"000001": ["..."]}, "sample": ["..."]
}
```

```json
// brief_<date>.json（在原中文键上增量）
{
  "date": "20261222", "pull_time": "2026-12-22 15:30:18",
  "数据口径": {"price_scope": "full_day_with_after_hours_pricing", "时间戳": "2026-12-22 15:00:00 / 15:30:14", "说明": "稿件数字优先 15:00 收盘价"},
  "market": {"指数": {}, "均线": {}, "涨跌家数": {}, "涨停跌停": {}, "接力": {}, "今日涨停": {},
             "板块强弱": [], "资金流": {}, "时间戳": "2026-12-22 15:00:00"},
  "sentiment": {"词频": {}, "情绪标签": {}, "高赞原话": [], "样本帖": [], "来源": ["雪球", "东方财富股吧"]},
  "上期承诺回执候选": [{"id": "hk-20261215-01", "text": "...", "dueDate": "20261222", "type": "hook"}],
  "近N期去重": {"N": 7, "观点": [], "钩子": [], "梗": []},
  "写稿硬规则": ["R1 第一句抛论点，不铺垫", "...", "R9 与最近 7 期不重复"],
  "输出位置": "projects/daily-recap/episodes/20261222_recap/assets/script_20261222.md"
}
```

```json
// broll_<date>.json（期私有截图清单，全部相对本期目录）
{
  "date": "20261222", "scriptPath": "assets/script_20261222.md",
  "shots": [
    {"id": "s02_baidu_breadth", "label": "涨跌家数与指数", "file": "assets/screenshots/s02_breadth.png",
     "sourceUrl": "https://finance.baidu.com/", "capturedAt": "2026-12-22T15:34:02+08:00",
     "scriptSentenceIndex": 2, "fromFrame": 73, "toFrame": 240}
  ],
  "count": 3
}
```

#### 3.6 `props.json` 契约（喂给 `engines/remotion`）

```json
{
  "template": "recap",
  "theme": "amber",
  "brand": "个人炒股日记",
  "date": "20261222",
  "projectId": "daily-recap",
  "slug": "20261222_recap",
  "audioSrc": "daily-recap/20261222_recap/assets/voice.wav",
  "alignStatus": "aligned",
  "durationInFrames": 2020,
  "fps": 30, "width": 1080, "height": 1920,
  "sample": {"enabled": true, "fromFrame": 0, "toFrame": 300},
  "cover": {"headline": "专治手痒", "dateLabel": "12/22 收盘", "sourceNote": "数据来源：腾讯 qt.gtimg.cn / 乐咕·东财"},
  "framing": {
    "projectBar": "个人炒股日记 · 收盘复盘",
    "episodeLabel": "20261222",
    "aiMark": false,
    "aiMarkText": "",
    "disclaimer": "不构成投资建议",
    "sourceCard": "数据来源：腾讯 qt.gtimg.cn / 乐咕·东财 / 雪球 · 东财股吧"
  },
  "captions": [
    {"text": "今天这盘，专治手痒。", "startMs": 0, "endMs": 2433, "fromFrame": 0, "toFrame": 73}
  ],
  "scenes": [
    {
      "id": "sc01", "type": "recap.data",
      "fromFrame": 0, "toFrame": 240,
      "headline": "专治手痒",
      "visual": "daily-recap/20261222_recap/assets/screenshots/s02_breadth.png",
      "metric": {"label": "上证指数", "value": "3619.74", "tone": "up"},
      "sourceNote": "腾讯 qt.gtimg.cn · 15:00",
      "brollId": "s02_baidu_breadth"
    },
    {
      "id": "sc02", "type": "recap.quote",
      "fromFrame": 240, "toFrame": 610,
      "headline": "股民怎么说",
      "quote": {"text": "3600守住了，但多方的时间不多了", "source": "雪球"},
      "sourceNote": "雪球公开帖 · 高赞原话"
    }
  ]
}
```

**模板侧硬约束实现（`RecapTemplate` / `RecapScene` / `RecapFraming`）**
- `const t = getTheme(props.theme); if (isSkeleton(props.theme)) throw ...`；全部色值取 `t.colors` / `SEMANTIC`，字体取 `t.fonts.title.stack` / `t.fonts.subtitle.stack`。
- `frame = useCurrentFrame()`；活跃 scene = `props.scenes.find(s => frame >= s.fromFrame && frame < s.toFrame)`；**不按秒硬分、不按字数均分**。
- `<Audio src={staticFile(props.audioSrc)} />`；`<CaptionTrack captions={props.captions} theme={props.theme} bottom={SAFE.bottom} />`（字幕轨独立、底部安全区、不压主视觉）。
- 整图 `<img src={staticFile(scene.visual)} style={{width:'100%',height:'100%',objectFit:'cover'}} />`，**不加 `scale`、不造 `overflow:hidden` 展示区**。
- 装帧层由代码叠加：项目条（`SAFE.top/SAFE.left`）、AI 标识（仅 `framing.aiMark===true` 时右下角一次，Q7 默认 false）、片尾资料卡（最后 60 帧内由帧号 `interpolate` 淡入）、免责小字。
- 动效仅 `fadeIn(frame,…)` / `interpolate(frame,…)` / `spring({frame,…})`（`src/motion` 已提供）；禁用 CSS `transition/animation/@keyframes`、`Math.random`、`Date.now`、`setTimeout`、`setInterval`、`repeat:-1`。
- `SEMANTIC.up/down` **只用于 `metric.tone` 对应的涨跌数字与方向箭头**，不用于背景/边框/品牌色。

---

### 4. 程序调用流程（Mermaid 时序图）

```mermaid
sequenceDiagram
    autonumber
    participant SCH as Windows任务计划 15:30
    participant ORC as pipeline/run_episode.py
    participant PULL as pipeline/pull_close.py
    participant SENT as pipeline/pull_sentiment.py
    participant LED as kit/ledger.py
    participant BRF as kit/build_brief.py
    participant GEN as kit/generate_script.py
    participant HUM as 人（校验/导入/确认）
    participant CAP as pipeline/capture_screenshots.py
    participant ALN as pipeline/align_srt.py
    participant PRP as pipeline/build_props.py
    participant SYN as engines/remotion/scripts/sync_assets.py
    participant REM as Remotion CLI (recap 模板)
    participant PACK as kit/publish_pack.py
    participant QC as pipeline/qc_episode.py

    SCH->>ORC: 15:30 触发 --date auto --stage all
    ORC->>ORC: 建期目录 episodes/<date>_recap/{data,assets,out}，写 state.json
    ORC->>PULL: pull_close.py <date>
    PULL->>PULL: 腾讯qt/akshare + 东财板块/资金流（含盘后口径标注）
    PULL-->>ORC: data/close_<date>.json（逐项 source + as_of）
    ORC->>SENT: pull_sentiment.py <date>
    SENT->>SENT: 雪球 + 东财股吧 CDP 抓取 → 去广告公告重复 → 情绪打标
    SENT-->>ORC: data/sentiment_<date>.json（top_quotes/emotion_tags/samples）
    ORC->>LED: pending_receipts(date) + recent(date, N=7)
    LED-->>ORC: 待回执承诺/钩子 + 近7期去重集
    ORC->>BRF: build_brief.py <date>
    BRF-->>ORC: data/brief_<date>.json

    ORC->>GEN: generate_script.py <date>（读 close+brief+sentiment+ledger）
    GEN->>GEN: 生成稿 + R1–R9 校验（含不点标的、气口、回执/钩子）
    GEN-->>HUM: assets/script_<date>.md（status=draft，待校验）
    HUM->>GEN: 人工改稿/确认 → --approve
    GEN->>LED: commit(本期记录, 核销 receipt_of 旧承诺)
    LED-->>GEN: ledger.json 原子更新（+ ledger.bak.json）
    GEN-->>ORC: script_<date>.md（status=approved，唯一源头）

    ORC->>CAP: capture_screenshots.py --out <期>/assets/screenshots
    CAP-->>ORC: ≥3 张关键数据截图 + broll_<date>.json（句帧号绑定）
    Note over ORC,HUM: 人工拿 approved 稿去豆包出 wav+srt，导入 <期>/assets/（不固化 TTS）
    HUM->>ORC: assets/voice.wav + assets/voice.srt 就绪
    ORC->>ALN: align_srt.py <期目录> --srt --wav
    ALN->>ALN: 校验句数一致/零重叠/时长差<0.2s
    alt 校验失败
        ALN-->>ORC: status=placeholder，禁止写"已对齐"，报错退出
        ORC-->>HUM: state.json + 明确报错，可 --retry
    else 校验通过
        ALN-->>ORC: data/align.json + subs.json + anchors.json（status=aligned）
    end
    ORC->>PRP: build_props.py <期目录>（切点取 align 句帧号）
    PRP-->>ORC: props.json（alignStatus=aligned, sample 0-300）
    ORC->>SYN: sync_assets.py <期目录> --clean
    SYN-->>ORC: public/daily-recap/<期>/assets/

    ORC->>REM: render Episode --frames=0-299 → out/sample_10s.mp4
    REM-->>ORC: 10 秒样片（含字幕与装帧）
    ORC-->>HUM: 请确认风格（P0-7 闸）
    HUM->>ORC: out/sample_confirm.json {approved:true}
    ORC->>REM: render Episode → out/video.mp4（1080×1920/30fps/H.264）
    ORC->>REM: render RecapCover --scale=2 → out/cover.png（2160×3840）
    ORC->>PACK: publish_pack.py（稿 + 令牌 → title/body/tag.txt）
    PACK-->>ORC: 5 项交付物齐
    ORC->>QC: qc_episode.py <期目录>（ffprobe + 抽帧拼版 + 合规自检）
    QC-->>ORC: out/qc_report.md（含逐条硬约束结果）
    ORC-->>HUM: state.json status=done + 5 项交付物路径
```

---

### 5. 待明确事项（PRD §4 的 7 个 Q，均按建议默认推进、不阻塞设计）

| # | 问题 | 设计中的默认处理 | 若后续变更的影响面 |
|---|---|---|---|
| Q1 | 15:30 是否含盘后定价交易（15:05–15:30） | **取全量并明确分层**：`price_scope="full_day_with_after_hours_pricing"`；`close_1500` 与 `after_hours_pricing` 分列，逐块 `as_of` + `source`；稿件数字优先 15:00 收盘价，成交额用全量并标口径 | 仅 `pull_close.py` 的口径开关 + brief 文案，稿与模板不动 |
| Q2 | 音频/SRT 来源 | 沿用用户豆包 wav+srt 人工导入，`align_srt.py` 负责对齐；**不固化 TTS**，任何 wav+srt 来源皆可（P1-2 桥接点） | 若将来换 TTS 直出时间轴，只需新增适配器写 `align.json` |
| Q3 | 风格定稿 | **`project.json.theme = "amber"`**（已落地）；第一版先打样片确认，不满意再做 `ink_gold` A/B（只改 theme 一个字段） | 模板零代码改动，重跑 `gen_tokens.py` 后重渲染 |
| Q4 | 去重窗口 N | **N=7**，配置在 `kit/ledger.json.config.dedupWindow`；相似度阈值 `0.45` 可调 | 改配置即生效 |
| Q5 | 截图站点与方式 | 沿用 `capture_screenshots.py` 的 Edge CDP + 百度财经界面思路，加 `--out` 落期私有 `assets/screenshots/`；≥3 张 | 换站点只改 `SHOTS` 表与 broll 判定词表 |
| Q6 | 是否保留 HyperFrames 旧线 | **保留旧线脚本不动，历史期只读；新期一律 Remotion**（`project.json.engine="remotion"`） | 无 |
| Q7 | AI 标识 | 沿用 1218 做法：`真人录音不勾 AIGC` → `framing.aiMark=false`；画面为 AI 辅助代码生成在交付说明注明；**待用户最终确认**（若需勾选，改 `props.framing.aiMark=true` + 标识文案即可，模板已预留） | 仅 `props.json` 一个开关 |

> 其他非阻塞假设：一期口播稿句数与 SRT cue 数按 1:1 设计（每句 ≤16 字），若 SRT 把长句拆成多 cue，`align_srt.py` 会报 `sentenceCountMatch=false` 并要求先改稿或重出 SRT，绝不自行估算合并。

---

## Part B · 任务分解

### 6. 依赖包清单

**Python（现有环境已具备，无需新增 pip 依赖）**

| 包 | 版本基线 | 用途 |
|---|---|---|
| `akshare` | `>=1.20.65` | 涨跌家数、涨停池、板块强弱、资金流（腾讯 qt 用标准库 `urllib`） |
| `websocket-client` | 已装 | Edge CDP 抓股吧/雪球与截图 |
| `Pillow` | 已装 | 截图校验/裁剪、抽帧拼版 |
| `pywin32` | 已装 | `capture_screenshots.py` 窗口激活（Windows） |
| Python 标准库 | 3.14 | `json/wave/hashlib/subprocess/re/os/shutil/datetime`，以及 `schtasks.exe` 调度 |

**Node / Remotion（`engines/remotion/package.json` 已有，零新增）**

| 包 | 版本 | 用途 |
|---|---|---|
| `remotion` / `@remotion/cli` / `@remotion/paths` | `4.0.550` | 渲染、帧号动效、`staticFile` |
| `react` / `react-dom` | `19.3.1` | 模板组件 |
| `typescript` | `5.9.3` | 类型检查 |

**系统依赖**：Node 24（PATH 需指向 `C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0`）、Edge 浏览器（CDP 9222）、`ffmpeg/ffprobe`（无 PATH 时用 `npx remotion ffprobe`）。

---

### 7. 有序任务列表（≤5 个任务，按依赖排序，逐条映射 P0）

#### T01 · 项目基础设施与身份落地
- **优先级**：P0
- **依赖**：无
- **覆盖需求**：P0-6（engine/theme 前提）、P0-10（令牌与分层前提）
- **源文件**：
  - `projects/daily-recap/project.json`（修改：`engine="remotion"`，确认 `theme="amber"`, `template="recap"`）
  - `pipeline/config/paths.py`（修改：新增 LEDGER/KIT/期 assets/out/props/align 等 helper，保留旧签名）
  - `projects/daily-recap/kit/ledger.json`（新增：空台账骨架 + config N=7）
  - `projects/daily-recap/kit/script_rules.json`（新增：R1–R9 判据、禁词、气口词表）
  - `pipeline/README_daily.md`（修改：追加 Remotion 新线用法）
  - 校验：`python shared/vi/gen_tokens.py`（`shared/vi/tokens.ts` 为生成物，不改 `themes.json`）
- **验收**：`project.json` engine=remotion/theme=amber；所有新 helper 可 import；`npx remotion compositions src/index.ts --props=<空 props>` 可列出 Episode。

#### T02 · 数据层：收盘取数 + 双源情绪 + 简报 + 跨期台账
- **优先级**：P0
- **依赖**：T01
- **覆盖需求**：**P0-1、P0-2、P0-3**、P0-10（数字带来源）
- **源文件**：
  - `pipeline/pull_close.py`（修改：+板块强弱/资金流/盘后口径/逐项 source+as_of）
  - `pipeline/pull_sentiment.py`（修改：+雪球、去广告公告重复、top_quotes/emotion_tags/samples，无抖音）
  - `pipeline/capture_screenshots.py`（修改：`--out` 期私有落点）
  - `projects/daily-recap/kit/ledger.py`（新增：load/pending_receipts/recent/commit 原子写）
  - `projects/daily-recap/kit/build_brief.py`（新增：四源汇总 → `brief_<date>.json`）
- **验收**：`close_<date>.json` 字段齐全且每块 source+时间戳；`sentiment_<date>.json` 雪球+东财均有数据且无抖音；台账写入后 `recent(date,7)` 与 `pending_receipts` 返回正确。

#### T03 · 口播稿生成与音频-SRT-句帧对齐契约
- **优先级**：P0
- **依赖**：T01（契约在此冻结，可与 T02/T04 并行，验收时需 T02 数据）
- **覆盖需求**：**P0-4、P0-8**、P0-10（稿唯一源头）、P1-2（对齐桥接）
- **源文件**：
  - `projects/daily-recap/kit/generate_script.py`（新增：稿生成 + R1–R9 校验 + `--validate-only/--approve` + ledger commit）
  - `pipeline/align_srt.py`（新增：wav+srt → `align.json`/`subs.json`/`anchors.json`，三项强校验）
  - `pipeline/build_props.py`（新增：句帧号驱动 `captions`/`scenes`/`sample`/`alignStatus`）
  - `projects/daily-recap/kit/ledger.py`（T02 产出，此处调用 `pending_receipts/commit`）
- **验收**：9 条规则逐条可核；用 1218 期 wav+srt 跑 `align_srt.py` 得句数一致、零重叠、时长差 <0.2s，否则拒绝写 `aligned`；`props.json` 全部切点来自 `align.json`。

#### T04 · Remotion recap 模板与 10 秒打样片
- **优先级**：P0
- **依赖**：T01（props 渲染联调依赖 T03）
- **覆盖需求**：**P0-5（画面接入）、P0-6、P0-7**、P0-10（VI/装帧/零裁切）
- **源文件**：
  - `engines/remotion/src/types.ts`（修改：`RecapEpisodeProps` / `RecapScene` / `alignStatus`）
  - `engines/remotion/src/Composition.tsx`（修改：显式 recap 分支）
  - `engines/remotion/src/Root.tsx`（修改：注册 `RecapCover` composition）
  - `engines/remotion/src/templates/recap/RecapTemplate.tsx`（修改：完整主壳）
  - `engines/remotion/src/templates/recap/RecapScene.tsx`（新增）
  - `engines/remotion/src/templates/recap/RecapFraming.tsx`（新增）
  - `engines/remotion/src/templates/recap/RecapCover.tsx`（新增）
- **验收**：`tsc --noEmit -p tsconfig.json` 通过；`isSkeleton` 拦截生效；`npx remotion compositions` 列出 `Episode`/`RecapCover`；300 帧样片含字幕、装帧、整图 cover 零裁切、无禁用动效 API；用户确认记录落 `out/sample_confirm.json`。

#### T05 · 端到端编排、合成交付、调度与验收
- **优先级**：P0（含 P1-1 定时调度）
- **依赖**：T01、T02、T03、T04
- **覆盖需求**：**P0-5（截图执行）、P0-7（样片闸）、P0-9**、P1-1
- **源文件**：
  - `pipeline/run_episode.py`（新增：15:30 编排器 + state.json + 样片确认闸 + 重试）
  - `projects/daily-recap/kit/publish_pack.py`（新增：cover/title/body/tag 5 项交付补齐）
  - `pipeline/qc_episode.py`（新增：ffprobe + 抽帧拼版 + 逐条合规自检）
  - `pipeline/schedule_1530.py`（新增：Windows 15:30 定时注册/触发）
  - `pipeline/daily.py`（修改：`remotion <date>` 转发入口）
- **验收**：手动跑通一期端到端，30 分钟内 5 项交付物齐全；ffprobe 通过、抽帧目检通过；`qc_report.md` 逐条合规；15:30 调度注册成功且可手动触发。

#### P0 → 任务映射总表

| P0 | 任务 | P0 | 任务 |
|---|---|---|---|
| P0-1 收盘取数 | T02 | P0-6 Remotion 启用 | T01 + T04 |
| P0-2 情绪采集 | T02 | P0-7 10 秒样片 | T04 + T05 |
| P0-3 连续性台账 | T01 + T02 | P0-8 对齐 | T03 |
| P0-4 口播稿生成 | T03 | P0-9 合成交付 | T05 |
| P0-5 截图与素材 | T02 + T04 + T05 | P0-10 硬约束合规 | T01–T05 全程 |

---

### 8. 跨文件共享约定（Shared Knowledge）

1. **路径**：所有脚本一律 `from config import paths` 或 `sys.path.insert(0, str(paths.PIPELINE))`，路径从 `pipeline/config/paths.py` 取，**禁止写死绝对路径**；期目录键统一 `YYYYMMDD`（slug=`recap`）。
2. **VI 令牌**：唯一来源 `shared/vi/themes.json` → `python shared/vi/gen_tokens.py` → `shared/vi/tokens.ts`；模板只读 `getTheme(props.theme)`，`isSkeleton()` 拦截 `aurora`；`SEMANTIC.up/down` 仅用于涨跌数字与方向；`SAFE`（160/150/400/60）为 `initial`，真机校准前不得当最终值。
3. **帧号契约**：0-based，30fps，`[fromFrame, toFrame)` 左闭右开；`CaptionTrack` 优先按帧号匹配、空隙归上一句；**切点只能取 `align.json` 句帧号，禁止按秒硬分/字数均分**；`alignStatus` 仅校验全过才写 `"aligned"`，未接 SRT 前一律 `"placeholder"`，禁止出现"已对齐"字样。
4. **稿唯一源头**：`assets/script_<date>.md`（approved）派生 B-roll、captions、scenes、headline、quote、封面、标题、正文、tag；AI 只生成稿，人可校验改稿；改数字必须同步改稿 + SRT + 录音，不改画面硬编码数字。
5. **内容合规**：仅雪球 + 东财股吧，无抖音；不点具体标的/代码（板块可聊）；涨红跌绿只用于数字方向；所有数字/事实带 `source` + `as_of`；示意画面标「叙事示意，非统计口径」；装帧层代码叠加，AI 标识由 `props.framing.aiMark` 控制（Q7 默认 false）。
6. **期私有与只读**：`assets/ voice.wav voice.srt data/ props.json out/` 全在 `episodes/<date>_recap/`；项目级共用只放 `kit/`；`shared/` 不放任何素材/配音/字体；`projects/` 不放 Remotion 源码；**历史期只读**；渲染期临时素材由 `sync_assets.py` 写 `engines/remotion/public/daily-recap/<期>/assets/`，props 资源路径用该相对路径。
7. **渲染纪律**：动效只用 `useCurrentFrame()` + `interpolate/spring`；禁用 CSS `transition/animation/@keyframes`、`Math.random`、`Date.now`、`setTimeout/setInterval`、`repeat:-1`；整图 `objectFit:cover` 零裁切、无 `scale`、无 `overflow:hidden` 展示区；字幕独立落 `SAFE.bottom`。
8. **时间与幂等**：日志/时间戳统一 ISO 8601 `+08:00`；台账原子写（tmp + `os.replace`）+ 备份；`state.json` 记录每 stage 状态，支持 `--retry`；样片确认闸必须由 `out/sample_confirm.json` 显式放行。

---

### 9. 任务依赖图

```mermaid
graph TD
    T01["T01 项目基础设施与身份落地<br/>project.json / paths.py / ledger.json / script_rules.json<br/>P0-6前提 · P0-10"]
    T02["T02 数据层<br/>pull_close / pull_sentiment / capture_screenshots<br/>ledger.py / build_brief.py<br/>P0-1 · P0-2 · P0-3"]
    T03["T03 稿与对齐契约<br/>generate_script.py / align_srt.py / build_props.py<br/>P0-4 · P0-8 · P1-2"]
    T04["T04 Remotion recap 模板与样片<br/>types.ts / Composition.tsx / Root.tsx<br/>RecapTemplate / RecapScene / RecapFraming / RecapCover<br/>P0-5 · P0-6 · P0-7"]
    T05["T05 编排 / 交付 / 调度 / 验收<br/>run_episode.py / publish_pack.py / qc_episode.py<br/>schedule_1530.py / daily.py<br/>P0-5 · P0-7 · P0-9 · P1-1"]

    T01 --> T02
    T01 --> T03
    T01 --> T04
    T02 -. "验收时数据与台账" .-> T03
    T03 -. "props 联调" .-> T04
    T01 --> T05
    T02 --> T05
    T03 --> T05
    T04 --> T05
```

> 实线为主依赖（T01 后 T02/T03/T04 可并行实现，各自对冻结契约编程）；虚线为联调输入，不构成实现阻塞。T05 为唯一汇合集成任务。
