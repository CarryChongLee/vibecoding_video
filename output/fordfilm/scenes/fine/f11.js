// 11 · 芝加哥屠宰场：吊轨把分割好的肉块送过去
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({ ground: '#9c9484', groundDark: '#847c6d', steel: '#7c828a', ink: '#372c20',
  red: '#9c4636', blue: '#4a5c68', cream: '#efe6cf' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 23, target: [0, 2.2, -2.6] } },
  testView: { dist: 22.7, target: [0, 2.2, -2.6] },
  focus: [0, 2.2, -2.6],
  lens: { greenDesat: 0.14, haze: '#463f36', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.16, saturation: 0.7, focusBand: 1.25, maxBlur: 3, aoTint: '#33241a' },
  light: { key: '#f4e6c8', keyIntensity: 2.7, fill: '#6d675c', fillIntensity: 0.96,
    leak: '#6f4526', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.6, alpha: 0.26 },
  lines: [{ z: -6.2, color: C.warm, h: 0.07, alpha: 0.34 }, { z: 1.4, color: C.warm, h: 0.06, alpha: 0.3 }],
}));
const K = makeKit(H, 311);
const all = [];

// 远景：砖墙、门架、管架、钢桌
all.push(...wall(H, K, C, { z: -11.8, color: '#7b6a58', windows: 3 }));
all.push(...gantry(H, K, C, -8.8, { half: 4.8, h: 4.4, order: 18 }));
[-3.2, 3.2].forEach((x, i) => {
  [-6.6, -5.0].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.25, h: 2.1 + j * 0.2, color: P2.shade(C.steel, 0.2), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.84, -8.2, { w: 2.0, h: 2.2, order: 21 }));
  all.push(...lamp(H, K, C, x * 0.9, -3.9, { y: 3.2, top: 5.2 }));
});

// 地标：一条吊轨，六副钩子挂着分割肉
const railPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -6.4, 4.06, 12.8, 0.24, 0.03);
  D.rect(g, -6.4, 0, 0.18, 4.3, 0.03);
  D.rect(g, 6.22, 0, 0.18, 4.3, 0.03);
  for (let x = -5.6; x < 6; x += 1.1) D.rect(g, x, 3.94, 0.08, 0.14, 0.02);
}, { w: 12.9, h: 4.4, res: 46, name: 'rail' });
const railPrint = print(P2.shade(C.steel, -0.1), {
  marks: [{ type: 'line', size: 0.05, alpha: 0.36 }, { type: 'dot', size: 0.028, density: 0.7, alpha: 0.3 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba('#6b4a2c', 0.22);
    for (let i = 0; i < 7; i++) P.g.fillRect(b.x0 + b.w * (0.08 + i * 0.13), b.y0 + b.h * 0.1, b.w * 0.014, b.h * (0.2 + (i % 3) * 0.16));
    P.g.fillStyle = P2.rgba(C.warm, 0.4);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.06, b.w, b.h * 0.016);
  },
});
const rail = K.popup(railPts, railPrint, { x: 0, z: -2.95, order: 10, edge: 0.035, res: 0.9, sway: 0 });
all.push(rail);

// 墙上的一行字：芝加哥
all.push(K.popup(K.rect(3.4, 1.05, 3.05), print('#4a4034', {
  light: 0.1, dark: -0.25, felt: 0.5,
  marks: [{ type: 'dot', size: 0.02, density: 0.6, alpha: 0.25 }],
  draw: (P) => {
    const b = P.box;
    P.g.strokeStyle = P2.rgba('#d8c9a8', 0.55); P.g.lineWidth = Math.max(2, b.w * 0.012);
    P.g.strokeRect(b.x0 + b.w * 0.05, b.y0 + b.h * 0.08, b.w * 0.9, b.h * 0.84);
    text(P, 'CHICAGO', b.x0 + b.w * 0.5, b.y0 + b.h * 0.52, 0.4, P2.rgba('#e6d8b8', 0.92), { align: 'center', baseline: 'middle' });
    text(P, 'UNION STOCK YARDS', b.x0 + b.w * 0.5, b.y0 + b.h * 0.2, 0.2, P2.rgba('#e0d2b0', 0.9), { align: 'center', baseline: 'middle' });
  },
}), { x: 0, z: -11.4, order: 19, edge: 0.04, res: 1, sway: 0 }));

const hookPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.035, 3.55, 0.07, 0.5, 0.02);
  D.rect(g, -0.05, 2.86, 0.1, 0.74, 0.03);
  D.poly(g, [[-0.05, 2.9], [0.35, 2.74], [0.37, 2.87], [0.02, 3.06]]);
}, { w: 0.9, h: 4.2, res: 70, name: 'hook' });
const hookPaint = print('#5d5344', { light: 0.18, dark: -0.3, marks: [{ type: 'dot', size: 0.03, density: 0.8 }] });

const meatPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.02, 2.8, 0.04, 0.4, 0.01);
  D.ell(g, 0, 2.2, 0.5, 0.66);
  D.poly(g, [[-0.4, 1.8], [0.4, 1.8], [0.28, 1.08], [0, 0.94], [-0.28, 1.08]]);
  D.ell(g, 0, 2.82, 0.13, 0.1);
}, { w: 1.15, h: 3.25, res: 64, name: 'cut' });
const meatPrint = print('#a87c6b', {
  light: 0.16, dark: -0.22, felt: 0.55,
  marks: [{ type: 'line', size: 0.05, alpha: 0.28 }],
  draw: (P) => {
    const b = P.box, g = P.g;
    g.strokeStyle = P2.rgba('#e3d6bd', 0.62); g.lineWidth = Math.max(1, b.w * 0.02);
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.moveTo(b.x0 + b.w * (0.24 + i * 0.12), b.y0 + b.h * 0.3);
      g.quadraticCurveTo(b.x0 + b.w * (0.36 + i * 0.1), b.y0 + b.h * 0.46, b.x0 + b.w * (0.3 + i * 0.1), b.y0 + b.h * 0.62);
      g.stroke();
    }
    g.fillStyle = P2.rgba('#e9deca', 0.85);
    g.fillRect(b.x0 + b.w * 0.16, b.y0 + b.h * 0.5, b.w * 0.68, b.h * 0.055);
    g.fillStyle = P2.rgba('#6f4a38', 0.5);
    g.beginPath(); g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * 0.08, Math.max(2, b.w * 0.045), 0, 7); g.fill();
  },
  shade: 0.3,
});

const hooks = [], cuts = [];
[-2.9, -1.74, -0.58, 0.58, 1.74, 2.9].forEach((x, i) => {
  const h = K.popup(hookPts, hookPaint, {
    x, z: -2.55, order: 34 - i * 0.1, edge: 0.025, res: 0.8, sway: 0,
  });
  const m = K.popup(meatPts, meatPrint, {
    x: x + 0.04, z: -2.4, order: 35 - i * 0.1, edge: 0.04, res: 0.9, sway: 0,
  });
  hooks.push(h); cuts.push(m);
  all.push(h, m);
});
const swing = hooks.map((h, i) => ({ h, m: cuts[i], ph: i * 0.9, x: h.group.position.x, mx: cuts[i].group.position.x }));

// 白围裙工人
all.push(worker(H, K, C, -2.2, -1.5, { cloth: '#dcd4c0', scale: 0.95, order: 15, yaw: 0.12 }));
all.push(worker(H, K, C, -1.0, -1.0, { cloth: '#e2dac6', pose: 'screw', scale: 1.0, order: 14, yaw: -0.1 }));
all.push(worker(H, K, C, 1.3, -1.2, { cloth: '#d5cdb8', scale: 0.92, order: 15.2, yaw: 0.15 }));
all.push(worker(H, K, C, 2.2, -1.7, { cloth: '#cfc7b2', pose: 'screw', scale: 1.02, order: 14.4, yaw: -0.12 }));
[[-1.9, -4.4], [1.9, -4.5]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: i ? '#b9b2a0' : '#d8d0bc', scale: 0.88, order: 17 + i, yaw: i ? -0.2 : 0.2,
})));

// 案台边的刀与木箱、纸堆、托盘
const cleaver = K.popup(P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.5, 0.42, 1.05, 0.62, 0.04);
  D.rect(g, 0.5, 0.7, 0.55, 0.13, 0.04);
  D.rect(g, 1.0, 0.62, 0.14, 0.28, 0.05);
}, { w: 1.9, h: 1.2, name: 'cleaver' }), print('#8d939a', {
  light: 0.24, dark: -0.26, marks: [{ type: 'line', size: 0.04, angle: 0, alpha: 0.3 }],
}), { x: -2.4, z: 0.5, order: 24, edge: 0.03, res: 0.8, solid: 0.2, yaw: 0.2 });
all.push(cleaver);
all.push(crate(H, K, C, -2.6, 1.5, 0.62, 24), crate(H, K, C, 2.5, 1.7, 0.58, 24));
all.push(...paperStack(H, K, C, 2.3, -0.4, { layers: 5, s: 0.8, order: 23, color: '#e6dcc4' }));
all.push(...paperStack(H, K, C, -1.7, 0.9, { layers: 4, s: 0.7, order: 23, color: '#e6dcc4' }));
all.push(...partsBin(H, K, C, -2.2, -0.2, { s: 0.7, order: 24, color: '#9aa0a6' }));
all.push(...partsBin(H, K, C, 1.2, 0.8, { s: 0.64, order: 24, color: '#9aa0a6' }));
all.push(...scatter(H, K, C, 0, 1.6, { count: 46, spread: 4.2, order: 25, colors: ['#d8c9a4', C.paper, C.cream, '#b9a67e', C.steel] }));

H.onStep((t) => {
  const shift = 0.34 * Math.max(0, t - 0.5);
  for (const s of swing) {
    s.h.group.position.x = s.x + shift;
    s.m.group.position.x = s.mx + shift;
    const a = 0.022 * Math.sin(t * 1.5 + s.ph);
    s.h.group.rotation.z = a;
    s.m.group.rotation.z = -a * 1.3;
  }
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.05 });
camera(H, {
  duration: 3.6,
  from: { azim: -0.15, pitchDeg: 16, dist: 23, target: [0, 2.2, -2.6] },
  to: { azim: 0.05, pitchDeg: 19, dist: 18.4, target: [0, 2.3, -3.0] },
  dips: [{ at: 0.5, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 311, wind: [0.76, 0.46] });
life.fallers({ count: 34, cut: 'flake', colors: [C.cream, C.paper, '#d5c8ab'], size: [0.06, 0.12], land: 4 });
life.puffs({ at: [{ object: rail.group, offset: [0, 4.6, 0] }], perEmitter: 2, life: 5, rise: 0.36, size: [0.12, 0.22], colors: ['#e4dac6'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
