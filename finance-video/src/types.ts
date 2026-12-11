export type CardStyle = 'flat' | 'glass' | 'bordered';
export type Tone = 'up' | 'down' | 'warn' | 'neutral';
export type SceneType = 'hook' | 'metric' | 'chart' | 'admit' | 'cta' | 'level';

export interface Theme {
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  positiveColor: string;
  negativeColor: string;
  fontFamily: string;
  cardStyle: CardStyle;
  titleSize: number;
  bodySize: number;
}

export interface Caption {
  text: string;
  startMs: number;
  endMs: number;
}

export interface Metric {
  label: string;
  value: string;
  tone?: Tone;
}

export interface ChartDatum {
  label: string;
  value: number;
  color?: string;
}

export interface SceneVisual {
  headline?: string;
  kicker?: string;
  bigValue?: string;
  metrics?: Metric[];
  chartData?: ChartDatum[];
  emphasis?: string[];
  footer?: string;
}

export interface Scene {
  id: string;
  type: SceneType;
  audioSrc: string;
  captions: Caption[];
  durationMs: number;
  visual: SceneVisual;
}

export interface FinanceVideoProps {
  theme: Theme;
  scenes: Scene[];
}
