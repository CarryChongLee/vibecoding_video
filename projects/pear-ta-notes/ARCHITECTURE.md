# 梨子的技术笔记 · 系统架构设计 + 任务分解

> 输入：`projects/pear-ta-notes/PRD.md`（v1）、`CODEBUDDY.md`、`engines/remotion/`（现有工程实测）
> 本文只做设计与任务分解，**不含实现代码**（接口签名 / schema / 伪代码除外），不改 `engines/`、`shared/`、其它项目。

---

## 0. 环境探测结论（实测，非推测）

| 探测项 | 结果 | 对设计的影响 |
|---|---|---|
| `engines/remotion/node_modules` | **存在**，含 `remotion@4.0.550`、`@remotion/cli`、`@remotion/paths`、`typescript@5.9.3` | 不需要 `npm install`，不新增 npm 依赖 |
| `remotion` CLI | 可执行（`node node_modules/@remotion/cli/remotion-cli.js` 打印完整命令表）。**注意：`--version` 不是合法参数**，版本要用 `npx remotion versions` | 验收命令里不要写 `--version` |
| `node` / `npx` on PATH | **不在 PATH**（`Get-Command node` 失败）。实际可用：`C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe`（另有 `22.23.4-6`） | 渲染命令必须先 `$env:PATH += ";C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0"`，或直接用 `& <node.exe>` 调用 CLI。**这是 T05 冒烟的第一个前置步骤** |
| `tsc --noEmit -p tsconfig.json` | **exit 0，零诊断**（`strict`, `noUnusedLocals` 已开） | 新增代码必须过 `noUnusedLocals`（不要留未使用 import） |
| headless 浏览器 | `node_modules/.remotion/chrome-headless-shell/158.0.8127.2-remotion-v3/win64` **已就绪** | 渲染不需要联网下浏览器，可离线跑 |
| `ffprobe` / `ffmpeg` on PATH | **都没有** | 时长/解码验收改用 `npx remotion ffprobe <file>`（CLI 自带子命令） |
| `public/` 现状 | `public/china-industry-map/kit/mapdata/*.json` + `public/<项目>/<期>/assets/` | 现有约定：**期素材靠 `sync_assets.py` 落 public；kit 级 JSON 靠手工/脚本复制落 `public/<项目>/kit/`** |
| Python | 3.14.3；`akshare` **1.20.65 已装**；`pandas` 3.0.6、`numpy` 2.5.3、`requests` 2.34.2 已装；`baostock`/`tushare`/`efinance` **缺失** | 抓数用 akshare，不新增 pip 依赖 |
| akshare 1.20.65 API 实测 | **`ak.stock_zh_a_hist` 已不存在**（旧文档/旧文章的写法失效）；现行是 **`ak.stock_zh_a_hist_em(symbol, period, start_date, end_date, adjust)`**；指数用 **`ak.index_zh_hist_em`** | 数据脚本按实测函数名写；不要照抄网上 `stock_zh_a_hist` 的示例 |
| 现有 `EpisodeProps` | `types.ts`：`template: 'recap' \| 'map'`，`Scene` 只有 `visual/lineworkSrc/metric…` | 需扩展（见 §2.2） |
| 现有主题 | `terminal` 有 `fonts.label`（JetBrains Mono）；**`ink_gold` / `paper` / `amber` 只有 `title` + `subtitle`，没有 `label`** | 模板取等宽字体**必须带回退**：`t.fonts.label ?? t.fonts.subtitle`，否则切 `ink_gold` 直接崩（详见 §8.4） |
| 现有 `CaptionTrack` | 支持 `theme/fontSize/align/bottom`，`bottom` 默认 `SAFE.bottom(400)`；优先按 `fromFrame/toFrame` 匹配 + 空隙归上一句 | **可直接复用**，`<CaptionTrack captions theme fontSize={56} align="center" bottom={SAFE.bottom}/>`（`bottom=400` → 字幕底边正好 y=1520，满足 PRD 验收 #4） |
| `SAFE` / `CANVAS` / `SEMANTIC` | `CANVAS{1080,1920,fps:30}`、`SAFE{top:160,right:150,bottom:400,left:60}`、`SEMANTIC{up:#E24B4A,down:#3D9B7A}` | 全部常量取 `shared/vi/tokens`，**不写死数字色值** |

---

## 1. 实现方案与框架选型（Part A · 1）

### 1.1 核心难点与结论

| 难点 | 决策 |
|---|---|
| 新栏目不能新建工程 | **复用 `engines/remotion`**，新增模板目录 `src/templates/ta/`，与 `recap/`、`map/` 同级；`projects/` 下只放数据与 props（符合"projects 下不放 Remotion 源码"） |
| 两段式画面：示意（几何）+ 真实（历史 K 线） | 同一块主视觉矩形 `CHART`，两段共用坐标层；**全部矢量（SVG）自绘**，不引入任何生成图 → 天然满足"整图 `objectFit:cover` 零裁切、无 `overflow:hidden` 展示区、无 `scale`"（无图可裁） |
| 行情数据不能内联 props（PRD §3.3 约定） | `bars.json` 落 `episodes/<slug>/data/`；渲染期用 **`fetch(staticFile(...))` + `delayRender/continueRender`**（工程内已有同款模式：`LineArtShot.tsx`、`CityMapIntro.tsx`） |
| `data/` 目前不会被同步到 `public/` | **给 `sync_assets.py` 加一个向后兼容的 `--data` 开关**（默认关，一城一产零影响），把 `<期>/data/` 拷到 `public/<项目>/<期>/data/` |
| 切点必须取句帧号且首尾相接 | 模板**不做时间换算**：`scenes[].fromFrame/toFrame` 直接用 props 值做区间判定；示意段内部的 `steps[]` 也各自带 `fromFrame/toFrame`，由脚本强校验连续性（§4.4） |
| 主题待确认（terminal / ink_gold） | 模板**完全 token 无关**：只读 `getTheme(props.theme)`，颜色只走 `colors.*` / `SEMANTIC.*`，字体只走 `fonts.*`（带 `label` 回退）。切主题 = 改 `project.json` 的 `theme` 一个字段，**零代码改动** |
| 后续 20 期的形态扩展性 | 示意段用**数据驱动的几何图元 schema**（`TaShape` 族 + `TaStep` 序列），不为每种形态写一个组件；新形态 = 新增一份 props 数据 |

### 1.2 选型

- **框架**：Remotion 4.0.550 + React 19 + TypeScript 5.9（现状，不动）。
- **渲染层**：React 内联 style + SVG（无 UI 库、无动画库）。理由：仓库硬约束要求动效只能由 `useCurrentFrame()` 派生的帧号驱动，CSS 库/动画库都用不上。
- **数据层**：`staticFile()` + `fetch`（渲染期）+ Python 3（数据准备期，akshare）。
- **架构模式**：模板主壳（Shell）+ 场景（Scene）分层 + 图元（Primitive）渲染器；纯函数集中在 `taFrame.ts` / `indicators.ts`（无 React、无 Remotion 依赖，可单测）。
- **不加**：不引入 d3 / lightweight-charts / 任何图表库——K 线只是一堆 `<rect>`/`<line>`，而引入图表库必然带来内部动画与 `overflow` 裁切，违背硬约束。

### 1.3 模板注册与分发（具体到文件）

1. `types.ts`
   - `EpisodeProps.template` 从 `'recap' | 'map'` 扩到 `'recap' | 'map' | 'ta'`（**保持扁平可选字段，不改成 discriminated union**，避免 `MapTemplate`/`RecapTemplate` 现有 `React.FC<EpisodeProps>` 签名报错、降低改造成本）。
   - `Scene` 增补**可选**字段：`schematic?: TaSchematic`、`replay?: TaReplay`、`points?: string[]`。
   - 新增 `TaEpisodeProps = EpisodeProps & {…}`（`template: 'ta'`），供 `TaTemplate` 使用。
2. `Composition.tsx`
   ```tsx
   if (props.template === 'ta') return <TaTemplate {...(props as TaEpisodeProps)} />;
   if (props.template === 'map') return <MapTemplate {...props} />;
   return <RecapTemplate {...props} />;
   ```
   （顺序：`ta` 放在 `map` 之前即可；`RecapTemplate` 仍是兜底。）
3. `Root.tsx`：**无需修改**。`Composition id="Episode"` 的 `calculateMetadata` 已经原样回传 `props.durationInFrames/fps/width/height`，`ta` 期填 `1800/30/1080/1920` 即生效。
4. `project.json`：`{"theme":"terminal","template":"ta",...}`（`theme` 标注待用户确认，见 §9.1）。

### 1.4 数据加载路径（关键决策，锁定）

```
episodes/<slug>/data/bars.json        （期私有、可审计、可 diff）
  ├─(sync_assets.py --data)→  engines/remotion/public/<projectId>/<slug>/data/bars.json
  └─(渲染期)                  fetch(staticFile(`${props.projectId}/${props.slug}/${props.replay.dataFile}`))
```

- `replay.dataFile` 在 props 里写**期目录相对路径** `"data/bars.json"`（保持 PRD §3.3 语义，人看得懂）；实际 URL 前缀由模板用 `props.projectId` + `props.slug` 拼。
- `audioSrc` 沿用现有约定（**已是 public 相对完整路径** `pear-ta-notes/<slug>/assets/voice.wav`），不改。
- 缓存：模块级 `Map<string, Promise<TaBars>>`，同一次渲染内不重复 fetch（照抄 `LineArtShot.tsx` 的 `cache` 模式）。

