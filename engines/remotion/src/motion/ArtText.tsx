// 艺术字贴图：令牌字体栈 + accent 色，代码层叠加，不烧进 PNG（架构 §4.4）。
// 内置安全区裁剪：避开左上栏目标签、右下「记」印章、底部字幕带；AI 标识只在 Opening，
// 逐句分镜不出现，故本组件不额外避让 AI 标识位。来源只在片尾卡，不受影响。
// 全部帧驱动：opacity/位移/尺度线性收敛，无 CSS animation / spring 回弹。
import React from 'react';
import {interpolate} from 'remotion';
import {CANVAS, getTheme, SAFE} from '../../../../shared/vi/tokens';
import type {Point} from './emphasis';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

// 排除带之外的安全区：x 避开左栏目标与右印章，y 避开字幕带并留出标题呼吸区。
const SAFE_X_MIN = SAFE.left + 40;
const SAFE_X_MAX = CANVAS.w - SAFE.right - 40;
const SAFE_Y_MIN = 620;
const SAFE_Y_MAX = 1450;

/** 若 at 落入排除带则夹到安全区，保证艺术字不压字幕/栏目标/印章。 */
export const clampToSafeRegion = (at: Point): Point => ({
  x: Math.min(SAFE_X_MAX, Math.max(SAFE_X_MIN, at.x)),
  y: Math.min(SAFE_Y_MAX, Math.max(SAFE_Y_MIN, at.y)),
});

export type ArtTextProps = {
  text: string;
  at: Point;
  style: 'brush' | 'seal';
  theme: string;
  localFrame: number;
  startFrame: number;
  durationFrames: number;
};

export const ArtText: React.FC<ArtTextProps> = ({
  text, at, style, theme, localFrame, startFrame, durationFrames,
}) => {
  const t = getTheme(theme);
  const safe = clampToSafeRegion(at);
  const p = clamp01((localFrame - startFrame) / Math.max(1, durationFrames));
  if (p <= 0) return null;
  // 线性落定，不弹跳：位移 12px→0，尺度 0.96→1。
  const opacity = interpolate(p, [0, 1], [0, 1], clamp);
  const dy = (1 - p) * 12;
  const scale = 0.96 + 0.04 * p;
  // 方印内按字数收敛字号：两字必须同行完整可读，不能换行裁切（QA Bug2）。
  const charCount = Math.max(1, Array.from(text).length);
  const sealSide = 86;
  const sealFontSize = Math.min(78, Math.floor((sealSide * 0.86) / charCount));
  const fontSize = style === 'seal' ? sealFontSize : 92;

  if (style === 'seal') {
    const side = sealSide;
    return (
      <div
        style={{
          position: 'absolute',
          left: safe.x,
          top: safe.y,
          width: side,
          height: side,
          marginLeft: -side / 2,
          marginTop: -side / 2,
          backgroundColor: t.colors.accent,
          color: t.colors.ground,
          borderRadius: Math.max(4, Math.round(side * 0.08)),
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: t.fonts.title.stack,
          fontWeight: t.fonts.title.weight,
          fontSize,
          lineHeight: 1,
          whiteSpace: 'nowrap',
          letterSpacing: '-0.02em',
          transform: `translateY(${dy}px) rotate(-6deg) scale(${scale})`,
          opacity,
          pointerEvents: 'none',
        }}
      >
        {text}
      </div>
    );
  }

  return (
    <div
      style={{
        position: 'absolute',
        left: safe.x,
        top: safe.y,
        fontFamily: t.fonts.title.stack,
        fontWeight: t.fonts.title.weight,
        fontSize,
        lineHeight: 1.1,
        color: t.colors.accent,
        whiteSpace: 'nowrap',
        textShadow: `0 2px 0 ${t.colors.ground}, 0 0 18px ${t.colors.ground}`,
        WebkitTextStroke: `1px ${t.colors.ground}`,
        transform: `translate(-50%, -50%) translateY(${dy}px) rotate(-3deg) scale(${scale})`,
        opacity,
        pointerEvents: 'none',
      }}
    >
      {text}
    </div>
  );
};
