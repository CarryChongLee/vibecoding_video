// 忠实移植元宝 CityMapZoom.tsx（静态清晰版）：宜昌 13 区县 + 产业着色一次性淡入。
// 删除相机飞入、产业逐个点亮闪烁、引线描线动画，短句窗内画面稳定不闪；保留产业色区分与图例。
// 色值走 getTheme(paper)，产业色取数据 z.color；叠加转场续画字幕。
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import {PaperColumnTag} from '../../components/PaperLedger';
import {
  MAP_W, MAP_H, px, toD, cpOf, clamp01, loadMapData, type MapData,
} from './CityMapLib';

const ZOOM_FRAMES = 340;

export const CityMapZoomBoard: React.FC<{
  theme?: string;
  frames?: number;
  showDecor?: boolean;
  captions?: import('../../types').Caption[];
  captionFrameOffset?: number;
}> = ({theme = 'paper', frames = ZOOM_FRAMES, showDecor = true,
       captions, captionFrameOffset = 0}) => {
  const f = useCurrentFrame();
  const [data, setData] = useState<MapData | null>(null);
  const [handle] = useState(() => delayRender('citymapzoom-board-data'));
  const t = getTheme(theme);
  const c = t.colors;

  useEffect(() => {
    let alive = true;
    loadMapData().then((d) => { if (alive) setData(d); continueRender(handle); })
      .catch(() => continueRender(handle));
    return () => { alive = false; };
  }, [handle]);

  // 内容整体淡入淡出，纸底常驻：开头 8 帧进、结尾 8 帧出，中段稳定清晰（绝对帧，不随句窗压缩）
  const mapIn = clamp01(f / 8);
  const mapOut = clamp01((frames - f) / 8);
  const content = Math.min(mapIn, mapOut);
  // 产业色在底图淡入后一次性跟上，不做逐个点亮
  const zoneIn = clamp01((f - 6) / 10);

  // 相机直接就位到宜昌（不飞入）
  const [x0, y0] = px(111.1707, 30.7617);
  const SMAX = 26, TX = MAP_W / 2 - x0 * SMAX, TY = 1000 - y0 * SMAX;
  const S = SMAX, tx = TX, ty = TY;
  const screen = (lonlat: number[]): [number, number] => {
    const [x, y] = px(lonlat[0], lonlat[1]);
    return [x * S + tx, y * S + ty];
  };

  const provincePaths = data
    ? data.nation.filter((n) => n.name !== '南海诸岛').map((n) => toD(n.rings.slice(0, 1)))
    : [];
  const cityPaths = data ? data.cities.map((x) => toD(x.rings)) : [];
  const countyPaths = data ? data.counties.map((x) => toD(x.rings)) : [];
  const byName: Record<string, import('./CityMapLib').Feat> = data
    ? Object.fromEntries(data.counties.map((x) => [x.name, x])) : {};
  // 固定高亮第一个产业作代表，不轮播闪烁
  const focus = data?.zones[0];
  const focusFeat = focus ? byName[focus.name] : undefined;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack, color: c.ink}}>
      {showDecor ? (
        <div style={{position: 'absolute', top: SAFE.top, left: SAFE.left}}>
          <PaperColumnTag text="一城一产" theme={theme} delay={4} />
        </div>
      ) : null}

      {data ? (
        <svg width={MAP_W} height={MAP_H} viewBox={`0 0 ${MAP_W} ${MAP_H}`}
             style={{position: 'absolute', inset: 0, opacity: content}}>
          <g transform={`translate(${tx} ${ty}) scale(${S})`}>
            {/* 全国底图：降为纸纹级淡线，静态 */}
            <g opacity={0.1}>
              {cityPaths.map((d, i) => (
                <path key={'c' + i} d={d} fill="none" stroke={c.muted} strokeWidth={0.8 / S} />
              ))}
              {provincePaths.map((d, i) => (
                <path key={'p' + i} d={d} fill="none" stroke={c.ink} strokeWidth={2.2 / S} />
              ))}
            </g>
            {/* 宜昌 13 区县：纸底细线静态 */}
            {data.counties.map((x, i) => (
              <path key={'f' + x.name} d={countyPaths[i]} fill={c.ground}
                stroke={c.muted} strokeWidth={0.9 / S} />
            ))}
            {/* 产业专题层：一次性淡入，每类一色（取数据 z.color），分别淡染留存 */}
            {data.zones.map((z) => {
              const ft = byName[z.name];
              if (!ft) return null;
              const isFocus = focus && z.name === focus.name;
              return (
                <path key={'z' + z.name} d={toD(ft.rings)} fill={z.color}
                  fillOpacity={(isFocus ? 0.52 : 0.16) * zoneIn}
                  stroke={z.color} strokeWidth={(isFocus ? 3.6 : 1.4) / S}
                  strokeOpacity={(isFocus ? 1 : 0.5) * zoneIn} />
              );
            })}
            {/* 区县界描线：静态墨线 */}
            {countyPaths.map((d, i) => (
              <path key={'cd' + i} d={d} fill="none" stroke={c.ink} strokeWidth={2.4 / S} />
            ))}
          </g>

          {/* 全部产业名静态标注，纸色 halo 保对比 */}
          {data.zones.map((z) => {
            const ft = byName[z.name];
            if (!ft) return null;
            const [sx, sy] = screen(cpOf(ft));
            const isFocus = focus && z.name === focus.name;
            return (
              <text key={'l' + z.name} x={sx} y={sy} textAnchor="middle"
                fontSize={isFocus ? 30 : 20} fontWeight={700}
                fill={isFocus ? z.color : c.muted} stroke={c.ground} strokeWidth={5}
                paintOrder="stroke" opacity={isFocus ? 1 : 0.72}>
                {z.name}
              </text>
            );
          })}
          {/* 代表产业引线：静态弧线，不描线动画 */}
          {focus && focusFeat && (() => {
            const [sx, sy] = screen(cpOf(focusFeat));
            const d = `M ${sx.toFixed(1)},${sy.toFixed(1)} Q ${((sx + MAP_W / 2) / 2).toFixed(1)},${(sy + 260).toFixed(1)} ${MAP_W / 2},1430`;
            return <path d={d} fill="none" stroke={c.ink} strokeWidth={2.2} opacity={0.8} />;
          })()}
        </svg>
      ) : null}

      {/* 模板层文字 */}
      <div style={{position: 'absolute', left: SAFE.left, top: 300, opacity: content}}>
        <div style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                     fontSize: 58, letterSpacing: '0.06em'}}>
          宜昌市 · 13 区县
        </div>
        <div style={{fontSize: 26, color: c.muted, marginTop: 10, letterSpacing: '0.1em'}}>
          中国产业电子地图 · 索引页
        </div>
      </div>
      {focus && data ? (
        <div style={{position: 'absolute', left: SAFE.left, top: 1450, opacity: content}}>
          <div style={{display: 'flex', alignItems: 'center', gap: 16}}>
            <div style={{width: 26, height: 26, background: focus.color, borderRadius: 4}} />
            <span style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                          fontSize: 46}}>{focus.industry}</span>
          </div>
          <div style={{fontSize: 26, color: c.muted, marginTop: 10}}>
            {focus.name} · {focus.note}
          </div>
        </div>
      ) : null}
      {/* 产业色图例：证明不同产业不同颜色 */}
      {data ? (
        <div style={{position: 'absolute', left: SAFE.left, top: 1620, display: 'grid',
                     gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px 34px',
                     opacity: zoneIn}}>
          {data.zones.map((z) => (
            <div key={z.name} style={{display: 'flex', alignItems: 'center', gap: 10}}>
              <div style={{width: 22, height: 22, background: z.color, borderRadius: 3}} />
              <span style={{fontSize: 22, color: c.muted}}>{z.industry}</span>
            </div>
          ))}
        </div>
      ) : null}
      {showDecor ? (
        <div style={{position: 'absolute', left: SAFE.left, bottom: 120, fontSize: 21, color: c.muted}}>
          底图：示意地图（内部样片）· 非标准地图　　产业着色为叙事示意，非统计口径
        </div>
      ) : null}

      {captions && captions.length > 0 ? (
        <CaptionTrack captions={captions} theme={theme} align="center"
          bottom={130} frameOffset={captionFrameOffset} />
      ) : null}
    </AbsoluteFill>
  );
};
