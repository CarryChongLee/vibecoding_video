// 【tools/frame.mjs】按时刻取帧 —— 精确到 t，不靠 waitForTimeout 猜。
//
// shot.mjs 用 WAIT 等待，但页面加载有几百毫秒的漂移，t 根本不稳（WAIT 2600 实际拿到 3.43s）。
// 验"车走到最近时散热器还在不在"这种事，差半秒就是另一台车在最近位，必须钉死时间点。
//
//   PAGE=a01.html T=2.0 W=1080 H=1920 node tools/frame.mjs
//
// 做法：等场景建完 → restart() 归零 → step(T) 推到目标时刻 → 截图。
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';

const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const W = +(process.env.W || 1080), Hh = +(process.env.H || 1920);
const PAGE = process.env.PAGE || 'a01.html';
const T = +(process.env.T ?? 2.0);
const NAME = process.env.NAME || `t${T.toFixed(2)}`;
const QUERY = process.env.QUERY || '';

const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } });
p.on('pageerror', (e) => console.log('ERR>>', e.message));
await p.goto('file:///D:/今日头条/output/fordfilm/' + PAGE + '?capture' + (QUERY ? '&' + QUERY : ''), { waitUntil: 'load' });
await p.waitForFunction(() => window.__papercraft && window.__papercraft.restart, null, { timeout: 90000 });

const real = await p.evaluate((t) => {
  const pc = window.__papercraft;
  pc.restart();
  // restart() 把每张卡折回平面（那是"从无到有"的开场）。这一镜是开场即成品，
  // 必须先把合页推到立起位，否则截到的是满屏平铺的纸。
  for (const h of window.__H.hinges) h.reset(1);
  return pc.step(t, 60);
}, T);

await p.waitForTimeout(120);
await p.screenshot({ path: `frames/${NAME}.png` });
console.log(`✓ frames/${NAME}.png  t=${real.toFixed(2)}`);
await b.close();
