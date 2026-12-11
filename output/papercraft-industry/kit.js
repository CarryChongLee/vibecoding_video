// papercraft / papercraft-industry / kit.js
// 通用纸艺零件库：纸纹印刷、匾额幡帜写字、案/棚/柜/罐/人/畜/架/炉/轮 —— 31 个行业共用一套"笔法"，保证同一场展览。
// 只做造型与原语，不含任何行业语义；行业语义在 industries.js 里组装。

import * as P2 from 'papercraft/lib/paperkit-2d.js';

export const D = P2.draw2;
const R0 = P2.rng(20261210);

// ---- palette -----------------------------------------------------------------------------------------------
export const C = {
  page: '#f5eeda', ground: '#d3c9ac', groundDark: '#bfb392', groundPale: '#e4dbc0',
  stone: '#b6af9c', stoneDark: '#8f8874', stonePale: '#cfc8b4',
  wood: '#ab8054', woodDark: '#7a5533', woodPale: '#cba876',
  bamboo: '#a8a068', bambooDark: '#79713f',
  cloth: '#4b6b7b', clothPale: '#7d99a5', indigo: '#3d5a73', indigoDark: '#2c4157',
  rouge: '#b04434', vermilion: '#c4553a', rougePale: '#c98676',
  straw: '#dbbe79', strawDark: '#a8843f',
  clay: '#b5714a', clayDark: '#8a4f33',
  celadon: '#8ca696', celadonPale: '#b7c8b4', celadonDeep: '#5f7f72',
  ink: '#332a20', inkSoft: '#5c4d3a',
  iron: '#6a6560', ironDark: '#3f3b37',
  gold: '#c9a13f', goldPale: '#dfc47a', silver: '#c6c3b4',
  copper: '#9d6b3f', copperPale: '#c08d5c',
  coal: '#3a3330',
  paperW: '#f2e8ce',
  fire: '#e08a3c', ember: '#c9552e',
  water: '#7d9c99', waterDeep: '#54757b',
  jade: '#7f9a7a', jadePale: '#a9bea0', mulberry: '#66854a', mulberryDeep: '#46643a',
  soil: '#a3845c', soilDark: '#7f6544',
  haze: '#dccfae',
  lacquer: '#8e3b2c', lacquerDark: '#5e2620',
};

export const FONT = '"Songti SC","STSong","SimSun","Noto Serif SC",serif';

// ---- 通用印刷：底纹 ---------------------------------------------------------------------------------------
/** 单色纸卡：暖渐变 + 纤维 + 内阴影。所有零件的地基。 */
export const plain = (base, { tons = 0.15, felt = 0.9, shade = 0.6, shadeA = 0.3, blurPx = 9, up = base } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(up, tons), P2.shade(base, -tons * 1.25), 0.55);
  P.felt(felt);
  if (felt > 1.15) {                       // 粗糙面：木、石、麻布，多一层断线
    g.strokeStyle = P2.rgba(P2.shade(base, -0.34), 0.3); g.lineWidth = Math.max(0.025, box.w * 0.004);
    for (let i = 0; i < Math.max(0.125, box.w / 9); i++) {
      const y = box.y0 + box.h * ((i + 0.5) / Math.max(0.125, box.w / 9));
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.03, y); g.lineTo(box.x1 - box.w * 0.03, y + (i % 2 ? 1 : -1)); g.stroke();
    }
  }
  P.innerShade(P2.shade(base, -shade), { alpha: shadeA, blurPx });
};

