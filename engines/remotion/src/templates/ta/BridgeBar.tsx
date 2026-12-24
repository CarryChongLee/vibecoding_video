// 段间对照标题条：示意段 / 回放段起点 30 帧内出现并淡出，文案取 scene.headline。
// 落画面右上（避开左上角标与 EP 编号），等宽小标 + accent 细框。
import React from 'react';
import {useVideoConfig} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {fadeIn, fadeOut, slideUp} from '../../motion';
import {monoStack, monoWeight} from './taFrame';

export const BRIDGE_FRAMES = 30;

export const BridgeBar: React.FC<{
  text: string;
  theme: string;
  localFrame: number;
  showFrames?: number;
}> = ({text, theme, localFrame, showFrames = BRIDGE_FRAMES}) => {
  const {fps} = useVideoConfig();
  const c = getTheme(theme).colors;
  if (!text || localFrame < 0 || localFrame >= showFrames) return null;
  const opacity = Math.min(fadeIn(localFrame, 0, 8), fadeOut(localFrame, showFrames - 8, 8));
  const dy = slideUp(localFrame, 0, fps, 12, 0.18);
  return (
    <div
      style={{
        position: 'absolute',
        top: 180,
        right: SAFE.right,
        opacity,
        transform: `translateY(${dy}px)`,
        border: `2px solid ${c.accent}`,
        backgroundColor: c.ground,
        color: c.accent,
        fontFamily: monoStack(theme),
        fontWeight: monoWeight(theme),
        fontSize: 28,
        lineHeight: 1.25,
        letterSpacing: '.04em',
        padding: '8px 16px',
        whiteSpace: 'nowrap',
      }}
    >
      {text}
    </div>
  );
};
