#!/usr/bin/env node
/* =============================================================
 * record.js —— 用 Playwright 逐帧确定性录制 voice.html，再交给 ffmpeg 合成
 *
 * 每帧顺序（与需求一致）：
 *   1) 派发该帧应有的滚轮增量
 *   2) __papercraft.step(1/fps, fps)
 *   3) __voice.setTime(该帧时刻)   ← 气泡逐帧求值
 *   4) CDP Page.captureScreenshot → frames/fNNNNN.jpg
 *
 * 用法：
 *   node record.js                       # 整条
 *   node record.js --frames 438          # 只录前 438 帧
 *   node record.js --shots 1             # 额外存每句首/中/末 PNG
 *   node record.js --dist 84 --pitch 40 --closer 1.15 --txoff 0
 * ============================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');
const { chromium } = require('playwright-core');

const ROOT = path.resolve(__dirname, '..');
const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const FFMPEG = path.join(ROOT, 'bin', 'ffmpeg-9.1-essentials_build', 'bin', 'ffmpeg.exe');

/* ---------------- 参数 ---------------- */
const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const flag = (k) => argv.includes('--' + k);

const SRC = path.resolve(arg('src', path.join(__dirname, 'out', 'voice.html')));
const W = +arg('w', 1080), H = +arg('h', 1920);
const FPS = +arg('fps', 30);
const LIMIT = +arg('frames', 0);                 // 0 = 全片
const DIST = arg('dist', '');
const PITCH = arg('pitch', '');
const CLOSER = arg('closer', '');
const TXOFF = arg('txoff', '');
const FRAMEDIR = path.resolve(arg('dir', path.join(__dirname, 'frames')));
const OUT = path.resolve(arg('out', path.join(__dirname, 'out', 'voice.mp4')));
const WANT_SHOTS = flag('shots');
const NO_ENCODE = flag('no-encode');

const t = (ms) => (ms / 1000).toFixed(2) + 's';
const log = (...a) => console.log(...a);

/* ---------------- 前置检查 ---------------- */
if (!fs.existsSync(SRC)) {
  console.error('找不到 voice.html，请先运行 build_voice.js');
  process.exit(1);
}
if (!fs.existsSync(FFMPEG)) {
  console.error('找不到 ffmpeg：' + FFMPEG);
}
fs.mkdirSync(FRAMEDIR, { recursive: true });

/* ---------------- 启动浏览器 ---------------- */
const GPU_ARGS = ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
  '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'];

