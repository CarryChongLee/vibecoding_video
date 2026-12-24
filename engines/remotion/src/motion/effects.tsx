// 帧号驱动的动效组件（6 件）。算法迁自元宝 yichang_handoff 的本地等价实现，
// 视觉层已全部改接共享 VI 令牌：色值/字体一律 getTheme(theme)，组件内不写死。
// 禁用 CSS transition/animation/@keyframes、Math.random、Date.now、setTimeout/setInterval。
import React from 'react';
import {Img, spring, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {getLength, getPointAtLength} from '@remotion/paths';
import {getTheme} from '../../../../shared/vi/tokens';

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);
const P = (f: number, a: number, b: number, dur: number, at = 0) =>
  a + (b - a) * easeOut((f - at) / dur);
const lin = (f: number, a: number, b: number, dur: number, at = 0) =>
  a + (b - a) * clamp01((f - at) / dur);

type Theme = ReturnType<typeof getTheme>;
const fontOf = (t: Theme, kind: 'title' | 'subtitle') => ({
  stack: t.fonts[kind].stack,
  weight: t.fonts[kind].weight,
});

// ── 1. path-draw：evolvePath 真描线 + 亮头。d 为 SVG path 字符串数组。 ──
export const PathDraw: React.FC<{
  d: string[];
  theme: string;
  durationInFrames?: number;
  delayInFrames?: number;
  staggerInFrames?: number;
  strokeWidth?: number;
  width?: number;
  height?: number;
  viewBox?: string;
  head?: boolean;
  // 可选扩展（向后兼容）：frameOverride 让强调层传入句内帧；strokeKind 支持墨色描线。
  // 不传时行为与旧版完全一致（全局帧 + 朱砂描线）。
  frameOverride?: number;
  strokeKind?: 'ink' | 'accent';
}> = ({d, theme, durationInFrames = 60, delayInFrames = 0, staggerInFrames = 8,
       strokeWidth = 4, width = 1080, height = 1080, head = true, viewBox,
       frameOverride, strokeKind = 'accent'}) => {
  const currentFrame = useCurrentFrame();
  const f = frameOverride === undefined ? currentFrame : frameOverride;
  const ink = getTheme(theme).colors[strokeKind === 'ink' ? 'ink' : 'accent'];
  return (
    <svg width={width} height={height} viewBox={viewBox ?? '0 0 1080 1080'}>
      {d.map((p, i) => {
        const local = f - delayInFrames - i * staggerInFrames;
        const prog = clamp01(local / durationInFrames);
        // 未起笔不上画布：strokeDashoffset === len 时 round cap 会在路径起点留一个 4px 圆点，
        // 顺序描线（31 条路径错峰）会变成「满屏红点」。prog<=0 直接不渲染，路径起笔时才出现。
        if (prog <= 0) return null;
        const len = getLength(p) || 1;
        const pt = head ? getPointAtLength(p, Math.min(len * prog, len - 0.01)) : null;
        return (
          <g key={i}>
            <path d={p} fill="none" stroke={ink} strokeWidth={strokeWidth}
              strokeLinecap="round" strokeLinejoin="round" strokeOpacity={0.92}
              strokeDasharray={len} strokeDashoffset={len * (1 - prog)} />
            {pt && prog > 0.001 && prog < 0.999 ? (
              <>
                <circle cx={pt.x} cy={pt.y} r={strokeWidth * 2.4} fill={ink} />
                <circle cx={pt.x} cy={pt.y} r={strokeWidth * 5} fill="none"
                  stroke={ink} strokeWidth={1.5} strokeOpacity={0.5} />
              </>
            ) : null}
          </g>
        );
      })}
    </svg>
  );
};

// ── 2. tracking-in：字距收敛 + 模糊消散（观点卡入场）。 ──
export const TrackingIn: React.FC<{
  text: string;
  theme: string;
  startTracking?: number;
  startBlur?: number;
  fontSize?: number;
  speed?: number;
}> = ({text, theme, startTracking = 0.5, startBlur = 12, fontSize = 96, speed = 1}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const {stack, weight} = fontOf(t, 'title');
  const p = easeOut(clamp01((f * speed) / 26));
  return (
    <span style={{fontFamily: stack, fontSize, fontWeight: weight, color: t.colors.ink,
      letterSpacing: `${startTracking + (-0.03 - startTracking) * p}em`,
      filter: `blur(${startBlur * (1 - p)}px)`, display: 'inline-block'}}>
      {text}
    </span>
  );
};

