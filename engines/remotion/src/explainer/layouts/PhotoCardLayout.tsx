// 版式 · 照片卡（共享库）：授权原图 contain 内嵌展示，credit 随卡署名，stat / quote 二选一。
// 照片外框不设 overflow:hidden，<Img> 与图框全程不加 scale；入场只做 opacity + translateY。
import React from 'react';
import {Img, staticFile} from 'remotion';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {reveal} from '../curve';
import {CardFrame, ChipRow, Kicker, Note, panelStyle} from '../primitives';

export type PhotoCardProps = {spec: SpecOf<'photoCard'>; ctx: StageContext};

/** 图片为主体（640px 占内容面板约 2/3），文字/数字只作辅助标注，不做大字报。 */
const PHOTO_H = 640;

export const PhotoCardLayout: React.FC<PhotoCardProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const p = ctx.palette;
  const frame = ctx.localFrame;
  const at = ctx.at;

  const cardP = reveal(frame, -8, 18);
  const headP = reveal(frame, at(4), 12);
  const titleP = reveal(frame, at(4), 14);
  const photoP = reveal(frame, at(8), 16);
  const captionP = reveal(frame, at(14), 12);
  const focusP = reveal(frame, at(18), 14);
  const creditP = reveal(frame, at(22), 12);

  return (
    <CardFrame ctx={ctx}>
      <div
        style={{
          ...panelStyle(ctx),
          width: '100%',
          padding: '36px 44px',
          opacity: cardP,
          transform: `translateY(${(1 - cardP) * 28}px)`,
        }}
      >
        {spec.kicker ? <Kicker text={spec.kicker} ctx={ctx} p={headP} /> : null}

        {spec.title ? (
          <div
            style={{
              marginTop: spec.kicker ? 10 : 0,
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 44,
              lineHeight: 1.2,
              letterSpacing: '0.01em',
              color: c.ink,
              opacity: titleP,
              transform: `translateY(${(1 - titleP) * 14}px)`,
            }}
          >
            {spec.title}
          </div>
        ) : null}

        {/* 照片位：固定 640px 高、宽 100%，contain 完整呈现不裁切；外框不设 overflow:hidden */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: PHOTO_H,
            marginTop: spec.title || spec.kicker ? 14 : 0,
            backgroundColor: p.chipBg,
            opacity: photoP,
            transform: `translateY(${(1 - photoP) * 14}px)`,
          }}
        >
          <Img
            src={staticFile(spec.src)}
            alt={spec.caption ?? spec.title ?? ''}
            style={{width: '100%', height: '100%', objectFit: 'contain', display: 'block'}}
          />
          {(spec.highlight ?? []).map((h, i) => (
            <div
              key={`hl-${i}`}
              style={{
                position: 'absolute',
                left: `${h.x}%`,
                top: `${h.y}%`,
                width: `${h.w}%`,
                height: `${h.h}%`,
                boxSizing: 'border-box',
                border: `3px solid ${c.accent}`,
                backgroundColor: alpha(c.accent, '1A'),
                borderRadius: 6,
                opacity: reveal(frame, at(12 + i * 6), 10),
              }}
            />
          ))}
        </div>

        {spec.caption ? (
          <div
            style={{
              marginTop: 12,
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 500,
              fontSize: 28,
              lineHeight: 1.3,
              color: c.ink,
              opacity: captionP,
              transform: `translateY(${(1 - captionP) * 10}px)`,
            }}
          >
            {spec.caption}
          </div>
        ) : null}

        {spec.stat ? (
          <div
            style={{
              marginTop: 16,
              maxWidth: 700,
              opacity: focusP,
              transform: `translateY(${(1 - focusP) * 12}px)`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                flexWrap: 'nowrap',
                whiteSpace: 'nowrap',
              }}
            >
              <span
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                fontWeight: 700,
                fontSize: 56,
                lineHeight: 1,
                color: c.accent,
              }}
            >
              {spec.stat.value}
            </span>
            {spec.stat.unit ? (
              <span
                style={{
                  marginLeft: 10,
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 26,
                    lineHeight: 1,
                    color: c.ink,
                  }}
                >
                  {spec.stat.unit}
                </span>
              ) : null}
            </div>
            {spec.stat.label ? (
              <div
                style={{
                  marginTop: 4,
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 500,
                  fontSize: 24,
                  lineHeight: 1.2,
                  color: c.muted,
                }}
              >
                {spec.stat.label}
              </div>
            ) : null}
          </div>
        ) : spec.quote ? (
          <div
            style={{
              marginTop: 12,
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 30,
              lineHeight: 1.35,
              color: c.ink,
              opacity: focusP,
              transform: `translateY(${(1 - focusP) * 12}px)`,
            }}
          >
            {spec.quote}
          </div>
        ) : null}

        <div
          style={{
            marginTop: 10,
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 500,
            fontSize: 22,
            lineHeight: 1.3,
            color: c.muted,
            opacity: creditP,
          }}
        >
          {spec.credit}
        </div>

        <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(28)} style={{marginTop: 14}} />
        <Note text={spec.note} ctx={ctx} frame={frame} at={at(38)} style={{marginTop: 10}} />
      </div>
    </CardFrame>
  );
};
