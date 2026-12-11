// papercraft / papercraft-industry / scene.js
// 申万一级行业 · 宋代纸艺展台：一格纸院，一方匾额，三件实物。三十一格共用一个地台与光照，?id= 指向其中一格。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { createHarness } from './harness.js';
import { C, D, plain, stonePrint } from './kit.js';
import { SECTORS, SCENES, makeParts, extendParts, seed } from './industries.js';
import { makePuppet } from './puppet.js';

const qs = new URLSearchParams(location.search);
let idx = Math.max(0, SECTORS.findIndex((s) => s.id === (qs.get('id') || SECTORS[0].id)));
let sec = SECTORS[idx];

// 竖屏（手机 / 短视频）与横屏是两台不同的机位：
// 横屏院子横着铺开，pitch 31 俯看整个人间；竖屏若照搬，下方会空出三分之一的地面。
// 竖屏改用更平、更近的机位，把院墙立起来顶满上 2/3，余下那一段正好让给行情看板。
const PORTRAIT = innerHeight / Math.max(1, innerWidth) > 1.2;
const VIEW = PORTRAIT
  ? { pitch: 26, dist: 23.5, target: [0, 2.35, -1.7] }
  : { pitch: 31, dist: 30.5, target: [0, 1.45, -1.7] };

const H = createHarness({
  bounds: { x0: -20, x1: 20, z0: -16, z1: 12 }, ground: C.ground,
  heroHeight: 2.4,                      // 场景里的人高 2.35：步幅、加速度、前倾都按这个缩
  view: VIEW,
  testView: { dist: 28, target: [0, 1.45, -1.4] },
  stock: C.page, autoOpen: true, roam: false,
  focus: [0, 2.0, -1.6],
  lens: { greenDesat: 0.14, haze: C.haze, hazeStart: 40, hazeEnd: 88, hazeAmount: 0.05, exposure: 0.9, contrast: 1.18, saturation: 1.08, focusBand: 0.66, maxBlur: 9, aoTint: '#6b4a22' },
  light: { key: '#fff1d8', keyIntensity: 2.2, fill: '#ece0ca', fillIntensity: 0.92, leak: '#8a6234', softness: 0.3 },
});
const popup = (pts, paint, o) => H.popup(pts, paint, o);
seed(20261208 + idx * 977);
let rnd = P2.rng(4242);   // 近景用独立随机源，不扰行业场景的序列；每次换格重置种子

