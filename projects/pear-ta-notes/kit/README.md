# kit/ · 梨子的技术笔记（栏目级共用）

> 本目录只放**栏目级**共用物（排期表、合规词表、数据/字幕/自检脚本）与说明。
> 单期的素材、数据、入参、成片一律在 `episodes/<slug>/` 内（期私有）。
> 分层见 `CODEBUDDY.md`：`shared/` 只放 VI 规则与令牌；模板在 `engines/remotion/src/templates/ta/`。

## 1. 排期纪律（`schedule.json`）

- `order[]` 与 `items[]` 是**首批 20 期的唯一顺序**，逐字取自 `PRD.md §3.5`。
- **只允许尾部追加**新选题；必须插队时，须重录上一期的「下期预告」并**重渲染上一期**，否则不合规
  （`check_episode.py` 的 C16 会比对上一期 `nextEpisode.slug` 是否指向本期）。
- `items[].title` 是发布/预告用的**逐字**标题；`props.episodeTitle`（画面短标题）可与它不同。
- `items[].teaser` 是「上一期片尾念出的下期预告原句」（EP01 无上一期 → 取其开篇句；EP20 为收口句）。
  `nextEpisode.voiceHook` 由它派生，**不许手写**。
- `nextEpisode` 一律由 `check_episode.py --sync-next` 从排期表生成并写回 `props.json`：

```jsonc
"nextEpisode": {
  "no": 2,
  "title": "吞没形态：阳包阴与阴包阳",          // 逐字 = items[no-1].title
  "slug": "engulfing",
  "voiceHook": "下期讲吞没形态，两根 K 线怎么把一天的涨跌带回去",  // = items[no-1].teaser
  "screenText": "下期 · 吞没形态：阳包阴与阴包阳"                  // 画面文案
}
```

- `isFinale=true`（首批最后一期 EP20）→ `nextEpisode` 必须为 `null`，片尾改收口文案
  「下一期正在路上 · 你点题我来做」，全文不得出现「下期讲」。

## 2. 四条命令（在仓库根目录执行）

```powershell
# ① 抓真实行情（前复权 qfq）-> episodes/<slug>/data/bars.json
#     endDate 必须距拉取日 >= 30 个工作日，否则脚本拒绝写盘（不碰当下行情）
python projects/pear-ta-notes/kit/fetch_bars.py projects/pear-ta-notes/episodes/<slug> `
    --symbol 000858 --name 五粮液 --start 2026-08-07 --end 2026-11-05 --tail 60
#    网络/限流时的降级（绝不编造数据）：作者从看盘软件导出 CSV（列 date,open,high,low,close,volume[,amount]，volume=股）
python projects/pear-ta-notes/kit/fetch_bars.py projects/pear-ta-notes/episodes/<slug> --from-csv data.csv --symbol 000858 --name 五粮液

# ② 出字幕（切点一律句帧号）
#    配音对齐后（正式路径，alignStatus=aligned）：
python projects/pear-ta-notes/kit/make_captions.py projects/pear-ta-notes/episodes/<slug> --srt data/subtitles.srt
#    口播稿草稿（占位路径，alignStatus=placeholder，按字数估算，非正式切点）：
python projects/pear-ta-notes/kit/make_captions.py projects/pear-ta-notes/episodes/<slug> --draft data/script.draft.md

# ③ 自检 + 派生下一期预告（失败非 0 退出）
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/<slug> --sync-next
#    口播/配音未产出时临时放行（正式交付不得带此开关）：
python projects/pear-ta-notes/kit/check_episode.py projects/pear-ta-notes/episodes/<slug> --allow-placeholder

# ④ 同步期素材/数据到 Remotion public/（--data 是 ta 专用开关，默认关）
python engines/remotion/scripts/sync_assets.py projects/pear-ta-notes/episodes/<slug> --clean --data
```

渲染（`node` 不在 PATH 时用全路径；`npx` 本机不可用，直接调 CLI 入口）：

```powershell
$node = "C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe"
cd engines/remotion
& $node node_modules\@remotion\cli\remotion-cli.js render src/index.ts Episode `
    ../../projects/pear-ta-notes/episodes/<slug>/out/episode.mp4 `
    --props=../../projects/pear-ta-notes/episodes/<slug>/props.json
