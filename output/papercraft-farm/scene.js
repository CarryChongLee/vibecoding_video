// papercraft / papercraft-farm / scene.js
// 农林牧渔 · 纸艺立体一景：一条水渠串起四段 —— 稻垄（农）→ 鱼塘渔舟（渔）→ 桑林竹丛（林）→ 牧坡牛群（牧）。
// 自创 palette / prints / pieces；harness.js 与 lib / examples 原样保留。WEB 交互模式：纸片自动全展开 + 沿渠漂流。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse, terrace } from 'papercraft/examples/built-ground.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { polarCameraPos } from 'papercraft/lib/paper-motion.js';
import { createHarness } from './harness.js';

// ---- paper spec (SKILL.md §3) -------------------------------------------------
// BRIEF     江南初夏农事，田垄桑麻 / 渔舟水鸟 / 牧坡牛群四事一景；无天空/桌面/书边，不做写实风景照
// SUBJECT   一条水渠把稻田、鱼塘、桑林、牧坡缝在一起；第一眼是渠边成组的稻垄与桑冠
// STOCK     cream cardstock + kraft back，quiet fibre
// PALETTE   田土暖赭灰底；朱黄稻、深绿桑、青灰水、褐牛、米白鹭；茜红与靛蓝作对比；墨褐为 ink；shadow 暖赭
// LIGHT     暖侧光 52° 仰角，frontal fill ~0.28，shadow leak 暖赭
// LENS      fov 26，pitch 46，dist 74，sharp band 0.32，max blur 16@1080
// FORMAT    网页交互（16:9 主视），另可 ?size= 出任何框
// GROUND    田埂土 + 水田 + 塘面 + 草坡，全部印在纸面；引导线为水渠，弯两次以上
// LAYOUT    渠自上方偏右蜿蜒到下方；农在最上（z 36..10），渔居中（z 10..-12），林（z -12..-34），牧在最下（z -34..-56）
// MOTION    纸片绕折痕弹起；镜头沿渠缓行；稻与桑随风微摆，水鸟起落，炊烟
// LIFE     稻壳飞絮、白鹭群飞、农舍炊烟、云影、塘面浮光
// TYPES    稻垄=hill 面卡；桑=full cross；竹=full cross；牛=layered/facing；渔舟=layered card；鹭=full cross；篱=面卡
// SOUND     无
// BANNED    光泽、灰黑阴影、贴纸白边、平涂矢量、地平线、桌边、同款复制品、照抄示例的绿与屋色
// QA       test / overview / 四段 u=0.12,0.40,0.68,0.95 / measure

const C = {
  page: '#f6efdb', ground: '#d2c9ae', groundDark: '#c0b694', groundPale: '#e2d9bf',
  soil: '#a3845c', soilDark: '#7f6544', ridge: '#b89f74',
  paddy: '#8ba57c', paddyDeep: '#6b8a68', paddyPale: '#a8b98a',
  water: '#7d9c99', waterDeep: '#54757b', foam: '#e6ecd2',
  rice: '#a0b457', riceB: '#c3cb75', ear: '#ddc783',
  mulberry: '#66854a', mulberryB: '#46643a', mulberryPale: '#8fa963',
  bamboo: '#8b9d55', bambooB: '#6a7d42',
  bark: '#8a6a48', barkDark: '#5a3f28',
  ox: '#8a5f3c', oxDark: '#56381f', oxPale: '#c9a67c',
  egret: '#f2ecd8', egretShade: '#d8cdb2',
  reed: '#b0a068', reedPale: '#cfc38c',
  clay: '#b5714a', clayDark: '#8a4f33',
  cloth: '#4b6b7b', clothPale: '#7b98a4',
  straw: '#dbbe79', strawDark: '#a8843f',
  rouge: '#b04434', ink: '#38281a', haze: '#dccfae',
};

const canalX = (z) => 1.5 + Math.sin(z * 0.072 + 0.5) * 8.0 + Math.sin(z * 0.155 + 2.1) * 2.4;
const pondR = (z) => 12.0 * Math.max(0, 1 - Math.pow((z - 0) / 12.5, 2));   // 塘的半宽，z=0 处最大

const H = createHarness({
  bounds: { x0: -60, x1: 60, z0: -58, z1: 36 }, ground: C.ground,
  view: { pitch: 41, dist: 54, target: [0, 1.5, -4] },
  testView: { dist: 38, target: [2, 1.5, 2] },
  stock: C.page, autoOpen: true, roam: true, crossTurn: 40,
  focus: [canalX(4), 2.2, 4],
  lens: { greenDesat: 0.18, haze: C.haze, hazeEnd: 115, aoTint: '#7d5a2a' },
  light: { leak: '#a06a34' },
});
const { flags } = H;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, o);
let rnd = P2.rng(20261209);
const D = P2.draw2, between = (a, b) => a + rnd() * (b - a), pick = (a) => a[Math.floor(rnd() * a.length)];
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const inPond = (x, z) => Math.abs(x - canalX(z)) < pondR(z) + 2.6;
const free = (x, z, m = 0) =>
  !inPond(x, z) && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);

// 田块（cx, cz, 宽, 深）—— 印刷与立体垄共用同一份坐标
const FIELDS = [
  [-38, 30, 20, 11], [-38, 17, 18, 10], [-16, 31, 17, 10], [-18, 18, 16, 10], [-46, 13, 12, 9],
  [21, 30, 17, 11], [21, 17, 16, 10], [42, 30, 20, 12], [42, 16, 19, 11], [-30, 6, 14, 9], [24, 5, 15, 9],
  [-42, -2, 13, 9], [40, 3, 15, 10],
];

