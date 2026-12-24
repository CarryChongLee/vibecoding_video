// 12 秒信息图解说样片：3 个版式 × 4 秒（360 帧 @30fps，1920×1080）。
// 流程：按全局帧号选场景 → localFrame 喂给版式 + 装帧层（角标/脚注/字幕胶囊）。
// 全部动效由 localFrame + reveal/progress 推导，无 CSS 动画、无随机数、无定时器。
import React from 'react';
import {AbsoluteFill, useCurrentFrame} from 'remotion';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {ExplainerScene} from './sceneData';
import {findExplainerScene} from './sceneData';
import {BigNumberCompare} from './BigNumberCompare';
import {TimelinePhotoCard} from './TimelinePhotoCard';
import {DocHighlight} from './DocHighlight';
import {CaptionPill, Footnote, SampleTag} from './primitives';

/** 字幕胶囊退场帧数：每场末尾先退字幕，再硬切下一屏。 */
const CAPTION_OUT_FRAMES = 8;

const LayoutSwitch: React.FC<{scene: ExplainerScene; frame: number}> = ({scene, frame}) => {
  switch (scene.layout) {
    case 'bigNumberCompare':
      return <BigNumberCompare data={scene.data} theme={scene.theme} frame={frame} />;
    case 'timelinePhotoCard':
      return <TimelinePhotoCard data={scene.data} theme={scene.theme} frame={frame} />;
    case 'docHighlight':
      return <DocHighlight data={scene.data} theme={scene.theme} frame={frame} />;
    default:
      return null;
  }
};

export const ExplainerSample: React.FC = () => {
  const frame = useCurrentFrame();
  const scene = findExplainerScene(frame);
  const localFrame = frame - scene.fromFrame;
  const sceneFrames = scene.toFrame - scene.fromFrame;
  const t = getTheme(scene.theme);
  return (
    <AbsoluteFill style={{backgroundColor: t.colors.ground, fontFamily: t.fonts.subtitle.stack}}>
      <LayoutSwitch scene={scene} frame={localFrame} />
      <SampleTag text={scene.sampleTag} theme={scene.theme} frame={localFrame} />
      <Footnote text={scene.footnote} theme={scene.theme} frame={localFrame} />
      <CaptionPill
        text={scene.caption}
        theme={scene.theme}
        frame={localFrame}
        inAt={scene.captionIn}
        outAt={sceneFrames - CAPTION_OUT_FRAMES}
      />
    </AbsoluteFill>
  );
};
