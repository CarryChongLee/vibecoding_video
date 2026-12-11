// 第 20 镜 · 但那套办法，没停：同一条线，背景从汽车厂滑到电子厂
// 构图：前景是同一条传送带（电路板与料盘），后景左半是汽车厂（窗、桁架、底盘），右半是电子厂（货架、屏幕、板卡）。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, chassis, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, paperStack, belt, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({
  ground: '#8b8a80', groundDark: '#767569', steel: '#6c747a', ink: '#33312a',
  red: '#9d4132', blue: '#3e5c72', pcb: '#5d7a52', gold: '#c39b52',
});
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -16, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 21, target: [0, 1.25, -3.4] } },
  testView: { dist: 20.8, target: [0, 1.25, -3.4] },
  focus: [0, 1.2, -3.4],
  lens: { greenDesat: 0.12, haze: '#4c4a42', hazeEnd: 58, hazeAmount: 0.1,
    exposure: 1.13, contrast: 1.17, saturation: 0.74, focusBand: 1.25, maxBlur: 3, aoTint: '#332c22' },
  light: { key: '#f4ecd6', keyIntensity: 2.68, fill: '#6f7280', fillIntensity: 0.95,
    leak: '#7a4e24', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.4, alpha: 0.28 },
  lines: [{ z: -7.6, color: C.warm, h: 0.08, alpha: 0.4 }, { z: 2.2, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 420);
const all = [];

// ---------- 远景墙 ----------
all.push(...wall(H, K, C, { z: -11, color: '#6e7478', windows: 6 }));

// ---------- 地标：一分为二的厂房背景板 ----------
const carPlantPrint = (P) => {
  const b = P.box;
  P.gradient('#7d7f74', '#63655c', 0.42);
  P.felt(0.6);
  P.draw((g) => {
    g.fillStyle = P2.rgba(C.cream, 0.45);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) {
      g.fillRect(b.x0 + b.w * (0.08 + c * 0.23), b.y0 + b.h * (0.1 + r * 0.13), b.w * 0.16, b.h * 0.08);
    }
    // 桁架
    g.strokeStyle = P2.rgba(C.ink, 0.55); g.lineWidth = Math.max(2, b.w * 0.012);
    g.beginPath(); g.moveTo(b.x0 + b.w * 0.04, b.y0 + b.h * 0.62); g.lineTo(b.x0 + b.w * 0.96, b.y0 + b.h * 0.62); g.stroke();
    for (let i = 0; i < 6; i++) {
      const x0 = b.x0 + b.w * (0.07 + i * 0.15);
      g.beginPath(); g.moveTo(x0, b.y0 + b.h * 0.62); g.lineTo(x0 + b.w * 0.07, b.y0 + b.h * 0.7); g.stroke();
    }
    // 车身剪影
    g.fillStyle = P2.rgba(C.ink, 0.7);
    g.beginPath();
    g.moveTo(b.x0 + b.w * 0.1, b.y0 + b.h * 0.86);
    g.lineTo(b.x0 + b.w * 0.34, b.y0 + b.h * 0.82);
    g.lineTo(b.x0 + b.w * 0.42, b.y0 + b.h * 0.74);
    g.lineTo(b.x0 + b.w * 0.64, b.y0 + b.h * 0.78);
    g.lineTo(b.x0 + b.w * 0.7, b.y0 + b.h * 0.86);
    g.closePath(); g.fill();
    g.beginPath(); g.arc(b.x0 + b.w * 0.22, b.y0 + b.h * 0.88, b.w * 0.035, 0, 7); g.fill();
    g.beginPath(); g.arc(b.x0 + b.w * 0.6, b.y0 + b.h * 0.88, b.w * 0.035, 0, 7); g.fill();
    g.fillStyle = P2.rgba(C.cream, 0.5);
    g.fillRect(b.x0, b.y0 + b.h * 0.955, b.w, b.h * 0.035);
  });
  P.innerShade('#2c2a22', { alpha: 0.36, blurPx: 9 });
};
const ePlantPrint = (P) => {
  const b = P.box;
  P.gradient('#8d9aa2', '#66737c', 0.44);
  P.felt(0.55);
  P.draw((g) => {
    // 货架
    g.fillStyle = P2.rgba('#3f4a52', 0.55);
    for (let r = 0; r < 3; r++) g.fillRect(b.x0 + b.w * 0.04, b.y0 + b.h * (0.16 + r * 0.24), b.w * 0.92, b.h * 0.022);
    // 板卡与屏幕
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x0 = b.x0 + b.w * (0.08 + c * 0.3), y0 = b.y0 + b.h * (0.2 + r * 0.24);
      g.fillStyle = P2.rgba(C.pcb, 0.9);
      g.fillRect(x0, y0, b.w * 0.2, b.h * 0.13);
      g.fillStyle = P2.rgba(C.gold, 0.8);
      for (let k = 0; k < 3; k++) g.fillRect(x0 + b.w * 0.02, y0 + b.h * (0.02 + k * 0.035), b.w * 0.16, b.h * 0.006);
      g.fillStyle = P2.rgba('#2c343a', 0.8);
      g.fillRect(x0 + b.w * 0.07, y0 + b.h * 0.05, b.w * 0.06, b.h * 0.05);
    }
    // 屏幕波形
    g.fillStyle = P2.rgba('#26313a', 0.86);
    g.fillRect(b.x0 + b.w * 0.62, b.y0 + b.h * 0.7, b.w * 0.3, b.h * 0.12);
    g.strokeStyle = P2.rgba('#9fd0b0', 0.85); g.lineWidth = Math.max(1.5, b.w * 0.006);
    g.beginPath();
    for (let i = 0; i <= 16; i++) {
      const x = b.x0 + b.w * (0.64 + i * 0.017), y = b.y0 + b.h * (0.76 - Math.sin(i * 0.9) * 0.04);
      i ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.stroke();
  });
  P.innerShade('#222c33', { alpha: 0.38, blurPx: 9 });
};
all.push(K.popup(K.rect(7.0, 5.6), carPlantPrint, { x: -3.7, z: -8.4, order: 15, level: true, edge: 0.045, res: 1.1, solid: 0.9 }));
all.push(K.popup(K.rect(7.0, 5.6), ePlantPrint, { x: 3.7, z: -8.4, order: 15, level: true, edge: 0.045, res: 1.1, solid: 0.9 }));
// 中线：细长的红色接缝，明确"同一条线"
all.push(K.popup(K.rect(0.34, 5.7), print(C.red, {
  marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
}), { x: 0, z: -8.3, order: 15.6, level: true, edge: 0.03, res: 0.8 }));

