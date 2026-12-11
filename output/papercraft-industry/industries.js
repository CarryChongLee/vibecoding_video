// papercraft / papercraft-industry / industries.js
// 三十一个申万一级行业 → 宋代市井意象。每个场景是一格纸艺展台：共用一套构件笔法，只换道具与匾额。
// 构件（P.*）都在 harness 建立后由 makeParts() 生成，故这里只导出工厂与场景表。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { C, D, SHAPE, plain, woodPrint, clothPrint, bambooPrint, stonePrint, metalPrint, plaquePrint, bannerPrint, sheetPrint, write } from './kit.js';

// ---- 行业表：顺序、名称、副题（意象三件） ---------------------------------------------------------------
export const SECTORS = [
  { id: 'nonglin', name: '農林牧漁', sub: '田壟桑麻 · 漁舟水鳥 · 牧牛', cat: '第一產業' },
  { id: 'huagong', name: '基礎化工', sub: '染坊懸彩 · 漆桶礬罐 · 香藥焙爐', cat: '中游製造' },
  { id: 'gangtie', name: '鋼鐵', sub: '鐵匠鋪爐火 · 鐵砧 · 錘影', cat: '中游製造' },
  { id: 'youse', name: '有色金屬', sub: '金鋪銀飾 · 銅鑑錫器 · 鑄錢陶範', cat: '上游資源' },
  { id: 'dianzi', name: '電子', sub: '琉璃燈影 · 透光晶珠', cat: '科技' },
  { id: 'jiadian', name: '家用電器', sub: '青瓷 · 竹編 · 木匣暖爐', cat: '消費' },
  { id: 'shipin', name: '食品飲料', sub: '酒旗招展 · 茶鐺食擔 · 果糕攤鋪', cat: '消費' },
  { id: 'fangzhi', name: '紡織服飾', sub: '機杼織羅 · 彩帛布幌 · 針線笸籮', cat: '消費' },
  { id: 'qinggong', name: '輕工製造', sub: '竹箋紙札 · 筆硯泥塑 · 藤筐草器', cat: '中游製造' },
  { id: 'yiyao', name: '醫藥生物', sub: '藥攤藥囊 · 藥臼 · 草藥捆', cat: '消費' },
  { id: 'gongyong', name: '公用事業', sub: '井亭水車 · 巡火鋪 · 溝渠疏浚', cat: '基建' },
  { id: 'jiaotong', name: '交通運輸', sub: '漕船 · 騾車 · 肩輿 · 挑夫', cat: '基建' },
  { id: 'shehui', name: '社會服務', sub: '客店簾幌 · 瓦舍勾欄 · 牙人撮合', cat: '消費' },
  { id: 'shangmao', name: '商貿零售', sub: '貨郎擔 · 市肆櫃台 · 招幡', cat: '消費' },
  { id: 'meirong', name: '美容護理', sub: '妝奩粉盒 · 花鈿 · 油膏瓷瓶', cat: '消費' },
  { id: 'dianli', name: '電力設備', sub: '雷紋古鼎 · 風輪水車', cat: '中游製造' },
  { id: 'guofang', name: '國防軍工', sub: '甲仗弓矢 · 兵械工坊 · 旌旗', cat: '中游製造' },
  { id: 'jisuanji', name: '計算機', sub: '算籌 · 算盤 · 簡冊堆卷', cat: '科技' },
  { id: 'chuanmei', name: '傳媒', sub: '雕版書版 · 畫卷 · 說書醒木', cat: '科技' },
  { id: 'tongxin', name: '通信', sub: '驛旗 · 傳信竹筒 · 煙烽', cat: '科技' },
  { id: 'feiyin', name: '非銀金融', sub: '質庫當鋪 · 交引鈔版 · 銀兌秤', cat: '金融' },
  { id: 'yinhang', name: '銀行', sub: '櫃坊錢窖 · 金銀鋌 · 錢串', cat: '金融' },
  { id: 'fangdichan', name: '房地產', sub: '屋契卷冊 · 宅牙榜文 · 木構房架', cat: '地產' },
  { id: 'jiancai', name: '建築材料', sub: '磚瓦坯堆 · 石灰窯 · 條石', cat: '基建' },
  { id: 'jianzhuang', name: '建築裝飾', sub: '斗拱彩繪 · 雕花窗欞 · 灰塑', cat: '基建' },
  { id: 'shiyou', name: '石油石化', sub: '猛火油盞 · 地脈流膏', cat: '上游資源' },
  { id: 'meitan', name: '煤炭', sub: '炭堆 · 炭爐 · 運炭驢馱', cat: '上游資源' },
  { id: 'huanbao', name: '環保', sub: '淘渠竹耙 · 糞車 · 灑水清道', cat: '基建' },
  { id: 'qiche', name: '汽車', sub: '追風駟馬 · 疾馳驛輦', cat: '消費' },
  { id: 'jixie', name: '機械設備', sub: '水磨 · 碾輪 · 紡車 · 風箱', cat: '中游製造' },
  { id: 'zonghe', name: '綜合', sub: '雜攤百藝 · 無名散匠', cat: '綜合' },
];

// ---- 构件工厂 ---------------------------------------------------------------------------------------------
// 模块级随机源：构件与三十一个场景共用一条序列，改 ?id= 时各格不会互相影响
let rnd = P2.rng(20261208);
export function seed(n) { rnd = P2.rng(n); }

export function makeParts({ H, popup }) {
  const between = (a, b) => a + rnd() * (b - a);
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const P = { between, pick };
  // popup 的 base 只抬碰撞体、不抬卡面；这里把 base 换成 pts 的整体上移，小物件才真的坐在案上/檐下
  const card = (x, z, pts, paint, o = {}) => {
    if (o.base) {
      const b = o.base, oo = Object.assign({}, o); delete oo.base;
      return popup(pts.map(([px, py]) => [px, py + b]), paint, { x, z, ...oo });
    }
    return popup(pts, paint, { x, z, ...o });
  };

  /** 柱：方柱或圆柱（纸艺是立卡，靠印刷的明暗读成圆）。 */
  P.post = (x, z, h = 3, { w = 0.34, color = C.wood, base = 0, yaw = null } = {}) => {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    return card(x, z, pts, woodPrint(color, { vertical: true }), { yaw, base, solid: w * 0.6 });
  };

  /** 檐：棚/店的前檐卡。一条厚檐板 + 两段瓦当，读作"有顶"。 */
  P.eave = (x, z, w = 6, { h = 0.46, y = 3.1, roof = C.woodDark, yaw = null } = {}) => {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    return card(x, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(roof, 0.14), P2.shade(roof, -0.2), 0.5); Pr.felt(1.1);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(roof, -0.45), 0.5); g.lineWidth = Math.max(0.025, box.h * 0.06);
        for (let i = 0; i < 3; i++) { const yy = box.y0 + box.h * (0.3 + i * 0.22); g.beginPath(); g.moveTo(box.x0, yy); g.lineTo(box.x1, yy); g.stroke(); }
        g.strokeStyle = P2.rgba(P2.shade(roof, 0.3), 0.4); g.lineWidth = Math.max(0.025, box.w * 0.004);
        for (let i = 0; i < Math.max(0.2, box.w / 5); i++) { const xx = box.x0 + box.w * (i + 0.5) / Math.max(0.2, box.w / 5); g.beginPath(); g.moveTo(xx, box.y0); g.lineTo(xx, box.y1); g.stroke(); }
      });
      Pr.innerShade(P2.shade(roof, -0.6), { alpha: 0.34, blurPx: 8 });
    }, { yaw, base: y, solid: 0 });
  };

  /** 棚：四柱 + 前檐。市肆、工坊、茶攤、驛亭通用。 */
  P.shed = (x, z, { w = 6, d = 4.4, h = 3.1, color = C.wood, roof = C.woodDark } = {}) => {
    const zf = z + d / 2, zb = z - d / 2;
    P.post(x - w / 2 + 0.2, zf, h, { color });
    P.post(x + w / 2 - 0.2, zf, h, { color });
    P.post(x - w / 2 + 0.2, zb, h, { color });
    P.post(x + w / 2 - 0.2, zb, h, { color });
    P.eave(x, zb - 0.15, w + 0.6, { h: 0.5, y: h - 0.04, roof });
    P.eave(x, zf + 0.12, w + 0.5, { h: 0.24, y: h - 0.08, roof });
  };

  /** 案：桌面 + 腿上物。h 是桌面高度，`y` 由轮廓自带。 */
  P.table = (x, z, { w = 2.6, h = 0.92, color = C.wood, yaw = null } = {}) =>
    card(x, z, SHAPE.table(w, h), woodPrint(color, { vertical: false }), { yaw, solid: w * 0.4 });

  /** 柜台：铺面柜台，正面板 + 台面。 */
  P.counter = (x, z, { w = 3.2, h = 1.15, color = C.wood, yaw = null } = {}) =>
    card(x, z, SHAPE.counter(w, h), woodPrint(color, { vertical: true, knots: 1 }), { yaw, solid: w * 0.45 });

  /** 匾：挂在檐下。 */
  P.plaque = (x, z, txt, { w = 3.4, h = 1.1, y = 2.5, bg = '#241d15', fg = '#f6e9c6', frame = C.gold, yaw = null } = {}) =>
    card(x, z, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], plaquePrint(txt, { bg, fg, frame }), { yaw, base: y });

  /** 幡/招子：杆 + 燕尾布，可竖字。 */
  P.flag = (x, z, txt, { h = 4.6, bw = 2.3, bg = '#efe2c2', fg = C.ink, seal = C.rouge, pole = C.woodDark } = {}) => {
    P.post(x, z, h + 1.1, { w: 0.16, color: pole });
    const bh = h;
    const wp = SHAPE.banner(bw, bh);
    const yaw = 0.18 + rnd() * 0.1;
    card(x + 0.02, z + 0.03, wp, bannerPrint(txt, { bg, fg, seal }), { yaw, base: h - bh + 0.4, sway: 0.32, solid: 0 });
  };

  /** 人：袍色 + 幞头（或斗笠），站或俯身。 */
  P.person = (x, z, { sc = 1, yaw = null, bend = 0, robe = C.cloth, hat = 'futou', h = 2.35 } = {}) => {
    const pts = SHAPE.figure(bend);
    const paint = (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(robe, 0.18), P2.shade(robe, -0.2), 0.5); Pr.felt(0.85);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(P2.shade(robe, -0.3), 0.5);         // 衣褶
        for (let i = 1; i < 3; i++) g.fillRect(box.x0 + box.w * (0.34 + i * 0.14), box.y0 + box.h * 0.24, box.w * 0.018, box.h * 0.14);
        g.fillStyle = P2.rgba('#e8d8b4', 0.85);                   // 面
        g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.845, box.w * 0.055, box.h * 0.055, 0, 0, 7); g.fill();
        if (hat === 'douli') {                                    // 斗笠
          g.fillStyle = P2.rgba(C.straw, 0.95);
          g.beginPath(); g.moveTo(box.x0 + box.w * 0.3, box.y0 + box.h * 0.885); g.lineTo(box.x0 + box.w * 0.7, box.y0 + box.h * 0.885);
          g.lineTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.975); g.closePath(); g.fill();
        } else {                                                  // 幞头：一道墨黑软脚
          g.fillStyle = P2.rgba(C.ink, 0.9);
          g.fillRect(box.x0 + box.w * 0.38, box.y0 + box.h * 0.885, box.w * 0.24, box.h * 0.045);
          g.fillRect(box.x0 + box.w * 0.3, box.y0 + box.h * 0.868, box.w * 0.075, box.h * 0.016);
          g.fillRect(box.x0 + box.w * 0.625, box.y0 + box.h * 0.868, box.w * 0.075, box.h * 0.016);
        }
        g.fillStyle = P2.rgba(C.ink, 0.55);                       // 腰带
        g.fillRect(box.x0 + box.w * 0.36, box.y0 + box.h * 0.36, box.w * 0.28, box.h * 0.022);
      });
      Pr.innerShade(P2.shade(robe, -0.55), { alpha: 0.3, blurPx: 7 });
    };
    return card(x, z, pts, paint, { yaw, scale: (sc * h) / 1.9, sway: 0.16, solid: 0.26 * sc });
  };

  /** 畜：牛/驴/马，侧面剪影。 */
  P.beast = (x, z, { len = 1.9, hgt = 1.35, horn = true, yaw = 1.2, color = C.clay, sc = 1 } = {}) =>
    card(x, z, SHAPE.beast(len, hgt, horn), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.14), P2.shade(color, -0.22), 0.5); Pr.felt(0.9);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(P2.shade(color, 0.42), 0.5);
        g.beginPath(); g.ellipse(box.x0 + box.w * 0.46, box.y0 + box.h * 0.52, box.w * 0.26, box.h * 0.1, 0, 0, 7); g.fill();
        g.fillStyle = P2.rgba(C.ink, 0.7);
        g.beginPath(); g.arc(box.x0 + box.w * 0.83, box.y0 + box.h * 0.79, box.w * 0.011, 0, 7); g.fill();
      });
      Pr.innerShade(P2.shade(color, -0.6), { alpha: 0.32, blurPx: 8 });
    }, { yaw, scale: sc, solid: len * 0.5 * sc });

  /** 罐/瓮/壶：陶、瓷、漆。 */
  P.jar = (x, z, { sc = 1, color = C.clay, band = true, yaw = null } = {}) =>
    card(x, z, SHAPE.jar(), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.2), P2.shade(color, -0.24), 0.5); Pr.felt(0.75);
      Pr.draw(() => {
        if (band) {
          g.strokeStyle = P2.rgba(P2.shade(color, -0.42), 0.6); g.lineWidth = Math.max(0.03, box.w * 0.028);
          for (const yy of [0.3, 0.64]) { g.beginPath(); g.moveTo(box.x0 + box.w * 0.1, box.y0 + box.h * yy); g.lineTo(box.x1 - box.w * 0.1, box.y0 + box.h * yy); g.stroke(); }
        }
        g.fillStyle = P2.rgba(C.ink, 0.45); g.fillRect(box.x0 + box.w * 0.2, box.y0 + box.h * 0.86, box.w * 0.6, box.h * 0.09);
      });
      Pr.innerShade(P2.shade(color, -0.5), { alpha: 0.34, blurPx: 8 });
    }, { yaw, scale: sc, solid: 0.36 * sc });

  /** 碗/盏/盘。 */
  P.bowl = (x, z, { sc = 1, color = C.celadon, yaw = null } = {}) =>
    card(x, z, SHAPE.bowl(), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.24), P2.shade(color, -0.2), 0.5); Pr.felt(0.65);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(color, -0.3), 0.5); g.lineWidth = Math.max(0.025, box.w * 0.02);
        g.beginPath(); g.moveTo(box.x0 + box.w * 0.08, box.y0 + box.h * 0.55); g.lineTo(box.x1 - box.w * 0.08, box.y0 + box.h * 0.55); g.stroke();
      });
      Pr.innerShade(P2.shade(color, -0.5), { alpha: 0.3, blurPx: 7 });
    }, { yaw, scale: sc, solid: 0 });

  /** 筐/笸箩/藤器。 */
  P.basket = (x, z, { sc = 1, color = C.bamboo, yaw = null } = {}) =>
    card(x, z, SHAPE.basket(), bambooPrint(color, { joints: 2 }), { yaw, scale: sc, solid: 0.5 * sc });

  /** 箱匣。 */
  P.chest = (x, z, { sc = 1, color = C.wood, yaw = null } = {}) =>
    card(x, z, SHAPE.chest(), woodPrint(color, { vertical: false }), { yaw, scale: sc, solid: 0.7 * sc });

  /** 桶。 */
  P.tub = (x, z, { sc = 1, color = C.wood, yaw = null } = {}) =>
    card(x, z, SHAPE.tub(), woodPrint(color, { vertical: true }), { yaw, scale: sc, solid: 0.4 * sc });

  /** 炉/鼎：带火光（glow）与袅烟。 */
  P.censer = (x, z, { sc = 1, color = C.iron, fire = false, yaw = null } = {}) => {
    const h = card(x, z, SHAPE.censer(), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.22), P2.shade(color, -0.28), 0.5); Pr.felt(0.8);
      Pr.draw(() => {
        if (fire) {                                        // 炉口火光：橙芯 + 朱边
          const cx = box.x0 + box.w * 0.5, cy = box.y0 + box.h * 0.72;
          const rad = g.createRadialGradient(cx, cy, 1, cx, cy, box.w * 0.34);
          rad.addColorStop(0, P2.rgba('#ffe9a8', 0.95));
          rad.addColorStop(0.45, P2.rgba(C.fire, 0.8));
          rad.addColorStop(1, P2.rgba(C.ember, 0));
          g.fillStyle = rad; g.beginPath(); g.ellipse(cx, cy, box.w * 0.34, box.h * 0.2, 0, 0, 7); g.fill();
        }
        g.strokeStyle = P2.rgba(P2.shade(color, 0.45), 0.5); g.lineWidth = Math.max(0.03, box.w * 0.012);   // 雷纹/回纹
        for (let i = 0; i < 5; i++) { const xx = box.x0 + box.w * (0.24 + i * 0.13); g.strokeRect(xx, box.y0 + box.h * 0.36, box.w * 0.07, box.h * 0.08); }
      });
      Pr.innerShade(P2.shade(color, -0.62), { alpha: 0.3, blurPx: 8 });
    }, { yaw, scale: sc, solid: 0.9 * sc });
    if (fire) H.glowing(h.group);
    return h;
  };

  /** 堆：炭、砖、坯、条石、卷册 —— 若干小卡错落叠成。 */
  P.pile = (x, z, { n = 9, w = 3.2, d = 2.4, h = 1.5, color = C.coal, kind = 'lump' } = {}) => {
    for (let i = 0; i < n; i++) {
      const t = i / Math.max(1, n - 1);
      const px = x + (rnd() - 0.5) * w, pz = z + (rnd() - 0.5) * d;
      const s = 0.55 + rnd() * 0.55;
      const hh = h * (0.35 + rnd() * 0.6) * (1 - t * 0.35);
      const ww = w * 0.26 * s, dd = 0.5 * s;
      const c = P2.shade(color, (rnd() - 0.5) * 0.3);
      const yaw = rnd() * 0.7 - 0.35;
      if (kind === 'lump') {
        const pts = P2.shape.mound(rnd, { w: ww, h: hh, lobes: 5, depth: 0.3, n: 40 });
        card(px, pz, pts, plain(c, { felt: 1.3 }), { yaw, solid: 0 });
      } else {                                          // 'brick' 方料
        const pts = [[-ww / 2, 0], [ww / 2, 0], [ww / 2, hh], [-ww / 2, hh]];
        card(px, pz, pts, plain(c, { felt: 1.2 }), { yaw, solid: 0 });
      }
      if (i % 3 === 0) card(px + 0.2, pz + 0.2, P2.shape.rect(ww * 0.8, hh * 0.5), plain(P2.shade(c, -0.15), { felt: 1.2 }), { yaw: yaw + 0.4 });
    }
  };

  /** 烟：三片渐小的纸云，向上飘（靠 sway 抖）。 */
  P.smoke = (x, z, { y = 3.2, sc = 1, color = '#f6efdc' } = {}) => {
    for (let i = 0; i < 3; i++) {
      const s = (1.0 - i * 0.22) * sc;
      const pts = P2.shape.radial(rnd, { rx: 0.8 * s, ry: 0.52 * s, lobes: 7, depth: 0.3, wobble: 0.1, n: 70 });
      card(x + (rnd() - 0.5) * 0.45 * sc, z + (rnd() - 0.5) * 0.35 * sc, pts,
        plain(color, { felt: 0.6, tons: 0.1, shade: 0.42, shadeA: 0.22 }),
        { yaw: rnd() * 0.5, base: y + i * 1.15 * sc, sway: 0.8 + i * 0.25 });
    }
  };

  /** 幡旗（三角牙旗）：军工、驿、酒。 */
  P.pennant = (x, z, { h = 4.2, color = C.rouge, txt = '' } = {}) => {
    P.post(x, z, h, { w: 0.15, color: C.woodDark });
    const pts = [[0, 0], [1.9, 0.28], [0.2, 1.0]];
    card(x + 0.1, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.2), P2.shade(color, -0.2), 0.5); Pr.felt(0.9);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(color, -0.4), 0.5); g.lineWidth = 2;
        for (let i = 1; i < 4; i++) { const t = i / 4; g.beginPath(); g.moveTo(box.x0, box.y0 + box.h * t * 0.9); g.lineTo(box.x1, box.y0 + box.h * (t * 0.9 + 0.12)); g.stroke(); }
      });
      if (txt) write(Pr, txt, { color: '#f6ecd2', size: 0.2, y: 0.5 });
      Pr.innerShade(P2.shade(color, -0.6), { alpha: 0.3, blurPx: 7 });
    }, { base: h - 1.2, sway: 0.5 });
  };

  /** 纸卡通用：任意 pts + 任意 print，省掉每次写 popup。 */
  P.card = card;
  P.glowing = (g) => H.glowing(g);

  /** 招牌小木牌（悬于杆，写单字）。 */
  P.tallSign = (x, z, txt, { h = 3.4, w = 1.05, bg = C.ink, fg = '#f0e3c4' } = {}) => {
    P.post(x, z, h, { w: 0.19, color: C.woodDark });
    card(x + 0.02, z, [[-w / 2, 0], [w / 2, 0], [w / 2, w * 1.5], [-w / 2, w * 1.5]],
      plaquePrint(txt, { bg, fg, frame: C.gold, h: 0.62 }), { base: h - w * 1.2, sway: 0.22 });
  };

  /** 墙/影壁：一段素面墙体，带压顶，给场景一个后靠。 */
  P.wall = (x, z, { w = 10, h = 3.4, color = '#c9b996', cap = C.woodDark } = {}) => {
    card(x, z, [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]], (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.14), P2.shade(color, -0.14), 0.55); Pr.felt(0.85);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(color, -0.28), 0.3); g.lineWidth = 1;      // 夯土/砖缝
        for (let i = 0; i < 7; i++) { const y = box.y0 + box.h * ((i + 0.5) / 7); g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke(); }
        g.fillStyle = P2.rgba(cap, 0.8); g.fillRect(box.x0 - box.w * 0.02, box.y1 - box.h * 0.06, box.w * 1.04, box.h * 0.06);
      });
      Pr.innerShade(P2.shade(color, -0.4), { alpha: 0.24, blurPx: 10 });
    }, { solid: 0 });
  };

  /** 挂绳：一条绳上悬若干小件（灯笼、药囊、鱼、钱串）。 */
  P.hangLine = (x, z, y, len, n, each) => {
    card(x, z, [[-len / 2, 0], [len / 2, 0], [len / 2, 0.06], [-len / 2, 0.06]], plain(C.inkSoft, { felt: 1.2 }), { base: y });
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      each(x - len / 2 + len * t, z + 0.05 * (i % 2), y - 0.1, i);
    }
  };

  return P;
}

