// explainer-cards 契约运行时校验器（纯 ESM，零依赖；Node / 浏览器 / 打包器均可用）。
// TS 侧只做薄封装（isExplainerSpec）；explainer.schema.json 是本规则的文档镜像。
export const EXPLAINER_SPEC_VERSION = 1;

export const EXPLAINER_KINDS = [
  'bigNumberCompare',
  'bigNumber',
  'timeline',
  'docHighlight',
  'mapHighlight',
  'nodeDiagram',
  'photoCard',
  'scaleLadder',
];

const TONES = new Set(['accent', 'ink', 'muted']);
const LAYOUTS = new Set(['flow', 'grid', 'columns']);
const DIRECTIONS = new Set(['row', 'column']);
const MAP_BASES = new Set(['outline', 'fill']);

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const isNonEmptyStr = (v) => typeof v === 'string' && v.trim().length > 0;
const isOptionalStr = (v) => v === undefined || typeof v === 'string';
const isFiniteNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isDatum = (v) =>
  isObj(v) && isNonEmptyStr(v.value) && isOptionalStr(v.unit) && isOptionalStr(v.label);

const bad = (reason) => ({ok: false, reason});

function checkShapeFrom(spec) {
  if (spec.version !== undefined && spec.version !== EXPLAINER_SPEC_VERSION) {
    return 'unsupported-version';
  }
  if (spec.tone !== undefined && !TONES.has(spec.tone)) return 'bad-tone';
  if (spec.chips !== undefined) {
    if (!Array.isArray(spec.chips) || !spec.chips.every(isNonEmptyStr)) return 'bad-chips';
  }
  if (spec.note !== undefined && typeof spec.note !== 'string') return 'bad-note';

  switch (spec.kind) {
    case 'bigNumberCompare':
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (!isDatum(spec.left)) return 'bad-left';
      if (!isDatum(spec.right)) return 'bad-right';
      return null;
    case 'bigNumber':
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (spec.prefix !== undefined && typeof spec.prefix !== 'string') return 'bad-prefix';
      if (!isNonEmptyStr(spec.value)) return 'bad-value';
      if (spec.unit !== undefined && typeof spec.unit !== 'string') return 'bad-unit';
      if (spec.label !== undefined && typeof spec.label !== 'string') return 'bad-label';
      if (spec.ratio !== undefined) {
        if (!isFiniteNum(spec.ratio) || spec.ratio < 0 || spec.ratio > 1) return 'bad-ratio';
      }
      return null;
    case 'timeline':
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (!Array.isArray(spec.steps) || spec.steps.length === 0) return 'bad-steps';
      for (const st of spec.steps) {
        if (!isObj(st) || !isNonEmptyStr(st.year)) return 'bad-step';
        if (st.label !== undefined && typeof st.label !== 'string') return 'bad-step-label';
        if (st.focus !== undefined && typeof st.focus !== 'boolean') return 'bad-step-focus';
      }
      return null;
    case 'docHighlight': {
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (!isNonEmptyStr(spec.title)) return 'bad-title';
      if (!isNonEmptyStr(spec.quote)) return 'bad-quote';
      if (!Array.isArray(spec.highlights) || spec.highlights.length === 0) return 'bad-highlights';
      let cursor = 0;
      for (const h of spec.highlights) {
        if (!isNonEmptyStr(h)) return 'bad-highlight';
        const pos = spec.quote.indexOf(h, cursor);
        if (pos < 0) return 'highlight-not-in-quote';
        cursor = pos + h.length;
      }
      return null;
    }
    case 'mapHighlight': {
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (!Array.isArray(spec.viewBox) || spec.viewBox.length !== 4 ||
          !spec.viewBox.every(isFiniteNum)) return 'bad-viewbox';
      if (spec.src !== undefined && typeof spec.src !== 'string') return 'bad-src';
      if (!Array.isArray(spec.shapes) || spec.shapes.length === 0) return 'bad-shapes';
      const ids = new Set();
      for (const sh of spec.shapes) {
        if (!isObj(sh) || !isNonEmptyStr(sh.id) || !isNonEmptyStr(sh.d)) return 'bad-shape';
        if (sh.name !== undefined && typeof sh.name !== 'string') return 'bad-shape-name';
        if (ids.has(sh.id)) return 'duplicate-shape-id';
        ids.add(sh.id);
      }
      if (!Array.isArray(spec.regions) || spec.regions.length === 0) return 'bad-regions';
      for (const r of spec.regions) {
        if (!isObj(r) || !isNonEmptyStr(r.id)) return 'bad-region';
        if (!ids.has(r.id)) return 'region-not-in-shapes';
        if (r.label !== undefined && typeof r.label !== 'string') return 'bad-region-label';
        if (r.tone !== undefined && !TONES.has(r.tone)) return 'bad-region-tone';
      }
      if (spec.base !== undefined && !MAP_BASES.has(spec.base)) return 'bad-base';
      return null;
    }
    case 'nodeDiagram': {
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (!Array.isArray(spec.nodes) || spec.nodes.length === 0 || spec.nodes.length > 12) {
        return 'bad-nodes';
      }
      const nodeIds = new Set();
      for (const n of spec.nodes) {
        if (!isObj(n) || !isNonEmptyStr(n.id) || !isNonEmptyStr(n.label)) return 'bad-node';
        if (n.sub !== undefined && typeof n.sub !== 'string') return 'bad-node-sub';
        if (n.group !== undefined && typeof n.group !== 'string') return 'bad-node-group';
        if (n.col !== undefined && (!Number.isInteger(n.col) || n.col < 0)) return 'bad-node-col';
        if (n.row !== undefined && (!Number.isInteger(n.row) || n.row < 0)) return 'bad-node-row';
        if (n.tone !== undefined && !TONES.has(n.tone)) return 'bad-node-tone';
        if (nodeIds.has(n.id)) return 'duplicate-node-id';
        nodeIds.add(n.id);
      }
      if (!Array.isArray(spec.edges) || spec.edges.length > 20) return 'bad-edges';
      for (const e of spec.edges) {
        if (!isObj(e) || !isNonEmptyStr(e.from) || !isNonEmptyStr(e.to)) return 'bad-edge';
        if (!nodeIds.has(e.from) || !nodeIds.has(e.to)) return 'edge-endpoint-missing';
        if (e.label !== undefined && typeof e.label !== 'string') return 'bad-edge-label';
        if (e.dashed !== undefined && typeof e.dashed !== 'boolean') return 'bad-edge-dashed';
      }
      if (spec.layout !== undefined && !LAYOUTS.has(spec.layout)) return 'bad-layout';
      if (spec.direction !== undefined && !DIRECTIONS.has(spec.direction)) return 'bad-direction';
      return null;
    }
    case 'photoCard': {
      if (!isNonEmptyStr(spec.src)) return 'bad-src';
      const src = spec.src.trim();
      const lower = src.toLowerCase();
      if (lower.startsWith('http://') || lower.startsWith('https://') || lower.startsWith('data:')) {
        return 'bad-src';
      }
      if (src.includes('..') || src.includes('\\') || src.startsWith('/') || /^[a-zA-Z]:/.test(src)) {
        return 'bad-src';
      }
      if (!isNonEmptyStr(spec.credit)) return 'bad-credit';
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (spec.caption !== undefined && typeof spec.caption !== 'string') return 'bad-caption';
      if (spec.stat !== undefined && spec.quote !== undefined) return 'stat-quote-conflict';
      if (spec.stat !== undefined && !isDatum(spec.stat)) return 'bad-stat';
      if (spec.quote !== undefined && !isNonEmptyStr(spec.quote)) return 'bad-quote';
      if (spec.highlight !== undefined) {
        if (!Array.isArray(spec.highlight) || spec.highlight.length > 4) return 'bad-highlight-box';
        for (const h of spec.highlight) {
          if (!isObj(h) || !['x', 'y', 'w', 'h'].every((k) => isFiniteNum(h[k]) && h[k] >= 0 && h[k] <= 100)) {
            return 'bad-highlight-box';
          }
        }
      }
      return null;
    }
    case 'scaleLadder': {
      if (spec.kicker !== undefined && typeof spec.kicker !== 'string') return 'bad-kicker';
      if (spec.title !== undefined && typeof spec.title !== 'string') return 'bad-title';
      if (spec.axisLabel !== undefined && typeof spec.axisLabel !== 'string') return 'bad-axis-label';
      if (spec.breakLabel !== undefined && typeof spec.breakLabel !== 'string') return 'bad-break-label';
      if (spec.quote !== undefined && typeof spec.quote !== 'string') return 'bad-quote';
      if (!Array.isArray(spec.rungs) || spec.rungs.length < 2 || spec.rungs.length > 5) {
        return 'bad-rungs';
      }
      let breaks = 0;
      for (const r of spec.rungs) {
        if (!isObj(r) || !isNonEmptyStr(r.value)) return 'bad-rung';
        if (!isFiniteNum(r.weight) || r.weight < 0 || r.weight > 1) return 'bad-rung-weight';
        if (r.label !== undefined && typeof r.label !== 'string') return 'bad-rung-label';
        if (r.gap !== undefined && typeof r.gap !== 'string') return 'bad-rung-gap';
        if (r.tone !== undefined && !TONES.has(r.tone)) return 'bad-rung-tone';
        if (r.break !== undefined && typeof r.break !== 'boolean') return 'bad-rung-break';
        if (r.break) {
          breaks += 1;
          if (spec.rungs[0]?.break) return 'break-rung-first';
        }
      }
      if (breaks > 1) return 'too-many-break-rungs';
      return null;
    }
    default:
      return 'unknown-kind';
  }
}

export function validateExplainerSpec(spec) {
  if (!isObj(spec)) return bad('spec-not-object');
  if (!isNonEmptyStr(spec.kind) || !EXPLAINER_KINDS.includes(spec.kind)) {
    return bad('unknown-kind');
  }
  const reason = checkShapeFrom(spec);
  if (reason) return bad(reason);

  const warnings = [];
  const len = (v) => Array.from(v).length;
  if (typeof spec.title === 'string' && len(spec.title) > 16) warnings.push('title-too-long');
  if (typeof spec.kicker === 'string' && len(spec.kicker) > 12) warnings.push('kicker-too-long');
  if (typeof spec.note === 'string' && len(spec.note) > 40) warnings.push('note-too-long');
  if (spec.kind === 'photoCard') {
    if (typeof spec.caption === 'string' && len(spec.caption) > 36) warnings.push('caption-too-long');
    if (typeof spec.credit === 'string' && len(spec.credit) > 48) warnings.push('credit-too-long');
  }
  if (Array.isArray(spec.chips)) {
    if (spec.chips.length > 2) warnings.push('chips-more-than-2');
    if (spec.chips.some((c) => len(c) > 10)) warnings.push('chip-too-long');
  }
  return {ok: true, warnings};
}
