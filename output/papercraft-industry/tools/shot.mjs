// papercraft-industry / tools/shot.mjs —— file:// 实拍，验证真 GPU 渲染
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';

const ids = process.argv.slice(2);
const file = path.resolve('index.html').replace(/\\/g, '/');
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1 });
const errs = [];
page.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text()); });
page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + '\n' + String(e.stack || '').split('\n').slice(0, 5).join('\n')));

for (const id of ids) {
  await page.goto('file:///' + file + '?id=' + id + '&capture', { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    return { canvas: !!c, w: c ? c.width : 0, ttl: (document.querySelector('#ttl') || {}).textContent };
  });
  const clip = process.env.CLIP ? { x: 380, y: 100, width: 620, height: 380 } : null;
  await page.screenshot(Object.assign({ path: 'frames/' + id + (clip ? '-clip' : '') + '.png' }, clip ? { clip } : {}));
  console.log(id, JSON.stringify(info));
}
if (errs.length) console.log('ERRORS:\n' + errs.slice(0, 4).join('\n---\n'));
await browser.close();