// ---- 半专用构件 -------------------------------------------------------------------------------------------
export function extendParts(P, H) {
  const Q = {};

  /** 树/桑/柳：径向叶团 + 树干，full cross 立起来。 */
  Q.tree = (x, z, { h = 7, leaf = C.mulberry, leafB = C.jade, trunk = C.woodDark, cross = true } = {}) => {
    const w = h * 0.86;
    const crown = P2.shape.radial(rnd, { rx: w / 2, ry: h * 0.36, lobes: 11, depth: 0.14, wobble: 0.05, n: 140, stalk: { w: w * 0.1, base: -h * 0.42 } })
      .map(([px, py]) => [px, py + h * 0.42]);
    return P.card(x, z, crown, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(leaf, 0.2), P2.shade(leafB, -0.2), 0.55); Pr.felt(0.95);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(P2.shade(trunk, -0.1), 0.9);                 // 干
        g.fillRect(box.x0 + box.w * 0.455, box.y0, box.w * 0.09, box.h * 0.46);
        for (let i = 0; i < 46; i++) {                                    // 叶簇，深浅两色
          const a = rnd() * 6.283, rr = Math.sqrt(rnd()) * 0.44;
          const cx = box.x0 + box.w * (0.5 + Math.cos(a) * rr), cy = box.y0 + box.h * (0.62 + Math.sin(a) * rr * 0.8);
          g.fillStyle = P2.rgba(i % 3 ? P2.shade(leaf, 0.1) : P2.shade(leafB, 0.1), 0.55);
          g.beginPath(); g.ellipse(cx, cy, box.w * (0.05 + rnd() * 0.04), box.h * (0.04 + rnd() * 0.04), a, 0, 7); g.fill();
        }
      });
      Pr.innerShade(P2.shade(leafB, -0.6), { alpha: 0.28, blurPx: 9 });
    }, { cross, sway: 0.55, solid: w * 0.22, res: 0.85 });
  };

  /** 稻草人。 */
  Q.scarecrow = (x, z, { h = 2.7 } = {}) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -0.06, 0, 0.13, 1.95);
      D.rect(g, -0.68, 1.42, 1.36, 0.13);
      D.poly(g, [[-0.44, 1.5], [0.44, 1.5], [0.37, 0.72], [-0.37, 0.72]]);
      D.ell(g, 0, 1.78, 0.21, 0.23);
      D.poly(g, [[-0.46, 1.98], [0.46, 1.98], [0.25, 2.2], [-0.25, 2.2]]);
    }, { w: 1.5, h: 2.3, name: 'sc' }), rnd, { amp: 0.018 });
    return P.card(x, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.straw, 0.18), P2.shade(C.straw, -0.2), 0.5); Pr.felt(0.9);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(C.strawDark, 0.6);
        for (let i = 0; i < 14; i++) { const xx = box.x0 + box.w * (0.1 + i * 0.058); g.lineWidth = Math.max(0.03, box.w * 0.012); g.beginPath(); g.moveTo(xx, box.y0); g.lineTo(xx + (i % 2 ? 2 : -2), box.y0 + box.h * 0.6); g.stroke(); }
        g.fillStyle = P2.rgba(C.cloth, 0.85); g.fillRect(box.x0 + box.w * 0.26, box.y0 + box.h * 0.34, box.w * 0.48, box.h * 0.2);
        g.fillStyle = P2.rgba(P2.shade(C.straw, 0.32), 0.95);               // 草帽
        g.beginPath(); g.moveTo(box.x0 + box.w * 0.18, box.y0 + box.h * 0.87); g.lineTo(box.x0 + box.w * 0.82, box.y0 + box.h * 0.87);
        g.lineTo(box.x0 + box.w * 0.62, box.y0 + box.h * 0.96); g.lineTo(box.x0 + box.w * 0.38, box.y0 + box.h * 0.96); g.closePath(); g.fill();
      });
      Pr.innerShade(P2.shade(C.straw, -0.6), { alpha: 0.32, blurPx: 7 });
    }, { yaw: 0.2, scale: h / 2.3, sway: 1.0, solid: 0.3 });
  };

  /** 稻垄：一丛矮稻，hill 形。 */
  Q.riceRow = (x, z, { w = 8, h = 1.4 } = {}) => P.card(x, z, P2.shape.hill(rnd, { w, h, bumps: 1.5, n: 60 }),
    (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.jade, 0.22), P2.shade(C.jadePale, -0.24), 0.5); Pr.felt(0.95);
      Pr.draw(() => {
        for (let i = 0; i < Math.max(0.7, box.w / 2.4); i++) {
          const xx = box.x0 + box.w * (i + 0.5) / Math.max(0.7, box.w / 2.4), s = i % 2 ? 1 : -1;
          g.strokeStyle = P2.rgba(i % 3 ? C.jade : C.jadePale, 0.85); g.lineWidth = Math.max(0.025, box.w * 0.004);
          g.beginPath(); g.moveTo(xx, box.y0); g.quadraticCurveTo(xx + s * 2, box.y0 + box.h * 0.55, xx + s * 4, box.y0 + box.h * 0.85); g.stroke();
        }
      });
      Pr.innerShade(P2.shade(C.jade, -0.55), { alpha: 0.26, blurPx: 10 });
    }, { sway: 0.28, solid: 0 });

  /** 渔舟。 */
  Q.boat = (x, z, { sc = 1, yaw = 0.3 } = {}) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-1.5, 0.6], [1.5, 0.6], [1.05, 0.14], [-1.05, 0.14]]);
      D.poly(g, [[-0.52, 0.6], [0.62, 0.6], [0.42, 1.26], [-0.2, 1.26]]);
      D.rect(g, 1.08, 0.6, 0.1, 0.86);
    }, { w: 3.2, h: 1.7, name: 'boat' }), rnd, { amp: 0.018 });
    return P.card(x, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.wood, 0.12), P2.shade(C.woodDark, -0.1), 0.5); Pr.felt(0.85);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(C.woodDark, -0.4), 0.5);
        for (let i = 0; i < 4; i++) { g.lineWidth = Math.max(0.03, box.w * 0.01); g.beginPath(); g.moveTo(box.x0, box.y0 + box.h * (0.26 + i * 0.06)); g.lineTo(box.x1, box.y0 + box.h * (0.26 + i * 0.06)); g.stroke(); }
        g.fillStyle = P2.rgba(C.straw, 0.92);
        g.beginPath(); g.moveTo(box.x0 + box.w * 0.34, box.y0 + box.h * 0.38); g.lineTo(box.x0 + box.w * 0.66, box.y0 + box.h * 0.38);
        g.lineTo(box.x0 + box.w * 0.6, box.y0 + box.h * 0.8); g.lineTo(box.x0 + box.w * 0.4, box.y0 + box.h * 0.8); g.closePath(); g.fill();
      });
      Pr.innerShade(P2.shade(C.woodDark, -0.55), { alpha: 0.34, blurPx: 9 });
    }, { yaw, scale: sc, sway: 0.4, solid: 0.5 * sc });
  };

  /** 水车/风轮/碾轮：一个带辐的圆轮 + 支轴。 */
  Q.wheel = (x, z, { r = 2.2, color = C.wood, yaw = 0.2, spokes = 8 } = {}) => {
    const pts = P2.fromDrawing((g) => {
      g.lineWidth = 0.1; g.strokeStyle = '#000';
      g.beginPath(); g.arc(0, 0, 0.46, 0, 7); g.stroke();
      g.beginPath(); g.arc(0, 0, 0.4, 0, 7); g.stroke();
      for (let i = 0; i < spokes; i++) { const a = (i / spokes) * 6.283; D.rect(g, Math.cos(a) * 0.22 - 0.022, Math.sin(a) * 0.22 - 0.022, 0.044, 0.044); }
      D.rect(g, -0.04, -0.04, 0.08, 0.08);
    }, { w: 1, h: 1, name: 'wheel' });
    const centered = pts.map(([px, py]) => [px, py + 0.5]);
    return P.card(x, z, centered, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.16), P2.shade(color, -0.24), 0.5); Pr.felt(1.1);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(color, -0.4), 0.55); g.lineWidth = Math.max(0.0375, box.w * 0.02);
        g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.5, box.w * 0.2, box.h * 0.2, 0, 0, 7); g.stroke();
      });
      Pr.innerShade(P2.shade(color, -0.6), { alpha: 0.3, blurPx: 8 });
    }, { yaw, scale: r * 2, solid: 0.6 });
  };

  /** 兵器架/货架/晒架：两根立柱 + 横档，横档上挂/摆物件。 */
  Q.rack = (x, z, { w = 4, h = 3, n = 3, yaw = 0, items = 'blade' } = {}) => {
    const pts = P2.fromDrawing((g) => {
      D.rect(g, -w / 2, 0, 0.13, h); D.rect(g, w / 2 - 0.13, 0, 0.13, h);
      for (let i = 0; i < n; i++) D.rect(g, -w / 2, h * (0.34 + i * (0.56 / Math.max(1, n - 1))), w, 0.1);
      if (items === 'blade') {
        for (let i = 0; i < 5; i++) {
          const xx = -w / 2 + w * (0.16 + i * 0.17);
          D.poly(g, [[xx - 0.045, h * 0.42], [xx + 0.045, h * 0.42], [xx + 0.035, h * 0.92], [xx, h * 0.99], [xx - 0.035, h * 0.92]]);
        }
      } else if (items === 'bow') {
        for (let i = 0; i < 4; i++) {
          const xx = -w / 2 + w * (0.18 + i * 0.21);
          D.poly(g, [[xx - 0.06, h * 0.4], [xx - 0.14, h * 0.62], [xx - 0.06, h * 0.9], [xx + 0.02, h * 0.62]]);
        }
      }
    }, { w, h, name: 'rack' });
    return P.card(x, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.wood, 0.14), P2.shade(C.woodDark, -0.14), 0.5); Pr.felt(1.1);
      Pr.draw(() => {
        if (items === 'blade' || items === 'bow') {
          g.strokeStyle = P2.rgba(C.iron, 0.85); g.lineWidth = Math.max(0.05, box.w * 0.006);
          for (let i = 0; i < 5; i++) { const xx = box.x0 + box.w * (0.16 + i * 0.17); g.beginPath(); g.moveTo(xx, box.y0 + box.h * 0.42); g.lineTo(xx, box.y0 + box.h * 0.92); g.stroke(); }
        } else {                                                          // 货架上的货：一排小方块
          for (let r = 0; r < n - 1; r++) for (let c = 0; c < 6; c++) {
            g.fillStyle = P2.rgba([C.clay, C.celadon, C.straw, C.cloth][(r + c) % 4], 0.8);
            const bw = box.w * 0.09, bh = box.h * 0.09;
            g.fillRect(box.x0 + box.w * (0.1 + c * 0.14), box.y0 + box.h * (0.4 + r * (0.56 / Math.max(1, n - 1))), bw, bh);
          }
        }
      });
      Pr.innerShade(P2.shade(C.woodDark, -0.55), { alpha: 0.3, blurPx: 8 });
    }, { yaw, solid: w * 0.4 });
  };

  /** 灯笼：朱红纱灯，带 glow。 */
  Q.lantern = (x, z, { y = 3, sc = 1, color = C.vermilion } = {}) => {
    const pts = P2.shape.radial(rnd, { rx: 0.42, ry: 0.5, lobes: 8, depth: 0.06, n: 90 });
    const h = P.card(x, z, pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(color, 0.3), P2.shade(color, -0.24), 0.5); Pr.felt(0.7);
      Pr.draw(() => {
        g.strokeStyle = P2.rgba(P2.shade(color, -0.45), 0.5); g.lineWidth = 1.6;      // 灯骨
        for (let i = 1; i < 5; i++) { const xx = box.x0 + box.w * (0.2 + i * 0.15); g.beginPath(); g.moveTo(xx, box.y0 + box.h * 0.06); g.lineTo(xx, box.y0 + box.h * 0.94); g.stroke(); }
        g.fillStyle = P2.rgba(C.ink, 0.6); g.fillRect(box.x0 + box.w * 0.34, box.y0, box.w * 0.32, box.h * 0.07);
        g.fillStyle = P2.rgba(C.gold, 0.9); g.fillRect(box.x0 + box.w * 0.34, box.y0 + box.h * 0.93, box.w * 0.32, box.h * 0.07);
      });
      Pr.innerShade(P2.shade(color, -0.5), { alpha: 0.26, blurPx: 7 });
    }, { base: y, scale: sc, sway: 0.3 });
    H.glowing(h.group);
    return h;
  };

  /** 布幌（横挂的一幅彩帛，染坊、布庄）。 */
  Q.clothBanner = (x, z, { w = 3, h = 2.4, y = 2.6, color = C.indigo } = {}) => {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.96], [w * 0.25, h], [0, h * 0.97], [-w * 0.25, h], [-w / 2, h * 0.96]];   // 晾布的垂边，不是旗
    return P.card(x, z, pts, clothPrint(color, { folds: 11 }), { base: y, sway: 0.34 });
  };

  return Object.assign(P, Q);
}

