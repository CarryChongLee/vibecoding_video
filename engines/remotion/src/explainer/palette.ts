// 颜色派生唯一入口：所有 layout 只读 ctx.palette，不写死 hex。
// 令牌来自 shared/vi/themes.json（经 getTheme）；极少量的中性 rgba 仅用于卡片底/投影。
import {FONT_STACKS, getTheme} from '../../../../shared/vi/tokens';

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** 给 6 位 hex 追加 alpha（#RRGGBB + AA）。 */
export const alpha = (hex: string, hexAlpha: string): string => `${hex}${hexAlpha}`;

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((x) => x + x).join('') : h.slice(0, 6);
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
};

const toHex = (n: number): string => Math.round(clamp01(n / 255) * 255).toString(16).padStart(2, '0');

/** sRGB 相对亮度（0..1），用于判定主题明暗。 */
export const luminance = (hex: string): number => {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const isDarkTheme = (theme: string): boolean => luminance(getTheme(theme).colors.ground) < 0.5;

/** 两个 hex 令牌按 t 插值（只用于派生层次，不引入新色板）。 */
export const mix = (a: string, b: string, t: number): string => {
  const [ar, ag, ab] = hexToRgb(a);
  const [br, bg, bb] = hexToRgb(b);
  const k = clamp01(t);
  return `#${toHex(ar + (br - ar) * k)}${toHex(ag + (bg - ag) * k)}${toHex(ab + (bb - ab) * k)}`;
};

export type Palette = {
  ground: string;
  ink: string;
  accent: string;
  muted: string;
  dark: boolean;
  panelBg: string;
  panelBorder: string;
  chipBg: string;
  chipBorder: string;
  softInk: string;
  hairline: string;
  shadow: string;
};

/** 由 theme 字符串派生一套完整版式调色板：色相全部来自令牌，只有中性黑白灰。 */
export const paletteOf = (theme: string): Palette => {
  const t = getTheme(theme);
  const c = t.colors;
  const dark = isDarkTheme(theme);
  return {
    ground: c.ground,
    ink: c.ink,
    accent: c.accent,
    muted: c.muted,
    dark,
    // paper(lum>0.5) 保持原实现数值不变；深色主题是可读的低对比面板。
    panelBg: dark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.52)',
    panelBorder: alpha(c.ink, '2E'),
    chipBg: dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.55)',
    chipBorder: alpha(c.ink, '33'),
    softInk: alpha(c.ink, 'B8'),
    hairline: alpha(c.ink, '26'),
    shadow: dark ? '0 22px 50px rgba(0,0,0,0.45)' : '0 16px 44px rgba(0,0,0,0.10)',
  };
};

/** 等宽标注字体：主题有 label 字体则用 label，否则回落到共享等宽栈。 */
export const monoStack = (theme: string): string => {
  const t = getTheme(theme);
  return t.fonts.label ? t.fonts.label.stack : FONT_STACKS.mono;
};