### 1.5 主题建议（PRD §3.6，待用户确认）

推荐 **`terminal`**：受众读图语境同源（夜黑 `#0B0E14`）、**唯一同时具备 `label` 等宽字体（JetBrains Mono 700）**——本栏目画面核心是刻度/日期/参数标注；`up #E24B4A` / `down #3D9B7A` 与 `ink #E6EAF2` 对比足够。
**必须写进模板的纪律**：`accent(#3DF5C8)` 与 `down(#3D9B7A)` 色相接近 → **`accent` 只用于非 K 线本体元素**（颈线、趋势线、指标曲线、标注框、EP 编号、角标描边）；**K 线本体只用 `SEMANTIC.up/down`**；同一屏内 accent 结构线与 K 线柱体水平间距 ≥12px，不贴体。备选 `ink_gold`（换 `project.json.theme` 即可，模板零改动，但刻度退化宋体）。

---

## 2. 文件清单（Part A · 2）

### 2.1 项目层（新增，`projects/pear-ta-notes/`）

| 路径 | 新增/修改 | 职责 |
|---|---|---|
| `project.json` | 新增 | 项目身份：`name/id/series/theme/template/engine/episode_key=slug/episode_format`（PRD §3.1） |
| `kit/schedule.json` | 新增 | **20 期排期表唯一顺序**（no/title/slug/core/teaser/isFinale），`nextEpisode` 的派生源 |
| `kit/compliance_words.json` | 新增 | A 类禁用词、B 类限定词、必现合规表达、固定免责三段文案（逐字，取自 PRD §3.7） |
| `kit/compliance_words.json` 同目录 `README.md` | 新增 | 栏目级共用说明：排期表纪律、脚本用法（抓数/字幕/自检/同步） |
| `kit/fetch_bars.py` | 新增 | akshare 拉日线 → 写 `episodes/<slug>/data/bars.json`（`--from-csv` 离线降级；不做指标计算） |
| `kit/make_captions.py` | 新增 | SRT/口播稿 → `captions[]`（含 `fromFrame/toFrame`，30fps，零重叠、末句闭合）；产 `alignStatus` 标记 |
| `kit/check_episode.py` | 新增 | 合规与一致性自检（§4.4 全部规则）→ 写 `data/compliance.json`；`--sync-next` 从排期表派生 `nextEpisode` |
| `episodes/long-upper-shadow/props.json` | 新增 | EP01 入参（唯一手动填的画面契约） |
| `episodes/long-upper-shadow/data/bars.json` | 新增 | EP01 真实历史行情快照（约 60 根日线） |
| `episodes/long-upper-shadow/data/compliance.json` | 生成 | 自查记录（避雷词命中 0、区间终点校验、连续性校验） |
| `episodes/long-upper-shadow/data/subtitles.srt` | 输入 | 配音对齐产物（人给；`make_captions.py` 的输入） |
| `episodes/long-upper-shadow/assets/voice.wav` | 输入 | 口播配音（人给，期私有） |
| `episodes/long-upper-shadow/out/` | 输出 | 成片 + 抽帧拼版 + ffprobe 输出 + 验收记录 |

### 2.2 引擎层 · 修改（2 个既有文件）

| 路径 | 修改内容 |
|---|---|
| `engines/remotion/src/types.ts` | `template` 加 `'ta'`；`Scene` 加 `schematic?/replay?/points?`；新增 `TaEpisodeProps` 与 ta 相关类型导出 |
| `engines/remotion/src/Composition.tsx` | 加 `props.template === 'ta'` 分支 → `<TaTemplate/>` |
| `engines/remotion/scripts/sync_assets.py` | 加 `--data` 开关：`<期>/data/` → `public/<项目>/<期>/data/`（默认关，其它项目零影响） |

> **不改**：`Root.tsx`、`shared/vi/*`、`src/motion/*`、`src/components/CaptionTrack.tsx`（直接复用）、`templates/recap/*`、`templates/map/*`。

### 2.3 引擎层 · 新增（`src/templates/ta/`，全部 ta 私有）

| 路径 | 职责 |
|---|---|
| `templates/ta/TaTemplate.tsx` | 主壳：音频、场景分发（按帧取活跃 scene）、装帧层、段间标题条、字幕轨；`isSkeleton` 拦截 |
| `templates/ta/TaFraming.tsx` | 装帧层（代码叠加）：左上品牌角标「梨子的技术笔记」+ 第二行 `EP.0N / 20` + 底部常驻免责小字 |
| `templates/ta/taTypes.ts` | ta 私有类型：`TaSchematic/TaStep/TaShape/TaMark/TaReplay/TaReplayMarker/TaBars` |
| `templates/ta/taFrame.ts` | 坐标层纯函数 + 常量：`CHART` 矩形、`priceToY/xToPx/indexToX`、`fmtDate`、`rhythm` 常量（入场 8f / 描线 30f / stagger） |
| `templates/ta/useBars.ts` | `bars.json` 加载（`delayRender` + 模块级缓存）+ 返回 `{meta, bars}` 与归一化结果 |
| `templates/ta/TitleScene.tsx` | 片头/开场标题卡（≤45 帧纯画面 + 开场句停留）；可导出去做 P1-1 封面 |
| `templates/ta/SchematicScene.tsx` | 示意段：按 `steps[]` 逐段生长、段内图元走 `ShapeRenderer`、底部「示意 · 非统计口径」 |
| `templates/ta/ReplayScene.tsx` | 回放段：真实 K 线逐根揭示 + 成交量带 + 日期轴 + 名称/区间/前复权 标头 + `markers` 标注 |
| `templates/ta/KeyPointsScene.tsx` | 要点段（S3）：1–2 条判定句（≤16 字/条） |
| `templates/ta/FinaleScene.tsx` | 预告（下期讲…）+ 片尾静帧 2s（放大免责全文 + 下期标题 + 「关注 · 下期继续」+ 数据来源小字）；`isFinale` 走收口版 |
| `templates/ta/BridgeBar.tsx` | 段间对照标题条（1s 内出现/淡出）：示意段 & 回放段起点各一次，文案取 `scene.headline` |
| `templates/ta/indicators.ts` | 指标纯函数：`ma/macd/boll/kdj`（无 React 依赖，供 17–20 期复用） |
| `templates/ta/primitives/ShapeRenderer.tsx` | 按 `TaShape.kind` 分发到下列图元（schematic/replay 共用） |
| `templates/ta/primitives/CandleShape.tsx` | K 线柱体 + 上下影线（实体涨跌用 `SEMANTIC.up/down`，平盘用 `muted`） |
| `templates/ta/primitives/LineShape.tsx` | 折线/趋势线/颈线/弧线（`strokeDashoffset` 描线，复用 `@remotion/paths` 或按点长累加） |
| `templates/ta/primitives/BandShape.tsx` | 区间带（缺口/箱体/整理区，虚线边 + 低透明填充） |
| `templates/ta/primitives/CurveShape.tsx` | 指标曲线 + 零轴（`accent` 描线，`muted` 基线） |
| `templates/ta/primitives/MarkLayer.tsx` | 标注：高点/低点/颈线/背离 引出标记 + 箭头连线 + 等宽文字标签 |
| `templates/ta/primitives/ChartAxes.tsx` | 价格刻度 / 日期轴的等宽小字（`label` 字体带回退） |

> **复用而非新增**：字幕轨 = `src/components/CaptionTrack.tsx`（已满足一句一屏/帧号切点/安全区）。**不新增共用层文件**：`motion/index.ts` 的 `fadeIn/fadeOut/slideUp/pop/progress` 已够用，不往共用层塞 ta 专用东西。

### 2.4 首期样例目录：EP01 `long-upper-shadow`（选择理由）

1. **排期表第 01 期就是它**（`长上影线：冲高为什么没守住`），开篇期 + `nextEpisode` 指向 EP02，**排期/预告校验链路一次就验到**；
2. **形态最简单**：示意段只需 `candle + line + band` 三种图元，能把"schema → 图元 → 逐段生长"整条链路最先跑通，不被指标曲线拖住；
3. **回放段不依赖指标**：只需 OHLCV + 成交量，数据管线（akshare → bars.json → public → fetch）一次验通；MACD/BOLL/KDJ 曲线留到 17–20 期用 `CurveShape` + `indicators.ts` 增量上线。

---

## 3. 数据结构与接口（Part A · 3）

### 3.1 `ta` 模板 props 契约（冻结版）

