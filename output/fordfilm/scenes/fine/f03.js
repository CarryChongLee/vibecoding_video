// 03 · 这种活法是谁发明的？—— 纸人抬头，三枚问号纸片从身后升起
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, lamp, worker, crate, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#a9a291', groundDark: '#918b7c', steel: '#6c7580', steelDark: '#454d57',
  ink: '#352c22', warm: '#dfb173', red: '#9d4030', blue: '#3f5c70', cream: '#f0e6cf',
});
const H = createHarness({
  bounds: { x0: -12, x1: 12, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 14, dist: 21, target: [0, 1.15, -3.2] } },
  testView: { dist: 20.8, target: [0, 1.15, -3.2] },
  focus: [0, 1.15, -3.2],
  lens: { greenDesat: 0.14, haze: '#4c4438', hazeEnd: 52, hazeAmount: 0.14,
    exposure: 1.14, contrast: 1.16, saturation: 0.72, focusBand: 1.2, maxBlur: 3, aoTint: '#3c2c1a' },
  light: { key: '#f4e2c2', keyIntensity: 2.65, fill: '#6f6558', fillIntensity: 0.95,
    leak: '#7c4f26', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.0, alpha: 0.34 },
  lines: [{ z: -6.4, color: C.warm, h: 0.08, alpha: 0.36 }, { z: 2.0, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 203);
const all = [];

// 背景：四座错落的工厂剪影，中间留出问号升起的天井
const shedPts = (w, h) => P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -w / 2, 0, w, h * 0.6, 0.06);
  const n = 3, tw = w / n;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * tw;
    D.poly(g, [[x0, h * 0.54], [x0 + tw * 0.72, h * 0.54], [x0 + tw * 0.72, h], [x0, h * 0.78]]);
  }
  D.rect(g, -w * 0.3, h * 0.44, w * 0.1, h * 0.52, 0.02);
}, { w: w + 0.3, h: h + 0.2, res: 54, name: 'shed' });

[[-4.7, 3.6, '#787268'], [-2.5, 4.3, '#6e685e'], [2.5, 3.9, '#746e63'], [4.7, 4.5, '#69635a']].forEach(([x, h, col], i) => {
  all.push(K.popup(shedPts(2.0 + (i % 2) * 0.3, h), print(col, {
    felt: 0.4, shade: 0.36,
    marks: [{ type: 'brick', size: 0.1, alpha: 0.2 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.warm, 0.44);
      for (let c = 0; c < 3; c++) g.fillRect(box.x0 + box.w * (0.14 + c * 0.24), box.y0 + box.h * 0.46, box.w * 0.07, box.h * 0.05);
    },
  }), { x, z: -9.2 - (i % 2) * 0.4, order: 46 - i, edge: 0.03, res: 0.7 }));
});

// 中景：跨过天井的龙门架（本镜地标）、左右机器列、管架、齿轮与吊灯
all.push(...gantry(H, K, C, -8.0, { half: 4.4, h: 4.2, order: 44, color: P2.shade(C.steel, -0.08) }));
[-3.05, -2.0].forEach((x, i) => all.push(...machine(H, K, C, x, -5.9, {
  w: 1.05, h: 2.8 + i * 0.5, color: P2.shade(C.steel, i ? 0.14 : 0.02), order: 26 - i,
})));
[2.0, 3.05].forEach((x, i) => all.push(...machine(H, K, C, x, -5.4, {
  w: 1.05, h: 3.3 - i * 0.4, color: P2.shade(C.steel, i ? 0.02 : 0.16), order: 25 - i,
})));
all.push(...pipeRack(H, K, C, -3.25, -7.4, { w: 2.2, h: 2.4, order: 21 }));
all.push(...pipeRack(H, K, C, 3.25, -7.8, { w: 2.2, h: 2.2, order: 21 }));
all.push(...gear(H, K, C, -3.2, -4.1, { r: 0.52, y: 2.5, order: 20 }));
all.push(...gear(H, K, C, 3.2, -3.9, { r: 0.44, y: 2.2, order: 20 }));
[-1.55, 1.55].forEach((x) => all.push(...lamp(H, K, C, x, -5.6, { y: 3.1, top: 5.3 })));

// 主体：抬头看的纸人（自绘：头后仰、下巴朝上、双臂垂着）
const [gazerPts, gazerPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink(P2.shade(C.blue, -0.24)); D.rect(g, -0.17, 0, 0.34, 0.66, 0.04);
  g.fillStyle = ink(P2.shade(C.blue, -0.24), 'print'); D.rect(g, -0.02, 0.06, 0.03, 0.56);
  g.fillStyle = ink(C.blue); D.poly(g, [[-0.32, 0.58], [0.32, 0.58], [0.25, 1.44], [-0.25, 1.44]]);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.24, 0.84, 0.48, 0.075);
  g.fillStyle = ink('#dcc09a'); D.rect(g, -0.06, 1.4, 0.14, 0.18, 0.03);
  g.fillStyle = ink('#e4c9a2'); D.ell(g, 0.035, 1.7, 0.2, 0.205, -0.26);
  g.fillStyle = ink('#d6b68f', 'print'); D.ell(g, 0.1, 1.57, 0.09, 0.055, -0.24);
  g.fillStyle = ink(P2.shade(C.blue, -0.36)); D.poly(g, [[-0.19, 1.82], [0.24, 1.9], [0.2, 2.03], [-0.16, 1.95]]);
  g.fillStyle = ink(P2.shade(C.blue, -0.06));
  D.poly(g, [[-0.31, 1.36], [-0.43, 1.3], [-0.37, 0.84], [-0.25, 0.88]]);
  D.poly(g, [[0.31, 1.36], [0.43, 1.3], [0.37, 0.84], [0.25, 0.88]]);
}, { w: 0.95, h: 2.1, name: 'gazer' });
all.push(K.popup(gazerPts, gazerPaint, { x: -0.2, z: 0.85, order: 12, edge: 0.032, res: 1.1, solid: 0.3 }));