// ---- 地台：一张纸上的院子，石板路自远及近，撒草与石 -------------------------------------------------------
H.printGround(({ g, ppu, X, Z, rnd: gr, washes, torn, band, drifts }) => {
  washes([C.groundDark, C.ground, C.ground, C.ground, C.groundDark]);
  // 前场一块更亮的夯土台面，把道具"托"起来
  torn([[-15, -8.5], [15, -8.5], [16, 9.5], [-16, 9.5]], P2.rgba(C.groundDark, 0.34));
  // 石板路：自 z=-12 通到 z=11，略弯
  const pathX = (z) => Math.sin(z * 0.11 + 0.6) * 1.6;
  torn(band(pathX, () => 5.2), P2.rgba(C.stonePale, 0.66));
  // 铺装：横向石板，逢三错缝
  for (let z = -12; z < 11; z += 1.15) {
    const w = 4.6 - Math.abs(z) * 0.05;
    for (let k = -1; k <= 1; k++) {
      const cx = pathX(z) + k * w * 0.36 + (Math.round(z * 2) % 2 ? w * 0.18 : 0);
      g.strokeStyle = P2.rgba(C.stoneDark, 0.26); g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(X(cx - w * 0.17), Z(z)); g.lineTo(X(cx + w * 0.17), Z(z));
      g.lineTo(X(cx + w * 0.17), Z(z + 1.1)); g.lineTo(X(cx - w * 0.17), Z(z + 1.1));
      g.closePath(); g.stroke();
    }
  }
  // 路缘石
  for (const s of [-1, 1]) {
    for (let z = -11; z < 10.6; z += 0.9) {
      const cx = pathX(z) + s * 3.1;
      g.fillStyle = P2.rgba(C.stone, 0.55);
      g.beginPath(); g.ellipse(X(cx), Z(z), 3.4, 2.2, gr() * 3, 0, 7); g.fill();
    }
  }
  // 土斑与水洼：不能让空地是纯色
  for (let k = 0; k < 26; k++) {
    const cx = -17 + gr() * 34, cz = -9 + gr() * 20, r1 = 1.2 + gr() * 3.4;
    g.fillStyle = P2.rgba(gr() < 0.5 ? C.groundDark : C.groundPale, 0.16 + gr() * 0.14);
    g.beginPath(); g.ellipse(X(cx), Z(cz), r1 * ppu * 0.5, r1 * ppu * 0.26, gr() * 3, 0, 7); g.fill();
  }
  for (let k = 0; k < 5; k++) {                      // 水洼：淡青灰，带一道亮边
    const cx = -14 + gr() * 28, cz = -6 + gr() * 15, r1 = 0.9 + gr() * 1.6;
    g.fillStyle = P2.rgba(C.water, 0.34);
    g.beginPath(); g.ellipse(X(cx), Z(cz), r1 * ppu * 0.56, r1 * ppu * 0.26, gr(), 0, 7); g.fill();
    g.strokeStyle = P2.rgba('#f2ecd6', 0.34); g.lineWidth = 1.5;
    g.beginPath(); g.ellipse(X(cx), Z(cz), r1 * ppu * 0.56, r1 * ppu * 0.26, gr(), 0.4, 3.4); g.stroke();
  }
  // 车辙：两道浅弧
  for (const off of [-0.7, 0.7]) {
    g.strokeStyle = P2.rgba(C.soil, 0.2); g.lineWidth = 3;
    g.beginPath();
    for (let z = -10; z < 10; z += 0.6) {
      const x = pathX(z) + off + Math.sin(z * 0.3) * 0.4;
      (z < -9.4 ? g.moveTo : g.lineTo).call(g, X(x), Z(z));
    }
    g.stroke();
  }
  // 草与碎石
  drifts((x, y) => {
    const wx = x / ppu, wz = y / ppu;
    if (Math.abs(wx - pathX(wz)) < 3.0) return;
    if (gr() < 0.5) {
      g.strokeStyle = P2.rgba(gr() < 0.5 ? C.jade : C.bamboo, 0.55); g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + (gr() - 0.5) * 4, y - 4 - gr() * 6); g.stroke();
    } else {
      g.fillStyle = P2.rgba(gr() < 0.5 ? C.stone : C.straw, 0.5);
      g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill();
    }
  });
});

// ---- 远景（三十一格共用）：一线远树与屋脊，很淡，把景深推出去 ------------------------------------------
(() => {
  const farTree = (x, z, h) => {
    const w = h * 1.1;
    const pts = P2.shape.radial(rnd, { rx: w / 2, ry: h * 0.5, lobes: 9, depth: 0.2, wobble: 0.08, n: 110, stalk: { w: w * 0.12, base: -h * 0.5 } })
      .map(([px, py]) => [px, py + h * 0.5]);
    popup(pts, plain('#9fa883', { felt: 1.1, tons: 0.1, shade: 0.5 }), { x, z, cross: true, sway: 0.4, res: 0.7 });
  };
  const farRoof = (x, z, w) => {
    const pts = [[-w / 2, 0], [w / 2, 0], [w / 2, w * 0.16], [-w / 2, w * 0.16]];
    popup(pts, plain('#9a8b6c', { felt: 1.2, tons: 0.1 }), { x, z });
    popup([[-w * 0.34, 0], [w * 0.34, 0], [w * 0.3, w * 0.1], [-w * 0.3, w * 0.1]], plain('#8d7e60', { felt: 1.2 }),
      { x, z, base: w * 0.16 });
  };
  farRoof(-12.5, -13.5, 6.0);
  farRoof(-4.0, -14.5, 5.0);
  farRoof(9.5, -13.8, 5.6);
  farTree(-16.0, -12.0, 4.4);
  farTree(-7.5, -13.0, 3.6);
  farTree(3.0, -14.2, 4.0);
  farTree(14.0, -12.6, 4.6);
  farTree(19.0, -11.0, 3.8);
})();

