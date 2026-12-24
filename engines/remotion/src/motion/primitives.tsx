// 四类可复用帧驱动原语 + 区域描线适配器（架构 §4.2）。
// 硬约束：只用 localFrame / interpolate / Math.sin 驱动；禁 CSS transition/animation/@keyframes、
// Math.random、Date.now、setTimeout/setInterval、repeat:-1。色值/字体一律 getTheme(theme)。
// draw 直接复用 effects.tsx 的 PathDraw（经 frameOverride / strokeKind 两个可选参数适配句内帧与墨色）。
import React from 'react';
import {AbsoluteFill, interpolate} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {getTheme} from '../../../../shared/vi/tokens';
import {PathDraw} from './effects';
import type {Point} from './emphasis';
import type {RegionRect} from './emphasis';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const easeOut = (p: number): number => 1 - Math.pow(1 - clamp01(p), 3);
const VIEW_BOX = '0 0 1080 1920';

/** 原语通用帧参数（架构 §3.3 PrimitiveProps）。 */
export type PrimitiveProps = {
  localFrame: number;
  startFrame: number;
  fps: number;
  region?: RegionRect;
  theme: string;
};

// ── 1. flow：江水/波纹线组按确定性相位横移，周期长、幅度小，无随机闪烁。 ──
export type FlowLinesProps = {
  localFrame: number;
  startFrame: number;
  endFrame?: number;
  region: RegionRect;
  paths: string[];
  theme: string;
  axis?: 'x' | 'y';
  amplitudePx?: number;
  periodFrames?: number;
  stroke?: 'ink' | 'accent';
};

export const FlowLines: React.FC<FlowLinesProps> = ({
  localFrame, startFrame, endFrame, region, paths, theme,
  axis = 'x', amplitudePx = 12, periodFrames = 150, stroke = 'accent',
}) => {
  const c = getTheme(theme).colors;
  const elapsed = localFrame - startFrame;
  if (elapsed < 0 || paths.length === 0) return null;
  const period = Math.max(24, periodFrames);
  const fadeIn = interpolate(elapsed, [0, 8], [0, 1], clamp);
  const fadeOut = endFrame === undefined
    ? 1
    : interpolate(elapsed, [Math.max(0, endFrame - startFrame - 8), endFrame - startFrame], [1, 0], clamp);
  const opacity = Math.min(fadeIn, fadeOut) * 0.58;
  if (opacity <= 0.001) return null;
  const color = stroke === 'ink' ? c.ink : c.accent;
  return (
    <svg
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMid meet"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity, pointerEvents: 'none'}}
    >
      {paths.map((d, i) => {
        // 黄金比相位错开，确定性索引 i，不使用 Math.random。
        const phase = (2 * Math.PI * elapsed) / period + i * 0.618;
        const offset = amplitudePx * Math.sin(phase);
        const dx = axis === 'x' ? offset : 0;
        const dy = axis === 'y' ? offset : 0;
        return (
          <path
            key={i}
            d={d}
            fill="none"
            stroke={color}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity={0.85}
            transform={`translate(${dx} ${dy})`}
          />
        );
      })}
      <rect x={region.x} y={region.y} width={region.w} height={region.h} fill="none" stroke="none" />
    </svg>
  );
};

// ── 2. grow：clipPath 自下而上揭示骨架局部层；只作用于 region 路径，绝不作用整图。 ──
export type GrowRevealProps = {
  localFrame: number;
  startFrame: number;
  durationFrames: number;
  origin?: 'bottom' | 'top';
  stagger?: number;
  region: RegionRect;
  paths: string[];
  theme: string;
  stroke?: 'ink' | 'accent';
};

