// 08 · 福特只改了一件事 —— 纸牌半身像伸手指向一条笔直的线
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, crate, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({
  ground: '#b3ac9b', groundDark: '#9c9584', steel: '#6e767d', steelDark: '#454b51',
  ink: '#2f2b24', warm: '#dfb273', red: '#a63f2c', blue: '#3f5261', cream: '#f3e9d3',
});
const H = createHarness({
  bounds: { x0: -12, x1: 12, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 21, target: [0, 1.3, -3.2] } },
  testView: { dist: 20.8, target: [0, 1.3, -3.2] },
  focus: [0, 1.3, -3.2],
  lens: { greenDesat: 0.08, haze: '#c9b795', hazeEnd: 52, hazeAmount: 0.12,
    exposure: 1.13, contrast: 1.2, saturation: 0.72, focusBand: 1.2, maxBlur: 3, aoTint: '#3e2a16' },
  light: { key: '#f8ecd4', keyIntensity: 2.8, fill: '#726656', fillIntensity: 0.9,
    leak: '#8a5a2c', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0.4, z: -1.6, alpha: 0.3 },
  rope: { x: 1.86, w: 0.16, color: '#c9a869' },
  lines: [{ z: -7.6, color: C.warm, h: 0.08, alpha: 0.34 }, { z: 1.2, color: C.warm, h: 0.09, alpha: 0.38 }],
}));
const K = makeKit(H, 208);
const all = [];

all.push(...wall(H, K, C, { z: -12.4, color: '#8a8478', windows: 4 }));
all.push(...gantry(H, K, C, -10.6, { half: 4.2, h: 4.0, order: 46 }));
[-3.35, 3.4].forEach((x, i) => {
  [-9.0, -6.6, -4.2].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.05, h: 2.7 + (j % 2) * 0.5, color: P2.shade(C.steel, (i + j) % 2 ? 0.16 : 0.02), order: 28 - j,
  })));
});
all.push(...pipeRack(H, K, C, -3.2, -5.2, { w: 2.2, h: 2.2, order: 22 }));
[-2.3, 2.3].forEach((x) => all.push(...lamp(H, K, C, x, -4.4, { y: 3.2, top: 5.2 })));

// 地标：福特的纸牌半身像——西装、衬衫领、抬起的右手，食指指向画面右侧
const [fordPts, fordPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#333c42');                                  // 肩与胸
  D.poly(g, [[-1.05, 0], [1.05, 0], [0.92, 0.6], [0.52, 0.94], [-0.52, 0.94], [-0.92, 0.6]]);
  g.fillStyle = ink('#4a545b');                                  // 翻领
  D.poly(g, [[-0.34, 0.94], [0, 0.66], [0.34, 0.94], [0.18, 0.98], [0, 0.8], [-0.18, 0.98]]);
  g.fillStyle = ink(C.cream);                                    // 衬衫
  D.poly(g, [[-0.2, 0.94], [0.2, 0.94], [0.12, 0.5], [-0.12, 0.5]]);
  g.fillStyle = ink('#8a3f2c');                                  // 领带
  D.poly(g, [[-0.05, 0.9], [0.05, 0.9], [0.08, 0.55], [0, 0.46], [-0.08, 0.55]]);
  g.fillStyle = ink('#e0c29c'); D.rect(g, -0.2, 0.92, 0.4, 0.3, 0.04);   // 颈
  g.fillStyle = ink('#e6caa4'); D.ell(g, 0, 1.44, 0.36, 0.42);           // 头
  g.fillStyle = ink('#3a332b'); D.poly(g, [[-0.37, 1.62], [0.37, 1.62], [0.33, 1.78], [0, 1.85], [-0.33, 1.78]]);  // 发
  g.fillStyle = ink(P2.rgba(C.ink, 0.8), 'print');                // 眼
  D.ell(g, -0.13, 1.5, 0.035, 0.045); D.ell(g, 0.13, 1.5, 0.035, 0.045);
  g.fillStyle = ink('#5a4632', 'print');                          // 髭
  D.rect(g, -0.11, 1.35, 0.22, 0.035, 0.01);
  g.fillStyle = ink(P2.rgba(C.ink, 0.3), 'print');                // 领带夹与怀表链
  D.rect(g, -0.02, 0.62, 0.05, 0.02, 0);
  g.fillStyle = ink('#333c42');                                  // 指向右侧的手臂
  D.poly(g, [[0.42, 0.8], [0.88, 0.58], [1.86, 0.34], [1.9, 0.46], [0.94, 0.72], [0.46, 0.94]]);
  g.fillStyle = ink('#e6caa4'); D.ell(g, 1.88, 0.4, 0.14, 0.12);          // 手
  D.rect(g, 1.94, 0.36, 0.34, 0.08, 0.03);                               // 食指
}, { w: 4.8, h: 2.0, name: 'ford' });

