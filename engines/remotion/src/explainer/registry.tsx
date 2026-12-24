// 版式注册表：kind → Layout 组件。新增 layout = 加组件 + 加 spec 联合 + 加这里一项（漏一个 kind 编译失败）。
import type {FC} from 'react';
import type {ExplainerKind, SpecOf} from './spec';
import type {StageContext} from './box';
import {BigNumberCompareLayout} from './layouts/BigNumberCompareLayout';
import {BigNumberLayout} from './layouts/BigNumberLayout';
import {TimelineLayout} from './layouts/TimelineLayout';
import {DocHighlightLayout} from './layouts/DocHighlightLayout';
import {MapHighlightLayout} from './layouts/MapHighlightLayout';
import {NodeDiagramLayout} from './layouts/NodeDiagramLayout';
import {PhotoCardLayout} from './layouts/PhotoCardLayout';
import {ScaleLadderLayout} from './layouts/ScaleLadderLayout';

export type LayoutFor<K extends ExplainerKind> = FC<{spec: SpecOf<K>; ctx: StageContext}>;

export const LAYOUTS = {
  bigNumberCompare: BigNumberCompareLayout,
  bigNumber: BigNumberLayout,
  timeline: TimelineLayout,
  docHighlight: DocHighlightLayout,
  mapHighlight: MapHighlightLayout,
  nodeDiagram: NodeDiagramLayout,
  photoCard: PhotoCardLayout,
  scaleLadder: ScaleLadderLayout,
} satisfies {[K in ExplainerKind]: LayoutFor<K>};

export const EXPLAINER_KINDS = [
  'bigNumberCompare',
  'bigNumber',
  'timeline',
  'docHighlight',
  'mapHighlight',
  'nodeDiagram',
  'photoCard',
  'scaleLadder',
] as const satisfies readonly ExplainerKind[];
