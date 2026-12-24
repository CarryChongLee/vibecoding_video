// 版式 C · 文档原话高亮 + 荧光 chip（terminal 深色，localFrame 0–120）。
// 居中白卡：日期 chip + 标题 + 衬线英文引文（示意文本，非真实引文）；
// 两段文字用 clip-path inset 从左侧擦出荧光薄荷底（文字在高亮底上变深）；
// 卡下两枚黑底 chip 依次弹出。
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {FONT_STACKS, getTheme} from '../../../../../shared/vi/tokens';
import type {DocHighlightData, DocSegment} from './sceneData';
import {progress, reveal} from './motion';
import {alpha, monoStack, PhraseChip} from './primitives';

const CARD_LEFT = 210;
const CARD_TOP = 120;
const CARD_W = 1500;
const CARD_H = 640;

/** 高亮擦除时长（帧）：clip-path 从右向左收回 100%→0。 */
const MARK_WIPE_FRAMES = 16;

const DocWord: React.FC<{
  segment: DocSegment;
  frame: number;
  paperInk: string;
  accent: string;
}> = ({segment, frame, paperInk, accent}) => {
  if (!segment.mark) {
    return <span>{segment.text}</span>;
  }
  const markP = progress(frame, segment.mark.at, segment.mark.at + MARK_WIPE_FRAMES);
  const hidden = `${Math.round((1 - markP) * 1000) / 10}%`;
  const clip = `inset(0 ${hidden} 0 0)`;
  return (
    <span style={{position: 'relative', display: 'inline-block', color: paperInk, fontWeight: 700}}>
      {/* 荧光底：clip-path 从左向右擦出 */}
      <span
        style={{
          position: 'absolute',
          left: '-0.05em',
          right: '-0.05em',
          top: '0.1em',
          bottom: '0.12em',
          borderRadius: 4,
          backgroundColor: accent,
          clipPath: clip,
          WebkitClipPath: clip,
        }}
      />
      <span style={{position: 'relative'}}>{segment.text}</span>
    </span>
  );
};

export const DocHighlight: React.FC<{
  data: DocHighlightData;
  theme: string;
  frame: number;
}> = ({data, theme, frame}) => {
  const t = getTheme(theme);
  const c = t.colors;
  // 深底主题的 ground（近黑）在这里当「白卡上的墨色」用，仍是令牌派生。
  const paperInk = c.ground;

  // 白卡主体入场预卷 8 帧：localFrame 0 时卡片已可见，避免纯背景空帧；
  // 卡头 / 正文 / 两处高亮 / chip 的出场帧（8 / 14 / 20·50 / 68·84）不变。
  const cardP = reveal(frame, data.at.card - 8, 18);
  const titleP = reveal(frame, data.at.title, 16);
  const bodyP = reveal(frame, data.at.body, 16);

  return (
    <AbsoluteFill
      style={{
        backgroundColor: c.ground,
        backgroundImage: `radial-gradient(circle at 50% 10%, ${alpha(c.accent, '12')} 0%, rgba(0,0,0,0) 56%)`,
      }}
    >
      {/* 文档卡：中性白底 + 投影 */}
      <div
        style={{
          position: 'absolute',
          left: CARD_LEFT,
          top: CARD_TOP,
          width: CARD_W,
          height: CARD_H,
          boxSizing: 'border-box',
          padding: '56px 76px',
          borderRadius: 20,
          backgroundColor: 'rgba(255,255,255,0.97)',
          boxShadow: '0 40px 90px rgba(0,0,0,0.55)',
          opacity: cardP,
          transform: `translateY(${(1 - cardP) * 36}px)`,
        }}
      >
        {/* 卡头：日期黑 chip + 标题 */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 24,
            opacity: titleP,
            transform: `translateY(${(1 - titleP) * 12}px)`,
          }}
        >
          <div
            style={{
              padding: '9px 18px',
              borderRadius: 8,
              backgroundColor: paperInk,
              color: c.ink,
              fontFamily: monoStack(theme),
              fontSize: 28,
              fontWeight: 700,
              letterSpacing: '0.08em',
              lineHeight: 1,
              whiteSpace: 'nowrap',
            }}
          >
            {data.dateChip}
          </div>
          <div
            style={{
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 44,
              lineHeight: 1.1,
              letterSpacing: '0.02em',
              color: paperInk,
              whiteSpace: 'nowrap',
            }}
          >
            {data.title}
          </div>
        </div>
        <div style={{height: 2, backgroundColor: alpha(paperInk, '1F'), margin: '30px 0 34px'}} />

        {/* 衬线英文引文：两段荧光高亮 + 其余为浅墨 */}
        <div
          style={{
            fontFamily: FONT_STACKS.serif,
            fontSize: 54,
            fontWeight: 500,
            lineHeight: 1.5,
            letterSpacing: '0.005em',
            color: alpha(paperInk, 'B8'),
            opacity: bodyP,
            transform: `translateY(${(1 - bodyP) * 14}px)`,
          }}
        >
          {data.lines.map((line, lineIndex) => (
            <div key={lineIndex}>
              {line.map((segment, segIndex) => (
                <DocWord
                  key={`${lineIndex}-${segIndex}`}
                  segment={segment}
                  frame={frame}
                  paperInk={paperInk}
                  accent={c.accent}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* 卡下两枚黑底 chip：依次弹出 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: CARD_TOP + CARD_H + 36,
          display: 'flex',
          justifyContent: 'center',
          gap: 40,
        }}
      >
        {data.chips.map((chip) => (
          <PhraseChip key={chip.text} text={chip.text} theme={theme} frame={frame} at={chip.at} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
