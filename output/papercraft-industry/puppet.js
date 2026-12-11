// papercraft / papercraft-industry / puppet.js
// 会走路的纸偶：六张剪影卡（躯干、头、两腿、两臂）拼一个 group，交给 harness 的 setHero 驱动。
// harness 已经写好步态、转向、侧倾、贴地、落步声与镜头跟随，这里只负责"人"这一件事。
// 面朝 +z。真高 = height；脚底在 y = 0。

import * as THREE from 'three';
import * as P2 from 'papercraft/lib/paperkit-2d.js';
import { makeCard } from 'papercraft/lib/paperkit-3d.js';

/** 纯色纸：纵向渐变 + 纤维 + 一道衣褶暗线，与场景里 P.person 的笔法一致。 */
const paintOf = (color) => (Pr) => {
  const { box, g } = Pr;
  Pr.gradient(P2.shade(color, 0.15), P2.shade(color, -0.26), 0.52);
  Pr.felt(0.9);
  Pr.draw(() => {
    g.fillStyle = P2.rgba(P2.shade(color, -0.36), 0.32);
    g.fillRect(box.x0 + box.w * 0.44, box.y0 + box.h * 0.08, box.w * 0.02, box.h * 0.46);
  });
  Pr.innerShade(P2.shade(color, -0.6), { alpha: 0.28, blurPx: 7 });
};

const circlePts = (cx, cy, r, n = 22) => {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 1.06]); }
  return out;
};

/**
 * makePuppet(H, opts) → { handle, stride }
 * handle: { group, pivot } 交给 H.setHero(handle, { stride })
 */
export function makePuppet(H, { robe = '#54473b', skin = '#e6d4b2', hat = '#2a231b', height = 2.4, seed = 3 } = {}) {
  const { paper } = H;
  const S = height / 3.6;                    // 尺寸系数（按 3.6 的母版缩放）
  const legLen = 1.52 * S, hipY = legLen, shoulderY = 2.72 * S;

  const group = new THREE.Group();           // 脚底原点
  const pivot = new THREE.Group();           // harness 用它做左右翻转（scale.x）与 body 的前倾
  const root = new THREE.Group();
  group.add(pivot); pivot.add(root);

  // 一张小卡只有零点几个单位宽：pxPerUnit 低了打印出来的色块会被描边吃掉（头会变成空环）
  const mk = (pts, color, s = seed) => makeCard(pts, {
    paper, paint: paintOf(color), thickness: 0.05 * S, edgeWidth: 0.022 * S,
    pxPerUnit: 190 * S, effects: 1, seed: s, back: 'kraft',
  });

  // 一件长袍从肩到膝，一整片：拆成两片会在接缝处露出一圈白色纸芯，像解剖图
  root.add(mk([[-0.30 * S, 2.62 * S], [0.30 * S, 2.62 * S], [0.40 * S, 2.22 * S], [0.44 * S, hipY],
    [0.53 * S, 0.80 * S], [-0.53 * S, 0.80 * S], [-0.44 * S, hipY], [-0.40 * S, 2.22 * S]], robe, seed));

  // 头
  const head = mk(circlePts(0, 3.10 * S, 0.335 * S), skin, seed + 1);
  root.add(head);
  // 幞头：一道墨片压在头顶
  const cap = mk([[-0.36 * S, 3.19 * S], [0.36 * S, 3.19 * S], [0.325 * S, 3.42 * S], [-0.325 * S, 3.42 * S]], hat, seed + 2);
  root.add(cap);

  // 腿：各自一个 pivot 挂在髋部，绕 x 轴前后摆
  const legPts = [[-0.155 * S, 0], [0.155 * S, 0], [0.14 * S, -legLen], [-0.14 * S, -legLen]];
  const legL = new THREE.Group(); legL.position.set(-0.15 * S, hipY, 0); root.add(legL);
  legL.add(mk(legPts, P2.shade(robe, -0.22), seed + 3));
  const legR = new THREE.Group(); legR.position.set(0.15 * S, hipY, 0); root.add(legR);
  legR.add(mk(legPts, P2.shade(robe, -0.12), seed + 4));

  // 臂：挂在肩，摆幅收小一点（袖子）
  const armPts = [[-0.10 * S, 0], [0.10 * S, 0], [0.09 * S, -1.02 * S], [-0.09 * S, -1.02 * S]];
  const armL = new THREE.Group(); armL.position.set(-0.365 * S, shoulderY - 0.06 * S, 0.03 * S); armL.rotation.z = 0.09; root.add(armL);
  armL.add(mk(armPts, P2.shade(robe, -0.06), seed + 5));
  const armR = new THREE.Group(); armR.position.set(0.365 * S, shoulderY - 0.06 * S, -0.03 * S); armR.rotation.z = -0.09; root.add(armR);
  armR.add(mk(armPts, P2.shade(robe, -0.2), seed + 6));

  // 步态：walked 是走过的世界距离，gait 是 0..1 的行走强度（停下时归零，腿会自己收回去）
  const stepLen = 1.45 * S;
  const stride = (walked, gait) => {
    const ph = (walked / stepLen) * Math.PI;          // 半步一摆：左右腿正好反相
    const sw = Math.sin(ph) * 0.52 * gait;
    legL.rotation.x = sw; legR.rotation.x = -sw;
    armL.rotation.x = -sw * 0.62; armR.rotation.x = sw * 0.62;
    root.position.y = Math.abs(Math.cos(ph)) * 0.05 * S * gait;   // 一步一颠
  };
  stride(0, 0);

  return { handle: { group, pivot }, stride, parts: { root, legL, legR, armL, armR, head } };
}
