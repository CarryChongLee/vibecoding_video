// 薄通用模板：commentary（通用商业评论 / 原话与照片卡）。
// 主视觉优先渲染合法 scene.explainer（ExplainerStage），否则回退非空 scene.visual 整图 cover（不加 scale）。
// 装帧全部由代码叠加：顶部栏目条（无「记」印章）+ 字幕轨 + 可选片尾来源卡。
// 声明/来源统一落画面左下角（剥离卡内 note，卡内不重复）；照片 credit 属 CC 署名随卡保留。
import React from 'react';
import {AbsoluteFill, Audio, Img, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {CANVAS, getTheme, SAFE} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import {ExplainerStage, isExplainerSpec, paletteOf} from '../../explainer';
import type {CommentaryEpisodeProps} from '../../types';

const COMMENTARY_FRAMING = {topBand: 100, bottomBand: 140};
const DECL_BOTTOM = 40;
const DECL_FONT = 24;

export const CommentaryTemplate: React.FC<CommentaryEpisodeProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(props.theme);
  const c = t.colors;
  const p = paletteOf(props.theme);

  // 句级帧号命中优先；前导帧（frame < 首卡 fromFrame）与空隙/尾帧兜底到首/末卡，绝不留空底。
  const first = props.scenes[0];
  const last = props.scenes[props.scenes.length - 1];
  const active =
    props.scenes.find(
      (s) =>
        s.fromFrame !== undefined &&
        s.toFrame !== undefined &&
        frame >= s.fromFrame &&
        frame < s.toFrame,
    ) ?? (first && frame < (first.fromFrame ?? 0) ? first : last);

  const localFrame = active ? Math.max(0, frame - (active.fromFrame ?? 0)) : 0;
  const holdFrames =
    active && active.fromFrame !== undefined && active.toFrame !== undefined
      ? Math.max(1, active.toFrame - active.fromFrame)
      : 1;

  const explainer = active?.explainer;
  const hasExplainer = Boolean(active && explainer && isExplainerSpec(explainer));
  const visual = !hasExplainer && active?.visual ? active.visual : undefined;

  // 当前卡生效的声明/来源：卡内 note 与全局 sourceLabel 合并，统一画在画面左下角。
  const rawNote =
    hasExplainer && explainer && 'note' in explainer && typeof explainer.note === 'string'
      ? explainer.note.trim()
      : '';
  const declaration = [props.sourceLabel?.trim(), rawNote].filter(Boolean).join(' · ');
  // 浅拷贝剥离 note，避免共享版式在卡片内部重复渲染；photoCard.credit 等其它字段原样保留。
  const stageSpec = hasExplainer && explainer && rawNote ? {...explainer, note: undefined} : explainer;

  // 片尾来源卡：仅在 endSources 非空且到达指定尾帧时出现（默认在 durationInFrames 起）。
  const endSources = props.endSources ?? [];
  const endCardFromFrame = props.endCardFromFrame ?? props.durationInFrames;
  const showEndCard = endSources.length > 0 && frame >= endCardFromFrame;

  return (
    <AbsoluteFill style={{backgroundColor: c.ground, fontFamily: t.fonts.subtitle.stack, color: c.ink}}>
      {props.audioSrc ? <Audio src={staticFile(props.audioSrc)} /> : null}

      {active && isExplainerSpec(stageSpec) ? (
        <ExplainerStage
          spec={stageSpec}
          theme={props.theme}
          localFrame={localFrame}
          holdFrames={holdFrames}
          fps={fps}
          stage={{
            width: CANVAS.w,
            height: CANVAS.h,
            safe: SAFE,
            framing: COMMENTARY_FRAMING,
          }}
        />
      ) : visual ? (
        <AbsoluteFill>
          <Img
            src={staticFile(visual)}
            style={{width: '100%', height: '100%', objectFit: 'cover', display: 'block'}}
            alt={active?.headline || ''}
          />
        </AbsoluteFill>
      ) : null}

      {/* 片尾来源卡：代码叠加在 contentBox（y 260–1380）内，避开顶部栏目条与底部字幕 */}
      {showEndCard ? (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            top: SAFE.top + COMMENTARY_FRAMING.topBand,
            width: CANVAS.w - SAFE.left - SAFE.right,
            height: CANVAS.h - (SAFE.top + COMMENTARY_FRAMING.topBand) - (SAFE.bottom + COMMENTARY_FRAMING.bottomBand),
            boxSizing: 'border-box',
            padding: '44px 48px',
            borderRadius: 22,
            border: `1.5px solid ${p.panelBorder}`,
            backgroundColor: c.ground,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontFamily: t.fonts.subtitle.stack,
              fontWeight: 700,
              fontSize: 40,
              lineHeight: 1.2,
              color: c.ink,
              marginBottom: 28,
            }}
          >
            <span style={{display: 'block', width: 8, height: 36, backgroundColor: c.accent}} />
            资料来源
          </div>
          {endSources.map((s, i) => (
            <div
              key={`${i}-${s.label}`}
              style={{
                marginBottom: 20,
                fontFamily: t.fonts.subtitle.stack,
                fontWeight: 500,
                fontSize: 30,
                lineHeight: 1.4,
                color: c.ink,
              }}
            >
              <span style={{color: c.muted, marginRight: 14}}>{i + 1}.</span>
              {s.label}
              {s.asOf ? <span style={{color: c.muted, fontSize: 26}}>（截至 {s.asOf}）</span> : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* 顶部栏目条：10px accent 细条 + SAFE.top 区域文字栏目名（避开 contentBox y260 以上） */}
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
        }}
      >
        <div style={{display: 'flex', alignItems: 'center', gap: 14}}>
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
      </div>

      {/* 画面左下角统一声明/来源条：位于字幕下方，最多两行，不重叠 */}
      {declaration ? (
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
          {declaration}
        </div>
      ) : null}

      <CaptionTrack captions={props.captions} theme={props.theme} align="center" bottom={130} />
    </AbsoluteFill>
  );
};
