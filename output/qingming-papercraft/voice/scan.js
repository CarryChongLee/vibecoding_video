#!/usr/bin/env node
/* =============================================================
 * scan.js —— 竖屏相机参数扫描
 *
 * 原代码里 dist / pitch 默认随 u 变化；一旦用 URL 指定就锁成全程同一个值。
 * 所以只能找「全程都可接受」的一组，不能逐点调。
 *
 * 本脚本：6 个地标点 × 4 组参数 = 24 张 1080×1920 截图（带气泡层与安全区边框）
 * 输出到 scan/，并拼成 4 张 6 联对比图
 * ============================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright-core');

const EXE = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SRC = path.resolve(__dirname, 'out', 'voice.html');
const DIR = path.resolve(__dirname, 'scan');
const W = 1080, H = 1920;

const POINTS = [
  { u: 0.05, label: 'u0.05 卷首街市' },
  { u: 0.22, label: 'u0.22 汴河行船' },
  { u: 0.43, label: 'u0.43 虹桥前' },
  { u: 0.62, label: 'u0.62 虹桥／桥市' },
  { u: 0.80, label: 'u0.80 城中街市' },
  { u: 0.97, label: 'u0.97 城门' },
];

const GROUPS = [
  { id: 'A', dist: 72, pitch: 45, closer: 1.33, txoff: 0, note: '近站·默认俯角·放大 1.33' },
  { id: 'B', dist: 88, pitch: 42, closer: 1.15, txoff: 0, note: '中站·略降俯角·1.15' },
  { id: 'C', dist: 96, pitch: 38, closer: 1.00, txoff: 0, note: '远站·低俯角·1.00（视野最广）' },
  { id: 'D', dist: 84, pitch: 40, closer: 1.15, txoff: 6, note: '中站·低俯角·横向移目标 +6' },
];

fs.mkdirSync(DIR, { recursive: true });

(async () => {
  const browser = await chromium.launch({
    executablePath: EXE,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars',
      '--force-device-scale-factor=1', '--ignore-gpu-blocklist', '--enable-gpu-rasterization'],
  });

  for (const g of GROUPS) {
    for (const p of POINTS) {
      const q = new URLSearchParams({
        capture: '1', rec: '1', size: W + 'x' + H, aspect: '9:16', ss: '1',
        u: String(p.u), dist: String(g.dist), pitch: String(g.pitch),
        closer: String(g.closer), txoff: String(g.txoff),
      });
      const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
      await page.goto(pathToFileURL(SRC).href + '?' + q.toString(), { waitUntil: 'load', timeout: 180000 });
      await page.waitForFunction(() => !!window.__papercraft && !!window.__voice, null, { timeout: 180000 });

      // 推到第 2 句中部：气泡有两行 + 3 个 chips，是最挤的情况
      await page.evaluate(() => {
        window.__papercraft.step(1 / 30, 30);
        const L = window.__voice.timeline.lines[1];
        window.__voice.setTime((L.t0 + L.t1) / 2);
        window.__voice.showGuide(true);
      });
      await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

      const out = path.join(DIR, `${g.id}_u${p.u}.png`);
      await page.screenshot({ path: out, type: 'png' });
      console.log(`${g.id} ${p.label} → ${path.basename(out)}`);
      await page.close();
    }
  }
  await browser.close();
  console.log('\n截图完成，开始拼接…');

  // 用 PIL 拼 4 张 6 联图
  const py = `
import os
from PIL import Image, ImageDraw, ImageFont
D = r"${DIR.replace(/\\/g, '/')}"
W, H = 360, 640
pts = ${JSON.stringify(POINTS.map(p => p.label))}
groups = ${JSON.stringify(GROUPS)}
font = None
for f in [r"C:/Windows/Fonts/msyh.ttc", r"C:/Windows/Fonts/simsun.ttc", r"C:/Windows/Fonts/simhei.ttf"]:
    if os.path.exists(f):
        try:
            font = ImageFont.truetype(f, 22); small = ImageFont.truetype(f, 18); break
        except Exception: pass
if font is None: font = small = ImageDraw.Draw(Image.new("RGB",(10,10))).textfont
for g in groups:
    ims = []
    for p in pts:
        u = p.split()[0][1:]
        f = os.path.join(D, f"{g['id']}_u{u}.png")
        ims.append(Image.open(f).convert("RGB").resize((W, H), Image.LANCZOS))
    sheet = Image.new("RGB", (W*6, H+54), (250, 246, 236))
    for i, im in enumerate(ims):
        sheet.paste(im, (i*W, 54))
    d = ImageDraw.Draw(sheet)
    d.text((8, 12), f"{g['id']}  dist={g['dist']} pitch={g['pitch']} closer={g['closer']} txoff={g['txoff']}  — {g['note']}", fill=(60,45,30), font=font)
    for i, p in enumerate(pts):
        d.text((i*W+8, 34), p, fill=(120,60,40), font=small)
    for i in range(1, 6):
        d.line([(i*W, 54), (i*W, H+54)], fill=(210, 190, 160), width=2)
    sheet.save(os.path.join(D, f"sheet-{g['id']}.png"))
    print("sheet-" + g['id'] + ".png", sheet.size)
`;
  fs.writeFileSync(path.join(DIR, '_拼图.py'), py, 'utf8');
  console.log(execFileSync('python', [path.join(DIR, '_拼图.py')], { encoding: 'utf8' }));
})().catch(e => { console.error(e); process.exit(1); });
