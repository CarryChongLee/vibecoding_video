// 16 · 价牌：八百五十美元，掉到不足三百
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife, text } from './common.js';

const C = palette({ ground: '#a39b86', groundDark: '#8a8370', steel: '#787f86', ink: '#38301f',
  red: '#9d4130', warm: '#dcb271', cream: '#f0e7cf' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 22, target: [0, 1.8, -2.2] } },
  testView: { dist: 21.7, target: [0, 1.8, -2.2] },
  focus: [0, 1.8, -2.2],
  lens: { greenDesat: 0.1, haze: '#483f32', hazeEnd: 54, hazeAmount: 0.1,
    exposure: 1.15, contrast: 1.16, saturation: 0.78, focusBand: 1.25, maxBlur: 3, aoTint: '#3b2a17' },
  light: { key: '#f8ebcb', keyIntensity: 2.78, fill: '#736755', fillIntensity: 0.94,
    leak: '#7c4e22', softness: 0.38 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.4, alpha: 0.3 },
  lines: [{ z: -5.8, color: C.warm, h: 0.07, alpha: 0.34 }, { z: 2.0, color: C.warm, h: 0.08, alpha: 0.4 }],
}));
const K = makeKit(H, 316);
const all = [];

// 远景
all.push(...wall(H, K, C, { z: -11.6, color: '#7a7364', windows: 5 }));
all.push(...gantry(H, K, C, -8.2, { half: 5.0, h: 4.2, order: 18 }));
[-3.4, 3.4].forEach((x, i) => {
  [-6.4, -4.8].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.15, h: 2.4 + j * 0.4, color: P2.shade(C.steel, j % 2 ? 0.16 : 0.04), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.82, -7.0, { w: 2.0, h: 2.0, order: 21 }));
  all.push(...lamp(H, K, C, x * 0.9, -3.6, { y: 3.3, top: 5.3 }));
  all.push(banner(H, K, C, x, -6.2 + i * 0.4, i ? C.blue : C.red, 0.78, 19));
});

// 地标：两块大吊牌，从门架横梁垂下（牌面 1.44 高、2.24 宽，牌子底部离铰点近，摇动不横扫画面）
const TAG = { y0: 2.02, y1: 3.46, half: 1.12 };
const tagPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -0.72, TAG.y1 - 0.06, 0.07, 0.74, 0.02);
  D.rect(g, 0.65, TAG.y1 - 0.06, 0.07, 0.74, 0.02);
  D.poly(g, [[-TAG.half, TAG.y1], [TAG.half, TAG.y1], [TAG.half, TAG.y0 + 0.16],
    [TAG.half - 0.15, TAG.y0], [-TAG.half + 0.15, TAG.y0], [-TAG.half, TAG.y0 + 0.16]]);
}, { w: 2.4, h: 4.28, res: 54, name: 'tag' });
const tagPrint = (big, small, col, inkCol) => (P) => {
  const b = P.box, g = P.g;
  const W = b.w, y0 = b.y0, ph = TAG.y1 - TAG.y0;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.16), 0.44);
  P.felt(0.65);
  P.marks('dot', { color: P2.shade(col, -0.5), alpha: 0.28, size: 0.018, density: 0.8 });
  P.draw(() => {
    // 内框
    g.strokeStyle = P2.rgba(inkCol, 0.7); g.lineWidth = 0.032;
    g.strokeRect(b.x0 + 0.1, y0 + 0.1, W - 0.2, ph - 0.2);
    g.strokeStyle = P2.rgba(inkCol, 0.35); g.lineWidth = 0.012;
    g.strokeRect(b.x0 + 0.17, y0 + 0.17, W - 0.34, ph - 0.34);
    // 吊孔
    g.fillStyle = P2.rgba(inkCol, 0.55);
    for (const sx of [-0.42, 0.42]) { g.beginPath(); g.arc(b.x0 + W / 2 + sx, y0 + ph - 0.2, 0.05, 0, 7); g.fill(); }
    // 分隔线
    g.fillStyle = P2.rgba(inkCol, 0.4);
    g.fillRect(b.x0 + 0.2, y0 + ph * 0.34, W - 0.4, 0.026);
    // 价格与副标（text() 用形状单位字号，字形正立）
    text(P, big, b.x0 + W / 2, y0 + ph * 0.635, 0.5, inkCol, { align: 'center', baseline: 'middle', font: 'Georgia,serif' });
    text(P, small, b.x0 + W / 2, y0 + ph * 0.175, 0.19, P2.rgba(inkCol, 0.92), { align: 'center', baseline: 'middle' });
  });
  P.innerShade(P2.shade(col, -0.66), { alpha: 0.42, blurPx: 7 });
};
const tagA = K.popup(tagPts, tagPrint('$850', '1913 年 · 旧价', '#d9cfb4', '#4a4232'),
  { x: -1.2, z: -2.1, order: 12, edge: 0.04, res: 1.3, solid: 0, sway: 0.06 });
const tagB = K.popup(tagPts, tagPrint('$290', '1920 年代 · 新价', C.cream, '#8c3222'),
  { x: 1.2, z: -2.35, order: 12.4, edge: 0.04, res: 1.3, solid: 0, sway: 0.06 });
