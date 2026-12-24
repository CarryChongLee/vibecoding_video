// QA · 信息图解说共享插件 + 一城一产数据卡验收（explainer-cards v1）。
// 用法：node engines/remotion/scripts/qa_paper_explainer_check.mjs
// 覆盖：契约/数据、props 未意外改动、源码纪律（帧驱动/令牌/无 CSS 动画/无素材）、MapTemplate 接线、Root。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {EXPLAINER_KINDS, validateExplainerSpec} from '../../../shared/explainer/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SRC = path.join(ROOT, 'engines', 'remotion', 'src');
const EXPL = path.join(SRC, 'explainer');
const EP = path.join(ROOT, 'projects', 'china-industry-map', 'episodes', 'yichang');
let pass = 0;
let fail = 0;
const ok = (cond, msg) => {
  if (cond) {
    pass += 1;
  } else {
    fail += 1;
    console.error('FAIL  ' + msg);
  }
};
const read = (p) => fs.readFileSync(p, 'utf8');
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const walk = (dir) =>
  fs.readdirSync(dir, {withFileTypes: true}).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });

console.log('=== 1. 契约与数据 ===');
const props = JSON.parse(read(path.join(EP, 'props.json')));
ok(props.scenes.length === 163, `scenes.length=163（实际 ${props.scenes.length}）`);
ok(props.captions.length === 163, `captions.length=163（实际 ${props.captions.length}）`);
ok(props.template === 'map' && props.theme === 'paper', 'template=map / theme=paper');

const EXPECT = {
  s048: {from: 3232, to: 3325, kind: 'timeline'},
  s057: {from: 4040, to: 4152, kind: 'mapHighlight'},
  s101: {from: 7652, to: 7748, kind: 'docHighlight'},
  s115: {from: 8928, to: 9126, kind: 'bigNumberCompare'},
  s131: {from: 10494, to: 10632, kind: 'bigNumber'},
  s136: {from: 10984, to: 11104, kind: 'nodeDiagram'},
  s139: {from: 11287, to: 11434, kind: 'bigNumber'},
};
const withExp = props.scenes.filter((s) => s.explainer !== undefined);
ok(withExp.length === 7, `7 个 scene 带 explainer（实际 ${withExp.length}）`);
ok(
  JSON.stringify(withExp.map((s) => s.id).sort()) === JSON.stringify(Object.keys(EXPECT).sort()),
  `explainer 句 = ${withExp.map((s) => s.id).join(',')}`,
);
for (const [id, exp] of Object.entries(EXPECT)) {
  const s = props.scenes.find((x) => x.id === id);
  ok(!!s && s.fromFrame === exp.from && s.toFrame === exp.to, `${id} 帧窗未变 ${exp.from}-${exp.to}`);
  ok(!!s?.explainer && s.explainer.kind === exp.kind, `${id} explainer.kind=${exp.kind}`);
  const r = validateExplainerSpec(s?.explainer);
  ok(r.ok, `${id} explainer 通过 validate${r.ok ? '' : ' -> ' + r.reason}`);
}
const s057 = props.scenes.find((s) => s.id === 's057');
const s136 = props.scenes.find((s) => s.id === 's136');
ok(s057?.explainer?.shapes?.length === 13, `s057 地图 shapes=13（实际 ${s057?.explainer?.shapes?.length}）`);
ok(s057?.explainer?.regions?.some((r) => r.id === '伍家岗区'), 's057 高亮伍家岗区');
ok(
  s136?.explainer?.nodes?.length === 4 && s136?.explainer?.edges?.length === 3,
  's136 节点图 4 节点 3 边',
);

console.log('=== 2. props 基线 diff ===');
const baselinePath = path.join(ROOT, 'engines', 'remotion', 'out', '_props_before.json');
if (fs.existsSync(baselinePath)) {
  const before = JSON.parse(read(baselinePath));
  ok(before.scenes.length === props.scenes.length, '基线 scenes 数一致');
  let diffs = 0;
  for (let i = 0; i < before.scenes.length; i += 1) {
    const b = before.scenes[i];
    const cur = {...props.scenes[i]};
    delete cur.explainer;
    if (JSON.stringify(b) !== JSON.stringify(cur)) diffs += 1;
  }
  ok(diffs === 0, `去掉 explainer 后全部 163 句与基线一致（差异 ${diffs}）`);
  let topDiff = 0;
  for (const k of Object.keys(before)) {
    if (k === 'scenes') continue;
    if (JSON.stringify(before[k]) !== JSON.stringify(props[k])) topDiff += 1;
  }
  ok(topDiff === 0, `顶层字段（captions/audio/duration…）未变（差异 ${topDiff}）`);
} else {
  ok(false, '缺少基线 out/_props_before.json');
}

