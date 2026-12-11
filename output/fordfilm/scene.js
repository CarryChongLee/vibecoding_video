// fordfilm / scene.js —— 福特：从棚屋到流水线（纸艺纪录片）
// 第一段：1896 年 6 月，底特律巴格利街 58 号后院。车造好了，门太窄。
//
// 约定：popup 的卡片尺寸 = pts 尺寸 × scale（等比）。零件一律按真实尺寸写 pts，scale 用 1。
// level: true 去掉手放倾角 —— 墙板必须要，不然一面墙高低不齐。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { createHarness } from './harness.js';
import { C, D, plain, woodPrint, stonePrint, SHAPE } from './kit.js';

const qs = new URLSearchParams(location.search);

const F = {
  pine: '#c39b6a', pineDark: '#8f6c45', pinePale: '#dcc094', pineDeep: '#6f5334',
  iron: '#3a352e', soil: '#8a7154', soilDark: '#6b563e',
  farRoof: '#8d7a5c', farRoofDark: '#75644a',
};

const PORTRAIT = innerHeight / Math.max(1, innerWidth) > 1.2;
const VIEW = PORTRAIT
  ? { pitch: 13, dist: 13, target: [-1.0, 1.45, 0.2] }
  : { pitch: 12, dist: 16.5, target: [-1.0, 1.45, 0.2] };

const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -12, z1: 10 }, ground: F.soil,
  view: VIEW,
  testView: { dist: 14, target: [-1, 1.4, 0.2] },
  stock: '#e8dfc6', autoOpen: true, roam: false,
  focus: [-1.0, 1.4, 0],
  lens: { greenDesat: 0.16, haze: '#4a463e', hazeStart: 26, hazeEnd: 62, hazeAmount: 0.14, exposure: 1.02, contrast: 1.2, saturation: 0.94, focusBand: 0.62, maxBlur: 7, aoTint: '#2a2016' },
  light: { key: '#ffd39a', keyIntensity: 2.5, fill: '#5a6880', fillIntensity: 0.86, leak: '#6b4520', softness: 0.3 },
});
const popup = (pts, paint, o) => H.popup(pts, paint, o);
let rnd = P2.rng(1896);

// ---- 地台：夯实的后院泥地 --------------------------------------------------------------------------------
H.printGround(({ g, X, Z, rnd: gr, washes, torn }) => {
  washes([F.soilDark, F.soil, '#997e5e', F.soil, '#7d654a']);
  torn([[-13, -8], [13, -8], [14, 9], [-14, 9]], P2.rgba('#5e4c38', 0.24));
  for (const s of [-1, 1]) {
    for (let z = 0.2; z < 9; z += 0.13) {
      g.fillStyle = P2.rgba('#42351f', 0.09 + gr() * 0.07);
      g.beginPath(); g.ellipse(X(-1.2 + s * 0.72 + Math.sin(z * 0.24) * 0.07), Z(z), 8.5, 3.2, 0, 0, 7); g.fill();
    }
  }

  for (let i = 0; i < 90; i++) {
    const x = -8 + gr() * 12, z = -1 + gr() * 10;
    g.strokeStyle = P2.rgba(F.pinePale, 0.3 + gr() * 0.3); g.lineWidth = 1.1;
    g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + (gr() - 0.5) * 0.5), Z(z + (gr() - 0.5) * 0.4)); g.stroke();
  }
});

// ---- 远景：1880 年代底特律的木屋脊与烟囱 ---------------------------------------------------------------
(() => {
  const roof = (x, z, w) => {
    popup([[-w / 2, 0], [w / 2, 0], [w / 2, w * 0.1], [-w / 2, w * 0.1]], plain('#a0906e', { felt: 1.2, tons: 0.1 }), { x, z, level: true, res: 0.6 });
    popup([[-w * 0.3, w * 0.1], [w * 0.3, w * 0.1], [w * 0.24, w * 0.22], [-w * 0.24, w * 0.22]], plain('#8a7a5e', { felt: 1.2 }), { x, z, level: true, res: 0.6 });
    popup([[w * 0.16, w * 0.22], [w * 0.24, w * 0.22], [w * 0.24, w * 0.5], [w * 0.16, w * 0.5]], plain('#8a7a5e', { felt: 1.1 }), { x, z, level: true, res: 0.6 });
  };
  roof(-10.5, -12.5, 4.6); roof(0.5, -13.2, 4.0); roof(9.0, -12.6, 4.4);
})();

// ---- 棚屋 ----------------------------------------------------------------------------------------------
const WALL_Z = -2.6, WALL_H = 2.7, DOOR_HALF = 0.92, DOOR_X = -1.2;
const BOARD_W = 1.15;

