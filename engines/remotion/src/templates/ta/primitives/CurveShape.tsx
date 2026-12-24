// 指标曲线 + 零轴（accent 描线 + muted 基线）：复用 LineShape 的描线实现，不重复写生长逻辑。
import React from 'react';
import {getTheme} from '../../../../../../shared/vi/tokens';
import type {Px2} from '../taFrame';
import {LineShape} from './LineShape';

export type CurveShapeProps = {
  pts: Px2[];
  progress: number;
  theme: string;
  baselineY?: number;          // 零轴/中轨像素 y
  x0?: number;                 // 基线起止像素 x
  x1?: number;
};

export const CurveShape: React.FC<CurveShapeProps> = ({
  pts,
  progress,
  theme,
  baselineY,
  x0,
  x1,
}) => {
  const muted = getTheme(theme).colors.muted;
  const p = Math.max(0, Math.min(1, progress));
  const hasBaseline = baselineY !== undefined && x0 !== undefined && x1 !== undefined;
  return (
    <g>
      {hasBaseline ? (
        <line
          x1={x0}
          y1={baselineY}
          x2={x0! + (x1! - x0!) * p}
          y2={baselineY}
          stroke={muted}
          strokeWidth={2}
          strokeDasharray="8 8"
          opacity={0.7}
        />
      ) : null}
      <LineShape pts={pts} progress={p} theme={theme} strokeWidth={3} />
    </g>
  );
};
