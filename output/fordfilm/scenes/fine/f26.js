// 26 · 回到开头：纸人站在流水线前抬头（同一间车间，构图收束到他身上）
// 构图：镜头从他半身（dist 15.5）一路拉回到 18.4，传送带与灯在他身后横过，中景补第二排机器与另一批工人，前景是提亮的碎件。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, belt, partsBin, paperStack, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#8a8c87', groundDark: '#7b7d78', steel: '#6c747a', ink: '#33312b', red: '#9d4132', blue: '#3d5b78', gold: '#d3a257' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 14.5, dist: 15.5, target: [0, 2.05, -0.7] } },
  testView: { dist: 15.3, target: [0, 2.05, -0.7] },
  focus: [0, 2.05, -0.7],
  lens: { greenDesat: 0.1, haze: '#39404a', hazeEnd: 56, hazeAmount: 0.11,
    exposure: 1.18, contrast: 1.15, saturation: 0.8, focusBand: 1.1, maxBlur: 3, aoTint: '#2a3238', shadowLift: 0.05 },
  light: { key: '#e8eefa', keyIntensity: 2.8, fill: '#5d6c80', fillIntensity: 1.0,
    leak: '#2a323b', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.0, alpha: 0.3 },
  lines: [{ z: -3.6, color: C.warm, h: 0.1, alpha: 0.52 }, { z: 2.2, color: C.warm, h: 0.09, alpha: 0.46 }],
}));
const K = makeKit(H, 526);
const all = [];

// 抬头的人：下巴抬起来，帽檐压在额头后面，一只手搭在眉上遮光
const [manPts, manPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  g.fillStyle = ink(P2.shade(C.blue, -0.5));
  D.rect(g, -0.26, 0, 0.2, 0.13, 0.04); D.rect(g, 0.06, 0, 0.2, 0.13, 0.04);
  g.fillStyle = ink(P2.shade(C.blue, -0.34)); D.rect(g, -0.18, 0.1, 0.36, 0.82, 0.04);
  g.fillStyle = ink(C.blue); D.poly(g, [[-0.42, 0.82], [0.42, 0.82], [0.3, 1.82], [-0.3, 1.82]]);
  g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.3, 1.04, 0.6, 0.08);
  g.fillStyle = ink(P2.shade(C.blue, 0.12)); D.poly(g, [[-0.36, 1.7], [0.36, 1.7], [0.2, 1.9], [-0.2, 1.9]]);
  g.fillStyle = ink('#dcc09a'); D.rect(g, -0.12, 1.84, 0.24, 0.24);
  g.fillStyle = ink('#e3c8a2'); D.ell(g, 0.02, 2.16, 0.23, 0.26, -0.2);
  g.fillStyle = ink(P2.shade('#e3c8a2', -0.22), 'print');
  D.poly(g, [[-0.18, 1.96], [0.22, 2.0], [0.15, 2.05], [-0.13, 2.0]]);
  g.fillStyle = ink(P2.shade(C.blue, -0.36)); D.poly(g, [[-0.24, 2.34], [0.28, 2.3], [0.2, 2.56], [-0.22, 2.52]]);
  g.fillStyle = ink(P2.shade(C.blue, -0.46)); D.poly(g, [[-0.46, 2.4], [0.3, 2.34], [0.28, 2.28], [-0.46, 2.34]]);
  g.fillStyle = ink(P2.shade(C.blue, 0.04)); D.poly(g, [[-0.36, 1.74], [-0.5, 1.0], [-0.36, 0.96], [-0.24, 1.7]]);
  g.fillStyle = ink(P2.shade(C.blue, 0.16)); D.poly(g, [[0.26, 1.72], [0.52, 2.06], [0.44, 2.24], [0.18, 1.9]]);
  g.fillStyle = ink('#3a2c20', 'print');
  D.ell(g, -0.01, 2.19, 0.028, 0.036); D.ell(g, 0.12, 2.17, 0.028, 0.036);
  D.rect(g, 0.0, 2.04, 0.1, 0.022, 0.01);
}, { w: 1.2, h: 2.8, name: 'man-up' });
const hero = K.popup(manPts, manPaint, { x: 0, z: -0.7, order: 12, scale: 1.3, yaw: 0.05, edge: 0.03, sway: 0.18, solid: 0.4 });
all.push(hero);

