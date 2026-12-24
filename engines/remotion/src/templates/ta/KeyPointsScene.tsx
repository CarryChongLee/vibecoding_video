// 要点段：1–2 条判定句（各 ≤16 字），居中大字 + accent 左竖条，逐条淡入上移。
import React from 'react';
import {useVideoConfig} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {fadeIn, slideUp} from '../../motion';
import type {Scene} from '../../types';
import {CHART, titleStack} from './taFrame';

export const KeyPointsScene: React.FC<{scene: Scene; frame: number; theme: string}> = ({
  scene,
  frame,
  theme,
}) => {
  const {fps} = useVideoConfig();
  const t = getTheme(theme);
  const c = t.colors;
  const lf = frame - (scene.fromFrame ?? 0);
  const points = scene.points ?? [];

  const startY = CHART.y + 250;
  const rowGap = 210;

  return (
    <div style={{position: 'absolute', left: SAFE.left, top: startY, width: CHART.w}}>
      {points.map((text, i) => {
        const at = 8 + i * 14;
        const p = fadeIn(lf, at, 10);
        const dy = slideUp(lf, at, fps, 22, 0.2);
        return (
          <div
            key={i}
            style={{
              display: 'flex',
              alignItems: 'center',
              height: rowGap - 60,
              opacity: p,
              transform: `translateY(${dy}px)`,
            }}
          >
            <div style={{width: 8, height: 76, backgroundColor: c.accent, marginRight: 26}} />
            <div
              style={{
                fontFamily: titleStack(theme),
                fontWeight: t.fonts.title.weight,
                fontSize: 52,
                lineHeight: 1.28,
                color: c.ink,
              }}
            >
              {text}
            </div>
          </div>
        );
      })}
    </div>
  );
};
