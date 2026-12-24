// 完整成片：正文逐句分镜全程播放，在"欢迎来到一城一产 / 今天我们拆解宜昌"两句处
// 叠加元宝 CityMap + CityMapZoom 两个地图动效（全国索引 → 推进宜昌产业），口播与字幕连续。
// 正文从 frame 0 起，音频/字幕按原句级时间轴走；地图段盖住画面并续画字幕，口播不中断。
import React from 'react';
import {AbsoluteFill, Sequence} from 'remotion';
import {Episode} from '../../Composition';
import type {EpisodeProps} from '../../types';
import {CityMapBoard} from './CityMapBoard';
import {CityMapZoomBoard} from './CityMapZoomBoard';

// 句窗帧号（来自 sentence_frames / props.captions 的 fromFrame→toFrame）
export const CITYMAP_AT = 438;      // "欢迎来到一城一产"
export const CITYMAP_FRAMES = 49;   // 438→487
export const ZOOM_AT = 487;         // "今天我们拆解宜昌"
export const ZOOM_FRAMES = 72;      // 487→559

export const FullFilm: React.FC<EpisodeProps> = (props) => {
  return (
    <AbsoluteFill>
      {/* 正文全程：音频、字幕、分镜按原时间轴，帧号从 0 起 */}
      <Episode {...props} />

      {/* "欢迎来到一城一产"：全国市级索引页，省界描线→宜昌点亮→引线题签 */}
      <Sequence from={CITYMAP_AT} durationInFrames={CITYMAP_FRAMES} layout="none">
        <CityMapBoard
          theme={props.theme}
          frames={CITYMAP_FRAMES}
          showDecor={false}
          captions={props.captions}
          captionFrameOffset={CITYMAP_AT}
        />
      </Sequence>

      {/* "今天我们拆解宜昌"：全国推进宜昌→13区县描线→产业逐点照亮 */}
      <Sequence from={ZOOM_AT} durationInFrames={ZOOM_FRAMES} layout="none">
        <CityMapZoomBoard
          theme={props.theme}
          frames={ZOOM_FRAMES}
          showDecor={false}
          captions={props.captions}
          captionFrameOffset={ZOOM_AT}
        />
      </Sequence>
    </AbsoluteFill>
  );
};

export const fullFilmDuration = (props: EpisodeProps) => props.durationInFrames;
