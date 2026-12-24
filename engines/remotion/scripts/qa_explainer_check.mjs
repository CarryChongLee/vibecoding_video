#!/usr/bin/env node
/**
 * QA · 12 秒信息图解说样片 ExplainerSample 验收断言（轻量，零新增依赖）。
 * 用法：node engines/remotion/scripts/qa_explainer_check.mjs
 *
 * 覆盖：
 *  1. sceneData 三窗口 [0,120)/[120,240)/[240,360) 无缝无重叠、总 360 帧、30fps
 *  2. 作业口径：版式顺序 / 主题 / 示意脚注 / 关键出场帧（chip 40·54、刻度 26·34·46、高亮 20·50 等）
 *  3. 禁项静态扫描：新增/改动文件零 CSS transition/animation/@keyframes、Math.random、
 *     Date.now、setTimeout/setInterval、repeat:-1
 *  4. 令牌纪律：explainer 目录无写死 hex 色值、无外部图片/字体/URL、无 staticFile/Img
 *  5. Root.tsx 既有 composition 仍注册、ExplainerSample 已注册
 *  6. 成片 ffprobe 元数据（1920×1080 / 30fps / 360 帧 / 12s）+ 全量解码无错
 *  7. 抽帧像素断言：内容帧非空、场景首帧非空（空帧回归）、三场景底色调性
 */
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.normalize(path.join(__dirname, '..', '..', '..'));
const SRC = path.join(ROOT, 'engines', 'remotion', 'src');
const EXPLAINER = path.join(SRC, 'templates', 'explainer');
const OUT = path.join(ROOT, 'engines', 'remotion', 'out');
const MP4 = path.join(OUT, 'explainer_12s.mp4');

const TOOLS = 'D:/hyperframes/tools/bin';
const pickBin = (name) => {
  const local = path.join(TOOLS, name);
  return fs.existsSync(local) ? local : name;
};
const FFMPEG = pickBin('ffmpeg.exe');
const FFPROBE = pickBin('ffprobe.exe');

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
const read = (p) => fs.readFileSync(p, 'utf8');
const stripComments = (src) => src
  .split('\n')
  .filter((l) => !l.trimStart().startsWith('//') && !l.trimStart().startsWith('*')
    && !l.trimStart().startsWith('/*') && !l.trimStart().startsWith('{/*'))
  .join('\n');

const SCENE_FILES = [
  'motion.ts', 'sceneData.ts', 'primitives.tsx',
  'BigNumberCompare.tsx', 'TimelinePhotoCard.tsx', 'DocHighlight.tsx', 'ExplainerSample.tsx',
];
const sceneSrc = read(path.join(EXPLAINER, 'sceneData.ts'));
/** 只看 SCENES 数据块（类型声明里也有 'bigNumberCompare' 等字面量，不能全文件匹配）。 */
const SCENES_BLOCK = sceneSrc.slice(sceneSrc.indexOf('export const SCENES'));

// ── 1. 窗口与时长口径 ──────────────────────────────────────────────────────
section('1. sceneData 窗口与时长');
const FPS = Number(sceneSrc.match(/EXPLAINER_FPS\s*=\s*(\d+)/)[1]);
const FRAMES = Number(sceneSrc.match(/EXPLAINER_FRAMES\s*=\s*(\d+)/)[1]);
ok(FPS === 30, 'EXPLAINER_FPS = 30', String(FPS));
ok(FRAMES === 360, 'EXPLAINER_FRAMES = 360（12s @30fps）', String(FRAMES));
ok(Math.abs(FRAMES / FPS - 12) < 0.001, '360 / 30 = 12.0s', String(FRAMES / FPS));

const blocks = [...sceneSrc.matchAll(/fromFrame:\s*(\d+),\s*\n?\s*toFrame:\s*(\d+)/g)]
  .map((m) => ({from: Number(m[1]), to: Number(m[2])}));