// 横匾：同一套办法
all.push(K.popup(K.rect(3.3, 1.35, 4.55), print(C.cream, {
  marks: [{ type: 'dot', size: 0.02, density: 0.8, alpha: 0.24 }],
  draw: (P) => {
    const b = P.box;
    text(P, '同一套办法', b.x0 + b.w * 0.13, b.y0 + b.h * 0.3, 0.4, P2.rgba(C.ink, 0.75));
    P.g.fillStyle = P2.rgba(C.red, 0.7);
    P.g.fillRect(b.x0 + b.w * 0.13, b.y0 + b.h * 0.54, b.w * 0.5, b.h * 0.05);
    // 左边小车、右边小芯片
    P.g.fillStyle = P2.rgba(C.ink, 0.6);
    P.g.fillRect(b.x0 + b.w * 0.12, b.y0 + b.h * 0.74, b.w * 0.3, b.h * 0.09);
    P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.18, b.y0 + b.h * 0.85, b.w * 0.03, 0, 7); P.g.fill();
    P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.36, b.y0 + b.h * 0.85, b.w * 0.03, 0, 7); P.g.fill();
    P.g.fillStyle = P2.rgba(C.pcb, 0.9);
    P.g.fillRect(b.x0 + b.w * 0.56, b.y0 + b.h * 0.72, b.w * 0.16, b.h * 0.14);
    P.g.strokeStyle = P2.rgba(C.gold, 0.9); P.g.lineWidth = Math.max(1, b.w * 0.008);
    for (let i = 0; i < 3; i++) {
      P.g.beginPath();
      P.g.moveTo(b.x0 + b.w * (0.58 + i * 0.05), b.y0 + b.h * 0.87);
      P.g.lineTo(b.x0 + b.w * (0.58 + i * 0.05), b.y0 + b.h * 0.71);
      P.g.stroke();
    }
  },
}), { x: 0, z: -8.1, order: 20, level: true, edge: 0.04, res: 1.3, sway: 0.14 }));

