#!/usr/bin/env node
/**
 * QA · 分镜动效系统数据一致性与纯函数断言（轻量，零新增依赖）。
 * 用法：node engines/remotion/scripts/qa_motion_check.mjs
 *
 * 覆盖：
 *  1. emphasis.json 三条 fromFrame/toFrame 与 props.json 对应 scene 严格一致
 *  2. 三份 linework v2：viewBox/w/h、main 非空、regions 子集路径格式合法
 *  3. emphasis schema enum 合法（kind / stroke / shape / method / tier / transition / keyword style）
 *  4. 帧号口径：lastCueFrame=13661、durationInFrames=13662、切点左闭右开、相邻句首尾相接
 *  5. 短转场 ≤ 9 帧（0.3s）；MotionSample 三窗口与 emphasis 帧窗长度一致
 *  6. 纯函数断言：ShotTransition.resolveTransitionFrames（直接抽取源码求值）
 *               ArtText.clampToSafeRegion（直接抽取源码求值）
 *  7. 调性合规静态扫描：源码中零 CSS transition/animation/@keyframes、
 *     Math.random / Date.now / setTimeout / setInterval / repeat:-1
 *  8. 单焦点约束：每条 entry 只有一个 focus.region；艺术字坐标避开字幕带/栏目标/印章位
 */
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('typescript');
/** 把抽取出的 TS 片段转成可在 vm 中执行的 JS（去类型注解，不依赖 remotion/react）。 */
const tsToJs = (snippet) => ts.transpileModule(snippet.replace(/\bexport\s+/g, ''), {
  compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None},
}).outputText;

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.normalize(path.join(__dirname, '..', '..', '..'));
const EPISODE = path.join(ROOT, 'projects', 'china-industry-map', 'episodes', 'yichang');
const SRC = path.join(ROOT, 'engines', 'remotion', 'src');