// ---- 场景表 -----------------------------------------------------------------------------------------------
// 构图约定：后景 z≈-7，主体 z≈-3.4，两翼 x=±6.6 z≈-1，前景 z≈3.6。地台与石板路由 scene.js 统一印刷。
export const SCENES = {};

/* 1 農林牧漁 —— 田垄桑麻 / 渔舟水鸟 / 牧牛 */
SCENES.nonglin = (P) => {
  P.riceRow(-6.4, -4.6, { w: 9, h: 1.5 });
  P.riceRow(6.2, -4.2, { w: 8.4, h: 1.4 });
  P.riceRow(-8.4, 1.2, { w: 7, h: 1.2 });
  P.tree(-7.2, -1.0, { h: 7.4, leaf: C.mulberry, leafB: C.jade });
  P.tree(7.6, -0.6, { h: 6.2, leaf: C.jade, leafB: C.mulberry });
  P.scarecrow(-2.2, 1.6);
  P.boat(3.4, 2.2, { scale: 1.15, yaw: 0.42 });
  P.beast(-4.6, 3.6, { len: 2.0, hgt: 1.3, yaw: 0.9, color: C.clay });
  P.beast(-1.6, 5.0, { len: 1.5, hgt: 1.0, horn: false, yaw: 1.0, color: C.copperPale });
  P.person(0.6, 3.2, { scale: 1.0, hat: 'douli', robe: C.clothPale, bend: 1 });
  P.person(-6.0, 4.4, { scale: 0.94, hat: 'douli', robe: C.cloth, bend: 1 });
  P.flag(-10.4, 1.6, '農', { h: 4.2, bg: '#efe2c2', fg: C.ink });
};

/* 2 基礎化工 —— 染坊懸彩 / 漆桶礬罐 / 香藥焙爐 */
SCENES.huagong = (P) => {
  P.wall(0, -8.2, { w: 17, h: 4.6, color: '#e3d7b9' });
  P.shed(0, -4.0, { w: 9.4, d: 4.6, h: 3.6, roof: C.woodDark });
  P.plaque(0, -6.1, '染坊', { w: 3.0, h: 0.92, y: 3.7 });
  P.clothBanner(-2.6, -3.4, { w: 2.1, h: 3.0, y: 1.4, color: C.indigo });
  P.clothBanner(0.3, -3.4, { w: 2.1, h: 3.4, y: 1.2, color: C.vermilion });
  P.clothBanner(3.2, -3.4, { w: 2.1, h: 2.7, y: 1.5, color: C.jade });
  P.clothBanner(-5.6, -3.2, { w: 1.8, h: 2.6, y: 1.9, color: C.gold });
  for (let i = 0; i < 3; i++) {                                   // 染缸：口大腹深，靛蓝
    P.jar(-6.2 + i * 2.5, 1.4, { scale: 2.1, color: i === 1 ? C.indigoDark : C.cloth, band: false });
  }
  P.tub(6.6, 1.0, { scale: 1.5, color: C.woodDark });                 // 漆桶
  P.jar(8.4, 2.4, { scale: 1.1, color: C.straw });                    // 矾罐
  P.jar(8.0, 0.2, { scale: 0.9, color: C.silver });
  P.censer(-8.6, -1.2, { scale: 1.5, color: C.copper, fire: true });   // 香药焙炉
  P.smoke(-8.6, -1.2, { y: 1.8, scale: 0.9 });
  P.person(-2.0, 3.4, { robe: C.indigo, bend: 1 });
  P.person(4.4, 3.8, { robe: C.clothPale });
  P.pennant(-10.2, -2.0, { h: 5.0, color: C.indigo });
};

/* 3 鋼鐵 —— 鐵匠鋪爐火 / 鐵砧 / 錘影 */
SCENES.gangtie = (P) => {
  P.wall(0, -8.4, { w: 15, h: 4.2, color: '#ddd0b0' });
  P.shed(0, -4.2, { w: 8.6, d: 4.4, h: 3.4 });
  P.plaque(0, -6.2, '鐵匠鋪', { w: 3.2, h: 0.9, y: 3.5 });
  // 炉：砖砌炉体 + 炉口火
  P.card(-2.4, -3.4, [[-1.5, 0], [1.5, 0], [1.3, 2.4], [-1.3, 2.4]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient('#9c8d73', '#6d6151', 0.55); Pr.felt(1.35);
    Pr.draw(() => {
      g.strokeStyle = 'rgba(58,48,36,.45)'; g.lineWidth = 0.05;         // 砖缝（卡面单位）
      for (let i = 1; i < 5; i++) { const y = box.y0 + box.h * i / 5; g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke(); }
      for (let i = 0; i < 4; i++) { const x = box.x0 + box.w * (0.25 + i * 0.17); g.beginPath(); g.moveTo(x, box.y0 + box.h * (i % 2) * 0.1); g.lineTo(x, box.y1); g.stroke(); }
      g.fillStyle = 'rgba(40,32,24,.72)';                                // 炉口
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.16, box.w * 0.24, box.h * 0.1, 0, 0, 7); g.fill();
    });
  }, { solid: 1.2 });
  P.censer(-2.4, -2.2, { scale: 1.8, color: C.iron, fire: true });
  P.smoke(-2.4, -2.3, { y: 3.6, scale: 0.85, color: '#ece3cc' });
  // 铁砧：一块方料 + 尖角
  P.card(1.9, -1.4, P2.roughen(P2.fromDrawing((g) => {
    D.rect(g, -0.62, 0, 1.24, 0.42);
    D.poly(g, [[-0.7, 0.42], [0.7, 0.42], [0.62, 0.82], [-0.5, 0.82]]);
    D.poly(g, [[0.62, 0.62], [1.0, 0.5], [0.62, 0.72]]);
  }, { w: 1.7, h: 0.9, name: 'anvil' }), rnd, { amp: 0.008 }), metalPrint(C.ironDark, { rim: false }), { solid: 0.9, scale: 1.5 });
  // 锤：斜倚在砧边
  P.card(2.6, -0.9, [[-0.07, 0], [0.07, 0], [0.07, 1.5], [-0.07, 1.5]], plain(C.woodDark, { felt: 1.1 }), { yaw: 0.34 });
  P.card(2.5, -0.86, [[-0.26, 1.3], [0.26, 1.3], [0.26, 1.8], [-0.26, 1.8]], metalPrint(C.iron));
  // 风箱
  P.card(-5.4, 0.6, [[-1.1, 0], [1.1, 0], [1.0, 0.95], [-1.0, 0.95]], woodPrint(C.wood, { vertical: false }), { solid: 1.0 });
  P.card(-5.4, 0.62, [[-0.4, 0.95], [0.4, 0.95], [0.3, 1.28], [-0.3, 1.28]], plain(C.woodDark, { felt: 1.2 }));
  P.rack(5.8, -2.2, { w: 4.2, h: 3.2, n: 3, items: 'blade' });
  P.person(0.4, -0.6, { robe: C.cloth, bend: 1, scale: 1.02 });
  P.person(2.6, -1.9, { robe: '#7a5a3e', scale: 1.0 });
  P.pennant(8.6, -0.4, { h: 4.6, color: C.ember });
};

/* 4 有色金屬 —— 金鋪銀飾 / 銅鑑錫器 / 鑄錢陶範 */
SCENES.youse = (P) => {
  P.wall(0, -8.4, { w: 15, h: 4.4, color: '#e6dabb' });
  P.shed(0, -4.2, { w: 8.8, d: 4.2, h: 3.5, color: C.woodDark, roof: C.lacquerDark });
  P.plaque(0, -6.1, '金銀鋪', { w: 3.4, h: 0.92, y: 3.6, bg: C.lacquerDark, frame: C.gold });
  P.counter(0, -1.6, { w: 5.4, h: 1.2, color: C.woodDark });
  P.bowl(-1.5, -2.2, { scale: 0.9, color: C.gold });                   // 银饰盘
  P.bowl(0.2, -2.3, { scale: 0.8, color: C.silver });
  P.bowl(1.6, -2.2, { scale: 0.85, color: C.gold });
  for (let i = 0; i < 5; i++) {                                      // 盘里的小件
    P.card(-1.5 + i * 0.72, -2.1, P2.shape.mound(rnd, { w: 0.44, h: 0.22, lobes: 5, depth: 0.3, n: 30 }),
      plain(i % 2 ? C.goldPale : C.silver, { felt: 0.7 }), { base: 1.34 });
  }
  // 铜镜：圆卡立在架上
  P.card(5.6, -1.2, [[-0.14, 0], [0.14, 0], [0.14, 1.4], [-0.14, 1.4]], plain(C.woodDark, { felt: 1.1 }));
  P.card(5.6, -1.1, P2.shape.radial(rnd, { rx: 1.15, ry: 1.15, lobes: 22, depth: 0.02, n: 120 }), (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.copper, 0.3), P2.shade(C.copper, -0.28), 0.45); Pr.felt(0.6);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.goldPale, 0.6); g.lineWidth = Math.max(0.05, box.w * 0.02);
      g.beginPath(); g.arc(box.x0 + box.w * 0.5, box.y0 + box.h * 0.5, box.w * 0.4, 0, 7); g.stroke();
      g.beginPath(); g.arc(box.x0 + box.w * 0.5, box.y0 + box.h * 0.5, box.w * 0.12, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283;      // 镜背纹样
        g.beginPath(); g.arc(box.x0 + box.w * (0.5 + Math.cos(a) * 0.26), box.y0 + box.h * (0.5 + Math.sin(a) * 0.26), box.w * 0.045, 0, 7); g.stroke(); }
    });
  }, { base: 1.5 });
  // 铸钱陶范：两块夹板
  P.card(-5.8, 0.2, [[-0.9, 0], [0.9, 0], [0.9, 0.66], [-0.9, 0.66]], plain(C.clayDark, { felt: 1.3 }), { yaw: 0.18 });
  P.card(-5.5, 0.5, [[-0.8, 0], [0.8, 0], [0.8, 0.6], [-0.8, 0.6]], plain(C.clay, { felt: 1.3 }), { yaw: 0.18 });
  for (let i = 0; i < 6; i++)                                       // 范上的钱腔
    P.card(-5.5 + (i % 3) * 0.5 - 0.5, 0.5 + Math.floor(i / 3) * 0.28, P2.shape.radial(rnd, { rx: 0.15, ry: 0.15, lobes: 8, depth: 0.1, n: 30 }),
      plain(C.ink, { felt: 0.8 }), { base: 0.72, yaw: 0.18 });
  P.person(2.9, -0.2, { robe: C.rouge, scale: 1.0 });
  P.person(-2.4, 0.4, { robe: C.indigo, bend: 1 });
  P.tallSign(9.0, -1.0, '兌', { h: 4.0, bg: C.lacquerDark });
};

