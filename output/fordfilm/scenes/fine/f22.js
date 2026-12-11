// 第 22 镜 · 进了芯片厂的洁净间：白墙、风淋门、防尘服纸人
// 构图：冷白色的地砖网格，风淋门在正中偏后，传送带上是晶圆盒，三个"兔子服"纸人只露出护目镜。
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, wall, lamp, worker, crate, banner, frame, machine, gantry, pipeRack, gear, partsBin, paperStack, belt, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#c6cfcf', groundDark: '#a9b6b8', steel: '#78898f', ink: '#2f3a40',
  blue: '#6f99b0', mint: '#a3c7c1', cream: '#eef3ef', paper: '#dee6e2',
  red: '#b0624e', warm: '#cbb27a',
});
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -14, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 15, dist: 19.5, target: [0, 1.3, -3.6] } },
  testView: { dist: 19.2, target: [0, 1.3, -3.6] },
  focus: [0, 1.2, -3.4],
  lens: { greenDesat: 0.04, haze: '#b7c7cb', hazeEnd: 56, hazeAmount: 0.08,
    exposure: 1.02, contrast: 1.24, saturation: 0.74, focusBand: 1.3, maxBlur: 3, aoTint: '#3c4f56' },
  light: { key: '#f2f8fb', keyIntensity: 2.44, fill: '#7f959e', fillIntensity: 0.95,
    leak: '#93aab2', softness: 0.4 },
});
// 洁净间地面：浅灰蓝地砖 + 黄线洁净区 + 粘尘垫 + 门口阴影
H.printGround(({ g, ppu, X, Z, rnd: gr, washes, torn, drifts }) => {
  washes(['#aebabb', '#c3cdcc', '#d3dbd9', '#bcc7c7', '#dfe5e1']);
  for (const [fx, fz, fw, fd] of [[8, -10, 14, 9], [-9, -6, 12, 8], [7, 3, 15, 8]]) {
    torn([[fx - fw / 2, fz - fd / 2], [fx + fw / 2, fz - fd / 2],
          [fx + fw / 2, fz + fd / 2], [fx - fw / 2, fz + fd / 2]], P2.rgba('#dbe2df', 0.55));
  }
  // 1.8 米方砖
  g.strokeStyle = P2.rgba('#7d9094', 0.62); g.lineWidth = Math.max(1, 0.03 * ppu);
  for (let x = -12.6; x <= 12.6; x += 1.8) { g.beginPath(); g.moveTo(X(x), Z(-14)); g.lineTo(X(x), Z(8)); g.stroke(); }
  for (let z = -14; z <= 8; z += 1.8) { g.beginPath(); g.moveTo(X(-12.6), Z(z)); g.lineTo(X(12.6), Z(z)); g.stroke(); }
  // 洁净区黄线
  g.fillStyle = P2.rgba('#c6a958', 0.62);
  g.fillRect(X(-4.2), Z(-5.5), X(4.2) - X(-4.2), 0.14 * ppu);
  g.fillStyle = P2.rgba('#c6a958', 0.5);
  g.fillRect(X(-4.2), Z(2.4), X(4.2) - X(-4.2), 0.1 * ppu);
  // 门下的软阴影
  const sh = g.createRadialGradient(X(0), Z(-6.9), 4, X(0), Z(-6.9), 0.34 * ppu * 9);
  sh.addColorStop(0, P2.rgba('#4c6067', 0.3));
  sh.addColorStop(1, P2.rgba('#4c6067', 0));
  g.fillStyle = sh;
  g.beginPath(); g.ellipse(X(0), Z(-6.9), 2.6 * ppu, 1.1 * ppu, 0, 0, 7); g.fill();
  // 门口的粘尘垫
  g.fillStyle = P2.rgba('#8fa5ab', 0.85);
  g.fillRect(X(-1.9), Z(-6.9), X(1.9) - X(-1.9), 0.9 * ppu);
  // 近处导流带：给画面下三分之一压一层中间调
  g.fillStyle = P2.rgba('#94a8ac', 0.3);
  g.fillRect(X(-3.6), Z(2.1), X(3.6) - X(-3.6), Z(5.2) - Z(2.1));
  g.fillStyle = P2.rgba('#c6a958', 0.5);
  g.fillRect(X(-3.6), Z(2.1), X(3.6) - X(-3.6), 0.08 * ppu);
  g.strokeStyle = P2.rgba('#5d757c', 0.62); g.lineWidth = Math.max(1, 0.024 * ppu);
  for (let i = 0; i < 9; i++) {
    g.beginPath();
    g.moveTo(X(-1.9), Z(-6.9) + i * 0.1 * ppu);
    g.lineTo(X(1.9), Z(-6.9) + i * 0.1 * ppu);
    g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    const x = -12 + gr() * 24, z = -13 + gr() * 20;
    g.fillStyle = P2.rgba('#93a5a7', 0.14 + gr() * 0.12);
    g.beginPath(); g.ellipse(X(x), Z(z), 6 + gr() * 22, 2 + gr() * 5, 0, 0, 7); g.fill();
  }
  drifts((x, y) => {
    g.strokeStyle = P2.rgba('#8ea0a2', 0.32); g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (gr() - 0.5) * 5, y - 2 - gr() * 3); g.stroke();
  });
});
const K = makeKit(H, 422);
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

