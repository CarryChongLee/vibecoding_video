# EP01 · long-upper-shadow 验收记录

> 期：`projects/pear-ta-notes/episodes/long-upper-shadow`｜模板：`ta`（`engines/remotion/src/templates/ta/`）
> 主题：`terminal`（PRD §3.6 推荐；**待用户确认**，切换只需改 `project.json` 的 `theme`，模板零代码改动）
> 验收时间：2026-12-21（系统日期）｜验收人：工程师（Alex）

---

> ⚠️ **版本声明（2026-12-21 追加）**：本文 §1–§6 是 **placeholder 版**验收记录，其结论（无音轨、`alignStatus=placeholder`、带 `--allow-placeholder` 放行、占位字幕）**已作废**，仅供迭代追溯。
> **正式交付以文末 §7「TTS 正式对齐轮」为准**：已接 edge-tts `zh-CN-YunjianNeural` 配音 + 18 句 SRT，strict `check_episode.py` fail=0/warn=0，成片 60.01s 含 AAC 音轨。

## 1. 结果总览

| 项 | 结果 | 依据 |
|---|---|---|
| `tsc --noEmit -p tsconfig.json` | **exit 0**（`strict` + `noUnusedLocals`） | 见 §5.1 |
| `check_episode.py --allow-placeholder` | **exit 0**（fail=0，warn=1：C13 placeholder） | 见 §5.3 |
| 10s 样片（frames 0–299） | **exit 0** | `out/sample-10s.mp4` |
| 整片（1800 帧） | **exit 0** | `out/episode.mp4`（1.37 MB） |
| `remotion ffprobe` | 时长 `00:01:00.00`、1080×1920、30 fps、h264 | `out/ffprobe.txt` |
| 抽帧目检 | 10 个点（片头/标题条/示意/回放/要点/片尾）全部通过 | `out/contact-sheet.png` + `out/still-*.png` |
| 源码 grep（`src/templates/ta/`） | 无 CSS 动画 / 随机 / 定时器 / 色值字面量 / `<img>` / `overflow` / `scale(` | 见 §5.2 |

**成片规格对照 PRD §4**：60.0s ± 0.5（实测 60.00s）✓｜1080×1920@30fps ✓｜红涨绿跌（K 线本体只用 `SEMANTIC.up/down`，平盘 `muted`）✓｜字幕底边 y=1520 ✓｜装帧层代码叠加 ✓。

---

## 2. 本期真实行情（数据可追溯）

| 项 | 值 |
|---|---|
| 标的 | **五粮液 · 000858**（沪深主板蓝筹，流动性好，观众可在任意看盘软件自查） |
| 复权 | **前复权 qfq** |
| 区间 | **2026-08-06 至 2026-11-05**（60 根日线，≈3 个月交易日） |
| 拉取日 `fetchedAt` | 2026-12-21（`endDate` 距拉取日 **32 个工作日** ≥ 30） |
| 数据源 `source` | `akshare 1.20.65 stock_zh_a_hist_sina(period=daily, adjust=qfq)` |
| 落盘 | `data/bars.json`（未做任何手改；`v` 已统一为「股」，`amt` 为「元」） |

**为什么选它**：全区间低点 68.68（2026-09-30），8 月初高点 76.70（08-10），9 月底见低后一路反弹回 76 元上方；
**2026-11-02** 当日 开 74.50 / 高 **76.30** / 低 74.17 / 收 **74.25**：
- 上影线 = 76.30 − max(74.50, 74.25) = **1.80 元**，占当日振幅（2.13）**84.5%**，占收盘价 **2.42%**；
- 当日最高 76.30 **正好等于前期高点 76.30（2026-10-27）**，是典型的「冲高到前期高位附近又被卖回」；
- 收盘几乎落在当日最低（74.25 vs 74.17），量能 5019 万股（前 5 日均量 4638 万股）；
- 随后 11-03~11-05 最高 75.77 / 76.42 / 76.50、收盘 75.55 / 75.10 / 75.82，**76 元上方始终没守住**（只陈述已发生）。

→ 完全满足「阶段高位 + 明显长上影线 + 只用已走完的历史」三条。

