#!/usr/bin/env node
/**
 * QA · fix3 画面层量化验收（纸底/红框/顺序描线/装帧存在性），对成片逐帧实测。
 * 用法：
 *   node engines/remotion/scripts/qa_fix3_frames.mjs            # 断言模式（读成片 mp4）
 *   node engines/remotion/scripts/qa_fix3_frames.mjs --measure <png...>  # 只打印度量（用于修复前后对比）
 *
 * 判据（阈值来自 paper 主题令牌：ground #F1E8D8 / accent #C23B22 / muted #6B5F52）：
 *  1) 纸底亮度：焦点区外的中位亮度应贴近 ground（≈232）；压暗层会把外圈拉低到 ≈165。
 *  2) 红框：focus.region 四条边上若存在「连续 >35% 边长的朱砂游程」即判定大红描边矩形回归
 *     （旧 FocusRing 实测 1.00，fix3 后实测 ≤0.09，阈值 0.35）。
 *  3) 顺序描线：焦点区内朱砂像素数随帧单调增加，且首帧（local 8）焦点区内几乎没有朱砂像素
 *     （effects.tsx 的 prog<=0 guard 生效，未起笔不留点）。
 *  4) 装帧：左上栏目标与右下「记」印章在两处色块区内持续存在。
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.normalize(path.join(__dirname, '..', '..', '..'));
const MP4 = path.join(ROOT, 'projects', 'china-industry-map', 'episodes', 'yichang', 'out', 'motion_sample.mp4');

const W = 1080;
const H = 1920;
const GROUND = [241, 232, 216];
const ACCENT = [194, 59, 34];

let pass = 0;
let fail = 0;
const failures = [];
const ok = (cond, name, detail) => {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    failures.push(`${name}${detail ? ' — ' + detail : ''}`);
    console.log(`  FAIL  ${name}${detail ? ' — ' + detail : ''}`);
  }
};

/** 成片时长（秒），用于把末帧的 -ss 目标页夹在片长内（否则末帧会 seek 到 EOF）。 */
let MP4_DURATION = null;
const mp4Duration = (src) => {
  if (MP4_DURATION !== null) return MP4_DURATION;
  const r = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', src]);
  MP4_DURATION = Number(r.stdout.toString().trim());
  return MP4_DURATION;
};

/**
 * 用 ffmpeg 解一张帧到 raw RGB24。
 * 帧号口径（已实测校准）：`-ss` 取「首个 pts ≥ 目标时刻」的帧，故必须传 frame/fps 本身，
 * 传 (frame+0.5)/fps 会落到下一帧（对比 remotion still 精确帧 105 实测：3462px 噪声 vs 3740px 跨帧差）。
 */
const readFrame = (src, frame) => {
  const args = ['-v', 'error'];
  if (src.toLowerCase().endsWith('.mp4')) {
    const dur = mp4Duration(src);
    const t = Math.min(frame / 30, dur - 0.0005);
    args.push('-ss', t.toFixed(5));
  }
  args.push('-i', src, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-');
  const r = spawnSync('ffmpeg', args, {maxBuffer: W * H * 4});
  if (r.status !== 0 || !r.stdout || r.stdout.length < W * H * 3) {
    throw new Error(`ffmpeg 取帧失败: ${src}#${frame} ${r.stderr?.toString().slice(0, 200)}`);
  }
  return r.stdout;
};

const px = (buf, x, y) => {
  const i = (y * W + x) * 3;
  return [buf[i], buf[i + 1], buf[i + 2]];
};
const isAccent = ([r, g, b]) => r > 130 && r - g > 55 && r - b > 55;
const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

/** 区域统计：中位亮度（近似用均值）、朱砂像素数。 */
const stats = (buf, x0, y0, x1, y1) => {
  let sum = 0;
  let n = 0;
  let accent = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const c = px(buf, x, y);
      sum += lum(c);
      n++;
      if (isAccent(c)) accent++;
    }
  }
  return {meanLum: sum / n, accent, n};
};

