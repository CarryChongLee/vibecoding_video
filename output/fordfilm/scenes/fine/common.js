// 逐镜精修样板共用件：自定义调色板、印刷函数、结构件、纸人、灯光与镜头。
// 用法：各 scene.js 从这里 import，esbuild 会打进各自独立 bundle。
import * as P2 from '../../lib/paperkit-2d.js';
import { layeredCard } from '../../lib/paperkit-3d.js';

export { P2, layeredCard };

export function palette(main) {
  const base = {
    page: '#f2ead8', ground: '#b4ad9c', groundDark: '#9a9487',
    ink: '#3a2c20', shadow: '#6b4f30', paper: '#e8dfc6',
    steel: '#6f7780', steelDark: '#454c54', warm: '#e6bd77',
    cream: '#f5ecd6', red: '#a84532', blue: '#405d72', green: '#5c7259',
  };
  return { ...base, ...main };
}

export function print(col, opts = {}) {
  return (P) => {
    const { box } = P;
    P.gradient(P2.shade(col, opts.light ?? 0.14), P2.shade(col, opts.dark ?? -0.16), 0.44);
    P.felt(opts.felt ?? 0.5);
    for (const m of opts.marks || []) {
      P.marks(m.type, {
        color: m.color || P2.shade(col, -0.42), alpha: m.alpha ?? 0.4,
        size: m.size ?? 0.05, density: m.density, angle: m.angle,
        region: m.region ? { ...box, ...m.region } : undefined,
      });
    }
    if (opts.draw) P.draw((g) => opts.draw({ g, box, P }));
    P.innerShade(P2.shade(col, -0.68), { alpha: opts.shade ?? 0.38, blurPx: opts.blur ?? 7 });
  };
}

// 卡片上写字：print 的画布是 (ppu,0,0,-ppu,...) 翻转坐标系，直接 fillText 会把字形放大 ppu 倍并上下镜像，
// 所以文字一律走这里：size 用形状单位（如 0.3），内部换到像素坐标系绘制，字形才正。
export function text(P, str, x, y, size = 0.2, color = '#3a2c20', opts = {}) {
  const g = P.g;
  const m = g.getTransform();
  const px = Math.max(6, Math.round(size * m.a));
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = color;
  g.font = `${opts.weight || 'bold'} ${px}px ${opts.font || '"Microsoft YaHei","PingFang SC",sans-serif'}`;
  g.textAlign = opts.align || 'left';
  g.textBaseline = opts.baseline || 'alphabetic';
  if (opts.alpha != null) g.globalAlpha = opts.alpha;
  g.fillText(str, m.a * x + m.e, m.d * y + m.f);
  g.restore();
}

export function groundPrint(C, opts = {}) {
  return ({ g, ppu, X, Z, rnd, washes, torn, ribbon, drifts }) => {
    washes([C.groundDark, C.ground, C.ground, C.ground, P2.shade(C.ground, 0.09)]);
    for (const [fx, fz, fw, fd] of [[11, -15, 16, 11], [-13, -20, 15, 12], [14, 6, 18, 13], [-15, 8, 14, 10]]) {
      torn([[fx - fw / 2, fz - fd / 2], [fx + fw / 2, fz - fd / 2],
            [fx + fw / 2, fz + fd / 2], [fx - fw / 2, fz + fd / 2]], P2.rgba(P2.shade(C.ground, 0.08), 0.6));
    }
    for (const L of opts.lines || [{ z: -0.7, color: C.warm, h: 0.1, alpha: 0.55 }, { z: 2.4, color: C.warm, h: 0.1, alpha: 0.5 }]) {
      g.fillStyle = P2.rgba(L.color || C.warm, L.alpha ?? 0.55);
      g.fillRect(X(-13), Z(L.z) - L.h * ppu, X(13) - X(-13), L.h * ppu * 2);
    }
    if (opts.rope) {
      const ropeX = () => opts.rope.x ?? 0;
      ribbon(ropeX, opts.rope.w ?? 0.12, P2.rgba(opts.rope.color || '#8d7f62', 0.7));
    }
    if (opts.spot !== false) {
      const sx = opts.spot?.x ?? 0, sz = opts.spot?.z ?? -1.2;
      const gl = g.createRadialGradient(X(sx), Z(sz), 1, X(sx), Z(sz), 150);
      gl.addColorStop(0, P2.rgba(C.cream, opts.spot?.alpha ?? 0.28));
      gl.addColorStop(1, P2.rgba(C.cream, 0));
      g.fillStyle = gl; g.beginPath(); g.ellipse(X(sx), Z(sz), 155, 95, 0, 0, 7); g.fill();
    }
    for (let i = 0; i < (opts.stains ?? 26); i++) {
      const x = -13 + rnd() * 26, z = -15 + rnd() * 23;
      g.fillStyle = P2.rgba(C.ink, 0.06 + rnd() * 0.09);
      g.beginPath(); g.ellipse(X(x), Z(z), 12 + rnd() * 38, 4 + rnd() * 11, rnd() * 3, 0, 7); g.fill();
    }
    drifts((x, y) => {
      g.strokeStyle = P2.rgba(P2.shade(C.ground, -0.35), 0.34);
      g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 7, y - 3 - rnd() * 5); g.stroke();
    });
  };
}