`props.json` 的 `replay.markers`（1–2 个，脚本校验 `date ⊂ bars[].d`）：
`2026-10-27` 前期高位（h=76.30）、`2026-11-02` 长上影线（h=76.30）。

> 注：首次尝试走东财源（`stock_zh_a_hist_em`）时被对方接口限流（"当前 IP 被临时限流"），
> 已在 `fetch_bars.py` 内置**自动降级新浪源**（同为真实行情接口，`source` 字段如实记录）；
> 两个源对 2026-11-02 的 OHLC 完全一致（74.50/76.30/74.17/74.25），可交叉核对。

---

## 3. 帧结构与切点

| 帧区间 | 帧数 | 场景 id / type | 内容 |
|---|---|---|---|
| 0–141 | 141 | `s-title` / `ta.title` | 主题域「K线基础 · 单根形态」+ 标题「长上影线」+ 副标题「冲高为什么没守住」（**第 0 帧即为完整标题卡**，可作封面） |
| 141–713 | 572 | `s-schematic` / `ta.schematic` | 3 步（141–348 / 348–547 / 547–713）：一根K线 → 上影线有多长 → 位置才有意义；3 个标注 |
| 713–1359 | 646 | `s-replay` / `ta.replay` | 60 根真实日线逐根揭示（reveal=355 帧，stagger≈5.9 帧/根）；2 个标注 |
| 1359–1549 | 190 | `s-keypoints` / `ta.keypoints` | 2 条要点（15 字 / 11 字） |
| 1549–1800 | 251 | `s-finale` / `ta.finale` | 1549–1740 预告；**1740–1800（60 帧 = 2s）片尾资料卡静帧** |

- 所有切点 = `captions[].toFrame`（`make_captions.py --draft` 的句帧号）；首段 `fromFrame=0`、末段 `toFrame=1800`、相邻相接（C03 校验通过）。
- 示意段 `steps` 切点同样来自字幕句边界（C05 校验通过）。
- 片尾静帧起点 = 全部字幕的最大 `toFrame` = **1740**（C07：静帧窗口 60 帧）。

---

## 4. 抽帧目检（`out/contact-sheet.png`，10 点）

| 抽帧 | 检查项 | 结论 |
|---|---|---|
| 0 | 角标「梨子的技术笔记」+ `EP.01 / 20` + 常驻免责 + 标题卡（主题域/标题/副标题） | 通过（首帧标题在位，可作封面） |
| 155 | 段间标题条「示意 · 怎么认出来」出现在右上、与左上角标零重叠 | 通过 |
| 200 | 步骤标签「一根K线」、K 线影线生长、刻度 10.60→8.60、底部「示意 · 非统计口径」 | 通过 |
| 600 | 区间带（前期高位）+ 2 根示意 K 线 + 3 个标注（最高 / 实体上沿） | 通过 |
| 730 | 段间标题条「真实行情 · 长什么样」+ 标头「五粮液 · 000858 / 前复权 · 2026-08-06 至 2026-11-05」 | 通过 |
| 900 | 前段 K 线逐根揭示、成交量带、日期轴、字幕 | 通过 |
| 1300 | 60 根全揭示 + 两个标注（前期高位 / 长上影线），标签自动上抬并带底衬，不压字幕 | 通过 |
| 1400 | 2 条要点（accent 左竖条 + 大字，均单行不折） | 通过 |
| 1650 | 预告段「下期 · 吞没形态：阳包阴与阴包阳」+「关注 · 下期继续」（逐字取自排期表 EP02） | 通过 |
| 1780 | 片尾资料卡静帧：数据来源 + 区间 + 下期标题 + **放大免责全文** + 关注引导 | 通过 |