// ---------- 远景墙与高效过滤风口 ----------
all.push(...wall(H, K, C, { z: -10.2, color: '#c3cecd', windows: 5 }));
const filterPrint = (P) => {
  const b = P.box;
  P.gradient('#e4ebe7', '#c6d3d2', 0.42);
  P.felt(0.55);
  P.draw((g) => {
    g.strokeStyle = P2.rgba('#70868c', 0.7); g.lineWidth = Math.max(1, b.w * 0.012);
    for (let i = 1; i < 8; i++) {
      g.beginPath(); g.moveTo(b.x0 + b.w * (i / 8), b.y0 + b.h * 0.1); g.lineTo(b.x0 + b.w * (i / 8), b.y0 + b.h * 0.9); g.stroke();
    }
    for (let i = 1; i < 4; i++) {
      g.beginPath(); g.moveTo(b.x0 + b.w * 0.06, b.y0 + b.h * (0.1 + i * 0.2)); g.lineTo(b.x0 + b.w * 0.94, b.y0 + b.h * (0.1 + i * 0.2)); g.stroke();
    }
    g.fillStyle = P2.rgba(C.blue, 0.6);
    g.fillRect(b.x0, b.y0 + b.h * 0.03, b.w, b.h * 0.05);
    g.strokeStyle = P2.rgba('#5a7077', 0.8); g.lineWidth = Math.max(2, b.w * 0.014);
    g.strokeRect(b.x0 + b.w * 0.02, b.y0 + b.h * 0.08, b.w * 0.96, b.h * 0.88);
  });
  P.innerShade('#5a6e74', { alpha: 0.4, blurPx: 7 });
};
[-5.2, 5.2].forEach((x) => {
  all.push(K.popup(K.rect(2.4, 1.5, 3.3), filterPrint, { x, z: -9.9, order: 22, level: true, edge: 0.035, res: 1, solid: 0.3 }));
  all.push(K.popup(K.rect(2.4, 1.5, 1.7), filterPrint, { x, z: -9.9, order: 22, level: true, edge: 0.035, res: 1, solid: 0.3 }));
});