// ---- 近景：一小丛草、两块石、一只小狗、两丛矮竹、几件杂项，把画面下缘与左右压住（随格号重排） -------------
function buildNear() {
  const grass = (x, z, n, col) => {
    const w = 0.55 + n * 0.16;
    const pts = P2.shape.mound(rnd, { w: w * 1.7, h: w * 0.95, lobes: 7, depth: 0.34, n: 60 });
    popup(pts, (Pr) => {
      const { box, g } = Pr;
      Pr.gradient(P2.shade(col, 0.2), P2.shade(col, -0.22), 0.55); Pr.felt(1.0);
      Pr.draw(() => {
        for (let k = 0; k < n + 2; k++) {                       // 从丛心抽出几片更长的叶
          const bx = box.x0 + box.w * (0.28 + k * 0.09), s2 = k % 2 ? 1 : -1;
          g.strokeStyle = P2.rgba(k % 2 ? col : P2.shade(col, 0.26), 0.8);
          g.lineWidth = 0.035; g.lineCap = 'round';
          g.beginPath(); g.moveTo(bx, box.y0 + box.h * 0.34);
          g.quadraticCurveTo(bx + s2 * box.w * 0.05, box.y0 + box.h * 0.66, bx + s2 * box.w * 0.1, box.y0 + box.h * 0.9);
          g.stroke();
        }
      });
      Pr.innerShade(P2.shade(col, -0.55), { alpha: 0.3, blurPx: 8 });
    }, { x, z, scale: 0.9 + rnd() * 0.3, sway: 0.6, yaw: rnd() * 0.5 });
  };
  const stone = (x, z, w) => {
    const pts = P2.shape.mound(rnd, { w, h: w * 0.62, lobes: 5, depth: 0.24, n: 46 });
    popup(pts, stonePrint(C.stone), { x, z, yaw: rnd() * 0.8 });
  };
  const dog = (x, z, yaw) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.ell(g, 0, 0.42, 0.34, 0.2);
      D.ell(g, 0.34, 0.62, 0.16, 0.15);
      D.poly(g, [[0.46, 0.7], [0.62, 0.74], [0.5, 0.62]]);
      D.rect(g, -0.26, 0, 0.07, 0.3); D.rect(g, -0.06, 0, 0.07, 0.28);
      D.rect(g, 0.14, 0, 0.07, 0.29); D.rect(g, 0.26, 0, 0.06, 0.26);
      D.poly(g, [[-0.34, 0.5], [-0.56, 0.72], [-0.3, 0.44]]);
    }, { w: 1.2, h: 0.9, name: 'dog' }), rnd, { amp: 0.008 });
    popup(pts, plain('#b08a5e', { felt: 0.9 }), { x, z, yaw, scale: 1.05, sway: 0.2 });
  };
  // 两侧矮竹：给画面一个左右边界，别让场地无限摊开
  const bambooClump = (x, z, h) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -0.34, 0, 0.68, 0.1);
      for (let i = 0; i < 5; i++) {
        const bx = (i - 2) * 0.19, top = h * (0.62 + (i % 3) * 0.16), lean = (i - 2) * 0.09;
        D.poly(g, [[bx - 0.05, 0], [bx + 0.05, 0], [bx + lean + 0.03, top], [bx + lean - 0.03, top]]);
        for (let k = 0; k < 3; k++) {                       // 竹叶：两三片一撇
          const ly = top - 0.18 - k * 0.26, d = k % 2 ? 1 : -1;
          D.poly(g, [[bx + lean, ly], [bx + lean + d * 0.42, ly + 0.22], [bx + lean + d * 0.1, ly + 0.04]]);
        }
      }
    }, { w: 1.6, h: h, name: 'bamboo' }), rnd, { amp: 0.02 });
    popup(pts, plain(C.bamboo, { felt: 1.1 }), { x, z, cross: true, sway: 0.5, scale: 1 });
  };
  bambooClump(-14.2, 1.6, 4.6);
  bambooClump(-12.6, 3.4, 3.4);
  bambooClump(14.4, 1.2, 4.2);
  bambooClump(12.8, 3.8, 3.0);

  // 杂项：麻袋、木箱、陶罐，随格号换位，别让每格空地都长一样
  const sack = (x, z, col) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-0.34, 0], [-0.4, 0.34], [-0.28, 0.56], [0, 0.66], [0.28, 0.56], [0.4, 0.34], [0.34, 0]]);
      D.poly(g, [[-0.1, 0.64], [0.1, 0.64], [0.06, 0.76], [-0.06, 0.76]]);
    }, { w: 0.8, h: 0.78, name: 'sack' }), rnd, { amp: 0.02 });
    popup(pts, plain(col, { felt: 1.3 }), { x, z, yaw: rnd() * 0.9, scale: 0.9 + rnd() * 0.4 });
  };
  const crate = (x, z, col) => {
    const pts = [[-0.42, 0], [0.42, 0], [0.42, 0.7], [-0.42, 0.7]];
    popup(pts, plain(col, { felt: 1.2 }), { x, z, yaw: rnd() * 0.7 - 0.35, scale: 0.95 + rnd() * 0.4 });
  };
  const pot = (x, z, col) => {
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-0.3, 0], [-0.38, 0.26], [-0.32, 0.6], [-0.18, 0.7], [0.18, 0.7], [0.32, 0.6], [0.38, 0.26], [0.3, 0]]);
      D.rect(g, -0.2, 0.68, 0.4, 0.09);
    }, { w: 0.8, h: 0.78, name: 'pot' }), rnd, { amp: 0.012 });
    popup(pts, plain(col, { felt: 0.9 }), { x, z, yaw: rnd() * 0.8, scale: 0.85 + rnd() * 0.45 });
  };
  const SLOTS = [[-11.6, -3.4], [11.4, -3.0], [-10.2, 4.2], [10.6, 4.6], [-4.4, -5.6], [4.8, -5.4], [-2.0, 5.6], [3.2, 5.2]];
  for (let k = 0; k < 5; k++) {
    const [sx, sz] = SLOTS[(idx * 3 + k * 2) % SLOTS.length];
    const jx = sx + (rnd() - 0.5) * 1.2, jz = sz + (rnd() - 0.5) * 0.9;
    const kind = (idx + k) % 3;
    if (kind === 0) sack(jx, jz, [C.straw, C.cloth, '#c9b48c'][k % 3]);
    else if (kind === 1) crate(jx, jz, C.wood);
    else pot(jx, jz, [C.clay, C.celadon, C.woodDark][k % 3]);
  }

  const sgn = idx % 2 ? 1 : -1;
  grass(-8.0 + sgn * 1.2, 4.4, 4, C.jade);
  grass(7.4 - sgn * 1.0, 4.8, 5, C.bamboo);
  grass(0.6 - sgn * 2.0, 6.0, 3, C.straw);
  stone(-9.8, 3.0, 1.4);
  stone(8.8, 3.4, 1.0);
  stone(-4.2, 6.4, 0.85);
  dog(-6.4 + sgn * 2.4, 3.6, sgn > 0 ? 0.7 : 2.4);
}

