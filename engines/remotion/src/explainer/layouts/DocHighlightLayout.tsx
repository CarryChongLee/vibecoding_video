// 版式 · 文档引文高亮（共享库；竖屏 paper 既有视觉保持像素等价）。
// 纸卡 → kicker/title → 衬线引文 → highlights 按顺序从左往右擦除（朱砂底 + 纸色反白字）→ chips → note。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {progress, reveal} from '../curve';
import {CardFrame, ChipRow, Note, panelStyle} from '../primitives';

export type DocHighlightProps = {spec: SpecOf<'docHighlight'>; ctx: StageContext};

const WIPE_FRAMES = 14;

export type QuoteSegment = {text: string; markIndex: number | null};

/** 引文分段：把 highlight 按出现顺序标成独立片段，其余文字保持原样。 */
export const splitQuoteByHighlights = (quote: string, highlights: string[]): QuoteSegment[] => {
  const marks = highlights.filter((h) => h.length > 0);
  const segments: QuoteSegment[] = [];
  let cursor = 0;
  let markIndex = 0;
  while (cursor < quote.length) {
    const mark = markIndex < marks.length ? marks[markIndex] : null;
    const found = mark === null ? -1 : quote.indexOf(mark, cursor);
    if (found < 0) {
      segments.push({text: quote.slice(cursor), markIndex: null});
      break;
    }
    if (found > cursor) {
      segments.push({text: quote.slice(cursor, found), markIndex: null});
    }
    segments.push({text: mark as string, markIndex});
    cursor = found + (mark as string).length;
    markIndex += 1;
  }
  return segments;
};

/**
 * 高亮片段：底层朱砂高亮块 + 墨字；上层同位置覆「朱砂底 + 纸色字」并用同一 clip-path 裁切。
 * 擦除时墨字被反白字原位盖住，不出现瞬切 / 半透明脏字。
 */
const MarkedWord: React.FC<{text: string; p: number; ctx: StageContext}> = ({text, p, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const hidden = `${Math.round((1 - p) * 1000) / 10}%`;
  const clip = `inset(0 ${hidden} 0 0)`;
  return (
    <span style={{position: 'relative', display: 'inline-block'}}>
      <span
        style={{
          position: 'absolute',
          left: '-0.04em',
          right: '-0.04em',
          top: '0.12em',
          bottom: '0.1em',
          borderRadius: 6,
          backgroundColor: c.accent,
          clipPath: clip,
          WebkitClipPath: clip,
        }}
      />
      <span style={{position: 'relative', color: c.ink}}>{text}</span>
      {p > 0 ? (
        <span
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            backgroundColor: c.accent,
            color: c.ground,
            clipPath: clip,
            WebkitClipPath: clip,
          }}
        >
          {text}
        </span>
      ) : null}
    </span>
  );
};

export const DocHighlightLayout: React.FC<DocHighlightProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const frame = ctx.localFrame;
  const at = ctx.at;

  const cardP = reveal(frame, -8, 18);
  const headP = reveal(frame, at(4), 12);
  const titleP = reveal(frame, at(8), 14);
  const ruleP = reveal(frame, at(10), 16);
  const bodyP = reveal(frame, at(12), 14);
  const segments = splitQuoteByHighlights(spec.quote, spec.highlights);
  const quoteSize = Array.from(spec.quote).length > 14 ? 76 : 88;
  const markAt = (index: number): number => at(18 + index * 10);

  return (
    <CardFrame ctx={ctx}>
      <div
        style={{
          ...panelStyle(ctx),
          padding: '56px 56px',
          opacity: cardP,
          transform: `translateY(${(1 - cardP) * 28}px)`,
        }}
      >
        {spec.kicker ? (
          <div style={{opacity: headP, transform: `translateY(${(1 - headP) * 12}px)`}}>
            <span
              style={{
                display: 'inline-block',
                padding: '8px 18px',
                borderRadius: 6,
                border: `1.5px solid ${c.accent}`,
                color: c.accent,
                fontFamily: t.fonts.subtitle.stack,
                fontWeight: 700,
                fontSize: 30,
                letterSpacing: '0.12em',
                lineHeight: 1,
                whiteSpace: 'nowrap',
              }}
            >
              {spec.kicker}
            </span>
          </div>
        ) : null}

        <div
          style={{
            marginTop: spec.kicker ? 24 : 0,
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 56,
            lineHeight: 1.2,
            letterSpacing: '0.01em',
            color: c.ink,
            opacity: titleP,
            transform: `translateY(${(1 - titleP) * 14}px)`,
          }}
        >
          {spec.title}
        </div>

        <div
          style={{
            margin: '30px 0 34px',
            height: 2,
            width: `${ruleP * 100}%`,
            backgroundColor: alpha(c.ink, '26'),
          }}
        />

        <div
          style={{
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: quoteSize,
            lineHeight: 1.5,
            letterSpacing: '0.01em',
            color: c.ink,
            opacity: bodyP,
            transform: `translateY(${(1 - bodyP) * 14}px)`,
          }}
        >
          {segments.map((seg, i) =>
            seg.markIndex === null ? (
              <span key={`seg-${i}`}>{seg.text}</span>
            ) : (
              <MarkedWord
                key={`seg-${i}`}
                text={seg.text}
                ctx={ctx}
                p={progress(frame, markAt(seg.markIndex), markAt(seg.markIndex) + WIPE_FRAMES)}
              />
            ),
          )}
        </div>
      </div>

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(30)} style={{marginTop: 44}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(42)} style={{marginTop: 38}} />
    </CardFrame>
  );
};
