// 帧号驱动的动效原语。禁用 CSS transition/animation/@keyframes/Math.random/Date.now/setTimeout/setInterval。
import {interpolate, spring} from 'remotion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const fadeIn = (frame: number, start: number, dur = 8) =>
  interpolate(frame, [start, start + dur], [0, 1], clamp);

export const fadeOut = (frame: number, start: number, dur = 8) =>
  interpolate(frame, [start, start + dur], [1, 0], clamp);

export const slideUp = (frame: number, start: number, fps: number, distance = 18, dur = 0.18) =>
  interpolate(frame, [start, start + dur * fps], [distance, 0], clamp);

export const pop = (frame: number, start: number, fps: number, damping = 200) =>
  spring({frame: Math.max(0, frame - start), fps, config: {damping, mass: 0.6, stiffness: 120}});

export const progress = (frame: number, start: number, end: number) =>
  interpolate(frame, [start, end], [0, 1], clamp);
