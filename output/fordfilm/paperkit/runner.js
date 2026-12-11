// 【paperkit/runner.js】数据 → 纸雕场景的执行器。一期片子的全部内容写在 *.scene.json 里，这里只负责把数据摆成画面。
//
// 用法（scenes/s01.js 的全部代码）：
//     import spec from './s01.scene.json';
//     import { run } from '../paperkit/runner.js';
//     run(spec);
//
// 它做的事，按顺序：建舞台 → 铺地面 → 摆零件（含 repeat 阵列与 pieces 分层）→ 接动效 → 开跑。
// 它不知道"传送带""人偶"是什么，只认 part 名字。加零件改 parts.js，改画面改 scene.json，谁都不用碰这个文件。

import { createHarness } from '../harness.js';
import { PART } from './parts.js';

const PORTRAIT = () => innerHeight / Math.max(1, innerWidth) > 1.2;

/** 缓入缓出，给"走一格"用（方波走位像机器人，这条曲线才像机械启动又停稳） */
const smooth = (x) => x * x * (3 - 2 * x);

export function run(spec) {
  const S = spec.stage || {};
  const portrait = PORTRAIT();
  const view = (S.view && (portrait ? S.view.portrait : S.view.landscape)) || S.view || {};

  const H = createHarness({
    bounds: S.bounds || { x0: -14, x1: 14, z0: -16, z1: 8 },
    ground: S.ground || '#8a8c87',
    view,
    testView: S.testView || view,
    stock: S.stock || '#e8dfc6',
    autoOpen: S.autoOpen ?? false,
    roam: false,
    focus: S.focus || [0, 1.2, 0.9],
    lens: S.lens || {},
    light: S.light || {},
  });

  const bounds = S.bounds || { x0: -14, x1: 14, z0: -16, z1: 8 };
  const ctx = { bounds };
  const handles = {};   // group 名 → [{ h, x0, z, y0 }]
  let seedN = 0;

  const push = (key, item) => { (handles[key] || (handles[key] = [])).push(item); };

  for (const o of spec.objects || []) {
    const part = PART[o.part];
    if (!part) throw new Error(`runner: 没有这个零件 —— ${o.part}（parts.js 里没有）`);

    let out;
    try { out = part({ ...(o.p || {}), bounds: o.p?.bounds || bounds }, ctx); }
    catch (e) { throw new Error(`runner: 零件 ${o.part} 生成轮廓时崩了 —— ${e.message}`); }

    // 地面不是卡片，走 printGround
    if (out.ground) { H.printGround(out.ground); continue; }

    const rep = o.repeat;
    const slots = rep
      ? Array.from({ length: rep.count ?? 1 }, (_, i) => ({
        x: (o.x ?? 0) - (rep.span ?? 0) / 2 + i * (rep.gap ?? 1),
        z: o.z ?? 0,
      }))
      : [{ x: o.x ?? 0, z: o.z ?? 0 }];

    const key = o.group || o.id || o.part;

    for (const slot of slots) {
      for (const piece of out.pieces) {
        if (!piece.pts || piece.pts.some((q) => !q || q[0] == null || q[1] == null)) {
          throw new Error(`runner: 零件 ${o.part} 的轮廓有 undefined 点 —— fromDrawing 的 {w,h} 没包住形状`);
        }
        const _tag = `${o.part}#${slot.x.toFixed(2)}`;
        const h = (() => { try { return H.popup(piece.pts, piece.paint, {
          x: slot.x + (piece.dx || 0),
          z: slot.z + (piece.dz || 0),
          yaw: o.yaw ?? null,
          scale: o.scale ?? 1,
          edge: piece.edge ?? o.edge ?? 0.05,
          res: piece.res ?? o.res ?? 1,
          level: o.level ?? false,
          order: o.order != null ? o.order + (piece.dorder || 0) : null,
          solid: piece.solid ?? o.solid ?? 0,
          holes: piece.holes ?? null,
        }); } catch (e) { throw new Error(`runner: popup 失败于 ${_tag} —— ${e.message}`); } })();
        push(key, { h, x0: slot.x, z: slot.z, y0: h.group.position.y });
      }
    }
  }

  // 运镜：脚本里不该再出现 H.view.dist = ... 这类句子。缓推、绕、抬，都写在 scene.json 的 camera 段。
  if (spec.camera) {
    const dur = spec.duration || 6;
    const { from = {}, to = {}, ease = 'linear' } = spec.camera;
    const base = { dist: view.dist, pitch: view.pitch, yaw: view.yaw ?? 0 };
    const A = { ...base, ...from }, B = { ...A, ...to };
    H.onStep((t) => {
      const u = Math.min(1, t / dur);
      const k = ease === 'smooth' ? u * u * (3 - 2 * u) : u;
      for (const key of ['dist', 'pitch', 'yaw']) H.view[key] = A[key] + (B[key] - A[key]) * k;
      const ta = from.target || base.target, tb = to.target;
      if (tb) for (let i = 0; i < 3; i++) H.view.target[i] = ta[i] + (tb[i] - ta[i]) * k;
    });
  }

  // 动效：一个节拍函数算好，各 drive 自己取用。节拍在 JSON 里，动作在下面这四行里。
  const M = spec.motion;
  if (M) {
    H.onStep((t) => {
      const T = M.beat ?? 0.78, mv = M.move ?? 0.42;
      const u = (t % T) / T, n = Math.floor(t / T);
      const cyc = {
        t, u, n,
        prog: u < mv ? smooth(u / mv) : 1,          // 这一拍走完没有
        held: u >= mv,                               // 停住（= 可以干活的时间）
        k: u < mv ? 0 : (u - mv) / (1 - mv),         // 停住段的进度 0→1
      };
      for (const d of M.drives || []) {
        const drive = DRIVES[d.do];
        if (!drive) throw new Error(`runner: 没有这个动作 —— ${d.do}`);
        drive(d, cyc, handles);
      }
    });
  }

  if (!(S.autoOpen ?? false)) for (const h of H.hinges) h.reset(1);   // 开场即成品
  window.__H = H;
  H.start();
  return H;
}

