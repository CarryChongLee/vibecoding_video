// 信息图解说版式共用小件：容器 / 标题 / 小标 / 短语 chip / 脚注。
// 只读 ctx.palette / getTheme 令牌；尺寸沿用竖屏参考框（1080×1920）的像素；
// 动效全部由 frame 经 reveal 推导，无 CSS 动画/定时器/随机数。
import React from 'react';
import type {CSSProperties, ReactNode} from 'react';
import {getTheme} from '../../../../shared/vi/tokens';
import type {StageContext} from './box';
import {alpha} from './palette';
import {reveal} from './curve';

/** 纸笺卡片底：浅/深主题由 palette 派生（paper 现值不变）。 */
export const panelStyle = (ctx: StageContext, emphasis = false): CSSProperties => {
  const p = ctx.palette;
  return {
    boxSizing: 'border-box',
    borderRadius: 22,
    border: `1.5px solid ${emphasis ? alpha(p.accent, '66') : p.panelBorder}`,
    backgroundColor: p.panelBg,
    boxShadow: p.shadow,
  };
};

/** 主视觉容器：填满模板给的 contentBox，竖向居中。 */
export const CardFrame: React.FC<{ctx: StageContext; children: ReactNode; style?: CSSProperties}> = ({
  ctx,
  children,
  style,
}) => (
  <div
    style={{
      width: '100%',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      ...style,
    }}
  >
    {children}
  </div>
);

/** 版式标题：朱砂竖条 + 主题 title 字体（paper=马善政楷书）。 */
export const Title: React.FC<{
  text: string;
  ctx: StageContext;
  p: number;
  size?: number;
  style?: CSSProperties;
}> = ({text, ctx, p, size = 76, style}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        opacity: p,
        transform: `translateY(${(1 - p) * 16}px)`,
        ...style,
      }}
    >
      <span style={{display: 'block', width: 10, height: Math.round(size * 0.74), backgroundColor: c.accent, flexShrink: 0}} />
      <span
        style={{
          fontFamily: t.fonts.title.stack,
          fontWeight: t.fonts.title.weight,
          fontSize: size,
          lineHeight: 1.1,
          letterSpacing: '0.02em',
          color: c.ink,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </span>
    </div>
  );
};

/** 小标：朱砂短横 + 朱砂小字（如「现在 · 宜昌」）。 */
export const Kicker: React.FC<{
  text: string;
  ctx: StageContext;
  p: number;
  style?: CSSProperties;
}> = ({text, ctx, p, style}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
        ...style,
      }}
    >
      <span style={{display: 'block', width: 44, height: 6, backgroundColor: c.accent, flexShrink: 0}} />
      <span
        style={{
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 700,
          fontSize: 36,
          letterSpacing: '0.14em',
          lineHeight: 1,
          color: c.accent,
          whiteSpace: 'nowrap',
        }}
      >
        {text}
      </span>
    </div>
  );
};

/** 短语 chip：卡片底 + 细边 + 朱砂点，按帧弹出。 */
export const Chip: React.FC<{text: string; ctx: StageContext; frame: number; at: number}> = ({
  text,
  ctx,
  frame,
  at,
}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const p = ctx.palette;
  const rp = reveal(frame, at, 12);
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 14,
        padding: '16px 32px',
        borderRadius: 999,
        border: `1.5px solid ${p.chipBorder}`,
        backgroundColor: p.chipBg,
        fontFamily: t.fonts.subtitle.stack,
        fontWeight: 700,
        fontSize: 38,
        letterSpacing: '0.05em',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        color: c.ink,
        opacity: frame >= at ? rp : 0,
        transform: `scale(${0.92 + 0.08 * rp})`,
        transformOrigin: 'left center',
      }}
    >
      <span style={{display: 'block', width: 10, height: 10, backgroundColor: c.accent, flexShrink: 0}} />
      {text}
    </div>
  );
};

/** chips 行：按 at 起逐枚弹出（间隔 10 帧）；空数组不占位。 */
export const ChipRow: React.FC<{
  chips?: string[];
  ctx: StageContext;
  frame: number;
  at: number;
  style?: CSSProperties;
}> = ({chips, ctx, frame, at, style}) => {
  if (!chips || chips.length === 0) {
    return null;
  }
  return (
    <div style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 28, rowGap: 20, ...style}}>
      {chips.map((text, i) => (
        <Chip key={`${i}-${text}`} text={text} ctx={ctx} frame={frame} at={at + i * 10} />
      ))}
    </div>
  );
};

/** 脚注 note：茶灰小字 + 短横线，左对齐；空文本不占位。 */
export const Note: React.FC<{
  text?: string;
  ctx: StageContext;
  frame: number;
  at: number;
  style?: CSSProperties;
}> = ({text, ctx, frame, at, style}) => {
  if (!text) {
    return null;
  }
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const rp = reveal(frame, at, 12);
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: 14,
        opacity: rp,
        transform: `translateY(${(1 - rp) * 10}px)`,
        ...style,
      }}
    >
      <span
        style={{
          display: 'block',
          width: 26,
          height: 3,
          marginTop: 17,
          backgroundColor: c.muted,
          opacity: 0.65,
          flexShrink: 0,
        }}
      />
      <span
        style={{
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 500,
          fontSize: 28,
          lineHeight: 1.45,
          letterSpacing: '0.03em',
          color: c.muted,
        }}
      >
        {text}
      </span>
    </div>
  );
};
