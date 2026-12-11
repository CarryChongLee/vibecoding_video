// 02 · 你站上流水线，一天拧三千个螺丝 —— 传送带、巨型螺丝、一排重复的纸质工厂剪影
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, lamp, belt, worker, crate, machine, gantry, pipeRack, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#b3a88d', groundDark: '#9a8f76', steel: '#79828b', steelDark: '#4a525a',
  ink: '#3a2b1e', warm: '#e8bf78', red: '#a2462f', blue: '#445a6d', green: '#5c6a52',
});
const H = createHarness({
  bounds: { x0: -12, x1: 12, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 17, dist: 23, target: [0, 1.2, -3.4] } },
  testView: { dist: 22.8, target: [0, 1.2, -3.4] },
  focus: [0, 1.2, -3.4],
  lens: { greenDesat: 0.1, haze: '#cdbc9c', hazeEnd: 54, hazeAmount: 0.12,
    exposure: 1.12, contrast: 1.18, saturation: 0.76, focusBand: 1.2, maxBlur: 3, aoTint: '#4a321c' },
  light: { key: '#f6e6c8', keyIntensity: 2.7, fill: '#6e6357', fillIntensity: 0.92,
    leak: '#8a5a2c', softness: 0.34 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -1.4, alpha: 0.32 },
  rope: { x: -2.7, w: 0.09, color: '#9a8b6a' },
  lines: [{ z: -5.4, color: C.warm, h: 0.09, alpha: 0.46 }, { z: 2.2, color: C.warm, h: 0.09, alpha: 0.4 }],
}));
const K = makeKit(H, 202);
const all = [];

// 背景：一排重复的纸质工厂剪影（锯齿屋顶 + 烟囱），越远越淡，构成“一天三千个”的重复感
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

const sheds = [
  [-5.5, 3.9, '#7c7669'], [-3.4, 4.6, '#716b60'], [-1.2, 3.4, '#837d70'],
  [1.3, 4.4, '#746e63'], [3.4, 3.7, '#7f796c'], [5.6, 4.8, '#6d675c'],
];
sheds.forEach(([x, h, col], i) => {
  all.push(K.popup(shedPts(2.0 + (i % 2) * 0.34, h), print(col, {
    felt: 0.4, shade: 0.34,
    marks: [{ type: 'brick', size: 0.09, alpha: 0.2 }, { type: 'tick', size: 0.05, alpha: 0.18 }],
    draw: ({ g, box }) => {
      for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
        const lit = (r + c + i) % 3 === 0;
        g.fillStyle = P2.rgba(lit ? C.warm : '#3c352c', lit ? 0.5 : 0.34);
        g.fillRect(box.x0 + box.w * (0.13 + c * 0.19), box.y0 + box.h * (0.56 + r * 0.12), box.w * 0.07, box.h * 0.045);
      }
    },
  }), { x, z: -8.6 - (i % 3) * 0.32, order: 46 - i, edge: 0.03, res: 0.7 }));
});

// 中景：跨在传送带上方的龙门架（本镜地标）、两侧机器列、管架、吊灯
all.push(...gantry(H, K, C, -4.4, { half: 3.6, h: 3.9, order: 18, color: P2.shade(C.steel, -0.06) }));
[-3.15, -2.15, 2.15, 3.15].forEach((x, i) => all.push(...machine(H, K, C, x, -6.5, {
  w: 1.1, h: 2.9 + (i % 2) * 0.7, color: P2.shade(C.steel, i % 2 ? 0.16 : 0.02), order: 27 - i,
})));
[-3.2, 3.2].forEach((x, i) => all.push(...pipeRack(H, K, C, x, -7.9, { w: 2.4, h: 2.5, order: 22 - i })));
[-1.9, 1.9].forEach((x) => all.push(...lamp(H, K, C, x, -4.0, { y: 3.35, top: 4.05 })));
all.push(belt(H, K, C, -2.4, 15));