/* 5 電子 —— 琉璃燈影 / 透光晶珠 */
SCENES.dianzi = (P) => {
  P.wall(0, -8.6, { w: 14, h: 4.0, color: '#dfd3b4' });
  P.shed(0, -4.4, { w: 7.6, d: 3.8, h: 3.3, color: C.woodDark });
  P.plaque(0, -6.3, '琉璃', { w: 2.4, h: 0.88, y: 3.4, bg: C.indigoDark, fg: '#f2e6c6' });
  // 灯树：一根杆上高低挂五盏
  P.post(0, -2.0, 6.2, { w: 0.22, color: C.woodDark });
  P.card(0, -1.98, [[-2.4, 0], [2.4, 0], [2.4, 0.08], [-2.4, 0.08]], plain(C.inkSoft, { felt: 1.2 }), { base: 4.6 });
  P.lantern(-2.2, -1.94, { y: 3.7, scale: 0.9, color: '#e2a04a' });
  P.lantern(-1.0, -1.94, { y: 4.0, scale: 0.85, color: C.vermilion });
  P.lantern(0.1, -1.94, { y: 4.3, scale: 1.0, color: '#e8b45c' });
  P.lantern(1.2, -1.94, { y: 4.0, scale: 0.85, color: C.vermilion });
  P.lantern(2.3, -1.94, { y: 3.7, scale: 0.9, color: '#e2a04a' });
  // 透光晶珠：一串悬珠，大小递减
  for (let i = 0; i < 7; i++) {
    const s = 0.42 - i * 0.03;
    P.card(-6.6 + i * 0.34, -0.6 + Math.sin(i * 0.9) * 0.1, P2.shape.radial(rnd, { rx: s, ry: s, lobes: 12, depth: 0.03, n: 60 }), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.rgba('#f6efd6', 0.9), P2.rgba(C.celadonPale, 0.9), 0.5); Pr.felt(0.5);
      Pr.draw(() => {
        const cx = box.x0 + box.w * 0.42, cy = box.y0 + box.h * 0.62, r = box.w * 0.3;
        const rad = g.createRadialGradient(cx, cy, 1, cx, cy, r * 2);
        rad.addColorStop(0, 'rgba(255,252,232,.95)'); rad.addColorStop(0.5, 'rgba(226,238,214,.5)'); rad.addColorStop(1, 'rgba(200,220,200,0)');
        g.fillStyle = rad; g.beginPath(); g.arc(cx, cy, r * 2, 0, 7); g.fill();
      });
    }, { base: 2.6 - i * 0.42, scale: 1 });
  }
  P.card(-7.2, 2.6, [[-0.9, 0], [0.9, 0], [0.9, 1.0], [-0.9, 1.0]], plain(C.woodDark, { felt: 1.1 }), { solid: 0.9 });  // 灯座
  P.lantern(-7.2, 2.6, { y: 1.1, scale: 1.3, color: '#e8b45c' });
  P.basket(6.8, 1.4, { scale: 1.3, color: C.bamboo });                  // 装晶珠的筐
  for (let i = 0; i < 4; i++)
    P.card(6.8 + (rnd() - 0.5) * 1.2, 1.4 + (rnd() - 0.5) * 0.6, P2.shape.radial(rnd, { rx: 0.24, ry: 0.24, lobes: 10, depth: 0.04, n: 40 }),
      plain('#eef0d8', { felt: 0.5 }), { base: 1.1 + rnd() * 0.3 });
  P.person(3.2, 1.2, { robe: C.indigo, scale: 1.0 });
  P.person(-2.6, 2.4, { robe: C.clothPale, scale: 0.96 });
};

/* 6 家用電器 —— 青瓷 / 竹編 / 木匣暖爐 */
SCENES.jiadian = (P) => {
  P.wall(0, -8.4, { w: 14, h: 4.2, color: '#e5d9bb' });
  P.shed(0, -4.2, { w: 8.2, d: 4.0, h: 3.4 });
  P.plaque(0, -6.2, '器用', { w: 2.6, h: 0.9, y: 3.5 });
  P.table(0, -2.0, { w: 5.0, h: 0.86 });                             // 长案
  const jars = [[-2.0, 0.62, C.celadon], [-0.7, 0.48, C.celadonPale], [0.6, 0.72, C.celadonDeep], [1.9, 0.55, C.celadon]];
  jars.forEach(([dx, s, col]) => P.jar(dx, -2.2, { scale: s * 2.2, color: col }));
  P.basket(-6.0, 0.4, { scale: 1.6 });                                  // 竹编大筐
  P.basket(-4.4, 1.6, { scale: 1.1 });
  P.basket(-6.6, 2.2, { scale: 0.9 });
  // 木匣暖炉：木匣 + 内嵌炉 + 微火
  P.chest(5.2, 0.4, { scale: 1.9, color: C.woodDark });
  P.censer(5.2, 0.5, { scale: 1.1, color: C.copper, fire: true });
  P.card(5.2, 0.3, [[-0.9, 0], [0.9, 0], [0.9, 0.12], [-0.9, 0.12]], plain(C.gold, { felt: 0.8 }), { base: 1.5 });   // 匣盖沿
  P.jar(7.8, 1.4, { scale: 1.5, color: C.celadonPale });
  P.person(2.6, 2.6, { robe: C.cloth, scale: 0.98 });
  P.person(-2.6, 3.2, { robe: C.indigo, bend: 1 });
};

/* 7 食品飲料 —— 酒旗招展 / 茶鐺食擔 / 果糕攤鋪 */
SCENES.shipin = (P) => {
  P.wall(0, -8.6, { w: 15, h: 4.2, color: '#e2d6b6' });
  P.shed(0, -4.2, { w: 8.0, d: 4.0, h: 3.4 });
  P.plaque(0, -6.2, '酒', { w: 1.7, h: 1.5, y: 2.4, bg: C.lacquerDark, frame: C.gold });
  P.flag(-6.6, -2.6, '酒', { h: 5.6, bw: 1.6, bg: '#efe2c2', fg: C.ink, seal: C.rouge });
  P.flag(6.8, -2.4, '茶', { h: 5.0, bw: 1.35, bg: '#e8e4cc', fg: C.inkSoft });
  // 酒瓮一排
  P.jar(-2.4, -2.0, { scale: 2.0, color: C.clay });
  P.jar(-0.6, -2.2, { scale: 1.7, color: C.clayDark });
  P.jar(1.2, -2.0, { scale: 1.9, color: C.clay });
  P.jar(2.8, -2.4, { scale: 1.5, color: C.straw });
  // 茶铛：小炉上一把执壶
  P.censer(5.0, -1.2, { scale: 1.0, color: C.iron, fire: true });
  P.jar(5.0, -1.1, { scale: 1.0, color: C.iron });
  P.card(5.0, -1.15, [[-0.34, 0], [0.34, 0], [0.22, 0.2], [-0.2, 0.2]], plain(C.ironDark, { felt: 0.9 }), { base: 1.2 });
  P.smoke(5.0, -1.2, { y: 1.9, scale: 0.55, color: '#efe7cf' });
  // 食担：扁担 + 两筐
  P.card(1.0, 3.4, [[-1.9, 0], [1.9, 0], [1.9, 0.1], [-1.9, 0.1]], plain(C.bambooDark, { felt: 1.1 }), { base: 1.6, yaw: 0.12 });
  P.basket(-0.9, 3.4, { scale: 0.95 });
  P.basket(2.9, 3.46, { scale: 0.95 });
  P.card(-0.9, 3.4, [[-0.6, 0], [0.6, 0], [0.5, 0.1], [-0.5, 0.1]], plain(C.straw, { felt: 0.9 }), { base: 1.62 });
  // 果糕摊
  P.table(-6.2, 2.6, { w: 2.8, h: 0.88 });
  for (let i = 0; i < 4; i++)
    P.card(-7.0 + i * 0.55, 2.5, P2.shape.mound(rnd, { w: 0.42, h: 0.2, lobes: 5, depth: 0.28, n: 28 }),
      plain([C.straw, '#c98a4c', C.rougePale, '#dfc07a'][i], { felt: 0.85 }), { base: 1.0 });
  P.person(3.0, 2.0, { robe: C.clothPale, scale: 0.98 });
  P.person(-4.4, 4.2, { robe: C.indigo, scale: 0.95 });
};

/* 8 紡織服飾 —— 機杼織羅 / 彩帛布幌 / 針線笸籮 */
SCENES.fangzhi = (P) => {
  P.wall(0, -8.6, { w: 15, h: 4.2, color: '#e4d8b8' });
  P.shed(0, -4.2, { w: 8.4, d: 4.0, h: 3.4 });
  P.plaque(0, -6.2, '織', { w: 1.7, h: 1.3, y: 2.5, bg: C.indigoDark });
  P.clothBanner(-5.2, -3.0, { w: 2.0, h: 3.2, y: 1.3, color: C.indigo });
  P.clothBanner(-2.9, -3.0, { w: 2.0, h: 3.6, y: 1.0, color: C.rouge });
  P.clothBanner(-0.6, -3.0, { w: 2.0, h: 2.9, y: 1.6, color: C.jade });
  P.clothBanner(1.8, -3.0, { w: 2.0, h: 3.3, y: 1.2, color: C.gold });
  // 织机：木框 + 经线 + 踏板
  P.card(4.6, -1.6, P2.fromDrawing((g) => {
    D.rect(g, -1.5, 0, 0.14, 2.5); D.rect(g, 1.36, 0, 0.14, 2.5);
    D.rect(g, -1.6, 2.28, 3.2, 0.16);
    D.rect(g, -1.6, 1.5, 3.2, 0.12);
    D.rect(g, -1.2, 0, 2.4, 0.1);
  }, { w: 3.3, h: 2.5, name: 'loom' }), (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.wood, 0.16), P2.shade(C.woodDark, -0.12), 0.5); Pr.felt(1.2);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba('#f2e9cf', 0.75); g.lineWidth = 1.2;                 // 经线
      for (let i = 0; i < 18; i++) { const x = box.x0 + box.w * (0.12 + i * 0.044); g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.2); g.lineTo(x, box.y0 + box.h * 0.86); g.stroke(); }
      g.fillStyle = P2.rgba(C.rouge, 0.55);                                        // 已织的一段
      g.fillRect(box.x0 + box.w * 0.14, box.y0 + box.h * 0.12, box.w * 0.72, box.h * 0.1);
    });
    Pr.innerShade(P2.shade(C.woodDark, -0.55), { alpha: 0.3, blurPx: 8 });
  }, { yaw: 0.05, solid: 1.6 });
  P.basket(7.6, 1.6, { scale: 1.3 });                                    // 笸箩
  for (let i = 0; i < 6; i++)
    P.card(7.4 + (rnd() - 0.5) * 1.0, 1.6 + (rnd() - 0.5) * 0.5, P2.shape.rect(0.16, 0.5),
      plain([C.rouge, C.indigo, C.gold, C.jade][i % 4], { felt: 0.8 }), { base: 1.2, yaw: rnd() });
  P.person(3.0, 0.4, { robe: C.cloth, scale: 1.0 });
  P.person(6.0, 2.8, { robe: C.indigoDark, bend: 1, scale: 0.95 });
  P.pennant(-9.4, -1.4, { h: 4.8, color: C.indigo });
};

/* 9 輕工製造 —— 竹箋紙札 / 筆硯泥塑 / 藤筐草器 */
SCENES.qinggong = (P) => {
  P.wall(0, -8.4, { w: 14, h: 4.0, color: '#e6dbba' });
  P.shed(0, -4.2, { w: 8.0, d: 3.8, h: 3.3 });
  P.plaque(0, -6.2, '紙札', { w: 2.8, h: 0.88, y: 3.4, bg: C.inkSoft });
  P.table(0, -2.0, { w: 4.6, h: 0.86 });
  P.pile(-1.4, -2.4, { n: 7, w: 1.6, d: 0.8, h: 0.7, color: C.paperW, kind: 'brick' });   // 纸札堆
  P.card(0.6, -2.3, [[-0.5, 0], [0.5, 0], [0.5, 0.12], [-0.5, 0.12]], plain(C.ink, { felt: 0.7 }), { base: 1.0 });  // 砚
  P.card(1.5, -2.2, [[-0.05, 0], [0.05, 0], [0.05, 0.62], [-0.05, 0.62]], plain(C.woodPale, { felt: 1.0 }), { base: 1.0, yaw: 0.3 });
  P.card(1.5, -2.18, [[-0.1, 0], [0.1, 0], [0.05, 0.22], [-0.05, 0.22]], plain(C.inkSoft, { felt: 1.0 }), { base: 1.6, yaw: 0.3 });
  // 泥塑小人（三只）
  for (let i = 0; i < 3; i++) {
    P.card(-4.4 + i * 0.9, 0.4 + (i % 2) * 0.3, P2.shape.radial(rnd, { rx: 0.26, ry: 0.3, lobes: 7, depth: 0.1, n: 40, stalk: { w: 0.14, base: -0.6 } }).map(([a, b]) => [a, b + 0.6]),
      plain([C.clay, C.straw, C.rougePale][i], { felt: 1.2 }), { yaw: 0.2 });
  }
  P.basket(5.6, 1.2, { scale: 1.5 });                                    // 藤筐
  P.basket(7.0, 2.2, { scale: 1.05 });
  P.basket(4.4, 2.4, { scale: 0.85 });
  P.card(7.4, -1.4, P2.shape.hill(rnd, { w: 3.2, h: 1.5, bumps: 1.4, n: 50 }), plain(C.straw, { felt: 1.3 }), { sway: 0.5 });  // 草器
  P.person(2.4, 1.8, { robe: C.clothPale, scale: 0.98 });
  P.person(-3.0, 2.6, { robe: C.indigo, bend: 1 });
};

/* 10 醫藥生物 —— 藥攤藥囊 / 藥臼 / 草藥捆 */
SCENES.yiyao = (P) => {
  P.wall(0, -8.4, { w: 14, h: 4.0, color: '#e4d9b9' });
  P.shed(0, -4.2, { w: 8.2, d: 3.8, h: 3.3 });
  P.plaque(0, -6.2, '藥', { w: 1.7, h: 1.4, y: 2.5, bg: C.ink, fg: '#f0e3c4' });
  P.flag(6.4, -2.6, '藥材', { h: 5.4, bw: 1.4, bg: '#efe6c8', fg: C.lacquer, seal: C.rouge });
  // 药柜：一面百眼抽屉
  P.card(0, -3.2, [[-3.0, 0], [3.0, 0], [3.0, 2.6], [-3.0, 2.6]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.wood, 0.1), P2.shade(C.woodDark, -0.14), 0.5); Pr.felt(1.2);
    Pr.draw(() => {
      const cols = 8, rows = 5;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const x = box.x0 + box.w * (0.03 + c * 0.12), y = box.y0 + box.h * (0.06 + r * 0.18);
        g.fillStyle = P2.rgba(P2.shade(C.wood, c % 2 ? 0.16 : 0.06), 0.95);
        g.fillRect(x, y, box.w * 0.1, box.h * 0.15);
        g.strokeStyle = P2.rgba(C.ink, 0.28); g.lineWidth = 1; g.strokeRect(x, y, box.w * 0.1, box.h * 0.15);
        g.fillStyle = P2.rgba(C.gold, 0.8);                       // 铜环
        g.beginPath(); g.arc(x + box.w * 0.05, y + box.h * 0.075, box.w * 0.008, 0, 7); g.fill();
      }
    });
    Pr.innerShade(P2.shade(C.woodDark, -0.55), { alpha: 0.3, blurPx: 9 });
  }, { solid: 3.0 });
  P.counter(0, -1.2, { w: 4.6, h: 1.1 });
  // 药臼：石臼 + 杵
  P.card(-4.6, 0.6, SHAPE.tub(), plain(C.stone, { felt: 1.4 }), { scale: 1.4, solid: 0.5 });
  P.card(-4.6, 0.62, [[-0.06, 0], [0.06, 0], [0.06, 1.1], [-0.06, 1.1]], plain(C.stoneDark, { felt: 1.2 }), { base: 1.0, yaw: 0.24 });
  // 草药捆：吊在横杆下
  P.post(-7.6, -1.4, 4.4, { w: 0.18 });
  P.post(-4.0, -1.4, 4.4, { w: 0.18 });
  P.card(-5.8, -1.38, [[-1.9, 0], [1.9, 0], [1.9, 0.09], [-1.9, 0.09]], plain(C.bambooDark, { felt: 1.2 }), { base: 4.0 });
  for (let i = 0; i < 5; i++) {
    const hx = -7.2 + i * 0.75;
    P.card(hx, -1.34, P2.shape.hill(rnd, { w: 0.9, h: 0.62, bumps: 1.2, n: 30 }),
      plain([C.jade, C.bamboo, C.mulberry, C.straw, C.jadePale][i], { felt: 1.2 }), { base: 3.2, sway: 0.3 });
  }
  P.basket(5.0, 1.4, { scale: 1.2 });                                     // 药囊筐
  for (let i = 0; i < 3; i++)
    P.card(4.6 + i * 0.55, 1.3 + (i % 2) * 0.25, P2.shape.radial(rnd, { rx: 0.3, ry: 0.34, lobes: 6, depth: 0.16, n: 40, stalk: { w: 0.12, base: -0.1 } }).map(([a, b]) => [a, b + 0.1]),
      plain(['#e8dcc0', C.rougePale, '#d8cba8'][i], { felt: 1.0 }), { base: 1.2, yaw: 0.2 });
  P.person(2.8, 1.0, { robe: C.inkSoft, scale: 1.0 });
  P.person(-1.6, 2.8, { robe: C.cloth, bend: 1, scale: 0.96 });
};

