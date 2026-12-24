# 每日复盘 Remotion 布局 BugFix · QA 独立复验报告

- 复验对象：`projects/daily-recap/episodes/20261222_recap`（1080×1920，30fps，2042 帧 / 68.08s）
- 需求源头（用户原话）：「我是觉得整体页面布局就不对 我觉得截图应该放屏幕正中间 靠下的位置放字幕 声明放在最左下角」
- 复验方式：静态检查独立复跑 + 源码逐行核对 + 抽帧及成片解码帧目检 + 硬约束全局扫描（不采信工程师自测结论）
- 复验日期：2026-12-22
- **路由判定：NoOne（全部通过）**

---

## 1. 静态检查独立复跑

| 检查项 | 命令 / 方法 | 结果 |
|---|---|---|
| TypeScript 类型检查 | `node engines/remotion/node_modules/typescript/bin/tsc --noEmit`（`engines/remotion` 目录内；环境 PATH 无 node，定位到 `C:\Users\HUAWEI\AppData\Local\Quark\User Data\quark-agent\resources\bins\node.exe`，v22.14.0） | **0 错，exit 0** |
| 期目录与数据检查 | `python pipeline/daily.py check 20261222` | **PASS，失败 0** |
| 成片 QC 验收 | `python pipeline/qc_episode.py projects/daily-recap/episodes/20261222_recap` | **PASS 19 / FAIL 0 / WARN 0** |
| 全片解码 | `ffmpeg -v error -i out/video.mp4 -f null -` | **exit 0，无解码错误** |
| 流信息 | `ffmpeg -hide_banner -i out/video.mp4` | H.264 High / yuvj420p / 1080×1920 / SAR 1:1 DAR 9:16 / 30fps；AAC 48kHz stereo；Duration 00:01:08.08 |
| 5 项交付物 | `out/video.mp4`(4402749B)、`cover.png`(244689B)、`title.txt`(26B)、`body.txt`(321B)、`tag.txt`(81B) | **5/5 齐全** |

说明：`ffmpeg` 来自 Python `imageio_ffmpeg` 自带二进制（系统 PATH 无 ffmpeg/ffprobe），解码与流信息检查等价完成。

---

## 2. 读代码核对（改动真实性）

### 2.1 `engines/remotion/src/templates/recap/RecapScene.tsx`
- 第 12–13 行：`SHOT_TOP = 600`、`SHOT_H = 720`，确已新增。
- 第 43–60 行：主视觉为绝对定位容器 `top: 600, left: SAFE.left(60), width: CANVAS.w - SAFE.left - SAFE.right(870), height: 720, backgroundColor: c.ground`；内层 `<img>` 为 `width:'100%', height:'100%', objectFit:'contain'`。
- 确认**无** `transform: scale(...)`、**无** `overflow: hidden`、**无**全屏半透明遮罩（全文件无 rgba/半透明覆盖层）。
- 原话卡第 109 行：`top: SHOT_TOP + SHOT_H + 80 = 1400`，已由 660 下移至 1400。
- `sourceNote` 第 131 行：`bottom: SAFE.bottom + 140 = 540`（底边 y=1380，顶边约 1351），落在截图区下方。

### 2.2 `engines/remotion/src/templates/recap/RecapTemplate.tsx`
- 第 68 行：`<CaptionTrack captions={captions} theme={props.theme} bottom={200} />`，确已传 `bottom={200}`。
- 模板内无其他布局遮挡层；顶部仅 10px 琥珀条（第 43–53 行）；`alignStatus !== 'aligned'` 占位提示仅在未对齐时渲染，本期 `aligned` 不出现。

### 2.3 `engines/remotion/src/components/CaptionTrack.tsx`（对照基准，未改动）
- 第 14 行默认值仍为 `bottom = SAFE.bottom`（=400），文件修改时间 2026/12/21 23:30:14，**本次未被改动**；map/ta 模板不受影响。
- 第 23–26 行：字幕优先按 `c.fromFrame / c.toFrame`（SRT/align 句帧号）匹配；第 33–35、55 行按字数收敛字号 + `whiteSpace:'nowrap'` 保证单行一句。

### 2.4 `engines/remotion/src/templates/recap/RecapFraming.tsx`
- 免责声明第 65–76 行：`left: SAFE.left(60)`、`bottom: 44`、`fontSize: 24`，无 `width` 设置 → 窄宽度贴最左下角，非横跨全宽。
- 片尾资料卡第 84 行：`top: CANVAS.h - 190 = 1730`（由 1660 下移至 1730）。
- 项目条 `top: SAFE.top(160)`、期号 `top: 222`、`aiMark` 保持原逻辑。

