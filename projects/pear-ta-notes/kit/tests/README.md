# pear-ta-notes · QA 验证脚本（可复跑）

> 全部脚本**只读**交付物（`engines/remotion/src/templates/ta/`、`engines/remotion/src/*.tsx|ts`、`engines/remotion/scripts/sync_assets.py`、`kit/*.py|json`、`episodes/long-upper-shadow/props.json|data/bars.json`）；
> 写入仅限 `episodes/long-upper-shadow/out/qa/` 与本目录。环境：Windows PowerShell，node 不在 PATH（用绝对路径）。

## 运行前置（PowerShell）

```powershell
Set-Location "d:\今日头条"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8   # 中文输出不乱码
$node = "C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe"
```

## 1. 指标纯函数单测（Node 24 原生加载 .ts）

```powershell
& $node projects\pear-ta-notes\kit\tests\test_indicators.mjs
# 期望：---- test_indicators: total=39 passed=39 failed=0 / EXIT=0
```

覆盖 `engines/remotion/src/templates/ta/indicators.ts` 的 `sma / ema / macd / boll / kdj`：
未满窗返回 null、常数序列 MACD≈0、手算小数例（ema/macd/kdj 首值）、BOLL 上下轨 = mid ± 2*总体std、
KDJ 值域与 J = 3K−2D、输出长度与有限数校验。

## 2. 静态合规 + 数据/契约独立校验（不依赖 kit/check_episode.py 的结论）

```powershell
python projects\pear-ta-notes\kit\tests\qa_static.py
# 期望：---- qa_static: total=32 pass=32 fail=0 / EXIT=0
```
第三轮（TTS 正式对齐）口径：S29 抽帧清单改为本轮 10 张（0000/0200/0450/0600/0760/1000/1300/1400/1600/1780）；
S30 改为断言 `alignEvidence` 如实记录 aligned（SRT 18 句、voice.wav、audioSrc 指向本期 assets、problems=[]）、
`strict fail=0/warn=0`、C13 pass。

含：ta 目录 19 文件清单；源码禁项（transition/animation/@keyframes/Math.random/Date.now/setTimeout/
setInterval/repeat:-1/`<img`/overflow/`scale(`）去注释后 0；十六进制色值 0；无写死主题名；
`CaptionTrack bottom={SAFE.bottom}`；CHART 底边 1380 < 1520；props 无绝对路径/无 BOM/无「已对齐」；
免责三段逐字 == PRD §3.7（硬编码，不读 kit 词表）；schedule 20 期 == PRD §3.5 逐字；
nextEpisode == 排期表 EP02；场景/steps/字幕连续性；A 类避雷词独立词表扫描（含示意标注与 episodeTitle，45 条文本 0 命中）；
必现合规表达 4/4；kit 词表 == PRD 全表（防"词表写窄"）；bars.json 结构/OHLC/交易日核对；
endDate ≤ fetchedAt − 30 工作日；acceptance.md 数字复算（11-02 OHLC / 上影 1.80 / 84.5% / 2.42% / 极值）；
types.ts + Composition.tsx + sync_assets.py 向后兼容静态检查；
**S30–S32（第二轮新增）**：交付 `compliance.json` 扫描 50 条上屏文本 + `alignEvidence` 如实记录
placeholder（srt/voice 均不存在）+ `note` 不称"取 SRT 句帧号/证据实测通过"；`kit/README.md` §3 覆盖
新扫描面与 aligned 证据三项；`check_episode.py` 可编译且含 `collect_texts`/`check_aligned_evidence`/`alignEvidence`。

## 3. 机器自检脚本 check_episode.py 负向测试（关键，第二轮回归版）

```powershell
python projects\pear-ta-notes\kit\tests\qa_negative.py
# 期望：---- qa_negative(round3/aligned): 原 26 例 26/26 符合；新增回归 16/16 符合；合计 42/42 符合 / EXIT=0
#       末尾会清理 out/qa/neg/（不在 projects/ 留临时副本）
```
第三轮（TTS 正式对齐）口径：复制件默认带真实 `subtitles.srt` + `voice.wav`；
P01 改为 **strict 基线**（不带 `--allow-placeholder`，exit 0 / fail=0 / warn=0，compliance 与交付整体等价）；
P02 改为注入 `alignStatus=placeholder` 后不带开关 → C13 fail；N24/N25/R02 显式删除 SRT/voice.wav 以保留原拦截断言。

- 把 `episodes/long-upper-shadow` 复制到 `out/qa/neg/<case>/`（不动原件），逐项注入违规，跑
  `kit/check_episode.py`：期望 **非 0 退出 + 对应 C-id 为 fail**。
- 正向基线 P01：不带开关（strict）必须 exit 0、fail=0、warn=0，且生成的 `compliance.json` 与交付的
  `data/compliance.json` **整体等价**（含 `alignEvidence`、`scannedTextCount=50`、`note` 文案）；P02 注入 placeholder 后不带开关必须 C13 fail。