(async () => {
  const browser = await chromium.launch({ executablePath: EXE, args: GPU_ARGS });
  const page = await browser.newPage({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
  });
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 200)); });

  /* ---------- 拼 URL ---------- */
  // 起点 u 必须来自脚本 JSON：相机参数只在页面加载时读一次，事后无法改
  const _html = fs.readFileSync(SRC, 'utf8');
  const _m = _html.match(/<script id="voice-spec" type="application\/json">([\s\S]*?)<\/script>/);
  if (!_m) { console.error('voice.html 里找不到 __VOICE_SPEC__，请重新构建'); process.exit(3); }
  const SPEC = JSON.parse(_m[1]);
  const START_U = SPEC.start_u == null ? 0.05 : SPEC.start_u;
  const DIR = SPEC.direction || 1;

  const q = new URLSearchParams();
  q.set('capture', '1');
  q.set('rec', '1');                       // 关掉预览时钟与 UI，完全被动
  q.set('size', W + 'x' + H);
  q.set('aspect', '9:16');
  q.set('ss', '1');
  q.set('u', String(START_U));             // ← 起点，漏了这个就会从默认 0.30 开始
  if (DIST) q.set('dist', DIST);
  if (PITCH) q.set('pitch', PITCH);
  if (CLOSER) q.set('closer', CLOSER);
  if (TXOFF) q.set('txoff', TXOFF);
  log(`起点：u=${START_U}  方向：${DIR > 0 ? '正向' : '反向'}`);

  const t0 = Date.now();
  await page.goto(pathToFileURL(SRC).href + '?' + q.toString(), { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__papercraft && !!window.__voice, null, { timeout: 180000 });
  const tLoad = Date.now() - t0;

  /* ---------- 渲染器与画布：硬校验 ---------- */
  const env = await page.evaluate(() => {
    const c = document.querySelector('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    const d = gl && gl.getExtension('WEBGL_debug_renderer_info');
    return {
      renderer: d ? gl.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'unknown',
      canvas: [c.width, c.height],
      dpr: devicePixelRatio,
      tl: window.__voice.timeline,
      bar: document.getElementById('bub') ? getComputedStyle(document.getElementById('bub')).top : null,
    };
  });

  const soft = /SwiftShader|Software|llvmpipe|Basic Render/i.test(env.renderer);
  log('渲染器：' + env.renderer);
  if (soft) {
    log('');
    log('  ⚠️  ⚠️  ⚠️  当前是软件渲染（SwiftShader / Software）');
    log('  实测单帧约 200~800ms，整条会比 GPU 慢 10~15 倍。');
    log('  若本机有独显/集显，请检查 Chrome 是否被 --disable-gpu 或远程桌面禁用。');
    log('');
  }

  if (env.canvas[0] !== W || env.canvas[1] !== H) {
    console.error(`画布尺寸不符：期望 ${W}x${H}，实际 ${env.canvas.join('x')}`);
    await browser.close();
    process.exit(2);
  }
  log(`画布：${env.canvas.join('x')}  dpr=${env.dpr}  ✅`);

  const TL = env.tl;
  log(`时间轴：${TL.lines.length} 句 / ${(TL.totalSec).toFixed(2)}s / ${TL.totalFrames} 帧 @ ${TL.fps}fps`);

  /* ---------- 计算每帧该推多少 ---------- */
  // 帧号 f 落在哪句、该推的 du（已含方向）
  const plan = new Array(TL.totalFrames).fill(0);
  for (const L of TL.lines) {
    for (let f = L.f0; f < L.f0 + L.pushFrames && f < TL.totalFrames; f++) {
      plan[f] = L.duFrame * TL.dir;
    }
    // 句末 settle 帧：plan 保持 0
  }
  const totalPush = plan.reduce((a, b) => a + Math.abs(b), 0);
  log(`推进量合计：${totalPush.toFixed(4)}（期望 ${(specAdvance(TL)).toFixed(4)}）`);

  const N = LIMIT > 0 ? Math.min(LIMIT, TL.totalFrames) : TL.totalFrames;
  log(`本次录制：${N} 帧`);

  /* ---------- 断点续录 ---------- */
  const framePath = (i) => path.join(FRAMEDIR, 'f' + String(i).padStart(5, '0') + '.jpg');
  let startAt = 0;
  for (let i = 0; i < N; i++) { if (!fs.existsSync(framePath(i))) { startAt = i; break; } startAt = i + 1; }
  if (startAt >= N) {
    log('全部帧已存在，跳过渲染，直接合成。');
  } else if (startAt > 0) {
    log(`断点续录：已有 ${startAt} 帧，从第 ${startAt} 帧继续（先无声重放到该位置）`);
  }

  const cdp = await page.context().newCDPSession(page);

  /* ---------- 预热：把镜头重放到断点 ---------- */
  if (startAt > 0 && startAt < N) {
    const tp = Date.now();
    for (let f = 0; f < startAt; f++) {
      await page.evaluate(({ du, dt, fps }) => {
        if (du) window.__voice.wheelDu(du);
        window.__papercraft.step(dt, fps);
      }, { du: plan[f], dt: 1 / FPS, fps: FPS });
    }
    log(`重放 ${startAt} 帧完成，用时 ${t(Date.now() - tp)}`);
  }

  /* ---------- 主循环 ---------- */
  const shots = [];
  const shotSet = new Set();
  if (WANT_SHOTS) {
    TL.lines.forEach((L, i) => {
      [['首', L.f0 + 8], ['中', Math.floor((L.f0 + L.f1) / 2)], ['末', L.f1 - 6]].forEach(([k, f]) => {
        if (f < N) shotSet.add(f + ':' + i + ':' + k);
      });
    });
  }

  const tStart = Date.now();
  let lastLog = tStart;
  const stepMs = [];

  // 镜头起点：用于结束时校验「实际推进了多远」
  const camStart = await page.evaluate(() => {
    const t = window.__papercraft.target;
    return { x: t.x, y: t.y, z: t.z };
  });

  for (let f = startAt; f < N; f++) {
    const tf = Date.now();
    const tm = f / FPS;

    await page.evaluate(({ du, dt, fps, t }) => {
      if (du) window.__voice.wheelDu(du);
      window.__papercraft.step(dt, fps);
      window.__voice.setTime(t);
    }, { du: plan[f], dt: 1 / FPS, fps: FPS, t: tm });

    // 等到合成完成再抓，避免拿到上一帧的 surface
    await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    const shot = await cdp.send('Page.captureScreenshot', {
      format: 'jpeg', quality: 92, fromSurface: true, captureBeyondViewport: false,
    });
    fs.writeFileSync(framePath(f), Buffer.from(shot.data, 'base64'));
    stepMs.push(Date.now() - tf);

    // 每句首/中/末存 PNG 供人工看
    if (WANT_SHOTS) {
      for (const key of shotSet) {
        const [fs_, li, k] = key.split(':');
        if (+fs_ === f) {
          const p = path.join(FRAMEDIR, `shot-L${+li + 1}-${k}.png`);
          await page.screenshot({ path: p, type: 'png' });
          shots.push(p);
          shotSet.delete(key);
        }
      }
    }

    if (Date.now() - lastLog > 4000) {
      lastLog = Date.now();
      const done = f - startAt + 1;
      const avg = stepMs.reduce((a, b) => a + b, 0) / stepMs.length;
      const eta = (N - f - 1) * avg;
      log(`  ${f + 1}/${N}  平均 ${avg.toFixed(0)}ms/帧  已用 ${t(Date.now() - tStart)}  预计剩余 ${t(eta)}`);
      fs.writeFileSync(path.join(FRAMEDIR, 'progress.json'), JSON.stringify({
        done: f + 1, total: N, avgMs: +avg.toFixed(1), updated: new Date().toISOString(),
      }, null, 2));
    }
  }

  const total = Date.now() - tStart;
  const rendered = N - startAt;
  const avg = stepMs.length ? stepMs.reduce((a, b) => a + b, 0) / stepMs.length : 0;

  // 镜头终点校验：z 的实际位移应等于 total_advance × 河道长度
  const camEnd = await page.evaluate(() => {
    const t = window.__papercraft.target;
    return { x: t.x, y: t.y, z: t.z };
  });
  const dz = camEnd.z - camStart.z;
  const expectDz = (SPEC.total_advance || 0) * -52 * DIR;   // ROUTE: z0=22 → z1=-30
  log('');
  log(`镜头位移：target.z ${camStart.z.toFixed(2)} → ${camEnd.z.toFixed(2)}  (Δz=${dz.toFixed(2)})`);
  log(`target.x ${camStart.x.toFixed(2)} → ${camEnd.x.toFixed(2)}`);
  const errPct = expectDz !== 0 ? Math.abs((dz - expectDz) / expectDz) * 100 : 0;
  if (rendered > 0) {
    log(`理论 Δz=${expectDz.toFixed(2)}  实测偏差 ${errPct.toFixed(1)}%`
      + (errPct < 3 ? '  ✅' : '  ⚠️ 偏差偏大，检查 total_advance / 边界夹紧'));
  } else {
    log(`理论 Δz=${expectDz.toFixed(2)}（本次未渲染新帧，位移未执行，跳过校验）`);
  }
  log(`渲染完成：${rendered} 帧，总耗时 ${t(total)}，平均 ${avg.toFixed(0)}ms/帧`);
  log(`预计整条（${TL.totalFrames} 帧）：${t(avg * TL.totalFrames)}`);

  /* ---------- 导出 timeline.json ---------- */
  const tlOut = {
    generated: new Date().toISOString(),
    fps: TL.fps,
    size: [W, H],
    totalFrames: TL.totalFrames,
    totalSec: +TL.totalSec.toFixed(3),
    direction: TL.dir,
    settleFrames: TL.settle,
    renderer: env.renderer,
    avgFrameMs: +avg.toFixed(1),
    lines: TL.lines.map((L) => ({
      index: L.i + 1,
      tag: L.spec.tag || '',
      text: L.spec.text,
      startFrame: L.f0, endFrame: L.f1,
      startSec: +L.t0.toFixed(3), endSec: +L.t1.toFixed(3),
      advance: +L.spec.advance.toFixed(5),
      pushFrames: L.pushFrames,
      duPerFrame: +L.duFrame.toFixed(7),
      bubble: {
        popIn: [L.t0, +Math.min(L.t0 + 0.25, L.t1).toFixed(3)],
        popOut: [+Math.max(L.t0, L.t1 - 0.20).toFixed(3), L.t1],
      },
      audio: L.spec.audio || null,
      audioExists: L.spec.audio ? fs.existsSync(path.resolve(__dirname, L.spec.audio)) : false,
    })),
  };
  fs.writeFileSync(path.join(__dirname, 'out', 'timeline.json'), JSON.stringify(tlOut, null, 2));
  log('已导出 timeline.json');

  await browser.close();

  /* ---------- 音频判定 ---------- */
  const withAudio = tlOut.lines.filter(l => l.audioExists);
  if (withAudio.length === 0) {
    log('');
    log('  ⚠️  本次为无声版：所有句子的 audio 文件均不存在或缺省。');
    log('      timeline.json 已导出，可后期按 startSec 对齐配音。');
  } else if (withAudio.length < tlOut.lines.length) {
    log(`  注意：${withAudio.length}/${tlOut.lines.length} 句有音频，其余将静音。`);
  } else {
    log(`  音频齐全：${withAudio.length} 句。`);
  }

  if (errs.length) {
    log('\n页面错误：');
    errs.slice(0, 5).forEach(e => log('  · ' + e));
  }

  /* ---------- ffmpeg 合成 ---------- */
  if (NO_ENCODE || LIMIT > 0) {
    log('\n（小样/--no-encode 模式，跳过 ffmpeg 合成）');
    log('截图：' + shots.join(', '));
    return;
  }

  const videoIn = path.join(FRAMEDIR, 'f%05d.jpg');
  const audioArgs = [], filterParts = [], mapAudio = [];
  if (withAudio.length) {
    withAudio.forEach((l, i) => {
      audioArgs.push('-i', path.resolve(__dirname, l.audio));
      const ms = Math.round(l.startSec * 1000);
      filterParts.push(`[${i + 1}:a]adelay=${ms}|${ms},volume=1[a${i}]`);
      mapAudio.push(`[a${i}]`);
    });
    filterParts.push(`${mapAudio.join('')}amix=inputs=${withAudio.length}:normalize=0[aout]`);
  }

  const ffArgs = ['-y', '-framerate', String(FPS), '-i', videoIn];
  if (withAudio.length) ffArgs.push(...audioArgs, '-filter_complex', filterParts.join(';'),
    '-map', '0:v', '-map', '[aout]', '-c:a', 'aac', '-b:a', '192k');
  ffArgs.push('-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
    // 输入是 JPEG 序列（full range），必须显式转 limited range，
    // 否则会打上 yuvj420p，部分播放器/平台会偏亮
    '-vf', 'scale=in_range=full:out_range=limited,format=yuv420p',
    '-pix_fmt', 'yuv420p', '-color_range', 'tv',
    '-movflags', '+faststart', OUT);

  log('\nffmpeg 合成中…');
  try {
    execFileSync(FFMPEG, ffArgs, { stdio: 'pipe' });
    const st = fs.statSync(OUT);
    log(`完成：${OUT}  (${(st.size / 1048576).toFixed(1)} MB)`);
  } catch (e) {
    console.error('ffmpeg 失败：');
    console.error(String(e.stderr || e.message).slice(0, 800));
  }
})().catch(e => { console.error(e); process.exit(1); });

/* 期望总推进量（用于自检打印） */
function specAdvance(TL) {
  return TL.lines.reduce((a, L) => a + L.spec.advance, 0);
}
