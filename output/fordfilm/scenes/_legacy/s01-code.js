// fordfilm / scenes/s01.js —— 第一镜：当代车间，一条流水线，一个人
// 文案"高考结束那天…你站上流水线，一天拧三千个螺丝"。这一镜要给"重复"的重量，不是给人脸。
//
// 三条竖屏硬约束（前两版都栽在这上面）：
//   1. 竖屏水平视野只有 ±13°，两侧的东西全在画外 —— 纵深只能靠"后墙 + 正面隧道"，不能靠左右摆开；
//   2. 元素超过五个就糊成一团，这一镜只留：后墙 / 一盏灯 / 传送带（含工件）/ 人（含电批）；
//   3. order 必须显式排：工件默认会盖在人身上（人是在带子前面的），层次一乱整镜就废。
//
// 构图：过肩。他背对镜头站在前景，带子在他前面横穿，工件一件接一件从他肩侧滑过去。

import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { createHarness } from '../harness.js';
import { C, D, plain, woodPrint, stonePrint, metalPrint, clothPrint, SHAPE } from '../kit.js';

const PORTRAIT = innerHeight / Math.max(1, innerWidth) > 1.2;
const VIEW = PORTRAIT
  ? { pitch: 12, dist: 7.2, target: [0.05, 1.44, 0.1] }
  : { pitch: 13, dist: 10.5, target: [0.05, 1.42, 0.1] };

// 当代车间的光：冷白荧光，和 1896 那个暖黄木棚刻意拉开
const H = createHarness({
  bounds: { x0: -14, x1: 14, z0: -16, z1: 8 }, ground: '#8a8c87',
  view: VIEW,
  testView: { dist: 7, target: [0.05, 1.44, 0.1] },
  // order 同时是立起延迟的排序键（delay = 0.1 + order*0.09）：order 排到 60 就要等 5.5 秒才立。
  // 这一镜是"人已经在车间里"，不需要搭景过程，所以关掉 autoOpen，开场前统一置为立好。
  stock: '#e8dfc6', autoOpen: false, roam: false,
  focus: [0, 1.2, 0.9],
  lens: { greenDesat: 0.08, haze: '#39404a', hazeStart: 22, hazeEnd: 60, hazeAmount: 0.12, exposure: 1.08, contrast: 1.18, saturation: 0.8, focusBand: 0.9, maxBlur: 3.5, aoTint: '#1b2026' },
  light: { key: '#e6eef8', keyIntensity: 2.55, fill: '#5d6c80', fillIntensity: 0.95, leak: '#2a323b', softness: 0.34 },
});
const popup = (pts, paint, o) => H.popup(pts, paint, o);
let rnd = P2.rng(20261209);

const F = {
  concrete: '#8a8c87', concretePale: '#989a94',
  steel: '#6b7075', steelDark: '#474c51', steelPale: '#8b9196',
  belt: '#2f3439', beltEdge: '#20242a',
  cloth: '#2b4360', clothPale: '#3c5a76',
  line: '#c2a038',
};

// ---- 地面：水泥 + 油污 + 黄安全线 ------------------------------------------------------------------------
H.printGround(({ g, X, Z, rnd: gr, washes, torn }) => {
  washes([F.concrete, F.concretePale, '#82847f', F.concretePale, '#787a75']);
  torn([[-14, -13], [14, -13], [14, 8], [-14, 8]], P2.rgba('#3c3f3b', 0.2));
  for (let i = 0; i < 22; i++) {
    const cx = -9 + gr() * 18, cz = -10 + gr() * 16;
    g.fillStyle = P2.rgba('#2d302c', 0.09 + gr() * 0.1);
    g.beginPath(); g.ellipse(X(cx), Z(cz), 14 + gr() * 44, 5 + gr() * 13, gr() * 3, 0, 7); g.fill();
  }
  // 黄线：工位作业区，沿 x 切两道
  for (const zz of [-0.6, 2.35]) {
    g.fillStyle = P2.rgba(F.line, 0.6);
    g.fillRect(X(-13), Z(zz) - 2.6, X(13) - X(-13), 5.2);
  }
  // 吊灯落在地上的暖光斑：没有它，灯只是个挂件
  {
    const gl = g.createRadialGradient(X(0.1), Z(-3.4), 1, X(0.1), Z(-3.4), 130);
    gl.addColorStop(0, P2.rgba('#e8d8b4', 0.3));
    gl.addColorStop(1, P2.rgba('#e8d8b4', 0));
    g.fillStyle = gl;
    g.beginPath(); g.ellipse(X(0.1), Z(-3.4), 150, 90, 0, 0, 7); g.fill();
  }
  for (let i = 0; i < 30; i++) {
    const x = -10 + gr() * 20, z = -6 + gr() * 12;
    g.strokeStyle = P2.rgba('#383b37', 0.13 + gr() * 0.1); g.lineWidth = 1.2;
    g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + (gr() - 0.5) * 1.5), Z(z + (gr() - 0.5) * 0.5)); g.stroke();
  }
});

