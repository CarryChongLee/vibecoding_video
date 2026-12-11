// 25 · 一件事拆成一百件：中央图纸被拆成纸片，飘向每个只做一件的人
// 构图：总装图纸占满画面中段（近景 18–23），五十六片碎纸绕着它散成环，六个工位各接住一片；两侧留纸垛与料箱。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#aca492', groundDark: '#948d7c', steel: '#767d80', ink: '#3a2c20', red: '#b03a28', blue: '#40606f', gold: '#d8a24c' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 20, dist: 23, target: [0, 1.6, -3.2] } },
  testView: { dist: 22.8, target: [0, 1.6, -3.2] },
  focus: [0, 1.6, -3.2],
  lens: { greenDesat: 0.1, haze: '#d8c8a8', hazeEnd: 52, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.17, saturation: 0.76, focusBand: 1.2, maxBlur: 3, aoTint: '#4a321c' },
  light: { key: '#f7e8c8', keyIntensity: 2.7, fill: '#6f6455', fillIntensity: 0.95,
    leak: '#8a5a2c', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -2.6, alpha: 0.32 },
  lines: [{ z: -6.4, color: C.warm, h: 0.09, alpha: 0.46 }, { z: 2.4, color: C.warm, h: 0.09, alpha: 0.44 }],
}));
const K = makeKit(H, 525);
const all = [];

