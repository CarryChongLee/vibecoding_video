// 04 · 一九一三年，底特律 —— 日历翻到 1913 定格，身后是城市剪影
import { createHarness } from '../../harness.js';
import * as P2 from '../../lib/paperkit-2d.js';
import { palette, print, groundPrint, makeKit, text, chassis, crate, partsBin, paperStack, scatter, foldAll, camera, createLife } from './common.js';

const C = palette({
  ground: '#9b9a92', groundDark: '#85847c', steel: '#5f6a73', steelDark: '#3f474e',
  ink: '#33302a', warm: '#e0b26f', red: '#a8452f', blue: '#4a5c6b', cream: '#efe5cd',
});
const H = createHarness({
  bounds: { x0: -13, x1: 13, z0: -15, z1: 8 },
  ground: C.ground, stock: C.page, autoOpen: false,
  view: { portrait: { pitch: 16, dist: 23, target: [0, 1.3, -3.6] } },
  testView: { dist: 22.8, target: [0, 1.3, -3.6] },
  focus: [0, 1.3, -3.6],
  lens: { greenDesat: 0.12, haze: '#47505a', hazeEnd: 58, hazeAmount: 0.12,
    exposure: 1.15, contrast: 1.15, saturation: 0.7, focusBand: 1.25, maxBlur: 3, aoTint: '#2c2a22' },
  light: { key: '#f2e6cc', keyIntensity: 2.75, fill: '#6f6a60', fillIntensity: 0.95,
    leak: '#7a4f28', softness: 0.4 },
});
H.printGround(groundPrint(C, {
  spot: { x: 0, z: -2.2, alpha: 0.3 },
  rope: { x: 2.9, w: 0.08, color: '#9a8b6a' },
  lines: [{ z: -7.2, color: C.warm, h: 0.08, alpha: 0.36 }, { z: 1.6, color: C.warm, h: 0.09, alpha: 0.42 }],
}));
const K = makeKit(H, 204);
const all = [];

// 背景：底特律城市剪影，一排高低不一的纸楼（檐口、退台、亮窗）
const blockPts = (w, h) => P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -w / 2, 0, w, h, 0.03);
  D.rect(g, -w / 2 - 0.07, h - 0.18, w + 0.14, 0.18, 0.02);
  D.rect(g, -w * 0.16, h - 0.52, w * 0.32, 0.36, 0.02);
  D.rect(g, 0.03, h - 0.32, w * 0.2, 0.16, 0.02);
}, { w: w + 0.3, h: h + 0.15, res: 56, name: 'block' });

const city = [
  [-5.3, 3.0, 1.5, '#6b7480'], [-3.6, 4.4, 1.15, '#5e6773'], [-1.9, 3.4, 1.3, '#727a84'],
  [0.0, 5.2, 1.2, '#59626e'], [1.9, 3.8, 1.4, '#6d7681'], [3.6, 4.6, 1.1, '#606974'],
  [5.4, 3.2, 1.5, '#747c85'],
];
city.forEach(([x, h, w, col], i) => {
  all.push(K.popup(blockPts(w, h), print(col, {
    felt: 0.42, shade: 0.32,
    marks: [{ type: 'panel', size: 0.1, alpha: 0.16 }, { type: 'rivet', size: 0.06, alpha: 0.2 }],
    draw: ({ g, box }) => {
      for (let r = 0; r < 6; r++) for (let c = 0; c < 4; c++) {
        const lit = (r * 3 + c + i) % 7 === 0;
        g.fillStyle = P2.rgba(lit ? C.warm : '#2f353c', lit ? 0.62 : 0.34);
        g.fillRect(box.x0 + box.w * (0.16 + c * 0.18), box.y0 + box.h * (0.2 + r * 0.11), box.w * 0.08, box.h * 0.05);
      }
    },
  }), { x, z: -10.2 - (i % 3) * 0.4, order: 48 - i, edge: 0.03, res: 0.7 }));
});

// 街灯：杆、弯臂、灯罩一体，灯罩发光
const streetLamp = (x, z, h = 3.4) => {
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, -0.055, 0, 0.11, h, 0.02);
    D.rect(g, -0.4, h - 0.14, 0.4, 0.09, 0.02);
    D.poly(g, [[-0.4, h - 0.12], [-0.6, h - 0.2], [-0.6, h - 0.34], [-0.41, h - 0.22]]);
    D.ell(g, -0.5, h - 0.34, 0.13, 0.11);
  }, { w: 1.4, h: h + 0.1, res: 70, name: 'streetlamp' });
  const lampP = K.popup(pts, print(C.steelDark, {
    marks: [{ type: 'line', size: 0.04, angle: Math.PI / 2, alpha: 0.4 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.warm, 0.92);
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.19, box.y0 + box.h * 0.1, box.w * 0.19, box.h * 0.03, 0, 0, 7); g.fill();
    },
  }), { x, z, order: 25, edge: 0.025, res: 0.8 });
  H.glowing(lampP.group);
  return lampP;
};
[[-2.9, -6.2], [2.9, -6.2], [-1.1, -7.8], [1.2, -7.8]].forEach(([x, z]) => all.push(streetLamp(x, z, 3.2 + (x > 0 ? 0.3 : 0))));