/* 11 公用事業 —— 井亭水車 / 巡火鋪 / 溝渠疏浚 */
SCENES.gongyong = (P) => {
  P.wall(0, -8.6, { w: 12, h: 3.6, color: '#e0d4b4' });
  // 井亭：四柱 + 檐 + 井台 + 辘轳
  P.post(-2.4, -3.0, 3.4, { w: 0.26 }); P.post(2.4, -3.0, 3.4, { w: 0.26 });
  P.post(-2.4, -6.0, 3.4, { w: 0.26 }); P.post(2.4, -6.0, 3.4, { w: 0.26 });
  P.eave(0, -6.2, 6.2, { h: 0.9, y: 3.3, roof: C.woodDark });
  P.eave(0, -2.9, 6.0, { h: 0.66, y: 3.2, roof: C.woodDark });
  P.plaque(0, -5.0, '井', { w: 1.5, h: 1.2, y: 2.2, bg: C.inkSoft });
  P.card(0, -4.4, [[-1.5, 0], [1.5, 0], [1.3, 0.7], [-1.3, 0.7]], stonePrint(C.stonePale), { solid: 1.2 });   // 井台
  P.card(0, -4.4, P2.shape.radial(rnd, { rx: 1.05, ry: 0.34, lobes: 10, depth: 0.05, n: 60 }), plain(C.waterDeep, { felt: 0.6 }), { base: 0.62 });  // 井水
  P.card(0, -3.6, [[-1.3, 0], [1.3, 0], [1.3, 0.11], [-1.3, 0.11]], plain(C.woodDark, { felt: 1.1 }), { base: 2.6 });  // 辘轳横轴
  P.card(0, -3.6, P2.shape.radial(rnd, { rx: 0.36, ry: 0.36, lobes: 12, depth: 0.03, n: 50 }), plain(C.wood, { felt: 1.1 }), { base: 2.6 });
  P.card(0, -3.55, [[-0.02, 0], [0.02, 0], [0.02, 1.4], [-0.02, 1.4]], plain('#efe6cb', { felt: 0.9 }), { base: 1.3 });  // 井绳
  P.card(0, -3.55, SHAPE.tub(), plain(C.woodDark, { felt: 1.1 }), { base: 1.0, scale: 0.5 });
  // 水车
  P.wheel(6.4, -2.2, { r: 2.6, color: C.wood, spokes: 10 });
  P.post(6.4, -2.2, 2.7, { w: 0.2, color: C.woodDark });
  // 沟渠疏浚：矮渠槽 + 竹耙
  P.card(-5.6, 2.4, [[-2.6, 0], [2.6, 0], [2.4, 0.4], [-2.4, 0.4]], plain(C.water, { felt: 1.0 }), { yaw: 0.1 });
  P.card(-5.6, 2.42, [[-2.4, 0], [2.4, 0], [2.2, 0.16], [-2.2, 0.16]], plain(C.waterDeep, { felt: 0.9 }), { base: 0.12, yaw: 0.1 });
  P.card(-4.0, 2.6, [[-0.05, 0], [0.05, 0], [0.05, 2.4], [-0.05, 2.4]], plain(C.bambooDark, { felt: 1.2 }), { yaw: 0.2 });
  for (let i = 0; i < 4; i++)
    P.card(-4.4 + i * 0.26, 2.6, [[-0.03, 0], [0.03, 0], [0.03, 0.55], [-0.03, 0.55]], plain(C.bamboo, { felt: 1.2 }), { base: 0.2, yaw: 0.2 });
  P.person(-3.8, 3.2, { robe: C.cloth, bend: 1, scale: 0.98, hat: 'douli' });
  P.person(2.2, 1.4, { robe: C.clothPale, scale: 0.96 });
  P.pennant(-8.6, -0.6, { h: 4.6, color: C.ember, txt: '火' });
};

/* 12 交通運輸 —— 漕船 / 騾車 / 肩輿 / 挑夫 */
SCENES.jiaotong = (P) => {
  P.wall(0, -8.8, { w: 13, h: 3.4, color: '#dfd3b3' });
  P.boat(-2.6, -1.0, { scale: 2.1, yaw: 0.28 });
  P.card(-2.6, -1.1, [[-1.2, 0], [1.2, 0], [0.9, 1.1], [-0.9, 1.1]], plain(C.straw, { felt: 1.1 }), { base: 2.4, yaw: 0.28 });  // 船篷
  P.card(-2.6, -1.0, [[-0.06, 0], [0.06, 0], [0.06, 3.4], [-0.06, 3.4]], plain(C.bambooDark, { felt: 1.1 }), { base: 1.6, yaw: 0.2 });  // 桅
  P.pennant(-2.6, -1.0, { h: 4.4, color: C.indigo });
  // 骡车：车厢 + 两轮 + 骡
  P.card(4.6, -1.4, [[-1.3, 0], [1.3, 0], [1.2, 1.5], [-1.2, 1.5]], woodPrint(C.wood, { vertical: false, knots: 1 }), { base: 0.9, solid: 1.2, yaw: 0.06 });
  P.card(4.6, -1.42, [[-1.4, 0], [1.4, 0], [1.1, 0.5], [-1.1, 0.5]], plain(C.straw, { felt: 1.1 }), { base: 2.4 });
  P.wheel(3.4, -0.6, { r: 1.05, color: C.woodDark, spokes: 8, yaw: 0.05 });
  P.wheel(5.8, -0.6, { r: 1.05, color: C.woodDark, spokes: 8, yaw: 0.05 });
  P.beast(7.4, -1.4, { len: 1.7, hgt: 1.15, horn: false, yaw: 1.1, color: '#8a7360' });
  // 肩舆（轿）：椅 + 两根长杆
  P.card(-7.6, 2.0, [[-0.75, 0], [0.75, 0], [0.7, 1.5], [-0.7, 1.5]], woodPrint(C.wood, { vertical: true }), { base: 0.7, solid: 0.7 });
  P.card(-7.6, 2.0, [[-0.95, 0], [0.95, 0], [0.7, 0.55], [-0.7, 0.55]], plain(C.straw, { felt: 1.1 }), { base: 2.2 });
  P.card(-7.6, 2.02, [[-2.4, 0], [2.4, 0], [2.4, 0.1], [-2.4, 0.1]], plain(C.woodDark, { felt: 1.1 }), { base: 0.7, yaw: 0.06 });
  // 挑夫：扁担 + 两筐
  P.card(0.6, 3.6, [[-2.2, 0], [2.2, 0], [2.2, 0.1], [-2.2, 0.1]], plain(C.bambooDark, { felt: 1.1 }), { base: 1.9, yaw: 0.1 });
  P.basket(-1.4, 3.6, { scale: 0.9 });
  P.basket(2.6, 3.66, { scale: 0.9 });
  P.person(0.6, 3.4, { robe: C.cloth, bend: 1, scale: 0.98, hat: 'douli' });
  P.person(-4.0, 3.0, { robe: C.indigo, scale: 0.94 });
};

/* 13 社會服務 —— 客店簾幌 / 瓦舍勾欄 / 牙人撮合 */
SCENES.shehui = (P) => {
  P.wall(0, -8.8, { w: 15, h: 3.8, color: '#e3d7b7' });
  // 客店门面：门洞 + 竹帘 + 幌子
  P.card(0, -4.0, [[-4.0, 0], [4.0, 0], [4.0, 3.4], [-4.0, 3.4]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade('#e8dcbc', 0.12), P2.shade('#d3c6a4', -0.1), 0.55); Pr.felt(1.0);
    Pr.draw(() => {
      g.fillStyle = P2.rgba(C.ink, 0.5);                                  // 门洞
      g.fillRect(box.x0 + box.w * 0.3, box.y0, box.w * 0.4, box.h * 0.78);
      g.strokeStyle = P2.rgba(C.straw, 0.9); g.lineWidth = Math.max(0.04, box.w * 0.008);   // 竹帘
      for (let i = 0; i < 16; i++) { const x = box.x0 + box.w * (0.31 + i * 0.024); g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.02); g.lineTo(x, box.y0 + box.h * 0.76); g.stroke(); }
    });
    Pr.innerShade('#b8a988', { alpha: 0.28, blurPx: 10 });
  }, { solid: 3.4 });
  P.plaque(0, -4.1, '客店', { w: 2.6, h: 0.86, y: 3.1 });
  P.clothBanner(5.4, -3.0, { w: 1.5, h: 2.6, y: 2.4, color: C.indigo });
  P.flag(7.8, -2.2, '宿', { h: 4.8, bw: 1.25, bg: '#efe2c2' });
  // 瓦舍勾栏：一台 + 栏杆
  P.card(-6.4, 0.2, [[-2.4, 0], [2.4, 0], [2.3, 0.9], [-2.3, 0.9]], woodPrint(C.woodDark, { vertical: false }), { solid: 2.0 });
  for (let i = 0; i < 5; i++)
    P.card(-8.4 + i * 1.0, 0.1, [[-0.07, 0], [0.07, 0], [0.07, 1.6], [-0.07, 1.6]], plain(C.vermilion, { felt: 0.9 }), { base: 0.9 });
  P.card(-6.4, 0.1, [[-2.3, 0], [2.3, 0], [2.3, 0.12], [-2.3, 0.12]], plain(C.vermilion, { felt: 0.9 }), { base: 2.4 });
  P.person(-6.4, 0.3, { robe: C.rouge, scale: 1.0 });                       // 台上说唱
  // 牙人撮合：两人对坐
  P.table(4.0, 2.6, { w: 2.0, h: 0.8 });
  P.person(2.6, 2.8, { robe: C.indigo, scale: 0.94 });
  P.person(5.4, 2.8, { robe: C.clothPale, scale: 0.94 });
  P.person(-1.6, 2.6, { robe: C.cloth, scale: 0.96 });
};

/* 14 商貿零售 —— 貨郎擔 / 市肆櫃台 / 招幡 */
SCENES.shangmao = (P) => {
  P.wall(0, -8.6, { w: 15, h: 3.8, color: '#e2d6b6' });
  P.shed(0, -4.2, { w: 9.0, d: 4.0, h: 3.4 });
  P.plaque(0, -6.2, '市肆', { w: 2.8, h: 0.88, y: 3.4 });
  P.counter(0, -1.6, { w: 5.6, h: 1.18 });
  for (let i = 0; i < 6; i++) {                                        // 柜台上的货
    P.card(-2.2 + i * 0.88, -1.7, P2.shape.mound(rnd, { w: 0.6, h: 0.34, lobes: 5, depth: 0.26, n: 30 }),
      plain([C.clay, C.celadon, C.straw, C.clothPale, C.rougePale, C.gold][i], { felt: 0.9 }), { base: 1.3 });
  }
  // 柜台后的货架
  P.rack(0, -3.4, { w: 6.2, h: 3.0, n: 4, items: 'goods' });
  // 货郎担：一副挑子 + 拨浪鼓
  P.card(-6.2, 2.4, [[-2.0, 0], [2.0, 0], [2.0, 0.1], [-2.0, 0.1]], plain(C.bambooDark, { felt: 1.1 }), { base: 1.5, yaw: 0.14 });
  P.basket(-7.6, 2.4, { scale: 1.0 });
  P.basket(-4.8, 2.4, { scale: 1.0 });
  P.chest(-7.6, 2.42, { scale: 0.8, color: C.lacquer });
  P.card(-4.8, 2.42, [[-0.5, 0], [0.5, 0], [0.44, 0.2], [-0.44, 0.2]], plain(C.rouge, { felt: 0.9 }), { base: 1.6 });
  P.person(-6.2, 2.2, { robe: C.clothPale, scale: 0.98, hat: 'douli' });
  // 招幡
  P.flag(7.6, -2.4, '貨', { h: 5.2, bw: 1.4, fg: C.lacquer });
  P.tallSign(9.0, 0.6, '雜', { h: 3.6 });
  P.person(3.6, 2.2, { robe: C.indigo, scale: 0.98 });
  P.person(2.0, 3.4, { robe: C.cloth, scale: 0.92 });
};

/* 15 美容護理 —— 妝奩粉盒 / 花鈿 / 油膏瓷瓶 */
SCENES.meirong = (P) => {
  P.wall(0, -8.6, { w: 12, h: 3.6, color: '#e9ddbe' });
  P.shed(0, -4.2, { w: 7.0, d: 3.6, h: 3.2, color: C.lacquer });
  P.plaque(0, -6.2, '妝', { w: 1.6, h: 1.3, y: 2.5, bg: C.lacquerDark, frame: C.gold });
  // 妆奁：开盖的木匣，内分格
  P.card(0, -1.6, [[-1.7, 0], [1.7, 0], [1.7, 1.0], [-1.7, 1.0]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.lacquer, 0.16), P2.shade(C.lacquerDark, -0.1), 0.5); Pr.felt(1.1);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.gold, 0.55); g.lineWidth = Math.max(0.035, box.w * 0.006);
      for (let i = 1; i < 4; i++) { const x = box.x0 + box.w * i / 4; g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.1); g.lineTo(x, box.y0 + box.h * 0.92); g.stroke(); }
      g.strokeRect(box.x0 + box.w * 0.04, box.y0 + box.h * 0.08, box.w * 0.92, box.h * 0.84);
    });
    Pr.innerShade(C.lacquerDark, { alpha: 0.3, blurPx: 8 });
  }, { solid: 1.6 });
  P.card(0, -1.62, [[-1.8, 0], [1.8, 0], [1.6, 0.16], [-1.6, 0.16]], plain(C.gold, { felt: 0.7 }), { base: 1.0 });   // 奁盖边
  // 粉盒：三只小圆盒
  for (let i = 0; i < 3; i++) {
    P.card(-1.1 + i * 1.1, -1.5, P2.shape.radial(rnd, { rx: 0.42, ry: 0.2, lobes: 12, depth: 0.03, n: 60 }), (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.celadonPale, 0.2), P2.shade(C.celadon, -0.16), 0.5); Pr.felt(0.6);
      Pr.draw(() => { g.strokeStyle = P2.rgba(C.gold, 0.7); g.lineWidth = 2; g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.5, box.w * 0.36, box.h * 0.34, 0, 0, 7); g.stroke(); });
    }, { base: 1.02 });
  }
  // 花钿：一片片小金花，摆在一块朱绒上
  P.card(0, 0.6, [[-1.2, 0], [1.2, 0], [1.2, 0.1], [-1.2, 0.1]], plain(C.rouge, { felt: 0.8 }), { yaw: 0.08 });
  for (let i = 0; i < 5; i++)
    P.card(-0.9 + i * 0.45, 0.6, P2.shape.radial(rnd, { rx: 0.16, ry: 0.16, lobes: 6, depth: 0.24, n: 40, stalk: { w: 0.06, base: -0.1 } }).map(([a, b]) => [a, b + 0.1]),
      plain(C.goldPale, { felt: 0.6 }), { base: 0.12, yaw: 0.1 });
  // 油膏瓷瓶
  P.jar(-5.2, 0.8, { scale: 1.5, color: C.celadonPale });
  P.jar(-6.8, 1.8, { scale: 1.2, color: C.celadon });
  P.jar(-4.2, 2.2, { scale: 1.1, color: C.celadonDeep });
  P.basket(5.6, 1.6, { scale: 1.1 });
  P.person(2.8, 1.2, { robe: C.rougePale, scale: 0.94 });
  P.person(-1.8, 2.4, { robe: C.clothPale, bend: 1, scale: 0.92 });
};