// 前景主体：工人 + 立在一旁的巨型螺丝（正对镜头：浅纸色螺杆 + 8 道螺纹 + 六角头 + 改锥槽，比工人还高）
const [screwPts, screwPaint] = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  const body = '#d8d9d1', bodyD = '#acb0aa', bodyL = '#f0ede1';
  g.fillStyle = ink(bodyD); D.poly(g, [[-0.27, 0.62], [0.27, 0.62], [0.0, 0.03]]);        // 螺尖
  g.fillStyle = ink(body); D.rect(g, -0.27, 0.6, 0.54, 1.9, 0.05);                        // 杆
  for (let i = 0; i < 8; i++) {                                                           // 8 道螺纹，微微上扬
    const y = 0.68 + i * 0.235;
    g.fillStyle = ink(i % 2 ? bodyL : bodyD);
    D.poly(g, [[-0.42, y], [0.42, y + 0.075], [0.42, y + 0.185], [-0.42, y + 0.11]]);
  }
  g.fillStyle = ink(bodyL, 'print'); D.rect(g, -0.09, 0.64, 0.13, 1.86, 0.04);             // 杆身高光
  g.fillStyle = ink(bodyD); D.rect(g, -0.36, 2.46, 0.72, 0.13, 0.02);                      // 头下台肩
  g.fillStyle = ink(body);                                                                // 六角头（正视）
  D.poly(g, [[-0.31, 2.56], [-0.54, 2.72], [-0.31, 2.96], [0.31, 2.96], [0.54, 2.72], [0.31, 2.56]]);
  g.fillStyle = ink(bodyL, 'print'); D.rect(g, -0.3, 2.86, 0.6, 0.06, 0.02);
  g.fillStyle = ink('#45463f', 'print'); D.rect(g, -0.36, 2.68, 0.72, 0.085, 0.02);          // 一字改锥槽
  g.fillStyle = ink(bodyD, 'print'); D.rect(g, -0.36, 2.76, 0.72, 0.03, 0.01);
}, { w: 1.16, h: 3.0, name: 'screw' });

const screw = K.popup(screwPts, screwPaint, { x: 0.92, z: 0.75, order: 9, edge: 0.035, res: 1.4, solid: 0.3 });

const hero = worker(H, K, C, -0.52, 0.45, {
  cloth: '#3f566b', pose: 'screw', scale: 1.18, order: 12, yaw: 0.06,
});
all.push(hero, screw);
[[-2.6, -1.1], [2.5, -3.0], [-2.7, -4.6]].forEach(([x, z], i) => all.push(worker(H, K, C, x, z, {
  cloth: ['#7a6b54', '#4a5f72', '#8a7c60'][i], pose: i === 1 ? 'screw' : 'stand',
  scale: 0.96 + (i % 2) * 0.05, order: 15 + i, yaw: (i % 2 ? -1 : 1) * 0.12,
})));

// 前景 filler：纸堆、零件箱、木箱、散落螺丝垫圈（收在画面中下部 |x|≤2.1、z 0~2.0，避开暗角）
all.push(...paperStack(H, K, C, -1.9, 0.3, { layers: 6, s: 0.9, order: 21 }));
all.push(...paperStack(H, K, C, 1.85, 0.55, { layers: 4, s: 0.78, order: 22 }));
all.push(...paperStack(H, K, C, 0.45, 1.9, { layers: 5, s: 0.7, order: 23 }));
all.push(...partsBin(H, K, C, -1.15, 1.3, { s: 0.72, order: 24 }));
all.push(...partsBin(H, K, C, 1.5, 1.65, { s: 0.62, order: 24 }));
all.push(crate(H, K, C, -2.0, 0.9, 0.7, 25), crate(H, K, C, 2.02, 1.4, 0.66, 25));
all.push(crate(H, K, C, -1.25, 1.85, 0.56, 26));
all.push(...scatter(H, K, C, 0, 0.9, {
  count: 30, spread: 2.4, order: 26, colors: [C.steel, C.cream, C.warm, '#8d8472', C.steelDark],
}));

const screwLean = screw.group.rotation.z;
H.onStep((t) => {
  screw.group.rotation.z = screwLean + Math.sin(t * 1.2) * 0.014;
});

foldAll(H, all, { at: 0.12, stagger: 0.009, openAt: 1.1 });
camera(H, {
  duration: 3.5,
  from: { azim: -0.17, pitchDeg: 17, dist: 23, target: [0, 1.2, -3.4] },
  to: { azim: 0.05, pitchDeg: 19, dist: 18, target: [0, 1.25, -3.0] },
  dips: [{ at: 0.5, amount: 0.1, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 212, wind: [0.82, 0.42] });
life.fallers({ count: 44, cut: 'leaf', colors: [C.cream, C.warm, C.paper], size: [0.08, 0.14], land: 5 });
life.puffs({ at: [{ object: all[0].group, offset: [0, 4.4, 0] }], perEmitter: 1, life: 5, rise: 0.32, size: [0.09, 0.16], colors: ['#ded4bc'] });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
