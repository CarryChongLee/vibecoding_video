// 一次打包、批量渲染某期全部分镜的稳定态静帧（先看分镜再出整片）。
// 用法（cwd=engines/remotion）：
//   node scripts/render_storyboard.mjs --props <props.json> --out <frames_dir>
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {bundle} from '@remotion/bundler';
import {getCompositions, openBrowser, renderStill} from '@remotion/renderer';

const args = process.argv.slice(2);
const getArg = (name) => {
  const eq = args.find((a) => a.startsWith(`${name}=`));
  if (eq) return eq.slice(name.length + 1);
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : null;
};
const propsPath = path.resolve(getArg('--props') ?? '');
const outDir = path.resolve(getArg('--out') ?? '');
if (!propsPath || !outDir) {
  console.error('need --props <props.json> --out <dir>');
  process.exit(2);
}
const props = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
fs.mkdirSync(outDir, {recursive: true});

const pickFrame = (scene, captions) => {
  const from = scene.fromFrame ?? 0;
  const to = scene.toFrame ?? from + 1;
  const hold = Math.max(1, to - from);
  const safeFrom = from + Math.min(45, Math.floor(hold / 3));
  const safeTo = Math.max(safeFrom, to - 6);
  const inside = (captions ?? [])
    .filter((c) => c.fromFrame >= from && c.toFrame <= to && c.toFrame - c.fromFrame >= 20)
    .sort((a, b) => (b.toFrame - b.fromFrame) - (a.toFrame - a.fromFrame));
  for (const c of inside) {
    const mid = Math.round((c.fromFrame + c.toFrame) / 2);
    if (mid >= safeFrom && mid <= safeTo) return {frame: mid, caption: c.text};
  }
  return {frame: Math.min(safeTo, from + Math.min(60, Math.floor(hold * 0.6))), caption: null};
};

const t0 = Date.now();
const serveUrl = await bundle({entryPoint: path.resolve('src/index.ts'), logLevel: 'error'});
const comps = await getCompositions(serveUrl, {inputProps: props, logLevel: 'error'});
const composition = comps.find((c) => c.id === 'Episode');
if (!composition) {
  console.error('Episode composition not found');
  process.exit(1);
}
const browser = await openBrowser({logLevel: 'error'});
const results = [];
try {
  for (let i = 0; i < props.scenes.length; i++) {
    const scene = props.scenes[i];
    const kind = scene.explainer?.kind ?? 'visual';
    const {frame, caption} = pickFrame(scene, props.captions);
    const file = path.join(outDir, `${String(i + 1).padStart(2, '0')}_${scene.id}_${kind}_f${frame}.png`);
    await renderStill({
      composition,
      serveUrl,
      output: file,
      frame,
      inputProps: props,
      imageFormat: 'png',
      overwrite: true,
      puppeteerInstance: browser,
      logLevel: 'error',
    });
    results.push({index: i + 1, id: scene.id, kind, fromFrame: scene.fromFrame, toFrame: scene.toFrame, frame, caption, file});
    if ((i + 1) % 10 === 0 || i === props.scenes.length - 1) {
      console.log(`rendered ${i + 1}/${props.scenes.length} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    }
  }
} finally {
  await browser.close({silent: false});
}
fs.writeFileSync(path.join(outDir, 'storyboard_manifest.json'), JSON.stringify(results, null, 2), 'utf8');
console.log(`DONE ${results.length} storyboard stills in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
if (serveUrl.startsWith(os.tmpdir())) {
  fs.rmSync(serveUrl, {recursive: true, force: true});
}
