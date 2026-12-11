// 第 19 镜 · 1927 年，第 1500 万辆 T 型车驶出高地公园工厂大门
// 构图：砖砌大门 + 双塔旗杆为地标，车从拱门里开向镜头，两旁人墙、横挂彩旗把纵深撑起来。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#98927f', groundDark: '#7f7969', steel: '#727a80', ink: '#3a2d21',
  red: '#9c3a2e', blue: '#3b586f', brick: '#96614a', brickDark: '#774a37',
});
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -18, z1: 9 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 22, target: [0, 2.1, -6.6] } },
  testView: { dist: 21.6, target: [0, 2.1, -6.6] },
  focus: [0, 1.6, -5.6],
  lens: { greenDesat: 0.08, haze: '#d6c5a4', hazeEnd: 62, hazeAmount: 0.1,
    exposure: 1.16, contrast: 1.14, saturation: 0.82, focusBand: 1.3, maxBlur: 3, aoTint: '#4a3220' },
  light: { key: '#f8ead0', keyIntensity: 2.8, fill: '#7c7064', fillIntensity: 0.98,
    leak: '#8a5a2c', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -4.4, alpha: 0.3 },
  rope: { x: 0, w: 3.4, color: '#b0a892' },
  lines: [{ z: -10.2, color: C.warm, h: 0.08, alpha: 0.34 }, { z: 0.6, color: C.warm, h: 0.07, alpha: 0.3 }],
}));
const K = makeKit(H, 419);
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

// ---------- 远景厂房 ----------
all.push(...wall(H, K, C, { z: -12.6, color: '#7a7d78', windows: 6 }));
all.push(...gantry(H, K, C, -9.2, { half: 4.4, h: 4.2, order: 17 }));

// ---------- 地标：高地公园大门 ----------
const brickPrint = (col) => (P) => {
  const b = P.box;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.16), 0.44);
  P.felt(0.6);
  P.marks('brick', { color: P2.shade(col, -0.4), alpha: 0.4, size: 0.12, density: 0.9 });
  P.draw((g) => {
    g.fillStyle = P2.rgba(P2.shade(col, 0.26), 0.45);
    for (let r = 0; r < 6; r++) g.fillRect(b.x0, b.y0 + b.h * (0.14 + r * 0.14), b.w, b.h * 0.012);
    g.fillStyle = P2.rgba(C.cream, 0.72);
    g.fillRect(b.x0, b.y0 + b.h * 0.02, b.w, b.h * 0.03);
  });
  P.innerShade(P2.shade(col, -0.66), { alpha: 0.34, blurPx: 8 });
};
// 门洞：暖纸/砖色的暗腔，里面有地面受光、车影和远处的亮口
const archPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -2.1, 0, 4.2, 3.2);
  D.ell(g, 0, 3.2, 2.1, 2.0);
}, { w: 3.7, h: 4.5, name: 'arch' });
all.push(K.popup(archPts, print('#6f4a35', {
  light: 0.16, dark: -0.22, felt: 0.45, shade: 0.26,
  draw: (P) => {
    const b = P.box;
    // 远处的亮口
    const gl = P.g.createRadialGradient(b.x0 + b.w * 0.5, b.y0 + b.h * 0.28, b.w * 0.05, b.x0 + b.w * 0.5, b.y0 + b.h * 0.3, b.w * 0.7);
    gl.addColorStop(0, P2.rgba(C.warm, 0.62));
    gl.addColorStop(1, P2.rgba('#5c3c2b', 0.06));
    P.g.fillStyle = gl; P.g.fillRect(b.x0, b.y0, b.w, b.h);
    // 地面受光带
    P.g.fillStyle = P2.rgba(P2.shade(C.warm, 0.1), 0.4);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.66, b.w, b.h * 0.2);
    P.g.fillStyle = P2.rgba('#4a3022', 0.5);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.86, b.w, b.h * 0.05);
    // 门里排队的车影与柱子
    P.g.fillStyle = P2.rgba('#4a3223', 0.62);
    P.g.fillRect(b.x0 + b.w * 0.42, b.y0 + b.h * 0.3, b.w * 0.14, b.h * 0.56);
    P.g.fillStyle = P2.rgba('#402a1d', 0.5);
    P.g.beginPath();
    P.g.moveTo(b.x0 + b.w * 0.12, b.y0 + b.h * 0.74);
    P.g.lineTo(b.x0 + b.w * 0.3, b.y0 + b.h * 0.62);
    P.g.lineTo(b.x0 + b.w * 0.36, b.y0 + b.h * 0.66);
    P.g.lineTo(b.x0 + b.w * 0.36, b.y0 + b.h * 0.78);
    P.g.closePath(); P.g.fill();
    P.g.fillStyle = P2.rgba('#37241a', 0.6);
    P.g.fillRect(b.x0 + b.w * 0.6, b.y0 + b.h * 0.6, b.w * 0.3, b.h * 0.24);
  },
}), { x: 0, z: -8.95, order: 18, level: true, edge: 0.03, res: 1.1 }));
// 双塔门柱
[-2.6, 2.6].forEach((x, i) => {
  all.push(K.popup(K.rect(1.9, 5.9), brickPrint(C.brick),
    { x, z: -8.7, order: 20 - i * 0.1, level: true, edge: 0.04, res: 1.1, solid: 0.6 }));
  all.push(K.popup(K.rect(2.3, 0.42, 5.9), print(P2.shade(C.cream, -0.02), {
    marks: [{ type: 'line', size: 0.05, alpha: 0.3 }],
  }), { x, z: -8.65, order: 21, level: true, edge: 0.035, res: 1 }));
  all.push(K.popup(K.rect(2.1, 0.26, 6.3), brickPrint(C.brickDark),
    { x, z: -8.67, order: 21.2, level: true, edge: 0.03, res: 0.9 }));
});
// 门楣 + 招牌
all.push(K.popup(K.rect(8.2, 1.25, 4.55), brickPrint(C.brick),
  { x: 0, z: -8.78, order: 19.4, level: true, edge: 0.04, res: 1, solid: 0.6 }));
