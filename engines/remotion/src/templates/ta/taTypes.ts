// ta 模板私有类型（示意图元 / 回放 / 排期派生 / 行情快照）。
// 唯一来源：projects/pear-ta-notes/ARCHITECTURE.md §3.1–§3.6。
// 本文件不依赖 React / Remotion，可单测；types.ts 再从这里 import 后向全工程导出，避免两处定义。
//
// 纪律：数据里不出现任何色值字段 —— 颜色一律由 ShapeRenderer 按 kind 决定（K 线本体 -> SEMANTIC.up/down，
// 结构线与标注 -> colors.accent，次要信息 -> colors.muted）。

/** 归一化坐标点：[x: 0..1 横向 / y: 价格单位（落在 scale.priceMin..priceMax 内）] */
export type Pt = [number, number];

/** 示意图元族（union，新增形态 = 新增分支 + ShapeRenderer 一个 case） */
export type TaShape =
  | {kind: 'candle'; x: number; o: number; h: number; l: number; c: number}
  | {kind: 'bar'; x: number; from: number; to: number}
  | {kind: 'line'; points: Pt[]; dashed?: boolean}
  | {kind: 'band'; x: [number, number]; y: [number, number]; dashed?: boolean}
  | {kind: 'curve'; points: Pt[]; baseline?: number}
  | {kind: 'axis'; y: number; label?: string}
  | {kind: 'arrow'; from: Pt; to: Pt};

export type TaShapeKind = TaShape['kind'];

/** 示意段的一步（与口播三句式顺序一致）；fromFrame/toFrame 是绝对句帧号，首尾相接覆盖整个 scene 区间 */
export type TaStep = {
  id: string;
  label: string;                 // 步骤短标签 <=8 字（上屏）
  fromFrame: number;
  toFrame: number;
  items: TaShape[];
};

export type TaMarkKind = 'high' | 'low' | 'neckline' | 'divergence' | 'range' | 'note';

export type TaMark = {
  x: number;
  y: number;
  kind: TaMarkKind;
  label?: string;                // <=6 字
  fromFrame: number;             // 出现帧（绝对句帧号）
};

export type TaSchematic = {
  shape: string;                              // 图元族名（语义标签，不参与逻辑分发）
  scale: {priceMin: number; priceMax: number};
  steps: TaStep[];                            // 2–4 步
  marks: TaMark[];
  note: string;                               // 固定 "示意 · 非统计口径"
};

export type TaReplayMarkerKind = 'high' | 'low' | 'neckline' | 'breakout' | 'divergence' | 'vol';

export type TaReplayMarker = {
  date: string;                  // 必须是 bars[].d 里真实存在的某一天（脚本校验）
  kind: TaReplayMarkerKind;
  label: string;                 // <=8 字
};

export type TaIndicatorSpec = {
  kind: 'macd' | 'ma' | 'boll' | 'kdj';
  params: number[];
};

export type TaReplay = {
  symbol: string;                // 6 位代码
  name: string;                  // 真实名称，原样上屏
  adjust: 'qfq';
  startDate: string;             // ISO 8601，与 bars.json 逐字一致
  endDate: string;
  dataFile: string;              // 期目录相对路径："data/bars.json"
  markers: TaReplayMarker[];     // 1–2 个
  paramLabel?: string;           // P1-4 参数标注，如 "MACD(12,26,9)"
  indicator?: TaIndicatorSpec;   // P1，17–20 期才用
  sourceNote?: string;           // 可选；缺省走顶层 disclaimer.dataSourceLabel
};

/** 单根日线（前复权）。v 单位：股；amt 单位：元 */
export type TaBar = {
  d: string;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
  amt?: number;
};

/** episodes/<slug>/data/bars.json 全量 schema */
export type TaBars = {
  schemaVersion: number;
  symbol: string;
  name: string;
  adjust: 'qfq';
  startDate: string;
  endDate: string;
  fetchedAt: string;
  source: string;
  count: number;
  bars: TaBar[];
};

/** 排期表条目（kit/schedule.json 的 items[]） */
export type TaScheduleItem = {
  no: number;
  slug: string;
  title: string;
  core: string;
  teaser: string;
  isFinale: boolean;
};

export type TaSchedule = {
  schemaVersion: number;
  column: string;
  batch: number;
  total: number;
  order: string[];
  items: TaScheduleItem[];
};

/** 片尾钩子：由排期表派生（check_episode.py --sync-next 写回 props） */
export type TaNextEpisode = {
  no: number;                    // = episodeNo + 1
  title: string;                 // 逐字等于 schedule.items[no-1].title
  slug: string;                  // 逐字等于 schedule.items[no-1].slug
  voiceHook: string;             // 取自 schedule.items[no-1].teaser（本片不念，SRT 对齐参考）
  screenText: string;            // "下期 · " + title
};

export type TaDisclaimer = {
  persistent: string;            // 常驻小字（逐字取 PRD §3.7）
  finaleCard: string;            // 片尾放大版（逐字）
  dataSourceLabel: string;       // "数据来源：公开行情数据（前复权）"，模板后接 "，区间 START 至 END"
};

/** P1-2 发布文案包（可选） */
export type TaPublishPack = {
  title: string;
  tags: string[];
  desc: string;
  keywords: string[];
};