**目检发现并已修的问题**（迭代记录）：
1. 字幕带底边与图表底部冲突 → 主视觉落 `CHART={60,262,870,1118}`（底边 1380），字幕 `bottom=SAFE.bottom`（底边 1520），实测零重叠。
2. 日期轴落在价格区与成交量带之间、与量柱重叠 → `ChartAxes` 增 `dateY`，回放段放到成交量带下方（y=1324）。
3. 示意段底部刻度「8.60」与「示意 · 非统计口径」重叠 → `PAD.bottom` 52 → 92。
4. 段标头与最高价刻度太挤 → `PAD.top` 104 → 116。
5. 首帧标题卡全透明（原淡入从 0 帧起）→ 标题/副标题/主题域改为「第 0 帧即在位 + 位移动画」，仅细线做生长。
6. 标题卡重复显示 `EP.01 / 20`（装帧层已有）→ 标题卡去掉期号，改显主题域。
7. 要点段 68px 折行断词 → 52px，两个要点各自单行。
8. 常驻免责 24px 折行断词（「未/来」）→ 按句号断两行（逐字不改）。
9. 片尾资料卡数据来源折行把日期切断 → `数据来源` 与 `区间 … 至 …` 分两行。
10. 两个标注同价位（76.30）标签重叠 → `MarkLayer` 标签纵向避让 + 上抬 + `ground` 底衬。
11. 回放标注早于对应 K 线出现 → 标注出现帧 = `max(0.30*span, 该根揭示完 + 4)`。
12. 抽帧初版错走 `RecapTemplate`（webpack/rspack 打包缓存 + `Composition.tsx` 曾被人改回旧版）→ 清理 `node_modules/.cache/webpack`、确认 `Composition.tsx` 为 `ta` 分支后重打，抽帧正常。

---

## 5. 命令与实测输出

> 环境实测：**`npx` 不存在**（`node.exe` 在 `C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe`）；
> 系统无 `ffprobe/ffmpeg`，用 `remotion ffprobe`；改源码后需删 `engines/remotion/node_modules/.cache/webpack` 才会重新打包。

### 5.1 typecheck
```powershell
cd d:\今日头条\engines\remotion
& "C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe" node_modules\typescript\bin\tsc --noEmit -p tsconfig.json
# -> 无输出，exit 0
```

### 5.2 源码 grep（`engines/remotion/src/templates/ta/`）
```powershell
# 禁项（结果：0 命中）
transition|animation|keyframes|random|Date\.now|setTimeout|setInterval|<img|overflow|scale\(|objectFit
# 色值字面量（结果：0 命中）
#[0-9A-Fa-f]{6}
```
> 唯一命中的是 `SchematicScene.tsx` 注释里的字眼，已改写为「无裁切展示区 / 无缩放包装」，现为 0 命中。

### 5.3 数据 / 字幕 / 自检 / 同步
```powershell
python projects\pear-ta-notes\kit\fetch_bars.py projects/pear-ta-notes/episodes/long-upper-shadow `
    --symbol 000858 --name 五粮液 --start 2026-07-01 --end 2026-11-05 --tail 60
# [ok] 五粮液 / 000858  60 根  2026-08-06 ~ 2026-11-05  (fetchedAt=2026-12-21, end 距拉取日 32 个工作日)

python projects\pear-ta-notes\kit\make_captions.py projects/pear-ta-notes/episodes/long-upper-shadow `
    --draft projects/pear-ta-notes/episodes/long-upper-shadow/data/script.draft.md
# 18 句，末句 toFrame=1740 / 1800，alignStatus=placeholder

python projects\pear-ta-notes\kit\check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --sync-next --allow-placeholder
# fail=0 warn=1 -> PASS（C01–C20 逐条结果见 data/compliance.json）
# 关键项：C08 60 根 / C09 32 个工作日 / C10 三元一致 / C11 A 类命中 0 / C12 四条必现合规表达各 1 次
#        C14 下期 -> engulfing 逐字一致 / C18 免责逐字一致 / C19 无色值字段 / C20 无绝对路径

python engines\remotion\scripts\sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data
# public/pear-ta-notes/long-upper-shadow/{assets,data} 共 4 文件（bars.json 已就位）
```

### 5.4 渲染
```powershell
cd d:\今日头条\engines\remotion
$node = "C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe"
$cli  = "node_modules\@remotion\cli\remotion-cli.js"
$props = "..\..\projects\pear-ta-notes\episodes\long-upper-shadow\props.json"
Remove-Item -Recurse -Force node_modules\.cache\webpack -Confirm:$false   # 改源码后必须先清
& $node $cli still src/index.ts Episode ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\still-1300.png --props=$props --frame=1300   # exit 0
& $node $cli render src/index.ts Episode ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\sample-10s.mp4 --props=$props --frames=0-299   # exit 0（13s）
& $node $cli render src/index.ts Episode ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\episode.mp4 --props=$props   # exit 0（54s）
& $node $cli ffprobe ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\episode.mp4 | Out-File ...\out\ffprobe.txt
# Duration: 00:01:00.00 | Stream: h264 1080x1920 30 fps, yuvj420p
```

