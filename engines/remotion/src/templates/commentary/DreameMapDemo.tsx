// 效果原型：非正式标准底图，成片使用须换审图号标准地图
// DataV 风格全球地图 + 追觅进入国家高亮与图标点位；独立原型，不进入既有 explainer 契约。
// 装帧沿用 commentary 模板口径：10px 顶部细条 + SAFE.top 栏目条 + 黄金 contentBox + 底部安全区字幕。
// 声明与来源统一落画面左下角（纸色底、茶灰字），深墨面板内只保留数据与图例说明。
import React from 'react';
import {AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig} from 'remotion';
import {CANVAS, getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {alpha} from '../../explainer/palette';
import {CaptionTrack} from '../../components/CaptionTrack';

export type DreameMapDemoProps = {
  theme: string;
  brand: string;
  fps: number;
  durationInFrames: number;
  width: number;
  height: number;
  captions: {text: string; startMs: number; endMs: number; fromFrame?: number; toFrame?: number}[];
  map: {
    viewBox: [number, number, number, number];
    countries: {id: string; name: string; d: string}[];
  };
  points: {
    iso3: string;
    nameZh: string;
    nameEn: string;
    lon: number;
    lat: number;
    evidence: string;
    sourceRef: string;
  }[];
  claim: {text: string; sourceId: string; note: string};
  disclaimer: string;
  iconSvg?: string;
};

export const defaultDreameMapDemoProps: DreameMapDemoProps = {
  theme: 'paper',
  brand: '商业观察',
  fps: 30,
  durationInFrames: 150,
  width: CANVAS.w,
  height: CANVAS.h,
  captions: [],
  map: {viewBox: [0, 0, 1000, 500], countries: []},
  points: [],
  claim: {text: '覆盖 120 多个国家', sourceId: 'S3', note: '公开资料点名的重点市场示意'},
  disclaimer: '公开资料点名的重点市场示意（非 120 国完整名单）',
};

const FRAMING = {topBand: 100, bottomBand: 140} as const;
const MAP_W = 782;
const MAP_H = 391;
const PIN_R = 16;
const ICON_SIZE = 28;
const PULSE_CYCLE = 18;
const DECL_BOTTOM = 40;
const DECL_FONT = 24;
const CLAMP = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;

type ViewBox = [number, number, number, number];
type Placed = {x: number; y: number; bx: number; by: number};

/** 等距圆柱投影：与数据生成公式一致（默认 viewBox 下 x=(lon+180)/360*1000, y=(90-lat)/180*500）。 */
const project = (lon: number, lat: number, vb: ViewBox): {x: number; y: number} => ({
  x: vb[0] + ((lon + 180) / 360) * vb[2],
  y: vb[1] + ((90 - lat) / 180) * vb[3],
});

/** 仅内联受信本地 SVG 源码：剥离脚本/事件/外链，保留 viewBox 以等比缩放不裁切。 */
const parseInlineIcon = (svg?: string): {viewBox: string; inner: string} | null => {
  if (!svg) return null;
  const outer = svg.match(/<svg\b[^>]*>([\s\S]*?)<\/svg>/i);
  if (!outer) return null;
  const viewBox = svg.match(/\bviewBox\s*=\s*["']([^"']+)["']/i)?.[1] ?? '0 0 24 24';
  const inner = outer[1]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<image\b[^>]*>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/javascript:/gi, '');
  return {viewBox, inner};
};

/** 相邻点位避让：在候选偏移中选与已落点最小间距最大者；有偏移时画引线回真实经纬度。 */
const CANDIDATES: [number, number][] = [
  [0, 0],
  [26, -24],
  [-26, -24],
  [26, 24],
  [-26, 24],
  [0, -36],
  [0, 36],
  [42, 0],
  [-42, 0],
  [42, -32],
  [-42, 32],
];

const placePins = (points: DreameMapDemoProps['points'], vb: ViewBox): Placed[] => {
  const placed: Placed[] = [];
  for (const pt of points) {
    const {x, y} = project(pt.lon, pt.lat, vb);
    let best = CANDIDATES[0];
    let bestScore = -Infinity;
    for (const cand of CANDIDATES) {
      const bx = x + cand[0];
      const by = y + cand[1];
      const minDist =
        placed.length === 0
          ? Infinity
          : Math.min(...placed.map((q) => Math.hypot(bx - q.bx, by - q.by)));
      const score = minDist - (cand[0] === 0 && cand[1] === 0 ? 0 : 6);
      if (score > bestScore) {
        bestScore = score;
        best = cand;
      }
      if (minDist >= 36 && cand[0] === 0 && cand[1] === 0) break;
    }
    placed.push({x, y, bx: x + best[0], by: y + best[1]});
  }
  return placed;
};