/* 16 電力設備 —— 雷紋古鼎 / 風輪水車 */
SCENES.dianli = (P) => {
  P.wall(0, -8.8, { w: 13, h: 3.8, color: '#ded2b2' });
  // 雷纹古鼎：三足双耳，纹样刻满
  P.censer(0, -2.0, { scale: 3.2, color: C.copper, fire: true });
  P.plaque(0, -5.2, '雷', { w: 1.6, h: 1.3, y: 2.4, bg: '#3f3a30', frame: C.copperPale });
  // 风轮：立式大风车
  P.wheel(-6.0, -2.2, { r: 2.9, color: C.wood, spokes: 12 });
  P.post(-6.0, -2.2, 3.0, { w: 0.2, color: C.woodDark });
  P.card(-6.0, -2.15, [[-0.9, 0], [0.9, 0], [0.7, 3.0], [-0.7, 3.0]], plain(C.straw, { felt: 1.1 }), { base: 2.9, sway: 0.5 });  // 风帆
  // 水车：横卧的筒车
  P.wheel(6.2, -1.6, { r: 2.3, color: C.woodDark, spokes: 10 });
  P.card(6.2, -1.55, [[-0.7, 0], [0.7, 0], [0.55, 2.4], [-0.55, 2.4]], plain(C.straw, { felt: 1.1 }), { base: 1.2, sway: 0.4 });
  // 引水的木槽
  P.card(0, 1.6, [[-3.2, 0], [3.2, 0], [3.0, 0.36], [-3.0, 0.36]], plain(C.wood, { felt: 1.1 }), { yaw: 0.06 });
  P.card(0, 1.62, [[-2.9, 0], [2.9, 0], [2.7, 0.14], [-2.7, 0.14]], plain(C.water, { felt: 0.8 }), { base: 0.16, yaw: 0.06 });
  P.person(3.0, 2.6, { robe: C.indigo, scale: 0.96 });
  P.person(-3.2, 2.8, { robe: C.cloth, bend: 1, scale: 0.94 });
};

/* 17 國防軍工 —— 甲仗弓矢 / 兵械工坊 / 旌旗 */
SCENES.guofang = (P) => {
  P.wall(0, -8.8, { w: 14, h: 3.8, color: '#d9cdae' });
  P.shed(0, -4.4, { w: 7.6, d: 3.6, h: 3.2 });
  P.plaque(0, -6.2, '兵械', { w: 2.8, h: 0.86, y: 3.2, bg: '#3a342a', frame: C.copperPale });
  // 甲仗：一副挂起来的铠甲
  P.card(-2.2, -2.2, P2.roughen(P2.fromDrawing((g) => {
    D.poly(g, [[-0.55, 1.5], [0.55, 1.5], [0.62, 2.5], [0.3, 2.9], [-0.3, 2.9], [-0.62, 2.5]]);   // 胸甲
    D.poly(g, [[-0.55, 1.5], [0.55, 1.5], [0.5, 1.2], [-0.5, 1.2]]);                                // 腰甲
    D.rect(g, -0.72, 1.0, 0.34, 0.9); D.rect(g, 0.38, 1.0, 0.34, 0.9);                              // 臂
    D.ell(g, 0, 3.05, 0.26, 0.28);                                                                  // 兜鍪
    D.poly(g, [[-0.3, 3.14], [0.3, 3.14], [0.22, 3.34], [-0.22, 3.34]]);
  }, { w: 1.6, h: 3.4, name: 'armor' }), rnd, { amp: 0.012 }), (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.iron, 0.14), P2.shade(C.ironDark, -0.16), 0.5); Pr.felt(0.9);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.copperPale, 0.55); g.lineWidth = Math.max(0.035, box.w * 0.008);      // 甲片
      for (let r = 0; r < 6; r++) { const y = box.y0 + box.h * (0.36 + r * 0.09); g.beginPath(); g.moveTo(box.x0 + box.w * 0.3, y); g.lineTo(box.x0 + box.w * 0.7, y); g.stroke(); }
      g.fillStyle = P2.rgba(C.rouge, 0.7);                                                            // 红缨
      g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.95, box.w * 0.1, box.h * 0.05, 0, 0, 7); g.fill();
    });
    Pr.innerShade(C.ironDark, { alpha: 0.34, blurPx: 8 });
  }, { solid: 0.8 });
  P.post(-2.2, -2.2, 3.6, { w: 0.2 });                                  // 甲架
  P.rack(2.2, -2.0, { w: 4.0, h: 3.0, n: 3, items: 'bow' });
  // 兵械工坊：砧 + 锤
  P.card(5.6, 0.4, [[-0.6, 0], [0.6, 0], [0.5, 0.7], [-0.5, 0.7]], metalPrint(C.ironDark, { rim: false }), { solid: 0.6 });
  P.person(5.0, 1.4, { robe: C.cloth, bend: 1, scale: 1.0 });
  P.pennant(-7.4, -0.8, { h: 5.2, color: C.rouge });
  P.pennant(7.8, -1.2, { h: 4.8, color: C.vermilion });
  P.pennant(-6.2, 1.8, { h: 4.4, color: C.rouge });
  P.person(0.6, 1.6, { robe: C.inkSoft, scale: 1.02 });
  P.person(-5.0, 2.6, { robe: C.clothPale, scale: 0.94 });
};

/* 18 計算機 —— 算籌 / 算盤 / 簡冊堆卷 */
SCENES.jisuanji = (P) => {
  P.wall(0, -8.6, { w: 13, h: 3.6, color: '#e5d9b9' });
  P.shed(0, -4.2, { w: 7.6, d: 3.6, h: 3.2 });
  P.plaque(0, -6.2, '算', { w: 1.6, h: 1.3, y: 2.4, bg: C.inkSoft });
  P.table(0, -1.8, { w: 5.2, h: 0.86 });
  // 算盘：框 + 梁 + 珠（两档）
  P.card(0, -2.0, [[-1.9, 0], [1.9, 0], [1.9, 0.12], [-1.9, 0.12]], woodPrint(C.woodDark, { vertical: false }), { base: 1.0 });
  P.card(0, -1.95, [[-1.7, 0], [1.7, 0], [1.7, 0.1], [-1.7, 0.1]], plain(C.wood, { felt: 1.1 }), { base: 1.6 });
  for (let i = 0; i < 11; i++) {                                       // 上下珠
    P.card(-1.55 + i * 0.31, -1.98, P2.shape.radial(rnd, { rx: 0.12, ry: 0.1, lobes: 10, depth: 0.03, n: 30 }), plain(C.woodPale, { felt: 0.8 }), { base: 1.24 });
    P.card(-1.55 + i * 0.31, -1.98, P2.shape.radial(rnd, { rx: 0.12, ry: 0.1, lobes: 10, depth: 0.03, n: 30 }), plain(C.woodPale, { felt: 0.8 }), { base: 1.72 });
  }
  // 算筹：一排细竹签，横竖成阵
  P.card(-4.6, 0.4, [[-1.1, 0], [1.1, 0], [1.1, 0.09], [-1.1, 0.09]], plain(C.inkSoft, { felt: 0.9 }), { yaw: 0.1 });
  for (let i = 0; i < 9; i++)
    P.card(-5.5 + i * 0.22, 0.4 + (i % 3) * 0.08, [[-0.022, 0], [0.022, 0], [0.022, 0.62], [-0.022, 0.62]], plain(C.bamboo, { felt: 1.0 }), { base: 0.1, yaw: 0.1 });
  // 简册堆卷：成捆的竹简
  for (let k = 0; k < 3; k++) {
    P.card(4.8, 0.2 + k * 0.5, [[-1.3, 0], [1.3, 0], [1.3, 0.34], [-1.3, 0.34]], (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.bamboo, 0.16), P2.shade(C.bambooDark, -0.14), 0.5); Pr.felt(1.2);
      Pr.draw(() => {
        for (let i = 0; i < 26; i++) { const x = box.x0 + box.w * (0.02 + i * 0.037); g.strokeStyle = P2.rgba(P2.shade(C.bamboo, -0.4), 0.4); g.lineWidth = 1; g.beginPath(); g.moveTo(x, box.y0); g.lineTo(x, box.y1); g.stroke(); }
        g.fillStyle = P2.rgba(C.ink, 0.45);                                  // 编绳
        g.fillRect(box.x0 + box.w * 0.1, box.y0, box.w * 0.03, box.h);
        g.fillRect(box.x0 + box.w * 0.84, box.y0, box.w * 0.03, box.h);
      });
    }, { base: 0.1 + k * 0.36, yaw: 0.06 });
  }
  P.person(-1.8, 0.8, { robe: C.indigo, scale: 0.98 });
  P.person(2.6, 1.4, { robe: C.cloth, bend: 1, scale: 0.94 });
};

/* 19 傳媒 —— 雕版書版 / 畫卷 / 說書醒木 */
SCENES.chuanmei = (P) => {
  P.wall(0, -8.6, { w: 14, h: 3.6, color: '#e6dab9' });
  P.shed(0, -4.2, { w: 8.0, d: 3.8, h: 3.3 });
  P.plaque(0, -6.2, '書坊', { w: 2.8, h: 0.86, y: 3.3 });
  // 雕版：一摞书版，最上面一块刻满反字格
  for (let k = 0; k < 4; k++)
    P.card(-2.6, -1.6 + k * 0.24, [[-1.6, 0], [1.6, 0], [1.6, 0.22], [-1.6, 0.22]], (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.wood, 0.16), P2.shade(C.woodDark, -0.12), 0.5); Pr.felt(1.2);
      if (k === 3) Pr.draw(() => {                                        // 刻字格
        g.strokeStyle = P2.rgba(C.ink, 0.5); g.lineWidth = 1.2;
        for (let c = 0; c < 12; c++) { const x = box.x0 + box.w * (0.06 + c * 0.077); g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.15); g.lineTo(x, box.y0 + box.h * 0.85); g.stroke(); }
        for (let c = 0; c < 3; c++) { const y = box.y0 + box.h * (0.2 + c * 0.28); g.beginPath(); g.moveTo(box.x0 + box.w * 0.05, y); g.lineTo(box.x1 - box.w * 0.05, y); g.stroke(); }
      });
      Pr.innerShade(C.woodDark, { alpha: 0.26, blurPx: 6 });
    }, { base: 0.05 * k, yaw: 0.04 });
  // 画卷：一幅展开的横卷，挂在墙上
  P.card(3.0, -5.2, [[-3.4, 0], [3.4, 0], [3.4, 2.0], [-3.4, 2.0]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade('#f0e6c8', 0.1), P2.shade('#ded0ab', -0.08), 0.5); Pr.felt(0.8);
    Pr.draw(() => {
      g.fillStyle = P2.rgba(C.jade, 0.55);                                  // 远山
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.06, box.y0 + box.h * 0.42);
      g.quadraticCurveTo(box.x0 + box.w * 0.25, box.y0 + box.h * 0.68, box.x0 + box.w * 0.42, box.y0 + box.h * 0.44);
      g.quadraticCurveTo(box.x0 + box.w * 0.6, box.y0 + box.h * 0.7, box.x0 + box.w * 0.78, box.y0 + box.h * 0.46);
      g.lineTo(box.x0 + box.w * 0.94, box.y0 + box.h * 0.42); g.lineTo(box.x0 + box.w * 0.94, box.y0 + box.h * 0.14); g.lineTo(box.x0 + box.w * 0.06, box.y0 + box.h * 0.14); g.closePath(); g.fill();
      g.strokeStyle = P2.rgba(C.ink, 0.4); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.1, box.y0 + box.h * 0.86); g.lineTo(box.x1 - box.w * 0.1, box.y0 + box.h * 0.86); g.stroke();
    });
  }, { base: 1.0 });
  P.card(3.0, -5.15, [[-3.6, 0], [3.6, 0], [3.6, 0.12], [-3.6, 0.12]], plain(C.woodDark, { felt: 1.1 }), { base: 3.0 });   // 卷轴天杆
  P.card(3.0, -5.15, [[-3.6, 0], [3.6, 0], [3.6, 0.12], [-3.6, 0.12]], plain(C.woodDark, { felt: 1.1 }), { base: 0.9 });   // 地杆
  // 说书：一案一醒木一扇
  P.table(-4.6, 1.6, { w: 2.4, h: 0.86 });
  P.card(-4.6, 1.6, [[-0.22, 0], [0.22, 0], [0.22, 0.16], [-0.22, 0.16]], plain(C.woodDark, { felt: 1.0 }), { base: 0.98 });   // 醒木
  P.person(-4.2, 0.6, { robe: C.rouge, scale: 1.02 });
  P.person(-1.0, 2.4, { robe: C.cloth, scale: 0.94 });
  P.person(1.6, 3.0, { robe: C.indigo, scale: 0.94 });
};

/* 20 通信 —— 驛旗 / 傳信竹筒 / 煙烽 */
SCENES.tongxin = (P) => {
  P.wall(0, -8.8, { w: 12, h: 3.2, color: '#dbcfaf' });
  // 驿亭：一亭一旗
  P.post(-3.0, -3.0, 3.4, { w: 0.24 }); P.post(1.0, -3.0, 3.4, { w: 0.24 });
  P.post(-3.0, -6.0, 3.4, { w: 0.24 }); P.post(1.0, -6.0, 3.4, { w: 0.24 });
  P.eave(-1.0, -6.2, 5.4, { h: 0.86, y: 3.3 });
  P.eave(-1.0, -2.9, 5.2, { h: 0.6, y: 3.2 });
  P.plaque(-1.0, -5.0, '驛', { w: 1.5, h: 1.15, y: 2.2, bg: C.inkSoft });
  P.flag(-1.0, -4.6, '驛', { h: 6.4, bw: 1.5, bg: C.indigo, fg: '#f2e6c6', seal: C.gold });
  // 传信竹筒：架上插满
  P.rack(5.2, -2.0, { w: 3.6, h: 2.6, n: 2, items: 'goods' });
  for (let i = 0; i < 7; i++)
    P.card(3.9 + i * 0.42, -1.6 + (i % 2) * 0.3, [[-0.11, 0], [0.11, 0], [0.11, 0.9], [-0.11, 0.9]], (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.bamboo, 0.18), P2.shade(C.bambooDark, -0.16), 0.5); Pr.felt(1.1);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(C.ink, 0.5); g.fillRect(box.x0, box.y0 + box.h * 0.44, box.w, box.h * 0.06);   // 封泥
        g.fillStyle = P2.rgba(C.rouge, 0.8); g.fillRect(box.x0 + box.w * 0.2, box.y0 + box.h * 0.44, box.w * 0.6, box.h * 0.06);
      });
    }, { base: 0.1, yaw: 0.1 });
  // 烽燧：一座方台 + 烟
  P.card(-6.6, 0.6, [[-1.4, 0], [1.4, 0], [1.25, 2.2], [-1.25, 2.2]], stonePrint(C.stone), { solid: 1.4 });
  P.card(-6.6, 0.62, [[-1.5, 0], [1.5, 0], [1.4, 0.3], [-1.4, 0.3]], plain(C.stoneDark, { felt: 1.3 }), { base: 2.2 });
  P.smoke(-6.6, 0.6, { y: 3.2, scale: 1.4, color: '#e4dbc0' });
  P.person(1.6, 1.2, { robe: C.cloth, scale: 0.98 });
  P.person(-2.2, 1.8, { robe: C.indigo, scale: 0.96 });
};

/* 21 非銀金融 —— 質庫當鋪 / 交引鈔版 / 銀兌秤 */
SCENES.feiyin = (P) => {
  P.wall(0, -8.8, { w: 14, h: 4.2, color: '#e2d6b6' });
  // 当铺：高柜台（要仰视）+ 巨大「當」字
  P.card(0, -3.2, [[-4.2, 0], [4.2, 0], [4.2, 3.0], [-4.2, 3.0]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade('#d8c9a6', 0.1), P2.shade('#b8a884', -0.12), 0.55); Pr.felt(1.15);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.ink, 0.3); g.lineWidth = 1.4;
      for (let i = 1; i < 6; i++) { const y = box.y0 + box.h * i / 6; g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke(); }
    });
    Pr.innerShade('#8f7f5f', { alpha: 0.3, blurPx: 10 });
  }, { solid: 3.6 });
  P.card(0, -3.1, [[-1.5, 0], [1.5, 0], [1.5, 2.2], [-1.5, 2.2]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.lacquerDark, 0.1), P2.shade('#3a1a14', -0.1), 0.5);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.gold, 0.6); g.lineWidth = Math.max(0.05, box.w * 0.02);
      g.strokeRect(box.x0 + box.w * 0.1, box.y0 + box.h * 0.1, box.w * 0.8, box.h * 0.8);
    });
    write(Pr, '當', { color: '#f3e5c2', size: 0.56, y: 0.52 });
    Pr.innerShade('#2a120e', { alpha: 0.28, blurPx: 8 });
  }, { base: 0.6 });
  P.counter(0, -0.4, { w: 6.6, h: 1.7, color: C.woodDark });           // 高柜台
  P.plaque(0, -3.3, '質庫', { w: 2.8, h: 0.9, y: 3.4, bg: C.lacquerDark, frame: C.gold });
  // 交引钞版：一块铜版 + 印出的纸
  P.card(4.8, 0.6, [[-1.0, 0], [1.0, 0], [1.0, 0.1], [-1.0, 0.1]], metalPrint(C.copper), { yaw: 0.1 });
  P.card(4.8, 0.62, [[-0.8, 0], [0.8, 0], [0.8, 0.55], [-0.8, 0.55]], sheetPrint(5, { bg: '#efe4c4' }), { base: 0.1, yaw: 0.1 });
  // 银兑秤：一个天平等臂
  P.card(-6.0, 0.8, [[-0.05, 0], [0.05, 0], [0.05, 1.6], [-0.05, 1.6]], plain(C.woodDark, { felt: 1.0 }), { base: 0.1 });
  P.card(-6.0, 0.8, [[-1.2, 0], [1.2, 0], [1.2, 0.07], [-1.2, 0.07]], plain(C.wood, { felt: 1.0 }), { base: 1.7 });
  P.card(-7.2, 0.8, [[-0.02, 0], [0.02, 0], [0.02, 0.6], [-0.02, 0.6]], plain(C.inkSoft, { felt: 0.9 }), { base: 1.1 });
  P.bowl(-7.2, 0.8, { scale: 0.6, color: C.gold });
  P.bowl(-4.8, 0.8, { scale: 0.6, color: C.silver });
  P.person(2.6, 1.4, { robe: C.inkSoft, scale: 1.0 });
  P.person(-2.8, 1.6, { robe: C.indigo, scale: 0.96 });
};