### 5.5 产物清单（`out/`）
`episode.mp4`、`sample-10s.mp4`、`ffprobe.txt`、`contact-sheet.png`、
`still-0000 / 0155 / 0200 / 0600 / 0730 / 0900 / 1300 / 1400 / 1650 / 1780.png`

---

## 6. 已知待办 / 待确认（不结案项）

1. **口播稿与配音尚未产出（人工未做）** → `alignStatus: "placeholder"`：
   - `data/script.draft.md` 是**草稿**（按 PRD §3.8 骨架写、事实取自 `bars.json`），
   - `captions[]` 由 `make_captions.py --draft` 按字数**估算**帧号（非 SRT 句帧号），画面底部有「字幕为草稿占位 · 待接 SRT 后重出」小字；
   - **任何文案都没有写「已对齐」**（C13 机器拦截）；
   - 作者定稿录音后：`data/subtitles.srt` → `--srt` 重出 captions（切点随之变化，`props.scenes/steps` 切点需同步到新的 `toFrame`）→ `voice.wav` 放 `assets/` 并填 `props.audioSrc` → 去掉 `--allow-placeholder` 再交付。
   - **`audioSrc` 目前为空串**（模板在为空时跳过 `<Audio>`，已实测不崩）。
2. **`theme = terminal` 待用户确认**（PRD §5 Q1）。切 `ink_gold` 只需改 `project.json` 的 `theme`（模板只读 `getTheme()`；等宽字体已做 `fonts.label ?? fonts.subtitle` 回退）。需注意 `accent #3DF5C8` 与 `down #3D9B7A` 近色，故纪律落到代码：K 线本体只用 `SEMANTIC.up/down`，结构线/标注/曲线/角标只用 `accent`。
3. **PRD §5 Q2/Q3/Q4 按推荐执行**：片头不口播品牌名（只做角标）；保留片尾 2s 静帧；数据来源写「公开行情数据（前复权）+ 区间」。
4. **东财接口被限流** → 本期数据实际来自 akshare 新浪源（`source` 字段已如实标注）。等限流解除后可用东财源重跑 `fetch_bars.py` 复算比对（两源本期 OHLC 一致）。
5. **契约微调（已实现，需架构/QA 知晓）**：
   - `types.ts` 的 `Scene` 额外加了可选字段 `sub?: string`（PRD §3.3 / 架构 §3.1 的 `ta.title` 副标题需要它，原 `Scene` 无该字段）；
   - 片尾资料卡的「数据来源」与「区间」拆成两行渲染（文字逐字未改，避免 24–26px 下把日期折断）；`compliance.json`/`props.json` 里仍是完整句；
   - `check_episode.py` 的 C17 时间副词只查 `目前/现在/当下`（**不含「今天」**）：PRD §3.8 的 S0 开场句式本身是「今天讲…」，指本期而非当下行情；「今天大盘」这类仍由 C11（A 类避雷词）拦截；
   - `check_episode.py` 的 C06 允许末句停在 `durationInFrames` 之前，由 C07 单独校验「片尾静帧窗口 30–120 帧」（架构 §4.3 的 2s 静帧与 T02 "末句闭合到 1800" 有冲突，取 §4.3 + PRD Q3）；
   - 示意段 `schematic` 的 `bar` 图元按 `to` vs `from` 取 `SEMANTIC.up/down`（架构只写了 candle 的 `c>=o` 规则）；
   - `replay.indicator` 存在时，指标曲线画在**成交量带**（副图）位置并停画量柱（EP01 未用到，17–20 期启用时如需改布局再说）。
6. **`bar` 上影线/标注触发帧**：标注出现帧取 `max(0.30*span, 该根 K 线揭示完 + 4)`，比架构 §3.4 的 `0.30*span` 更晚一点点（避免标注先于 K 线出现），仅 EP01 及后续期通用。
7. **`AFE`/审核未做**：`out/` 内的成片曾是 placeholder 版（无配音、无口播）；**该结论已由 §7 正式对齐轮覆盖**，当前 `out/episode.mp4` 已含配音。

