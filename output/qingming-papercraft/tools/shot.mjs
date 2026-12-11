import { chromium } from 'playwright-core';
const [url, out, w, h] = [process.argv[2], process.argv[3], +(process.argv[4]||1600), +(process.argv[5]||900)];
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true,
  args: ['--use-gl=angle','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-unsafe-swiftshader'] });
const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
p.on('pageerror', e => console.log('[PAGEERROR]', e.message));
await p.goto(url, { waitUntil: 'load' });
await p.waitForFunction(() => window.__papercraft && window.__papercraft.time > 0, null, { timeout: 60000 }).catch(()=>{});
await p.waitForTimeout(3500);
const r = await p.evaluate(() => { const g = document.querySelector('canvas').getContext('webgl2') || document.querySelector('canvas').getContext('webgl'); const d = g.getExtension('WEBGL_debug_renderer_info'); return { cards: window.__papercraft.cards(), renderer: d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : '?' }; });
console.log('CARDS', r.cards, '|', r.renderer);
await p.screenshot({ path: out, type: 'png' });
await b.close();
