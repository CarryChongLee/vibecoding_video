// 样板 01 · 南方工厂单程票 —— 清明上河图式逐镜精修
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, machine, gantry, pipeRack, paperStack, partsBin, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({ ground: '#b8b09a', groundDark: '#9d957f', steel: '#707a83', ink: '#3b2b1f', red: '#a6402e' });
const H = createHarness({
  bounds: { x0: -12, x1: 12, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 24, target: [0, 1.15, -3.2] } },
  testView: { dist: 23.8, target: [0, 1.15, -3.2] },
  focus: [0, 1.15, -3.2],
  lens: { greenDesat: 0.1, haze: '#d8c8a8', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.18, saturation: 0.78, focusBand: 1.2, maxBlur: 3, aoTint: '#4a321c' },
  light: { key: '#f6e6c8', keyIntensity: 2.7, fill: '#6e6357', fillIntensity: 0.92,
    leak: '#8a5a2c', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.8, alpha: 0.3 },
  rope: { x: -1.6, w: 0.09, color: '#9a8b6a' },
  lines: [{ z: -4.2, color: C.warm, h: 0.09, alpha: 0.48 }, { z: 2.4, color: C.warm, h: 0.09, alpha: 0.44 }],
}));
const K = makeKit(H, 101);
const all = [];

const ticketPrint = (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.cream, 0.12), P2.shade(C.cream, -0.12), 0.42);
  P.felt(0.7);
  P.marks('dot', { color: P2.shade(C.ink, 0.1), alpha: 0.22, size: 0.018, density: 0.85 });
  P.marks('line', { color: P2.shade(C.red, -0.1), alpha: 0.5, size: 0.055, angle: 0,
    region: { ...b, y0: b.y0 + b.h * 0.58, y1: b.y0 + b.h * 0.72 } });
  P.draw((g) => {
    g.strokeStyle = P2.rgba(C.red, 0.82); g.lineWidth = Math.max(2, b.w * 0.02);
    g.beginPath(); g.arc(b.x0 + b.w * 0.78, b.y0 + b.h * 0.3, b.h * 0.19, 0, 7); g.stroke();
    text(P, '单程票', b.x0 + b.w * 0.08, b.y0 + b.h * 0.36, 0.28, P2.rgba(C.ink, 0.7));
    text(P, 'SOUTH WORKS · 1913', b.x0 + b.w * 0.08, b.y0 + b.h * 0.5, 0.13, P2.rgba(C.ink, 0.72));
    for (let i = 0; i < 6; i++) g.fillRect(b.x0 + b.w * (0.08 + i * 0.075), b.y0 + b.h * 0.86, b.w * 0.035, b.h * 0.045);
    g.fillStyle = P2.rgba(C.red, 0.52);
    g.fillRect(b.x0, b.y0 + b.h * 0.09, b.w, b.h * 0.03);
  });
  P.innerShade(P2.shade(C.cream, -0.6), { alpha: 0.4, blurPx: 8 });
};

all.push(...wall(H, K, C, { z: -10.5, color: '#6a7074', windows: 5 }));
all.push(...gantry(H, K, C, -7.6, { half: 4.2, h: 4.4, order: 18 }));
all.push(...pipeRack(H, K, C, 0, -8.4, { w: 6, h: 2.6, order: 17 }));
[-3.2, -2.0, 2.0, 3.2].forEach((x, i) => all.push(...machine(H, K, C, x, -6.9, {
  w: 1.25, h: 3 + (i % 2) * 0.6, color: P2.shade(C.steel, i % 2 ? 0.18 : 0.06), order: 26 + i,
})));
[-1.8, 1.8].forEach((x) => all.push(...lamp(H, K, C, x, -4.2, { y: 3.4, top: 5.6 })));

const ticket = K.popup(K.rect(2.6, 1.6, 1.14), ticketPrint,
  { x: 0, z: -2.45, order: 14, edge: 0.045, res: 1.5, solid: 0.45, sway: 0.35 });
all.push(ticket);
const stub = K.popup(K.rect(0.86, 0.56, 1.14), print(C.warm, { marks: [{ type: 'dot', size: 0.03, density: 0.8 }] }),
  { x: 1.15, z: -3.05, order: 18, edge: 0.035, res: 1.2, solid: 0.2, yaw: -0.16 });