// ---- printed ground: 田埂 / 稻田垄行 / 塘面 / 草坡 ---------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd: gr, washes, torn, band, ribbon, drifts }) => {
  washes([C.groundDark, C.ground, C.ground, C.groundPale, C.ground]);
  // 牧区草坡与农区田底：各铺一层淡绿，台地之间和外围就不是裸土
  torn([[-60, -56], [60, -56], [60, -32], [-60, -32]], P2.rgba(C.paddyPale, 0.5));
  torn([[-60, 8], [60, 8], [60, 36], [-60, 36]], P2.rgba(C.paddyPale, 0.3));
  torn([[-60, -34], [60, -34], [60, -12], [-60, -12]], P2.rgba(C.mulberryPale, 0.26));   // 林下落叶层
  torn([[-60, -13], [60, -13], [60, 8], [-60, 8]], P2.rgba(C.groundPale, 0.3));
  // 田块：梯形，四条边各自轻微歪斜，内部横向垄行
  for (let k = 0; k < 220; k++) {   // 田埂上的草点与碎石，取代整块田的印刷
    const x = -56 + gr() * 112, z = -30 + gr() * 66;
    if (gr() < 0.62) { g.strokeStyle = P2.rgba(gr() < 0.5 ? C.mulberry : C.rice, 0.55); g.lineWidth = 1.3; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x) + (gr() - 0.5) * 4, Z(z) - 4 - gr() * 4); g.stroke(); }
    else { g.fillStyle = P2.rgba(C.ridge, 0.6); g.beginPath(); g.ellipse(X(x), Z(z), 2.4, 1.6, gr() * 3, 0, 7); g.fill(); }
  }
  // 水渠：自上游下来，入塘
  torn(band(canalX, (z) => 4.6 + Math.sin(z * 0.21) * 0.35), 'rgba(236,228,200,0.55)');
  torn(band(canalX, (z) => 3.6 + Math.sin(z * 0.19 + 1) * 0.3), C.water, 'rgba(240,238,214,0.3)');
  ribbon(canalX, 3.1, P2.rgba(C.waterDeep, 0.42), undefined, undefined, 0.5);
  // 塘：椭圆水面 + 波纹 + 岸线
  const PC = canalX(0);
  const pondPath = (sc, jitter) => {
    const pts = [];
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2, rr = 1 + Math.sin(a * 3 + 1.1) * 0.1 + Math.sin(a * 5 + 2.4) * 0.06 + (gr() - 0.5) * jitter;
      pts.push([PC + Math.cos(a) * pondR(0) * 1.02 * rr * sc, Math.sin(a) * pondR(0) * 0.84 * rr * sc]);
    }
    return pts;
  };
  torn(pondPath(1.10, 0.02), 'rgba(232,226,198,0.6)');          // 泥岸
  torn(pondPath(1.00, 0.02), C.water, 'rgba(240,238,214,0.28)');
  for (let k = 1; k <= 3; k++) {                                  // 深处几片更暗的水
    const pts = pondPath(0.78 - k * 0.16, 0.04);
    g.fillStyle = P2.rgba(C.waterDeep, 0.16 + k * 0.05);
    g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Z(z)) : g.moveTo(X(x), Z(z)))); g.closePath(); g.fill();
  }
  for (let k = 0; k < 90; k++) {           // 塘面波纹
    const a = gr() * 6.283, rr = Math.sqrt(gr()) * 0.94;
    const x = PC + Math.cos(a) * pondR(0) * rr, z = Math.sin(a) * pondR(0) * 0.86 * rr, l = (0.5 + gr() * 1.2) * ppu;
    g.strokeStyle = k % 3 ? P2.rgba(C.foam, 0.68) : P2.rgba(C.waterDeep, 0.5); g.lineWidth = 0.11 * ppu;
    g.beginPath(); g.moveTo(X(x) - l / 2, Z(z)); g.quadraticCurveTo(X(x), Z(z) - 0.12 * ppu, X(x) + l / 2, Z(z)); g.stroke();
  }
  for (let k = 0; k < 34; k++) {           // 荷叶（印在塘面，不占卡纸）
    const a = gr() * 6.283, rr = 0.35 + gr() * 0.58;
    const x = PC + Math.cos(a) * pondR(0) * rr, z = Math.sin(a) * pondR(0) * 0.86 * rr, rad = (0.36 + gr() * 0.36) * ppu;
    g.fillStyle = P2.rgba(gr() < 0.5 ? C.mulberry : C.mulberryPale, 0.72);
    g.beginPath(); g.ellipse(X(x), Z(z), rad, rad * 0.6, gr() * 3, 0, 7); g.fill();
    if (gr() < 0.3) { g.fillStyle = P2.rgba('#e8d5cd', 0.8); g.beginPath(); g.ellipse(X(x) + rad * 0.3, Z(z) - rad * 0.2, rad * 0.18, rad * 0.14, 0, 0, 7); g.fill(); }
  }
  // 草坡纹理（牧区）
  drifts((x, y) => {
    const wx = (x / ppu), wz = (y / ppu);
    if (wz > -32) return;
    if (gr() < 0.7) { g.strokeStyle = P2.rgba(gr() < 0.5 ? C.mulberry : C.bamboo, 0.62); g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (gr() - 0.5) * 4, y - 4 - gr() * 6); g.stroke(); }
    else { g.fillStyle = P2.rgba(gr() < 0.5 ? C.ear : C.rouge, 0.7); g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); }
  });
});

// ---- prints ------------------------------------------------------------------------------------------------
const ricePrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.rice, 0.16), P2.shade(C.rice, -0.2), 0.5); P.felt(0.9);
  P.draw(() => {
    const n = Math.max(24, Math.round(box.w / 2.6));
    for (let i = 0; i < n; i++) {                       // 短而密的稻叶，只在顶部三分之一抽穗
      const x = box.x0 + box.w * (i + 0.5) / n, s = i % 2 ? 1 : -1, len = box.h * (0.52 + (i % 4) * 0.07);
      g.strokeStyle = P2.rgba(i % 3 ? C.rice : C.riceB, 0.85); g.lineWidth = Math.max(1, box.w * 0.0042); g.lineCap = 'round';
      g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.1);
      g.quadraticCurveTo(x + s * box.w * 0.004, box.y0 + box.h * 0.1 + len * 0.55, x + s * box.w * 0.011, box.y0 + box.h * 0.1 + len); g.stroke();
      if (i % 3 === 0) {
        g.fillStyle = P2.rgba(C.ear, 0.8);
        for (let k = 0; k < 4; k++) g.fillRect(x + s * box.w * 0.011 - box.w * 0.004, box.y0 + box.h * 0.1 + len - k * box.h * 0.038, box.w * 0.0065, box.h * 0.032);
      }
    }
    g.fillStyle = P2.rgba(P2.shade(C.paddyDeep, -0.15), 0.32);   // 田泥
    g.fillRect(box.x0, box.y0, box.w, box.h * 0.1);
  });
  P.innerShade(P2.shade(C.rice, -0.6), { alpha: 0.3, blurPx: 9 });
};

const strawPrint = (base = C.straw) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, 0.18), P2.shade(base, -0.18), 0.5); P.felt(0.8);
  P.draw(() => {
    g.strokeStyle = P2.rgba(P2.shade(base, -0.42), 0.62);
    for (let i = 0; i < Math.max(10, box.w / 4); i++) {
      const x = box.x0 + box.w * (i + 0.5) / Math.max(10, box.w / 4);
      g.lineWidth = Math.max(1, box.w * 0.006);
      g.beginPath(); g.moveTo(x, box.y0); g.lineTo(x + box.w * 0.01, box.y0 + box.h * (0.5 + (i % 3) * 0.16)); g.stroke();
    }
  });
  P.innerShade(P2.shade(base, -0.62), { alpha: 0.32, blurPx: 8 });
};

const scarecrowPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.straw, 0.16), P2.shade(C.straw, -0.16), 0.5); P.felt(0.7);
  P.draw(() => {
    for (let i = 0; i < 16; i++) {          // 草秆竖纹
      const x = box.x0 + box.w * (0.08 + i * 0.056);
      g.strokeStyle = P2.rgba(i % 3 ? C.straw : C.strawDark, 0.7); g.lineWidth = Math.max(1.2, box.w * 0.012);
      g.beginPath(); g.moveTo(x, box.y0); g.lineTo(x + (i % 2 ? box.w * 0.012 : -box.w * 0.012), box.y0 + box.h * 0.62); g.stroke();
    }
    g.fillStyle = P2.rgba(C.cloth, 0.86);            // 蓝布褂
    g.fillRect(box.x0 + box.w * 0.24, box.y0 + box.h * 0.34, box.w * 0.52, box.h * 0.24);
    g.fillStyle = P2.rgba(C.clothPale, 0.6);
    g.fillRect(box.x0 + box.w * 0.24, box.y0 + box.h * 0.34, box.w * 0.52, box.h * 0.04);
    g.fillStyle = P2.rgba(P2.shade(C.straw, 0.3), 0.95);  // 草帽
    g.beginPath(); g.moveTo(box.x0 + box.w * 0.16, box.y0 + box.h * 0.9); g.lineTo(box.x0 + box.w * 0.84, box.y0 + box.h * 0.9);
    g.lineTo(box.x0 + box.w * 0.64, box.y0 + box.h * 0.99); g.lineTo(box.x0 + box.w * 0.36, box.y0 + box.h * 0.99); g.closePath(); g.fill();
    g.fillStyle = P2.rgba(C.rouge, 0.55);            // 布条
    g.fillRect(box.x0 + box.w * 0.3, box.y0 + box.h * 0.56, box.w * 0.4, box.h * 0.035);
  });
  P.innerShade(P2.shade(C.straw, -0.62), { alpha: 0.34, blurPx: 7 });
};

const oxPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.ox, 0.12), P2.shade(C.ox, -0.2), 0.5); P.felt(0.9);
  P.draw(() => {
    g.fillStyle = P2.rgba(C.oxPale, 0.5);           // 腹部浅
    g.beginPath(); g.ellipse(box.x0 + box.w * 0.42, box.y0 + box.h * 0.22, box.w * 0.3, box.h * 0.09, 0, 0, 7); g.fill();
    g.strokeStyle = P2.rgba(P2.shade(C.ox, -0.5), 0.5);
    for (let i = 0; i < 7; i++) { const x = box.x0 + box.w * (0.16 + i * 0.09); g.lineWidth = box.w * 0.008; g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.28); g.lineTo(x + box.w * 0.02, box.y0 + box.h * 0.44); g.stroke(); }
    g.fillStyle = P2.rgba(C.egret, 0.85);           // 角
    g.beginPath(); g.moveTo(box.x0 + box.w * 0.78, box.y0 + box.h * 0.72); g.lineTo(box.x0 + box.w * 0.86, box.y0 + box.h * 0.92); g.lineTo(box.x0 + box.w * 0.8, box.y0 + box.h * 0.72); g.closePath(); g.fill();
    g.fillStyle = P2.rgba(C.ink, 0.75);             // 眼
    g.beginPath(); g.arc(box.x0 + box.w * 0.87, box.y0 + box.h * 0.68, box.w * 0.012, 0, 7); g.fill();
  });
  P.innerShade(P2.shade(C.ox, -0.64), { alpha: 0.36, blurPx: 8 });
};

// ---- 梯田台地：顶面印稻浪，前壁与侧壁是土，relief 层叠出纸的厚度 --------------------------------
const riceDeckPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.paddy, 0.2), P2.shade(C.paddyDeep, -0.08), 0.55); P.felt(1.2);
  const rows = Math.max(10, Math.round(box.h / 42));
  for (let i = 0; i < rows; i++) {                      // 沿 z 分行：一条垄 = 一道暗沟 + 一条淡苗
    const y = box.y0 + box.h * (i + 0.5) / rows, th = (box.h / rows) * 0.62;
    g.fillStyle = P2.rgba(i % 2 ? C.rice : C.riceB, 0.36);
    g.fillRect(box.x0, y - th / 2, box.w, th);
    g.strokeStyle = P2.rgba(P2.shade(C.paddyDeep, -0.3), 0.5); g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(box.x0, y + th * 0.58); g.lineTo(box.x1, y + th * 0.58); g.stroke();
  }
  P.marks('line', { color: P2.shade(C.paddyDeep, -0.32), alpha: 0.14, size: 0.022, angle: 0 });   // 稻叶竖纹
  P.marks('dot', { color: P2.shade(C.ear, 0.05), alpha: 0.2, size: 0.01, density: 0.7 });      // 穗头点，克制
  P.innerShade(P2.shade(C.paddyDeep, -0.6), { alpha: 0.26, blurPx: 12 });
};
const soilFacePrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.soil, 0.12), P2.shade(C.soilDark, -0.06), 0.55); P.felt(1.2);
  P.marks('line', { color: P2.shade(C.soilDark, -0.25), alpha: 0.34, size: 0.045, angle: 0 });
  P.marks('dot', { color: P2.shade(C.soil, -0.45), alpha: 0.4, size: 0.02, density: 0.75 });
  P.marks('tick', { color: P2.shade(C.soil, 0.28), alpha: 0.3, size: 0.03, density: 0.5 });
  P.draw(() => {                                        // 顶上一层草皮压边
    g.fillStyle = P2.rgba(C.mulberry, 0.8);
    g.fillRect(box.x0, box.y1 - box.h * 0.13, box.w, box.h * 0.13);
    g.fillStyle = P2.rgba(C.mulberryPale, 0.55);
    g.fillRect(box.x0, box.y1 - box.h * 0.13, box.w, box.h * 0.035);
  });
  P.innerShade(P2.shade(C.soilDark, -0.5), { alpha: 0.34, blurPx: 9 });
};
const pad = (x, z, w, d, h, seed, yaw = 0) => {
  const node = terrace({ w, d, h, colors: { grass: C.paddyDeep, stone: C.soil }, paper: H.paper, seed,
    relief: 2, thickness: 0.09,
    paints: { deck: riceDeckPrint, face: soilFacePrint, side: soilFacePrint, relief: soilFacePrint },
    print: H.cardOpts(x, z) });
  const g = popup(null, null, { node, height: h, x, z, yaw, self: true });
  mark(x, z, Math.min(w, d) * 0.46);
  return g;
};

// ---- 农：稻垄 / 稻草人 / 农舍 / 陶罐 ---------------------------------------------------------------
const riceRow = (x, z, w = 9, h = 1.5, res = 0.62) =>
  popup(P2.shape.hill(rnd, { w, h, bumps: 1.6, n: 70 }), ricePrint,
    { x, z, sway: 0.26, solid: w * 0.06, res });

const scarecrow = (x, z, yaw = 0) => {
  const pts = P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -0.08, 0, 0.16, 2.35);
    D.rect(g, -0.78, 0.66, 1.56, 0.15);
    D.poly(g, [[-0.5, 1.86], [0.5, 1.86], [0.42, 0.86], [-0.42, 0.86]]);
    D.ell(g, 0, 2.14, 0.24, 0.26);
    D.poly(g, [[-0.52, 2.38], [0.52, 2.38], [0.28, 2.62], [-0.28, 2.62]]);
  }, { w: 1.8, h: 2.7, name: 'scarecrow' }), rnd, { amp: 0.02 });
  const h = popup(pts, scarecrowPrint, { x, z, yaw, sway: 1.1, solid: 0.3 });
  mark(x, z, 1.4);
  return h;
};

