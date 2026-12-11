// papercraft / qingming-papercraft / scene.js
// 清明上河图 · 纸艺立体卷：汴河为引导线，虹桥为地标，两岸宋式店铺、招幌、漕船、垂柳、城门、行人。
// 自创 palette / prints / pieces；harness.js 原样保留。 WEB 交互模式：自动全展开 + 沿汴河漂流浏览，无 hero。
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { layeredCard } from 'papercraft/lib/paperkit-3d.js';
import * as EX from 'papercraft/examples/countryside.js';
import { boxHouse, bridge } from 'papercraft/examples/built-ground.js';
import { createLife } from 'papercraft/lib/paper-life.js';
import { glideSchedule, polarCameraPos, checkContinuity } from 'papercraft/lib/paper-motion.js';
import { createHarness } from './harness.js';

// ---- paper spec (SKILL.md §3) -------------------------------------------------
// BRIEF    北宋汴京清明，汴河两岸市井，薄雾暖日，虹桥 crossing；无天空/桌面/书边，不复制古画整幅构图
// SUBJECT  虹桥与其下的漕船：第一眼看见拱桥与舟行的交错
// STOCK    cream cardstock + kraft back，quiet fibre
// PALETTE  地面暖灰米；主体青灰瓦 / 赭木 / 石灰墙；朱红与靛青作对比；墨色深褐；shadow 暖赭
// LIGHT    暖侧光 55° 仰角，frontal fill ~0.27，shadow leak 暖赭
// LENS     fov 26，pitch 47，dist 64，sharp band 0.3，max blur 18@1080
// FORMAT   1920x1080 @30fps，约 14s 影片
// GROUND   汴河（青灰水）+ 两岸石板街 + 土岸；引导线为河与街，均弯曲两次以上
// LAYOUT   河从上方偏左蜿蜒至下方；桥在中部跨河；店铺沿岸成 4-8 件组群；远处城门
// MOTION   纸片绕折痕弹起；镜头一次横移 + 推近；船上剪纸摇曳、柳絮、炊烟、飞鸟
// LIFE     柳絮、炊烟、飞鸟、水波、行人（静态小纸人）
// TYPES    桥=开放木构；店铺=box fold；柳=full cross；摊位/招幌=facing card；船=layered card；人=drawnPiece
// SOUND    纸声（无配音）
// BANNED   光泽、黑灰阴影、贴纸式白边、平涂矢量、地平线、桌边、 stamped repeat
// QA       test / overview / midrise / key / look=虹桥 / time=4,8,12 / timeline

const C = {
  page: '#f2ead8', ground: '#cfc6af', groundDark: '#bcb49c',
  water: '#879b95', waterDeep: '#5f7d80', foam: '#e9e2c9',
  stone: '#b9ac8c', wood: '#9a6440', woodDark: '#6f452e',
  wall: '#ddd0b0', wallShade: '#c3b394',
  tile: '#69747a', tileB: '#7d878a', tileC: '#5b666d',
  red: '#b04434', indigo: '#41627a', gold: '#c99b52',
  leaf: '#8d9b60', leafB: '#6f834e', willow: '#9aa96b',
  ink: '#3d2b1e', haze: '#d8c8a8',
};
const riverX = (z) => -8.5 + z * 0.42 + Math.sin(z * 0.11 + 0.7) * 4.5 + Math.sin(z * 0.19 + 2.2) * 2.4;
const laneX = (z, sd) => riverX(z) + sd * (7.4 + Math.sin(z * 0.13 + 1.2) * 0.9);
const BRIDGE_Z = -3.2;
const H = createHarness({
  bounds: { x0: -62, x1: 62, z0: -58, z1: 34 }, ground: C.ground,
  view: { pitch: 47, dist: 64, target: [0, 1.5, -5] },
  testView: { dist: 38, target: [3, 1.5, -6] },
  stock: C.page, autoOpen: true, roam: true, crossTurn: 40,
  focus: [riverX(BRIDGE_Z), 2.4, BRIDGE_Z],
  lens: { greenDesat: 0.22, haze: C.haze, hazeEnd: 110, aoTint: '#7a4a24' },
  light: { leak: '#a46a34' },
});
const { flags } = H;
const popup = (pts, paint, o = {}) => H.popup(pts, paint, o);
let rnd = P2.rng(20261208);
const D = P2.draw2, between = (a, b) => a + rnd() * (b - a);
const keepOut = [], mark = (x, z, r) => keepOut.push([x, z, r]);
const riverDist = (x, z) => { let d = 1e9; for (let s = -8; s <= 8; s += 0.25) d = Math.min(d, Math.hypot(x - riverX(z + s), s)); return d; };
const laneDist = (x, z, sd) => { let d = 1e9; for (let s = -7; s <= 7; s += 0.25) d = Math.min(d, Math.hypot(x - laneX(z + s, sd), s)); return d; };
const free = (x, z, m = 0) => riverDist(x, z) > 4.2 + m && Math.min(laneDist(x, z, 1), laneDist(x, z, -1)) > 1.0 + m && keepOut.every(([hx, hz, r]) => Math.hypot(x - hx, z - hz) > r + m);