// 问号纸片：一枚弧钩 + 柄 + 点，单片连成一体；升起时像从纸堆里冒出来
const qPts = () => {
  const stroke = (g, pts, r) => { for (const [x, y] of pts) P2.draw2.ell(g, x, y, r, r); };
  return P2.fromDrawing((g) => {
    const hook = P2.pathLine([[-0.42, 1.72], [-0.44, 2.1], [0, 2.28], [0.44, 2.02], [0.34, 1.6], [0.06, 1.4]], { step: 0.05 }).pts;
    stroke(g, hook, 0.185);
    const stem = P2.pathLine([[0.06, 1.4], [-0.02, 1.0], [-0.04, 0.62]], { step: 0.05 }).pts;
    stroke(g, stem, 0.155);
    P2.draw2.ell(g, -0.04, 0.3, 0.19, 0.19);
  }, { w: 1.5, h: 2.6, res: 76, name: 'question' });
};
const qPaint = print(C.cream, {
  light: 0.26, dark: -0.16, felt: 0.7, shade: 0.24,
  marks: [{ type: 'dot', size: 0.02, density: 0.6, alpha: 0.18 }],
  draw: ({ g, box }) => {
    g.fillStyle = P2.rgba(C.red, 0.5);
    g.fillRect(box.x0, box.y0 + box.h * 0.97, box.w, box.h * 0.03);
  },
});

const qDefs = [
  { x: 0.18, z: -5.3, s: 1.5, order: 8 },
  { x: -1.55, z: -4.4, s: 1.05, order: 9 },
  { x: 1.62, z: -3.7, s: 0.78, order: 10 },
];
const questions = qDefs.map((q) => {
  const h = K.popup(qPts(), qPaint, { x: q.x, z: q.z, scale: q.s, order: q.order, edge: 0.03, res: 0.9 });
  all.push(h);
  return { h, base: h.group.scale.x, r: h.group.rotation.z };
});

// 中景里的人：两个同伴停下手里的活，抬头看同一处
all.push(worker(H, K, C, -2.35, -1.6, { cloth: '#7a6b54', pose: 'stand', scale: 1.02, order: 15, yaw: 0.16 }));
all.push(worker(H, K, C, 2.3, -2.6, { cloth: '#8a7c60', pose: 'screw', scale: 0.98, order: 16, yaw: -0.18 }));

// 前景 filler
all.push(...paperStack(H, K, C, -2.2, 1.8, { layers: 5, s: 0.82, order: 21 }));
all.push(...paperStack(H, K, C, 2.05, 2.4, { layers: 4, s: 0.7, order: 22 }));
all.push(...partsBin(H, K, C, -1.35, 2.9, { s: 0.72, order: 24 }));
all.push(...partsBin(H, K, C, 1.45, 1.35, { s: 0.62, order: 24 }));
all.push(crate(H, K, C, -2.9, 3.5, 0.66, 25), crate(H, K, C, 2.75, 3.6, 0.7, 25));
all.push(...scatter(H, K, C, 0, 2.2, {
  count: 32, spread: 2.9, order: 26, colors: [C.steel, C.paper, C.warm, '#8d8472'],
}));

H.onStep((t) => {
  questions.forEach((q, i) => {
    const k = Math.min(1, Math.max(0, (t - (1.0 + i * 0.3)) / 0.42));
    const e = k < 1 ? 1 - (1 - k) ** 3 : 1 + Math.sin((t - 1.9 - i * 0.3) * 1.6) * 0.012;
    q.h.group.scale.setScalar(q.base * Math.max(0.001, e));
    q.h.group.rotation.z = q.r + Math.sin(t * 1.3 + i * 2.1) * 0.028 * k;
  });
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 1.0 });
camera(H, {
  duration: 3.2,
  from: { azim: -0.16, pitchDeg: 14, dist: 21, target: [0, 1.15, -3.2] },
  to: { azim: 0.06, pitchDeg: 16, dist: 17.5, target: [0, 1.3, -2.9] },
  dips: [{ at: 0.46, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 213, wind: [0.78, 0.4] });
life.fallers({ count: 38, cut: 'leaf', colors: [C.cream, C.paper, C.warm], size: [0.06, 0.12], land: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
