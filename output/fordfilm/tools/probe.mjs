// 【tools/probe.mjs】越界探针 —— 从场景实测每张大卡的世界包围盒，投到屏幕，回答"谁出画、出多少"。
//
// 为什么需要它：竖屏是 16:9 相机裁出的中间竖条（harness 的 view.closer），横向可见宽度只有 3 个单位出头；
// 而 conveyor 的 slope 会在纵深方向把车横向推走 —— 越近越偏，最近那台右端直接出画。
// 靠肉眼估"够不够宽"必然错，靠 scene.json 里的静态 x/z 也算错（跑起来是动的），
// 所以这里读的是场景里卡片的实际世界包围盒，t 时刻是什么就量什么。
//
//   PAGE=a01.html W=1080 H=1920 WAIT=2900 node tools/probe.mjs
//
// 输出每台车的 NDC 边界（|x| > 1 即出画），以及屏幕坐标系下的左右边距（百分比屏宽）。
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';

// 车宽从场景读，别写死：写死成 2.6 之后，车一改到 2.4 探针就静默漏检（阈值判它"不是车"）。
const specFile = process.env.SPEC || 'scenes/a01.scene.json';
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const carW = (spec.objects || []).filter((o) => o.part === 'silhouette').map((o) => (o.p && o.p.w) || 2.4);
const W_LO = carW.length ? Math.min(...carW) * 0.88 : 1.9;
const W_HI = carW.length ? Math.max(...carW) * 1.12 : 2.8;

const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';
const W = +(process.env.W || 1080), Hh = +(process.env.H || 1920);
const PAGE = process.env.PAGE || 'a01.html';

const b = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11', '--enable-gpu'] });
const p = await b.newPage({ viewport: { width: W, height: Hh } });
await p.goto('file:///D:/今日头条/output/fordfilm/' + PAGE + '?capture', { waitUntil: 'load' });
await p.waitForTimeout(+(process.env.WAIT || 2900));

