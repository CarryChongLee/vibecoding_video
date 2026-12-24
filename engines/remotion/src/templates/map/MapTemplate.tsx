// 栏目模板：中国产业电子地图册・一城一产。
// 纸笺 VI 只在 project.json 指定 theme=paper 时生效；画面由 props.scenes 的具象分镜决定，不从「纸」派生隐喻。
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CANVAS, getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import {PaperColumnTag, PaperSeal} from '../../components/PaperLedger';
import {LineArtShot} from './LineArtShot';
import {fadeIn} from '../../motion';
import {getEntry, useEmphasis, useLineWorkV2} from '../../motion/emphasis';
import {EmphasisStage} from '../../motion/EmphasisStage';
import {resolveTransitionFrames, ShotTransition} from '../../motion/ShotTransition';
import {ExplainerStage, isExplainerSpec} from '../../explainer';
import type {EpisodeProps} from '../../types';

/** 模板自己的装帧占位：栏目标带 100 + 顶部 SAFE.top 160 => 内容顶 260；底部 SAFE.bottom 400 + 印章/间距 140 => 内容底 1380。 */
const MAP_FRAMING = {topBand: 100, bottomBand: 140};
const warnedExplainer = new Set<string>();

export const MapTemplate: React.FC<EpisodeProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(props.theme);
  const c = t.colors;
  const ms = (frame / fps) * 1000;

  // 按当前帧找命中的镜头：优先用句级帧号（fromFrame/toFrame）匹配，避免毫秒边界空隙闪帧；
  // 相邻句之间的空隙帧归给上一句，保证全片每一帧都有图，零空白。
  const active =
    props.scenes.find((s) => s.fromFrame !== undefined && s.toFrame !== undefined &&
                             frame >= s.fromFrame && frame < s.toFrame) ??
    props.scenes.find((s) => s.fromFrame === undefined && s.startMs <= ms && ms < s.endMs);
  const localFrame = active ? Math.round((ms - active.startMs) / 1000 * fps) : 0;
  const holdFrames = active ? Math.round((active.endMs - active.startMs) / 1000 * fps) : 1;

  // 强调清单：有条目才切到 EmphasisStage；无条目/静态级走原分支，完全向后兼容。
  // 不读字幕、不改帧匹配；emphasisSrc 取 scene 私有值，缺省回退到 episode 级。
  const emphasisSrc = active?.emphasisSrc ?? props.emphasisSrc;
  const emphasis = useEmphasis(emphasisSrc);
  const linework = useLineWorkV2(active?.lineworkSrc);
  const entry = active ? getEntry(emphasis, active.id) : null;

  // 长镜子画面轮转：有 subFrames 时把镜头时长均分，每段显示一张子画面，
  // 段内帧号重新从 0 计，让每张子画面都复用主图骨架描一次线，避免长镜一张静态图。
  const subFrames = active?.subFrames ?? [];
  const segCount = subFrames.length;
  const segFrames = segCount > 0 ? holdFrames / segCount : holdFrames;
  const segIdx = segCount > 0 ? Math.min(Math.floor(localFrame / segFrames), segCount - 1) : 0;
  const segLocalFrame = segCount > 0 ? Math.round(localFrame - segIdx * segFrames) : localFrame;
  const segHoldFrames = segCount > 0 ? Math.round(segFrames) : holdFrames;
  const visual = segCount > 0 ? subFrames[segIdx] : active?.visual;
  const explainer = active?.explainer;
  if (active && explainer !== undefined && !isExplainerSpec(explainer) && !warnedExplainer.has(active.id)) {
    warnedExplainer.add(active.id);
    console.warn(`[explainer] scene ${active.id} explainer spec 非法，回退原主视觉分支`);
  }

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack, color: c.ink}}>
      {props.audioSrc ? <Audio src={staticFile(props.audioSrc)} /> : null}

      {/* 主视觉：有 explainer 走竖屏 paper 数据卡（优先，含 emphasis 冲突时）；
          否则有 linework 走逐笔描线（SVG 主轮廓 + 原图淡入补细节），再否则整图 cover 兜底。
          镜头间硬切，无转场；描线帧号由镜头内帧号驱动，切镜即重新描。 */}
      {active && explainer && isExplainerSpec(explainer) ? (
        <ShotTransition
          kind="reveal"
          frames={resolveTransitionFrames(undefined, segHoldFrames)}
          localFrame={segLocalFrame}
        >
          <ExplainerStage
            spec={explainer}
            theme={props.theme}
            localFrame={segLocalFrame}
            holdFrames={segHoldFrames}
            fps={fps}
            stage={{width: CANVAS.w, height: CANVAS.h, safe: SAFE, framing: MAP_FRAMING}}
          />
        </ShotTransition>
      ) : active && visual ? (
        entry && entry.tier !== 'static' ? (
          <ShotTransition
            kind={entry.transition?.in?.kind ?? 'reveal'}
            frames={resolveTransitionFrames(entry.transition?.in?.frames, segHoldFrames)}
            localFrame={segLocalFrame}
          >
            <EmphasisStage
              emphasis={entry}
              linework={linework}
              visual={visual}
              theme={props.theme}
              localFrame={segLocalFrame}
              holdFrames={segHoldFrames}
              magnify={props.magnify ?? false}
            />
          </ShotTransition>
        ) : active.lineworkSrc ? (
          <LineArtShot
            lineworkSrc={active.lineworkSrc}
            visual={visual}
            theme={props.theme}
            localFrame={segLocalFrame}
            holdFrames={segHoldFrames}
          />
        ) : (
          <AbsoluteFill>
            <img src={staticFile(visual)} style={{width: '100%', height: '100%',
                                                 objectFit: 'cover', display: 'block'}}
                 alt={active.headline || ''} />
          </AbsoluteFill>
        )
      ) : null}

      {/* 顶部装帧：朱砂细条 + 朱砂实心栏目标签，代码叠加，落安全区，不压主视觉 */}
      <div style={{position: 'absolute', top: 0, left: 0, width: CANVAS.w, height: 10,
                   backgroundColor: c.accent, opacity: fadeIn(frame, 0, 8)}} />
      <div style={{position: 'absolute', top: SAFE.top, left: SAFE.left}}>
        <PaperColumnTag text={props.brand} theme={props.theme} />
      </div>

      {/* 「记」字朱砂印章：手册每屏最多一枚，右下角常驻；正文无 AI 标识，不冲突 */}
      <div style={{position: 'absolute', right: SAFE.right, bottom: SAFE.bottom}}>
        <PaperSeal theme={props.theme} size={72} />
      </div>

      {/* 字幕落左下角，贴近底部示意声明上方；切点仍走句帧号 */}
      <CaptionTrack captions={props.captions} theme={props.theme} align="center" bottom={130} />

      {/* 示意声明：叙事示意非统计口径，贴画面最底部；来源引用只在片尾资料卡一次给全 */}
      <div style={{position: 'absolute', bottom: 40, left: SAFE.left,
                   textAlign: 'left', fontSize: 26, color: c.muted}}>
        叙事示意，非统计口径
      </div>
    </AbsoluteFill>
  );
};
