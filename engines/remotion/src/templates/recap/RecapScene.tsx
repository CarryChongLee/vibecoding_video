// 场景渲染器：主视觉截图居中 contain 完整显示（完整不裁切、无缩放包装、无裁切展示区），
// 论点大字 / 高赞原话卡 / 数字来源角标由代码叠加；涨红跌绿只用于 metric.tone 对应的数字与方向。
// 动效仅用 useCurrentFrame() 派生的 fadeIn/slideUp（frame → interpolate），不用 CSS 过渡/关键帧动画。
import React from 'react';
import {staticFile} from 'remotion';
import {CANVAS, SAFE, SEMANTIC, getTheme, isSkeleton} from '../../../../../shared/vi/tokens';
import {fadeIn, slideUp} from '../../motion';
import type {RecapScene as RecapSceneType} from '../../types';

// 主视觉区：竖屏中部承载横版截图；contain 让截图完整缩放居中，不裁切、不缩放包装。
// 区域 600–1320，横版截图（约 1170×670）contain 后实际落在 711–1209，正好在屏幕正中。
const SHOT_TOP = 600;
const SHOT_H = 720;

export type RecapSceneProps = {
  scene: RecapSceneType;
  frame: number;
  theme: string;
};

export const RecapScene: React.FC<RecapSceneProps> = ({scene, frame, theme}) => {
  const t = getTheme(theme);

  if (isSkeleton(theme)) {
    throw new Error(`recap 场景不能渲染骨架主题：${theme}`);
  }

  const local = Math.max(0, frame - scene.fromFrame);
  const c = t.colors;
  const titleFont = t.fonts.title.stack;
  const titleWeight = t.fonts.title.weight;
  const subFont = t.fonts.subtitle.stack;
  const subWeight = t.fonts.subtitle.weight;

  // token 强调色铺底；仅 metric 数字与方向使用 SEMANTIC.up/down，绝不作用于背景/边框/品牌。
  const tone = scene.metric?.tone ?? 'neutral';
  const metricColor = tone === 'up' ? SEMANTIC.up : tone === 'down' ? SEMANTIC.down : c.ink;
  const arrow = tone === 'up' ? '▲' : tone === 'down' ? '▼' : '';

  return (
    <>
      {/* 主视觉：截图居中 contain 完整显示；token 底色衬底避免 contain 留白突兀，无缩放包装/裁切展示区 */}
      {scene.visual ? (
        <div
          style={{
            position: 'absolute',
            top: SHOT_TOP,
            left: SAFE.left,
            width: CANVAS.w - SAFE.left - SAFE.right,
            height: SHOT_H,
            backgroundColor: c.ground,
          }}
        >
          <img
            src={staticFile(scene.visual)}
            style={{width: '100%', height: '100%', objectFit: 'contain'}}
            alt=""
          />
        </div>
      ) : null}

      {/* 论点大字：场景起点按帧淡入 + 上浮（截图区上方） */}
      {scene.headline ? (
        <div
          style={{
            position: 'absolute',
            top: SAFE.top + 130,
            left: SAFE.left,
            width: CANVAS.w - SAFE.left - SAFE.right,
            fontFamily: titleFont,
            fontWeight: titleWeight,
            fontSize: 76,
            lineHeight: 1.18,
            letterSpacing: '.02em',
            color: c.ink,
            opacity: fadeIn(local, 2, 12),
            transform: `translateY(${slideUp(local, 2, CANVAS.fps, 18)}px)`,
          }}
        >
          {scene.headline}
        </div>
      ) : null}

      {/* 数字角标：只有数字与方向着色（涨红跌绿），标签保持 token 次要色（截图区上方） */}
      {scene.metric ? (
        <div
          style={{
            position: 'absolute',
            top: SAFE.top + 320,
            left: SAFE.left,
            fontFamily: subFont,
            opacity: fadeIn(local, 6, 10),
          }}
        >
          <div style={{fontSize: 28, fontWeight: subWeight, color: c.muted, letterSpacing: '.08em'}}>
            {scene.metric.label}
          </div>
          <div style={{fontSize: 64, fontWeight: titleWeight, color: metricColor, lineHeight: 1.2}}>
            {arrow ? `${arrow} ` : ''}{scene.metric.value}
          </div>
        </div>
      ) : null}

      {/* 股民高赞原话卡：移到截图区下方、字幕上方，避免压住 contain 截图；引文与来源均来自稿/sentiment */}
      {scene.quote ? (
        <div
          style={{
            position: 'absolute',
            top: SHOT_TOP + SHOT_H + 80,
            left: SAFE.left,
            width: CANVAS.w - SAFE.left - SAFE.right,
            borderLeft: `6px solid ${c.accent}`,
            paddingLeft: 24,
            opacity: fadeIn(local, 8, 12),
          }}
        >
          <div style={{fontFamily: subFont, fontWeight: subWeight, fontSize: 44, lineHeight: 1.45, color: c.ink}}>
            “{scene.quote.text}”
          </div>
          <div style={{fontFamily: subFont, fontSize: 26, color: c.muted, marginTop: 14}}>
            —— {scene.quote.source}
          </div>
        </div>
      ) : null}

      {/* 数字/事实来源角标（每屏一次，随场景淡入，位于截图区下方） */}
      {scene.sourceNote ? (
        <div
          style={{
            position: 'absolute',
            bottom: SAFE.bottom + 140,
            left: SAFE.left,
            width: CANVAS.w - SAFE.left - SAFE.right,
            fontFamily: subFont,
            fontSize: 24,
            color: c.muted,
            opacity: fadeIn(local, 10, 12),
          }}
        >
          {scene.sourceNote}
        </div>
      ) : null}
    </>
  );
};
