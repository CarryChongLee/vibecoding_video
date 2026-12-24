// 封面（still，供 2x 导出 2160×3840）：8–12 字论点大字 + 日期 + 数据来源小字。
// 纯 token 驱动：色值/字体只走 getTheme(theme)，isSkeleton 拦截骨架主题；无动效、无外部素材。
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {CANVAS, SAFE, getTheme, isSkeleton} from '../../../../../shared/vi/tokens';
import type {RecapCoverProps} from '../../types';

export const RecapCover: React.FC<RecapCoverProps> = (props) => {
  const t = getTheme(props.theme);

  if (isSkeleton(props.theme)) {
    throw new Error(`recap 封面不能渲染骨架主题：${props.theme}`);
  }

  const c = t.colors;
  const titleFont = t.fonts.title.stack;
  const subFont = t.fonts.subtitle.stack;
  const headline = props.cover?.headline || '收盘复盘';
  // 按字数收敛字号，保证 8–12 字标题在左右安全区内单行显示。
  const headlineSize = Math.max(64, Math.min(
    120,
    Math.floor((CANVAS.w - SAFE.left - SAFE.right) / (Math.max(1, Array.from(headline).length) * 1.02)),
  ));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: c.ground,
        color: c.ink,
        fontFamily: subFont,
      }}
    >
      {/* 顶部琥珀条（token 强调色，与正片同一套 VI） */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: CANVAS.w,
          height: 14,
          backgroundColor: c.accent,
        }}
      />

      {/* 项目条 */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top,
          left: SAFE.left,
          fontFamily: subFont,
          fontWeight: t.fonts.subtitle.weight,
          fontSize: 32,
          letterSpacing: '.1em',
          color: c.muted,
        }}
      >
        {props.brand} · 收盘复盘
      </div>

      {/* 中央 3:4 区的大标题（8–12 字，覆盖 8~12 字，字多自动收敛） */}
      <div
        style={{
          position: 'absolute',
          top: 640,
          left: SAFE.left,
          width: CANVAS.w - SAFE.left - SAFE.right,
          textAlign: 'center',
          fontFamily: titleFont,
          fontWeight: t.fonts.title.weight,
          fontSize: headlineSize,
          lineHeight: 1.2,
          letterSpacing: '.02em',
          color: c.ink,
        }}
      >
        {headline}
      </div>

      {/* 强调短线：token 强调色，不用涨跌语义色 */}
      <div
        style={{
          position: 'absolute',
          top: 980,
          left: (CANVAS.w - 160) / 2,
          width: 160,
          height: 6,
          backgroundColor: c.accent,
        }}
      />

      {/* 日期标签 */}
      <div
        style={{
          position: 'absolute',
          top: 1040,
          left: 0,
          width: CANVAS.w,
          textAlign: 'center',
          fontFamily: subFont,
          fontSize: 44,
          color: c.accent,
          letterSpacing: '.08em',
        }}
      >
        {props.cover?.dateLabel || props.date}
      </div>

      {/* 数据来源小字（数字/事实带来源，封面也一样） */}
      <div
        style={{
          position: 'absolute',
          bottom: 180,
          left: SAFE.left,
          width: CANVAS.w - SAFE.left - SAFE.right,
          textAlign: 'center',
          fontFamily: subFont,
          fontSize: 24,
          lineHeight: 1.5,
          color: c.muted,
        }}
      >
        {props.cover?.sourceNote || props.framing?.sourceCard || ''}
      </div>
    </AbsoluteFill>
  );
};
