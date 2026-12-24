// ta 模板主壳（梨子的技术笔记）：音频 + 按帧分发场景 + 段间标题条 + 装帧层 + 字幕轨。
// 主题 token 无关：只读 getTheme(props.theme)；aurora（isSkeleton）直接拦截抛错。
// 切点全部取 props 里的句帧号（fromFrame/toFrame），模板不做任何时间换算、不按秒硬分。
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig} from 'remotion';
import {SAFE, getTheme, isSkeleton} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import type {Scene, TaEpisodeProps} from '../../types';
import {BridgeBar, BRIDGE_FRAMES} from './BridgeBar';
import {FinaleScene} from './FinaleScene';
import {KeyPointsScene} from './KeyPointsScene';
import {ReplayScene} from './ReplayScene';
import {SchematicScene} from './SchematicScene';
import {TaFraming} from './TaFraming';
import {TitleScene} from './TitleScene';

const BRIDGE_TYPES = ['ta.schematic', 'ta.replay'];

export const TaTemplate: React.FC<TaEpisodeProps> = (props) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = getTheme(props.theme);

  if (isSkeleton(props.theme)) {
    throw new Error(`ta 模板不能渲染骨架主题（缺次要色/双强调未裁决）：${props.theme}`);
  }

  const ms = (frame / fps) * 1000;

  // 按当前帧找命中场景：句帧号优先（fromFrame<=frame<toFrame），缺失才回退毫秒区间；
  // check_episode.py 已保证首 0 / 尾 durationInFrames / 相邻相接 -> 全片每帧必命中一段。
  const active: Scene | undefined =
    props.scenes.find(
      (s) => s.fromFrame !== undefined && s.toFrame !== undefined && frame >= s.fromFrame && frame < s.toFrame,
    ) ?? props.scenes.find((s) => s.fromFrame === undefined && s.startMs <= ms && ms < s.endMs);

  const localFrame = active ? frame - (active.fromFrame ?? Math.round((active.startMs / 1000) * fps)) : 0;

  // 片尾静帧起点 = 全部字幕的最大 toFrame（口播讲到最后一帧则静帧自动退化）
  const staticFrom = props.captions.reduce((max, cap) => Math.max(max, cap.toFrame ?? 0), 0);

  const replayScene = props.scenes.find((s) => s.replay !== undefined);
  const dataSourceLabel = props.disclaimer.dataSourceLabel;
  const dateRange = replayScene?.replay
    ? `区间 ${replayScene.replay.startDate} 至 ${replayScene.replay.endDate}`
    : '';

  let body: React.ReactNode = null;
  if (active) {
    switch (active.type) {
      case 'ta.title':
        body = (
          <TitleScene
            scene={active}
            frame={frame}
            theme={props.theme}
            episodeTitle={props.episodeTitle}
          />
        );
        break;
      case 'ta.schematic':
        body = <SchematicScene scene={active} frame={frame} theme={props.theme} />;
        break;
      case 'ta.replay':
        body = (
          <ReplayScene
            scene={active}
            frame={frame}
            theme={props.theme}
            projectId={props.projectId}
            slug={props.slug}
          />
        );
        break;
      case 'ta.keypoints':
        body = <KeyPointsScene scene={active} frame={frame} theme={props.theme} />;
        break;
      case 'ta.finale':
        body = (
          <FinaleScene
            scene={active}
            frame={frame}
            theme={props.theme}
            isFinale={props.isFinale}
            nextEpisode={props.nextEpisode}
            disclaimer={props.disclaimer}
            staticFromFrame={staticFrom}
            dataSourceLabel={dataSourceLabel}
            dateRange={dateRange}
          />
        );
        break;
      default:
        body = null;
    }
  }

  const bridgeText =
    active && BRIDGE_TYPES.indexOf(active.type) >= 0 && localFrame < BRIDGE_FRAMES
      ? active.headline ?? ''
      : '';

  return (
    <AbsoluteFill
      style={{
        backgroundColor: t.colors.ground,
        color: t.colors.ink,
        fontFamily: t.fonts.subtitle.stack,
      }}
    >
      {/* 口播配音：未产出/未对齐时为占位（audioSrc 为空串则跳过，不得崩） */}
      {props.audioSrc ? <Audio src={staticFile(props.audioSrc)} /> : null}

      {/* 主视觉（示意段 / 回放段 / 标题 / 要点 / 片尾） */}
      {body}

      {/* 段间对照标题条：示意段 & 回放段起点 30 帧内出现并淡出 */}
      {bridgeText ? <BridgeBar text={bridgeText} theme={props.theme} localFrame={localFrame} /> : null}

      {/* 装帧层：左上角标 + EP.0N / 20 + 底部常驻免责（全片每帧在位） */}
      <TaFraming
        theme={props.theme}
        brand={props.brand}
        episodeNo={props.episodeNo}
        episodeTotal={props.episodeTotal}
        disclaimer={props.disclaimer.persistent}
      />

      {/* 字幕轨：一句一屏、按句帧号切、底边 y = 1920 - SAFE.bottom = 1520（不压主视觉） */}
      <CaptionTrack
        captions={props.captions}
        theme={props.theme}
        fontSize={56}
        align="center"
        bottom={SAFE.bottom}
      />

      {/* 对齐状态自证：未接 SRT 时画面底部打占位标记（正式交付前必须 alignStatus=aligned） */}
      {props.alignStatus !== 'aligned' ? (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            top: 1790,
            fontFamily: t.fonts.subtitle.stack,
            fontSize: 22,
            color: t.colors.muted,
            letterSpacing: '.04em',
          }}
        >
          字幕为草稿占位 · 待接 SRT 后重出
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