- **原 26 例**：P01/P02 + N01–N24（避雷词、免责改字、场景断点、预告不一致、终点纪律、markers 假日期、
  字幕字数/重叠、note 非逐字、aurora、绝对路径、isFinale 收口冲突、静帧窗、bars 非法、duration 改错…）。
- **N25–N28**：第一轮的 4 个闸门盲区（原 O01–O04）现在**全部应被拦**：aligned 无 SRT → C13；
  `marks[].label`/`replay.markers[].label`/`episodeTitle` 塞避雷词 → C11。
- **R01–R07（D2 aligned 证据链）**：R01 正向对照 = 自造正确 SRT + `assets/voice.wav` + `audioSrc` → **exit 0 / C13 pass**；
  R02 缺 `voice.wav`、R03 SRT 帧号差 6 帧、R04 `audioSrc` 为空、R05 SRT 17 句≠18、R06 绝对路径、R07 别期路径 → 均 C13 fail（R06 兼 C20）。
- **R08–R12（D1 扫描面）**：`replay.name="买点股份"`、`steps[0].label="买点"`、
  `dataSourceLabel` 加「推荐」、`brand="买点笔记"`、`nextEpisode.title="买点来了"` → C11（部分兼 C10/C18/C01/C14）。

## 4. 渲染产物 / 抽帧像素级校验（PIL + 纯 Python 解析 MP4 盒）

```powershell
python projects\pear-ta-notes\kit\tests\qa_media.py
# 期望：---- qa_media: total=9 pass=9 fail=0 / EXIT=0
```

含：episode.mp4 容器（mvhd 60.01s / stsz 1800 帧 / 1080×1920 / 2 条轨道含音轨）；10 张 still 尺寸与底色 == #0B0E14；
角标/EP 号/常驻免责每张在位；三条隔离带纯底色（顶 160 / 主视觉底 1380 / 字幕底 1520 / 免责顶 1560）；
字幕底边实测 1519 ≤ 1520；四边无裁切；回放段 60 根 K 线逐根采样实体色 == SEMANTIC.up/down（58 根可采样，0 错色）；
示意段 4 个 candle 采样点（含叠在区间带上的两根）；回放段标头/刻度/日期轴/量带存在。

## 5. 行情数据独立复核（联网，只读）

```powershell
python projects\pear-ta-notes\kit\tests\qa_refetch.py
# 期望：EXIT=0（重拉成功且一致）｜EXIT=3=环境/网络未能复核（不算产品失败）｜EXIT=1=不一致
```

重新向 akshare 拉 `000858` 前复权（先 `stock_zh_a_hist_em`，失败降级 `stock_zh_a_hist_sina`），
与 `data/bars.json` 逐日比对（OHLC 容差 0.005；同源要求逐字段一致，跨源仅比较 OHLC 与量级）。
**不写任何文件**。

## 6. 其他一次性验证（渲染命令，见 qa-report.md 命令摘录）

- typecheck：`& $node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json`（cwd=`engines/remotion`）
- 主题无关性：把 props 复制成 `out/qa/props-ink_gold.json`（theme=ink_gold）后 `remotion still` f200 / f1300
- 向后兼容：`remotion compositions` + `remotion still`（china-industry-map yichang）、
  `sync_assets.py` 不带 `--data` 的行为
- 字幕切点抽帧：f65/66、f239/240、f1739/1740（`remotion still`，产 `out/qa/cap-*.png` → `cap-boundaries.png`）
- 整片重渲染：`remotion render ... out/qa/rerender-episode.mp4`（与交付 `episode.mp4` SHA256 一致）

## 7. TTS 正式对齐轮独立实测（第三轮新增，只读）

```powershell
python projects\pear-ta-notes\episodes\long-upper-shadow\out\qa\qa_aligned_verify.py
# 期望：---- 25/25 PASS, 0 FAIL, 1 OBS / EXIT=0
```

覆盖：script.md ↔ script.draft.md ↔ SRT ↔ captions 逐字一致、每句 ≤16 字、A 类避雷词 0；
WAV 头（24 kHz/mono/s16le/44 B 头/1,374,336 帧）、全片 RMS/峰值/削波、逐句 RMS 与起止能量包络、
public 与期目录 voice.wav SHA256 一致；WAV 总时长 ↔ SRT 末句 ↔ captions 末句帧号三方差 ≤0.2s；
逐句帧号误差 ≤1 帧、场景/示意 steps 切点、静帧窗口、alignStatus/audioSrc。
OBS 项如实记录：逐句语音结束到 SRT 句末静音 0.852–0.984 s（与验收记录声称的「句间静音 120ms」不符），
字幕切换均落在静音段内、未截断语音，节奏需人工听检。