---

## 7. TTS 正式对齐轮（2026-12-21，取代 §1–§6 的 placeholder 结论）

### 7.1 配音与 SRT

| 项 | 实测值 |
|---|---|
| 音色 | **edge-tts `zh-CN-YunjianNeural`**（云健，`list_voices()` 实测存在且合成正常） |
| `rate` | **`+5%`**（先以 `+0%` 试跑得 60.048 s，超 56–58 s 目标；`+5%` 得 57.264 s，落入目标区间） |
| 合成方式 | 18 句逐句 `Communicate(...).stream()`；空音频重试（0 字节视为失败），句间 sleep 0.3 s 防限流；每句 MP3 用 Remotion 自带 ffmpeg 转 **24 kHz / 单声道 / 16-bit PCM** 后用 `wave` 读帧 |
| 句间静音（实测） | 逐句独立合成 + 拼接额外 **120 ms** 静音（计入该句尾部，不留 SRT 空隙）；edge-tts 自身在每句首尾还带有静音，QA 实测每句语音结束到 SRT 句末的静音为 **0.852–0.984 s**（均值 0.955 s），句首起音延迟 **0.12–0.18 s**，最终句间实际空白约 **1.0–1.15 s**。所有字幕切换均落在静音段内，未截断语音；是否需要收紧节奏由作者听检后决定 |
| `assets/voice.wav` | **57.264 s**，2,748,716 字节，24 kHz / mono / s16le |
| `data/subtitles.srt` | **18 条**，逐句起止由 PCM 采样数精确换算；首条 `00:00:00,000` 起，末条 `00:00:57,264` 止，零重叠首尾相接；文本与 `data/script.md` / `script.draft.md` 逐字一致 |
| `props.audioSrc` | `pear-ta-notes/long-upper-shadow/assets/voice.wav` |

18 句逐句时长（秒，含 TTS 自带首尾静音 + 额外拼接 120 ms；SRT 切点落在句尾静音段内）：2.50 / 2.50 / 3.14 / 3.48 / 3.43 / 3.22 / 3.05 / 2.76 / 2.16 / 3.67 / 3.94 / 3.77 / 3.10 / 3.77 / 3.22 / 3.17 / 2.86 / 3.55。

### 7.2 字幕切点与场景切点（全部换成 SRT 帧号）

`make_captions.py ... --srt data/subtitles.srt` 写出 `alignStatus=aligned`，18 句帧号：
`0–75 / 75–150 / 150–244 / 244–348 / 348–451 / 451–548 / 548–639 / 639–722 / 722–787 / 787–897 / 897–1015 / 1015–1128 / 1128–1221 / 1221–1334 / 1334–1431 / 1431–1526 / 1526–1611 / 1611–1718`。

| 场景 | fromFrame | toFrame | 依据 |
|---|---:|---:|---|
| `s-title` | 0 | **150** | `captions[1].toFrame` |
| `s-schematic` | **150** | **722** | `captions[7].toFrame` |
| `s-replay` | **722** | **1334** | `captions[13].toFrame` |
| `s-keypoints` | **1334** | **1526** | `captions[15].toFrame` |
| `s-finale` | **1526** | 1800 | 片尾 |

示意段 3 步：`150–348`（一根K线）→ `348–548`（上影线有多长）→ `548–722`（位置才有意义），与 `captions[1]/[3]/[5]/[7].toFrame` 对齐；3 个标注 `360/410/600` 均落在新场景区间内（C05 通过）。

**片尾静帧窗口：1800 − 1718 = 82 帧（2.73 s）**，落在 C07 要求的 30–120 帧内。

### 7.3 严格自检（不带 `--allow-placeholder`）

```powershell
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --sync-next
# [sync-next] isFinale=False nextEpisode=engulfing
# C01–C20 全 pass（C16 skip：首批开篇无上一期）
# [pass] C07 片尾静帧窗口 — OK: 静帧 82 帧（2.7s）
# [pass] C13 alignStatus 纪律 — OK: aligned，证据已实测通过（SRT 句数与 captions 一致、
#        逐句帧号误差 <=1 帧、assets/voice.wav 存在、audioSrc 指向本期 assets）
# fail=0 warn=0 -> PASS
```

