// 示意段：按 schematic.steps[] 逐段生长（steps 帧号与口播三句式顺序一致），段内图元走 ShapeRenderer。
// 全部矢量自绘（无生成图 / 无裁切展示区 / 无缩放包装），底部常驻「示意 · 非统计口径」。
import React from 'react';
import {interpolate} from 'remotion';
import {CANVAS, getTheme} from '../../../../../shared/vi/tokens';
import {fadeIn} from '../../motion';
import type {Scene} from '../../types';
import {CHART, PLOT, RHYTHM_TA, monoStack, monoWeight, priceToY, xToPx} from './taFrame';
import {ChartAxes} from './primitives/ChartAxes';
import {MarkLayer, type TaMarkPin} from './primitives/MarkLayer';
import {ShapeRenderer} from './primitives/ShapeRenderer';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const SchematicScene: React.FC<{scene: Scene; frame: number; theme: string}> = ({
  scene,
  frame,
  theme,
}) => {
  const sch = scene.schematic;
  if (!sch) return null;
  const c = getTheme(theme).colors;
  const sFrom = scene.fromFrame ?? 0;
  const lf = frame - sFrom;

  const activeStep = sch.steps.find((s) => frame >= s.fromFrame && frame < s.toFrame);
  const labelP = activeStep ? fadeIn(lf, activeStep.fromFrame - sFrom, 8) : 0;

  const pins: TaMarkPin[] = sch.marks.map((m) => ({
    px: xToPx(m.x, PLOT),
    py: priceToY(m.y, sch.scale, PLOT),
    kind: m.kind,
    label: m.label,
    fromFrame: m.fromFrame,
  }));

  return (
    <>
      <svg
        width={CANVAS.w}
        height={CANVAS.h}
        viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}
        style={{position: 'absolute', left: 0, top: 0}}
      >
        <ChartAxes theme={theme} scale={sch.scale} box={PLOT} yTicks={4} />
        {sch.steps.map((step) => {
          if (frame < step.fromFrame) return null;
          const dur = Math.max(4, Math.min(RHYTHM_TA.draw, step.toFrame - step.fromFrame));
          const p = interpolate(frame, [step.fromFrame, step.fromFrame + dur], [0, 1], CLAMP);
          return (
            <g key={step.id}>
              {step.items.map((item, i) => (
                <ShapeRenderer
                  key={`${step.id}-${i}`}
                  shape={item}
                  schematic={sch}
                  progress={p}
                  theme={theme}
                />
              ))}
            </g>
          );
        })}
        <MarkLayer
          pins={pins}
          frame={frame}
          theme={theme}
          plotX={PLOT.x}
          plotW={PLOT.w}
          plotY={PLOT.y}
          plotH={PLOT.h}
        />
      </svg>

      {/* 段内标题带左：当前步骤短标签（<=8 字） */}
      {activeStep ? (
        <div
          style={{
            position: 'absolute',
            left: CHART.x,
            top: CHART.y + 40,
            opacity: labelP,
            fontFamily: monoStack(theme),
            fontWeight: monoWeight(theme),
            fontSize: 30,
            letterSpacing: '.04em',
            color: c.accent,
          }}
        >
          {activeStep.label}
        </div>
      ) : null}

      {/* 固定示意声明（P0-6）：常驻，不随步骤消失 */}
      <div
        style={{
          position: 'absolute',
          left: CHART.x,
          top: CHART.y + CHART.h - 46,
          fontFamily: monoStack(theme),
          fontWeight: monoWeight(theme),
          fontSize: 26,
          letterSpacing: '.04em',
          color: c.muted,
        }}
      >
        {sch.note || '示意 · 非统计口径'}
      </div>
    </>
  );
};
