// 样板 06 · 1913 流水线：一列底盘朝镜头走来，工人守在两侧
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#7f7d74', groundDark: '#6c6a62', steel: '#8b949a', ink: '#3c3429', red: '#a84532' });
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -16, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 18, dist: 24, target: [0, 1.05, -4.5] } },
  testView: { dist: 23.8, target: [0, 1.05, -4.5] },
  focus: [0, 1.05, -4.5],
  lens: { greenDesat: 0.12, haze: '#4a4238', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.15, contrast: 1.16, saturation: 0.72, focusBand: 1.3, maxBlur: 3, aoTint: '#3a2a18' },
  light: { key: '#f8efd8', keyIntensity: 2.75, fill: '#7a6c56', fillIntensity: 0.95,
    leak: '#7a4e24', softness: 0.4 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -2.8, alpha: 0.26 },
  rope: { x: 0, w: 0.1, color: '#9a8a6a' },
  lines: [{ z: -12, color: C.warm, h: 0.08, alpha: 0.4 }, { z: -2, color: C.warm, h: 0.09, alpha: 0.45 }],
}));
const K = makeKit(H, 106);
const all = [];

all.push(...wall(H, K, C, { z: -15, color: '#7c7a72', windows: 4 }));
[-13.5, -9.5, -5.5].forEach((z, i) => {
  all.push(...gantry(H, K, C, z, { half: 4.6, h: 3.6, order: 48 - i * 2 }));
  all.push(...lamp(H, K, C, 0, z + 0.4, { y: 2.5, top: 3.2 }));
});
[-3.6, 3.6].forEach((x) => {
  [-13, -9, -5, -1].forEach((z, i) => all.push(...machine(H, K, C, x, z, {
    w: 1.3, h: 3 + (i % 2) * 0.5, color: P2.shade(C.steel, i % 2 ? 0.18 : 0.06), order: 28 + i,
  })));
});
[-11, -6.5, -2].forEach((z, i) => {
  all.push(...pipeRack(H, K, C, -2.8, z, { w: 2.2, h: 2.2, order: 22 - i }));
  all.push(...pipeRack(H, K, C, 2.8, z, { w: 2.2, h: 2.2, order: 22 - i }));
});
[-11, -6, -1].forEach((z, i) => {
  all.push(...gear(H, K, C, -2.6, z, { r: 0.44 + i * 0.05, y: 2.5, order: 20 - i }));
  all.push(...gear(H, K, C, 2.6, z, { r: 0.48 - i * 0.04, y: 2.7, order: 20 - i }));
});

const cars = [];
[-14, -11, -8, -5, -2, 1, 4].forEach((z, i) => {
  const batch = chassis(H, K, C, (i % 2 ? 0.14 : -0.14), z, {
    order: 34 - i, scale: 0.95 + (i % 2) * 0.06, group: 'cars', seed: 3700 + i,
  });
  cars.push(...batch); all.push(...batch);
});
const drivers = [];
[[-1.7, -12], [1.7, -10], [-1.7, -8], [1.7, -6], [-1.7, -4], [1.7, -2], [-1.7, 0], [1.7, 1.5]].forEach(([x, z], i) => {
  const w = worker(H, K, C, x, z, {
    cloth: ['#6a5c46', '#8a7c60', '#3d5b78', '#8d8269'][i % 4], pose: i % 3 === 2 ? 'screw' : 'stand',
    scale: 0.98 + (i % 3) * 0.05, order: 14 + i, yaw: (i % 2 ? -1 : 1) * 0.14, group: 'men',
  });
  all.push(w);
  if (i === 5) {
    const d = K.popup(K.rect(0.1, 0.32, 0.9), print(C.ink, { shade: 0.2 }),
      { x: x - 0.45, z, order: 11, group: 'driver', edge: 0.025 });
    drivers.push(d); all.push(d);
  }
});
[-12, -8, -4, 0].forEach((z, i) => {
  all.push(...partsBin(H, K, C, -2.6, z, { s: 0.78 + i * 0.03, order: 25 - i }));
  all.push(...partsBin(H, K, C, 2.6, z, { s: 0.74 + i * 0.04, order: 25 - i }));
});
all.push(...scatter(H, K, C, 0, -2, { count: 52, spread: 4.2, order: 26 }));
[-4.5, -11.5].forEach((z, i) => all.push(crate(H, K, C, -2.2 + i, z, 0.7 + i * 0.1, 26)));
all.push(banner(H, K, C, 3.0, -8, C.red, 0.85), banner(H, K, C, -3.0, -4, C.blue, 0.8));

const base = cars.map((h) => ({ h, z: h.group.position.z }));
H.onStep((t) => {
  const beat = 1.6, shift = (t / beat) * 4.5;
  for (const b of base) {
    const z = ((b.z + shift + 17) % 24) - 16;
    b.h.group.position.z = z;
  }
  const w = drivers.length ? Math.sin((t % beat) / beat * Math.PI) : 0;
  for (const d of drivers) d.group.rotation.z = -w * 0.42;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.15 });
camera(H, {
  duration: 6,
  from: { azim: -0.2, pitchDeg: 18, dist: 24, target: [0, 1.05, -4.5] },
  to: { azim: 0.06, pitchDeg: 20, dist: 18, target: [0, 1.15, -3.2] },
  dips: [{ at: 0.48, amount: 0.14, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 62, wind: [0.82, 0.45] });
life.fallers({ count: 52, cut: 'leaf', colors: [C.paper, C.warm, '#d8c8a8'], size: [0.07, 0.13], land: 6 });
life.puffs({ at: [{ object: all[0].group, offset: [0, 6.8, 0] }], perEmitter: 2, life: 5, rise: 0.4, size: [0.1, 0.2], colors: ['#e6dcc4'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