// ---- 换格：原地重建道具层，不重载页面 -----------------------------------------------------------------------
// 原先点行业条是给 location.search 赋值 —— 整页卸载重载，1.8s 的白屏加一次「展卷中」。
// 现在地台与远景只建一次（H.markStage 之后的不再动），换格只拆 props 层：约 0.3s。
const $ = (s) => document.querySelector(s);
const strip = $('#strip');

SECTORS.forEach((s, i) => {
  const b = document.createElement('button');
  b.className = 'si';
  b.innerHTML = '<i>' + String(i + 1).padStart(2, '0') + '</i><span>' + s.name + '</span>';
  b.addEventListener('click', () => goTo(i));
  strip.appendChild(b);
});

function centerBar(i) {
  const c = strip.children[i];
  if (c) strip.scrollLeft = c.offsetLeft - strip.clientWidth / 2 + c.clientWidth / 2;
}

// ---- 行情纸笺：右下角一枚朱印，点开是一张撕边纸卡 -----------------------------------------------
// 只有一个数据入口：window.__quote(payload)。界面只负责把 payload 画出来，不关心它来自
// 实时行情、飞书推送还是下面的演示桩 —— 后期换数据源不必动这块。
const qEl = {};
for (const k of ['qwrap', 'qcard', 'qseal', 'qbadge', 'qno', 'qname', 'qpx', 'qchg',
  'qamt', 'qtov', 'qlead', 'qbrief', 'qspark', 'qx']) qEl[k] = document.getElementById(k);