export const GrowReveal: React.FC<GrowRevealProps> = ({
  localFrame, startFrame, durationFrames, origin = 'bottom', stagger = 0,
  region, paths, theme, stroke = 'ink',
}) => {
  const c = getTheme(theme).colors;
  const color = stroke === 'ink' ? c.ink : c.accent;
  // clipPath id 由坐标与帧号确定性派生，不用随机数，避免多实例互相覆盖。
  const baseId = 'grow-' + region.x + '-' + region.y + '-' + startFrame;
  return (
    <svg
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMid meet"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}
    >
      <defs>
        {paths.map((_, i) => {
          const p = easeOut((localFrame - startFrame - i * stagger) / Math.max(1, durationFrames));
          const h = region.h * p;
          const y = origin === 'bottom' ? region.y + region.h - h : region.y;
          return (
            <clipPath id={baseId + '-' + i} key={i}>
              <rect x={region.x} y={y} width={region.w} height={h} />
            </clipPath>
          );
        })}
      </defs>
      {paths.map((d, i) => (
        <path
          key={i}
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeOpacity={0.88}
          clipPath={'url(#' + baseId + '-' + i + ')'}
        />
      ))}
    </svg>
  );
};

// ── 3. seal：朱砂印章线性落定，到点即停，无 overshoot / 无回弹。 ──
export type SealStampProps = {
  localFrame: number;
  startFrame: number;
  durationFrames: number;
  at: Point;
  glyph: string;
  size: number;
  theme: string;
};

export const SealStamp: React.FC<SealStampProps> = ({
  localFrame, startFrame, durationFrames, at, glyph, size, theme,
}) => {
  const t = getTheme(theme);
  // 线性推进 + clamp，绝不使用 spring 的 overshoot。
  const p = clamp01((localFrame - startFrame) / Math.max(1, durationFrames));
  if (p <= 0) return null;
  const side = Math.max(24, size);
  return (
    <div
      style={{
        position: 'absolute',
        left: at.x,
        top: at.y,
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
        fontSize: Math.round(side * 0.6),
        lineHeight: 1,
        transform: `translateY(${(1 - p) * 18}px) rotate(-6deg) scale(${0.92 + 0.08 * p})`,
        opacity: p,
        pointerEvents: 'none',
      }}
    >
      {glyph}
    </div>
  );
};

// ── 4. paper reveal：遮罩揭示 + ≤8px 位移；不对整图施加 scale。 ──
export type PaperRevealProps = {
  localFrame: number;
  startFrame: number;
  durationFrames: number;
  children: React.ReactNode;
};

