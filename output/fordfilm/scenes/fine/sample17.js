// 样板 17 · 十九年，一千五百多万辆：车阵纵深与规模化
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#7d7b72', groundDark: '#69675f', steel: '#90999e', ink: '#3a3227', red: '#9f4130' });
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -18, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 19, dist: 24, target: [0, 1.05, -5] } },
  testView: { dist: 23.8, target: [0, 1.05, -5] },
  focus: [0, 1.05, -5],
  lens: { greenDesat: 0.12, haze: '#4a4238', hazeEnd: 60, hazeAmount: 0.1,
    exposure: 1.14, contrast: 1.15, saturation: 0.7, focusBand: 1.3, maxBlur: 3, aoTint: '#3a2a18' },
  light: { key: '#f8efd8', keyIntensity: 2.7, fill: '#7a6c56', fillIntensity: 0.92,
    leak: '#7a4e24', softness: 0.42 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -3.5, alpha: 0.24 },
  rope: { x: -2.6, w: 0.1, color: '#9a8a6a' },
  lines: [{ z: -12, color: C.warm, h: 0.08, alpha: 0.4 }, { z: -4, color: C.warm, h: 0.09, alpha: 0.45 }],
}));
const K = makeKit(H, 117);
const all = [];

all.push(...wall(H, K, C, { z: -17, color: '#777b7d', windows: 5 }));
[-14.5, -9.5, -4.5].forEach((z, i) => {
  all.push(...gantry(H, K, C, z, { half: 4.8, h: 4.2, order: 48 - i * 2 }));
  all.push(...lamp(H, K, C, 0, z + 0.5, { y: 2.9, top: 4.3 }));
});
[-3.6, 3.6].forEach((x) => {
  [-14, -10, -6, -2].forEach((z, i) => all.push(...machine(H, K, C, x, z, {
    w: 1.25, h: 2.9 + (i % 2) * 0.6, color: P2.shade(C.steel, (i % 2) ? 0.18 : 0.06), order: 28 + i,
  })));
});
[-12, -6].forEach((z, i) => {
  all.push(...pipeRack(H, K, C, -2.8, z, { w: 2.2, h: 2.3, order: 22 - i }));
  all.push(...pipeRack(H, K, C, 2.8, z, { w: 2.2, h: 2.3, order: 22 - i }));
  all.push(...gear(H, K, C, -2.6, z, { r: 0.46 + i * 0.06, y: 2.6, order: 20 - i }));
  all.push(...gear(H, K, C, 2.6, z, { r: 0.5 - i * 0.04, y: 2.8, order: 20 - i }));
});

const cars = [];
[-15, -12, -9, -6, -3, 0, 3, 6].forEach((z, i) => {
  const batch = chassis(H, K, C, i % 2 ? 0.24 : -0.24, z, {
    order: 34 - i, scale: 0.98 + (i % 2) * 0.05, group: 'cars', seed: 3800 + i,
  });
  cars.push(...batch); all.push(...batch);
});
[-13, -9, -5, -1].forEach((z, i) => {
  all.push(worker(H, K, C, i % 2 ? 1.7 : -1.7, z, {
    cloth: ['#6a5c46', '#8a7c60', '#3d5b78', '#8d8269'][i], pose: i === 1 ? 'screw' : 'stand',
    scale: 0.96 + (i % 2) * 0.05, order: 14 + i, yaw: (i - 1.5) * 0.12,
  }));
  all.push(worker(H, K, C, i % 2 ? -2.0 : 2.0, z - 1.2, {
    cloth: ['#5a5142', '#a89e8a', '#6a5c46', '#3d5b78'][i], pose: i === 2 ? 'screw' : 'stand',
    scale: 0.88, order: 15 + i, yaw: (i - 1.5) * -0.1,
  }));
});
const sign = K.popup(K.rect(2.8, 1.75, 1.7), print(C.cream, {
  marks: [{ type: 'dot', size: 0.02, density: 0.8 }],
  draw: (P) => {
    const b = P.box; P.g.fillStyle = P2.rgba(C.red, 0.75);
    for (let i = 0; i < 15; i++) P.g.fillRect(b.x0 + b.w * (0.08 + (i % 5) * 0.18), b.y0 + b.h * (0.3 + Math.floor(i / 5) * 0.18), b.w * 0.1, b.h * 0.08);
    P.g.fillStyle = P2.rgba(C.ink, 0.5); P.g.fillRect(b.x0, b.y0 + b.h * 0.07, b.w, b.h * 0.05);
    P.g.font = `bold ${Math.max(10, b.w * 0.12)}px sans-serif`;
    P.g.fillStyle = P2.rgba(C.ink, 0.55);
    P.g.fillText('一千五百万辆', b.x0 + b.w * 0.08, b.y0 + b.h * 0.9);
  },
}), { x: 0, z: -16.2, order: 20, edge: 0.045, res: 1.3, solid: 0.4 });
all.push(sign);
[-3.4, 3.4].forEach((x, i) => {
  all.push(banner(H, K, C, x, -9.5 + i * 2, i ? C.blue : C.red, 0.9));
  all.push(crate(H, K, C, x * 0.8, -5, 0.8, 25));
  all.push(...partsBin(H, K, C, x * 0.76, -2.2, { s: 0.8, order: 24 }));
});
all.push(...scatter(H, K, C, 0, -2, { count: 54, spread: 4.4, order: 26 }));

const base = cars.map((h) => ({ h, z: h.group.position.z }));
H.onStep((t) => {
  const shift = (t / 2.2) * 4.5;
  for (const b of base) b.h.group.position.z = ((b.z + shift + 19) % 26) - 18;
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.2 });
camera(H, {
  duration: 4.5,
  from: { azim: -0.18, pitchDeg: 19, dist: 24, target: [0, 1.05, -5] },
  to: { azim: 0.08, pitchDeg: 21, dist: 18, target: [0, 1.2, -3.6] },
  dips: [{ at: 0.52, amount: 0.12, width: 0.09 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 118, wind: [0.8, 0.42] });
life.fallers({ count: 48, cut: 'leaf', colors: [C.paper, C.warm], size: [0.07, 0.13], land: 5 });
life.puffs({ at: [{ object: all[0].group, offset: [0, 6.6, 0] }], perEmitter: 2, life: 5, rise: 0.38, size: [0.1, 0.18], colors: ['#e2d8c0'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