```ts
// engines/remotion/src/types.ts（新增，字段名已冻结）
type TaNextEpisode = {
  no: number;            // = episodeNo + 1
  title: string;         // 必须与 kit/schedule.json 对应项 title 逐字一致
  slug: string;          // 必须与 schedule 一致
  voiceHook: string;     // 口播用的预告句（本片不念，仅 SRT 对齐参考，可留空串）
  screenText: string;    // 画面文案：「下期 · 吞没形态：阳包阴与阴包阳」
};

type TaDisclaimer = {
  persistent: string;    // 常驻小字（逐字取 PRD §3.7）
  finaleCard: string;    // 片尾放大版（逐字）
  dataSourceLabel: string; // 「数据来源：公开行情数据（前复权）」——模板后接「，区间 START 至 END」
};

type TaEpisodeProps = EpisodeProps & {
  template: 'ta';
  projectId: string;              // "pear-ta-notes"
  slug: string;                   // "long-upper-shadow"（与 props.date 同值）
  episodeNo: number;              // 1..20
  episodeTotal: number;           // 20
  episodeTitle: string;           // 画面短标题 ≤12 字
  alignStatus: 'aligned' | 'placeholder';   // 对齐状态，脚本据此把关
  isFinale: boolean;              // true → 片尾走收口文案，不出现「下期讲…」
  nextEpisode: TaNextEpisode | null;        // isFinale=true 时必须为 null
  disclaimer: TaDisclaimer;
  publish?: {title: string; tags: string[]; desc: string; keywords: string[]}; // P1-2
};
```
`EpisodeProps` 原有字段沿用：`theme/brand/date(=slug)/audioSrc/captions[]/scenes[]/durationInFrames(1800)/fps(30)/width(1080)/height(1920)`。

**场景数组（`scenes[]`）冻结约定**

| `type` | 必带字段 | EP01 帧区间（示例，实际取句帧号） |
|---|---|---|
| `ta.title` | `headline`(标题), `sub`(副标题，可省) | 0 → 150（含 ≤45 帧纯画面 + 开场句） |
| `ta.schematic` | `schematic`, `headline`（段间标题条用） | 150 → 720 |
| `ta.replay` | `replay`, `headline` | 720 → 1380 |
| `ta.keypoints` | `points: string[]`（1–2 条，各 ≤16 字） | 1380 → 1560 |
| `ta.finale` | 无（读顶层 `nextEpisode/isFinale/disclaimer`） | 1560 → 1800 |

规则：**所有 `fromFrame/toFrame` 从 `captions[].toFrame` 取**（不是模板换算）；相邻区间 `prev.toFrame === next.fromFrame`，首段 `fromFrame === 0`，末段 `toFrame === props.durationInFrames`。模板对每一帧必有一个命中场景（`find(f => f.fromFrame<=frame && frame<f.toFrame)`），**零空隙零重叠**。

### 3.2 `episodes/<slug>/data/bars.json` schema

```jsonc
{
  "schemaVersion": 1,
  "symbol": "600519",            // 6 位代码（akshare hist_em 用纯数字，不带前缀）
  "name": "贵州茅台",             // 真实名称，原样上屏
  "adjust": "qfq",               // 固定 qfq（前复权），画面必须标注
  "startDate": "2024-01-02",     // ISO 8601 日期
  "endDate": "2024-04-30",
  "fetchedAt": "2026-02-10",     // 抓取日（用于 endDate ≤ fetchedAt − 30 交易日 校验）
  "source": "akshare 1.20.65 stock_zh_a_hist_em(adjust=qfq)", // 或 "csv:<文件名>"
  "count": 60,
  "bars": [
    {"d":"2024-01-02","o":1700.00,"h":1730.50,"l":1690.10,"c":1725.30,"v":2358600,"amt":4062000000.0}
  ]
}
```

- `d`：ISO 日期 `YYYY-MM-DD`；`o/h/l/c`：元（float，保留原始精度，上屏四舍五入到 2 位）；`v`：成交量（股，整数）；`amt`：成交额（元，可选，仅做数据完整性留存，默认不上屏）。
- **根数：40–80，推荐 60**（≈3 个月交易日）。依据：主视觉宽 `870px`，60 根 → 每根 14.5px 步距（实体 ~8px + 缝 6px），竖屏手机上柱体边缘仍可辨；80 根是下限可读边界（10.9px 步距），低于 40 根看不出形态节奏。校验脚本强制 `40 ≤ count ≤ 80`。
- 区间约束：`endDate` 对应的那根 bar 必须是区间最后一行；`endDate ≤ fetchedAt − 30 个交易日`（脚本按工作日数 ≥30 校验，见 §4.4）。

### 3.3 `ta.schematic` 示意段 schema（数据驱动几何图元）

```ts
type Pt = [number, number];      // x: 0..1 归一横向；y: 价格单位（落在 scale.priceMin..priceMax 内）

type TaShape =
  | {kind:'candle'; x:number; o:number; h:number; l:number; c:number}
  | {kind:'bar';    x:number; from:number; to:number}                  // 量能柱 / 竖向区间柱
  | {kind:'line';   points:Pt[]; dashed?:boolean}                      // 趋势线/颈线/折线/弧（描线生长）
  | {kind:'band';   x:[number,number]; y:[number,number]; dashed?:boolean}  // 区间带（缺口/箱体/整理）
  | {kind:'curve';  points:Pt[]; baseline?:number}                     // 指标曲线 + 基线（DIF/DEA/价格）
  | {kind:'axis';   y:number; label?:string}                           // 零轴 / 水平参考线
  | {kind:'arrow';  from:Pt; to:Pt};                                   // 背离连线 / 指向箭头

type TaStep = {
  id: string;
  label: string;                 // 步骤短标签 ≤8 字（÷将上屏，作为 step 提示）
  fromFrame: number; toFrame: number;   // 绝对句帧号，steps 必须首尾相接并覆盖整个 scene 区间
  items: TaShape[];
};

type TaMark = {
  x: number; y: number;
  kind: 'high'|'low'|'neckline'|'divergence'|'range'|'note';
  label?: string;                // ≤6 字
  fromFrame: number;             // 出现帧（绝对句帧号）
};

type TaSchematic = {
  shape: string;                       // 图元族名：'candle'|'head-shoulders'|'double-bottom'|'triangle'|'box'|'macd-divergence'|'boll'|'kdj'|…
  scale: {priceMin:number; priceMax:number};   // 纵向价格标尺（可自造，示意用，非真实价位）
  steps: TaStep[];                     // 2–4 步；与口播 §3.8「三句式」顺序一致
  marks: TaMark[];                     // 段内标注（跨步，按 fromFrame 陆续出现）
  note: string;                        // 固定 "示意 · 非统计口径"
};
```

**颜色纪律（由 `ShapeRenderer` 强制，不由数据决定）**：`candle`/`bar` → `SEMANTIC.up|down`（`c>=o` 涨红，`c<o` 跌绿，`c===o` 用 `muted`）；`line`/`band`/`curve`/`arrow`/`axis`/`mark` → `colors.accent`（辅以 `colors.ink`/`muted`）。**数据里不出现任何色值字段**。

**示例 A — EP01 单根长上影线（本期实做）**
```jsonc
{
  "shape": "candle",
  "scale": {"priceMin": 8.60, "priceMax": 10.60},
  "steps": [
    {"id":"s1","label":"一根 K 线","fromFrame":150,"toFrame":330,"items":[
      {"kind":"candle","x":0.58,"o":9.16,"h":10.42,"l":9.06,"c":9.24}
    ]},
    {"id":"s2","label":"上影线有多长","fromFrame":330,"toFrame":540,"items":[
      {"kind":"line","points":[[0.46,10.42],[0.70,10.42]],"dashed":true},
      {"kind":"line","points":[[0.46,9.16],[0.70,9.16]],"dashed":true}
    ]},
    {"id":"s3","label":"位置才有意义","fromFrame":540,"toFrame":720,"items":[
      {"kind":"band","x":[0.06,0.42],"y":[9.90,10.60]},
      {"kind":"candle","x":0.20,"o":9.30,"h":9.78,"l":9.26,"c":9.52},
      {"kind":"candle","x":0.32,"o":9.44,"h":9.86,"l":9.40,"c":9.50}
    ]}
  ],
  "marks": [
    {"x":0.66,"y":10.42,"kind":"high","label":"最高","fromFrame":360},
    {"x":0.66,"y":9.16,"kind":"note","label":"实体上沿","fromFrame":410},
    {"x":0.24,"y":10.30,"kind":"range","label":"前期高位","fromFrame":600}
  ],
  "note": "示意 · 非统计口径"
}
```

**示例 B — 头肩顶（EP07，证明反转形态可扩展）**
```jsonc
{
  "shape": "head-shoulders",
  "scale": {"priceMin": 30, "priceMax": 50},
  "steps": [
    {"id":"s1","label":"三个高点","fromFrame":150,"toFrame":380,"items":[
      {"kind":"candle","x":0.22,"o":41,"h":44,"l":40.5,"c":41.2},
      {"kind":"candle","x":0.50,"o":43,"h":48.6,"l":42.8,"c":43.4},
      {"kind":"candle","x":0.78,"o":40.6,"h":43.4,"l":40.2,"c":40.8}
    ]},
    {"id":"s2","label":"一条颈线","fromFrame":380,"toFrame":560,"items":[
      {"kind":"line","points":[[0.36,37.4],[0.64,37.2]]}
    ]},
    {"id":"s3","label":"跌破颈线","fromFrame":560,"toFrame":720,"items":[
      {"kind":"candle","x":0.90,"o":36.8,"h":37.2,"l":34.6,"c":34.9}
    ]}
  ],
  "marks": [
    {"x":0.22,"y":44.0,"kind":"high","label":"左肩","fromFrame":300},
    {"x":0.50,"y":48.6,"kind":"high","label":"头","fromFrame":330},
    {"x":0.78,"y":43.4,"kind":"high","label":"右肩","fromFrame":360},
    {"x":0.50,"y":37.3,"kind":"neckline","label":"颈线","fromFrame":420}
  ],
  "note": "示意 · 非统计口径"
}
```

