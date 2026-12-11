// 第 24 镜 · 福特真正造出来的，不是车
// 构图：半身剪影（礼帽、侧脸、西装肩线）立在左侧，右侧三只大齿轮与一段抽象的阶梯产线把它接走；
// 剪影边缘飘出的碎纸片飞向齿轮，纸的"人"化成纸的"机构"。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#a29a89', groundDark: '#87806f', steel: '#7e878b', ink: '#3a332a',
  red: '#8f4232', blue: '#3b5265', gold: '#c39b52', cream: '#f0e7d2',
});
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -16, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 17, dist: 21, target: [0, 1.9, -4.2] } },
  testView: { dist: 20.6, target: [0, 1.9, -4.2] },
  focus: [0, 1.9, -4.4],
  lens: { greenDesat: 0.12, haze: '#8a7a62', hazeEnd: 58, hazeAmount: 0.08,
    exposure: 1.2, contrast: 1.12, saturation: 0.76, focusBand: 1.25, maxBlur: 3, aoTint: '#3a3026' },
  light: { key: '#f8ecd2', keyIntensity: 2.9, fill: '#8b8171', fillIntensity: 1.12,
    leak: '#8a5a2c', softness: 0.4 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0.4, z: -3.0, alpha: 0.3 },
  rope: { x: -0.2, w: 0.1, color: '#8b7c62' },
  lines: [{ z: -7.4, color: C.warm, h: 0.08, alpha: 0.32 }, { z: 1.8, color: C.warm, h: 0.08, alpha: 0.34 }],
}));
const K = makeKit(H, 424);
const all = [];

// ---------- 远景：厂房墙与桁架，把上半幅填住 ----------
all.push(...wall(H, K, C, { z: -9.6, color: '#b8ae97', windows: 5, order: 60 }));
all.push(...gantry(H, K, C, -8.6, { half: 4.4, h: 4.8, order: 18, color: '#7d766a' }));
// 墙上的一道钢梁与两盏吊灯，别让上半幅空着
all.push(K.popup(K.rect(8.8, 0.24, 5.5), print(P2.shade(C.steel, 0.16), {
  light: 0.2, dark: -0.18, felt: 0.55, marks: [{ type: 'line', size: 0.04, alpha: 0.3 }],
}), { x: 0.1, z: -9.3, order: 58, level: true, edge: 0.025, res: 0.9 }));
[-2.4, 1.9].forEach((x) => all.push(...lamp(H, K, C, x, -8.9, { y: 4.5, top: 5.4 })));

// ---------- 地标：福特半身剪影 ----------
const [bustPts, bustPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  // 肩与胸
  g.fillStyle = ink(C.ink);
  D.poly(g, [[-1.3, 0], [1.3, 0], [1.16, 1.1], [0.72, 1.5], [-0.68, 1.52], [-1.12, 1.14]]);
  // 领口
  g.fillStyle = ink(P2.shade(C.ink, -0.26));
  D.poly(g, [[-0.44, 1.5], [0.0, 1.18], [0.44, 1.5], [0.2, 1.92], [-0.2, 1.92]]);
  // 脖子
  g.fillStyle = ink(P2.shade(C.ink, 0.1));
  D.rect(g, -0.22, 1.7, 0.44, 0.5, 0.04);
  // 头与侧脸（朝右）
  g.fillStyle = ink(P2.shade(C.ink, 0.06));
  D.ell(g, 0.02, 2.28, 0.42, 0.46);
  D.poly(g, [[0.34, 2.16], [0.6, 2.12], [0.46, 2.02], [0.36, 2.0]]);
  D.poly(g, [[0.34, 1.98], [0.52, 1.9], [0.34, 1.86]]);
  D.ell(g, 0.3, 2.44, 0.1, 0.06);
  // 礼帽
  g.fillStyle = ink(P2.shade(C.ink, -0.14));
  D.ell(g, 0.04, 2.68, 0.62, 0.1);
  D.rect(g, -0.34, 2.66, 0.7, 0.42, 0.05);
  g.fillStyle = ink(P2.shade(C.ink, -0.36), 'print');
  D.rect(g, -0.36, 2.72, 0.74, 0.07, 0.02);
  // 剪影上的纸边：一道奶油色轮廓光
  g.fillStyle = ink(P2.mix(C.ink, C.cream, 0.7), 'print');
  D.rect(g, 0.45, 2.12, 0.03, 0.32, 0.008);
  D.rect(g, 0.34, 1.9, 0.15, 0.03, 0.008);
  D.rect(g, -0.02, 2.72, 0.03, 0.36, 0.008);
  // 西装的翻领线与口袋巾
  g.fillStyle = ink(P2.mix(C.ink, C.cream, 0.55), 'print');
  D.poly(g, [[-0.36, 1.52], [-0.02, 1.16], [-0.06, 0.92], [-0.3, 1.1]]);
  D.rect(g, 0.36, 1.28, 0.14, 0.06, 0.01);
}, { w: 2.9, h: 3.25, name: 'fordBust' });
const bust = K.popup(bustPts, bustPaint, {
  x: -1.4, z: -5.7, scale: 1.34, order: 26, edge: 0.05, res: 1.15, solid: 0.82, sway: 0.05, yaw: 0.14,
});
all.push(bust);