export function makeKit(H, seed) {
  const rnd = P2.rng(seed);
  const rect = (w, h, y = 0, amp = 0.006) =>
    P2.roughen(P2.shape.rect(w, h).map(([x, py]) => [x, py + y]), rnd, { amp });
  const popup = (pts, paint, o = {}) => H.popup(pts, paint, {
    edge: 0.04, res: 1, solid: 0.3, ...o,
  });
  return { rnd, rect, popup, between: (a, b) => a + rnd() * (b - a) };
}

export function wall(H, K, C, { z = -9.5, color = C.steel, windows = 4, order = 60 } = {}) {
  const { rect, popup } = K;
  const out = [popup(rect(14, 7.5), print(color, {
    marks: [{ type: 'dot', size: 0.022, density: 0.8 }, { type: 'tick', size: 0.04, density: 0.65 }],
  }), { x: 0, z, order, level: true, solid: 2 })];
  const span = (windows - 1) * 1.7;
  for (let i = 0; i < windows; i++) {
    const x = -span / 2 + i * 1.7;
    out.push(popup(rect(1.32, 1.2, 3.15), print(C.warm, {
      light: 0.3, dark: -0.2, felt: 0.85, shade: 0.2,
      draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.ink, 0.22); P.g.fillRect(b.x0, b.y0 + b.h * 0.62, b.w, b.h * 0.06); },
    }), { x, z: z + 0.15, order: order - 2, level: true, edge: 0.03, res: 0.8 }));
  }
  for (const y of [3.0, 4.42]) {
    out.push(popup(rect(span + 2.9, 0.15, y), print(P2.shade(color, -0.28)),
      { x: 0, z: z + 0.2, order: order - 3, level: true, edge: 0.025 }));
  }
  return out;
}

export function lamp(H, K, C, x, z, { y = 3.36, top = 5.6 } = {}) {
  const { rect, popup } = K;
  const rope = popup(rect(0.03, top - y - 0.24, y + 0.24), print(C.steelDark),
    { x, z, order: 52, level: true, edge: 0.012 });
  const shadePts = P2.roughen([[-0.26, y], [0.26, y], [0.17, y + 0.26], [-0.17, y + 0.26]], K.rnd, { amp: 0.004 });
  const shade = popup(shadePts, print(C.cream, {
    light: 0.35, dark: -0.05, felt: 0.9, shade: 0.18,
    draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.warm, 0.75); P.g.fillRect(b.x0, b.y0, b.w, b.h * 0.22); },
  }), { x, z, order: 51, level: true, edge: 0.035 });
  H.glowing(shade.group);
  return [rope, shade];
}

export function belt(H, K, C, z = 0, len = 18) {
  const { popup } = K;
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, -len / 2, 0.51, len, 0.16, 0.03);
    D.rect(g, -len / 2, 0.95, len, 0.09, 0.02);
    for (let x = -len / 2 + 0.7; x < len / 2; x += 1.4) D.rect(g, x, 0, 0.09, 0.55, 0.02);
  }, { w: len, h: 1.1, name: 'belt' });
  return popup(pts, print(C.steel, {
    marks: [{ type: 'line', size: 0.05, angle: 0, alpha: 0.35 }],
    draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.warm, 0.35); P.g.fillRect(b.x0, b.y0 + b.h * 0.44, b.w, b.h * 0.05); },
  }), { x: 0, z, order: 41, level: true, solid: 1.1, res: 0.8 });
}