const toppleable = [];
function buildShed() {
  for (const [side, n] of [[-1, 3], [1, 2]]) {
    for (let i = 0; i < n; i++) {
      const x0 = DOOR_X + side * (DOOR_HALF + 0.03 + i * BOARD_W);
      const x1 = x0 + side * BOARD_W;
      const h = WALL_H - i * 0.03;
      const hh = popup([[x0, 0], [x1, 0], [x1, h], [x0, h]], woodPrint(i % 2 ? F.pineDark : '#8a6844', { vertical: true, knots: (i + side) % 2 ? 1 : 0 }), {
        z: WALL_Z, edge: 0.035, res: 1.15, order: 12 + i, level: true,
      });
      if (i === 0) toppleable.push(hh);
    }
  }
  for (const s of [-1, 1]) {
    const cx = DOOR_X + s * (DOOR_HALF + 0.02);
    popup([[cx - 0.085, 0], [cx + 0.085, 0], [cx + 0.085, WALL_H], [cx - 0.085, WALL_H]], woodPrint(F.pine, { vertical: true }), {
      z: WALL_Z + 0.14, edge: 0.04, order: 5, level: true,
    });
  }
  popup([[DOOR_X - DOOR_HALF - 0.22, WALL_H - 0.3], [DOOR_X + DOOR_HALF + 0.22, WALL_H - 0.3], [DOOR_X + DOOR_HALF + 0.22, WALL_H - 0.04], [DOOR_X - DOOR_HALF - 0.22, WALL_H - 0.04]], woodPrint(F.pine, { vertical: false }), {
    z: WALL_Z + 0.14, edge: 0.04, order: 4, level: true,
  });
  popup([[-5.9, WALL_H - 0.02], [1.2, WALL_H - 0.02], [1.2, WALL_H + 0.2], [-5.9, WALL_H + 0.2]], woodPrint('#4a3826', { vertical: true }), {
    z: WALL_Z + 0.3, edge: 0.05, res: 0.7, order: 32, level: true,
  });
  popup([[-6.0, 0], [1.3, 0], [1.3, WALL_H], [-6.0, WALL_H]], plain('#1e1813', { tons: 0.06, shadeA: 0.6 }), {
    z: WALL_Z - 0.45, edge: 0.04, res: 0.55, order: 22, level: true,
  });
}

// ---- 1896 Quadricycle：五张叠片（轮×2、车身、座、机），一张卡只能有一个轮廓，细节必须分层 ----
const circlePts = (cy, r, n = 34) => {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return out;
};
const discPts = (cy, r, sd) => P2.roughen(circlePts(cy, r), P2.rng(sd), { amp: 0.002 });

function buildCar(px, pz, L = 3.2) {
  const k = L / 3.0;
  const rx = -1.06 * k, fx = 1.2 * k, ry = 0.78 * k, fy = 0.62 * k, rr = 0.74 * k, fr = 0.6 * k;
  const at = (dx, pts, paint, order, res = 1.5) => popup(pts, paint, {
    x: px + dx, z: pz, edge: 0.05, res, order, level: true, solid: 0,
  });
  // 后轮、前轮（深铁）
  at(rx, discPts(rr, rr, 1898), plain('#3f3a33', { tons: 0.18, shadeA: 0.4 }), 9);
  at(fx, discPts(fr, fr, 1899), plain('#3f3a33', { tons: 0.18, shadeA: 0.4 }), 9);
  // 轮毂（浅木，压一层才有"自行车轮"的读法）
  at(rx, discPts(rr, rr * 0.36, 1900), plain('#b08a52', { tons: 0.2 }), 8);
  at(fx, discPts(fr, fr * 0.36, 1901), plain('#b08a52', { tons: 0.2 }), 8);
  // 车身：一块有腰线的侧板
  at(0, P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-1.42 * k, 0.6 * k], [1.34 * k, 0.46 * k], [1.34 * k, 0.98 * k], [-1.42 * k, 1.14 * k]]);
  }, { w: 3.0 * k, h: 1.3 * k, name: 'body' }), P2.rng(1902), { amp: 0.004 }),
  plain('#8b6b45', { tons: 0.2, shadeA: 0.3 }), 11);
  // 座板 + 靠背（浅一档，压出层次）
  at(-0.34 * k, P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -0.66 * k, 1.12 * k, 1.3 * k, 0.19 * k);
    D.poly(g, [[-0.66 * k, 1.12 * k], [-1.02 * k, 1.12 * k], [-1.06 * k, 1.6 * k], [-0.66 * k, 1.5 * k]]);
  }, { w: 2.0 * k, h: 1.8 * k, name: 'seat' }), P2.rng(1903), { amp: 0.004 }),
  plain('#c19a68', { tons: 0.2, shadeA: 0.28 }), 13);
  // 卧式机（铁灰，压在座下）
  at(0.36 * k, P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, 0, 0.58 * k, 0.7 * k, 0.44 * k);
    D.rect(g, 0.1 * k, 1.02 * k, 0.12 * k, 0.16 * k);
  }, { w: 1.0 * k, h: 1.3 * k, name: 'engine' }), P2.rng(1904), { amp: 0.004 }),
  plain('#5d574e', { tons: 0.22, shadeA: 0.34 }), 12);
  // 前叉 + 把手
  at(fx - 0.2 * k, P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[0.2 * k, 1.16 * k], [0.32 * k, 1.16 * k], [0.5 * k, 1.6 * k], [0.36 * k, 1.6 * k]]);
    D.rect(g, 0.3 * k, 1.54 * k, 0.5 * k, 0.1 * k);
  }, { w: 1.0 * k, h: 1.8 * k, name: 'fork' }), P2.rng(1905), { amp: 0.003 }),
  plain('#4a453d', { tons: 0.2 }), 14);
}

