// 测：切一格要多久（整页重载路径），以及幕布是否还在
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
await page.goto('file:///' + f + '?id=nonglin', { waitUntil: 'load' });
await page.waitForTimeout(2500);
const has1 = await page.evaluate(() => !!document.getElementById('load'));
console.log('首次  幕布在:', has1);
for (const id of ['huagong', 'gangtie', 'youse']) {
  const t0 = Date.now();
  await page.evaluate((i) => { location.search = '?id=' + i; }, id);
  await page.waitForFunction((i) => document.querySelector('#ttl')?.textContent && location.search.includes(i), id, { timeout: 20000 });
  await page.waitForTimeout(60);
  const has = await page.evaluate(() => !!document.getElementById('load'));
  console.log('切到 ' + id + '  耗时 ' + (Date.now() - t0) + 'ms  幕布在:', has);
}
await browser.close();
