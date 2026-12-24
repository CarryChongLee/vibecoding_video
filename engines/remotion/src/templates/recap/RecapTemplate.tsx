// 每日复盘主壳：音频 + 按帧选 scene + 字幕轨 + 代码叠加装帧层。
// 主题 token 无关：只读 getTheme(props.theme)，isSkeleton 拦截 aurora。
// 切点全部取 align.json 句帧号；本文件不按秒硬分、不按字数均分、不写死色值/字体/安全区。
import React from 'react';
import {AbsoluteFill, Audio, staticFile, useCurrentFrame} from 'remotion';
import {CANVAS, getTheme, isSkeleton, SAFE} from '../../../../../shared/vi/tokens';
import {CaptionTrack} from '../../components/CaptionTrack';
import {fadeIn} from '../../motion';
import {defaultRecapFraming, type RecapEpisodeProps} from '../../types';
import {RecapFraming} from './RecapFraming';
import {RecapScene} from './RecapScene';

export const RecapTemplate: React.FC<RecapEpisodeProps> = (props) => {
  const frame = useCurrentFrame();
  const t = getTheme(props.theme);

  if (isSkeleton(props.theme)) {
    throw new Error(`recap 模板不能渲染骨架主题（缺次要色/双强调未裁决）：${props.theme}`);
  }

  const scenes = props.scenes ?? [];
  const captions = props.captions ?? [];
  const framing = props.framing ?? defaultRecapFraming;
  const duration = props.durationInFrames || CANVAS.fps;

  // 句帧号左闭右开匹配；空隙帧（若 align 契约外）退化为纯底色，不造伪切点。
  const active = scenes.find(
    (s) => frame >= s.fromFrame && frame < s.toFrame,
  );

  return (
    <AbsoluteFill
      style={{
        backgroundColor: t.colors.ground,
        color: t.colors.ink,
        fontFamily: t.fonts.subtitle.stack,
      }}
    >
      {/* 口播配音：未导入/未对齐时 audioSrc 为空则跳过，不得崩 */}
      {props.audioSrc ? <Audio src={staticFile(props.audioSrc)} /> : null}

      {/* 顶部 10px 琥珀条（token 强调色，帧号淡入） */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: CANVAS.w,
          height: 10,
          backgroundColor: t.colors.accent,
          opacity: fadeIn(frame, 0, 8),
        }}
      />

      {/* 主视觉：截图居中 contain 完整显示（零裁切），装帧与数字来源角标由代码叠加 */}
      {active ? <RecapScene key={active.id} scene={active} frame={frame} theme={props.theme} /> : null}

      {/* 装帧层：项目条 / 期号 / AI 标识（按开关）/ 片尾资料卡 / 免责小字 */}
      <RecapFraming
        theme={props.theme}
        framing={framing}
        frame={frame}
        endFrame={duration}
      />

      {/* 字幕轨：独立、一行一句、跟 SRT 句帧号走；按用户三段式要求靠下（bottom=200），
          仍在画布内、贴最左下角声明上方，不与主视觉/声明重叠。不给 CaptionTrack 默认值，避免影响 map/ta 模板 */}
      <CaptionTrack captions={captions} theme={props.theme} bottom={200} />

      {/* 对齐状态自证：未接 SRT 时打占位标记，正式交付前必须 alignStatus=aligned */}
      {props.alignStatus !== 'aligned' ? (
        <div
          style={{
            position: 'absolute',
            left: SAFE.left,
            top: CANVAS.h - 130,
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
