// 版式 · 单个大数字（共享库；竖屏 paper 既有视觉保持像素等价）。
// kicker → 前缀 + 超大数字 + 单位 → label → 可选 ratio 进度条 → chips → note。
import React from 'react';
import type {CSSProperties} from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {reveal} from '../curve';
import {CardFrame, ChipRow, Kicker, Note} from '../primitives';

export type BigNumberProps = {spec: SpecOf<'bigNumber'>; ctx: StageContext};

const RATIO_MAX = 1;

export const BigNumberLayout: React.FC<BigNumberProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const frame = ctx.localFrame;
  const at = ctx.at;

  const kickerP = reveal(frame, -8, 14);
  const numberP = reveal(frame, -6, 24);
  const labelP = reveal(frame, at(12), 16);
  const ratioP = reveal(frame, at(18), 14);
  const fillP = reveal(frame, at(22), 26);
  const ratio =
    typeof spec.ratio === 'number' && Number.isFinite(spec.ratio)
      ? Math.max(0, Math.min(RATIO_MAX, spec.ratio))
      : null;
  const fillPercent = ratio === null ? 0 : ratio * fillP;

  const scaleLabel: CSSProperties = {
    fontFamily: t.fonts.subtitle.stack,
    fontWeight: 700,
    fontSize: 28,
    letterSpacing: '0.08em',
    lineHeight: 1,
    color: c.muted,
  };

  return (
    <CardFrame ctx={ctx}>
      {spec.kicker ? <Kicker text={spec.kicker} ctx={ctx} p={kickerP} /> : null}

      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          marginTop: spec.kicker ? 40 : 0,
          opacity: numberP,
          transform: `translateY(${(1 - numberP) * 24}px)`,
        }}
      >
        {spec.prefix ? (
          <span
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 108,
              lineHeight: 1,
              color: c.accent,
              marginRight: 18,
            }}
          >
            {spec.prefix}
          </span>
        ) : null}
        <span
          style={{
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 280,
            lineHeight: 0.94,
            letterSpacing: '-0.02em',
            color: c.ink,
            transform: `scale(${0.93 + 0.07 * numberP})`,
            transformOrigin: 'left bottom',
          }}
        >
          {spec.value}
        </span>
        {spec.unit ? (
          <span
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 104,
              lineHeight: 1,
              color: c.accent,
              marginLeft: 16,
            }}
          >
            {spec.unit}
          </span>
        ) : null}
      </div>

      {spec.label ? (
        <div
          style={{
            marginTop: 34,
            opacity: labelP,
            transform: `translateY(${(1 - labelP) * 16}px)`,
          }}
        >
          <span
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 60,
              lineHeight: 1.2,
              letterSpacing: '0.04em',
              color: c.ink,
              opacity: 0.88,
            }}
          >
            {spec.label}
          </span>
        </div>
      ) : null}

      {ratio !== null ? (
        <div
          style={{
            marginTop: 52,
            width: '100%',
            opacity: ratioP,
            transform: `translateY(${(1 - ratioP) * 14}px)`,
          }}
        >
          <div
            style={{
              position: 'relative',
              width: '100%',
              height: 18,
              borderRadius: 9,
              backgroundColor: alpha(c.ink, '1A'),
            }}
          >
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                height: 18,
                borderRadius: 9,
                width: `${fillPercent * 100}%`,
                backgroundColor: c.accent,
              }}
            />
            <div
              style={{
                position: 'absolute',
                top: '50%',
                left: `${fillPercent * 100}%`,
                width: 32,
                height: 32,
                borderRadius: 16,
                boxSizing: 'border-box',
                backgroundColor: c.accent,
                border: `3px solid ${c.ground}`,
                transform: 'translate(-50%, -50%)',
                opacity: fillP > 0 ? 1 : 0,
              }}
            />
          </div>
          <div style={{marginTop: 14, display: 'flex', justifyContent: 'space-between'}}>
            <span style={scaleLabel}>0</span>
            <span style={scaleLabel}>100%</span>
          </div>
        </div>
      ) : null}

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(28)} style={{marginTop: 56}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(40)} style={{marginTop: 44}} />
    </CardFrame>
  );
};