& $node node_modules\@remotion\cli\remotion-cli.js ffprobe ../../projects/pear-ta-notes/episodes/<slug>/out/episode.mp4
```

## 3. 合规口径（`compliance_words.json`）

- **A 类避雷词（6 类）命中数必须为 0**，扫描范围 = 模板实际渲染的全部上屏文本（`check_episode.py` 的 `collect_texts`）：
  `episodeTitle`、`brand`、`captions[].text`、`scenes[].points[]`、`scene.headline/sub`、
  `schematic.note / steps[].label / marks[].label`、`replay.name / symbol / paramLabel / markers[].label`、
  `nextEpisode.title / screenText / voiceHook`、`disclaimer.persistent / finaleCard / dataSourceLabel`，
  外加模板源码里写死的上屏常量（占位小字、收口句、关注引导、`示意 · 非统计口径`、`下期 ·`、`NEXT`）。
  同一份清单一并用于 C12（必现表达计数）与 C17（时间副词）。
- **必现合规表达各 ≥1 次**：`历史案例`、`仅作技术分析教学`、`不构成投资建议`、`历史不代表未来`
  （后三条由常驻免责覆盖；`历史案例` 需出现在字幕或要点里）。
- **B 类限定词**只做人工提示，不做自动判负。
- **免责逐字不改**（`disclaimer.persistent` / `finaleCard` / `dataSourceLabel` 与词表逐字一致，C18 校验）。
- 不出现当下行情类时间副词（目前/现在/当下，C17 校验；「今天讲…」是 PRD §3.8 的开场句式，不算行情时间副词）；区间一律写已走完的历史区间。
- **`alignStatus` 只认证据、不认自证标记（C13）**：
  - `placeholder`：仅 `--allow-placeholder` 时放行（warn），否则 FAIL；此时**不得**在任何文案里写「已对齐」。
  - `aligned`：必须同时具备三项硬证据，缺任一项 FAIL 并指出缺什么 ——
    ① `episodes/<slug>/data/subtitles.srt` 存在且可解析；
    ② SRT 句数 == `captions` 句数，且逐句 `fromFrame`/`toFrame` 与 SRT 起止时间换算（×fps）误差 ≤1 帧；
    ③ `episodes/<slug>/assets/voice.wav` 存在，且 `props.audioSrc` 非空、无绝对路径、指向本期 `assets/*.wav`。
  - `data/compliance.json` 的 `alignEvidence` 记录 SRT/voice 核对事实与 `problems`；`note` 只在证据通过时才写 aligned 实测结论。

## 4. 数据与切点纪律（机器校验，见 `check_episode.py` C01–C20）

| 约束 | 说明 |
|---|---|
| 根数 40–80（推荐 60） | 60 根 ≈ 3 个月交易日；回放段 12.8px/根步距，竖屏可辨 |
| `adjust` 固定 `qfq` | 画面必须标注「前复权」 |
| `endDate <= fetchedAt − 30 个工作日` | 只用已走完的历史 |
| 场景切点 | 全部取 `captions[].toFrame`：首段 `fromFrame=0`、末段 `toFrame=1800`、相邻相接 |
| steps 切点 | `steps[0].fromFrame=scene.fromFrame`、`steps[-1].toFrame=scene.toFrame`、相邻相接 |
| 片尾静帧 | 起点 = 全部 `captions` 的最大 `toFrame`，窗口 30–120 帧（EP01 = 60 帧 = 2s） |
| 每句字幕 ≤16 字 | `RHYTHM.subtitle_max_chars` |
| 数据无色值 | 示意图元数据里不出现色值/颜色字段（颜色由 `ShapeRenderer` 按 `kind` 决定） |
| props 无绝对路径 | `audioSrc`/`replay.dataFile` 都是相对 `public/` 或期目录的路径 |

## 5. EP01 案例（`episodes/long-upper-shadow/`）

- 实例：**五粮液（000858）**，日线前复权，区间见 `data/bars.json` 的 `startDate`/`endDate`。
- 为什么选它：知名、流动性好的沪深主板蓝筹，观众可在任意看盘软件自查；
  区间内有一段处于**阶段高位**、且出现**明显长上影线**的真实日线（见 `props.json` 的 `replay.markers`）。
- 口播稿目前是**草稿**（`data/script.draft.md`，按 PRD §3.8 骨架写），配音未录 →
  `alignStatus: "placeholder"`，切点为字数估算（`make_captions.py --draft`）。接 SRT 后必须重出。