ok(blocks.length === 3, '恰好 3 个场景窗口', `实际 ${blocks.length}`);
ok(blocks.every((b) => b.to > b.from), '每个窗口左闭右开非空');
if (blocks.length === 3) {
  ok(blocks[0].from === 0, '首窗从 0 开始', String(blocks[0].from));
  ok(blocks[2].to === FRAMES, '末窗止于 360', String(blocks[2].to));
  ok(blocks[1].from === blocks[0].to, 'A→B 切点无缝（120）', `${blocks[1].from} vs ${blocks[0].to}`);
  ok(blocks[2].from === blocks[1].to, 'B→C 切点无缝（240）', `${blocks[2].from} vs ${blocks[1].to}`);
  ok(blocks.every((b) => b.to - b.from === 120), '每窗 120 帧（4s）', blocks.map((b) => b.to - b.from).join('/'));
}

// ── 2. 口径：版式 / 主题 / 脚注 / 出场帧 ────────────────────────────────────
section('2. 版式·主题·脚注·出场帧');
const layouts = [...SCENES_BLOCK.matchAll(/layout:\s*'([^']+)'/g)].map((m) => m[1]);
ok(JSON.stringify(layouts) === JSON.stringify(['bigNumberCompare', 'timelinePhotoCard', 'docHighlight']),
  '三版式顺序 = 大数字 / 时间轴照片卡 / 文档高亮', layouts.join(','));
const themes = [...sceneSrc.matchAll(/theme:\s*'([^']+)'/g)].map((m) => m[1]);
ok(JSON.stringify(themes) === JSON.stringify(['terminal', 'minimal', 'terminal']),
  '主题顺序 = terminal / minimal / terminal', themes.join(','));
const footnotes = [...sceneSrc.matchAll(/footnote:\s*'([^']+)'/g)].map((m) => m[1]);
ok(footnotes.length === 3 && footnotes.every((s) => /示意/.test(s) && /非真实|示意/.test(s)),
  '三场景均有「示意内容/非真实」脚注', footnotes.join(' | '));
ok(footnotes[0].includes('非真实数据') && footnotes[2].includes('非真实引文'),
  'A 注「非真实数据」/ C 注「非真实引文」');

const chipAts = [...sceneSrc.matchAll(/chips:\s*\[([\s\S]*?)\]/g)]
  .map((m) => [...m[1].matchAll(/at:\s*(\d+)/g)].map((x) => Number(x[1])));
ok(chipAts.length === 2, '两条 chips 分组（A / C）', `实际 ${chipAts.length}`);
if (chipAts.length === 2) {
  ok(JSON.stringify(chipAts[0]) === JSON.stringify([40, 54]), 'A 版 chip 出场帧 = 40 / 54', JSON.stringify(chipAts[0]));
  ok(JSON.stringify(chipAts[1]) === JSON.stringify([68, 84]), 'C 版 chip 出场帧 = 68 / 84', JSON.stringify(chipAts[1]));
}
const tickAts = [...sceneSrc.matchAll(/label:\s*'(19|20)\d\d',\s*pos:[\s\S]*?at:\s*(\d+)/g)]
  .map((m) => Number(m[2]));
ok(JSON.stringify(tickAts) === JSON.stringify([26, 34, 46]), '时间轴刻度出场帧 = 26 / 34 / 46', JSON.stringify(tickAts));
const markAts = [...sceneSrc.matchAll(/mark:\s*\{at:\s*(\d+)\}/g)].map((m) => Number(m[1]));
ok(JSON.stringify(markAts) === JSON.stringify([20, 50]), '两处荧光高亮出场帧 = 20 / 50', JSON.stringify(markAts));
ok(/id:\s*'split-big-number'/.test(sceneSrc) && /id:\s*'timeline-photo-card'/.test(sceneSrc)
  && /id:\s*'doc-highlight'/.test(sceneSrc), '场景 id 齐备');
// findExplainerScene 兜底不得返回 undefined（越界钳到末场景）
const finderSrc = stripComments(sceneSrc);
ok(/findExplainerScene/.test(finderSrc) && /SCENES\[SCENES\.length - 1\]/.test(finderSrc.slice(finderSrc.indexOf('findExplainerScene'))),
  'findExplainerScene 越界钳到末场景（无 undefined）');

