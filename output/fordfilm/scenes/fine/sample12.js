// 样板 12 · 招工数字：一万四千人要走，五万多人来应聘
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, paperStack, partsBin, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#8a8578', groundDark: '#787469', steel: '#6f7780', ink: '#3b3024', red: '#9d4132' });
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -16, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 14, dist: 24, target: [0, 1.15, -5] } },
  testView: { dist: 23.8, target: [0, 1.15, -5] },
  focus: [0, 1.15, -5],
  lens: { greenDesat: 0.1, haze: '#4a4238', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.16, contrast: 1.14, saturation: 0.72, focusBand: 1.3, maxBlur: 3, aoTint: '#3d2c1a' },
  light: { key: '#f6e6c8', keyIntensity: 2.75, fill: '#756a5c', fillIntensity: 0.95,
    leak: '#7a4e24', softness: 0.4 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -3, alpha: 0.26 },
  rope: { x: 2.6, w: 0.08, color: '#9a8b6a' },
  lines: [{ z: -8, color: C.warm, h: 0.09, alpha: 0.45 }, { z: -1.5, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 112);
const all = [];

all.push(...wall(H, K, C, { z: -14, color: '#767b7e', windows: 5 }));
all.push(...gantry(H, K, C, -12, { half: 4.8, h: 4.4, order: 18 }));
all.push(...gantry(H, K, C, -8, { half: 4.8, h: 4.2, order: 17 }));
all.push(...pipeRack(H, K, C, -3.6, -11, { w: 2.4, h: 2.3, order: 20 }));
all.push(...pipeRack(H, K, C, 3.6, -11, { w: 2.4, h: 2.3, order: 20 }));
[-3.0, 3.0].forEach((x) => all.push(...lamp(H, K, C, x, -7, { y: 3.3, top: 5.5 })));
all.push(frame(H, K, C, -10.2, { half: 2.2, h: 4.0, order: 50 }));
all.push(frame(H, K, C, -5.8, { half: 2.2, h: 4.0, order: 46 }));

const signPrint = (col, n) => (P) => {
  const b = P.box;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.16), 0.44);
  P.felt(0.6);
  P.marks('dot', { color: P2.shade(col, -0.5), alpha: 0.35, size: 0.022, density: 0.85 });
  P.draw((g) => {
    g.fillStyle = P2.rgba(C.cream, 0.88);
    for (let i = 0; i < n; i++) g.fillRect(b.x0 + b.w * (0.1 + (i % 5) * 0.16), b.y0 + b.h * (0.28 + Math.floor(i / 5) * 0.2), b.w * 0.08, b.h * 0.11);
    g.fillStyle = P2.rgba(C.red, 0.6); g.fillRect(b.x0, b.y0 + b.h * 0.06, b.w, b.h * 0.05);
    g.font = `bold ${Math.max(10, b.w * 0.12)}px sans-serif`;
    g.fillStyle = P2.rgba(C.cream, 0.82);
    g.fillText(n >= 14 ? '五万余' : '一万四', b.x0 + b.w * 0.12, b.y0 + b.h * 0.86);
  });
  P.innerShade(P2.shade(col, -0.65), { alpha: 0.4, blurPx: 7 });
};
const signs = [
  K.popup(K.rect(2.4, 1.65, 1.65), signPrint(C.blue, 9), { x: -1.5, z: -9.2, order: 20, edge: 0.045, res: 1.3, solid: 0.4 }),
  K.popup(K.rect(2.4, 1.65, 1.65), signPrint(C.red, 14), { x: 1.5, z: -9.2, order: 20, edge: 0.045, res: 1.3, solid: 0.4 }),
];
all.push(...signs);

const cloths = ['#6a5c46', '#8a7c60', '#3d5b78', '#a89e8a', '#5a5142', '#7a6b54'];
const rows = [
  { z: -12.5, xs: [-2.2, -1.3, -0.4, 0.5, 1.4, 2.3], s: 0.82 },
  { z: -9.2, xs: [-2.4, -1.4, -0.4, 0.6, 1.6, 2.6], s: 0.9 },
  { z: -5.9, xs: [-2.2, -1.1, 0, 1.1, 2.2], s: 0.98 },
  { z: -2.9, xs: [-1.8, -0.6, 0.6, 1.8], s: 1.06 },
];
rows.forEach((row, ri) => row.xs.forEach((x, i) => {
  all.push(worker(H, K, C, x, row.z, {
    cloth: cloths[(i + ri * 2) % cloths.length], pose: (i + ri) % 4 === 0 ? 'screw' : 'stand',
    scale: row.s + (i % 2) * 0.04, order: 12 + ri * 2, yaw: (i - row.xs.length / 2) * 0.09,
  }));
}));
[-3.4, 3.4].forEach((x, i) => {
  [-10, -6, -2].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.15, h: 2.6 + j * 0.3, color: P2.shade(C.steel, (i + j) % 2 ? 0.16 : 0.06), order: 26 - j,
  })));
  all.push(banner(H, K, C, x, -6.5 + i, i ? C.blue : C.red, 0.9, 18));
  all.push(crate(H, K, C, x + (i ? -0.5 : 0.5), -4.5, 0.75, 24));
  all.push(...paperStack(H, K, C, x + (i ? -0.3 : 0.3), -3.4, { layers: 5, s: 0.85, order: 23 }));
  all.push(...partsBin(H, K, C, x + (i ? -0.4 : 0.4), -1.8, { s: 0.8, order: 24 }));
});
all.push(...scatter(H, K, C, 0, -1, { count: 50, spread: 4.6, order: 25 }));

const base = signs.map((h) => ({ h, r: h.group.rotation.z }));
H.onStep((t) => base.forEach((b, i) => { b.h.group.rotation.z = b.r + 0.012 * Math.sin(t * 1.4 + i); }));

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.2 });
camera(H, {
  duration: 9.3,
  from: { azim: -0.16, pitchDeg: 14, dist: 24, target: [0, 1.15, -5] },
  to: { azim: 0.05, pitchDeg: 16, dist: 19, target: [0, 1.3, -6] },
  dips: [{ at: 0.5, amount: 0.16, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 113, wind: [0.8, 0.4] });
life.fallers({ count: 54, cut: 'leaf', colors: [C.paper, C.warm, '#d6c6a4'], size: [0.07, 0.14], land: 7 });
life.flock({ size: 7, height: 4.2, wing: 0.2, colors: ['#efe6d2', C.paper] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
