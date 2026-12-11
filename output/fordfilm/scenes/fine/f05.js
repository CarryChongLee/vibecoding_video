// 05 · 高地公园工厂 —— 石砌门楼，Highland Park 门楣，两扇门缓缓向内让开
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, lamp, worker, chassis, crate, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({
  ground: '#b0aa99', groundDark: '#98927f', steel: '#6a7178', steelDark: '#43484e',
  ink: '#353027', warm: '#e7b97a', red: '#9c3f2c', blue: '#40566a', cream: '#f2e7cf',
});
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -16, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 23, target: [0, 1.25, -4.0] } },
  testView: { dist: 22.8, target: [0, 1.25, -4.0] },
  focus: [0, 1.25, -4.0],
  lens: { greenDesat: 0.1, haze: '#cdbb99', hazeEnd: 56, hazeAmount: 0.12,
    exposure: 1.14, contrast: 1.16, saturation: 0.74, focusBand: 1.25, maxBlur: 3, aoTint: '#4a3520' },
  light: { key: '#f8e8c9', keyIntensity: 2.8, fill: '#756a58', fillIntensity: 0.92,
    leak: '#8a5a2c', softness: 0.4 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -5.6, alpha: 0.34 },
  rope: { x: -3.4, w: 0.09, color: '#9a8b6a' },
  lines: [{ z: -6.2, color: C.warm, h: 0.09, alpha: 0.4 }, { z: 1.8, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 205);
const all = [];

// 门后的车间：一亮到底的纸背景、几台机器与三台底盘，门开时慢慢露出来
all.push(K.popup(K.rect(6.8, 4.6), print(P2.shade(C.cream, 0.06), {
  light: 0.24, dark: -0.1, felt: 0.5, shade: 0.18,
  marks: [{ type: 'dot', size: 0.018, density: 0.7, alpha: 0.14 }],
  draw: ({ g, box }) => {
    const gl = g.createLinearGradient(0, box.y0 + box.h * 0.55, 0, box.y0 + box.h);
    gl.addColorStop(0, P2.rgba(C.warm, 0.05)); gl.addColorStop(1, P2.rgba(C.warm, 0.4));
    g.fillStyle = gl; g.fillRect(box.x0, box.y0, box.w, box.h);
  },
}), { x: 0, z: -12.2, order: 58, edge: 0.03, res: 0.6 }));
all.push(...gantry(H, K, C, -9.6, { half: 3.4, h: 4.0, order: 44 }));
[-1.95, 1.95].forEach((x, i) => all.push(...machine(H, K, C, x, -9.0, {
  w: 1.2, h: 2.7 + i * 0.4, color: P2.shade(C.steel, i ? 0.14 : 0.02), order: 34 - i,
})));
all.push(...pipeRack(H, K, C, -2.6, -10.4, { w: 2.4, h: 2.3, order: 40 }));
all.push(...pipeRack(H, K, C, 2.6, -10.4, { w: 2.4, h: 2.3, order: 40 }));
[[0.0, -7.4], [-1.15, -8.6], [1.15, -8.6]].forEach(([x, z], i) => all.push(...chassis(H, K, C, x, z, {
  order: 30 - i, scale: 0.8, seed: 3500 + i,
})));
all.push(...lamp(H, K, C, 0, -8.8, { y: 3.0, top: 5.2 }));

// 两翼的厂房剪影，把门框住
const wingPts = (w, h) => P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -w / 2, 0, w, h * 0.66, 0.05);
  for (let i = 0; i < 3; i++) {
    const x0 = -w / 2 + i * (w / 3);
    D.poly(g, [[x0, h * 0.6], [x0 + w / 3 * 0.72, h * 0.6], [x0 + w / 3 * 0.72, h], [x0, h * 0.82]]);
  }
}, { w: w + 0.3, h: h + 0.2, res: 52, name: 'wing' });
[[-5.3, 4.2, '#8a806d'], [5.3, 4.5, '#7f7664']].forEach(([x, h, col], i) => {
  all.push(K.popup(wingPts(2.6, h), print(col, {
    felt: 0.45, shade: 0.3,
    marks: [{ type: 'brick', size: 0.1, alpha: 0.2 }],
    draw: ({ g, box }) => {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        g.fillStyle = P2.rgba((r + c + i) % 3 ? '#3a342c' : C.warm, (r + c + i) % 3 ? 0.32 : 0.5);
        g.fillRect(box.x0 + box.w * (0.12 + c * 0.2), box.y0 + box.h * (0.42 + r * 0.13), box.w * 0.08, box.h * 0.055);
      }
    },
  }), { x, z: -5.0 - i * 0.4, order: 46, edge: 0.03, res: 0.65 }));
});

