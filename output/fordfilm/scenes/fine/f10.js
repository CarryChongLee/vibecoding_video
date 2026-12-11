// 10 · 巨大纸钟：十二个半小时，压成九十三分钟
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({ ground: '#a29a87', groundDark: '#8b8472', steel: '#79808a', ink: '#3a2f22', red: '#a84532', warm: '#d9b878' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 23, target: [0, 2.3, -4.0] } },
  testView: { dist: 22.6, target: [0, 2.3, -4.0] },
  focus: [0, 2.4, -4.0],
  lens: { greenDesat: 0.1, haze: '#4a4136', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.14, contrast: 1.17, saturation: 0.76, focusBand: 1.3, maxBlur: 3, aoTint: '#3c2b18' },
  light: { key: '#f7e9ca', keyIntensity: 2.75, fill: '#756a58', fillIntensity: 0.94,
    leak: '#7c4f24', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -2.6, alpha: 0.3 },
  lines: [{ z: -7.4, color: C.warm, h: 0.08, alpha: 0.4 }, { z: 1.6, color: C.warm, h: 0.08, alpha: 0.42 }],
}));
const K = makeKit(H, 310);
const all = [];

// 远景
all.push(...wall(H, K, C, { z: -12.2, color: '#7a766d', windows: 4 }));
all.push(...gantry(H, K, C, -9.4, { half: 4.8, h: 4.6, order: 18 }));
[-2.8, 2.8].forEach((x, i) => {
  [-8.8, -6.9].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.1, h: 2.5 + j * 0.4, color: P2.shade(C.steel, j % 2 ? 0.14 : 0.02), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.9, -10.1, { w: 2.0, h: 2.0, order: 21 }));
  all.push(...partsBin(H, K, C, x * 0.82, -7.6, { s: 0.85, order: 20 }));
  all.push(...lamp(H, K, C, x * 0.94, -5.0, { y: 3.4, top: 5.4 }));
});

// 地标：巨大钟面（半径按帧宽收：直径 ≤3.3，顶部留足余量）
const DIAL = { x: 0, z: -5.2, cy: 2.15, r: 1.62 };
const dialPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.ell(g, 0, DIAL.cy, DIAL.r, DIAL.r);
  D.rect(g, -0.62, 0, 1.24, 0.4, 0.06);
  D.rect(g, -1.0, 0, 2.0, 0.15, 0.04);
}, { w: 3.5, h: DIAL.cy + DIAL.r + 0.2, res: 62, name: 'clockface' });
const facePrint = (P) => {
  const b = P.box, g = P.g;
  const cx = b.x0 + b.w * 0.5, cy = b.y0 + DIAL.cy, R = DIAL.r;
  P.gradient(P2.shade('#f3e9ce', 0.1), P2.shade('#dcc8a0', -0.04), 0.42);
  P.felt(0.7);
  P.marks('dot', { color: P2.rgba(C.ink, 0.7), alpha: 0.08, size: 0.02, density: 0.9 });
  P.draw(() => {
    g.strokeStyle = P2.rgba('#6b5330', 0.9); g.lineWidth = R * 0.055;
    g.beginPath(); g.arc(cx, cy, R * 0.975, 0, 7); g.stroke();
    g.strokeStyle = P2.rgba('#8d6f46', 0.8); g.lineWidth = R * 0.022;
    g.beginPath(); g.arc(cx, cy, R * 0.86, 0, 7); g.stroke();
    g.strokeStyle = P2.rgba(C.ink, 0.7);
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
      const r0 = R * (big ? 0.70 : 0.76), r1 = R * 0.91;
      g.lineWidth = R * (big ? 0.028 : 0.011);
      g.beginPath();
      g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0);
      g.lineTo(cx + Math.sin(a) * r1, cy - Math.cos(a) * r1);
      g.stroke();
    }
    // 数字按钟面半径给字号（贴图单位 = 世界单位，不是像素）
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, n = i === 0 ? 12 : i;
      text(P, String(n), cx + Math.sin(a) * R * 0.585, cy + Math.cos(a) * R * 0.585, R * 0.2, P2.rgba(C.ink, 0.86), { align: 'center', baseline: 'middle' });
    }
    text(P, 'TIME · 1914', cx, cy - R * 0.3, R * 0.105, P2.rgba(C.red, 0.8), { align: 'center', baseline: 'middle' });
    g.fillStyle = P2.rgba('#7c6a44', 0.5);
    g.beginPath(); g.arc(cx, cy, R * 0.045, 0, 7); g.fill();
  });
  P.innerShade(P2.shade('#c9b184', -0.55), { alpha: 0.38, blurPx: 9 });
};
const dial = K.popup(dialPts, facePrint, { x: DIAL.x, z: DIAL.z, order: 12, edge: 0.05, res: 1.1, solid: 0, sway: 0 });
all.push(dial);

// 两根指针：画在钟心高度上，绕钟心转动（折起时是整张纸片，立起后即插在轴心）
const hand = (len, wide, col, order) => {
  const cy = DIAL.cy;
  const pts = P2.roughen([
    [-wide * 0.5, cy], [-wide * 0.3, cy + len * 0.14], [-wide * 0.17, cy + len * 0.84],
    [0, cy + len], [wide * 0.17, cy + len * 0.84], [wide * 0.3, cy + len * 0.14], [wide * 0.5, cy],
  ], K.rnd, { amp: 0.003 });
  return K.popup(pts, print(col, {
    light: 0.16, dark: -0.2, felt: 0.5,
    marks: [{ type: 'line', size: 0.04, alpha: 0.3 }],
  }), { x: DIAL.x, z: DIAL.z + 0.14, order, edge: 0.03, res: 0.9, sway: 0 });
};
const minuteHand = hand(1.42, 0.13, '#8e3f2c', 13);
const hourHand = hand(0.98, 0.2, '#4b4132', 14);
all.push(minuteHand, hourHand);
const setHand = (h, theta) => {
  h.group.rotation.z = theta;
  h.group.position.x = DIAL.x + DIAL.cy * Math.sin(theta);
  h.group.position.y = 0.02 + DIAL.cy * (1 - Math.cos(theta));
};

