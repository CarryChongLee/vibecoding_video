// 一城一产 · 地图片头：全国描线 → 推进宜昌 → 13 区县描线 → 7 产业节点朱砂点亮 → 引线题签。
// 移植自元宝 CityMap.tsx / CityMapZoom.tsx 的投影与帧号动效；色值字体全部走 getTheme(paper)。
// 数据为旧版 echarts 地图（非标准底图、无审图号），仅内部样片，画面标注"示意地图·非标准地图"。
// 无 CSS 动画/随机/wall clock；全由 useCurrentFrame 驱动。
import React, {useEffect, useState} from 'react';
import {
  AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame,
} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {CANVAS, getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {PaperColumnTag, PaperSeal} from '../../components/PaperLedger';
import {CaptionTrack} from '../../components/CaptionTrack';
import {fadeIn} from '../../motion';

const W = CANVAS.w, H = CANVAS.h;
const BOX = {x: 60, y: 430, w: 960, h: 661};
const LON0 = 73.5, LON1 = 140.5, LAT0 = 18, LAT1 = 54;
const my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const M0 = my(LAT0), M1 = my(LAT1);
const px = (lon: number, lat: number): [number, number] => [
  BOX.x + ((lon - LON0) / (LON1 - LON0)) * BOX.w,
  BOX.y + ((M1 - my(lat)) / (M1 - M0)) * BOX.h,
];

type Feat = {name: string; province?: string; cp?: number[] | number[][]; rings: number[][][]};
type Zone = {name: string; industry: string; note: string};
type MapData = {nation: Feat[]; cities: Feat[]; counties: Feat[]; zones: Zone[]};

const toD = (rings: number[][][]) =>
  rings.map((r) =>
    'M ' + r.map((p) => `${px(p[0], p[1])[0].toFixed(1)},${px(p[0], p[1])[1].toFixed(1)}`).join(' L ') + ' Z'
  ).join(' ');

const base = 'china-industry-map/kit/mapdata/';
let cached: Promise<MapData> | null = null;
const loadData = (): Promise<MapData> => {
  if (!cached) {
    cached = Promise.all([
      fetch(staticFile(base + 'chinaMap.json')).then((r) => r.json()),
      fetch(staticFile(base + 'yichangCounties.json')).then((r) => r.json()),
      fetch(staticFile(base + 'yichangZones.json')).then((r) => r.json()),
    ]).then(([nat, cnt, zn]) => ({
      nation: nat.nation as Feat[],
      cities: nat.cities as Feat[],
      counties: cnt.counties as Feat[],
      zones: zn.zones as Zone[],
    }));
  }
  return cached;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);

// 逐条描线的本地等价（比 PathDraw 更贴合地图：可控 stroke、亮头、错峰）
const DrawPaths: React.FC<{
  ds: string[];
  f: number;
  start: number;
  dur: number;
  stagger: number;
  stroke: string;
  headColor: string;
  strokeWidth: number;
  head?: boolean;
}> = ({ds, f, start, dur, stagger, stroke, headColor, strokeWidth, head = true}) => (
  <g>
    {ds.map((d, i) => {
      const local = f - start - i * stagger;
      const prog = clamp01(local / dur);
      const len = getLength(d) || 1;
      const pt = head && prog > 0 && prog < 1
        ? getPointAtLength(d, Math.min(len * prog, len - 0.01)) : null;
      return (
        <g key={i}>
          <path d={d} fill="none" stroke={stroke} strokeWidth={strokeWidth}
            strokeLinecap="round" strokeLinejoin="round"
            strokeDasharray={len} strokeDashoffset={len * (1 - prog)} />
          {pt ? <circle cx={pt.x} cy={pt.y} r={strokeWidth * 2.2} fill={headColor} /> : null}
        </g>
      );
    })}
  </g>
);

export const CITYMAP_INTRO_FRAMES = 210;

// frames 可覆盖：210 为独立片头，120 为 4 秒转场。所有时间点按 F/210 等比缩放。
export const CityMapIntro: React.FC<{
  theme?: string;
  frames?: number;
  showAI?: boolean;          // 转场复用时关掉 AI 标识（规范要求只在起始画面一次）
  captions?: import('../../types').Caption[];
  captionFrameOffset?: number;  // 叠加转场时字幕的全局帧偏移
  showDecor?: boolean;       // 独立片头显示栏目标签/印章/合规标注，转场由正文层负责
  compact?: boolean;         // 4s 转场：跳过全国推进，直接以宜昌 13 区县为主体
}> = ({theme = 'paper', frames = CITYMAP_INTRO_FRAMES, showAI = true,
       captions, captionFrameOffset = 0, showDecor = true, compact = false}) => {
  const f = useCurrentFrame();
  const K = frames / CITYMAP_INTRO_FRAMES;  // 时间缩放系数
  const [data, setData] = useState<MapData | null>(null);
  const [handle] = useState(() => delayRender('citymap-intro-data'));
  const t = getTheme(theme);
  const c = t.colors;

  useEffect(() => {
    let alive = true;
    loadData()
      .then((d) => { if (alive) setData(d); continueRender(handle); })
      .catch(() => continueRender(handle));
    return () => { alive = false; };
  }, [handle]);

  // 相机：独立片头走全国→宜昌推进；compact 转场直接定位宜昌（p=1），4 秒全程有内容
  const p = compact ? 1 : easeOut(clamp01((f - 10 * K) / (44 * K)));
  const cx0 = 111.1707, cy0 = 30.7617;
  const [x0, y0] = px(cx0, cy0);
  const SMAX = 26, TX = W / 2 - x0 * SMAX, TY = 1000 - y0 * SMAX;
  const S = 1 + (SMAX - 1) * p, tx = TX * p, ty = TY * p;
  const screen = (lonlat: number[]): [number, number] => {
    const [x, y] = px(lonlat[0], lonlat[1]);
    return [x * S + tx, y * S + ty];
  };

  const cpOf = (ft: Feat): number[] =>
    Array.isArray(ft.cp?.[0]) ? (ft.cp as number[][])[0] : (ft.cp as number[] ?? []);

  const provincePaths = data
    ? data.nation.filter((n) => n.name !== '南海诸岛').map((n) => toD(n.rings.slice(0, 1)))
    : [];
  const cityPaths = data ? data.cities.map((x) => toD(x.rings)) : [];
  const countyPaths = data ? data.counties.map((x) => toD(x.rings)) : [];
  const byName: Record<string, Feat> = data
    ? Object.fromEntries(data.counties.map((x) => [x.name, x])) : {};

  const ZSTART = compact ? 8 : 96 * K;
  const ZDUR = compact ? 15 : 10 * K;
  const activeIdx = data ? Math.min(data.zones.length - 1, Math.floor(Math.max(0, f - ZSTART) / ZDUR)) : 0;
  const started = f >= ZSTART;

  const titleSwitch = compact || p > 0.85;
  const aiP = fadeIn(f, 0, 6);
  const aiVisible = showAI && f <= 78 * K;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack, color: c.ink}}>
      {/* 顶部装帧：转场版关掉，由正文层统一提供 */}
      {showDecor ? (
        <>
          <div style={{position: 'absolute', top: 0, left: 0, width: W, height: 10,
                       backgroundColor: c.accent, opacity: fadeIn(f, 0, 8)}} />
          <div style={{position: 'absolute', top: SAFE.top, left: SAFE.left}}>
            <PaperColumnTag text="一城一产" theme={theme} delay={4} />
          </div>
        </>
      ) : null}

      {data ? (
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{position: 'absolute', inset: 0}}>
          <g transform={`translate(${tx} ${ty}) scale(${S})`}>
            {/* 全国底图：compact 转场隐藏，独立片头推进后降为纸纹级淡线 */}
            {!compact ? (
              <g opacity={0.55 * (1 - p * 0.86)}>
                {cityPaths.map((d, i) => (
                  <path key={'c' + i} d={d} fill="none" stroke={c.muted} strokeWidth={0.8 / S} />
                ))}
              </g>
            ) : null}
            {/* 省界墨线逐条描出：compact 不画全国省界 */}
            {!compact ? (
              <DrawPaths ds={provincePaths} f={f} start={2 * K} dur={20 * K} stagger={1.5 * K}
                stroke={c.ink} headColor={c.accent} strokeWidth={2.2 / S} />
            ) : null}
            {/* 宜昌 13 区县：纸底细线，描线逐条长出 */}
            {countyPaths.map((d, i) => (
              <path key={'f' + i} d={d} fill={c.ground} stroke={c.muted}
                strokeWidth={0.9 / S} opacity={compact ? clamp01(f / 12) : clamp01((f - 46 * K) / (16 * K))} />
            ))}
            <DrawPaths ds={countyPaths} f={f} start={compact ? 0 : 50 * K}
              dur={compact ? 30 : 20 * K} stagger={compact ? 2 : 3 * K}
              stroke={c.ink} headColor={c.accent} strokeWidth={2.4 / S} />
            {/* 产业节点：朱砂逐个点亮（纸笺规矩：朱砂只做焦点，不高染七色） */}
            {data.zones.map((z, i) => {
              const ft = byName[z.name];
              if (!ft) return null;
              const st = ZSTART + i * ZDUR;
              if (f < st) return null;
              const isActive = started && activeIdx === i;
              const seen = started && i < activeIdx;
              const a = isActive ? 0.5 * clamp01((f - st) / (8 * K)) : (seen ? 0.14 : 0);
              return a > 0 ? (
                <path key={'z' + z.name} d={toD(ft.rings)} fill={c.accent} fillOpacity={a}
                  stroke={c.accent} strokeWidth={(isActive ? 3.6 : 1.4) / S}
                  strokeOpacity={isActive ? 1 : 0.5} />
              ) : null;
            })}
          </g>

          {/* 标签随相机走但不被放大：屏幕坐标重算，纸色 halo 保对比 */}
          {started && data.zones.slice(0, activeIdx + 1).map((z, i) => {
            const ft = byName[z.name];
            if (!ft) return null;
            const [sx, sy] = screen(cpOf(ft));
            const isActive = i === activeIdx;
            return (
              <text key={'l' + z.name} x={sx} y={sy} textAnchor="middle"
                fontSize={isActive ? 30 : 20} fontWeight={isActive ? 700 : 700}
                fill={isActive ? c.accent : c.muted} stroke={c.ground} strokeWidth={5}
                paintOrder="stroke" opacity={isActive ? 1 : 0.72}>
                {z.name}
              </text>
            );
          })}
          {/* 当前产业引线：沿真实路径描出，朱砂头 */}
          {started && (() => {
            const z = data.zones[activeIdx], ft = byName[z.name];
            if (!ft) return null;
            const [sx, sy] = screen(cpOf(ft));
            const d = `M ${sx.toFixed(1)},${sy.toFixed(1)} Q ${((sx + W / 2) / 2).toFixed(1)},${(sy + 260).toFixed(1)} ${W / 2},1430`;
            return <DrawPaths ds={[d]} f={f} start={ZSTART + activeIdx * ZDUR} dur={18 * K} stagger={0}
              stroke={c.ink} headColor={c.accent} strokeWidth={2.2} />;
          })()}
        </svg>
      ) : null}

      {/* 模板层文字：不进主视觉区，走令牌字体 */}
      <div style={{position: 'absolute', left: SAFE.left, top: 300}}>
        <div style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                     fontSize: 62, letterSpacing: '0.06em'}}>
          {titleSwitch ? '宜昌市 · 13 区县' : '全国市级城市'}
        </div>
        <div style={{fontSize: 26, color: c.muted, marginTop: 10, letterSpacing: '0.1em'}}>
          中国产业电子地图 · 索引页
        </div>
      </div>
      {started && data ? (
        <div style={{position: 'absolute', left: SAFE.left, top: 1450}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
            <div style={{width: 26, height: 26, background: c.accent, borderRadius: 4}} />
            <span style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                          fontSize: 46}}>{data.zones[activeIdx].industry}</span>
          </div>
          <div style={{fontSize: 26, color: c.muted, marginTop: 10}}>
            {data.zones[activeIdx].name} · {data.zones[activeIdx].note}
          </div>
        </div>
      ) : null}

      {/* 「记」字朱砂印章：左下，转场版关掉由正文层提供 */}
      {showDecor ? (
        <div style={{position: 'absolute', left: SAFE.left, bottom: SAFE.bottom + 90}}>
          <PaperSeal theme={theme} size={88} delay={60 * K} />
        </div>
      ) : null}

      {/* 合规标注：转场版关掉，正文已有"叙事示意非统计口径" */}
      {showDecor ? (
        <div style={{position: 'absolute', left: SAFE.left, bottom: 120,
                     fontSize: 20, color: c.muted}}>
          示意地图 · 非标准地图 · 内部样片　　产业着色为叙事示意，非统计口径
        </div>
      ) : null}

      {/* 字幕：叠加转场时由本层续画（全局帧取句），独立片头无字幕 */}
      {captions && captions.length > 0 ? (
        <CaptionTrack captions={captions} theme={theme} align="center"
          bottom={130} frameOffset={captionFrameOffset} />
      ) : null}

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
