// 07 · 时间全花在找零件、搬零件上 —— 特写：弯腰翻找的工人，零件散落一地
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, crate, machine, pipeRack, gear, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#a2907a', groundDark: '#8b7a66', steel: '#6b747c', steelDark: '#454b52',
  ink: '#33291f', warm: '#dcae6e', red: '#9c4331', blue: '#465a68', cream: '#eee2c9',
});
const H = createHarness({
  bounds: { x0: -11, x1: 11, z0: -13, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 14, dist: 17, target: [0, 1.0, -3.0] } },
  testView: { dist: 16.8, target: [0, 1.0, -3.0] },
  focus: [0, 1.0, -3.0],
  lens: { greenDesat: 0.12, haze: '#4a3d2e', hazeEnd: 46, hazeAmount: 0.12,
    exposure: 1.1, contrast: 1.2, saturation: 0.74, focusBand: 1.1, maxBlur: 3, aoTint: '#3e2a16' },
  light: { key: '#f4e2c0', keyIntensity: 2.6, fill: '#6a5c4c', fillIntensity: 0.98,
    leak: '#7a4d26', softness: 0.36 },
});
H.printGround(groundPrint(C, {
  spot: { x: -0.3, z: -0.6, alpha: 0.36 },
  lines: [{ z: -5.0, color: C.warm, h: 0.08, alpha: 0.34 }, { z: 2.6, color: C.warm, h: 0.09, alpha: 0.38 }],
  stains: 34,
}));
const K = makeKit(H, 207);
const all = [];

// 地标：靠墙的零件架，四层格子塞满纸盒与零件罐
all.push(...wall(H, K, C, { z: -11.2, color: '#8f8674', windows: 3 }));
const rackPts = P2.fromDrawing((g) => {
  const D = P2.draw2;
  const W = 4.4, HT = 3.5;
  D.rect(g, -W / 2, 0, 0.14, HT);
  D.rect(g, W / 2 - 0.14, 0, 0.14, HT);
  for (const y of [0.08, 0.92, 1.76, 2.6, HT - 0.14]) D.rect(g, -W / 2, y, W, 0.14);
}, { w: 4.8, h: 3.7, res: 60, name: 'rack' });

const rackPrint = print('#9e8d70', {
  light: 0.14, dark: -0.18, felt: 0.5, shade: 0.26,
  marks: [{ type: 'line', size: 0.05, angle: 0, alpha: 0.3 }, { type: 'rivet', size: 0.07, alpha: 0.24 }],
  draw: ({ g, box }) => {
    for (let s = 0; s < 4; s++) {
      const y = box.y0 + box.h * (0.73 - s * 0.225);
      for (let c = 0; c < 5; c++) {
        g.fillStyle = P2.rgba([C.steel, C.warm, C.red, '#6f7f6c'][(s * 2 + c) % 4], 0.68);
        g.fillRect(box.x0 + box.w * (0.07 + c * 0.185), y - box.h * 0.115, box.w * 0.13, box.h * 0.1);
        g.fillStyle = P2.rgba(C.cream, 0.5);
        g.fillRect(box.x0 + box.w * (0.075 + c * 0.185), y - box.h * 0.055, box.w * 0.11, box.h * 0.022);
      }
    }
    g.fillStyle = P2.rgba(C.ink, 0.3);
    g.fillRect(box.x0 + box.w * 0.42, box.y0 + box.h * 0.05, box.w * 0.16, box.h * 0.05);
  },
});
all.push(K.popup(rackPts, rackPrint, { x: 0, z: -6.8, order: 30, edge: 0.04, res: 0.9, solid: 0.6 }));

// 中景：两台机器、管架、吊灯、散落的齿轮
[-3.25, 3.25].forEach((x, i) => all.push(...machine(H, K, C, x, -5.9, {
  w: 1.15, h: 2.8 + i * 0.5, color: P2.shade(C.steel, i ? 0.16 : 0.02), order: 27 - i,
})));
all.push(...pipeRack(H, K, C, -3.3, -3.5, { w: 2.2, h: 2.3, order: 23 }));
all.push(...pipeRack(H, K, C, 3.3, -4.2, { w: 2.0, h: 2.1, order: 23 }));
[-2.9, 2.6].forEach((x) => all.push(...lamp(H, K, C, x, -3.0, { y: 2.9, top: 4.9 })));
[[-2.9, -2.4, 0.38], [2.9, -2.8, 0.32], [-3.1, -0.9, 0.26], [3.05, -0.6, 0.3]].forEach(([x, z, r], i) => all.push(...gear(H, K, C, x, z, { r, y: r * 0.9, order: 22 - i * 0.1 })));

