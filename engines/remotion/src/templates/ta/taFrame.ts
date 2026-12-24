// ta 模板坐标层（纯函数 + 常量，无 React / Remotion 依赖，可单测）。
// 主视觉矩形与分区：全部像素坐标都在 1080x1920 画布内；安全区常量取 shared/vi/tokens（SAFE）。
import {getTheme} from '../../../../../shared/vi/tokens';
import type {TaBar} from './taTypes';

export type Px2 = {x: number; y: number};
export type PriceScale = {priceMin: number; priceMax: number};
export type Rect = {x: number; y: number; w: number; h: number};

/** 主视觉矩形（示意段与回放段共用）。底边 y = 262 + 1118 = 1380，高于字幕带（字幕底边 y=1520） */
export const CHART: Rect = {x: 60, y: 262, w: 870, h: 1118};

/** 图表内边距：上侧留给段内标题带（示意=步骤标签 / 回放=名称+区间标头），左侧留给价格刻度，下侧留给日期轴 */
export const PAD = {left: 100, right: 10, top: 116, bottom: 92} as const;

/** 绘图区（示意段全用；回放段再切分为价格区 + 成交量带） */
export const PLOT: Rect = {
  x: CHART.x + PAD.left,
  y: CHART.y + PAD.top,
  w: CHART.w - PAD.left - PAD.right,
  h: CHART.h - PAD.top - PAD.bottom,
};

export const VOL_H = 168;
export const VOL_GAP = 26;

/** 回放段价格区 */
export const PRICE_BOX: Rect = {
  x: PLOT.x,
  y: PLOT.y,
  w: PLOT.w,
  h: PLOT.h - VOL_H - VOL_GAP,
};

/** 回放段成交量带 */
export const VOL_BOX: Rect = {
  x: PLOT.x,
  y: PRICE_BOX.y + PRICE_BOX.h + VOL_GAP,
  w: PLOT.w,
  h: VOL_H,
};

/** 动效节奏（帧）：入场 8f / 描线 28f / 标注 pop 8f / 单根 K 线长成上限 6f */
export const RHYTHM_TA = {enter: 8, draw: 28, mark: 8, barGrow: 6} as const;

/** 等宽字体栈：terminal 有 fonts.label，ink_gold/paper 等没有 -> 回退 subtitle（切主题不崩） */
export const monoStack = (theme: string): string => {
  const t = getTheme(theme);
  return (t.fonts.label ?? t.fonts.subtitle).stack;
};

/** 标题字体栈 */
export const titleStack = (theme: string): string => getTheme(theme).fonts.title.stack;

/** 等宽字体字重（与字体栈同源） */
export const monoWeight = (theme: string): number => {
  const t = getTheme(theme);
  return (t.fonts.label ?? t.fonts.subtitle).weight;
};

/** 价格 -> 像素 y（价格越大 y 越小；越界一律 clamp 到 box 内） */
export const priceToY = (price: number, scale: PriceScale, box: {y: number; h: number} = PLOT): number => {
  const span = scale.priceMax - scale.priceMin;
  if (!(span > 0)) return box.y + box.h;
  const r = (scale.priceMax - price) / span;
  return box.y + Math.max(0, Math.min(1, r)) * box.h;
};

/** 归一化 x（0..1） -> 像素 x */
export const xToPx = (x: number, box: {x: number; w: number} = PLOT): number =>
  box.x + Math.max(0, Math.min(1, x)) * box.w;

/** 第 i 根（共 n 根）的中心像素 x；K 线群居中在槽位中心 */
export const indexToX = (i: number, n: number, box: {x: number; w: number} = PLOT): number =>
  box.x + (n <= 0 ? 0 : ((i + 0.5) / n) * box.w);

/** 槽位宽度（像素） */
export const slotWidth = (n: number, box: {x: number; w: number} = PLOT): number =>
  n <= 0 ? 0 : box.w / n;

/** K 线实体宽度：槽位的 62%，夹在 3..26px（60 根时约 7.9px，柱间缝约 4.8px） */
export const bodyWidth = (n: number, box: {x: number; w: number} = PLOT, ratio = 0.62): number =>
  Math.max(3, Math.min(26, slotWidth(n, box) * ratio));

/** ISO 日期 -> 屏幕上场的 MM-DD */
export const fmtDate = (iso: string): string => {
  const parts = iso.split('-');
  return parts.length === 3 ? parts[1] + '-' + parts[2] : iso;
};

/** 成交量 -> 像素高度（相对最大量） */
export const volToH = (v: number, vMax: number, box: {h: number} = VOL_BOX): number => {
  if (!(vMax > 0)) return 0;
  return Math.max(0, Math.min(1, v / vMax)) * box.h;
};

/** 由真实行情算价格标尺（上下各留 6% 余量，避免影线贴边） */
export const replayScale = (bars: TaBar[], pad = 0.06): PriceScale => {
  if (bars.length === 0) return {priceMin: 0, priceMax: 1};
  let lo = bars[0].l;
  let hi = bars[0].h;
  for (const b of bars) {
    if (b.l < lo) lo = b.l;
    if (b.h > hi) hi = b.h;
  }
  const span = hi - lo || Math.max(1, Math.abs(hi) * 0.02);
  return {priceMin: lo - span * pad, priceMax: hi + span * pad};
};

/** 折线 -> SVG path 字符串 */
export const polylinePath = (pts: Px2[]): string =>
  pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(' ');

/** 折线总长（像素，纯欧氏距离；用于无依赖的长度计算） */
export const polylineLength = (pts: Px2[]): number => {
  let total = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    total += Math.sqrt(dx * dx + dy * dy);
  }
  return total;
};

/** 折线的前 progress(0..1) 段（用于虚线描线生长：虚线相位随起点固定，不抖动） */
export const partialPolyline = (pts: Px2[], progress: number): Px2[] => {
  if (pts.length === 0) return [];
  const p = Math.max(0, Math.min(1, progress));
  if (p >= 1) return pts.slice();
  const total = polylineLength(pts);
  if (total <= 0) return [pts[0]];
  const target = total * p;
  const out: Px2[] = [pts[0]];
  let acc = 0;
  for (let i = 1; i < pts.length; i += 1) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const seg = Math.sqrt(dx * dx + dy * dy);
    if (acc + seg <= target) {
      out.push(b);
      acc += seg;
    } else {
      const r = seg <= 0 ? 0 : (target - acc) / seg;
      out.push({x: a.x + dx * r, y: a.y + dy * r});
      break;
    }
  }
  return out;
};

/** 价格刻度文案：>=100 保留 1 位小数（省宽度，避免出安全区），其余 2 位 */
export const fmtPrice = (price: number): string => (Math.abs(price) >= 100 ? price.toFixed(1) : price.toFixed(2));
