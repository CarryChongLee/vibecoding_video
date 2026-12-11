// papercraft-industry / tools/shot-v.mjs —— 竖屏实拍（剪视频用）
// 用手机逻辑宽度渲染（布局走移动端规则），再靠 dpr 拉到交付分辨率。
//   node tools/shot-v.mjs nonglin gangtie ...    默认 1080x1920
//   W=1080 H=1920 node tools/shot-v.mjs ...
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';

const ids = process.argv.slice(2);
const W = +(process.env.W || 1080), H = +(process.env.H || 1920);
const LAYOUT = +(process.env.LAYOUT || 390);            // 布局宽度（CSS px）
// 两条不同的"像素"：截图 dpr 决定 PNG 多大；canvas 内部靠 ?ss= 超采样补齐。
// harness 里 pr = min(3, min(dpr,2) * ss)，dpr 被削到 2，所以 ss 要按 2 去补。
const dpr = +(process.env.DPR || (W / LAYOUT).toFixed(3));   // 截图 dpr（2.769 → 390*2.769 = 1080）
const lh = Math.round(H / dpr);                              // 逻辑高度 693
const ss = +(process.env.SS || (W / (LAYOUT * 2)).toFixed(3));
const file = path.resolve('index.html').replace(/\\/g, '/');
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));

for (const id of ids) {
  await page.goto('file:///' + file + '?id=' + id + '&capture&ss=' + ss, { waitUntil: 'load' });
  await page.waitForTimeout(2600);
  await page.screenshot({ path: 'frames/v/' + id + '.png' });
  const info = await page.evaluate(() => { const c = document.querySelector('canvas'); return { w: c.width, h: c.height, ttl: (document.querySelector('#ttl') || {}).textContent }; });
  console.log(id, JSON.stringify(info));
}
if (errs.length) console.log('ERRORS:/n' + errs.slice(0, 4).join('\n---\n'));
await browser.close();