### 2.5 垂直链路算术核对（1080×1920）
| 元素 | 计算位置 |
|---|---|
| 项目条 / 期号 | y=160 / 222 |
| 论点大字 | `SAFE.top+130` = 290（单行约至 380） |
| 数字角标 | `SAFE.top+320` = 480（约至 590） |
| 截图容器 | y=600..1320，x=60..930；横版截图 contain 后约 870×498，垂直居中落在 **y=711..1209，中心 y=960 = 画布正中** |
| sourceNote | 底边 y=1380，约 y=1351..1380 |
| 原话卡 | top=1400（约至 1510） |
| 字幕 | bottom=200 → 底边 y=1720，单行约 y=1628..1720 |
| 片尾资料卡 | top=1730（单行约至 1784） |
| 左下声明 | bottom=44 → 底边 y=1876，约 y=1847..1876 |

全链路自上而下严格递增，间隙均为正，全在画布内。

---

## 3. 抽帧目检结论（独立目检）

同时目检工程师抽帧 `out/layout_qc/still-{30,150,299,800,2000}.png`，并**自行从最终 `video.mp4` 重新解码抽帧**（第 30、150、299、800、2000 帧及末帧）交叉验证。由于 H.264 有损编译/PNG 编码差异，SHA256 不一致属预期；逐帧目检确认画面布局完全一致，成片与当前代码一致（第 800、2000 帧与末帧已逐一比对）。

| 帧 | 场景 / 字幕 | 目检描述与结论 |
|---|---|---|
| `still-30.png`（与 `still-150.png` 字节一致） | recap.data /「指数装睡，个股装死」 | 顶部琥珀条 + 项目条「个人炒股日记·收盘复盘」/ 期号 20261222；论点「指数装睡个股装死」；数字「上证指数 ▲0.10%」（仅数字与箭头红色）；**截图完整居中**：橙色「行情中心」页头、导航 A股/全球/港股/美股/英股/期货/分类、沪深京等标签、三大指数 3619.74 / 10722.55 / 2338.39、涨1607家 / 跌3459家及红绿条全部可见，左右无裁切、上下无裁切，视觉中心位于屏幕正中；来源角标「腾讯 qt.gtimg.cn · 15:00 / 雪球 · 东财股吧」在截图下方；**字幕「指数装睡，个股装死」单行带框位于靠下位置（底边距底 200）**；**声明「不构成投资建议」贴最左下角、窄宽度**；无重叠/出界。 |
| `still-150.png` | 同场景（字节与 still-30 相同） | 结论同上，无异常。 |
| `still-299.png` | recap.data /「昨天那三个数，我就记，我认」 | 主视觉、来源角标、字幕与左下声明位置完全同上；长字幕「昨天那三个数，我就记，我认」按字数收敛字号后仍**单行完整显示**在靠下位置；不与声明或截图重叠。 |
| `still-800.png` | recap.quote /「跌停22家，量还没回来」 | 论点「股民怎么说」、数字、居中完整截图、sourceNote 均正常；**原话卡（琥珀左边线）“我今天割肉了，你涨吧” + —— 东方财富股吧**位于 y≈1400 截图下方，与 sourceNote（约 1351）和字幕（约 1628–1720）均无重叠；字幕单行靠下；声明贴最左下角。 |
| `still-2000.png` | 片尾 /「就到这儿，散了」 | 主视觉仍居中完整；字幕「就到这儿，散了」靠下单行；**片尾资料卡「数据来源：腾讯 qt.gtimg.cn / 东方财富资金流 / 雪球 · 东财股吧」单行位于 y≈1730–1784，琥珀细分隔线在字幕底边下方约 10px，未压字幕**；左下声明「不构成投资建议」在最左下角，与资料卡间隔约 60px，无重叠。 |
| 自抽 `f_01/f_04`（第 30 / 800 帧） | 对应上面两场景 | 与 `still-30`、`still-800` 目检一致，证明**最终 video.mp4 就是当前代码渲染结果**。 |
| 自抽 `last.png`（末帧） | 片尾完整淡入 | 与 `still-2000` 一致，片尾资料卡、字幕、左下声明三层无重叠、无出界、无裁切。 |

**三段式需求满足情况**：① 截图在屏幕正中间、完整不裁切（含横版三大指数与涨跌家数）✅；② 字幕靠下、单行一句 ✅；③ 声明在最左下角、窄宽度 ✅。