// 街面：两辆 1913 年的纸车、一个报亭、货箱
all.push(...chassis(H, K, C, -2.5, -5.0, { order: 27, scale: 0.78, seed: 3401 }));
all.push(...chassis(H, K, C, 2.45, -6.4, { order: 26, scale: 0.7, seed: 3402 }));

const kioskPts = (w, h) => P2.fromDrawing((g) => {
  const D = P2.draw2;
  D.rect(g, -w / 2, 0, w, h, 0.03);
  D.poly(g, [[-w / 2 - 0.14, h], [w / 2 + 0.14, h], [w / 2, h + 0.24], [-w / 2, h + 0.24]]);
}, { w: w + 0.4, h: h + 0.35, res: 60, name: 'kiosk' });
[[-3.3, -4.0], [3.3, -4.6]].forEach(([x, z], i) => {
  all.push(K.popup(kioskPts(1.4, 1.65), print(i ? C.blue : '#5b6a58', {
    light: 0.12, dark: -0.2, felt: 0.5,
    marks: [{ type: 'panel', size: 0.12, alpha: 0.22 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.cream, 0.82);
      g.fillRect(box.x0 + box.w * 0.1, box.y0 + box.h * 0.06, box.w * 0.8, box.h * 0.08);
      g.fillStyle = P2.rgba(C.warm, 0.55);
      g.fillRect(box.x0 + box.w * 0.16, box.y0 + box.h * 0.32, box.w * 0.68, box.h * 0.4);
    },
  }), { x, z, order: 23, edge: 0.04, res: 0.9, solid: 0.5 }));
});
all.push(crate(H, K, C, -2.4, -2.4, 0.62, 24), crate(H, K, C, 2.55, -2.8, 0.58, 24));
all.push(...partsBin(H, K, C, -1.9, -3.2, { s: 0.62, order: 24 }));

// 地标：挂在纸架上的日历，翻页正停在 1913
// 注意：文字一律走 common.text（print 画布的 Y 是翻的，直接 fillText 会镜像放大）
const calPrint = (P) => {
  const b = P.box;
  P.gradient(P2.shade(C.cream, 0.14), P2.shade(C.cream, -0.2), 0.42);
  P.felt(0.7);
  P.marks('dot', { color: P2.shade(C.ink, 0.1), alpha: 0.1, size: 0.02, density: 0.7 });
  P.draw(() => {
    const hb = b.h * 0.16;                                             // 顶上红头条
    P.g.fillStyle = P2.rgba(C.red, 0.94); P.g.fillRect(b.x0, b.y1 - hb, b.w, hb);
    P.g.fillStyle = P2.rgba(P2.shade(C.red, 0.3), 0.5); P.g.fillRect(b.x0, b.y1 - hb, b.w, hb * 0.09);
    text(P, 'DECEMBER', b.x0 + b.w * 0.5, b.y1 - hb * 0.9, 0.30, P2.rgba(C.cream, 0.97), { align: 'center' });
    P.g.fillStyle = P2.rgba(C.ink, 0.34);                               // 星期条
    for (let i = 0; i < 7; i++) P.g.fillRect(b.x0 + b.w * (0.1 + i * 0.115), b.y0 + b.h * 0.74, b.w * 0.072, b.h * 0.016);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) {           // 5×7 日期格，加大加浓
      const x = b.x0 + b.w * (0.095 + c * 0.115), y = b.y0 + b.h * (0.655 - r * 0.072);
      P.g.fillStyle = P2.rgba(C.ink, (r === 1 && c === 3) ? 0.2 : 0.46);
      P.g.fillRect(x, y, b.w * 0.072, b.h * 0.05);
      P.g.fillStyle = P2.rgba(C.warm, 0.3);
      P.g.fillRect(x, y + b.h * 0.05, b.w * 0.072, b.h * 0.008);
    }
    P.g.strokeStyle = P2.rgba(C.red, 0.96); P.g.lineWidth = 0.055;       // 红圈：圈住 12 月的那一天
    P.g.beginPath();
    P.g.ellipse(b.x0 + b.w * (0.095 + 3 * 0.115 + 0.036), b.y0 + b.h * (0.655 - 0.072 + 0.025),
      b.w * 0.078, b.h * 0.05, 0, 0, 7);
    P.g.stroke();
    text(P, '1913', b.x0 + b.w * 0.5, b.y0 + 0.22, 0.80, P2.rgba(C.ink, 0.9), { align: 'center' });
    P.g.fillStyle = P2.rgba(C.red, 0.72);
    P.g.fillRect(b.x0 + b.w * 0.14, b.y0 + b.h * 0.05, b.w * 0.72, b.h * 0.009);
  });
  P.innerShade(P2.shade(C.cream, -0.62), { alpha: 0.32, blurPx: 8 });
};

