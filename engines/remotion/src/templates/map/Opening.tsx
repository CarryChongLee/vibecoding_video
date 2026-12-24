// 一城一产 · 宜昌片头（5s / 150 帧 @30fps）· 零生图。
// 开场钩子：等距城市线稿逐笔绘制而出（LineArtShot），栏目名随后淡入。
// 不做封面式播放按钮/毛笔字；动效全由 useCurrentFrame 派生，色值字体走 getTheme。
import React from 'react';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {CANVAS, getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {PaperColumnTag, PaperSeal} from '../../components/PaperLedger';
import {LineArtShot} from './LineArtShot';
import {fadeIn} from '../../motion';

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

export const OPENING_FRAMES = 150;

export const Opening: React.FC<{theme?: string}> = ({theme = 'paper'}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const c = t.colors;
  const titleFont = t.fonts.title;

  // 主视觉：等距城市线稿逐笔绘制，整段片头都在描线，描完不淡出（片头短，留线条成品）。
  // 栏目名：描线过半后淡入上移，点明"一城一产"。
  const nameP = interpolate(f, [48, 80], [0, 1], clamp);
  const nameY = interpolate(f, [48, 80], [22, 0], clamp);
  // AI 标识：右下角一次，字高 56px ≥54px，持续 f<=78（约 2.6s ≥2s）。
  const aiP = fadeIn(f, 0, 6);
  const aiVisible = f <= 78;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack}}>
      {/* 主视觉：等距城市逐笔描线，复用 shot02 的骨架数据 */}
      <LineArtShot
        lineworkSrc="china-industry-map/yichang/assets/linework/shot02.json"
        visual="china-industry-map/yichang/assets/storyboard/shot02.png"
        theme={theme}
        localFrame={f}
        holdFrames={OPENING_FRAMES}
      />

      {/* 顶部装帧：朱砂细条 + 栏目标签，代码叠加 */}
      <div style={{position: 'absolute', top: 0, left: 0, width: CANVAS.w, height: 10,
                   backgroundColor: c.accent, opacity: fadeIn(f, 0, 8)}} />
      <div style={{position: 'absolute', top: SAFE.top, left: SAFE.left}}>
        <PaperColumnTag text="栏 目" theme={theme} delay={6} />
      </div>

      {/* 栏目名：描线过半后淡入，落在底部留白区，避开主视觉不压线稿 */}
      <div style={{position: 'absolute', left: SAFE.left, bottom: SAFE.bottom + 150,
                   fontFamily: titleFont.stack, fontWeight: titleFont.weight,
                   fontSize: 96, color: c.ink, letterSpacing: '0.06em',
                   opacity: nameP, transform: `translateY(${nameY}px)`}}>
        一城一产
      </div>

      {/* 「记」字朱砂印章：左下，避让右下 AI 标识 */}
      <div style={{position: 'absolute', left: SAFE.left, bottom: SAFE.bottom}}>
        <PaperSeal theme={theme} size={96} delay={40} />
      </div>

      {aiVisible ? (
        <div style={{position: 'absolute', right: SAFE.right, bottom: SAFE.bottom,
                     fontFamily: t.fonts.subtitle.stack, fontWeight: 700, fontSize: 56,
                     color: c.ink, backgroundColor: c.ground, border: `2px solid ${c.accent}`,
                     padding: '12px 22px', opacity: aiP}}>
          人工智能生成合成
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
