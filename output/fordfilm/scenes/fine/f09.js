// 09 · 一根绳子：工人站成一排不动，绳子把底盘从他们面前拖过去
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, crate, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#a8a394', groundDark: '#918c7d', steel: '#78828a', ink: '#3a3126', red: '#a84532' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 17, dist: 23, target: [0, 1.05, -1.8] } },
  testView: { dist: 22.8, target: [0, 1.05, -1.8] },
  focus: [0, 1.05, -1.8],
  lens: { greenDesat: 0.11, haze: '#4c4438', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.13, contrast: 1.16, saturation: 0.74, focusBand: 1.25, maxBlur: 3, aoTint: '#3b2b1a' },
  light: { key: '#f6e8cc', keyIntensity: 2.7, fill: '#736757', fillIntensity: 0.94,
    leak: '#7a4e24', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.2, alpha: 0.3 },
  lines: [
    { z: 1.05, color: '#8d7f62', h: 0.045, alpha: 0.5 },
    { z: -4.6, color: C.warm, h: 0.08, alpha: 0.4 },
    { z: 3.2, color: C.warm, h: 0.06, alpha: 0.28 },
  ],
}));
const K = makeKit(H, 309);
const all = [];

// 远景：墙、门架、成排机器与管架
all.push(...wall(H, K, C, { z: -12.4, color: '#77787a', windows: 5 }));
all.push(...gantry(H, K, C, -9.2, { half: 4.6, h: 4.2, order: 18 }));
all.push(...gantry(H, K, C, -5.8, { half: 4.4, h: 3.7, order: 17 }));
[-3.3, 3.3].forEach((x, i) => {
  [-8.6, -6.2].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.2, h: 2.7 + j * 0.5, color: P2.shade(C.steel, j % 2 ? 0.16 : 0.04), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.82, -9.8, { w: 2.1, h: 2.1, order: 21 }));
  all.push(...lamp(H, K, C, x * 0.88, -4.8, { y: 3.3, top: 5.3 }));
  all.push(...gear(H, K, C, x * 0.74, -7.4, { r: 0.42 + i * 0.05, y: 2.3, order: 20 }));
});

// 地标：一根绷紧的绳子 + 右端的绕绳盘
const ropePts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -9.2, 0.34, 18.4, 0.09, 0.04);
  for (let x = -8.6; x <= 8.7; x += 1.15) D.rect(g, x - 0.1, 0.14, 0.2, 0.48, 0.04);
}, { w: 18.6, h: 0.7, res: 100, name: 'rope' });
const ropePaint = print('#8d7f62', {
  light: 0.1, dark: -0.26, felt: 0.62,
  marks: [{ type: 'dot', size: 0.02, density: 0.9, alpha: 0.34 }],
  draw: (P) => {
    const b = P.box;
    P.g.strokeStyle = P2.rgba('#5d4f36', 0.55);
    P.g.lineWidth = Math.max(1, b.h * 0.24);
    for (let x = b.x0 + b.w * 0.012; x < b.x1; x += b.w * 0.028) {
      P.g.beginPath(); P.g.moveTo(x, b.y0 + b.h * 0.24); P.g.lineTo(x + b.h * 0.8, b.y0 + b.h * 0.78); P.g.stroke();
    }
  },
});
const rope = K.popup(ropePts, ropePaint, { x: 0, z: 1.05, order: 32, edge: 0.02, res: 0.9, sway: 0 });
all.push(rope);
all.push(...gear(H, K, C, 6.1, 0.6, { r: 1.15, y: 1.2, order: 24, color: '#8b7a5c' }));
all.push(crate(H, K, C, 6.1, 1.5, 0.55, 23), crate(H, K, C, 5.2, 1.9, 0.48, 23));

