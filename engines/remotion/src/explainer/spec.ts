// 信息图解说共享版式契约（explainer-cards）。
// 只描述「说什么」（数据与语义），不含色值、字体、像素尺寸或帧号；
// 视觉、版式与动效由 shared/explainer 校验 + src/explainer 渲染库按 theme/localFrame 推导。
export const EXPLAINER_SPEC_VERSION = 1 as const;

export type ExplainerKind =
  | 'bigNumberCompare'
  | 'bigNumber'
  | 'timeline'
  | 'docHighlight'
  | 'mapHighlight'
  | 'nodeDiagram'
  | 'photoCard'
  | 'scaleLadder';

/** 语义主次，不是颜色；实际色值一律由 palette.ts 从 theme 令牌派生。 */
export type Tone = 'accent' | 'ink' | 'muted';

/** 所有 kind 共享的可选尾部；旧数据字段名保持不变。 */
type SpecBase = {
  version?: 1;
  tone?: Tone;
  chips?: string[];
  note?: string;
};

export type ExplainerDatum = {
  value: string;
  unit?: string;
  label?: string;
};

export type ExplainerStep = {
  year: string;
  label?: string;
  focus?: boolean;
};

export type BigNumberCompareSpec = SpecBase & {
  kind: 'bigNumberCompare';
  title?: string;
  left: ExplainerDatum;
  right: ExplainerDatum;
};

export type BigNumberSpec = SpecBase & {
  kind: 'bigNumber';
  kicker?: string;
  prefix?: string;
  value: string;
  unit?: string;
  label?: string;
  ratio?: number;
};

export type TimelineSpec = SpecBase & {
  kind: 'timeline';
  title?: string;
  steps: ExplainerStep[];
};

export type DocHighlightSpec = SpecBase & {
  kind: 'docHighlight';
  kicker?: string;
  title: string;
  quote: string;
  highlights: string[];
};

/** 地图形状由项目 kit / 期数据提供并内联到 scene.explainer；插件不内置任何地图素材。 */
export type MapShape = {
  id: string;
  d: string;
  name?: string;
};

export type MapRegionMark = {
  id: string;
  label?: string;
  tone?: Tone;
};

export type MapHighlightSpec = SpecBase & {
  kind: 'mapHighlight';
  kicker?: string;
  title?: string;
  viewBox: [number, number, number, number];
  shapes: MapShape[];
  regions: MapRegionMark[];
  base?: 'outline' | 'fill';
  /** 预留：指向期数据文件（v1 不启用；未提供 shapes 时校验失败并回退）。 */
  src?: string;
};

export type DiagramNode = {
  id: string;
  label: string;
  sub?: string;
  group?: string;
  col?: number;
  row?: number;
  tone?: Tone;
};

export type DiagramEdge = {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
};

export type NodeDiagramSpec = SpecBase & {
  kind: 'nodeDiagram';
  kicker?: string;
  title?: string;
  nodes: DiagramNode[];
  edges: DiagramEdge[];
  layout?: 'flow' | 'grid' | 'columns';
  direction?: 'row' | 'column';
};

export type PhotoHighlight = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type PhotoCardSpec = SpecBase & {
  kind: 'photoCard';
  src: string;
  kicker?: string;
  title?: string;
  caption?: string;
  credit: string;
  stat?: ExplainerDatum;
  quote?: string;
  /** 图片上的百分比坐标高亮框（纯代码标注，不改动原图），0..100。 */
  highlight?: PhotoHighlight[];
};

/** 量级阶梯的一级：同一口径用 weight(0..1) 表达真实条长比例；break=true 表示跳出当前刻度尺。 */
export type ScaleRung = {
  value: string;
  weight: number;
  label?: string;
  gap?: string;
  break?: boolean;
  tone?: Tone;
};

export type ScaleLadderSpec = SpecBase & {
  kind: 'scaleLadder';
  kicker?: string;
  title?: string;
  axisLabel?: string;
  breakLabel?: string;
  quote?: string;
  rungs: ScaleRung[];
};

export type ExplainerSpec =
  | BigNumberCompareSpec
  | BigNumberSpec
  | TimelineSpec
  | DocHighlightSpec
  | MapHighlightSpec
  | NodeDiagramSpec
  | PhotoCardSpec
  | ScaleLadderSpec;

/** 取某 kind 的精确类型（registry / layout 组件通用）。 */
export type SpecOf<K extends ExplainerKind> = Extract<ExplainerSpec, {kind: K}>;

/** @deprecated 旧名 = 既有 4 kind 的联合；保留别名兼容旧 import。 */
export type ExplainerCardSpec = Extract<
  ExplainerSpec,
  {kind: 'bigNumberCompare' | 'bigNumber' | 'timeline' | 'docHighlight'}
>;
