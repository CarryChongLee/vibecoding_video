// probe2.mjs —— 判定是否可用真 GPU + 验证 rAF 内 canvas 直读是否拿到真实画面
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'D:/今日头条/output/qingming-papercraft/清明上河图·纸艺.html';

async function run(name, args, W, H) {
  const browser = await chromium.launch({ executablePath: EXE, args });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 120)));
  const t0 = Date.now();
  await page.goto(pathToFileURL(FILE).href + '?capture=1', { waitUntil: 'load', timeout: 120000 });
  await page.waitForFunction(() => !!window.__papercraft, null, { timeout: 120000 });
  const tReady = Date.now() - t0;

  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return { renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'n/a', canvas: [c.width, c.height] };
  });

  // step 耗时（含首帧预热）
  await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
  const ts = Date.now();
  for (let i = 0; i < 8; i++) await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
  const tStep = (Date.now() - ts) / 8;

  // rAF 内 step + toDataURL
  const tR0 = Date.now();
  const reads = [];
  for (let i = 0; i < 4; i++) {
    const r = await page.evaluate(() => new Promise(res => {
      requestAnimationFrame(() => {
        window.__papercraft.step(1 / 30, 30);
        const c = document.querySelector('canvas');
        const u = c.toDataURL('image/jpeg', 0.9);
        // 取中心点判断是否空白：解一张小图太贵，改用 readPixels 同步采样
        const gl = c.getContext('webgl2') || c.getContext('webgl');
        const px = new Uint8Array(4);
        gl.readPixels(c.width >> 1, c.height >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        res({ len: u.length, center: Array.from(px) });
      });
    }));
    reads.push(r);
  }
  const tR = (Date.now() - tR0) / 4;

  // CDP
  const cdp = await page.context().newCDPSession(page);
  const tB0 = Date.now();
  for (let i = 0; i < 4; i++) {
    await page.evaluate(f => window.__papercraft.step(1 / f, f), 30);
    await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, fromSurface: true });
  }
  const tB = (Date.now() - tB0) / 4;

  await browser.close();
  console.log(`\n### ${name}  ${W}x${H}`);
  console.log('renderer:', info.renderer, 'canvas:', info.canvas.join('x'));
  console.log('就绪:', (tReady / 1000).toFixed(1) + 's', '| step:', tStep.toFixed(0) + 'ms',
    '| rAF+toDataURL:', tR.toFixed(0) + 'ms', '| CDP:', tB.toFixed(0) + 'ms');
  console.log('rAF 读回:', JSON.stringify(reads));
  if (errs.length) console.log('err:', errs.slice(0, 2));
}

const gpuArgs = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];
const swArgs = [...gpuArgs, '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];

await run('默认/尝试 GPU', gpuArgs, 540, 960);
await run('SwiftShader', swArgs, 540, 960);