// 主体：蹲下来翻找的纸人（侧视：臀往后撅、膝盖蹲到底、上身压低前倾、两臂向前下方探进零件箱、后脑和帽子看得见）
const bentPiece = (cloth, trouser, skin, cap = '#6b5237') => P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  // 远侧腿（压暗）：小腿竖直、大腿横着往回收
  g.fillStyle = ink(P2.shade(trouser, -0.26));
  D.poly(g, [[-0.10, 0.02], [0.24, 0.02], [0.28, 0.12], [-0.08, 0.14]]);
  g.fillStyle = ink(P2.shade(trouser, -0.22));
  D.poly(g, [[-0.06, 0.09], [0.18, 0.09], [0.22, 0.52], [0.00, 0.54]]);
  g.fillStyle = ink(P2.shade(trouser, -0.14));
  D.poly(g, [[-0.02, 0.50], [0.22, 0.52], [-0.10, 0.90], [-0.34, 0.84]]);
  // 近侧腿
  g.fillStyle = ink(trouser);
  D.poly(g, [[0.16, 0.02], [0.52, 0.02], [0.56, 0.12], [0.20, 0.14]]);
  D.poly(g, [[0.22, 0.09], [0.46, 0.09], [0.50, 0.54], [0.28, 0.56]]);
  D.poly(g, [[0.26, 0.52], [0.50, 0.54], [0.14, 0.92], [-0.10, 0.84]]);
  g.fillStyle = ink(trouser); D.ell(g, -0.16, 0.86, 0.28, 0.22);                    // 臀部（往后撅起）
  g.fillStyle = ink('#4a3726'); D.rect(g, -0.34, 0.78, 0.44, 0.08, 0.02);           // 腰带
  g.fillStyle = ink(cloth);                                                         // 压低前倾的躯干
  D.poly(g, [[-0.06, 0.94], [0.26, 1.30], [0.40, 1.18], [0.06, 0.82]]);
  g.fillStyle = ink(P2.shade(cloth, 0.26), 'print');                                // 后背受光
  D.poly(g, [[-0.04, 0.96], [0.25, 1.27], [0.32, 1.22], [0.02, 0.90]]);
  g.fillStyle = ink(P2.shade(cloth, -0.2), 'print');                                // 胸腹暗面
  D.poly(g, [[0.08, 0.84], [0.38, 1.16], [0.40, 1.10], [0.10, 0.80]]);
  // 远侧手臂
  g.fillStyle = ink(P2.shade(cloth, -0.18));
  D.poly(g, [[0.18, 1.24], [0.32, 1.20], [0.50, 0.70], [0.38, 0.66]]);
  g.fillStyle = ink(skin); D.ell(g, 0.52, 0.52, 0.09, 0.08);
  // 领子、脖子、后脑 + 帽子
  g.fillStyle = ink(C.cream, 'print'); D.poly(g, [[0.26, 1.34], [0.40, 1.22], [0.36, 1.16], [0.22, 1.26]]);
  g.fillStyle = ink(skin); D.poly(g, [[0.30, 1.32], [0.38, 1.42], [0.48, 1.38], [0.40, 1.24]]);
  g.fillStyle = ink(skin); D.ell(g, 0.44, 1.40, 0.19, 0.19);
  g.fillStyle = ink('#3b2f26', 'print'); D.ell(g, 0.34, 1.46, 0.10, 0.09);          // 后脑（发）
  g.fillStyle = ink(cap); D.ell(g, 0.42, 1.53, 0.19, 0.09, 0.04);                    // 帽顶
  g.fillStyle = ink(P2.shade(cap, 0.2)); D.rect(g, 0.26, 1.50, 0.30, 0.08, 0.03);   // 帽带
  g.fillStyle = ink(P2.shade(cap, -0.26)); D.poly(g, [[0.56, 1.56], [0.72, 1.52], [0.70, 1.48], [0.54, 1.52]]);  // 帽檐
  // 近侧手臂（垂到箱口）
  g.fillStyle = ink(cloth);
  D.poly(g, [[0.30, 1.24], [0.44, 1.20], [0.62, 0.72], [0.50, 0.66]]);
  g.fillStyle = ink(cloth);
  D.poly(g, [[0.52, 0.76], [0.64, 0.70], [0.70, 0.50], [0.58, 0.46]]);
  g.fillStyle = ink('#4d5058'); D.poly(g, [[0.60, 0.54], [0.68, 0.50], [0.80, 0.28], [0.72, 0.24]]);  // 手里的工具
  g.fillStyle = ink(skin); D.ell(g, 0.64, 0.52, 0.09, 0.08);
}, { w: 1.8, h: 1.7, name: 'bent' });

const [bentPts, bentPaint] = bentPiece('#5c7385', '#8a7050', '#e2c69f');
const searcher = K.popup(bentPts, bentPaint, { x: -0.15, z: -0.5, scale: 1.32, order: 11, edge: 0.032, res: 1.3, solid: 0.35 });
all.push(searcher);

