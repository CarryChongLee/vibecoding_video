// 14 · 一张没有表情的脸：他站在流水线后面看着
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, belt, crate, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#8f918a', groundDark: '#7a7c75', steel: '#767f86', ink: '#33342c',
  red: '#9a4335', blue: '#3f5766', cream: '#efe7d2' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 20.5, target: [0, 1.9, -3.2] } },
  testView: { dist: 20.2, target: [0, 1.9, -3.2] },
  focus: [0, 1.9, -3.2],
  lens: { greenDesat: 0.16, haze: '#4b5049', hazeEnd: 54, hazeAmount: 0.12,
    exposure: 1.2, contrast: 1.16, saturation: 0.7, focusBand: 1.2, maxBlur: 3, aoTint: '#2e332d' },
  light: { key: '#f2ead4', keyIntensity: 2.75, fill: '#6f746a', fillIntensity: 1.0,
    leak: '#6d4a26', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -2.2, alpha: 0.28 },
  lines: [{ z: -5.6, color: C.warm, h: 0.06, alpha: 0.3 }, { z: 2.6, color: C.warm, h: 0.08, alpha: 0.4 }],
}));
const K = makeKit(H, 314);
const all = [];

// 远景与两侧设备
all.push(...wall(H, K, C, { z: -11.4, color: '#7f847b', windows: 5 }));
all.push(...gantry(H, K, C, -8.6, { half: 4.9, h: 4.4, order: 18 }));
[-3.4, 3.4].forEach((x, i) => {
  [-5.4, -3.6].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.2, h: 2.7 + j * 0.4, color: P2.shade(C.steel, j % 2 ? 0.16 : 0.02), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.8, -7.4, { w: 2.2, h: 2.2, order: 21, color: '#6d747a' }));
  all.push(...machine(H, K, C, x * 0.74, -6.2, { w: 0.95, h: 1.8, color: P2.shade(C.steel, 0.2), order: 20 }));
  all.push(crate(H, K, C, x * 0.74, -4.9, 0.6, 20.5));
  all.push(...lamp(H, K, C, x * 0.86, -2.9, { y: 3.4, top: 5.4 }));
});

// 地标：福特的纸人半身像，正面无表情
const bossW = 2.6, bossH = 3.4;
const [bossPts, bossPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#4a544c');
  D.poly(g, [[-1.2, 0], [1.2, 0], [1.0, 1.92], [0.52, 2.2], [-0.52, 2.2], [-1.0, 1.92]]);
  // 西装细条纹：让大片"绿板"读成布料
  g.fillStyle = ink('#3c483f', 'print');
  for (let x = -1.02; x <= 1.02; x += 0.17) D.rect(g, x, 0.05, 0.032, 1.92, 0.01);
  g.fillStyle = ink('#5c6a60', 'print');
  for (let x = -0.94; x <= 0.94; x += 0.34) D.rect(g, x, 0.05, 0.018, 1.9, 0.01);
  // 衬衫、领带、翻领
  g.fillStyle = ink('#e8dfc8');
  D.poly(g, [[-0.42, 2.06], [0.42, 2.06], [0.24, 1.24], [-0.24, 1.24]]);
  g.fillStyle = ink('#8d3d2c');
  D.poly(g, [[-0.11, 2.02], [0.11, 2.02], [0.15, 1.32], [0, 1.12], [-0.15, 1.32]]);
  g.fillStyle = ink('#5b675c');
  D.poly(g, [[-1.0, 1.9], [-0.4, 2.06], [-0.14, 1.5], [-0.26, 1.16], [-0.72, 1.32]]);
  D.poly(g, [[1.0, 1.9], [0.4, 2.06], [0.14, 1.5], [0.26, 1.16], [0.72, 1.32]]);
  // 口袋巾与纽扣
  g.fillStyle = ink('#f2e9d4');
  D.poly(g, [[-0.92, 1.3], [-0.66, 1.3], [-0.7, 1.5], [-0.86, 1.44]]);
  g.fillStyle = ink('#cbb98d', 'print');
  for (let i = 0; i < 3; i++) D.ell(g, 0.26, 1.12 - i * 0.26, 0.045, 0.045);
  // 口袋巾下的胸袋线
  g.fillStyle = ink('#39443d', 'print');
  D.rect(g, -0.95, 1.26, 0.36, 0.026, 0.01);
  // 腰带与表链：把大块衣料分成几段，读成穿衣服的人
  g.fillStyle = ink('#333d36');
  D.rect(g, -1.06, 0.62, 2.12, 0.16, 0.02);
  g.fillStyle = ink('#b39a63', 'print');
  D.rect(g, -0.1, 0.655, 0.2, 0.1, 0.02);
  g.fillStyle = ink('#c9b98f', 'print');
  for (let i = 0; i < 5; i++) D.ell(g, -0.62 + i * 0.1, 1.28, 0.028, 0.028);
  g.fillStyle = ink('#3d473f');
  D.poly(g, [[-0.5, 2.1], [-0.06, 1.2], [-0.16, 2.2]]);
  D.poly(g, [[0.5, 2.1], [0.06, 1.2], [0.16, 2.2]]);
  g.fillStyle = ink('#dfc9a2'); D.rect(g, -0.19, 2.0, 0.38, 0.55, 0.05);
  g.fillStyle = ink('#e7dcc2'); D.poly(g, [[-0.34, 1.94], [0.34, 1.94], [0.3, 2.34], [0, 2.5], [-0.3, 2.34]]);
  g.fillStyle = ink('#2f3630'); D.poly(g, [[-0.09, 2.02], [0.09, 2.02], [0.06, 1.36], [-0.06, 1.36]]);
  g.fillStyle = ink('#d9bd97'); D.ell(g, 0, 2.74, 0.44, 0.5);
  g.fillStyle = ink('#c9ab84'); D.ell(g, -0.44, 2.72, 0.09, 0.13); D.ell(g, 0.44, 2.72, 0.09, 0.13);
  g.fillStyle = ink('#8d8676'); D.poly(g, [[-0.44, 2.96], [0.44, 2.96], [0.36, 3.14], [-0.36, 3.14]]);
  g.fillStyle = ink('#7d7668', 'print'); D.rect(g, -0.2, 2.9, 0.4, 0.02, 0.01);
  g.fillStyle = ink('#3a2f24', 'print');
  D.rect(g, -0.27, 2.85, 0.15, 0.028, 0.01);
  D.rect(g, 0.12, 2.85, 0.15, 0.028, 0.01);
  D.ell(g, -0.19, 2.77, 0.032, 0.026); D.ell(g, 0.19, 2.77, 0.032, 0.026);
  D.rect(g, -0.03, 2.66, 0.06, 0.09, 0.01);
  D.rect(g, -0.13, 2.52, 0.26, 0.026, 0.01);
}, { w: bossW, h: bossH, name: 'boss' });
const boss = H.popup(bossPts, bossPaint, {
  x: -0.55, z: -5.2, yaw: -0.1, scale: 1.3, order: 12, sway: 0.12, solid: 0.5, edge: 0.045,
});
all.push(boss);