// 剪影脚边的一小摞纸（他原本是纸做的）
all.push(...paperStack(H, K, C, -2.3, -3.7, { layers: 4, s: 0.7, order: 24 }));

// ---------- 齿轮：暖色高光 + 能读出的齿槽、内圈与轮辐 ----------
const gearFace = (col) => print(col, {
  light: 0.14, dark: -0.12, felt: 0.55, shade: 0.3, blur: 5,
  marks: [{ type: 'dot', size: 0.028, density: 0.45, alpha: 0.16 }],
  draw: (P) => {
    const b = P.box;
    const cx = b.x0 + b.w / 2, cy = b.y0 + b.h / 2, R = Math.min(b.w, b.h) / 2;
    const ink = P2.rgba('#3d352a', 0.72);
    // 亮色压线：齿轮被剪影的投影压暗时也能读出内圈与轮辐
    const pale = P2.rgba(C.cream, 0.72);
    // 齿根圈：把齿和外盘分开
    P.g.strokeStyle = pale; P.g.lineWidth = Math.max(2.5, R * 0.05);
    P.g.beginPath(); P.g.arc(cx, cy, R * 0.84, 0, 7); P.g.stroke();
    // 内圈
    P.g.strokeStyle = pale; P.g.lineWidth = Math.max(2.5, R * 0.075);
    P.g.beginPath(); P.g.arc(cx, cy, R * 0.46, 0, 7); P.g.stroke();
    // 轮辐
    P.g.strokeStyle = pale; P.g.lineWidth = Math.max(2, R * 0.1);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3 + 0.16;
      P.g.beginPath();
      P.g.moveTo(cx + Math.cos(a) * R * 0.22, cy + Math.sin(a) * R * 0.22);
      P.g.lineTo(cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8);
      P.g.stroke();
    }
    // 轮毂与螺栓
    P.g.fillStyle = P2.rgba(C.gold, 0.95);
    P.g.beginPath(); P.g.arc(cx, cy, R * 0.2, 0, 7); P.g.fill();
    P.g.strokeStyle = ink; P.g.lineWidth = Math.max(1.6, R * 0.04);
    P.g.beginPath(); P.g.arc(cx, cy, R * 0.2, 0, 7); P.g.stroke();
    P.g.fillStyle = P2.rgba('#3d352a', 0.8);
    P.g.beginPath(); P.g.arc(cx, cy, R * 0.07, 0, 7); P.g.fill();
    P.g.fillStyle = P2.rgba(C.cream, 0.75);
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5 + 0.2;
      P.g.beginPath();
      P.g.arc(cx + Math.cos(a) * R * 0.66, cy + Math.sin(a) * R * 0.66, R * 0.032, 0, 7);
      P.g.fill();
    }
  },
});
// 方齿轮廓：交替半径画出真正的齿形，不是花瓣
const gearPts = (y, r, teeth = 12) => {
  const n = teeth * 2, pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.06;
    const rr = i % 2 ? r * 0.8 : r;
    pts.push([Math.cos(a) * rr, y + Math.sin(a) * rr]);
  }
  return P2.roughen(pts, K.rnd, { amp: 0.006 });
};
const gears = [];
const bigGear = (x, z, r, y, order, col) => {
  const h = K.popup(gearPts(y, r), gearFace(col), { x, z, order, edge: 0.022, res: 1.05, solid: 0.22 });
  gears.push({ h, r: h.group.rotation.z });
  return h;
};
all.push(bigGear(1.7, -5.4, 1.05, 2.5, 23, '#cfc7b2'));
all.push(bigGear(2.55, -6.6, 0.7, 3.5, 22, '#c0b8a4'));
all.push(bigGear(0.9, -3.4, 0.52, 1.5, 25, P2.shade(C.gold, 0.28)));
all.push(bigGear(-3.05, -7.2, 0.66, 2.7, 21, '#c6bda8'));

