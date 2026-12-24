// 信息图解说共享版式插件（explainer-cards）公共出口。
// 模板只从这里 import：ExplainerStage / isExplainerSpec / 契约类型 / 几何工具。
export {ExplainerStage} from './stage';
export type {ExplainerStageProps} from './stage';
export {isExplainerSpec, explainerSpecIssue} from './validate';
export {LAYOUTS, EXPLAINER_KINDS} from './registry';
export type {LayoutFor} from './registry';
export {
  buildStageContext,
  deriveContentBox,
  orientationOf,
  paced,
  refUnit,
  REF_PORTRAIT,
} from './box';
export type {Insets, Orientation, Rect, StageContext, StageFrame} from './box';
export {paletteOf, alpha, mix, luminance, isDarkTheme, monoStack} from './palette';
export type {Palette} from './palette';
export {reveal, progress, clamp01, easeOutCubic, riseStyle} from './curve';
export * from './spec';
