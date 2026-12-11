// 软切换到的格子 vs 直接打开同一格：画面是否一致 + 堆基线
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import path from 'node:path';
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const f = path.resolve(process.argv[2]).replace(/\\/g, '/');
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });

// A: 直接打开 meitan
const pA = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await pA.goto('file:///' + f + '?id=meitan&capture', { waitUntil: 'load' });
await pA.waitForTimeout(2400);
const heapA = await pA.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1);
await pA.screenshot({ path: 'frames/eq-direct.png' });

// B: 软切换到 meitan
const pB = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await pB.goto('file:///' + f + '?id=nonglin&capture', { waitUntil: 'load' });
await pB.waitForTimeout(2400);
await pB.evaluate(() => document.querySelectorAll('.si')[26].click());
await pB.waitForTimeout(2400);
const heapB1 = await pB.evaluate(() => performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : -1);
await pB.screenshot({ path: 'frames/eq-soft.png' });
console.log('heap 直接打开:', heapA, '| 软切 1 次:', heapB1);
await browser.close();