const jar = (x, z, sc = 1) => {
  const pts = P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.34, 0], [-0.46, 0.34], [-0.38, 0.74], [-0.2, 0.86], [0.2, 0.86], [0.38, 0.74], [0.46, 0.34], [0.34, 0]]);
    D.rect(g, -0.24, 0.84, 0.48, 0.1);
  }, { w: 1, h: 1, name: 'jar' }), rnd, { amp: 0.014 });
  return popup(pts, (P) => {
    const { box, g } = P;
    P.gradient(P2.shade(C.clay, 0.16), P2.shade(C.clayDark, -0.1), 0.5); P.felt(0.7);
    P.draw(() => {
      g.strokeStyle = P2.rgba(P2.shade(C.clayDark, -0.35), 0.6); g.lineWidth = Math.max(1.2, box.w * 0.035);
      for (const yy of [0.28, 0.62]) { g.beginPath(); g.moveTo(box.x0 + box.w * 0.08, box.y0 + box.h * yy); g.lineTo(box.x1 - box.w * 0.08, box.y0 + box.h * yy); g.stroke(); }
      g.fillStyle = P2.rgba(C.ink, 0.5); g.fillRect(box.x0 + box.w * 0.18, box.y0 + box.h * 0.86, box.w * 0.64, box.h * 0.1);
    });
    P.innerShade(P2.shade(C.clayDark, -0.5), { alpha: 0.36, blurPx: 8 });
  }, { x, z, scale: sc, solid: 0.4 * sc });
};

const farmhouse = (x, z, dims, seed, yaw) => {
  const paints = { front: EX.paintWall({ wall: C.egret }), gable: EX.paintWall({ wall: C.egret }), roof: EX.paintRoof({ roof: C.barkDark }) };
  const node = boxHouse({ ...dims, colors: { wall: C.egret, roof: C.clay, window: C.bark, door: C.barkDark, ink: C.ink },
    paper: H.paper, seed, paints, print: H.cardOpts(x, z) });
  const h = popup(null, null, { node, height: dims.wallH + dims.roofH, x, z, yaw, solid: dims.w * 0.4 });
  H.glowing(h.group); mark(x, z, dims.w * 0.7 + 1.4);
  return h;
};

// ---- 渔：渔舟 / 白鹭 / 鸬鹚 / 芦苇 / 网架 ---------------------------------------------------------
const boat = (x, z, yaw = 0, sc = 1) => {
  const hull = P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-1.5, 0.62], [1.5, 0.62], [1.1, 0.16], [-1.1, 0.16]]);
    D.poly(g, [[-0.5, 0.62], [0.66, 0.62], [0.44, 1.24], [-0.16, 1.24]]);       // 篷
    D.rect(g, 1.1, 0.62, 0.1, 0.9);                                             // 艄柱
  }, { w: 3.2, h: 1.7, name: 'hull' }), rnd, { amp: 0.02 });
  const card = popup(hull, (P) => {
    const { box, g } = P;
    P.gradient(P2.shade(C.bark, 0.12), P2.shade(C.barkDark, -0.08), 0.5); P.felt(0.8);
    P.draw(() => {
      g.strokeStyle = P2.rgba(P2.shade(C.barkDark, -0.4), 0.55);
      for (let i = 0; i < 5; i++) { g.lineWidth = Math.max(1.2, box.w * 0.01); g.beginPath(); g.moveTo(box.x0, box.y0 + box.h * (0.24 + i * 0.05)); g.lineTo(box.x1, box.y0 + box.h * (0.24 + i * 0.05)); g.stroke(); }
      g.fillStyle = P2.rgba(C.straw, 0.9);            // 篷（草席）
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.34, box.y0 + box.h * 0.36); g.lineTo(box.x0 + box.w * 0.66, box.y0 + box.h * 0.36);
      g.lineTo(box.x0 + box.w * 0.6, box.y0 + box.h * 0.78); g.lineTo(box.x0 + box.w * 0.4, box.y0 + box.h * 0.78); g.closePath(); g.fill();
      g.strokeStyle = P2.rgba(C.strawDark, 0.7); g.lineWidth = 2;
      for (let i = 0; i < 4; i++) { const t = 0.38 + i * 0.09; g.beginPath(); g.moveTo(box.x0 + box.w * (0.34 + box.w * 0.0001), box.y0 + box.h * t); g.lineTo(box.x0 + box.w * 0.66, box.y0 + box.h * t); g.stroke(); }
      g.fillStyle = P2.rgba(C.ink, 0.6);              // 船头挡板
      g.fillRect(box.x0 + box.w * 0.02, box.y0 + box.h * 0.34, box.w * 0.1, box.h * 0.28);
    });
    P.innerShade(P2.shade(C.barkDark, -0.55), { alpha: 0.36, blurPx: 9 });
  }, { x, z, yaw, scale: sc, sway: 0.42, solid: 0.5 * sc });
  mark(x, z, 2.6 * sc);
  return card;
};

const egret = (x, z, sc = 1, yaw = 0) => {
  const h = between(3.4, 4.2) * sc, w = h * 0.52;
  const pts = P2.roughen(P2.fromDrawing((g) => {
    D.ell(g, 0, 1.42, 0.24, 0.4);                                   // 身
    D.poly(g, [[0.08, 1.72], [0.24, 2.24], [0.4, 2.18], [0.26, 1.66]]);   // 颈
    D.ell(g, 0.3, 2.3, 0.1, 0.09);                                   // 头
    D.poly(g, [[0.38, 2.32], [0.72, 2.28], [0.38, 2.22]]);           // 喙
    D.poly(g, [[-0.2, 1.2], [-0.6, 0.94], [-0.48, 1.24]]);           // 尾羽
    D.rect(g, -0.1, 0.5, 0.045, 0.92); D.rect(g, 0.1, 0.5, 0.045, 0.92);
  }, { w: 1.5, h: 2.6, name: 'egret' }), rnd, { amp: 0.012 });
  return popup(pts, (P) => {
    const { box, g } = P;
    P.gradient('#fdf8ea', P2.shade(C.egret, -0.1), 0.5); P.felt(0.6);
    P.draw(() => {
      g.fillStyle = P2.rgba(C.egretShade, 0.6);
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.42, box.y0 + box.h * 0.5, box.w * 0.24, box.h * 0.16, 0, 0, 7); g.fill();
      g.fillStyle = P2.rgba(C.ear, 0.9); g.beginPath(); g.arc(box.x0 + box.w * 0.66, box.y0 + box.h * 0.9, box.w * 0.02, 0, 7); g.fill();
    });
    P.innerShade(P2.shade(C.egretShade, -0.4), { alpha: 0.26, blurPx: 8 });
  }, { x, z, yaw, scale: sc, sway: 0.5, solid: 0.2 });
};

