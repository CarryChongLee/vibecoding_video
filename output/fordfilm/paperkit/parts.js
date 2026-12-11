// 【paperkit/parts.js】纸雕零件注册表 —— 零件只画自己（轮廓 + 印刷 + 分层），不碰相机、不碰动画、不读全局状态。
//
// 契约（这一条守不住，资产就复用不了）：
//   (p, ctx) => { pieces: [{ pts, paint, dx, dz, dorder, id, res, edge, solid }] }   或   { ground: fn }
//   p        : JSON 里写的参数
//   ctx      : { bounds }（世界边界，只有地面和墙需要）
//   pts      : 世界坐标（y 由零件自己决定 —— 零件知道自己的绝对高度，调用方只管摆哪儿）
//   dx / dz  : 相对摆放点的左右/前后错位，用于分层防糊
//   dorder   : 相对 order 的层内偏移（order 小 = 靠镜头）
//
// 新增一个零件 = 在这里加一个函数 + 在 scenes/*.scene.json 里写一行。不改 runner，不改其他零件。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { D, plain, metalPrint } from '../kit.js';
import { ASSET } from '../assets/registry.js';

// ── 印刷方案表：JSON 里只能写字符串，函数必须在这里查 ────────────────────────────────────
// 资产复用的一半是"形"，另一半是"同一个形能换几种纸"。换 paint 不用换资产。
// 全部用 plain 打底：metalPrint 的居中高光椭圆在大卡上会整片泛白（曝光 1.18 下直接冲顶），
// 而剪影卡是一整块实心面积，一亮就丢结构。纸雕的"金属感"靠深色 + 内阴影边缘，不靠高光。
export const PAINTS = {
  steel: plain('#6b757e', { tons: 0.26, shade: 0.78, shadeA: 0.44, blurPx: 7 }),   // 裸钢：车架、转向柱（中调）
  iron: plain('#282e34', { tons: 0.2, shade: 0.55, shadeA: 0.4, blurPx: 7 }),       // 铸铁：轮胎、缸体（最暗，压住画面底）
  brass: plain('#ab8740', { tons: 0.26, shade: 0.7, shadeA: 0.38, blurPx: 7 }),     // 黄铜：散热器（最亮，车头的点）
  wood: plain('#8a6538', { tons: 0.24, shade: 0.68, shadeA: 0.4, blurPx: 7 }),      // 座板
  kraft: plain('#9a7444', { tons: 0.18, shade: 0.62, shadeA: 0.34, blurPx: 7 }),    // 牛皮纸
  paper: plain('#b8b0a0', { tons: 0.14, shade: 0.6, shadeA: 0.3, blurPx: 7 }),      // 素纸
  rust: plain('#6b4230', { tons: 0.22, shade: 0.64, shadeA: 0.36, blurPx: 7 }),     // 锈红
};

// fromDrawing 的画布以 0 为水平中心（x ∈ ±w/2）、y 从 0 到 h。
// 矩形一旦不在原点（比如列在 x=-2.55 的窗），画布必须按 |中心| + 半宽 撑开，否则形状被裁、pts 出 undefined。
const rectPts = (x0, y0, w, h, rndSeed, amp = 0.004) => {
  const cx = x0 + w / 2;
  const halfW = Math.abs(cx) + w / 2;
  return P2.roughen(P2.fromDrawing((g) => { D.rect(g, x0, y0, w, h); },
    { w: 2 * halfW + 0.06, h: y0 + h + 0.03, name: 'r' }), P2.rng(rndSeed), { amp });
};

// 圆：一个圆一张卡（多圆同卡只会描出第一个轮廓）。轮子必须伸出纵梁的上下边界，
// 否则侧视剪影就是一根横条 —— 纸雕读形全靠轮廓，不靠印刷。
const circlePts = (cx, cy, r, rndSeed, amp = 0.004) =>
  P2.roughen(P2.fromDrawing((g) => { D.ell(g, cx, cy, r, r); },
    { w: 2 * (Math.abs(cx) + r) + 0.06, h: cy + r + 0.03, name: 'c' }), P2.rng(rndSeed), { amp });

// 多边形同理：半宽取所有点 |x| 的最大值，高度取所有点 y 的最大值。
const polyPts = (points, rndSeed, amp = 0.004) => {
  const halfW = Math.max(...points.map((q) => Math.abs(q[0])));
  const top = Math.max(...points.map((q) => q[1]));
  return P2.roughen(P2.fromDrawing((g) => { D.poly(g, points); },
    { w: 2 * halfW + 0.06, h: top + 0.03, name: 'p' }), P2.rng(rndSeed), { amp });
};

