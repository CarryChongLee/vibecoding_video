// 第 18 镜 · 汽车第一次从富人的玩具，变成普通人家的工具
// 构图：画面正中一条界绳把台面劈成两半——左边一台高顶豪华车与穿制服的司机，右边一台瘦小的 T 型车与一家人。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#b3ac9c', groundDark: '#9a9384', steel: '#6b6f70',
  ink: '#3a3229', red: '#8a3a2e', blue: '#2f4a63', gold: '#c39b52', green: '#5d6d52',
});
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 21, target: [0, 1.4, -3.0] } },
  testView: { dist: 20.6, target: [-0.4, 1.4, -3.0] },
  focus: [-0.2, 1.4, -3.0],
  lens: { greenDesat: 0.08, haze: '#d8c8a8', hazeEnd: 58, hazeAmount: 0.1,
    exposure: 1.16, contrast: 1.16, saturation: 0.8, focusBand: 1.2, maxBlur: 3, aoTint: '#4a321c' },
  light: { key: '#f7e8ca', keyIntensity: 2.74, fill: '#7a6d5d', fillIntensity: 0.96,
    leak: '#8a5a2c', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: -0.9, z: -1.6, alpha: 0.3 },
  rope: { x: 0.1, w: 0.1, color: '#8a7d63' },
  lines: [{ z: -6.0, color: C.warm, h: 0.09, alpha: 0.42 }, { z: 2.1, color: C.warm, h: 0.08, alpha: 0.38 }],
}));
const K = makeKit(H, 418);
const all = [];

// 模板的 print 画布是「单位→像素 + 上下翻转」的坐标系，直接 fillText 会把字形放大翻转成色块；
// 这里把文字提到像素坐标系里画，卡片上的字才真的可读。
const text = (P, str, x, y, size, color) => {
  const g = P.g;
  const m = g.getTransform();
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color;
  g.font = `bold ${Math.max(6, Math.round(size * m.a))}px "Microsoft YaHei","PingFang SC",sans-serif`;
  g.textBaseline = 'alphabetic';
  g.fillText(str, m.a * x + m.e, m.d * y + m.f);
  g.restore();
};

// ---------- 远景：车行后墙与棚架，把上半幅填住 ----------
all.push(...wall(H, K, C, { z: -11.4, color: '#c3b99f', windows: 6, order: 60 }));
all.push(...gantry(H, K, C, -9.6, { half: 4.6, h: 5.0, order: 18, color: '#7a7367' }));
// 墙上的 FORD 招牌
all.push(K.popup(K.rect(3.4, 0.9, 5.6), print(C.cream, {
  light: 0.16, dark: -0.08, felt: 0.6, shade: 0.26,
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.red, 0.9);
    P.g.fillRect(b.x0 + b.w * 0.03, b.y0 + b.h * 0.06, b.w * 0.94, b.h * 0.88);
    text(P, 'FORD', b.x0 + b.w * 0.22, b.y0 + b.h * 0.7, 0.5, 'rgba(245,236,214,0.95)');
  },
}), { x: 0.2, z: -11.2, order: 61, level: true, edge: 0.03, res: 1.1 }));
// 横挂三角旗：把左右两半连起来
all.push(K.popup(K.rect(9.4, 0.56, 3.7), print(C.cream, {
  light: 0.08, dark: -0.08, felt: 0.5,
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.ink, 0.45);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.92, b.w, b.h * 0.05);
    for (let i = 0; i < 16; i++) {
      const ww = b.w / 16, x0 = b.x0 + i * ww;
      P.g.fillStyle = P2.rgba([C.red, C.cream, C.blue, C.gold][i % 4], 0.95);
      P.g.beginPath();
      P.g.moveTo(x0 + ww * 0.1, b.y0 + b.h * 0.06);
      P.g.lineTo(x0 + ww * 0.9, b.y0 + b.h * 0.06);
      P.g.lineTo(x0 + ww * 0.5, b.y0 + b.h * 0.88);
      P.g.closePath(); P.g.fill();
    }
  },
}), { x: -0.3, z: -6.9, order: 23, edge: 0.025, res: 1, sway: 0.5 }));