/**
 * focus.region 四边的「最长连续朱砂游程 / 边长」。
 * 标定（fix3 前后实测）：旧 FocusRing 四边均为 1.00；fix3 后最大 0.09（正常描线只会零散触碰边界）。
 */
const edgeRatio = (buf, rect) => {
  const tol = 4;
  const {x, y, w, h} = rect;
  const scan = (len, fn) => {
    let best = 0;
    let cur = 0;
    for (let s = 0; s < len; s++) {
      let hit = false;
      for (let t = -tol; t <= tol && !hit; t++) if (fn(s, t)) hit = true;
      cur = hit ? cur + 1 : 0;
      if (cur > best) best = cur;
    }
    return best / len;
  };
  const top = scan(w, (s, t) => isAccent(px(buf, x + s, y + t)));
  const bottom = scan(w, (s, t) => isAccent(px(buf, x + s, y + h + t)));
  const left = scan(h, (s, t) => isAccent(px(buf, x + t, y + s)));
  const right = scan(h, (s, t) => isAccent(px(buf, x + w + t, y + s)));
  return {top, bottom, left, right, max: Math.max(top, bottom, left, right)};
};

const FOCUS = {x: 400, y: 240, w: 320, h: 1360}; // s137 focus.region
const F = 85; // s137 在 MotionSample 的 from
const RECT = {
  s137: FOCUS,
  s009: {x: 100, y: 880, w: 880, h: 520},
  s012: {x: 330, y: 470, w: 440, h: 1080},
};

// ── 度量模式（修复前/后对比）────────────────────────────────────────────────
const measureIdx = process.argv.indexOf('--measure');
if (measureIdx > -1) {
  for (const file of process.argv.slice(measureIdx + 1)) {
    const buf = readFrame(file, 0);
    const outside = stats(buf, 0, 300, 390, 1400);        // 焦点区外（应为纸底）
    const inside = stats(buf, FOCUS.x, FOCUS.y, FOCUS.x + FOCUS.w, FOCUS.y + FOCUS.h);
    const e = edgeRatio(buf, FOCUS);
    console.log(path.basename(file), JSON.stringify({
      outsideMeanLum: +outside.meanLum.toFixed(1),
      focusAccentPx: inside.accent,
      edgeTop: +e.top.toFixed(2),
      edgeBottom: +e.bottom.toFixed(2),
      edgeLeft: +e.left.toFixed(2),
      edgeRight: +e.right.toFixed(2),
    }));
  }
  process.exit(0);
}

if (!fs.existsSync(MP4)) {
  console.error('成片不存在: ' + MP4);
  process.exit(1);
}

console.log('\n=== 1. s137 无压暗（焦点区外应为纸底 ground #F1E8D8） ===');
const LUM_MIN = 215; // paper≈232；压暗层 muted@0.5 ≈ 165
for (const lf of [8, 20, 35, 50, 70, 90]) {
  const buf = readFrame(MP4, F + lf);
  const outside = stats(buf, 0, 300, 390, 1400);
  ok(outside.meanLum >= LUM_MIN,
    `s137 local ${lf}（全局 ${F + lf}）焦点区外为纸底未被压暗`,
    `meanLum=${outside.meanLum.toFixed(1)} < ${LUM_MIN}`);
}

console.log('\n=== 2. 无红色描边矩形（focus.region 四边无长程朱砂游程） ===');
const EDGE_MAX = 0.35; // 旧 FocusRing 实测 1.00；fix3 后实测 ≤0.09
for (const lf of [8, 20, 35, 50, 70, 90]) {
  const buf = readFrame(MP4, F + lf);
  const e = edgeRatio(buf, RECT.s137);
  ok(e.max < EDGE_MAX, `s137 local ${lf} 焦点区四边无红框描边`,
    `top=${e.top.toFixed(2)} bottom=${e.bottom.toFixed(2)} left=${e.left.toFixed(2)} right=${e.right.toFixed(2)}`);
}

