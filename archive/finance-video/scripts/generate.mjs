import {execSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {buildProps} from './build-props.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const themeIndex = args.indexOf('--theme');
const themeName = themeIndex >= 0 ? (args[themeIndex + 1] ?? 'default') : 'default';
const mock = args.includes('--mock');

const props = await buildProps({themeName, mock});
const propsPath = path.join(ROOT, 'out', 'props.json');
const onDisk = JSON.parse(fs.readFileSync(propsPath, 'utf8'));
const totalMs = onDisk.scenes.reduce((sum, scene) => sum + scene.durationMs, 0);

console.log(
  `props.json: scenes=${onDisk.scenes.length}, theme=${themeName}${mock ? ', mock' : ''}`,
);

execSync('npx remotion render src/index.ts DailyFinance out/episode.mp4 --props=out/props.json', {
  cwd: ROOT,
  stdio: 'inherit',
});

const compositions = execSync('npx remotion compositions src/index.ts --props=out/props.json', {
  cwd: ROOT,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
}).replace(/\u001b\[[0-9;]*m/g, '');
const match = compositions.match(/DailyFinance\s+\d+\s+\S+\s+(\d+)\s+\(([\d.]+)\s*sec\)/);

console.log(`props.json 总时长: ${totalMs} ms = ${(totalMs / 1000).toFixed(2)} s`);
console.log(`calculateMetadata 帧数: ${match ? match[1] : '未解析到帧数'}`);