// ── 3. 禁项静态扫描 ────────────────────────────────────────────────────────
section('3. 禁项静态扫描（explainer 7 文件 + Root.tsx）');
const BAN = [
  [/(?:^|[\s,{])transition\s*:/im, 'CSS transition'],
  [/@keyframes/i, '@keyframes'],
  [/animation\s*:/i, 'CSS animation'],
  [/Math\.random/, 'Math.random'],
  [/Date\.now/, 'Date.now'],
  [/new Date\b/, 'new Date'],
  [/setTimeout/, 'setTimeout'],
  [/setInterval/, 'setInterval'],
  [/repeat\s*:\s*-1/, 'repeat:-1'],
  [/requestAnimationFrame/, 'requestAnimationFrame'],
];
const scanTargets = [
  ...SCENE_FILES.map((f) => ({label: `explainer/${f}`, file: path.join(EXPLAINER, f)})),
  {label: 'src/Root.tsx', file: path.join(SRC, 'Root.tsx')},
];
for (const t of scanTargets) {
  const code = stripComments(read(t.file));
  for (const [re, label] of BAN) {
    ok(!re.test(code), `${t.label} 无 ${label}`);
  }
}
// 动效只由 useCurrentFrame 派生
const sampleSrc = stripComments(read(path.join(EXPLAINER, 'ExplainerSample.tsx')));
ok(/useCurrentFrame\(\)/.test(sampleSrc), 'ExplainerSample 用 useCurrentFrame() 驱动');
ok(/localFrame/.test(sampleSrc) && /frame\s*\*\|\|\s*0|frame\s*-\s*scene\.fromFrame|scene\.fromFrame/.test(sampleSrc),
  'localFrame = frame - scene.fromFrame（按场景内帧号驱动）');

// ── 4. 令牌纪律 ────────────────────────────────────────────────────────────
section('4. 令牌纪律（无写死主色/字体，无外部素材）');
let hexHits = 0;
const hexDetail = [];
let extHits = 0;
for (const f of SCENE_FILES) {
  const code = stripComments(read(path.join(EXPLAINER, f)));
  const hexes = [...code.matchAll(/#[0-9a-fA-F]{3,8}\b/g)].map((m) => m[0]);
  if (hexes.length) {
    hexHits += hexes.length;
    hexDetail.push(`${f}: ${hexes.join(',')}`);
  }
  if (/staticFile|<Img|https?:\/\/|\.(png|jpg|jpeg|webp|mp3|wav)['")]/i.test(code)) extHits++;
}
ok(hexHits === 0, 'explainer 代码内零 hex 色值字面量', hexDetail.join(' | '));
ok(extHits === 0, 'explainer 代码内无 staticFile/Img/外部 URL/素材文件引用');
const usesTheme = SCENE_FILES.filter((f) => f !== 'motion.ts' && f !== 'sceneData.ts')
  .every((f) => /getTheme\(/.test(read(path.join(EXPLAINER, f))));
ok(usesTheme, '静态层全部经 getTheme(theme) 取令牌');
const primSrc = read(path.join(EXPLAINER, 'primitives.tsx'));
ok(/FONT_STACKS/.test(primSrc) && /t\.fonts\./.test(primSrc), '字体取 FONT_STACKS / t.fonts，无裸字体名');
const rgbaHits = [];
for (const f of SCENE_FILES) {
  const code = stripComments(read(path.join(EXPLAINER, f)));
  for (const m of code.matchAll(/rgba?\(([^)]*)\)/g)) rgbaHits.push(m[0]);
}
const nonNeutral = rgbaHits.filter((s) => !/^rgba?\(\s*(0,\s*0,\s*0|255,\s*255,\s*255)\s*,/.test(s));
ok(nonNeutral.length === 0, 'rgba 仅中性黑/白（阴影与半透明底），无彩色写死', nonNeutral.join(' | '));
// 依赖未新增
const pkg = JSON.parse(read(path.join(ROOT, 'engines', 'remotion', 'package.json')));
const depNames = Object.keys({...pkg.dependencies, ...pkg.devDependencies}).sort();
ok(JSON.stringify(depNames) === JSON.stringify(['@remotion/cli', '@remotion/eslint-config-flat', '@remotion/paths',
  '@types/react', '@types/web', 'eslint', 'prettier', 'react', 'react-dom', 'remotion', 'typescript']),
  'package.json 依赖清单未变（无新增 npm 依赖）', depNames.join(','));

// ── 5. Root.tsx 既有 composition 未被破坏 ──────────────────────────────────
section('5. Root.tsx 注册表');
const rootSrc = read(path.join(SRC, 'Root.tsx'));
for (const id of ['FullFilm', 'Episode', 'RecapCover', 'Opening', 'CityMapIntro', 'MotionSample', 'ExplainerSample']) {
  ok(new RegExp(`id="${id}"`).test(rootSrc), `composition ${id} 仍注册`);
}
ok(/durationInFrames=\{EXPLAINER_FRAMES\}/.test(rootSrc) && /fps=\{EXPLAINER_FPS\}/.test(rootSrc)
  && /width=\{1920\}/.test(rootSrc) && /height=\{1080\}/.test(rootSrc),
  'ExplainerSample 以 1920×1080 / EXPLAINER_FPS / EXPLAINER_FRAMES 注册');
ok((rootSrc.match(/<Composition/g) ?? []).length === 7, 'Root 恰好 7 个 composition（6 既有 + 1 新增）',
  String((rootSrc.match(/<Composition/g) ?? []).length));

// ── 6. 成片 ffprobe 元数据 + 全量解码 ──────────────────────────────────────
section('6. 成片二进制校验（ffprobe / ffmpeg）');
ok(fs.existsSync(MP4), '成片 explainer_12s.mp4 存在', MP4);
let meta = null;
try {
  const raw = execFileSync(FFPROBE, ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=width,height,r_frame_rate,nb_read_frames,duration,codec_name,pix_fmt',
    '-show_entries', 'format=duration', '-of', 'json', MP4], {encoding: 'utf8'});
  const j = JSON.parse(raw);
  meta = {...j.streams[0], ...j.format};
} catch (e) {
  ok(false, 'ffprobe 可读取成片', String(e.message).slice(0, 120));
}
if (meta) {
  ok(meta.width === 1920 && meta.height === 1080, '画幅 1920×1080', `${meta.width}×${meta.height}`);
  ok(meta.r_frame_rate === '30/1', '帧率 30fps', meta.r_frame_rate);
  ok(Number(meta.nb_read_frames) === 360, '可读帧数 = 360', String(meta.nb_read_frames));
  ok(Math.abs(Number(meta.duration) - 12) < 0.05, '时长 ≈ 12.0s', String(meta.duration));
  ok(meta.codec_name === 'h264', '编码 h264', String(meta.codec_name));
  let decodeErr = '';
  try {
    decodeErr = execFileSync(FFMPEG, ['-v', 'error', '-i', MP4, '-f', 'null', '-'], {encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']});
  } catch (e) {
    decodeErr = `${e.message}${e.stderr ?? ''}`;
  }
  ok(decodeErr.trim() === '', '全量解码无错误输出（-v error 为空）', decodeErr.trim().slice(0, 200));
}

// ── 7. 抽帧像素断言 ────────────────────────────────────────────────────────
section('7. 抽帧像素断言（192×108 缩略统计）');
const W = 192;
const H = 108;
const SAMPLE_FRAMES = [0, 1, 18, 39, 70, 110, 119, 120, 121, 130, 150, 190, 235, 239, 240, 241, 270, 292, 310, 350, 359];
const stats = new Map();
if (fs.existsSync(MP4)) {
  const sel = SAMPLE_FRAMES.map((n) => `eq(n\\,${n})`).join('+');
  const buf = execFileSync(FFMPEG, ['-v', 'error', '-i', MP4, '-vf', `select='${sel}',scale=${W}:${H}`, '-fps_mode', 'passthrough',
    '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], {maxBuffer: 64 * 1024 * 1024});
  const frameBytes = W * H * 3;
  ok(buf.length === SAMPLE_FRAMES.length * frameBytes, '抽样帧字节数匹配（帧号精确对齐）',
    `${buf.length} vs ${SAMPLE_FRAMES.length * frameBytes}`);
  for (let i = 0; i < SAMPLE_FRAMES.length; i++) {
    const base = i * frameBytes;
    if (base + frameBytes > buf.length) break;
    const px = (x, y) => {
      const o = base + (y * W + x) * 3;
      return [buf[o], buf[o + 1], buf[o + 2]];
    };
    const med = (arr) => arr.slice().sort((a, b) => a - b)[Math.floor(arr.length / 2)];
    const corners = [px(1, 1), px(W - 2, 1), px(1, H - 2), px(W - 2, H - 2)];
    const bg = [0, 1, 2].map((c) => med(corners.map((p) => p[c])));
    let fg = 0;
    let lumSum = 0;
    for (let o = base; o < base + frameBytes; o += 3) {
      const dr = Math.abs(buf[o] - bg[0]);
      const dg = Math.abs(buf[o + 1] - bg[1]);
      const db = Math.abs(buf[o + 2] - bg[2]);
      if (Math.max(dr, dg, db) > 24) fg++;
      lumSum += 0.2126 * buf[o] + 0.7152 * buf[o + 1] + 0.0722 * buf[o + 2];
    }
    stats.set(SAMPLE_FRAMES[i], {
      fgPct: (fg / (W * H)) * 100,
      lum: lumSum / (W * H),
      bg,
    });
  }
}
const fgPct = (n) => (stats.get(n) ? stats.get(n).fgPct : NaN);
console.log('  帧号 → 非底像素占比 / 平均亮度 / 底色');
for (const n of SAMPLE_FRAMES) {
  const s = stats.get(n);
  if (s) console.log(`  ${String(n).padStart(4)} → ${s.fgPct.toFixed(2).padStart(6)}%  lum=${s.lum.toFixed(1).padStart(6)}  bg=[${s.bg.join(',')}]`);
}
ok(stats.size === SAMPLE_FRAMES.length, '全部抽样帧已统计', `${stats.size}/${SAMPLE_FRAMES.length}`);

// 7a. 内容帧必须有实质画面
for (const n of [18, 70, 110, 150, 190, 270, 292, 310, 350]) {
  ok(fgPct(n) >= 3, `帧 ${n} 内容占比 ≥3%（非空画面）`, `${fgPct(n).toFixed(2)}%`);
}
// 7b. 场景首帧不得是空帧（死帧回归）—— 硬判据：≥1% 非底像素
for (const [n, name] of [[0, 'A 首帧'], [120, 'B 首帧'], [240, 'C 首帧']]) {
  ok(fgPct(n) >= 1, `帧 ${n}（${name}）非空帧 ≥1%`, `${fgPct(n).toFixed(2)}%`);
}
// 7c. 调性：terminal 深底 / minimal 白底
ok(stats.get(70).lum < 60, 'A 版（terminal）平均亮度 < 60（深底）', stats.get(70).lum.toFixed(1));
ok(stats.get(150).lum > 200, 'B 版（minimal）平均亮度 > 200（白底）', stats.get(150).lum.toFixed(1));
const cMeanBg = stats.get(310).bg.reduce((s, v) => s + v, 0) / 3;
ok(cMeanBg < 40, 'C 版（terminal）底色为夜黑（四角底色 < 40）', cMeanBg.toFixed(1));
ok(stats.get(310).lum > 90 && stats.get(310).lum < 150, 'C 版整帧均亮 90–150（夜黑底 + 居中白卡 46%）',
  stats.get(310).lum.toFixed(1));
ok(stats.get(310).fgPct > 35, 'C 版白卡占据 >35% 画面（居中大卡）', `${fgPct(310).toFixed(2)}%`);
// 7d. 动效是渐入而非瞬间全出
ok(fgPct(18) < fgPct(70), 'A 版 18 帧 < 70 帧（面板/chip 渐入而非一次性全出）',
  `${fgPct(18).toFixed(2)}% vs ${fgPct(70).toFixed(2)}%`);
ok(fgPct(130) < fgPct(190), 'B 版 130 帧 < 190 帧（描线/节点渐入）',
  `${fgPct(130).toFixed(2)}% vs ${fgPct(190).toFixed(2)}%`);
ok(fgPct(241) < fgPct(310), 'C 版 241 帧 < 310 帧（卡与高亮渐入）',
  `${fgPct(241).toFixed(2)}% vs ${fgPct(310).toFixed(2)}%`);

// ── 汇总 ───────────────────────────────────────────────────────────────────
console.log(`\n========================================`);
console.log(`总计 ${pass + fail} 项断言：PASS ${pass} / FAIL ${fail}`);
if (failures.length) {
  console.log('\n失败清单：');
  failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
}
console.log(`========================================`);
process.exit(fail === 0 ? 0 : 1);
