import React from 'react';
import {Composition, type CalculateMetadataFunction} from 'remotion';
import {CANVAS} from '../../../shared/vi/tokens';
import {Episode} from './Composition';
import {Opening, OPENING_FRAMES} from './templates/map/Opening';
import {CityMapIntro, CITYMAP_INTRO_FRAMES} from './templates/map/CityMapIntro';
import {FullFilm} from './templates/map/FullFilm';
import {MotionSample, MOTION_SAMPLE_FRAMES} from './templates/map/MotionSample';
import {ExplainerSample} from './templates/explainer/ExplainerSample';
import {EXPLAINER_FPS, EXPLAINER_FRAMES} from './templates/explainer/sceneData';
import {RecapCover} from './templates/recap/RecapCover';
import {DreameMapDemo, defaultDreameMapDemoProps} from './templates/commentary/DreameMapDemo';
import {defaultProps, defaultRecapCoverProps, type EpisodeProps, type RecapCoverProps} from './types';

const calculateMetadata: CalculateMetadataFunction<EpisodeProps> = ({props}) => ({
  durationInFrames: props.durationInFrames,
  fps: props.fps,
  width: props.width,
  height: props.height,
});

// 完整成片：正文全程 + 21s 处叠加地图转场，总时长 = 正文（转场不额外增加）
const fullCalculateMetadata: CalculateMetadataFunction<EpisodeProps> = ({props}) => ({
  durationInFrames: props.durationInFrames,
  fps: props.fps,
  width: props.width,
  height: props.height,
});

// 封面：2x still 导出（2160×3840），时长 1 帧即够；标题/日期/来源全部由 props 注入。
const coverCalculateMetadata: CalculateMetadataFunction<RecapCoverProps> = () => ({
  durationInFrames: 1,
  fps: CANVAS.fps,
  width: CANVAS.w,
  height: CANVAS.h,
});

// 独立效果原型：DataV 风格全球地图 + 追觅重点市场高亮（不影响既有 explainer 契约与成片）
const dreameMapCalculateMetadata: CalculateMetadataFunction<typeof defaultDreameMapDemoProps> = ({props}) => ({
  durationInFrames: props.durationInFrames,
  fps: props.fps,
  width: props.width,
  height: props.height,
});

export const RemotionRoot: React.FC = () => {
  return (
    <>
      {/* FullFilm 置顶：Studio 打开默认进入完整成片（正文+地图叠加），避免误选 Episode 看不到地图 */}
      <Composition
        id="FullFilm"
        component={FullFilm}
        durationInFrames={defaultProps.durationInFrames}
        fps={defaultProps.fps}
        width={defaultProps.width}
        height={defaultProps.height}
        defaultProps={defaultProps}
        calculateMetadata={fullCalculateMetadata}
      />
      <Composition
        id="Episode"
        component={Episode}
        durationInFrames={defaultProps.durationInFrames}
        fps={defaultProps.fps}
        width={defaultProps.width}
        height={defaultProps.height}
        defaultProps={defaultProps}
        calculateMetadata={calculateMetadata}
      />
      <Composition
        id="RecapCover"
        component={RecapCover}
        durationInFrames={1}
        fps={CANVAS.fps}
        width={CANVAS.w}
        height={CANVAS.h}
        defaultProps={defaultRecapCoverProps}
        calculateMetadata={coverCalculateMetadata}
      />
      <Composition
        id="Opening"
        component={Opening}
        durationInFrames={OPENING_FRAMES}
        fps={30}
        width={CANVAS.w}
        height={CANVAS.h}
        defaultProps={{theme: 'paper'}}
      />
      <Composition
        id="CityMapIntro"
        component={CityMapIntro}
        durationInFrames={CITYMAP_INTRO_FRAMES}
        fps={30}
        width={CANVAS.w}
        height={CANVAS.h}
        defaultProps={{theme: 'paper'}}
      />
      {/* 打样三张专用：s009/s012/s137 按句窗拼接（184 帧 ≈ 6.1s），Studio 可逐帧看与出片。
          与主片互斥：只用于确认动效语言，不进入 FullFilm 时间线。magnify 默认 false，可在 Studio 切对比。 */}
      <Composition
        id="MotionSample"
        component={MotionSample}
        durationInFrames={MOTION_SAMPLE_FRAMES}
        fps={CANVAS.fps}
        width={CANVAS.w}
        height={CANVAS.h}
        defaultProps={{...defaultProps, theme: 'paper', magnify: false}}
      />
      {/* 12 秒信息图解说样片：3 个版式各 4 秒（1920×1080 / 30fps / 360 帧），中性示意文案 + 示意素材，
          仅验证视觉语系，不进入 FullFilm 时间线。 */}
      <Composition
        id="ExplainerSample"
        component={ExplainerSample}
        durationInFrames={EXPLAINER_FRAMES}
        fps={EXPLAINER_FPS}
        width={1920}
        height={1080}
      />
      {/* 独立效果原型：DataV 风格全球地图 + 追觅进入国家高亮与图标点位 */}
      <Composition
        id="DreameMapDemo"
        component={DreameMapDemo}
        durationInFrames={defaultDreameMapDemoProps.durationInFrames}
        fps={defaultDreameMapDemoProps.fps}
        width={defaultDreameMapDemoProps.width}
        height={defaultDreameMapDemoProps.height}
        defaultProps={defaultDreameMapDemoProps}
        calculateMetadata={dreameMapCalculateMetadata}
      />
    </>
  );
};
