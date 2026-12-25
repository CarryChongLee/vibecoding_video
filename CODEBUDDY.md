# 今日头条 · 视频工作台约束层

本文件是**唯一约束入口**。先读它，再动手；违反「硬约束」即返工。

## 一句话本质

这是一个**项目制**的视频工作台：口播稿是唯一源头，画面从稿长出来；VI 只决定「穿什么」，不决定「画什么」；跨项目共用的只有令牌、组件、模板、工具脚本，素材/配音/数据一律期私有。

- **每日复盘**是一个项目，下面**按日期分期**（`episodes/<YYYYMMDD>_recap/`）
- **中国产业电子地图册（一城一产）**是一个项目，下面**按地区分期**（`episodes/<地区>/`，如 `yichang`）

## 目录分层（三层，别串层）

```text
shared/                       ① 公用层：跨项目唯一来源
  vi/themes.json              十套 VI 令牌（Python/TS 都只读它）
  vi/tokens.ts                TS 令牌（由 gen_tokens.py 生成）
  explainer/                  信息图解说版式契约（JSON Schema / 校验器 / 示例，引擎无关）
  （只放规则，不放任何素材/配音/字体文件）

engines/remotion/             ① 公用 Remotion 工程（每日复盘 + 一城一产共用）
  src/templates/{recap,map}/  项目模板（每日复盘 / 一城一产）
  src/explainer/              信息图解说共享版式插件（ExplainerStage + 8 版式注册表）
  src/components/ src/motion/ 跨项目组件与帧号动效原语
  scripts/sync_assets.py      期素材 → public/（渲染用）

projects/<项目>/              ② 项目层：项目内多期共用
  project.json                项目身份：name / theme / template / engine / episode_key
  kit/                        项目级共用（如一城一产的地图底图、视觉语法库、sources 台账）
  episodes/<期>/              ③ 期层：期私有，绝不共用
    assets/                   口播.wav、分镜图、截图
    data/                     subs.json / align.json / anchors.json / 数据快照
    out/                      成片、封面、验收
    props.json                喂给 engines/remotion 的入参

pipeline/                     第一阶段原地不动，只改路径和参数（路径都在 config/paths.py）
projects/daily-recap/episodes/  每日复盘全部期（历史 + 新），历史期只读
apps/douyin_dashboard/        独立工具（抖音数据看板）
docs/ references/ archive/   规范 / 参考 / 归档
```

## 当前项目

| 项目 | 目录 | 分期方式 | 主题 | 模板 | 备注 |
|---|---|---|---|---|---|
| 每日复盘 | `projects/daily-recap/` | 按日期：`episodes/<YYYYMMDD>_recap/` | `amber` | `recap` | 历史期已迁入项目内；新期走 Remotion（recap 模板），HyperFrames 旧线退役只读 |
| 中国产业电子地图册 | `projects/china-industry-map/` | 按地区：`episodes/<地区>/` | `paper` | `map` | 一城一产；当前启用 Remotion，目前只有 `yichang` |

## 三条不可协商

1. **切点取 SRT/align 的句帧号**，不按秒硬分、不用估算时间窗、不按字数配额。
2. **VI 令牌库全项目共用，项目按需调取**：唯一来源是 `shared/vi/themes.json`（十套视觉约束）；每个项目在 `project.json` 里用 `theme` 指定自己要哪套（复盘=`amber`、一城一产=`paper`），模板只读 `getTheme(props.theme)`，不写死色值/字体/安全区。骨架主题 `aurora` 不可渲染。改令牌只改 `themes.json` 再跑 `gen_tokens.py`，所有项目同时生效。
3. **素材、配音、数据跟着项目走**：`projects/<项目>/episodes/<期>/assets/` 只属于该期；项目级共用（如地图底图、字体）放 `projects/<项目>/kit/`。`shared/` 只放 VI 规则、契约与工具，不放任何素材/配音/字体文件。

## 硬约束（违反即返工）

### 协作方式（硬禁，2026-12-24 主编裁决）
- **全面禁用智能体团队**：本项目禁止 `TeamCreate` / `TeamDelete` / 团队消息协作 / `Agent` 派子 agent，禁止自建任何多智能体团队或专员角色；无论任务大小，一律由当前主助手本人直接完成实现、校验与渲染。违反即返工。

