// 区间带（缺口 / 箱体 / 整理区）：低透明填充 + 虚线边（accent，非 K 线本体）。
import React from 'react';
import {getTheme} from '../../../../../../shared/vi/tokens';

export type BandShapeProps = {
  x: number;                   // 左上角像素
  y: number;
  w: number;
  h: number;
  progress: number;            // 0..1
  theme: string;
  dashed?: boolean;
};

export const BandShape: React.FC<BandShapeProps> = ({
  x,
  y,
  w,
  h,
  progress,
  theme,
  dashed = true,
}) => {
  const accent = getTheme(theme).colors.accent;
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0 || w <= 0 || h <= 0) return null;
  const grow = h * p;
  return (
    <g>
      <rect x={x} y={y} width={w} height={grow} fill={accent} opacity={0.1 * p} />
      <rect
        x={x}
        y={y}
        width={w}
        height={grow}
        fill="none"
        stroke={accent}
        strokeWidth={2}
        strokeDasharray={dashed ? '10 8' : undefined}
        opacity={0.9 * p}
      />
    </g>
  );
};