// 撕边：一次性生成，用独立随机源，不随场景种子漂移（窗口是浮在纸上的另一张纸，不该跟着场景重摇）
(function tornEdge() {
  const r = P2.rng(7707);
  const jag = () => 0.85 + (r() - 0.5) * 1.15;          // 0.28%–1.43% 的咬口，刚好是纸纤维的尺度
  // 四个角必须显式给点，否则 polygon 会从最后一个边点直接连到第一个边点，把四个角斜着削掉。
  const pts = [[0.35, 0.4]];
  for (let i = 1; i < 8; i++) pts.push([(i / 8) * 100, jag()]);
  pts.push([99.65, 0.4]);
  for (let i = 1; i < 8; i++) pts.push([100 - jag(), (i / 8) * 100]);
  pts.push([99.6, 99.6]);
  for (let i = 7; i > 0; i--) pts.push([100 - (i / 8) * 100, 100 - jag()]);
  pts.push([0.4, 99.6]);
  for (let i = 7; i > 0; i--) pts.push([jag(), 100 - (i / 8) * 100]);
  qEl.qcard.style.clipPath = 'polygon(' + pts.map(([x, y]) => x.toFixed(2) + '% ' + y.toFixed(2) + '%').join(',') + ')';
})();

const comma2 = (n) => n.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function drawSpark(vals, up) {
  if (!vals || vals.length < 2) { qEl.qspark.innerHTML = ''; return; }
  const lo = Math.min.apply(null, vals), hi = Math.max.apply(null, vals);
  const span = Math.max(1e-6, hi - lo);
  const yAt = (v) => 44 - ((v - lo) / span) * 34;
  const pts = vals.map((v, i) => ((i / (vals.length - 1)) * 280).toFixed(1) + ',' + yAt(v).toFixed(1)).join(' ');
  const base = yAt(vals[0]).toFixed(1);
  const col = up ? '#a8341f' : '#3f6b4e';
  qEl.qspark.innerHTML =
    '<line x1="0" y1="' + base + '" x2="280" y2="' + base + '" stroke="rgba(120,95,60,.42)" stroke-width="1" stroke-dasharray="3 4"/>' +
    '<polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="round"/>';
}

function autoBrief(d, chg) {
  const px = d.px == null ? '—' : comma2(Number(d.px));
  return (d.name || sec.name) + '指數收 ' + px + ' 點，' + (chg >= 0 ? '漲' : '跌') + ' ' +
    Math.abs(chg).toFixed(2) + '%，成交 ' + (d.amount == null ? '—' : Number(d.amount).toFixed(1)) + ' 億' +
    (d.leader ? '，' + d.leader + '。' : '。');
}