### 分层与代码
- 两个项目统一走 `engines/remotion/`（每日复盘 `recap` 模板、一城一产 `map` 模板）；`engines/hyperframes/` 旧线已退役（历史只读保留，不再新用）；`projects/` 下不放 Remotion 源码。
- Remotion 项目：动效全由 `useCurrentFrame()` + `interpolate/spring` 驱动；禁用 CSS `transition`/`animation`/`@keyframes`、`Math.random`、`Date.now`、`setTimeout`、`setInterval`、`repeat:-1`。
- Remotion 项目：字幕轨独立、落安全区底部（`SAFE.bottom`），不压主视觉；一条一句，跟 SRT 走。
- Remotion 项目：装帧层（项目条、AI 标识、片尾资料卡）由代码叠加，不交给生成图。
- Remotion 项目：整图 `objectFit:cover` 铺满，不造 `overflow:hidden` 展示区、不加 `scale`（零裁切）。

### 内容判据
- 口播稿是唯一源头；画面由稿里的具象名词决定，不从项目名派生隐喻（例：纸笺 ≠ 翻页/装订线/空印）。
- 数字/事实带来源；示意画面标注「叙事示意，非统计口径」。
- 每日复盘不点具体标的/代码，涨红跌绿只用于涨跌数字与方向。
- 每日复盘写稿工程 v2（`projects/daily-recap/kit/script_rules.json`）：技术面**只等于已收盘结构的几何描述**，均线/量能/广度/分化/布林/指标数值可写，但禁用信号术语（支撑位、突破、金叉、底背离、多头排列等）与任何方向预测、目标位、投资建议、操作指向；稿内须有克制声明。合规硬闸 C1–C6 **不可豁免**（`--waive C1` 会被拒绝），仅 R3 这类数据源客观不可得可走人工豁免闸。技术句须登记 `techRefs` 溯源到 `tech_<date>.json`；无高赞原话时 `quote_source` 留空，禁止伪造。人味 = 一个具体的人用他自己的声线在具体场景里说话（v4 收敛为东北式俏皮话：慢半拍、先拿自己开涮、轻损盘面、不卖萌；俏皮只改措辞节奏，不改中性几何描述）；一期留一处自问自答的歇后语收口当标志（学结构不抄他人原句，不做成硬规则），H1–H5 只是可读性下限与防播报腔闸门，**不是人味评分**，最终判据是主编通读一遍；禁止用短句数/连接词计数或句子相似度逼稿子复读台账。详见 `references/daily-recap-script-v2.md` 与 `shared/schema/daily_recap_script.prompt.md`。
- 一城一产：「人工智能生成合成」只在起始画面右下角一次（≥54px、≥2s），来源只在片尾资料卡一次给全。

## 新一期工作流（按序，不跳步）

> 当前状态：每日复盘新期与一城一产均按下面 Remotion 流程执行（`recap` / `map` 模板）；HyperFrames 旧线退役，仅保留历史期只读回放。

1. **定稿**：人写口播稿，AI 只校验；稿是唯一源头。
2. **对齐**：配音出 SRT/align；产出句级时间，校验句数一致、零重叠、音频与 SRT 时长差 <0.2s。**接上 SRT 前禁止写「已对齐」**。
3. **建期**：复制 `projects/_template/` 到 `projects/<项目>/episodes/<期>/`（复盘按日期、地图册按地区）；填 `project.json` 指定的 theme/template；素材进 assets/、数据进 data/、入参进 props.json。
4. **打板**：先出 10 秒样片（约 300 帧），给用户确认风格后再铺整片。
5. **整片**：`sync_assets.py` 同步素材，按 `props.scenes` 铺进时间线，渲染。
6. **验收**：抽帧拼版逐张目检；成片 ffprobe 解码 OK；自检记录可复现。

## 改动前先读

- `shared/vi/README.md`（令牌唯一来源与改法）
- `engines/remotion/README.md`（工程结构与渲染命令）
- `projects/<项目>/project.json`（该项目身份与分期方式）
- `pipeline/config/paths.py`（路径映射，不要在脚本里写死路径）

## 不结案（别写成「已完成」）

- `SAFE` 安全区状态为 `initial`（上160/右150/下400/左60），需真机校准。
- `aurora` 主题缺次要色 + 双强调未裁决，保持 skeleton。
- 一城一产：地图非标准底图、无审图号；史料与 AI 示意素材授权台账待补；AIGC 元数据隐式标识待加。
- 每日复盘：HyperFrames 旧线已退役（历史期只读归档）；新期统一切到 Remotion `recap` 模板。一城一产：Remotion `map` 模板。
- 信息图解说共享插件：v1 仅竖屏 1080×1920；`mapHighlight` / `nodeDiagram` 已在宜昌期试用，横屏与画廊暂不做。
