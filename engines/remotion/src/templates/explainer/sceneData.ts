// 信息图解说样片 · 数据驱动时间线：3 个版式 × 4 秒（120 帧 @30fps，共 360 帧 / 12s）。
// 本文件只放「文案 + 帧号参数」，不含任何色值/字体；视觉层一律读 getTheme(theme) 令牌。
// 所有文案为中性示意内容，不含真实人物 / 真实引文 / 真实数据。

export const EXPLAINER_FPS = 30;
export const EXPLAINER_FRAMES = 360;

/** 主题只允许 terminal（夜黑 + 薄荷霓虹）/ minimal（白底黑字 + 克莱因蓝）。 */
export type ExplainerThemeKey = 'terminal' | 'minimal';

/** 带出场帧号的短语 chip。 */
export type TimedChip = {
  text: string;
  /** localFrame（场景内帧号）起弹点。 */
  at: number;
};

export type BigNumberCompareData = {
  left: {kicker: string; value: string; desc: string; at: number};
  right: {kicker: string; value: string; desc: string; at: number};
  chips: TimedChip[];
};

export type TimelineTick = {
  label: string;
  /** 时间轴归一位置 0..1。 */
  pos: number;
  at: number;
};

export type TimelinePhotoCardData = {
  kicker: string;
  year: string;
  sub: string;
  cardTag: string;
  ticks: TimelineTick[];
  at: {year: number; lineStart: number; lineEnd: number; card: number};
};

/** 文档正文片段：带 mark 的片段做荧光底 clip-path 擦除高亮。 */
export type DocSegment = {
  text: string;
  mark?: {at: number};
};
export type DocLine = DocSegment[];

export type DocHighlightData = {
  dateChip: string;
  title: string;
  lines: DocLine[];
  chips: TimedChip[];
  at: {card: number; title: number; body: number};
};

type SceneBase = {
  id: string;
  theme: ExplainerThemeKey;
  fromFrame: number;
  toFrame: number;
  sampleTag: string;
  footnote: string;
  caption: string;
  /** 字幕胶囊淡入起帧（localFrame）。 */
  captionIn: number;
};

export type BigNumberScene = SceneBase & {
  layout: 'bigNumberCompare';
  data: BigNumberCompareData;
};
export type TimelineScene = SceneBase & {
  layout: 'timelinePhotoCard';
  data: TimelinePhotoCardData;
};
export type DocScene = SceneBase & {
  layout: 'docHighlight';
  data: DocHighlightData;
};

export type ExplainerScene = BigNumberScene | TimelineScene | DocScene;

export const SCENES: ExplainerScene[] = [
  // ── A. 分屏大数字 + 芯片 chip（0–120 帧 · terminal 深色）────────────────────
  {
    id: 'split-big-number',
    layout: 'bigNumberCompare',
    theme: 'terminal',
    fromFrame: 0,
    toFrame: 120,
    sampleTag: '信息图解说 · SAMPLE',
    footnote: '示意内容 · 非真实数据',
    caption: '从 1.0 到 2.0，它不再只是一家芯片公司',
    captionIn: 10,
    data: {
      left: {kicker: '1993–2022', value: '1.0', desc: '卖显卡的硬件公司', at: 0},
      right: {kicker: 'NOW', value: '2.0', desc: '美国国家安全的支柱', at: 6},
      chips: [
        {text: '开源', at: 40},
        {text: '闭源', at: 54},
      ],
    },
  },
  // ── B. 时间轴 + 照片卡（120–240 帧 · minimal 浅色白底）────────────────────────
  {
    id: 'timeline-photo-card',
    layout: 'timelinePhotoCard',
    theme: 'minimal',
    fromFrame: 120,
    toFrame: 240,
    sampleTag: '信息图解说 · SAMPLE',
    footnote: '示意内容',
    caption: '1993 年，故事从一个快餐店里的两张显卡开始',
    captionIn: 8,
    data: {
      kicker: '时间线',
      year: '1993',
      sub: '起点：快餐店里的两张显卡',
      cardTag: '示意画面',
      ticks: [
        {label: '1993', pos: 0, at: 26},
        {label: '2006', pos: 0.32, at: 34},
        {label: '2022', pos: 1, at: 46},
      ],
      at: {year: 0, lineStart: 8, lineEnd: 26, card: 18},
    },
  },
  // ── C. 文档原话高亮 + 荧光 chip（240–360 帧 · terminal 深色）───────────────────
  {
    id: 'doc-highlight',
    layout: 'docHighlight',
    theme: 'terminal',
    fromFrame: 240,
    toFrame: 360,
    sampleTag: '信息图解说 · SAMPLE',
    footnote: '示意文本 · 非真实引文',
    caption: '示意摘录：它不再只是一家科技公司',
    captionIn: 8,
    data: {
      dateChip: '2026.12.10',
      title: '递交众议院的书面声明',
      lines: [
        [{text: 'We build the '}, {text: 'engines of the next era', mark: {at: 20}}, {text: ' —'}],
        [{text: 'from hardware to '}, {text: 'infrastructure', mark: {at: 50}}, {text: '. We are no'}],
        [{text: 'longer just a chip company; we are the'}],
        [{text: 'foundation the nation builds on.'}],
      ],
      chips: [
        {text: '不再只是一家科技公司', at: 68},
        {text: '国家级基础设施', at: 84},
      ],
      at: {card: 0, title: 8, body: 14},
    },
  },
];

/** 按全局帧号取当前场景（左闭右开；越界时钳到首/末场景，保证永不空指针）。 */
export const findExplainerScene = (frame: number): ExplainerScene => {
  const hit = SCENES.find((s) => frame >= s.fromFrame && frame < s.toFrame);
  return hit ?? SCENES[SCENES.length - 1];
};
