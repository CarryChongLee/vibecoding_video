// 27 · 一分为二：左边拿图纸的拆事人，右边拧螺丝的零件人，中间一道纸缝
// 构图：两个纸人等大、等高、左右对峙，中线是一条竖着的撕纸与地面的一道暗缝；左半边全是纸，右半边全是铁。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, crate, banner, frame, machine, gantry, pipeRack, gear, belt, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#9a958a', groundDark: '#87837a', steel: '#6d757c', ink: '#382f26', red: '#9d4132', blue: '#405d72' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 21, target: [0, 1.6, -1.9] } },
  testView: { dist: 20.8, target: [0, 1.6, -1.9] },
  focus: [0, 1.6, -1.9],
  lens: { greenDesat: 0.1, haze: '#5a5142', hazeEnd: 52, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.16, saturation: 0.76, focusBand: 1.15, maxBlur: 3, aoTint: '#3a2a18' },
  light: { key: '#f4e6cc', keyIntensity: 2.7, fill: '#6e6558', fillIntensity: 0.95,
    leak: '#7a4e24', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.4, alpha: 0.3 },
  rope: { x: 0, w: 0.46, color: '#6f6557' },
  lines: [{ z: -4.2, color: C.warm, h: 0.09, alpha: 0.46 }, { z: 1.8, color: C.warm, h: 0.09, alpha: 0.44 }],
}));
const K = makeKit(H, 527);
const all = [];

// 两个人：同一个纸人，两种手。左边把事拆开，右边把一件拧上
const manOf = (cloth, mode) => P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink(P2.shade(cloth, -0.5));
  D.rect(g, -0.26, 0, 0.2, 0.13, 0.04); D.rect(g, 0.06, 0, 0.2, 0.13, 0.04);
  g.fillStyle = ink(P2.shade(cloth, -0.34)); D.rect(g, -0.18, 0.1, 0.36, 0.82, 0.04);
  g.fillStyle = ink(cloth); D.poly(g, [[-0.42, 0.82], [0.42, 0.82], [0.3, 1.82], [-0.3, 1.82]]);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.3, 1.04, 0.6, 0.08);
  g.fillStyle = ink(P2.shade(cloth, 0.12)); D.poly(g, [[-0.36, 1.7], [0.36, 1.7], [0.2, 1.9], [-0.2, 1.9]]);
  g.fillStyle = ink('#dcc09a'); D.rect(g, -0.12, 1.84, 0.24, 0.24);
  g.fillStyle = ink('#e3c8a2'); D.ell(g, 0.01, 2.2, 0.22, 0.25, -0.04);
  g.fillStyle = ink(P2.shade(cloth, -0.4)); D.poly(g, [[-0.25, 2.36], [0.27, 2.32], [0.2, 2.56], [-0.21, 2.54]]);
  g.fillStyle = ink(P2.shade(cloth, -0.52)); D.poly(g, [[-0.42, 2.4], [0.31, 2.34], [0.29, 2.28], [-0.42, 2.3]]);
  g.fillStyle = ink(P2.shade(cloth, 0.04)); D.poly(g, [[-0.36, 1.74], [-0.5, 1.04], [-0.36, 1.0], [-0.24, 1.7]]);
  if (mode === 'hold') {
    g.fillStyle = ink(P2.shade(cloth, 0.2)); D.poly(g, [[0.26, 1.7], [0.57, 1.52], [0.59, 1.38], [0.24, 1.52]]);
    g.fillStyle = ink(P2.shade(cloth, 0.08)); D.poly(g, [[-0.3, 1.68], [-0.46, 1.42], [-0.31, 1.36], [-0.19, 1.66]]);
    g.fillStyle = ink('#3a2c20', 'print');
    D.ell(g, -0.02, 2.18, 0.026, 0.034); D.ell(g, 0.11, 2.17, 0.026, 0.034);
    D.rect(g, 0.0, 2.05, 0.1, 0.02, 0.01);
  } else {
    g.fillStyle = ink(P2.shade(cloth, 0.2)); D.poly(g, [[0.28, 1.48], [0.63, 1.16], [0.71, 1.05], [0.31, 1.32]]);
    g.fillStyle = ink(P2.shade(cloth, 0.08)); D.poly(g, [[-0.32, 1.5], [-0.56, 1.16], [-0.46, 1.1], [-0.26, 1.44]]);
    g.fillStyle = ink('#3a2c20', 'print');
    D.ell(g, -0.02, 2.17, 0.026, 0.034); D.ell(g, 0.11, 2.17, 0.026, 0.034);
    D.rect(g, 0.0, 2.05, 0.1, 0.02, 0.01);
  }
}, { w: 1.5, h: 2.8, name: 'split-man' });

const [holdPts, holdPaint] = manOf(C.blue, 'hold');
const [turnPts, turnPaint] = manOf('#7a6b54', 'screw');
const leftMan = K.popup(holdPts, holdPaint, { x: -1.95, z: -1.5, order: 12.5, scale: 1.34, yaw: -0.08, edge: 0.03, sway: 0.16, solid: 0.4 });
const rightMan = K.popup(turnPts, turnPaint, { x: 1.95, z: -1.5, order: 12.6, scale: 1.34, yaw: 0.09, edge: 0.03, sway: 0.16, solid: 0.4 });
all.push(leftMan, rightMan);

