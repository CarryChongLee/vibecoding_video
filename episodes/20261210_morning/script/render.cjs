/**
 * 【render.cjs】单卡片 5 秒静音动画渲染器：Chrome 逐帧 seek GSAP 时间轴 → PNG → ffmpeg 无音轨 MP4。
 * 不使用技能的配音/字幕链路（本片无配音、无字幕、无场景切换），但复用同一套 Chrome + GSAP + ffmpeg 内核。
 */
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { spawnSync } = require('child_process');

const PROJ = 'D:/今日头条/morning_1210';
const SKILL = 'C:/Users/HUAWEI/.workbuddy/plugins/marketplaces/experts/plugins/html-explainer-director/skills/html-explainer';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = 'C:/Users/HUAWEI/.workbuddy/binaries/python/envs/default/Lib/site-packages/imageio_ffmpeg/binaries/ffmpeg-win-x86_64-v9.0.2.exe';
const FRAME_DIR = path.join(PROJ, 'render');
const OUT = path.join(PROJ, 'out', 'morning_1210.mp4');
const W = 1080, H = 1920, FPS = 30, SECONDS = 5, TOTAL = FPS * SECONDS;

function loadPlaywright() {
  const candidates = [
    'playwright-core',
    path.join(SKILL, 'node', 'node_modules', 'playwright-core'),
    path.join(SKILL, 'node_modules', 'playwright-core'),
  ];
  for (const c of candidates) {
    try { return require(c); } catch (e) { /* try next */ }
  }
  throw new Error('playwright-core 未找到，候选：' + candidates.join(' | '));
}

(async () => {
  if (!fs.existsSync(FFMPEG)) throw new Error('ffmpeg 缺失：' + FFMPEG);
  fs.mkdirSync(FRAME_DIR, { recursive: true });
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  const { chromium } = loadPlaywright();
  console.log('[step] playwright loaded');
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  console.log('[step] chrome launched');
  try {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    console.log('[step] page created');
    await page.addInitScript(() => { window.__MG_RENDER__ = true; });
    // 中文路径必须走 pathToFileURL 编码，直接拼 file:/// 会让 Chrome 打不开页面
    const url = pathToFileURL(path.join(PROJ, 'frames', 'morning.html')).href;
    console.log('[step] goto ' + url);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 });
    console.log('[step] page loaded');
    await page.waitForFunction(() => window.__tl && window.gsap, null, { timeout: 20000 });
    console.log('[step] gsap ready');
    await page.evaluate(() => document.fonts.ready);
    console.log('[step] fonts ready');

    const t0 = Date.now();
    for (let f = 0; f < TOTAL; f++) {
      // GSAP seek() 同步写入样式；headless 下 rAF 不保证触发，绝不能等它
      if (f === 0) console.log('[step] before first seek');
      // 必须用语句块吞掉返回值：seek() 返回 timeline 实例，Playwright 序列化它会卡死进程
      await page.evaluate(t => { window.__tl.seek(t); }, f / FPS);
      if (f === 0) console.log('[step] after first seek');
      await page.waitForTimeout(12);
      if (f === 0) console.log('[step] before first screenshot');
      await page.screenshot({ path: path.join(FRAME_DIR, String(f + 1).padStart(4, '0') + '.png'), type: 'png' });
      if (f === 0) console.log('[step] first frame captured');
      if ((f + 1) % 30 === 0) console.log('帧 ' + (f + 1) + '/' + TOTAL);
    }
    console.log('截图完成 ' + TOTAL + ' 帧 · ' + ((Date.now() - t0) / 1000).toFixed(1) + 's');

    const args = ['-y', '-framerate', String(FPS), '-i', path.join(FRAME_DIR, '%04d.png'),
      '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-pix_fmt', 'yuv420p',
      '-an', OUT];
    const r = spawnSync(FFMPEG, args, { encoding: 'utf8' });
    if (r.status !== 0) throw new Error('ffmpeg 合成失败：' + (r.stderr || '').slice(-800));
    console.log('成片 ' + OUT + ' · ' + (fs.statSync(OUT).size / 1048576).toFixed(2) + ' MB');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error('[render] 失败：' + e.message); process.exit(1); });
