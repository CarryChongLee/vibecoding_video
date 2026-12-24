// nodeDiagram 归一化布局：调用方只写节点/边语义，不写绝对坐标。
// flow = DAG 最长路径分层（Kahn 拓扑）；grid = 显式 col/row；columns = 按 group 分列。
import type {SpecOf} from '../spec';

export type Box = {x: number; y: number; w: number; h: number};

export type NodeLayoutResult = {
  boxes: Record<string, Box>;
  cols: number;
  rows: number;
};

const colsRowsOf = (spec: SpecOf<'nodeDiagram'>): {cols: number; rows: number} => {
  const layout = spec.layout ?? 'flow';
  const direction = spec.direction ?? 'column';
  const nodes = spec.nodes;
  const ids = new Map(nodes.map((n, i) => [n.id, i]));

  if (layout === 'grid') {
    const cells = nodes.map((n, i) => ({
      col: n.col ?? i % 2,
      row: n.row ?? Math.floor(i / 2),
    }));
    return {
      cols: Math.max(1, ...cells.map((x) => x.col + 1)),
      rows: Math.max(1, ...cells.map((x) => x.row + 1)),
    };
  }

  if (layout === 'columns') {
    const groups: string[] = [];
    nodes.forEach((n) => {
      const g = n.group ?? 'default';
      if (!groups.includes(g)) groups.push(g);
    });
    const maxRows = Math.max(1, ...groups.map((g) => nodes.filter((n) => (n.group ?? 'default') === g).length));
    return {cols: groups.length, rows: maxRows};
  }

  // flow：Kahn 求最长路径层号；有环时剩余节点统一放第 0 层（保证确定性）。
  const indeg = new Array<number>(nodes.length).fill(0);
  const adj: number[][] = nodes.map(() => []);
  for (const e of spec.edges) {
    const a = ids.get(e.from);
    const b = ids.get(e.to);
    if (a === undefined || b === undefined) continue;
    adj[a].push(b);
    indeg[b] += 1;
  }
  const layer = new Array<number>(nodes.length).fill(0);
  const queue: number[] = [];
  nodes.forEach((_, i) => {
    if (indeg[i] === 0) queue.push(i);
  });
  for (let qi = 0; qi < queue.length; qi += 1) {
    const u = queue[qi];
    for (const v of adj[u]) {
      layer[v] = Math.max(layer[v], layer[u] + 1);
      indeg[v] -= 1;
      if (indeg[v] === 0) queue.push(v);
    }
  }
  // 未被拓扑访问的节点（成环）保持 layer 0；仅按 nodes 顺序固定。
  const layers = Math.max(1, ...layer.map((l) => l + 1));
  if (direction === 'row') {
    return {cols: layers, rows: Math.max(1, Math.ceil(nodes.length / layers))};
  }
  return {rows: layers, cols: Math.max(1, Math.ceil(nodes.length / layers))};
};

/** 计算每个节点在给定区域内的盒子（像素，相对区域左上角）。 */
export const computeNodeLayout = (
  spec: SpecOf<'nodeDiagram'>,
  area: {w: number; h: number},
  pad = 18,
): NodeLayoutResult => {
  const layout = spec.layout ?? 'flow';
  const direction = spec.direction ?? 'column';
  const nodes = spec.nodes;
  const ids = new Map(nodes.map((n, i) => [n.id, i]));
  const {cols, rows} = colsRowsOf(spec);
  const cellW = Math.max(1, area.w / cols);
  const cellH = Math.max(1, area.h / rows);
  const nodeW = Math.min(Math.max(120, cellW - pad * 2), 300);
  const nodeH = Math.min(Math.max(64, cellH - pad * 2), 96);

  let slots: {col: number; row: number}[] = [];

  if (layout === 'grid') {
    slots = nodes.map((n, i) => ({col: n.col ?? i % 2, row: n.row ?? Math.floor(i / 2)}));
  } else if (layout === 'columns') {
    const groups: string[] = [];
    nodes.forEach((n) => {
      const g = n.group ?? 'default';
      if (!groups.includes(g)) groups.push(g);
    });
    const counters = new Array<number>(groups.length).fill(0);
    slots = nodes.map((n) => {
      const gi = groups.indexOf(n.group ?? 'default');
      const r = counters[gi];
      counters[gi] += 1;
      return {col: gi, row: r};
    });
  } else {
    // 复用 colsRowsOf 相同的分层算法
    const indeg = new Array<number>(nodes.length).fill(0);
    const adj: number[][] = nodes.map(() => []);
    for (const e of spec.edges) {
      const a = ids.get(e.from);
      const b = ids.get(e.to);
      if (a === undefined || b === undefined) continue;
      adj[a].push(b);
      indeg[b] += 1;
    }
    const layer = new Array<number>(nodes.length).fill(0);
    const queue: number[] = [];
    nodes.forEach((_, i) => {
      if (indeg[i] === 0) queue.push(i);
    });
    for (let qi = 0; qi < queue.length; qi += 1) {
      const u = queue[qi];
      for (const v of adj[u]) {
        layer[v] = Math.max(layer[v], layer[u] + 1);
        indeg[v] -= 1;
        if (indeg[v] === 0) queue.push(v);
      }
    }
    const groupCounters = new Map<number, number>();
    slots = nodes.map((_, i) => {
      const l = layer[i];
      const within = groupCounters.get(l) ?? 0;
      groupCounters.set(l, within + 1);
      return direction === 'row' ? {col: l, row: within} : {col: within, row: l};
    });
  }

  const boxes: Record<string, Box> = {};
  nodes.forEach((n, i) => {
    const s = slots[i];
    const x = s.col * cellW + (cellW - nodeW) / 2;
    const y = s.row * cellH + (cellH - nodeH) / 2;
    boxes[n.id] = {x, y, w: nodeW, h: nodeH};
  });
  return {boxes, cols, rows};
};