### 7.4 同步 / 渲染 / 流信息

```powershell
python engines/remotion/scripts/sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data
# public/pear-ta-notes/long-upper-shadow/assets/{README.md,voice.wav}
# public/pear-ta-notes/long-upper-shadow/data/{bars.json,compliance.json,script.draft.md,script.md,subtitles.srt}

cd engines/remotion
& $node node_modules\@remotion\cli\remotion-cli.js render src/index.ts Episode ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\episode.mp4 --props=...\props.json   # exit 0（3.7 MB）
& $node node_modules\@remotion\cli\remotion-cli.js render src/index.ts Episode ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\sample-10s.mp4 --props=...\props.json --frames=0-299   # exit 0（647 kB）
& $node node_modules\@remotion\cli\remotion-cli.js ffprobe ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\episode.mp4   # -> out/ffprobe.txt
```

`out/ffprobe.txt` 实测：**Duration 00:01:00.01**，Video **h264 / 1080×1920 / 30 fps**，Audio **aac (mp4a) / 48 kHz / stereo / 317 kb/s**（音轨存在）；`qa_media.py` M01 独立解析容器得 1800 帧、2 条轨道。

### 7.5 抽帧目检（10 帧，`out/contact-sheet.png` + `out/still-*.png`）

抽帧点：`0 / 200 / 450 / 600 / 760 / 1000 / 1300 / 1400 / 1600 / 1780`，覆盖片头、示意三步、回放起/中/满、要点、预告、片尾静帧。

- ✅ 底部「**字幕为草稿占位 · 待接 SRT 后重出**」小字**已消失**（`alignStatus=aligned` 后模板不再渲染）。
- ✅ 角标「梨子的技术笔记」、`EP.01/20`、常驻免责、字幕均在位；主视觉底 1380 / 字幕底 1520 / 免责顶 1560 三条隔离带无越界。
- ✅ 回放 60 根 K 线红涨绿跌、成交量带与两个标注（前期高位 / 长上影线）在位且未压字幕；示意段 3 步与标注正确。
- ✅ 片尾预告「下期 · 吞没形态：阳包阴与阴包阳」+「关注 · 下期继续」、1780 帧资料卡（数据来源 / 区间 / 放大免责）正确。
- ✅ 像素级回归 `python kit/tests/qa_media.py`：**9/9 PASS，fail=0**（含 M07 58 根逐根配色、M08 示意配色、M04/M05 版面与字幕带）。

### 7.6 本轮改动 / 新增文件（仓库相对路径）

```
projects/pear-ta-notes/episodes/long-upper-shadow/assets/voice.wav        (新增，正式配音)
projects/pear-ta-notes/episodes/long-upper-shadow/assets/README.md        (更新状态与音色/rate)
projects/pear-ta-notes/episodes/long-upper-shadow/data/subtitles.srt      (新增，18 句)
projects/pear-ta-notes/episodes/long-upper-shadow/data/script.md          (新增，正式稿；与 draft 逐字一致)
projects/pear-ta-notes/episodes/long-upper-shadow/data/compliance.json    (strict check 重跑写回)
projects/pear-ta-notes/episodes/long-upper-shadow/props.json              (captions/切点/audioSrc/alignStatus)
projects/pear-ta-notes/episodes/long-upper-shadow/out/episode.mp4         (重渲染，含音轨)
projects/pear-ta-notes/episodes/long-upper-shadow/out/sample-10s.mp4      (重渲染)
projects/pear-ta-notes/episodes/long-upper-shadow/out/ffprobe.txt         (重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/contact-sheet.png   (重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/still-{0000,0200,0450,0600,0760,1000,1300,1400,1600,1780}.png (重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/acceptance.md       (本文件)
engines/remotion/public/pear-ta-notes/long-upper-shadow/**                (sync_assets --clean --data)
```

