// 版式 B · 时间轴 + 照片卡（minimal 白底，localFrame 0–120）。
// 左：超大年份 1993；右：圆角照片卡（代码绘制的示意画面，无外部图片）；
// 下：水平时间轴 SVG 描线（strokeDasharray/offset）+ 刻度节点，节点按 at 帧依次点亮。
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {TimelinePhotoCardData} from './sceneData';
import {progress, reveal} from './motion';
import {alpha, monoStack} from './primitives';

const LINE_Y = 700;
const LINE_X0 = 140;
const LINE_X1 = 1780;
const LINE_LEN = LINE_X1 - LINE_X0;

const CARD_LEFT = 1180;
const CARD_TOP = 152;
const CARD_W = 580;
const CARD_H = 400;

/** 示意画面：白底 + 克莱因蓝光晕天空 + 地平线 + 路 + 招牌 + 体块建筑（纯 SVG，不引外部图片）。 */
const RoadIllustration: React.FC<{theme: string}> = ({theme}) => {
  const c = getTheme(theme).colors;
  return (
    <svg viewBox="0 0 580 400" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="explainer-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.accent} stopOpacity={0.24} />
          <stop offset="100%" stopColor={c.accent} stopOpacity={0} />
        </linearGradient>
      </defs>
      <rect x={0} y={0} width={580} height={400} fill={c.ground} />
      <rect x={0} y={0} width={580} height={400} fill="url(#explainer-sky)" />
      <circle cx={452} cy={94} r={54} fill={c.accent} fillOpacity={0.92} />
      {/* 体块建筑（低对比） */}
      <rect x={54} y={198} width={62} height={54} fill={c.ink} fillOpacity={0.08} />
      <rect x={122} y={166} width={46} height={86} fill={c.ink} fillOpacity={0.11} />
      <rect x={176} y={214} width={38} height={38} fill={c.ink} fillOpacity={0.06} />
      <rect x={470} y={186} width={54} height={66} fill={c.ink} fillOpacity={0.09} />
      <rect x={430} y={216} width={32} height={36} fill={c.ink} fillOpacity={0.06} />
      {/* 地平线 */}
      <line x1={0} y1={252} x2={580} y2={252} stroke={c.ink} strokeOpacity={0.16} strokeWidth={2} />
      {/* 路 */}
      <polygon points="292,252 316,252 424,400 148,400" fill={c.ink} fillOpacity={0.84} />
      <line
        x1={304}
        y1={256}
        x2={286}
        y2={398}
        stroke={c.ground}
        strokeWidth={6}
        strokeDasharray="14 18"
        strokeLinecap="round"
      />
      {/* 招牌：柱 + 牌 + 三行示意字 */}
      <rect x={166} y={200} width={9} height={52} fill={c.ink} fillOpacity={0.8} />
      <rect x={90} y={110} width={160} height={94} rx={10} fill={c.ink} />
      <rect x={110} y={132} width={88} height={11} rx={5} fill={c.ground} fillOpacity={0.92} />
      <rect x={110} y={154} width={118} height={11} rx={5} fill={c.ground} fillOpacity={0.55} />
      <rect x={110} y={176} width={64} height={11} rx={5} fill={c.accent} />
    </svg>
  );
};

