// 片尾段：预告（下期讲…）+ 片尾资料卡静帧 2s（放大免责全文 + 下期标题 + 关注引导 + 数据来源/区间小字）。
// 静帧起点 = 全部 captions 的最大 toFrame（由 TaTemplate 传入）；静帧段完全不随帧变化（真·静帧）。
// isFinale=true（首批最后一期）走收口版：不出现「下期讲」。
import React from 'react';
import {useVideoConfig} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {fadeIn, slideUp} from '../../motion';
import type {Scene, TaDisclaimer, TaNextEpisode} from '../../types';
import {CHART, monoStack, monoWeight, titleStack} from './taFrame';

export type FinaleSceneProps = {
  scene: Scene;
  frame: number;
  theme: string;
  isFinale: boolean;
  nextEpisode: TaNextEpisode | null;
  disclaimer: TaDisclaimer;
  staticFromFrame: number;
  dataSourceLabel: string;      // "数据来源：公开行情数据（前复权）"
  dateRange: string;            // "区间 2026-08-06 至 2026-11-05"（无回放段时为空串）
};

const FINALE_TITLE = '下一期正在路上 · 你点题我来做';

export const FinaleScene: React.FC<FinaleSceneProps> = ({
  scene,
  frame,
  theme,
  isFinale,
  nextEpisode,
  disclaimer,
  staticFromFrame,
  dataSourceLabel,
  dateRange,
}) => {
  const {fps} = useVideoConfig();
  const t = getTheme(theme);
  const c = t.colors;
  const sFrom = scene.fromFrame ?? 0;
  const lf = frame - sFrom;
  const inStatic = frame >= staticFromFrame;

  const hookLabel = isFinale ? 'NEXT' : '下期 ·';
  const hookTitle = isFinale ? FINALE_TITLE : nextEpisode?.title ?? '';
  const followText = isFinale ? '关注 · 你点题我来做' : '关注 · 下期继续';

  if (inStatic) {
    // ---- 片尾资料卡（静帧 2s，无任何随帧变化的属性） ----
    return (
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          top: CHART.y + 84,
          width: CHART.w,
        }}
      >
        <div
          style={{
            fontFamily: monoStack(theme),
            fontWeight: monoWeight(theme),
            fontSize: 26,
            lineHeight: 1.4,
            letterSpacing: '.02em',
            color: c.muted,
          }}
        >
          {dataSourceLabel}
        </div>
        {dateRange ? (
          <div
            style={{
              marginTop: 6,
              fontFamily: monoStack(theme),
              fontWeight: monoWeight(theme),
              fontSize: 26,
              lineHeight: 1.4,
              letterSpacing: '.02em',
              color: c.muted,
            }}
          >
            {dateRange}
          </div>
        ) : null}

        <div
          style={{
            marginTop: 34,
            fontFamily: monoStack(theme),
            fontWeight: monoWeight(theme),
            fontSize: 30,
            letterSpacing: '.12em',
            color: c.accent,
          }}
        >
          {hookLabel}
        </div>

        <div
          style={{
            marginTop: 12,
            fontFamily: titleStack(theme),
            fontWeight: t.fonts.title.weight,
            fontSize: 52,
            lineHeight: 1.26,
            color: c.ink,
          }}
        >
          {hookTitle}
        </div>

        <div style={{marginTop: 26, width: 200, height: 4, backgroundColor: c.accent}} />

        {/* 放大版免责全文（逐字，不得改写） */}
        <div
          style={{
            marginTop: 30,
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 32,
            lineHeight: 1.55,
            color: c.ink,
          }}
        >
          {disclaimer.finaleCard}
        </div>

        <div
          style={{
            marginTop: 38,
            fontFamily: monoStack(theme),
            fontWeight: monoWeight(theme),
            fontSize: 32,
            letterSpacing: '.06em',
            color: c.accent,
          }}
        >
          {followText}
        </div>
      </div>
    );
  }

  // ---- 预告段：一句话钩子（与口播同步） ----
  const p1 = fadeIn(lf, 6, 10);
  const dy1 = slideUp(lf, 6, fps, 22, 0.2);
  const p2 = fadeIn(lf, 18, 10);
  const dy2 = slideUp(lf, 18, fps, 16, 0.2);

  return (
    <div style={{position: 'absolute', left: SAFE.left, top: CHART.y + 190, width: CHART.w}}>
      <div
        style={{
          opacity: p1,
          transform: `translateY(${dy1}px)`,
          fontFamily: monoStack(theme),
          fontWeight: monoWeight(theme),
          fontSize: 30,
          letterSpacing: '.12em',
          color: c.accent,
        }}
      >
        {hookLabel}
      </div>

      <div
        style={{
          marginTop: 20,
          opacity: p1,
          transform: `translateY(${dy1}px)`,
          fontFamily: titleStack(theme),
          fontWeight: t.fonts.title.weight,
          fontSize: 64,
          lineHeight: 1.24,
          color: c.ink,
        }}
      >
        {hookTitle}
      </div>

      <div style={{marginTop: 32, width: Math.max(2, 200 * p1), height: 4, backgroundColor: c.accent}} />

      <div
        style={{
          marginTop: 28,
          opacity: p2,
          transform: `translateY(${dy2}px)`,
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 700,
          fontSize: 34,
          lineHeight: 1.4,
          color: c.muted,
        }}
      >
        {followText}
      </div>
    </div>
  );
};
