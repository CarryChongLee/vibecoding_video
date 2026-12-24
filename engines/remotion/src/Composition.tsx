// 唯一入口：按 props.template 分发到栏目模板。期素材不进本工程，只在 public/ 下按 <栏目>/<期>/ 同步。
import React from 'react';
import {RecapTemplate} from './templates/recap/RecapTemplate';
import {MapTemplate} from './templates/map/MapTemplate';
import {TaTemplate} from './templates/ta/TaTemplate';
import {CommentaryTemplate} from './templates/commentary/CommentaryTemplate';
import type {CommentaryEpisodeProps, EpisodeProps, RecapEpisodeProps, TaEpisodeProps} from './types';

export const Episode: React.FC<EpisodeProps> = (props) => {
  if (props.template === 'ta') return <TaTemplate {...(props as TaEpisodeProps)} />;
  if (props.template === 'map') return <MapTemplate {...props} />;
  // recap（含缺省兼容）：显式分支，props.json 的 recap 私有字段经 unknown 转型注入。
  if (props.template === 'recap') {
    return <RecapTemplate {...(props as unknown as RecapEpisodeProps)} />;
  }
  if (props.template === 'commentary') return <CommentaryTemplate {...(props as CommentaryEpisodeProps)} />;
  return <RecapTemplate {...(props as unknown as RecapEpisodeProps)} />;
};