export const PART = {

  // ── 地面：水泥 + 油污 + 安全线 + 灯下光斑 ─────────────────────────────────────────────
  // 地面不是 popup，走 H.printGround。参数只描述"要哪些痕迹"，位置全部相对 bounds。
  ground: (p = {}) => {
    const base = p.base || ['#8a8c87', '#989a94', '#82847f', '#989a94', '#787a75'];
    const lines = p.lines || [];
    const ropes = p.ropes || [];
    const spot = p.spot || null;
    return {
      ground: ({ g, X, Z, rnd: gr, washes, torn }) => {
        washes(base);
        const B = p.bounds || { x0: -14, x1: 14, z0: -13, z1: 8 };
        torn([[B.x0, B.z0], [B.x1, B.z0], [B.x1, B.z1], [B.x0, B.z1]], P2.rgba(p.tornColor || '#3c3f3b', p.tornAlpha ?? 0.2));
        for (let i = 0; i < (p.stains ?? 22); i++) {
          const cx = B.x0 + gr() * (B.x1 - B.x0), cz = B.z0 + gr() * (B.z1 - B.z0);
          g.fillStyle = P2.rgba('#2d302c', 0.09 + gr() * 0.1);
          g.beginPath(); g.ellipse(X(cx), Z(cz), 14 + gr() * 44, 5 + gr() * 13, gr() * 3, 0, 7); g.fill();
        }
        for (const L of lines) {
          g.fillStyle = P2.rgba(L.color || '#c2a038', L.alpha ?? 0.6);
          g.fillRect(X(B.x0 + 1), Z(L.z) - L.h * 26, X(B.x1 - 1) - X(B.x0 + 1), L.h * 52);
        }
        // 贴地的绳：沿 z 贯穿（竖向），不是横线 —— 1913 那条绳子在地上拖，属于地面不属于道具，
        // 用真纸片做会侧立成一片刀，画进地面纹理才是对的。
        for (const R of ropes) {
          const cx = R.x ?? 0, hw = (R.w ?? 0.14) / 2;
          const ya = Math.min(Z(R.z0), Z(R.z1)), yb = Math.max(Z(R.z0), Z(R.z1));
          g.fillStyle = P2.rgba(R.color || '#413a30', R.alpha ?? 0.9);
          g.fillRect(X(cx - hw), ya, Math.max(1.5, X(cx + hw) - X(cx - hw)), yb - ya);
          // 绞纹：每 0.35 一道，按 z 递进（不透视图会画成等距，一眼假）
          g.strokeStyle = P2.rgba(R.twistColor || '#26221b', 0.55);
          g.lineWidth = 1.4;
          for (let z = R.z0; z < R.z1; z += (R.twist ?? 0.35)) {
            const y = Z(z);
            g.beginPath(); g.moveTo(X(cx - hw), y); g.lineTo(X(cx + hw), y); g.stroke();
          }
          // 绳两侧被底盘滑出来的磨痕
          g.fillStyle = P2.rgba('#5b5f59', 0.13);
          g.fillRect(X(cx - hw - 0.5), ya, Math.max(1, X(cx - hw) - X(cx - hw - 0.5)), yb - ya);
          g.fillRect(X(cx + hw), ya, Math.max(1, X(cx + hw + 0.5) - X(cx + hw)), yb - ya);
        }
        if (spot) {
          const gl = g.createRadialGradient(X(spot.x ?? 0), Z(spot.z), 1, X(spot.x ?? 0), Z(spot.z), 130);
          gl.addColorStop(0, P2.rgba(spot.color || '#e8d8b4', spot.alpha ?? 0.3));
          gl.addColorStop(1, P2.rgba(spot.color || '#e8d8b4', 0));
          g.fillStyle = gl;
          g.beginPath(); g.ellipse(X(spot.x ?? 0), Z(spot.z), 150, 90, 0, 0, 7); g.fill();
        }
        for (let i = 0; i < (p.scratches ?? 30); i++) {
          const x = B.x0 + 4 + gr() * (B.x1 - B.x0 - 8), z = B.z0 + 1 + gr() * (B.z1 - B.z0 - 2);
          g.strokeStyle = P2.rgba('#383b37', 0.13 + gr() * 0.1); g.lineWidth = 1.2;
          g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + (gr() - 0.5) * 1.5), Z(z + (gr() - 0.5) * 0.5)); g.stroke();
        }
      },
    };
  },

  // ── 墙：一整面 + 可选高窗带（含上下横梁）。竖屏里"正后方一面墙"就是纵深的地基 ──────────
  wall: (p = {}) => {
    const w = p.w ?? 14, h = p.h ?? 7.5, s = p.seed ?? 3001;
    const pieces = [{
      pts: rectPts(-w / 2, 0, w, h, s, 0.006),
      paint: plain(p.color || '#5f666c', { tons: 0.08, shade: 0.3, shadeA: 0.12, felt: 0.25 }),
      res: p.res ?? 1.6, edge: p.edge ?? 0.07,
    }];
    const W = p.windows;
    if (W) {
      const n = W.n ?? 4, ww = W.w ?? 1.32, wh = W.h ?? 1.2, y = W.y ?? 3.15;
      const span = (n - 1) * (W.gap ?? 1.7);
      for (let i = 0; i < n; i++) {
        const x = -span / 2 + i * (W.gap ?? 1.7);
        pieces.push({
          pts: rectPts(x - ww / 2, y, ww, wh, s + 10 + i, 0.004),
          paint: (Pr) => { Pr.gradient(W.top || '#c9d5df', W.bottom || '#8e9ca8', 0.5); Pr.felt(0.7); },
          dz: 0.15, dorder: -2, res: W.res ?? 0.75, edge: 0.04,
        });
      }
      const bar = (yy) => ({
        pts: rectPts(-span / 2 - ww / 2 - (W.barExtend ?? 0.79), yy, span + ww + 2 * (W.barExtend ?? 0.79), 0.15, s + 40, 0.004),
        paint: plain(p.barColor || '#474c51', { tons: 0.2 }),
        dz: 0.2, dorder: -3, res: 0.7, edge: 0.03,
      });
      pieces.push(bar(y - 0.15), bar(y + wh));
    }
    return { pieces };
  },

  // ── 吊灯：一根绳 + 一个灯罩。它给"上面有天花板"这个信息，地面光斑配它 ────────────────────
  lamp: (p = {}) => {
    const y = p.y ?? 3.36, top = p.top ?? 5.6, w = p.w ?? 0.52;
    return {
      pieces: [
        {
          pts: rectPts(-0.014, y + 0.24, 0.028, top - y - 0.24, p.seed ?? 3101, 0.002),
          paint: plain(p.ropeColor || '#474c51', { tons: 0.1 }), edge: 0.012,
        },
        {
          pts: polyPts([[-w / 2, y], [w / 2, y], [w / 2 * 0.6538, y + 0.26], [-w / 2 * 0.6538, y + 0.26]], p.seed ?? 3102, 0.004),
          paint: (Pr) => { Pr.gradient(p.glow || '#fff2d4', p.warm || '#e6bd77', 0.55); Pr.felt(0.85); },
          dorder: -1, edge: 0.035,
        },
      ],
    };
  },

  // ── 传送带：下沿 + 带面 + 立柱列。带面 y 就是工件坐的高度 ────────────────────────────────
  belt: (p = {}) => {
    const len = p.len ?? 18, y = p.y ?? 0.95, legGap = p.legGap ?? 1.4;
    const legTop = y - 0.44;
    const pieces = [
      {
        pts: rectPts(-len / 2, y - 0.44, len, 0.22, p.seed ?? 3201, 0.005),
        paint: metalPrint(p.edgeColor || '#20242a', { rim: false, tone: 0.16 }),
        dz: 0.03, edge: 0.045, res: 0.8,
      },
      {
        pts: rectPts(-len / 2, y - 0.22, len, 0.22, p.seed ?? 3202, 0.005),
        paint: plain(p.surface || '#2f3439', { tons: 0.14, shadeA: 0.4 }),
        edge: 0.05, res: 0.8,
      },
    ];
    const n = Math.floor(len / legGap);
    for (let i = 0; i <= n; i++) {
      const x = -len / 2 + 0.6 + i * legGap;
      if (x > len / 2 - 0.6) break;
      pieces.push({
        pts: rectPts(x - 0.075, 0, 0.15, legTop, 3203 + i, 0.004),
        paint: plain(p.legColor || '#474c51', { tons: 0.16 }),
        dz: 0.04, dorder: -1, edge: 0.03,
      });
    }
    return { pieces };
  },

  // ── 工件：一块待装的立板，螺孔数可调。坐落在带面上，底边 = 带面高度 ────────────────────
  plate: (p = {}) => {
    const y = p.y ?? 0.95, w = p.w ?? 0.56, h = p.h ?? 0.42, lip = p.lip ?? 0.055;
    const cols = p.holes?.[0] ?? 3, rows = p.holes?.[1] ?? 2;
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -w / 2, y, w, h);
      D.rect(g, -w / 2 - 0.02, y + h - 0.04, w + 0.04, lip);
    }, { w: w + 0.08, h: y + h + lip + 0.04, name: 'plate' }), P2.rng(p.seed ?? 3301), { amp: 0.005 });
    const print = (P) => {
      const { box, g } = P;
      P.gradient(P2.shade(p.face || '#aeb4b9', 0.1), P2.shade(p.face || '#aeb4b9', -0.18), 0.5);
      P.felt(0.6);
      const y0 = y / (y + h + lip + 0.04);
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          const cx = box.x0 + box.w * (0.26 + i * 0.24), cy = box.y0 + box.h * (y0 + 0.16 + j * 0.26);
          g.fillStyle = P2.rgba('#33383d', 0.8);
          g.beginPath(); g.arc(cx, cy, box.w * 0.032, 0, 7); g.fill();
          g.strokeStyle = P2.rgba('#dee2e5', 0.45); g.lineWidth = Math.max(1, box.w * 0.011);
          g.beginPath(); g.arc(cx, cy, box.w * 0.05, 0, 7); g.stroke();
        }
      }
      P.innerShade(P2.rgba('#2b3035', 1), { alpha: 0.24, blurPx: 6 });
    };
    return { pieces: [{ pts, paint: print, res: 1.1, edge: 0.045 }] };
  },

  // ── 人偶：一张卡只能一个轮廓，人一旦是主体必须分层（躯干 / 裤腿 / 两臂各自成片）─────────
  // pose: 'screw' 右臂前伸下压 | 'stand' 两臂垂下
  figure: (p = {}) => {
    const pose = p.pose || 'screw';
    const cloth = p.cloth || '#3d5b78', clothPale = p.clothPale || '#527795';
    const legC = p.legColor || '#33506e';
    const s = p.seed ?? 3400;

    const torso = P2.roughen(P2.fromDrawing((g) => {
      D.ell(g, 0, 1.565, 0.113, 0.126);
      D.rect(g, -0.046, 1.42, 0.092, 0.11);
      D.poly(g, [[-0.245, 1.45], [0.245, 1.45], [0.212, 0.88], [-0.212, 0.88]]);
      D.poly(g, [[-0.245, 1.45], [-0.285, 1.2], [-0.225, 1.17], [-0.18, 1.43]]);
      D.poly(g, [[0.245, 1.45], [0.285, 1.2], [0.225, 1.17], [0.18, 1.43]]);
    }, { w: 1.2, h: 1.72, name: 'torso' }), P2.rng(s + 1), { amp: 0.005 });

    const legs = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-0.19, 0], [0.19, 0], [0.178, 0.92], [-0.178, 0.92]]);
    }, { w: 0.44, h: 0.94, name: 'legs' }), P2.rng(s + 3), { amp: 0.004 });

    const armL = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [[-0.23, 1.42], [-0.30, 1.0], [-0.22, 0.97], [-0.16, 1.4]]);
    }, { w: 0.7, h: 1.5, name: 'armL' }), P2.rng(s + 4), { amp: 0.004 });

    const armR = pose === 'stand'
      ? P2.roughen(P2.fromDrawing((g) => {
        D.poly(g, [[0.23, 1.42], [0.315, 0.97], [0.225, 0.94], [0.16, 1.4]]);
      }, { w: 0.7, h: 1.5, name: 'armR' }), P2.rng(s + 5), { amp: 0.004 })
      : P2.roughen(P2.fromDrawing((g) => {
        D.poly(g, [[0.2, 1.42], [0.47, 1.08], [0.415, 0.96], [0.15, 1.3]]);
      }, { w: 1.05, h: 1.5, name: 'armR' }), P2.rng(s + 5), { amp: 0.004 });

    const vestPrint = (P) => {
      const { box, g } = P;
      P.gradient(P2.shade(clothPale, 0.2), P2.shade(cloth, -0.14), 0.5);
      P.felt(0.8);
      for (const t of [0.215, 0.29]) {
        g.fillStyle = P2.rgba('#d6dcde', 0.88);
        g.fillRect(box.x0 + box.w * 0.315, box.y0 + box.h * t, box.w * 0.37, box.h * 0.026);
        g.fillStyle = P2.rgba('#f2f6f7', 0.5);
        g.fillRect(box.x0 + box.w * 0.315, box.y0 + box.h * t, box.w * 0.37, box.h * 0.008);
      }
      P.innerShade(P2.shade(cloth, -0.6), { alpha: 0.34, blurPx: 8 });
    };

    const legPrint = (P) => {
      const { box, g } = P;
      P.gradient(P2.shade(legC, 0.12), P2.shade(legC, -0.16), 0.5);
      P.felt(0.85);
      g.strokeStyle = P2.rgba('#1b2c3d', 0.6); g.lineWidth = Math.max(1.5, box.w * 0.03);
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.02);
      g.lineTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.9); g.stroke();
      g.strokeStyle = P2.rgba('#8fa6b8', 0.24); g.lineWidth = Math.max(1, box.w * 0.012);
      g.beginPath(); g.moveTo(box.x0 + box.w * 0.2, box.y0 + box.h * 0.3);
      g.lineTo(box.x0 + box.w * 0.2, box.y0 + box.h * 0.85); g.stroke();
      P.innerShade(P2.shade('#1f3145', 1), { alpha: 0.3, blurPx: 8 });
    };

    const armC = plain(legC, { tons: 0.18, shadeA: 0.36 });
    return {
      pieces: [
        { pts: legs, paint: legPrint, dorder: 1.0, edge: 0.055, solid: 0.4 },
        { pts: torso, paint: vestPrint, dorder: 0.0, edge: 0.07, solid: 0.4 },
        { pts: armL, paint: armC, dz: -0.05, dorder: -0.6, edge: 0.05, solid: 0.3 },
        { pts: armR, paint: armC, dz: -0.05, dorder: -0.7, edge: 0.05, solid: 0.3 },
      ],
    };
  },

  // ── 门架：一对立柱 + 横梁 + 两侧斜撑。厂房骨架，竖屏里"正后方一榀"就够撑起纵深 ──────────
  frame: (p = {}) => {
    const halfW = p.halfW ?? 1.5, h = p.h ?? 3.4, cw = p.cw ?? 0.16, bh = p.beamH ?? 0.26;
    const s = p.seed ?? 3600;
    const steel = plain(p.color || '#5b6167', { tons: 0.18, shadeA: 0.28 });
    const brace = plain(p.braceColor || '#4d5359', { tons: 0.16, shadeA: 0.3 });
    const pieces = [
      { pts: rectPts(-halfW - cw / 2, 0, cw, h, s + 1, 0.004), paint: steel, edge: 0.04 },
      { pts: rectPts(halfW - cw / 2, 0, cw, h, s + 2, 0.004), paint: steel, edge: 0.04 },
      {
        pts: rectPts(-halfW - cw / 2, h - bh, 2 * halfW + cw, bh, s + 3, 0.004),
        paint: plain(p.beamColor || '#666c72', { tons: 0.2 }), dorder: -0.5, edge: 0.045,
      },
    ];
    // 斜撑：是一根杆，不是一块三角面。填三角在 halfW 1.7 时会把半张画糊掉。
    const dh = (p.braceH ?? 0.9), rod = p.rod ?? 0.11;
    if (dh > 0) {
      const W = (ax, ay, bx, by) => {
        const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1;
        const nx = -dy / len * rod / 2, ny = dx / len * rod / 2;
        return [[ax + nx, ay + ny], [bx + nx, by + ny], [bx - nx, by - ny], [ax - nx, ay - ny]];
      };
      for (const sx of [-1, 1]) {
        pieces.push({
          pts: polyPts(W(sx * halfW * 0.2, h - bh - dh, sx * (halfW - cw * 1.6), h - bh - 0.02), s + 10 + sx, 0.003),
          paint: brace, dz: 0.05, dorder: -1.2, edge: 0.03,
        });
      }
    }
    return { pieces };
  },

  // ── 屠宰场吊轨：一根横梁 + 一只小车轮。静态，按 z 重复排出纵深 ────────────────────────
  // 竖屏里横向铺不开，所以吊轨不画成横贯画面的长条；每个 z 摆一榀，靠透视连成一条线。
  // 吊杆之前画成一根竖卡，近处会变成画面正中一根粗立柱，已删。
  overhead: (p = {}) => {
    const y = p.y ?? 3.32, halfW = p.halfW ?? 1.32, s = p.seed ?? 3650;
    const steel = plain(p.color || '#3b4248', { tons: 0.18, shadeA: 0.34 });
    return {
      pieces: [
        { pts: rectPts(-halfW, y, 2 * halfW, 0.13, s + 1, 0.003), paint: steel, edge: 0.038, res: 0.8 },
        { pts: circlePts(0, y + 0.065, 0.072, s + 3, 0.003), paint: PAINTS.iron, dz: 0.05, dorder: -1.1, edge: 0.024, res: 2 },
      ],
    };
  },

  // ── 悬挂胴体：吊钩 + 一片锥形肉卡 + 一道浅色中缝。整组跟着 conveyor 往镜头走 ────────────
  // 一张卡只能一个轮廓，肉身用对称八边形（凸），不要画成带凹口的腿——roughen 会自交。
  carcass: (p = {}) => {
    const top = p.top ?? 3.24, len = p.len ?? 1.18, w = p.w ?? 0.48;
    const s = p.seed ?? 3660, bodyTop = top - 0.46, bottom = bodyTop - len;
    const hip = w * 0.52, neck = w * 0.22;
    const body = P2.roughen(P2.fromDrawing((g) => {
      D.poly(g, [
        [-neck, bodyTop], [neck, bodyTop], [hip * 0.86, bodyTop - len * 0.24],
        [hip, bodyTop - len * 0.55], [w * 0.27, bottom], [-w * 0.27, bottom],
        [-hip, bodyTop - len * 0.55], [-hip * 0.86, bodyTop - len * 0.24],
      ]);
    }, { w: w + 0.08, h: bodyTop + 0.03, name: 'carcass' }), P2.rng(s + 1), { amp: 0.004 });
    const line = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -0.014, top - 0.5, 0.028, 0.5);
    }, { w: 0.1, h: top + 0.03, name: 'hook' }), P2.rng(s + 2), { amp: 0.002 });
    const seam = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -0.018, bottom + 0.12, 0.036, len * 0.64);
    }, { w: 0.1, h: bottom + len * 0.64 + 0.14, name: 'seam' }), P2.rng(s + 3), { amp: 0.002 });
    // 纯色剪影读成"红色盾牌"，加四道肋骨线才像胴体。这里只画线，不用 gradient+arc（那组合会整卡变黑）。
    const bodyPaint = (P) => {
      const { box, g } = P;
      const base = p.color || '#6e3a30';
      P.gradient(P2.shade(base, 0.14), P2.shade(base, -0.2), 0.5);
      P.felt(0.75);
      g.strokeStyle = P2.rgba('#e2c0a4', 0.38);
      g.lineWidth = Math.max(1, box.w * 0.016);
      for (let i = 0; i < 4; i++) {
        const f = 0.34 + i * 0.115;
        g.beginPath();
        g.moveTo(box.x0 + box.w * 0.29, box.y0 + box.h * f);
        g.lineTo(box.x0 + box.w * 0.71, box.y0 + box.h * (f + 0.022));
        g.stroke();
      }
      P.innerShade(P2.rgba('#351c17', 1), { alpha: 0.26, blurPx: 6 });
    };
    return {
      pieces: [
        { pts: line, paint: PAINTS.iron, dz: 0.02, dorder: 0.3, edge: 0.02 },
        { pts: body, paint: bodyPaint, edge: 0.045, res: 1.5 },
        { pts: seam, paint: plain(p.seam || '#b08a72', { tons: 0.16 }), dz: -0.05, dorder: -0.8, edge: 0.018, res: 1 },
      ],
    };
  },

  // ── 剪影资产：把 tools/topts.mjs 转出来的轮廓直接立成纸卡 ──────────────────────────────
  // 这一个零件顶掉后面所有"用矩形拼机器"的写法：形来自资产（可以越做越准），纸感来自 paint（可以随便换）。
  //   asset:      'chassis1913'   assets/pts/<名>.pts.json（注册表自动生成）
  //   w:          世界宽度；不给则用资产自己的 w
  //   paint:      整体改纸（压过 SVG 里写的 data-paint）
  //   paintLayers:{base:'steel', wheels:'iron'} 按片改纸（最具体，优先级最高）
  //   res:        印刷分辨率。默认 3 —— 镂空孔只有几个像素就会糊成一坨，这类小卡必须给足
  // 资产分两种：
  //   ① 单张剪影 { pts, holes } —— 一片
  //   ② 分层 { layers:[{name,pts,holes,paint}] } —— 一叠，片与片之间有厚度落差才是纸雕的读法
  silhouette: (p = {}) => {
    const A = ASSET[p.asset];
    if (!A) throw new Error(`parts.silhouette: 没有这个资产 —— ${p.asset}（先跑 tools/topts.mjs 生成）`);
    const k = (p.w ? p.w / A.w : 1) * (p.scale ?? 1);
    const amp = p.amp ?? 0.0035;                       // 毛边按世界单位给，不按资产原始单位
    const s0 = p.seed ?? 3901;
    const fit = (ring, seed) => P2.roughen(ring.map(([x, y]) => [x * k, y * k]), P2.rng(seed), { amp });
    const paper = (name, L) => {
      const key = (p.paintLayers && p.paintLayers[name]) || p.paint || L.paint || 'paper';
      if (typeof key === 'function') return key;
      const f = PAINTS[key];
      if (!f) throw new Error(`parts.silhouette: PAINTS 里没有 ${key}（${p.asset}.${name}）`);
      return f;
    };

    const layers = A.layers || [{ name: 'base', pts: A.pts, holes: A.holes, paint: null }];
    const dzStep = p.dzStep ?? 0.05;
    const ordStep = p.ordStep ?? 0.28;

    return {
      pieces: layers.map((L, i) => {
        const seed = s0 + i * 13;
        const holes = (p.holes === false ? [] : (L.holes || []))
          .filter((h) => h && h.length >= 4)
          .map((h, j) => fit(h.slice().reverse(), seed + 7 + j));   // 孔洞反向缠绕：nonzero 填充规则下，同向会互抵成空
        return {
          pts: fit(L.pts, seed),
          holes,
          paint: paper(L.name, L),
          // 后 -> 前：z 朝镜头推、order 变小（order 小 = 靠镜头）
          dz: i * dzStep,
          // 第 0 层（SVG 里最先写的）= 最靠后，dorder 为正；越往后越靠镜头
          dorder: layers.length > 1 ? ((layers.length - 1) / 2 - i) * ordStep : 0,
          edge: p.edge ?? 0.03,
          res: p.res ?? 3,
          solid: p.solid ?? 0.3,
          id: L.name,
        };
      }),
    };
  },

  // ── 1913 底盘（旧版：矩形拼的）──────────────────────────────────────────────────────
  // 注意：不要用"凹多边形一张卡"（座位/发动机/散热器三个凸起连成凹字）—— roughen 会把凹口
  // 的点推乱、轮廓自交，print 的裁切就失效，整块被填成黑。拆成各自独立的凸矩形卡才稳。
  // 侧视读法：细纵梁 + 上方三个凸起 + 两个大轮毂伸出梁的上下 → 一眼是车。
  chassis: (p = {}) => {
    const y0 = p.y ?? 0.12, L = p.L ?? 2.4, sk = p.skid ?? 0.14;
    const railY = y0 + sk, railH = p.rail ?? 0.26, topY = railY + railH;
    const halfL = L / 2, s = p.seed ?? 3700;
    const railC = p.railColor || '#a4aeb6';
    const hubY = railY + 0.16, hubR = p.hubR ?? 0.34, hubF = p.hubF ?? 0.29;
    const axR = -halfL + 0.24, axF = halfL - 0.42;
    const upH = p.upH ?? 0.44;                 // 三个凸起的高度
    const seat = [-halfL + 0.46, -halfL + 0.86], eng = [-0.52, 0.44], rad = [halfL - 0.26, halfL];

    const hubPrint = (P) => {
      const { box, g } = P;
      P.gradient(P2.shade('#3a4046', 0.1), P2.shade('#171a1d', -0.06), 0.45);
      P.felt(0.7);
      const cx = box.x0 + box.w / 2, cy = box.y0 + box.h / 2, r = Math.min(box.w, box.h) * 0.5;
      g.strokeStyle = P2.rgba('#7d868e', 0.6); g.lineWidth = Math.max(1.4, box.w * 0.035);
      g.beginPath(); g.arc(cx, cy, r * 0.66, 0, 7); g.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.66, cy + Math.sin(a) * r * 0.66); g.stroke();
      }
      g.fillStyle = P2.rgba('#9aa3aa', 0.72);
      g.beginPath(); g.arc(cx, cy, r * 0.16, 0, 7); g.fill();
    };

    return {
      pieces: [
        // 轮毂：伸出纵梁的上下 —— 这是"车"唯一可靠的轮廓证据
        { pts: circlePts(axR, hubY, hubR, s + 1), paint: hubPrint, dz: 0.13, dorder: -0.8, edge: 0.04 },
        { pts: circlePts(axF, hubY, hubF, s + 2), paint: hubPrint, dz: 0.135, dorder: -0.85, edge: 0.038 },
        // 垫木
        { pts: rectPts(-halfL + 0.16, 0, L - 0.32, sk, s + 3, 0.003), paint: plain('#33383d', { tons: 0.2 }), dz: -0.02, dorder: 0.3, edge: 0.03 },
        // 纵梁
        {
          pts: rectPts(-halfL, railY, L, railH, s + 4, 0.004),
          paint: (P) => {
            P.gradient(P2.shade(railC, 0.16), P2.shade(railC, -0.24), 0.5);
            P.felt(0.7);
            const { box, g } = P;
            g.fillStyle = P2.rgba('#e6ecf0', 0.5);
            g.fillRect(box.x0 + box.w * 0.02, box.y0 + box.h * 0.06, box.w * 0.96, Math.max(1, box.h * 0.1));
            P.innerShade(P2.rgba('#20262b', 1), { alpha: 0.22, blurPx: 6 });
          },
          edge: 0.042,
        },
        // 座位（后）
        { pts: rectPts(seat[0], topY - 0.03, seat[1] - seat[0], upH, s + 5, 0.004), paint: plain('#7a6038', { tons: 0.2 }), dz: -0.02, dorder: 0.2, edge: 0.035 },
        // 发动机（中）：纯色。这张卡的 inline print（gradient + arc）会整块渲染成黑色，
        // 换成 plain 就正常 —— 细节统一放到纵梁那张卡的印刷里补。
        { pts: rectPts(eng[0], topY - 0.03, eng[1] - eng[0], upH - 0.06, s + 6, 0.004),
          paint: plain('#8a939a', { tons: 0.2, shadeA: 0.3 }), dz: -0.01, dorder: 0.15, edge: 0.038 },
        // 散热器（前，比发动机高一截）
        { pts: rectPts(rad[0], topY - 0.03, rad[1] - rad[0], upH + 0.06, s + 7, 0.004), paint: metalPrint('#98a0a6', { rim: true, tone: 0.2 }), dz: 0.0, dorder: 0.1, edge: 0.036 },
      ],
    };
  },

  // ── 电批：批头朝下（底边 = 批头），绕它转才是"在拧"，不是举着一根棒子 ───────────────────
  driver: (p = {}) => {
    const tipY = p.tipY ?? 0.86;
    const pts = P2.roughen(P2.fromDrawing((g) => {
      D.rect(g, -0.026, tipY, 0.052, 0.075);
      D.rect(g, -0.038, tipY + 0.075, 0.076, 0.09);
      D.rect(g, -0.052, tipY + 0.16, 0.104, 0.12);
    }, { w: 0.13, h: 0.28 + tipY, name: 'driver' }), P2.rng(p.seed ?? 3501), { amp: 0.003 });
    return { pieces: [{ pts, paint: metalPrint(p.color || '#3a4046', { rim: false, tone: 0.2 }), edge: 0.03, solid: 0.2 }] };
  },

  // ── 通用纸卡：票 / 钱 / 价牌 / 快递盒 / 芯片，全靠参数换形与换纸 ────────────────────────
  // y 为底边高度，w/h 为世界尺寸。文字不印在卡上——那需要离屏 canvas 翻 y，且纸艺近景会糊；
  // 信息一律交给字幕，卡只负责颜色和轮廓。
  card: (p = {}) => {
    const w = p.w ?? 0.5, h = p.h ?? 0.34, y = p.y ?? 1.2;
    const s = p.seed ?? 3800;
    return {
      pieces: [{
        pts: rectPts(-w / 2, y, w, h, s, p.amp ?? 0.004),
        paint: plain(p.color || '#d8c9a4', { tons: p.tons ?? 0.14, shadeA: 0.32 }),
        edge: p.edge ?? 0.035, res: p.res ?? 1,
      }],
    };
  },

};