/** 末端标签：贪心取最多 5 个彼此最分散的点位，避免密集遮挡。 */
const pickLabelIndices = (placed: Placed[], limit = 5): number[] => {
  if (placed.length === 0) return [];
  const chosen = [0];
  while (chosen.length < Math.min(limit, placed.length)) {
    let pick = -1;
    let best = -1;
    for (let i = 0; i < placed.length; i += 1) {
      if (chosen.includes(i)) continue;
      const d = Math.min(
        ...chosen.map((j) => Math.hypot(placed[i].bx - placed[j].bx, placed[i].by - placed[j].by)),
      );
      if (d > best) {
        best = d;
        pick = i;
      }
    }
    if (pick < 0) break;
    chosen.push(pick);
  }
  return chosen;
};

export const DreameMapDemo: React.FC<DreameMapDemoProps> = (rawProps) => {
  const props: DreameMapDemoProps = {
    ...defaultDreameMapDemoProps,
    ...rawProps,
    map: {...defaultDreameMapDemoProps.map, ...(rawProps?.map ?? {})},
    claim: {...defaultDreameMapDemoProps.claim, ...(rawProps?.claim ?? {})},
  };
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(props.theme);
  const c = t.colors;
  const captions = Array.isArray(props.captions) ? props.captions : [];
  const countries = Array.isArray(props.map.countries) ? props.map.countries : [];
  const points = Array.isArray(props.points) ? props.points : [];
  const vb: ViewBox =
    Array.isArray(props.map.viewBox) && props.map.viewBox.length === 4
      ? props.map.viewBox
      : [0, 0, 1000, 500];
  const icon = parseInlineIcon(props.iconSvg);

  const placed = placePins(points, vb);
  const nameEnOf = (pt: DreameMapDemoProps['points'][number]): string =>
    pt.nameEn || (pt as unknown as {name?: string}).name || '';
  const sourceRefOf = (pt: DreameMapDemoProps['points'][number]): string =>
    pt.sourceRef || String((pt as unknown as {sourceIdx?: unknown}).sourceIdx ?? '');
  const highlightByName = new Map<string, number>();
  points.forEach((pt, i) => highlightByName.set(nameEnOf(pt).trim().toLowerCase(), i));
  const labelIndices = pickLabelIndices(placed);

  const gridX: number[] = [];
  for (let x = Math.ceil(vb[0] / 100) * 100; x <= vb[0] + vb[2]; x += 100) gridX.push(x);
  const gridY: number[] = [];
  for (let y = Math.ceil(vb[1] / 100) * 100; y <= vb[1] + vb[3]; y += 100) gridY.push(y);

  const boxH = CANVAS.h - (SAFE.top + FRAMING.topBand) - (SAFE.bottom + FRAMING.bottomBand);
  const panelH = boxH * 0.78;
  const panelTop = SAFE.top + FRAMING.topBand + (boxH - panelH) / 2;

  const kickerP = interpolate(frame, [0, 12], [0, 1], CLAMP);
  const titleP = interpolate(frame, [4, 18], [0, 1], CLAMP);
  const legendP = interpolate(frame, [18, 34], [0, 1], CLAMP);

  const renderIconSvg = (size: number) =>
    icon ? (
      <svg
        x={-size / 2}
        y={-size / 2}
        width={size}
        height={size}
        viewBox={icon.viewBox}
        preserveAspectRatio="xMidYMid meet"
        dangerouslySetInnerHTML={{__html: icon.inner}}
      />
    ) : null;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack, color: c.ink}}>
      {/* 顶部 10px accent 细条 + SAFE.top 栏目条：无「记」印章、无全局固定示意声明 */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: CANVAS.w,
          height: 10,
          backgroundColor: c.accent,
        }}
      />
      <div
        style={{
          position: 'absolute',
          top: SAFE.top + 16,
          left: SAFE.left,
          right: SAFE.right,
          display: 'flex',
          alignItems: 'center',
          gap: 14,
        }}
      >
        <span style={{display: 'block', width: 8, height: 32, backgroundColor: c.accent}} />
        <span
          style={{
            fontFamily: t.fonts.subtitle.stack,
            fontWeight: 700,
            fontSize: 32,
            lineHeight: 1.2,
            letterSpacing: '0.06em',
            color: c.ink,
          }}
        >
          {props.brand}
        </span>
      </div>

      {/* 黄金 contentBox：x=60, y=260, w=870, h=1120，与 commentary 完全同口径 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          top: panelTop,
          width: CANVAS.w - SAFE.left - SAFE.right,
          height: panelH,
          boxSizing: 'border-box',
          padding: '42px 44px',
          borderRadius: 22,
          border: `1.5px solid ${alpha(c.ground, '2E')}`,
          backgroundColor: c.ink,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 30,
        }}
      >
        {/* 面板顶部：克制标题组，绝不做大字报 */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              opacity: kickerP,
              marginBottom: 16,
            }}
          >
            <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
              <span style={{display: 'block', width: 36, height: 6, backgroundColor: c.accent}} />
              <span
                style={{
                  fontFamily: t.fonts.subtitle.stack,
                  fontWeight: 700,
                  fontSize: 30,
                  letterSpacing: '0.16em',
                  color: c.accent,
                }}
              >
                DREAME · 全球市场
              </span>
            </div>
          </div>
          <div
            style={{
              fontFamily: t.fonts.title.stack,
              fontWeight: t.fonts.title.weight,
              fontSize: 54,
              lineHeight: 1.12,
              letterSpacing: '0.02em',
              color: c.ground,
              opacity: titleP,
              transform: `translateY(${(1 - titleP) * 10}px)`,
            }}
          >
            {props.claim.text || '覆盖 120 多个国家'}
          </div>
        </div>

        {/* 世界地图：等距圆柱投影，内嵌留白不裁切 */}
        {countries.length > 0 ? (
          <div
            style={{
              width: MAP_W,
              height: MAP_H,
              border: `1px solid ${alpha(c.ground, '1C')}`,
              backgroundColor: alpha(c.ink, 'FF'),
              boxSizing: 'border-box',
            }}
          >
            <svg
              width="100%"
              height="100%"
              viewBox={`${vb[0]} ${vb[1]} ${vb[2]} ${vb[3]}`}
              preserveAspectRatio="xMidYMid meet"
              style={{display: 'block'}}
            >
              {/* 经纬网格 */}
              {gridX.map((x) => (
                <line
                  key={`gx-${x}`}
                  x1={x}
                  y1={vb[1]}
                  x2={x}
                  y2={vb[1] + vb[3]}
                  stroke={alpha(c.ground, '10')}
                  strokeWidth={1}
                />
              ))}
              {gridY.map((y) => (
                <line
                  key={`gy-${y}`}
                  x1={vb[0]}
                  y1={y}
                  x2={vb[0] + vb[2]}
                  y2={y}
                  stroke={alpha(c.ground, '10')}
                  strokeWidth={1}
                />
              ))}

              {/* 底图国家轮廓 */}
              {countries.map((country) => (
                <path
                  key={country.id}
                  d={country.d}
                  fill={alpha(c.ground, '14')}
                  stroke={alpha(c.ground, '46')}
                  strokeWidth={0.9}
                />
              ))}

              {/* 有据国家朱砂高亮：按点位顺序帧号驱动淡入 */}
              {countries.map((country) => {
                const idx = highlightByName.get(country.name.trim().toLowerCase());
                if (idx === undefined) return null;
                const start = 12 + idx * 7;
                const p = interpolate(frame, [start, start + 14], [0, 1], CLAMP);
                return (
                  <path
                    key={`hl-${country.id}`}
                    d={country.d}
                    fill={alpha(c.accent, '62')}
                    stroke={c.accent}
                    strokeWidth={1.6}
                    opacity={p}
                  />
                );
              })}

              {/* 追觅图标点位：popIn 入场 + 脉冲环 + 近距避让引线 */}
              {placed.map((pos, i) => {
                const start = 14 + i * 7;
                const pop = spring({
                  frame: Math.max(0, frame - start),
                  fps,
                  config: {damping: 12, stiffness: 180, mass: 0.7},
                });
                const visible = frame >= start ? pop : 0;
                const phase = (((frame - start + i * 3) % PULSE_CYCLE) + PULSE_CYCLE) % PULSE_CYCLE;
                const pulseOn = frame >= start ? 1 : 0;
                const pulseR = PIN_R + interpolate(phase, [0, PULSE_CYCLE], [1, 20], CLAMP);
                const pulseO = interpolate(phase, [0, PULSE_CYCLE], [0.55, 0], CLAMP) * pulseOn;
                const pt = points[i];
                return (
                  <g key={`pin-${pt.iso3}-${i}`}>
                    <title>{`${pt.nameZh} · ${pt.evidence}（${sourceRefOf(pt)}）`}</title>
                    {pos.bx !== pos.x || pos.by !== pos.y ? (
                      <line
                        x1={pos.x}
                        y1={pos.y}
                        x2={pos.bx}
                        y2={pos.by}
                        stroke={alpha(c.accent, 'A8')}
                        strokeWidth={1.4}
                        opacity={visible}
                      />
                    ) : null}
                    <circle
                      cx={pos.x}
                      cy={pos.y}
                      r={2.6}
                      fill={c.accent}
                      opacity={visible}
                    />
                    <circle
                      cx={pos.bx}
                      cy={pos.by}
                      r={pulseR}
                      fill="none"
                      stroke={c.accent}
                      strokeWidth={1.6}
                      opacity={pulseO}
                    />
                    <g
                      transform={`translate(${pos.bx} ${pos.by}) scale(${visible})`}
                      opacity={visible}
                    >
                      <circle
                        cx={0}
                        cy={0}
                        r={PIN_R}
                        fill={c.accent}
                        stroke={c.ground}
                        strokeWidth={2}
                      />
                      {icon ? (
                        renderIconSvg(ICON_SIZE)
                      ) : (
                        <text
                          x={0}
                          y={1}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fontFamily={t.fonts.subtitle.stack}
                          fontWeight={700}
                          fontSize={19}
                          fill={c.ground}
                        >
                          D
                        </text>
                      )}
                    </g>
                  </g>
                );
              })}

              {/* 5s 末尾点亮的中文短名小标签（最多 5 个，贪心避让） */}
              {labelIndices.map((idx, rank) => {
                const pos = placed[idx];
                const pt = points[idx];
                const start = 90 + rank * 10;
                const p = interpolate(frame, [start, start + 12], [0, 1], CLAMP);
                const chars = Array.from(pt.nameZh || '');
                const w = Math.max(56, chars.length * 26 + 22);
                const lx = Math.min(
                  Math.max(pos.bx, vb[0] + w / 2 + 6),
                  vb[0] + vb[2] - w / 2 - 6,
                );
                const ly = Math.min(
                  Math.max(pos.by + (rank % 2 === 0 ? -30 : 38), vb[1] + 34),
                  vb[1] + vb[3] - 16,
                );
                return (
                  <g key={`lbl-${pt.iso3}-${idx}`} opacity={p}>
                    <rect
                      x={lx - w / 2}
                      y={ly - 18}
                      width={w}
                      height={30}
                      rx={6}
                      fill={alpha(c.ink, 'E6')}
                      stroke={alpha(c.accent, 'A6')}
                      strokeWidth={1}
                    />
                    <text
                      x={lx}
                      y={ly - 3}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontFamily={t.fonts.subtitle.stack}
                      fontWeight={700}
                      fontSize={22}
                      fill={c.ground}
                    >
                      {pt.nameZh}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        ) : (
          <div
            style={{
              width: MAP_W,
              height: MAP_H,
              boxSizing: 'border-box',
              border: `1.5px dashed ${alpha(c.ground, '2E')}`,
              borderRadius: 12,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 500,
              fontSize: 36,
              letterSpacing: '0.08em',
              color: alpha(c.ground, '70'),
            }}
          >
            等待地图数据
          </div>
        )}

        {/* 面板底部：随卡显示的图例（数据说明，声明/来源统一在画面左下角） */}
        <div style={{opacity: legendP}}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 26,
              color: alpha(c.ground, 'CC'),
              marginBottom: 14,
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                borderRadius: '50%',
                backgroundColor: c.accent,
                border: `1.5px solid ${c.ground}`,
                color: c.ground,
                fontSize: 20,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {icon ? (
                <svg
                  width={22}
                  height={22}
                  viewBox={icon.viewBox}
                  preserveAspectRatio="xMidYMid meet"
                  dangerouslySetInnerHTML={{__html: icon.inner}}
                />
              ) : (
                'D'
              )}
            </span>
            <span>{points.length} 个公开点名重点市场</span>
            <span style={{color: alpha(c.ground, '40')}}>|</span>
            <span style={{color: alpha(c.ground, '78')}}>120+ 国家/地区（声明口径）</span>
          </div>
        </div>
      </div>

      {/* 画面左下角统一声明条：来源 + 口径说明，与字幕（bottom=130）不重叠 */}
      <div
        style={{
          position: 'absolute',
          left: SAFE.left,
          bottom: DECL_BOTTOM,
          width: CANVAS.w - SAFE.left - SAFE.right,
          textAlign: 'left',
          fontFamily: t.fonts.subtitle.stack,
          fontWeight: 500,
          fontSize: DECL_FONT,
          lineHeight: 1.3,
          color: c.muted,
          whiteSpace: 'normal',
          wordBreak: 'break-word',
        }}
      >
        <div>来源：京东声明 S3、追觅官网</div>
        <div>
          {props.disclaimer || props.claim.note || '公开资料点名的重点市场示意（非 120 国完整名单）'}
          ；地图仅示意，非统计口径
        </div>
      </div>

      <CaptionTrack captions={captions} theme={props.theme} align="center" bottom={130} />
    </AbsoluteFill>
  );
};
