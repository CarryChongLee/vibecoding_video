import React from 'react';
import {AbsoluteFill} from 'remotion';
import type {SceneVisual, Theme} from '../types';

export const HookScene: React.FC<{
  visual: SceneVisual;
  theme: Theme;
}> = ({visual, theme}) => {
  return (
    <AbsoluteFill
      style={{
        backgroundColor: theme.backgroundColor,
        color: theme.textColor,
        fontFamily: theme.fontFamily,
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      {visual.kicker ? (
        <div style={{fontSize: theme.bodySize, color: theme.accentColor}}>
          {visual.kicker}
        </div>
      ) : null}
      {visual.headline ? (
        <div style={{fontSize: theme.titleSize, textAlign: 'center'}}>
          {visual.headline}
        </div>
      ) : null}
      {visual.bigValue ? (
        <div style={{fontSize: theme.titleSize, color: theme.accentColor}}>
          {visual.bigValue}
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