// ---------- 后景：汽车厂那半条线（底盘） ----------
all.push(...gantry(H, K, C, -7.5, { half: 4.7, h: 4.4, order: 18 }));
all.push(...pipeRack(H, K, C, -3.5, -6.8, { w: 2.4, h: 2.3, order: 21 }));
[-5.4, -4.2].forEach((x, i) => all.push(...gear(H, K, C, x, -5.6, { r: 0.5 - i * 0.06, y: 2.9, order: 19 - i })));
const backBelt = belt(H, K, C, -6.1, 18);
all.push(backBelt);
const backCars = [];
[-5.6, -2.6, 0.4, 3.4].forEach((x, i) => {
  const batch = chassis(H, K, C, x, -6.15, { order: 33 - i, scale: 0.92, seed: 4200 + i });
  batch.forEach((h) => backCars.push({ h, x: h.group.position.x }));
  all.push(...batch);
});
[-6.2, 6.2].forEach((x, i) => all.push(...machine(H, K, C, x, -6.4, {
  w: 1.3, h: 3.2 + i * 0.4, color: P2.shade(C.steel, i ? 0.16 : 0.04), order: 27,
})));
all.push(...lamp(H, K, C, -2.4, -5.2, { y: 3.3, top: 5.4 }));
all.push(...lamp(H, K, C, 2.4, -5.2, { y: 3.3, top: 5.4 }));

// ---------- 前景：电子厂那半条线（电路板与料盘） ----------
const frontBelt = belt(H, K, C, -0.3, 17);
all.push(frontBelt);
const pcbPrint = (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.pcb, 0.12), P2.shade(C.pcb, -0.18), 0.44);
  P.felt(0.5);
  P.draw((g) => {
    g.fillStyle = P2.rgba(C.gold, 0.8);
    for (let i = 0; i < 4; i++) {
      g.fillRect(b.x0 + b.w * 0.06, b.y0 + b.h * (0.18 + i * 0.18), b.w * 0.88, b.h * 0.03);
    }
    g.fillStyle = P2.rgba(C.ink, 0.72);
    for (let i = 0; i < 3; i++) g.fillRect(b.x0 + b.w * (0.14 + i * 0.28), b.y0 + b.h * 0.34, b.w * 0.16, b.h * 0.26);
    g.fillStyle = P2.rgba(C.cream, 0.5);
    g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.84, b.w * 0.3, b.h * 0.06);
  });
  P.innerShade('#24301f', { alpha: 0.42, blurPx: 7 });
};
const boards = [];
for (let i = 0; i < 13; i++) {
  const x = -6.4 + i * 1.05;
  const h = K.popup(K.rect(0.66, 0.46, 1.02), pcbPrint,
    { x, z: -0.28, order: 32 - i * 0.1, group: 'pcb', edge: 0.03, res: 1, solid: 0.2, yaw: (i % 2 ? 1 : -1) * 0.06 });
  boards.push({ h, x: h.group.position.x });
  all.push(h);
}
// 料盘（磁带盘）
[-4.6, 4.6].forEach((x, i) => {
  all.push(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 0.44, rx: 0.44, ry: 0.44, lobes: 12, depth: 0.05 }), K.rnd, { amp: 0.004 }),
    print(i ? C.blue : C.paper, {
      marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
      draw: (P) => {
        const b = P.box;
        P.g.strokeStyle = P2.rgba(C.ink, 0.55); P.g.lineWidth = Math.max(1.5, b.w * 0.04);
        P.g.beginPath(); P.g.ellipse(b.x0 + b.w / 2, b.y0 + b.h * 0.5, b.w * 0.2, b.h * 0.2, 0, 0, 7); P.g.stroke();
      },
    }), { x, z: -2.6, order: 28, level: true, edge: 0.03, res: 1, solid: 0.2 }));
});
// 屏幕 / 检测台
all.push(K.popup(K.rect(1.9, 1.15, 1.35), print('#39454e', {
  marks: [{ type: 'line', size: 0.04, alpha: 0.4 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba('#2a343c', 0.95);
    P.g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.16, b.w * 0.84, b.h * 0.64);
    P.g.strokeStyle = P2.rgba('#9fd0b0', 0.8); P.g.lineWidth = Math.max(1.4, b.w * 0.01);
    P.g.beginPath();
    for (let i = 0; i <= 14; i++) {
      const x = b.x0 + b.w * (0.12 + i * 0.054), y = b.y0 + b.h * (0.48 - Math.sin(i * 1.1) * 0.14);
      i ? P.g.lineTo(x, y) : P.g.moveTo(x, y);
    }
    P.g.stroke();
  },
}), { x: -5.6, z: -1.4, order: 29, level: true, edge: 0.035, res: 1.15, solid: 0.3, yaw: 0.26 }));