// ---------- 抽象产线：右侧阶梯状的纸块与上面的小方块 ----------
const stepPrint = (i) => print(i % 2 ? P2.shade(C.steel, 0.3) : P2.shade(C.steel, 0.14), {
  light: 0.24, dark: -0.18, felt: 0.6, shade: 0.28,
  marks: [{ type: 'line', size: 0.05, alpha: 0.3 }, { type: 'dot', size: 0.022, density: 0.6, alpha: 0.22 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.cream, 0.6);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.08, b.w, b.h * 0.04);
    P.g.fillStyle = P2.rgba(C.gold, 0.66);
    P.g.fillRect(b.x0 + b.w * 0.1, b.y0 + b.h * 0.84, b.w * 0.8, b.h * 0.05);
  },
});
const steps = [];
for (let i = 0; i < 4; i++) {
  const hgt = 0.86 + i * 0.24;
  const h = K.popup(K.rect(0.6, hgt), stepPrint(i), {
    x: 0.2 + i * 0.68, z: -2.4 + (i % 2) * 0.1, order: 30 - i * 0.1,
    level: true, edge: 0.04, res: 0.95, solid: 0.45,
  });
  steps.push(h); all.push(h);
}
const tiles = [];
// 一条低矮的纸台面，把阶梯产线和小方块串起来
all.push(K.popup(K.rect(3.5, 0.2, 0.9), print(P2.shade(C.steel, 0.2), {
  light: 0.2, dark: -0.16, felt: 0.55, marks: [{ type: 'line', size: 0.05, alpha: 0.3 }],
}), { x: 1.25, z: -2.15, order: 31.5, level: true, edge: 0.03, res: 0.9, solid: 0.6 }));
for (let i = 0; i < 5; i++) {
  const x = 0.15 + i * 0.62;
  const h = K.popup(K.rect(0.3, 0.24, 1.06), print(i % 3 === 0 ? C.cream : C.gold, {
    light: 0.2, dark: -0.08, felt: 0.5,
    marks: [{ type: 'line', size: 0.03, alpha: 0.35 }],
  }), { x, z: -2.1, order: 33 - i * 0.05, edge: 0.018, res: 0.8, yaw: (i % 2 ? 1 : -1) * 0.07 });
  tiles.push({ h, x: h.group.position.x });
  all.push(h);
}
// 一条把剪影和阶梯接起来的窄带
all.push(K.popup(K.rect(2.4, 0.1, 0.02), print(C.gold, {
  light: 0.24, dark: -0.16, felt: 0.6, marks: [{ type: 'dot', size: 0.02, density: 0.5 }],
}), { x: -0.3, z: -3.2, order: 29, level: true, edge: 0.02, res: 0.9, yaw: 0.03 }));

// ---------- 化开的碎纸片：靠前景飞向齿轮 ----------
const flakes = [];
for (let i = 0; i < 11; i++) {
  const t = i / 10;
  const x = -0.25 + t * 2.2 + (K.rnd() - 0.5) * 0.4;
  const y = 1.2 + K.rnd() * 3.0;
  const w = 0.24 + K.rnd() * 0.18, hh = 0.15 + K.rnd() * 0.12;
  const h = K.popup(K.rect(w, hh, y), print(i % 3 === 0 ? P2.shade(C.ink, 0.16) : i % 3 === 1 ? C.cream : C.gold, {
    light: 0.18, dark: -0.12, felt: 0.5, marks: [{ type: 'dot', size: 0.02, density: 0.35 }],
  }), {
    x, z: -3.1 + K.rnd() * 1.7, order: 36 - i * 0.02, edge: 0.012, res: 0.75,
    yaw: (K.rnd() - 0.5) * 0.9,
  });
  flakes.push({ h, r: h.group.rotation.z, ph: K.rnd() * 6.28 });
  all.push(h);
}