all.push(K.popup(K.rect(5.4, 0.92, 4.7), print(C.cream, {
  marks: [{ type: 'dot', size: 0.02, density: 0.8, alpha: 0.24 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.ink, 0.3);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.04, b.w, b.h * 0.05);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.9, b.w, b.h * 0.04);
    text(P, 'HIGHLAND PARK', b.x0 + b.w * 0.08, b.y0 + b.h * 0.64, 0.36, P2.rgba(C.ink, 0.9));
    text(P, 'FORD MOTOR COMPANY · 1910—1927', b.x0 + b.w * 0.08, b.y0 + b.h * 0.32, 0.16, P2.rgba(C.red, 0.9));
  },
}), { x: 0, z: -8.62, order: 22, level: true, edge: 0.035, res: 1.8 }));
// 门楣上方的 1500 万牌子
all.push(K.popup(K.rect(2.9, 0.86, 5.92), print(C.red, {
  marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.cream, 0.94);
    P.g.fillRect(b.x0 + b.w * 0.06, b.y0 + b.h * 0.12, b.w * 0.88, b.h * 0.76);
    text(P, '1500万', b.x0 + b.w * 0.16, b.y0 + b.h * 0.52, 0.4, P2.rgba(C.red, 0.94));
  },
}), { x: 0, z: -8.5, order: 22.4, level: true, edge: 0.035, res: 1.6, sway: 0.16 }));
// 两侧砖墙
[-1, 1].forEach((s, i) => {
  all.push(K.popup(K.rect(5.0, 4.2), brickPrint(C.brickDark),
    { x: s * 6.0, z: -9.2, order: 17 - i * 0.1, level: true, edge: 0.04, res: 0.9, solid: 0.7 }));
  all.push(K.popup(K.rect(0.5, 4.4), brickPrint(C.brick),
    { x: s * 3.7, z: -9.1, order: 18.4, level: true, edge: 0.03, res: 0.9 }));
});

