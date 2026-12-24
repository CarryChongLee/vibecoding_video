// 画布几何与场景上下文：由模板传入 StageFrame，插件自己推导 contentBox / 排版单位。
// 本版（v1）只落地竖屏 1080×1920；stage 仍按传入宽高推导，不写死画布常量。
import {SAFE} from '../../../../shared/vi/tokens';
import {paletteOf, type Palette} from './palette';

export type Insets = {top: number; right: number; bottom: number; left: number};
export type Rect = {x: number; y: number; w: number; h: number};
export type Orientation = 'portrait' | 'landscape';

export type StageFrame = {
  width: number;
  height: number;
  safe?: Insets;
  /** 模板自己的装帧占位：上/下各让出多少像素（栏目标、印章、字幕等）。 */
  framing?: {topBand?: number; bottomBand?: number};
  /** 完全自定义主视觉区（优先于 safe + framing 推导）。 */
  contentBox?: Rect;
};

export type StageContext = {
  theme: string;
  palette: Palette;
  width: number;
  height: number;
  orientation: Orientation;
  contentBox: Rect;
  /** 参考框以外的排版单位（标准竖屏参考框下 = 1）。 */
  u: number;
  localFrame: number;
  holdFrames: number;
  fps: number;
  /** 统一时间接口：短句窗压缩、负数预卷不缩放。 */
  at: (offset: number) => number;
};

/** 参考设计框：竖屏 870×1120（与现有 Paper 数据卡 CARD_BOX 一致）。 */
export const REF_PORTRAIT = {w: 870, h: 1120} as const;

export const orientationOf = (width: number, height: number): Orientation =>
  width >= height ? 'landscape' : 'portrait';

export const deriveContentBox = (frame: StageFrame, orientation: Orientation): Rect => {
  if (frame.contentBox) {
    return {...frame.contentBox};
  }
  const s = frame.safe ?? SAFE;
  const tb = frame.framing?.topBand ?? 0;
  const bb = frame.framing?.bottomBand ?? 0;
  return {
    x: s.left,
    y: s.top + tb,
    w: frame.width - s.left - s.right,
    h: frame.height - (s.top + tb) - (s.bottom + bb),
  };
};

/** 排版单位：竖屏参考框 870×1120 下恰为 1（既有像素不变）；横屏保留接口但 v1 不验证。 */
export const refUnit = (orientation: Orientation, box: Rect): number =>
  orientation === 'portrait'
    ? Math.min(box.w / REF_PORTRAIT.w, box.h / REF_PORTRAIT.h)
    : Math.min(box.w / 1680, box.h / 760);

/** 短句窗压缩：正数出场帧按句长收敛（最短句 93 帧也在 ~40 帧内收完留稳定尾段）；负数预卷不缩放。 */
export const paced = (at: number, holdFrames: number): number => {
  if (at <= 0) {
    return at;
  }
  const scale = Math.max(0.6, Math.min(1, holdFrames / 120));
  return at * scale;
};

export type BuildStageContextArgs = {
  theme: string;
  stage: StageFrame;
  localFrame: number;
  holdFrames: number;
  fps?: number;
};

export const buildStageContext = ({
  theme,
  stage,
  localFrame,
  holdFrames,
  fps = 30,
}: BuildStageContextArgs): StageContext => {
  const orientation = orientationOf(stage.width, stage.height);
  const contentBox = deriveContentBox(stage, orientation);
  return {
    theme,
    palette: paletteOf(theme),
    width: stage.width,
    height: stage.height,
    orientation,
    contentBox,
    u: refUnit(orientation, contentBox),
    localFrame,
    holdFrames,
    fps,
    at: (offset: number) => paced(offset, holdFrames),
  };
};
