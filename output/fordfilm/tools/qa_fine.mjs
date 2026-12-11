// tools/qa_fine.mjs —— 逐镜截取稳定帧并记录页面错误
// 用法: node tools/qa_fine.mjs [01 02 ...]
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const W = 1080, H = 1920, LAYOUT = 390;
const dpr = +(W / LAYOUT).toFixed(3);
const lh = Math.round(H / dpr);
const ss = +(W / (LAYOUT * 2)).toFixed(3);
const TL = JSON.parse(fs.readFileSync('output/fordfilm/voice/sb/timeline.json', 'utf8'));
const ids = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(TL);
const OUT = 'frames/fine_qa';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });

for (const id of ids) {
  errs.length = 0;
  const entry = TL[id];
  const t = Math.min(4.2, Math.max(1.2, Number(entry.duration) * 0.8));
  await page.goto(`file:///D:/今日头条/output/fordfilm/sb${id}.html?capture&ss=${ss}`, { waitUntil: 'load' });
  try {
    await page.waitForFunction(() => window.__papercraft && window.__papercraft.ready, null, { timeout: 45000 });
  } catch {
    console.log(id, 'NOT READY', errs.slice(0, 3));
    continue;
  }
  await page.evaluate(([time]) => {
    const pc = window.__papercraft;
    pc.restart();
    if (window.__H && window.__H.hinges) {
      for (const h of window.__H.hinges) h.reset(1);
    }
    pc.step(time, 60);
  }, [t]);
  await page.screenshot({ path: `${OUT}/${id}.png` });
  console.log(id, `t=${t.toFixed(2)}`, errs.length ? errs.slice(0, 2) : 'ok');
}
await browser.close();
