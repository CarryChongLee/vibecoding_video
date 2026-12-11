// probe4.mjs —— 验证「派发 wheel 事件推进镜头」是否可靠、线性、可逆
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'D:/今日头条/output/qingming-papercraft/清明上河图·纸艺.html';
const args = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--ignore-gpu-blocklist', '--force-device-scale-factor=1'];

const browser = await chromium.launch({ executablePath: EXE, args });
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
await page.goto(pathToFileURL(FILE).href + '?capture=1&u=0.05', { waitUntil: 'load', timeout: 180000 });
await page.waitForFunction(() => !!window.__papercraft, null, { timeout: 180000 });

// 用 target 的世界坐标反推 u 不现实；改为记录 target.x 的变化作为"镜头是否在走"的代理指标
const read = () => page.evaluate(() => {
  const t = window.__papercraft.target;
  const c = window.__papercraft.camera;
  return { tx: +t.x.toFixed(3), ty: +t.y.toFixed(3), tz: +t.z.toFixed(3),
           cx: +c.position.x.toFixed(2), cz: +c.position.z.toFixed(2), time: +window.__papercraft.time.toFixed(3) };
});

const SENS = 42e-5;
async function wheel(du) {
  await page.evaluate(({ du, SENS }) => {
    const cv = document.querySelector('canvas');
    cv.dispatchEvent(new WheelEvent('wheel', { deltaY: du / SENS, bubbles: true, cancelable: true }));
  }, { du, SENS });
}

async function settle(frames = 20) {
  for (let i = 0; i < frames; i++) await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
}

console.log('起点', JSON.stringify(await read()));
await settle(30);
console.log('收敛后', JSON.stringify(await read()));

// 分 30 小步推进 0.10
const before = await read();
for (let i = 0; i < 30; i++) { await wheel(0.10 / 30); await page.evaluate(f => window.__papercraft.step(1 / f, f), 30); }
const after = await read();
console.log('推进 0.10（分30步，每步1帧）', JSON.stringify(after));
console.log('  Δtarget:', { x: +(after.tx - before.tx).toFixed(3), z: +(after.tz - before.tz).toFixed(3) },
  ' Δcam:', { x: +(after.cx - before.cx).toFixed(2), z: +(after.cz - before.cz).toFixed(2) });

// 一次推 0.10（不拆步，看是否被缓动吃掉/跳变）
const b2 = await read();
await wheel(0.10);
await settle(30);
const a2 = await read();
console.log('一次推 0.10 + 收敛30帧', JSON.stringify(a2),
  ' Δz=', +(a2.tz - b2.tz).toFixed(3));

// 反向
const b3 = await read();
for (let i = 0; i < 30; i++) { await wheel(-0.10 / 30); await page.evaluate(f => window.__papercraft.step(1 / f, f), 30); }
const a3 = await read();
console.log('反向 0.10', 'Δz=', +(a3.tz - b3.tz).toFixed(3), '(应接近 0，回到起点附近)');

// 边界：超推 2.0 看是否夹紧
await wheel(2.0); await settle(40);
const a4 = await read();
console.log('超推 2.0 后夹紧到', JSON.stringify(a4));

// 确定性：重启后同样操作是否得到同样结果
await page.evaluate(() => window.__papercraft.restart());
await settle(5);
await page.evaluate(() => location.reload());
await page.waitForFunction(() => !!window.__papercraft, null, { timeout: 180000 });
await settle(30);
const d1 = await read();
for (let i = 0; i < 30; i++) { await wheel(0.10 / 30); await page.evaluate(f => window.__papercraft.step(1 / f, f), 30); }
const d2 = await read();
console.log('重启+同样操作 重复性 Δz=', +(d2.tz - d1.tz).toFixed(3), ' 终点=', JSON.stringify(d2));

await browser.close();
