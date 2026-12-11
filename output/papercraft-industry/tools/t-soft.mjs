// 验证软切换：是否还重载、耗时、幽灵残留
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errs = [];
page.on('pageerror', (e) => errs.push('ERR ' + e.message));
await page.goto('file:///' + f + '?id=nonglin', { waitUntil: 'load' });
await page.waitForTimeout(2200);
await page.evaluate(() => { window.__alive = 'yes'; });

const snap = () => page.evaluate(() => {
  const c = document.querySelector('canvas');
  return { alive: window.__alive || 'RELOADED', ttl: document.querySelector('#ttl')?.textContent, url: location.search };
});

const order = [1, 2, 3, 0, 26, 4];
for (const k of order) {
  const t0 = Date.now();
  const name = await page.evaluate((i) => {
    const b = document.querySelectorAll('.si')[i];
    const n = b.querySelector('span').textContent;
    b.click(); return n;
  }, k);
  await page.waitForFunction((n) => document.querySelector('#ttl')?.textContent === n, name, { timeout: 15000 });
  const s = await snap();
  console.log('-> ' + name + '  ' + (Date.now() - t0) + 'ms  alive=' + s.alive + '  url=' + s.url);
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await browser.close();