export function plate(H, K, C, x, z, { y = 0.95, order = 34, group = 'parts' } = {}) {
  const { rect, popup } = K;
  return popup(rect(0.72, 0.09, y), print(C.steel, {
    marks: [{ type: 'line', size: 0.06, alpha: 0.4 }],
  }), { x, z, order, level: true, group, edge: 0.03, res: 0.9 });
}

export function worker(H, K, C, x, z, { cloth = C.blue, pose = 'stand', scale = 1, order = 13, yaw = 0, group = null } = {}) {
  const [pts, paint] = P2.drawnPiece((g, ink) => {
    g.fillStyle = ink(P2.shade(cloth, -0.18)); P2.draw2.rect(g, -0.13, 0, 0.26, 0.64, 0.05);
    g.fillStyle = ink(cloth); P2.draw2.poly(g, [[-0.34, 0.58], [0.34, 0.58], [0.24, 1.46], [-0.24, 1.46]]);
    g.fillStyle = ink(C.cream, 'print'); P2.draw2.rect(g, -0.24, 0.86, 0.48, 0.075);
    g.fillStyle = ink('#e0c39b'); P2.draw2.ell(g, 0, 1.62, 0.19, 0.21);
    g.fillStyle = ink(P2.shade(cloth, -0.32)); P2.draw2.poly(g, [[-0.45, 1.78], [0.45, 1.78], [0, 2.02]]);
    if (pose === 'screw') {
      g.fillStyle = ink(P2.shade(cloth, 0.18)); P2.draw2.poly(g, [[0.2, 1.2], [0.62, 0.95], [0.68, 0.82], [0.24, 1.02]]);
    }
  }, { w: 0.95, h: 2.05, name: 'worker' });
  const o = { x, z, yaw, scale, order, sway: 0.28, solid: 0.35, edge: 0.032 };
  if (group) o.group = group;
  return H.popup(pts, paint, o);
}

export function chassis(H, K, C, x, z, { order = 30, scale = 1, group = 'cars', seed = 1 } = {}) {
  const { rnd, rect, popup } = K;
  const rail = popup(rect(2.3 * scale, 0.22 * scale, 0.26 * scale), print(C.steel, {
    marks: [{ type: 'line', size: 0.05, alpha: 0.45 }],
  }), { x, z, order, level: true, group, solid: 0.5 });
  const body = popup(rect(1.85 * scale, 0.38 * scale, 0.62 * scale), print(P2.shade(C.steel, 0.16), {
    marks: [{ type: 'line', size: 0.045, angle: 0, alpha: 0.4 }],
    draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.warm, 0.4); P.g.fillRect(b.x0, b.y0 + b.h * 0.8, b.w, b.h * 0.06); },
  }), { x: x + 0.05 * scale, z, order: order - 0.05, level: true, group, solid: 0.38 });
  const cab = popup(rect(0.72 * scale, 0.5 * scale, 0.86 * scale), print(P2.shade(C.steel, 0.24), {
    marks: [{ type: 'dot', size: 0.028, density: 0.7, alpha: 0.4 }],
  }), { x: x - 0.34 * scale, z, order: order - 0.08, level: true, group, solid: 0.3 });
  const hood = popup(rect(0.82 * scale, 0.28 * scale, 0.74 * scale), print(P2.shade(C.steel, 0.08), {
    marks: [{ type: 'line', size: 0.035, angle: Math.PI / 2, alpha: 0.45 }],
  }), { x: x + 0.68 * scale, z, order: order - 0.1, level: true, group, solid: 0.28 });
  const engine = popup(rect(0.62 * scale, 0.38 * scale, 0.48 * scale), print(P2.shade(C.steel, 0.12), {
    marks: [{ type: 'dot', size: 0.03, density: 0.9 }],
  }), { x: x - 0.25 * scale, z, order: order - 0.15, level: true, group, solid: 0.3 });
  const rad = popup(rect(0.38 * scale, 0.52 * scale, 0.48 * scale), print(P2.shade(C.steel, -0.08), {
    marks: [{ type: 'line', size: 0.035, angle: Math.PI / 2, alpha: 0.5 }],
  }), { x: x + 0.65 * scale, z, order: order - 0.2, level: true, group, solid: 0.3 });
  const wheels = [-0.78, 0.78].map((dx, i) => {
    const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: 0.34 * scale, rx: 0.34 * scale, ry: 0.34 * scale, lobes: 14, depth: 0.03 }), rnd, { amp: 0.004 });
    return popup(pts, print(C.ink, { marks: [{ type: 'dot', size: 0.03, color: C.steel, alpha: 0.5 }] }),
      { x: x + dx * scale, z, order: order - 0.3 - i * 0.01, level: true, group, solid: 0.25 });
  });
  return [rail, body, cab, hood, engine, rad, ...wheels];
}

