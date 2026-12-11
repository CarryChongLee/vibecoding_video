// 15 · 一把大剪刀：把一整块复杂的活，剪成一堆小纸片
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, machine, gantry, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({ ground: '#a89e8b', groundDark: '#8f8676', steel: '#79808a', ink: '#3a2f22',
  red: '#9f4536', warm: '#dfb877' });
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 21, target: [0, 1.9, -1.8] } },
  testView: { dist: 20.7, target: [0, 1.9, -1.8] },
  focus: [0, 1.9, -1.8],
  lens: { greenDesat: 0.11, haze: '#463e33', hazeEnd: 54, hazeAmount: 0.1,
    exposure: 1.14, contrast: 1.17, saturation: 0.74, focusBand: 1.2, maxBlur: 3, aoTint: '#3a2a18' },
  light: { key: '#f7e9c9', keyIntensity: 2.7, fill: '#716555', fillIntensity: 0.94,
    leak: '#7a4d22', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.0, alpha: 0.3 },
  lines: [{ z: -5.2, color: C.warm, h: 0.07, alpha: 0.34 }, { z: 1.8, color: C.warm, h: 0.08, alpha: 0.4 }],
}));
const K = makeKit(H, 315);
const all = [];

// 远景
all.push(...wall(H, K, C, { z: -11.2, color: '#787066', windows: 4 }));
all.push(...gantry(H, K, C, -8.4, { half: 4.6, h: 4.0, order: 18 }));
[-3.3, 3.3].forEach((x, i) => {
  [-6.2, -4.6].forEach((z, j) => all.push(...machine(H, K, C, x, z, {
    w: 1.15, h: 2.5 + j * 0.4, color: P2.shade(C.steel, j % 2 ? 0.14 : 0.02), order: 26 + j,
  })));
  all.push(...pipeRack(H, K, C, x * 0.8, -7.2, { w: 2.0, h: 2.1, order: 21 }));
  all.push(...gear(H, K, C, x * 0.7, -5.8, { r: 0.4 + i * 0.06, y: 2.2, order: 20 }));
  all.push(...lamp(H, K, C, x * 0.88, -3.4, { y: 3.3, top: 5.3 }));
});

// 被剪的大纸：一整张复杂的活，后段裂成竖条
const sheetPrint = (i) => (P) => {
  const b = P.box, g = P.g;
  P.gradient(P2.shade('#e9dfc6', 0.1), P2.shade('#d6c9ab', -0.08), 0.42);
  P.felt(0.6);
  P.marks('dot', { color: P2.rgba('#4a5a66', 0.7), alpha: 0.14, size: 0.018, density: 0.9 });
  P.draw(() => {
    g.strokeStyle = P2.rgba('#4c6170', 0.45); g.lineWidth = Math.max(1, b.w * 0.06);
    for (let k = 0; k < 5; k++) {
      const y = b.y0 + b.h * (0.1 + ((k * 3 + i) % 9) * 0.095);
      g.beginPath(); g.moveTo(b.x0 + b.w * 0.1, y); g.lineTo(b.x0 + b.w * 0.9, y); g.stroke();
    }
    g.beginPath(); g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * (0.28 + (i % 3) * 0.1), b.w * 0.34, 0, 7); g.stroke();
    g.fillStyle = P2.rgba('#4c6170', 0.3);
    g.fillRect(b.x0 + b.w * 0.16, b.y0 + b.h * (0.64 + (i % 2) * 0.06), b.w * 0.68, b.h * 0.012);
  });
  P.innerShade('#b9a888', { alpha: 0.34, blurPx: 6 });
};
const strips = [];
for (let i = 0; i < 7; i++) {
  const x = -2.1 + i * 0.44;
  const h = K.popup(K.rect(0.42, 2.55), sheetPrint(i),
    { x, z: -2.15, order: 22 + i * 0.1, edge: 0.028, res: 1, solid: 0.1, yaw: 0 });
  strips.push({ h, x });
  all.push(h);
}

