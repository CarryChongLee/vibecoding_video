// 一期视频的入参契约。各期只在 projects/<栏目>/episodes/<期>/props.json 里填数据。
import type {
  TaDisclaimer,
  TaNextEpisode,
  TaPublishPack,
  TaReplay,
  TaSchematic,
} from './templates/ta/taTypes';
import type {ExplainerSpec} from './explainer/spec';

export type Caption = {
  text: string;
  startMs: number;
  endMs: number;
  fromFrame?: number;
  toFrame?: number;
};

export type Scene = {
  id: string;
  type: string;
  startMs: number;
  endMs: number;
  fromFrame?: number;            // 句级帧号（0-based），有则按帧匹配，避免毫秒边界空隙导致闪帧
  toFrame?: number;
  headline?: string;
  sub?: string;                  // ta.title 副标题（可省）
  visual?: string;
  lineworkSrc?: string;          // 期私有 SVG 主轮廓数据（public 相对路径），有则走逐笔描线（v2 含 regions）
  emphasisSrc?: string;          // 期私有强调清单（public 相对路径，data/emphasis.json）；有条目则走 EmphasisStage
  motionTier?: 'heavy' | 'light' | 'static';  // 动效分级；static 走原静态分支
  subFrames?: string[];          // 长镜子画面序列（public 相对路径），按时长均分轮转，每段复用主图骨架描线
  metric?: {label: string; value: string; tone?: 'up' | 'down' | 'neutral'};
  // ---- ta 模板私有字段（可选，其它模板不读） ----
  schematic?: TaSchematic;       // 示意段图元数据（数据驱动几何图元）
  replay?: TaReplay;             // 回放段真实行情参数（行情本体在 data/bars.json）
  points?: string[];             // 要点段 1–2 条判定句（各 <=16 字）
  // ---- map / commentary 模板可选字段（解释型数据卡；其它模板不读） ----
  explainer?: ExplainerSpec; // map / commentary 读取：主视觉换成共享 explainer-cards 数据卡；有则优先于 emphasis/描线/整图分支
};

export type EpisodeProps = {
  template: 'recap' | 'map' | 'ta' | 'commentary';
  theme: string;
  brand: string;
  date: string;
  audioSrc: string;              // 相对 engines/remotion/public 的路径（由同步脚本写入）
  captions: Caption[];
  scenes: Scene[];
  emphasisSrc?: string;          // 期级强调清单兜底路径；scene 未给 emphasisSrc 时用它取条目
  magnify?: boolean;             // 打样开关：EmphasisStage 局部放大 ≤1.06（仅 region 层），默认 false
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
};

/** ta 模板（梨子的技术笔记）完整入参契约 */
export type TaEpisodeProps = EpisodeProps & {
  template: 'ta';
  projectId: string;             // "pear-ta-notes"（public 路径前缀）
  slug: string;                  // 与 props.date 同值
  episodeNo: number;             // 1..20
  episodeTotal: number;          // 20
  episodeTitle: string;          // 画面短标题
  alignStatus: 'aligned' | 'placeholder';   // 口播/字幕是否已接 SRT 对齐（placeholder 不得对外称已对齐）
  isFinale: boolean;             // true -> 片尾收口版，不出现"下期讲"
  nextEpisode: TaNextEpisode | null;
  disclaimer: TaDisclaimer;
  publish?: TaPublishPack;
};

export type CommentaryEndSource = {label: string; asOf?: string};

/** commentary 薄通用模板入参（在 EpisodeProps 基础上扩展可选来源简标与片尾来源卡字段）。 */
export type CommentaryEpisodeProps = EpisodeProps & {
  template: 'commentary';
  sourceLabel?: string;
  endSources?: CommentaryEndSource[];
  endCardFromFrame?: number;
};

/** 每日复盘 recap 模板私有契约（唯一源头：ARCHITECTURE §3.6）。 */

/** 涨跌色只用于涨跌数字与方向，不用于背景/边框/品牌。 */
export type RecapMetric = {
  label: string;
  value: string;
  tone?: 'up' | 'down' | 'neutral';
};

export type RecapQuoteCard = {
  text: string;
  source: string;
};

/** 场景切点全部取 align.json 句帧号（左闭右开 [fromFrame, toFrame)）。 */
export type RecapScene = {
  id: string;
  type: string;
  fromFrame: number;
  toFrame: number;
  startMs?: number;
  endMs?: number;
  headline?: string;
  visual?: string;
  metric?: RecapMetric;
  quote?: RecapQuoteCard;
  sourceNote?: string;
  brollId?: string;
};

export type SampleGate = {
  enabled: boolean;
  fromFrame: number;
  toFrame: number;
};

export type CoverMeta = {
  headline: string;
  dateLabel: string;
  sourceNote: string;
};

export type FramingMeta = {
  projectBar: string;
  episodeLabel: string;
  aiMark: boolean;
  aiMarkText: string;
  disclaimer: string;
  sourceCard: string;
};

/** recap 模板入参。与 EpisodeProps 扁平字段兼容，额外字段由 props.json 提供。 */
export type RecapEpisodeProps = {
  template: 'recap';
  theme: string;
  brand: string;
  date: string;
  projectId: string;
  slug: string;
  audioSrc: string;
  alignStatus: 'aligned' | 'placeholder';
  durationInFrames: number;
  fps: number;
  width: number;
  height: number;
  sample: SampleGate;
  cover: CoverMeta;
  framing: FramingMeta;
  captions: Caption[];
  scenes: RecapScene[];
};

export type RecapCoverProps = {
  theme: string;
  brand: string;
  cover: CoverMeta;
  framing: FramingMeta;
  date: string;
};

export const defaultRecapCover: CoverMeta = {
  headline: '收盘复盘',
  dateLabel: '',
  sourceNote: '数据来源：腾讯 qt.gtimg.cn / 乐咕·东财 / 雪球 · 东财股吧',
};

export const defaultRecapFraming: FramingMeta = {
  projectBar: '个人炒股日记 · 收盘复盘',
  episodeLabel: '',
  aiMark: false,
  aiMarkText: '',
  disclaimer: '不构成投资建议',
  sourceCard: '数据来源：腾讯 qt.gtimg.cn / 乐咕·东财 / 雪球 · 东财股吧',
};

export const defaultRecapCoverProps: RecapCoverProps = {
  theme: 'amber',
  brand: '个人炒股日记',
  cover: defaultRecapCover,
  framing: defaultRecapFraming,
  date: '20261222',
};

export type {
  ExplainerSpec,
  ExplainerKind,
  ExplainerDatum,
  ExplainerStep,
  BigNumberCompareSpec,
  BigNumberSpec,
  TimelineSpec,
  DocHighlightSpec,
  MapHighlightSpec,
  NodeDiagramSpec,
  PhotoCardSpec,
  ExplainerCardSpec,
} from './explainer/spec';

export type {
  Pt,
  TaBar,
  TaBars,
  TaDisclaimer,
  TaIndicatorSpec,
  TaMark,
  TaMarkKind,
  TaNextEpisode,
  TaPublishPack,
  TaReplay,
  TaReplayMarker,
  TaReplayMarkerKind,
  TaSchedule,
  TaScheduleItem,
  TaSchematic,
  TaShape,
  TaShapeKind,
  TaStep,
} from './templates/ta/taTypes';

export const defaultProps: EpisodeProps = {
  template: 'recap',
  theme: 'amber',
  brand: '个人炒股日记',
  date: '20261222',
  audioSrc: '',
  captions: [],
  scenes: [],
  durationInFrames: 30,
  fps: 30,
  width: 1080,
  height: 1920,
};