// 地标：一整张总装图纸。裂纹是所有小纸片的出处，也是这一镜唯一的大件
// 线宽一律按打印像素折算（P.px = 一个打印像素有多少形状单位），否则 Math.max(2, …) 会变成 2 个单位粗的实心块
const planPrint = (P) => {
  const b = P.box, px = P.px;
  const X = (f) => b.x0 + b.w * f, Y = (f) => b.y0 + b.h * f;
  P.gradient('#f8f2e2', '#dde5e4', 0.5);        // 图纸纸色：上偏 cream，下偏浅蓝灰
  P.felt(0.5);
  P.marks('dot', { color: P2.shade(C.blue, 0.12), alpha: 0.1, size: 0.012, density: 0.5 });
  P.draw((g) => {
    // 图框：外粗内细两道墨线
    g.strokeStyle = P2.rgba(C.ink, 0.55); g.lineWidth = 2.4 * px;
    g.strokeRect(X(0.045), Y(0.075), b.w * 0.91, b.h * 0.85);
    g.strokeStyle = P2.rgba(C.ink, 0.3); g.lineWidth = 1.3 * px;
    g.strokeRect(X(0.075), Y(0.105), b.w * 0.85, b.h * 0.79);
    // 浅蓝灰坐标网格
    g.strokeStyle = P2.rgba(C.blue, 0.2); g.lineWidth = 1.2 * px;
    for (let i = 1; i < 8; i++) { g.beginPath(); g.moveTo(X(0.075 + 0.85 * i / 8), Y(0.105)); g.lineTo(X(0.075 + 0.85 * i / 8), Y(0.895)); g.stroke(); }
    for (let j = 1; j < 5; j++) { g.beginPath(); g.moveTo(X(0.075), Y(0.105 + 0.79 * j / 5)); g.lineTo(X(0.925), Y(0.105 + 0.79 * j / 5)); g.stroke(); }
    // 车侧视图：深墨细线，车身轮廓 + 两轮 + 窗 + 门缝
    const ink = (a) => P2.rgba(C.ink, a);
    g.strokeStyle = ink(0.78); g.lineWidth = 2.2 * px; g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(X(0.19), Y(0.325));
    g.lineTo(X(0.19), Y(0.4));
    g.lineTo(X(0.255), Y(0.42));
    g.lineTo(X(0.335), Y(0.545));
    g.lineTo(X(0.495), Y(0.565));
    g.lineTo(X(0.575), Y(0.515));
    g.lineTo(X(0.635), Y(0.432));
    g.lineTo(X(0.755), Y(0.41));
    g.lineTo(X(0.785), Y(0.352));
    g.lineTo(X(0.785), Y(0.325));
    g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(X(0.15), Y(0.322)); g.lineTo(X(0.83), Y(0.322)); g.stroke();   // 地面线
    g.lineWidth = 2 * px;
    for (const wx of [0.305, 0.665]) {
      g.beginPath(); g.arc(X(wx), Y(0.325), b.w * 0.048, 0, 7); g.stroke();
      g.beginPath(); g.arc(X(wx), Y(0.325), b.w * 0.017, 0, 7); g.stroke();
    }
    g.lineWidth = 1.6 * px;
    g.strokeRect(X(0.372), Y(0.452), b.w * 0.115, b.h * 0.062);                            // 前窗
    g.strokeRect(X(0.497), Y(0.452), b.w * 0.058, b.h * 0.062);                            // 后窗
    g.beginPath(); g.moveTo(X(0.492), Y(0.33)); g.lineTo(X(0.492), Y(0.545)); g.stroke();   // 门缝
    g.beginPath(); g.moveTo(X(0.505), Y(0.398)); g.lineTo(X(0.53), Y(0.398)); g.stroke();    // 门把手
    g.fillStyle = ink(0.6);
    g.beginPath(); g.arc(X(0.762), Y(0.372), b.w * 0.011, 0, 7); g.fill();                  // 车灯
    g.beginPath(); g.arc(X(0.778), Y(0.372), b.w * 0.011, 0, 7); g.fill();
    // 尺寸线：红墨细线 + 端头刻度
    g.strokeStyle = P2.rgba(C.red, 0.72); g.lineWidth = 1.5 * px;
    g.beginPath(); g.moveTo(X(0.19), Y(0.665)); g.lineTo(X(0.785), Y(0.665)); g.stroke();
    for (const f of [0.19, 0.785]) {
      g.beginPath(); g.moveTo(X(f), Y(0.638)); g.lineTo(X(f), Y(0.692)); g.stroke();
      g.beginPath(); g.moveTo(X(f), Y(0.665)); g.lineTo(X(f + 0.018), Y(0.655)); g.lineTo(X(f + 0.018), Y(0.675)); g.closePath(); g.fillStyle = P2.rgba(C.red, 0.72); g.fill();
    }
    // 红章：红墨描边，双框 + 一道横杠，像盖上去的
    g.strokeStyle = P2.rgba(C.red, 0.8); g.lineWidth = 2.4 * px;
    g.strokeRect(X(0.615), Y(0.14), b.w * 0.155, b.h * 0.105);
    g.lineWidth = 1.3 * px;
    g.strokeRect(X(0.633), Y(0.157), b.w * 0.119, b.h * 0.071);
    g.fillStyle = P2.rgba(C.red, 0.66);
    g.fillRect(X(0.648), Y(0.183), b.w * 0.089, b.h * 0.012);
    g.fillRect(X(0.648), Y(0.204), b.w * 0.062, b.h * 0.009);
    // 左下角材料表：几条墨线当字
    g.fillStyle = ink(0.5);
    for (let i = 0; i < 4; i++) g.fillRect(X(0.095), Y(0.135 + i * 0.032), b.w * (0.19 - (i % 2) * 0.06), b.h * 0.011);
    g.fillStyle = ink(0.35);
    g.fillRect(X(0.095), Y(0.108), b.w * 0.24, b.h * 0.008);
    // 裂缝：从图纸里撕出去的线
    g.strokeStyle = ink(0.34); g.lineWidth = 1.4 * px;
    let cx0 = X(0.5), cy0 = Y(0.93);
    g.beginPath(); g.moveTo(cx0, cy0);
    for (let i = 0; i < 7; i++) { cx0 += b.w * (0.018 + (i % 3) * 0.012); cy0 -= b.h * 0.075; g.lineTo(cx0, cy0); }
    g.stroke();
  });
  P.innerShade(P2.shade(C.cream, -0.42), { alpha: 0.26, blurPx: 8 });
};
const plan = K.popup(K.rect(4.2, 3.0, 1.52), planPrint,
  { x: 0, z: -3.0, order: 16, edge: 0.05, res: 2.4, solid: 0.45, sway: 0.22 });
all.push(plan);