const SWEEP = !!process.env.SWEEP;
const out = await p.evaluate(({ sweep, W_LO, W_HI }) => {
  const H = window.__H, T = H.THREE;
  const cam = H.camera;
  cam.updateMatrixWorld(true); cam.updateProjectionMatrix();

  // 1. 收集所有带网格的 group（popup 的每张卡是一个 group），算世界包围盒
  const boxes = [];
  H.scene.traverse((o) => {
    if (!o.isGroup) return;
    let hasMesh = false;
    o.traverse((c) => { if (c.isMesh) hasMesh = true; });
    if (!hasMesh) return;
    o.updateWorldMatrix(true, true);
    const bb = new T.Box3().setFromObject(o);
    if (!isFinite(bb.min.x)) return;
    boxes.push(bb);
  });

  // 2. 按 z 中心 0.6 一格聚组，组内取并集 —— 一台车 7 层会被并成一个盒子
  const groups = new Map();
  for (const bb of boxes) {
    const c = (bb.min.z + bb.max.z) / 2;
    const k = Math.round(c / 0.6) * 0.6;
    const g = groups.get(k);
    if (!g) groups.set(k, { min: bb.min.clone(), max: bb.max.clone(), n: 1, zc: c });
    else { g.min.min(bb.min); g.max.max(bb.max); g.n++; g.zc = c; }
  }

  // 3. 只留"车"：世界宽度 > 1.8（门架横梁更宽但很高，人偶更窄）
  const isCar = (g) => {
    const w = g.max.x - g.min.x, h = g.max.y - g.min.y;
    return w > W_LO && w < W_HI && h > 0.5 && h < 1.5;
  };
  const cars = [...groups.values()].filter(isCar);

  const proj = (x, y, z) => new T.Vector3(x, y, z).project(cam);
  const rows = cars.map((g) => {
    let nx0 = 9, nx1 = -9, ny0 = 9, ny1 = -9;
    for (const x of [g.min.x, g.max.x]) for (const y of [g.min.y, g.max.y]) for (const z of [g.min.z, g.max.z]) {
      const v = proj(x, y, z);
      nx0 = Math.min(nx0, v.x); nx1 = Math.max(nx1, v.x);
      ny0 = Math.min(ny0, v.y); ny1 = Math.max(ny1, v.y);
    }
    return {
      z: +g.zc.toFixed(2), xc: +((g.min.x + g.max.x) / 2).toFixed(2), wid: +(g.max.x - g.min.x).toFixed(2),
      nx0: +nx0.toFixed(3), nx1: +nx1.toFixed(3), ny0: +ny0.toFixed(3), ny1: +ny1.toFixed(3),
      mL: +((nx0 + 1) / 2 * 100).toFixed(1), mR: +((1 - nx1) / 2 * 100).toFixed(1),
    };
  }).sort((a, b) => b.z - a.z);

  // 可见世界宽度（在给定 z、给定 y 的水平面上，NDC ±1 覆盖多少世界单位）
  const near = rows[rows.length - 1];
  const spanAt = (z) => {
    const a = proj(0, 0.5, z), c2 = proj(1, 0.5, z);
    return +(2 / Math.abs(c2.x - a.x)).toFixed(2);
  };
  const spanNear = spanAt(near ? near.z : -2), spanMid = spanAt(-8);
  const camPos = cam.position.toArray().map((v) => +v.toFixed(2)), fov = cam.fov;

  // 4. 整段扫描：conveyor 是循环的，单帧合规不代表全段合规 —— 逐 0.1s 推进，记最坏那一帧
  let worst = null;
  if (sweep) {
    window.__papercraft.restart();
    for (const hh of window.__H.hinges) hh.reset(1);
    for (let t = 0; t < 8.01; t += 0.1) {
      window.__papercraft.step(0.1, 4);
      cam.updateMatrixWorld(true); cam.updateProjectionMatrix();
      let mx1 = -9, mn0 = 9, mz = 0, at = 0;
      for (const g of groups.values()) {
        if (!isCar(g)) continue;   // 墙（宽 28）与门架会把最坏帧全糊成"出画"，只算车
        for (const xx of [g.min.x, g.max.x]) for (const yy of [g.min.y, g.max.y]) for (const zz of [g.min.z, g.max.z]) {
          const v = proj(xx, yy, zz);
          if (v.x > mx1) { mx1 = v.x; at = t; mz = g.zc; }
          if (v.x < mn0) mn0 = v.x;
        }
      }
      const over = Math.max(mx1 - 1, -1 - mn0);
      if (!worst || over > worst.over) worst = { over: +over.toFixed(3), nx1: +mx1.toFixed(3), nx0: +mn0.toFixed(3), z: +mz.toFixed(2), t: +t.toFixed(1) };
    }
  }
  return { rows, spanNear, spanMid, camPos, fov, worst };
}, { sweep: SWEEP, W_LO, W_HI });
await b.close();

console.log('相机', out.camPos, 'fovY', out.fov.toFixed(1));
console.log('可见世界宽度:', '  近端', out.spanNear, '  中段', out.spanMid);
console.log('');
console.log('   z     中心x   世界宽  NDC左   NDC右   左边距%  右边距%  判定');
let worst = 0;
for (const r of out.rows) {
  const bad = [];
  if (r.nx1 > 1) bad.push(`右出画 ${((r.nx1 - 1) / 2 * 100).toFixed(1)}%`);
  if (r.nx0 < -1) bad.push(`左出画 ${((-1 - r.nx0) / 2 * 100).toFixed(1)}%`);
  if (r.ny0 < -1) bad.push('底出画');
  const over = Math.max(r.nx1 - 1, -1 - r.nx0, 0);
  worst = Math.max(worst, over);
  console.log(
    String(r.z).padStart(6), String(r.xc).padStart(6), String(r.wid).padStart(6),
    String(r.nx0).padStart(6), String(r.nx1).padStart(6),
    String(r.mL).padStart(7), String(r.mR).padStart(7),
    bad.length ? '✗ ' + bad.join(' ') : '✓',
  );
}
if (worst > 0) console.log(`\n最严重超界：${(worst / 2 * 100).toFixed(1)}% 屏宽`);
if (out.worst) {
  const w2 = out.worst;
  console.log(`\n整段扫描（0~8s，步进 0.1s）最坏帧：t=${w2.t}s  z=${w2.z}  NDC[${w2.nx0}, ${w2.nx1}]`);
  console.log(w2.over <= 0 ? '  ✓ 全段不出画' : `  ✗ 出画 ${(w2.over / 2 * 100).toFixed(1)}% 屏宽`);
}
