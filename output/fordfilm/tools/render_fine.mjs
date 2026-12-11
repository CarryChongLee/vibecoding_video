// tools/render_fine.mjs —— 按时间线逐帧渲染一镜手写场景
// 用法: node tools/render_fine.mjs <01..28> <fps> <输出目录>
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const [sid, fpsArg = '24', outDir] = process.argv.slice(2);
if (!sid || !outDir) throw new Error('用法: node tools/render_fine.mjs <01..28> <fps> <输出目录>');
const FPS = +fpsArg;
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const W = 1080, H = 1920, LAYOUT = 390;
const dpr = +(W / LAYOUT).toFixed(3);
const lh = Math.round(H / dpr);
const ss = +(W / (LAYOUT * 2)).toFixed(3);
const TL = JSON.parse(fs.readFileSync('output/fordfilm/voice/sb/timeline.json', 'utf8'));
const duration = Number(TL[sid].duration);
const N = Math.ceil(duration * FPS);
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push('E ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('C ' + m.text().slice(0, 160)); });

await page.goto(`file:///D:/今日头条/output/fordfilm/sb${sid}.html?capture&ss=${ss}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__papercraft && window.__papercraft.ready, null, { timeout: 90000 });
await page.evaluate(() => { window.__papercraft.restart(); });

const t0 = Date.now();
for (let i = 0; i < N; i++) {
  await page.evaluate((dt) => { window.__papercraft.step(dt, 1); }, 1 / FPS);
  await page.screenshot({ path: `${outDir}/${String(i + 1).padStart(5, '0')}.png` });
  if (i % 24 === 0) process.stdout.write(`\r${sid} ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
console.log(`\n${sid} ${N} 帧 ${((Date.now() - t0) / 1000).toFixed(1)}s`, errs.length ? errs.slice(0, 3) : 'no errors');
await browser.close();
