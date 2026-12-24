// TS 侧薄封装：唯一规则来源是 shared/explainer/validate.mjs（零依赖）。
import {validateExplainerSpec} from '../../../../shared/explainer/validate.mjs';
import type {ExplainerSpec} from './spec';

export const isExplainerSpec = (s: unknown): s is ExplainerSpec =>
  validateExplainerSpec(s).ok;

export const explainerSpecIssue = (s: unknown): string => {
  const r = validateExplainerSpec(s);
  return r.ok ? '' : r.reason;
};