// ---- 后墙：这一镜的地基。没有它上半张画面就是天空，工业感立刻散 -------------------------------
popup([[-7, 0], [7, 0], [7, 7.5], [-7, 7.5]], plain('#5f666c', { tons: 0.08, shade: 0.3, shadeA: 0.12, felt: 0.25 }), {
  z: -9.5, edge: 0.07, res: 1.6, level: true, order: 60,
});
// 墙上的窗带：一片发亮的横条，是这一镜唯一的光源感
for (let i = 0; i < 4; i++) {
  const x = -2.55 + i * 1.7;
  popup([[x - 0.66, 3.15], [x + 0.66, 3.15], [x + 0.66, 4.35], [x - 0.66, 4.35]],
    (Pr) => { Pr.gradient('#c9d5df', '#8e9ca8', 0.5); Pr.felt(0.7); },
    { z: -9.35, edge: 0.04, res: 0.75, level: true, order: 58 });
}
popup([[-4.0, 3.0], [4.0, 3.0], [4.0, 3.15], [-4.0, 3.15]], plain(F.steelDark, { tons: 0.2 }), { z: -9.3, edge: 0.03, res: 0.7, level: true, order: 57 });
popup([[-4.0, 4.35], [4.0, 4.35], [4.0, 4.5], [-4.0, 4.5]], plain(F.steelDark, { tons: 0.2 }), { z: -9.3, edge: 0.03, res: 0.7, level: true, order: 57 });

// 吊灯：一盏，垂在人物正上方。它在画面里给"上面有天花板"这个信息
popup([[-0.014, 3.6], [0.014, 3.6], [0.014, 5.6], [-0.014, 5.6]], plain(F.steelDark, { tons: 0.1 }), { z: -3.4, edge: 0.012, level: true, order: 52 });
popup([[-0.26, 3.36], [0.26, 3.36], [0.17, 3.62], [-0.17, 3.62]],
  (Pr) => { Pr.gradient('#fff2d4', '#e6bd77', 0.55); Pr.felt(0.85); },
  { z: -3.4, edge: 0.035, level: true, order: 51 });

// ---- 传送带：横穿画面。带面加厚到 0.22，不然细成一条黑线 ------------------------------------------
const BELT_Y = 0.95, BELT_Z = 0, BELT_LEN = 18;
popup([[-BELT_LEN / 2, BELT_Y - 0.44], [BELT_LEN / 2, BELT_Y - 0.44], [BELT_LEN / 2, BELT_Y - 0.22], [-BELT_LEN / 2, BELT_Y - 0.22]],
  metalPrint(F.beltEdge, { rim: false, tone: 0.16 }), { z: BELT_Z + 0.03, edge: 0.045, res: 0.8, level: true, order: 42 });
popup([[-BELT_LEN / 2, BELT_Y - 0.22], [BELT_LEN / 2, BELT_Y - 0.22], [BELT_LEN / 2, BELT_Y], [-BELT_LEN / 2, BELT_Y]],
  plain(F.belt, { tons: 0.14, shadeA: 0.4 }), { z: BELT_Z, edge: 0.05, res: 0.8, level: true, order: 41 });
for (let x = -8.4; x <= 8.4; x += 1.4) {
  popup([[x - 0.075, 0], [x + 0.075, 0], [x + 0.075, BELT_Y - 0.44], [x - 0.075, BELT_Y - 0.44]],
    plain(F.steelDark, { tons: 0.16 }), { z: BELT_Z + 0.04, edge: 0.03, level: true, order: 40 });
}