// 后场：同一间车间。墙前先立一排纸质厂房剪影，把那片空墙压掉（和 02 同一排）
const shedPts = (w, h) => P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -w / 2, 0, w, h * 0.62, 0.06);
  const n = 3, tw = w / n;
  for (let i = 0; i < n; i++) {
    const x0 = -w / 2 + i * tw;
    D.poly(g, [[x0, h * 0.56], [x0 + tw * 0.74, h * 0.56], [x0 + tw * 0.74, h], [x0, h * 0.8]]);
  }
  D.rect(g, w * 0.16, h * 0.46, w * 0.1, h * 0.68, 0.02);
}, { w: w + 0.3, h: h * 1.2 + 0.2, res: 54, name: 'shed' });

all.push(...wall(H, K, C, { z: -10.5, color: '#5f666c', windows: 4 }));
[[-4.9, 4.1], [-2.9, 4.6], [-1.0, 3.9], [1.1, 4.5], [3.0, 3.9], [5.0, 4.7]].forEach(([x, h], i) => {
  all.push(K.popup(shedPts(2.0 + (i % 2) * 0.3, h), print(['#6b7176', '#616a70', '#727a7e'][i % 3], {
    felt: 0.45, shade: 0.3,
    marks: [{ type: 'brick', size: 0.09, alpha: 0.18 }, { type: 'tick', size: 0.05, alpha: 0.16 }],
    draw: ({ g, box }) => {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        const lit = (r + c + i) % 3 === 0;
        g.fillStyle = P2.rgba(lit ? C.warm : '#3a3f44', lit ? 0.5 : 0.32);
        g.fillRect(box.x0 + box.w * (0.13 + c * 0.19), box.y0 + box.h * (0.56 + r * 0.12), box.w * 0.07, box.h * 0.045);
      }
    },
  }), { x, z: -9.3 - (i % 3) * 0.24, order: 46 - i, edge: 0.03, res: 0.7 }));
});
all.push(...gantry(H, K, C, -7.0, { half: 4.8, h: 4.4, order: 18 }));
all.push(frame(H, K, C, -8.4, { half: 2.0, h: 3.4, order: 48 }));
all.push(frame(H, K, C, -5.9, { half: 2.3, h: 3.8, order: 46 }));
all.push(...pipeRack(H, K, C, -3.2, -7.6, { w: 2.2, h: 2.3, order: 20 }));
all.push(...pipeRack(H, K, C, 3.2, -7.6, { w: 2.2, h: 2.3, order: 20 }));
[-4.9, 4.9].forEach((x, i) => [-6.6, -8.6].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
  w: 1.4, h: 2.9 + ((i + j) % 2) * 0.5, color: P2.shade(C.steel, (i + j) % 2 ? 0.18 : 0.04), order: 26 - j,
}))));
// 第二排机器：拉到 z -4.2，把纸人身侧那片空填住
[-2.55, 2.55].forEach((x, i) => all.push(...machine(H, K, C, x, -4.2, {
  w: 1.3, h: 2.9 + i * 0.35, color: P2.shade(C.steel, i ? 0.22 : 0.12), order: 27,
})));
[-2.35, 2.35].forEach((x, i) => all.push(...pipeRack(H, K, C, x, -5.3, { w: 1.7, h: 2.2, order: 21 - i })));
[-1.9, 1.9].forEach((x) => all.push(...lamp(H, K, C, x, -3.6, { y: 3.4, top: 5.6 })));
all.push(...lamp(H, K, C, 0, -5.4, { y: 3.9, top: 6.0 }));

// 传送带：镜头的第二条线，从纸人身后横过去
all.push(belt(H, K, C, -2.6, 16));
const parts = [];
for (let i = 0; i < 15; i++) {
  const h = K.popup(K.rect(0.3, 0.2, 1.03), print(i % 3 ? C.steel : C.warm, {
    marks: [{ type: 'line', size: 0.05, alpha: 0.4 }],
  }), { x: -6.3 + i * 0.9, z: -2.6, order: 33 - i * 0.01, group: 'parts', edge: 0.025, res: 0.8, solid: 0.2 });
  parts.push(h); all.push(h);
}