console.log('=== 3. 源码纪律 ===');
const files = walk(EXPL).filter((p) => /\.(ts|tsx)$/.test(p));
ok(files.length >= 12, `explainer 库源文件数 ${files.length}`);
const forbidden =
  /@keyframes|Math\.random|Date\.now|new Date|setTimeout|setInterval|requestAnimationFrame|repeat\s*:\s*-1|useCurrentFrame|useVideoConfig|staticFile|<Img|<img|fetch\(/;
// photoCard 版式契约（docs/口播稿素材获取-方案定稿.md §4.4）允许经 staticFile(spec.src) 用 <Img> 展示台账授权照片，
// 但仍禁外网/data URL/fetch/useCurrentFrame，且必须 contain 原图、不加 scale、不设 overflow:hidden。
const forbiddenNoImg = /@keyframes|Math\.random|Date\.now|new Date|setTimeout|setInterval|requestAnimationFrame|repeat\s*:\s*-1|useCurrentFrame|useVideoConfig|fetch\(|https?:\/\/|data:image/;
for (const f of files) {
  const code = strip(read(f));
  const rel = path.relative(SRC, f);
  const isPhotoCard = f.endsWith(path.join('explainer', 'layouts', 'PhotoCardLayout.tsx'));
  const hit = code.match(isPhotoCard ? forbiddenNoImg : forbidden);
  ok(!hit, `${rel} 无禁项/外部素材/useCurrentFrame（命中 ${hit?.[0] ?? '-'}）`);
  if (isPhotoCard) {
    ok(/objectFit\s*:\s*['"]contain['"]/.test(code), 'photoCard 照片用 contain 原图内嵌');
    ok(!/\bscale\s*\(/.test(code), 'photoCard 照片不加 scale');
    ok(!/overflow\s*:\s*['"]hidden['"]/.test(code), 'photoCard 不设 overflow:hidden 展示区');
  }
  const hex = code.match(/#[0-9a-fA-F]{3,8}\b/g);
  ok(!hex, `${rel} 无 hex 字面量（命中 ${hex?.join(',') ?? '-'}）`);
  const rgs = [...code.matchAll(/rgba\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/g)];
  const badRgba = rgs.filter((m) => !(m[1] === m[2] && m[2] === m[3]));
  ok(badRgba.length === 0, `${rel} rgba 仅中性灰（非中性 ${badRgba.length}）`);
  if (!f.endsWith(path.join('explainer', 'box.ts'))) {
    const hard = code.match(/\b(1080|1920|870|1120|1680)\b/);
    ok(!hard, `${rel} 无画布/安全框硬编码（命中 ${hard?.[0] ?? '-'}）`);
  }
  const litFont = code.match(/fontFamily\s*:\s*['"`]/);
  ok(!litFont, `${rel} fontFamily 不写字面量`);
}
const reg = strip(read(path.join(EXPL, 'registry.tsx')));
for (const k of EXPLAINER_KINDS) {
  ok(new RegExp(`\\b${k}\\s*:`).test(reg), `registry 含 ${k}`);
}
ok(
  (reg.match(/satisfies\s*\{\[K in ExplainerKind\]/g) ?? []).length === 1,
  'registry 使用 satisfies 全覆盖',
);

console.log('=== 4. MapTemplate 接线 / 模板回归 ===');
const mt = strip(read(path.join(SRC, 'templates', 'map', 'MapTemplate.tsx')));
ok(/from '\.\.\/\.\.\/explainer'/.test(mt), 'MapTemplate 从共享 explainer 接入');
ok(/<ExplainerStage/.test(mt) && /spec=\{explainer\}/.test(mt), 'MapTemplate 使用 ExplainerStage');
ok(!/PaperExplainerStage|paperExplainerTypes/.test(mt), 'MapTemplate 不再引用旧 Paper 实现');
ok(/isExplainerSpec\(explainer\)/.test(mt), 'MapTemplate 用 isExplainerSpec 门控（非法回退）');
ok(
  /stage=\{\{width: CANVAS\.w, height: CANVAS\.h, safe: SAFE, framing: MAP_FRAMING\}\}/.test(mt),
  'MapTemplate 传 stage（画布/SAFE/framing）',
);
ok(
  (mt.match(/<PaperSeal/g) ?? []).length === 1 && (mt.match(/<CaptionTrack/g) ?? []).length === 1,
  '装帧仍由 MapTemplate 顶层一次性渲染',
);
ok(/叙事示意，非统计口径/.test(mt), '全局示意声明仍在');
ok(
  mt.includes('active && explainer && isExplainerSpec(explainer)') &&
    mt.indexOf('active && explainer') < mt.indexOf('active && visual'),
  'explainer 分支优先于 emphasis/lineart/整图',
);
ok(!fs.existsSync(path.join(SRC, 'templates', 'explainer', 'PaperExplainerStage.tsx')),
   '旧 PaperExplainerStage.tsx 已删除');

const root = read(path.join(SRC, 'Root.tsx'));
const ids = [...root.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
for (const id of [
  'FullFilm',
  'Episode',
  'RecapCover',
  'Opening',
  'CityMapIntro',
  'MotionSample',
  'ExplainerSample',
]) {
  ok(ids.includes(id), `Root 保留 composition ${id}`);
}
ok(ids.length >= 7, `Root composition 数量>=7（实际 ${ids.length}）`);

console.log(`qa_explainer_cards: PASS ${pass} / FAIL ${fail}`);
if (fail > 0) process.exit(1);
