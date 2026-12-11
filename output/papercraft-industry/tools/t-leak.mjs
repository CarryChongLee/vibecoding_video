// 反复换格，看 hinges / scene.children / walk.solids 会不会越积越多
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu', '--js-flags=--expose-gc'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push('ERR ' + e.message));
await page.goto('file:///' + f + '?id=nonglin&debug', { waitUntil: 'load' });
await page.waitForTimeout(2400);
const rows = [];
for (let round = 0; round < 2; round++) {
  for (let k = 0; k < 31; k++) {
    await page.evaluate((i) => document.querySelectorAll('.si')[i].click(), k);
    await page.waitForTimeout(90);
    if (k % 10 === 0 || k === 30) {
      const d = await page.evaluate(() => Object.assign(window.__dbg(), { heap: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1 }));
      rows.push({ round, k, ...d });
    }
  }
}
for (const r of rows) console.log(`r${r.round} k${String(r.k).padStart(2)} ${r.id.padEnd(10)} hinges=${String(r.hinges).padStart(3)} mesh=${String(r.mesh).padStart(4)} solids=${String(r.solids).padStart(3)} tex=${r.textures} geo=${r.geometries} heap=${r.heap}MB`);
const heap = await page.evaluate(() => (performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1));
console.log('heap MB', heap);
console.log(errs.length ? errs.slice(0, 5).join('\n') : 'no page errors');
await browser.close();
