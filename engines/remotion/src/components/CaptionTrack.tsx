// 字幕轨：只认 props 里的逐句时间（来自 SRT/align.json），不按秒硬分、不估算。
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig} from 'remotion';
import {CANVAS, getTheme, SAFE, isSkeleton} from '../../../../shared/vi/tokens';
import type {Caption} from '../types';

export const CaptionTrack: React.FC<{
  captions: Caption[];
  theme: string;
  fontSize?: number;
  align?: 'center' | 'left';
  bottom?: number;
  frameOffset?: number;      // 叠加在 Sequence 内时，把相对帧还原成全局帧以取到正确字幕
}> = ({captions, theme, fontSize = 52, align = 'center', bottom = SAFE.bottom, frameOffset = 0}) => {
  const frame = useCurrentFrame() + frameOffset;
  const {fps} = useVideoConfig();
  const ms = (frame / fps) * 1000;
  const t = getTheme(theme);
  const color = t.colors.ink;
  const stack = t.fonts.subtitle.stack;

  // 优先帧号匹配，空隙帧归上一句，避免句间毫秒空隙导致字幕闪没
  const current =
    captions.find((c) => c.fromFrame !== undefined && c.toFrame !== undefined &&
                         frame >= c.fromFrame && frame < c.toFrame) ??
    captions.find((c) => c.fromFrame === undefined && c.startMs <= ms && ms < c.endMs);
  const opacity = interpolate(frame, [0, 4], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 按字数收敛字号，保证单行：可用宽度 = 画布宽 - 左右安全区。
  const n = current ? Array.from(current.text).length : 0;
  const avail = CANVAS.w - SAFE.left - SAFE.right;
  const fitted = n > 0 ? Math.max(30, Math.min(fontSize, Math.floor(avail / (n * 1.04)))) : fontSize;
  const leftAligned = align === 'left';

  return (
    <AbsoluteFill style={{pointerEvents: 'none'}}>
      {current ? (
        <div
          style={{
            position: 'absolute',
            left: leftAligned ? SAFE.left : 0,
            right: leftAligned ? 'auto' : 0,
            bottom,
            textAlign: align,
            opacity,
          }}
        >
          <span
            style={{
              display: 'inline-block',
              maxWidth: '100%',
              whiteSpace: 'nowrap',
              fontFamily: stack,
              fontWeight: 700,
              fontSize: fitted,
              lineHeight: 1.45,
              color,
              backgroundColor: t.colors.ground,
              border: `2px solid ${t.colors.ink}`,
              padding: '8px 20px',
            }}
          >
            {current.text}
          </span>
        </div>
      ) : null}
    </AbsoluteFill>
  );
};

// isSkeleton 供模板侧校验，不在本组件渲染骨架主题。
export const themeIsSkeleton = isSkeleton;