export function crate(H, K, C, x, z, s = 1, order = 24) {
  const { rect, popup } = K;
  return popup(rect(1.3 * s, 1.15 * s), print(P2.shade(C.ground, -0.12), {
    marks: [{ type: 'line', size: 0.06, angle: 0, alpha: 0.45 }, { type: 'dot', size: 0.025, density: 0.7 }],
    draw: (P) => { const b = P.box; P.g.fillStyle = P2.rgba(C.warm, 0.55); P.g.fillRect(b.x0, b.y0 + b.h * 0.46, b.w, b.h * 0.07); },
  }), { x, z, order, solid: 0.6, edge: 0.04 });
}

export function banner(H, K, C, x, z, color, s = 1, order = 22) {
  const { popup } = K;
  const pts = P2.roughen([[-0.42 * s, 0], [0.42 * s, 0], [0.42 * s, 2.3 * s], [0, 2.6 * s], [-0.42 * s, 2.3 * s]], K.rnd, { amp: 0.004 });
  return popup(pts, print(color, {
    marks: [{ type: 'dot', size: 0.02, density: 0.6 }],
    draw: (P) => {
      const b = P.box; P.g.fillStyle = P2.rgba(C.cream, 0.8);
      for (let i = 0; i < 4; i++) P.g.fillRect(b.x0 + b.w * 0.2, b.y0 + b.h * (0.24 + i * 0.17), b.w * 0.6, b.h * 0.045);
    },
  }), { x, z, order, sway: 0.8, solid: 0.2, edge: 0.035 });
}

export function frame(H, K, C, z, { half = 1.55, h = 2.9, order = 50 } = {}) {
  const { popup } = K;
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, -half, 0, 0.16, h, 0.03);
    D.rect(g, half - 0.16, 0, 0.16, h, 0.03);
    D.rect(g, -half, h - 0.24, half * 2, 0.24, 0.02);
  }, { w: half * 2 + 0.1, h, name: 'frame' });
  return popup(pts, print(C.steelDark, { marks: [{ type: 'line', size: 0.05, alpha: 0.4 }] }),
    { x: 0, z, order, level: true, solid: 0.7, edge: 0.04 });
}

export function machine(H, K, C, x, z, { w = 1.5, h = 3.6, color = C.steel, order = 28, yaw = 0, group = null } = {}) {
  const { rect, popup } = K;
  const o = { x, z, yaw, order, level: true, solid: 0.5, edge: 0.04, res: 0.9 };
  if (group) o.group = group;
  return [popup(rect(w, h), print(color, {
    marks: [{ type: 'dot', size: 0.02, density: 0.75, alpha: 0.36 }, { type: 'line', size: 0.05, angle: 0, alpha: 0.3 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.ink, 0.36);
      g.fillRect(box.x0 + box.w * 0.08, box.y0 + box.h * 0.08, box.w * 0.84, box.h * 0.035);
      g.strokeStyle = P2.rgba(C.cream, 0.52);
      g.lineWidth = Math.max(1, box.w * 0.025);
      g.strokeRect(box.x0 + box.w * 0.14, box.y0 + box.h * 0.2, box.w * 0.72, box.h * 0.63);
      for (let i = 0; i < 5; i++) {
        g.fillStyle = P2.rgba(C.ink, 0.34);
        g.fillRect(box.x0 + box.w * 0.2, box.y0 + box.h * (0.28 + i * 0.095), box.w * 0.34, box.h * 0.028);
      }
      g.fillStyle = P2.rgba(C.warm, 0.86);
      g.beginPath(); g.arc(box.x0 + box.w * 0.72, box.y0 + box.h * 0.36, Math.max(2, box.w * 0.09), 0, 7); g.fill();
      g.fillStyle = P2.rgba(C.cream, 0.7);
      g.fillRect(box.x0 + box.w * 0.62, box.y0 + box.h * 0.56, box.w * 0.2, box.h * 0.05);
    },
  }), o)];
}