const cormorant = (x, z, sc = 1) => popup(P2.roughen(P2.fromDrawing((g) => {
  D.ell(g, 0, 1.0, 0.2, 0.34); D.poly(g, [[0.06, 1.28], [0.18, 1.72], [0.32, 1.68], [0.2, 1.24]]);
  D.ell(g, 0.24, 1.76, 0.09, 0.08); D.poly(g, [[0.32, 1.78], [0.58, 1.72], [0.32, 1.7]]);
  D.rect(g, -0.08, 0.42, 0.04, 0.6); D.rect(g, 0.08, 0.42, 0.04, 0.6);
}, { w: 1.2, h: 1.9, name: 'cormorant' }), rnd, { amp: 0.012 }), (P) => {
  const { box, g } = P;
  P.gradient(P2.shade('#4a4a48', 0.16), P2.shade('#2c2c2b', -0.1), 0.5); P.felt(0.7);
  P.draw(() => { g.fillStyle = P2.rgba(C.cloth, 0.5); g.beginPath(); g.ellipse(box.x0 + box.w * 0.42, box.y0 + box.h * 0.42, box.w * 0.2, box.h * 0.2, 0, 0, 7); g.fill(); });
  P.innerShade('#1a1a19', { alpha: 0.3, blurPx: 7 });
}, { x, z, scale: sc, sway: 0.4, solid: 0.15 });

const reeds = (x, z, sc = 1) => popup(P2.roughen(P2.fromDrawing((g) => {
  for (let i = 0; i < 9; i++) {
    const bx = (i - 4) * 0.16, top = 1.5 + (i % 3) * 0.55, lean = (i - 4) * 0.1;
    D.poly(g, [[bx - 0.035, 0], [bx + 0.035, 0], [bx + lean + 0.03, top], [bx + lean - 0.03, top]]);
    D.ell(g, bx + lean, top + 0.1, 0.055, 0.2, lean * 0.4);
  }
}, { w: 2.2, h: 2.8, name: 'reeds' }), rnd, { amp: 0.02 }), (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.reed, 0.14), P2.shade(C.reed, -0.18), 0.5); P.felt(0.9);
  P.draw(() => {
    g.fillStyle = P2.rgba(C.reedPale, 0.8);
    g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.42, box.w * 0.26, box.h * 0.3, 0, 0, 7); g.fill();
  });
  P.innerShade(P2.shade(C.reed, -0.6), { alpha: 0.3, blurPx: 8 });
}, { x, z, scale: sc, sway: 1.4, solid: 0.3 * sc });

const netRack = (x, z, yaw = 0) => popup(P2.fromDrawing((g) => {
  D.rect(g, -1.9, 0, 0.13, 2.9); D.rect(g, 1.77, 0, 0.13, 3.3);
  D.rect(g, -1.95, 2.40, 3.9, 0.13);
  for (let i = 0; i < 4; i++) {                       // 挂在横杆下的鱼，尾巴一撇
    const bx = -1.35 + i * 0.9;
    D.ell(g, bx, 2.05, 0.13, 0.36);
    D.poly(g, [[bx - 0.1, 1.7], [bx + 0.1, 1.7], [bx, 1.44]]);
  }
}, { w: 4.0, h: 3.4, name: 'fishrack' }), (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.bamboo, 0.12), P2.shade(C.bambooB, -0.12), 0.5); P.felt(0.8);
  P.draw(() => {
    for (let i = 0; i < 3; i++) {                      // 鱼身：纸白带银，描一道深边才读得出
      const bx = box.x0 + box.w * (0.22 + i * 0.27), cy = box.y0 + box.h * 0.42;
      g.fillStyle = P2.rgba(C.waterDeep, 0.92);
      g.beginPath(); g.ellipse(bx, cy, box.w * 0.055, box.h * 0.15, 0, 0, 7); g.fill();
      g.beginPath(); g.moveTo(bx - box.w * 0.045, cy - box.h * 0.105); g.lineTo(bx + box.w * 0.045, cy - box.h * 0.105); g.lineTo(bx, cy - box.h * 0.21); g.closePath(); g.fill();
      g.strokeStyle = P2.rgba('#fbf6e6', 0.9); g.lineWidth = Math.max(1.4, box.w * 0.008);
      g.beginPath(); g.ellipse(bx, cy, box.w * 0.055, box.h * 0.15, 0, 0, 7); g.stroke();
      g.fillStyle = '#fbf6e6'; g.beginPath(); g.arc(bx + box.w * 0.022, cy + box.h * 0.05, box.w * 0.008, 0, 7); g.fill();
    }
    g.fillStyle = P2.rgba(C.barkDark, 0.7);
    g.fillRect(box.x0 + box.w * 0.02, box.y0 + box.h * 0.72, box.w * 0.96, box.h * 0.03);   // 横杆
  });
  P.innerShade(P2.shade(C.bambooB, -0.55), { alpha: 0.3, blurPx: 7 });
}, { x, z, yaw, sway: 0.5, solid: 1.4 });

// ---- 林：桑树 / 竹丛 / 采桑人 / 蚕匾 ---------------------------------------------------------------
const mulberry = (x, z, sc = 1) => {
  const h = between(7.2, 9.2) * sc, w = h * 0.9;
  const crown = P2.shape.radial(rnd, {
    rx: w / 2, ry: h * 0.36, lobes: 10, depth: 0.13, wobble: 0.04, n: 150,
    stalk: { w: w * 0.11, base: -h * 0.44 },
  }).map(([px, py]) => [px, py + h * 0.44]);
  const hh = popup(crown, EX.paintTree({ leaf: C.mulberry, trunk: C.bark, accents: [C.mulberryPale, C.mulberryB], berry: '#6d3350' },
    { trunkTop: 0.34, leaves: 22, branches: 6, berries: 7 }), { x, z, cross: true, sway: 0.62, solid: w * 0.2, res: 0.85 });
  mark(x, z, w * 0.28);
  return hh;
};

const bamboo = (x, z, sc = 1) => {
  const h = between(7.5, 9.5) * sc, w = h * 0.3;
  const pts = P2.fromDrawing((g) => {
    const stems = [[-0.42, 4.6], [-0.05, 5.6], [0.34, 4.2], [0.66, 3.4]];
    for (const [bx, hh] of stems) D.rect(g, bx - 0.06, 0, 0.12, hh);
    for (let i = 0; i < 14; i++) {          // 竹叶：细长斜椭圆
      const sx = (i % 4) * 0.36 - 0.42, sy = 2.6 + Math.floor(i / 4) * 0.9 + (i % 3) * 0.2, s = i % 2 ? 1 : -1;
      D.ell(g, sx + s * 0.5, sy, 0.5, 0.11, s * 0.55);
    }
  }, { w: 2.2, h: 6, name: 'bamboo' });
  return popup(pts, (P) => {
    const { box, g } = P;
    P.gradient(P2.shade(C.bamboo, 0.14), P2.shade(C.bambooB, -0.1), 0.5); P.felt(0.8);
    P.draw(() => {
      g.fillStyle = P2.rgba(C.bambooB, 0.55);
      for (let i = 0; i < 9; i++) g.fillRect(box.x0, box.y0 + box.h * (0.1 + i * 0.1), box.w, Math.max(1.2, box.h * 0.006));
      g.fillStyle = P2.rgba(P2.shade(C.bamboo, 0.3), 0.7);
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.72, box.w * 0.42, box.h * 0.16, 0, 0, 7); g.fill();
    });
    P.innerShade(P2.shade(C.bambooB, -0.5), { alpha: 0.3, blurPx: 9 });
  }, { x, z, cross: true, sway: 0.9, solid: w * 0.3, res: 0.85 });
};

