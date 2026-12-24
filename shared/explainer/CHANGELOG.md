# CHANGELOG · explainer-cards

## v1 (2026-12-23)
- 首次落地共享契约 `ExplainerSpec`（6 kind：`bigNumberCompare` / `bigNumber` / `timeline` /
  `docHighlight` / `mapHighlight` / `nodeDiagram`）。
- 从一城一产纸笺数据卡抽离 4 个既有版式为共享库；字段零改名，旧 `Scene.explainer` 数据无需迁移。
- 新增竖屏 `mapHighlight`（形状内联，无外部地图素材）与 `nodeDiagram`（DAG 自动分层，无绝对坐标）。
- 零新增依赖：`validate.mjs` 纯 ESM；色/字只读 `getTheme(theme)`，所有动效为 `localFrame` 纯函数。
- v1 只验证竖屏 1080×1920；横屏与画廊暂不做。
