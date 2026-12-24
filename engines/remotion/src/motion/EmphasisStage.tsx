// 强调层编排器（架构 §4.3）：原图 → 压暗挖洞 → 区域描绘/流动/生长 → 可选局部放大 → ArtText。
// 「提亮圈出（FocusRing 红框）」已按用户反馈移除：提亮由朱砂逐笔描线承担，画面不出现框状图层。
// 字幕与装帧层由 MapTemplate 在其之上渲染，本组件不读字幕、不读 emphasis 之外的任何东西。
// 任一帧只有一个焦点（focus.region）；整图 objectFit:cover 零裁切、整图不加 scale。
import React from 'react';
import {AbsoluteFill, Img, interpolate, staticFile} from 'remotion';
import {CANVAS, getTheme} from '../../../../shared/vi/tokens';
import {DEFAULT_MOTION_CONFIG} from './emphasis';
import type {
  EmphasisDefaults,
  EmphasisEntry,
  FocusSpec,
  LineWorkV2,
  MotionSpec,
  RegionRect,
} from './emphasis';
import {ArtText} from './ArtText';
import {FlowLines, GrowReveal, PaperReveal, RegionDraw, SealStamp} from './primitives';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
const VIEW_BOX = '0 0 1080 1920';

export type EmphasisStageProps = {
  emphasis: EmphasisEntry;
  linework: LineWorkV2 | null;
  visual: string;
  theme: string;
  localFrame: number;
  holdFrames: number;
  magnify?: boolean;             // 默认 false；只放大 focus.region 局部层 ≤1.06，绝不作用整图
  defaults?: EmphasisDefaults;
};

const sameRect = (rect: number[], r: RegionRect): boolean =>
  rect.length === 4 &&
  Math.abs(rect[0] - r.x) < 1 && Math.abs(rect[1] - r.y) < 1 &&
  Math.abs(rect[2] - r.w) < 1 && Math.abs(rect[3] - r.h) < 1;

/** 按 motion.region 找 linework v2 的路径子集：先精确 rect，再取最小包含区域。 */
export const resolveRegionPaths = (linework: LineWorkV2 | null, region?: RegionRect): string[] => {
  if (!linework || !region) return [];
  const regions = linework.regions ?? {};
  const keys = Object.keys(regions);
  for (const key of keys) {
    if (sameRect(regions[key].rect, region)) return regions[key].paths;
  }
  let best: string[] = [];
  let bestArea = Number.POSITIVE_INFINITY;
  for (const key of keys) {
    const rect = regions[key].rect;
    if (rect.length !== 4) continue;
    const [x, y, w, h] = rect;
    const contains = x <= region.x && y <= region.y &&
                     x + w >= region.x + region.w && y + h >= region.y + region.h;
    if (contains && w * h < bestArea) {
      bestArea = w * h;
      best = regions[key].paths;
    }
  }
  return best;
};

