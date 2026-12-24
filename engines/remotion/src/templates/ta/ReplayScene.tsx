// 回放段：真实 A 股历史日线（前复权）逐根揭示 + 成交量带 + 日期轴 + 名称/区间/前复权标头 + markers 标注。
// 数据来自 episodes/<slug>/data/bars.json（经 sync_assets.py --data 落 public，fetch 取数）；只画真实数据，不造数。
// 颜色纪律：K 线柱体/量柱只用 SEMANTIC.up/down（平盘 muted），结构线与标注只用 accent。
import React from 'react';
import {getTheme, CANVAS, SEMANTIC} from '../../../../../shared/vi/tokens';
import type {Scene} from '../../types';
import {useBars} from './useBars';
import {
  CHART,
  PRICE_BOX,
  RHYTHM_TA,
  VOL_BOX,
  bodyWidth,
  fmtDate,
  indexToX,
  monoStack,
  monoWeight,
  priceToY,
  replayScale,
  volToH,
} from './taFrame';
import {CandleShape} from './primitives/CandleShape';
import {ChartAxes} from './primitives/ChartAxes';
import {MarkLayer, type TaMarkPin} from './primitives/MarkLayer';
import {CurveShape} from './primitives/CurveShape';
import {boll, kdj, macd, sma} from './indicators';
import {interpolate} from 'remotion';
import type {Maybe} from './indicators';

const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

/** 指标值 -> 副图（成交量带）像素点；全 null 序列返回空数组（不画假信号） */
const indicatorPoints = (
  values: Maybe[],
  n: number,
): {x: number; y: number}[] => {
  const valid = values.filter((v): v is number => v !== null);
  if (valid.length < 2) return [];
  let lo = valid[0];
  let hi = valid[0];
  for (const v of valid) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = hi - lo || Math.max(1, Math.abs(hi) * 0.05);
  const pad = span * 0.12;
  const min = lo - pad;
  const max = hi + pad;
  const pts: {x: number; y: number}[] = [];
  for (let i = 0; i < n; i += 1) {
    const v = values[i];
    if (v === null || v === undefined) continue;
    const ratio = (max - v) / (max - min);
    pts.push({
      x: indexToX(i, n, PRICE_BOX),
      y: VOL_BOX.y + Math.max(0, Math.min(1, ratio)) * VOL_BOX.h,
    });
  }
  return pts;
};

