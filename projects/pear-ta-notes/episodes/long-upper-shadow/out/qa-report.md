# QA 验证报告 · EP01 `long-upper-shadow`（ta 模板 / placeholder 版）

> 验证人：QA（Edward）｜第一轮：2026-12-22 00:04–00:17｜**第二轮回归（D1/D2 补强后）：2026-12-22 00:25–00:30，见 §8（结论以 §8 为最终状态）**
> 验证对象：`projects/pear-ta-notes/`（project.json、kit/*、episodes/long-upper-shadow/*）+ `engines/remotion/src/templates/ta/`（19 文件）、`src/types.ts`、`src/Composition.tsx`、`scripts/sync_assets.py`
> 方法：**独立实测**（不复述工程师结论）。静态检查 + 机器自检脚本负向注入 + 数据独立重拉 + 像素级抽帧校验 + 整片重渲染哈希比对 + 指标单测。
> 环境：node = `C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe`（不在 PATH）；系统无 ffprobe/ffmpeg（用 `remotion ffprobe` 与纯 Python MP4 盒解析）；Python 3.14.3 / PIL 12.3.0 / akshare 1.20.65 / pandas 3.0.6。

---

## 0. 结论摘要

| 验证套件 | 结果 |
|---|---|
| `tsc --noEmit -p tsconfig.json`（strict + noUnusedLocals） | **exit 0**，零诊断 |
| 指标纯函数单测 `kit/tests/test_indicators.mjs` | **39/39 PASS** |
| 静态合规 + 数据/契约独立校验 `kit/tests/qa_static.py` | 第一轮 **29/29**；第二轮（加 S30–S32）**32/32 PASS** |
| 自检脚本负向测试 `kit/tests/qa_negative.py` | 第一轮 **26/26 符合**（+4 观察项未拦）；第二轮回归 **42/42 符合**（原 26/26 + 新增 16/16；原观察项已全被拦，见 §8） |
| 成片/抽帧像素校验 `kit/tests/qa_media.py` | **9/9 PASS** |
| 行情独立重拉 `kit/tests/qa_refetch.py` | **exit 0**（新浪同源逐字段可复现；东财 OHLC 60/60 天一致） |
| 整片重渲染（到 `out/qa/`，不覆盖原件） | **exit 0**，与交付 `episode.mp4` **SHA256 完全一致** |
| PRD §4 验收 16 条 | **16/16 PASS**（其中 #3 为 placeholder 口径、#5 全矢量替代）—— 见 §2 |
| 缺陷（阻断） | **0** |
| 非阻断改进项（闸门加固） | 第一轮 2（D1、D2）；**第二轮：D1/D2 已修并经回归验证关闭（§8）→ 现存 0** |
| 提示/观察（非缺陷） | 4（N1–N4） |
| **路由判定（最终）** | **NoOne**（本轮无阻断缺陷、D1/D2 已关闭；发布闸门仍需作者定稿/配音/SRT，见 §8.5） |

**一句话**：工程师的交付在其自称的 placeholder 口径下**经独立实测成立**——成片可重渲染复现（字节一致）、合规文案/排期/数据/版式逐项机器验证通过、源码无禁项且主题无关；第一轮发现的 2 处闸门盲区（D1/D2）已在第二轮回归中**实测修复并关闭**；但**这不是正式发布件**（无配音、无 SRT、字幕切点为草稿估算）。

---

## 1. 实际执行的命令与结果摘录

### 1.1 类型检查与源码 grep
```powershell
cd d:\今日头条\engines\remotion
& $node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json     # -> 无输出，exit 0
```
- `ta/` 目录共 **19 文件**（与架构清单一致）。
- 禁项 grep（`transition|animation|keyframes|Math\.random|Date\.now|setTimeout|setInterval|repeat:\s*-1|<img|overflow|scale\(`）：**原始文本 0 命中、去注释后 0 命中**（工程师 §5.2 说"注释里曾有字眼、已改写"，实测现在连注释也没有）。
- 十六进制色值 `#[0-9A-Fa-f]{6}`：**0 命中**（含注释）。
- 主题名字面量（terminal/ink_gold/paper/amber/aurora/…）：**0 命中**；`getTheme(` 21 处；`useCurrentFrame`/`interpolate` 驱动，`spring` 0 处（`motion/index.ts` 的 fadeIn/slideUp 内部才用 spring）。
- `TaTemplate` 使用 `<CaptionTrack … bottom={SAFE.bottom} fontSize={56}>`，无 `bottom={130}`。
- `CHART={60,262,870,1118}` → 底边 **1380**；字幕底边 = 1920 − SAFE.bottom(400) = **1520**；余量 140px（且实测隔离带纯底色，见 §1.4）。

### 1.2 自检脚本 `kit/check_episode.py`
- **正向复跑**（复制件 + `--allow-placeholder`）：`exit 0`，20 条 C01–C20 全部产出，仅 **C13 warn**（placeholder 放行，附"画面已标注草稿占位"）、**C16 skip**（EP01 无上一期）；**与交付的 `data/compliance.json` 逐条（id/status/detail）完全一致** → 自检记录可复现。
- **不带 `--allow-placeholder`**：`exit 1`、C13 fail（placeholder 被拦）。
- **24 个负向注入全部被拦**（详见 §1.3）。

### 1.3 负向测试明细（`out/qa/neg/<case>/` 临时副本，原件未动）

| 用例 | 注入 | 期望 | 实测（failed ids） |
|---|---|---|---|
| N01 | 字幕塞「买点」 | C11 | rc=1, C11 ✓ |
| N02 | points[] 塞「买点」 | C11 | rc=1, C11 ✓ |
| N03 | 常驻免责删 1 字 | C18 | rc=1, C18 ✓ |
| N04 | 片尾放大免责改字 | C18 | rc=1, C18 ✓ |
| N05/N06 | 场景切点断开 / 重叠 | C03 | rc=1, C03 ✓（两例） |
| N07 | `nextEpisode.title` 改错 | C14 | rc=1, C14 ✓ |
| N08 | `fetchedAt` 改近（距 endDate 21 工作日） | C09 | rc=1, C09 ✓ |
| N09 | `markers[].date` 不在 bars | C10 | rc=1, C10 ✓ |
| N10 | 某句字幕 17 字 | C06 | rc=1, C06 ✓ |
| N11 | 示意段 note 非逐字 | C05 | rc=1, C05 ✓ |
| N12 | theme=aurora | C01 | rc=1, C01 ✓ |
| N13 | props 绝对路径 | C20 | rc=1, C20 ✓ |
| N14 | isFinale=true + 「下期讲」+ nextEpisode=null | C14,C15 | rc=1, C14+C15 ✓ |
| N15 | 字幕重叠 | C06 | rc=1, C06 ✓ |
| N16 | 末句 toFrame=1790（静帧窗 10 帧） | C07 | rc=1, C07 ✓ |
| N17/N18/N19 | bars OHLC 非法 / 日期乱序 / count 不符 | C08 | rc=1, C08 ✓（三例） |
| N20 | replay.name ≠ bars.name | C10 | rc=1, C10 ✓ |
| N21 | steps 断开 | C05 | rc=1, C05 ✓ |
| N22 | screenText 塞「买点」 | C11 | rc=1, C11+C14 ✓ |
| N23 | durationInFrames=1799 | C01 | rc=1, C01 ✓ |
| N24 | aligned + 文本出现「已对齐」但无 SRT | C13 | rc=1, C13 ✓ |

**闸门盲区观察（期望被拦但实测 `rc=0`，计入 §3 D1/D2）**：
- O01 `alignStatus` 改 `aligned`、无 `data/subtitles.srt` → **未拦**，且 `compliance.note` 写成「alignStatus=aligned（切点逐句取 SRT 句帧号）」——自证即通过，且会替无证据的期写"取自 SRT"。
- O02 示意段 `marks[].label` 塞「买点」→ **未拦**。
- O03 `replay.markers[].label` 塞「卖点」→ **未拦**。
- O04 `episodeTitle` 改「买点来了」→ **未拦**。

> 说明：PRD §4 #10 的明文范围是"口播稿 + 全部字幕文本"，当期实际内容 0 命中（我另用独立词表按更宽口径扫了 45 条上屏文本，也 0 命中）；O02–O04 属"上屏文本"扩展面，为闸门盲区而非当期违规。

### 1.4 成片与抽帧（像素级）
```powershell
& $node node_modules\@remotion\cli\remotion-cli.js ffprobe ..\..\projects\pear-ta-notes\episodes\long-upper-shadow\out\episode.mp4
# Duration: 00:01:00.00 | Stream: h264, 1080x1920, 30 fps, yuvj420p, 仅 1 条视频轨（无音轨，audioSrc="" 占位）→ exit 0
```
- **纯 Python 读 MP4 盒**（不经 ffprobe）：`mvhd` duration=**60.00s**，视频轨 `stsz` sample_count=**1800**，`tkhd` **1080×1920**；`sample-10s.mp4` = 10.0s / 300 帧（旁证）。
- **整片重渲染**到 `out/qa/rerender-episode.mp4`：exit 0，耗时 124.6s，**SHA256 = 7212A7BB…8A606F，与交付 `episode.mp4` 完全一致**（渲染确定性、成片与源码一致）。
- **10 张 still 实测**（`qa_media.py` 9 项全 PASS）：
  - 尺寸 1080×1920，底色 (11,14,20) = terminal.ground ✓；
  - 角标 accent 像素 + `EP.01 / 20` muted 像素 + 底部常驻免责 muted 像素：**10/10 张在位（含 f0）**；
  - 三条"隔离带"纯底色：y∈[153,158]（顶 SAFE.top=160 之上）、y∈[1382,1416]（主视觉底 1380 → 字幕顶）、y∈[1522,1558]（字幕底 1520 → 免责顶 1560）→ **10 张 × 3 带 0 个非底色像素**；
  - **字幕底边实测 max y = 1519 ≤ 1520**（8 张有字幕帧一致）；f1780 字幕区为空（片尾静帧）；f0 字幕区为空（f0–f3 淡入，见 N2）；
  - 四边：全帧包围盒 min x=60 / max x=951 / min y=160 / max y=1817；左 0–55、右 1025–1080、下 1830–1920 纯底色 → **零裁切、无出界**；
  - **回放段 K 线配色**：按 `taFrame.ts` 公式复算 PRICE_BOX/scale(±6%)/bodyWidth(7.85px)/indexToX，对 still-1300 **60 根逐根采样实体像素**（58 根实体 ≥4px 可采样）：**涨红 34 / 跌绿 24，错色 0**；量带红/绿混色像素 27403 px 存在；
  - **示意段 candle**：still-0200/0600 共 4 个采样点（含叠在区间带上的两根）全部 == SEMANTIC.up/down；
  - 回放段标头（ink 3797px）/区间与前复权（muted 2776px）/价格刻度（1844px）/日期轴（1802px）均存在。
- **字幕切点抽帧**（f65/66、f239/240、f1739/1740，`out/qa/cap-boundaries.png` 目检）：`今天讲长上影线。→ 六十秒说清怎么认。`（切 66）、`长上影线，就是一根K线。→ 冲高之后，收盘又落回来了。`（切 240）、末句「两根K线怎么吃掉一整天的涨跌。」在 f1739 在屏、f1740 消失（切 1740，静帧资料卡起点）→ **与 `captions[].fromFrame/toFrame` 逐帧一致**（但切点本身是草稿估算，见 §7）。
- **目检**（contact-sheet + f0/f200/f600/f730/f900/f1300/f1400/f1650/f1780 全尺寸）：无文字重叠、无裁切、无错色；f1650/f1780 的「吞没形态：阳包阴与阴包阳」与排期表 EP02 标题逐字一致；f1780 放大免责全文、数据来源、区间、关注引导齐全。

### 1.5 数据真实性（独立重拉）
```
本地快照：五粮液 000858 2026-08-06~2026-11-05 共 60 根
source = akshare 1.20.65 stock_zh_a_hist_sina(period=daily, adjust=qfq)
```
- `qa_refetch.py` **第 1 次**：东财 `stock_zh_a_hist_em` 成功（60 交易日）→ **OHLC 60/60 天完全一致**；成交量与本地（新浪口径）有 **8 天差 0.10%–0.26%**（如 2026-11-03：34,567,700 手×100 vs 34,528,839 股），属两源成交量口径微差，非编造/错数。
- **第 2 次**：东财被限流（`Push2RateLimitError`，与工程师 §6.4 描述一致）→ 自动降级新浪 `stock_zh_a_hist_sina` 成功：**60/60 天 o/h/l/c/v 逐字段完全一致，量最大相对差 0.000%** → 本地 `bars.json` 可从其声明的数据源**逐字节复现**。
- 抽查（两源一致）：**2026-11-02 o=74.50 h=76.30 l=74.17 c=74.25**；**2026-10-27 h=76.30**（o=75.21 l=75.06 c=75.38）；2026-08-06、2026-11-05 一致。
- 结构复核：60 根、日期严格递增且均为工作日、无双休日、OHLC 关系合法（h≥max(o,c)、l≤min(o,c)、h≥l、l>0）、v>0；`count=60`、`adjust=qfq`、`startDate/endDate` == 首尾 bar；`replay` 三元与 bars 元数据逐字一致；`endDate(2026-11-05)` 距 `fetchedAt(2026-12-21)` **32 个工作日 ≥ 30**；`fetchedAt` 早于今天（2026-12-22）。
- acceptance.md 数字复算全部成立：上影 76.30−max(74.50,74.25)=**1.80**；振幅 2.13 → **84.5%**；/收盘 **2.42%**；区间低点 2026-09-30 **68.68**、高点 2026-08-10 **76.70**。

### 1.6 主题无关性 & 向后兼容
- `theme=ink_gold`（无 `fonts.label`）复制件渲染 still f200 / f1300：**exit 0**，无缺字/豆腐块/报错；画面变墨绿黑底 + 古金色，字体回退到 subtitle 栈（宋体），K 线仍红涨绿跌 → **`monoStack = fonts.label ?? fonts.subtitle` 生效，模板 token 无关**（图见 `out/qa/theme-ink_gold-f200.png`、`-f1300.png`）。
- `remotion compositions`：ta props → `Episode 30fps 1080x1920 1800 帧 (60.00s)`；换用 **yichang（map）props** → `Episode 30fps 1080x1920 13662 帧`，仍正常列出（exit 0）。
- `remotion still`（yichang map，f100）→ **exit 0**，画面正常（`out/qa/yichang-map-f100.png`）→ map 模板未被改坏。
- `sync_assets.py` **不带 `--data`**（对 yichang）：exit 0，复制 208 文件，**未创建** `public/china-industry-map/yichang/data/`（前/后目录对比只有 `assets`）→ 默认关、向后兼容成立。`--data` 路径本期已用（`public/pear-ta-notes/long-upper-shadow/data/bars.json` 在位）。

### 1.7 指标纯函数单测（`kit/tests/test_indicators.mjs`，39 项）
`sma`（窗口不足/前 n−1 个 null/n≤0/常数）、`ema`（SMA 种子 + 递推手算例）、`macd`（常数序列 dif/dea/hist≈0 且 null 位对齐、手算小数例 [1..6] fast2/slow3/sig2、hist==2(dif−dea)）、`boll`（mid==sma、总体 std、up/low 对称、常数序列退化）、`kdj`（窗口不足/一字序列=50/上行段值域 0–100/J==3K−2D/首值手算 65.873/55.291/97.619）→ **39/39 PASS**。

---

## 2. PRD §4 验收标准逐条判定（16 条）

| # | 验收项 | 判定 | 依据 |
|---|---|---|---|
| 1 | 时长 60.0s±0.5（ffprobe 与 `durationInFrames=1800` 一致，帧数 1800±15） | **PASS** | mvhd 60.00s；stsz **1800 帧**；`remotion ffprobe` 00:01:00.00；`durationInFrames=1800` |
| 2 | 1080×1920、30fps、竖屏；ffprobe 解码无错误 | **PASS** | ffprobe：h264 1080x1920 30fps，无报错；tkhd 1080.0×1920.0；10 张 still 1080×1920 |
| 3 | 每条字幕 ≤16 字、一句一屏；切点=句帧号（抽查 3 处） | **PASS（placeholder 口径）** | 18 句全部 ≤16 字（最长 16：`五粮液，2026年8月到11月。`），总字数 210（PRD §3.8 目标 190–210 内、硬边界 180–220 内），零重叠相接；f65/66、f239/240、f1739/1740 抽帧与 `fromFrame/toFrame` 逐帧一致。**但切点是 `--draft` 按字数估算、非 SRT 句帧号** → 正式发布仍须重做 |
| 4 | 字幕底边 ≤1520；字幕与主视觉零重叠 | **PASS** | 字幕底边实测 **1519**；隔离带 y∈[1382,1416]、[1522,1558] 纯底色（10 张） |
| 5 | 主视觉 objectFit:cover 满铺、无 overflow:hidden、无 scale | **PASS（以全矢量替代）** | 全片无任何位图（grep `<img`/`Image`=0），主视觉为 `<svg width=1080 height=1920 viewBox 0 0 1080 1920>` 满画布自绘；`overflow`/`scale(` 0 命中。等价满足"零裁切"，但严格说没有 `objectFit` 属性可查 |
| 6 | 全片每帧左上「梨子的技术笔记」+ `EP.0N / 20` | **PASS** | `TaFraming` 无条件渲染；10 张 still（含 f0）角标 accent 与 EP muted 像素均在位 |
| 7 | 免责常驻全片在场；末 2s 放大版逐字全文；数据来源小字 | **PASS** | 10/10 张免责在位；静态资料卡窗口 f1740–1800（60 帧=2s，代码 `frame≥max(captions.toFrame)`）；f1780 目检全文逐字、含「数据来源：公开行情数据（前复权）」「区间 2026-08-06 至 2026-11-05」 |
| 8 | 示意段「示意 · 非统计口径」 | **PASS** | `SchematicScene` 常驻；still-0200/0600 目检在位（y≈1334，不压图/不压字幕） |
| 9 | 回放段真实名称+区间+前复权 | **PASS** | 「五粮液 · 000858」「前复权 · 2026-08-06 至 2026-11-05」；像素层标头 ink/区间 muted 均命中 |
| 10 | 避雷词 A 类命中 0；B 类带限定 | **PASS** | 独立词表（PRD §3.7 硬编码，不读 kit 词表）扫 45 条上屏文本：**0 命中**；kit 词表与 PRD 全表 49 词完全一致（防写窄）；B 类（见顶/突破/主力/支撑/背离）本期未使用 |
| 11 | 片尾「下期」与排期表下一期逐字一致；EP20 收口 | **PASS（EP20 部分不适用）** | `nextEpisode.title`=`吞没形态：阳包阴与阴包阳` == schedule items[1].title；screenText=`下期 · 吞没形态：阳包阴与阴包阳`；f1650/f1780 目检逐字一致；isFinale=false 正确。**EP20 收口路径无真实 props，仅以负向注入 N14 验证 C14/C15 拦截成立** |
| 12 | bars.json 含 7 项元数据；endDate ≤ fetchedAt−30 交易日 | **PASS** | 7 项齐；32 工作日（独立重算）；独立重拉 OHLC 60/60 一致 |
| 13 | 抽样 20 根 K 线涨用 up/跌用 down，无错色；accent 未用于 K 线本体 | **PASS** | 58 根逐根像素采样 0 错色（涨红 34 / 跌绿 24）；示意段 4 点全对；`CandleShape` 只取 `SEMANTIC.up/down`（平盘 muted），源码无 accent 用于柱体 |
| 14 | 源码 grep 无禁项 | **PASS** | 原始 & 去注释后均 0 命中（含注释 0 色值） |
| 15 | render 退出码 0；props 无绝对路径、UTF-8 无 BOM | **PASS** | 整片重渲染 exit 0 且 SHA256 字节一致；props 0 绝对路径、无 BOM（7 文件均无 BOM） |
| 16 | 自检记录落 out/（抽帧拼版+ffprobe+合规自查）可复现 | **PASS（含 1 处轻微偏差）** | out/ 有 contact-sheet.png、ffprobe.txt、acceptance.md、10 张 still；`check_episode.py` 复跑结果与交付 `data/compliance.json` 逐条一致。**轻微偏差**：合规自查 json 在 `data/compliance.json`（P0-10 指定处）而非 `out/`；另 `ffprobe.txt` 头部夹带了 PowerShell 的 `NativeCommandError` 噪声（`2>&1` 造成），不影响内容 |

> 统计：**16/16 PASS**，其中 #3 为「PASS（placeholder 口径，正式发布不成立）」、#5 为「PASS（以全矢量替代 objectFit）」、#11 的 EP20 分支为「不适用，已用负向测试覆盖」。

---

## 3. 缺陷清单

### 阻断缺陷：**无**

工程师交付物在当期内容、渲染、数据、版式、契约兼容上与 PRD/架构一致；无一处断言失败指向源码错误（我自己的负向测试脚本曾写错 1 处字数（N10 初版 16 字非 17 字），属 QA 测试自身 bug，已自修，不计入缺陷）。

### 非阻断 · 自检闸门盲区（属 `kit/check_episode.py` 源码层面，严重级别：低）

**D1 · C11 避雷词扫描范围未覆盖全部上屏文本**　→ **第二轮已修并经回归验证关闭（§8.4）**
- 现象：`collect_texts()` 只扫 `captions/points/headline/sub/nextEpisode.screenText|voiceHook/disclaimer`，**不扫** `scenes[].schematic.steps[].label`、`schematic.marks[].label`、`replay.markers[].label`、`episodeTitle`（后两者/前者都会上屏）。
- 复现：`qa_negative.py` O02/O03/O04（注入「买点」「卖点」到 marks.label / markers.label / episodeTitle）→ `check_episode.py` **exit 0，未拦**。
- 影响：当期内容干净（我以独立词表宽口径 45 条文本实测 0 命中），**不影响本期验收**；但后续期若在标注文案里写违规词，闸门不会报。
- 建议：把 schematic 的 label、marks.label、replay.markers.label、replay.name、episodeTitle 纳入 `collect_texts()`（与我 `qa_static.py` 的 45 条口径对齐）。

**D2 · C13 的「aligned」仅凭自证，且会替无证据的期生成 SRT 断言**　→ **第二轮已修并经回归验证关闭（§8.4）**
- 现象：把 `alignStatus` 改为 `aligned`、目录里没有 `data/subtitles.srt`、内容也未变 → `check_episode.py` **exit 0**，并在 `compliance.json.note` 写入「alignStatus=aligned（切点逐句取 SRT 句帧号）」。
- 复现：`qa_negative.py` O01。
- 影响：本期为 placeholder（未触发）；但闸门可被 `alignStatus: aligned` 一行绕过，且生成与事实不符的合规记录。
- 建议：`aligned` 时要求存在 SRT 证据文件（如 `data/subtitles.srt` 或 `data/align.json`，且解析句数 == captions 句数），否则 fail；或至少不要生成"取自 SRT"的断言。

### 提示/观察（非缺陷，不建议返工）

- **N1 日期轴最右标签略出安全区**：still-1300 中日期轴 `11-05` 右缘 x=**947**，超 `SAFE.right` 边界 930 约 17px（画布右缘仍余 133px，无裁切）；刻度区左缘 77（在 SAFE.left=60 内）。轻微版式 nit。
- **N2 首句字幕 f0–f3 不可见**：`CaptionTrack` 有 4 帧 opacity 淡入，`captions[0].fromFrame=0` 但 f0 抽帧字幕区为空（0.13s）。可接受（与片头同起）；若要求"首帧必有字幕"，可让首句不做淡入。
- **N3 片尾数据来源与区间分两行、无「，」连接**：PRD §3.7 原文是一句「数据来源：公开行情数据（前复权），区间 YYYY-MM-DD 至 YYYY-MM-DD」，实拍为两行（`数据来源：公开行情数据（前复权）` / `区间 2026-08-06 至 2026-11-05`），文字逐字齐全、仅拆行去逗号，为避折行断日期。接受。
- **N4 placeholder 可见性**：`audioSrc=""`（成片无音轨）、画面底部有「字幕为草稿占位 · 待接 SRT 后重出」小字（f1790，位于 SAFE 区外底部 22px），`alignStatus=placeholder`，`compliance.json.allowPlaceholder=true`；**全仓库检索无「已对齐」字样**（仅规范/禁用说明中出现）→ 没有冒充已对齐。

---

## 4. 工程师 §6「契约微调 / 已知待办」逐条裁决

| 工程师 §6 条目 | QA 裁决 | 依据 |
|---|---|---|
| ① `Scene.sub?` 新增可选字段（ta.title 副标题） | **接受** | 纯可选增量，`recap`/`map` 既有 props 不受影响；tsc 0 错；yichang compositions/still 实测正常 |
| ② 片尾「数据来源」「区间」拆两行 | **接受（记 N3）** | 文字逐字未改、仅拆行去逗号；`props/compliance` 仍是完整句 |
| ③ C17 时间副词只查 目前/现在/当下（不含「今天」） | **接受** | PRD §3.8 S0 句式本身是「今天讲…」；「今天大盘」仍由 C11 A 类词表拦截；实测文本仅「今天讲长上影线」 |
| ④ C06 允许末句停在 duration 前 + C07 单独校验 30–120 帧静帧 | **接受** | 与架构 §4.3（末 2s 静帧）+ PRD §5 Q3 一致；实测末句 1740、静帧 60 帧 |
| ⑤ `bar` 图元按 to vs from 取 up/down | **接受** | 与 candle 同一语义色规则、写进代码注释；EP01 未用 `bar`，无当期影响 |
| ⑥ `replay.indicator` 存在时曲线画在成交量带并停画量柱 | **接受（预留待评审）** | EP01 无 `indicator`；17–20 期启用前建议重看副图布局（PRD P1-4/P1-5 未强制位置） |
| ⑦ 标注出现帧 = max(0.30·span, 该根揭示完+4) | **接受** | 避免"标注先于 K 线"；实测 f900 无提前标注、f1300 两个标注在位且不重叠、不压字幕 |
| §6.1 口播稿/配音未产出 → placeholder | **如实记录，不视为缺陷；正式发布件不成立** | 见 §7；需作者定稿录音、SRT → `--srt` 重出 captions → 去掉 `--allow-placeholder` |
| §6.2 `theme=terminal` 待用户确认 | **记录（PRD §5 Q1 仍未决）** | 模板 token 无关已用 ink_gold 实测（exit 0、可读）；切换只需改 `project.json.theme` |
| §6.3 Q2/Q3/Q4 按推荐执行 | **接受（待用户确认）** | 片头不口播品牌、保留 2s 静帧、数据来源写「公开行情数据（前复权）+ 区间」均在成片中体现 |
| §6.4 东财被限流→实际用新浪源 | **接受并已独立复核** | `source` 如实写 sina；我重拉 sina 60/60 逐字段一致、东财（限流前）OHLC 60/60 一致 |
| §6.7 成片是 placeholder、不可作为正式发布件 | **确认（QA 复核结论一致）** | 无音轨、字幕草稿、`alignStatus=placeholder` |

---

## 5. 遗留 / 未能验证项

1. **SRT/配音相关**（placeholder 状态下不可验）：SRT 句帧号切点、句数一致、零重叠、音画时长差 <0.2s、`--srt` 路径行为、口播字数与语速、`audioSrc` 非空时的 `<Audio>` 播放。
2. **ffmpeg 全帧解码**：系统无 ffmpeg 二进制，只能 `remotion ffprobe` 读容器 + 纯 Python 解析 60.00s/1800 帧/1080×1920 + **整片重渲染字节一致**间接替代"解码无错"。
3. **EP20 `isFinale=true` 收口版渲染**：无真实 EP20 props，只以负向注入验证 C14/C15 阻塞逻辑；C16（插队校验）本期 skip。
4. **文字逐字性的机器化**：验收记录的"逐字等于排期表/PRD"来自 props↔schedule↔compliance 的数据比对 + 抽帧**目检**，未做 OCR；目检存在很小的人眼误差风险。
5. **`remotion ffprobe` 输出了 `ffprobe.txt` 头部噪声**（PowerShell `2>&1` 的 `NativeCommandError` 包裹），文件内容有效但可读性差，建议重定向 stderr 分开（非缺陷）。
6. ~~**D1/D2 两个闸门盲区**未修（属工程师源码，QA 未改）~~ → **第二轮已由工程师修复并由 QA 回归关闭（§8.4）**；placeholder 下的 SRT/配音链路仍未在真实素材上验证（已由 R01–R07 造件验证闸门逻辑本身）。

---

## 6. 路由判定（第一轮；最终结论见 §8.6）

**Routing Decision: `NoOne`（本期交付物按 placeholder 口径验收通过，可进入"等待作者定稿/配音"的下一阶段）**

依据：
- 16 条验收全通过（其中 #3 注明 placeholder 口径）、4 套机器测试 103 项断言全过、成片可逐字节复现、独立重拉数据一致、主题切换与其它项目模板均未破坏；
- 无任何断言失败指向源码实现错误（我自己的 1 处测试脚本错误已自修）；
- **D1/D2 属 `kit/check_episode.py` 闸门加固项，严重级别「低」，不改变本期任何实际内容与合规结论** → 不阻塞本期；若主理人采用"闸门零盲区"口径，可将 D1/D2 递回 **Engineer** 作为补强（改动仅限 `check_episode.py` 的扫描范围与 C13 证据校验，不动 props/数据/模板），补强后无需重渲染。
- **发布闸门**：正式发布件**不成立**——须完成：作者定稿口播 → 录音 `assets/voice.wav` → 对齐出 SRT → `make_captions.py --srt` 重出 captions（切点随之变 → props scenes/steps 同步）→ `check_episode.py` 去掉 `--allow-placeholder` 通过 → 重渲染 + 重抽帧目检。

---

## 7. 测试资产与报告位置

| 路径 | 说明 |
|---|---|
| `projects/pear-ta-notes/kit/tests/README.md` | 复跑命令与每套断言说明 |
| `projects/pear-ta-notes/kit/tests/test_indicators.mjs` | 指标单测（39 项） |
| `projects/pear-ta-notes/kit/tests/qa_static.py` | 静态合规 & 数据/契约独立校验（第一轮 29 项 S01–S29；第二轮加 S30–S32 共 32 项） |
| `projects/pear-ta-notes/kit/tests/qa_negative.py` | `check_episode.py` 负向注入（第二轮回归版：原 26 例 + N25–N28 + R01–R12 = 42 例；跑完自动清理 `out/qa/neg/`） |
| `projects/pear-ta-notes/kit/tests/qa_media.py` | MP4 盒解析 + still 像素级校验（9 项，M01–M09） |
| `projects/pear-ta-notes/kit/tests/qa_refetch.py` | akshare 独立重拉比对（只读，退出码 0/1/3） |
| `projects/pear-ta-notes/episodes/long-upper-shadow/out/qa-report.md` | 本报告 |
| `out/qa/qa-run.log` | 最终一次离线全量套件运行日志（第二轮回归：39 + 32 + 42 + 9 = **122 项**）；`qa_refetch.py`（联网）单独运行，结果见 §1.5 |
| ~~`out/qa/neg/`~~ | 第一轮曾留负向临时期副本；**第二轮起跑完即清理（已验证 exists=False，不在 projects/ 留副本）** |
| `out/qa/theme-ink_gold-f200.png` / `-f1300.png` | ink_gold 主题切帧实测产物 |
| `out/qa/yichang-map-f100.png` | map 模板向后兼容实测产物 |
| `out/qa/cap-00xx.png` / `cap-boundaries.png` | 字幕切点 6 帧实测产物 |
| `out/qa/rerender-episode.mp4` | 整片重渲染（与交付成片 SHA256 一致） |

> 原件未改动：`props.json` / `data/bars.json` / `data/compliance.json` / `src/**` / `kit/*.py|json` 修改时间均早于本次 QA 开始（≤ 2026-12-22 00:02:41；QA 自 00:04 起）。备注：为验证向后兼容，执行过一次 `sync_assets.py`（不带 `--data`，仅重拷 yichang 的 assets 派生副本到 `public/`，内容相同）；`public/pear-ta-notes/long-upper-shadow/**` 未改动。

---

## 8. 第二轮回归（D1/D2 补强后）

> 时间：2026-12-22 00:25–00:30｜触发：工程师称已补强 `kit/check_episode.py`（D1 扫描面 / D2 aligned 证据校验）、更新 `kit/README.md` §3、重出 `data/compliance.json`；未动模板/props/bars、未重渲染。
> QA 做法：**只读复核 + 临时副本注入**（全在 `%TEMP%` 与 `out/qa/neg/`，跑完清理）；未改 `check_episode.py`/模板/props/bars，只更新了 `kit/tests/*` 与本报告。

### 8.1 改动面核实（只读）
- `kit/check_episode.py`（mtime 2026-12-22 00:22:49，37 108 B）确有：`collect_texts()` 重写（新增 `episodeTitle`/`brand`/`schematic.note`/`steps[].label`/`marks[].label`/`replay.name|symbol|paramLabel`/`markers[].label`/`nextEpisode.title`/`dataSourceLabel` + `FIXED_ON_SCREEN_TEXTS` 7 条模板写死上屏常量，C11/C12/C15/C17 共用）；C13 改为 `check_aligned_evidence()` 三项证据（SRT 存在可解析、SRT 句数==captions 且逐句帧号误差≤1、`assets/voice.wav` 存在 + `audioSrc` 非空无绝对路径且指向本期 assets），`compliance.json` 新增 `alignEvidence`，`note` 只在证据通过时才写 aligned 结论。**未发现新禁项/新硬编码色值**；`py_compile` exit 0。
- `kit/README.md`（00:23:56）§3 已写新扫描面与 aligned 三项证据（S31 校验 `collect_texts/marks[].label/episodeTitle/subtitles.srt/voice.wav/alignEvidence` 字样均在）。
- `data/compliance.json`（00:24:04，工程师重出；**不是本次 QA 写的**）：`scannedTextCount` **28 → 50**；新增 `alignEvidence`：`alignStatus=placeholder`、`srt {exists:false}`、`voice {exists:false}`、`problems:[]`；`note` 改为「placeholder…切点由 make_captions.py --draft 按字数估算，非 SRT 句帧号…」；C01–C20 结论与第一轮一致（仅 C11 detail 扫描条数 28→50、C13 name/detail 文案更新）。`props.json`/`data/bars.json` mtime 仍为 12-21（未动）。
- 全仓库检索：`props.json` / `compliance.json` 内 **无「已对齐」、无「取 SRT 句帧号」、无「证据实测通过」**（`check_episode.py` 仅在证据通过分支才写后两者，当前分支未走到）。

### 8.2 基线（临时副本，不改原件）
- `python kit/check_episode.py <copy> --allow-placeholder` → **exit 0，fail=0 warn=1**（warn=C13 placeholder，skip=C16）。
- 不带 `--allow-placeholder` → **exit 1，C13 fail**。
- **可复现性**：临时副本重跑生成的 `data/compliance.json` 与交付文件**逐字节相同（4740 B，bytes_equal=True）**。

### 8.3 套件回归结果
| 套件 | 第一轮 | 第二轮回归 |
|---|---|---|
| `test_indicators.mjs` | 39/39 | **39/39 PASS**（未改动） |
| `qa_static.py` | 29/29 | **32/32 PASS**（新增 S30 compliance `alignEvidence`/50 条/note 不称取自 SRT、S31 README §3、S32 `check_episode.py` 可编译 + 新函数在位） |
| `qa_negative.py` | 26/26（+4 观察未拦） | **42/42 符合预期**：**原 26 例 26/26** + 新增回归 16/16 |
| `qa_media.py` | 9/9 | **9/9 PASS**（未重渲染，成片未变） |
| **合计（离线）** | 103 项 | **122 项，全符合预期** |

**原 26 例逐条**（P01/P02 + N01–N24）：全部维持符合预期——唯 P01 升级为"与交付 `compliance.json` **整体等价**（含 `alignEvidence`/`scannedTextCount=50`/`note`）"，N24（aligned +「已对齐」文本但无证据）仍 C13 fail。**无任何原用例失配**。

### 8.4 D1/D2 状态 → 已修 / 已验证关闭
| 缺陷 | 第一轮复现 | 第二轮复现（同一注入，走新脚本） | 判定 |
|---|---|---|---|
| **D1** 扫描面漏标注/标题 | O02/O03/O04 `rc=0` 未拦 | **N26** `marks[0].label="买点"`→C11 fail；**N27** `markers[0].label="卖点"`→C11 fail；**N28** `episodeTitle="买点来了"`→C11 fail；另 **R08** `replay.name="买点股份"`→C10+C11；**R09** `steps[0].label="买点"`→C11；**R10** `dataSourceLabel` 加「推荐」→C11+C18；**R11** `brand="买点笔记"`→C01+C11；**R12** `nextEpisode.title="买点来了"`→C11+C14 | **已修，关闭** |
| **D2** aligned 自证 / 伪 SRT 断言 | O01 `rc=0`，note 写「切点逐句取 SRT 句帧号」 | **N25** aligned 无 SRT→C13 fail；**R01 正向对照**（自造 18 句正确 SRT + `assets/voice.wav` + `audioSrc=pear-ta-notes/long-upper-shadow/assets/voice.wav`）→ **exit 0 / C13 pass**，`alignEvidence.problems=[]`；**R02** 缺 voice.wav→C13；**R03** SRT 第 2 句结束 +200ms（帧号差 6 帧）→C13；**R04** `audioSrc` 空→C13；**R05** SRT 17 句≠18→C13；**R06** 绝对路径→C13+C20；**R07** 指向别期路径→C13 | **已修，关闭** |

> 结论：工程师自述的 D1/D2 改动**经独立实测成立**，未发现新引入缺陷或回归（42/42 + 32/32 + 9/9 + 39/39）。R01 证明 `aligned` 正向路径不是"一律 fail"——证据齐全时 exit 0 且 C13 pass。
> 备注（非缺陷，供 17–20 期留意）：D2 只校验 SRT 句数/帧号对齐与 voice.wav 存在，不校验音频实际内容与时长差 <0.2s（PRD 硬约束里"音画差"仍需作者侧听检）；SRT 解析对逗号/点毫秒均可接受。

### 8.5 发布闸门（不变）
**本期成片仍是 placeholder 版，正式发布件不成立。** 仍需人工：作者定稿口播 → 录音 `assets/voice.wav` → 对齐出 `data/subtitles.srt` → `make_captions.py --srt` 重出 captions（切点随之变 → `props.scenes/steps` 同步）→ `check_episode.py`（去掉 `--allow-placeholder`，**新 C13 会实测 SRT+voice.wav 证据**）→ 重渲染 + 重抽帧目检。

### 8.6 最终路由判定
**Routing Decision: `NoOne`**（可结案）。
- 阻断缺陷 0；第一轮非阻断 D1/D2 **已修并经回归关闭** → 现存缺陷 **0**；
- 原 26 例回归 **26/26**、新增 16 例 **16/16**、静态 **32/32**、像素 **9/9**、指标 **39/39**；交付 `compliance.json` 可逐字节复现；
- 模板/props/bars 未变，成片无需重渲染（第一轮 SHA256 一致性结论继续有效）；
- 遗留仅有"等待作者定稿/配音/SRT"的**人工发布闸门**（§8.5）与第一轮 §5 的 5 条环境/范围限制，均不属缺陷。

### 8.7 本轮 QA 触碰的文件
- 只改：`kit/tests/qa_negative.py`（回归版，42 例，跑完自清）、`kit/tests/qa_static.py`（+S30–S32）、`kit/tests/README.md`（命令与期望计数）、本报告 `out/qa-report.md`、`out/qa/qa-run.log`。
- 临时物：`out/qa/neg/`（跑完已删，`exists=False`）、`%TEMP%\qa-reg-*`（已删）。
- 未改：`kit/check_episode.py`、`kit/README.md`、`props.json`、`data/*`、`src/**`、`scripts/**`（`data/compliance.json` 的 00:24:04 时间戳为工程师重出）。

---

## 9. TTS 正式对齐轮回归（2026-12-22，**本节为最终状态**）

> 触发：工程师交付 edge-tts 云健配音 + 18 句 SRT + 切点重算 + 成片重渲染（`alignStatus=aligned`），此前 §1–§8 的 placeholder 结论作废。
> 方法：**独立实测**（不复述工程师自述）。逐字解析脚本/SRT/props、Python `wave` 逐样本读 PCM、能量包络定位语音起止、strict 闸门双跑、四套回归套件、ffprobe + 抽帧目检 + 新切点边界抽帧。
> 纪律：未改 `check_episode.py` / `make_captions.py` / 模板 / `props.json` / `bars.json` / `subtitles.srt` / `voice.wav`；只改 `kit/tests/*`、`out/qa-report.md`、`out/qa/*`。strict 闸门会重写 `compliance.json`，已实测两次运行前后 SHA256 完全不变。

### 9.1 验证项总表

| # | 验证项 | 结论 | 关键实测 |
|---|---|---|---|
| 1 | 口播稿唯一源头 / 逐字一致 / 字数 / 避雷词 | **PASS** | script.md 18 句 == draft 18 句 == SRT 18 条 == captions 18 条（逐字）；max 16 字；总 210 字；A 类命中 0 |
| 2 | WAV 真实性与音画同步 | **PASS（附 1 项 OBS）** | 24 kHz/mono/s16le，1,374,336 帧 = 57.264 s，2,748,716 B（44 B 头 + 2,748,672 data）；RMS 1837.5（−25.0 dBFS）、peak 18,407、削波 0；public 与期目录 SHA256 一致；三方时长差 0.000/0.003/0.003 s |
| 3 | 帧号契约 | **PASS** | 逐句帧号误差最大 **0 帧**；切点 0/150/722/1334/1526/1800；示意 3 步 150/348/548/722；静帧 **82 帧（2.73 s）**；aligned + audioSrc 相对 |
| 4 | 严格闸门（不带 `--allow-placeholder`） | **PASS** | `--sync-next` 与不带各跑一次：**exit 0 / fail=0 / warn=0**；C13 pass，C16 skip；两次 `compliance.json` 字节相同 |
| 5 | 回归套件 | **PASS** | `qa_negative` **42/42**、`qa_static` **32/32**、`qa_media` **9/9**、`test_indicators` **39/39** |
| 6 | 成片 / 抽帧 | **PASS** | ffprobe 60.01 s、h264 1080×1920/30fps + aac 48 kHz stereo 317 kb/s；M01–M09 全过；目检 6 张全尺寸 + contact-sheet；新切点 149/153、721/725 逐帧切换正确 |
| 7 | 报告 §9 | **PASS** | 本节 |

### 9.2 口播稿唯一源头与文本一致性（`out/qa/qa_aligned_verify.py` T01–T07）

- `script.md`（排除 4 行注释头）与 `script.draft.md`（排除注释头与 `##` 分段）各 **18 句**，逐句 `==` 比较**完全一致**。
- `subtitles.srt` 18 条文本与 `script.md` 18 句**逐字一致**；`props.captions[].text` 与 SRT 18 条**逐字一致**。
- 最长句 16 字（多句并列），无超限；口播总字数 **210**（PRD §3.8 目标 190–210、硬边界 180–220 内）。
- 独立硬编码 A 类避雷词表（不读 kit 词表）扫口播稿/SRT/captions：**0 命中**。
- SRT 首条 `00:00:00,000`、末条 `00:00:57,264`，18 句相邻 gap 全 **0 ms**（零重叠首尾相接）。

### 9.3 WAV 真实性与音画同步（W01–W10）

**文件与头信息（Python `wave` 实测）**
- 期目录与 `engines/remotion/public/.../assets/voice.wav` 均 **2,748,716 B**，SHA256 同为 `BD6AA6D8…B8809B0` → 同步副本字节一致。
- `channels=1 / sampwidth=2 / framerate=24000 / nframes=1,374,336` → **57.264000 s**；文件大小 = 44 B 头 + 1,374,336×2 B data，完全自洽。
- 全片 RMS **1837.5（−25.0 dBFS）**、peak **18,407**、非静音成立；16-bit 削波 `|sample|≥32767` **0 个（0.000000%）**，`≥32760` 亦为 0。
- 20 ms 窗 RMS < −50 dBFS 的静音段共 48 段，最长 **1.160 s**，无 >1.3 s 的异常掉音洞。

**音画对齐机器证据**
- 逐句 RMS（SRT 时间切片）**18/18 > 100**，范围 **1355.1–2250.2**（−27.7 ~ −23.3 dBFS），无空句。
- 能量包络（20 ms 窗、阈值 = 本句 RMS 的 1%）：每句语音在 SRT 句首后 **0.12–0.18 s** 起音（18/18 落在 ≤0.2 s）；句尾 120 ms 能量/本句 RMS **18/18 < 0.20**，验证静音计入句尾。
- 三方时长：WAV **57.264 s** ↔ SRT 末句 end **57.264 s** ↔ `captions[17].toFrame/fps` **1718/30 = 57.267 s**，两两差 **0.000 / 0.003 / 0.003 s**，均 ≤0.2 s。
- 逐句帧号换算（`round(ms/1000×30)`）与 props 比对：**18/18 误差 0 帧**（阈值 ≤1 帧）。

**如实说明**：时长、文本、帧号三方一致已用机器严格证明；逐句语音**起音**可由能量包络定位（≤0.18 s），但**句尾收音**提前 SRT 句末 0.852–0.984 s（见 §9.8 OBS-1），因此**逐句语音内容、断句与语气是否正确仍需人工听检**——机器证据不足以替代听感判断。

### 9.4 帧号契约（F01–F07）

- `captions[]` 首句 `fromFrame=0`、相邻零重叠相接、末句 `toFrame=1718`；18 句换算误差最大 0 帧。
- 场景切点实测 `[0, 150, 722, 1334, 1526, 1800]` == `[0, captions[1].toFrame, captions[7], captions[13], captions[15], 1800]`。
- 示意 3 步 `[150, 348, 548, 722]` == `[captions[1], captions[3], captions[5], captions[7]].toFrame`。
- 片尾静帧窗口 `1800 − 1718 = ` **82 帧 = 2.73 s**（C07 要求 30–120 帧）。
- `alignStatus="aligned"`；`audioSrc="pear-ta-notes/long-upper-shadow/assets/voice.wav"`（相对、指向本期 assets，无绝对路径）。
- 新切点抽帧（`remotion still`）：f149「六十秒说清怎么认。」→ f153「长上影线，就是一根K线。」；f721「高位出现，才算数。」→ f725「看个历史案例。」→ 字幕按 SRT 句帧号切换，与 `captions[].fromFrame/toFrame` 一致。

### 9.5 严格闸门

```powershell
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --sync-next
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow
# 两次均：exit 0 / fail=0 warn=0 -> PASS；C01–C20（C16 skip）全 pass
# C13: OK aligned，证据已实测通过（SRT 句数与 captions 一致、逐句帧号误差 <=1 帧、voice.wav 存在、audioSrc 指向本期 assets）
```
- 两次运行前后 `props.json` SHA256 均为 `F1C4AB24…316870`（`--sync-next` 未改动任何字节）；`compliance.json` SHA256 均为 `78E2BEED…CA49F`。
- `data/compliance.json`：`alignStatus=aligned`、`alignEvidence.srt={exists:true, sentences:18}`、`voice={exists:true, audioSrc:…}`、`problems=[]`、`captions=18`、`allowPlaceholder=false`、`failCount=0`、`warnCount=0`、`scannedTextCount=50`、`note` 写明"证据实测通过"。C13 = pass，无伪 SRT 断言。
- 负向能力未退化：`alignStatus=placeholder` 不带开关 → C13 fail；aligned 无 SRT / 无 voice / SRT 偏 200 ms / audioSrc 空或绝对路径或别期路径 → 均 C13 fail。

### 9.6 回归套件（只改 `kit/tests/*`）

| 套件 | 结果 | 本轮口径调整 |
|---|---|---|
| `qa_negative.py` | **42/42**（原 26/26 + 新增 16/16） | P01 改 strict 基线（不带开关、与交付 compliance 整体等价）；P02 改注入 placeholder → C13 fail；N24/N25/R02 显式删 SRT/voice 保留拦截；复制件默认带真实 SRT+voice |
| `qa_static.py` | **32/32** | S29 抽帧清单换成新 10 张；S30 改断言 aligned 证据链、strict fail=0/warn=0、C13 pass |
| `qa_media.py` | **9/9** | 未改断言；M01 现为 2 条轨道（含音轨） |
| `test_indicators.mjs` | **39/39** | 未改 |

> 本轮我自己的 3 处测试脚本 bug（fetch 路径 5→6 层、setup 传函数未包 list、strict 复制件未复制证据文件）已自行修复并复跑至全绿；**不计入产品缺陷**。

### 9.7 成片与抽帧

- `remotion ffprobe`（存 `out/qa/ffprobe-qa.txt`）：`Duration 00:01:00.01`；Video **h264 1080×1920 / 30 fps**；Audio **aac (mp4a) 48 kHz stereo 317 kb/s**；exit 0，无错误。
- `qa_media.py` M01 独立解析容器：60.01 s / **1800 帧** / 1080×1920 / **2 条轨道**；M02–M09 全过：10 张 still 底色 `#0B0E14`、角标+EP+免责 10/10 在位、三条隔离带纯底色、**字幕底边实测 1519 ≤ 1520**、四边零裁切、**58 根 K 线逐根采样涨红 34 / 跌绿 24 / 错色 0**、示意段 4 点配色全对、标头/刻度/日期轴/量带在位。
- 目检 `contact-sheet.png` + `still-0000/0200/0760/1300/1600/1780.png`：
  - ✅ 底部「字幕为草稿占位 · 待接 SRT 后重出」小字**已消失**（全 10 张均未见）；
  - ✅ 字幕落 `SAFE.bottom` 之上、不压主视觉、不与免责/图元重叠；示意段「示意 · 非统计口径」在位；
  - ✅ 回放段「五粮液 · 000858 / 前复权 · 2026-08-06 至 2026-11-05」、红涨绿跌、两标注不重叠；
  - ✅ f1600/f1780 片尾预告「下期 · **吞没形态：阳包阴与阴包阳**」与 `kit/schedule.json` EP02 标题逐字一致；f1780 放大免责全文（逐字）、数据来源、区间、关注引导齐全；
  - ✅ 无乱码、无错色、无裁切。

### 9.8 缺陷清单

**阻断缺陷：0。** 所有机器断言指向 PRD/CODEBUDDY 硬约束均通过，无一处需要返工。

**OBS-1 · 句尾静音与验收记录声称值不符（严重级别：低—中；来源：工程师 TTS 合成与文档，非模板/闸门代码）**
- 实测：18 句语音结束到 SRT 句末的静音 **0.852–0.984 s（均值 0.955 s）**，加上句首 0.12–0.18 s 起音延迟，相邻两句语音之间约 **1.0–1.15 s** 空白；而 `acceptance.md` §7.1 与 `assets/README.md` 写「句间静音 **120 ms**（计入句尾）」。
- 判定：若 120 ms 指工程师**额外拼接**的静音，则表述不完整（未含 edge-tts 每句自带尾部静音）；若指**最终音频**的句间静音，则与实测不符。属**记录偏差 + 节奏/听感待确认**，不是 PRD 硬约束失败：`CODEBUDDY.md` 只要求"音频与 SRT 时长差 <0.2s"（实测 0.000–0.003 s），且 SRT 时间码本就按含尾静音的 PCM 采样数生成，**字幕切换全部落在静音段内，未截断任何语音**。
- 影响：字幕出现后约 0.15 s 起音、语音结束后约 0.95 s 才换下一句；是否可接受取决于听感。若主理人要求"逐句语音结束 ≤0.2 s 内换字幕"，则需工程师重做 TTS（裁掉 TTS 自带尾静音、只留 120 ms）并重出 SRT/captions/切点/成片——这是一条**需裁决的返工项**，而非本轮已确认的功能缺陷。

### 9.9 路由判定与发布件

**Routing Decision: `NoOne`**（所有机器断言通过；OBS-1 为记录/听感项，不阻塞 PRD/CODEBUDDY 硬约束）。
- 若主理人采用"逐句语音结束 ≤0.2 s 换字幕"的严格口径，则 OBS-1 升级为缺陷并 **路由 `Engineer`**（需重合成配音 + 重出 SRT/帧号/成片）；否则维持 NoOne，仅需工程师在 `acceptance.md` §7.1 / `assets/README.md` 把"120 ms"改为"逐句 TTS 自带尾静音约 0.9 s + 额外 120 ms"或删除该具体数值（文档修订，无需重渲染）。
- **正式发布件成立**：WAV 为真实音频（非静音/非削波）、SRT 与稿/captions 逐字一致、strict 闸门 fail=0/warn=0 且 C13 有硬证据、成片 60.01 s 含音轨、抽帧与像素校验全过。可进入分发前的人工听检与平台上传。

### 9.10 剩余人工项（非缺陷）

1. **听检**：云健音色/`rate=+5%` 的语气、断句、音质；确认 ~1.0 s 句间空白（OBS-1）在竖屏短视频里是否可接受。
2. **平台侧**：封面/首帧、`publish` 文案包、话题标签、上传与 AIGC 元数据隐式标识（CODEBUDDY「不结案」项）。
3. 环境限制沿用 §5：无 ffmpeg 全帧解码（以 `remotion ffprobe` + 容器解析 + 抽帧替代）；逐字性为数据比对 + 抽帧目检，未做 OCR。

### 9.11 本轮文件与复跑命令

| 路径 | 说明 |
|---|---|
| `episodes/long-upper-shadow/out/qa/qa_aligned_verify.py` | 口播稿/WAV/SRT/帧号独立实测（25 PASS + 1 OBS） |
| `out/qa/qa_envelope_probe.py` | WAV 逐句能量包络诊断（定位 OBS-1） |
| `kit/tests/qa_negative.py` / `qa_static.py` / `README.md` | 按 aligned 口径更新（42/42、32/32） |
| `out/qa/strict-gate-{sync,nosync}.log`、`props-before-gate.json`、`compliance-before-gate.json` | strict 闸门双跑留证 |
| `out/qa/ffprobe-qa.txt`、`qa-negative-run3.log`、`qa-media-run3.log` | 独立实测输出 |
| `out/qa/cap3-{149,153,721,725}.png` | 新切点边界抽帧 |

```powershell
python projects\pear-ta-notes\episodes\long-upper-shadow\out\qa\qa_aligned_verify.py
python projects\pear-ta-notes\kit\tests\qa_static.py
python projects\pear-ta-notes\kit\tests\qa_negative.py
python projects\pear-ta-notes\kit\tests\qa_media.py
& $node projects\pear-ta-notes\kit\tests\test_indicators.mjs
python projects\pear-ta-notes\kit\check_episode.py projects\pear-ta-notes\episodes\long-upper-shadow --sync-next
python projects\pear-ta-notes\kit\check_episode.py projects\pear-ta-notes\episodes\long-upper-shadow
```

