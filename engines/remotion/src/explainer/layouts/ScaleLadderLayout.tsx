// 版式 · 量级阶梯（共享库）：同一口径按真实长度比例画阶梯条，换口径的跃迁级画成冲出刻度尺的独立面板。
// 只描述语义与数值比例，色值/字体/动效均由 ctx 与主题令牌推导；帧驱动，无 CSS 动画/定时器/随机数。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {progress, reveal} from '../curve';
import {CardFrame, ChipRow, Kicker, Note, Title} from '../primitives';

export type ScaleLadderProps = {spec: SpecOf<'scaleLadder'>; ctx: StageContext};

const ROW_H = 186;
const BAR_H = 52;
const BREAK_BAND_H = 104;
const BREAK_PANEL_H = 270;

export const ScaleLadderLayout: React.FC<ScaleLadderProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const p = ctx.palette;
  const frame = ctx.localFrame;
  const at = ctx.at;
  const boxW = ctx.contentBox.w;

  const sameScale = spec.rungs.filter((r) => !r.break);
  const breakRung = spec.rungs.find((r) => r.break);
  const barMaxW = Math.max(120, boxW - 240);

  const kickerP = reveal(frame, -8, 14);
  const titleP = reveal(frame, -8, 16);
  const axisP = reveal(frame, at(2), 12);
  const breakLineP = progress(frame, at(24), at(34));
  const breakPanelP = reveal(frame, at(32), 18);
  const overflowP = progress(frame, at(36), at(50));
  const quoteP = reveal(frame, at(44), 14);

  return (
    <CardFrame ctx={ctx}>
      {spec.kicker ? <Kicker text={spec.kicker} ctx={ctx} p={kickerP} /> : null}
      {spec.title ? (
        <Title
          text={spec.title}
          ctx={ctx}
          p={titleP}
          size={64}
          style={{marginTop: spec.kicker ? 14 : 0, marginBottom: 28}}
        />
      ) : null}

      {spec.axisLabel ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 14,
            opacity: axisP,
            marginBottom: 18,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              width: 18,
              height: 18,
              borderRadius: 4,
              backgroundColor: alpha(c.ink, '66'),
            }}
          />
          <span
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 28,
              letterSpacing: '0.10em',
              color: c.muted,
            }}
          >
            {spec.axisLabel}
          </span>
        </div>
      ) : null}

      <div style={{position: 'relative'}}>
      {sameScale.map((r, i) => {
        const rowP = reveal(frame, at(4 + i * 7), 12);
        const growP = progress(frame, at(6 + i * 7), at(18 + i * 7));
        const w = Math.max(8, Math.round(barMaxW * r.weight * growP));
        const accent = r.tone === 'accent';
        return (
          <div key={`rung-${i}-${r.value}`} style={{height: ROW_H, opacity: rowP}}>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: 20,
                marginBottom: 14,
              }}
            >
              <div style={{display: 'flex', alignItems: 'baseline', gap: 20}}>
                {r.label ? (
                  <span
                    style={{
                      fontFamily: t.fonts.subtitle.stack,
                      fontWeight: 700,
                      fontSize: 32,
                      color: c.muted,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {r.label}
                  </span>
                ) : null}
                {r.gap ? (
                  <span
                    style={{
                      fontFamily: t.fonts.subtitle.stack,
                      fontWeight: 700,
                      fontSize: 30,
                      color: c.accent,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {r.gap}
                  </span>
                ) : null}
              </div>
              <span
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: accent ? 52 : 46,
                  lineHeight: 1,
                  color: accent ? c.accent : c.ink,
                  whiteSpace: 'nowrap',
                }}
              >
                {r.value}
              </span>
            </div>
            <div style={{position: 'relative', width: barMaxW, height: BAR_H}}>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: barMaxW,
                  height: BAR_H,
                  borderRadius: 8,
                  backgroundColor: alpha(c.ink, '14'),
                }}
              />
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: w,
                  height: BAR_H,
                  borderRadius: 8,
                  backgroundColor: accent ? c.accent : alpha(c.ink, 'CC'),
                }}
              />
            </div>
          </div>
        );
      })}

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 24,
            letterSpacing: '0.04em',
            color: c.muted,
            opacity: axisP,
            marginTop: -14,
            marginBottom: 16,
          }}
        >
          <span>0</span>
          <span>满格 = {sameScale[sameScale.length - 1]?.value}</span>
        </div>
      </div>

      {breakRung ? (
        <>
          <div
            style={{
              position: 'relative',
              height: BREAK_BAND_H,
              display: 'flex',
              alignItems: 'center',
              gap: 20,
              opacity: reveal(frame, at(22), 12),
            }}
          >
            <svg width={boxW} height={BREAK_BAND_H} style={{position: 'absolute', left: 0, top: 0}}>
              <line
                x1={0}
                y1={BREAK_BAND_H / 2}
                x2={boxW}
                y2={BREAK_BAND_H / 2}
                stroke={c.accent}
                strokeWidth={3}
                strokeDasharray="14 12"
                strokeDashoffset={(1 - breakLineP) * boxW}
                opacity={0.7}
              />
            </svg>
            {spec.breakLabel ? (
              <span
                style={{
                  position: 'relative',
                  padding: '10px 22px',
                  borderRadius: 999,
                  border: `1.5px solid ${alpha(c.accent, '77')}`,
                  backgroundColor: p.ground,
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 28,
                  letterSpacing: '0.06em',
                  color: c.accent,
                  whiteSpace: 'nowrap',
                }}
              >
                {spec.breakLabel}
              </span>
            ) : null}
          </div>

          <div
            style={{
              position: 'relative',
              boxSizing: 'border-box',
              height: BREAK_PANEL_H,
              borderRadius: 22,
              border: `3px solid ${c.accent}`,
              backgroundColor: alpha(c.accent, '12'),
              boxShadow: p.shadow,
              padding: '36px 44px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              gap: 18,
              opacity: breakPanelP,
              transform: `translateY(${(1 - breakPanelP) * 20}px)`,
            }}
          >
            <div style={{display: 'flex', alignItems: 'baseline', gap: 22}}>
              <svg width={54} height={54} style={{flexShrink: 0}}>
                <path
                  d="M 8 46 L 46 8 M 22 8 L 46 8 L 46 32"
                  fill="none"
                  stroke={c.accent}
                  strokeWidth={6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={overflowP}
                />
              </svg>
              <span
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 80,
                  lineHeight: 1,
                  color: c.accent,
                  whiteSpace: 'nowrap',
                }}
              >
                {breakRung.value}
              </span>
              {breakRung.label ? (
                <span
                  style={{
                    fontFamily: t.fonts.subtitle.stack,
                    fontWeight: 700,
                    fontSize: 30,
                    color: c.muted,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {breakRung.label}
                </span>
              ) : null}
            </div>
            {spec.quote ? (
              <div
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 36,
                  letterSpacing: '0.04em',
                  color: c.ink,
                  opacity: quoteP,
                }}
              >
                {spec.quote}
              </div>
            ) : null}
          </div>
        </>
      ) : null}

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(42)} style={{marginTop: 26}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(48)} style={{marginTop: 20}} />
    </CardFrame>
  );
};
