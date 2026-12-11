// 一次加载，软切换扫完 31 格并逐格截图（验证 + 出总览）
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve('index.html').replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
const errs = [];
page.on('pageerror', (e) => errs.push('ERR ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('C ' + m.text()); });
await page.goto('file:///' + f + '?id=nonglin&debug', { waitUntil: 'load' });
await page.waitForTimeout(2600);
const ids = await page.evaluate(() => Array.from(document.querySelectorAll('.si')).map((b) => b.querySelector('span').textContent));
for (let i = 0; i < ids.length; i++) {
  await page.evaluate((k) => document.querySelectorAll('.si')[k].click(), i);
  await page.waitForTimeout(1500);
  const d = await page.evaluate(() => window.__dbg());
  await page.screenshot({ path: `frames/soft/${String(i).padStart(2, '0')}-${d.id}.png` });
  console.log(String(i + 1).padStart(2) + ' ' + ids[i].padEnd(6) + ' hinges=' + d.hinges + ' tex=' + d.textures + ' geo=' + d.geometries);
}
console.log(errs.length ? 'ERRORS:/n' + errs.slice(0, 6).join('\n') : 'no errors');
await browser.close();
