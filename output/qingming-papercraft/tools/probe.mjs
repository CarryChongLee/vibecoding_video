// probe.mjs —— 性能与能力实测：加载 / step / 三种取帧方式耗时、WebGL 渲染器
// 用法: node tools/probe.mjs [W] [H]
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';

const W = +(process.argv[2] || 540);
const H = +(process.argv[3] || 960);
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FILE = 'D:/今日头条/output/qingming-papercraft/清明上河图·纸艺.html';
const URL_ = pathToFileURL(FILE).href + '?capture=1';

const baseArgs = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist', '--no-sandbox', '--disable-dev-shm-usage',
  '--hide-scrollbars', '--force-device-scale-factor=1'];

const t = (label, ms) => console.log(`${label}: ${(ms / 1000).toFixed(2)}s`);

async function bench(useGPU) {
  const args = useGPU ? baseArgs.filter(a => !a.includes('swiftshader')) : baseArgs;
  const browser = await chromium.launch({ executablePath: EXE, args });
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });

  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 160)); });

  const t0 = Date.now();
  await page.goto(URL_, { waitUntil: 'load', timeout: 120000 });
  const tLoad = Date.now() - t0;
  await page.waitForFunction(() => !!window.__papercraft, null, { timeout: 120000 });
  const tReady = Date.now() - t0;

  const info = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const gl = c && (c.getContext('webgl2') || c.getContext('webgl'));
    const dbg = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      canvas: c ? [c.width, c.height, c.clientWidth, c.clientHeight] : null,
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : (gl ? 'unknown' : 'no-gl'),
      hasPC: !!window.__papercraft,
      pcKeys: window.__papercraft ? Object.keys(window.__papercraft) : [],
      title: !!document.getElementById('title'),
      vignette: !!document.getElementById('vignette'),
      hud: !!document.getElementById('hud'),
    };
  });

  // step 耗时
  const tStep0 = Date.now();
  for (let i = 0; i < 10; i++) await page.evaluate((fps) => window.__papercraft.step(1 / fps, fps), 30);
  const tStep = (Date.now() - tStep0) / 10;

  // A. 整页截图 (jpg q90)
  const tA0 = Date.now();
  for (let i = 0; i < 3; i++) {
    await page.evaluate((fps) => window.__papercraft.step(1 / fps, fps), 30);
    await page.screenshot({ type: 'jpeg', quality: 90, animations: 'disabled' });
  }
  const tA = (Date.now() - tA0) / 3;

  // B. CDP Page.captureScreenshot
  const cdp = await page.context().newCDPSession(page);
  const tB0 = Date.now();
  for (let i = 0; i < 3; i++) {
    await page.evaluate((fps) => window.__papercraft.step(1 / fps, fps), 30);
    await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 90, fromSurface: true, captureBeyondViewport: false });
  }
  const tB = (Date.now() - tB0) / 3;

  // C. canvas 直接读回（需在同一帧内，否则可能空白）
  const tC0 = Date.now();
  const cInfo = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const out = { len: 0, blank: null, ms: 0 };
    const s = performance.now();
    const u = c.toDataURL('image/jpeg', 0.9);
    out.ms = performance.now() - s;
    out.len = u.length;
    out.head = u.slice(0, 40);
    return out;
  });
  const tC = Date.now() - tC0;

  // 读回像素是否为空白：统计若干点的颜色
  const pix = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return null;
    const w = 6, h = 6, px = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
    return Array.from(px.slice(0, 24));
  });

  await browser.close();
  return { tLoad, tReady, tStep, tA, tB, tC, cInfo, pix, info, errs };
}

const gpu = await bench(false);
console.log('--- 软件渲染 (swiftshader) ---');
console.log('viewport', `${W}x${H}`);
t('页面 load', gpu.tLoad); t('__papercraft 就绪', gpu.tReady);
console.log('canvas', gpu.info.canvas, 'renderer:', gpu.info.renderer);
console.log('pcKeys:', gpu.info.pcKeys.join(','));
console.log('存在: title=', gpu.info.title, 'vignette=', gpu.info.vignette, 'hud=', gpu.info.hud);
console.log('step(1/30):', gpu.tStep.toFixed(1), 'ms');
console.log('A 整页 screenshot:', gpu.tA.toFixed(0), 'ms/张');
console.log('B CDP captureScreenshot:', gpu.tB.toFixed(0), 'ms/张');
console.log('C canvas.toDataURL:', gpu.tC.toFixed(0), 'ms/张  len=', gpu.cInfo.len, ' 内部耗时=', gpu.cInfo.ms.toFixed(0));
console.log('readPixels 6x6 首像素:', gpu.pix && gpu.pix.join(','));
if (gpu.errs.length) console.log('错误:', gpu.errs.slice(0, 3));