// ---------- 人：左灰工装、右蓝洁净工装 ----------
all.push(worker(H, K, C, -3.5, -3.4, { cloth: '#6a5c46', pose: 'stand', scale: 0.98, order: 14, yaw: 0.18 }));
all.push(worker(H, K, C, 3.5, -6.6, { cloth: '#8a7c60', pose: 'screw', scale: 0.94, order: 14.2, yaw: -0.2 }));
all.push(worker(H, K, C, -3.2, -1.1, { cloth: '#3e5c72', pose: 'screw', scale: 1.04, order: 14.4, yaw: 0.2 }));
all.push(worker(H, K, C, 3.3, -1.5, { cloth: '#4a6a80', pose: 'stand', scale: 1.02, order: 14.6, yaw: -0.24 }));
all.push(worker(H, K, C, 1.9, 1.0, { cloth: '#3e5c72', pose: 'stand', scale: 1.1, order: 13.6, yaw: -0.3 }));

// ---------- 中景侧件 ----------
[-5.6, 5.6].forEach((x, i) => {
  all.push(...partsBin(H, K, C, x, -3.9, { s: 0.8, order: 24 }));
  all.push(...paperStack(H, K, C, x * 0.86, -4.8, { layers: 4, s: 0.8, order: 23 }));
  all.push(crate(H, K, C, x * 0.9, 1.3, 0.66, 25));
  all.push(banner(H, K, C, x * 0.98, -5.2, i ? C.blue : C.red, 0.9, 18));
});
all.push(...scatter(H, K, C, 0, 1.9, { count: 36, spread: 4.0, order: 26, colors: [C.pcb, C.gold, C.paper, C.steel, C.cream] }));
// 近景料盘和小板卡
for (let i = 0; i < 10; i++) {
  const x = -4.0 + i * 0.9;
  all.push(K.popup(K.rect(0.36 + (i % 3) * 0.08, 0.26, 0.03), pcbPrint,
    { x, z: 2.0 + (i % 2) * 0.6, order: 27 - i * 0.01, edge: 0.02, res: 0.7, yaw: (i - 4.5) * 0.08 }));
}

H.onStep((t) => {
  const span = 17, shift = (t / 1.8) * 1.5;
  for (const b of boards) b.h.group.position.x = ((b.x + shift + span / 2) % span + span) % span - span / 2;
  for (const b of backCars) b.h.group.position.x = ((b.x + shift * 0.8 + span / 2) % span + span) % span - span / 2;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.15 });
camera(H, {
  duration: 2.8,
  from: { azim: -0.16, pitchDeg: 16, dist: 21, target: [0, 1.25, -3.4] },
  to: { azim: 0.04, pitchDeg: 19, dist: 17.5, target: [0, 1.35, -2.7] },
  dips: [{ at: 0.5, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 420, wind: [0.8, 0.42] });
life.fallers({ count: 34, cut: 'leaf', colors: [C.paper, C.cream], size: [0.07, 0.12], land: 5 });
life.puffs({ at: [{ object: all[0].group, offset: [0, 6.4, 0] }], perEmitter: 2, life: 4, rise: 0.36, size: [0.1, 0.18], colors: ['#ded4bc'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