// ── 压暗挖洞：全屏 muted 蒙版，focus 区域挖空 → 非重点温和退后（非纯黑）。 ──
const DimFocusLayer: React.FC<{
  region: RegionRect;
  shape: FocusSpec['shape'];
  opacity: number;
  invert: boolean;
  theme: string;
  localFrame: number;
  startFrame: number;
  durationFrames: number;
}> = ({region, shape, opacity, invert, theme, localFrame, startFrame, durationFrames}) => {
  const c = getTheme(theme).colors;
  const p = interpolate(localFrame, [startFrame, startFrame + Math.max(1, durationFrames)], [0, 1], clamp);
  if (p <= 0) return null;
  const maskId = 'dim-' + region.x + '-' + region.y + '-' + region.w;
  return (
    <svg
      viewBox={VIEW_BOX}
      preserveAspectRatio="xMidYMid meet"
      style={{position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none'}}
    >
      <defs>
        <mask id={maskId}>
          <rect x={0} y={0} width={CANVAS.w} height={CANVAS.h} fill={invert ? 'white' : 'black'} />
          {shape === 'ellipse' ? (
            <ellipse
              cx={region.x + region.w / 2}
              cy={region.y + region.h / 2}
              rx={region.w / 2}
              ry={region.h / 2}
              fill={invert ? 'black' : 'white'}
            />
          ) : (
            <rect
              x={region.x}
              y={region.y}
              width={region.w}
              height={region.h}
              fill={invert ? 'black' : 'white'}
            />
          )}
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={CANVAS.w}
        height={CANVAS.h}
        fill={c.muted}
        opacity={opacity * p}
        mask={'url(#' + maskId + ')'}
      />
    </svg>
  );
};

// ── 提亮 / 圈出：已按用户反馈移除「大红描边矩形（FocusRing）」。
// 用户原话：「为啥要搞个红色遮罩啊 你不能从第一个图依次往下绘制吗」——s137 的 320×1360 焦点区
// 被画成一圈 5px 朱砂描边矩形 + 12% 填充，整条竖栏像被红框罩住，且盖住了「逐笔往下画」的读法。
// 现在 focus.method 里的 brighten / circle 不再画任何框：提亮语义由 RegionDraw 的朱砂逐笔描线
// 与 SealStamp 落章承担，画面保持纸底干净（不新增框、不新增大面积色块）。

const renderMotion = (
  motion: MotionSpec,
  index: number,
  props: EmphasisStageProps,
  linework: LineWorkV2 | null,
  cfg: EmphasisDefaults,
): React.ReactNode => {
  const {theme, localFrame, emphasis} = props;
  const dur = motion.durationFrames ?? 18;
  const matched = resolveRegionPaths(linework, motion.region);
  // 种子坐标可能有偏差（U2 待 Studio 校准）：分区为空时退到 focus 区前 12 条最长路径，
  // 保证动效不空转且不出现「满天星」笔尖噪音（main 已按长度降序）。
  const paths = matched.length > 0
    ? matched
    : resolveRegionPaths(linework, emphasis.focus.region).slice(0, 12);
  switch (motion.kind) {
    case 'flow':
      return motion.region ? (
        <FlowLines
          key={index}
          localFrame={localFrame}
          startFrame={motion.startFrame}
          endFrame={motion.endFrame}
          region={motion.region}
          paths={paths}
          theme={theme}
          axis={motion.axis ?? 'x'}
          amplitudePx={motion.amplitudePx ?? cfg.flowAmplitudePx}
          periodFrames={motion.periodFrames ?? cfg.flowPeriodFrames}
          stroke={motion.stroke ?? 'accent'}
        />
      ) : null;
    case 'grow':
      return motion.region ? (
        <GrowReveal
          key={index}
          localFrame={localFrame}
          startFrame={motion.startFrame}
          durationFrames={dur}
          origin={motion.origin ?? 'bottom'}
          stagger={motion.stagger ?? 0}
          region={motion.region}
          paths={paths}
          theme={theme}
          // 墨色描线与原图墨线同色不可辨；生长默认朱砂，逐层揭示才看得见。
          stroke={motion.stroke ?? 'accent'}
        />
      ) : null;
    case 'draw':
      return (
        <RegionDraw
          key={index}
          localFrame={localFrame}
          startFrame={motion.startFrame}
          durationFrames={dur}
          sequential={motion.sequential ?? false}
          stagger={motion.stagger ?? 0}
          paths={paths}
          theme={theme}
          stroke={motion.stroke ?? 'accent'}
        />
      );
    case 'seal':
      return motion.at ? (
        <SealStamp
          key={index}
          localFrame={localFrame}
          startFrame={motion.startFrame}
          durationFrames={dur}
          at={motion.at}
          glyph={motion.glyph ?? ''}
          size={motion.size ?? 64}
          theme={theme}
        />
      ) : null;
    // dim / pushIn 由舞台统一编排，避免在 motions 循环里重复压暗或重复揭示。
    case 'dim':
    case 'pushIn':
    default:
      return null;
  }
};

export const EmphasisStage: React.FC<EmphasisStageProps> = (props) => {
  const {emphasis: entry, linework, visual, theme, localFrame, holdFrames, magnify = false, defaults} = props;
  const c = getTheme(theme).colors;
  const cfg: EmphasisDefaults = {...DEFAULT_MOTION_CONFIG, ...(defaults ?? {})};
  const {focus, motions, keywords} = entry;

  const dimMotion = motions.find((m) => m.kind === 'dim');
  const shouldDim = focus.method.includes('dimOthers') || Boolean(dimMotion);
  const dimOpacity = dimMotion?.opacity ?? cfg.dimOpacity;
  const dimStart = dimMotion?.startFrame ?? 8;
  const dimDur = dimMotion?.durationFrames ?? Math.max(1, Math.min(14, Math.floor(holdFrames * 0.3)));
  const pushIn = motions.find((m) => m.kind === 'pushIn');

  // 有描线/生长的句：原图在骨架描完后才淡入，读得出「先描线、后显影」；
  // 整图仍只做 opacity 淡入，零 scale、零裁切（QA Bug3）。
  const hasSketch = motions.some((m) => m.kind === 'grow' || m.kind === 'draw');
  const drawFrames = Math.min(48, Math.max(10, Math.round(holdFrames * 0.4)));
  // 保留 12% 底影：句首不出现全空白帧（逐帧无空帧约束），但骨架仍先于原图显影。
  const baseOpacity = hasSketch
    ? interpolate(localFrame, [drawFrames - 6, drawFrames + 20], [0.12, 1], clamp)
    : 1;

  const base: React.ReactNode = (
    <AbsoluteFill style={{backgroundColor: c.ground}}>
      <Img
        src={staticFile(visual)}
        style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: baseOpacity}}
      />
    </AbsoluteFill>
  );

  return (
    <AbsoluteFill style={{backgroundColor: c.ground}}>
      {/* 1. 基础画面：整图 cover 零裁切、整图零 scale */}
      {pushIn ? (
        <PaperReveal
          localFrame={localFrame}
          startFrame={pushIn.startFrame}
          durationFrames={pushIn.durationFrames ?? 8}
        >
          {base}
        </PaperReveal>
      ) : base}

      {/* 2. 压暗非重点（一次一个焦点） */}
      {shouldDim ? (
        <DimFocusLayer
          region={focus.region}
          shape={focus.shape}
          opacity={clamp01(dimOpacity)}
          invert={dimMotion?.invert ?? true}
          theme={theme}
          localFrame={localFrame}
          startFrame={dimStart}
          durationFrames={dimDur}
        />
      ) : null}

      {/* 3. 区域描绘 / 流动 / 生长 / 印章 */}
      {motions.map((m, i) => renderMotion(m, i, props, linework, cfg))}

      {/* 4. 提亮 / 圈出：FocusRing 已移除（用户反馈不要红框/遮罩感），此处不再绘制任何矩形描边层 */}

      {/* 5. 可选局部放大：仅 focus.region 裁剪副本 ≤1.06，默认关闭，绝不作用整图 */}
      {magnify && cfg.magnifyMax > 1 ? (
        <div
          style={{
            position: 'absolute',
            left: focus.region.x,
            top: focus.region.y,
            width: focus.region.w,
            height: focus.region.h,
            overflow: 'hidden',
            pointerEvents: 'none',
          }}
        >
          <Img
            src={staticFile(visual)}
            style={{
              position: 'absolute',
              left: -focus.region.x,
              top: -focus.region.y,
              width: CANVAS.w,
              height: CANVAS.h,
              objectFit: 'cover',
              display: 'block',
              transform: `scale(${Math.min(1.06, cfg.magnifyMax)})`,
              transformOrigin:
                `${focus.region.x + focus.region.w / 2}px ${focus.region.y + focus.region.h / 2}px`,
            }}
          />
        </div>
      ) : null}

      {/* 6. 艺术字贴图：安全区裁剪，避开字幕带 / 栏目标 / 「记」印章 */}
      {keywords.map((kw, i) => (
        <ArtText
          key={i}
          text={kw.text}
          at={kw.at}
          style={kw.style}
          theme={theme}
          localFrame={localFrame}
          startFrame={kw.startFrame}
          durationFrames={kw.durationFrames}
        />
      ))}
    </AbsoluteFill>
  );
};