// ---- 工件：待装的立板，六颗螺孔。一件接一件经过，就是"三千个" ------------------------------------
const partPts = P2.roughen(P2.fromDrawing((g) => {
  D.rect(g, -0.28, BELT_Y, 0.56, 0.42);
  D.rect(g, -0.3, BELT_Y + 0.38, 0.6, 0.055);
}, { w: 0.7, h: 0.48 + BELT_Y, name: 'part' }), rnd, { amp: 0.005 });

const partPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade('#aeb4b9', 0.1), P2.shade('#959ba0', -0.18), 0.5);
  P.felt(0.6);
  const y0 = BELT_Y / (0.48 + BELT_Y);                 // 带面在卡面上的比例位置
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 2; j++) {
      const cx = box.x0 + box.w * (0.26 + i * 0.24), cy = box.y0 + box.h * (y0 + 0.16 + j * 0.26);
      g.fillStyle = P2.rgba('#33383d', 0.8);
      g.beginPath(); g.arc(cx, cy, box.w * 0.032, 0, 7); g.fill();
      g.strokeStyle = P2.rgba('#dee2e5', 0.45); g.lineWidth = Math.max(1, box.w * 0.011);
      g.beginPath(); g.arc(cx, cy, box.w * 0.05, 0, 7); g.stroke();
    }
  }
  P.innerShade(P2.rgba('#2b3035', 1), { alpha: 0.24, blurPx: 6 });
};

const SPAN = 16, GAP_X = 0.95, BEAT = 0.78;
const parts = [];
for (let i = 0; i < Math.round(SPAN / GAP_X); i++) {
  const x0 = -SPAN / 2 + i * GAP_X;
  const h = popup(partPts, partPrint, { x: x0, z: BELT_Z - 0.04, edge: 0.045, res: 1.1, level: true, order: 34 });
  parts.push({ h, x0 });
}

// ---- 工人：背对镜头，不给脸 —— 这个人就是"你" --------------------------------------------------
// 一张卡只能有一个轮廓，人一旦是主体就必须分层（车身那张经验）：躯干/两臂/两腿各自成片，
// 靠 edge 的暗边和深浅差读体积。整块单卡在冷光下只会糊成一团蓝布。
const torsoPts = P2.roughen(P2.fromDrawing((g) => {
  D.ell(g, 0, 1.565, 0.113, 0.126);                                          // 头
  D.rect(g, -0.046, 1.42, 0.092, 0.11);                                     // 脖
  D.poly(g, [[-0.245, 1.45], [0.245, 1.45], [0.212, 0.88], [-0.212, 0.88]]);  // 躯干
  D.poly(g, [[-0.245, 1.45], [-0.285, 1.2], [-0.225, 1.17], [-0.18, 1.43]]);  // 左肩
  D.poly(g, [[0.245, 1.45], [0.285, 1.2], [0.225, 1.17], [0.18, 1.43]]);      // 右肩
}, { w: 1.2, h: 1.72, name: 'torso' }), P2.rng(7001), { amp: 0.005 });

const legPts = P2.roughen(P2.fromDrawing((g) => {
  D.poly(g, [[-0.19, 0], [0.19, 0], [0.178, 0.92], [-0.178, 0.92]]);
}, { w: 0.44, h: 0.94, name: 'legs' }), P2.rng(7003), { amp: 0.004 });

// 裤腿的中缝用印刷给，不再靠两张卡的缝
const legPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade('#33506e', 0.12), P2.shade('#26405a', -0.16), 0.5);
  P.felt(0.85);
  g.strokeStyle = P2.rgba('#1b2c3d', 0.6); g.lineWidth = Math.max(1.5, box.w * 0.03);
  g.beginPath(); g.moveTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.02);
  g.lineTo(box.x0 + box.w * 0.5, box.y0 + box.h * 0.9); g.stroke();
  g.strokeStyle = P2.rgba('#8fa6b8', 0.24); g.lineWidth = Math.max(1, box.w * 0.012);
  g.beginPath(); g.moveTo(box.x0 + box.w * 0.2, box.y0 + box.h * 0.3);
  g.lineTo(box.x0 + box.w * 0.2, box.y0 + box.h * 0.85); g.stroke();
  P.innerShade(P2.shade('#1f3145', 1), { alpha: 0.3, blurPx: 8 });
};

const armLPts = P2.roughen(P2.fromDrawing((g) => {
  D.poly(g, [[-0.23, 1.42], [-0.30, 1.0], [-0.22, 0.97], [-0.16, 1.4]]);
}, { w: 0.7, h: 1.5, name: 'armL' }), P2.rng(7004), { amp: 0.004 });

