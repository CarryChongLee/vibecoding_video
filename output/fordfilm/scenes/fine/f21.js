// 第 21 镜 · 它进了电子厂：传送带上的小板卡，贴片头一压，芯片落到焊盘上
// 构图：中央是贴片机的门架与压头（地标），近处一条载着电路板的传送带，两侧蓝工装、白帽、口罩的工人俯身贴片。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, paperStack, belt, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#89908d', groundDark: '#757c7a', steel: '#6d7a80', ink: '#2f383b',
  red: '#9a4a34', blue: '#3d6076', pcb: '#5f7f52', gold: '#c9a24a', mint: '#a9c7bd',
});
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 19, target: [0, 1.15, -2.4] } },
  testView: { dist: 18.8, target: [0, 1.15, -2.4] },
  focus: [0, 1.1, -2.4],
  lens: { greenDesat: 0.16, haze: '#3d4a4c', hazeEnd: 54, hazeAmount: 0.1,
    exposure: 1.12, contrast: 1.18, saturation: 0.72, focusBand: 1.15, maxBlur: 3, aoTint: '#20302f' },
  light: { key: '#eef4f2', keyIntensity: 2.6, fill: '#5f7078', fillIntensity: 0.95,
    leak: '#2f4040', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -0.4, alpha: 0.26 },
  lines: [{ z: -4.2, color: C.warm, h: 0.08, alpha: 0.42 }, { z: 2.4, color: C.warm, h: 0.08, alpha: 0.4 }],
}));
const K = makeKit(H, 421);
const all = [];

all.push(...wall(H, K, C, { z: -10.4, color: '#5f6d72', windows: 5 }));
all.push(...gantry(H, K, C, -7.4, { half: 4.6, h: 4.2, order: 17 }));
[-3.4, 3.4].forEach((x, i) => {
  all.push(...machine(H, K, C, x, -6.6, { w: 1.25, h: 3.1 + i * 0.3, color: P2.shade(C.steel, 0.1), order: 27 }));
  all.push(...pipeRack(H, K, C, x, -5.2, { w: 2.0, h: 2.2, order: 21 }));
});
all.push(...lamp(H, K, C, -2.6, -4.6, { y: 3.4, top: 5.4 }));
all.push(...lamp(H, K, C, 2.6, -4.6, { y: 3.4, top: 5.4 }));

// ---------- 地标：贴片机门架与压头 ----------
all.push(frame(H, K, C, -0.95, { half: 2.9, h: 4.5, order: 47 }));
all.push(frame(H, K, C, -3.5, { half: 2.9, h: 4.3, order: 44 }));
const heads = [];
const headPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -1.5, 2.42, 3.0, 0.26, 0.04);
  for (let i = 0; i < 3; i++) {
    const x = -1.0 + i * 1.0;
    D.rect(g, x - 0.09, 1.95, 0.18, 0.52, 0.03);
    D.poly(g, [[x - 0.16, 1.95], [x + 0.16, 1.95], [x + 0.06, 1.8], [x - 0.06, 1.8]]);
  }
  D.rect(g, -0.16, 2.68, 0.32, 0.34, 0.04);
}, { w: 3.2, h: 3.1, name: 'placementHead' });
const head = K.popup(headPts, print(P2.shade(C.steel, 0.14), {
  marks: [{ type: 'line', size: 0.05, alpha: 0.4 }, { type: 'dot', size: 0.025, density: 0.6 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba(C.mint, 0.8);
    P.g.fillRect(b.x0 + b.w * 0.46, b.y0 + b.h * 0.08, b.w * 0.08, b.h * 0.12);
  },
}), { x: 0, z: -0.52, order: 49, level: true, edge: 0.03, res: 1, sway: 0 });
heads.push({ h: head, y: head.group.position.y });
all.push(head);

// 门架上的横梁灯带
all.push(K.popup(K.rect(3.4, 0.16, 4.35), print(C.warm, { light: 0.3, dark: -0.1, felt: 0.8 }),
  { x: 0, z: -0.56, order: 46, level: true, edge: 0.02, res: 0.9 }));

// ---------- 展示用大板卡：焊盘、金线、芯片阵列 ----------
const pcbPrint = (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.pcb, 0.14), P2.shade(C.pcb, -0.2), 0.44);
  P.felt(0.45);
  P.draw((g) => {
    g.strokeStyle = P2.rgba(C.gold, 0.75); g.lineWidth = Math.max(1.5, b.w * 0.008);
    for (let i = 0; i < 5; i++) {
      const y = b.y0 + b.h * (0.16 + i * 0.16);
      g.beginPath(); g.moveTo(b.x0 + b.w * 0.08, y); g.lineTo(b.x0 + b.w * (0.4 + (i % 3) * 0.12), y);
      g.lineTo(b.x0 + b.w * (0.46 + (i % 3) * 0.12), y + b.h * 0.05); g.lineTo(b.x0 + b.w * 0.9, y + b.h * 0.05); g.stroke();
    }
    for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
      g.fillStyle = P2.rgba(C.ink, 0.78);
      g.fillRect(b.x0 + b.w * (0.12 + i * 0.16), b.y0 + b.h * (0.56 + j * 0.12), b.w * 0.09, b.h * 0.07);
      g.fillStyle = P2.rgba(C.gold, 0.7);
      g.fillRect(b.x0 + b.w * (0.12 + i * 0.16), b.y0 + b.h * (0.54 + j * 0.12), b.w * 0.09, b.h * 0.014);
    }
    g.fillStyle = P2.rgba(C.cream, 0.35);
    g.fillRect(b.x0, b.y0 + b.h * 0.94, b.w, b.h * 0.04);
  });
  P.innerShade('#1f2a1a', { alpha: 0.4, blurPx: 7 });
};
all.push(K.popup(K.rect(3.0, 1.9, 1.5), pcbPrint, {
  x: 0, z: -8.4, order: 19, level: true, edge: 0.05, res: 1.3, solid: 0.4, sway: 0.1,
}));
// 展示架的腿
[-1.1, 1.1].forEach((dx) => all.push(K.popup(K.rect(0.12, 1.5), print(C.steelDark),
  { x: dx, z: -8.2, order: 18, level: true, edge: 0.02, res: 0.7 })));