/** 木纹：竖纹 + 两条年轮暗线。案、柱、板、梁通用。 */
export const woodPrint = (base = C.wood, { vertical = true, knots = 0 } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, 0.14), P2.shade(base, -0.18), 0.55);
  P.felt(1.15);
  const n = Math.max(5, Math.round((vertical ? box.w : box.h) / 5));
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    g.strokeStyle = P2.rgba(i % 3 ? P2.shade(base, -0.42) : P2.shade(base, -0.6), 0.42);
    g.lineWidth = Math.max(1, (vertical ? box.w : box.h) * 0.007);
    g.beginPath();
    if (vertical) { const x = box.x0 + box.w * t; g.moveTo(x, box.y0); g.bezierCurveTo(x + box.w * 0.006, box.y0 + box.h * 0.33, x - box.w * 0.005, box.y0 + box.h * 0.66, x + box.w * 0.002, box.y0 + box.h); }
    else { const y = box.y0 + box.h * t; g.moveTo(box.x0, y); g.bezierCurveTo(box.x0 + box.w * 0.33, y + box.h * 0.008, box.x0 + box.w * 0.66, y - box.h * 0.006, box.x1, y + box.h * 0.003); }
    g.stroke();
  }
  for (let k = 0; k < knots; k++) {        // 节疤：同心小椭圆
    const cx = box.x0 + box.w * (0.2 + 0.6 * ((k * 0.37) % 1)), cy = box.y0 + box.h * (0.25 + 0.5 * ((k * 0.61) % 1));
    for (let r = 3; r >= 1; r--) {
      g.strokeStyle = P2.rgba(P2.shade(base, -0.5), 0.3); g.lineWidth = 1.4;
      g.beginPath(); g.ellipse(cx, cy, box.w * 0.012 * r, box.h * 0.03 * r, 0.4, 0, 7); g.stroke();
    }
  }
  P.innerShade(P2.shade(base, -0.62), { alpha: 0.28, blurPx: 8 });
};

/** 布纹：竖向褶皱 + 底边压深，幡、帘、帛、衣通用。 */
export const clothPrint = (base = C.cloth, { folds = 9, weave = true } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, 0.2), P2.shade(base, -0.2), 0.5);
  P.felt(0.85);
  for (let i = 0; i < folds; i++) {
    const x = box.x0 + box.w * ((i + 0.5) / folds);
    g.strokeStyle = P2.rgba(P2.shade(base, i % 2 ? -0.34 : 0.26), 0.34);
    g.lineWidth = Math.max(0.035, box.w * 0.014);
    g.beginPath(); g.moveTo(x, box.y0); g.quadraticCurveTo(x + box.w * 0.008, box.y0 + box.h * 0.5, x, box.y1); g.stroke();
  }
  if (weave) {
    g.strokeStyle = P2.rgba(P2.shade(base, -0.4), 0.14); g.lineWidth = 1;
    for (let i = 0; i < Math.round(box.h / 5); i++) {
      const y = box.y0 + box.h * (i + 0.5) / Math.round(box.h / 5);
      g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke();
    }
  }
  P.innerShade(P2.shade(base, -0.66), { alpha: 0.32, blurPx: 8 });
};

/** 竹纹：段节 + 纵向筋。筐、架、筒、耙通用。 */
export const bambooPrint = (base = C.bamboo, { joints = 0 } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, 0.16), P2.shade(base, -0.2), 0.5);
  P.felt(1.1);
  const n = joints || Math.max(2, Math.round(box.h / 34));
  for (let i = 1; i < n; i++) {
    const y = box.y0 + box.h * (i / n);
    g.strokeStyle = P2.rgba(P2.shade(base, -0.5), 0.55); g.lineWidth = Math.max(0.04, box.h * 0.02);
    g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke();
    g.strokeStyle = P2.rgba(P2.shade(base, 0.4), 0.3); g.lineWidth = 1;
    g.beginPath(); g.moveTo(box.x0, y - box.h * 0.014); g.lineTo(box.x1, y - box.h * 0.014); g.stroke();
  }
  g.strokeStyle = P2.rgba(P2.shade(base, -0.36), 0.26);
  for (let i = 0; i < Math.max(0.075, box.w / 7); i++) {
    const x = box.x0 + box.w * (i + 0.5) / Math.max(0.075, box.w / 7);
    g.lineWidth = Math.max(0.025, box.w * 0.005);
    g.beginPath(); g.moveTo(x, box.y0); g.lineTo(x, box.y1); g.stroke();
  }
  P.innerShade(P2.shade(base, -0.6), { alpha: 0.3, blurPx: 8 });
};

