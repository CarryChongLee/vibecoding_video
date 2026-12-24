// 片头 / 开场标题卡：主题域 + 短标题 + 副标题。
// 前 45 帧（1.5s，RHYTHM.intro_max_s）纯画面；首帧标题即已在位（可作封面），入场只做位移与细线生长，不做淡入。
// 角标与期号 EP.0N / 20 由装帧层 TaFraming 常驻，这里不重复展示。
import React from 'react';
import {useVideoConfig} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {fadeIn, slideUp} from '../../motion';
import type {Scene} from '../../types';
import {CHART, monoStack, monoWeight, titleStack} from './taFrame';

export type TitleSceneProps = {
  scene: Scene;
  frame: number;
  theme: string;
  episodeTitle: string;
};

export const TitleScene: React.FC<TitleSceneProps> = ({scene, frame, theme, episodeTitle}) => {
  const {fps} = useVideoConfig();
  const t = getTheme(theme);
  const c = t.colors;
  const lf = frame - (scene.fromFrame ?? 0);

  const ruleP = fadeIn(lf, 0, 16);
  const kickerY = slideUp(lf, 0, fps, 14, 0.2);
  const titleY = slideUp(lf, 0, fps, 26, 0.22);
  const headY = slideUp(lf, 0, fps, 22, 0.26);

  return (
    <div
      style={{
        position: 'absolute',
        left: SAFE.left,
        top: CHART.y + 180,
        width: CHART.w,
      }}
    >
      {/* 主题域（ta.title 的 sub，可省） */}
      {scene.sub ? (
        <div
          style={{
            transform: `translateY(${kickerY}px)`,
            fontFamily: monoStack(theme),
            fontWeight: monoWeight(theme),
            fontSize: 30,
            letterSpacing: '.06em',
            color: c.accent,
          }}
        >
          {scene.sub}
        </div>
      ) : null}

      {/* 强调细线（描出生长） */}
      <div
        style={{
          marginTop: 18,
          width: Math.max(2, 180 * ruleP),
          height: 4,
          backgroundColor: c.accent,
        }}
      />

      {/* 主标题：短标题（<=12 字） */}
      <div
        style={{
          marginTop: 34,
          transform: `translateY(${titleY}px)`,
          fontFamily: titleStack(theme),
          fontWeight: t.fonts.title.weight,
          fontSize: 96,
          lineHeight: 1.16,
          color: c.ink,
        }}
      >
        {episodeTitle}
      </div>

      {/* 副标题（ta.title 的 headline，可省） */}
      {scene.headline ? (
        <div
          style={{
            marginTop: 22,
            transform: `translateY(${headY}px)`,
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 52,
            lineHeight: 1.25,
            color: c.accent,
          }}
        >
          {scene.headline}
        </div>
      ) : null}
    </div>
  );
};
