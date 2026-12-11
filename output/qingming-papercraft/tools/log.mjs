import { chromium } from 'playwright-core';
const url = process.argv[2] || 'http://127.0.0.1:8897/index.html';
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-gl=angle','--use-angle=d3d11','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('console', m => console.log('[' + m.type() + ']', m.text()));
p.on('pageerror', e => console.log('[PAGEERROR]', e.message, '\n', (e.stack||'').split('\n').slice(0,4).join('\n')));
await p.goto(url, { waitUntil: 'load' });
await p.waitForTimeout(9000);
const info = await p.evaluate(() => ({ cards: window.__papercraft ? window.__papercraft.cards() : null, t: window.__papercraft ? window.__papercraft.time : null }));
console.log('INFO', JSON.stringify(info));
await b.close();