/** 石纹：斑驳点 + 一道斜裂。条石、窑、井台、础通用。 */
export const stonePrint = (base = C.stone) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, 0.18), P2.shade(base, -0.2), 0.6);
  P.felt(1.3);
  P.marks('dot', { color: P2.shade(base, -0.4), alpha: 0.34, size: 0.022, density: 0.9 });
  P.marks('tick', { color: P2.shade(base, 0.3), alpha: 0.26, size: 0.03, density: 0.6 });
  g.strokeStyle = P2.rgba(P2.shade(base, -0.55), 0.4); g.lineWidth = Math.max(0.035, box.w * 0.006);
  g.beginPath(); g.moveTo(box.x0 + box.w * 0.2, box.y0); g.lineTo(box.x0 + box.w * 0.42, box.y0 + box.h * 0.55); g.lineTo(box.x0 + box.w * 0.36, box.y1); g.stroke();
  P.innerShade(P2.shade(base, -0.58), { alpha: 0.3, blurPx: 9 });
};

/** 金属器面：纸艺不做高光，用暖赭/青灰的深浅推体积，边缘压一道亮线才读得出生铁与铜镜的差别。 */
export const metalPrint = (base = C.iron, { rim = true, tone = 0.2 } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(base, tone), P2.shade(base, -tone * 1.3), 0.45);
  P.felt(0.7);
  if (rim) {
    g.strokeStyle = P2.rgba(P2.shade(base, 0.5), 0.5); g.lineWidth = Math.max(0.03, box.w * 0.02);
    g.beginPath(); g.ellipse(box.x0 + box.w * 0.45, box.y0 + box.h * 0.55, box.w * 0.4, box.h * 0.38, 0.1, 0, 7); g.stroke();
  }
  P.innerShade(P2.shade(base, -0.7), { alpha: 0.34, blurPx: 8 });
};

// ---- 匾额 / 幡帜 ------------------------------------------------------------------------------------------
/** 全场是否出字。false = 除行业名（HUD）外画面里不出现任何汉字：匾额留形去字、幡帜只留布底与印章。
 *  造型全部靠形制本身读，不靠写字。改回 true 即恢复旧版"满场招牌"。 */
export const SHOW_TEXT = false;

/** 在印刷卡上写字。vertical: 竖排逐字（幡、榜、招子）。 */
export const write = (P, txt, { color = '#f2e7cc', size = 0.46, vertical = false, y = 0.5, weight = 600, spacing = 1.0, shadow = null } = {}) => {
  if (!SHOW_TEXT) return;
  const { box, g } = P;
  // 印刷 ctx 是 y 轴翻转 + ppu 缩放的，fillText 直接画会变形。这里在固定分辨率的离屏 canvas 上正常写字，
  // 再 drawImage 贴回卡面：位图自带方向，且字号只与卡片长宽比有关，不受 ppu 影响。
  P.draw(() => {
    const W = 480;
    const H = Math.max(48, Math.round(W * (box.h / Math.max(0.001, box.w))));
    const oc = document.createElement('canvas'); oc.width = W; oc.height = H;
    const og = oc.getContext('2d');
    const chars = Array.from(txt);
    const px = Math.max(6, Math.min(H * size, vertical ? W * 0.74 : (W * 0.9) / Math.max(1, chars.length)));
    og.font = weight + ' ' + px + 'px ' + FONT;
    og.fillStyle = color;
    og.textAlign = 'center';
    og.textBaseline = 'middle';
    if (shadow) { og.shadowColor = shadow; og.shadowBlur = px * 0.12; og.shadowOffsetY = px * 0.03; }
    const cx = W * 0.5, cy = H * (1 - y), step = px * spacing;
    chars.forEach((ch, i) => {
      const off = (i - (chars.length - 1) / 2) * step;
      og.fillText(ch, vertical ? cx : cx + off, vertical ? cy - off : cy);
    });
    g.save();
    g.scale(1, -1);
    g.drawImage(oc, box.x0, -(box.y0 + box.h), box.w, box.h);
    g.restore();
  });
};

