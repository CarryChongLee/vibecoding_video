// fordfilm / tools/render-s01.mjs —— 第一镜逐帧渲染（确定性时钟）
//   node tools/render-s01.mjs <秒数> [fps]
// 这一镜和 1896 不同：没有"长出来"的开场（场景一开场就是成品），所以不 restart、不排立起。
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const SEC = +(process.argv[2] || 6);
const FPS = +(process.argv[3] || 30);
const PAGE = process.env.PAGE || 's01.html';
const OUT = process.env.OUT || 'frames/s01';
const LAYOUT = 390;
const W = 1080;
const dpr = +(W / LAYOUT).toFixed(3);
const lh = Math.round(1920 / dpr);
const ss = +(W / (LAYOUT * 2)).toFixed(3);
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

function clearDir(d) {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d)) {
    const p = `${d}/${f}`;
    try { if (fs.statSync(p).isDirectory()) clearDir(p); else fs.unlinkSync(p); } catch { /* 已清 */ }
  }
}
clearDir(OUT);
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push('E ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('C ' + m.text().slice(0, 160)); });

await page.goto(`file:///D:/今日头条/output/fordfilm/${PAGE}?capture&ss=${ss}`, { waitUntil: 'load' });
await page.waitForTimeout(3000);
await page.evaluate(() => { window.__papercraft.step(0.0005, 1); });

const N = Math.round(SEC * FPS);
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  // 运镜已经写在 scene.json 的 camera 段里，这里只推时钟、截图
  await page.evaluate((dt) => { window.__papercraft.step(dt, 1); }, 1 / FPS);
  await page.screenshot({ path: `${OUT}/${String(i + 1).padStart(5, '0')}.png` });
  if (i % 60 === 0) process.stdout.write(`\r${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
console.log(`\n${N} 帧，${((Date.now() - t0) / 1000).toFixed(1)}s`, errs.length ? errs.slice(0, 3) : 'no errors');
await browser.close();
