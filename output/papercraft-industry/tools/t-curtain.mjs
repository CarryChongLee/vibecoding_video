import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 } });
const page = await ctx.newPage();
// 用 init 脚本在文档最早时机记录 #load 是否曾经存在
await page.addInitScript(() => {
  window.__curtainSeen = false;
  const t = setInterval(() => {
    if (document.getElementById('load')) { window.__curtainSeen = true; clearInterval(t); }
    if (document.readyState === 'complete') clearInterval(t);
  }, 1);
});
for (const pass of [1, 2, 3]) {
  await page.goto('file:///' + f + '?id=' + ['nonglin','huagong','gangtie'][pass-1], { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const seen = await page.evaluate(() => window.__curtainSeen);
  console.log('第 ' + pass + ' 次进入  幕布出现过:', seen);
}
await browser.close();