const ford = K.popup(fordPts, fordPaint, { x: -1.5, z: -2.2, scale: 1.4, order: 10, edge: 0.04, res: 1.3, solid: 0.5 });
all.push(ford);

const plaque = K.popup(K.rect(1.0, 0.36), print('#9a8a6a', {
  light: 0.3, dark: -0.2, felt: 0.3,
  draw: ({ box, P }) => {
    text(P, 'HENRY FORD', box.x0 + box.w * 0.5, box.y0 + box.h * 0.38, 0.13, P2.rgba(C.ink, 0.86), { align: 'center' });
  },
}), { x: -1.5, z: -0.95, order: 15, edge: 0.02, res: 1.1 });
all.push(plaque);

// 那条直线：一条笔直的产线，七台底盘沿同一道线进退
const lineCars = [];
[3.0, 1.3, -0.4, -2.1, -3.8, -5.5, -7.2].forEach((z, i) => {
  const batch = chassis(H, K, C, 1.86 + (i % 2 ? 0.04 : -0.04), z, {
    order: 30 - i, scale: 0.74, seed: 3600 + i, group: 'line',
  });
  lineCars.push(...batch); all.push(...batch);
});
const carsBase = lineCars.map((h) => ({ h, z: h.group.position.z }));

all.push(worker(H, K, C, -3.1, -4.6, { cloth: '#4a5f72', pose: 'screw', scale: 0.9, order: 16, yaw: 0.14 }));
all.push(worker(H, K, C, 3.15, -6.4, { cloth: '#7a6b54', pose: 'stand', scale: 0.86, order: 17, yaw: -0.16 }));

// 前景 filler
all.push(...paperStack(H, K, C, -2.7, 1.4, { layers: 5, s: 0.82, order: 21 }));
all.push(...paperStack(H, K, C, 2.7, 2.3, { layers: 4, s: 0.72, order: 22 }));
all.push(...partsBin(H, K, C, -1.6, 2.6, { s: 0.68, order: 24 }));
all.push(...partsBin(H, K, C, 0.9, 2.1, { s: 0.56, order: 24 }));
all.push(crate(H, K, C, -3.2, 3.5, 0.66, 25), crate(H, K, C, 3.2, 4.0, 0.62, 25));
all.push(...scatter(H, K, C, 0, 2.6, { count: 30, spread: 3.0, order: 26, colors: [C.paper, C.cream, C.steel, '#8d8677'] }));

H.onStep((t) => {
  const span = 12, shift = (t / 1.0) * 0.9;
  for (const b of carsBase) b.h.group.position.z = ((b.z - shift + 9.6) % span + span) % span - 9.6;
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 1.05 });
camera(H, {
  duration: 2.5,
  from: { azim: -0.13, pitchDeg: 16, dist: 21, target: [0, 1.3, -3.2] },
  to: { azim: 0.02, pitchDeg: 17, dist: 17.5, target: [0, 1.3, -2.7] },
  dips: [{ at: 0.44, amount: 0.1, width: 0.09 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 218, wind: [0.84, 0.42] });
life.fallers({ count: 34, cut: 'leaf', colors: [C.cream, C.paper, C.warm], size: [0.07, 0.13], land: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