/** 匾：深底描金边的横匾，中央墨书。铺面、坊、窑、当铺的招牌。 */
export const plaquePrint = (txt, { bg = C.ink, fg = '#f0e3c4', frame = C.gold, h = 0.64 } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(bg, 0.12), P2.shade(bg, -0.16), 0.55);
  P.felt(0.8);
  P.draw(() => {
    g.strokeStyle = P2.rgba(frame, 0.85); g.lineWidth = Math.max(0.05, box.h * 0.055);
    g.strokeRect(box.x0 + box.w * 0.035, box.y0 + box.h * 0.12, box.w * 0.93, box.h * 0.76);
    g.strokeStyle = P2.rgba(frame, 0.4); g.lineWidth = Math.max(0.025, box.h * 0.018);
    g.strokeRect(box.x0 + box.w * 0.075, box.y0 + box.h * 0.2, box.w * 0.85, box.h * 0.6);
  });
  write(P, txt, { color: fg, size: h, y: 0.5, spacing: 1.02, shadow: 'rgba(0,0,0,.45)' });
  P.innerShade(P2.shade(bg, -0.5), { alpha: 0.3, blurPx: 7 });
};

/** 幡/招子：米白布底，朱或墨书竖字，下摆剪成燕尾。酒旗、药招、驿旗、招幡。 */
export const bannerPrint = (txt, { bg = '#efe2c2', fg = C.ink, seal = C.rouge, tail = true } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(bg, 0.14), P2.shade(bg, -0.1), 0.5);
  P.felt(0.8);
  P.draw(() => {
    g.strokeStyle = P2.rgba(P2.shade(bg, -0.34), 0.22); g.lineWidth = 1;      // 两道极淡的布褶
    for (const t of [0.36, 0.64]) { const x = box.x0 + box.w * t; g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.04); g.lineTo(x, box.y1 - box.h * 0.06); g.stroke(); }
  });
  write(P, txt, { color: fg, size: 0.46, vertical: true, y: 0.44, spacing: 1.04 });
  if (seal) {
    P.draw(() => {
      g.fillStyle = P2.rgba(seal, 0.78);
      g.fillRect(box.x0 + box.w * 0.32, box.y0 + box.h * 0.78, box.w * 0.36, box.h * 0.05);
    });
  }
  P.innerShade(P2.shade(bg, -0.55), { alpha: 0.24, blurPx: 7 });
};

/** 告示/榜文/契纸：淡黄纸，竖行小字（画成线，不写真字，避免糊成一团），顶端朱印。 */
export const sheetPrint = (lines = 6, { bg = '#f0e6c8', ink = C.inkSoft } = {}) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(bg, 0.16), P2.shade(bg, -0.12), 0.5);
  P.felt(0.8);
  P.draw(() => {
    g.strokeStyle = P2.rgba(ink, 0.5);
    const cols = Math.max(2, lines);
    for (let c = 0; c < cols; c++) {
      const x = box.x0 + box.w * (0.14 + c * (0.72 / Math.max(1, cols - 1)));
      g.lineWidth = Math.max(0.025, box.w * 0.012);
      let y = box.y0 + box.h * 0.14;
      while (y < box.y0 + box.h * 0.86) {
        const len = box.h * (0.022 + ((c * 7 + Math.round(y)) % 3) * 0.008);
        g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + len); g.stroke();
        y += len * 1.5;
      }
    }
    g.fillStyle = P2.rgba(C.rouge, 0.8);           // 朱印
    g.fillRect(box.x0 + box.w * 0.62, box.y0 + box.h * 0.07, box.w * 0.2, box.h * 0.1);
  });
  P.innerShade(P2.shade(bg, -0.5), { alpha: 0.26, blurPx: 6 });
};