// ---- 近景：木堆、工作台、工具、木桶、马灯 -------------------------------------------------------------
function buildNear() {
  for (let i = 0; i < 3; i++) {
    popup([[-1.5, 0], [1.5, 0], [1.5, 0.18], [-1.5, 0.18]], woodPrint(F.pinePale, { vertical: true }), {
      x: 2.6 + i * 0.12, z: 0.2 + i * 0.16, yaw: 0.06, edge: 0.04, level: true, order: 20,
    });
  }
  popup([[1.4, 0.72], [4.6, 0.72], [4.6, 0.86], [1.4, 0.86]], woodPrint(F.pine, { vertical: false }), { x: 0, z: 2.6, edge: 0.04, level: true, order: 18 });
  for (const lx of [1.55, 4.45]) {
    popup([[lx - 0.07, 0], [lx + 0.07, 0], [lx + 0.07, 0.74], [lx - 0.07, 0.74]], woodPrint(F.pineDark, { vertical: true }), { x: 0, z: 2.62, edge: 0.03, level: true, order: 17 });
  }
  popup([[1.9, 0.86], [2.9, 0.86], [2.9, 0.92], [1.9, 0.92]], plain(F.iron, { tons: 0.25 }), { x: 0, z: 2.55, edge: 0.03, level: true, order: 16 });
  popup([[3.4, 0.86], [3.62, 0.86], [3.62, 1.18], [3.4, 1.18]], plain('#8a6a3c', { tons: 0.2 }), { x: 0, z: 2.56, edge: 0.03, level: true, order: 16 });
  popup(SHAPE.tub(), woodPrint(F.pineDark, { vertical: true }), { x: 5.4, z: 1.6, scale: 0.62, order: 15 });
  popup(SHAPE.tub(), woodPrint(F.pine, { vertical: true }), { x: 6.0, z: 2.4, scale: 0.5, order: 15 });
  // 门楣下的马灯
  const lampPts = P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.11, 0.1], [0.11, 0.1], [0.09, 0.34], [-0.09, 0.34]]);
    D.rect(g, -0.15, 0.34, 0.3, 0.05);
    D.rect(g, -0.02, 0.39, 0.04, 0.16);
  }, { w: 0.3, h: 0.56, name: 'lamp' }), P2.rng(31), { amp: 0.004 });
  popup(lampPts, (Pr) => { Pr.gradient('#ffe4a8', '#e8a24a', 0.5); Pr.felt(0.8); }, {
    x: DOOR_X, z: WALL_Z + 0.25, edge: 0.02, level: true, order: 2,
  });
}

buildShed();
buildNear();
buildCar(DOOR_X - 0.05, 0.95, 3.2);

// 福特本人：站在车尾，一只手扶着车架
const man = P2.roughen(P2.fromDrawing((g) => {
  D.ell(g, 0, 1.62, 0.13, 0.15);
  D.poly(g, [[-0.17, 1.72], [0.17, 1.72], [0.13, 1.82], [-0.13, 1.82]]);
  D.poly(g, [[-0.26, 0.6], [0.26, 0.6], [0.21, 1.5], [-0.21, 1.5]]);
  D.poly(g, [[-0.2, 1.42], [-0.44, 0.86], [-0.34, 0.8], [-0.14, 1.36]]);
  D.poly(g, [[0.2, 1.42], [0.44, 1.02], [0.34, 0.96], [0.14, 1.36]]);
  D.rect(g, -0.15, 0, 0.11, 0.62); D.rect(g, 0.04, 0, 0.11, 0.62);
}, { w: 1, h: 1.9, name: 'man' }), P2.rng(1896), { amp: 0.008 });
popup(man, plain('#7b8394', { tons: 0.14, felt: 0.9 }), { x: 1.55, z: 1.75, scale: 1.28, yaw: -0.5, edge: 0.03, order: 6, solid: 0.4 });

// 拆墙：靠门的两片板向外倒下去（纸一倒，门就宽了）
window.__topple = () => { for (const h of toppleable) h.set(0.03, 0); };
window.__H = H;
H.markStage();
H.start();