const worker = (x, z, cloth = C.cloth, sc = 1) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(C.barkDark, 0.05)); D.rect(g, -0.13, 0, 0.26, 0.66, 0.05);
    g.fillStyle = ink(cloth); D.poly(g, [[-0.3, 0.62], [0.3, 0.62], [0.22, 1.42], [-0.22, 1.42]]);
    g.fillStyle = ink(P2.shade(cloth, -0.22), 'print'); D.rect(g, -0.22, 0.72, 0.44, 0.06);
    g.fillStyle = ink('#e2c39c'); D.ell(g, 0, 1.56, 0.17, 0.19);
    g.fillStyle = ink(C.straw); D.poly(g, [[-0.42, 1.68], [0.42, 1.68], [0, 1.94]]);
    g.fillStyle = ink(C.bark); D.rect(g, 0.3, 0.5, 0.06, 1.1);          // 锄/竿
  }, { w: 1, h: 2.1, name: 'worker' });
  return popup(pts, paint, { x, z, scale: sc, sway: 0.24, solid: 0.2 * sc });
};

const tray = (x, z, sc = 1) => popup(P2.roughen(P2.fromDrawing((g) => {
  D.ell(g, 0, 0.42, 0.66, 0.28); D.rect(g, -0.66, 0.16, 1.32, 0.18);
}, { w: 1.4, h: 0.8, name: 'tray' }), rnd, { amp: 0.014 }), (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.straw, 0.16), P2.shade(C.straw, -0.2), 0.5); P.felt(0.9);
  P.draw(() => {
    g.strokeStyle = P2.rgba(C.strawDark, 0.6); g.lineWidth = 1.4;
    for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(box.x0 + box.w * i / 7, box.y0 + box.h * 0.2); g.lineTo(box.x0 + box.w * i / 7, box.y0 + box.h * 0.7); g.stroke(); }
    g.fillStyle = P2.rgba(C.mulberryB, 0.75);
    for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(box.x0 + box.w * (0.2 + i * 0.12), box.y0 + box.h * 0.62, box.w * 0.07, box.h * 0.09, 0.4, 0, 7); g.fill(); }
  });
  P.innerShade(P2.shade(C.strawDark, -0.5), { alpha: 0.3, blurPx: 6 });
}, { x, z, scale: sc, solid: 0.4 * sc });

// ---- 牧：牛 / 牧童 / 篱笆 / 草垛 -------------------------------------------------------------------
const ox = (x, z, yaw = 0, sc = 1) => {
  const pts = P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-1.42, 0.72], [-1.5, 1.28], [-1.2, 1.56], [-0.2, 1.66], [0.82, 1.6], [1.3, 1.44], [1.42, 1.16], [1.24, 0.76]]);
    D.ell(g, 1.5, 1.3, 0.34, 0.3);                                   // 头
    D.poly(g, [[1.28, 1.5], [1.36, 1.82], [1.48, 1.8], [1.44, 1.48]]);   // 角
    D.poly(g, [[1.76, 1.34], [2.0, 1.4], [1.94, 1.2]]);             // 吻
    D.poly(g, [[-1.4, 1.34], [-1.86, 1.0], [-1.66, 1.24]]);          // 尾
    D.rect(g, -1.16, 0, 0.24, 0.78); D.rect(g, -0.5, 0, 0.22, 0.78);
    D.rect(g, 0.42, 0, 0.24, 0.78); D.rect(g, 1.02, 0, 0.22, 0.78);
  }, { w: 3.8, h: 2, name: 'ox' }), rnd, { amp: 0.018 });
  const h = popup(pts, oxPrint, { x, z, yaw: yaw * 0.35, cross: true, scale: sc, sway: 0.2, solid: 1.1 * sc });
  mark(x, z, 1.9 * sc);
  return h;
};

const boy = (x, z, sc = 1, yaw = 0) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(C.cloth, -0.1)); D.rect(g, -0.11, 0, 0.22, 0.5, 0.04);
    g.fillStyle = ink(C.rouge); D.poly(g, [[-0.24, 0.48], [0.24, 0.48], [0.18, 1.12], [-0.18, 1.12]]);
    g.fillStyle = ink(P2.shade(C.rouge, 0.2), 'print'); D.rect(g, -0.18, 0.56, 0.36, 0.05);
    g.fillStyle = ink('#e2c39c'); D.ell(g, 0, 1.24, 0.15, 0.16);
    g.fillStyle = ink(C.straw); D.poly(g, [[-0.34, 1.34], [0.34, 1.34], [0, 1.56]]);   // 斗笠
    g.fillStyle = ink(C.bark); D.rect(g, 0.2, 0.6, 0.05, 0.9);                          // 竹笛/竿
  }, { w: 1, h: 1.6, name: 'boy' });
  return popup(pts, paint, { x, z, yaw, scale: sc, sway: 0.22, solid: 0.18 * sc });
};

const fence = (x, z, len = 7, yaw = 0) => popup(P2.fromDrawing((g) => {
  for (let i = 0; i < 6; i++) { const bx = -len / 2 + (i + 0.5) * (len / 6); D.rect(g, bx - 0.11, 0, 0.22, 1.35 + (i % 2) * 0.16); }
  D.rect(g, -len / 2, 0.6, len, 0.16); D.rect(g, -len / 2, 1.0, len, 0.14);
}, { w: len, h: 1.2, name: 'fence' }), (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.bark, 0.14), P2.shade(C.barkDark, -0.06), 0.5); P.felt(0.9);
  P.draw(() => {
    g.strokeStyle = P2.rgba(P2.shade(C.barkDark, -0.35), 0.45); g.lineWidth = Math.max(1, box.w * 0.004);
    for (let i = 0; i < 10; i++) { const x = box.x0 + box.w * i / 10; g.beginPath(); g.moveTo(x, box.y0); g.lineTo(x, box.y1); g.stroke(); }
    g.fillStyle = P2.rgba(C.reed, 0.5); g.fillRect(box.x0, box.y0 + box.h * 0.32, box.w, box.h * 0.1);
  });
  P.innerShade(P2.shade(C.barkDark, -0.5), { alpha: 0.28, blurPx: 6 });
}, { x, z, yaw, sway: 0.3, solid: len * 0.2 });