// ---------- 地标：豪华车（高顶、长引擎盖、金线、备用胎） ----------
const [limoPts, limoPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink(P2.shade(C.red, -0.02));
  D.poly(g, [[-1.86, 0.6], [1.84, 0.56], [1.92, 1.02], [1.6, 1.12], [-1.62, 1.14], [-1.88, 1.0]]);
  g.fillStyle = ink(P2.shade(C.red, -0.12));
  D.poly(g, [[-1.32, 1.1], [-0.02, 1.12], [0.04, 1.78], [-0.16, 1.96], [-1.08, 1.98], [-1.34, 1.74]]);
  g.fillStyle = ink(P2.shade(C.red, 0.04));
  D.poly(g, [[0.06, 1.12], [1.62, 1.1], [1.66, 1.3], [0.02, 1.34]]);
  g.fillStyle = ink(P2.shade(C.gold, -0.06));
  D.rect(g, -1.3, 0.5, 2.6, 0.08, 0.02);
  g.fillStyle = ink(C.cream, 'print');
  D.rect(g, -1.16, 1.2, 0.5, 0.56, 0.05);
  D.rect(g, -0.58, 1.2, 0.44, 0.56, 0.05);
  g.fillStyle = ink(P2.shade(C.cream, -0.06), 'print');
  for (let i = 0; i < 5; i++) D.rect(g, -1.02 + i * 0.03, 1.06, 0.018, 0.1, 0.008);
  g.fillStyle = ink(C.gold, 'print');
  D.rect(g, -1.76, 0.9, 3.5, 0.035, 0.012);
  D.ell(g, 1.82, 1.0, 0.12, 0.12);
  D.ell(g, 1.84, 0.92, 0.05, 0.04);
  g.fillStyle = ink(P2.shade(C.ink, 0.14), 'print');
  for (let i = 0; i < 4; i++) D.rect(g, -1.62 + i * 0.06, 0.6, 0.02, 0.12, 0.01);
}, { w: 4.0, h: 2.1, name: 'limousine' });

const wheel = (x, z, r, order, color = C.ink) => K.popup(
  P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: r, rx: r, ry: r, lobes: 16, depth: 0.028 }), K.rnd, { amp: 0.003 }),
  print(color, { light: 0.14, dark: -0.16, marks: [{ type: 'dot', size: 0.03, color: C.gold, alpha: 0.45 }] }),
  { x, z, order, level: true, edge: 0.028, res: 1.1, solid: 0.16 },
);
const hub = (x, z, r, order) => K.popup(
  P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: r, rx: r * 0.34, ry: r * 0.34, lobes: 10, depth: 0.08 }), K.rnd, { amp: 0.003 }),
  print(C.gold, { light: 0.24, dark: -0.24, felt: 0.5 }),
  { x, z, order, level: true, edge: 0.02, res: 1.2 },
);

const LIMO = { x: -1.4, z: -2.7 };
all.push(K.popup(limoPts, limoPaint, { ...LIMO, scale: 0.9, order: 30, edge: 0.045, res: 1.3, solid: 0.5, yaw: 0.12 }));
all.push(wheel(LIMO.x - 1.16, LIMO.z + 0.1, 0.4, 33), wheel(LIMO.x + 1.18, LIMO.z + 0.1, 0.4, 33));
all.push(hub(LIMO.x - 1.16, LIMO.z + 0.12, 0.4, 32.6), hub(LIMO.x + 1.18, LIMO.z + 0.12, 0.4, 32.6));
// 车顶行李箱
all.push(K.popup(K.rect(1.36, 0.27, 2.03), print(P2.shade(C.red, -0.26), {
  marks: [{ type: 'line', size: 0.05, alpha: 0.35 }],
  draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.gold, 0.8); P.g.fillRect(b.x0, b.y0 + b.h * 0.42, b.w, b.h * 0.12); },
}), { x: LIMO.x - 0.62, z: LIMO.z + 0.05, order: 31.4, level: true, edge: 0.03, res: 1 }));