// ── 3. rolling-number：里程表，每位独立速度，落在目标值。 ──
export const RollingNumber: React.FC<{
  to: number;
  theme: string;
  from?: number;
  fontSize?: number;
  speed?: number;
  d?: number;
}> = ({to, theme, from = 0, fontSize = 150, speed = 1, d = 90}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const {stack, weight} = fontOf(t, 'subtitle');
  const p = easeOut(clamp01((f * speed) / (d * 0.8)));
  const val = Math.round(from + (to - from) * p);
  const s = String(val).padStart(String(to).length, '0');
  return (
    <div style={{fontFamily: stack, fontWeight: weight, fontSize, color: t.colors.ink,
      letterSpacing: '0.04em', display: 'flex'}}>
      {s.split('').map((ch, i) => {
        const place = Math.pow(10, s.length - i - 1);
        const frac = (val / place) % 10;
        const off = (frac - Math.floor(frac)) * fontSize * 1.16;
        return (
          <span key={i} style={{height: fontSize * 1.16, overflow: 'hidden', width: fontSize * 0.62,
            display: 'inline-block', position: 'relative'}}>
            <span style={{position: 'absolute', top: -off, left: 0, width: '100%', textAlign: 'center'}}>
              {ch}
              <span style={{color: t.colors.muted}}>{String((Number(ch) + 1) % 10)}</span>
            </span>
          </span>
        );
      })}
    </div>
  );
};

