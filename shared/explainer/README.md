# explainer-cards · 信息图解说共享插件

跨项目共用的「数据 → 版式」组件库。契约与校验器在本目录（引擎无关），Remotion 渲染器在
`engines/remotion/src/explainer/`。

## 边界

- **做**：在模板给的主视觉 `contentBox` 内渲染 8 种版式（`bigNumberCompare` / `bigNumber` /
  `timeline` / `docHighlight` / `mapHighlight` / `nodeDiagram` / `photoCard` / `scaleLadder`），加 `chips` / `note`。
- **不做**：不画装帧（顶部条 / 栏目标 / 印章 / 字幕轨 / 示意声明 / 片尾资料卡），不读音频/口播，
  不内置任何图片、地图或字体文件，不按秒分镜。
- 模板负责 `props.theme`（只传 theme 字符串）与 `stage`（画布宽高 / 安全区 / 装帧占位）；
  插件只用 `getTheme(theme)` 的 colors/fonts 并派生，不写死色值。

## 数据契约

一个 `Scene` 可以带可选字段 `explainer?: ExplainerSpec`（类型在 `engines/remotion/src/explainer/spec.ts`），
字段名与旧数据完全兼容（既有 4 kind 零改名；`version` 缺省 = 1）：

| kind | 必填 | 可选 |
|---|---|---|
| `bigNumberCompare` | `left`, `right`（`{value, unit?, label?}`） | `title`, `chips`, `note` |
| `bigNumber` | `value` | `kicker`, `prefix`, `unit`, `label`, `ratio`(0..1), `chips`, `note` |
| `timeline` | `steps[{year, label?, focus?}]` | `title`, `chips`, `note` |
| `docHighlight` | `title`, `quote`, `highlights[]`（须按序出现在 quote 中） | `kicker`, `chips`, `note` |
| `mapHighlight` | `viewBox[4]`, `shapes[{id, d, name?}]`, `regions[{id, label?, tone?}]` | `kicker`, `title`, `base:'outline'|'fill'`, `chips`, `note` |
| `nodeDiagram` | `nodes[{id, label, sub?, group?, col?, row?, tone?}]`, `edges[{from, to, label?, dashed?}]` | `kicker`, `title`, `layout:'flow'|'grid'|'columns'`, `direction:'row'|'column'`, `chips`, `note` |
| `photoCard` | `src`（public 相对路径，禁 http(s)/data:/`..`/`\`/盘符/前导 `/`）, `credit`（非空署名） | `kicker`, `title`, `caption`（≤36 字 warning）, `stat`（与 `quote` 互斥）, `quote`, `chips`, `note`（`credit` >48 字 warning） |
| `scaleLadder` | `rungs[2..5]`（`value`, `weight` 0..1；至多 1 级 `break:true` 且非首级） | `kicker`, `title`, `axisLabel`（同尺口径）, `breakLabel`（跃迁口径）, `quote`, `rungs[].{label,gap,tone,break}`, `chips`, `note` |

- `mapHighlight` 的地图形状由项目 `kit` / 期数据生成期内联到 `scene.explainer.shapes`，
  插件不内置底图、不调用 `staticFile`；非标准地图须在 `note` / 全局声明里标注。
- `nodeDiagram` 调用方只写语义（`col/row` 可选）；`flow` 走 DAG 分层，位置由 `layouts/nodeLayout.ts` 归一化。
- `scaleLadder` 的同尺级 `weight` 必须是同一口径下的真实长度比例（如 400 亿/千亿/万亿相对万亿为 0.04/0.10/1.00），
  换币种或换统计口径的跃迁级标 `break:true` 并另画在尺外，禁止把不同口径混成一条比例条做倍数比较。
- `chips` 每屏建议 ≤2 个用强调色（校验器 warning）；`note` 为辅助信息。

## 校验（唯一执行来源）

```bash
node engines/remotion/scripts/validate_explainer_spec.mjs
```

`validate.mjs` 是运行时规则，`explainer.schema.json` 为其文档镜像；脚本同时检查本目录
`examples/`（必须合法）、`invalid/`（必须被拒）、以及 `projects/*/episodes/*/props.json` 里的
所有 `scene.explainer`。

## 新增一个版式（模板无需改动）

1. `engines/remotion/src/explainer/layouts/XxxLayout.tsx`：`({spec, ctx}) => …`，只用 `ctx.contentBox / ctx.palette / ctx.localFrame / ctx.at`。
2. `src/explainer/spec.ts`：新增 `XxxSpec` 并接入 `ExplainerSpec` 联合。
3. `src/explainer/registry.tsx`：`LAYOUTS` 加一项；`stage.tsx` 的 `switch` 加一支（`never` 穷尽）。
4. `shared/explainer/validate.mjs` 加规则 + `explainer.schema.json` 加分支（脚本会校验镜像）。
5. 本目录 `examples/xxx.json` + `invalid/` 反例。
6. 跑 `validate_explainer_spec.mjs` 与 `tsc --noEmit`。

## 模板接入

```tsx
import {ExplainerStage, isExplainerSpec} from '../../explainer';

{active?.explainer && isExplainerSpec(active.explainer) ? (
  <ExplainerStage
    spec={active.explainer}
    theme={props.theme}
    localFrame={segLocalFrame}
    holdFrames={segHoldFrames}
    fps={fps}
    stage={{width: CANVAS.w, height: CANVAS.h, safe: SAFE, framing: {topBand: 100, bottomBand: 140}}}
  />
) : /* 原 Emphasis / LineArt / 整图分支原样 */}
```

- 非法 / 未知 kind：`isExplainerSpec` 为假 → 回退原 `scene.visual` 分支（模板只告警一次）。
- 优先级：`explainer > emphasis > lineart > image`。
- v1 画幅：只验证竖屏 1080×1920（`contentBox` 由 `deriveContentBox` 算出 60/260/870/1120，
  与既有纸笺数据卡一致）；横屏暂不做。