all.push(stub);
all.push(K.popup(K.rect(0.82, 0.58, 0.52), print('#8a5a3a', {
  marks: [{ type: 'dot', size: 0.025, density: 0.7 }],
  draw: ({ g, box }) => {
    g.strokeStyle = P2.rgba(C.ink, 0.72); g.lineWidth = Math.max(2, box.w * 0.035);
    g.strokeRect(box.x0 + box.w * 0.12, box.y0 + box.h * 0.16, box.w * 0.76, box.h * 0.68);
    g.beginPath(); g.arc(box.x0 + box.w * 0.5, box.y0 + box.h * 0.16, box.w * 0.17, Math.PI, 0); g.stroke();
    g.fillStyle = P2.rgba(C.warm, 0.8);
    g.fillRect(box.x0 + box.w * 0.18, box.y0 + box.h * 0.46, box.w * 0.64, box.h * 0.08);
  },
}), { x: -1.45, z: -3.35, order: 17, edge: 0.035, res: 1.1, solid: 0.35, yaw: 0.18 }));
all.push(K.popup(K.rect(0.5, 0.38, 1.16), print(C.ink, {
  marks: [{ type: 'line', size: 0.035, alpha: 0.45 }],
  draw: ({ g, box }) => {
    g.fillStyle = P2.rgba(C.cream, 0.55);
    P2.draw2.poly(g, [[box.x0 + box.w * 0.08, box.y0 + box.h * 0.3], [box.x0 + box.w * 0.5, box.y0 + box.h * 0.08], [box.x0 + box.w * 0.92, box.y0 + box.h * 0.3], [box.x0 + box.w * 0.5, box.y0 + box.h * 0.5]]);
    g.fillStyle = P2.rgba(C.red, 0.8);
    g.fillRect(box.x0 + box.w * 0.46, box.y0 + box.h * 0.42, box.w * 0.08, box.h * 0.4);
  },
}), { x: 1.35, z: -3.5, order: 17, edge: 0.03, res: 1.1, solid: 0.25, yaw: -0.2 }));
all.push(...paperStack(H, K, C, -1.1, -1.35, { layers: 6, s: 0.95, order: 20 }));
all.push(...paperStack(H, K, C, 1.2, -1.15, { layers: 4, s: 0.8, order: 21 }));
all.push(...partsBin(H, K, C, -1.6, -0.4, { s: 0.75, order: 24 }));
all.push(...partsBin(H, K, C, 1.6, -0.5, { s: 0.7, order: 24 }));
all.push(...scatter(H, K, C, 0, 0.6, { count: 46, spread: 3.6, order: 25 }));
all.push(...paperStack(H, K, C, -0.8, 1.55, { layers: 4, s: 0.9, order: 22 }));
all.push(...partsBin(H, K, C, 0.9, 1.7, { s: 0.85, order: 23 }));
all.push(crate(H, K, C, -1.9, 2.6, 0.65, 25), crate(H, K, C, 1.9, 2.7, 0.7, 25));

[[-1.6, -0.4], [1.6, 0.0], [-1.1, 2.0], [1.1, 2.3]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: ['#44566b', '#7a6b54', '#8a7c60', '#3d5b78'][i], pose: i === 1 ? 'screw' : 'stand',
  scale: 1.02 + (i % 2) * 0.06, order: 11 + i, yaw: (i - 1.5) * 0.1,
})));
all.push(crate(H, K, C, -2.4, -4.4, 0.72, 26), crate(H, K, C, 2.5, -4.5, 0.85, 25));

foldAll(H, all, { at: 0.12, stagger: 0.011, openAt: 1.05 });
camera(H, {
  duration: 6.5,
  from: { azim: -0.15, pitchDeg: 16, dist: 24, target: [0, 1.15, -3.2] },
  to: { azim: 0.05, pitchDeg: 18, dist: 18, target: [0, 1.25, -3] },
  dips: [{ at: 0.55, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 11, wind: [0.8, 0.4] });
life.fallers({ count: 46, cut: 'leaf', colors: [C.cream, C.warm, C.paper], size: [0.08, 0.14], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