/* 22 銀行 —— 櫃坊錢窖 / 金銀鋌 / 錢串 */
SCENES.yinhang = (P) => {
  P.wall(0, -8.6, { w: 13, h: 3.8, color: '#e0d4b4' });
  P.shed(0, -4.2, { w: 7.2, d: 3.6, h: 3.2, color: C.woodDark });
  P.plaque(0, -6.2, '櫃坊', { w: 2.8, h: 0.88, y: 3.3, bg: C.lacquerDark, frame: C.gold });
  // 钱窖口：一方石框 + 黑暗的洞口
  P.card(0, -6.4, [[-1.8, 0], [1.8, 0], [1.8, 0.4], [-1.8, 0.4]], stonePrint(C.stone), { solid: 1.6 });
  P.card(0, -6.35, [[-1.4, 0], [1.4, 0], [1.4, 0.24], [-1.4, 0.24]], plain('#231c16', { felt: 0.8, tons: 0.05 }), { base: 0.4 });
  // 金锭银锭：一堆元宝
  for (let i = 0; i < 9; i++) {
    const gx = -2.0 + (i % 3) * 1.5, gz = 1.2 + Math.floor(i / 3) * 0.7;
    P.card(gx, gz, P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-0.6, 0], [0.6, 0], [0.44, 0.26], [0.18, 0.4], [-0.18, 0.4], [-0.44, 0.26]]);
    }, { w: 1.2, h: 0.42, name: 'ingot' }), rnd, { amp: 0.008 }), (Pr) => {
      const { box, g } = Pr;
      const col = i % 3 === 0 ? C.gold : C.silver;
      Pr.gradient(P2.shade(col, 0.34), P2.shade(col, -0.22), 0.45); Pr.felt(0.6);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(P2.shade(col, 0.5), 0.5);
        g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.62, box.w * 0.2, box.h * 0.1, 0, 0, 7); g.fill();
      });
      Pr.innerShade(P2.shade(col, -0.55), { alpha: 0.28, blurPx: 7 });
    }, { yaw: rnd() * 0.25 - 0.12, solid: 0.5 });
  }
  // 钱串：一串铜钱挂在架上
  P.post(5.4, -1.6, 3.6, { w: 0.2 });
  P.post(7.0, -1.6, 3.6, { w: 0.2 });
  P.card(6.2, -1.58, [[-1.1, 0], [1.1, 0], [1.1, 0.09], [-1.1, 0.09]], plain(C.bambooDark, { felt: 1.1 }), { base: 3.3 });
  for (let k = 0; k < 3; k++) {
    const cx0 = 5.5 + k * 0.72;
    for (let i = 0; i < 9; i++)
      P.card(cx0, -1.55, P2.shape.radial(rnd, { rx: 0.16, ry: 0.16, lobes: 16, depth: 0.02, n: 40 }), (Pr) => {
        const { box, g } = Pr;
        Pr.gradient(P2.shade(C.copper, 0.24), P2.shade(C.copper, -0.24), 0.5); Pr.felt(0.6);
        Pr.draw(() => { g.fillStyle = 'rgba(30,22,14,.55)'; g.fillRect(box.x0 + box.w * 0.42, box.y0 + box.h * 0.42, box.w * 0.16, box.h * 0.16); });
      }, { base: 3.2 - i * 0.26 });
  }
  P.person(-4.8, 1.4, { robe: C.cloth, bend: 1, scale: 1.0 });
  P.person(3.2, 1.2, { robe: C.inkSoft, scale: 0.96 });
};

/* 23 房地產 —— 屋契卷冊 / 宅牙榜文 / 木構房架 */
SCENES.fangdichan = (P) => {
  P.wall(0, -8.8, { w: 14, h: 3.4, color: '#e1d5b5' });
  // 木构房架：三开间梁柱，未覆瓦
  const bx = [-4.6, -1.5, 1.5, 4.6];
  bx.forEach((x) => P.post(x, -2.6, 3.6, { w: 0.26 }));
  P.card(0, -2.6, [[-5.4, 0], [5.4, 0], [5.4, 0.18], [-5.4, 0.18]], woodPrint(C.wood, { vertical: false }), { base: 3.5 });
  P.card(0, -2.6, [[-4.8, 0], [4.8, 0], [4.8, 0.14], [-4.8, 0.14]], plain(C.woodDark, { felt: 1.1 }), { base: 3.0 });
  for (let i = 0; i < 6; i++)                                          // 椽条
    P.card(-4.0 + i * 1.6, -2.6, [[-0.06, 0], [0.06, 0], [0.06, 0.5], [-0.06, 0.5]], plain(C.woodDark, { felt: 1.1 }), { base: 3.68 });
  P.plaque(0, -4.4, '木作', { w: 2.6, h: 0.82, y: 2.4 });
  // 榜文墙：三张宅牙告示
  P.card(-6.6, 1.0, [[-1.8, 0], [1.8, 0], [1.8, 2.6], [-1.8, 2.6]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient('#e6dcc0', '#cdc19f', 0.55); Pr.felt(0.9);
    Pr.draw(() => { g.strokeStyle = P2.rgba(C.ink, 0.25); g.lineWidth = 1.2; for (let i = 1; i < 5; i++) { const y = box.y0 + box.h * i / 5; g.beginPath(); g.moveTo(box.x0, y); g.lineTo(box.x1, y); g.stroke(); } });
  }, { solid: 1.6 });
  for (let i = 0; i < 3; i++)
    P.card(-7.2 + i * 1.2, 0.95, [[-0.46, 0], [0.46, 0], [0.46, 1.3], [-0.46, 1.3]], sheetPrint(4), { base: 0.5 + (i % 2) * 0.3, yaw: 0.06 });
  // 屋契卷册：一叠卷轴
  P.card(4.6, 1.2, [[-1.4, 0], [1.4, 0], [1.4, 0.3], [-1.4, 0.3]], plain(C.woodDark, { felt: 1.1 }), { yaw: 0.08 });
  for (let k = 0; k < 3; k++) {
    P.card(4.6, 1.2 + k * 0.42, P2.shape.radial(rnd, { rx: 0.3, ry: 0.3, lobes: 18, depth: 0.02, n: 60 }), plain('#f0e6c8', { felt: 0.9 }), { base: 0.3 + k * 0.06, yaw: 0.08 });
    P.card(5.9, 1.2 + k * 0.42, P2.shape.radial(rnd, { rx: 0.3, ry: 0.3, lobes: 18, depth: 0.02, n: 60 }), plain('#f0e6c8', { felt: 0.9 }), { base: 0.3 + k * 0.06, yaw: 0.08 });
  }
  P.person(2.4, 1.6, { robe: C.indigo, scale: 1.0 });
  P.person(-2.2, 1.8, { robe: C.clothPale, scale: 0.94 });
  P.person(-8.6, 2.2, { robe: C.cloth, scale: 0.92 });
};

/* 24 建築材料 —— 磚瓦坯堆 / 石灰窯 / 條石 */
SCENES.jiancai = (P) => {
  P.wall(0, -8.8, { w: 12, h: 3.0, color: '#d8cbab' });
  P.pile(-4.6, -2.0, { n: 11, w: 4.4, d: 2.6, h: 1.6, color: C.clay, kind: 'brick' });     // 砖瓦坯堆
  P.pile(-4.6, -2.2, { n: 5, w: 3.4, d: 1.8, h: 2.2, color: C.clayDark, kind: 'brick' });
  // 石灰窑：圆窑 + 烟
  P.card(2.0, -2.0, P2.shape.radial(rnd, { rx: 2.3, ry: 2.6, lobes: 9, depth: 0.1, n: 80, stalk: { w: 3.4, base: -0.1 } }).map(([a, b]) => [a, b + 0.1]), (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade('#cfc5aa', 0.14), P2.shade('#9c9078', -0.16), 0.55); Pr.felt(1.3);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba('#6f6550', 0.35); g.lineWidth = 2;                  // 砌石缝
      for (let i = 1; i < 7; i++) { const y = box.y0 + box.h * i / 7; g.beginPath(); g.moveTo(box.x0 + box.w * 0.14, y); g.lineTo(box.x1 - box.w * 0.14, y); g.stroke(); }
      g.fillStyle = P2.rgba('#2b241c', 0.7); g.beginPath(); g.ellipse(box.x0 + box.w * 0.5, box.y0 + box.h * 0.08, box.w * 0.13, box.h * 0.04, 0, 0, 7); g.fill();
    });
    Pr.innerShade('#5f5544', { alpha: 0.32, blurPx: 10 });
  }, { solid: 1.8 });
  P.smoke(2.0, -2.0, { y: 2.9, scale: 1.2 });
  P.pile(6.6, 0.4, { n: 6, w: 3.0, d: 1.6, h: 0.9, color: C.stone, kind: 'brick' });        // 条石
  P.card(6.6, 0.42, [[-1.6, 0], [1.6, 0], [1.6, 0.28], [-1.6, 0.28]], stonePrint(C.stonePale), { base: 0.9, yaw: 0.04 });
  P.person(-1.4, 1.8, { robe: C.cloth, bend: 1, scale: 1.0 });
  P.person(4.8, 2.2, { robe: C.indigo, scale: 0.94 });
  P.tallSign(-8.4, 1.2, '磚', { h: 3.4 });
};

/* 25 建築裝飾 —— 斗拱彩繪 / 雕花窗欞 / 灰塑 */
SCENES.jianzhuang = (P) => {
  P.wall(0, -8.8, { w: 13, h: 3.6, color: '#e6daba' });
  // 斗拱：一层层叠出来的木块（纸艺最能表现的构造）
  P.post(-3.2, -3.0, 4.2, { w: 0.3 });
  P.post(3.2, -3.0, 4.2, { w: 0.3 });
  for (let lv = 0; lv < 4; lv++) {
    const w = 5.0 + lv * 1.1, y = 3.0 + lv * 0.36;
    P.card(0, -3.0, [[-w / 2, 0], [w / 2, 0], [w / 2, 0.3], [-w / 2, 0.3]], (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(C.vermilion, 0.18), P2.shade(C.rouge, -0.16), 0.5); Pr.felt(1.0);
      Pr.draw(() => {
        g.fillStyle = P2.rgba(C.gold, 0.55);                                       // 彩画
        for (let i = 0; i < 7; i++) g.fillRect(box.x0 + box.w * (0.04 + i * 0.135), box.y0 + box.h * 0.22, box.w * 0.05, box.h * 0.56);
        g.fillStyle = P2.rgba(C.celadonPale, 0.4);
        for (let i = 0; i < 7; i++) g.fillRect(box.x0 + box.w * (0.1 + i * 0.135), box.y0 + box.h * 0.36, box.w * 0.03, box.h * 0.28);
      });
      Pr.innerShade(C.rouge, { alpha: 0.26, blurPx: 7 });
    }, { base: y });
  }
  P.plaque(0, -5.2, '斗拱', { w: 2.6, h: 0.82, y: 1.9, bg: C.lacquerDark, frame: C.gold });
  // 雕花窗棂：一格冰裂纹
  P.card(-6.4, 0.8, [[-1.6, 0], [1.6, 0], [1.6, 2.6], [-1.6, 2.6]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade(C.woodDark, 0.12), P2.shade(C.woodDark, -0.2), 0.5); Pr.felt(1.1);
    Pr.draw(() => {
      g.strokeStyle = P2.rgba(C.woodPale, 0.85); g.lineWidth = Math.max(0.05, box.w * 0.018);
      g.strokeRect(box.x0 + box.w * 0.06, box.y0 + box.h * 0.06, box.w * 0.88, box.h * 0.88);
      for (let i = 0; i < 4; i++) {                                            // 步步锦格心
        const y = box.y0 + box.h * (0.18 + i * 0.2);
        g.beginPath(); g.moveTo(box.x0 + box.w * 0.12, y); g.lineTo(box.x1 - box.w * 0.12, y); g.stroke();
        const x = box.x0 + box.w * (0.24 + i * 0.16);
        g.beginPath(); g.moveTo(x, box.y0 + box.h * 0.12); g.lineTo(x, box.y1 - box.h * 0.12); g.stroke();
      }
    });
    Pr.innerShade(C.woodDark, { alpha: 0.3, blurPx: 8 });
  }, { solid: 1.6 });
  P.card(6.4, 0.8, [[-1.4, 0], [1.4, 0], [1.3, 2.2], [-1.3, 2.2]], (Pr) => {   // 灰塑：一朵浮雕花
    const { box, g } = Pr;
    Pr.gradient('#d8cdb2', '#b5a98e', 0.5); Pr.felt(1.2);
    Pr.draw(() => {
      const cx = box.x0 + box.w * 0.5, cy = box.y0 + box.h * 0.55;
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * 6.283;
        g.fillStyle = P2.rgba('#e8dfc6', 0.92);
        g.beginPath(); g.ellipse(cx + Math.cos(a) * box.w * 0.2, cy + Math.sin(a) * box.h * 0.16, box.w * 0.1, box.h * 0.07, a, 0, 7); g.fill();
      }
      g.fillStyle = P2.rgba('#b09c78', 0.9); g.beginPath(); g.arc(cx, cy, box.w * 0.08, 0, 7); g.fill();
    });
    Pr.innerShade('#8d8168', { alpha: 0.3, blurPx: 8 });
  }, { solid: 1.3 });
  P.person(-1.8, 2.0, { robe: C.cloth, scale: 1.0 });
  P.person(2.0, 2.4, { robe: C.indigo, bend: 1, scale: 0.94 });
};