// ---- 通用卡形（pts） --------------------------------------------------------------------------------------
const rb = (w, h) => P2.shape.rect(w, h);
const tailBanner = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.88], [w * 0.5, h], [w * 0.25, h * 0.9],
  [0, h], [-w * 0.25, h * 0.9], [-w * 0.5, h], [-w / 2, h * 0.88]];
const jarPts = (pts) => pts;

export const SHAPE = {
  rect: rb,
  banner: tailBanner,
  jar: () => P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.34, 0], [-0.47, 0.3], [-0.4, 0.72], [-0.22, 0.86], [0.22, 0.86], [0.4, 0.72], [0.47, 0.3], [0.34, 0]]);
    D.rect(g, -0.25, 0.84, 0.5, 0.11);
  }, { w: 1, h: 1, name: 'jar' }), R0, { amp: 0.012 }),
  bowl: () => P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.5, 0], [-0.52, 0.42], [-0.44, 0.6], [0.44, 0.6], [0.52, 0.42], [0.5, 0]]);
  }, { w: 1, h: 1, name: 'bowl' }), R0, { amp: 0.008 }),
  // 人：幞头/斗笠 + 袍 + 两袖 + 两足，站立或俯身
  figure: (bend = 0) => P2.roughen(P2.fromDrawing((g) => {
    D.ell(g, 0, 1.62, 0.13, 0.15);                                 // 头
    D.poly(g, [[-0.17, 1.74], [0.17, 1.74], [0.12, 1.84], [-0.12, 1.84]]);  // 幞头
    D.poly(g, [[-0.26, 0.6], [0.26, 0.6], [0.21, 1.5], [-0.21, 1.5]]);      // 袍身
    D.poly(g, [[-0.2, 1.42], [-0.44, 0.86 + bend * 0.3], [-0.34, 0.8 + bend * 0.3], [-0.14, 1.36]]);  // 左袖
    D.poly(g, [[0.2, 1.42], [0.42, 0.9 - bend * 0.2], [0.32, 0.84 - bend * 0.2], [0.14, 1.36]]);      // 右袖
    D.rect(g, -0.15, 0, 0.11, 0.62); D.rect(g, 0.04, 0, 0.11, 0.62);        // 两足
  }, { w: 1, h: 1.9, name: 'figure' }), R0, { amp: 0.01 }),
  // 案/桌：面 + 两腿（侧视）
  table: (w = 2.4, h = 0.9) => P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -w / 2, h - 0.12, w, 0.13);
    D.rect(g, -w / 2 + 0.1, 0, 0.11, h - 0.1);
    D.rect(g, w / 2 - 0.21, 0, 0.11, h - 0.1);
    D.rect(g, -w / 2 + 0.2, h * 0.42, w - 0.4, 0.08);
  }, { w, h: h + 0.1, name: 'table' }), R0, { amp: 0.008 }),
  // 柜：面上一块厚板 + 正面板 + 抽屉分格
  counter: (w = 3.0, h = 1.15) => P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -w / 2, 0, w, h - 0.1);
    D.rect(g, -w / 2 - 0.07, h - 0.12, w + 0.14, 0.13);
    for (let i = 0; i < 3; i++) D.rect(g, -w / 2 + 0.12 + i * (w - 0.24) / 3, h * 0.5, (w - 0.24) / 3 - 0.08, h * 0.2);
  }, { w: w + 0.14, h: h + 0.02, name: 'counter' }), R0, { amp: 0.007 }),
  // 筐/笸箩：口宽底窄，两道箍
  basket: () => P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.5, 0], [-0.54, 0.62], [-0.44, 0.72], [0.44, 0.72], [0.54, 0.62], [0.5, 0]]);
    D.rect(g, -0.56, 0.6, 1.12, 0.1);
  }, { w: 1, h: 1, name: 'basket' }), R0, { amp: 0.014 }),
  // 箱匣：方柜 + 盖缝 + 锁扣
  chest: () => P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -0.5, 0, 1, 0.62);
    D.poly(g, [[-0.52, 0.62], [0.52, 0.62], [0.46, 0.78], [-0.46, 0.78]]);
  }, { w: 1, h: 0.8, name: 'chest' }), R0, { amp: 0.01 }),
  // 炉：鼓腹 + 三足 + 双耳，鼎、焙炉、炭炉、暖炉共用（耳数与足数靠 print 表现）
  censer: () => P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.46, 0.18], [-0.38, 0.62], [-0.2, 0.76], [0.2, 0.76], [0.38, 0.62], [0.46, 0.18]]);
    D.rect(g, -0.5, 0.72, 1.0, 0.1);
    D.rect(g, -0.42, 0, 0.1, 0.22); D.rect(g, 0.32, 0, 0.1, 0.22); D.rect(g, -0.05, 0, 0.1, 0.2);
    D.poly(g, [[-0.5, 0.78], [-0.62, 0.9], [-0.5, 0.86]]); D.poly(g, [[0.5, 0.78], [0.62, 0.9], [0.5, 0.86]]);
  }, { w: 1.24, h: 0.96, name: 'censer' }), R0, { amp: 0.01 }),
  // 桶/瓮（比 jar 更直）
  tub: () => P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.44, 0], [-0.48, 0.7], [0.48, 0.7], [0.44, 0]]);
    D.rect(g, -0.5, 0.66, 1.0, 0.1);
  }, { w: 1, h: 1, name: 'tub' }), R0, { amp: 0.012 }),
  // 车轮
  wheel: () => P2.roughen(P2.fromDrawing((g) => {
    g.lineWidth = 0.1; g.strokeStyle = '#000';
    g.beginPath(); g.arc(0, 0.5, 0.46, 0, 7); g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      D.rect(g, Math.cos(a) * 0.23 - 0.045, 0.5 + Math.sin(a) * 0.23 - 0.045, 0.09, 0.09);
    }
    D.rect(g, -0.06, 0.44, 0.12, 0.12);
  }, { w: 1, h: 1, name: 'wheel' }), R0, { amp: 0.006 }),
  // 牛/驴/马：侧面剪影，参数化体长与角
  beast: (len = 1.9, hgt = 1.35, horn = true) => P2.roughen(P2.fromDrawing((g) => {
    const L = len / 2;
    D.poly(g, [[-L, hgt * 0.52], [-L * 0.86, hgt * 0.74], [L * 0.5, hgt * 0.76], [L * 0.86, hgt * 0.62], [L * 0.9, hgt * 0.4], [L * 0.4, hgt * 0.36], [-L * 0.7, hgt * 0.4]]);
    D.ell(g, -L * 0.62, hgt * 0.28, L * 0.15, hgt * 0.1);            // 腿根
    D.rect(g, -L * 0.78, 0, 0.12, hgt * 0.46);
    D.rect(g, -L * 0.5, 0, 0.11, hgt * 0.42);
    D.rect(g, L * 0.34, 0, 0.12, hgt * 0.44);
    D.rect(g, L * 0.6, 0, 0.11, hgt * 0.4);
    D.poly(g, [[L * 0.78, hgt * 0.6], [L * 1.04, hgt * 0.92], [L * 1.16, hgt * 1.0], [L * 1.0, hgt * 0.84], [L * 0.8, hgt * 0.52]]);  // 颈头
    if (horn) { D.poly(g, [[L * 1.0, hgt * 0.96], [L * 1.12, hgt * 1.16], [L * 1.04, hgt * 0.94]]); }
    D.poly(g, [[-L * 0.98, hgt * 0.66], [-L * 1.12, hgt * 0.5], [-L * 0.94, hgt * 0.56]]);   // 尾
  }, { w: len * 1.3, h: hgt * 1.2, name: 'beast' }), R0, { amp: 0.012 }),
};

export const bboxOf = (pts) => P2.bbox(pts);
