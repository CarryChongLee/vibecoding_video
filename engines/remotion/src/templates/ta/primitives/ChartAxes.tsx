// 价格刻度 / 日期轴：等宽小字（monoStack 带 fonts.label -> fonts.subtitle 回退），颜色只用 muted。
import React from 'react';
import {getTheme} from '../../../../../../shared/vi/tokens';
import {fmtPrice, monoStack, monoWeight, type PriceScale, type Rect} from '../taFrame';

export type ChartAxesProps = {
  theme: string;
  scale: PriceScale;
  box: Rect;
  yTicks?: number;                       // 横向刻度线数量（不含顶底），默认 4
  dateLabels?: {x: number; text: string}[];
  dateY?: number;                        // 日期轴基线 y（默认 box 底 + 36；回放段传成交量带底 + 36）
  opacity?: number;
};

export const ChartAxes: React.FC<ChartAxesProps> = ({
  theme,
  scale,
  box,
  yTicks = 4,
  dateLabels = [],
  dateY,
  opacity = 1,
}) => {
  const colors = getTheme(theme).colors;
  const mono = monoStack(theme);
  const w = monoWeight(theme);
  const span = scale.priceMax - scale.priceMin;
  const tickSize = 26;

  const ticks: {y: number; text: string}[] = [];
  for (let k = 0; k <= yTicks; k += 1) {
    const ratio = yTicks === 0 ? 0 : k / yTicks;
    const price = scale.priceMax - span * ratio;
    const y = box.y + box.h * ratio;
    ticks.push({y, text: fmtPrice(price)});
  }

  return (
    <g opacity={opacity}>
      {ticks.map((tk, i) => (
        <g key={`t-${i}`}>
          <line
            x1={box.x}
            y1={tk.y}
            x2={box.x + box.w}
            y2={tk.y}
            stroke={colors.muted}
            strokeWidth={1}
            opacity={0.22}
          />
          <text
            x={box.x - 12}
            y={tk.y + 8}
            textAnchor="end"
            fontFamily={mono}
            fontWeight={w}
            fontSize={tickSize}
            fill={colors.muted}
          >
            {tk.text}
          </text>
        </g>
      ))}
      {dateLabels.map((d, i) => (
        <text
          key={`d-${i}`}
          x={d.x}
          y={dateY ?? box.y + box.h + 36}
          textAnchor="middle"
          fontFamily={mono}
          fontWeight={w}
          fontSize={tickSize}
          fill={colors.muted}
        >
          {d.text}
        </text>
      ))}
    </g>
  );
};
