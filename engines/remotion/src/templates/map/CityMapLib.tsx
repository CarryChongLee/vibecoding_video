// 地图动效共享工具：墨卡托投影、GeoJSON→SVG path、逐条描线、数据加载。
// 移植自元宝 CityMap.tsx / CityMapZoom.tsx 的算法层；色值不在此，由组件走 getTheme。
import React from 'react';
import {staticFile} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {CANVAS} from '../../../../../shared/vi/tokens';

export const MAP_W = CANVAS.w;
export const MAP_H = CANVAS.h;
const BOX = {x: 60, y: 430, w: 960, h: 661};
const LON0 = 73.5, LON1 = 140.5, LAT0 = 18, LAT1 = 54;
const my = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const M0 = my(LAT0), M1 = my(LAT1);

export const px = (lon: number, lat: number): [number, number] => [
  BOX.x + ((lon - LON0) / (LON1 - LON0)) * BOX.w,
  BOX.y + ((M1 - my(lat)) / (M1 - M0)) * BOX.h,
];

export type Feat = {name: string; province?: string; cp?: number[] | number[][]; rings: number[][][]};
export type Zone = {name: string; industry: string; color: string; note: string};
export type MapData = {nation: Feat[]; cities: Feat[]; counties: Feat[]; zones: Zone[]};

export const toD = (rings: number[][][]) =>
  rings.map((r) =>
    'M ' + r.map((p) => `${px(p[0], p[1])[0].toFixed(1)},${px(p[0], p[1])[1].toFixed(1)}`).join(' L ') + ' Z'
  ).join(' ');

export const cpOf = (ft: Feat): number[] =>
  Array.isArray(ft.cp?.[0]) ? (ft.cp as number[][])[0] : (ft.cp as number[] ?? []);

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);

const MAP_BASE = 'china-industry-map/kit/mapdata/';
let cached: Promise<MapData> | null = null;
export const loadMapData = (): Promise<MapData> => {
  if (!cached) {
    cached = Promise.all([
      fetch(staticFile(MAP_BASE + 'chinaMap.json')).then((r) => r.json()),
      fetch(staticFile(MAP_BASE + 'yichangCounties.json')).then((r) => r.json()),
      fetch(staticFile(MAP_BASE + 'yichangZones.json')).then((r) => r.json()),
    ]).then(([nat, cnt, zn]) => ({
      nation: nat.nation as Feat[],
      cities: nat.cities as Feat[],
      counties: cnt.counties as Feat[],
      zones: zn.zones as Zone[],
    }));
  }
  return cached;
};

// 用外部传入帧号 f 驱动描线（在 Sequence 内取相对帧，便于压缩时长）
export const DrawPaths: React.FC<{
  ds: string[];
  f: number;
  start?: number;
  dur: number;
  stagger?: number;
  stroke: string;
  headColor: string;
  strokeWidth: number;
  head?: boolean;
}> = ({ds, f, start = 0, dur, stagger = 0, stroke, headColor, strokeWidth, head = true}) => (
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