// 地标：石砌门楼（墩、楣、檐口连成一张 U 形纸件），门楣印 Highland Park
const gatePts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  const PW = 0.9, GH = 4.35, OPEN = 2.5;
  D.rect(g, -OPEN - PW, 0, PW, GH, 0.04);
  D.rect(g, OPEN, 0, PW, GH, 0.04);
  D.rect(g, -OPEN - PW, 3.5, (OPEN + PW) * 2, 0.24, 0.02);
  D.rect(g, -OPEN - PW - 0.22, GH - 1.0, (OPEN + PW + 0.22) * 2, 1.0, 0.03);
  D.rect(g, -OPEN - PW - 0.4, GH - 0.22, (OPEN + PW + 0.4) * 2, 0.26, 0.02);
  D.rect(g, -OPEN - PW - 0.12, GH - 1.28, PW + 0.24, 0.16, 0.02);
  D.rect(g, OPEN - 0.12, GH - 1.28, PW + 0.24, 0.16, 0.02);
}, { w: 7.6, h: 4.8, res: 64, name: 'gate' });

const gatePrint = print('#a89b83', {
  light: 0.16, dark: -0.2, felt: 0.45, shade: 0.34,
  marks: [{ type: 'tick', size: 0.06, alpha: 0.18 }],
  draw: ({ g, box, P }) => {
    // 石缝
    g.strokeStyle = P2.rgba(C.ink, 0.16); g.lineWidth = Math.max(1, box.w * 0.0022);
    for (let i = 0; i < 14; i++) {
      const y = box.y0 + box.h * (0.3 + i * 0.05);
      g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x0 + box.w, y); g.stroke();
    }
    // 门楣内框与刻字
    g.fillStyle = P2.rgba(C.ink, 0.18);
    g.fillRect(box.x0 + box.w * 0.12, box.y0 + box.h * 0.04, box.w * 0.76, box.h * 0.015);
    g.fillRect(box.x0 + box.w * 0.12, box.y0 + box.h * 0.225, box.w * 0.76, box.h * 0.015);
    text(P, 'HIGHLAND PARK', box.x0 + box.w * 0.5, box.y0 + box.h * 0.81, 0.4, P2.rgba(C.cream, 0.92), { align: 'center' });
    g.fillStyle = P2.rgba(C.red, 0.5);
    g.fillRect(box.x0 + box.w * 0.44, box.y0 + box.h * 0.13, box.w * 0.12, box.h * 0.012);
    // 墩上的压顶线与门洞侧的光
    g.fillStyle = P2.rgba(C.cream, 0.18);
    g.fillRect(box.x0 + box.w * 0.03, box.y0 + box.h * 0.27, box.w * 0.02, box.h * 0.72);
    g.fillRect(box.x0 + box.w * 0.95, box.y0 + box.h * 0.27, box.w * 0.02, box.h * 0.72);
  },
});
all.push(K.popup(gatePts, gatePrint, { x: 0, z: -3.45, order: 12, edge: 0.05, res: 0.9, solid: 0.7 }));