// ---------- 传送带与板卡 ----------
all.push(belt(H, K, C, -0.5, 17));
const boards = [];
for (let i = 0; i < 12; i++) {
  const x = -6.6 + i * 1.14;
  const h = K.popup(K.rect(0.62, 0.44, 1.02), pcbPrint, {
    x, z: -0.46, order: 32 - i * 0.1, edge: 0.028, res: 1, solid: 0.2, yaw: (i % 2 ? 1 : -1) * 0.05,
  });
  boards.push({ h, x: h.group.position.x });
  all.push(h);
}
// 芯片：落在带子上的小方块
const chips = [];
for (let i = 0; i < 16; i++) {
  const x = -7.0 + i * 0.92;
  const h = K.popup(K.rect(0.2, 0.13, 1.0), print(i % 3 ? C.ink : C.gold, {
    marks: [{ type: 'line', size: 0.02, alpha: 0.4 }],
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.cream, 0.55);
      P.g.fillRect(b.x0 + b.w * 0.2, b.y0 + b.h * 0.18, b.w * 0.6, b.h * 0.16);
      P.g.fillStyle = P2.rgba(C.gold, 0.9);
      for (let k = 0; k < 3; k++) P.g.fillRect(b.x0 + b.w * (0.12 + k * 0.28), b.y0 + b.h * 0.74, b.w * 0.14, b.h * 0.18);
    },
  }), { x, z: -0.3, order: 32.5 - i * 0.01, edge: 0.012, res: 0.7, yaw: (i % 2 ? 1 : -1) * 0.1 });
  chips.push({ h, x: h.group.position.x });
  all.push(h);
}
// 后段：另一条回流的板卡线
all.push(belt(H, K, C, -4.6, 13));
for (let i = 0; i < 7; i++) {
  all.push(K.popup(K.rect(0.54, 0.38, 1.02), pcbPrint, {
    x: -5.2 + i * 1.5, z: -4.56, order: 30 - i * 0.1, edge: 0.026, res: 0.9, solid: 0.16, yaw: (i % 2 ? 1 : -1) * 0.04,
  }));
}

