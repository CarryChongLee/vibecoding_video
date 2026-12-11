// tools/render28.mjs —— 按固定时钟逐帧渲染 28 镜中的一镜（真实 papercraft 动画）
//   node tools/render28.mjs <01..28> <秒数> <fps> <输出目录>
// 输出 1080x1920 PNG 序列；画面来自 master28.html?scene=NN，运动由 harness 的固定时钟驱动。
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const [sid, secArg, fpsArg, outDir] = process.argv.slice(2);
if (!sid || !secArg || !outDir) throw new Error('用法: node tools/render28.mjs <01..28> <秒数> [fps] <输出目录>');
const SEC = +secArg;
const FPS = +(fpsArg || 24);
const LAYOUT = 390;
const W = 1080;
const dpr = +(W / LAYOUT).toFixed(3);      // 2.769
const lh = Math.round(1920 / dpr);         // 693
const ss = +(W / (LAYOUT * 2)).toFixed(3); // 1.385
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push('E ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('C ' + m.text().slice(0, 160)); });

await page.goto(`file:///D:/今日头条/output/fordfilm/master28.html?capture&ss=${ss}&scene=${sid}`, { waitUntil: 'load' });
await page.waitForFunction(() => window.__papercraft && window.__papercraft.ready, null, { timeout: 90000 });

await page.evaluate(() => {
  const pc = window.__papercraft;
  pc.restart();
  for (const h of window.__H.hinges) h.reset(1);
  window.__base = {
    dist: pc.view.dist,
    pitch: pc.view.pitch,
    target: [pc.view.target[0], pc.view.target[1], pc.view.target[2]],
  };
});

const N = Math.round(SEC * FPS);
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  await page.evaluate(([t, dt, dur]) => {
    const H = window.__H;
    const u = Math.min(1, t / dur);
    const e = u * u * (3 - 2 * u);
    H.view.dist = window.__base.dist * (1 - 0.065 * e);
    H.view.pitch = window.__base.pitch + 1.4 * e;
    H.view.target[0] = window.__base.target[0] + 0.16 * Math.sin(t * 0.55);
    H.view.target[1] = window.__base.target[1] + 0.07 * Math.sin(t * 0.83);
    window.__papercraft.step(dt, 1);
  }, [t, 1 / FPS, SEC]);
  await page.screenshot({ path: `${outDir}/${String(i + 1).padStart(5, '0')}.png` });
  if (i % 24 === 0) process.stdout.write(`\r${sid} ${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
console.log(`\n${sid} ${N} 帧 ${((Date.now() - t0) / 1000).toFixed(1)}s`, errs.length ? errs.slice(0, 3) : 'no errors');
await browser.close();