const hub = K.popup(P2.shape.fromDrawing((g) => {
  const D = P2.draw2;
  D.ell(g, 0, DIAL.cy + 0.02, 0.13, 0.13);
}, { w: 0.34, h: DIAL.cy + 0.25, name: 'hub' }), print('#5c4b32', {
  light: 0.2, dark: -0.3, marks: [{ type: 'dot', size: 0.03, density: 0.9 }],
}), { x: DIAL.x, z: DIAL.z + 0.2, order: 15, edge: 0.02, res: 0.6, sway: 0 });
all.push(hub);

// 数字牌：12.5 h → 93 min，右牌稍后升起
const platePrint = (big, small, col) => (P) => {
  const b = P.box, g = P.g;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.16), 0.44);
  P.felt(0.6);
  P.marks('dot', { color: P2.shade(col, -0.5), alpha: 0.3, size: 0.02, density: 0.8 });
  P.draw(() => {
    g.fillStyle = P2.rgba(C.red, 0.75);
    g.fillRect(b.x0, b.y0, b.w, b.h * 0.055);
    g.fillStyle = P2.rgba(C.cream, 0.8);
    g.fillRect(b.x0, b.y0 + b.h * 0.058, b.w, b.h * 0.02);
    text(P, big, b.x0 + b.w * 0.5, b.y0 + b.h * 0.72, b.w * 0.2, P2.rgba(C.cream, 0.96), { align: 'center', baseline: 'middle' });
    text(P, small, b.x0 + b.w * 0.5, b.y0 + b.h * 0.47, b.w * 0.12, P2.rgba(C.cream, 0.92), { align: 'center', baseline: 'middle' });
  });
  P.innerShade(P2.shade(col, -0.66), { alpha: 0.4, blurPx: 7 });
};
const post = (x, z, order) => K.popup(K.rect(0.12, 1.8), print(C.steelDark, {
  marks: [{ type: 'line', size: 0.05, alpha: 0.35 }],
}), { x, z, order, edge: 0.025, res: 0.6, sway: 0 });
const plateA = K.popup(K.rect(1.5, 0.98, 1.45), platePrint('12.5 h', '旧法 · 一天', '#4c5c66'),
  { x: -1.35, z: -3.4, order: 11, edge: 0.04, res: 1.2, solid: 0.3, sway: 0.1 });
const plateB = K.popup(K.rect(1.5, 0.98, 1.45), platePrint('93 min', '新线 · 一天', C.red),
  { x: 1.35, z: -3.55, order: 11.5, edge: 0.04, res: 1.2, solid: 0.3, sway: 0.1 });
all.push(post(-2.0, -3.35, 10), post(-0.7, -3.35, 10), post(0.7, -3.5, 10), post(2.0, -3.5, 10), plateA);

const arrow = K.popup(P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.11, 0.95, 0.22, 1.15, 0.05);
  D.poly(g, [[-0.46, 1.18], [0.46, 1.18], [0, 0.46]]);
}, { w: 1.1, h: 2.1, name: 'arrow' }), print(C.warm, {
  light: 0.2, dark: -0.24, marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
}), { x: 0, z: -2.5, order: 16, edge: 0.03, res: 0.7, sway: 0.12 });
all.push(arrow);

// 地面：木箱、纸堆、零件盘、散件
all.push(crate(H, K, C, -2.3, -1.7, 0.62, 23), crate(H, K, C, 2.4, -1.5, 0.58, 23));
all.push(...paperStack(H, K, C, -2.4, -0.7, { layers: 5, s: 0.8, order: 23 }));
all.push(...partsBin(H, K, C, 2.4, -0.4, { s: 0.7, order: 24 }));
all.push(...scatter(H, K, C, 0, 1.5, { count: 40, spread: 4.4, order: 25 }));
all.push(...scatter(H, K, C, -1.2, 0.6, { count: 8, spread: 1.3, order: 26, colors: [C.steel, C.warm, C.paper] }));

// 抬头看钟的工人
[[-1.9, -1.6], [-0.7, -2.1], [0.8, -2.05], [1.9, -1.7]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: ['#6a5c46', '#3d5b78', '#8a7c60', '#5a5142'][i], pose: 'stand',
  scale: 0.9 + (i % 2) * 0.05, order: 17 + i * 0.1, yaw: (i - 1.5) * 0.06,
})));

H.cue(2.45, () => H.fold(plateB, true));
H.onStep((t) => {
  const u = Math.min(1, Math.max(0, (t - 1.25) / 1.15));
  const e = 1 - (1 - u) * (1 - u);
  const a = e * (Math.PI * 3 + 0.55);
  setHand(minuteHand, a);
  setHand(hourHand, a * 0.09 + 0.35);
  plateA.group.rotation.z = 0.012 * Math.sin(t * 1.6);
  arrow.group.position.y = 0.02 + 0.05 * Math.sin(t * 2.2);
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.0 });
camera(H, {
  duration: 3.8,
  from: { azim: -0.14, pitchDeg: 15, dist: 23, target: [0, 2.3, -4.0] },
  to: { azim: 0.05, pitchDeg: 17, dist: 19.9, target: [0, 2.2, -4.3] },
  dips: [{ at: 0.52, amount: 0.1, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 310, wind: [0.78, 0.42] });
life.fallers({ count: 38, cut: 'flake', colors: [C.paper, C.cream, C.warm], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