// ---------- 工人：蓝工装、白帽、口罩，手往前贴片 ----------
const tech = (x, z, { cloth = C.blue, scale = 1, order = 14, yaw = 0, cape = false } = {}) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    const D = P2.draw2;
    g.fillStyle = ink(P2.shade(cloth, -0.22)); D.rect(g, -0.14, 0, 0.26, 0.62, 0.05);
    g.fillStyle = ink(cloth); D.poly(g, [[-0.3, 0.58], [0.3, 0.58], [0.24, 1.4], [-0.24, 1.4]]);
    g.fillStyle = ink(P2.shade(cloth, 0.2), 'print'); D.rect(g, -0.22, 0.82, 0.44, 0.06);
    g.fillStyle = ink('#e0c39b'); D.ell(g, 0, 1.56, 0.17, 0.19);
    g.fillStyle = ink(C.cream); D.ell(g, 0, 1.66, 0.2, 0.1);
    g.fillStyle = ink(C.cream, 'print'); D.rect(g, -0.17, 1.46, 0.34, 0.11, 0.04);
    g.fillStyle = ink(P2.shade(cloth, 0.1));
    D.poly(g, [[0.18, 1.28], [0.5, 0.96], [0.56, 1.0], [0.26, 1.34]]);
    g.fillStyle = ink(C.gold, 'print'); D.rect(g, 0.48, 0.94, 0.12, 0.1, 0.02);
    if (cape) { g.fillStyle = ink(P2.shade(cloth, -0.32)); D.poly(g, [[-0.26, 1.36], [0.26, 1.36], [0.2, 0.72], [-0.2, 0.72]]); }
  }, { w: 0.95, h: 1.9, name: 'tech' });
  return K.popup(pts, paint, { x, z, scale, order, edge: 0.028, solid: 0.3, yaw, sway: 0.2 });
};
all.push(tech(-2.2, -1.2, { scale: 1.05, yaw: 0.24, order: 14 }));
all.push(tech(2.2, -1.1, { scale: 1.02, yaw: -0.22, order: 14.2 }));
all.push(tech(-3.7, -2.4, { scale: 0.98, yaw: 0.3, order: 14.4, cloth: '#4a6a80' }));
all.push(tech(3.7, -3.6, { scale: 0.94, yaw: -0.3, order: 14.6, cloth: '#496c84' }));
all.push(tech(-1.5, 1.1, { scale: 1.12, yaw: 0.16, order: 13.8, cloth: '#3d6076' }));

// ---------- 防静电桌与工具 ----------
const table = (x, z) => {
  const out = [];
  out.push(K.popup(K.rect(2.3, 0.12, 1.0), print(P2.shade(C.mint, -0.1), {
    marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.ink, 0.28);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.3, b.w, b.h * 0.08);
    },
  }), { x, z, order: 33, level: true, edge: 0.03, res: 0.9, solid: 0.3 }));
  [-0.95, 0.95].forEach((dx) => out.push(K.popup(K.rect(0.1, 1.0), print(C.steelDark),
    { x: x + dx, z, order: 32, level: true, edge: 0.015, res: 0.7 })));
  // 桌上的料盘与镊子
  out.push(K.popup(K.rect(0.5, 0.12, 1.08), print(C.paper, { marks: [{ type: 'dot', size: 0.02, density: 0.8 }] }),
    { x: x - 0.5, z: z + 0.06, order: 33.4, level: true, edge: 0.02, res: 0.8 }));
  out.push(K.popup(K.rect(0.06, 0.3, 1.02), print(C.steel, { marks: [{ type: 'line', size: 0.03, alpha: 0.5 }] }),
    { x: x + 0.55, z: z + 0.1, order: 33.6, level: true, edge: 0.01, res: 0.8, yaw: 0.5 }));
  return out;
};
all.push(...table(-4.35, -2.2));

// 放大镜灯
const magLamp = (x, z) => {
  const ringPts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, 0, 0, 0.09, 2.0);
    D.rect(g, -0.32, 1.94, 0.68, 0.09, 0.03);
  }, { w: 0.7, h: 2.05, name: 'lampArm' });
  const out = [K.popup(ringPts, print(C.steelDark, { marks: [{ type: 'line', size: 0.04, alpha: 0.4 }] }),
    { x, z, order: 30, level: true, edge: 0.02, res: 0.9 })];
  out.push(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 1.94, rx: 0.42, ry: 0.42, lobes: 14, depth: 0.02 }), K.rnd, { amp: 0.003 }),
    print(C.cream, {
      light: 0.3, dark: -0.06, felt: 0.85,
      draw: (P) => {
        const b = P.box;
        P.g.strokeStyle = P2.rgba(C.steelDark, 0.85); P.g.lineWidth = Math.max(2, b.w * 0.07);
        P.g.beginPath(); P.g.ellipse(b.x0 + b.w / 2, b.y0 + b.h / 2, b.w * 0.4, b.h * 0.4, 0, 0, 7); P.g.stroke();
      },
    }), { x, z: z + 0.06, order: 30.4, level: true, edge: 0.03, res: 1 }));
  return out;
};
all.push(...magLamp(-5.4, -0.6));

