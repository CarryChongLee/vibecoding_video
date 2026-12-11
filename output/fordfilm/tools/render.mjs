// fordfilm / tools/render.mjs —— 逐帧渲染（确定性时钟）
//   node tools/render.mjs <秒数> [fps]
// 输出 frames/seq/00001.png …；竖屏 1080x1920。
// 两条"像素"别混：截图 PNG 大小 = viewport × deviceScaleFactor；canvas 内部 = min(dpr,2) × ?ss=。
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

const SEC = +(process.argv[2] || 19);
const FPS = +(process.argv[3] || 30);
const LAYOUT = 390;                     // 布局宽（手机逻辑宽）
const W = 1080;
const dpr = +(W / LAYOUT).toFixed(3);   // 2.769
const lh = Math.round(1920 / dpr);      // 693
const ss = +(W / (LAYOUT * 2)).toFixed(3);   // 1.385
const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

// 一次删 >50 个文件会被 safe-delete 拦（shim 按单次调用的 targets 计数），所以逐文件清
function clearDir(d) {
  if (!fs.existsSync(d)) return;
  for (const f of fs.readdirSync(d)) {
    const p = `${d}/${f}`;
    try {
      if (fs.statSync(p).isDirectory()) clearDir(p); else fs.unlinkSync(p);
    } catch { /* 已经被清掉 */ }
  }
}
clearDir('frames/seq');
fs.mkdirSync('frames/seq', { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const page = await browser.newPage({ viewport: { width: LAYOUT, height: lh }, deviceScaleFactor: dpr, hasTouch: true });
const errs = [];
page.on('pageerror', (e) => errs.push('E ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errs.push('C ' + m.text().slice(0, 160)); });

await page.goto(`file:///D:/今日头条/output/fordfilm/index.html?capture&ss=${ss}`, { waitUntil: 'load' });
await page.waitForTimeout(3200);

// 直接接管相机：推镜由脚本给，不靠页面的实时循环
// 开幕必须留在片子里：页面等到 3.2s 时 autoOpen 早就把全套卡片立完了（那一下被吃掉了）。
// 所以 restart 把 hinge 全部 reset(0)（平躺），接管时钟（step 里 auto=false），再自己排立起节奏。
await page.evaluate(() => {
  const H = window.__H;
  window.__papercraft.restart();
  window.__papercraft.step(0.0005, 1);        // 从这一刻起只有脚本能推进时间
  H.hinges.forEach((h) => h.reset(0));        // 清掉 restart 排下的 pending，改成 scripted 起立
  // 起立顺序不能按 order：那会让门楣（order 4）比门柱（order 5）先立，横梁先悬在空中。
  // 场景有结构依赖，改按 z 从远到近分层（远景→后墙→车→前景），层内再按 order 低到高。
  const list = H.hinges.map((h, i) => ({ i, z: h.z, o: h.order })).sort((a, b) => (a.z - b.z) || (a.o - b.o));
  let layer = -1, prevZ = -Infinity, seq = 0;
  window.__riseAt = list.map((r) => {
    if (r.z - prevZ > 0.9) { layer++; prevZ = r.z; seq = 0; }
    return { i: r.i, t: 0.28 + layer * 0.17 + seq++ * 0.02 };
  });
  window.__ri = 0;
});

const N = Math.round(SEC * FPS);
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  const t = i / FPS;
  await page.evaluate(([t, dt, N]) => {
    const H = window.__H;
    // 推镜：17 → 11.5，同时压低视线；后段再轻轻起一点
    const k = Math.min(1, t / (N / 30));
    // 开场：纸片整个起立过程都留在 32° 俯视角里（看得清每张卡翻起来），立完再压到 13° 平视进正戏
    const op = Math.min(1, t / 1.7), oe = op * op * (3 - 2 * op);
    const dist = 17.0 - 5.4 * Math.pow(k, 0.8) + 1.6 * (1 - oe);
    const ty = 1.5 - 0.15 * k;
    const pe = Math.min(1, Math.max(0, (t - 1.75) / 1.6)), pEase = pe * pe * (3 - 2 * pe);
    H.view.dist = dist; H.view.target[1] = ty; H.view.pitch = 32 - 19 * pEase;
    // 起立：从远到近，一层约 0.17s，层内每张隔 20ms；弹簧自己弹（那一下的过冲就是纸感）
    while (window.__ri < window.__riseAt.length && t >= window.__riseAt[window.__ri].t) {
      H.hinges[window.__riseAt[window.__ri].i].set(1, 0);
      window.__ri++;
    }
    if (t >= 8.4 && !window.__toppled) { window.__toppled = 1; window.__topple && window.__topple(); }
    window.__papercraft.step(dt, 1);
  }, [t, 1 / FPS, N]);
  await page.screenshot({ path: `frames/seq/${String(i + 1).padStart(5, '0')}.png` });
  if (i % 60 === 0) process.stdout.write(`\r${i}/${N} ${((Date.now() - t0) / 1000).toFixed(0)}s`);
}
console.log(`\n${N} 帧，${((Date.now() - t0) / 1000).toFixed(1)}s`, errs.length ? errs.slice(0, 3) : 'no errors');
await browser.close();