**示例 C — MACD 顶背离（EP18，证明指标族可扩展）**
```jsonc
{
  "shape": "macd-divergence",
  "scale": {"priceMin": 20, "priceMax": 34},
  "steps": [
    {"id":"s1","label":"两个价格高点","fromFrame":150,"toFrame":360,"items":[
      {"kind":"candle","x":0.28,"o":28.4,"h":30.6,"l":28.0,"c":28.8},
      {"kind":"candle","x":0.78,"o":29.6,"h":33.2,"l":29.2,"c":30.0}
    ]},
    {"id":"s2","label":"指标没跟上","fromFrame":360,"toFrame":560,"items":[
      {"kind":"axis","y":25.0,"label":"零轴"},
      {"kind":"curve","points":[[0.10,26.0],[0.28,29.4],[0.48,26.6],[0.78,28.1],[0.94,26.2]],"baseline":25.0}
    ]},
    {"id":"s3","label":"两点连线对比","fromFrame":560,"toFrame":720,"items":[
      {"kind":"arrow","from":[0.28,30.6],"to":[0.78,33.2]},
      {"kind":"arrow","from":[0.28,29.4],"to":[0.78,28.1]}
    ]}
  ],
  "marks": [
    {"x":0.30,"y":30.6,"kind":"high","label":"前高","fromFrame":380},
    {"x":0.80,"y":33.2,"kind":"high","label":"后高","fromFrame":420},
    {"x":0.80,"y":28.1,"kind":"divergence","label":"DIF 更低","fromFrame":600}
  ],
  "note": "示意 · 非统计口径"
}
```

### 3.4 `ta.replay` 回放段 schema

```ts
type TaReplayMarker = {
  date: string;                 // 必须是 bars[].d 中真实存在的某一天（脚本校验）
  kind: 'high'|'low'|'neckline'|'breakout'|'divergence'|'vol';
  label: string;                // ≤8 字
};

type TaReplay = {
  symbol: string; name: string; adjust: 'qfq';
  startDate: string; endDate: string;   // 必须与 bars.json 元数据逐字一致（脚本校验）
  dataFile: string;                     // "data/bars.json"（期目录相对）
  markers: TaReplayMarker[];            // 1–2 个（PRD P0-7）
  paramLabel?: string;                  // P1-4：如 "MACD(12,26,9)" / "BOLL(20,2)"
  indicator?: {kind: 'macd'|'ma'|'boll'|'kdj'; params: number[]};  // P1，17–20 期才用
  sourceNote?: string;                  // 可选，缺省走顶层 disclaimer.dataSourceLabel
};
```
回放段揭示节奏（帧号全部由 `scene.fromFrame + 局部帧` 派生，无随机）：
`reveal = round(0.55 * span)`，每根 `stagger = reveal / count`；`0.30*span` 起陆续点出 `markers`；末 `0.15*span` 保持静帧。

### 3.5 `kit/schedule.json` schema 与 `nextEpisode` 校验

```jsonc
{
  "schemaVersion": 1,
  "column": "pear-ta-notes",
  "batch": 1,
  "total": 20,
  "order": ["long-upper-shadow","engulfing","doji","harami","gap","double-bottom",
            "head-shoulders-top","head-shoulders-bottom","rounding-top-bottom","island-reversal",
            "triple-top-bottom","triangle-consolidation","flag-and-wedge","rectangle-box",
            "volume-breakout","price-volume-divergence","ma-crossover","macd-top-divergence",
            "boll-bands","kdj-oscillation"],
  "items": [
    {"no":1,"slug":"long-upper-shadow","title":"长上影线：冲高为什么没守住","core":"上影线长度 = 盘中冲高后被卖回的幅度；只有出现在阶段高位/压力位附近才值得看","isFinale":false},
    {"no":2,"slug":"engulfing","title":"吞没形态：阳包阴与阴包阳","core":"…","isFinale":false}
    // … 至 no=20 isFinale=true（逐字取自 PRD §3.5 表）
  ]
}
```
**校验逻辑（唯一实现在 `kit/check_episode.py`，非 0 退出即不通过）**

1. `props.slug === props.date`；`order[episodeNo-1] === props.slug`；`items[no-1].slug === slug`。
2. `props.episodeTotal === schedule.total`；`props.episodeTitle` 与 `items[no-1].title` 可不同（画面短标题），但 `nextEpisode.title` 必须**逐字等于** `items[no].title`。
3. `isFinale === items[no-1].isFinale`；`isFinale=true` ⟺ `no === total` ⟺ `nextEpisode === null`，且 props/captions 中不得出现 "下期讲"（正则 `下期讲`）。
4. `isFinale=false` → `nextEpisode` 必填，且 `no===episodeNo+1`、`slug/title` 与 `items[no]` 逐字一致。
5. **不手写**：`check_episode.py --sync-next` 直接从 schedule 生成并写回 `props.nextEpisode.screenText = "下期 · " + items[no].title` 与 `voiceHook`（取自 `items[no].teaser` 字段），人工只校对不改字。
6. 插队纪律（PRD §3.5）：`schedule.order` 只允许尾部追加；脚本比对上期 props 的 `nextEpisode.slug` 与当前 `order[no-2+1]`，不一致即报"需重录上一期预告并重渲染上一期"。

### 3.6 指标纯函数（`src/templates/ta/indicators.ts`，无 React/Remotion 依赖）

```ts
export type Bar = {d: string; o: number; h: number; l: number; c: number; v: number};

export const sma = (values: number[], n: number): (number | null)[];
export const ema = (values: number[], n: number): (number | null)[];

// MACD(12,26,9)：dif = ema12 - ema26；dea = ema9(dif)；hist = 2*(dif-dea)（国内口径）
export const macd = (closes: number[], fast?: number, slow?: number, signal?: number)
  : {dif: (number|null)[]; dea: (number|null)[]; hist: (number|null)[]};

// BOLL(20,2)：mid = sma20；up/low = mid ± 2 * 总体标准差
export const boll = (closes: number[], n?: number, k?: number)
  : {mid: (number|null)[]; up: (number|null)[]; low: (number|null)[]};

// KDJ(9,3,3)：rsv 由 n 日内 hh/ll 计算，K/D 用 2/3 平滑
export const kdj = (bars: Bar[], n?: number, k?: number, d?: number)
  : {k: (number|null)[]; d: (number|null)[]; j: (number|null)[]};

// 未满窗口一律返回 null（渲染侧 null → 不画该点，避免"接零轴"的假信号）
```
- 用法：`ReplayScene` 收到 `replay.indicator` 时从 `bars` 现算（**不再落盘第二份数据**，唯一实现，避免 TS/Python 两套公式漂移）。
- 可测性：文件无副作用、输入输出都是数组 → QA 可用 `node --experimental-strip-types` 或临时 `tsc` 编译后跑固定用例（EP17–20 才有实需；EP01 不涉及）。
- cross-check（P2，可选）：`check_episode.py` 内置一份 Python 参考实现，只用来核对 TS 侧导出的 JSON，不进渲染链路。

### 3.7 类型关系（classDiagram）

