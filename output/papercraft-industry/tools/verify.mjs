import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errs = [];
page.on('pageerror', (e) => errs.push('ERR ' + e.message));
for (const id of ['nonglin', 'meitan', 'zonghe']) {
  await page.goto('file:///' + f + '?id=' + id + '&capture', { waitUntil: 'load' });
  await page.waitForTimeout(2200);
  const ok = await page.evaluate(() => { const c = document.querySelector('canvas'); return c ? c.width + 'x' + c.height : 'none'; });
  console.log(id, ok);
}
console.log(errs.length ? errs.join('\n') : 'no page errors');
await browser.close();
