// 忠实移植元宝 CityMap.tsx：全国市级索引页（静态清晰版）。
// 省界/市界静态淡入 → 宜昌朱砂点亮 → 引线题签；删除逐条描线与引线动画，短句窗内画面稳定不闪。
// 色值/字体走 getTheme(paper)；时长参数化 frames（对应"欢迎来到一城一产"句窗）。
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, continueRender, delayRender, useCurrentFrame} from 'remotion';
import {getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import {PaperColumnTag} from '../../components/PaperLedger';
import {
  MAP_W, MAP_H, px, toD, cpOf, clamp01, loadMapData, type MapData,
} from './CityMapLib';

const CITYMAP_FRAMES = 210;
const leaderTo = {x: 540, y: 1360};

export const CityMapBoard: React.FC<{
  theme?: string;
  frames?: number;
  showDecor?: boolean;
  captions?: import('../../types').Caption[];
  captionFrameOffset?: number;
}> = ({theme = 'paper', frames = CITYMAP_FRAMES, showDecor = true,
       captions, captionFrameOffset = 0}) => {
  const f = useCurrentFrame();
  const [data, setData] = useState<MapData | null>(null);
  const [handle] = useState(() => delayRender('citymap-board-data'));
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

  const provincePaths = data
    ? data.nation.filter((n) => n.name !== '南海诸岛').map((n) => toD(n.rings.slice(0, 1)))
    : [];
  const groups = data ? [...new Set(data.cities.map((x) => x.province))].map((p) => ({
    name: p,
    paths: data.cities.filter((x) => x.province === p).map((x) => toD(x.rings)),
  })) : [];
  const nanhai = data?.nation.find((n) => n.name === '南海诸岛');
  const yichang = data?.cities.find((x) => x.name === '宜昌市');
  const yichangPath = yichang ? toD(yichang.rings) : '';
  const leader = yichang
    ? (() => {
        const cp = cpOf(yichang);
        const [cx, cy] = px(cp[0], cp[1]);
        return `M ${cx.toFixed(1)},${cy.toFixed(1)} Q ${(cx + 150).toFixed(1)},${(cy + 260).toFixed(1)} ${leaderTo.x},${leaderTo.y}`;
      })()
    : '';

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
          {/* 市界：茶灰细线，静态铺开，不逐条动画 */}
          {groups.map((g) => (
            <g key={g.name} opacity={0.62}>
              {g.paths.map((d, j) => (
                <path key={j} d={d} fill="none" stroke={c.muted} strokeWidth={0.8} />
              ))}
            </g>
          ))}
          {/* 南海诸岛线段 */}
          {nanhai && nanhai.rings.map((r, i) => (
            <path key={'nh' + i} d={toD([r])} fill="none" stroke={c.ink}
              strokeWidth={2} strokeDasharray="7 5" opacity={0.7} />
          ))}
          {/* 省界：墨线静态，不逐条描线 */}
          {provincePaths.map((d, i) => (
            <path key={'p' + i} d={d} fill="none" stroke={c.ink} strokeWidth={2.2} />
          ))}
          {/* 宜昌朱砂点亮 */}
          {yichangPath ? (
            <path d={yichangPath} fill={c.accent} fillOpacity={0.85}
              stroke={c.accent} strokeWidth={2.4} />
          ) : null}
          {/* 引线：静态虚线，不做描线动画 */}
          {leader ? (
            <path d={leader} fill="none" stroke={c.ink} strokeWidth={2.4}
              strokeDasharray="10 8" opacity={0.8} />
          ) : null}
        </svg>
      ) : null}

      {/* 模板层文字 */}
      <div style={{position: 'absolute', left: SAFE.left, top: 320, opacity: content}}>
        <div style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                     fontSize: 64, letterSpacing: '0.06em'}}>全国市级城市</div>
        <div style={{fontSize: 28, color: c.muted, marginTop: 12, letterSpacing: '0.12em'}}>
          中国产业电子地图 · 索引页
        </div>
      </div>
      <div style={{position: 'absolute', left: SAFE.left, top: 1340, opacity: content}}>
        <div style={{fontFamily: t.fonts.title.stack, fontWeight: t.fonts.title.weight,
                     fontSize: 72, letterSpacing: '0.08em'}}>宜昌</div>
        <div style={{fontSize: 30, color: c.accent, marginTop: 8, letterSpacing: '0.1em'}}>
          EP.01 / 一城一产
        </div>
      </div>

      {showDecor ? (
        <div style={{position: 'absolute', left: SAFE.left, bottom: 130,
                     fontSize: 22, color: c.muted}}>
          底图：示意地图（内部样片）· 非标准地图
        </div>
      ) : null}

      {captions && captions.length > 0 ? (
        <CaptionTrack captions={captions} theme={theme} align="center"
          bottom={130} frameOffset={captionFrameOffset} />
      ) : null}
    </AbsoluteFill>
  );
};