const haystack = (x, z, sc = 1) => {
  const w = 3.6 * sc, h = 3.4 * sc;
  return popup(P2.roughen(P2.shape.mound(rnd, { w, h, lobes: 6, depth: 0.1 }), rnd, { amp: 0.02 }), (P) => {
    strawPrint(P2.mix(C.straw, C.ear, 0.3))(P);
    const { box, g } = P;
    P.draw(() => {
      g.strokeStyle = P2.rgba(C.strawDark, 0.75);
      for (let i = 1; i <= 3; i++) { g.lineWidth = Math.max(2, box.w * 0.018); g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * (0.16 + i * 0.23), box.w * (0.44 - i * 0.1), box.h * 0.07, 0, 0, 7); g.stroke(); }
      g.fillStyle = P2.rgba(C.rouge, 0.5); g.fillRect(box.x0 + box.w * 0.3, box.y0 + box.h * 0.6, box.w * 0.4, box.h * 0.06);
    });
  }, { x, z, scale: 1, sway: 0.25, solid: w * 0.3 });
};

const bush = (x, z, sc = 1, leaf = C.mulberry) => popup(
  P2.roughen(P2.shape.mound(rnd, { w: 2.6 * sc, h: 1.7 * sc, lobes: 7, depth: 0.28 }), rnd, { amp: 0.02 }),
  EX.paintBush({ leaf }, { bands: 1, flowers: rnd() < 0.4, motifs: true }), { x, z, solid: 0.7 * sc });

// ---- test card / world ---------------------------------------------------------------------------
if (flags.TEST) {
  riceRow(-3, -4, 9, 1.6); scarecrow(3, -5, 0.3); ox(-6, -9, 0.2, 1); mulberry(6, -10, 0.7); egret(0, -7, 1);
  H.cue(0.2, () => H.setOpen(true));
  H.start();
} else {
  buildWorld();
}