export const ReplayScene: React.FC<{
  scene: Scene;
  frame: number;
  theme: string;
  projectId: string;
  slug: string;
}> = ({scene, frame, theme, projectId, slug}) => {
  const replay = scene.replay;
  const state = useBars(projectId, slug, replay?.dataFile ?? '');
  const c = getTheme(theme).colors;
  const mono = monoStack(theme);
  const monoW = monoWeight(theme);

  if (!replay) return null;

  const sFrom = scene.fromFrame ?? 0;
  const span = Math.max(1, (scene.toFrame ?? sFrom + 1) - sFrom);

  if (!state.meta || !Array.isArray(state.meta.bars) || state.meta.bars.length === 0) {
    return (
      <div
        style={{
          position: 'absolute',
          left: CHART.x,
          top: CHART.y + 420,
          width: CHART.w,
          textAlign: 'center',
          fontFamily: mono,
          fontWeight: monoW,
          fontSize: 30,
          color: c.muted,
        }}
      >
        行情数据未就绪（data/bars.json）
      </div>
    );
  }

  const bars = state.meta.bars;
  const n = bars.length;
  const scale = replayScale(bars);
  const toY = (price: number): number => priceToY(price, scale, PRICE_BOX);
  const bodyW = bodyWidth(n, PRICE_BOX);
  const reveal = Math.round(0.55 * span);
  const stagger = reveal / n;
  const barGrow = Math.max(2, Math.min(RHYTHM_TA.barGrow, Math.round(stagger)));

  let maxVol = 0;
  for (const b of bars) {
    if (b.v > maxVol) maxVol = b.v;
  }

  const labelIdx: number[] = [];
  [0, Math.floor((n - 1) / 4), Math.floor((n - 1) / 2), Math.floor(((n - 1) * 3) / 4), n - 1].forEach((i) => {
    if (i >= 0 && i < n && labelIdx.indexOf(i) < 0) labelIdx.push(i);
  });
  const dateLabels = labelIdx.map((i) => ({
    x: indexToX(i, n, PRICE_BOX),
    text: fmtDate(bars[i].d),
  }));

  // markers：必须在对应 K 线揭示完成后才出现（0.30*span 与"该根揭示完"取较晚者）
  const pins: TaMarkPin[] = [];
  replay.markers.forEach((m, k) => {
    const i = bars.findIndex((b) => b.d === m.date);
    if (i < 0) return;
    const price = m.kind === 'low' ? bars[i].l : m.kind === 'neckline' ? bars[i].c : bars[i].h;
    const revealedAt = sFrom + Math.round(i * stagger) + barGrow + 4;
    const fromFrame = Math.max(sFrom + Math.round(0.3 * span), revealedAt) + k * 6;
    const kind = m.kind === 'low' ? 'low' : m.kind === 'neckline' ? 'neckline' : m.kind === 'divergence' ? 'divergence' : 'high';
    pins.push({
      px: indexToX(i, n, PRICE_BOX),
      py: toY(price),
      kind,
      label: m.label,
      fromFrame,
    });
  });

  // 副图：默认画成交量柱；带 replay.indicator 时改画指标曲线（P1，17–20 期启用）
  const closes = bars.map((b) => b.c);
  const indicator = replay.indicator;
  let indSeries: {pts: {x: number; y: number}[]; baselineY?: number}[] = [];
  if (indicator) {
    const kind = indicator.kind;
    if (kind === 'macd') {
      const r = macd(closes, indicator.params[0] ?? 12, indicator.params[1] ?? 26, indicator.params[2] ?? 9);
      indSeries = [
        {pts: indicatorPoints(r.dif, n)},
        {pts: indicatorPoints(r.dea, n)},
        {pts: indicatorPoints(r.hist, n), baselineY: VOL_BOX.y + VOL_BOX.h / 2},
      ];
    } else if (kind === 'boll') {
      const r = boll(closes, indicator.params[0] ?? 20, indicator.params[1] ?? 2);
      indSeries = [
        {pts: indicatorPoints(r.up, n)},
        {pts: indicatorPoints(r.mid, n)},
        {pts: indicatorPoints(r.low, n)},
      ];
    } else if (kind === 'kdj') {
      const r = kdj(bars, indicator.params[0] ?? 9, indicator.params[1] ?? 3, indicator.params[2] ?? 3);
      indSeries = [{pts: indicatorPoints(r.k, n)}, {pts: indicatorPoints(r.d, n)}, {pts: indicatorPoints(r.j, n)}];
    } else {
      const r = sma(closes, indicator.params[0] ?? 20);
      indSeries = [{pts: indicatorPoints(r, n)}];
    }
  }
  const indicatorProgress = interpolate(frame, [sFrom + reveal, sFrom + reveal + 24], [0, 1], CLAMP);

  return (
    <>
      {/* 段内标头：真实名称 + 代码 / 前复权 + 区间（+ 参数标注 P1-4） */}
      <div style={{position: 'absolute', left: CHART.x, top: CHART.y + 8, width: CHART.w}}>
        <div
          style={{
            fontFamily: getTheme(theme).fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 40,
            lineHeight: 1.2,
            color: c.ink,
          }}
        >
          {`${replay.name} · ${replay.symbol}`}
        </div>
        <div
          style={{
            marginTop: 6,
            fontFamily: mono,
            fontWeight: monoW,
            fontSize: 26,
            lineHeight: 1.25,
            color: c.muted,
          }}
        >
          {`${replay.adjust === 'qfq' ? '前复权' : replay.adjust} · ${replay.startDate} 至 ${replay.endDate}${
            replay.paramLabel ? ' · ' + replay.paramLabel : ''
          }`}
        </div>
      </div>

      <svg
        width={CANVAS.w}
        height={CANVAS.h}
        viewBox={`0 0 ${CANVAS.w} ${CANVAS.h}`}
        style={{position: 'absolute', left: 0, top: 0}}
      >
        <ChartAxes
          theme={theme}
          scale={scale}
          box={PRICE_BOX}
          yTicks={4}
          dateLabels={dateLabels}
          dateY={VOL_BOX.y + VOL_BOX.h + 36}
        />

        {bars.map((b, i) => {
          const at = sFrom + i * stagger;
          if (frame < at) return null;
          const p = interpolate(frame, [at, at + barGrow], [0, 1], CLAMP);
          const cx = indexToX(i, n, PRICE_BOX);
          const volColor = b.c > b.o ? SEMANTIC.up : b.c < b.o ? SEMANTIC.down : c.muted;
          return (
            <g key={b.d}>
              {!indicator ? (
                <rect
                  x={cx - bodyW / 2}
                  y={VOL_BOX.y + VOL_BOX.h - volToH(b.v, maxVol) * p}
                  width={bodyW}
                  height={Math.max(0, volToH(b.v, maxVol) * p)}
                  fill={volColor}
                  opacity={0.55}
                />
              ) : null}
              <CandleShape
                cx={cx}
                o={b.o}
                h={b.h}
                l={b.l}
                c={b.c}
                toY={toY}
                bodyW={bodyW}
                progress={p}
                theme={theme}
              />
            </g>
          );
        })}

        {indSeries.map((s, i) =>
          s.pts.length > 1 ? (
            <CurveShape
              key={`ind-${i}`}
              pts={s.pts}
              progress={indicatorProgress}
              theme={theme}
              baselineY={s.baselineY}
              x0={VOL_BOX.x}
              x1={VOL_BOX.x + VOL_BOX.w}
            />
          ) : null,
        )}

        <MarkLayer
          pins={pins}
          frame={frame}
          theme={theme}
          plotX={PRICE_BOX.x}
          plotW={PRICE_BOX.w}
          plotY={PRICE_BOX.y}
          plotH={PRICE_BOX.h}
        />
      </svg>
    </>
  );
};