// ---------- 旗与横挂彩旗 ----------
const flag = (x, z, col, y, dir = 1) => {
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.poly(g, [[0, 0], [1.5, 0.16], [1.36, 0.52], [1.5, 0.92], [0, 0.9]]);
  }, { w: 1.6, h: 1.0, name: 'flag' }).map(([px, py]) => [px * dir, py + y]);
  return K.popup(pts, print(col, {
    marks: [{ type: 'dot', size: 0.02, density: 0.6 }],
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.cream, 0.8);
      for (let i = 0; i < 3; i++) P.g.fillRect(b.x0 + b.w * 0.12, b.y0 + b.h * (0.28 + i * 0.24), b.w * 0.62, b.h * 0.08);
    },
  }), { x: x + 0.05 * dir, z, order: 15, edge: 0.03, res: 1, sway: 0.9, solid: 0.1 });
};
[-1, 1].forEach((s, i) => {
  all.push(K.popup(K.rect(0.07, 1.5, 5.45), print(C.steelDark, { marks: [{ type: 'line', size: 0.04, alpha: 0.4 }] }),
    { x: s * 2.6, z: -8.68, order: 16, level: true, edge: 0.012 }));
  all.push(flag(s * 2.6, -8.64, i ? C.blue : C.red, 6.45, s));
  all.push(K.popup(K.rect(0.06, 2.0, 3.9), print(C.steelDark, { marks: [{ type: 'line', size: 0.04, alpha: 0.4 }] }),
    { x: s * 6.0, z: -9.15, order: 16, level: true, edge: 0.012 }));
  all.push(flag(s * 6.0, -9.1, i ? C.red : C.blue, 5.2, s));
});
// 横挂彩旗：压在门楣下方的中景带
const bunting = (z, y, w) => K.popup(K.rect(w, 0.56, y), print(C.cream, {
  light: 0.08, dark: -0.06, felt: 0.5,
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.ink, 0.45);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.94, b.w, b.h * 0.05);
    for (let i = 0; i < 14; i++) {
      const ww = b.w / 14, x0 = b.x0 + i * ww;
      P.g.fillStyle = P2.rgba([C.red, C.cream, C.blue][i % 3], 0.95);
      P.g.beginPath();
      P.g.moveTo(x0 + ww * 0.08, b.y0 + b.h * 0.06);
      P.g.lineTo(x0 + ww * 0.92, b.y0 + b.h * 0.06);
      P.g.lineTo(x0 + ww * 0.5, b.y0 + b.h * 0.9);
      P.g.closePath(); P.g.fill();
    }
  },
}), { x: 0, z, order: 23, edge: 0.03, res: 1, sway: 0.5 });
all.push(bunting(-7.5, 4.05, 7.4));

// ---------- 车：第 1500 万辆 T 型车 ----------
const [carPts, carPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#565648');
  D.poly(g, [[-1.2, 0.44], [1.16, 0.44], [1.2, 0.86], [-1.14, 0.9]]);
  g.fillStyle = ink('#66665a');
  D.poly(g, [[-0.66, 0.86], [-0.62, 1.46], [0.18, 1.44], [0.24, 0.88]]);
  g.fillStyle = ink('#82826f', 'print');
  D.rect(g, -0.54, 1.0, 0.52, 0.3, 0.04);
  g.fillStyle = ink('#6f6f60');
  D.rect(g, 1.06, 0.82, 0.18, 0.38, 0.03);
  g.fillStyle = ink(C.cream, 'print');
  D.rect(g, 1.08, 0.9, 0.12, 0.24, 0.02);
  g.fillStyle = ink(P2.shade(C.cream, -0.2), 'print');
  D.rect(g, -1.2, 0.46, 2.4, 0.04, 0.01);
  // 车内司机
  g.fillStyle = ink('#38414a');
  D.ell(g, -0.3, 1.34, 0.15, 0.16);
  D.rect(g, -0.44, 1.46, 0.3, 0.07, 0.03);
  g.fillStyle = ink('#d3bb94', 'print');
  D.rect(g, -0.36, 1.2, 0.12, 0.1, 0.02);
}, { w: 2.6, h: 1.65, name: 'modelT' });
const car = [];
const carParts = [];
const addCar = (h) => { car.push(h); all.push(h); carParts.push({ h, z: h.group.position.z }); };
addCar(K.popup(carPts, carPaint, { x: 0, z: -6.9, order: 32, edge: 0.04, res: 1.35, solid: 0.5 }));
[-0.82, 0.84].forEach((dx) => {
  const r = 0.34;
  addCar(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: r, rx: r, ry: r, lobes: 16, depth: 0.03 }), K.rnd, { amp: 0.003 }),
    print(C.ink, { light: 0.12, dark: -0.18, marks: [{ type: 'dot', size: 0.03, color: C.warm, alpha: 0.55 }] }),
    { x: dx, z: -6.78, order: 32.6, level: true, edge: 0.026, res: 1.1, solid: 0.14 }));
});
// 车侧小旗与牌子（跟着车走）
addCar(K.popup(K.rect(0.58, 0.6, 1.4), print(C.red, {
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.cream, 0.94);
    P.g.fillRect(b.x0 + b.w * 0.05, b.y0 + b.h * 0.07, b.w * 0.9, b.h * 0.86);
    text(P, '1500', b.x0 + b.w * 0.09, b.y0 + b.h * 0.42, 0.12, P2.rgba(C.red, 0.95));
  },
}), { x: -0.72, z: -6.7, order: 31.4, edge: 0.02, res: 1.6, sway: 0.4 }));
addCar(K.popup(K.rect(0.06, 0.9, 1.5), print(C.steelDark),
  { x: 0.95, z: -6.72, order: 31.2, level: true, edge: 0.012 }));