// ── 动作库：每个动作只改"位置/角度"，不创造元素 ────────────────────────────────────────
const DRIVES = {

  /** 流水线步进：每拍走一格、停一段（停住那段才是能被干活的时间）
   *  axis: 'x' 横向（传送带穿画面）| 'z' 纵深（1913 装配线，工件朝镜头走来） */
  conveyor(d, cyc, H) {
    const group = H[d.target];
    if (!group) throw new Error(`runner: 动作找不到目标 —— ${d.target}`);
    const shift = (cyc.n + cyc.prog) * (d.gap ?? 1);

    if (d.axis === 'z') {
      const lo = d.lo ?? -13, hi = d.hi ?? 3, sp = hi - lo;
      const slope = d.slope ?? 0;   // 线斜着排：正对镜头时一列必是前遮后，斜了才有横向位移
      for (const it of group) {
        const z = (((it.z + shift - lo) % sp) + sp) % sp + lo;
        it.h.group.position.z = z;
        if (slope) it.h.group.position.x = it.x0 + slope * (z - lo);
      }
      return;
    }

    const span = d.span ?? 16;
    for (const it of group) {
      let x = it.x0 - shift;
      x = ((x + span / 2) % span + span) % span - span / 2;
      it.h.group.position.x = x;
    }
  },

  /** 拧：绕批头转 + 轻微下压。只在"停住"那段演，走的时候手收回原位 */
  screw(d, cyc, H) {
    const group = H[d.target];
    if (!group) throw new Error(`runner: 动作找不到目标 —— ${d.target}`);
    const w = cyc.held ? Math.sin(cyc.k * Math.PI) : 0;
    for (const it of group) {
      it.h.group.rotation.z = -w * (d.angle ?? 0.42);
      it.h.group.position.y = it.y0 - w * (d.press ?? 0.05);
    }
  },
};