// 一百件之一：每一小片只印一件事，各自飘到一个人手里
const fragPrint = (col, k) => (P) => {
  const b = P.box, px = P.px;
  P.gradient(P2.shade(col, 0.16), P2.shade(col, -0.08), 0.44);
  P.felt(0.42);
  P.draw((g) => {
    g.strokeStyle = P2.rgba(C.ink, 0.62);
    g.lineWidth = Math.max(1.6 * px, b.w * 0.014);
    if (k % 5 === 0) { g.beginPath(); g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * 0.5, Math.min(b.w, b.h) * 0.3, 0, 7); g.stroke(); }
    else if (k % 5 === 1) { g.beginPath(); g.moveTo(b.x0 + b.w * 0.16, b.y0 + b.h * 0.72); g.lineTo(b.x0 + b.w * 0.84, b.y0 + b.h * 0.28); g.stroke(); }
    else if (k % 5 === 2) { g.fillStyle = P2.rgba(C.ink, 0.5); for (let i = 0; i < 3; i++) g.fillRect(b.x0 + b.w * 0.22, b.y0 + b.h * (0.26 + i * 0.2), b.w * 0.56, b.h * 0.06); }
    else if (k % 5 === 3) { g.beginPath(); g.arc(b.x0 + b.w * 0.34, b.y0 + b.h * 0.5, b.h * 0.2, 0, 7); g.stroke(); g.beginPath(); g.moveTo(b.x0 + b.w * 0.52, b.y0 + b.h * 0.5); g.lineTo(b.x0 + b.w * 0.82, b.y0 + b.h * 0.5); g.stroke(); }
    else { g.beginPath(); g.moveTo(b.x0 + b.w * 0.5, b.y0 + b.h * 0.22); g.lineTo(b.x0 + b.w * 0.5, b.y0 + b.h * 0.78); g.stroke(); g.beginPath(); g.moveTo(b.x0 + b.w * 0.2, b.y0 + b.h * 0.5); g.lineTo(b.x0 + b.w * 0.8, b.y0 + b.h * 0.5); g.stroke(); }
  });
  P.innerShade(P2.shade(col, -0.45), { alpha: 0.2, blurPx: 4 });
};
const fragCols = [C.cream, C.gold, '#efe4cc', C.warm, '#f6efdc'];
const frags = [];
for (let i = 0; i < 56; i++) {
  const a = -0.5 * Math.PI + i * 2.399963;                 // 黄金角：散得开又不像撒出来
  const r = 2.2 + (i % 7) * 0.5 + K.between(0, 0.4);
  const s = 0.26 + (i % 5) * 0.06;
  let x, z, y, order;
  if (i % 55 < 30) {                                       // 图纸后的一圈：被撕下来的地方
    x = Math.cos(a) * r * 1.0;
    z = -4.4 - (i % 4) * 0.6 - K.between(0, 0.3);
    y = 0.55 + ((i * 0.37) % 1) * 3.5;
    order = 20 + (i % 7) * 0.5;
  } else if (i % 55 < 43) {                                // 图纸上沿：撕开往上飞的一圈
    x = Math.cos(a) * (1.45 + (i % 4) * 0.5);
    z = -4.6 - (i % 3) * 0.5;
    y = 3.2 + ((i * 0.29) % 1) * 1.15;
    order = 20 + (i % 5) * 0.4;
  } else {                                                 // 前景地面：落下来的碎纸
    x = Math.cos(a) * 2.0;
    z = 0.35 + (i % 4) * 0.5;
    y = 0.16 + ((i * 0.23) % 1) * 0.55;
    order = 8.4 + (i % 9) * 0.1;
  }
  const h = K.popup(K.rect(s, s * 0.74, y), fragPrint(fragCols[i % 5], i),
    { x, z, order, yaw: (i % 2 ? 1 : -1) * 0.14, edge: 0.02, res: 1.2, sway: 0.55 });
  frags.push(h); all.push(h);
}

// 后场：同一间车间
all.push(...wall(H, K, C, { z: -11.5, color: '#6f7579', windows: 4 }));
all.push(...gantry(H, K, C, -8.4, { half: 4.6, h: 4.2, order: 18 }));
all.push(frame(H, K, C, -9.0, { half: 3.2, h: 4.6, order: 47 }));
// 顶上的两道横梁：把画面上方那片空墙压住
[5.45, 6.55].forEach((y, i) => all.push(K.popup(K.rect(12, 0.22, y), print(C.steelDark, {
  marks: [{ type: 'line', size: 0.05, alpha: 0.35 }, { type: 'dot', size: 0.02, density: 0.6, alpha: 0.3 }],
  draw: ({ g, box }) => { g.fillStyle = P2.rgba(C.warm, 0.3); g.fillRect(box.x0, box.y0 + box.h * 0.22, box.w, box.h * 0.16); },
}), { x: 0, z: -9.8 + i * 0.6, order: 43, level: true, edge: 0.03, res: 0.7 })));
all.push(...pipeRack(H, K, C, -2.9, -9.6, { w: 2.4, h: 2.3, order: 20 }));
all.push(...pipeRack(H, K, C, 2.9, -9.6, { w: 2.4, h: 2.3, order: 20 }));
[-4.5, 4.5].forEach((x, i) => all.push(...machine(H, K, C, x, -8.2, {
  w: 1.3, h: 2.9 + i * 0.4, color: P2.shade(C.steel, i ? 0.16 : 0.04), order: 27,
})));
[-2.6, 2.6].forEach((x) => all.push(...lamp(H, K, C, x, -5.8, { y: 3.3, top: 5.8 })));

