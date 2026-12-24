// 帧驱动动效纯函数（无 hook / 无 CSS 动画 / 无随机 / 无定时器）。
// 全部由句内 localFrame 推导：同输入同帧号 => 同像素。
import type {CSSProperties} from 'react';

export const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 三次缓出：单调、无过冲，适合入场。 */
export const easeOutCubic = (p: number): number => 1 - Math.pow(1 - clamp01(p), 3);

/** 入场进度：帧窗 [start, start + dur] 上从 0 缓出到 1。dur<=0 退化为阶跃。 */
export const reveal = (frame: number, start: number, dur: number): number => {
  if (dur <= 0) {
    return frame >= start ? 1 : 0;
  }
  return easeOutCubic(clamp01((frame - start) / dur));
};

/** 线性进度：帧窗 [start, end] 上从 0 匀速到 1（描线 / 擦除用）。 */
export const progress = (frame: number, start: number, end: number): number => {
  if (end <= start) {
    return frame >= end ? 1 : 0;
  }
  return clamp01((frame - start) / (end - start));
};

/** 淡入 + 上滑。 */
export const riseStyle = (p: number, distance = 24): CSSProperties => ({
  opacity: p,
  transform: `translateY(${(1 - p) * distance}px)`,
});
