// 信息图解说样片 · 帧驱动动效原语（纯函数，不依赖 hook 与全局状态）。
// 硬约束：禁用 CSS transition/animation/@keyframes、Math.random、Date.now、
// setTimeout/setInterval、repeat:-1；一切进度只由 localFrame 推导。
import type {CSSProperties} from 'react';

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 三次缓出：单调、无过冲，适合入场。 */
export const easeOutCubic = (p: number): number => 1 - Math.pow(1 - clamp01(p), 3);

/**
 * 入场进度：帧窗 [start, start + dur] 上从 0 缓出到 1。
 * dur <= 0 时退化为阶跃判定，避免除零。
 */
export const reveal = (frame: number, start: number, dur: number): number => {
  if (dur <= 0) {
    return frame >= start ? 1 : 0;
  }
  return easeOutCubic(clamp01((frame - start) / dur));
};

/**
 * 线性进度：帧窗 [start, end] 上从 0 匀速到 1。
 * 用于描线、clip-path 擦除这类需要匀速的动效。
 */
export const progress = (frame: number, start: number, end: number): number => {
  if (end <= start) {
    return frame >= end ? 1 : 0;
  }
  return clamp01((frame - start) / (end - start));
};

/** 淡入 + 上滑：进度 → {opacity, transform}。 */
export const riseStyle = (p: number, distance = 24): CSSProperties => ({
  opacity: p,
  transform: `translateY(${(1 - p) * distance}px)`,
});