let badgeTimer = 0, qFirst = true;
function flashBadge() {
  if (!qEl.qbadge || qEl.qwrap.classList.contains('open')) return;   // 已经摊开着就不用提示了
  if (qFirst) { qFirst = false; return; }                           // 首次进场不闪，别一开门就有人在喊
  qEl.qbadge.classList.add('show');
  clearTimeout(badgeTimer);
  badgeTimer = setTimeout(() => qEl.qbadge.classList.remove('show'), 2400);
}

/** payload: { id, idx, name, px, chg, amount, turnover, leader, spark[], brief } —— 字段缺省则退到当前行业。 */
function renderQuote(d) {
  if (!d || !qEl.qpx) return;
  const chg = Number(d.chg) || 0;
  const up = chg >= 0;
  const tone = up ? '#a8341f' : '#3f6b4e';       // 红涨绿跌，取纸艺调色板里的朱与石绿，不是屏幕红绿
  qEl.qcard.style.setProperty('--qc', tone);
  qEl.qno.textContent = String((d.idx != null ? d.idx : idx) + 1).padStart(2, '0') + ' / ' + SECTORS.length;
  qEl.qname.textContent = d.name || sec.name;
  qEl.qpx.textContent = d.px == null ? '—' : comma2(Number(d.px));
  qEl.qchg.textContent = (up ? '+' : '') + chg.toFixed(2) + '%';
  qEl.qamt.textContent = d.amount == null ? '—' : Number(d.amount).toFixed(1) + ' 億';
  qEl.qtov.textContent = d.turnover == null ? '—' : Number(d.turnover).toFixed(2) + '%';
  qEl.qlead.textContent = d.leader || '—';
  qEl.qbrief.textContent = d.brief || autoBrief(d, chg);
  drawSpark(d.spark, up);
  qEl.qbadge.textContent = (up ? '+' : '') + chg.toFixed(2) + '%';
  qEl.qbadge.style.color = tone;
  window.__quoteLast = d;
}

// 演示桩：接真行情后整段删掉，改由外部 window.__quote(...) 灌数据
function demoQuote(s, i) {
  const r = P2.rng(8123 + i * 137);
  r(); r(); r();                                  // P2.rng 的头一个值恒为 0.5，不预热 chg 会全是 0.00%
  const chg = Math.round((r() * 2 - 1) * 360) / 100;
  const spark = [];
  let v = 0.5;
  for (let k = 0; k < 26; k++) { v += (r() - 0.5) * 0.1 + chg * 0.004; spark.push(v); }
  return {
    id: s.id, idx: i, name: s.name,
    px: 1500 + i * 430 + r() * 900, chg,
    amount: 55 + r() * 760, turnover: 0.4 + r() * 3.1,
    leader: (chg >= 0 ? '領漲 ' : '領跌 ') + (1 + Math.floor(r() * 7)) + ' 家',
    spark, brief: null,
  };
}

if (PORTRAIT) qEl.qwrap.classList.add('open');   // 竖屏没有"角落"，看板就该常驻在下半张纸上
qEl.qseal.addEventListener('click', () => {
  qEl.qwrap.classList.add('open');
  qEl.qbadge.classList.remove('show');
});
qEl.qx.addEventListener('click', () => qEl.qwrap.classList.remove('open'));
addEventListener('keydown', (e) => { if (e.key === 'Escape') qEl.qwrap.classList.remove('open'); });

/** 外部灌数据的唯一入口。 */
window.__quote = (d) => { renderQuote(d); flashBadge(); };

/** 等 from 之后的立绘全部站定（p → 1）再回调。场上没有新立绘时立刻回调。
 *  看板要跟这一幕咬合：纸片还躺在地上的时候，纸笺不该先冒出来。 */
