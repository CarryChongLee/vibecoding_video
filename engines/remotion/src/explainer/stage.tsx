// ExplainerStage · 共享版式单入口：模板给 spec / theme / localFrame / holdFrames / stage，插件画出主视觉。
// 只渲染 contentBox 内的主视觉与 backdrop；顶条/栏目标/印章/字幕/声明/资料卡仍由模板负责。
import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {ExplainerSpec} from './spec';
import {buildStageContext, type StageContext, type StageFrame} from './box';
import {alpha} from './palette';
import {isExplainerSpec} from './validate';
import {BigNumberCompareLayout} from './layouts/BigNumberCompareLayout';
import {BigNumberLayout} from './layouts/BigNumberLayout';
import {TimelineLayout} from './layouts/TimelineLayout';
import {DocHighlightLayout} from './layouts/DocHighlightLayout';
import {MapHighlightLayout} from './layouts/MapHighlightLayout';
import {NodeDiagramLayout} from './layouts/NodeDiagramLayout';
import {PhotoCardLayout} from './layouts/PhotoCardLayout';
import {ScaleLadderLayout} from './layouts/ScaleLadderLayout';

export type ExplainerStageProps = {
  spec: ExplainerSpec;
  theme: string;
  localFrame: number;
  holdFrames: number;
  fps?: number;
  stage: StageFrame;
  backdrop?: 'ground-glow' | 'none';
};

const renderLayout = (spec: ExplainerSpec, ctx: StageContext): React.ReactNode => {
  switch (spec.kind) {
    case 'bigNumberCompare':
      return <BigNumberCompareLayout spec={spec} ctx={ctx} />;
    case 'bigNumber':
      return <BigNumberLayout spec={spec} ctx={ctx} />;
    case 'timeline':
      return <TimelineLayout spec={spec} ctx={ctx} />;
    case 'docHighlight':
      return <DocHighlightLayout spec={spec} ctx={ctx} />;
    case 'mapHighlight':
      return <MapHighlightLayout spec={spec} ctx={ctx} />;
    case 'nodeDiagram':
      return <NodeDiagramLayout spec={spec} ctx={ctx} />;
    case 'photoCard':
      return <PhotoCardLayout spec={spec} ctx={ctx} />;
    case 'scaleLadder':
      return <ScaleLadderLayout spec={spec} ctx={ctx} />;
    default: {
      const unreachable: never = spec;
      void unreachable;
      return null;
    }
  }
};

export const ExplainerStage: React.FC<ExplainerStageProps> = (props) => {
  const {spec, theme, localFrame, holdFrames, fps, stage, backdrop = 'ground-glow'} = props;
  if (!isExplainerSpec(spec)) {
    return null;
  }
  const ctx = buildStageContext({theme, stage, localFrame, holdFrames, fps});
  const p = ctx.palette;
  const content = renderLayout(spec, ctx);
  if (!content) {
    return null;
  }
  return (
    <AbsoluteFill
      style={{
        backgroundColor: p.ground,
        backgroundImage:
          backdrop === 'ground-glow'
            ? `radial-gradient(circle at 82% 16%, ${alpha(p.accent, '12')} 0%, rgba(0,0,0,0) 46%)`
            : undefined,
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: ctx.contentBox.x,
          top: ctx.contentBox.y,
          width: ctx.contentBox.w,
          height: ctx.contentBox.h,
        }}
      >
        {content}
      </div>
    </AbsoluteFill>
  );
};