export function gantry(H, K, C, z, { half = 4.2, h = 4.2, order = 18, color = C.steel } = {}) {
  const { popup } = K;
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.rect(g, -half, 0, 0.16, h, 0.03);
    D.rect(g, half - 0.16, 0, 0.16, h, 0.03);
    D.rect(g, -half, h - 0.2, half * 2, 0.2, 0.03);
    for (let x = -half + 1; x < half - 0.5; x += 1.3) D.rect(g, x, h - 0.45, 0.1, 0.3, 0.02);
  }, { w: half * 2 + 0.2, h, name: 'gantry' });
  return [popup(pts, print(color, {
    marks: [{ type: 'line', size: 0.05, angle: Math.PI / 2, alpha: 0.34 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.warm, 0.34);
      g.fillRect(box.x0, box.y0 + box.h * 0.85, box.w, box.h * 0.025);
    },
  }), { x: 0, z, order, level: true, solid: 0.65, edge: 0.035, res: 0.85 })];
}

export function pipeRack(H, K, C, x, z, { w = 5, h = 2.4, order = 22, color = C.steelDark } = {}) {
  const { popup } = K;
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    for (const y of [0.44, 0.94, 1.44]) D.rect(g, -w / 2, y, w, 0.1, 0.02);
    for (const px of [-w / 2 + 0.25, 0, w / 2 - 0.35]) D.rect(g, px, 0.12, 0.12, h - 0.34, 0.02);
  }, { w, h, name: 'pipes' });
  return [popup(pts, print(color, {
    marks: [{ type: 'line', size: 0.04, angle: 0, alpha: 0.4 }],
    draw: ({ g, box }) => {
      g.fillStyle = P2.rgba(C.warm, 0.45);
      g.fillRect(box.x0, box.y0 + box.h * 0.36, box.w, box.h * 0.022);
    },
  }), { x, z, order, level: true, solid: 0.32, edge: 0.025, res: 0.8 })];
}

export function gear(H, K, C, x, z, { r = 0.5, y = 2.2, order = 20, color = C.steel, group = null } = {}) {
  const { rnd, popup } = K;
  const pts = P2.roughen(P2.shape.radial(rnd, { cx: 0, cy: y, rx: r, ry: r, lobes: 12, depth: r * 0.12 }), rnd, { amp: 0.006 });
  const o = { x, z, order, edge: 0.03, res: 0.9, solid: 0.28 };
  if (group) o.group = group;
  return [popup(pts, print(color, {
    marks: [{ type: 'dot', size: 0.025, density: 0.6, alpha: 0.35 }],
    draw: ({ g, box }) => {
      g.strokeStyle = P2.rgba(C.ink, 0.55);
      g.lineWidth = Math.max(1, box.w * 0.035);
      g.beginPath(); g.ellipse(box.x0 + box.w / 2, box.y0 + box.h / 2, box.w * 0.32, box.h * 0.32, 0, 0, 7); g.stroke();
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        g.beginPath();
        g.moveTo(box.x0 + box.w / 2, box.y0 + box.h / 2);
        g.lineTo(box.x0 + box.w / 2 + Math.cos(a) * box.w * 0.3, box.y0 + box.h / 2 + Math.sin(a) * box.h * 0.3);
        g.stroke();
      }
    },
  }), o)];
}

