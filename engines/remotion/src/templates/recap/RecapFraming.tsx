// 装帧层（代码叠加，不交给生成图）：项目条/期号、AI 标识（按开关）、片尾资料卡、免责小字。
// 颜色/字体只走 getTheme(theme)；动效只用帧号 interpolate（fadeIn），不用 CSS 过渡/关键帧动画。
import React from 'react';
import {CANVAS, SAFE, getTheme, isSkeleton} from '../../../../../shared/vi/tokens';
import {fadeIn} from '../../motion';
import type {FramingMeta} from '../../types';

export type RecapFramingProps = {
  theme: string;
  framing: FramingMeta;
  frame: number;
  endFrame: number;
};

export const RecapFraming: React.FC<RecapFramingProps> = ({theme, framing, frame, endFrame}) => {
  const t = getTheme(theme);

  if (isSkeleton(theme)) {
    throw new Error(`recap 装帧层不能渲染骨架主题：${theme}`);
  }

  const c = t.colors;
  const subFont = t.fonts.subtitle.stack;
  // 片尾资料卡：最后 60 帧内由帧号淡入（无循环、无定时器）
  const cardOpacity = fadeIn(frame, Math.max(0, endFrame - 60), 12);

  return (
    <>
      {/* 左上项目条（token 强调色细条 + 品牌文字，全片每帧在位） */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top,
          left: SAFE.left,
          fontFamily: subFont,
          fontWeight: t.fonts.subtitle.weight,
          fontSize: 30,
          letterSpacing: '.1em',
          color: c.ink,
          backgroundColor: c.ground,
          borderLeft: `6px solid ${c.accent}`,
          padding: '6px 14px',
        }}
      >
        {framing.projectBar}
      </div>

      {/* 期号：第二行，次要色 */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top + 62,
          left: SAFE.left,
          fontFamily: subFont,
          fontSize: 26,
          letterSpacing: '.08em',
          color: c.muted,
        }}
      >
        {framing.episodeLabel}
      </div>

      {/* 免责小字：按用户三段式要求贴画布最左下角，窄宽度不横跨全宽；
          bottom=44 落在靠下字幕（bottom=200）下方，垂直不重叠、不出画布 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          bottom: 44,
          fontFamily: subFont,
          fontSize: 24,
          color: c.muted,
        }}
      >
        {framing.disclaimer}
      </div>

      {/* 片尾资料卡：最后 60 帧淡入（来源一次给全；帧号驱动，不循环）。
          top 从 CANVAS.h-260 上移到 CANVAS.h-190，落在靠下字幕与左下声明之间，避免压字幕 */}
      {cardOpacity > 0 ? (
        <div
          style={{
            position: 'absolute',
            top: CANVAS.h - 190,
            left: SAFE.left,
            width: CANVAS.w - SAFE.left - SAFE.right,
            borderTop: `2px solid ${c.accent}`,
            paddingTop: 16,
            fontFamily: subFont,
            fontSize: 24,
            lineHeight: 1.5,
            color: c.muted,
            opacity: cardOpacity,
          }}
        >
          {framing.sourceCard}
        </div>
      ) : null}

      {/* AI 标识：仅 aiMark=true 时右下角一次（Q7 默认 false；真人录音不勾 AIGC）。
          ≥54px、≥2s 由全片每帧在位保证；开关预留，勾选时改 props 一个字段即可。 */}
      {framing.aiMark ? (
        <div
          style={{
            position: 'absolute',
            right: SAFE.right,
            bottom: 60,
            fontFamily: subFont,
            fontWeight: t.fonts.subtitle.weight,
            fontSize: 54,
            color: c.ink,
            backgroundColor: c.ground,
            padding: '8px 18px',
          }}
        >
          {framing.aiMarkText || '人工智能生成合成'}
        </div>
      ) : null}
    </>
  );
};
