// 强调清单数据契约 + 加载器 + 默认动效参数（架构 §3.1 / §3.3）。
// 期私有 emphasis.json 由 sync_assets.py --data 同步到 public；本模块只认 src，不写死期数据。
// 所有参数可调，集中在 emphasis.json.defaults；未给字段一律走 DEFAULT_MOTION_CONFIG。
// 帧号口径：fromFrame/toFrame 左闭右开 [from,to)；与 props scene 严格一致。
import {useEffect, useState} from 'react';
import {continueRender, delayRender, staticFile} from 'remotion';

/** Region = 左上角原点 {x,y,w,h}，坐标空间 1080x1920（viewBox == CSS px == 源 PNG 像素）。 */
export type RegionRect = {x: number; y: number; w: number; h: number};
export type Point = {x: number; y: number};

/** 动效种类：推入 / 印章 / 描线 / 压暗 / 流动 / 生长。 */
export type MotionKind = 'pushIn' | 'seal' | 'draw' | 'dim' | 'flow' | 'grow';

export type MotionSpec = {
  kind: MotionKind;
  region?: RegionRect;                 // draw/dim/flow/grow/pushIn 必填
  at?: Point;                          // seal 必填
  glyph?: string;
  size?: number;
  stroke?: 'ink' | 'accent';           // draw
  invert?: boolean;                    // dim：true = 区域外压暗
  opacity?: number;                    // dim
  axis?: 'x' | 'y';                    // flow
  amplitudePx?: number;                // flow
  periodFrames?: number;               // flow
  origin?: 'bottom' | 'top';           // grow
  stagger?: number;                    // grow / sequential draw
  sequential?: boolean;                // draw：按 region 内路径逐条
  startFrame: number;                  // 句内帧（0-based）
  durationFrames?: number;
  endFrame?: number;
};

export type FocusSpec = {
  object: string;
  region: RegionRect;
  shape: 'rect' | 'ellipse';
  // 'drawArrow' 为架构 §3.1 种子数据中的别名，语义等同 'draw'（保留以兼容清单原文）。
  // 注：'brighten' / 'circle' 不再绘制「红框 + 半透明填充」的 FocusRing（用户反馈遮罩感，fix3 已移除），
  // 现为纯语义标记：提亮由 draw 的朱砂描线与 seal 印章承担，不再有框状图层。清单里保留这两个词不影响画面。
  method: Array<'dimOthers' | 'brighten' | 'circle' | 'magnify' | 'flow' | 'draw' | 'drawArrow' | 'grow' | 'seal'>;
};

export type KeywordSpec = {
  text: string;
  at: Point;
  style: 'brush' | 'seal';
  startFrame: number;
  durationFrames: number;
};

export type Tier = 'heavy' | 'light' | 'static';
export type TransitionSpec = {in?: {kind: 'reveal' | 'displace'; frames: number}};

/** 单句强调条目：以 sceneId 为键，一帧只允许一个焦点。 */
export type EmphasisEntry = {
  sceneId: string;
  sentence: number;
  fromFrame: number;
  toFrame: number;
  tier: Tier;
  focus: FocusSpec;
  motions: MotionSpec[];
  keywords: KeywordSpec[];
  transition?: TransitionSpec;
  note?: string;
};

export type EmphasisDefaults = {
  transitionFramesMax: number;
  transitionFrames: number;
  tierRatio: {heavy: number; light: number; static: number};
  heavyCap: number;
  dimOpacity: number;
  magnifyMax: number;
  flowAmplitudePx: number;
  flowPeriodFrames: number;
};

export type EmphasisFile = {
  version: number;
  episode: string;
  coordSpace: string;
  defaults: EmphasisDefaults;
  entries: EmphasisEntry[];
};

/** linework v2：保留 main 供旧 LineArtShot 直接使用；regions 为 main 的矩形质心子集。 */
export type RegionPaths = {rect: [number, number, number, number]; paths: string[]};
export type LineWorkV2 = {
  viewBox: string;
  w: number;
  h: number;
  main: string[];
  regions?: Record<string, RegionPaths>;
  mainCount: number;
  allCount: number;
};

/** 架构 Q5/Q6 建议值；emphasis.json.defaults 逐字段覆盖。 */
export const DEFAULT_MOTION_CONFIG: EmphasisDefaults = {
  transitionFramesMax: 9,
  transitionFrames: 6,
  tierRatio: {heavy: 0.15, light: 0.65, static: 0.20},
  heavyCap: 30,
  dimOpacity: 0.5,
  magnifyMax: 1.06,
  flowAmplitudePx: 12,
  flowPeriodFrames: 150,
};

const emphasisCache = new Map<string, Promise<EmphasisFile>>();
const lineworkV2Cache = new Map<string, Promise<LineWorkV2>>();

/** 同 src 跨镜头只 fetch 一次；失败不缓存，避免一次网络抖动永久卡住。 */
export const loadEmphasis = (src: string): Promise<EmphasisFile> => {
  if (!emphasisCache.has(src)) {
    const task = fetch(staticFile(src)).then((r) => {
      if (!r.ok) throw new Error('emphasis fetch failed: ' + src + ' (' + r.status + ')');
      return r.json() as Promise<EmphasisFile>;
    });
    emphasisCache.set(src, task);
    task.catch(() => emphasisCache.delete(src));
  }
  return emphasisCache.get(src)!;
};

export const loadLineWorkV2 = (src: string): Promise<LineWorkV2> => {
  if (!lineworkV2Cache.has(src)) {
    const task = fetch(staticFile(src)).then((r) => {
      if (!r.ok) throw new Error('linework fetch failed: ' + src + ' (' + r.status + ')');
      return r.json() as Promise<LineWorkV2>;
    });
    lineworkV2Cache.set(src, task);
    task.catch(() => lineworkV2Cache.delete(src));
  }
  return lineworkV2Cache.get(src)!;
};

/** 按 sceneId 取条目；无条目返回 null（MapTemplate 走原分支，完全向后兼容）。 */
export const getEntry = (file: EmphasisFile | null, sceneId: string): EmphasisEntry | null => {
  if (!file) return null;
  return file.entries.find((e) => e.sceneId === sceneId) ?? null;
};

/** 加载期私有强调清单；delayRender 保证首帧不会在 fetch 完成前出画。 */
export const useEmphasis = (src?: string): EmphasisFile | null => {
  const [data, setData] = useState<EmphasisFile | null>(null);
  useEffect(() => {
    let alive = true;
    if (!src) {
      setData(null);
      return;
    }
    const handle = delayRender('emphasis ' + src);
    loadEmphasis(src)
      .then((json) => {
        if (alive) setData(json);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
    return () => {
      alive = false;
    };
  }, [src]);
  return data;
};

/** 加载 linework v2；旧 v1 数据缺 regions 时按空 regions 处理，不报错。 */
export const useLineWorkV2 = (src?: string): LineWorkV2 | null => {
  const [data, setData] = useState<LineWorkV2 | null>(null);
  useEffect(() => {
    let alive = true;
    if (!src) {
      setData(null);
      return;
    }
    const handle = delayRender('linework-v2 ' + src);
    loadLineWorkV2(src)
      .then((json) => {
        if (alive) setData(json);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
    return () => {
      alive = false;
    };
  }, [src]);
  return data;
};