let pass = 0;
let fail = 0;
const failures = [];
const ok = (cond, name, detail) => {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    failures.push(`${name}${detail ? ' — ' + detail : ''}`);
    console.log(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`);
  }
};
const section = (t) => console.log(`\n=== ${t} ===`);
const readJson = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const emphasis = readJson(path.join(EPISODE, 'data', 'emphasis.json'));
const props = readJson(path.join(EPISODE, 'props.json'));
const sampleSrc = fs.readFileSync(path.join(SRC, 'templates', 'map', 'MotionSample.tsx'), 'utf8');

// ── 1. 帧号一致性（emphasis ↔ props）────────────────────────────────────────
section('1. emphasis ↔ props 帧号一致性');
const scenes = new Map(props.scenes.map((s) => [s.id, s]));
const ids = ['s009', 's012', 's137'];
for (const entry of emphasis.entries) {
  const scene = scenes.get(entry.sceneId);
  ok(!!scene, `${entry.sceneId} 在 props.json 存在`);
  if (!scene) continue;
  ok(scene.fromFrame === entry.fromFrame && scene.toFrame === entry.toFrame,
    `${entry.sceneId} 帧号严格一致`,
    `emphasis=[${entry.fromFrame},${entry.toFrame}) props=[${scene.fromFrame},${scene.toFrame})`);
  ok(Number(entry.sceneId.slice(1)) === entry.sentence,
    `${entry.sceneId} sentence 与 id 数字一致`);
  ok(scene.emphasisSrc && scene.lineworkSrc,
    `${entry.sceneId} 已挂 emphasisSrc / lineworkSrc`);
}
ok(emphasis.entries.length === 3, '打样清单恰好 3 条', `实际 ${emphasis.entries.length}`);

// ── 2. linework v2 结构 ────────────────────────────────────────────────────
section('2. linework v2 结构');
const PATH_RE = /^M\s*-?\d+(?:\s+-?\d+)?(?:\s+L\s*-?\d+\s+-?\d+)+\s*$/;
for (const id of ids) {
  const lw = readJson(path.join(EPISODE, 'data', 'linework', 'sentences', `${id}.json`));
  ok(lw.viewBox === '0 0 1080 1920' && lw.w === 1080 && lw.h === 1920,
    `${id} viewBox/w/h 正确`, `${lw.viewBox} ${lw.w}x${lw.h}`);
  ok(Array.isArray(lw.main) && lw.main.length > 0 && lw.mainCount === lw.main.length,
    `${id} main 保留且非空`, `mainCount=${lw.mainCount}`);
  ok(lw.regions && typeof lw.regions === 'object' && Object.keys(lw.regions).length > 0,
    `${id} regions 存在`);
  let badFormat = 0;
  let badSubset = 0;
  const mainSet = new Set(lw.main);
  for (const [key, spec] of Object.entries(lw.regions ?? {})) {
    ok(Array.isArray(spec.rect) && spec.rect.length === 4, `${id}.${key} rect 为 4 元数组`);
    ok(Array.isArray(spec.paths), `${id}.${key} paths 为数组`);
    for (const d of spec.paths ?? []) {
      if (!PATH_RE.test(d)) badFormat++;
      if (!mainSet.has(d)) badSubset++;
    }
  }
  ok(badFormat === 0, `${id} regions.*.paths 均为 M...L... SVG path`, `坏格式 ${badFormat} 条`);
  ok(badSubset === 0, `${id} regions.*.paths 均为 main 子集`, `非子集 ${badSubset} 条`);
  // /assets 同步副本必须与 /data 完全一致
  const assetLw = readJson(path.join(EPISODE, 'assets', 'linework', 'sentences', `${id}.json`));
  ok(JSON.stringify(assetLw) === JSON.stringify(lw), `${id} data/ 与 assets/ 副本一致`);
}

// ── 3. schema enum 合法 ────────────────────────────────────────────────────
section('3. emphasis schema enum 合法');
const KINDS = new Set(['pushIn', 'seal', 'draw', 'dim', 'flow', 'grow']);
const STROKES = new Set(['ink', 'accent']);
const SHAPES = new Set(['rect', 'ellipse']);
const METHODS = new Set(['dimOthers', 'brighten', 'circle', 'magnify', 'flow', 'draw', 'drawArrow', 'grow', 'seal']);
const TIERS = new Set(['heavy', 'light', 'static']);
const KW_STYLES = new Set(['brush', 'seal']);
for (const e of emphasis.entries) {
  ok(TIERS.has(e.tier), `${e.sceneId} tier 合法`, e.tier);
  ok(SHAPES.has(e.focus.shape), `${e.sceneId} focus.shape 合法`, e.focus.shape);
  ok(e.focus.method.every((m) => METHODS.has(m)), `${e.sceneId} focus.method 全部合法`);
  for (const [i, m] of e.motions.entries()) {
    ok(KINDS.has(m.kind), `${e.sceneId} motions[${i}].kind 合法`, m.kind);
    if (m.stroke !== undefined) ok(STROKES.has(m.stroke), `${e.sceneId} motions[${i}].stroke 合法`, m.stroke);
    if (m.kind === 'seal') ok(!!m.at && !!m.glyph, `${e.sceneId} motions[${i}] seal 有 at/glyph`);
    else ok(!!m.region, `${e.sceneId} motions[${i}] ${m.kind} 有 region`);
  }
  for (const [i, k] of e.keywords.entries()) {
    ok(KW_STYLES.has(k.style), `${e.sceneId} keywords[${i}].style 合法`, k.style);
    ok(!!k.at && k.durationFrames > 0, `${e.sceneId} keywords[${i}] at/duration 合法`);
  }
  if (e.transition?.in) {
    ok(['reveal', 'displace'].includes(e.transition.in.kind), `${e.sceneId} transition.kind 合法`);
    ok(e.transition.in.frames <= emphasis.defaults.transitionFramesMax,
      `${e.sceneId} 转场请求帧数 ≤ 硬上限 9`, `${e.transition.in.frames}`);
  }
}
const d = emphasis.defaults;
ok(d.transitionFramesMax === 9 && d.transitionFrames === 6, '转场默认 6 帧 / 硬上限 9 帧');
ok(d.magnifyMax <= 1.06, '局部放大上限 ≤ 1.06', String(d.magnifyMax));
ok(d.dimOpacity >= 0.4 && d.dimOpacity <= 0.55, '压暗强度温和（0.4–0.55）', String(d.dimOpacity));

// ── 4. 帧号口径 ────────────────────────────────────────────────────────────
section('4. 全局帧号口径');
const lastScene = props.scenes[props.scenes.length - 1];
ok(props.durationInFrames === 13662, 'durationInFrames = 13662', String(props.durationInFrames));
ok(lastScene.toFrame === 13662, '末句 toFrame = 13662（lastCueFrame = 13661）', String(lastScene.toFrame));
let gap = 0;
let overlap = 0;
for (let i = 1; i < props.scenes.length; i++) {
  if (props.scenes[i].fromFrame > props.scenes[i - 1].toFrame) gap++;
  if (props.scenes[i].fromFrame < props.scenes[i - 1].toFrame) overlap++;
}
ok(gap === 0, 'scene 切点无空隙帧', `空隙 ${gap} 处`);
ok(overlap === 0, 'scene 切点无重叠', `重叠 ${overlap} 处`);
ok(props.scenes.every((s) => s.fromFrame < s.toFrame), '所有 scene 左闭右开区间非空');

// ── 5. MotionSample 窗口 ───────────────────────────────────────────────────
section('5. MotionSample 打样窗口');
const winMatches = [...sampleSrc.matchAll(/id:\s*'(s\d+)'\s*,\s*from:\s*(\d+)\s*,\s*to:\s*(\d+)/g)]
  .map((m) => ({id: m[1], from: +m[2], to: +m[3]}));
ok(winMatches.length === 3, 'MotionSample 有 3 个窗口', `实际 ${winMatches.length}`);
for (const w of winMatches) {
  const e = emphasis.entries.find((x) => x.sceneId === w.id);
  const s = scenes.get(w.id);
  ok(!!e && !!s, `${w.id} 命中 emphasis + props`);
  if (e && s) {
    ok(w.to - w.from === e.toFrame - e.fromFrame,
      `${w.id} 样片窗口长度 = 原句窗长度`, `${w.to - w.from} vs ${e.toFrame - e.fromFrame}`);
    ok(w.to - w.from === s.toFrame - s.fromFrame,
      `${w.id} 样片窗口长度 = props scene 长度`);
  }
}
const totalMatch = sampleSrc.match(/MOTION_SAMPLE_FRAMES[\s\S]{0,120}?to;/);
ok(totalMatch !== null, 'MOTION_SAMPLE_FRAMES 取末窗口 to（184）');

// ── 6. 纯函数断言（抽取真实源码求值，不测副本）────────────────────────────────
section('6. 核心纯函数断言');
// 6a. resolveTransitionFrames
const stSrc = fs.readFileSync(path.join(SRC, 'motion', 'ShotTransition.tsx'), 'utf8');
const rtfSrc = stSrc.match(/export const resolveTransitionFrames\s*=[\s\S]*?\n\};/);
ok(!!rtfSrc, '抽取 resolveTransitionFrames 源码');
if (rtfSrc) {
  const ctx = {DEFAULT_MOTION_CONFIG: d, Math};
  vm.createContext(ctx);
  const snippet = tsToJs(rtfSrc[0] + '\nresolveTransitionFrames;');
  const rtf = vm.runInContext(snippet, ctx);
  ok(rtf(6, 49) === 6, 's009 转场 6 帧（句窗 49）', String(rtf(6, 49)));
  ok(rtf(5, 36) === 5, 's012 转场 5 帧（句窗 36）', String(rtf(5, 36)));
  ok(rtf(6, 99) === 6, 's137 转场 6 帧（句窗 99）', String(rtf(6, 99)));
  ok(rtf(99, 49) === 9, '请求 99 帧被硬上限钳到 9', String(rtf(99, 49)));
  ok(rtf(9, 20) === 4, '句窗 20 帧时转场被钳到 4（≤20%）', String(rtf(9, 20)));
  ok(rtf(undefined, 30) === 6, '缺省走默认 6 帧', String(rtf(undefined, 30)));
  ok(rtf(6, 1) === 1, '极短句窗保底 1 帧（无 0 帧空帧）', String(rtf(6, 1)));
  const allLe9 = [6, 9, 30, 100].every((req) => [1, 5, 20, 49, 99, 200].every((h) => rtf(req, h) <= 9));
  ok(allLe9, '任意输入下转场帧数恒 ≤9（0.3s 硬上限）');
}
// 6b. clampToSafeRegion
const atSrc = fs.readFileSync(path.join(SRC, 'motion', 'ArtText.tsx'), 'utf8');
const constBlock = atSrc.match(/const SAFE_X_MIN[\s\S]*?const SAFE_Y_MAX\s*=\s*\d+;/);
const ctsSrc = atSrc.match(/export const clampToSafeRegion\s*=[\s\S]*?\n\}\);/);
ok(!!constBlock && !!ctsSrc, '抽取 clampToSafeRegion 源码与常量');
if (constBlock && ctsSrc) {
  const tokenSrc = fs.readFileSync(path.join(ROOT, 'shared', 'vi', 'tokens.ts'), 'utf8');
  const CANVAS = JSON.parse(tokenSrc.match(/export const CANVAS = (\{[\s\S]*?\})/)[1].replace(/(\w+):/g, '"$1":').replace(/,\s*\}/, '}'));
  const SAFE = JSON.parse(tokenSrc.match(/export const SAFE = (\{[\s\S]*?\})/)[1].replace(/(\w+):/g, '"$1":').replace(/,\s*\}/, '}'));
  const ctx = {SAFE, CANVAS, Math};
  vm.createContext(ctx);
  const snippet = tsToJs(constBlock[0] + '\n' + ctsSrc[0] + '\nclampToSafeRegion;');
  const clamp = vm.runInContext(snippet, ctx);
  const topLeft = clamp({x: 10, y: 10});
  ok(topLeft.x >= 100 && topLeft.y >= 620, '左上栏目标区域被夹出', JSON.stringify(topLeft));
  const bottomRight = clamp({x: 1070, y: 1900});
  ok(bottomRight.x <= 890 && bottomRight.y <= 1450, '右下印章/字幕带被夹出', JSON.stringify(bottomRight));
  ok(clamp({x: 540, y: 760}).x === 540 && clamp({x: 540, y: 760}).y === 760, '安全区内坐标不被改动');
  const captionBand = [1740, 1780, 1840].every((y) => clamp({x: 500, y}).y <= 1450);
  ok(captionBand, '字幕带 y≈1740–1840 全部被夹开');
  const sealZone = [1700, 1750, 1800].every((y) => clamp({x: 960, y}).y <= 1450);
  ok(sealZone, '「记」印章位 y≈1650–1800 被夹开');
  // 实际关键词坐标应落在安全区内（clamp 前后一致，说明种子坐标本身合规）
  for (const e of emphasis.entries) {
    for (const k of e.keywords) {
      const c = clamp(k.at);
      ok(c.x === k.at.x && c.y === k.at.y,
        `${e.sceneId} 艺术字「${k.text}」种子坐标在安全区内`, JSON.stringify(k.at));
    }
  }
}

// ── 7. 禁项静态扫描 ────────────────────────────────────────────────────────
section('7. 合规禁项静态扫描（新增动效文件）');
const motionFiles = [
  'motion/emphasis.ts', 'motion/primitives.tsx', 'motion/EmphasisStage.tsx',
  'motion/ArtText.tsx', 'motion/ShotTransition.tsx', 'motion/effects.tsx',
  'templates/map/MotionSample.tsx', 'templates/map/MapTemplate.tsx',
];
const BAN = [
  [/(?:^|[\s,{])transition\s*:/im, 'CSS transition'],
  [/@keyframes/i, '@keyframes'],
  [/animation\s*:/i, 'CSS animation'],
  [/Math\.random/, 'Math.random'],
  [/Date\.now/, 'Date.now'],
  [/setTimeout/, 'setTimeout'],
  [/setInterval/, 'setInterval'],
  [/repeat\s*:\s*-1/, 'repeat:-1'],
];
for (const rel of motionFiles) {
  const src = fs.readFileSync(path.join(SRC, rel), 'utf8');
  const code = src.split('\n').filter((l) => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*')).join('\n');
  for (const [re, label] of BAN) {
    ok(!re.test(code), `${rel} 无 ${label}`);
  }
}
// 整图 scale：EmphasisStage 基础层不得对整图施加 scale；仅 magnify 局部层允许
const esSrc = fs.readFileSync(path.join(SRC, 'motion', 'EmphasisStage.tsx'), 'utf8');
const baseImgBlock = esSrc.match(/const base:[\s\S]*?\n\s*\);/);
ok(!!baseImgBlock && !/scale\s*\(/.test(baseImgBlock[0]), '基础整图 Img 无 scale');
ok(!/objectFit\s*:\s*'contain'/.test(esSrc), '整图无 contain（cover 零裁切）');

// ── 8. 单焦点 ──────────────────────────────────────────────────────────────
section('8. 单焦点约束');
for (const e of emphasis.entries) {
  ok(!!e.focus && !!e.focus.region, `${e.sceneId} 恰好一个 focus.region`);
}
// draw 描线必须有实际路径可画，否则强调失效（这条是重点核查）
section('8b. 描线路径可用性（遮字幕强调核查）');
for (const id of ids) {
  const lw = readJson(path.join(EPISODE, 'data', 'linework', 'sentences', `${id}.json`));
  const e = emphasis.entries.find((x) => x.sceneId === id);
  const draw = e.motions.find((m) => m.kind === 'draw');
  if (!draw) continue;
  const exact = Object.values(lw.regions ?? {}).find(
    (r) => r.rect.length === 4 && r.rect.every((v, i) => Math.abs(v - [draw.region.x, draw.region.y, draw.region.w, draw.region.h][i]) < 1));
  const usable = exact && exact.paths.length > 0 ? exact.paths.length : (lw.regions?.focus?.paths ?? []).length;
  ok(usable > 0, `${id} draw 有可描路径（精确=${exact ? exact.paths.length : 'n/a'}，兜底=${lw.regions?.focus?.paths?.length ?? 0}）`);
  if (exact && exact.paths.length === 0) {
    console.log(`  WARN  ${id} draw region 精确匹配但 0 路径 → 走 focus 前 12 兜底，箭头/分区无法单独描出`);
  }
}

// ── 9. fix3：红框（FocusRing）彻底移除 ─────────────────────────────────────
section('9. fix3 · FocusRing 红框彻底移除');
const stripComments = (src) => src
  .split('\n')
  .filter((l) => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*')
    && !l.trimStart().startsWith('/*') && !l.trimStart().startsWith('{/*'))
  .join('\n');
const esCode = stripComments(esSrc);
const priSrc = fs.readFileSync(path.join(SRC, 'motion', 'primitives.tsx'), 'utf8');
const effSrc = fs.readFileSync(path.join(SRC, 'motion', 'effects.tsx'), 'utf8');
ok(!/FocusRing/.test(esCode), 'EmphasisStage 代码（去注释）无 FocusRing');
ok(!/ringStart/.test(esCode), 'EmphasisStage 代码无 ringStart');
ok(!/brighten|circle/.test(esCode.replace(/setBrighten/g, '')), 'EmphasisStage 代码不再有 brighten/circle 渲染分支');
// EmphasisStage 里所有 <rect .../> 都不得带非 none 的 stroke（大红色描边矩形的来源）
const rectTags = esCode.match(/<rect[\s\S]*?\/>/g) ?? [];
const strokedRects = rectTags.filter((t) => /stroke=\{?["'][^n]/.test(t) && !/stroke=["']none["']/.test(t));
ok(strokedRects.length === 0, 'EmphasisStage 无带描边 <rect>（无框状图层）',
  `${strokedRects.length} 处：${strokedRects.map((t) => t.slice(0, 60)).join(' | ')}`);
// 全工程：FocusRing / ringStart 只允许出现在注释里
let strayFocusRing = 0;
const walk = (dir) => fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
  const p = path.join(dir, e.name);
  return e.isDirectory() ? walk(p) : [p];
});
for (const f of walk(SRC)) {
  if (!/\.(ts|tsx)$/.test(f)) continue;
  const code = stripComments(fs.readFileSync(f, 'utf8'));
  if (/FocusRing|ringStart/.test(code)) strayFocusRing++;
}
ok(strayFocusRing === 0, 'src 全量代码（去注释）无 FocusRing/ringStart 残留引用', `${strayFocusRing} 个文件`);
// s137 不再压暗
const s137 = emphasis.entries.find((e) => e.sceneId === 's137');
ok(!s137.motions.some((m) => m.kind === 'dim'), 's137 无 dim motion（不压暗）');
ok(!s137.focus.method.includes('dimOthers'), 's137 focus.method 不含 dimOthers');
ok(JSON.stringify(s137.focus.method) === JSON.stringify(['seal', 'draw']),
  's137 focus.method = ["seal","draw"]', JSON.stringify(s137.focus.method));

// ── 10. fix3：顺序描线（从上到下）────────────────────────────────────────────
section('10. fix3 · 描线按质心 y 从上到下');
const pathsMod = require(path.join(ROOT, 'engines', 'remotion', 'node_modules', '@remotion', 'paths'));
const primBlock = priSrc.slice(priSrc.indexOf('type PathHeight'), priSrc.indexOf('/** 顺序描线：单条路径'));
const timingSrc = priSrc.match(/const perPathDrawFrames[\s\S]*?^\};\n/m)[0] + '\n' +
  priSrc.match(/const perPathStep[\s\S]*?^\};\n/m)[0];
const sortCtx = {
  getLength: pathsMod.getLength,
  getPointAtLength: pathsMod.getPointAtLength,
  Math, Map, Number,
};
vm.createContext(sortCtx);
const S = vm.runInContext(
  tsToJs(primBlock + '\n' + timingSrc +
    '\n({sortPathsTopDown, perPathDrawFrames, perPathStep});'), sortCtx);
ok(typeof S.sortPathsTopDown === 'function', '抽取并编译 sortPathsTopDown / perPathDrawFrames / perPathStep');

const lw137 = readJson(path.join(EPISODE, 'data', 'linework', 'sentences', 's137.json'));
const draw137 = s137.motions.find((m) => m.kind === 'draw');
const regKey = Object.keys(lw137.regions).find((k) => {
  const r = lw137.regions[k].rect;
  return r.length === 4 && r.every((v, i) =>
    Math.abs(v - [draw137.region.x, draw137.region.y, draw137.region.w, draw137.region.h][i]) < 1);
});
ok(!!regKey, 's137 draw.region 精确命中 linework region', String(regKey));
const rawPaths = lw137.regions[regKey].paths;
const ordered = S.sortPathsTopDown(rawPaths);
const metric = ordered.map((d, i) => {
  const len = pathsMod.getLength(d);
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let sum = 0;
  let n = 0;
  for (let k = 0; k <= 24; k++) {
    const pt = pathsMod.getPointAtLength(d, (len * k) / 24);
    if (!pt) continue;
    minY = Math.min(minY, pt.y);
    maxY = Math.max(maxY, pt.y);
    sum += pt.y;
    n++;
  }
  return {i, meanY: sum / n, minY, maxY, span: maxY - minY};
});
ok(ordered.length === rawPaths.length && ordered.length === 31,
  '排序不丢路径（31 条）', `${ordered.length} vs ${rawPaths.length}`);
const head = metric.slice(0, -1);
ok(head.every((r, i) => i === 0 || r.meanY >= head[i - 1].meanY - 0.001),
  '除末尾收束线外，质心 y 单调不降（从上到下）');
ok(metric[0].meanY < 400, '首笔在最上方节点（矿 y≈250）', `meanY=${metric[0].meanY.toFixed(1)}`);
const groupTop = Math.min(...metric.map((r) => r.minY));
const groupBottom = Math.max(...metric.map((r) => r.maxY));
const spine = metric[metric.length - 1];
ok(spine.span >= 0.45 * (groupBottom - groupTop),
  '贯穿性收束线（闭环主弧）排在最后',
  `span=${spine.span.toFixed(1)} ≥ 45%×${(groupBottom - groupTop).toFixed(1)}`);
ok(spine.span === Math.max(...metric.map((r) => r.span)), '末尾一条是全组纵向跨度最大者');
// 时序：单条时长 / 起笔间隔 / 收笔帧
const drawFrames137 = S.perPathDrawFrames(draw137.durationFrames, true);
const step137 = S.perPathStep(draw137.stagger ?? 0, ordered.length,
  draw137.durationFrames - drawFrames137);
ok(drawFrames137 === 12, '单条路径描完时长 12 帧（8–14 帧窗口内）', String(drawFrames137));
ok(Math.abs(step137 - 56 / 30) < 1e-6, '起笔间隔 = (68-12)/(31-1) ≈ 1.87 帧', step137.toFixed(4));
ok(step137 > 1, 'stagger 不是 1 帧（逐段可见）', step137.toFixed(4));
const end137 = draw137.startFrame + (ordered.length - 1) * step137 + drawFrames137;
ok(Math.abs(end137 - 76) < 0.01, '全部路径在句内第 76 帧收笔（早于句窗 99）', end137.toFixed(2));
ok(end137 <= s137.toFrame - s137.fromFrame, '描线收笔不越出句窗', `${end137.toFixed(2)} ≤ 99`);
// 逐帧可见条数：不是一次性全出
const visible = (lf) => {
  let started = 0;
  for (let i = 0; i < ordered.length; i++) {
    if (lf - draw137.startFrame - i * step137 > 0) started++;
  }
  return started;
};
ok(visible(draw137.startFrame) === 0, 'local 8（起笔帧）可见路径数 0（prog<=0 不落笔）', String(visible(draw137.startFrame)));
ok(visible(20) === 7, 'local 20 仅 7/31 条起步（只有矿在描）', String(visible(20)));
ok(visible(50) === 23 && visible(50) < ordered.length, 'local 50 已到 23/31（电附近），未全出', String(visible(50)));
ok(visible(70) === 31, 'local 70 全部起笔（末条收束线正在描）', String(visible(70)));
// effects.tsx 的未起笔 guard
ok(/if \(prog <= 0\) return null;/.test(effSrc), 'effects.tsx PathDraw 有 prog<=0 直接不渲染的 guard');

// ── 11. fix3：s137 时序数据形状 ─────────────────────────────────────────────
section('11. fix3 · s137 时序/印章数据');
ok(s137.motions[0].kind === 'draw' && s137.motions[0].sequential === true,
  's137 motions[0] 为 sequential draw');
ok(s137.motions[0].durationFrames === 68, 's137 draw.durationFrames = 68', String(s137.motions[0].durationFrames));
const seals = s137.motions.filter((m) => m.kind === 'seal');
ok(seals.length === 4, 's137 四个节点印章', String(seals.length));
ok(seals.map((m) => m.glyph).join('') === '矿正电收', '印章字形顺序为 矿/正/电/收', seals.map((m) => m.glyph).join(''));
ok(JSON.stringify(seals.map((m) => m.startFrame)) === JSON.stringify([24, 38, 50, 63]),
  '印章落定帧 24/38/50/63 与描线同步推进', JSON.stringify(seals.map((m) => m.startFrame)));
ok(seals.every((m, i) => i === 0 || m.at.y > seals[i - 1].at.y), '印章 y 坐标自上而下递增');
const kw137 = s137.keywords.find((k) => k.text === '闭环');
ok(!!kw137 && kw137.startFrame === 72, 's137「闭环」艺术字 startFrame=72（描线收尾时落）');

// ── 12. fix3：s009 / s012 数据未被改 ────────────────────────────────────────
section('12. fix3 · s009 / s012 原动效未被改动');
const s009 = emphasis.entries.find((e) => e.sceneId === 's009');
const s012 = emphasis.entries.find((e) => e.sceneId === 's012');
ok(JSON.stringify(s009.motions.map((m) => m.kind)) === JSON.stringify(['flow', 'draw', 'dim', 'seal']),
  's009 motions 仍为 flow/draw/dim/seal', JSON.stringify(s009.motions.map((m) => m.kind)));
ok(JSON.stringify(s012.motions.map((m) => m.kind)) === JSON.stringify(['grow', 'draw', 'dim']),
  's012 motions 仍为 grow/draw/dim', JSON.stringify(s012.motions.map((m) => m.kind)));
ok(s009.focus.method.includes('dimOthers') && s012.focus.method.includes('dimOthers'),
  's009/s012 仍按设计压暗非焦点区（dimOthers）');
ok(s009.keywords.some((k) => k.text === '长江') && s012.keywords.some((k) => k.text === '宜昌'),
  's009/s012 艺术字「长江」「宜昌」仍在');
ok(s009.motions.find((m) => m.kind === 'seal')?.glyph === '江', 's009 朱砂「江」印章仍在');

// ── 汇总 ───────────────────────────────────────────────────────────────────
console.log(`\n========================================`);
console.log(`总计 ${pass + fail} 项断言：PASS ${pass} / FAIL ${fail}`);
if (failures.length) {
  console.log('\n失败清单：');
  failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
}
console.log(`========================================`);
process.exit(fail === 0 ? 0 : 1);
