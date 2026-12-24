// 折线 / 趋势线 / 颈线 / 弧线：描线生长（accent 色，绝不用于 K 线本体）。
// 实线走 strokeDasharray/strokeDashoffset 描线（getLength 取长度）；虚线走前缀折线 + 固定虚线相位（生长不抖动）。
import React from 'react';
import {getLength} from '@remotion/paths';
import {getTheme} from '../../../../../../shared/vi/tokens';
import {partialPolyline, polylineLength, polylinePath, type Px2} from '../taFrame';

export type LineShapeProps = {
  pts: Px2[];
  progress: number;            // 0..1 描线进度
  theme: string;
  dashed?: boolean;
  strokeWidth?: number;
  opacity?: number;
};

export const LineShape: React.FC<LineShapeProps> = ({
  pts,
  progress,
  theme,
  dashed = false,
  strokeWidth = 3,
  opacity = 1,
}) => {
  const accent = getTheme(theme).colors.accent;
  const p = Math.max(0, Math.min(1, progress));
  if (pts.length < 2 || p <= 0) return null;

  if (dashed) {
    const prefix = partialPolyline(pts, p);
    if (prefix.length < 2) return null;
    return (
      <path
        d={polylinePath(prefix)}
        fill="none"
        stroke={accent}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray="14 10"
        opacity={opacity}
      />
    );
  }

  const d = polylinePath(pts);
  const parsed = getLength(d);
  const len = parsed > 0 ? parsed : Math.max(1, polylineLength(pts));
  return (
    <path
      d={d}
      fill="none"
      stroke={accent}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeDasharray={len}
      strokeDashoffset={len * (1 - p)}
      opacity={opacity}
    />
  );
};
