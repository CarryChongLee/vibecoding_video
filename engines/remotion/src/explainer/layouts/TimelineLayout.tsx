// 版式 · 竖向时间轴（共享库；竖屏 paper 既有视觉保持像素等价）。
// 标题 → 轴线描出 → 节点沿轴依次点亮（focus 朱砂加重）→ note。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {progress, reveal} from '../curve';
import {CardFrame, Note, Title} from '../primitives';

export type TimelineProps = {spec: SpecOf<'timeline'>; ctx: StageContext};

const ROW_GAP = 150;
const AXIS_X = 40;
const AXIS_PAD_TOP = 40;
const AXIS_PAD_BOTTOM = 40;
const LABEL_LEFT = 110;

export const TimelineLayout: React.FC<TimelineProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const frame = ctx.localFrame;
  const at = ctx.at;
  const boxW = ctx.contentBox.w;
  const steps = spec.steps;

  if (steps.length === 0) {
    return null;
  }

  const axisH = AXIS_PAD_TOP + AXIS_PAD_BOTTOM + Math.max(0, steps.length - 1) * ROW_GAP;
  const yAt = (i: number): number => AXIS_PAD_TOP + i * ROW_GAP;
  const lineLen = Math.max(0, yAt(steps.length - 1) - yAt(0));
  const lineStart = at(4);
  const lineEnd = at(24);
  const lineP = steps.length > 1 ? progress(frame, lineStart, lineEnd) : 1;
  const nodeAt = (i: number): number =>
    steps.length > 1 && lineEnd > lineStart
      ? lineStart + (lineEnd - lineStart) * (i / (steps.length - 1))
      : lineStart;
  const titleP = reveal(frame, -8, 16);

  return (
    <CardFrame ctx={ctx}>
      {spec.title ? <Title text={spec.title} ctx={ctx} p={titleP} style={{marginBottom: 40}} /> : null}

      <div style={{position: 'relative', width: '100%', height: axisH}}>
        <svg
          width={boxW}
          height={axisH}
          viewBox={`0 0 ${boxW} ${axisH}`}
          style={{position: 'absolute', left: 0, top: 0}}
        >
          {steps.length > 1 ? (
            <line
              x1={AXIS_X}
              y1={yAt(0)}
              x2={AXIS_X}
              y2={yAt(steps.length - 1)}
              stroke={c.ink}
              strokeOpacity={0.16}
              strokeWidth={3}
              strokeLinecap="round"
            />
          ) : null}
          {steps.length > 1 && lineP > 0 ? (
            <line
              x1={AXIS_X}
              y1={yAt(0)}
              x2={AXIS_X}
              y2={yAt(steps.length - 1)}
              stroke={c.accent}
              strokeWidth={5}
              strokeLinecap="round"
              strokeDasharray={lineLen}
              strokeDashoffset={lineLen * (1 - lineP)}
            />
          ) : null}
          {steps.map((step, i) => {
            const litAt = nodeAt(i);
            const nodeP = reveal(frame, litAt, 10);
            const y = yAt(i);
            const r = step.focus ? 16 : 11;
            return (
              <g key={`node-${i}-${step.year}`} opacity={frame >= litAt ? nodeP : 0}>
                {step.focus ? (
                  <circle
                    cx={AXIS_X}
                    cy={y}
                    r={30 * (0.7 + 0.3 * nodeP)}
                    fill="none"
                    stroke={c.accent}
                    strokeWidth={3}
                    strokeOpacity={0.45 * nodeP}
                  />
                ) : null}
                <circle cx={AXIS_X} cy={y} r={r * (0.5 + 0.5 * nodeP)} fill={step.focus ? c.accent : c.ink} />
              </g>
            );
          })}
        </svg>

        {steps.map((step, i) => {
          const labelAt = nodeAt(i) + at(2);
          const labelP = reveal(frame, labelAt, 12);
          const y = yAt(i);
          const yearSize = step.focus ? 88 : 68;
          return (
            <div
              key={`label-${i}-${step.year}`}
              style={{
                position: 'absolute',
                left: LABEL_LEFT,
                top: y - Math.round(yearSize * 0.5) - 2,
                opacity: labelP,
                transform: `translateY(${(1 - labelP) * 12}px)`,
              }}
            >
              <div style={{display: 'flex', alignItems: 'baseline', gap: 18}}>
                <span
                  style={{
                    fontFamily: t.fonts.subtitle.stack,
                    fontWeight: 700,
                    fontSize: yearSize,
                    lineHeight: 1,
                    letterSpacing: '0.01em',
                    color: step.focus ? c.accent : c.ink,
                    opacity: step.focus ? 1 : 0.76,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {step.year}
                </span>
                {step.label ? (
                  <span
                    style={{
                      fontFamily: t.fonts.subtitle.stack,
                      fontWeight: 700,
                      fontSize: step.focus ? 48 : 40,
                      lineHeight: 1,
                      letterSpacing: '0.04em',
                      color: step.focus ? c.accent : c.muted,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {step.label}
                  </span>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      <Note text={spec.note} ctx={ctx} frame={frame} at={at(34)} style={{marginTop: 44}} />
    </CardFrame>
  );
};
