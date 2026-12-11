import React from 'react';
import {AbsoluteFill, Audio, Series, staticFile, useVideoConfig} from 'remotion';
import {CaptionTrack, type CaptionTrackStyle} from './Caption';
import {HookScene} from './scenes/HookScene';
import type {FinanceVideoProps, Scene, Theme} from './types';

const SceneContent: React.FC<{scene: Scene; theme: Theme}> = ({scene, theme}) => {
  switch (scene.type) {
    case 'hook':
      return <HookScene visual={scene.visual} theme={theme} />;
    default:
      return <HookScene visual={scene.visual} theme={theme} />;
  }
};

export const DailyFinance: React.FC<FinanceVideoProps> = ({theme, scenes}) => {
  const {fps} = useVideoConfig();

  const captionStyle: CaptionTrackStyle = {
    activeColor: theme.accentColor,
    inactiveColor: theme.textColor,
    backgroundColor: theme.backgroundColor,
    fontFamily: theme.fontFamily,
    fontSize: theme.bodySize,
    gap: theme.bodySize / 4,
    padding: theme.bodySize / 2,
  };

  return (
    <AbsoluteFill style={{backgroundColor: theme.backgroundColor}}>
      <Series>
        {scenes.map((scene) => (
          <Series.Sequence
            key={scene.id}
            durationInFrames={Math.ceil((scene.durationMs / 1000) * fps)}
          >
            <Audio src={staticFile(scene.audioSrc)} />
            <SceneContent scene={scene} theme={theme} />
            <CaptionTrack captions={scene.captions} style={captionStyle} />
          </Series.Sequence>
        ))}
      </Series>
    </AbsoluteFill>
  );
};