```mermaid
classDiagram
  class EpisodeProps {
    +template: 'recap'|'map'|'ta'
    +theme: string
    +brand: string
    +date: string
    +audioSrc: string
    +captions: Caption[]
    +scenes: Scene[]
    +durationInFrames: number
    +fps: number
    +width: number
    +height: number
  }
  class TaEpisodeProps {
    +template: 'ta'
    +projectId: string
    +slug: string
    +episodeNo: number
    +episodeTotal: number
    +episodeTitle: string
    +alignStatus: 'aligned'|'placeholder'
    +isFinale: boolean
    +nextEpisode: TaNextEpisode|null
    +disclaimer: TaDisclaimer
    +publish?: PublishPack
  }
  class Scene {
    +id: string
    +type: string
    +fromFrame?: number
    +toFrame?: number
    +headline?: string
    +schematic?: TaSchematic
    +replay?: TaReplay
    +points?: string[]
  }
  class TaSchematic {
    +shape: string
    +scale: {priceMin, priceMax}
    +steps: TaStep[]
    +marks: TaMark[]
    +note: string
  }
  class TaStep {
    +id: string
    +label: string
    +fromFrame: number
    +toFrame: number
    +items: TaShape[]
  }
  class TaShape {
    <<union>>
    +kind
    candle|bar|line|band|curve|axis|arrow
  }
  class TaMark {
    +x: number
    +y: number
    +kind: 'high'|'low'|'neckline'|'divergence'|'range'|'note'
    +label?: string
    +fromFrame: number
  }
  class TaReplay {
    +symbol: string
    +name: string
    +adjust: 'qfq'
    +startDate: string
    +endDate: string
    +dataFile: string
    +markers: TaReplayMarker[]
    +indicator?: IndicatorSpec
  }
  class TaReplayMarker {
    +date: string
    +kind: string
    +label: string
  }
  class TaBars {
    +schemaVersion: number
    +symbol: string
    +name: string
    +adjust: string
    +startDate: string
    +endDate: string
    +fetchedAt: string
    +source: string
    +count: number
    +bars: Bar[]
  }
  class Bar {
    +d: string
    +o: number
    +h: number
    +l: number
    +c: number
    +v: number
    +amt?: number
  }
  class Schedule {
    +schemaVersion: number
    +column: string
    +batch: number
    +total: number
    +order: string[]
    +items: EpisodeItem[]
  }
  class EpisodeItem {
    +no: number
    +slug: string
    +title: string
    +core: string
    +teaser: string
    +isFinale: boolean
  }
  class TaTemplate {
    +props: TaEpisodeProps
    +activeScene(frame): Scene
    +sceneLocal(frame): number
    +render()
  }
  class TaFraming {
    +brand: string
    +episodeNo: number
    +episodeTotal: number
    +disclaimer: string
  }
  class TitleScene
  class SchematicScene {
    +schematic: TaSchematic
    +localFrame: number
  }
  class ReplayScene {
    +replay: TaReplay
    +bars: TaBars
    +localFrame: number
    +span: number
  }
  class KeyPointsScene
  class FinaleScene {
    +isFinale: boolean
    +nextEpisode: TaNextEpisode|null
  }
  class ShapeRenderer {
    +shape: TaShape
    +progress: number
  }
  class taFrame {
    +CHART: {x,y,w,h}
    +priceToY(price, scale): number
    +xToPx(x): number
    +indexToX(i, n): number
    +fmtDate(d): string
  }
  class indicators {
    +sma(values, n)
    +ema(values, n)
    +macd(closes, fast, slow, signal)
    +boll(closes, n, k)
    +kdj(bars, n, k, d)
  }
  class useBars {
    +loadBars(projectId, slug, dataFile): Promise~TaBars~
  }
  class CaptionTrack {
    <<reuse>>
    +captions: Caption[]
    +theme: string
    +fontSize: number
    +bottom: number
  }

  EpisodeProps <|-- TaEpisodeProps
  EpisodeProps "1" *-- "many" Scene
  Scene "1" o-- "0..1" TaSchematic
  Scene "1" o-- "0..1" TaReplay
  TaSchematic "1" *-- "2..4" TaStep
  TaSchematic "1" *-- "many" TaMark
  TaStep "1" *-- "many" TaShape
  TaReplay "1" *-- "1..2" TaReplayMarker
  TaReplay "1" ..> "1" TaBars : dataFile → staticFile
  TaBars "1" *-- "40..80" Bar
  Schedule "1" *-- "20" EpisodeItem
  EpisodeItem ..> TaEpisodeProps : 派生 nextEpisode
  TaTemplate --> TaFraming
  TaTemplate --> TitleScene
  TaTemplate --> SchematicScene
  TaTemplate --> ReplayScene
  TaTemplate --> KeyPointsScene
  TaTemplate --> FinaleScene
  TaTemplate --> CaptionTrack
  SchematicScene --> ShapeRenderer
  ReplayScene --> ShapeRenderer
  SchematicScene --> taFrame
  ReplayScene --> taFrame
  ReplayScene --> useBars
  ReplayScene --> indicators
```

---

## 4. 程序调用流程（Part A · 4）

### 4.1 准备期（Python，人工触发，一次性）

```mermaid
sequenceDiagram
  autonumber
  participant U as 作者(人)
  participant SRT as assets/subtitles.srt
  participant MC as kit/make_captions.py
  participant FB as kit/fetch_bars.py
  participant AK as akshare(1.20.65)
  participant EP as episodes/long-upper-shadow/
  participant CK as kit/check_episode.py
  participant SC as kit/schedule.json
  participant SA as scripts/sync_assets.py
  participant PUB as engines/remotion/public/

  U->>SRT: 配音对齐产出 SRT（未接 SRT 前不得写"已对齐"）
  U->>MC: python kit/make_captions.py episodes/long-upper-shadow --srt
  MC->>EP: 写 captions[]（fromFrame/toFrame，30fps，零重叠，末句闭合）+ alignStatus=aligned
  U->>FB: python kit/fetch_bars.py --symbol 600519 --start 2024-01-02 --end 2024-04-30
  FB->>AK: stock_zh_a_hist_em(symbol, period=daily, adjust=qfq)
  AK-->>FB: DataFrame(日期/开盘/收盘/最高/最低/成交量/成交额)
  FB->>EP: 写 data/bars.json（含 symbol/name/adjust/startDate/endDate/fetchedAt/source/count）
  U->>CK: python kit/check_episode.py episodes/long-upper-shadow --sync-next
  CK->>SC: 读排期表
  CK->>EP: 派生 props.nextEpisode；校验连续性/避雷词/区间终点/字幕字数
  CK->>EP: 写 data/compliance.json；非 0 退出即阻断
  U->>SA: python scripts/sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data
  SA->>PUB: public/pear-ta-notes/long-upper-shadow/{assets,data}
```

### 4.2 渲染期（Remotion，逐帧）

```mermaid
sequenceDiagram
  autonumber
  participant CLI as remotion render
  participant Root as Root.tsx
  participant Comp as Composition.tsx
  participant T as TaTemplate
  participant F as TaFraming
  participant Sc as 场景(Title/Schematic/Replay/KeyPoints/Finale)
  participant UB as useBars
  participant SR as ShapeRenderer
  participant ID as indicators
  participant Cap as CaptionTrack
  participant MP4 as out/episode.mp4

  CLI->>Root: --props ../../projects/pear-ta-notes/episodes/long-upper-shadow/props.json
  Root->>Root: calculateMetadata → durationInFrames=1800, fps=30, 1080x1920
  Root->>Comp: Episode(template="ta")
  Comp->>T: TaTemplate(props 作为 TaEpisodeProps)
  T->>T: isSkeleton(theme) → true 则抛错（aurora 不可渲染）
  T-->>F: 挂载装帧层（角标/EP.0N/20/常驻免责）——不随场景切换，全片在位
  T-->>Cap: 挂载字幕轨（bottom=SAFE.bottom=400 → 底边 y=1520；fontSize=56）
  loop frame 0..1799
    T->>T: active = scenes.find(s => s.fromFrame<=frame< s.toFrame)
    T->>T: local = frame - active.fromFrame
    alt 命中 ta.title
      T->>Sc: TitleScene(local)（前 45 帧纯画面，之后标题卡停留至 S0 结束）
    else 命中 ta.schematic
      T->>Sc: SchematicScene(local, steps)
      Sc->>Sc: activeStep = steps.find(from<=frame<to)
      Sc->>SR: ShapeRenderer(item, progress=local内归一进度)
      SR-->>Sc: candle/line/band/curve 按 kind 上色（K线→SEMANTIC，其余→accent）
    else 命中 ta.replay
      T->>Sc: ReplayScene(local, span)
      Sc->>UB: loadBars(projectId, slug, "data/bars.json")
      UB->>UB: fetch(staticFile(...)) + delayRender/continueRender（模块级缓存）
      UB-->>Sc: TaBars
      Sc->>ID: macd/boll/kdj(closes|bars)（仅当 replay.indicator 存在）
      ID-->>Sc: 序列（null → 不画）
      Sc->>SR: K 线逐根揭示（stagger = 0.55*span/count）+ markers 标注
    else 命中 ta.keypoints
      T->>Sc: KeyPointsScene(points)
    else 命中 ta.finale
      T->>Sc: FinaleScene(isFinale, nextEpisode, disclaimer)
      Sc->>Sc: 预告段 → 静帧段（起点 = 全部 captions 的最大 toFrame）
    end
    T->>T: 段首 30 帧内叠加 BridgeBar（headline 标题条，1s 内出现）
    Cap->>Cap: 按 captions[].fromFrame/toFrame 匹配当前句（空隙归上一句）
  end
  CLI->>MP4: 编码输出（30fps，1800 帧，60.0s）
```

### 4.3 帧预算与切点（EP01 示例；真实值一律取句帧号）

| 帧区间 | 帧数 | 秒 | 场景 `type` | 画面 |
|---|---|---|---|---|
| 0 → 45 | 45 | 1.5 | `ta.title`（纯画面段） | 期号 + 主题标题卡，静帧式淡入（`rhythm.intro_max_s=1.5`） |
| 45 → 150 | 105 | 3.5 | `ta.title` | S0 开场句，标题卡停留 |
| 150 → 720 | 570 | 19.0 | `ta.schematic` | 3 个 step（`s1/s2/s3`）+ 3 个 mark |
| 720 → 1380 | 660 | 22.0 | `ta.replay` | 60 根真实 K 线揭示（reveal≈363 帧，stagger≈6.05 帧/根）+ 2 个 marker |
| 1380 → 1560 | 180 | 6.0 | `ta.keypoints` | 1–2 条判定句 |
| 1560 → 1740 | 180 | 6.0 | `ta.finale` | 「下期讲…」 |
| 1740 → 1800 | 60 | 2.0 | `ta.finale`（静帧段） | 放大免责全文 + 下期标题 + 关注引导（无声） |

- 1800 帧 = `props.durationInFrames`，`Root.calculateMetadata` 原样采纳（不改代码）。
- 所有切点 = `captions[].toFrame`；相邻场景 `prev.toFrame === next.fromFrame`；`scenes[0].fromFrame === 0`；`scenes[last].toFrame === 1800`。
- 片尾静帧起点=全部 captions 的最大 `toFrame`（EP01 应为 1740 = 1800−60）；若某期口播讲到最后一帧，静帧段自动退化（不报错，但 `check_episode.py` 会告警）。
- 段内 step 切点同理：`steps[0].fromFrame === scene.fromFrame`，`steps[k].toFrame === steps[k+1].fromFrame`，`steps[last].toFrame === scene.toFrame`。