// 中景：六个工位，每人手里正接住一片
all.push(banner(H, K, C, -3.4, -7.0, C.red, 0.85, 22));
all.push(banner(H, K, C, 3.4, -7.2, C.blue, 0.8, 22));
const bench = [[-2.95, -5.2], [2.95, -5.3], [-3.1, -7.6], [3.1, -7.7], [-1.0, -5.3], [1.0, -5.4]];
bench.forEach(([x, z], i) => {
  all.push(crate(H, K, C, x, z, 0.86, 25));
  all.push(worker(H, K, C, x, z - 0.4, {
    cloth: ['#4a5b6b', '#7a6b54', '#8a7c60', '#3d5b78', '#5a5142', '#6a7a6a'][i],
    pose: i % 3 === 1 ? 'screw' : 'stand', scale: 0.96 + (i % 2) * 0.05,
    order: 12 + i, yaw: (i - 2.5) * 0.07,
  }));
  const sx = i % 2 ? -0.42 : 0.42;
  all.push(K.popup(K.rect(0.34, 0.26, 1.24), fragPrint(fragCols[(i + 1) % 5], i + 11),
    { x: x + sx, z: z - 0.05, order: 10.5, yaw: sx * 0.5, edge: 0.022, res: 0.9, sway: 0.4 }));
});
// 两侧工作台
all.push(...paperStack(H, K, C, -3.5, -3.4, { layers: 6, s: 0.92, order: 23 }));
all.push(...paperStack(H, K, C, 3.5, -3.6, { layers: 5, s: 0.86, order: 23 }));
all.push(...partsBin(H, K, C, -3.4, -2.2, { s: 0.8, order: 24 }));
all.push(...partsBin(H, K, C, 3.5, -2.4, { s: 0.76, order: 24 }));
all.push(crate(H, K, C, -4.6, -6.2, 0.7, 26), crate(H, K, C, 4.7, -6.3, 0.76, 26));

// 前景 filler：全部收进可见的底部三分之一，别落到框外
all.push(...scatter(H, K, C, 0, 1.1, { count: 18, spread: 1.75, order: 25, colors: [C.cream, C.gold, C.warm, C.paper, '#efe4cc', C.steel] }));
all.push(crate(H, K, C, -1.55, 1.4, 0.6, 26), crate(H, K, C, 1.6, 1.5, 0.62, 26));
all.push(crate(H, K, C, -1.25, 3.1, 0.55, 26), crate(H, K, C, 1.3, 3.2, 0.56, 26));
all.push(...paperStack(H, K, C, -1.72, 0.2, { layers: 4, s: 0.72, order: 24 }));
all.push(...paperStack(H, K, C, 1.76, 0.1, { layers: 4, s: 0.7, order: 24 }));
all.push(...partsBin(H, K, C, -0.92, 2.3, { s: 0.58, order: 24 }));
all.push(...partsBin(H, K, C, 0.96, 2.4, { s: 0.56, order: 24 }));
// 最近处再压一层：把最底那条空地面填掉
for (let i = 0; i < 9; i++) {
  const w = 0.24 + (i % 4) * 0.06;
  all.push(K.popup(K.rect(w, w * 0.6, 0.03 + (i % 2) * 0.02), print(fragCols[i % 5], {
    felt: 0.42, shade: 0.2, marks: [{ type: 'line', size: 0.06, alpha: 0.3 }],
  }), {
    x: (i % 3 - 1) * 0.95 + K.between(-0.12, 0.12),
    z: 3.4 + (i % 3) * 0.5 + K.between(-0.12, 0.12),
    yaw: K.between(-0.5, 0.5), order: 26, edge: 0.02, res: 0.9, level: true,
  }));
}

// 纸片轻轻飘：手一松就往上走半寸
const floaty = frags.filter((_, i) => i % 3 === 0).map((h) => ({ h, y: h.group.position.y, z: h.group.position.z }));
H.onStep((t) => floaty.forEach((f, i) => {
  f.h.group.position.y = f.y + 0.11 * Math.sin(t * 1.15 + i * 0.8);
  f.h.group.position.z = f.z + 0.06 * Math.cos(t * 0.8 + i);
  f.h.group.rotation.z = 0.03 * Math.sin(t * 0.9 + i * 1.7);
}));

foldAll(H, all, { at: 0.12, stagger: 0.006, openAt: 1.1 });
camera(H, {
  duration: 4.5,
  from: { azim: -0.2, pitchDeg: 20, dist: 23, target: [0, 1.6, -3.0] },
  to: { azim: 0.02, pitchDeg: 17.5, dist: 19.2, target: [0, 1.62, -2.7] },
  dips: [{ at: 0.5, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 525, wind: [0.86, 0.4] });
life.fallers({ count: 44, cut: 'confetti', colors: [C.cream, C.paper, C.warm], size: [0.05, 0.1], fall: [0.6, 1.0], land: 6 });
life.motes({ count: 36, colors: ['#f1dfb6', '#e9dcc0'], size: [0.02, 0.045], speed: [0.15, 0.4], height: [0.4, 3.4] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