// 前景：传送带与经过的底盘
all.push(belt(H, K, C, 1.0, 18));
const cars = [];
[-6.0, -2.4, 1.2].forEach((x, i) => {
  const batch = chassis(H, K, C, x, 0.62, { order: 33 - i, scale: 0.96 + (i % 2) * 0.05, seed: 4000 + i });
  cars.push(...batch); all.push(...batch);
});
const lineBase = cars.map((h) => ({ h, x: h.group.position.x }));

// 线上的工人，背向镜头面向产线
[[-2.3, -1.4], [2.2, -1.2], [2.6, 0.2], [-2.2, 0.6]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: ['#6a5c46', '#3d5b78', '#8a7c60', '#5a5142'][i], pose: i === 1 ? 'screw' : 'stand',
  scale: 0.94 + (i % 2) * 0.05, order: 13 + i * 0.1, yaw: (i % 2 ? -0.5 : 0.5),
})));

all.push(crate(H, K, C, -2.6, 2.6, 0.62, 24), crate(H, K, C, 2.4, 3.0, 0.58, 24));
all.push(...paperStack(H, K, C, -2.2, -2.6, { layers: 5, s: 0.78, order: 23 }));
all.push(...partsBin(H, K, C, 2.1, -3.4, { s: 0.7, order: 24 }));
all.push(...partsBin(H, K, C, -1.8, 2.0, { s: 0.64, order: 24 }));
all.push(...scatter(H, K, C, 0, 2.3, { count: 44, spread: 4.2, order: 25 }));

H.onStep((t) => {
  const shift = 1.9 * Math.max(0, t - 0.4);
  for (const b of lineBase) b.h.group.position.x = b.x + shift;
  boss.group.rotation.z = 0.004 * Math.sin(t * 0.9);
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.05 });
camera(H, {
  duration: 3.0,
  from: { azim: -0.15, pitchDeg: 16, dist: 20.5, target: [0, 1.9, -3.2] },
  to: { azim: 0.02, pitchDeg: 17, dist: 19.6, target: [-0.1, 2.05, -3.7] },
  dips: [{ at: 0.5, amount: 0.1, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 314, wind: [0.74, 0.4] });
life.fallers({ count: 34, cut: 'leaf', colors: [C.paper, '#d5ccb4'], size: [0.06, 0.12], land: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