// 绳结挂钩：绳与底盘之间的拖拽件
const hitchPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.05, 0, 0.1, 0.62, 0.02);
  D.ell(g, 0, 0.7, 0.13, 0.13);
  D.rect(g, -0.18, 0, 0.36, 0.06, 0.02);
}, { w: 0.44, h: 0.86, name: 'hitch' });
const hitchPaint = print('#6d6555', { marks: [{ type: 'dot', size: 0.03, density: 0.8 }] });
const hitches = [];
[-5.3, -1.8, 1.7, 5.2].forEach((x, i) => {
  const h = K.popup(hitchPts, hitchPaint, { x, z: 0.62, order: 31 - i * 0.01, edge: 0.02, res: 0.7, sway: 0.05 });
  hitches.push({ h, x });
  all.push(h);
});

// 一串底盘：被绳子拖着从工人面前横移
const cars = [];
[[-5.3, 0.99], [-1.8, 1.02], [1.7, 0.97], [5.2, 1.0]].forEach(([x, s], i) => {
  const batch = chassis(H, K, C, x, -0.3, { order: 34 - i, scale: s, seed: 3900 + i });
  cars.push(...batch); all.push(...batch);
});

// 站成一排、一动不动的工人
const cloths = ['#6a5c46', '#8a7c60', '#3d5b78', '#8d8269', '#5a5142', '#7a6b54'];
[-2.2, -1.1, 0, 1.1, 2.2].forEach((x, i) => {
  all.push(worker(H, K, C, x, -3.15, {
    cloth: cloths[i], pose: 'stand', scale: 0.98 + (i % 3) * 0.04,
    order: 12 + i * 0.1, yaw: (i - 2) * 0.06,
  }));
});
[[-3.3, -4.7], [3.3, -4.5]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: i ? '#4b5c6e' : '#7a6b54', pose: 'stand', scale: 0.92, order: 18 + i, yaw: i ? -0.2 : 0.2,
})));

// 地面散件与两侧堆料
all.push(...paperStack(H, K, C, -2.9, -2.0, { layers: 5, s: 0.9, order: 22 }));
all.push(...paperStack(H, K, C, 2.7, -2.2, { layers: 4, s: 0.8, order: 22 }));
all.push(...partsBin(H, K, C, -3.0, -1.2, { s: 0.78, order: 24 }));
all.push(...partsBin(H, K, C, 3.0, -1.4, { s: 0.72, order: 24 }));
all.push(crate(H, K, C, -3.2, 2.5, 0.72, 25), crate(H, K, C, 3.1, 2.7, 0.66, 25));
all.push(...scatter(H, K, C, 0, 1.9, { count: 40, spread: 4.4, order: 26 }));
all.push(...scatter(H, K, C, -2.4, -0.4, { count: 8, spread: 1.0, order: 27, colors: [C.steel, C.steelDark, C.warm] }));

const dragBase = cars.map((h) => ({ h, x: h.group.position.x }));
H.onStep((t) => {
  const shift = 1.15 * Math.max(0, t - 0.55);
  for (const b of dragBase) b.h.group.position.x = b.x + shift;
  for (const b of hitches) b.h.group.position.x = b.x + shift;
  rope.group.rotation.z = 0.0025 * Math.sin(t * 12);
});

foldAll(H, all, { at: 0.12, stagger: 0.006, openAt: 1.1 });
camera(H, {
  duration: 4.2,
  from: { azim: -0.16, pitchDeg: 17, dist: 23, target: [0, 1.05, -1.8] },
  to: { azim: 0.04, pitchDeg: 20, dist: 18.2, target: [0, 1.15, -0.4] },
  dips: [{ at: 0.5, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 309, wind: [0.8, 0.4] });
life.fallers({ count: 44, cut: 'leaf', colors: [C.paper, C.warm, '#d8c8a8'], size: [0.07, 0.13], land: 5 });
life.puffs({ at: [{ object: all[0].group, offset: [0, 7.2, 0] }], perEmitter: 2, life: 5, rise: 0.4, size: [0.1, 0.18], colors: ['#e6dcc4'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