// ---------- 地标：风淋门 ----------
const shower = [];
// 内腔：淡蓝灰，分级明度
shower.push(K.popup(K.rect(2.9, 4.1), print('#89a2a9', {
  light: 0.14, dark: -0.24, felt: 0.4, shade: 0.3,
  draw: (P) => {
    const b = P.box;
    const gl = P.g.createLinearGradient(0, b.y0, 0, b.y0 + b.h);
    gl.addColorStop(0, P2.rgba('#4f6870', 0.42));
    gl.addColorStop(0.55, P2.rgba('#7d979f', 0.12));
    gl.addColorStop(1, P2.rgba('#c3d3d4', 0.5));
    P.g.fillStyle = gl; P.g.fillRect(b.x0, b.y0, b.w, b.h);
    // 侧壁送风槽
    P.g.fillStyle = P2.rgba('#42585f', 0.5);
    for (let i = 0; i < 9; i++) {
      P.g.fillRect(b.x0 + b.w * 0.05, b.y0 + b.h * (0.14 + i * 0.07), b.w * 0.07, b.h * 0.022);
      P.g.fillRect(b.x0 + b.w * 0.88, b.y0 + b.h * (0.14 + i * 0.07), b.w * 0.07, b.h * 0.022);
    }
    // 喷口
    P.g.fillStyle = P2.rgba('#dbe6e4', 0.75);
    for (let i = 0; i < 6; i++) {
      P.g.beginPath();
      P.g.arc(b.x0 + b.w * (0.2 + (i % 2) * 0.6), b.y0 + b.h * (0.2 + Math.floor(i / 2) * 0.26), b.w * 0.03, 0, 7);
      P.g.fill();
    }
  },
}), { x: 0, z: -8.1, order: 19, level: true, edge: 0.03, res: 1.1 }));
// 两侧门框：深色描边 + 投影
[-1.72, 1.72].forEach((x, i) => {
  shower.push(K.popup(K.rect(0.72, 4.9), print('#dbe4e1', {
    light: 0.18, dark: -0.1, felt: 0.7, shade: 0.42,
    marks: [{ type: 'dot', size: 0.02, density: 0.5, alpha: 0.22 }],
    draw: (P) => {
      const b = P.box;
      P.g.strokeStyle = P2.rgba('#5d757c', 0.68);
      P.g.lineWidth = Math.max(2, b.w * 0.06);
      P.g.strokeRect(b.x0 + b.w * 0.06, b.y0 + b.h * 0.02, b.w * 0.88, b.h * 0.96);
      P.g.fillStyle = P2.rgba(C.blue, 0.62);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.22, b.w, b.h * 0.055);
      P.g.fillStyle = P2.rgba(C.ink, 0.34);
      for (let k = 0; k < 8; k++) P.g.fillRect(b.x0 + b.w * 0.2, b.y0 + b.h * (0.36 + k * 0.06), b.w * 0.6, b.h * 0.016);
      // 门框内侧的暗边
      P.g.fillStyle = P2.rgba('#3d5158', 0.4);
      P.g.fillRect(x < 0 ? b.x0 + b.w * 0.86 : b.x0, b.y0, b.w * 0.14, b.h);
    },
  }), { x, z: -7.5, order: 21 - i * 0.1, level: true, edge: 0.04, res: 1, solid: 0.5 }));
});
// 门楣 + 顶箱
shower.push(K.popup(K.rect(4.3, 1.0, 4.6), print('#e4eae6', {
  light: 0.14, dark: -0.12, felt: 0.7, shade: 0.4,
  draw: (P) => {
    const b = P.box;
    P.g.strokeStyle = P2.rgba('#5d757c', 0.6); P.g.lineWidth = Math.max(2, b.w * 0.012);
    P.g.strokeRect(b.x0, b.y0, b.w, b.h);
    P.g.fillStyle = P2.rgba(C.blue, 0.8);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.08, b.w, b.h * 0.06);
    text(P, 'AIR SHOWER', b.x0 + b.w * 0.07, b.y0 + b.h * 0.6, 0.3, P2.rgba(C.ink, 0.86));
    P.g.fillStyle = P2.rgba(C.ink, 0.34);
    P.g.fillRect(b.x0, b.y0 + b.h * 0.88, b.w, b.h * 0.06);
  },
}), { x: 0, z: -7.45, order: 21.4, level: true, edge: 0.04, res: 1.6 }));
// 两扇半开的门
[-0.62, 0.62].forEach((x, i) => {
  shower.push(K.popup(K.rect(0.78, 3.5), print('#e8efeb', {
    light: 0.16, dark: -0.1, felt: 0.8, shade: 0.34,
    draw: (P) => {
      const b = P.box;
      P.g.strokeStyle = P2.rgba('#637b82', 0.62); P.g.lineWidth = Math.max(2, b.w * 0.05);
      P.g.strokeRect(b.x0 + b.w * 0.05, b.y0 + b.h * 0.03, b.w * 0.9, b.h * 0.94);
      P.g.fillStyle = P2.rgba(C.blue, 0.6);
      P.g.fillRect(b.x0 + b.w * 0.1, b.y0 + b.h * 0.12, b.w * 0.8, b.h * 0.04);
      P.g.fillStyle = P2.rgba('#3d5158', 0.45);
      P.g.fillRect(b.x0 + b.w * (i ? 0.12 : 0.74), b.y0 + b.h * 0.48, b.w * 0.14, b.h * 0.03);
    },
  }), { x, z: -7.2, order: 23, level: true, edge: 0.035, res: 1, yaw: i ? -0.42 : 0.42 }));
});
// 地面上的门柱脚
shower.push(K.popup(K.rect(4.2, 0.16, 0.02), print(C.steel, { marks: [{ type: 'line', size: 0.04, alpha: 0.35 }] }),
  { x: 0, z: -7.1, order: 24, level: true, edge: 0.02, res: 0.8 }));
all.push(...shower);

