// 纸笺 VI 装帧原语（对齐《短视频频道 VI 手册 v2》方案 B）：
// 「记」字朱砂方印（旋转 -6°）、封面上下双细线、朱砂实心栏目标签。
// 色值/字体一律 getTheme(theme)，组件内不写死；入场由 useCurrentFrame 驱动，无 CSS animation。
import React from 'react';
import {interpolate, useCurrentFrame} from 'remotion';
import {getTheme} from '../../../../shared/vi/tokens';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

// 「记」字朱砂印章：朱砂底 + 米白字 + 微旋转 -6°，手册每屏最多一枚。
export const PaperSeal: React.FC<{
  theme: string;
  size?: number;
  delay?: number;
  style?: React.CSSProperties;
}> = ({theme, size = 88, delay = 0, style}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const p = interpolate(f, [delay, delay + 8], [0, 1], clamp);
  return (
    <div
      style={{
        width: size,
        height: size,
        backgroundColor: t.colors.accent,
        color: t.colors.ground,
        borderRadius: Math.max(4, Math.round(size * 0.08)),
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: t.fonts.title.stack,
        fontWeight: t.fonts.title.weight,
        fontSize: Math.round(size * 0.62),
        lineHeight: 1,
        transform: `rotate(-6deg) scale(${p})`,
        opacity: p,
        flexShrink: 0,
        ...style,
      }}
    >
      记
    </div>
  );
};

// 上下双细线：手册封面记忆点，两条 2px 墨线夹一条窄缝。
export const PaperDoubleRule: React.FC<{
  theme: string;
  width: number;
  delay?: number;
  style?: React.CSSProperties;
}> = ({theme, width, delay = 0, style}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const p = interpolate(f, [delay, delay + 8], [0, width], clamp);
  return (
    <div
      style={{
        width: p,
        height: 6,
        borderTop: `2px solid ${t.colors.ink}`,
        borderBottom: `2px solid ${t.colors.ink}`,
        ...style,
      }}
    />
  );
};

// 朱砂实心栏目标签：左上常驻，朱砂底 + 米白字。
export const PaperColumnTag: React.FC<{
  text: string;
  theme: string;
  delay?: number;
  style?: React.CSSProperties;
}> = ({text, theme, delay = 0, style}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const p = interpolate(f, [delay, delay + 6], [0, 1], clamp);
  return (
    <div
      style={{
        display: 'inline-block',
        backgroundColor: t.colors.accent,
        color: t.colors.ground,
        fontFamily: t.fonts.subtitle.stack,
        fontWeight: 700,
        fontSize: 26,
        letterSpacing: '.08em',
        padding: '6px 14px',
        borderRadius: 2,
        opacity: p,
        ...style,
      }}
    >
      {text}
    </div>
  );
};