// 司机：深制服、帽檐、手套
const [chPts, chPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#3a4350'); D.rect(g, -0.15, 0, 0.13, 0.64, 0.04); D.rect(g, 0.02, 0, 0.13, 0.64, 0.04);
  g.fillStyle = ink('#46566a');
  D.poly(g, [[-0.3, 0.6], [0.3, 0.6], [0.23, 1.42], [-0.23, 1.42]]);
  g.fillStyle = ink(C.gold, 'print');
  for (let i = 0; i < 3; i++) D.ell(g, 0, 0.88 + i * 0.14, 0.022, 0.022);
  D.rect(g, -0.06, 1.1, 0.12, 0.3, 0.02);
  g.fillStyle = ink('#e6cba4'); D.ell(g, 0, 1.58, 0.17, 0.19);
  g.fillStyle = ink('#2f3742'); D.ell(g, 0, 1.72, 0.24, 0.09);
  D.rect(g, -0.16, 1.78, 0.32, 0.1, 0.04);
  g.fillStyle = ink('#4a5666');
  D.poly(g, [[0.22, 1.34], [0.44, 1.02], [0.5, 1.06], [0.3, 1.4]]);
}, { w: 1.0, h: 1.9, name: 'chauffeur' });
all.push(K.popup(chPts, chPaint, { x: -2.45, z: -1.75, order: 15, edge: 0.03, solid: 0.3, yaw: 0.35, sway: 0.14 }));

// ---------- 对照：普通家庭的 T 型车（矮、瘦、无顶） ----------
const [tPts, tPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#63635a');
  D.poly(g, [[-1.06, 0.42], [1.02, 0.42], [1.06, 0.82], [-1.0, 0.86]]);
  g.fillStyle = ink('#77776a');
  D.poly(g, [[-0.62, 0.84], [-0.58, 1.36], [0.14, 1.34], [0.2, 0.86]]);
  D.rect(g, 0.94, 0.8, 0.16, 0.34, 0.03);
  g.fillStyle = ink('#8c8c7c', 'print');
  D.rect(g, -0.5, 1.0, 0.5, 0.26, 0.04);
  g.fillStyle = ink(C.cream, 'print');
  D.rect(g, 0.96, 0.86, 0.1, 0.22, 0.02);
  g.fillStyle = ink('#4a4a41', 'print');
  D.rect(g, -0.98, 0.6, 2.0, 0.03, 0.01);
  g.fillStyle = ink(P2.shade(C.cream, -0.18), 'print');
  D.rect(g, -1.0, 0.44, 2.02, 0.025, 0.01);
}, { w: 2.3, h: 1.5, name: 'flivver' });
const TCAR = { x: 1.55, z: -4.2 };
all.push(K.popup(tPts, tPaint, { ...TCAR, scale: 0.95, order: 28.4, edge: 0.038, res: 1.25, solid: 0.4, yaw: -0.1 }));
all.push(wheel(TCAR.x - 0.74, TCAR.z + 0.08, 0.3, 30, '#4a443b'), wheel(TCAR.x + 0.76, TCAR.z + 0.08, 0.3, 30, '#4a443b'));
all.push(hub(TCAR.x - 0.74, TCAR.z + 0.1, 0.3, 29.7), hub(TCAR.x + 0.76, TCAR.z + 0.1, 0.3, 29.7));

// 一家人：父亲在车头、母亲牵着孩子
all.push(worker(H, K, C, TCAR.x + 0.7, TCAR.z + 0.5, { cloth: '#6a5c46', pose: 'stand', scale: 1.0, order: 14, yaw: 0.22 }));
const [kidPts, kidPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#7f8a94'); D.rect(g, -0.1, 0, 0.2, 0.36, 0.04);
  g.fillStyle = ink(C.blue);
  D.poly(g, [[-0.24, 0.34], [0.24, 0.34], [0.2, 0.9], [-0.2, 0.9]]);
  g.fillStyle = ink('#e6cba4'); D.ell(g, 0, 1.02, 0.14, 0.15);
  g.fillStyle = ink('#4a3a28'); D.ell(g, 0, 1.14, 0.15, 0.07);
  D.ell(g, -0.16, 1.12, 0.05, 0.05); D.ell(g, 0.16, 1.12, 0.05, 0.05);
  g.fillStyle = ink(P2.shade(C.blue, 0.18));
  D.poly(g, [[0.2, 0.84], [0.34, 0.62], [0.28, 0.58], [0.16, 0.78]]);
}, { w: 0.75, h: 1.25, name: 'child' });
all.push(K.popup(kidPts, kidPaint, { x: TCAR.x + 0.6, z: TCAR.z + 1.5, order: 16, edge: 0.026, solid: 0.2, yaw: -0.16, sway: 0.3 }));
all.push(worker(H, K, C, TCAR.x + 0.15, TCAR.z + 1.15, { cloth: '#8a7c60', scale: 0.98, order: 14.5, yaw: -0.24 }));

