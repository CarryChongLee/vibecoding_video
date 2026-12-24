// 分镜「类动态」描线：从 PNG 提取的 SVG 主轮廓逐笔描出，描完由原 PNG 淡入补足细节。
// 数据由期私有 data/linework/ 经 sync_assets.py 同步到 public；组件只认 theme 令牌，不写死色值。
// 全部由 useCurrentFrame 派生的镜头内帧号驱动，无 CSS transition/animation。
import React, {useEffect, useState} from 'react';
import {AbsoluteFill, Img, continueRender, delayRender, interpolate, staticFile} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {getTheme} from '../../../../../shared/vi/tokens';

type LineData = {
  viewBox: string;
  w: number;
  h: number;
  main: string[];
  mainCount: number;
  allCount: number;
};

// 同一期多镜头共享请求，镜头切换不重复 fetch。
const cache = new Map<string, Promise<LineData>>();
const loadLinework = (src: string): Promise<LineData> => {
  if (!cache.has(src)) {
    cache.set(src, fetch(staticFile(src)).then((r) => r.json()));
  }
  return cache.get(src)!;
};

export const LineArtShot: React.FC<{
  lineworkSrc: string;
  visual: string;
  theme: string;
  localFrame: number;
  holdFrames: number;
}> = ({lineworkSrc, visual, theme, localFrame, holdFrames}) => {
  const [data, setData] = useState<LineData | null>(null);
  const [handle] = useState(() => delayRender('linework ' + lineworkSrc));
  const c = getTheme(theme).colors;

  useEffect(() => {
    let alive = true;
    loadLinework(lineworkSrc)
      .then((j) => {
        if (alive) setData(j);
        continueRender(handle);
      })
      .catch(() => continueRender(handle));
    return () => {
      alive = false;
    };
  }, [lineworkSrc, handle]);

  const paths = data?.main ?? [];
  const drawFrames = Math.min(48, Math.max(10, Math.round(holdFrames * 0.4)));
  const stagger = paths.length > 1 ? (drawFrames * 0.55) / (paths.length - 1) : 0;
  const perPath = Math.max(8, drawFrames - (paths.length - 1) * stagger);

  // 描线完成后原图淡入，SVG 描线层同步淡出；两者 viewBox 与原图同为 9:16，重合不错位。
  const bgIn = interpolate(localFrame, [drawFrames - 6, drawFrames + 20], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const lineOut = 1 - bgIn;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground}}>
      <Img
        src={staticFile(visual)}
        style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: bgIn}}
      />
      {data ? (
        <svg
          viewBox={data.viewBox}
          preserveAspectRatio="xMidYMid meet"
          style={{position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: lineOut}}
        >
          {paths.map((d, i) => {
            const at = i * stagger;
            const prog = Math.max(0, Math.min(1, (localFrame - at) / perPath));
            const len = getLength(d) || 1;
            // 只给主轮廓（长路径）加笔尖，描线收尾时淡出，避免中段满天星
            const showHead = len > 60 && prog > 0 && prog < 0.85;
            const pt = showHead ? getPointAtLength(d, Math.min(len * prog, len - 0.01)) : null;
            return (
              <g key={i}>
                <path
                  d={d}
                  fill="none"
                  stroke={c.ink}
                  strokeWidth={3}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray={len}
                  strokeDashoffset={len * (1 - prog)}
                />
                {pt ? <circle cx={pt.x} cy={pt.y} r={4} fill={c.accent} opacity={0.85} /> : null}
              </g>
            );
          })}
        </svg>
      ) : null}
    </AbsoluteFill>
  );
};