---

## 5. Anything UNCLEAR（假设与待确认）

1. **主题 terminal vs ink_gold** —— PRD §3.6 已推荐 terminal，仍待用户拍板。假设：`project.json` 先写 `terminal`（模板 token 无关，改字段即可切换）。
2. **片头是否口播品牌名 / 片尾 2s 静帧是否保留 / 数据来源标注粒度**（PRD §5 的 Q2/Q3/Q4）—— 假设按 PRD 建议值（不念品牌名、保留 2s 静帧、片尾只写「公开行情数据（前复权）+ 区间」）。若 Q3 改口播免责，需重新分配 S2/S5 时长，届时改 props 与 SRT，不改模板。
3. **EP01 真实标的** —— 具体个股/指数必须是真实且可核对的（PRD §3.7），**架构不代选**。假设由作者按"阶段高位出现明显长上影线"的标准，在 `2024-01-02`–`2024-04-30` 之类已走完区间内选定，再用 `fetch_bars.py` 落盘。若用户未指定，`data/bars.json` 留 `source: "csv:<文件名>"` 的降级路径占位，**不得编造数据**。
4. **口播稿/配音尚未产出**（PRD 只给了骨架）—— 假设 EP01 的 `props.json` 先用 `alignStatus: "placeholder"` 建起来供 T03/T04 视觉迭代；`check_episode.py` 在 `--allow-placeholder` 下退出 0 但打印警告，正式交付前必须 `alignStatus: "aligned"`。
5. **`scene.headline` 用于 BridgeBar 文案** —— 假设沿用现有 `Scene.headline` 字段承载"示意 · 怎么认 / 真实行情 · 长什么样"这类标题条文案，不新增字段。

---

## 6. 依赖包列表（Part B · 6）

### npm（**零新增**）
```text
remotion@4.0.550            # 已有：Composition / useCurrentFrame / interpolate / spring / delayRender
@remotion/cli@4.0.550       # 已有：render / still / ffprobe / compositions
@remotion/paths@4.0.550     # 已有：getLength / getPointAtLength（描线与笔尖，仅 LineShape 用）
react@19.3.1 / react-dom    # 已有
typescript@5.9.3            # 已有：typecheck（tsc --noEmit）
```
> 不引入任何图表/动画/状态库（硬约束禁止 CSS 动画，图表库会带来 overflow 裁切）。

### pip（**零新增**，均为当前环境已装）
```text
akshare==1.20.65            # 已装：stock_zh_a_hist_em / index_zh_hist_em（注意旧名 stock_zh_a_hist 已移除）
pandas==3.0.6 / numpy==2.5.3  # 已装：akshare 依赖
requests==2.34.2            # 已装：备用
```
其它机器复现：`pip install akshare pandas`（最小两份）。`--from-csv` 降级路径只用标准库 `csv/json`，**无任何第三方依赖**。

---

## 7. 任务分解（Part B · 7，硬上限 5 个任务，任务内以 checklist 给到可勾选原子项）

> 说明：遵守架构侧硬上限（≤5 个任务、每个任务 ≥3 个相关文件、不按单文件拆），任务内的 checklist 是给工程师逐条勾选的原子步骤。

### T01 · 项目基础设施与模板契约（P0，无依赖）
**Source Files**：`projects/pear-ta-notes/project.json`、`projects/pear-ta-notes/kit/schedule.json`、`projects/pear-ta-notes/kit/compliance_words.json`、`projects/pear-ta-notes/kit/README.md`、`engines/remotion/src/types.ts`(改)、`engines/remotion/src/Composition.tsx`(改)、`projects/pear-ta-notes/episodes/long-upper-shadow/{assets,data,out}/` + 占位 `props.json`
**Checklist**
- [ ] `project.json`：`name=梨子的技术笔记 / id=pear-ta-notes / series=爱复盘的梨子 / theme=terminal（待确认注释写进 note）/ template=ta / engine=remotion / episode_key=slug / episode_format=<slug，如 macd-top-divergence>`
- [ ] `kit/schedule.json`：20 期 `order[]` + `items[]`（no/slug/title/core/teaser/isFinale），**逐字**取自 PRD §3.5；`order` 与 `items[].slug` 顺序一致
- [ ] `kit/compliance_words.json`：A 类禁用词（6 类全表）、B 类限定词、4 条必现合规表达、3 段固定免责文案（逐字，PRD §3.7）
- [ ] `kit/README.md`：排期纪律（只允许尾部追加）、脚本用法四条命令
- [ ] `types.ts`：`template` 加 `'ta'`；`Scene` 加 `schematic?/replay?/points?`；新增导出 `TaEpisodeProps/TaNextEpisode/TaDisclaimer/TaSchematic/TaStep/TaShape/TaMark/TaReplay/TaReplayMarker`；`defaultProps` 不动（保持 `recap` 兜底）
- [ ] `Composition.tsx`：加 `template === 'ta'` 分支（顺序：ta → map → recap 兜底）
- [ ] 建期：`episodes/long-upper-shadow/{assets,data,out}` + 占位 `props.json`（schema 合法、`alignStatus:"placeholder"`、`isFinale:false`、`episodeNo:1`、`episodeTotal:20`）
- [ ] **验收**：`$env:PATH` 补 node 后 `tsc --noEmit -p tsconfig.json` exit 0；`remotion compositions` 能列出 `Episode` 且不因新增类型报错

### T02 · 数据与自检管线（P0，依赖 T01）
**Source Files**：`projects/pear-ta-notes/kit/fetch_bars.py`、`kit/make_captions.py`、`kit/check_episode.py`、`engines/remotion/scripts/sync_assets.py`(改)、产出 `episodes/long-upper-shadow/data/bars.json` + `data/compliance.json`
**Checklist**
- [ ] `fetch_bars.py`：`--symbol/--name/--start/--end` → `ak.stock_zh_a_hist_em(symbol, period="daily", start_date, end_date, adjust="qfq")`，列名映射（日期/开盘/最高/最低/收盘/成交量/成交额）→ `bars.json`（schema §3.2）；`fetchedAt` 用运行日；`count` 校验 40–80；`--from-csv` 降级（标准库 csv，仍要求同样元数据字段）
- [ ] `fetch_bars.py` 内置区间纪律：若 `endDate` 距 `fetchedAt` 不足 30 个工作日 → 拒绝写盘并打印提示
- [ ] `make_captions.py`：`--srt` 解析 → `captions[]`（`startMs/endMs/fromFrame/toFrame`，30fps，**首尾相接零重叠**，末句闭合到 1800）；`--draft` 用口播稿估算（明确标注 placeholder，仅供视觉迭代）；输出 ≤16 字/句校验
- [ ] `check_episode.py` 全部规则：① 避雷词 A 类命中数=0（扫 `captions[].text` + `points[]` + `nextEpisode.screenText` + `headline`）；② 必现合规表达各≥1；③ 场景连续性（首 0 / 尾 1800 / 相接）；④ `steps` 连续性覆盖 scene 区间；⑤ 排期一致性 + `--sync-next` 派生 `nextEpisode`；⑥ `nextEpisode.title` 逐字等于 `schedule.items[no].title`；⑦ `isFinale` 三向一致且无 "下期讲"；⑧ bars 元数据与 `replay` 三元一致（symbol/name/startDate/endDate）；⑨ `endDate ≤ fetchedAt − 30 工作日`；⑩ markers.date ⊂ bars.d；⑪ 字幕 ≤16 字；⑫ `alignStatus`（非 `--allow-placeholder` 时必须 `aligned`）；写 `data/compliance.json`，失败非 0 退出
- [ ] `sync_assets.py` 加 `--data`（copy `<期>/data/` → `public/<项目>/<期>/data/`，默认关；不动既有行为）
- [ ] **验收**：`python kit/check_episode.py projects/pear-ta-notes/episodes/long-upper-shadow --allow-placeholder` 退出 0 且 `compliance.json` 生成；`sync_assets.py --clean --data` 后 `public/pear-ta-notes/long-upper-shadow/data/bars.json` 存在