all.push(tagA, tagB);

// 吊牌上方的一根横杆：两根绳子挂在它上面
all.push(K.popup(K.rect(5.2, 0.14, 4.14), print(C.steelDark, {
  light: 0.18, dark: -0.3, marks: [{ type: 'line', size: 0.05, alpha: 0.35 }],
}), { x: 0, z: -2.2, order: 10, edge: 0.025, res: 0.7, sway: 0 }));

// T 型车：侧视纸卡片
const [carPts, carPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink('#3f4a44');
  D.poly(g, [[-2.05, 0.5], [-1.98, 1.0], [-1.3, 1.12], [-1.02, 1.78], [-0.22, 1.86],
    [0.34, 1.76], [0.72, 1.16], [1.92, 1.02], [2.08, 0.66], [1.94, 0.5]]);
  g.fillStyle = ink('#cfd4c4');
  D.poly(g, [[-0.96, 1.2], [-0.86, 1.68], [-0.24, 1.74], [0.28, 1.64], [0.58, 1.2]]);
  g.fillStyle = ink('#b8a876');
  D.rect(g, 1.88, 0.68, 0.22, 0.5, 0.03);
  g.fillStyle = ink('#2c281f');
  D.ell(g, -1.3, 0.42, 0.4, 0.4); D.ell(g, 1.32, 0.42, 0.38, 0.38);
  g.fillStyle = ink('#8d8672');
  D.ell(g, -1.3, 0.42, 0.16, 0.16); D.ell(g, 1.32, 0.42, 0.15, 0.15);
  g.fillStyle = ink('#6e6653', 'print');
  D.rect(g, -0.72, 0.62, 1.5, 0.03, 0.01);
  D.rect(g, -0.1, 0.96, 0.9, 0.025, 0.01);
  g.fillStyle = ink('#e7dcc0', 'print');
  D.rect(g, 0.78, 0.9, 0.16, 0.16, 0.02);
  g.fillStyle = ink('#3f4a44', 'print');
  D.rect(g, 0.81, 0.94, 0.1, 0.1, 0.01);
  g.fillStyle = ink('#2c281f', 'print');
  D.rect(g, 1.95, 0.9, 0.05, 0.12, 0.02);
}, { w: 4.4, h: 2.0, name: 'modelT' });
const car = H.popup(carPts, carPaint, {
  x: 0.1, z: 0.7, yaw: 0.16, scale: 0.98, order: 20, edge: 0.04, res: 1.2, solid: 1.0, sway: 0.06,
});
all.push(car);

// 人群
const cloths = ['#6a5c46', '#3d5b78', '#8a7c60', '#5a5142', '#7a6b54', '#44566b'];
[[-2.4, -3.4], [-1.4, -3.8], [-0.4, -4.1], [0.5, -4.2], [1.5, -3.9], [2.4, -3.5], [-1.9, -5.3], [0.6, -5.2], [1.8, -5.4]]
  .forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
    cloth: cloths[i % cloths.length], pose: i % 4 === 0 ? 'screw' : 'stand',
    scale: 0.88 + (i % 3) * 0.04, order: 13 + (i % 3) * 0.1, yaw: (i - 4) * 0.05,
  })));

// 地面散件
all.push(crate(H, K, C, -2.6, 1.8, 0.6, 24), crate(H, K, C, 2.4, 1.4, 0.56, 24));
all.push(...paperStack(H, K, C, -2.0, -1.2, { layers: 5, s: 0.74, order: 23 }));
all.push(...partsBin(H, K, C, 2.2, -1.3, { s: 0.66, order: 24 }));
all.push(...partsBin(H, K, C, -1.2, 2.6, { s: 0.6, order: 24 }));
all.push(...scatter(H, K, C, 0, 2.0, { count: 48, spread: 4.2, order: 25, colors: [C.paper, C.warm, C.cream, '#b9a67e', C.steel] }));
all.push(...scatter(H, K, C, 0, 3.6, { count: 12, spread: 2.6, order: 26, colors: [C.paper, C.warm, '#c2ae84', C.steel] }));

H.onStep((t) => {
  // 2.6s 之后才收牌：小角度、小幅度，牌面始终正对镜头、不横过画面中央
  const u = Math.min(1, Math.max(0, (t - 2.6) / 1.6));
  const e = u * u * (3 - 2 * u);
  tagA.group.rotation.z = 0.008 * Math.sin(t * 1.4) + e * 0.04;
  tagA.group.position.y = 0.02 - e * 0.16;
  tagB.group.rotation.z = 0.01 * Math.sin(t * 1.7 + 1);
  tagB.group.position.y = 0.02 + e * 0.06;
  car.group.rotation.z = 0.004 * Math.sin(t * 2.1);
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.05 });
camera(H, {
  duration: 3.5,
  from: { azim: -0.15, pitchDeg: 15, dist: 22, target: [0, 1.8, -2.2] },
  to: { azim: 0.05, pitchDeg: 18, dist: 19.5, target: [0, 1.7, -2.4] },
  dips: [{ at: 0.52, amount: 0.11, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 316, wind: [0.8, 0.44] });
life.fallers({ count: 40, cut: 'flake', colors: [C.paper, C.cream, C.warm], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
