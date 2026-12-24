// 信息图解说样片 · 共用小件：角标 / 脚注 / 字幕胶囊 / 短语 chip。
// 色值字体只读 getTheme(theme) 令牌；中性透明黑/白仅用于投影与卡片底。
import React from 'react';
import {interpolate} from 'remotion';
import {FONT_STACKS, getTheme} from '../../../../../shared/vi/tokens';
import {reveal} from './motion';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 给 6 位 hex 令牌追加 alpha（#RRGGBB + AA）。 */
export const alpha = (hex: string, hexAlpha: string): string => `${hex}${hexAlpha}`;

/** 等宽标注字体：优先主题的 label 字体，缺失时回落到共享等宽栈。 */
export const monoStack = (theme: string): string => {
  const t = getTheme(theme);
  return t.fonts.label ? t.fonts.label.stack : FONT_STACKS.mono;
};

/** 顶部左上角常驻小标（如「信息图解说 · SAMPLE」）。 */
export const SampleTag: React.FC<{text: string; theme: string; frame: number}> = ({text, theme, frame}) => {
  const t = getTheme(theme);
  const isLight = theme === 'minimal';
  const p = reveal(frame, 0, 8);
  return (
    <div
      style={{
        position: 'absolute',
        left: 80,
        top: 60,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 12,
        padding: '9px 16px',
        borderRadius: 6,
        border: `1px solid ${isLight ? alpha(t.colors.ink, '26') : alpha(t.colors.accent, '59')}`,
        backgroundColor: isLight ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0.35)',
        fontFamily: monoStack(theme),
        fontSize: 24,
        fontWeight: 700,
        letterSpacing: '0.16em',
        lineHeight: 1,
        color: isLight ? t.colors.muted : t.colors.accent,
        opacity: p,
        transform: `translateY(${(1 - p) * 10}px)`,
      }}
    >
      <span style={{display: 'block', width: 8, height: 8, backgroundColor: t.colors.accent}} />
      {text}
    </div>
  );
};

/** 底部左下小字（示意内容 / 非真实数据声明），避开居中字幕胶囊。 */
export const Footnote: React.FC<{text: string; theme: string; frame: number; inAt?: number}> = ({
  text,
  theme,
  frame,
  inAt = 16,
}) => {
  const t = getTheme(theme);
  const p = reveal(frame, inAt, 10);
  return (
    <div
      style={{
        position: 'absolute',
        left: 80,
        bottom: 76,
        fontFamily: monoStack(theme),
        fontSize: 22,
        fontWeight: 700,
        letterSpacing: '0.1em',
        lineHeight: 1,
        color: t.colors.muted,
        opacity: p,
        transform: `translateY(${(1 - p) * 8}px)`,
      }}
    >
      {text}
    </div>
  );
};

/** 底部居中胶囊字幕：theme.minimal 用黑底白字，theme.terminal 用夜黑底 + 荧光左边线。 */
export const CaptionPill: React.FC<{
  text: string;
  theme: string;
  frame: number;
  inAt?: number;
  outAt?: number;
}> = ({text, theme, frame, inAt = 8, outAt}) => {
  const t = getTheme(theme);
  const isLight = theme === 'minimal';
  const inP = reveal(frame, inAt, 10);
  const outP = outAt === undefined ? 1 : interpolate(frame, [outAt, outAt + 8], [1, 0], CLAMP);
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 72,
        display: 'flex',
        justifyContent: 'center',
        opacity: inP * outP,
        transform: `translateY(${(1 - inP) * 14}px)`,
      }}
    >
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 16,
          padding: '14px 38px 14px 26px',
          borderRadius: 999,
          whiteSpace: 'nowrap',
          backgroundColor: isLight ? t.colors.ink : 'rgba(0,0,0,0.92)',
          border: isLight ? '1px solid rgba(0,0,0,0)' : `1px solid ${alpha(t.colors.ink, '26')}`,
          boxShadow: isLight ? '0 12px 30px rgba(0,0,0,0.22)' : '0 14px 32px rgba(0,0,0,0.5)',
          color: isLight ? t.colors.ground : t.colors.ink,
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 700,
          fontSize: 40,
          letterSpacing: '0.02em',
          lineHeight: 1,
        }}
      >
        <span style={{display: 'block', width: 6, height: 30, borderRadius: 3, backgroundColor: t.colors.accent}} />
        {text}
      </div>
    </div>
  );
};

/** 黑底短语 chip：按 at 帧弹出（scale 0.86→1 + 淡入）。 */
export const PhraseChip: React.FC<{text: string; theme: string; frame: number; at: number}> = ({
  text,
  theme,
  frame,
  at,
}) => {
  const t = getTheme(theme);
  const p = reveal(frame, at, 14);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        padding: '14px 34px',
        borderRadius: 999,
        backgroundColor: 'rgba(0,0,0,0.92)',
        border: `1.5px solid ${alpha(t.colors.accent, '80')}`,
        fontFamily: t.fonts.subtitle.stack,
        fontWeight: 700,
        fontSize: 34,
        letterSpacing: '0.06em',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        color: t.colors.ink,
        opacity: frame >= at ? p : 0,
        transform: `scale(${0.86 + 0.14 * p})`,
      }}
    >
      <span style={{display: 'block', width: 10, height: 10, backgroundColor: t.colors.accent}} />
      {text}
    </div>
  );
};