// 另一个弯腰翻箱子的工人（同一姿势换布料），站在左后方
const [bent2Pts, bent2Paint] = bentPiece('#7f6f57', '#6f5a42', '#dcbf98', '#54402a');
all.push(K.popup(bent2Pts, bent2Paint, { x: -2.3, z: -2.3, scale: 0.98, order: 14, edge: 0.03, res: 1, solid: 0.3 }));

// 倒下的零件箱（就在他手边），零件从箱口撒出去
const binTopple = partsBin(H, K, C, 1.3, -1.0, { s: 0.95, order: 18 });
all.push(...binTopple);
const toppleBase = binTopple[0].group.rotation.z;
all.push(...partsBin(H, K, C, -1.85, -1.5, { s: 0.78, order: 24 }));
all.push(...partsBin(H, K, C, 1.95, 0.5, { s: 0.56, order: 24 }));

// 地上一堆齿轮/散件：整张卡画成互相咬合的两三个齿轮（大一点，才印得出齿和轮毂）
const partHeap = P2.drawnPiece((g, ink) => {
  const D = P2.draw2;
  const cog = (cx, cy, r, rot, col) => {
    g.fillStyle = ink(col);
    for (let k = 0; k < 9; k++) {
      const a = rot + k * Math.PI * 2 / 9, ca = Math.cos(a), sa = Math.sin(a), hw = r * 0.17;
      D.poly(g, [[cx + ca * r * 0.84 - sa * hw, cy + sa * r * 0.84 + ca * hw],
                 [cx + ca * r * 0.84 + sa * hw, cy + sa * r * 0.84 - ca * hw],
                 [cx + ca * r * 1.08 + sa * hw, cy + sa * r * 1.08 - ca * hw],
                 [cx + ca * r * 1.08 - sa * hw, cy + sa * r * 1.08 + ca * hw]]);
    }
    D.ell(g, cx, cy, r, r);
  };
  cog(-0.46, 0.30, 0.30, 0.20, '#9b9c8c');
  cog(0.04, 0.32, 0.34, 0.55, '#aaab99');
  cog(0.54, 0.28, 0.28, 0.90, '#93947f');
  g.fillStyle = ink('#5f6055', 'print');                                            // 轮毂孔
  D.ell(g, -0.46, 0.30, 0.07, 0.07); D.ell(g, 0.04, 0.32, 0.08, 0.08); D.ell(g, 0.54, 0.28, 0.06, 0.06);
}, { w: 1.8, h: 1.0, name: 'parts' });
const heapMat = H.printed(partHeap[0], partHeap[1], { res: 1.3 });
[[1.05, -1.05, 0.95], [1.6, -1.6, 0.75], [-1.0, -1.9, 0.62]].forEach(([x, z, s], i) => {
  all.push(K.popup(partHeap[0], partHeap[1], { x, z, scale: s, order: 19 - i * 0.02, edge: 0.03, res: 1.3, materials: heapMat }));
});

// 前景 filler：纸堆、木箱与满地小零件（收在画面中下部 |x|≤2.0、z 0~2.2）
all.push(...paperStack(H, K, C, -1.6, 1.35, { layers: 5, s: 0.8, order: 21 }));
all.push(...paperStack(H, K, C, 1.4, 1.0, { layers: 4, s: 0.72, order: 22 }));
all.push(...paperStack(H, K, C, -0.45, 1.85, { layers: 4, s: 0.6, order: 22 }));
all.push(crate(H, K, C, -1.95, 0.6, 0.6, 25), crate(H, K, C, 1.95, 0.65, 0.62, 25));
all.push(crate(H, K, C, 0.5, 2.2, 0.52, 25));
all.push(...scatter(H, K, C, 0, 1.1, {
  count: 34, spread: 2.2, order: 26, colors: [C.steel, C.steelDark, C.warm, '#8d7c66', C.cream],
}));

const seam = searcher.group.rotation.z;
H.onStep((t) => {
  const k = Math.min(1, Math.max(0, (t - 1.2) / 0.7));
  const e = 1 - (1 - k) ** 3;
  binTopple[0].group.rotation.z = toppleBase - 1.02 * e;
  searcher.group.rotation.z = seam + Math.sin(t * 2.1) * 0.022;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.0 });
camera(H, {
  duration: 3.8,
  from: { azim: -0.13, pitchDeg: 14, dist: 17, target: [0, 1.0, -3.0] },
  to: { azim: 0.04, pitchDeg: 15.5, dist: 15, target: [0, 1.05, -2.5] },
  dips: [{ at: 0.5, amount: 0.11, width: 0.09 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 217, wind: [0.8, 0.42] });
life.fallers({ count: 40, cut: 'leaf', colors: [C.cream, C.paper, C.warm], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