// 门边的控制面板
all.push(K.popup(K.rect(0.7, 1.1, 1.5), print('#e2e9e5', {
  marks: [{ type: 'dot', size: 0.02, density: 0.4 }], shade: 0.4,
  draw: (P) => {
    const b = P.box;
    P.g.fillStyle = P2.rgba('#33444a', 0.92);
    P.g.fillRect(b.x0 + b.w * 0.16, b.y0 + b.h * 0.14, b.w * 0.68, b.h * 0.34);
    P.g.fillStyle = P2.rgba(C.mint, 0.95);
    P.g.fillRect(b.x0 + b.w * 0.22, b.y0 + b.h * 0.2, b.w * 0.2, b.h * 0.04);
    P.g.fillStyle = P2.rgba(C.blue, 0.8);
    for (let i = 0; i < 3; i++) {
      P.g.beginPath();
      P.g.arc(b.x0 + b.w * (0.26 + i * 0.2), b.y0 + b.h * 0.64, b.w * 0.05, 0, 7);
      P.g.fill();
    }
  },
}), { x: 2.7, z: -7.3, order: 23.4, level: true, edge: 0.03, res: 1, solid: 0.2 }));

// 传递窗（墙上带手套孔的小窗）
all.push(K.popup(K.rect(2.0, 1.25, 1.85), print('#dde5e1', {
  light: 0.14, dark: -0.12, felt: 0.7, shade: 0.4,
  draw: (P) => {
    const b = P.box;
    P.g.strokeStyle = P2.rgba('#5d757c', 0.6); P.g.lineWidth = Math.max(2, b.w * 0.02);
    P.g.strokeRect(b.x0 + b.w * 0.02, b.y0 + b.h * 0.02, b.w * 0.96, b.h * 0.96);
    P.g.fillStyle = P2.rgba('#7f979d', 0.9);
    P.g.fillRect(b.x0 + b.w * 0.1, b.y0 + b.h * 0.12, b.w * 0.8, b.h * 0.6);
    P.g.strokeStyle = P2.rgba(C.ink, 0.55); P.g.lineWidth = Math.max(2, b.w * 0.02);
    P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.36, b.y0 + b.h * 0.5, b.w * 0.09, 0, 7); P.g.stroke();
    P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.64, b.y0 + b.h * 0.5, b.w * 0.09, 0, 7); P.g.stroke();
  },
}), { x: -4.6, z: -8.3, order: 24, level: true, edge: 0.035, res: 1.1, solid: 0.2 }));

// ---------- 兔子服纸人 ----------
const bunny = (x, z, { scale = 1, order = 13, yaw = 0, lean = 0, hose = false } = {}) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    const D = P2.draw2;
    const t = lean;
    g.fillStyle = ink('#d9e2dd'); D.rect(g, -0.17, 0, 0.14, 0.62, 0.05); D.rect(g, 0.03, 0, 0.14, 0.62, 0.05);
    g.fillStyle = ink('#e9efea');
    D.poly(g, [[-0.34, 0.6], [0.34, 0.6], [0.27 + t * 0.3, 1.4], [-0.27 + t * 0.3, 1.4]]);
    g.fillStyle = ink(C.blue, 'print');
    D.rect(g, -0.28 + t * 0.12, 0.92, 0.56, 0.05);
    D.rect(g, -0.05 + t * 0.2, 0.64, 0.04, 0.8);
    g.fillStyle = ink('#dfe7e2');
    D.ell(g, t * 0.34, 1.6, 0.24, 0.25);
    g.fillStyle = ink('#c3d0ce', 'print');
    D.rect(g, -0.19 + t * 0.34, 1.46, 0.38, 0.1, 0.04);
    g.fillStyle = ink('#32454c');
    D.rect(g, -0.16 + t * 0.34, 1.56, 0.32, 0.13, 0.05);
    g.fillStyle = ink(C.cream, 'print');
    D.rect(g, -0.1 + t * 0.34, 1.6, 0.08, 0.03, 0.01);
    g.fillStyle = ink('#e9efea');
    D.poly(g, [[0.3, 1.3], [0.52 + t * 0.3, 1.0], [0.6 + t * 0.3, 1.04], [0.38, 1.36]]);
    D.poly(g, [[-0.3, 1.3], [-0.5, 1.02], [-0.58, 1.06], [-0.38, 1.34]]);
    if (hose) { g.fillStyle = ink('#93a7a5', 'print'); D.rect(g, -0.62, 1.3, 0.16, 0.4, 0.06); }
  }, { w: 1.9, h: 1.95, name: 'bunny' });
  return K.popup(pts, paint, { x, z, scale, order, edge: 0.045, solid: 0.32, yaw, sway: 0.16 });
};
all.push(bunny(-1.55, -2.0, { scale: 1.06, yaw: 0.26, lean: 1, order: 13 }));
all.push(bunny(0.95, -5.5, { scale: 1.0, yaw: -0.2, order: 13.2, hose: true }));
all.push(bunny(3.0, -3.4, { scale: 0.96, yaw: -0.34, lean: 0.6, order: 13.4 }));
all.push(bunny(4.0, 0.7, { scale: 1.1, yaw: -0.24, order: 12.8 }));

