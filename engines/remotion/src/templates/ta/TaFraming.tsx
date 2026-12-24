// 装帧层（代码叠加，绝不交给生成图）：左上品牌角标 + 系列编号 + 底部常驻免责小字。
// 全片每帧在位（不做随时间淡入淡出，避免首帧缺角标）；颜色/字体一律 getTheme(theme)。
import React from 'react';
import {getTheme, SAFE, CANVAS} from '../../../../../shared/vi/tokens';
import {monoStack, monoWeight} from './taFrame';

export type TaFramingProps = {
  theme: string;
  brand: string;
  episodeNo: number;
  episodeTotal: number;
  disclaimer: string;
};

export const TaFraming: React.FC<TaFramingProps> = ({
  theme,
  brand,
  episodeNo,
  episodeTotal,
  disclaimer,
}) => {
  const t = getTheme(theme);
  const c = t.colors;
  const mono = monoStack(theme);
  const monoW = monoWeight(theme);
  const no = String(episodeNo).padStart(2, '0');

  return (
    <>
      {/* 左上「梨子的技术笔记」荧光细框等宽角标（corner_tag 气质） */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top,
          left: SAFE.left,
          display: 'inline-block',
          border: `2px solid ${c.accent}`,
          backgroundColor: c.ground,
          color: c.accent,
          fontFamily: mono,
          fontWeight: monoW,
          fontSize: 30,
          lineHeight: 1.2,
          letterSpacing: '.06em',
          padding: '8px 16px',
        }}
      >
        {brand}
      </div>

      {/* 第二行：系列编号 EP.0N / 20 */}
      <div
        style={{
          position: 'absolute',
          top: SAFE.top + 64,
          left: SAFE.left,
          fontFamily: mono,
          fontWeight: monoW,
          fontSize: 26,
          lineHeight: 1.2,
          letterSpacing: '.08em',
          color: c.muted,
        }}
      >
        {`EP.${no} / ${episodeTotal}`}
      </div>

      {/* 底部常驻免责小字（在字幕带之下，不与字幕重叠）；按句号断行，保持逐字不改 */}
      <div
        style={{
          position: 'absolute',
          top: 1560,
          left: SAFE.left,
          width: CANVAS.w - SAFE.left - SAFE.right,
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 400,
          fontSize: 24,
          lineHeight: 1.4,
          color: c.muted,
        }}
      >
        {(disclaimer.match(/[^。]*。/g) ?? [disclaimer]).map((seg, i) => (
          <div key={i}>{seg}</div>
        ))}
      </div>
    </>
  );
};