export const PaperReveal: React.FC<PaperRevealProps> = ({
  localFrame, startFrame, durationFrames, children,
}) => {
  const p = clamp01((localFrame - startFrame) / Math.max(1, durationFrames));
  return (
    <AbsoluteFill
      style={{
        clipPath: `inset(0 ${(1 - p) * 100}% 0 0)`,
        transform: `translateY(${(1 - p) * 8}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

// ── 5. region draw：把 linework v2 的 region 路径交给 PathDraw 逐笔描出。 ──
// 顺序描线（sequential）按「路径质心 y 从上到下」重排：竖排节点（矿→正→电→收）因此肉眼可见
// 「从上往下画」，纵向贯穿的收束线（闭环主弧）排到所有节点之后再落笔，避免整条竖线提前横穿画面。
export type RegionDrawProps = {
  localFrame: number;
  startFrame: number;
  durationFrames: number;
  sequential?: boolean;
  stagger?: number;
  paths: string[];
  theme: string;
  stroke?: 'ink' | 'accent';
};

/** 路径纵向度量：minY / maxY / meanY，由 getPointAtLength 固定采样点求得（确定性，无随机）。 */
type PathHeight = {minY: number; maxY: number; meanY: number; ok: boolean};
const HEIGHT_SAMPLES = 24;
/** 纵向跨度 ≥ 全组跨度 45% 的路径判为「贯穿性收束线」（如闭环主弧），排到所有节点之后。 */
const SPINE_SPAN_RATIO = 0.45;
const heightCache = new Map<string, PathHeight>();

/** 取路径纵向度量；退化路径（长度为 0 / 取点失败）标 ok=false 并排到最后，不参与归一化。 */
export const pathHeight = (d: string): PathHeight => {
  const cached = heightCache.get(d);
  if (cached) return cached;
  const len = getLength(d);
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let sum = 0;
  let hits = 0;
  if (len > 0) {
    for (let k = 0; k <= HEIGHT_SAMPLES; k++) {
      const pt = getPointAtLength(d, (len * k) / HEIGHT_SAMPLES);
      if (!pt) continue;
      minY = Math.min(minY, pt.y);
      maxY = Math.max(maxY, pt.y);
      sum += pt.y;
      hits += 1;
    }
  }
  const out: PathHeight = hits > 0
    ? {minY, maxY, meanY: sum / hits, ok: true}
    : {minY: 0, maxY: 0, meanY: Number.POSITIVE_INFINITY, ok: false};
  heightCache.set(d, out);
  return out;
};

/** 把一组路径按质心 y 从上到下重排；贯穿性收束线（span 超过全组 45%）统一压到最后。 */
export const sortPathsTopDown = (paths: string[]): string[] => {
  if (paths.length <= 1) return paths.slice();
  const rows = paths.map((d, i) => ({d, i, h: pathHeight(d)}));
  let topY = Number.POSITIVE_INFINITY;
  let bottomY = Number.NEGATIVE_INFINITY;
  for (const r of rows) {
    if (!r.h.ok) continue;
    topY = Math.min(topY, r.h.minY);
    bottomY = Math.max(bottomY, r.h.maxY);
  }
  const span = bottomY - topY;
  const spineMin = span > 0 ? span * SPINE_SPAN_RATIO : Number.POSITIVE_INFINITY;
  const keyed = rows.map((r) => ({
    d: r.d,
    i: r.i,
    y: r.h.meanY,
    spine: r.h.ok && span > 0 && r.h.maxY - r.h.minY >= spineMin,
  }));
  keyed.sort((a, b) => {
    if (a.spine !== b.spine) return a.spine ? 1 : -1;
    if (a.y !== b.y) return a.y - b.y;
    return a.i - b.i;
  });
  return keyed.map((r) => r.d);
};

/** 顺序描线：单条路径自身描完的时长（短而稳，约句窗 18%，8–14 帧），这样才看得见「依次」。 */
const perPathDrawFrames = (durationFrames: number, sequential: boolean): number => {
  if (!sequential) return Math.max(1, durationFrames);
  const want = Math.round(durationFrames * 0.18);
  return Math.min(14, Math.max(8, want));
};

/** 顺序描线：路径之间的起笔间隔，把全部路径摊平到 (durationFrames - 单条时长) 内走完。 */
const perPathStep = (stagger: number, count: number, sweepFrames: number): number => {
  if (stagger > 0) return stagger;
  if (count <= 1) return 0;
  return Math.max(0, sweepFrames) / (count - 1);
};

export const RegionDraw: React.FC<RegionDrawProps> = ({
  localFrame, startFrame, durationFrames, sequential = false, stagger = 0,
  paths, theme, stroke = 'accent',
}) => {
  if (paths.length === 0) return null;
  const ordered = sequential ? sortPathsTopDown(paths) : paths;
  const drawFrames = perPathDrawFrames(durationFrames, sequential);
  const step = sequential ? perPathStep(stagger, ordered.length, durationFrames - drawFrames) : 0;
  return (
    <div style={{position: 'absolute', inset: 0, pointerEvents: 'none'}}>
      <PathDraw
        d={ordered}
        theme={theme}
        frameOverride={localFrame}
        delayInFrames={startFrame}
        durationInFrames={drawFrames}
        staggerInFrames={step}
        strokeWidth={4}
        width={1080}
        height={1920}
        viewBox={VIEW_BOX}
        strokeKind={stroke === 'ink' ? 'ink' : 'accent'}
        head={false}
      />
    </div>
  );
};
