// 图元分发器：按 TaShape.kind 分发到对应图元。颜色全部由 kind 决定（不读数据色值）。
// candle/bar -> SEMANTIC.up|down（平盘 muted）；line/band/curve/axis/arrow -> colors.accent / muted。
import React from 'react';
import {interpolate} from 'remotion';
import {getTheme, SEMANTIC} from '../../../../../../shared/vi/tokens';
import {
  PLOT,
  RHYTHM_TA,
  priceToY,
  xToPx,
  type Px2,
} from '../taFrame';
import type {TaSchematic, TaShape} from '../taTypes';
import {BandShape} from './BandShape';
import {CandleShape} from './CandleShape';
import {CurveShape} from './CurveShape';
import {LineShape} from './LineShape';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export type ShapeRendererProps = {
  shape: TaShape;
  schematic: TaSchematic;
  progress: number;            // 0..1（该 step 内的生长进度，由场景按帧号算出）
  theme: string;
  bodyW?: number;              // 示意段 K 线实体宽度（像素），默认 16
};

/** 箭头：主线描线生长 + 末端三角箭头（accent） */
const ArrowShape: React.FC<{from: Px2; to: Px2; progress: number; color: string}> = ({
  from,
  to,
  progress,
  color,
}) => {
  const p = Math.max(0, Math.min(1, progress));
  if (p <= 0) return null;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.sqrt(dx * dx + dy * dy);
  if (len <= 0.01) return null;
  const ux = dx / len;
  const uy = dy / len;
  const tipX = from.x + dx * p;
  const tipY = from.y + dy * p;
  const head = Math.max(9, Math.min(18, len * 0.18));
  const headP = interpolate(p, [0.8, 1], [0, 1], CLAMP);
  const baseX = tipX - ux * head;
  const baseY = tipY - uy * head;
  const nx = -uy;
  const ny = ux;
  const half = head * 0.5;
  return (
    <g>
      <line
        x1={from.x}
        y1={from.y}
        x2={p >= 1 ? baseX : tipX}
        y2={p >= 1 ? baseY : tipY}
        stroke={color}
        strokeWidth={3}
        strokeLinecap="round"
      />
      {headP > 0 ? (
        <polygon
          points={[
            `${tipX.toFixed(2)},${tipY.toFixed(2)}`,
            `${(baseX + nx * half * headP).toFixed(2)},${(baseY + ny * half * headP).toFixed(2)}`,
            `${(baseX - nx * half * headP).toFixed(2)},${(baseY - ny * half * headP).toFixed(2)}`,
          ].join(' ')}
          fill={color}
        />
      ) : null}
    </g>
  );
};

export const ShapeRenderer: React.FC<ShapeRendererProps> = ({
  shape,
  schematic,
  progress,
  theme,
  bodyW = 16,
}) => {
  const colors = getTheme(theme).colors;
  const scale = schematic.scale;
  const p = Math.max(0, Math.min(1, progress));
  const toY = (price: number): number => priceToY(price, scale, PLOT);

  switch (shape.kind) {
    case 'candle':
      return (
        <CandleShape
          cx={xToPx(shape.x, PLOT)}
          o={shape.o}
          h={shape.h}
          l={shape.l}
          c={shape.c}
          toY={toY}
          bodyW={bodyW}
          progress={p}
          theme={theme}
        />
      );

    case 'bar': {
      // 竖向区间柱：to > from 记涨色，to < from 记跌色，相等 muted（与 K 线同一套语义色）
      const color = shape.to > shape.from ? SEMANTIC.up : shape.to < shape.from ? SEMANTIC.down : colors.muted;
      const yFrom = toY(shape.from);
      const yTo = toY(shape.to);
      const h = Math.abs(yTo - yFrom) * p;
      const y = Math.min(yFrom, yTo);
      const half = bodyW / 2;
      return (
        <rect
          x={xToPx(shape.x, PLOT) - half}
          y={y}
          width={bodyW}
          height={Math.max(1, h)}
          fill={color}
        />
      );
    }

    case 'line': {
      const pts: Px2[] = shape.points.map(([x, y]) => ({x: xToPx(x, PLOT), y: toY(y)}));
      return <LineShape pts={pts} progress={p} theme={theme} dashed={shape.dashed === true} />;
    }

    case 'band': {
      const xA = xToPx(Math.min(shape.x[0], shape.x[1]), PLOT);
      const xB = xToPx(Math.max(shape.x[0], shape.x[1]), PLOT);
      const yA = toY(Math.max(shape.y[0], shape.y[1]));
      const yB = toY(Math.min(shape.y[0], shape.y[1]));
      return (
        <BandShape
          x={xA}
          y={yA}
          w={xB - xA}
          h={yB - yA}
          progress={p}
          theme={theme}
          dashed={shape.dashed !== false}
        />
      );
    }

    case 'curve': {
      const pts: Px2[] = shape.points.map(([x, y]) => ({x: xToPx(x, PLOT), y: toY(y)}));
      const baselineY = shape.baseline === undefined ? undefined : toY(shape.baseline);
      return (
        <CurveShape
          pts={pts}
          progress={p}
          theme={theme}
          baselineY={baselineY}
          x0={PLOT.x}
          x1={PLOT.x + PLOT.w}
        />
      );
    }

    case 'axis': {
      const y = toY(shape.y);
      return (
        <g opacity={p}>
          <line
            x1={PLOT.x}
            y1={y}
            x2={PLOT.x + PLOT.w * p}
            y2={y}
            stroke={colors.muted}
            strokeWidth={2}
            strokeDasharray="8 8"
          />
          {shape.label ? (
            <text
              x={PLOT.x + 8}
              y={y - 12}
              fontFamily={(getTheme(theme).fonts.label ?? getTheme(theme).fonts.subtitle).stack}
              fontWeight={700}
              fontSize={26}
              fill={colors.muted}
            >
              {shape.label}
            </text>
          ) : null}
        </g>
      );
    }

    case 'arrow': {
      const from: Px2 = {x: xToPx(shape.from[0], PLOT), y: toY(shape.from[1])};
      const to: Px2 = {x: xToPx(shape.to[0], PLOT), y: toY(shape.to[1])};
      return <ArrowShape from={from} to={to} progress={p} color={colors.accent} />;
    }

    default:
      return null;
  }
};

/** 供场景侧复用的默认生长时长（帧） */
export const SHAPE_DRAW_FRAMES = RHYTHM_TA.draw;