/* 26 石油石化 —— 猛火油盞 / 地脈流膏 */
SCENES.shiyou = (P) => {
  P.wall(0, -8.8, { w: 11, h: 3.0, color: '#cfc3a2' });
  // 地脉流膏：地面一道黑亮的渗流
  P.card(-1.0, 1.0, [[-4.6, 0], [4.6, 0], [4.0, 1.4], [-3.4, 1.2]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient('#3b332b', '#16120e', 0.5); Pr.felt(1.1);
    Pr.draw(() => {
      g.strokeStyle = 'rgba(150,140,110,.35)'; g.lineWidth = 2;                 // 油光
      for (let i = 0; i < 6; i++) { const y = box.y0 + box.h * (0.2 + i * 0.13); g.beginPath(); g.moveTo(box.x0 + box.w * 0.1, y); g.quadraticCurveTo(box.x0 + box.w * 0.5, y - box.h * 0.06, box.x1 - box.w * 0.1, y); g.stroke(); }
    });
  }, { yaw: 0.06, solid: 0 });
  // 竹管引油：一根斜管从地下引到桶里
  P.card(-4.4, -0.4, [[-0.07, 0], [0.07, 0], [0.07, 4.2], [-0.07, 4.2]], bambooPrint(C.bambooDark, { joints: 6 }), { yaw: 0.24 });
  P.card(-3.0, -0.5, [[-0.07, 0], [0.07, 0], [0.07, 3.2], [-0.07, 3.2]], bambooPrint(C.bambooDark, { joints: 5 }), { yaw: 0.1 });
  P.tub(-2.6, 1.4, { scale: 1.6, color: C.woodDark });
  P.card(-2.6, 1.42, P2.shape.radial(rnd, { rx: 0.72, ry: 0.22, lobes: 12, depth: 0.03, n: 50 }), plain('#241d16', { felt: 0.7, tons: 0.05 }), { base: 1.05 });
  // 猛火油盏：三只油盏，长焰
  for (let i = 0; i < 3; i++) {
    P.card(1.6 + i * 1.5, 0.4 + (i % 2) * 0.5, SHAPE.bowl(), metalPrint(C.copper, { rim: true }), { scale: 0.9, yaw: 0.1 });
    const h = P.card(1.6 + i * 1.5, 0.4 + (i % 2) * 0.5, P2.shape.radial(rnd, { rx: 0.16, ry: 0.5, lobes: 6, depth: 0.24, n: 40, stalk: { w: 0.1, base: -0.2 } }).map(([a, b]) => [a, b + 0.2]), (Pr) => {
      const { box } = Pr;
      Pr.gradient(P2.rgba('#ffe6a0', 0.95), P2.rgba(C.ember, 0.9), 0.4); Pr.felt(0.6);
      Pr.innerShade('#c24a20', { alpha: 0.3, blurPx: 6 });
    }, { base: 1.0, sway: 0.6 });
    P.glowing(h.group);
  }
  P.plaque(0, -5.0, '猛火油', { w: 3.2, h: 0.82, y: 2.2, bg: '#2a2018', frame: C.copperPale });
  P.person(-0.6, 2.6, { robe: C.inkSoft, scale: 1.0 });
  P.person(4.4, 2.2, { robe: C.cloth, bend: 1, scale: 0.94 });
};

/* 27 煤炭 —— 炭堆 / 炭爐 / 運炭驢馱 */
SCENES.meitan = (P) => {
  P.wall(0, -8.8, { w: 12, h: 3.0, color: '#d5c8a8' });
  P.pile(-2.0, -1.6, { n: 14, w: 5.0, d: 3.0, h: 2.2, color: C.coal, kind: 'lump' });
  P.pile(3.4, -1.0, { n: 8, w: 3.0, d: 2.0, h: 1.4, color: P2.shade(C.coal, 0.14), kind: 'lump' });
  // 炭炉：一口大火盆
  P.censer(-5.6, 1.0, { scale: 1.7, color: C.ironDark, fire: true });
  P.smoke(-5.6, 1.0, { y: 2.4, scale: 0.9, color: '#ded5bd' });
  P.plaque(0, -5.4, '炭', { w: 1.5, h: 1.2, y: 2.6, bg: '#2f2a24' });
  // 运炭驴驮：驴 + 两筐炭
  P.beast(6.2, 2.0, { len: 1.6, hgt: 1.1, horn: false, yaw: 1.15, color: '#8a7a68' });
  P.basket(5.4, 2.0, { scale: 0.85 });
  P.basket(7.0, 2.0, { scale: 0.85 });
  P.card(5.4, 1.98, P2.shape.mound(rnd, { w: 0.7, h: 0.34, lobes: 5, depth: 0.3, n: 30 }), plain(C.coal, { felt: 1.3 }), { base: 0.7 });
  P.card(7.0, 1.98, P2.shape.mound(rnd, { w: 0.7, h: 0.34, lobes: 5, depth: 0.3, n: 30 }), plain(C.coal, { felt: 1.3 }), { base: 0.7 });
  P.person(4.2, 2.6, { robe: C.cloth, scale: 0.96, hat: 'douli' });
  P.person(-3.6, 2.4, { robe: C.clothPale, bend: 1, scale: 0.94 });
};

/* 28 環保 —— 淘渠竹耙 / 糞車 / 灑水清道 */
SCENES.huanbao = (P) => {
  P.wall(0, -8.8, { w: 12, h: 2.8, color: '#dad0b2' });
  // 明渠：一道横贯的石砌沟
  P.card(0, 0.6, [[-6.4, 0], [6.4, 0], [6.0, 1.0], [-6.0, 1.0]], stonePrint(C.stone), { yaw: 0.04 });
  P.card(0, 0.62, [[-5.8, 0], [5.8, 0], [5.4, 0.7], [-5.4, 0.7]], plain(C.water, { felt: 0.8 }), { base: 0.3, yaw: 0.04 });
  P.card(0, 0.64, [[-5.4, 0], [5.4, 0], [5.0, 0.5], [-5.0, 0.5]], plain(C.waterDeep, { felt: 0.7 }), { base: 0.42, yaw: 0.04 });
  // 竹耙：斜插在渠里
  P.card(-3.2, 1.2, [[-0.06, 0], [0.06, 0], [0.06, 3.0], [-0.06, 3.0]], bambooPrint(C.bambooDark, { joints: 5 }), { yaw: 0.2 });
  P.card(-3.5, 1.2, [[-0.9, 0], [0.9, 0], [0.9, 0.18], [-0.9, 0.18]], bambooPrint(C.bamboo, { joints: 2 }), { base: 0.1, yaw: 0.2 });
  for (let i = 0; i < 7; i++)
    P.card(-4.2 + i * 0.24, 1.2, [[-0.03, 0], [0.03, 0], [0.03, 0.4], [-0.03, 0.4]], bambooPrint(C.bamboo, { joints: 1 }), { base: 0.14, yaw: 0.2 });
  P.person(-3.6, 2.0, { robe: C.cloth, bend: 1, scale: 1.0, hat: 'douli' });
  // 粪车：一辆带盖的木桶车
  P.card(4.6, -0.6, [[-1.4, 0], [1.4, 0], [1.3, 0.9], [-1.3, 0.9]], woodPrint(C.woodDark, { vertical: true }), { base: 0.7, solid: 1.2 });
  P.card(4.6, -0.58, [[-1.5, 0], [1.5, 0], [1.35, 0.28], [-1.35, 0.28]], plain(C.wood, { felt: 1.1 }), { base: 1.6 });
  P.wheel(3.3, 0.4, { r: 0.95, color: C.woodDark, spokes: 8, yaw: 0.04 });
  P.wheel(5.9, 0.4, { r: 0.95, color: C.woodDark, spokes: 8, yaw: 0.04 });
  // 洒水：一人一桶一勺
  P.tub(7.8, 2.2, { scale: 1.2, color: C.wood });
  P.card(7.0, 2.2, [[-0.06, 0], [0.06, 0], [0.06, 1.6], [-0.06, 1.6]], plain(C.bamboo, { felt: 1.1 }), { base: 1.0, yaw: 0.3 });
  P.person(7.6, 3.0, { robe: C.clothPale, scale: 0.94, hat: 'douli' });
  P.tallSign(-7.6, -1.6, '清', { h: 3.4, bg: C.jade });
};

/* 29 汽車 —— 追風駟馬 / 疾馳驛輦 */
SCENES.qiche = (P) => {
  P.wall(0, -9.0, { w: 13, h: 2.6, color: '#dbcfaf' });
  // 驷马：四匹并驰，错落成"追风"（用前后错位与略小的远景马做速度感）
  P.beast(-1.0, -2.6, { len: 1.7, hgt: 1.2, horn: false, yaw: 1.35, color: '#8f6b4c' });
  P.beast(1.2, -3.0, { len: 1.7, hgt: 1.2, horn: false, yaw: 1.35, color: '#a17b57' });
  P.beast(3.4, -2.6, { len: 1.7, hgt: 1.2, horn: false, yaw: 1.35, color: '#8f6b4c' });
  P.beast(5.4, -3.2, { len: 1.5, hgt: 1.05, horn: false, yaw: 1.35, color: '#b08b66' });
  // 驿辇：车厢 + 大轮 + 华盖
  P.card(-4.8, 1.0, [[-1.7, 0], [1.7, 0], [1.6, 1.5], [-1.6, 1.5]], woodPrint(C.wood, { vertical: true, knots: 1 }), { base: 1.1, solid: 1.8 });
  P.card(-4.8, 1.0, [[-1.9, 0], [1.9, 0], [1.4, 0.7], [-1.4, 0.7]], plain(C.rouge, { felt: 1.1 }), { base: 2.55 });
  P.card(-4.8, 1.02, [[-1.3, 0], [1.3, 0], [1.3, 0.12], [-1.3, 0.12]], plain(C.gold, { felt: 0.7 }), { base: 2.9 });
  P.wheel(-6.0, 1.9, { r: 1.15, color: C.woodDark, spokes: 12, yaw: 0.04 });
  P.wheel(-3.6, 1.9, { r: 1.15, color: C.woodDark, spokes: 12, yaw: 0.04 });
  P.card(-4.8, 1.1, [[-3.2, 0], [0.4, 0], [0.4, 0.1], [-3.2, 0.1]], plain(C.woodDark, { felt: 1.1 }), { base: 1.0, yaw: 0.06 });   // 辕
  P.person(-4.4, 2.8, { robe: C.indigo, scale: 0.96 });
  // 疾驰的尘：三团后扬的纸尘
  for (let i = 0; i < 3; i++)
    P.card(7.4 + i * 0.7, 0.4 + i * 0.4, P2.shape.mound(rnd, { w: 1.4 - i * 0.3, h: 0.7 - i * 0.15, lobes: 6, depth: 0.26, n: 40 }),
      plain('#e0d6bb', { felt: 0.9, tons: 0.05 }), { base: 0.1 + i * 0.2, sway: 0.7 });
  P.pennant(-8.4, -0.6, { h: 4.4, color: C.rouge, txt: '驛' });
};

/* 30 機械設備 —— 水磨 / 碾輪 / 紡車 / 風箱 */
SCENES.jixie = (P) => {
  P.wall(0, -9.0, { w: 13, h: 3.2, color: '#ddd1b1' });
  // 水磨：大水轮 + 磨坊
  P.wheel(-4.8, -1.8, { r: 3.2, color: C.wood, spokes: 14 });
  P.post(-4.8, -1.8, 3.3, { w: 0.22, color: C.woodDark });
  P.card(-4.8, -1.74, [[-1.0, 0], [1.0, 0], [0.85, 3.2], [-0.85, 3.2]], plain(C.straw, { felt: 1.2 }), { base: 3.2, sway: 0.42 });
  P.card(0.6, -3.0, [[-2.6, 0], [2.6, 0], [2.6, 3.0], [-2.6, 3.0]], (Pr) => {
    const { box, g } = Pr;
    Pr.gradient(P2.shade('#e4d9bb', 0.12), P2.shade('#c9bd9c', -0.12), 0.55); Pr.felt(1.1);
    Pr.draw(() => {
      g.fillStyle = P2.rgba(C.ink, 0.5); g.fillRect(box.x0 + box.w * 0.36, box.y0, box.w * 0.28, box.h * 0.7);   // 门
      g.fillStyle = P2.rgba(C.woodDark, 0.75); g.fillRect(box.x0 - box.w * 0.02, box.y1 - box.h * 0.1, box.w * 1.04, box.h * 0.1);
    });
    Pr.innerShade('#a89877', { alpha: 0.28, blurPx: 9 });
  }, { solid: 2.6 });
  P.plaque(0.6, -3.1, '水磨', { w: 2.2, h: 0.8, y: 1.9 });
  // 碾轮：石碾滚在圆槽里
  P.card(5.4, 0.2, P2.shape.radial(rnd, { rx: 2.0, ry: 0.66, lobes: 16, depth: 0.03, n: 80 }), stonePrint(C.stonePale), { yaw: 0.04 });
  P.card(5.4, 0.2, P2.shape.radial(rnd, { rx: 0.72, ry: 0.72, lobes: 18, depth: 0.02, n: 60 }), stonePrint(C.stone), { base: 0.3, yaw: 0.04 });
  P.card(5.4, 0.22, [[-0.06, 0], [0.06, 0], [0.06, 1.7], [-0.06, 1.7]], plain(C.woodDark, { felt: 1.1 }), { base: 0.8, yaw: 0.04 });
  // 纺车
  P.card(-8.0, 1.8, P2.shape.radial(rnd, { rx: 0.7, ry: 0.7, lobes: 14, depth: 0.03, n: 60 }), woodPrint(C.wood, { vertical: true }), { base: 1.4, yaw: 0.1 });
  P.card(-8.0, 1.8, [[-0.9, 0], [0.9, 0], [0.9, 0.1], [-0.9, 0.1]], plain(C.woodDark, { felt: 1.1 }), { base: 1.3, yaw: 0.1 });
  // 风箱
  P.card(2.2, 1.8, [[-1.2, 0], [1.2, 0], [1.1, 1.0], [-1.1, 1.0]], woodPrint(C.wood, { vertical: false }), { solid: 1.1 });
  P.card(2.2, 1.82, [[-0.42, 0], [0.42, 0], [0.32, 0.34], [-0.32, 0.34]], plain(C.woodDark, { felt: 1.2 }), { base: 1.0 });
  P.person(3.8, 1.4, { robe: C.cloth, scale: 0.98 });
  P.person(-2.0, 1.6, { robe: C.indigo, bend: 1, scale: 0.94 });
};

/* 31 綜合 —— 雜攤百藝 / 無名散匠 */
SCENES.zonghe = (P) => {
  P.wall(0, -9.2, { w: 14, h: 2.8, color: '#e0d4b4' });
  // 三张小摊，各自不同
  P.table(-5.4, 0.2, { w: 2.2, h: 0.86 });
  P.table(0, -1.4, { w: 2.2, h: 0.86 });
  P.table(5.0, 0.4, { w: 2.2, h: 0.86 });
  for (let i = 0; i < 3; i++)
    P.card(-5.9 + i * 0.5, 0.1, P2.shape.mound(rnd, { w: 0.44, h: 0.24, lobes: 5, depth: 0.28, n: 30 }), plain([C.clay, C.straw, C.celadon][i], { felt: 1.0 }), { base: 0.98 });
  for (let i = 0; i < 3; i++)
    P.card(-0.5 + i * 0.5, -1.5, P2.shape.mound(rnd, { w: 0.44, h: 0.24, lobes: 5, depth: 0.28, n: 30 }), plain([C.rougePale, C.gold, C.bamboo][i], { felt: 1.0 }), { base: 0.98 });
  for (let i = 0; i < 3; i++)
    P.card(4.5 + i * 0.5, 0.3, P2.shape.mound(rnd, { w: 0.44, h: 0.24, lobes: 5, depth: 0.28, n: 30 }), plain([C.jade, C.copperPale, C.clothPale][i], { felt: 1.0 }), { base: 0.98 });
  // 杂艺：顶竿人
  P.person(2.4, 2.4, { robe: C.rouge, scale: 1.02 });
  P.card(2.4, 2.4, [[-0.05, 0], [0.05, 0], [0.05, 4.2], [-0.05, 4.2]], plain(C.bambooDark, { felt: 1.1 }), { base: 1.9, sway: 0.5 });
  P.card(2.4, 2.4, P2.shape.radial(rnd, { rx: 0.44, ry: 0.44, lobes: 10, depth: 0.06, n: 50 }), plain(C.rougePale, { felt: 0.8 }), { base: 6.0, sway: 0.6 });
  // 散匠：三个不同工种的人
  P.person(-7.6, 2.2, { robe: C.cloth, bend: 1, scale: 0.94, hat: 'douli' });
  P.person(-1.8, 1.2, { robe: C.indigo, scale: 0.96 });
  P.person(6.6, 2.4, { robe: C.clothPale, scale: 0.92 });
  P.flag(-9.6, -0.4, '百', { h: 4.0, bw: 1.15, bg: '#efe2c2' });
  P.flag(9.4, -0.6, '藝', { h: 4.0, bw: 1.15, bg: '#efe2c2' });
  P.pile(7.6, -1.6, { n: 5, w: 2.2, d: 1.4, h: 1.0, color: C.straw, kind: 'brick' });
};