未改动：`engines/remotion/src/**`、`kit/check_episode.py`、`kit/make_captions.py`、`data/bars.json`、`data/script.draft.md`（保留）。合成辅助脚本写在 `%TEMP%`，临时 MP3/WAV 分片随 `TemporaryDirectory` 自动删除，项目目录无残留分片。

### 7.7 失败与修复记录

1. `rate=+0%` 试跑总时长 **60.048 s**（超出 56–58 s 目标）→ 改用 `+5%` 得 **57.264 s**，一次命中，未再调整。
2. PowerShell 经 stdin 管道传中文会使文本变成 `?`（主理人已预警）→ 合成脚本写成 UTF-8 文件执行，中文只从脚本文本常量读取，命令行仅传 ASCII 参数。
3. PowerShell 工具实际 cwd 为临时目录，首次用相对路径写 `voice.wav`/`subtitles.srt` 落到了 `%TEMP%` → 显式复制/改用绝对路径后重跑 `make_captions`，最终文件位于期目录。
4. `Remove-Item` 包装函数不接受管道输入 → 改为 `Get-ChildItem ... | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Force }`。
5. `ffprobe` 输出经 `Out-File` 时中文路径出现乱码 → 改用从 `engines/remotion` 出发的 ASCII 相对路径重生成，`ffprobe.txt` 已干净。

---

## 8. 多音字发音修复轮（2026-12-23，当前最终结论）

> 本轮在 §7 基础上**只修配音发音**，口播稿/SRT/字幕文字/画面文案均不改字；§1–§7 按轮次保留，不删除历史。

### 8.1 问题与修复策略

- 用户听检反馈：云健 `zh-CN-YunjianNeural` 把「长上影线」读成 `zhǎng`，应读 `cháng`。共 4 处该读 `cháng` 被误读；第 7 句「长在什么位置」本就读 `zhǎng`，必须保留。
- edge-tts 不支持直接传拼音或 SSML 音素，采用**仅作用于 TTS 输入文本的同音字替换**：「常」只有 `cháng` 一个读音，可确定性保证发音。
- 可复用脚本 `projects/pear-ta-notes/kit/tts_edge.py`（后续 20 期共用），内置可维护词典 `PRONUNCIATION_RULES`，按最长匹配优先逐句替换；台账 `data/tts_notes.json` 记录每句 `scriptText / ttsText / replaced / startMs / endMs` 供逐句核对。

### 8.2 逐句替换对照（`scriptText` → `ttsText`）

| 句序 | 原稿 / 字幕 / SRT 文本 | TTS 输入文本 | 说明 |
|---:|---|---|---|
| 1 | 今天讲**长**上影线。 | 今天讲**常**上影线。 | 替换（cháng） |
| 3 | **长**上影线，就是一根K线。 | **常**上影线，就是一根K线。 | 替换（cháng） |
| 5 | 上影线多**长**，一眼能量出来。 | 上影线多**常**，一眼能量出来。 | 替换（cháng） |
| 15 | 记住一句：上影线越**长**， | 记住一句：上影线越**常**， | 替换（cháng） |
| 7 | 关键看它**长**在什么位置。 | 关键看它**长**在什么位置。 | **保留（zhǎng）**，不命中任何规则 |

其余 13 句 `scriptText == ttsText`。`captions[].text` 18 句与 `data/script.md` 逐字一致（观众看到「长上影线 / 多长 / 越长」），替换只发生在 TTS 输入层。

### 8.3 配音参数、时长与切点同步

| 项 | 本轮实测 |
|---|---|
| 合成命令 | `python projects/pear-ta-notes/kit/tts_edge.py projects/pear-ta-notes/episodes/long-upper-shadow --voice zh-CN-YunjianNeural --rate +5% --gap-ms 120` |
| `assets/voice.wav` | **57.360 s**（1,376,640 帧 / 2,753,324 字节，24 kHz / mono / s16le），与 §7 同参 `+5%` / `120 ms`，无需调 rate |
| `data/subtitles.srt` | 18 条，零重叠首尾相接，末条 `00:00:53,688 --> 00:00:57,360`；文本取自原稿一字未改 |
| 片尾静帧窗口 | **79 帧（2.63 s）**，落在 C07 要求的 30–120 帧内 |
| 场景切点 | `0 / 148 / 721 / 1333 / 1525 / 1800`（= 0 / `captions[1].toFrame` / `[7]` / `[13]` / `[15]` / 1800） |
| 示意段 steps | `148–348 / 348–547 / 547–721`（= `captions[1]/[3]/[5]/[7].toFrame`） |