function buildWorld() {
  // ===== 农：稻田垄、稻草人、农舍、陶罐（z 10..34） =====
  const homes = [
    farmhouse(-31, 33, { w: 6.4, d: 4.6, wallH: 3.6, roofH: 2.8 }, 41, 0.25),
    farmhouse(33, 31.5, { w: 5.4, d: 4.2, wallH: 3.2, roofH: 2.5 }, 43, -0.2),
    farmhouse(-27, 9.5, { w: 5.6, d: 4.2, wallH: 3.4, roofH: 2.6 }, 45, 0.6),
    farmhouse(35, 0.5, { w: 5.0, d: 4.0, wallH: 3.0, roofH: 2.4 }, 47, -0.5),
  ];
  const yards = [];
  // 稻垄立体卡：沿田块长边成排，制造垄的厚度与投影
  // 梯田：每块田是一座台地，高差逐块递变；台地的顶、壁、relief 三层才出纸的厚度
  const PADS = [
    [-38, 30, 20, 11, 3.4], [-38, 17, 18, 10, 1.2], [-16, 31, 17, 10, 2.6], [-18, 18, 16, 10, 0.8],
    [-46, 13, 12, 9, 1.6], [21, 30, 17, 11, 2.9], [21, 17, 16, 10, 0.9], [42, 30, 20, 12, 3.8],
    [42, 16, 19, 11, 1.4], [-30, 6, 14, 9, 0.7], [24, 5, 15, 9, 1.5], [-42, -2, 13, 9, 1.0], [40, 3, 15, 10, 0.8],
    [-52, 26, 14, 10, 2.0], [8, 34, 14, 9, 1.8], [-8, 12, 13, 8, 1.1],
  ];
  PADS.forEach(([cx, cz, w, d, h], i) => {
    if (inPond(cx, cz) && Math.abs(cx - canalX(cz)) < pondR(cz) + w * 0.45) return;   // 别压在水面上
    yards.push(pad(cx, cz, w * 1.12, d * 1.14, h, 210 + i, (rnd() - 0.5) * 0.12));
  });
  for (const [x, z, sc] of [[-29, 29.5, 0.5], [-24, 12.5, 0.42], [-48, 20, 0.46], [29, 24.5, 0.44], [38, 21, 0.48],
                            [12, 30, 0.42], [-13, 27.5, 0.4], [47, 6, 0.44], [-38, 4.5, 0.42], [17, 13, 0.4]]) {
    if (free(x, z, 0.2)) mulberry(x, z, sc);
  }
  scarecrow(-28, 24, 0.35); scarecrow(15, 25, -0.3); scarecrow(46, 12, 2.8); scarecrow(-13, 12, 1.2); scarecrow(28, 20.5, 2.2);
  for (const [x, z] of [[-25, 25], [-24, 24.2], [-23.4, 25.4], [32, 26], [33, 25], [16, 20.4]]) jar(x, z, between(0.7, 1.0));
  for (const [x, z] of [[-20, 29], [13, 26], [35, 28]]) tray(x, z, 0.9);

  // ===== 渔：渔舟、白鹭、鸬鹚、芦苇、网架（塘 z -12..10） =====
  const PC = canalX(0);
  boat(PC - 4.6, 2.6, -0.35, 1.35); boat(PC + 5.2, -2.4, 2.5, 1.15); boat(PC - 2.0, -6.0, 0.9, 0.95);
  cormorant(PC - 4.6 + 1.3, 2.6, 1.25); cormorant(PC + 5.2 - 1.2, -2.4, 1.1);
  const netG = [];
  for (const [dx, dz, yaw] of [[-10.5, 7.5, 0.4], [11.5, 5.0, -0.5], [-12.0, -7.0, 1.1]]) {
    const x = PC + dx, z = dz;
    if (free(x, z, 0)) { netG.push(netRack(x, z, yaw)); mark(x, z, 2.4); }
  }
  for (let i = 0; i < 9; i++) {           // 岸边芦苇丛
    const a = -1.9 + i * 0.42, x = PC + Math.cos(a) * (pondR(0) + between(1.4, 3.4)), z = Math.sin(a) * (pondR(0) * 0.86 + between(1.2, 3.0));
    if (free(x, z, 0)) reeds(x, z, between(0.85, 1.25));
  }
  for (const [dx, dz, w] of [[-4.5, 4.0, 6], [3.2, 1.4, 7], [-1.5, -3.2, 6], [6.0, -4.4, 5], [-7.0, -0.4, 5]]) {
    popup(P2.roughen(P2.shape.waves(rnd, { w, h: 0.5, crests: 7, n: 70 }), rnd, { amp: 0.02 }), (P) => {
      const { box, g } = P;
      P.gradient('#f2f3dd', P2.shade(C.water, 0.1), 0.5); P.felt(0.5);
      P.draw(() => { g.fillStyle = P2.rgba(C.waterDeep, 0.3); g.fillRect(box.x0, box.y0, box.w, box.h * 0.18); });
    }, { x: PC + dx, z: dz, sway: 0.5, solid: 0.3 });
  }
  const egrets = [[PC - 6.8, 4.6], [PC + 7.4, 2.4], [PC - 2.8, -7.0], [PC + 3.4, -7.8], [PC + 9.6, -0.8], [PC - 10.2, 1.2], [PC + 5.0, 5.4]];
  for (const [x, z] of egrets) egret(x, z, between(0.95, 1.25), between(-0.6, 0.6));

  // ===== 林：桑林与竹林（z -34..-12） =====
  const MUL = [[-18, -16], [-24, -19], [-14, -22], [-26, -25], [-19, -28], [-31, -21],
               [16, -17], [22, -20], [12, -23], [24, -26], [17, -29], [29, -23], [-9, -31], [8, -31]];
  for (const [x, z] of MUL) if (free(x, z, 1.2)) mulberry(x, z, between(0.78, 1.0));
  for (const [x, z] of [[-34, -17], [-36, -23], [32, -18], [34, -25], [4, -20]]) if (free(x, z, 0.8)) bamboo(x, z, between(0.8, 1.0));
  for (const [x, z, c] of [[-20, -20, C.cloth], [20, -22, C.rouge], [-15, -26, C.rouge], [15, -28, C.cloth]]) if (free(x, z, 0)) worker(x, z, c, 1);
  for (const [x, z, c] of [[-24, 21, C.cloth], [12, 21.5, C.rouge], [-34, 15, C.rouge]]) worker(x, z, c, 1.05);
  for (const [x, z] of [[-17, -18], [19, -19], [-22, -23], [21, -25]]) if (free(x, z, 0)) tray(x, z, 1.05);

  // ===== 牧：牛群、牧童、篱笆、草垛（z -34..-56） =====
  const OX = [[-6, -38, 0.3, 1.65], [2.5, -40.5, -2.6, 1.5], [-12, -42, 1.9, 1.42],
              [6, -45, 0.5, 1.58], [-3, -48, 2.9, 1.45], [13, -41.5, -1.2, 1.35], [-15, -46, 0.8, 1.4]];
  for (const [x, z, yaw, sc] of OX) if (free(x, z, 1.0)) ox(x, z, yaw, sc);
  for (const [x, z] of [[-8, -39.5], [5, -43], [-1, -49]]) if (free(x, z, 0)) boy(x, z, between(0.78, 0.9), between(-0.5, 0.8));
  for (const [x, z, ln, yaw] of [[-22, -35, 12, 0.12], [20, -36, 13, -0.1], [-26, -45, 10, 1.5], [24, -48, 11, 1.62], [-2, -55, 16, 0.05]]) fence(x, z, ln, yaw);
  for (const [x, z, sc] of [[-19, -39, 1], [-17.6, -41, 0.75], [17, -42, 0.9], [26, -38, 0.8]]) if (free(x, z, 0.4)) haystack(x, z, sc);
  for (const [x, z, sc] of [[-28, -36, 1], [-22, -50, 0.9], [21, -52, 0.95], [8, -37, 0.7], [-13, -53, 0.8]]) if (free(x, z, 0)) bush(x, z, sc);

  // ===== filler：只填空地，不挡地标 =====
  const FILL = [
    (x, z) => popup(P2.shape.mound(rnd, { w: 1.4, h: 0.85, lobes: 5, depth: 0.3 }), EX.paintBush({ leaf: C.riceB }, { bands: 0, motifs: false, flowers: false }), { x, z }),
    (x, z) => jar(x, z, 0.55),
    (x, z) => popup(P2.roughen(P2.shape.mound(rnd, { w: 1.1, h: 0.7, lobes: 4, depth: 0.2 }), rnd), EX.paintRock({ stone: C.ridge }), { x, z }),
    (x, z) => reeds(x, z, 0.55),
    (x, z) => bush(x, z, 0.55, rnd() < 0.5 ? C.bamboo : C.mulberry),
  ];
  for (let z = -55; z <= 34; z += 2.0) for (let x = -54; x <= 54; x += 3.4) {
    if (!free(x, z, -2.2) || rnd() > 0.72) continue;
    FILL[Math.floor(rnd() * FILL.length)](x + (rnd() - 0.5) * 1.6, z + (rnd() - 0.5) * 1.6);
  }

  // ===== 活物 =====
  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 5, seed: 77, wind: [0.86, 0.5] });
  life.fallers({ count: 42, cut: 'leaf', colors: [C.riceB, C.mulberryPale, C.ear], size: [0.14, 0.22], land: 11 });
  life.flock({ size: 8, height: 3.2, wing: 0.24, colors: ['#fbf5e4', '#e6dcc2'] });
  life.puffs({ at: homes.map((h) => ({ object: h.group, offset: [0, 6.4, 0] })), perEmitter: 2, life: 5, rise: 0.4, size: [0.1, 0.2], colors: ['#e8ddc4', '#d6cbb0'] });
  life.motes({ count: 34, colors: ['#f4e6bd', '#dfd3a8'], size: [0.03, 0.05], rise: 0.12, height: [0.4, 2.6] });
  life.cloudShadows({ count: 4 });
  life.reset(H.target);
  H.onStep((t, dt) => life.update(dt, H.target));
  H.onRestart(() => life.reset(H.target));

  // ===== 沿渠漂流 =====
  const ROUTE = { z0: 33, z1: -49 };
  const Q = new URLSearchParams(location.search);
  const qn = (k, d) => { const v = parseFloat(Q.get(k)); return isFinite(v) ? v : d; };
  const TXOFF = qn('txoff', 0);
  const DIST0 = qn('dist', 0);
  const routeAt = (k) => { const z = ROUTE.z0 + (ROUTE.z1 - ROUTE.z0) * k; return [canalX(z) + TXOFF, 2.0, z]; };
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  let u = qn('u', 0.16), uT = u;
  let az = qn('az', -0.26), azT = az;
  let pitch = qn('pitch', 41), pitchT = pitch;

  const cv = document.querySelector('canvas');
  let drag = null;
  cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; try { cv.setPointerCapture(e.pointerId); } catch (err) {} cv.style.cursor = 'grabbing'; });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    uT = clamp01(uT - (e.clientX - drag.x) * 0.00095);
    azT = Math.max(-0.95, Math.min(0.35, azT + (e.clientY - drag.y) * 0.0014));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  addEventListener('pointerup', () => { drag = null; cv.style.cursor = 'grab'; });
  cv.addEventListener('wheel', (e) => { e.preventDefault(); uT = clamp01(uT + (e.deltaY + e.deltaX) * 0.00042); }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { uT = clamp01(uT + 0.042); e.preventDefault(); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { uT = clamp01(uT - 0.042); e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { pitchT = Math.max(40, pitchT - 1.4); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { pitchT = Math.min(55, pitchT + 1.4); e.preventDefault(); }
  });

  H.setCameraController((t, dt, ctx) => {
    const k = Math.min(1, dt * 3.4);
    u += (uT - u) * k; az += (azT - az) * k; pitch += (pitchT - pitch) * k;
    const [tx, ty, tz] = routeAt(u);
    const dist = DIST0 || (56 - 4 * Math.sin(u * Math.PI));
    const pos = polarCameraPos({ target: [tx, ty, tz], azim: az, pitchDeg: pitch, dist, time: t });
    ctx.target.set(tx, ty, tz);
    ctx.camera.position.set(pos[0], pos[1], pos[2]);
    ctx.camera.lookAt(ctx.target);
    ctx.fitShadow(ctx.lights, ctx.target);
    ctx.setFocus(tx, ty, tz);
  });
}
H.start();
if (window.__raiseCurtain) window.__raiseCurtain();