export function partsBin(H, K, C, x, z, { s = 1, order = 24, color = C.ground, group = null } = {}) {
  const { rnd, popup } = K;
  const pts = P2.fromDrawing((g) => {
    const D = P2.draw2;
    D.poly(g, [[-0.82 * s, 0], [0.82 * s, 0], [0.66 * s, 1.0 * s], [-0.66 * s, 1.0 * s]]);
  }, { w: 1.7 * s, h: 1.05 * s, name: 'bin' });
  const o = { x, z, order, solid: 0.36, edge: 0.04, res: 0.9 };
  if (group) o.group = group;
  return [popup(pts, print(color, {
    marks: [{ type: 'line', size: 0.055, angle: Math.PI / 2, alpha: 0.36 }],
    draw: ({ g, box }) => {
      for (let i = 0; i < 18; i++) {
        const px = box.x0 + box.w * (0.16 + rnd() * 0.68), py = box.y0 + box.h * (0.58 + rnd() * 0.34);
        g.fillStyle = P2.rgba(i % 3 === 0 ? C.warm : C.steel, 0.72);
        g.beginPath(); g.ellipse(px, py, Math.max(1.5, box.w * 0.035), Math.max(1, box.h * 0.022), rnd() * 3, 0, 7); g.fill();
      }
    },
  }), o)];
}

export function paperStack(H, K, C, x, z, { layers = 5, s = 1, order = 20, color = C.cream } = {}) {
  const { rect, popup } = K;
  const out = [];
  for (let i = 0; i < layers; i++) {
    out.push(popup(rect(0.92 * s, 0.055 * s, 0.02 + i * 0.045 * s), print(i % 2 ? color : C.paper, {
      felt: 0.45,
      marks: [{ type: 'line', size: 0.04, alpha: 0.3 }],
    }), {
      x: x + (i % 2 ? 0.06 : -0.04) * s, z: z + (i - layers / 2) * 0.025 * s,
      yaw: (i % 3 - 1) * 0.08, order: order - i * 0.01, level: true, edge: 0.018, res: 0.7,
    }));
  }
  return out;
}

export function scatter(H, K, C, x, z, { count = 14, spread = 2, order = 22, colors = null } = {}) {
  const { rnd, rect, popup } = K;
  const cs = colors || [C.steel, C.warm, C.paper, C.cream, C.groundDark];
  const out = [];
  for (let i = 0; i < count; i++) {
    const w = 0.12 + rnd() * 0.3, h = 0.08 + rnd() * 0.16;
    out.push(popup(rect(w, h, 0.025 + i * 0.001), print(cs[i % cs.length], {
      felt: 0.4, marks: [{ type: 'line', size: 0.035, alpha: 0.3 }],
    }), {
      x: x + (rnd() - 0.5) * spread * 2, z: z + (rnd() - 0.5) * spread * 2,
      yaw: (rnd() - 0.5) * 0.8, order: order - i * 0.01, level: true, edge: 0.018, res: 0.6,
    }));
  }
  return out;
}

export function foldAll(H, list, { at = 0.15, stagger = 0.018, openAt = 1.25 } = {}) {
  H.cue(at, () => list.forEach((h, i) => H.fold(h, true, stagger * i)));
  H.cue(openAt, () => H.setOpen(true));
}

export function camera(H, { duration = 6, from = {}, to = {}, dips = [] } = {}) {
  const { glideSchedule, polarCameraPos, checkContinuity } = camera.mod;
  const A = { azim: -0.18, pitchDeg: 17, dist: 10, target: [0, 1.2, -2], ...from };
  const B = { ...A, ...to };
  const glide = glideSchedule({ duration, fps: 30, holdStart: 0.8, easeIn: 1.6, easeOut: 1.4, holdEnd: 0.8, dips });
  const evalCam = (t) => {
    const u = glide(t);
    const target = A.target.map((v, i) => v + (B.target[i] - v) * u);
    return {
      target,
      azim: A.azim + (B.azim - A.azim) * u,
      pitchDeg: A.pitchDeg + (B.pitchDeg - A.pitchDeg) * u,
      dist: A.dist + (B.dist - A.dist) * u,
    };
  };
  const check = checkContinuity((t) => polarCameraPos(evalCam(t)), { duration, fps: 30 });
  if (!check.ok) console.warn('camera jumps', check.issues);
  H.setCameraController((t, dt, ctx) => {
    const c = evalCam(t);
    ctx.target.set(...c.target);
    ctx.camera.position.set(...polarCameraPos({ ...c, time: t }));
    ctx.camera.lookAt(ctx.target);
    ctx.fitShadow(ctx.lights, ctx.target);
    ctx.setFocus(...c.target);
  });
}

import * as Motion from '../../lib/paper-motion.js';
camera.mod = Motion;

export { createLife } from '../../lib/paper-life.js';
