// 28 · 两个纸人同时抬头看镜头，画面在最后半秒变暗（无字，只留一口气）
// 构图：暖纸高窗在两人脑后逆光，镜头 20.5 → 17.4 推进；1.85 起光才收，3.0 到底（曝光 1.0 → 0.74）。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, frame, machine, gantry, pipeRack, belt, crate, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#9a9488', groundDark: '#867f74', steel: '#5d666d', ink: '#2e2a24', warm: '#e6bd77', cream: '#f3e6cc' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 20.5, target: [0, 1.85, -1.4] } },
  testView: { dist: 20.3, target: [0, 1.85, -1.4] },
  focus: [0, 1.85, -1.4],
  lens: { greenDesat: 0.1, haze: '#5a5142', hazeEnd: 50, hazeAmount: 0.08,
    exposure: 1.5, contrast: 1.08, saturation: 0.82, focusBand: 1.0, maxBlur: 3.5,
    vignette: 0.1, vignetteColor: '#1c1812', aoTint: '#4a4034', shadowLift: 0.08 },
  light: { key: '#ffe8c4', keyDir: [-0.28, 0.8, -0.95], keyIntensity: 3.4,
    fill: '#8b8f92', fillIntensity: 1.5, sky: '#968e7c', ground: '#5c5446', skyIntensity: 0.9,
    leak: '#4a3c2a', softness: 0.5 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.6, alpha: 0.2 },
  lines: [{ z: -3.2, color: C.warm, h: 0.08, alpha: 0.3 }, { z: 1.6, color: C.warm, h: 0.08, alpha: 0.26 }],
  stains: 32,
}));
const K = makeKit(H, 528);
const all = [];

// 抬头的人：帽檐向后压，下巴抬起来，眼睛长在脸的上沿
const manOf = (cloth) => P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink(P2.shade(cloth, -0.52));
  D.rect(g, -0.26, 0, 0.2, 0.13, 0.04); D.rect(g, 0.06, 0, 0.2, 0.13, 0.04);
  g.fillStyle = ink(P2.shade(cloth, -0.36)); D.rect(g, -0.18, 0.1, 0.36, 0.82, 0.04);
  g.fillStyle = ink(cloth); D.poly(g, [[-0.42, 0.82], [0.42, 0.82], [0.3, 1.82], [-0.3, 1.82]]);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.3, 1.04, 0.6, 0.08);
  g.fillStyle = ink(P2.shade(cloth, 0.12)); D.poly(g, [[-0.36, 1.7], [0.36, 1.7], [0.2, 1.9], [-0.2, 1.9]]);
  g.fillStyle = ink('#d6ba95'); D.rect(g, -0.12, 1.84, 0.24, 0.24);
  g.fillStyle = ink('#ddc19c'); D.ell(g, 0.02, 2.16, 0.23, 0.26, -0.2);
  g.fillStyle = ink(P2.shade('#ddc19c', -0.24), 'print');
  D.poly(g, [[-0.18, 1.96], [0.22, 2.0], [0.15, 2.05], [-0.13, 2.0]]);
  g.fillStyle = ink(P2.shade(cloth, -0.38)); D.poly(g, [[-0.24, 2.34], [0.28, 2.3], [0.2, 2.56], [-0.22, 2.52]]);
  g.fillStyle = ink(P2.shade(cloth, -0.48)); D.poly(g, [[-0.46, 2.4], [0.3, 2.34], [0.28, 2.28], [-0.46, 2.34]]);
  g.fillStyle = ink(P2.shade(cloth, 0.04)); D.poly(g, [[-0.36, 1.74], [-0.5, 1.04], [-0.36, 1.0], [-0.24, 1.7]]);
  g.fillStyle = ink(P2.shade(cloth, 0.04)); D.poly(g, [[0.36, 1.74], [0.5, 1.04], [0.36, 1.0], [0.24, 1.7]]);
  g.fillStyle = ink('#241f19', 'print');
  D.ell(g, -0.01, 2.19, 0.028, 0.038); D.ell(g, 0.12, 2.17, 0.028, 0.038);
  D.rect(g, 0.0, 2.04, 0.1, 0.02, 0.01);
}, { w: 1.2, h: 2.8, name: 'man-look' });