// 两扇门：支点在外侧墩边，绕 y 轴向里转开（纸页厚度的边会先亮起来）
const doorPrint = (mirror) => (P) => {
  const b = P.box;
  P.gradient(P2.shade('#6b3b2f', 0.1), P2.shade('#6b3b2f', -0.22), 0.44);
  P.felt(0.45);
  P.marks('panel', { color: P2.shade('#52291f', -0.1), alpha: 0.38, size: 0.1 });
  P.draw((g) => {
    g.strokeStyle = P2.rgba(C.cream, 0.34); g.lineWidth = Math.max(1.5, b.w * 0.014);
    for (let i = 0; i < 3; i++) g.strokeRect(b.x0 + b.w * (0.12 + i * 0.27), b.y0 + b.h * 0.3, b.w * 0.2, b.h * 0.5);
    g.fillStyle = P2.rgba(C.cream, 0.5);
    g.fillRect(b.x0 + b.w * 0.33, b.y0 + b.h * 0.12, b.w * 0.34, b.h * 0.09);
    g.fillStyle = P2.rgba(C.warm, 0.55);
    g.beginPath(); g.arc(b.x0 + b.w * (mirror ? 0.22 : 0.78), b.y0 + b.h * 0.55, b.w * 0.045, 0, 7); g.fill();
    g.fillStyle = P2.rgba(C.cream, 0.3);
    g.fillRect(b.x0 + b.w * 0.06, b.y0 + b.h * 0.9, b.w * 0.88, b.h * 0.03);
  });
  P.innerShade(P2.shade('#3a2118', -0.3), { alpha: 0.4, blurPx: 7 });
};

const leafPts = (dir) => [[0, 0], [dir * 2.5, 0], [dir * 2.5, 3.2], [0, 3.2]];
const doorL = K.popup(leafPts(1), doorPrint(false), { x: -2.5, z: -3.12, order: 10, edge: 0.045, res: 1.05 });
const doorR = K.popup(leafPts(-1), doorPrint(true), { x: 2.5, z: -3.12, order: 10, edge: 0.045, res: 1.05 });
all.push(doorL, doorR);

// 前景：两个刚走到门口的人、木箱、纸堆、零件箱
all.push(worker(H, K, C, -2.15, 1.9, { cloth: '#4a5f72', pose: 'stand', scale: 0.98, order: 16, yaw: 0.1 }));
all.push(worker(H, K, C, 2.2, 2.7, { cloth: '#7a6b54', pose: 'screw', scale: 0.92, order: 17, yaw: -0.12 }));
all.push(...paperStack(H, K, C, -2.5, 1.0, { layers: 5, s: 0.8, order: 21 }));
all.push(...paperStack(H, K, C, 2.45, 1.55, { layers: 4, s: 0.72, order: 22 }));
all.push(crate(H, K, C, -3.05, 3.3, 0.66, 25), crate(H, K, C, 2.95, 3.6, 0.68, 25));
all.push(...partsBin(H, K, C, -1.35, 3.2, { s: 0.66, order: 24 }));
all.push(...partsBin(H, K, C, 1.4, 1.0, { s: 0.6, order: 24 }));
all.push(...scatter(H, K, C, 0, 2.4, { count: 30, spread: 2.8, order: 26, colors: [C.paper, C.cream, C.steel, '#8d8677'] }));

const yawL = doorL.group.rotation.y, yawR = doorR.group.rotation.y;
H.onStep((t) => {
  const k = Math.min(1, Math.max(0, (t - 1.18) / 1.15));
  const e = k < 1 ? 0.5 - 0.5 * Math.cos(Math.PI * k) : 1;
  doorL.group.rotation.y = yawL + 1.15 * e;
  doorR.group.rotation.y = yawR - 1.15 * e;
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 0.95 });
camera(H, {
  duration: 2.6,
  from: { azim: -0.14, pitchDeg: 15, dist: 23, target: [0, 1.25, -4.0] },
  to: { azim: 0.03, pitchDeg: 17, dist: 16.5, target: [0, 1.35, -3.8] },
  dips: [{ at: 0.48, amount: 0.1, width: 0.09 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 215, wind: [0.82, 0.42] });
life.fallers({ count: 36, cut: 'leaf', colors: [C.cream, C.paper, C.warm], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