// ---------- 传送带与晶圆盒 ----------
all.push(belt(H, K, C, -1.2, 15));
const pods = [];
for (let i = 0; i < 10; i++) {
  const x = -6.0 + i * 1.28;
  const h = K.popup(K.rect(0.66, 0.5, 1.0), print(i % 2 ? '#cfdad8' : '#e2e9e5', {
    light: 0.18, dark: -0.12, felt: 0.6, shade: 0.36,
    marks: [{ type: 'dot', size: 0.02, density: 0.5, alpha: 0.24 }],
    draw: (P) => {
      const b = P.box;
      P.g.strokeStyle = P2.rgba('#5d757c', 0.6); P.g.lineWidth = Math.max(1, b.w * 0.025);
      P.g.strokeRect(b.x0 + b.w * 0.04, b.y0 + b.h * 0.06, b.w * 0.92, b.h * 0.88);
      P.g.fillStyle = P2.rgba(C.blue, 0.7);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.06, b.w, b.h * 0.1);
      P.g.fillStyle = P2.rgba('#93b4c0', 0.85);
      P.g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.26, b.w * 0.84, b.h * 0.5);
      P.g.strokeStyle = P2.rgba(C.ink, 0.34); P.g.lineWidth = Math.max(1, b.w * 0.02);
      P.g.beginPath(); P.g.arc(b.x0 + b.w * 0.5, b.y0 + b.h * 0.5, b.w * 0.17, 0, 7); P.g.stroke();
      P.g.fillStyle = P2.rgba(C.cream, 0.8);
      P.g.fillRect(b.x0 + b.w * 0.1, b.y0 + b.h * 0.84, b.w * 0.36, b.h * 0.08);
    },
  }), { x, z: -1.14, order: 31 - i * 0.1, edge: 0.028, res: 1, solid: 0.18 });
  pods.push({ h, x: h.group.position.x });
  all.push(h);
}

// ---------- 侧件：白车、料箱、纸堆 ----------
[-4.9, 5.0].forEach((x, i) => {
  all.push(K.popup(K.rect(1.5, 1.05, 1.0), print('#dbe4e0', {
    light: 0.16, dark: -0.12, felt: 0.6, shade: 0.4,
    marks: [{ type: 'dot', size: 0.02, density: 0.4, alpha: 0.2 }],
    draw: (P) => {
      const b = P.box;
      P.g.strokeStyle = P2.rgba('#5d757c', 0.55); P.g.lineWidth = Math.max(2, b.w * 0.02);
      P.g.strokeRect(b.x0 + b.w * 0.02, b.y0 + b.h * 0.02, b.w * 0.96, b.h * 0.96);
      P.g.fillStyle = P2.rgba(C.blue, 0.6);
      P.g.fillRect(b.x0 + b.w * 0.06, b.y0 + b.h * 0.12, b.w * 0.88, b.h * 0.05);
      P.g.fillStyle = P2.rgba(C.ink, 0.26);
      P.g.fillRect(b.x0, b.y0 + b.h * 0.46, b.w, b.h * 0.03);
    },
  }), { x, z: -3.6 + i * 0.6, order: 26, level: true, edge: 0.035, res: 1, solid: 0.4, yaw: i ? -0.18 : 0.18 }));
  all.push(...partsBin(H, K, C, x, -0.6, { s: 0.7, order: 24, color: '#cfdad8' }));
  all.push(...paperStack(H, K, C, x * 0.92, 1.4, { layers: 4, s: 0.8, order: 23, color: C.paper }));
});
all.push(...lamp(H, K, C, -3.6, -4.4, { y: 3.6, top: 5.4 }));
all.push(...lamp(H, K, C, 3.6, -4.4, { y: 3.6, top: 5.4 }));

