// 样板 23 · 拆快递时的那条传送带：现代流水线与纸盒阵列
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, belt, worker, crate, banner, frame, machine, gantry, pipeRack, paperStack, partsBin, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#8d8b83', groundDark: '#78766f', steel: '#606a72', ink: '#34312b', red: '#a55438', blue: '#3f5c70' });
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 13, dist: 20, target: [0, 1.1, -3] } },
  testView: { dist: 19.8, target: [0, 1.1, -3] },
  focus: [0, 1.1, -3],
  lens: { greenDesat: 0.12, haze: '#39404a', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.18, saturation: 0.76, focusBand: 1.2, maxBlur: 3, aoTint: '#1f252a' },
  light: { key: '#e6eef8', keyIntensity: 2.6, fill: '#5d6c80', fillIntensity: 0.95,
    leak: '#2a323b', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -0.6, alpha: 0.28 },
  lines: [{ z: -3.8, color: C.warm, h: 0.08, alpha: 0.44 }, { z: 2.4, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 123);
const all = [];

all.push(...wall(H, K, C, { z: -11, color: '#646b70', windows: 5 }));
all.push(...gantry(H, K, C, -8.2, { half: 4.6, h: 4.2, order: 18 }));
all.push(...gantry(H, K, C, -4.2, { half: 4.6, h: 4.0, order: 17 }));
[-2.4, 2.4].forEach((x) => all.push(...lamp(H, K, C, x, -2.6, { y: 3.4, top: 5.6 })));
[-3.2, 3.2].forEach((x) => {
  [-8, -4, 0].forEach((z, i) => all.push(...machine(H, K, C, x, z, {
    w: 1.2, h: 2.8 + (i % 2) * 0.5, color: P2.shade(C.steel, i % 2 ? 0.18 : 0.06), order: 26 - i,
  })));
  all.push(...pipeRack(H, K, C, x * 0.8, -5.5, { w: 2, h: 2.2, order: 21 }));
});
all.push(belt(H, K, C, 0.5, 16), belt(H, K, C, -4.2, 12));
[-9.5, -6.3, -3.1].forEach((z, i) => all.push(frame(H, K, C, z, { half: 1.8, h: 3.2, order: 48 - i * 2 })));

const parcelPrint = (col, i) => (P) => {
  const b = P.box;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.16), 0.44);
  P.felt(0.55);
  P.marks('line', { color: P2.shade(C.ink, 0.1), alpha: 0.35, size: 0.05, angle: i % 2 ? 0 : Math.PI / 2 });
  P.draw((g) => {
    g.fillStyle = P2.rgba(C.cream, 0.8);
    g.fillRect(b.x0 + b.w * 0.46, b.y0, b.w * 0.08, b.h);
    g.fillStyle = P2.rgba(C.ink, 0.25);
    g.fillRect(b.x0, b.y0 + b.h * 0.46, b.w, b.h * 0.05);
    g.fillStyle = P2.rgba(C.ink, 0.42);
    for (let k = 0; k < 3; k++) g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * (0.18 + k * 0.16), b.w * 0.24, b.h * 0.035);
  });
  P.innerShade(P2.shade(col, -0.62), { alpha: 0.38, blurPx: 7 });
};
const parcels = [];
for (let i = 0; i < 17; i++) {
  const x = -7.2 + i * 0.9;
  const h = K.popup(K.rect(0.5 + (i % 3) * 0.06, 0.44 + (i % 2) * 0.06, 1.0),
    parcelPrint(i % 3 === 0 ? C.red : i % 3 === 1 ? C.blue : '#9a8a70', i),
    { x, z: 0.46, order: 34 - i * 0.1, group: 'parcels', edge: 0.035, res: 1, solid: 0.35, yaw: (i % 2 ? 1 : -1) * 0.05 });
  parcels.push(h); all.push(h);
}
const returnParcels = [];
for (let i = 0; i < 11; i++) {
  const x = -5.4 + i * 1.08;
  const h = K.popup(K.rect(0.44, 0.4 + (i % 2) * 0.05, 1.0),
    parcelPrint(i % 2 ? '#9a8a70' : C.blue, i + 4),
    { x, z: -4.14, order: 33 - i * 0.1, group: 'returns', edge: 0.03, res: 0.9, solid: 0.3, yaw: (i % 2 ? 1 : -1) * 0.04 });
  returnParcels.push(h); all.push(h);
}
all.push(K.popup(K.rect(2.6, 1.3, 2.2), print(C.cream, {
  marks: [{ type: 'dot', size: 0.02, density: 0.8, alpha: 0.3 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.blue, 0.72);
    P.g.fillRect(b.x0, b.y0, b.w, b.h * 0.18);
    P.g.font = `bold ${Math.max(11, b.w * 0.13)}px sans-serif`;
    P.g.fillStyle = P2.rgba(C.ink, 0.62);
    P.g.fillText('分拣中心', b.x0 + b.w * 0.12, b.y0 + b.h * 0.62);
  },
}), { x: 0, z: -10.85, order: 19, edge: 0.045, res: 1.2, solid: 0.4 }));
[-1.5, 1.5].forEach((x) => {
  all.push(crate(H, K, C, x, -8.4, 0.68, 23));
  all.push(...paperStack(H, K, C, x * 0.8, -7.6, { layers: 5, s: 0.8, order: 22 }));
});
[[-1.7, -0.9], [1.7, -0.6], [-1.8, -3.6], [1.8, -3.2], [-2.0, -6.2], [2.0, -6.8]].forEach(([x, z], i) => {
  all.push(worker(H, K, C, x, z, {
    cloth: ['#3d5b78', '#6a5c46', '#8a7c60', '#5a6f83', '#7a6b54', '#3d5b78'][i],
    pose: i % 3 === 1 ? 'screw' : 'stand',
    scale: 1.0 - (i % 3) * 0.04, order: 12 + i, yaw: (i % 2 ? -1 : 1) * 0.12,
  }));
});
[-2.8, 2.8].forEach((x, i) => {
  all.push(crate(H, K, C, x, -4.2, 0.85, 24));
  all.push(...paperStack(H, K, C, x + (i ? -0.25 : 0.25), -1.8, { layers: 6, s: 0.9, order: 23 }));
  all.push(...partsBin(H, K, C, x + (i ? -0.3 : 0.3), -6.2, { s: 0.82, order: 24 }));
  all.push(banner(H, K, C, x + (i ? -0.4 : 0.4), -2.5, i ? C.blue : C.red, 0.8));
});
all.push(...scatter(H, K, C, 0, 1.8, { count: 56, spread: 4.6, order: 26 }));

const base = parcels.map((h) => ({ h, x: h.group.position.x }));
const back = returnParcels.map((h) => ({ h, x: h.group.position.x }));
H.onStep((t) => {
  const span = 16, shift = (t / 1.5) * 1.1;
  for (const b of base) b.h.group.position.x = ((b.x - shift + span / 2) % span + span) % span - span / 2;
  const span2 = 12;
  for (const b of back) b.h.group.position.x = ((b.x + shift * 0.7 + span2 / 2) % span2 + span2) % span2 - span2 / 2;
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.15 });
camera(H, {
  duration: 4.4,
  from: { azim: -0.14, pitchDeg: 13, dist: 20, target: [0, 1.1, -3] },
  to: { azim: 0.05, pitchDeg: 15, dist: 16, target: [0, 1.2, -2] },
  dips: [{ at: 0.56, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 124, wind: [0.8, 0.4] });
life.fallers({ count: 42, cut: 'leaf', colors: [C.paper, C.cream], size: [0.07, 0.12], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