// 门前的车队：门口两侧各一台同型车，门内还有一台刚出来的
[[-1.85, -7.9, 0.78], [1.9, -8.2, 0.74], [0.15, -9.1, 0.7]].forEach(([x, z, s]) => {
  all.push(K.popup(carPts, carPaint, { x, z, scale: s, order: 29, edge: 0.04, res: 1.1, solid: 0.4, yaw: x < 0 ? 0.1 : -0.1 }));
  all.push(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 0.3, rx: 0.3, ry: 0.3, lobes: 14, depth: 0.03 }), K.rnd, { amp: 0.003 }),
    print(C.ink, { light: 0.12, dark: -0.18 }), { x: x - 0.6, z: z + 0.1, order: 29.4, level: true, edge: 0.024, res: 1, solid: 0.12 }));
});

// ---------- 人墙：两侧三排 ----------
const cloths = ['#6a5c46', '#8a7c60', '#3d5b78', '#5a5142', '#a89e8a', '#7a6b54'];
const rows = [
  { z: -6.6, xs: [-3.05, -2.55, -2.05, 2.05, 2.55, 3.05], s: 0.8 },
  { z: -5.1, xs: [-2.8, -2.3, 2.3, 2.8], s: 0.9 },
  { z: -3.5, xs: [-2.55, -2.1, 2.1, 2.55], s: 0.98 },
];
rows.forEach((row, ri) => row.xs.forEach((x, i) => {
  all.push(worker(H, K, C, x, row.z, {
    cloth: cloths[(i + ri * 2) % cloths.length],
    pose: (i + ri) % 5 === 0 ? 'screw' : 'stand',
    scale: row.s + (i % 2) * 0.03,
    order: 13 + ri * 2,
    yaw: (x < 0 ? 1 : -1) * (0.1 + (i % 3) * 0.04),
  }));
}));

// ---------- 中景：路灯、砖柱、木箱、竖幅 ----------
[-1, 1].forEach((s, i) => {
  all.push(...lamp(H, K, C, s * 3.35, -5.4, { y: 3.2, top: 5.4 }));
  all.push(banner(H, K, C, s * 3.9, -6.6, i ? C.blue : C.red, 0.9, 21));
  all.push(crate(H, K, C, s * 3.5, -2.2, 0.6, 25));
  all.push(crate(H, K, C, s * 4.3, -2.9, 0.5, 25));
});
// 路缘石
for (let i = 0; i < 8; i++) {
  const z = -8.0 + i * 1.25;
  [-1.75, 1.75].forEach((x) => all.push(K.popup(K.rect(0.5, 0.16, 0.02), print(C.groundDark, {
    marks: [{ type: 'dot', size: 0.02, density: 0.5 }],
  }), { x, z, order: 26, level: true, edge: 0.02, res: 0.6 })));
}

// ---------- 近景：纸屑、票根、木箱、纸堆、条纹桶 ----------
all.push(...scatter(H, K, C, 0, 1.0, { count: 46, spread: 2.5, order: 26, colors: [C.red, C.cream, C.blue, C.paper, C.groundDark] }));
for (let i = 0; i < 8; i++) {
  all.push(K.popup(K.rect(0.44, 0.26, 0.02), print(i % 2 ? C.red : C.blue, {
    felt: 0.6, marks: [{ type: 'line', size: 0.03, alpha: 0.3 }],
  }), { x: -2.0 + i * 0.56, z: 1.9 + (i % 2) * 0.25, order: 26.5 - i * 0.01, edge: 0.02, res: 0.7, yaw: (i - 3.5) * 0.14 }));
}
all.push(crate(H, K, C, -1.95, 1.55, 0.56, 25), crate(H, K, C, 1.9, 1.75, 0.5, 25), crate(H, K, C, 0.75, 2.0, 0.4, 25));
all.push(...paperStack(H, K, C, -0.85, 2.0, { layers: 4, s: 0.8, order: 25 }));
all.push(...paperStack(H, K, C, 1.2, 1.1, { layers: 3, s: 0.66, order: 25 }));
all.push(crate(H, K, C, -2.55, -1.2, 0.5, 25), crate(H, K, C, 2.55, -1.0, 0.46, 25));

H.onStep((t) => {
  const shift = t * 2.15;
  for (const b of carParts) b.h.group.position.z = b.z + shift;
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.18 });
camera(H, {
  duration: 4.3,
  from: { azim: -0.12, pitchDeg: 16, dist: 22.2, target: [0, 2.2, -6.6] },
  to: { azim: 0.03, pitchDeg: 18, dist: 20.0, target: [0, 2.15, -5.1] },
  dips: [{ at: 0.5, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 5, seed: 419, wind: [0.84, 0.44] });
life.fallers({ count: 44, cut: 'leaf', colors: [C.cream, C.paper, C.red], size: [0.07, 0.14], land: 6 });
life.flock({ size: 7, height: 8.4, wing: 0.24, colors: ['#efe6d2', C.paper] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
