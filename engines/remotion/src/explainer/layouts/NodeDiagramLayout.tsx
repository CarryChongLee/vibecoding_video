// 版式 · 节点关系图（共享库，v1）。
// nodes/edges 只写语义；位置由 nodeLayout.ts 归一化计算。节点依次入场，边用 pathLength=1 的 dash 描出。
import React from 'react';
import {getTheme} from '../../../../../shared/vi/tokens';
import type {SpecOf} from '../spec';
import type {StageContext} from '../box';
import {progress, reveal} from '../curve';
import {CardFrame, ChipRow, Kicker, Note, Title} from '../primitives';
import {computeNodeLayout, type Box} from './nodeLayout';

export type NodeDiagramProps = {spec: SpecOf<'nodeDiagram'>; ctx: StageContext};

const DIAGRAM_HEIGHT = 700;

export const NodeDiagramLayout: React.FC<NodeDiagramProps> = ({spec, ctx}) => {
  const t = getTheme(ctx.theme);
  const c = t.colors;
  const p = ctx.palette;
  const frame = ctx.localFrame;
  const at = ctx.at;
  const boxW = ctx.contentBox.w;

  const {boxes} = computeNodeLayout(spec, {w: boxW, h: DIAGRAM_HEIGHT});
  const kickerP = reveal(frame, -8, 14);
  const titleP = reveal(frame, -8, 16);

  const nodeStart = (i: number): number => at(i * 4) - 6;
  const edgeStart = (i: number): number => at(14 + i * 4);

  const edgeColor = (e: {dashed?: boolean}): string => (e.dashed ? c.muted : c.accent);

  return (
    <CardFrame ctx={ctx}>
      {spec.kicker ? <Kicker text={spec.kicker} ctx={ctx} p={kickerP} /> : null}
      {spec.title ? (
        <Title
          text={spec.title}
          ctx={ctx}
          p={titleP}
          size={64}
          style={{marginTop: spec.kicker ? 14 : 0, marginBottom: 16}}
        />
      ) : null}

      <div style={{position: 'relative', width: '100%', height: DIAGRAM_HEIGHT}}>
        <svg
          width={boxW}
          height={DIAGRAM_HEIGHT}
          viewBox={`0 0 ${boxW} ${DIAGRAM_HEIGHT}`}
          style={{position: 'absolute', left: 0, top: 0, overflow: 'visible'}}
        >
          {spec.edges.map((e, i) => {
            const a: Box | undefined = boxes[e.from];
            const b: Box | undefined = boxes[e.to];
            if (!a || !b) {
              return null;
            }
            // 连线只接节点边缘（竖向走上下边、横向走左右边），不穿过半透明卡片底。
            let sx = a.x + a.w / 2;
            let sy = a.y + a.h / 2;
            let tx = b.x + b.w / 2;
            let ty = b.y + b.h / 2;
            const xGap = b.x - a.x;
            const yGap = b.y - a.y;
            if (Math.abs(yGap) >= Math.abs(xGap)) {
              sx = a.x + a.w / 2;
              tx = b.x + b.w / 2;
              if (yGap >= 0) {
                sy = a.y + a.h;
                ty = b.y;
              } else {
                sy = a.y;
                ty = b.y + b.h;
              }
            } else {
              sy = a.y + a.h / 2;
              ty = b.y + b.h / 2;
              if (xGap >= 0) {
                sx = a.x + a.w;
                tx = b.x;
              } else {
                sx = a.x;
                tx = b.x + b.w;
              }
            }
            const start = edgeStart(i);
            const ep = progress(frame, start, start + 14);
            const opacity = reveal(frame, start, 10);
            const color = edgeColor(e);
            return (
              <g key={`edge-${i}`}>
                <path
                  d={`M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${tx.toFixed(1)} ${ty.toFixed(1)}`}
                  fill="none"
                  stroke={color}
                  strokeWidth={3}
                  strokeLinecap="round"
                  pathLength={1}
                  strokeDasharray={e.dashed ? '0.035 0.03' : 1}
                  strokeDashoffset={e.dashed ? 0 : 1 - ep}
                  opacity={opacity}
                />
                {e.label ? (
                  <text
                    x={(sx + tx) / 2}
                    y={(sy + ty) / 2 - 12}
                    textAnchor="middle"
                    fontSize={24}
                    fontWeight={700}
                    fontFamily={t.fonts.subtitle.stack}
                    fill={c.muted}
                    stroke={c.ground}
                    strokeWidth={4}
                    paintOrder="stroke"
                    opacity={opacity}
                  >
                    {e.label}
                  </text>
                ) : null}
              </g>
            );
          })}
        </svg>

        {spec.nodes.map((n, i) => {
          const b: Box | undefined = boxes[n.id];
          if (!b) {
            return null;
          }
          const np = reveal(frame, nodeStart(i), 14);
          const accent = n.tone === 'accent';
          const radius = 16;
          return (
            <div
              key={n.id}
              style={{
                position: 'absolute',
                left: b.x,
                top: b.y,
                width: b.w,
                height: b.h,
                boxSizing: 'border-box',
                borderRadius: radius,
                border: `1.5px solid ${accent ? c.accent : p.panelBorder}`,
                backgroundColor: p.panelBg,
                boxShadow: p.shadow,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 4,
                opacity: np,
                transform: `translateY(${(1 - np) * 14}px) scale(${0.94 + 0.06 * np})`,
              }}
            >
              <span
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 36,
                  lineHeight: 1.1,
                  letterSpacing: '0.02em',
                  color: accent ? c.accent : c.ink,
                  whiteSpace: 'nowrap',
                }}
              >
                {n.label}
              </span>
              {n.sub ? (
                <span
                  style={{
                    fontFamily: t.fonts.subtitle.stack,
                    fontWeight: 600,
                    fontSize: 22,
                    lineHeight: 1.1,
                    color: c.muted,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {n.sub}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>

      <ChipRow chips={spec.chips} ctx={ctx} frame={frame} at={at(24)} style={{marginTop: 10}} />
      <Note text={spec.note} ctx={ctx} frame={frame} at={at(36)} style={{marginTop: 20}} />
    </CardFrame>
  );
};