// ---- printed ground: river + stone lanes + earth patches, all this world's own -------------------------------
H.printGround(({ g, ppu, X, Z, rnd: gr, washes, torn, band, ribbon, drifts }) => {
  washes([C.groundDark, C.ground, C.ground, C.ground, '#d5ceb9']);
  for (const [fx, fz, fw, fd] of [[12, -16, 18, 12], [-17, -22, 16, 11], [15, 7, 20, 13], [-19, 9, 15, 10]]) {
    torn([[fx - fw / 2, fz - fd / 2], [fx + fw / 2, fz - fd / 2], [fx + fw / 2, fz + fd / 2], [fx - fw / 2, fz + fd / 2]], P2.rgba('#c9c0a6', 0.7));
  }
  torn(band(riverX, (z) => 4.35 + Math.sin(z * 0.27) * 0.2), '#e2dcc8');
  torn(band(riverX, (z) => 3.85 + Math.sin(z * 0.22 + 1) * 0.25), C.water, 'rgba(246,238,216,0.32)');
  ribbon(riverX, 3.5, P2.rgba(C.waterDeep, 0.5), undefined, undefined, 0.4);
  for (let k = 0, n = Math.round(3.2 * (H.bounds.z1 - H.bounds.z0)); k < n; k++) {
    const z = H.bounds.z0 + gr() * (H.bounds.z1 - H.bounds.z0), x = riverX(z) + (gr() - 0.5) * 6.3, l = (0.7 + gr() * 1.3) * ppu;
    g.strokeStyle = k % 4 ? P2.rgba(C.foam, 0.78) : P2.rgba(C.waterDeep, 0.62); g.lineWidth = k % 4 ? 0.12 * ppu : 0.1 * ppu;
    g.beginPath(); g.moveTo(X(x) - l / 2, Z(z)); g.quadraticCurveTo(X(x), Z(z) - 0.13 * ppu, X(x) + l / 2, Z(z)); g.stroke();
  }
  for (const sd of [1, -1]) {
    torn(band((z) => laneX(z, sd), (z) => 1.55 + Math.sin(z * 0.31) * 0.12), '#ded6c2');
    ribbon((z) => laneX(z, sd), 1.25, P2.rgba('#d8d0ba', 0.9), undefined, undefined, 0.2);
    for (const e of [-1, 1]) ribbon((z) => laneX(z, sd) + e * 1.62, 0.34, P2.rgba(P2.shade(C.ground, -0.18), 0.3), undefined, undefined, 0.16);
    for (let k = 0, n = Math.round(14 * (H.bounds.z1 - H.bounds.z0)); k < n; k++) {
      const z = H.bounds.z0 + gr() * (H.bounds.z1 - H.bounds.z0), x = laneX(z, sd) + (gr() - 0.5) * 2.5, w = (0.28 + gr() * 0.3) * ppu;
      g.strokeStyle = P2.rgba(P2.shade(C.stone, -0.35), 0.4); g.lineWidth = 0.07 * ppu;
      g.beginPath(); g.moveTo(X(x) - w / 2, Z(z)); g.lineTo(X(x) + w / 2, Z(z) + (gr() - 0.5) * 3); g.stroke();
    }
  }
  drifts((x, y) => {
    if (gr() < 0.66) { g.strokeStyle = P2.rgba(gr() < 0.5 ? '#7e8c53' : '#9aa263', 0.7); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (gr() - 0.5) * 4, y - 5 - gr() * 5); g.stroke(); }
    else { g.fillStyle = P2.rgba(gr() < 0.5 ? C.red : C.gold, 0.75); g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); }
  });
});