// 料盘架 + 成卷料带
[-1, 1].forEach((s) => {
  for (let i = 0; i < 3; i++) {
    all.push(K.popup(P2.roughen(P2.shape.radial(K.rnd, { cx: 0, cy: 0.5, rx: 0.5, ry: 0.5, lobes: 12, depth: 0.06 }), K.rnd, { amp: 0.004 }),
      print(i % 2 ? C.paper : C.blue, {
        marks: [{ type: 'dot', size: 0.02, density: 0.7 }],
        draw: (P) => {
          const b = P.box;
          P.g.strokeStyle = P2.rgba(C.ink, 0.5); P.g.lineWidth = Math.max(1.5, b.w * 0.035);
          P.g.beginPath(); P.g.ellipse(b.x0 + b.w / 2, b.y0 + b.h / 2, b.w * 0.22, b.h * 0.22, 0, 0, 7); P.g.stroke();
          P.g.fillStyle = P2.rgba(C.gold, 0.6);
          P.g.fillRect(b.x0 + b.w * 0.44, b.y0 + b.h * 0.42, b.w * 0.12, b.h * 0.16);
        },
      }), { x: s * 4.55, z: -4.0 + i * 1.05, order: 29 - i * 0.1, level: true, edge: 0.03, res: 1, solid: 0.15 }));
  }
  all.push(K.popup(K.rect(0.09, 2.1, 0.6), print(C.steelDark),
    { x: s * 4.55, z: -3.98, order: 28.4, level: true, edge: 0.014 }));
});

// 检测屏
all.push(K.popup(K.rect(1.7, 1.0, 1.4), print('#39474c', {
  marks: [{ type: 'line', size: 0.04, alpha: 0.4 }],
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba('#1f2b2c', 0.94);
    P.g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.18, b.w * 0.84, b.h * 0.58);
    P.g.fillStyle = P2.rgba(C.mint, 0.85);
    for (let i = 0; i < 4; i++) P.g.fillRect(b.x0 + b.w * 0.14, b.y0 + b.h * (0.26 + i * 0.12), b.w * (0.3 + (i % 3) * 0.16), b.h * 0.04);
  },
}), { x: 5.6, z: -1.2, order: 29, level: true, edge: 0.035, res: 1.1, solid: 0.3, yaw: -0.28 }));

// ---------- 侧件与近景 ----------
[-5.7, 5.9].forEach((x, i) => {
  all.push(...partsBin(H, K, C, x, -6.0, { s: 0.8, order: 24 }));
  all.push(...paperStack(H, K, C, x * 0.9, 0.9, { layers: 4, s: 0.8, order: 23 }));
  all.push(crate(H, K, C, x * 0.98, 2.2, 0.62, 25));
});
all.push(...scatter(H, K, C, 0, 1.9, { count: 36, spread: 3.8, order: 26, colors: [C.pcb, C.gold, C.mint, C.cream, C.steel] }));
// 近景托盘
for (let i = 0; i < 7; i++) {
  all.push(K.popup(K.rect(0.8, 0.1, 0.04), print(i % 2 ? C.steel : C.paper, {
    marks: [{ type: 'dot', size: 0.02, density: 0.6 }],
    draw: (P) => {
      const b = P.box;
      for (let k = 0; k < 6; k++) {
        P.g.fillStyle = P2.rgba(k % 2 ? C.ink : C.gold, 0.8);
        P.g.fillRect(b.x0 + b.w * (0.08 + k * 0.14), b.y0 + b.h * 0.2, b.w * 0.07, b.h * 0.6);
      }
    },
  }), { x: -3.0 + i * 1.0, z: 2.4 + (i % 2) * 0.5, order: 27 - i * 0.01, edge: 0.018, res: 0.8, yaw: (i - 3) * 0.06 }));
}

H.onStep((t) => {
  const span = 17, shift = (t / 1.4) * 1.2;
  for (const b of boards) b.h.group.position.x = ((b.x + shift + span / 2) % span + span) % span - span / 2;
  for (const b of chips) b.h.group.position.x = ((b.x + shift + span / 2) % span + span) % span - span / 2;
  for (const s of heads) s.h.group.position.y = s.y + Math.sin(t * 4.2) * 0.04;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.12 });
camera(H, {
  duration: 2.5,
  from: { azim: -0.15, pitchDeg: 15, dist: 19, target: [0, 1.15, -2.4] },
  to: { azim: 0.05, pitchDeg: 18, dist: 15.5, target: [0, 1.25, -2.0] },
  dips: [{ at: 0.52, amount: 0.12, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 421, wind: [0.76, 0.4] });
life.fallers({ count: 28, cut: 'leaf', colors: [C.paper, C.cream], size: [0.06, 0.11], land: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
