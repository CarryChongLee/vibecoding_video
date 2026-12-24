// 打样三张专用 composition：s009 / s012 / s137 按各自句窗重新拼成一条短样片（184 帧 ≈ 6.1s）。
// 只用原句的帧窗长度与字幕文本；强调条目仍以 sceneId 命中 emphasis.json，坐标/时序按原句内帧驱动。
// 直接复用 MapTemplate 的整条渲染链（EmphasisStage + 字幕 + 装帧），与主片 FullFilm 互斥。
import React from 'react';
import type {Caption, EpisodeProps, Scene} from '../../types';
import {MapTemplate} from './MapTemplate';

const FPS = 30;
const EMPHASIS_SRC = 'china-industry-map/yichang/data/emphasis.json';
const ASSETS = 'china-industry-map/yichang/assets';

type SampleWindow = {
  id: 's009' | 's012' | 's137';
  from: number;
  to: number;
  text: string;
  headline: string;
};

const WINDOWS: SampleWindow[] = [
  {id: 's009', from: 0, to: 49, text: '欢迎来到一城一产', headline: '欢迎来到一城一产'},
  {id: 's012', from: 49, to: 85, text: '今天的宜昌', headline: '今天的宜昌'},
  {id: 's137', from: 85, to: 184, text: '完整闭环就此成型', headline: '完整闭环就此成型'},
];

/** 末句 toFrame = 184，即 0-based 左闭右开总帧数。 */
export const MOTION_SAMPLE_FRAMES = WINDOWS[WINDOWS.length - 1].to;

const toMs = (frame: number): number => Math.round((frame / FPS) * 1000);

const SAMPLE_CAPTIONS: Caption[] = WINDOWS.map((w) => ({
  text: w.text,
  startMs: toMs(w.from),
  endMs: toMs(w.to),
  fromFrame: w.from,
  toFrame: w.to,
}));

const SAMPLE_SCENES: Scene[] = WINDOWS.map((w) => ({
  id: w.id,
  type: 'image',
  startMs: toMs(w.from),
  endMs: toMs(w.to),
  fromFrame: w.from,
  toFrame: w.to,
  headline: w.headline,
  visual: `${ASSETS}/sentences/${w.id}.png`,
  lineworkSrc: `${ASSETS}/linework/sentences/${w.id}.json`,
  emphasisSrc: EMPHASIS_SRC,
  motionTier: 'heavy',
}));

const SAMPLE_PROPS: EpisodeProps = {
  template: 'map',
  theme: 'paper',
  brand: '一城一产',
  date: 'yichang',
  audioSrc: '',
  captions: SAMPLE_CAPTIONS,
  scenes: SAMPLE_SCENES,
  emphasisSrc: EMPHASIS_SRC,
  magnify: false,
  durationInFrames: MOTION_SAMPLE_FRAMES,
  fps: FPS,
  width: 1080,
  height: 1920,
};

/** magnify 可在 Studio 的 props 面板切换，用于开/关局部放大对比（默认 false）。 */
export const MotionSample: React.FC<EpisodeProps> = (props) => {
  return (
    <MapTemplate
      {...SAMPLE_PROPS}
      theme={props.theme || SAMPLE_PROPS.theme}
      magnify={props.magnify ?? false}
    />
  );
};
