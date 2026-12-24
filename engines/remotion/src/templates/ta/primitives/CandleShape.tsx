// K 线柱体 + 上下影线。颜色由涨跌决定（不由数据给色值）：
// 涨(c>o) -> SEMANTIC.up / 跌(c<o) -> SEMANTIC.down / 平盘(c===o) -> colors.muted。
// 入场：影线先出，实体后长（progress 0..1，全部来自 useCurrentFrame 的帧号插值）。
import React from 'react';
import {interpolate} from 'remotion';
import {getTheme, SEMANTIC} from '../../../../../../shared/vi/tokens';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export type CandleShapeProps = {
  cx: number;                  // 像素中心 x
  o: number;
  h: number;
  l: number;
  c: number;
  toY: (price: number) => number;   // 价格 -> 像素 y
  bodyW: number;               // 实体宽度（像素）
  progress: number;            // 0..1 生长进度
  theme: string;
};

export const CandleShape: React.FC<CandleShapeProps> = ({
  cx,
  o,
  h,
  l,
  c,
  toY,
  bodyW,
  progress,
  theme,
}) => {
  const colors = getTheme(theme).colors;
  const color = c > o ? SEMANTIC.up : c < o ? SEMANTIC.down : colors.muted;

  const yHigh = toY(h);
  const yLow = toY(l);
  const yTop = toY(Math.max(o, c));
  const yBottom = toY(Math.min(o, c));

  const wickP = interpolate(progress, [0, 0.55], [0, 1], CLAMP);
  const bodyP = interpolate(progress, [0.3, 1], [0, 1], CLAMP);

  const wickEnd = yHigh + (yLow - yHigh) * wickP;
  const flat = Math.abs(yBottom - yTop) < 1.5;      // 一字/十字：实体退化为一条横线
  const bodyHeight = Math.max(1, (yBottom - yTop) * bodyP);
  const halfW = Math.max(1.5, bodyW / 2);

  return (
    <g>
      {wickP > 0 ? (
        <line
          x1={cx}
          y1={yHigh}
          x2={cx}
          y2={wickEnd}
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
        />
      ) : null}
      {bodyP > 0 ? (
        flat ? (
          <line
            x1={cx - halfW}
            y1={yTop}
            x2={cx + halfW}
            y2={yTop}
            stroke={color}
            strokeWidth={3}
            strokeLinecap="round"
          />
        ) : (
          <rect x={cx - halfW} y={yTop} width={bodyW} height={bodyHeight} fill={color} />
        )
      ) : null}
    </g>
  );
};