// 翻过去的三页：只露纸边，越靠后越淡
[[-0.05, -3.92, 0.03, 2.66], [0.04, -3.84, -0.02, 2.63], [-0.03, -3.76, 0.05, 2.7]].forEach(([dx, z, r, h], i) => {
  all.push(K.popup(K.rect(3.12, h), print(i % 2 ? C.paper : C.cream, {
    felt: 0.5, shade: 0.2,
    marks: [{ type: 'line', size: 0.05, angle: 0, alpha: 0.26 }],
  }), { x: dx, z, order: 16 + i, edge: 0.02, res: 0.7, yaw: 0.02 * (i + 1) }));
});
const page = K.popup(K.rect(1.15, 2.1), print(C.paper, {
  felt: 0.55,
  marks: [{ type: 'line', size: 0.05, angle: 0, alpha: 0.34 }, { type: 'dot', size: 0.02, density: 0.5, alpha: 0.16 }],
  draw: ({ g, box }) => {
    g.fillStyle = P2.rgba(C.ink, 0.2);
    for (let i = 0; i < 7; i++) g.fillRect(box.x0 + box.w * 0.1, box.y0 + box.h * (0.1 + i * 0.1), box.w * 0.8, box.h * 0.012);
  },
}), { x: -1.78, z: -2.72, order: 13, edge: 0.028, res: 1.1, yaw: -0.5 });
const cal = K.popup(K.rect(3.2, 2.55), calPrint, { x: 0.2, z: -3.5, order: 14, edge: 0.045, res: 2.2, solid: 0.7 });
all.push(cal, page);

// 前景 filler：近处纸堆、木箱、零件箱、散页（都收在画面中下部 |x|≤2.1、z -0.5~2.0，避开暗角）
all.push(...paperStack(H, K, C, -1.85, 0.25, { layers: 6, s: 0.92, order: 21 }));
all.push(...paperStack(H, K, C, 1.95, 0.55, { layers: 5, s: 0.82, order: 22 }));
all.push(...paperStack(H, K, C, 0.35, 1.85, { layers: 4, s: 0.72, order: 23 }));
all.push(...partsBin(H, K, C, -0.95, 1.2, { s: 0.66, order: 24 }));
all.push(...partsBin(H, K, C, 1.5, 1.5, { s: 0.6, order: 24 }));
all.push(crate(H, K, C, -2.05, 0.95, 0.7, 25), crate(H, K, C, 2.05, 1.35, 0.66, 25));
all.push(crate(H, K, C, -1.3, 1.9, 0.56, 25));
// 散页：翻落的日历页
[[-2.15, 1.5, 0.5], [-0.55, 0.5, -0.3], [1.15, 1.1, 0.2], [1.95, 0.05, -0.5], [-1.55, 0.85, 0.9], [0.7, 0.4, 0.4]].forEach(([x, z, yaw], i) => {
  all.push(K.popup(K.rect(0.62, 0.44), print(i % 2 ? C.cream : C.paper, {
    felt: 0.5, marks: [{ type: 'line', size: 0.05, alpha: 0.3 }],
  }), { x, z, yaw, order: 23 + i * 0.01, edge: 0.02, res: 0.8 }));
});
all.push(...scatter(H, K, C, 0, 1.1, {
  count: 26, spread: 2.4, order: 26, colors: [C.paper, C.cream, C.steel, '#8d8677'],
}));

const pageBase = page.group.rotation.z;
H.onStep((t) => {
  const k = Math.min(1, Math.max(0, (t - 1.0) / 1.0));
  const e = 1 - (1 - k) ** 3;
  page.group.rotation.z = pageBase - 0.26 * (1 - e);
  cal.group.rotation.z = Math.sin(t * 1.1) * 0.006;
});

foldAll(H, all, { at: 0.12, stagger: 0.008, openAt: 1.05 });
camera(H, {
  duration: 2.8,
  from: { azim: -0.15, pitchDeg: 16, dist: 23, target: [0, 1.3, -3.6] },
  to: { azim: 0.04, pitchDeg: 17.5, dist: 18.5, target: [0, 1.35, -3.5] },
  dips: [{ at: 0.42, amount: 0.1, width: 0.09 }],
});
const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 4, seed: 214, wind: [0.8, 0.4] });
life.fallers({ count: 40, cut: 'leaf', colors: [C.paper, C.cream, C.warm], size: [0.07, 0.13], land: 5 });
life.reset(H.target);
H.onStep((t, dt) => life.update(dt, H.target));
H.onRestart(() => life.reset(H.target));
H.start();
