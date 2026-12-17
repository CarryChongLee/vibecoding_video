import React from 'react';
import {Composition, type CalculateMetadataFunction} from 'remotion';
import {DailyFinance} from './DailyFinance';
import type {FinanceVideoProps} from './types';

const MINIMAL_PROPS: FinanceVideoProps = {
  theme: {
    backgroundColor: '#0B1020',
    textColor: '#FFFFFF',
    accentColor: '#4CC9F0',
    positiveColor: '#26C281',
    negativeColor: '#F25F5C',
    fontFamily: 'sans-serif',
    cardStyle: 'flat',
    titleSize: 72,
    bodySize: 36,
  },
  scenes: [
    {
      id: 'hook',
      type: 'hook',
      audioSrc: 'audio/s01.mp3',
      captions: [
        {text: '今天', startMs: 0, endMs: 400},
        {text: '市场', startMs: 500, endMs: 900},
        {text: '宽度', startMs: 1000, endMs: 1400},
      ],
      durationMs: 2000,
      visual: {
        kicker: '市场观察',
        headline: '财经口播示例',
        bigValue: '2.3%',
      },
    },
  ],
};

const calculateMetadata: CalculateMetadataFunction<Record<string, unknown>> = ({props}) => {
  const typedProps = props as unknown as FinanceVideoProps;
  return {
    durationInFrames: Math.ceil(
      (typedProps.scenes.reduce((sum, scene) => sum + scene.durationMs, 0) / 1000) * 30,
    ),
  };
};

export const Root: React.FC = () => {
  return (
    <Composition
      id="DailyFinance"
      component={DailyFinance as unknown as React.FC<Record<string, unknown>>}
      fps={30}
      width={1080}
      height={1920}
      calculateMetadata={calculateMetadata}
      defaultProps={MINIMAL_PROPS as unknown as Record<string, unknown>}
    />
  );
};