### T03 · 坐标层 + 几何图元 + 指标纯函数（P0，依赖 T01）
**Source Files**：`src/templates/ta/taTypes.ts`、`taFrame.ts`、`indicators.ts`、`useBars.ts`、`primitives/{ShapeRenderer,CandleShape,LineShape,BandShape,CurveShape,MarkLayer,ChartAxes}.tsx`（7 个）
**Checklist**
- [ ] `taFrame.ts`：`CHART={x:60,y:262,w:870,h:1118}`、`priceToY(price,scale)`、`xToPx(x)`、`indexToX(i,n)`、`fmtDate(iso)`（`YYYY-MM-DD`→`MM-DD`）、节奏常量（入场 8f / 描线 24–30f / 标注 pop）；**含 `monoStack(theme)` 带 `fonts.label ?? fonts.subtitle` 回退**
- [ ] `CandleShape`：实体 `<rect>` + 上下影线 `<line>`；涨 `SEMANTIC.up`、跌 `SEMANTIC.down`、平 `colors.muted`；入场用 `interpolate` 生长（影线先出、实体后长）
- [ ] `LineShape`：按点折线，用 `strokeDashoffset` 描线（`getLength/getPointAtLength`）；支持 `dashed`
- [ ] `BandShape`/`CurveShape`/`ChartAxes`/`MarkLayer`：低透明填充带、曲线+零轴、等宽刻度、高点/低点/颈线标注 + 箭头（`accent`，与 K 线柱体水平间距 ≥12px）
- [ ] `ShapeRenderer`：按 `kind` 分发；**颜色由 kind 决定，不读数据色值**
- [ ] `indicators.ts`：`sma/ema/macd/boll/kdj`（签名见 §3.6，未满窗返回 `null`）
- [ ] `useBars.ts`：`fetch(staticFile())` + `delayRender/continueRender` + 模块级缓存 + 失败兜底（catch 后 `continueRender`，不卡渲染）
- [ ] **验收**：`tsc --noEmit` exit 0（`noUnusedLocals` 不得留未用 import）；目录内 grep 无 `transition:`/`animation:`/`@keyframes`/`Math.random`/`Date.now`/`setTimeout`/`setInterval`/`repeat:-1`

### T04 · 场景与模板主壳（P0，依赖 T01 + T03）
**Source Files**：`src/templates/ta/{TaTemplate,TaFraming,TitleScene,SchematicScene,ReplayScene,KeyPointsScene,FinaleScene,BridgeBar}.tsx`（8 个）
**Checklist**
- [ ] `TaTemplate`：`Audio`（`audioSrc` 为空则跳过）、按帧取活跃场景（`fromFrame<=frame<toFrame`，缺失则回退 `startMs`）、`isSkeleton(theme)` 拦截、组装 Framing/场景/BridgeBar/CaptionTrack
- [ ] `TaFraming`：左上角标「梨子的技术笔记」（`accent` 细框 + 等宽字）、第二行 `EP.0N / 20`、底部常驻免责小字（`top≈1560, left=SAFE.left, 24px, muted`）；**全片每帧在位**
- [ ] `TitleScene`：期号 + `episodeTitle` 标题卡（`fonts.title` 80–96px），前 45 帧纯画面
- [ ] `SchematicScene`：按 `steps[].fromFrame/toFrame` 逐段渲染、段内 `ShapeRenderer` + `MarkLayer`、底部常驻「示意 · 非统计口径」(`schematic.note`)
- [ ] `ReplayScene`：标头（`name + symbol · 前复权 · startDate → endDate`）、价格区 + 成交量带 + 日期轴、逐根揭示（`reveal=0.55*span`、`stagger=reveal/count`）、`markers` 在 `0.30*span` 后陆续点出、`paramLabel` 等宽小字（P1）、`indicator` 分支调 `indicators.*`
- [ ] `KeyPointsScene`：`points[]` 1–2 条、每条 ≤16 字、居中大字号
- [ ] `FinaleScene`：预告段（`nextEpisode.screenText`）+ 静帧段（起点=`max(captions.toFrame)`）；`isFinale` 走收口文案（「下一期正在路上 · 你点题我来做」，**不出现"下期讲"**）；含放大免责全文 + 数据来源小字
- [ ] `BridgeBar`：场景起点 30 帧内出现/淡出，文案取 `scene.headline`
- [ ] `CaptionTrack` 复用：`fontSize={56}`、`align="center"`、`bottom={SAFE.bottom}`（底边 y=1520）
- [ ] **验收**：`tsc --noEmit` exit 0；主视觉区无 `overflow:hidden` 展示区、无 `scale()` 包装、无 `<img>` 生成图；`remotion still` 抽 5 帧（0/200/600/900/1780）各出图成功

### T05 · EP01 样例落地 + 冒烟渲染 + 验收记录（P0，依赖 T01–T04）
**Source Files**：`projects/pear-ta-notes/episodes/long-upper-shadow/props.json`（正式内容）、`data/bars.json`（真实数据）、`data/compliance.json`、`out/`（抽帧拼版 + ffprobe + 验收记录）
**Checklist**
- [ ] 补 node PATH 前置：`$env:PATH += ";C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0"`；确认 `npx remotion versions` 可跑
- [ ] `props.json` 正式内容：`template/theme/brand/date(=slug)/slug/projectId/episodeNo=1/episodeTotal=20/episodeTitle/audioSrc/alignStatus/isFinale=false/disclaimer(三段逐字)/nextEpisode(--sync-next 派生)`
- [ ] `scenes[]` 5 段（`ta.title`/`ta.schematic`/`ta.replay`/`ta.keypoints`/`ta.finale`），切点全取 `captions[].toFrame`，首 0 尾 1800 相接
- [ ] `ta.schematic`：3 steps（含 `steps[].fromFrame/toFrame` 覆盖 150→720）+ 3 marks + `note="示意 · 非统计口径"`
- [ ] `ta.replay`：真实 `symbol/name`、`adjust=qfq`、`startDate/endDate` 与 bars 一致、1–2 个 `markers`（date ⊂ bars）
- [ ] 跑 `fetch_bars.py`（或 `--from-csv`）落 `data/bars.json`；`make_captions.py --srt`（无 SRT 时 `--draft`，`alignStatus=placeholder`）；`check_episode.py`（正式交付需去掉 `--allow-placeholder`）
- [ ] `sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data`
- [ ] 打板：先出 10s 样片（`--frames=0-299`）确认风格，再整片 `remotion render src/index.ts Episode out/episode.mp4 --props=...`
- [ ] 验收：`remotion ffprobe out/episode.mp4` → 时长 60.0s±0.5、1800±15 帧、1080×1920/30fps、解码无错；抽 5 点拼版目检角标/EP 号/免责/字幕不压图；`out/` 留 `contact-sheet.png` + `ffprobe.txt` + `acceptance.md`
- [ ] **验收**：`tsc --noEmit` exit 0；`npx remotion render` 退出码 0；`props.json` 无绝对路径、UTF-8 无 BOM

### （不进本轮 5 个任务的 P1/P2 增量，供后续排期）
- P1-1 封面导出（复用 `TitleScene`）、P1-2 `publish` 包、P1-3 系列进度、P1-4 参数标注、P1-5 对照标的、P1-6 标题条（**已在 T04 实现**）
- P2-3 上期回顾缩略条、P2-4 形态自动筛查脚本、P2-5 双语副标

---

## 8. 共享知识（Part B · 8 · 跨文件约定）

### 8.1 画布与安全区（唯一来源 `shared/vi/tokens.ts`）
```text
CANVAS = {w:1080, h:1920, fps:30}      durationInFrames = 1800（60.0s）
SAFE   = {top:160, right:150, bottom:400, left:60}
主视觉矩形（ta 私有常量，放 taFrame.ts）：CHART = {x:60, y:262, w:870, h:1118}  → 底边 y=1380
字幕轨：<CaptionTrack bottom={SAFE.bottom}/> → 字幕底边 y = 1920-400 = 1520（PRD 验收 #4）
常驻免责：top≈1560, left=SAFE.left, fontSize=24, color=muted（在字幕带之下，不重叠）
```
- **禁止**把任何坐标/安全区数字写死在组件里（用 `SAFE.*` / `CHART.*`）。
- 主视觉**不造 `overflow:hidden` 展示区、不加 `scale`、不用生成图**（全矢量自绘，天然零裁切）。

### 8.2 主题 token（实际字段名，取自 `shared/vi/tokens.ts`）
```text
t = getTheme(props.theme)
颜色：t.colors.ground | .ink | .accent | .muted      （terminal: #0B0E14 / #E6EAF2 / #3DF5C8 / #7C879A）
语义涨跌：SEMANTIC.up(#E24B4A) | SEMANTIC.down(#3D9B7A)   ← K 线本体只用这两个（不随主题变）
字体：t.fonts.title | t.fonts.subtitle | （可选）t.fonts.label  —— 每项 {stack, weight, label}
```
**⚠️ 已核实的两条硬坑**
1. `t.fonts.label` 只有 `terminal / newspaper / warm / film` 有；**`ink_gold`、`paper`、`amber`、`aurora`、`minimal`、`manifesto` 没有**。因此等宽字体一律走
   `const mono = (t.fonts.label ?? t.fonts.subtitle).stack`（`taFrame.monoStack(theme)` 唯一入口）。切 `ink_gold` 不崩。
2. `terminal.rules.type` = **标题 80–96px / 字幕 56–60px（1080 宽）** → 标题 88px、字幕 `fontSize={56}`、刻度/参数 26–28px、免责 24px。
- **禁写色值**：`ta` 目录下不得出现任何 `#RRGGBB` 字面量（除注释）。`aurora` 主题用 `isSkeleton(theme)` 拦截并抛错。

### 8.3 颜色语义纪律（PRD §3.6 冲突规避）
```text
K 线柱体/影线  → SEMANTIC.up / SEMANTIC.down（平盘 colors.muted）
结构线与标注   → colors.accent（颈线/趋势线/指标曲线/箭头/角标描边）
次要信息      → colors.muted（刻度、参数、免责、次要标注）
accent 图形与 K 线柱体 水平间距 ≥ 12px，不贴体、不从实体内部穿过
```