// ---------- 中景侧件 ----------
all.push(...pipeRack(H, K, C, -2.9, -5.0, { w: 1.7, h: 2.3, order: 22 }));
all.push(...machine(H, K, C, -3.2, -2.8, { w: 0.8, h: 2.0, color: P2.shade(C.steel, 0.12), order: 27 }));
all.push(...machine(H, K, C, 2.35, -2.5, { w: 0.8, h: 2.2, color: P2.shade(C.steel, 0.26), order: 25 }));
// 料盘：卷起的纸带
[-2.6, 2.2].forEach((x, i) => {
  all.push(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 0.5, rx: 0.5, ry: 0.5, lobes: 12, depth: 0.06 }), K.rnd, { amp: 0.005 }),
    print(i ? C.paper : P2.shade(C.ground, 0.14), {
      marks: [{ type: 'dot', size: 0.02, density: 0.6 }],
      draw: (P) => {
        const b = P.box;
        P.g.strokeStyle = P2.rgba(C.ink, 0.34); P.g.lineWidth = Math.max(1.4, b.w * 0.03);
        for (let k = 1; k < 4; k++) { P.g.beginPath(); P.g.arc(b.x0 + b.w / 2, b.y0 + b.h / 2, b.w * (0.1 + k * 0.08), 0, 7); P.g.stroke(); }
      },
    }), { x, z: -4.2 + i * 1.1, order: 24, level: true, edge: 0.03, res: 1, solid: 0.2 }));
});
// 背影用的小纸人，做尺度参照
all.push(worker(H, K, C, -2.75, -1.5, { cloth: '#7a6f5c', pose: 'stand', scale: 0.88, order: 14, yaw: 0.3 }));
all.push(worker(H, K, C, 1.85, -1.2, { cloth: '#5a7a96', pose: 'screw', scale: 0.92, order: 14.2, yaw: -0.3 }));
all.push(...partsBin(H, K, C, -2.2, -1.9, { s: 0.62, order: 26, color: '#b3a992' }));
all.push(...partsBin(H, K, C, 2.45, -1.7, { s: 0.58, order: 26, color: '#b3a992' }));

// ---------- 近景：贴着画面下沿的体积件 ----------
all.push(...scatter(H, K, C, 0, 2.0, { count: 34, spread: 2.6, order: 26, colors: [P2.shade(C.ink, 0.1), C.gold, C.paper, C.steel, C.cream] }));
for (let i = 0; i < 4; i++) {
  const r = 0.22 + i * 0.05;
  all.push(...gear(H, K, C, -1.9 + i * 1.2, 2.2 + (i % 2) * 0.6, { r, y: r + 0.02, order: 27 - i * 0.1, color: i % 2 ? C.gold : P2.shade(C.cream, -0.16) }));
}
for (let i = 0; i < 5; i++) {
  all.push(K.popup(K.rect(0.7 + (i % 3) * 0.18, 0.09, 0.02), print(i % 2 ? C.cream : C.gold, {
    light: 0.16, dark: -0.1, felt: 0.5, marks: [{ type: 'line', size: 0.03, alpha: 0.4 }],
  }), { x: -1.9 + i * 0.95, z: 2.4 + (i % 3) * 0.3, order: 27 - i * 0.02, edge: 0.014, res: 0.7, yaw: (i - 2) * 0.16 }));
}
all.push(crate(H, K, C, -1.95, 2.55, 0.58, 25), crate(H, K, C, 1.95, 2.35, 0.52, 25));
all.push(...paperStack(H, K, C, 1.05, 2.95, { layers: 5, s: 0.84, order: 25 }));
all.push(...paperStack(H, K, C, -1.0, 3.0, { layers: 3, s: 0.7, order: 25 }));

H.onStep((t) => {
  for (const g of gears) g.h.group.rotation.z = g.r + Math.sin(t * 1.2 + g.r * 3) * 0.015;
  const span = 10, shift = (t / 2.4) * 1.0;
  for (const b of tiles) b.h.group.position.x = ((b.x - shift + span / 2) % span + span) % span - span / 2;
  for (const f of flakes) f.h.group.rotation.z = f.r + Math.sin(t * 1.5 + f.ph) * 0.22;
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 1.16 });
camera(H, {
  duration: 3.0,
  from: { azim: -0.14, pitchDeg: 16, dist: 21.2, target: [0, 1.9, -4.2] },
  to: { azim: 0.05, pitchDeg: 18, dist: 19.6, target: [-0.35, 1.95, -4.0] },
  dips: [{ at: 0.52, amount: 0.1, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 5, seed: 424, wind: [0.74, 0.4] });
life.fallers({ count: 30, cut: 'leaf', colors: [C.paper, C.gold, C.cream], size: [0.06, 0.12], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
