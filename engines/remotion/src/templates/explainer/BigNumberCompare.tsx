// 版式 A · 分屏大数字 + 芯片 chip（terminal 深色，localFrame 0–120）。
// 左右各一张深色面板：左 1.0（ink）+ 右 2.0（accent），元素级上滑/淡入 + 数字 scale 0.92→1，
// 落地后两枚黑底 chip 依次弹出。所有动效由 props.frame（场景内帧号）推导。
import React from 'react';
import {AbsoluteFill} from 'remotion';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {BigNumberCompareData} from './sceneData';
import {reveal} from './motion';
import {alpha, monoStack, PhraseChip} from './primitives';

const PANEL_TOP = 136;
const PANEL_HEIGHT = 588;

type SidePanelProps = {
  theme: string;
  frame: number;
  at: number;
  kicker: string;
  value: string;
  desc: string;
  /** 右屏 2.0 用强调色 + 荧光描边，与左屏拉开主次。 */
  emphasis: boolean;
};

const SidePanel: React.FC<SidePanelProps> = ({theme, frame, at, kicker, value, desc, emphasis}) => {
  const t = getTheme(theme);
  const c = t.colors;
  // 面板主体入场预卷 8 帧：localFrame 0（整片首帧/海报帧）时面板已可见，避免空帧；
  // kicker / number / desc 的相对时序（at / at+4 / at+18）保持验收口径不变。
  const panelP = reveal(frame, at - 8, 18);
  const kickerP = reveal(frame, at, 10);
  // 数字同样预卷 8 帧：面板底 rgba(255,255,255,0.035) 与深底的色差仅 ~8（低于像素判据 24），
  // 光靠面板在帧 0 仍会被判为空帧，故让「1.0」在 localFrame 0 已半透明在位（~0.70 进度）。
  const numP = reveal(frame, at - 8, 24);
  const descP = reveal(frame, at + 18, 16);
  return (
    <div
      style={{
        position: 'relative',
        flex: '1 1 0',
        height: PANEL_HEIGHT,
        borderRadius: 28,
        boxSizing: 'border-box',
        padding: '56px 64px',
        overflow: 'hidden',
        backgroundColor: emphasis ? alpha(c.accent, '0D') : 'rgba(255,255,255,0.035)',
        border: `1px solid ${emphasis ? alpha(c.accent, '33') : alpha(c.ink, '1A')}`,
        opacity: panelP,
        transform: `translateY(${(1 - panelP) * 28}px)`,
      }}
    >
      {/* 面板顶边强调线：右屏荧光、左屏钢灰 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: 4,
          backgroundColor: emphasis ? c.accent : alpha(c.ink, '33'),
        }}
      />
      <div
        style={{
          fontFamily: monoStack(theme),
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '0.2em',
          lineHeight: 1,
          color: emphasis ? c.accent : c.muted,
          opacity: kickerP,
        }}
      >
        {kicker}
      </div>
      <div
        style={{
          marginTop: 26,
          fontFamily: t.fonts.title.stack,
          fontWeight: t.fonts.title.weight,
          fontSize: 320,
          lineHeight: 0.9,
          letterSpacing: '-0.02em',
          whiteSpace: 'nowrap',
          color: emphasis ? c.accent : c.ink,
          opacity: numP,
          transform: `scale(${0.92 + 0.08 * numP})`,
          transformOrigin: 'left bottom',
        }}
      >
        {value}
      </div>
      <div
        style={{
          marginTop: 34,
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 700,
          fontSize: 46,
          lineHeight: 1.2,
          letterSpacing: '0.02em',
          color: c.ink,
          opacity: descP * 0.92,
          transform: `translateY(${(1 - descP) * 14}px)`,
        }}
      >
        {desc}
      </div>
    </div>
  );
};

export const BigNumberCompare: React.FC<{
  data: BigNumberCompareData;
  theme: string;
  frame: number;
}> = ({data, theme, frame}) => {
  const t = getTheme(theme);
  const c = t.colors;
  return (
    <AbsoluteFill
      style={{
        backgroundColor: c.ground,
        backgroundImage: `radial-gradient(circle at 78% 26%, ${alpha(c.accent, '14')} 0%, rgba(0,0,0,0) 46%), radial-gradient(circle at 20% 82%, ${alpha(c.ink, '0F')} 0%, rgba(0,0,0,0) 52%)`,
      }}
    >
      <div style={{position: 'absolute', left: 80, right: 80, top: PANEL_TOP, display: 'flex', gap: 56}}>
        <SidePanel
          theme={theme}
          frame={frame}
          at={data.left.at}
          kicker={data.left.kicker}
          value={data.left.value}
          desc={data.left.desc}
          emphasis={false}
        />
        <SidePanel
          theme={theme}
          frame={frame}
          at={data.right.at}
          kicker={data.right.kicker}
          value={data.right.value}
          desc={data.right.desc}
          emphasis
        />
      </div>
      {/* 中缝淡分隔线：自上而下淡入淡出，不抢数字 */}
      <div
        style={{
          position: 'absolute',
          left: 958,
          top: PANEL_TOP + 100,
          width: 4,
          height: PANEL_HEIGHT - 200,
          background: `linear-gradient(180deg, rgba(0,0,0,0) 0%, ${alpha(c.ink, '30')} 50%, rgba(0,0,0,0) 100%)`,
        }}
      />
      {/* 两枚黑底短语 chip：依次弹出 */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: PANEL_TOP + PANEL_HEIGHT + 42,
          display: 'flex',
          justifyContent: 'center',
          gap: 44,
        }}
      >
        {data.chips.map((chip) => (
          <PhraseChip key={chip.text} text={chip.text} theme={theme} frame={frame} at={chip.at} />
        ))}
      </div>
    </AbsoluteFill>
  );
};