console.log('\n=== 3. 描线从上到下依次出现（焦点区内朱砂像素单调增长 + 首帧无孤立点） ===');
const seq = [8, 20, 35, 50, 70, 90].map((lf) => {
  const buf = readFrame(MP4, F + lf);
  const s = stats(buf, FOCUS.x, FOCUS.y, FOCUS.x + FOCUS.w, FOCUS.y + FOCUS.h);
  return {lf, accent: s.accent};
});
seq.forEach((s) => console.log(`  local ${String(s.lf).padStart(2)} 焦点区朱砂像素 ${s.accent}`));
ok(seq[0].accent < 50, 'local 8 焦点区内几乎无朱砂像素（prog<=0 不留孤立红点）', `${seq[0].accent}px`);
for (let i = 1; i < seq.length; i++) {
  ok(seq[i].accent > seq[i - 1].accent,
    `local ${seq[i - 1].lf} → ${seq[i].lf} 朱砂像素增长（逐段描出，非一次性全出）`,
    `${seq[i - 1].accent} → ${seq[i].accent}`);
}
// 同一帧内应存在「上半已描 / 下半未描」的纵向分布（证明从上到下而非整幅同现）
const mid = readFrame(MP4, F + 35);
const top = stats(mid, FOCUS.x, 240, FOCUS.x + FOCUS.w, 660);
const bottom = stats(mid, FOCUS.x, 1080, FOCUS.x + FOCUS.w, 1600);
ok(top.accent > 0 && bottom.accent === 0,
  'local 35：上半（矿/正极）已描、下半（电池/回收/闭环）未描 → 从上到下',
  `top=${top.accent} bottom=${bottom.accent}`);

console.log('\n=== 4. 装帧未被遮挡 / 未飞出安全区 ===');
for (const lf of [8, 50, 90]) {
  const buf = readFrame(MP4, F + lf);
  const label = stats(buf, 40, 140, 220, 220);   // 左上「一城一产」栏目标
  const seal = stats(buf, 840, 1460, 1000, 1620);  // 右下「记」印章
  ok(label.accent > 500, `local ${lf} 栏目标「一城一产」在左上安全区`, `${label.accent}px`);
  ok(seal.accent > 500, `local ${lf}「记」印章在右下安全区`, `${seal.accent}px`);
}

console.log('\n=== 5. s009 / s012 红框也已消失（FocusRing 删除的全局影响） ===');
// s009 全局 20/40；s012 全局 55(local 6)/70(local 21)
const legacy = [
  {name: 's009 g20', g: 20, rect: RECT.s009},
  {name: 's009 g40', g: 40, rect: RECT.s009},
  {name: 's012 g55', g: 55, rect: RECT.s012},
  {name: 's012 g70', g: 70, rect: RECT.s012},
];
for (const L of legacy) {
  const buf = readFrame(MP4, L.g);
  const e = edgeRatio(buf, L.rect);
  ok(e.max < EDGE_MAX, `${L.name} 焦点区四边无红框描边`,
    `top=${e.top.toFixed(2)} bottom=${e.bottom.toFixed(2)} left=${e.left.toFixed(2)} right=${e.right.toFixed(2)}`);
}

console.log('\n=== 6. 无整图 scale / 整图未被裁切（画面四边保留装帧与纸底） ===');
const last = readFrame(MP4, 183);
const cornerPaper = stats(last, 0, 1700, 60, 1900);
ok(cornerPaper.meanLum >= LUM_MIN, '末帧左下角仍为纸底（未被放大裁切/压暗）', `meanLum=${cornerPaper.meanLum.toFixed(1)}`);

console.log(`\n========================================`);
console.log(`画面层断言 ${pass + fail} 项：PASS ${pass} / FAIL ${fail}`);
if (failures.length) failures.forEach((f, i) => console.log(`  ${i + 1}. ${f}`));
console.log(`========================================`);
process.exit(fail === 0 ? 0 : 1);