// ---- prints and kinds -----------------------------------------------------------------------------------
const tilePrint = (col) => (P) => {
  const { box } = P;
  P.gradient(P2.shade(col, 0.12), P2.shade(col, -0.14), 0.42); P.felt(0.5);
  P.marks('scallop', { color: P2.shade(col, -0.38), alpha: 0.62, size: 0.11, region: { ...box, y0: box.y0 + box.h * 0.58 } });
  P.marks('line', { color: P2.shade(col, 0.4), alpha: 0.3, size: 0.05, angle: 0 });
  P.marks('dot', { color: P2.shade(col, -0.55), alpha: 0.5, size: 0.022, density: 0.9 });
  P.innerShade(P2.shade(col, -0.7), { alpha: 0.48, blurPx: 8 });
};
const wallPrint = (P) => {
  const { box } = P;
  P.gradient(P2.shade(C.wall, 0.1), P2.shade(C.wallShade, -0.05), 0.4); P.felt(0.55);
  P.marks('dot', { color: P2.shade(C.wall, -0.42), alpha: 0.5, size: 0.02, density: 0.85 });
  P.marks('tick', { color: P2.shade(C.wall, -0.5), alpha: 0.42, size: 0.035, density: 0.7 });
  P.marks('brick', { color: P2.shade(C.wall, -0.33), alpha: 0.28, size: 0.12, region: { ...box, y0: box.y0, y1: box.y0 + box.h * 0.3 } });
};
const roofPrint = (P) => { const { box } = P; tilePrint(C.tile)(P); P.draw((g) => { g.fillStyle = P2.rgba(C.gold, 0.42); g.fillRect(box.x0 - 1, box.y0 + box.h * 0.92, box.w + 2, box.h * 0.08 + 1); }); };
const shopColors = (roof) => ({ wall: C.wall, roof, window: C.gold, door: C.wood, ink: C.ink });
const houseOf = (x, z, dims, roof, seed, yaw) => {
  const node = boxHouse({ ...dims, colors: shopColors(roof), paper: H.paper, seed,
    paints: { front: wallPrint, gable: wallPrint, roof: roofPrint }, print: H.cardOpts(x, z) });
  const h = popup(null, null, { node, height: dims.wallH + dims.roofH, x, z, yaw, solid: dims.w * 0.42 });
  H.glowing(h.group); mark(x, z, dims.w * 0.7 + 1.2);
  return h;
};

const bannerPaint = (col) => (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(col, 0.14), P2.shade(col, -0.15), 0.45); P.felt(0.4);
  P.draw(() => {
    g.fillStyle = P2.rgba(C.gold, 0.85);
    for (let i = 0; i < 5; i++) { const yy = box.y0 + box.h * (0.2 + i * 0.18), w = box.w * (i % 2 ? 0.42 : 0.56); g.fillRect(box.x0 + (box.w - w) / 2, yy, w, box.h * 0.045); }
    g.fillStyle = P2.rgba(C.ink, 0.4); g.fillRect(box.x0, box.y0, box.w * 0.1, box.h);
  });
  P.innerShade(P2.shade(col, -0.68), { alpha: 0.5, blurPx: 6 });
};
const bannerOutline = (h, w) => P2.roughen([[-w / 2, 0], [w / 2, 0], [w / 2, h - w * 0.35], [0, h], [-w / 2, h - w * 0.35]], rnd);
const banner = (x, z, col = C.red, sc = 1) => popup(bannerOutline(5.4 * sc, 0.82 * sc), bannerPaint(col), { x, z, sway: 0.9, solid: 0.2 });

const willowPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.willow, 0.12), P2.shade(C.leafB, -0.1), 0.5); P.felt(0.5);
  P.draw(() => {
    g.strokeStyle = P2.rgba(C.woodDark, 0.8); g.lineWidth = Math.max(1.5, box.w * 0.035);
    g.beginPath(); g.moveTo(box.x0 + box.w * 0.52, box.y0); g.lineTo(box.x0 + box.w * 0.52, box.y1 * 0.86); g.stroke();
    for (let i = 0; i < 9; i++) {
      const x = box.x0 + box.w * (0.12 + i * 0.095), top = box.y0 + box.h * (0.62 + 0.16 * Math.sin(i * 1.7));
      g.strokeStyle = P2.rgba(i % 3 ? C.willow : C.leaf, 0.9); g.lineWidth = Math.max(1.2, box.w * 0.022);
      g.beginPath(); g.moveTo(x, top); g.quadraticCurveTo(x + (i % 2 ? 6 : -6), top + box.h * 0.2, x + (i % 2 ? 9 : -9), box.y0 + box.h * 0.04); g.stroke();
      g.fillStyle = P2.rgba(C.leaf, 0.85);
      for (let k = 0; k < 3; k++) { const t = 0.3 + k * 0.22, lx = x + (i % 2 ? 9 : -9) * t + (k % 2 ? 3 : -3); g.beginPath(); g.ellipse(lx, top + box.h * 0.04 + (box.y0 + box.h * 0.04 - top) * t, 2.6, 1.3, 0.4, 0, 7); g.fill(); }
    }
  });
  P.innerShade(P2.shade(C.leafB, -0.45), { alpha: 0.28, blurPx: 8 });
};
const willow = (x, z, sc = 1) => {
  const h = between(8.6, 10.4) * sc, w = h * 0.78;
  const pts = P2.shape.mound(rnd, { w, h: h * 0.72, lobes: 9, depth: 0.16 }).map(([px, py]) => [px, py + h * 0.28]);
  return popup(pts, willowPrint, { x, z, cross: true, sway: 0.7, solid: w * 0.24, res: 0.9 });
};

const boatPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(C.wood, 0.12), P2.shade(C.woodDark, -0.1), 0.5); P.felt(0.5);
  P.marks('line', { color: P2.shade(C.woodDark, -0.3), alpha: 0.6, size: 0.06, angle: Math.PI / 2 });
  P.draw(() => { g.fillStyle = P2.rgba(C.ink, 0.55); g.fillRect(box.x0 - 1, box.y0 + box.h * 0.14, box.w + 2, box.h * 0.08); });
};
const sailPrint = (P) => {
  const { box, g } = P;
  P.fill(P2.shade(C.wall, 0.05)); P.felt(0.4);
  P.draw(() => {
    g.fillStyle = P2.rgba(C.indigo, 0.7); g.fillRect(box.x0 + box.w * 0.08, box.y0 + box.h * 0.3, box.w * 0.84, box.h * 0.07);
    g.fillStyle = P2.rgba(C.red, 0.62); g.fillRect(box.x0 + box.w * 0.2, box.y0 + box.h * 0.52, box.w * 0.6, box.h * 0.06);
  });
};
const boat = (x, z, sc = 1) => {
  const hull = P2.roughen(P2.fromDrawing((g) => { D.poly(g, [[-1.15, 0.36], [1.15, 0.36], [0.78, 0], [-0.78, 0]]); D.rect(g, -0.05, 0.34, 0.1, 1.5); }, { w: 2.4, h: 1.9, name: 'hull' }), rnd);
  const sail = P2.fromDrawing((g) => { D.poly(g, [[-0.5, 0.42], [-0.5, 1.72], [0.5, 0.5]]); }, { w: 1.2, h: 1.8, name: 'sail' });
  const node = layeredCard([{ pts: hull, paint: boatPrint }, { pts: sail, paint: sailPrint, z: 0.3 }], H.cardOpts(x, z, sc));
  return popup(null, null, { node, height: 1.9 * sc, x, z, scale: sc, sway: 0.35 });
};

const stall = (x, z, col) => {
  const pts = P2.fromDrawing((g) => { D.rect(g, -1.1, 0, 2.2, 0.22, 0.04); D.rect(g, -1.05, 0.22, 0.12, 1.4); D.rect(g, 0.93, 0.22, 0.12, 1.4); D.poly(g, [[-1.28, 1.62], [1.28, 1.62], [1.02, 1.92], [-1.02, 1.92]]); }, { w: 2.6, h: 2, name: 'stall' });
  return popup(pts, (P) => { EX.paintWood({ wood: C.wood }, { planks: 2 })(P); P.draw((g) => { const b = P.box; g.fillStyle = P2.rgba(col, 0.8); g.fillRect(b.x0, b.y0 + b.h * 0.82, b.w, b.h * 0.18); }); }, { x, z, solid: 0.5 });
};
const crate = (x, z, sc = 1) => {
  const pts = P2.fromDrawing((g) => D.rect(g, -0.8 * sc, 0, 1.6 * sc, 1.3 * sc, 0.06), { w: 1.7 * sc, h: 1.4 * sc });
  return popup(pts, EX.paintWood({ wood: C.woodDark }, { planks: 3, vertical: true }), { x, z, solid: 0.6 });
};
const person = (x, z, robe = C.indigo, sc = 1) => {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(robe, -0.12)); D.rect(g, -0.12, 0, 0.24, 0.62, 0.06);
    g.fillStyle = ink(robe); D.poly(g, [[-0.3, 0.6], [0.3, 0.6], [0.22, 1.42], [-0.22, 1.42]]);
    g.fillStyle = ink(C.gold, 'print'); D.rect(g, -0.22, 0.78, 0.44, 0.07);
    g.fillStyle = ink('#e4cba4'); D.ell(g, 0, 1.56, 0.18, 0.2);
    g.fillStyle = ink(P2.shade(C.wood, 0.1)); D.poly(g, [[-0.42, 1.68], [0.42, 1.68], [0, 1.98]]);
  }, { w: 0.9, h: 2, name: 'figure' });
  return popup(pts, paint, { x, z, scale: sc, sway: 0.25 });
};