// ---------- 中景：围栏、两块对照牌、油泵、行李、树篱、路灯 ----------
const fence = (x, z, len, order) => {
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    for (let px = -len / 2; px <= len / 2 + 0.01; px += 0.58) D.rect(g, px - 0.05, 0, 0.1, 1.02, 0.02);
    D.rect(g, -len / 2, 0.26, len, 0.09, 0.02);
    D.rect(g, -len / 2, 0.72, len, 0.085, 0.02);
  }, { w: len + 0.24, h: 1.14, name: 'fence' });
  return K.popup(pts, print(P2.shade(C.cream, -0.04), {
    marks: [{ type: 'line', size: 0.05, alpha: 0.3 }, { type: 'dot', size: 0.02, density: 0.6 }],
  }), { x, z, order, level: true, edge: 0.026, res: 0.9, solid: 0.5 });
};
all.push(fence(-2.0, -6.4, 3.2, 26), fence(2.0, -6.4, 3.2, 26));

const tagPrint = (head, body, col) => (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.cream, 0.12), P2.shade(C.cream, -0.1), 0.42);
  P.felt(0.72);
  P.marks('dot', { color: P2.shade(C.ink, 0.1), alpha: 0.2, size: 0.018, density: 0.8 });
  P.draw((g) => {
    g.fillStyle = P2.rgba(col, 0.86);
    g.fillRect(b.x0, b.y0, b.w, b.h * 0.12);
    text(P, head, b.x0 + b.w * 0.08, b.y0 + b.h * 0.62, 0.3, P2.rgba(C.ink, 0.88));
    text(P, body, b.x0 + b.w * 0.08, b.y0 + b.h * 0.34, 0.19, P2.rgba(C.ink, 0.64));
  });
  P.innerShade(P2.shade(C.cream, -0.62), { alpha: 0.4, blurPx: 7 });
};
const tag = (x, head, body, col) => {
  const post = K.popup(K.rect(0.1, 1.85), print(C.steelDark, { marks: [{ type: 'line', size: 0.04, alpha: 0.4 }] }),
    { x, z: -5.6, order: 27, level: true, edge: 0.02 });
  const plate = K.popup(K.rect(1.86, 1.02, 1.42), tagPrint(head, body, col),
    { x, z: -5.54, order: 25, edge: 0.035, res: 1.6, solid: 0.2, sway: 0.32, yaw: x < 0 ? 0.12 : -0.12 });
  return [post, plate];
};
all.push(...tag(-2.4, '富人的玩具', '1908 · $2,000', C.red));
all.push(...tag(1.85, '普通人的工具', '1908 · $260', C.blue));

// 加油泵
const pump = (x, z) => {
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, -0.24, 0, 0.48, 1.24, 0.05);
    D.rect(g, -0.3, 1.2, 0.6, 0.12, 0.03);
    D.ell(g, 0, 1.5, 0.08, 0.12);
  }, { w: 0.66, h: 1.66, name: 'pump' });
  const body = K.popup(pts, print(C.steel, {
    light: 0.2, dark: -0.14,
    marks: [{ type: 'line', size: 0.04, angle: Math.PI / 2, alpha: 0.4 }],
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.cream, 0.9);
      P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * 0.32, b.w * 0.24, 0, 7); P.g.fill();
      P.g.strokeStyle = P2.rgba(C.ink, 0.6); P.g.lineWidth = Math.max(1, b.w * 0.03);
      P.g.beginPath(); P.g.moveTo(b.x0 + b.w * 0.5, b.y0 + b.h * 0.32); P.g.lineTo(b.x0 + b.w * 0.68, b.y0 + b.h * 0.24); P.g.stroke();
      P.g.fillStyle = P2.rgba(C.red, 0.7); P.g.fillRect(b.x0, b.y0 + b.h * 0.5, b.w, b.h * 0.08);
    },
  }), { x, z, order: 26, level: true, edge: 0.03, res: 1, solid: 0.25 });
  return body;
};
all.push(pump(-2.9, -4.5));

// 行李：一只大箱两只手提箱
const trunk = (x, z, w, h, col, order, yaw = 0) => K.popup(K.rect(w, h, 0.02), print(col, {
  marks: [{ type: 'line', size: 0.05, angle: Math.PI / 2, alpha: 0.4 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.ink, 0.4);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.44, b.w, b.h * 0.06);
    P.g.fillStyle = P2.rgba(C.gold, 0.75);
    P.g.fillRect(b.x0 + b.w * 0.46, b.y0, b.w * 0.06, b.h);
  },
}), { x, z, order, level: true, edge: 0.03, res: 1, solid: 0.3, yaw });
all.push(trunk(-0.95, -1.5, 1.2, 0.66, '#8a6a48', 27));
all.push(trunk(-0.35, -1.1, 0.76, 0.46, '#9c7a52', 28, 0.2));
all.push(trunk(-1.6, -1.15, 0.66, 0.42, '#7f603c', 28.2, -0.15));