// 地标：中间那道纸缝——宽的一条是缝里的暗，窄的一条是被撕开的白边
const seamDark = K.popup(K.rect(0.52, 4.4), print(P2.shade(C.ground, -0.62), {
  marks: [{ type: 'line', size: 0.05, angle: Math.PI / 2, alpha: 0.3 }],
}), { x: 0, z: -1.62, order: 38, edge: 0.02, res: 1.1, sway: 0.05 });
const seamEdge = K.popup(K.rect(0.16, 4.5), print(C.cream, {
  light: 0.2, dark: -0.2, felt: 0.8,
  marks: [{ type: 'tick', size: 0.05, density: 0.5, alpha: 0.3 }],
}), { x: -0.02, z: -1.28, order: 45, edge: 0.014, res: 1.2, sway: 0.12 });
all.push(seamDark, seamEdge);

// 左边的图纸：他手里那张，和桌上摊开的那张
const planPrint = (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.cream, 0.1), P2.shade(C.cream, -0.16), 0.44);
  P.felt(0.7);
  P.draw((g) => {
    g.strokeStyle = P2.rgba(C.blue, 0.42); g.lineWidth = Math.max(1, b.w * 0.005);
    for (let i = 1; i < 7; i++) { g.beginPath(); g.moveTo(b.x0 + b.w * i / 7, b.y0); g.lineTo(b.x0 + b.w * i / 7, b.y0 + b.h); g.stroke(); }
    for (let j = 1; j < 5; j++) { g.beginPath(); g.moveTo(b.x0, b.y0 + b.h * j / 5); g.lineTo(b.x0 + b.w, b.y0 + b.h * j / 5); g.stroke(); }
    g.strokeStyle = P2.rgba(C.ink, 0.6); g.lineWidth = Math.max(2, b.w * 0.012);
    g.strokeRect(b.x0 + b.w * 0.16, b.y0 + b.h * 0.2, b.w * 0.44, b.h * 0.42);
    g.beginPath();
    g.moveTo(b.x0 + b.w * 0.6, b.y0 + b.h * 0.2); g.lineTo(b.x0 + b.w * 0.72, b.y0 + b.h * 0.46);
    g.lineTo(b.x0 + b.w * 0.86, b.y0 + b.h * 0.2); g.stroke();
    g.strokeStyle = P2.rgba(C.red, 0.55); g.lineWidth = Math.max(1.6, b.w * 0.008);
    g.beginPath(); g.moveTo(b.x0 + b.w * 0.12, b.y0 + b.h * 0.78); g.lineTo(b.x0 + b.w * 0.88, b.y0 + b.h * 0.78); g.stroke();
    g.strokeRect(b.x0 + b.w * 0.74, b.y0 + b.h * 0.08, b.w * 0.16, b.h * 0.1);
  });
  P.innerShade(P2.shade(C.cream, -0.55), { alpha: 0.34, blurPx: 7 });
};
const held = K.popup(K.rect(1.06, 0.82, 1.42), planPrint,
  { x: -1.58, z: -1.02, order: 11, yaw: -0.22, edge: 0.03, res: 1.2, sway: 0.2 });
all.push(held);

// 右边：他手上那把扳手，和台子上那颗螺母
const wrenchPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  g.fillStyle = '#000';
  g.translate(0, 0.96);            // 卡片从地面立起来，但扳手本身停在他手上
  D.poly(g, [[-0.05, 0], [0.05, 0], [0.05, 0.34], [0.14, 0.42], [0.14, 0.58], [0.06, 0.64], [0.06, 0.7], [-0.06, 0.7], [-0.06, 0.64], [-0.14, 0.58], [-0.14, 0.42], [-0.05, 0.34]]);
}, { w: 0.34, h: 1.76, res: 110, name: 'wrench' });
all.push(K.popup(wrenchPts, print(C.steelDark, {
  marks: [{ type: 'dot', size: 0.03, density: 0.5, color: C.steel }],
}), { x: 2.80, z: -1.02, order: 11, yaw: 0.34, edge: 0.02, res: 1.1, sway: 0.24 }));
const nutPts = P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 0.82, rx: 0.24, ry: 0.24, lobes: 6, depth: 0.03 }), K.rnd, { amp: 0.003 });
all.push(K.popup(nutPts, print(C.steel, {
  marks: [{ type: 'dot', size: 0.02, density: 0.6 }],
  draw: ({ g, box }) => {
    g.strokeStyle = P2.rgba(C.ink, 0.45); g.lineWidth = Math.max(1, box.w * 0.08);
    g.beginPath(); g.ellipse(box.x0 + box.w / 2, box.y0 + box.h / 2, box.w * 0.22, box.h * 0.16, 0, 0, 7); g.stroke();
  },
}), { x: 3.6, z: -0.42, order: 22, edge: 0.02, res: 1.1, solid: 0.2 }));
all.push(crate(H, K, C, 3.6, -0.42, 0.5, 24));

