// 【tools/tracer.js】位图 / SVG → 纸雕轮廓 pts 的转换内核（浏览器侧，纯函数、零依赖、确定性）
//
// 为什么放在浏览器里：解码 jpg/png、把 svg 渲染成像素，这两件事浏览器免费给。Node 侧自己造要么引 sharp（原生依赖，
// 装不上就全废），要么手写 jpeg 解码器（几百行还容易错）。Playwright 本来就是这个项目的渲染依赖，白嫖它的 canvas。
//
// 输出契约与 lib/paperkit-2d.js 的 fromDrawing 完全一致，所以结果可以直接塞给 H.popup：
//   x 以 0 为中心（±w/2），y 从 0 往上，底边贴 y = 0。
//
// 两条路：
//   ① 位图（照片/图标/线稿）：一张图 → 一个剪影。掩膜 → 连通域选最大 → 孔洞单列 → 追踪 → 去锯齿 → 抽稀。
//   ② SVG 带 data-piece：一张 SVG → 一叠纸片（每片自己一个轮廓 + 一个孔洞集）。
//      单色剪影读不出机械结构（车架/发动机/座椅会糊成一块白板），分层才是纸雕的读法。
//      分层由 SVG 的 data-piece 决定：作者在 SVG 里怎么分组，片就怎么分。
//
// 关键取舍：照片直接抠出来是"锯齿+噪点+背景粘连"，纸雕要的是"块面干净、转折明确"。
// 所以这里求"形对"，roughen 求"纸感"，两者分工，互不替代。
window.__TRACE = (function () {
  'use strict';

  const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;
  const NB8 = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];

  // ── 解码：把任意 <img> 缩到 maxSide 内画进 canvas，取像素 ──────────────────────────────
  // bg：先铺底色再画。SVG 默认是透明背景，透明像素的亮度算出来是 0（黑），
  //     在 dark 模式下会被判成"全是主体"，整张画布变成一个方块 —— 这个坑必须堵在入口。
  function decode(img, maxSide, bg = '#ffffff') {
    const iw = img.naturalWidth || img.width || 1;
    const ih = img.naturalHeight || img.height || 1;
    const k = Math.min(1, (maxSide || 1400) / Math.max(iw, ih));
    const W = Math.max(1, Math.round(iw * k));
    const H = Math.max(1, Math.round(ih * k));
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.clearRect(0, 0, W, H);
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    g.drawImage(img, 0, 0, W, H);
    return { W, H, data: g.getImageData(0, 0, W, H).data };
  }

  // ── Otsu：自动阈值。照片测不准时用，能省掉一半手调 --thresh ─────────────────────────────
  function otsu(hist, n) {
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, bestT = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = n - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const v = wB * wF * (mB - mF) * (mB - mF);
      if (v > best) { best = v; bestT = t; }
    }
    return bestT;
  }

  // ── 掩膜：dark（浅底深物，照片默认）/ light（深底浅物，线稿反相）/ alpha（用透明通道）──
  function buildMask(px, opt) {
    const { W, H, data } = px;
    const mode = opt.mode || 'dark';
    const lum = new Uint8ClampedArray(W * H);
    const hist = new Uint32Array(256);
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      const a = data[p + 3] / 255;
      const v = (data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114) * a;
      lum[i] = v;
      hist[v | 0]++;
    }
    let t = opt.thresh;
    if (typeof t !== 'number' || !(t > 0)) t = otsu(hist, W * H);
    const m = new Uint8Array(W * H);
    for (let i = 0, p = 0; i < W * H; i++, p += 4) {
      if (mode === 'alpha') m[i] = data[p + 3] >= (opt.thresh > 0 ? opt.thresh : 128) ? 1 : 0;
      else if (mode === 'light') m[i] = lum[i] > t ? 1 : 0;
      else m[i] = lum[i] < t ? 1 : 0;
    }
    return { m, W, H, thresh: t };
  }

  // ── 连通域：8 邻接 label 扫描（显式栈，别用递归 —— 大图会爆栈）────────────────────────
  function label(m, W, H, want) {
    const lab = new Int32Array(W * H);
    const out = [];
    const stack = new Int32Array(W * H);
    let n = 0;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        if (m[i] !== want || lab[i]) continue;
        n++;
        let sp = 0, area = 0, x0 = x, x1 = x, y0 = y, y1 = y, border = false;
        stack[sp++] = i; lab[i] = n;
        while (sp) {
          const q = stack[--sp], qx = q % W, qy = (q - qx) / W;
          area++;
          if (qx < x0) x0 = qx; if (qx > x1) x1 = qx;
          if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
          if (qx === 0 || qy === 0 || qx === W - 1 || qy === H - 1) border = true;
          for (let k = 0; k < 8; k++) {
            const nx = qx + NB8[k][0], ny = qy + NB8[k][1];
            if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
            const j = ny * W + nx;
            if (m[j] !== want || lab[j]) continue;
            lab[j] = n; stack[sp++] = j;
          }
        }
        out.push({ id: n, area, x0, y0, x1, y1, border, seed: i });
      }
    }
    return { lab, comps: out };
  }

  // ── 轮廓追踪：Moore 邻接，从种子出发顺时针走一圈回来 ───────────────────────────────────
  function traceOutline(mem, W, H, seed) {
    const sx = seed % W, sy = (seed - sx) / W;
    const out = [[sx, sy]];
    let cx = sx, cy = sy, dir = 7, guard = W * H * 8;
    do {
      let found = false;
      for (let k = 0; k < 8; k++) {
        const nd = (dir + 6 + k) % 8, nx = cx + NB8[nd][0], ny = cy + NB8[nd][1];
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && mem(nx, ny)) { cx = nx; cy = ny; dir = nd; found = true; break; }
      }
      if (!found) break;
      out.push([cx, cy]);
    } while ((cx !== sx || cy !== sy) && --guard > 0);
    return out;
  }

  // ── Chaikin：闭合曲线切角。照片边缘的像素锯齿（1 像素级的台阶）就死在这一步 ──────────────
  function chaikin(pts, passes) {
    let p = pts;
    for (let k = 0; k < passes; k++) {
      if (p.length < 5) break;
      const q = [];
      for (let i = 0; i < p.length; i++) {
        const a = p[i], b = p[(i + 1) % p.length];
        q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
        q.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
      }
      p = q;
    }
    return p;
  }

  // ── RDP：抽稀。simplify 是"允许丢掉的细节"（像素）。太小 = 点数爆炸，太大 = 圆角变多边形 ──
  function rdp(pts, eps) {
    if (pts.length < 3) return pts;
    let dmax = 0, idx = 0;
    const [ax, ay] = pts[0], [bx, by] = pts[pts.length - 1];
    const L = Math.hypot(bx - ax, by - ay) || 1;
    for (let i = 1; i < pts.length - 1; i++) {
      const d = Math.abs((bx - ax) * (ay - pts[i][1]) - (ax - pts[i][0]) * (by - ay)) / L;
      if (d > dmax) { dmax = d; idx = i; }
    }
    return dmax > eps
      ? [...rdp(pts.slice(0, idx + 1), eps).slice(0, -1), ...rdp(pts.slice(idx), eps)]
      : [pts[0], pts[pts.length - 1]];
  }

  /** 闭合环抽稀：在最远点切成两半分别 RDP（直接对闭环做 RDP，首尾重合会把整条环判成一条线） */
  function rdpClosed(pts, eps) {
    if (pts.length < 4) return pts;
    let far = 0, fd = -1;
    for (let i = 0; i < pts.length; i++) {
      const d = (pts[i][0] - pts[0][0]) ** 2 + (pts[i][1] - pts[0][1]) ** 2;
      if (d > fd) { fd = d; far = i; }
    }
    const a = rdp(pts.slice(0, far + 1), eps);
    const b = rdp([...pts.slice(far), pts[0]], eps);
    return [...a.slice(0, -1), ...b.slice(0, -1)];
  }

  const inPoly = (ring, px, py) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };

  // ── 像素层：一张图 → 原始像素环（不做归一化，好让多层共用同一个包围盒）─────────────────
  function tracePixels(px, opt) {
    const o = { mode: 'dark', thresh: 0, minPart: 0.02, minHole: 0.0006, ...opt };
    const { m, W, H, thresh } = buildMask(px, o);

    // 整张画布都算主体 = 背景没被排除掉（透明底被当成黑色，或阈值失效）。这里直接拦，不往下描一个方块。
    let cover = 0;
    for (let i = 0; i < W * H; i++) cover += m[i];
    if (cover / (W * H) > 0.92) {
      return { error: `掩膜覆盖 ${(cover / (W * H) * 100) | 0}% 的画布 —— 背景没被排除（透明底请用 --mode alpha，或调 --thresh）` };
    }
    if (!cover) return { error: '掩膜是空的：阈值把整张图判成了背景（试 --mode light 或调 --thresh）' };

    const fg = label(m, W, H, 1);
    const total = fg.comps.reduce((s, c) => s + c.area, 0);
    const main = fg.comps.reduce((a, b) => (b.area > a.area ? b : a));
    const kept = fg.comps.filter((c) => c.area >= main.area * Math.max(0.001, o.minPart) || c === main);
    const dropped = (total - kept.reduce((s, c) => s + c.area, 0)) / (total || 1);

    const mem = (x, y) => m[y * W + x] === 1 && fg.lab[y * W + x] === main.id;
    const outer = traceOutline(mem, W, H, main.seed);
    if (outer.length < 8) return { error: `主块轮廓只有 ${outer.length} 个点，太小了` };

    // 孔洞：背景连通域里不碰画幅边框、且落在主体轮廓内的，才算洞
    const bg = label(m, W, H, 0);
    const holes = [];
    for (const c of bg.comps) {
      if (c.border || c.area < W * H * o.minHole) continue;
      if (c.area > main.area * 1.6) continue;
      if (!inPoly(outer, (c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2)) continue;
      const hmem = (x, y) => m[y * W + x] === 0 && bg.lab[y * W + x] === c.id;
      const hp = traceOutline(hmem, W, H, c.seed);
      if (hp.length >= 8) holes.push(hp);
    }

    let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (const [x, y] of outer) {
      if (x < bx0) bx0 = x; if (x > bx1) bx1 = x;
      if (y < by0) by0 = y; if (y > by1) by1 = y;
    }
    return {
      rings: [outer, ...holes], W, H, thresh,
      bbox: [bx0, by0, bx1 - bx0 + 1, by1 - by0 + 1],
      parts: fg.comps.length, kept: kept.length, dropped,
    };
  }

  // ── 归一化：像素环 → 世界坐标。bbox 可外部指定（多层要共用同一个，否则各片会错位）──────
  function toWorld(rings, bbox, wWorld, flip, smooth, simplify) {
    const k = wWorld / bbox[2];
    const cx = bbox[0] + bbox[2] / 2, bottom = bbox[1] + bbox[3];
    const fx = flip ? -1 : 1;
    const cv = (ring) => rdpClosed(chaikin(ring, smooth), simplify)
      .map(([x, y]) => [round((x - cx) * k * fx), round((bottom - y) * k)]);
    const out = rings.map(cv).filter((r) => r.length >= 4);
    return { pts: out[0] || [], holes: out.slice(1), h: round(bbox[3] * k) };
  }

  /** 单张图 → 一片（一片 = 一个外轮廓 + 若干孔洞） */
  function trace(img, opt = {}) {
    const o = { w: 2.4, maxSide: 1400, smooth: 2, simplify: 1.1, flip: false, ...opt };
    const px = decode(img, o.maxSide, o.mode === 'alpha' ? null : (o.bg || '#ffffff'));
    const P = tracePixels(px, o);
    if (P.error) return { error: P.error };
    const r = toWorld(P.rings, P.bbox, o.w, o.flip, o.smooth, o.simplify);
    return {
      w: round(o.w), h: r.h, pts: r.pts, holes: r.holes,
      meta: {
        mode: o.mode, thresh: P.thresh, maxSide: o.maxSide, smooth: o.smooth, simplify: o.simplify,
        flip: !!o.flip, n: r.pts.length, holes: r.holes.length,
        parts: P.parts, kept: P.kept, dropped: round(P.dropped),
        bboxPx: P.bbox, srcPx: [px.W, px.H],
      },
    };
  }

  /** 多层图（SVG 的 data-piece 分组）→ 一叠纸片，全部共用同一个包围盒，所以叠起来是对齐的 */
  function traceLayers(imgs, opt = {}) {
    const o = { w: 2.4, maxSide: 1400, smooth: 2, simplify: 1.1, flip: false, ...opt };
    const pieces = [];
    let uni = null;
    for (const { name, img, paint } of imgs) {
      const px = decode(img, o.maxSide, null);
      const P = tracePixels(px, { ...o, mode: 'alpha', thresh: o.thresh });
      if (P.error) return { error: `${name}: ${P.error}` };
      const [x0, y0, w, h] = P.bbox;
      uni = uni
        ? [Math.min(uni[0], x0), Math.min(uni[1], y0),
          Math.max(uni[0] + uni[2], x0 + w) - Math.min(uni[0], x0),
          Math.max(uni[1] + uni[3], y0 + h) - Math.min(uni[1], y0)]
        : [x0, y0, w, h];
      pieces.push({ name, paint, P });
    }
    if (!uni) return { error: '一层都没抽出来' };
    const out = [];
    let totalPts = 0, totalHoles = 0;
    for (const { name, paint, P } of pieces) {
      const r = toWorld(P.rings, uni, o.w, o.flip, o.smooth, o.simplify);
      if (!r.pts.length) continue;
      totalPts += r.pts.length; totalHoles += r.holes.length;
      out.push({ name, paint, pts: r.pts, holes: r.holes, dropped: round(P.dropped) });
    }
    return {
      w: round(o.w), h: round(uni[3] * (o.w / uni[2])),
      layers: out,
      meta: {
        layered: true, mode: 'alpha', maxSide: o.maxSide, smooth: o.smooth, simplify: o.simplify,
        flip: !!o.flip, n: totalPts, holes: totalHoles, pieces: out.length,
        bboxPx: uni, srcPx: [pieces[0].P.W, pieces[0].P.H],
      },
    };
  }

  // ── SVG 分层：把每个元素的 display 单独关掉，逐层序列化成图 ────────────────────────────
  // data-piece="wheel"  → 一片，名字叫 wheel
  // data-paint="steel"  → 这一片的印刷方案（parts.js 的 PAINTS）
  // 没有 data-piece 祖先的元素 → 归到 base 片
  async function svgToLayerImages(svgText) {
    const holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-99999px;top:0;width:0;height:0;overflow:hidden';
    document.body.appendChild(holder);
    holder.innerHTML = svgText;
    const svg = holder.querySelector('svg');
    if (!svg) { holder.remove(); throw new Error('这份输入里没有 <svg> 根节点'); }

    const leaves = [...svg.querySelectorAll('path,rect,circle,ellipse,line,polyline,polygon,text,image,use')];
    if (!leaves.length) { holder.remove(); throw new Error('SVG 里没有任何可见图形元素'); }

    const groupOf = (el) => el.closest('[data-piece]');
    const layerOf = (el) => { const g = groupOf(el); return g ? g.getAttribute('data-piece') : 'base'; };
    const order = [];
    const paintOf = {};
    for (const el of leaves) {
      const n = layerOf(el);
      if (order.includes(n)) continue;
      order.push(n);
      const g = groupOf(el);
      if (g && g.getAttribute('data-paint')) paintOf[n] = g.getAttribute('data-paint');
    }

    const imgs = [];
    for (const name of order) {
      for (const el of leaves) el.style.display = layerOf(el) === name ? '' : 'none';
      // 序列化要显式带上命名空间与尺寸，否则 new Image() 拿到的是 0×0
      const clone = svg.cloneNode(true);
      clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
      const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
      imgs.push({ name, paint: paintOf[name] || null, img: await loadImage(url) });
    }
    holder.remove();
    return imgs;
  }

  // ── 校验图：三联（掩膜 / 轮廓压原图 / 纸色剪影）。不做这张图，就只剩猜 ────────────────
  function proof(img, res, opt = {}) {
    const o = { panel: 460, maxSide: 1400, ...opt };
    const P = o.panel;
    const px = decode(img, o.maxSide, o.mode === 'alpha' ? null : (o.bg || '#ffffff'));
    const { m, W, H } = buildMask(px, o);
    const pw = P, ph = Math.round(P * (H / W));

    const c = document.createElement('canvas');
    c.width = P * 3 + 24;
    c.height = ph + 34;
    const g = c.getContext('2d');
    g.fillStyle = '#1b1c1a'; g.fillRect(0, 0, c.width, c.height);

    const p1 = docCanvas(W, H);
    p1.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(px.data), W, H), 0, 0);
    // 透明底：垫一层浅色，否则面板 2 是黑的
    const base = docCanvas(W, H);
    const gb = base.getContext('2d');
    gb.fillStyle = '#f4f2ec'; gb.fillRect(0, 0, W, H);
    gb.drawImage(p1, 0, 0);

    // 面板 1：原图 + 掩膜红压
    const ov = p1.getContext('2d').getImageData(0, 0, W, H);
    for (let i = 0; i < W * H; i++) {
      if (m[i]) { ov.data[i * 4] = 255; ov.data[i * 4 + 1] = 60; ov.data[i * 4 + 2] = 40; }
    }
    const p1b = docCanvas(W, H); p1b.getContext('2d').putImageData(ov, 0, 0);
    g.globalAlpha = 0.34;
    g.drawImage(p1b, 0, 0, pw, ph);
    g.globalAlpha = 1;

    // 世界坐标 → 原图像素
    const b = res.meta.bboxPx, kk = b[2] / res.w;
    const toPx = ([wx, wy]) => [b[0] + b[2] / 2 + wx * kk * (res.meta.flip ? -1 : 1), b[1] + b[3] - wy * kk];
    const ring = (ctx, r, close = true) => {
      ctx.beginPath();
      r.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      if (close) ctx.closePath();
    };

    // 面板 2：原图 + 轮廓（分层时每片不同色）
    const COLS = ['#ffd400', '#31e0a6', '#59a8ff', '#ff8a4c', '#e56bd0', '#9ef05a', '#ff5a5a'];
    const layers = res.layers || [{ name: '', pts: res.pts, holes: res.holes }];
    g.save(); g.beginPath(); g.rect(P + 12, 0, pw, ph); g.clip(); g.translate(P + 12, 0);
    g.drawImage(base, 0, 0, pw, ph);
    g.scale(pw / W, ph / H);
    layers.forEach((L, i) => {
      g.lineWidth = 1.5 / (pw / W);
      g.strokeStyle = COLS[i % COLS.length];
      ring(g, L.pts.map(toPx)); g.stroke();
      g.globalAlpha = 0.45; ring(g, L.pts.map(toPx)); g.fill(); g.globalAlpha = 1;
      for (const h of L.holes) { ring(g, h.map(toPx)); g.stroke(); }
    });
    g.restore();

    // 面板 3：纸色剪影 —— 最终观众读到的就是这个形
    g.save(); g.beginPath(); g.rect(2 * P + 24, 0, pw, ph); g.clip();
    g.fillStyle = '#26272a'; g.fillRect(2 * P + 24, 0, pw, ph);
    const pad = 0.08, sk = (pw * (1 - 2 * pad)) / res.w;
    const toPx3 = ([wx, wy]) => [2 * P + 24 + pw / 2 + wx * sk, ph * (1 - pad) - wy * sk];
    const TONE = ['#8b8f95', '#d6dbe0', '#e5d9c2', '#b9a887', '#a5aeb6', '#d0c2a8', '#c9a98a'];
    layers.forEach((L, i) => {
      ring(g, L.pts.map(toPx3));
      g.fillStyle = TONE[i % TONE.length]; g.fill();
      g.lineWidth = 1.1; g.strokeStyle = 'rgba(18,20,24,.5)'; g.stroke();
      for (const h of L.holes) {
        ring(g, h.map(toPx3));
        g.fillStyle = '#26272a'; g.fill();
      }
    });
    g.restore();

    const labels = [
      '1 · 掩膜',
      layers.length > 1 ? `2 · 分层 ${layers.length}` : '2 · 轮廓',
      layers.length > 1 ? `3 · 叠纸 ${layers.map((L) => L.name).join('/')}` : `3 · 剪影 ${res.pts.length}pts`,
    ];
    g.fillStyle = '#8d938c'; g.font = '600 15px system-ui,sans-serif';
    labels.forEach((t, i) => g.fillText(t, i * (P + 12) + 6, ph + 23));
    return { dataURL: c.toDataURL('image/png'), w: c.width, h: c.height };
  }

  function docCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /** 从 dataURL / url 载入图片并等它解码完（不等就会画成空白，Chrome 下 getImageData 全 0） */
  function loadImage(url) {
    return new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => {
        if (im.decode) im.decode().then(() => res(im)).catch(() => res(im));
        else res(im);
      };
      im.onerror = () => rej(new Error('图片解码失败：' + String(url).slice(0, 60)));
      im.src = url;
    });
  }

  return { trace, traceLayers, proof, loadImage, svgToLayerImages, decode, buildMask, label, rdpClosed, chaikin };
})();