const [pA, aA] = manOf('#4e5c6a');
const [pB, aB] = manOf('#6a5c46');
all.push(K.popup(pA, aA, { x: -0.95, z: -1.17, order: 12, scale: 1.34, yaw: -0.06, edge: 0.03, sway: 0.14, solid: 0.4 }));
all.push(K.popup(pB, aB, { x: 0.95, z: -1.11, order: 13, scale: 1.34, yaw: 0.06, edge: 0.03, sway: 0.14, solid: 0.4 }));

// 地标：他们背后的门。逆光只给一块暖纸，人脸留在暗处
const doorPrint = (P) => {
  const b = P.box;
  const gr = P.g.createLinearGradient(b.x0, b.y0, b.x0, b.y0 + b.h);
  gr.addColorStop(0, P2.shade(C.warm, -0.36));
  gr.addColorStop(0.52, C.warm);
  gr.addColorStop(1, C.cream);
  P.g.fillStyle = gr; P.g.fillRect(b.x0, b.y0, b.w, b.h);
  P.felt(0.8);
  P.draw((g) => {
    g.fillStyle = P2.rgba(P2.shade(C.steelDark, -0.3), 0.55);
    g.fillRect(b.x0 + b.w * 0.46, b.y0, b.w * 0.06, b.h);
    for (let i = 0; i < 3; i++) g.fillRect(b.x0, b.y0 + b.h * (0.24 + i * 0.26), b.w, b.h * 0.035);
  });
  P.innerShade(P2.shade(C.steelDark, -0.5), { alpha: 0.46, blurPx: 10 });
};
all.push(K.popup(K.rect(3.4, 4.0, 0.9), doorPrint,
  { x: 0.15, z: -6.6, order: 19, edge: 0.05, res: 1.4, solid: 0.5, sway: 0.06 }));
all.push(frame(H, K, C, -6.0, { half: 2.6, h: 4.6, order: 47 }));

// 后场：只剩剪影
all.push(...wall(H, K, C, { z: -10.5, color: '#6b7075', windows: 3 }));
// 顶上的两道横梁与吊灯：把画面上方那片空墙压住
[4.95, 6.45].forEach((y, i) => all.push(K.popup(K.rect(12, 0.22, y), print(C.steelDark, {
  marks: [{ type: 'line', size: 0.05, alpha: 0.35 }, { type: 'dot', size: 0.02, density: 0.6, alpha: 0.3 }],
  draw: ({ g, box }) => { g.fillStyle = P2.rgba(C.warm, 0.32); g.fillRect(box.x0, box.y0 + box.h * 0.22, box.w, box.h * 0.16); },
}), { x: 0, z: -8.4 + i * 0.6, order: 42, level: true, edge: 0.03, res: 0.7 })));
// 高窗：两道横梁之间的三扇亮窗，压住最上面那条空墙
[-2.1, 0, 2.1].forEach((x, i) => all.push(K.popup(K.rect(1.5, 0.95, 5.15), print(P2.shade(C.warm, -0.14), {
  light: 0.26, dark: -0.16, felt: 0.85, shade: 0.2,
  draw: ({ g, box }) => {
    g.fillStyle = P2.rgba(C.ink, 0.24);
    g.fillRect(box.x0 + box.w * 0.47, box.y0, box.w * 0.06, box.h);
    g.fillRect(box.x0, box.y0 + box.h * 0.56, box.w, box.h * 0.05);
  },
}), { x, z: -10.3 + i * 0.02, order: 44, level: true, edge: 0.03, res: 0.8 })));
all.push(...gantry(H, K, C, -7.4, { half: 4.8, h: 4.2, order: 18 }));
all.push(...pipeRack(H, K, C, -2.6, -5.8, { w: 2.2, h: 2.3, order: 20 }));
all.push(...pipeRack(H, K, C, 2.6, -5.8, { w: 2.2, h: 2.3, order: 20 }));
[-3.7, 3.7].forEach((x, i) => all.push(...machine(H, K, C, x, -5.0, {
  w: 1.25, h: 2.8 + i * 0.3, color: P2.shade(C.steel, -0.1), order: 26,
})));
all.push(...lamp(H, K, C, -2.3, -4.0, { y: 3.2, top: 5.0 }));
all.push(...lamp(H, K, C, 2.3, -4.0, { y: 3.2, top: 5.0 }));

