// 句间短转场：reveal（遮罩揭示）/ displace（≤8px 位移），仅逐句分镜段启用（架构 §4.5）。
// 与 FullFilm 的地图段（438–559）互斥：地图段组件不读 transition 字段。
// 时长默认 6 帧、硬上限 9 帧、且不超过句窗的 20%；不用闪白/旋转/快切。
import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {DEFAULT_MOTION_CONFIG} from './emphasis';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 取 min(请求帧数, 硬上限, 句窗*0.2)，并保底 1 帧，避免 0 帧造成空帧。 */
export const resolveTransitionFrames = (
  requested: number | undefined,
  holdFrames: number,
  maxFrames: number = DEFAULT_MOTION_CONFIG.transitionFramesMax,
): number => {
  const want = requested ?? DEFAULT_MOTION_CONFIG.transitionFrames;
  const window = Math.max(1, Math.floor(holdFrames * 0.2));
  return Math.max(1, Math.min(want, maxFrames, window));
};

export type ShotTransitionProps = {
  kind: 'reveal' | 'displace';
  frames: number;
  localFrame: number;
  children: React.ReactNode;
};

export const ShotTransition: React.FC<ShotTransitionProps> = ({kind, frames, localFrame, children}) => {
  const dur = Math.max(1, Math.min(frames, DEFAULT_MOTION_CONFIG.transitionFramesMax));
  const p = interpolate(localFrame, [0, dur], [0, 1], clamp);

  if (kind === 'displace') {
    return (
      <AbsoluteFill style={{transform: `translateY(${(1 - p) * 8}px)`}}>
        {children}
      </AbsoluteFill>
    );
  }

  // 遮罩揭示：结束帧 inset 归零，画面恢复全幅 cover，零裁切残留。
  return (
    <AbsoluteFill style={{clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`}}>
      {children}
    </AbsoluteFill>
  );
};
