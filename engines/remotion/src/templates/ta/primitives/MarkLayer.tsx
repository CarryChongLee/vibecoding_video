// 标注层：高点/低点/颈线/背离/区间 的引出标记（圆点 + 引线 + 等宽文字标签），全部 accent 色。
// 纪律：引出点与 K 线本体（含影线中心轴）水平间距 >= 18px，不贴体、不从实体内部穿过；
//       标签优先抬到锚点上方（顶部空间不足则落到下方），多个标签自动纵向错开 34px；
//       标签带 ground 底衬（不是 K 线本体），压在 K 线群上仍可读。
import React from 'react';
import {interpolate} from 'remotion';
import {getTheme} from '../../../../../../shared/vi/tokens';
import {RHYTHM_TA, monoStack, monoWeight} from '../taFrame';
import type {TaMarkKind} from '../taTypes';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const LABEL_GAP = 34;       // 相邻标签纵向最小间距（像素）
const LABEL_LIFT = 34;      // 标签默认抬到锚点上方的高度
const FONT = 26;

export type TaMarkPin = {
  px: number;                  // 锚点像素 x
  py: number;                  // 锚点像素 y
  kind: TaMarkKind;
  label?: string;
  fromFrame: number;           // 出现的绝对帧号
};

export type MarkLayerProps = {
  pins: TaMarkPin[];
  frame: number;               // 当前绝对帧号
  theme: string;
  plotX: number;               // 绘图区左边界（决定标签往左还是往右放）
  plotW: number;
  plotY: number;               // 绘图区上边界（决定标签抬到上方还是落到下方）
  plotH: number;
};

export const MarkLayer: React.FC<MarkLayerProps> = ({
  pins,
  frame,
  theme,
  plotX,
  plotW,
  plotY,
  plotH,
}) => {
  const colors = getTheme(theme).colors;
  const accent = colors.accent;
  const ground = colors.ground;
  const mono = monoStack(theme);
  const weight = monoWeight(theme);

  // 先排版：标签纵向位置（优先上方，重叠则继续往上/往下错开）
  const laid: {pin: TaMarkPin; labelY: number}[] = [];
  for (const pin of pins) {
    let labelY = pin.py - LABEL_LIFT;
    if (labelY < plotY + 14) labelY = pin.py + LABEL_LIFT;
    if (labelY > plotY + plotH - 14) labelY = pin.py - LABEL_LIFT;
    if (pin.label) {
      let guard = 0;
      while (laid.some((l) => Math.abs(l.labelY - labelY) < LABEL_GAP) && guard < 20) {
        labelY -= LABEL_GAP;
        if (labelY < plotY + 14) labelY = pin.py + LABEL_LIFT + guard * LABEL_GAP;
        guard += 1;
      }
    }
    laid.push({pin, labelY});
  }

  return (
    <g>
      {laid.map(({pin, labelY}, i) => {
        const local = frame - pin.fromFrame;
        if (local < 0) return null;
        const p = interpolate(local, [0, RHYTHM_TA.mark], [0, 1], CLAMP);
        const dir = pin.px < plotX + plotW * 0.8 ? 1 : -1;   // 往空间大的一侧引出
        const x0 = pin.px + dir * 18;
        const x1 = pin.px + dir * 26;
        const textX = pin.px + dir * 32;
        const anchor = dir === 1 ? 'start' : 'end';
        const text = pin.label ?? '';
        const tw = text.length * FONT;
        const chipX = dir === 1 ? textX - 6 : textX - tw - 6;
        const chipY = labelY - 18;
        const elbowY = labelY;
        return (
          <g key={`${pin.kind}-${i}`} opacity={p}>
            <line
              x1={x0}
              y1={pin.py}
              x2={x0 + (x1 - x0) * p}
              y2={pin.py}
              stroke={accent}
              strokeWidth={2}
            />
            <circle cx={x1} cy={pin.py} r={4.5 * p} fill={accent} />
            {text ? (
              <>
                {/* 引线：从锚点圆点走到标签水平线（抬上/落下都成立） */}
                <line x1={x1} y1={pin.py} x2={x1} y2={elbowY} stroke={accent} strokeWidth={2} />
                <line
                  x1={x1}
                  y1={elbowY}
                  x2={x1 + dir * 6}
                  y2={elbowY}
                  stroke={accent}
                  strokeWidth={2}
                />
                {/* 底衬：让标签压在 K 线群上仍然可读（ground 底，不是 K 线本体色） */}
                <rect
                  x={chipX}
                  y={chipY}
                  width={tw + 12}
                  height={FONT + 8}
                  fill={ground}
                  opacity={0.78}
                />
                <text
                  x={textX}
                  y={labelY + 9}
                  textAnchor={anchor}
                  fontFamily={mono}
                  fontWeight={weight}
                  fontSize={FONT}
                  fill={accent}
                >
                  {text}
                </text>
              </>
            ) : null}
          </g>
        );
      })}
    </g>
  );
};
