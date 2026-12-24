// 版式 · 地图高亮（共享库，v1）。
// 地图形状由调用方（项目 kit / 期数据）内联到 spec.shapes；插件不内置地图、不读 staticFile。
// 底图铺开 → regions 依数组顺序逐区描线 → 填充点亮 → 标签落位 → chips/note。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {alpha} from '../palette';
import {progress, reveal} from '../curve';
import {CardFrame, ChipRow, Kicker, Note, Title} from '../primitives';

export type MapHighlightProps = {spec: SpecOf<'mapHighlight'>; ctx: StageContext};

/** 由绝对坐标路径近似求标签落点（取全部坐标点的均值；不测 DOM）。 */
export const pathCenter = (d: string): {x: number; y: number} => {
  const nums = d.match(/-?(?:\d+\.?\d*|\.\d+)/g) ?? [];
  let sx = 0;
  let sy = 0;
  let n = 0;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    sx += Number.parseFloat(nums[i]);
    sy += Number.parseFloat(nums[i + 1]);
    n += 1;
  }
  return n > 0 ? {x: sx / n, y: sy / n} : {x: 0, y: 0};
};

const MAP_HEIGHT = 600;

export const MapHighlightLayout: React.FC<MapHighlightProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const frame = ctx.localFrame;
  const at = ctx.at;

  const shapeMap = new Map(spec.shapes.map((s) => [s.id, s]));
  const baseP = reveal(frame, -8, 16);
  const kickerP = reveal(frame, -8, 14);
  const titleP = reveal(frame, -8, 16);
  const defaultTone = spec.tone ?? 'accent';

  const toneColor = (tone?: 'accent' | 'ink' | 'muted'): string => {
    const tt = tone ?? defaultTone;
    return tt === 'ink' ? c.ink : tt === 'muted' ? c.muted : c.accent;
  };

  return (
    <CardFrame ctx={ctx}>
      {spec.kicker ? <Kicker text={spec.kicker} ctx={ctx} p={kickerP} /> : null}
      {spec.title ? (
        <Title
          text={spec.title}
          ctx={ctx}
          p={titleP}
          size={64}
          style={{marginTop: spec.kicker ? 14 : 0, marginBottom: 18}}
        />
      ) : null}

      <div style={{position: 'relative', width: '100%', height: MAP_HEIGHT}}>
        <svg
          width="100%"
          height="100%"
          viewBox={spec.viewBox.join(' ')}
          preserveAspectRatio="xMidYMid meet"
          style={{overflow: 'visible'}}
        >
          {/* 底图：所有区域淡描边铺底 */}
          {spec.shapes.map((s) => (
            <path
              key={`base-${s.id}`}
              d={s.d}
              fill={spec.base === 'fill' ? alpha(c.ink, '0D') : 'none'}
              stroke={alpha(c.ink, '40')}
              strokeWidth={2.4}
              strokeLinejoin="round"
              opacity={baseP}
            />
          ))}

          {/* 高亮区域：顺序描线 + 填充点亮 + 标签 */}
          {spec.regions.map((region, i) => {
            const shape = shapeMap.get(region.id);
            if (!shape) {
              return null;
            }
            const start = at(8 + i * 10);
            const drawP = progress(frame, start, start + 18);
            const fillP = reveal(frame, start + 10, 18);
            const labelP = reveal(frame, start + 18, 12);
            const color = toneColor(region.tone);
            const pt = pathCenter(shape.d);
            const label = region.label ?? shape.name ?? region.id;
            return (
              <g key={`mark-${region.id}`}>
                <path
                  d={shape.d}
                  fill={alpha(color, '22')}
                  fillOpacity={fillP}
                  stroke={color}
                  strokeWidth={5}
                  strokeLinejoin="round"
                  pathLength={1}
                  strokeDasharray={1}
                  strokeDashoffset={1 - drawP}
                />
                <text
                  x={pt.x}
                  y={pt.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fontSize={30}
                  fontWeight={700}
                  fontFamily={t.fonts.subtitle.stack}
                  fill={c.ink}
                  stroke={c.ground}
                  strokeWidth={5}
                  paintOrder="stroke"
                  opacity={labelP}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(30)} style={{marginTop: 10}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(42)} style={{marginTop: 22}} />
    </CardFrame>
  );
};