---

## 4. 无回归确认

- `CaptionTrack.tsx` 默认值 `bottom = SAFE.bottom(400)` 未改；`map` 系列显式传 `bottom={130}`（CityMapIntro / MapTemplate / CityMapBoard / CityMapZoomBoard），`ta` 模板显式传 `bottom={SAFE.bottom}`（TaTemplate 第 135 行），均未被 recap 的 `bottom={200}` 污染。
- `map` 模板主视觉仍为 `objectFit:'cover'`（MapTemplate.tsx:82、LineArtShot.tsx:67、motion/effects.tsx:275、motion/EmphasisStage.tsx:264/332）；`objectFit:'contain'` 仅出现在 `RecapScene.tsx:56` 一处。
- 5 项交付物齐全，`qc_episode.py` PASS 19/0/0（含 R8 不点标的/代码、align 三项强校验、captions 切点取 align 句帧号、禁用动效 API 静态检查、isSkeleton + getTheme 唯一读令牌）。
- `props.json` 保持 `alignStatus=aligned`、9 captions / 3 scenes、`aiMark=false`。

---

## 5. 硬约束审查

| 约束 | 审查结果 |
|---|---|
| 禁用 CSS `transition`/`animation`/`@keyframes`、`Math.random`、`Date.now`、`setTimeout`、`setInterval`、`repeat:-1` | 全局扫描 `engines/remotion/src` 45 个 TS/TSX 文件（剔除注释后）：**0 处真实调用**。命中仅 3 处为 map 模板数据字段名 `entry.transition` 及类型声明 `transition?: TransitionSpec`，非 CSS 动效 API。注释中提及禁用词不计。 |
| `objectFit:contain` 无 scale、无 `overflow:hidden` | `RecapScene.tsx` 主视觉容器与 img 均无 `transform/scale`、`overflow`、全屏遮罩；contain 使截图零裁切。 |
| 字幕跟 SRT 句帧号、独立轨、一条一句 | `CaptionTrack` 按 `fromFrame/toFrame` 匹配，`props.captions` 来自 align.json（qc_episode PASS）；`whiteSpace:'nowrap'` + 字数收敛字号保证单行。 |
| 令牌只读 `getTheme(props.theme)`，不写死色值/字体/安全区 | recap 目录 3 个文件十六进制颜色字面量 **0 处**，全部走 `getTheme(theme)` 的 `c.ground/c.ink/c.accent/c.muted` 与 token 字体栈；`isSkeleton` 拦截保留。 |
| 涨红跌绿仅用于数字方向 | `SEMANTIC.up/down` 仅在 `RecapScene.tsx:37` 计算 `metricColor`，作用于 `scene.metric.value` 与 `arrow`（37–38、98–99 行）；未作用于背景/边框/品牌。 |
| 不点具体标的/代码 | qc_episode「R8 不点标的/代码」PASS；画面与文案仅含指数/涨跌家数/股吧来源，无个股代码。 |
| 装帧层由代码叠加 | 项目条、期号、免责、片尾资料卡均在 `RecapFraming.tsx` 代码叠加。 |
| 已裁决偏离确认 | CODEBUDDY.md「整图 `objectFit:cover` 铺满」及通用 `SAFE.bottom` 字幕位置，已被用户三段式明确指令覆盖为「居中 contain + 靠下字幕 + 最左下声明」，且通用默认值 `SAFE.bottom=400` 与 `CaptionTrack.tsx` 未改，仅 recap 调用点显式传参。除此之外其余硬约束全部保留，**不作为 bug 报告**。 |

---

## 6. 路由判定与遗留问题

- **路由判定：NoOne**。静态检查、源码核对、逐帧目检、无回归、硬约束审查全部通过；未发现源码 Bug，无需返工。
- **遗留问题（非阻断，仅供记录）**：
  1. `RecapFraming.tsx` 第 79 行注释写「top 从 CANVAS.h-260 上移到 CANVAS.h-190」，数值 1660→1730 实际是**下移**，注释措辞与方向相反（代码本身正确，画面已验证无重叠）；建议后续顺手修正注释文字。
  2. 片尾资料卡 `top=1730` 与字幕底边 `1720` 仅 10px 间距；当前 sourceCard 单行显示正常，若未来某期来源文案过长折行至 3 行以上，可能接近左下声明（约 y=1847）。本期无此问题。
  3. `SAFE` 仍为 `initial`（上160/右150/下400/左60）待真机校准，属 CODEBUDDY.md「不结案」既定项，与本次改动无关。
