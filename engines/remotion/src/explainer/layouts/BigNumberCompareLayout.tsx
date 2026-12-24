// 版式 · 前后对比大数字（共享库；竖屏 paper 既有视觉保持像素等价）。
// 标题 → 前值面板 → SVG 向下箭头 + 派生增量 → 后值面板 → chips → note。
// 动效全由 ctx.localFrame 经 reveal/progress 推导，无 CSS 动画/定时器/随机数。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {progress, reveal} from '../curve';
import {CardFrame, ChipRow, Note, Title} from '../primitives';

export type BigNumberCompareProps = {spec: SpecOf<'bigNumberCompare'>; ctx: StageContext};

const PANEL_LEFT_HEIGHT = 290;
const PANEL_RIGHT_HEIGHT = 330;
const ARROW_X = 96;
const ARROW_Y0 = 8;
const ARROW_LEN = 78;
const ARROW_BAND_H = 112;

const parseFigure = (raw: string): number | null => {
  const n = Number.parseFloat(raw.replace(/[,\s]/g, ''));
  return Number.isFinite(n) ? n : null;
};

/** 派生增量文案（如「+29.2 个百分点」）：仅两侧都可解析为数字时输出，不臆造。 */
const formatDelta = (left: string, right: string): string | null => {
  const a = parseFigure(left);
  const b = parseFigure(right);
  if (a === null || b === null) {
    return null;
  }
  const delta = Math.round((b - a) * 10) / 10;
  if (!Number.isFinite(delta) || delta === 0) {
    return null;
  }
  return `${delta > 0 ? '+' : ''}${delta} 个百分点`;
};

type PanelProps = {
  datum: {value: string; unit?: string; label?: string};
  ctx: StageContext;
  panelP: number;
  numberP: number;
  emphasis: boolean;
  height: number;
  numberSize: number;
  unitSize: number;
  labelSize: number;
};

const ComparePanel: React.FC<PanelProps> = ({
  datum,
  ctx,
  panelP,
  numberP,
  emphasis,
  height,
  numberSize,
  unitSize,
  labelSize,
}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const p = ctx.palette;
  return (
    <div
      style={{
        boxSizing: 'border-box',
        borderRadius: 22,
        border: `1.5px solid ${emphasis ? alpha(c.accent, '66') : p.panelBorder}`,
        backgroundColor: p.panelBg,
        boxShadow: p.shadow,
        height,
        padding: '0 44px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        gap: 12,
        opacity: panelP,
        transform: `translateY(${(1 - panelP) * 26}px)`,
      }}
    >
      {datum.label ? (
        <div
          style={{
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: labelSize,
            letterSpacing: '0.12em',
            lineHeight: 1,
            color: emphasis ? c.accent : c.muted,
          }}
        >
          {datum.label}
        </div>
      ) : null}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          gap: 12,
          opacity: numberP,
          transform: `scale(${0.94 + 0.06 * numberP})`,
          transformOrigin: 'left center',
        }}
      >
        <span
          style={{
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: numberSize,
            lineHeight: 1,
            letterSpacing: '-0.01em',
            color: emphasis ? c.accent : c.ink,
            opacity: emphasis ? 1 : 0.76,
          }}
        >
          {datum.value}
        </span>
        {datum.unit ? (
          <span
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: unitSize,
              lineHeight: 1,
              color: emphasis ? c.accent : c.muted,
            }}
          >
            {datum.unit}
          </span>
        ) : null}
      </div>
    </div>
  );
};

export const BigNumberCompareLayout: React.FC<BigNumberCompareProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const frame = ctx.localFrame;
  const at = ctx.at;
  const boxW = ctx.contentBox.w;

  const titleP = reveal(frame, -8, 16);
  const leftP = reveal(frame, -8, 18);
  const leftNumP = reveal(frame, -4, 22);
  const lineP = progress(frame, at(10), at(24));
  const headP = reveal(frame, at(22), 8);
  const deltaP = reveal(frame, at(20), 12);
  const rightP = reveal(frame, at(14), 20);
  const rightNumP = reveal(frame, at(18), 24);
  const delta = formatDelta(spec.left.value, spec.right.value);

  return (
    <CardFrame ctx={ctx}>
      {spec.title ? (
        <Title text={spec.title} ctx={ctx} p={titleP} style={{marginBottom: 44}} />
      ) : null}

      <ComparePanel
        datum={spec.left}
        ctx={ctx}
        panelP={leftP}
        numberP={leftNumP}
        emphasis={false}
        height={PANEL_LEFT_HEIGHT}
        numberSize={168}
        unitSize={66}
        labelSize={40}
      />

      <div style={{position: 'relative', height: ARROW_BAND_H, marginTop: 14}}>
        <svg
          width={boxW}
          height={ARROW_BAND_H}
          viewBox={`0 0 ${boxW} ${ARROW_BAND_H}`}
          style={{position: 'absolute', left: 0, top: 0}}
        >
          {lineP > 0 ? (
            <line
              x1={ARROW_X}
              y1={ARROW_Y0}
              x2={ARROW_X}
              y2={ARROW_Y0 + ARROW_LEN}
              stroke={c.accent}
              strokeWidth={6}
              strokeLinecap="round"
              strokeDasharray={ARROW_LEN}
              strokeDashoffset={ARROW_LEN * (1 - lineP)}
            />
          ) : null}
          {headP > 0 ? (
            <polygon
              points={`${ARROW_X - 16},${ARROW_Y0 + ARROW_LEN} ${ARROW_X + 16},${ARROW_Y0 + ARROW_LEN} ${ARROW_X},${ARROW_Y0 + ARROW_LEN + 22}`}
              fill={c.accent}
              opacity={headP}
            />
          ) : null}
        </svg>
        {delta ? (
          <div
            style={{
              position: 'absolute',
              left: 140,
              top: 26,
              opacity: deltaP,
              transform: `translateX(${(1 - deltaP) * -14}px)`,
            }}
          >
            <span
              style={{
                fontFamily: t.fonts.subtitle.stack,
                fontWeight: 700,
                fontSize: 56,
                lineHeight: 1,
                letterSpacing: '0.02em',
                color: c.accent,
                whiteSpace: 'nowrap',
              }}
            >
              {delta}
            </span>
          </div>
        ) : null}
      </div>

      <ComparePanel
        datum={spec.right}
        ctx={ctx}
        panelP={rightP}
        numberP={rightNumP}
        emphasis
        height={PANEL_RIGHT_HEIGHT}
        numberSize={204}
        unitSize={80}
        labelSize={44}
      />

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(30)} style={{marginTop: 40}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(44)} style={{marginTop: 34}} />
    </CardFrame>
  );
};