const armRPts = P2.roughen(P2.fromDrawing((g) => {
  D.poly(g, [[0.2, 1.42], [0.47, 1.08], [0.415, 0.96], [0.15, 1.3]]);
}, { w: 1.05, h: 1.5, name: 'armR' }), P2.rng(7005), { amp: 0.004 });

// 背心：深蓝底 + 两道反光条
const vestPrint = (P) => {
  const { box, g } = P;
  P.gradient(P2.shade(F.clothPale, 0.2), P2.shade(F.cloth, -0.14), 0.5);
  P.felt(0.8);
  for (const t of [0.215, 0.29]) {
    g.fillStyle = P2.rgba('#d6dcde', 0.88);
    g.fillRect(box.x0 + box.w * 0.315, box.y0 + box.h * t, box.w * 0.37, box.h * 0.026);
    g.fillStyle = P2.rgba('#f2f6f7', 0.5);
    g.fillRect(box.x0 + box.w * 0.315, box.y0 + box.h * t, box.w * 0.37, box.h * 0.008);
  }
  P.innerShade(P2.shade(F.cloth, -0.6), { alpha: 0.34, blurPx: 8 });
};

const WORKER_X = -0.05, WORKER_Z = 0.95;
const armC = plain('#33506e', { tons: 0.18, shadeA: 0.36 });
popup(legPts, legPrint, { x: WORKER_X, z: WORKER_Z, scale: 1.06, yaw: 0.13, edge: 0.055, order: 14, solid: 0.4 });
popup(torsoPts, vestPrint, { x: WORKER_X, z: WORKER_Z, scale: 1.06, yaw: 0.13, edge: 0.07, order: 13, solid: 0.4 });
popup(armLPts, armC, { x: WORKER_X, z: WORKER_Z - 0.05, scale: 1.06, yaw: 0.13, edge: 0.05, order: 12.4, solid: 0.3 });
popup(armRPts, armC, { x: WORKER_X, z: WORKER_Z - 0.05, scale: 1.06, yaw: 0.13, edge: 0.05, order: 12.3, solid: 0.3 });

// 电批：批头朝下（底边 = 批头），hinge 绕它转 —— 是手腕在拧，不是举着一根棒子
const TIP_Y = 0.86;
const driverPts = P2.roughen(P2.fromDrawing((g) => {
  D.rect(g, -0.026, TIP_Y, 0.052, 0.075);            // 批头
  D.rect(g, -0.038, TIP_Y + 0.075, 0.076, 0.09);     // 机身
  D.rect(g, -0.052, TIP_Y + 0.16, 0.104, 0.12);      // 手柄
}, { w: 0.13, h: 0.28 + TIP_Y, name: 'driver' }), P2.rng(7002), { amp: 0.003 });
const driver = popup(driverPts, metalPrint('#3a4046', { rim: false, tone: 0.2 }), {
  x: WORKER_X + 0.36, z: WORKER_Z - 0.42, scale: 1.06, edge: 0.03, order: 11, solid: 0.2,
});
const DRIVER_Y0 = driver.group.position.y;

// ---- 动：工件流动 + 手摆 --------------------------------------------------------------------------
H.onStep((t) => {
  // 步进：每个节拍里 42% 时间走一格、58% 停住。停住的那段就是"拧"的时间。
  const T = BEAT, u = (t % T) / T, n = Math.floor(t / T);
  const mv = 0.42;
  const prog = u < mv ? ((u / mv) ** 2) * (3 - 2 * (u / mv)) : 1;
  const shift = (n + prog) * GAP_X;
  for (const p of parts) {
    let x = p.x0 - shift;
    x = ((x + SPAN / 2) % SPAN + SPAN) % SPAN - SPAN / 2;
    p.h.group.position.x = x;
  }
  // 停住时拧：前 0.12 压下去、转到 0.55 弧度、再回
  const k = u < mv ? 0 : (u - mv) / (1 - mv);
  const w = Math.sin(k * Math.PI);
  driver.group.rotation.z = -w * 0.42;
  driver.group.position.y = DRIVER_Y0 - w * 0.05;
});

for (const h of H.hinges) h.reset(1);   // 开场即成品
window.__H = H;
H.start();