// ---- test card --------------------------------------------------------------------------------------------
if (flags.TEST) {
  const h = 9.2, w = h * 0.78;
  popup(P2.shape.mound(rnd, { w, h: h * 0.72, lobes: 9, depth: 0.16 }).map(([px, py]) => [px, py + h * 0.28]), willowPrint, { x: -4, z: -7, cross: true });
  houseOf(5, -9, { w: 5.2, d: 4, wallH: 3.4, roofH: 2.6 }, C.tileB, 71, -0.35);
  boat(1, -3, 1.1);
  banner(8.6, -5, C.red, 1);
  H.cue(0.2, () => H.setOpen(true));
  H.start();
} else {
  buildWorld();
}

function buildWorld() {
  const bx = riverX(BRIDGE_Z), dx = riverX(BRIDGE_Z + 0.6) - riverX(BRIDGE_Z - 0.6), span = 17;
  const yawB = Math.atan2(dx, 1);
  const br = popup(null, null, { node: bridge({ span, width: 3.4, rampAngle: 22, crownAngle: 7, railH: 1.05, style: 'wood',
    colors: { wood: C.wood, stone: C.stone }, paper: H.paper, seed: 91,
    paints: { deck: EX.paintWood({ wood: C.wood }, { planks: 6 }),
      side: (deckH, arch) => EX.paintBridgeSide({ wood: C.wood, stone: C.stone }, { deckH, arch, wood: true }) }, print: H.cardOpts(bx, BRIDGE_Z) }),
    height: 4.4, x: bx, z: BRIDGE_Z, yaw: yawB, self: true });
  mark(bx, BRIDGE_Z, 9);
  const shopsL = [[-15.5, { w: 5.4, d: 4.2, wallH: 3.6, roofH: 2.5 }, C.tile, 71, -0.3],
                  [-9.6, { w: 4.6, d: 3.8, wallH: 3.1, roofH: 2.2 }, C.tileB, 73, 0.15],
                  [-23.5, { w: 5, d: 4, wallH: 3.5, roofH: 2.6 }, C.tileC, 79, -0.5]];
  const shopsR = [[12.5, { w: 5.6, d: 4.2, wallH: 3.8, roofH: 2.7 }, C.tileB, 81, 0.25],
                  [19.5, { w: 4.8, d: 3.8, wallH: 3.2, roofH: 2.3 }, C.tile, 83, -0.2],
                  [6.5, { w: 5, d: 4, wallH: 3.4, roofH: 2.5 }, C.tileC, 89, 0.4]];
  const shutters = [];
  for (const [z, dims, roof, seed, yaw] of shopsL) shutters.push(houseOf(laneX(z, -1) - 4.6, z, dims, roof, seed, yaw));
  for (const [z, dims, roof, seed, yaw] of shopsR) shutters.push(houseOf(laneX(z, 1) + 4.6, z, dims, roof, seed, yaw));
  shopsL.forEach(([z], i) => banner(laneX(z, -1) - 2.2, z + 1.6, i % 2 ? C.indigo : C.red, 1.05));
  shopsR.forEach(([z], i) => banner(laneX(z, 1) + 2.2, z - 1.4, i % 2 ? C.red : C.indigo, 1.05));
  const gz = -30, gx = riverX(gz) + 2;
  const gateNode = boxHouse({ w: 6.4, d: 5, wallH: 5.4, roofH: 3.1, colors: shopColors(C.tileC), paper: H.paper, seed: 97,
    paints: { front: wallPrint, gable: wallPrint, roof: roofPrint }, print: H.cardOpts(gx, gz) });
  const gate = popup(null, null, { node: gateNode, height: 8.5, x: gx, z: gz, yaw: -0.2, solid: 3 });
  H.glowing(gate.group); mark(gx, gz, 5.5);
  const boats = [[-25, 0.8], [-17, 0.9], [-12.5, 0.9], [BRIDGE_Z, 1], [3, 0.85], [7.5, 0.85], [13, 1], [18, 1.15], [25, 0.9]].map(([z, sc]) => boat(riverX(z) + (rnd() - 0.5) * 1.8, z, sc));
  const willows = [];
  for (const sd of [1, -1]) for (const z of [-25, -17, -10, 8, 16, 24]) {
    const x = laneX(z, sd) + sd * between(2.4, 4.2);
    if (free(x, z, 0.5) && z !== 8) { willows.push(willow(x, z, between(0.72, 0.95))); mark(x, z, 1.9); }
  }
  const KINDS = [
    (x, z) => stall(x, z, C.red), (x, z) => stall(x, z, C.indigo),
    (x, z) => crate(x, z, 1), (x, z) => crate(x, z, 0.72),
    (x, z) => person(x, z, [C.indigo, C.red, C.leafB, C.gold][Math.floor(rnd() * 4)], 1),
    (x, z) => banner(x, z, rnd() < 0.5 ? C.red : C.indigo, 0.72),
    (x, z) => popup(P2.roughen(P2.shape.mound(rnd, { w: 3.2, h: 2, lobes: 7, depth: 0.3 }), rnd), EX.paintBush({ leaf: C.leaf }, { bands: 1, flowers: false }), { x, z, solid: 0.6 }),
  ];
  for (const sd of [1, -1]) for (const z of [-32, -27, -22, -17, -12, -8, -4, 1, 5, 10, 15, 20, 25]) {
    const x = laneX(z, sd) + sd * between(2.1, 4.6);
    if (!free(x, z, 0.2)) continue;
    const picks = [...KINDS].sort(() => rnd() - 0.5).slice(0, 7);
    picks.forEach((f, i) => { const px = x + sd * (rnd() - 0.3) * 2.6, pz = z + (i - 3) * 0.95; if (free(px, pz, -0.6)) f(px, pz); });
    mark(x, z, 2.2);
  }
  for (let i = 0; i < 7; i++) {
    const t = (i - 3) * 1.9, side = i % 2 ? -0.8 : 0.8;
    person(bx + Math.cos(yawB) * t - Math.sin(yawB) * side, BRIDGE_Z - Math.sin(yawB) * t + Math.cos(yawB) * side, [C.indigo, C.red, C.gold, C.leafB][i % 4], 0.82);
  }

  // 低矮 filler：沿两岸石板和岸边密集铺小货堆、瓦盆、草丛，只填锐带不遮挡地标
  const FILL = [
    (x, z) => popup(P2.shape.mound(rnd, { w: 1.5, h: 0.9, lobes: 5, depth: 0.3 }), EX.paintBush({ leaf: C.leafB }, { bands: 0, flowers: false, motifs: false }), { x, z }),
    (x, z) => crate(x, z, 0.55),
    (x, z) => popup(P2.roughen(P2.shape.mound(rnd, { w: 1.1, h: 0.7, lobes: 4, depth: 0.2 }), rnd), EX.paintRock({ stone: C.stone }), { x, z }),
    (x, z) => banner(x, z, C.gold, 0.42),
  ];
  for (const sd of [1, -1]) for (let z = -34; z <= 28; z += 2.0) {
    const bank = riverX(z) + sd * 4.6, lane = laneX(z, sd);
    for (const fx of [bank, lane - sd * 2.1, lane + sd * 2.1]) {
      if (rnd() < 0.85 && free(fx, z, -1.6)) FILL[Math.floor(rnd() * FILL.length)](fx + (rnd() - 0.5) * 0.9, z + (rnd() - 0.5) * 1.1);
    }
  }

  const life = createLife({ scene: H.scene, camera: H.camera, heroHeight: 5, seed: 61, wind: [0.83, 0.42] });
  life.fallers({ count: 46, cut: 'leaf', colors: [C.willow, C.leaf, '#e8ddb8'], size: [0.16, 0.24], land: 12 });
  life.flock({ size: 7, height: 3.4, wing: 0.22, colors: ['#efe6d2', '#d9cfb8'] });
  life.puffs({ at: shutters.slice(0, 4).map((h) => ({ object: h.group, offset: [0, 6.6, 0] })), perEmitter: 2, life: 5, rise: 0.42, size: [0.12, 0.22], colors: ['#e6dcc4', '#d8cfb8'] });
  life.cloudShadows({ count: 4 });
  life.reset(H.target);
  H.onStep((t, dt) => life.update(dt, H.target));
  H.onRestart(() => life.reset(H.target));

  // ---- 沿汴河漂流：拖动 = 沿河行进（横）+ 方位微调（纵），滚轮 / 方向键 = 前后 ----------
  // 相机始终 40-55 度俯视、26 度长焦，焦点跟着走，锐带始终落在地标上；u∈[0,1] 参数化河道。
  const ROUTE = { z0: 22, z1: -30 };   // 街市 → 城门，两端都停在稠密处
  const routeAt = (k) => {
    const z = ROUTE.z0 + (ROUTE.z1 - ROUTE.z0) * k;
    return [riverX(z) + 1.2 + TXOFF, 2.4, z];
  };
  const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
  // 允许用 URL 指定机位，便于分享某个段落：?u=0.42&az=-0.3&pitch=45&dist=64
  const Q = new URLSearchParams(location.search);
  const qn = (k, d) => { const v = parseFloat(Q.get(k)); return isFinite(v) ? v : d; };
  let u = qn('u', 0.30), uT = u;        // 起点停在虹桥前
  let az = qn('az', -0.30), azT = az;
  let pitch = qn('pitch', 45), pitchT = pitch;
  const DIST0 = qn('dist', 0);
  const TXOFF = qn('txoff', 0);   // target 横向偏移：让桥斜置而非正对俯视

  const cv = document.querySelector('canvas');
  let drag = null;
  cv.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY };
    try { cv.setPointerCapture(e.pointerId); } catch (err) {}
    cv.style.cursor = 'grabbing';
  });
  cv.addEventListener('pointermove', (e) => {
    if (!drag) return;
    uT = clamp01(uT - (e.clientX - drag.x) * 0.0011);          // 向右拖 = 画面右移 = 往上游退
    azT = Math.max(-0.95, Math.min(0.35, azT + (e.clientY - drag.y) * 0.0015));
    drag.x = e.clientX; drag.y = e.clientY;
  });
  addEventListener('pointerup', () => { drag = null; cv.style.cursor = 'grab'; });
  cv.addEventListener('wheel', (e) => {
    e.preventDefault();
    uT = clamp01(uT + (e.deltaY + e.deltaX) * 0.00042);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.code === 'ArrowRight' || e.code === 'KeyD') { uT = clamp01(uT + 0.045); e.preventDefault(); }
    else if (e.code === 'ArrowLeft' || e.code === 'KeyA') { uT = clamp01(uT - 0.045); e.preventDefault(); }
    else if (e.code === 'ArrowUp' || e.code === 'KeyW') { pitchT = Math.max(40, pitchT - 1.4); e.preventDefault(); }
    else if (e.code === 'ArrowDown' || e.code === 'KeyS') { pitchT = Math.min(55, pitchT + 1.4); e.preventDefault(); }
  });

  H.setCameraController((t, dt, ctx) => {
    const k = Math.min(1, dt * 3.6);
    u += (uT - u) * k;
    az += (azT - az) * k;
    pitch += (pitchT - pitch) * k;
    const [tx, ty, tz] = routeAt(u);
    const dist = DIST0 || (72 - 6 * Math.sin(u * Math.PI) - 8 * u);   // 越往城门越收，让城楼占住画面
    const pos = polarCameraPos({ target: [tx, ty, tz], azim: az, pitchDeg: pitch - 3 * u, dist, time: t });
    ctx.target.set(tx, ty, tz);
    ctx.camera.position.set(pos[0], pos[1], pos[2]);
    ctx.camera.lookAt(ctx.target);
    ctx.fitShadow(ctx.lights, ctx.target);
    ctx.setFocus(tx, ty, tz);
  });
}
H.start();
if (window.__raiseCurtain) window.__raiseCurtain();