// 中景：第二排工位、料箱、纸垛、横幅 —— 让"满"的那一层落在纸人两侧
[-2.55, 2.55].forEach((x, i) => {
  all.push(...partsBin(H, K, C, x, -1.3, { s: 0.86, order: 24 }));
  all.push(...paperStack(H, K, C, x * 1.03, -0.72, { layers: 6, s: 0.92, order: 23 }));
  all.push(crate(H, K, C, x * 1.38, -2.55, 0.82, 25));
  all.push(...paperStack(H, K, C, x * 1.12, -3.05, { layers: 5, s: 0.88, order: 23 }));
  all.push(worker(H, K, C, x * 0.94, -3.75, {
    cloth: i ? '#7a6b54' : '#4a5f72', pose: i ? 'screw' : 'stand',
    scale: 0.95, order: 15 + i, yaw: (i ? -1 : 1) * 0.11,
  }));
  all.push(banner(H, K, C, x * 1.2, -4.55, i ? C.red : C.blue, 0.72, 21));
});
all.push(crate(H, K, C, -4.6, -5.4, 0.86, 25), crate(H, K, C, 4.7, -5.6, 0.9, 25));

// 前景 filler：地面碎料、纸片与松开的螺丝（加大一号，亮度提上来）
const fgCols = [C.cream, C.gold, C.warm, C.paper, C.steel, '#ece0c4'];
for (let i = 0; i < 22; i++) {
  const w = 0.15 + (i % 5) * 0.055 + K.between(0, 0.05);
  all.push(K.popup(K.rect(w, w * (0.56 + (i % 3) * 0.12), 0.03 + (i % 3) * 0.012), print(fgCols[i % fgCols.length], {
    felt: 0.42, shade: 0.24,
    marks: [{ type: 'line', size: 0.06, alpha: 0.32 }],
  }), {
    x: (i % 6 - 2.5) * 1.12 + K.between(-0.16, 0.16),
    z: 0.9 + (i % 4) * 0.72 + K.between(-0.2, 0.2),
    yaw: K.between(-0.55, 0.55), order: 25 - (i % 7) * 0.01, edge: 0.02, res: 0.9, level: true,
  }));
}
all.push(crate(H, K, C, -3.6, 2.2, 0.7, 26), crate(H, K, C, 3.6, 2.3, 0.74, 26));
all.push(...partsBin(H, K, C, -3.7, 0.8, { s: 0.72, order: 24 }));
all.push(...partsBin(H, K, C, 3.7, 0.9, { s: 0.7, order: 24 }));
all.push(...paperStack(H, K, C, -2.5, 3.4, { layers: 4, s: 0.84, order: 24 }));
all.push(...paperStack(H, K, C, 2.6, 3.5, { layers: 3, s: 0.8, order: 24 }));
for (let i = 0; i < 10; i++) {
  all.push(K.popup(K.rect(0.17, 0.17, 0.02), print(i % 3 ? C.steel : C.gold, { marks: [{ type: 'dot', size: 0.04, density: 0.7 }] }),
    { x: -2.0 + i * 0.42, z: 1.15 + (i % 4) * 0.32, order: 26, yaw: (i % 3 - 1) * 0.3, edge: 0.015, res: 0.8, level: true }));
}

const base = parts.map((h) => ({ h, x: h.group.position.x }));
H.onStep((t) => {
  const span = 16, shift = (t / 1.6) * 1.0;
  for (const b of base) b.h.group.position.x = ((b.x - shift + span / 2) % span + span) % span - span / 2;
});

foldAll(H, all, { at: 0.1, stagger: 0.005, openAt: 0.85 });
camera(H, {
  duration: 2.8,
  from: { azim: -0.14, pitchDeg: 14.5, dist: 15.5, target: [0, 2.05, -0.7] },
  to: { azim: 0.04, pitchDeg: 17.5, dist: 18.4, target: [0, 1.65, -2.4] },
  dips: [{ at: 0.62, amount: 0.1, width: 0.08 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 526, wind: [0.84, 0.42] });
life.fallers({ count: 28, cut: 'leaf', colors: [C.paper, C.cream], size: [0.06, 0.12], land: 5 });
life.motes({ count: 30, colors: ['#e8e2d4'], size: [0.02, 0.05], speed: [0.15, 0.36], height: [0.4, 3.2] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
