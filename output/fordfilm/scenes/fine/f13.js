// 13 · 五美元：一张巨钞落下来，旁边的纸工人笑开了
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({ ground: '#9fa08c', groundDark: '#878874', steel: '#767f84', ink: '#33362b',
  red: '#9d4132', blue: '#3f5c70', green: '#5e6a52' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 14, dist: 22, target: [0, 2.0, -2.6] } },
  testView: { dist: 21.8, target: [0, 2.0, -2.6] },
  focus: [0, 2.0, -2.6],
  lens: { greenDesat: 0.12, haze: '#42463a', hazeEnd: 56, hazeAmount: 0.1,
    exposure: 1.14, contrast: 1.15, saturation: 0.76, focusBand: 1.25, maxBlur: 3, aoTint: '#2b3324' },
  light: { key: '#f7ecd2', keyIntensity: 2.75, fill: '#6f7161', fillIntensity: 0.95,
    leak: '#7a5526', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.4, alpha: 0.3 },
  lines: [{ z: -6.8, color: C.warm, h: 0.07, alpha: 0.36 }, { z: 1.8, color: C.warm, h: 0.07, alpha: 0.38 }],
}));
const K = makeKit(H, 313);
const all = [];

// 远景
all.push(...wall(H, K, C, { z: -11.6, color: '#757770', windows: 4 }));
all.push(...gantry(H, K, C, -8.6, { half: 4.6, h: 4.2, order: 18 }));
[-3.3, 3.3].forEach((x, i) => {
  [-7.0, -5.4].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.15, h: 2.4 + j * 0.4, color: P2.shade(C.steel, j % 2 ? 0.16 : 0.04), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.84, -8.8, { w: 2.0, h: 2.0, order: 21 }));
  all.push(...lamp(H, K, C, x * 0.9, -4.2, { y: 3.3, top: 5.3 }));
  all.push(banner(H, K, C, x, -7.4 + i * 0.6, i ? C.blue : C.red, 0.8, 19));
});

// 地标：巨大五美元纸钞
// 字一律用 common.js 的 text()：字号按卡片形状单位给，正立不镜像

