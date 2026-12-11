import React from 'react';
import {
  AbsoluteFill,
  Audio,
  Easing,
  Img,
  interpolate,
  Sequence,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

export const FPS = 30;
export const TOTAL = 900;

export type ShotSpec = {
  id: string;
  image: string;
  from: number;
  dur: number;
  kicker: string;
  title: string;
  line: string;
  move: 'in' | 'out' | 'left' | 'right' | 'down';
};

// 唯一事实源：时间线、字幕、音效钉帧均从此处派生
export const SHOTS: ShotSpec[] = [
  {id: 's1', image: 'images/01-skyline.png', from: 0, dur: 120, kicker: 'YICHANG · HUBEI', title: '宜昌', line: '长江在此，转入三峡', move: 'in'},
  {id: 's2', image: 'images/02-dam.png', from: 120, dur: 120, kicker: '01 / 大国重器', title: '世界水电之都', line: '三峡大坝，扼江而立', move: 'left'},
  {id: 's3', image: 'images/03-gorge.png', from: 240, dur: 120, kicker: '02 / 峡江门户', title: '西陵峡', line: '两岸青山，一江奔流', move: 'right'},
  {id: 's4', image: 'images/04-bridge.png', from: 360, dur: 120, kicker: '03 / 城市脉络', title: '夷陵长江大桥', line: '灯火连起两岸', move: 'down'},
  {id: 's5', image: 'images/05-binjiang.png', from: 480, dur: 120, kicker: '04 / 江畔生活', title: '滨江公园', line: '与水，共生一座城', move: 'out'},
  {id: 's6', image: 'images/06-qingjiang.png', from: 600, dur: 120, kicker: '05 / 山水清江', title: '清江画廊', line: '碧水绕青山，舟行画卷中', move: 'in'},
];

export const OUTRO_FROM = 720;

const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const ease = Easing.bezier(0.16, 1, 0.3, 1);

const SERIF = '"Noto Serif CJK SC", "Source Han Serif SC", "Songti SC", SimSun, serif';
const SANS = '"Noto Sans CJK SC", "Microsoft YaHei", sans-serif';

const Disclaimer: React.FC = () => (
  <div style={{position: 'absolute', right: 38, bottom: 30, padding: '8px 14px', background: 'rgba(4,8,14,0.55)', color: 'rgba(255,255,255,0.72)', fontFamily: SANS, fontSize: 17, letterSpacing: 2, borderRadius: 3}}>
    意象画面 · AI 生成
  </div>
);

const Scene: React.FC<{shot: ShotSpec}> = ({shot}) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame, [0, shot.dur], [0, 1], clamp);
  const eased = interpolate(frame, [0, shot.dur], [0, 1], {...clamp, easing: Easing.linear});

  let transform = `scale(${1 + eased * 0.12})`;
  let origin = '50% 50%';
  if (shot.move === 'out') transform = `scale(${1.12 - eased * 0.12})`;
  if (shot.move === 'left') transform = `scale(1.12) translateX(${-eased * 5}%)`;
  if (shot.move === 'right') transform = `scale(1.12) translateX(${eased * 5}%)`;
  if (shot.move === 'down') {
    transform = `scale(1.12) translateY(${-eased * 5}%)`;
    origin = '50% 30%';
  }

  const textIn = interpolate(frame, [5, 26], [0, 1], {...clamp, easing: ease});
  const textOut = interpolate(frame, [shot.dur - 16, shot.dur - 3], [1, 0], clamp);
  const textOpacity = Math.min(textIn, textOut);
  const textY = interpolate(frame, [5, 26], [26, 0], {...clamp, easing: ease});

  return (
    <AbsoluteFill style={{backgroundColor: '#05080d'}}>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Img
          src={staticFile(shot.image)}
          style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 50%', transform, transformOrigin: origin}}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,7,12,0.30) 0%, rgba(3,7,12,0.05) 40%, rgba(3,7,12,0.78) 100%)'}} />
      <div style={{position: 'absolute', left: 96, bottom: 118, opacity: textOpacity, transform: `translateY(${textY}px)`}}>
        <div style={{fontFamily: SANS, fontSize: 32, letterSpacing: 6, color: '#d8b073', marginBottom: 18}}>{shot.kicker}</div>
        <div style={{fontFamily: SERIF, fontSize: 88, fontWeight: 600, letterSpacing: 5, color: '#ffffff', textShadow: '0 4px 30px rgba(0,0,0,0.5)'}}>{shot.title}</div>
        <div style={{fontFamily: SANS, fontSize: 56, letterSpacing: 3, color: 'rgba(255,255,255,0.88)', marginTop: 16}}>{shot.line}</div>
      </div>
      <Disclaimer />
      <div style={{position: 'absolute', left: 96, top: 84, width: 54, height: 3, background: '#d8b073', opacity: textOpacity}} />
    </AbsoluteFill>
  );
};

const Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const hit = interpolate(frame, [95, 112], [0, 1], {...clamp, easing: Easing.bezier(0.2, 1.6, 0.4, 1)});
  const fade = interpolate(frame, [0, 24], [0, 1], clamp);
  const bgScale = 1.14 - interpolate(frame, [0, 180], [0, 0.06], clamp);

  return (
    <AbsoluteFill style={{backgroundColor: '#05080d'}}>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Img src={staticFile('images/01-skyline.png')} style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center 50%', transform: `scale(${bgScale})`, filter: 'brightness(0.42) saturate(0.75)'}} />
      </AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(circle at 50% 48%, rgba(5,8,13,0.2) 0%, rgba(5,8,13,0.88) 78%)'}} />
      <div style={{position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', opacity: fade}}>
        <div style={{fontFamily: SANS, fontSize: 24, letterSpacing: 12, color: '#d8b073', marginBottom: 26}}>Y I C H A N G</div>
        <div style={{fontFamily: SERIF, fontSize: 160, fontWeight: 600, letterSpacing: 22, color: '#ffffff', transform: `scale(${0.86 + hit * 0.14})`, textShadow: '0 8px 60px rgba(0,0,0,0.7)'}}>宜 昌</div>
        <div style={{fontFamily: SANS, fontSize: 30, letterSpacing: 8, color: 'rgba(255,255,255,0.82)', marginTop: 30, opacity: hit}}>峡江之门 · 未来之城</div>
      </div>
      <Disclaimer />
      <Audio src={staticFile('audio/riser-cine.mp3')} startFrom={0} volume={0.55} />
      <Sequence from={96}>
        <Audio src={staticFile('audio/impact-cine.mp3')} volume={0.8} />
      </Sequence>
      <Sequence from={112}>
        <Audio src={staticFile('audio/sparkle.mp3')} volume={0.5} />
      </Sequence>
    </AbsoluteFill>
  );
};

export const Main: React.FC<{bgm: boolean}> = ({bgm}) => {
  return (
    <AbsoluteFill style={{backgroundColor: '#05080d'}}>
      {bgm ? <Audio src={staticFile('audio/bgm.mp3')} volume={0.32} /> : null}
      {SHOTS.map((shot) => (
        <Sequence key={shot.id} from={shot.from} durationInFrames={shot.dur}>
          <Scene shot={shot} />
        </Sequence>
      ))}
      <Sequence from={OUTRO_FROM} durationInFrames={TOTAL - OUTRO_FROM}>
        <Outro />
      </Sequence>
    </AbsoluteFill>
  );
};