// 地标：巨大剪刀（上刃绕螺钉转动）
const SCREW = { x: 0.55, y: 2.0, z: -1.85 };
const bladeDraw = (tipY, tipX, handleX) => (g) => {
  const D = P2.draw2;
  D.poly(g, [[-0.1, 1.88], [tipX, tipY], [tipX + 0.26, tipY - 0.16], [0.02, 2.12]]);
  D.poly(g, [[-0.02, 1.92], [handleX, 0.78], [handleX + 0.14, 0.92], [0.14, 2.04]]);
  D.ell(g, handleX + 0.05, 0.52, 0.33, 0.4);
};
const bladePts = P2.fromDrawing(bladeDraw(3.5, -2.0, 0.9), { w: 4.2, h: 3.8, res: 46, name: 'blade' });
const bladePts2 = P2.fromDrawing(bladeDraw(3.72, -1.78, 0.74), { w: 4.2, h: 3.9, res: 46, name: 'blade2' });
const bladePaint = print('#9aa0a4', {
  light: 0.24, dark: -0.26, felt: 0.35,
  marks: [{ type: 'line', size: 0.05, alpha: 0.3 }],
  draw: (P) => {
    const b = P.box, g = P.g;
    g.strokeStyle = P2.rgba('#5c6468', 0.42); g.lineWidth = Math.max(1, b.w * 0.008);
    g.beginPath();
    g.moveTo(b.x0 + b.w * 0.36, b.y0 + b.h * 0.14);
    g.lineTo(b.x0 + b.w * 0.12, b.y0 + b.h * 0.02);
    g.stroke();
    g.fillStyle = P2.rgba('#54503f', 0.55);
    g.beginPath(); g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * 0.5, Math.max(2, b.w * 0.012), 0, 7); g.fill();
  },
});
const lowerBlade = K.popup(bladePts, bladePaint, {
  x: SCREW.x, z: SCREW.z, order: 13, edge: 0.04, res: 1, solid: 0.3, sway: 0,
});
const upperBlade = K.popup(bladePts2, bladePaint, {
  x: SCREW.x, z: SCREW.z - 0.05, order: 14, edge: 0.04, res: 1, solid: 0, sway: 0,
});
const screwHub = K.popup(P2.shape.fromDrawing((g) => {
  const D = P2.draw2;
  D.ell(g, 0, SCREW.y, 0.2, 0.2);
}, { w: 0.5, h: SCREW.y + 0.3, name: 'screw' }), print('#54452f', {
  light: 0.2, dark: -0.3, marks: [{ type: 'dot', size: 0.03, density: 0.9 }],
}), { x: SCREW.x, z: SCREW.z + 0.06, order: 15, edge: 0.02, res: 0.6, sway: 0 });
all.push(lowerBlade, upperBlade, screwHub);

// 操作者：站在剪刀旁，像在用全身力气
all.push(worker(H, K, C, 2.2, 0.2, { cloth: '#5e5a48', pose: 'screw', scale: 1.08, order: 12, yaw: 0.25 }));
all.push(worker(H, K, C, -2.6, -0.9, { cloth: '#7a6b54', scale: 0.95, order: 12.2, yaw: -0.2 }));
all.push(worker(H, K, C, -1.4, 1.9, { cloth: '#3d5b78', scale: 0.85, order: 16, yaw: 0.1 }));

// 地上的碎纸与料箱
all.push(crate(H, K, C, -2.6, 0.9, 0.6, 24), crate(H, K, C, 2.3, 2.6, 0.56, 24));
all.push(...paperStack(H, K, C, -2.0, 2.6, { layers: 4, s: 0.7, order: 23 }));
all.push(...partsBin(H, K, C, 1.7, 1.6, { s: 0.7, order: 24, color: '#8e7f64' }));
all.push(...partsBin(H, K, C, -1.0, 3.0, { s: 0.62, order: 24, color: '#8e7f64' }));
all.push(...scatter(H, K, C, 0, 2.2, { count: 40, spread: 4.2, order: 25, colors: [C.paper, C.cream, '#e0d5b8', C.warm] }));
all.push(...scatter(H, K, C, 0.6, 0.6, { count: 10, spread: 2.2, order: 26, colors: [C.paper, '#e6dcc4', '#cdbf9e'] }));

H.onStep((t) => {
  const u = Math.min(1, Math.max(0, (t - 2.0) / 1.5));
  const e = u * u;
  strips.forEach((s, i) => {
    s.h.group.rotation.z = e * (i - 3) * 0.14;
    s.h.group.position.x = s.x + e * (i - 3) * 0.2;
    s.h.group.position.z = -2.15 + e * 0.16;
  });
  const th = -0.3 + 0.12 * Math.sin(t * 4.2) * Math.sin(t * 1.3);
  upperBlade.group.rotation.z = th;
  upperBlade.group.position.set(
    SCREW.x + SCREW.y * Math.sin(th),
    0.02 + SCREW.y - SCREW.y * Math.cos(th),
    SCREW.z - 0.05,
  );
});

foldAll(H, all, { at: 0.12, stagger: 0.007, openAt: 1.05 });
camera(H, {
  duration: 4.0,
  from: { azim: -0.14, pitchDeg: 16, dist: 21, target: [0, 1.9, -1.8] },
  to: { azim: 0.05, pitchDeg: 18, dist: 17.4, target: [0, 1.7, -1.6] },
  dips: [{ at: 0.55, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 315, wind: [0.84, 0.4] });
life.fallers({ count: 52, cut: 'flake', colors: [C.paper, C.cream, '#ded3b6'], size: [0.06, 0.13], land: 6 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
