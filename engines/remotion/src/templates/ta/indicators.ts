// ta 模板指标纯函数（无 React / Remotion 依赖，可单测；EP17–20 起复用）。
// 口径按国内常用：MACD(12,26,9) hist = 2*(dif-dea)；BOLL(20,2) 用总体标准差；KDJ(9,3,3) K/D 用 2/3 平滑。
// 未满窗口一律返回 null（渲染侧 null -> 不画该点，避免"接零轴"的假信号）。
import type {TaBar} from './taTypes';

export type Bar = TaBar;
export type Maybe = number | null;

/** 简单移动平均：前 n-1 个为 null */
export const sma = (values: number[], n: number): Maybe[] => {
  const out: Maybe[] = [];
  if (n <= 0) return values.map(() => null);
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
    if (i >= n) sum -= values[i - n];
    out.push(i >= n - 1 ? sum / n : null);
  }
  return out;
};

/** 指数移动平均：从第 n-1 个起用前 n 个的 SMA 做种子，之后递推（前 n-2 个为 null） */
export const ema = (values: number[], n: number): Maybe[] => {
  const out: Maybe[] = values.map(() => null);
  if (n <= 0 || values.length < n) return out;
  const k = 2 / (n + 1);
  let seed = 0;
  for (let i = 0; i < n; i += 1) seed += values[i];
  let prev = seed / n;
  out[n - 1] = prev;
  for (let i = n; i < values.length; i += 1) {
    prev = values[i] * k + prev * (1 - k);
    out[i] = prev;
  }
  return out;
};

/** 总体标准差（BOLL 用总体口径，不是样本口径） */
const populationStd = (values: number[], end: number, n: number, mean: number): number => {
  let acc = 0;
  for (let i = end - n + 1; i <= end; i += 1) {
    const d = values[i] - mean;
    acc += d * d;
  }
  return Math.sqrt(acc / n);
};

/** MACD(fast,slow,signal)：dif = ema(fast) - ema(slow)；dea = ema(dif, signal)；hist = 2*(dif-dea) */
export const macd = (
  closes: number[],
  fast = 12,
  slow = 26,
  signal = 9,
): {dif: Maybe[]; dea: Maybe[]; hist: Maybe[]} => {
  const fastLine = ema(closes, fast);
  const slowLine = ema(closes, slow);
  const dif: Maybe[] = closes.map((_, i) => {
    const a = fastLine[i];
    const b = slowLine[i];
    return a === null || b === null ? null : a - b;
  });
  // dea 只在 dif 有值的区间上做 EMA（未满窗的 null 不参与递推）
  const firstValid = dif.findIndex((v) => v !== null);
  const dea: Maybe[] = closes.map(() => null);
  if (firstValid >= 0) {
    const tail = dif.slice(firstValid).map((v) => (v === null ? 0 : v));
    const tailEma = ema(tail, signal);
    for (let i = 0; i < tailEma.length; i += 1) dea[firstValid + i] = tailEma[i];
  }
  const hist: Maybe[] = closes.map((_, i) => {
    const d = dif[i];
    const e = dea[i];
    return d === null || e === null ? null : 2 * (d - e);
  });
  return {dif, dea, hist};
};

/** BOLL(n, k)：mid = sma(n)；up/low = mid ± k * 总体标准差 */
export const boll = (
  closes: number[],
  n = 20,
  k = 2,
): {mid: Maybe[]; up: Maybe[]; low: Maybe[]} => {
  const mid = sma(closes, n);
  const up: Maybe[] = [];
  const low: Maybe[] = [];
  for (let i = 0; i < closes.length; i += 1) {
    const m = mid[i];
    if (m === null) {
      up.push(null);
      low.push(null);
      continue;
    }
    const sd = populationStd(closes, i, n, m);
    up.push(m + k * sd);
    low.push(m - k * sd);
  }
  return {mid, up, low};
};

/** KDJ(n, kPeriod, dPeriod)：RSV 用 n 日内最高/最低；K、D 用 2/3 平滑（首值取 50） */
export const kdj = (
  bars: TaBar[],
  n = 9,
  kPeriod = 3,
  dPeriod = 3,
): {k: Maybe[]; d: Maybe[]; j: Maybe[]} => {
  const kLine: Maybe[] = bars.map(() => null);
  const dLine: Maybe[] = bars.map(() => null);
  const jLine: Maybe[] = bars.map(() => null);
  if (n <= 0 || bars.length < n) return {k: kLine, d: dLine, j: jLine};
  let prevK = 50;
  let prevD = 50;
  for (let i = n - 1; i < bars.length; i += 1) {
    let hh = bars[i].h;
    let ll = bars[i].l;
    for (let j = i - n + 1; j <= i; j += 1) {
      if (bars[j].h > hh) hh = bars[j].h;
      if (bars[j].l < ll) ll = bars[j].l;
    }
    const rsv = hh === ll ? 50 : ((bars[i].c - ll) / (hh - ll)) * 100;
    const kVal = (prevK * (kPeriod - 1) + rsv) / kPeriod;
    const dVal = (prevD * (dPeriod - 1) + kVal) / dPeriod;
    kLine[i] = kVal;
    dLine[i] = dVal;
    jLine[i] = 3 * kVal - 2 * dVal;
    prevK = kVal;
    prevD = dVal;
  }
  return {k: kLine, d: dLine, j: jLine};
};
