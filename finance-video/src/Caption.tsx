import React from 'react';
import {AbsoluteFill, useCurrentFrame, useVideoConfig} from 'remotion';
import type {Caption} from './types';

export interface CaptionTrackStyle {
  activeColor: string;
  inactiveColor: string;
  backgroundColor: string;
  fontFamily: string;
  fontSize: number;
  gap: number;
  padding: number;
}

export const CaptionTrack: React.FC<{
  captions: Caption[];
  style: CaptionTrackStyle;
}> = ({captions, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const currentMs = (frame / fps) * 1000;

  let activeIndex = -1;
  for (let i = 0; i < captions.length; i++) {
    if (captions[i].startMs <= currentMs) {
      activeIndex = i;
    } else {
      break;
    }
  }

  return (
    <AbsoluteFill style={{justifyContent: 'flex-end', pointerEvents: 'none'}}>
      <div
        style={{
          backgroundColor: style.backgroundColor,
          padding: style.padding,
          textAlign: 'center',
        }}
      >
        {captions.map((caption, index) => (
          <span
            key={`${caption.startMs}-${index}`}
            style={{
              color: index === activeIndex ? style.activeColor : style.inactiveColor,
              fontFamily: style.fontFamily,
              fontSize: style.fontSize,
              marginRight: style.gap,
            }}
          >
            {caption.text}
          </span>
        ))}
      </div>
    </AbsoluteFill>
  );
};