// 树篱：低矮圆丘，压在围栏后面
const hedge = (x, z, w, h) => K.popup(
  P2.roughen(P2.shape.mound(K.rnd, { w, h, lobes: 7, depth: 0.2 }), K.rnd, { amp: 0.006 }),
  print(C.green, { light: 0.18, dark: -0.22, marks: [{ type: 'dot', size: 0.02, density: 0.8 }] }),
  { x, z, order: 24, edge: 0.03, res: 0.8, solid: 0.5 },
);
all.push(hedge(-2.55, -7.0, 1.9, 1.05), hedge(2.55, -7.05, 2.0, 1.1), hedge(0, -7.2, 1.7, 0.8));

all.push(...lamp(H, K, C, 2.95, -5.9, { y: 3.2, top: 5.2 }));
all.push(...lamp(H, K, C, -3.0, -4.2, { y: 3.4, top: 5.4 }));

// 近景填充：碎石、纸屑、货箱、水桶（都压进画面下沿能看见的 z 带）
all.push(...scatter(H, K, C, -0.1, 1.6, { count: 44, spread: 2.6, order: 26, colors: [P2.shade(C.ink, 0.1), C.gold, C.paper, C.cream, C.groundDark] }));
for (let i = 0; i < 8; i++) {
  const x = -2.0 + i * 0.58, z = 2.5 + (i % 3) * 0.3;
  all.push(K.popup(K.rect(0.34 + (i % 3) * 0.12, 0.12 + (i % 2) * 0.05, 0.02), print(C.groundDark, {
    marks: [{ type: 'dot', size: 0.02, density: 0.5 }],
  }), { x, z, order: 26.4 - i * 0.01, level: true, edge: 0.015, res: 0.6, yaw: (i - 3.5) * 0.05 }));
}
all.push(crate(H, K, C, -1.95, 2.35, 0.58, 25), crate(H, K, C, 1.9, 2.15, 0.52, 25), crate(H, K, C, 0.55, 2.9, 0.4, 25));
all.push(...paperStack(H, K, C, -0.9, 2.9, { layers: 4, s: 0.86, order: 25 }));
// 近景散件再补几件，压住下沿
all.push(...paperStack(H, K, C, 1.35, 1.75, { layers: 3, s: 0.66, order: 25 }));
all.push(...scatter(H, K, C, 1.1, 0.6, { count: 10, spread: 1.1, order: 26.2, colors: [C.red, C.paper, C.cream, C.groundDark] }));
// 油桶：圆桶身 + 两道铁箍
[[-2.05, 1.25, 0], [2.1, 1.15, 1]].forEach(([x, z, i]) => {
  all.push(K.popup(K.rect(0.6, 0.86), print(i ? C.blue : P2.shade(C.red, -0.08), {
    light: 0.24, dark: -0.16, felt: 0.5, shade: 0.32,
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.ink, 0.32);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.26, b.w, b.h * 0.05);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.56, b.w, b.h * 0.05);
      P.g.fillStyle = P2.rgba(C.cream, 0.4);
      P.g.fillRect(b.x0 + b.w * 0.34, b.y0, 0.05, b.h);
    },
  }), { x, z, order: 26.8, edge: 0.03, res: 1, solid: 0.4 }));
});

const bases = [all[0], all[1]].filter(Boolean);
H.onStep((t) => {
  for (const h of bases) h.group.rotation.z = Math.sin(t * 1.1) * 0.005;
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 1.12 });
camera(H, {
  duration: 4.0,
  from: { azim: -0.15, pitchDeg: 15, dist: 22.2, target: [0.1, 1.4, -2.9] },
  to: { azim: 0.04, pitchDeg: 17, dist: 20.5, target: [-0.5, 1.55, -3.0] },
  dips: [{ at: 0.52, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 418, wind: [0.78, 0.4] });
life.fallers({ count: 38, cut: 'leaf', colors: [C.cream, C.gold, C.paper], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