// 地标：巨大五美元纸钞（cream 纸面 + 深绿/棕印刷）
const NOTE_W = 3.62, NOTE_H = 1.74;
const notePts = P2.roughen([
  [-NOTE_W / 2, 0], [NOTE_W / 2, 0], [NOTE_W / 2, NOTE_H - 0.16], [NOTE_W / 2 - 0.16, NOTE_H],
  [-NOTE_W / 2 + 0.16, NOTE_H], [-NOTE_W / 2, NOTE_H - 0.16],
], K.rnd, { amp: 0.004 });
const notePrint = (P) => {
  const b = P.box, g = P.g;
  const W = b.w, H = b.h;
  const IN = '#2f4433', BROWN = '#6d4a2b';
  const cx = b.x0 + W * 0.5, cy = b.y0 + H * 0.465;
  P.gradient(P2.shade('#efe9cf', 0.08), P2.shade('#d8dcc0', -0.04), 0.44);
  P.felt(0.5);
  P.marks('dot', { color: P2.rgba(IN, 0.7), alpha: 0.1, size: 0.012, density: 0.9 });
  P.draw(() => {
    // 内场：纸面比边框浅，避免整张一片绿
    g.fillStyle = P2.rgba('#f4f0da', 0.9);
    g.fillRect(b.x0 + W * 0.045, b.y0 + H * 0.075, W * 0.91, H * 0.85);
    // 双线边框
    g.strokeStyle = P2.rgba(IN, 0.92); g.lineWidth = H * 0.024;
    g.strokeRect(b.x0 + W * 0.035, b.y0 + H * 0.055, W * 0.93, H * 0.89);
    g.strokeStyle = P2.rgba(BROWN, 0.8); g.lineWidth = H * 0.009;
    g.strokeRect(b.x0 + W * 0.056, b.y0 + H * 0.088, W * 0.888, H * 0.824);
    // 回纹带：顶部一排方折勾（下边留白给面额）
    const cell = H * 0.055;
    g.strokeStyle = P2.rgba(IN, 0.6); g.lineWidth = H * 0.010; g.lineCap = 'butt';
    const yb = b.y0 + H * 0.755;
    g.beginPath();
    for (let x = b.x0 + W * 0.085; x < b.x0 + W * 0.9 - cell * 1.4; x += cell * 1.8) {
      g.moveTo(x, yb); g.lineTo(x, yb + cell * 0.72);
      g.lineTo(x + cell, yb + cell * 0.72); g.lineTo(x + cell, yb + cell * 0.18);
      g.lineTo(x + cell * 0.4, yb + cell * 0.18); g.lineTo(x + cell * 0.4, yb + cell * 0.46);
    }
    g.stroke();
    // 中央椭圆徽章 + 头像剪影
    g.fillStyle = P2.rgba('#efe8cd', 0.96);
    g.beginPath(); g.ellipse(cx, cy, W * 0.115, H * 0.195, 0, 0, 7); g.fill();
    g.strokeStyle = P2.rgba(BROWN, 0.9); g.lineWidth = H * 0.018;
    g.beginPath(); g.ellipse(cx, cy, W * 0.106, H * 0.178, 0, 0, 7); g.stroke();
    g.strokeStyle = P2.rgba(IN, 0.55); g.lineWidth = H * 0.007;
    g.beginPath(); g.ellipse(cx, cy, W * 0.122, H * 0.207, 0, 0, 7); g.stroke();
    g.fillStyle = P2.rgba('#7d5b38', 0.55);
    g.beginPath(); g.moveTo(cx - W * 0.088, cy - H * 0.16);
    g.quadraticCurveTo(cx - W * 0.084, cy + H * 0.02, cx, cy + H * 0.06);
    g.quadraticCurveTo(cx + W * 0.084, cy + H * 0.02, cx + W * 0.088, cy - H * 0.16);
    g.closePath(); g.fill();
    g.fillStyle = P2.rgba('#8a6440', 0.7);
    g.beginPath(); g.ellipse(cx, cy + H * 0.055, W * 0.044, H * 0.058, 0, 0, 7); g.fill();
    // 两侧细齿纹（左右留白处，避免大片空白）
    g.fillStyle = P2.rgba(IN, 0.16);
    for (let i = 0; i < 7; i++) {
      const yy = b.y0 + H * (0.30 + i * 0.058);
      g.fillRect(b.x0 + W * 0.075, yy, W * 0.045, H * 0.008);
      g.fillRect(b.x0 + W * 0.88, yy, W * 0.045, H * 0.008);
    }
    // 左右大 5（标题级字形：远大于卡宽的 10%）
    text(P, '5', b.x0 + W * 0.135, cy + H * 0.02, W * 0.13, IN, { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
    text(P, '5', b.x0 + W * 0.865, cy + H * 0.02, W * 0.13, IN, { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
    // 面额主标（约为卡宽的 10%）
    text(P, 'FIVE DOLLARS', cx, b.y0 + H * 0.195, W * 0.086, IN, { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
    // 顶部小字与系列号
    text(P, 'UNITED STATES NOTE', cx, b.y0 + H * 0.872, W * 0.030, BROWN, { align: 'center', baseline: 'middle' });
    text(P, 'SERIES 1914', cx, b.y0 + H * 0.692, W * 0.026, BROWN, { align: 'center', baseline: 'middle' });
    // 序列号
    text(P, 'A 0 4 4 9 2 1 7', b.x0 + W * 0.20, b.y0 + H * 0.315, W * 0.028, IN, { align: 'center', baseline: 'middle' });
    text(P, 'A 0 4 4 9 2 1 7', b.x0 + W * 0.80, b.y0 + H * 0.315, W * 0.028, IN, { align: 'center', baseline: 'middle' });
  });
  P.innerShade(P2.shade('#8d9a80', -0.55), { alpha: 0.36, blurPx: 7 });
};
const note = K.popup(notePts, notePrint, { x: 0, z: -2.6, order: 11.5, edge: 0.045, res: 1.55, solid: 0, sway: 0 });
all.push(note);

const noteSmall = (x, z, s, order) => {
  const pts = P2.roughen([
    [-1.35 * s, 0], [1.35 * s, 0], [1.35 * s, 0.6 * s], [1.2 * s, 0.68 * s], [-1.2 * s, 0.68 * s], [-1.35 * s, 0.6 * s],
  ], K.rnd, { amp: 0.003 });
  return K.popup(pts, print('#d9dcc2', {
    light: 0.14, dark: -0.16, felt: 0.5,
    marks: [{ type: 'dot', size: 0.016, density: 0.9, alpha: 0.2 }],
    draw: (P) => {
      const b = P.box, g = P.g;
      g.strokeStyle = P2.rgba('#2f4433', 0.8); g.lineWidth = b.h * 0.11;
      g.strokeRect(b.x0 + b.w * 0.07, b.y0 + b.h * 0.12, b.w * 0.86, b.h * 0.76);
      g.beginPath(); g.ellipse(b.x0 + b.w * 0.5, b.y0 + b.h * 0.5, b.w * 0.15, b.h * 0.25, 0, 0, 7); g.stroke();
      g.lineWidth = b.h * 0.06;
      g.beginPath(); g.ellipse(b.x0 + b.w * 0.5, b.y0 + b.h * 0.52, b.w * 0.07, b.h * 0.12, 0, 0, 7); g.stroke();
      text(P, '5', b.x0 + b.w * 0.2, b.y0 + b.h * 0.68, b.h * 0.4, '#2f4433', { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
      text(P, '5', b.x0 + b.w * 0.8, b.y0 + b.h * 0.68, b.h * 0.4, '#2f4433', { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
      text(P, 'FIVE', b.x0 + b.w * 0.24, b.y0 + b.h * 0.26, b.h * 0.17, '#6d4a2b', { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
      text(P, 'DOLLARS', b.x0 + b.w * 0.72, b.y0 + b.h * 0.26, b.h * 0.13, '#6d4a2b', { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
    },
  }), { x, z, order, edge: 0.03, res: 0.8, sway: 0, yaw: 0.1 });
};
const fly1 = noteSmall(-1.8, -3.1, 1.0, 16);
const fly2 = noteSmall(1.9, -2.7, 0.86, 17);
all.push(fly1, fly2);

// 开心纸工人：举起双臂
const cheer = (x, z, cloth, s, order, yaw) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    const D = P2.draw2;
    g.fillStyle = ink(P2.shade(cloth, -0.2)); D.rect(g, -0.12, 0, 0.24, 0.62, 0.05);
    g.fillStyle = ink(cloth); D.poly(g, [[-0.32, 0.56], [0.32, 0.56], [0.25, 1.4], [-0.25, 1.4]]);
    g.fillStyle = ink(P2.shade(cloth, 0.1));
    D.poly(g, [[-0.24, 1.18], [-0.74, 1.7], [-0.6, 1.86], [-0.14, 1.32]]);
    D.poly(g, [[0.24, 1.18], [0.74, 1.7], [0.6, 1.86], [0.14, 1.32]]);
    g.fillStyle = ink('#dfbf96'); D.ell(g, -0.7, 1.86, 0.12, 0.12); D.ell(g, 0.7, 1.86, 0.12, 0.12);
    g.fillStyle = ink(P2.shade(cloth, -0.22)); D.rect(g, -0.24, 0.86, 0.48, 0.07, 0.02);
    g.fillStyle = ink('#e2c49c'); D.rect(g, -0.09, 1.3, 0.18, 0.34, 0.04);
    D.ell(g, 0, 1.62, 0.2, 0.22);
    g.fillStyle = ink(P2.shade(cloth, -0.3)); D.poly(g, [[-0.34, 1.76], [0.34, 1.76], [0, 2.0]]);
    g.fillStyle = ink('#3a2c20', 'print');
    D.ell(g, -0.075, 1.66, 0.022, 0.028); D.ell(g, 0.075, 1.66, 0.022, 0.028);
    g.fillStyle = ink('#8d4a38', 'print');
    D.rect(g, -0.085, 1.54, 0.17, 0.028, 0.012);
    D.ell(g, -0.095, 1.55, 0.018, 0.015); D.ell(g, 0.095, 1.55, 0.018, 0.015);
  }, { w: 1.55, h: 2.15, name: 'cheer' });
  return H.popup(pts, paint, { x, z, yaw, scale: s, order, sway: 0.5, solid: 0.3, edge: 0.03 });
};
const cheers = [
  cheer(-2.5, -1.2, '#3f5c70', 1.02, 14, 0.05),
  cheer(2.5, -0.9, '#7a6b54', 1.0, 14.2, -0.08),
  cheer(1.8, 3.0, '#8a7c60', 0.9, 15, 0.1),
];
all.push(...cheers);
all.push(worker(H, K, C, -1.1, 2.5, { cloth: '#5a6a7c', scale: 0.86, order: 16, yaw: 0.12 }));
all.push(worker(H, K, C, 1.8, -3.6, { cloth: '#6a5c46', scale: 0.9, order: 18, yaw: -0.15 }));

// 地面：箱子、纸堆、零件、硬币
all.push(crate(H, K, C, -2.5, 1.6, 0.62, 24), crate(H, K, C, 2.3, 2.4, 0.58, 24));
all.push(...paperStack(H, K, C, -1.9, 2.9, { layers: 5, s: 0.8, order: 23 }));
all.push(...partsBin(H, K, C, 1.9, -0.4, { s: 0.68, order: 24 }));
all.push(...partsBin(H, K, C, -1.7, -4.2, { s: 0.64, order: 24 }));
all.push(...scatter(H, K, C, 0, 2.2, { count: 46, spread: 4.2, order: 25, colors: ['#c9a24e', C.warm, C.cream, C.paper, '#a98a4c'] }));

H.onStep((t) => {
  if (t > 1.15) {
    const u = Math.min(1, (t - 1.15) / 2.1);
    const e = 1 - (1 - u) * (1 - u);
    note.group.position.y = 0.02 + 1.15 + 2.95 * (1 - e);
    note.group.position.x = 0.22 * Math.sin((1 - e) * 2.2);
    note.group.rotation.z = 0.035 * Math.sin(t * 2.1);
    fly1.group.position.y = 0.02 + 1.9 + 0.16 * Math.sin(t * 1.9);
    fly2.group.position.y = 0.02 + 2.5 + 0.12 * Math.sin(t * 1.6 + 1.2);
  }
  cheers.forEach((c, i) => {
    c.group.position.y = 0.02 + Math.max(0, 0.075 * Math.sin(t * 3.2 + i * 1.4));
  });
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.1 });
camera(H, {
  duration: 4.2,
  from: { azim: -0.13, pitchDeg: 14, dist: 22, target: [0, 2.0, -2.6] },
  to: { azim: 0.04, pitchDeg: 16, dist: 19.2, target: [0, 1.8, -2.2] },
  dips: [{ at: 0.54, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 313, wind: [0.82, 0.42] });
life.fallers({ count: 42, cut: 'flake', colors: ['#c9d4bc', C.cream, C.paper], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