### 8.4 严格自检、同步与渲染验收

```powershell
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --sync-next
# [sync-next] isFinale=False nextEpisode=engulfing
# C01–C20 全 pass（C16 skip：首批开篇无上一期）
# [pass] C07 片尾静帧窗口 — OK: 静帧 79 帧（2.6s）
# [pass] C13 alignStatus 纪律 — OK: aligned，证据已实测通过（SRT 句数与 captions 一致、
#        逐句帧号误差 <=1 帧、assets/voice.wav 存在、audioSrc 指向本期 assets）
# fail=0 warn=0 -> PASS（exit 0）

python engines/remotion/scripts/sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data
# exit 0：assets 2 files + data 6 files 同步到 engines/remotion/public/
```

- 重渲染 `out/episode.mp4`（3.7 MB）、`out/sample-10s.mp4`（646.3 kB）、`out/ffprobe.txt`、`out/contact-sheet.png`、`out/still-{0000,0200,0450,0600,0760,1000,1300,1400,1600,1780}.png`。
- `out/ffprobe.txt`：**Duration 00:01:00.01**，Video **h264 / 1080×1920 / 30 fps**，Audio **aac (mp4a) / 48 kHz / stereo / 317 kb/s**；10 帧目检占位小字未出现，字幕仍为「长上影线 / 多长 / 越长」原字。
- 像素与静态回归：`qa_media.py` **9/9 PASS（fail=0）**，`qa_static.py` **32/32 PASS（fail=0）**。

### 8.5 本轮改动 / 新增文件（仓库相对路径）

```
projects/pear-ta-notes/kit/tts_edge.py                                     (新增，20 期通用 TTS 脚本)
projects/pear-ta-notes/episodes/long-upper-shadow/assets/voice.wav          (重生成，57.360s)
projects/pear-ta-notes/episodes/long-upper-shadow/data/subtitles.srt        (重生成，18 句时序更新/文字未改)
projects/pear-ta-notes/episodes/long-upper-shadow/data/tts_notes.json       (新增，发音逐句台账)
projects/pear-ta-notes/episodes/long-upper-shadow/data/compliance.json      (strict 自检重跑写回)
projects/pear-ta-notes/episodes/long-upper-shadow/props.json                (captions + scenes/steps 切点同步；文字未改)
projects/pear-ta-notes/episodes/long-upper-shadow/out/episode.mp4           (重渲染)
projects/pear-ta-notes/episodes/long-upper-shadow/out/sample-10s.mp4        (重渲染)
projects/pear-ta-notes/episodes/long-upper-shadow/out/ffprobe.txt           (重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/contact-sheet.png     (重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/still-*.png           (10 张重生成)
projects/pear-ta-notes/episodes/long-upper-shadow/out/acceptance.md         (追加 §8)
engines/remotion/public/pear-ta-notes/long-upper-shadow/**                  (sync_assets --clean --data)
```

未改：`data/script.md`、`data/script.draft.md`、`data/bars.json`、`kit/check_episode.py`、`kit/make_captions.py`、`engines/remotion/src/**`、`props.captions[].text`。合成临时 MP3/WAV 分片位于 `%TEMP%` 并随 `TemporaryDirectory` 自动清理。

### 8.6 失败与处理记录

1. 首次调用 edge-tts 连接 `speech.platform.bing.com:443` 超时：本机 Windows 系统代理 `127.0.0.1:7897` 未被 aiohttp 默认读取（无 `HTTPS_PROXY` 环境变量）。→ 在 `tts_edge.py` 新增 `detect_proxy()`（显式 `--proxy` > `HTTPS_PROXY` > Windows 注册表 `ProxyEnable/ProxyServer`），传入 `Communicate(proxy=...)`，重跑一次成功。
2. PowerShell 控制台捕获中文输出出现乱码显示，但产物文件经 UTF-8 读取校验全部正确（`script.md`/`subtitles.srt`/`tts_notes.json`/`props.json` 逐字比对通过）。