// ── 4. comparison-bars：同一把尺子量所有行，第二根滞后几帧。 ──
export const ComparisonBars: React.FC<{
  rows: {label: string; before: number; after: number; delta?: string}[];
  theme: string;
  seriesLabels?: [string, string];
  width?: number;
  durationInFrames?: number;
  staggerInFrames?: number;
  pairOffsetInFrames?: number;
}> = ({rows, theme, seriesLabels, width = 900, durationInFrames = 30,
       staggerInFrames = 12, pairOffsetInFrames = 6}) => {
  const f = useCurrentFrame();
  const t = getTheme(theme);
  const {stack, weight} = fontOf(t, 'subtitle');
  const max = Math.max(...rows.flatMap((r) => [r.before, r.after]));
  const lw = 250, bw = width - lw - 120;
  return (
    <div style={{fontFamily: stack, fontWeight: weight, width}}>
      {seriesLabels ? (
        <div style={{display: 'flex', gap: 30, fontSize: 24, color: t.colors.muted, marginBottom: 24}}>
          <span style={{color: t.colors.muted}}>■ {seriesLabels[0]}</span>
          <span style={{color: t.colors.accent}}>■ {seriesLabels[1]}</span>
        </div>
      ) : null}
      {rows.map((r, i) => {
        const at = i * staggerInFrames;
        const a = P(f, 0, r.before / max, durationInFrames, at);
        const b = P(f, 0, r.after / max, durationInFrames, at + pairOffsetInFrames);
        const done = f > at + pairOffsetInFrames + durationInFrames;
        const delta = r.delta ?? `${r.after >= r.before ? '+' : ''}${Math.round(((r.after - r.before) / (r.before || 1)) * 100)}%`;
        return (
          <div key={i} style={{marginBottom: 26, opacity: P(f, 0, 1, 12, at)}}>
            <div style={{fontSize: 30, color: t.colors.ink, marginBottom: 10}}>{r.label}</div>
            <div style={{display: 'flex', alignItems: 'center', height: 34}}>
              <div style={{width: lw, fontSize: 22, color: t.colors.muted}}>{seriesLabels?.[0] ?? '前'}</div>
              <div style={{width: bw * a, height: 14, background: t.colors.muted, opacity: 0.45}} />
              <div style={{fontSize: 24, color: t.colors.muted, marginLeft: 14}}>{r.before}</div>
            </div>
            <div style={{display: 'flex', alignItems: 'center', height: 34, marginTop: 8}}>
              <div style={{width: lw, fontSize: 22, color: t.colors.accent}}>{seriesLabels?.[1] ?? '后'}</div>
              <div style={{width: bw * b, height: 14, background: t.colors.accent}} />
              <div style={{fontSize: 24, color: t.colors.ink, marginLeft: 14}}>{r.after}</div>
              {done ? <span style={{marginLeft: 18, fontSize: 24, color: t.colors.accent}}>{delta}</span> : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ── 5. gauge-dial：指针过冲回摆、弧不回摆，读数跟随弧进度。 ──
export const GaugeDial: React.FC<{
  value: number;
  theme: string;
  min?: number;
  max?: number;
  size?: number;
  thickness?: number;
  sweepInDegrees?: number;
  label?: string;
  unit?: string;
  durationInFrames?: number;
}> = ({value, theme, min = 0, max = 100, size = 420, thickness = 20, sweepInDegrees = 250,
       label, unit = '%', durationInFrames = 44}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(theme);
  const {stack, weight} = fontOf(t, 'subtitle');
  const tv = clamp01((value - min) / (max - min));
  const arcP = easeOut(clamp01(f / durationInFrames)) * tv;
  const needleP = spring({frame: f, fps, config: {damping: 14, stiffness: 90}}) * tv;
  const start = -sweepInDegrees / 2;
  const ang = (p: number) => start + sweepInDegrees * p;
  const cx = size / 2, cy = size / 2, r = size / 2 - thickness - 18;
  const pt = (deg: number, rad: number) =>
    [cx + rad * Math.sin(deg * Math.PI / 180), cy - rad * Math.cos(deg * Math.PI / 180)];
  const arc = (p: number) => {
    const [x, y] = pt(ang(p), r), [x0, y0] = pt(ang(0), r);
    return `M ${x0} ${y0} A ${r} ${r} 0 ${sweepInDegrees * p > 180 ? 1 : 0} 1 ${x} ${y}`;
  };
  const [nx, ny] = pt(ang(needleP), r - 18);
  return (
    <div style={{fontFamily: stack, textAlign: 'center'}}>
      <svg width={size} height={size * 0.82}>
        <path d={arc(1)} fill="none" stroke={t.colors.muted} strokeOpacity={0.3} strokeWidth={thickness} />
        {arcP > 0.001 ? (
          <path d={arc(arcP)} fill="none" stroke={t.colors.accent} strokeWidth={thickness} strokeLinecap="butt" />
        ) : null}
        {Array.from({length: 9}, (_, i) => {
          const [a, b] = pt(ang(i / 8), r - thickness - 10);
          const [c, d2] = pt(ang(i / 8), r - thickness - 22);
          return <line key={i} x1={a} y1={b} x2={c} y2={d2}
            stroke={i / 8 <= arcP ? t.colors.ink : t.colors.muted} strokeWidth={2} opacity={0.8} />;
        })}
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={t.colors.ink} strokeWidth={4} />
        <circle cx={cx} cy={cy} r={9} fill={t.colors.accent} />
      </svg>
      <div style={{fontSize: 76, fontWeight: weight, color: t.colors.ink, marginTop: -30}}>
        {Math.round(arcP * (max - min) + min)}<span style={{fontSize: 36, color: t.colors.accent}}>{unit}</span>
      </div>
      {label ? <div style={{fontSize: 28, color: t.colors.muted, marginTop: 8}}>{label}</div> : null}
    </div>
  );
};

// ── 6. b-roll-stack：证据牌堆轮流到前，长旁白不冻在静止扇面上。
// item.src 为 engines/remotion/public 下的完整相对路径（由期级 props 提供），不再写死 plates/ 前缀。 ──
export const BRollStack: React.FC<{
  items: {src: string; title: string}[];
  theme: string;
  kicker?: string;
  title?: string;
  holdSeconds?: number;
  scale?: number;
}> = ({items, theme, kicker = 'Supporting visuals', title, holdSeconds = 1.35, scale = 1}) => {
  const f = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(theme);
  const {stack, weight} = fontOf(t, 'subtitle');
  const titleFont = fontOf(t, 'title');
  const hold = Math.round(holdSeconds * fps);
  const n = Math.max(1, items.length);
  const idx = Math.floor(f / hold) % n;
  const within = (f % hold) / hold;
  const slide = P(f, 0, 1, 12, Math.floor(f / hold) * hold);
  return (
    <div style={{position: 'relative', width: 1080, height: 1200,
      fontFamily: stack, transform: `scale(${scale})`, transformOrigin: 'top left'}}>
      <div style={{fontSize: 26, color: t.colors.accent, letterSpacing: '0.12em'}}>{kicker}</div>
      {title ? (
        <div style={{fontSize: 52, fontWeight: titleFont.weight, fontFamily: titleFont.stack,
          color: t.colors.ink, marginTop: 14}}>{title}</div>
      ) : null}
      <div style={{position: 'relative', height: 860, marginTop: 40}}>
        {items.map((it, i) => {
          const rel = (i - idx + n) % n;
          const isFront = rel === 0;
          const depth = Math.min(rel, 3);
          return (
            <div key={i} style={{position: 'absolute', left: 70 + depth * 34, top: depth * 26,
              width: 860, height: 660, border: `2px solid ${t.colors.muted}`,
              transform: `translateY(${(1 - slide) * 90 * (isFront ? 1 : 0)}px)`,
              opacity: isFront ? 1 : 0.28 - depth * 0.05, zIndex: n - rel,
              backgroundColor: t.colors.ground, overflow: 'hidden'}}>
              {isFront ? (
                <Img src={staticFile(it.src)}
                  style={{width: '100%', height: '100%', objectFit: 'cover',
                    transform: `scale(${lin(f, 1, 1.03, hold)})`}} />
              ) : null}
              {isFront ? (
                <div style={{position: 'absolute', bottom: 0, left: 0, right: 0, height: 74,
                  backgroundColor: t.colors.ground, borderTop: `2px solid ${t.colors.accent}`,
                  fontSize: 28, color: t.colors.ink, padding: '18px 24px', fontFamily: stack,
                  fontWeight: weight}}>
                  {it.title}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
      <div style={{fontSize: 24, color: t.colors.muted}}>{idx + 1} / {n}　·　{within.toFixed(1)}</div>
    </div>
  );
};