// ---------- 近景：鞋套、纸屑、料箱、黄牌 ----------
all.push(...scatter(H, K, C, 0, 2.6, { count: 44, spread: 3.9, order: 26, colors: [C.cream, '#c8d5d2', '#9fb1b3', C.paper, C.mint] }));
for (let i = 0; i < 10; i++) {
  const x = -3.4 + i * 0.78;
  all.push(K.popup(K.rect(0.3, 0.24, 0.02), print('#cdd8d5', {
    light: 0.16, dark: -0.08, felt: 0.7, shade: 0.3,
    draw: (P) => {
      const b = P.box;
      P.g.fillStyle = P2.rgba(C.blue, 0.62);
      P.g.fillRect(b.x0 + b.w * 0.16, b.y0 + b.h * 0.34, b.w * 0.68, b.h * 0.16);
      P.g.strokeStyle = P2.rgba('#5d757c', 0.5); P.g.lineWidth = 1.4;
      P.g.strokeRect(b.x0, b.y0, b.w, b.h);
    },
  }), { x, z: 3.0 + (i % 2) * 0.45, order: 27 - i * 0.01, edge: 0.012, res: 0.7, yaw: (i - 3.5) * 0.1 }));
}
all.push(crate(H, K, C, -3.6, 2.9, 0.6, 25), crate(H, K, C, 3.6, 2.7, 0.55, 25), crate(H, K, C, 1.4, 3.8, 0.44, 25));
// 近景的灰蓝料箱：把下三分之一压出前中远三档明度
[[-2.3, 1.9, 0], [2.5, 2.3, 1], [-0.9, 1.3, 1], [1.1, 1.5, 0]].forEach(([x, z, i]) => {
  all.push(K.popup(K.rect(1.0, 0.78, 0.02), print(i ? '#93a9ae' : '#81979d', {
    light: 0.2, dark: -0.16, felt: 0.6, shade: 0.4,
    draw: (P) => {
      const b = P.box;
      P.g.strokeStyle = P2.rgba('#4d6369', 0.7); P.g.lineWidth = Math.max(2, b.w * 0.03);
      P.g.strokeRect(b.x0 + b.w * 0.03, b.y0 + b.h * 0.03, b.w * 0.94, b.h * 0.94);
      P.g.fillStyle = P2.rgba(C.blue, 0.7);
      P.g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.16, b.w * 0.84, b.h * 0.1);
      P.g.fillStyle = P2.rgba('#e8efea', 0.7);
      P.g.fillRect(b.x0 + b.w * 0.08, b.y0 + b.h * 0.62, b.w * 0.5, b.h * 0.08);
    },
  }), { x, z, order: 27, edge: 0.03, res: 1, solid: 0.4, yaw: i ? -0.18 : 0.14 }));
});
// 黄色警示牌：近景的第三个明度
all.push(K.popup(K.rect(0.6, 0.8, 1.0), print('#e0c574', {
  light: 0.24, dark: -0.1, felt: 0.6, shade: 0.26,
  draw: (P) => {
    const b = P.box;
    P.g.strokeStyle = P2.rgba('#3a3a30', 0.6); P.g.lineWidth = Math.max(2, b.w * 0.035);
    P.g.strokeRect(b.x0 + b.w * 0.03, b.y0 + b.h * 0.03, b.w * 0.94, b.h * 0.94);
    text(P, '洁净区', b.x0 + b.w * 0.12, b.y0 + b.h * 0.6, 0.16, 'rgba(44,48,42,0.9)');
    P.g.fillStyle = P2.rgba('#3a3a30', 0.5);
    P.g.fillRect(b.x0 + b.w * 0.12, b.y0 + b.h * 0.34, b.w * 0.72, b.h * 0.05);
  },
}), { x: 1.85, z: 0.1, order: 28, edge: 0.03, res: 1.4, yaw: -0.2 }));

H.onStep((t) => {
  const span = 15, shift = (t / 2.0) * 1.0;
  for (const b of pods) b.h.group.position.x = ((b.x + shift + span / 2) % span + span) % span - span / 2;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.14 });
camera(H, {
  duration: 2.5,
  from: { azim: -0.13, pitchDeg: 15, dist: 19.8, target: [0, 1.3, -3.7] },
  to: { azim: 0.04, pitchDeg: 17, dist: 18.6, target: [0, 1.35, -3.1] },
  dips: [{ at: 0.5, amount: 0.1, width: 0.1 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 422, wind: [0.62, 0.42] });
life.fallers({ count: 20, cut: 'leaf', colors: ['#eef3ef', '#cfdad6'], size: [0.05, 0.09], land: 4 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