### 8.4 时间与帧号约定
- 帧号 **0-based**；`fps=30`；`props` 里出现的 `fromFrame/toFrame` 一律是**绝对帧号**，取自 SRT/align 的句帧号（**禁止按秒硬分、禁止估算时间窗**）。
- 场景内计算：`local = frame - scene.fromFrame`，`span = scene.toFrame - scene.fromFrame`；`steps[].fromFrame/toFrame` 同为绝对帧号。
- 日期一律 ISO 8601 `YYYY-MM-DD`（`bars.json` 的 `d`、`startDate/endDate/fetchedAt`）；只上屏 `MM-DD` 时用 `taFrame.fmtDate`。
- 区间纪律：`endDate` 必须 ≥30 个工作日之前于 `fetchedAt`；**不出现"现在/当下/目前"类表述**（PRD §3.7 A 类）。
- 对齐纪律：`alignStatus !== 'aligned'` 时**不得**对外称"已对齐"，`check_episode.py` 强制拦截。

### 8.5 动效节奏（全部 `useCurrentFrame()` 派生）
```text
入场淡入        fadeIn(frame, at, 8)            —— 已存在 motion/index.ts
位移动入        slideUp(frame, at, fps, 18, 0.18)
弹入（标注/角标） pop(frame, at, fps, 200)       —— spring，阻尼大、无大幅过冲
描线/生长       progress(frame, at, at+dur)      —— dur 24–30 帧；折线用 strokeDashoffset
K 线揭示        stagger = round(0.55*span)/count  —— 单根生长 ≤6 帧，不能抢口播
禁用：CSS transition/animation/@keyframes、Math.random、Date.now、setTimeout/setInterval、repeat:-1
```
**节奏铁律**：一个画面 ≤2 个关键词（`RHYTHM.keyword_max`）；片头纯画面 ≤1.5s（`RHYTHM.intro_max_s`）；字幕每屏 ≤16 字（`RHYTHM.subtitle_max_chars`）。

### 8.6 文件与编码约定
- 所有文件 UTF-8 **无 BOM**；`props.json` 不得出现绝对路径（`audioSrc` = `pear-ta-notes/<slug>/assets/voice.wav`，`replay.dataFile` = `data/bars.json`）。
- 组件 must：`id` 命名 `s-title / s-schematic / s-replay / s-keypoints / s-finale`；step `id` = `s1/s2/s3`。
- 公共层不动：`src/motion/*`、`src/components/*` 只在确认跨项目复用时才改；**ta 专用一律留在 `src/templates/ta/`**。

### 8.7 命令速查
```powershell
# node 不在 PATH，先补（本次实测）
$env:PATH += ";C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0"
npx remotion versions                                    # 不要用 --version
cd engines/remotion
npx tsc --noEmit -p tsconfig.json                        # 或 node node_modules\typescript\bin\tsc --noEmit -p tsconfig.json
python scripts/sync_assets.py projects/pear-ta-notes/episodes/long-upper-shadow --clean --data
npx remotion compositions src/index.ts --props=../../projects/pear-ta-notes/episodes/long-upper-shadow/props.json
npx remotion render src/index.ts Episode ../../projects/pear-ta-notes/episodes/long-upper-shadow/out/episode.mp4 --props=../../projects/pear-ta-notes/episodes/long-upper-shadow/props.json
npx remotion ffprobe ../../projects/pear-ta-notes/episodes/long-upper-shadow/out/episode.mp4   # 系统无 ffprobe
```

---

## 9. 风险与待明确事项（Part B · 8 补充）

| # | 风险/待明确 | 影响 | 处置 |
|---|---|---|---|
| R1 | **`node/npx` 不在 PATH**（实测） | 工程师/QA 直接敲 `npx remotion render` 会 CommandNotFound | 所有命令先补 PATH（§8.7）；把这一步写进 T05 第一条 checklist |
| R2 | **系统无 `ffprobe/ffmpeg`** | 验收脚本调 `ffprobe` 会失败 | 统一用 `npx remotion ffprobe`；验收记录里写明命令来源 |
| R3 | akshare 1.20.65 函数改名（`stock_zh_a_hist` → `stock_zh_a_hist_em`） | 照抄旧示例会 AttributeError | 已实测确认正确函数名；`fetch_bars.py` 里做 `getattr` 兼容（两名字都试） |
| R4 | **akshare 依赖 pandas 3.0.6（很新）**，不保证接口全兼容；且**网络可能受限** | 抓不到数据 | 双层降级：① `pip install "pandas<3"` 重试；② `--from-csv`（作者从自己看盘软件导出 CSV）。**禁止编造数据**；抓不到就停下来要人工提供 |
| R5 | EP01 真实标的未定（架构不代选） | T05 数据/回放段阻塞 | 用户或作者指定 symbol+区间后一条命令落盘；未定前用 `--from-csv` 路径占位，`compliance.json` 记录来源 |
| R6 | `t.fonts.label` 在 `ink_gold`/`paper` 等缺失 | 若模板直取 `.stack` 会 `undefined` 崩 | `monoStack()` 回退 `fonts.subtitle`（§8.2）；T03 必须实现 |
| R7 | `terminal.accent #3DF5C8` 与 `down #3D9B7A` 近色 | 结构线与下跌 K 线混淆 | PRD §3.6 纪律落到代码：颜色由 `kind` 决定（§8.3）+ 水平间距 ≥12px；若用户不接受 → 换 `ink_gold`（模板零改动） |
| R8 | `CaptionTrack` 的 `bottom` 默认 400（`SAFE.bottom`），但 `map` 模板传了 `bottom={130}` | 若照抄 map 的写法，字幕会落到 y=1790，违反 PRD 验收 #4 | ta 必须用默认/显式 `bottom={SAFE.bottom}`；已在 T04 checklist 锁死 |
| R9 | 现有 props 的 `captions` 帧号是**逐句连续**（yichang 实测 0→47→104→…），但 `startMs` 之间有毫秒空隙 | 若场景只按 `startMs/endMs` 匹配会出现闪帧 | ta 一律按 `fromFrame/toFrame` 匹配（`CaptionTrack` 已这样实现）；`make_captions.py` 强制零重叠 |
| R10 | 口播稿/配音尚未产出（EP01 只有骨架） | `alignStatus` 只能 placeholder，整片交付被卡 | T03/T04 用占位 props 迭代视觉；正式交付前必须接 SRT；`check_episode.py` 机器拦截，避免"假装已对齐" |
| R11 | 20 期排期表要人工录入（易错字） | `nextEpisode` 与口播不一致 | `--sync-next` 由 schedule 派生并写入 props，人工只校对；`check_episode.py` 逐字比对，插队检测见 §3.5-6 |
| R12 | 后续图元族增加（弧线、缺口标记）可能让 `TaShape` union 膨胀 | 类型与分发复杂化 | union 新增分支 + `ShapeRenderer` 加一个 case，不改已有分支；`shape` 字段只是语义标签，不参与逻辑分发 |

---

## 10. 任务依赖图（Part B · 9）

```mermaid
graph TD
  T01["T01 项目基础设施与模板契约<br/>project.json · schedule.json · compliance_words.json<br/>kit/README · types.ts · Composition.tsx · 建期骨架"]
  T02["T02 数据与自检管线<br/>fetch_bars.py · make_captions.py · check_episode.py<br/>sync_assets.py(--data) → bars.json / compliance.json"]
  T03["T03 坐标层 + 图元 + 指标<br/>taTypes.ts · taFrame.ts · indicators.ts · useBars.ts<br/>primitives/ ×7"]
  T04["T04 场景与主壳<br/>TaTemplate · TaFraming · Title/Schematic/Replay/KeyPoints/Finale · BridgeBar"]
  T05["T05 EP01 落地 + 冒烟 + 验收<br/>props.json · bars.json · out/(抽帧 · ffprobe · acceptance.md)"]

  T01 --> T02
  T01 --> T03
  T03 --> T04
  T02 --> T05
  T04 --> T05
```

---

## 附：设计原则自查

| 校验项 | 结论 |
|---|---|
| 三层不串层 | 模板在 `engines/remotion/src/templates/ta/`；数据/入参/输出在 `projects/pear-ta-notes/`；`shared/` 只读 |
| 不新建工程 | 复用 `engines/remotion`，仅改 `types.ts` + `Composition.tsx`（2 文件）+ `sync_assets.py` 加开关 |
| 切点取句帧号 | 场景与 steps 的 `fromFrame/toFrame` 全部来自 `captions[].toFrame`，脚本强校验连续 |
| 主题 token 无关 | 只读 `getTheme()`；无 `#RRGGBB` 字面量；`fonts.label` 带回退；切 `ink_gold` 零代码改动 |
| 动效合规 | 仅 `useCurrentFrame()` + `interpolate/spring`；复用 `motion/index.ts`；无 CSS 动画/随机/定时器 |
| 装帧层代码叠加 | `TaFraming` 常驻 + `FinaleScene` 资料卡，均代码绘制；无生成图 |
| 字幕独立落安全区 | 复用 `CaptionTrack`，`bottom=SAFE.bottom` → 底边 y=1520，不压主视觉 |
| 零裁切 | 全矢量自绘，无 `<img>`/`overflow:hidden`/`scale` 包装 |
| 数据可追溯 | `bars.json` 带 `symbol/name/adjust/startDate/endDate/fetchedAt/source`，`endDate ≤ fetchedAt − 30 交易日` 机器校验 |