// 后场
all.push(...wall(H, K, C, { z: -11.5, color: '#767b7e', windows: 4 }));
all.push(...gantry(H, K, C, -7.6, { half: 4.8, h: 4.4, order: 18 }));
all.push(...pipeRack(H, K, C, -3.4, -9.0, { w: 2.2, h: 2.3, order: 20 }));
all.push(...pipeRack(H, K, C, 3.4, -9.0, { w: 2.2, h: 2.3, order: 20 }));
[-4.6, 4.6].forEach((x, i) => all.push(...machine(H, K, C, x, -7.6, {
  w: 1.25, h: 2.8 + i * 0.4, color: P2.shade(C.steel, i ? 0.16 : 0.04), order: 27,
})));
all.push(...lamp(H, K, C, -2.4, -4.4, { y: 3.3, top: 5.5 }));
all.push(...lamp(H, K, C, 2.4, -4.4, { y: 3.3, top: 5.5 }));

// 左半边：图纸、档案、绘图台
all.push(frame(H, K, C, -5.6, { half: 2.0, h: 3.6, order: 48 }));
all.push(crate(H, K, C, -4.1, -3.3, 0.92, 25));
all.push(K.popup(K.rect(1.5, 1.0, 1.1), planPrint,
  { x: -4.1, z: -3.1, order: 24, yaw: 0.12, edge: 0.024, res: 1.1, level: true }));
all.push(...paperStack(H, K, C, -5.4, -1.4, { layers: 6, s: 0.94, order: 23 }));
all.push(...paperStack(H, K, C, -3.2, -2.0, { layers: 4, s: 0.82, order: 23 }));
all.push(banner(H, K, C, -5.4, -3.9, C.red, 0.82, 21));
all.push(...lamp(H, K, C, -3.5, -3.1, { y: 2.7, top: 4.4 }));

// 右半边：机体、齿轮、料箱、短传送带
all.push(...machine(H, K, C, 3.6, -3.1, { w: 1.3, h: 3.2, color: P2.shade(C.steel, 0.14), order: 26 }));
all.push(...gear(H, K, C, 3.0, -5.2, { r: 0.5, y: 2.4, order: 20 }));
all.push(...gear(H, K, C, 4.4, -4.4, { r: 0.34, y: 1.6, order: 20 }));
all.push(...partsBin(H, K, C, 3.3, -1.2, { s: 0.86, order: 24 }));
all.push(belt(H, K, C, -5.0, 9));
all.push(crate(H, K, C, 4.5, -2.2, 0.76, 25), crate(H, K, C, 4.2, 0.2, 0.68, 25));
all.push(banner(H, K, C, 4.8, -6.2, C.blue, 0.8, 21));

// 前景 filler：左边纸，右边铁
all.push(...scatter(H, K, C, -2.6, 1.9, { count: 18, spread: 2.4, order: 25, colors: [C.cream, C.paper, C.warm, '#e9dcc0'] }));
all.push(...scatter(H, K, C, 2.7, 1.9, { count: 18, spread: 2.4, order: 25, colors: [C.steel, C.steelDark, C.groundDark] }));
all.push(...paperStack(H, K, C, -2.9, 3.0, { layers: 5, s: 0.9, order: 24 }));
all.push(...paperStack(H, K, C, -4.4, 1.2, { layers: 4, s: 0.82, order: 24 }));
all.push(...partsBin(H, K, C, 3.1, 2.6, { s: 0.8, order: 24 }));
all.push(crate(H, K, C, -3.6, 2.4, 0.7, 26), crate(H, K, C, 3.7, 1.7, 0.72, 26));

const sheetBase = { y: held.group.position.y, r: held.group.rotation.z };
const seamBase = seamEdge.group.rotation.z;
H.onStep((t) => {
  held.group.rotation.z = sheetBase.r + 0.02 * Math.sin(t * 1.3);
  held.group.position.y = sheetBase.y + 0.02 * Math.sin(t * 1.6 + 0.6);
  seamEdge.group.rotation.z = seamBase + 0.012 * Math.sin(t * 1.1);
});

foldAll(H, all, { at: 0.12, stagger: 0.006, openAt: 1.12 });
camera(H, {
  duration: 4.5,
  from: { azim: -0.16, pitchDeg: 16, dist: 21, target: [0, 1.6, -1.9] },
  to: { azim: 0.04, pitchDeg: 18, dist: 18.2, target: [0, 1.75, -1.4] },
  dips: [{ at: 0.52, amount: 0.13, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 527, wind: [0.84, 0.4] });
life.fallers({ count: 38, cut: 'leaf', colors: [C.paper, C.cream, '#e9dcc0'], size: [0.06, 0.12], land: 6 });
life.motes({ count: 34, colors: ['#efe6d2', '#e2d8c0'], size: [0.02, 0.045], speed: [0.14, 0.36], height: [0.4, 3.4] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