function whenStanding(from, cb) {
  const t0 = performance.now();
  const tick = () => {
    for (let i = from; i < H.hinges.length; i++) {
      if ((H.hinges[i].p || 0) < 0.985) {
        if (performance.now() - t0 > 6000) return cb();   // 兜底：万一有片子卡住，别把看板永远扣着
        return requestAnimationFrame(tick);
      }
    }
    cb();
  };
  if (from >= H.hinges.length) return cb();
  requestAnimationFrame(tick);
}

let stageToken = 0, quoteSeen = false;
function setHud(from) {
  // 全场只留行业名这一个汉字串：副题（意象符号）、分类、尾缀标题一律清空。
  $('#ttl').textContent = sec.name;
  $('#sub').textContent = '';
  $('#cat').textContent = '';
  $('#no').textContent = String(idx + 1).padStart(2, '0') + ' / ' + SECTORS.length;
  document.title = sec.name;
  for (let k = 0; k < strip.children.length; k++) strip.children[k].classList.toggle('on', k === idx);
  centerBar(idx);

  // 跟格走，但要等这一格的立绘站定才换数：切得太快时旧回调靠 token 丢弃。
  const token = ++stageToken, s = sec, i = idx;
  whenStanding(from, () => {
    if (token !== stageToken) return;
    if (!quoteSeen) { quoteSeen = true; qEl.qwrap.classList.add('on'); }   // 第一次：立绘站定，看板才露
    renderQuote(demoQuote(s, i));
    flashBadge();
  });
}

function stage(i) {
  idx = i; sec = SECTORS[i];
  H.clearStage();
  const from = H.hinges.length;        // 本次要立起来的立绘从这一号开始
  seed(20261208 + i * 977);
  rnd = P2.rng(4242);                  // 近景每次同一颗种子：同格重入结果一致，不随切换漂移
  const P = makeParts({ H, popup });
  extendParts(P, H);
  buildNear();
  (SCENES[sec.id] || SCENES.nonglin)(P, H);
  H.openStage();                       // 新卡片依次立起：start() 的 autoOpen 只管它那一刻已有的那批

  // ?hero：把一个会走路的纸偶放进这一格（叙事试验，不切格重造）
  if (qs.has('hero') && !pup) {
    pup = makePuppet(H, { robe: qs.get('robe') || '#8c3b28', height: 2.4 });
    pup.handle.group.position.set(-3.4, 0, 3.6);
    H.scene.add(pup.handle.group);
    H.setHero(pup.handle, { stride: pup.stride });
    const route = qs.get('route');
    if (route) {
      const pts = route.split(';').map((t) => t.split(',').map(Number));
      setTimeout(() => window.__papercraft.walkPath(pts), 900);
    }
  }

  setHud(from);
}
let pup = null;

function goTo(i) {
  if (i === idx) return;
  stage(i);
  try { history.replaceState(null, '', '?id=' + SECTORS[i].id); } catch (e) { /* file:// 下可能被拒，无妨 */ }
}

addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight' && idx < SECTORS.length - 1) goTo(idx + 1);
  if (e.key === 'ArrowLeft' && idx > 0) goTo(idx - 1);
});

window.__H = H;   // 调机位用（?debug 之外的临时钩子，定稿后可删）

// 地台和远景已经建好，从这儿开始算「可拆的」那一层
H.markStage();
stage(idx);

// ?debug：报内部计数，用来验证反复换格有没有残留（生产路径不挂）
if (qs.has('debug')) {
  window.__dbg = () => ({
    hinges: H.hinges.length, mesh: H.scene.children.length,
    solids: H.walk.solids.length, items: H.walk.items.length,
    lamps: H.lamps ? H.lamps.length : -1, glowers: H.glowers ? H.glowers.length : -1,
    textures: H.renderer.info.memory.textures, geometries: H.renderer.info.memory.geometries,
    id: sec.id,
  });
}

H.start();
if (!qs.has('capture')) requestAnimationFrame(() => requestAnimationFrame(() => window.__raiseCurtain && window.__raiseCurtain()));
