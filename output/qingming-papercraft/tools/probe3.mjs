// probe3.mjs —— 1080x1920 竖屏实测：耗时、构图、卡帧检测
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'D:/今日头条/output/qingming-papercraft/清明上河图·纸艺.html';
const OUT = 'D:/今日头条/output/qingming-papercraft/frames/vprobe';
const W = 1080, H = 1920;

const args = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];

const browser = await chromium.launch({ executablePath: EXE, args });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });

const t0 = Date.now();
await page.goto(pathToFileURL(FILE).href + '?capture=1&u=0.05', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__papercraft, null, { timeout: 180000 });
console.log('就绪:', ((Date.now() - t0) / 1000).toFixed(1) + 's');

await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);

const ts = Date.now();
for (let i = 0; i < 6; i++) await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
console.log('step:', ((Date.now() - ts) / 6).toFixed(0) + 'ms');

const cdp = await page.context().newCDPSession(page);
const tb = Date.now();
const frames = [];
for (let i = 0; i < 20; i++) {
  await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
  const r = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, fromSurface: true });
  const buf = Buffer.from(r.data, 'base64');
  frames.push({ i, md5: createHash('md5').update(buf).digest('hex').slice(0, 10), size: buf.length });
  if (i === 0) writeFileSync(OUT + '-f0.jpg', buf);
}
console.log('CDP 20帧平均:', ((Date.now() - tb) / 20).toFixed(0) + 'ms/帧');
const uniq = new Set(frames.map(f => f.md5));
console.log('唯一帧数:', uniq.size, '/ 20  (卡帧=', 20 - uniq.size, ')');
console.log('前5帧:', frames.slice(0, 5).map(f => f.md5).join(' '));

// 三个进度点的构图
const shots = [];
for (const u of [0.05, 0.30, 0.60]) {
  const p2 = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  await p2.goto(pathToFileURL(FILE).href + `?capture=1&u=${u}`, { waitUntil: 'load', timeout: 180000 });
  await p2.waitForFunction(() => !!window.__papercraft, null, { timeout: 180000 });
  await p2.evaluate(f => window.__papercraft.step(1 / f, f), 30);
  await p2.waitForTimeout(200);
  await p2.screenshot({ path: `${OUT}-u${u}.png` });
  shots.push(u);
  await p2.close();
}
console.log('构图截图:', shots.join(', '));
await browser.close();