export const TimelinePhotoCard: React.FC<{
  data: TimelinePhotoCardData;
  theme: string;
  frame: number;
}> = ({data, theme, frame}) => {
  const t = getTheme(theme);
  const c = t.colors;

  // 小标 / 年份主体入场预卷：localFrame 0 时「1993」已在位，避免场景首帧白屏；
  // 说明 / 卡片 / 描线 / 刻度的出场帧（+14 / 18 / 8–26 / 26·34·46）不变。
  const kickerP = reveal(frame, data.at.year - 6, 12);
  const yearP = reveal(frame, data.at.year - 8, 18);
  const subP = reveal(frame, data.at.year + 14, 16);
  const cardP = reveal(frame, data.at.card, 22);
  const lineP = progress(frame, data.at.lineStart, data.at.lineEnd);
  const headX = LINE_X0 + LINE_LEN * lineP;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground}}>
      {/* 左侧：小标 + 超大年份 + 说明 */}
      <div
        style={{
          position: 'absolute',
          left: 140,
          top: 148,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          opacity: kickerP,
          transform: `translateY(${(1 - kickerP) * 10}px)`,
        }}
      >
        <span style={{display: 'block', width: 36, height: 6, backgroundColor: c.accent}} />
        <span
          style={{
            fontFamily: monoStack(theme),
            fontSize: 28,
            fontWeight: 700,
            letterSpacing: '0.22em',
            lineHeight: 1,
            color: c.accent,
          }}
        >
          {data.kicker}
        </span>
      </div>
      <div
        style={{
          position: 'absolute',
          left: 132,
          top: 196,
          fontFamily: t.fonts.title.stack,
          fontWeight: t.fonts.title.weight,
          fontSize: 220,
          lineHeight: 1,
          letterSpacing: '-0.02em',
          color: c.ink,
          opacity: yearP,
          transform: `translateY(${(1 - yearP) * 36}px)`,
        }}
      >
        {data.year}
      </div>
      <div
        style={{
          position: 'absolute',
          left: 140,
          top: 436,
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 500,
          fontSize: 42,
          lineHeight: 1.2,
          letterSpacing: '0.02em',
          color: c.ink,
          opacity: subP * 0.62,
          transform: `translateY(${(1 - subP) * 14}px)`,
        }}
      >
        {data.sub}
      </div>

      {/* 右侧：圆角照片卡（示意画面由代码绘制，不引外部图片） */}
      <div
        style={{
          position: 'absolute',
          left: CARD_LEFT,
          top: CARD_TOP,
          width: CARD_W,
          height: CARD_H,
          borderRadius: 24,
          overflow: 'hidden',
          boxSizing: 'border-box',
          backgroundColor: c.ground,
          border: `1px solid ${alpha(c.ink, '14')}`,
          boxShadow: '0 26px 60px rgba(0,0,0,0.16)',
          opacity: cardP,
          transform: `translateY(${(1 - cardP) * 46}px)`,
        }}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            right: 0,
            bottom: 0,
            transform: `scale(${1.04 - 0.04 * cardP})`,
          }}
        >
          <RoadIllustration theme={theme} />
        </div>
        <div
          style={{
            position: 'absolute',
            left: 18,
            top: 18,
            padding: '6px 12px',
            borderRadius: 8,
            backgroundColor: c.ink,
            color: c.ground,
            fontFamily: monoStack(theme),
            fontSize: 22,
            fontWeight: 700,
            letterSpacing: '0.08em',
            lineHeight: 1,
          }}
        >
          {data.cardTag}
        </div>
      </div>

      {/* 水平时间轴：基底细线 + 描线进度 + 描线亮头 + 刻度节点 */}
      <svg
        width={1920}
        height={1080}
        viewBox="0 0 1920 1080"
        style={{position: 'absolute', left: 0, top: 0}}
      >
        <line x1={LINE_X0} y1={LINE_Y} x2={LINE_X1} y2={LINE_Y} stroke={c.ink} strokeOpacity={0.14} strokeWidth={2} />
        {lineP > 0 ? (
          <line
            x1={LINE_X0}
            y1={LINE_Y}
            x2={LINE_X1}
            y2={LINE_Y}
            stroke={c.ink}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={LINE_LEN}
            strokeDashoffset={LINE_LEN * (1 - lineP)}
          />
        ) : null}
        {lineP > 0 && lineP < 1 ? <circle cx={headX} cy={LINE_Y} r={10} fill={c.accent} /> : null}
        {data.ticks.map((tick) => {
          const nodeP = reveal(frame, tick.at, 14);
          const x = LINE_X0 + LINE_LEN * tick.pos;
          const isLast = tick.pos >= 0.999;
          if (frame < tick.at) {
            return null;
          }
          return (
            <g key={tick.label} opacity={nodeP}>
              <circle cx={x} cy={LINE_Y} r={11 * (0.4 + 0.6 * nodeP)} fill={isLast ? c.accent : c.ink} />
              {isLast ? (
                <circle
                  cx={x}
                  cy={LINE_Y}
                  r={24}
                  fill="none"
                  stroke={c.accent}
                  strokeWidth={2}
                  strokeOpacity={0.45 * nodeP}
                />
              ) : null}
            </g>
          );
        })}
      </svg>

      {/* 刻度年份：首点左对齐、末点右对齐，避免越出安全边距 */}
      {data.ticks.map((tick) => {
        const labelP = reveal(frame, tick.at + 2, 14);
        const x = LINE_X0 + LINE_LEN * tick.pos;
        const isLast = tick.pos >= 0.999;
        const shift = isLast ? '-100%' : tick.pos <= 0.001 ? '0%' : '-50%';
        return (
          <div
            key={tick.label}
            style={{
              position: 'absolute',
              left: x,
              top: LINE_Y + 28,
              transform: `translateX(${shift}) translateY(${(1 - labelP) * 10}px)`,
              fontFamily: monoStack(theme),
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: '0.08em',
              lineHeight: 1,
              whiteSpace: 'nowrap',
              color: isLast ? c.accent : c.ink,
              opacity: labelP * (isLast ? 1 : 0.72),
            }}
          >
            {tick.label}
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