// 流水线在他们身后继续走，谁也没停
all.push(belt(H, K, C, -3.1, 12));
const parts = [];
for (let i = 0; i < 9; i++) {
  const h = K.popup(K.rect(0.3, 0.2, 1.03), print(P2.shade(C.steel, -0.2), {
    marks: [{ type: 'line', size: 0.05, alpha: 0.35 }],
  }), { x: -5.2 + i * 1.3, z: -3.1, order: 33 - i * 0.01, group: 'parts', edge: 0.025, res: 0.8 });
  parts.push(h); all.push(h);
}

// 前景：空出来的地面，几件散落的零件
all.push(...scatter(H, K, C, 0, 1.6, { count: 26, spread: 3.2, order: 25, colors: [C.steel, C.groundDark, C.steelDark, '#7a6b54'] }));
all.push(crate(H, K, C, -3.4, 1.2, 0.68, 26), crate(H, K, C, 3.4, 1.0, 0.64, 26));
all.push(...partsBin(H, K, C, -3.5, -0.2, { s: 0.68, order: 24 }));
all.push(...paperStack(H, K, C, 2.7, 1.8, { layers: 3, s: 0.8, order: 24 }));
all.push(crate(H, K, C, -2.2, 2.6, 0.58, 26));
for (let i = 0; i < 6; i++) {
  all.push(K.popup(K.rect(0.12, 0.12, 0.02), print(C.steelDark, { marks: [{ type: 'dot', size: 0.03, density: 0.7 }] }),
    { x: -1.6 + i * 0.62, z: 0.4 + (i % 3) * 0.5, order: 26, yaw: (i % 3 - 1) * 0.4, edge: 0.015, res: 0.7, level: true }));
}

const base = parts.map((h) => ({ h, x: h.group.position.x }));
H.onStep((t) => {
  const span = 12, shift = (t / 1.9) * 0.9;
  for (const b of base) b.h.group.position.x = ((b.x - shift + span / 2) % span + span) % span - span / 2;
  // 缓慢变暗：1.85 才起手，3.0 到底，且曲线先缓后急——t≈2.4 那帧人还看得清，只有最后 0.3 秒暗下去
  const k = Math.min(1, Math.max(0, (t - 1.85) / 1.15));
  const e = Math.pow(k, 1.9);
  H.mixMood({ post: { exposure: 1.5, vignette: 0.1, hazeAmount: 0.08 } },
    { post: { exposure: 0.95, vignette: 0.24, hazeAmount: 0.16 }, ki: 2.6, si: 0.62 }, e);
});

foldAll(H, all, { at: 0.1, stagger: 0.008, openAt: 1.0 });
camera(H, {
  duration: 3.0,
  from: { azim: -0.05, pitchDeg: 16, dist: 20.5, target: [0, 1.85, -1.4] },
  to: { azim: 0.02, pitchDeg: 14.5, dist: 17.4, target: [0, 1.92, -1.0] },
  dips: [],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 528, wind: [0.7, 0.3], box: { w: 30, d: 26, h: 7 } });
life.motes({ count: 30, colors: ['#f1dfb6', '#e6cf9a'], size: [0.02, 0.05], speed: [0.12, 0.3], height: [0.5, 3.6] });
life.fallers({ count: 14, cut: 'leaf', colors: ['#e9dcc0', '#d8c8a8'], size: [0.06, 0.11], fall: [0.35, 0.6], sway: 0.7, land: 7 });
life.mist({ count: 3, size: [4.5, 7], y: 0.5, alpha: 0.07, color: '#cbbfa8', drift: 0.16 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
