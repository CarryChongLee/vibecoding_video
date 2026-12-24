// 指标纯函数单测（QA）：直接加载 engines/remotion/src/templates/ta/indicators.ts（Node 24 原生剥类型）
// 运行：& <node.exe> projects/pear-ta-notes/kit/tests/test_indicators.mjs
//   例：& "C:\Users\HUAWEI\.workbuddy\binaries\node\versions\24.14.0\node.exe" projects/pear-ta-notes/kit/tests/test_indicators.mjs
// 退出码 0 = 全过；非 0 = 有用例失败。
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../../..');
const modUrl = pathToFileURL(
  path.join(root, 'engines/remotion/src/templates/ta/indicators.ts'),
).href;
const {sma, ema, macd, boll, kdj} = await import(modUrl);

let passed = 0;
let failed = 0;
const failures = [];

const approx = (a, b, tol = 1e-9) => Math.abs(a - b) <= tol;
const isNull = (v) => v === null;

function check(name, cond, detail = '') {
  if (cond) {
    passed += 1;
  } else {
    failed += 1;
    failures.push(`${name}${detail ? ' — ' + detail : ''}`);
    console.log(`[FAIL] ${name}${detail ? ' — ' + detail : ''}`);
  }
}

function eqSeries(name, got, want, tol = 1e-9) {
  if (!Array.isArray(got) || got.length !== want.length) {
    check(name, false, `长度不等 got=${JSON.stringify(got)} want=${JSON.stringify(want)}`);
    return;
  }
  for (let i = 0; i < want.length; i += 1) {
    const g = got[i];
    const w = want[i];
    const ok = (g === null && w === null) || (g !== null && w !== null && approx(g, w, tol));
    if (!ok) {
      check(name, false, `index ${i}: got=${g} want=${w}`);
      return;
    }
  }
  check(name, true);
}

// ---------------------------------------------------------------- sma
eqSeries('sma([1..5], 3) 前 n-1 个 null，其后窗口均值', sma([1, 2, 3, 4, 5], 3), [
  null,
  null,
  2,
  3,
  4,
]);
eqSeries('sma 窗口不足 -> 全 null', sma([1, 2], 3), [null, null]);
eqSeries('sma(n=1) -> 原值', sma([4, 5, 6], 1), [4, 5, 6]);
eqSeries('sma(n<=0) -> 全 null（不产生 NaN）', sma([1, 2, 3], 0), [null, null, null]);
eqSeries('sma 常数序列 -> 常数', sma([8, 8, 8, 8], 2), [null, 8, 8, 8]);
check('sma 输出长度 == 输入长度', sma([1, 2, 3, 4, 5, 6, 7], 4).length === 7);

// ---------------------------------------------------------------- ema
// ema([1,2,3,4,5],3)：种子=(1+2+3)/3=2@idx2，k=0.5 → idx3=3, idx4=4
eqSeries('ema([1..5], 3) 种子 + 递推', ema([1, 2, 3, 4, 5], 3), [null, null, 2, 3, 4]);
eqSeries('ema 窗口不足 -> 全 null', ema([1, 2], 3), [null, null]);
eqSeries('ema([1..6], 2)', ema([1, 2, 3, 4, 5, 6], 2), [null, 1.5, 2.5, 3.5, 4.5, 5.5]);
eqSeries('ema 常数序列 -> 常数', ema([9, 9, 9, 9], 2), [null, 9, 9, 9]);
eqSeries('ema(n=1) -> 原值', ema([3, 4, 5], 1), [3, 4, 5]);

// ---------------------------------------------------------------- macd
// 常数序列：ema12=ema26=常数 -> dif=0；dea=0；hist=0
{
  const closes = Array.from({length: 60}, () => 10);
  const r = macd(closes, 12, 26, 9);
  check('macd 输出长度一致', r.dif.length === 60 && r.dea.length === 60 && r.hist.length === 60);
  check(
    'macd 常数序列：dif 前 25 个 null，其后 ≈0',
    r.dif.slice(0, 25).every(isNull) && r.dif.slice(25).every((v) => v !== null && approx(v, 0)),
    JSON.stringify(r.dif.slice(23, 28)),
  );
  // dea = ema(dif 有效段, 9)：dif 有效段从 idx25 开始，前 8 个 null → dea 从 idx33 起有值
  check(
    'macd 常数序列：dea 前 33 个 null，其后 ≈0',
    r.dea.slice(0, 33).every(isNull) && r.dea.slice(33).every((v) => v !== null && approx(v, 0)),
    JSON.stringify(r.dea.slice(31, 36)),
  );
  check(
    'macd 常数序列：hist 前 33 个 null，其后 ≈0',
    r.hist.slice(0, 33).every(isNull) && r.hist.slice(33).every((v) => v !== null && approx(v, 0)),
  );
}
{
  // 手算小数例：closes=[1..6], fast=2, slow=3, signal=2
  // ema2 = [null,1.5,2.5,3.5,4.5,5.5]；ema3 = [null,null,2,3,4,5]
  // dif = [null,null,0.5,0.5,0.5,0.5]；dea = ema(dif 有效段[0.5x4],2) = [null,0.5,0.5,0.5]（映射到 idx2..5）
  // hist = 2*(dif-dea) -> idx3..5 = 0
  const r = macd([1, 2, 3, 4, 5, 6], 2, 3, 2);
  eqSeries('macd 手算例 dif', r.dif, [null, null, 0.5, 0.5, 0.5, 0.5]);
  eqSeries('macd 手算例 dea', r.dea, [null, null, null, 0.5, 0.5, 0.5]);
  eqSeries('macd 手算例 hist', r.hist, [null, null, null, 0, 0, 0]);
}
{
  // 上升趋势：dif 应 > 0（快线在慢线上方），hist 值域有限且为 2*(dif-dea)
  const closes = Array.from({length: 80}, (_, i) => 10 + i * 0.5);
  const r = macd(closes);
  check('macd 上升趋势：末值 dif > 0', r.dif[79] !== null && r.dif[79] > 0, String(r.dif[79]));
  check(
    'macd hist == 2*(dif-dea)（抽样 idx 40..79）',
    Array.from({length: 40}, (_, k) => 40 + k).every((i) => {
      if (r.dif[i] === null || r.dea[i] === null) return r.hist[i] === null;
      return approx(r.hist[i], 2 * (r.dif[i] - r.dea[i]), 1e-12);
    }),
  );
  check(
    'macd 未满窗（idx <25）dif 全 null',
    r.dif.slice(0, 25).every(isNull),
  );
}

// ---------------------------------------------------------------- boll
{
  // closes=[1..5], n=3, k=2：idx2 mid=2，总体 std=sqrt(2/3)
  const sd = Math.sqrt(2 / 3);
  const r = boll([1, 2, 3, 4, 5], 3, 2);
  eqSeries('boll mid == sma(n)', r.mid, [null, null, 2, 3, 4]);
  eqSeries('boll up = mid + 2*std（总体口径）', r.up, [
    null,
    null,
    2 + 2 * sd,
    3 + 2 * sd,
    4 + 2 * sd,
  ]);
  eqSeries('boll low = mid - 2*std（总体口径）', r.low, [
    null,
    null,
    2 - 2 * sd,
    3 - 2 * sd,
    4 - 2 * sd,
  ]);
}
{
  // 常数序列：std=0 -> up=low=mid
  const r = boll(Array.from({length: 30}, () => 5), 20, 2);
  check('boll 常数序列：前 19 个 null', r.mid.slice(0, 19).every(isNull) && r.up.slice(0, 19).every(isNull));
  check(
    'boll 常数序列：up == low == mid == 5',
    r.mid.slice(19).every((v) => approx(v, 5)) &&
      r.up.slice(19).every((v) => approx(v, 5)) &&
      r.low.slice(19).every((v) => approx(v, 5)),
  );
}
{
  // 上下轨对称：up - mid == mid - low；且 up > mid > low（非常数）
  const closes = Array.from({length: 40}, (_, i) => 10 + Math.sin(i / 3) * 2);
  const r = boll(closes, 20, 2);
  const sym = closes.map((_, i) => i).slice(19).every((i) =>
    approx(r.up[i] - r.mid[i], r.mid[i] - r.low[i], 1e-9) && r.up[i] > r.mid[i] && r.mid[i] > r.low[i],
  );
  check('boll 上下轨关于中轨对称且 up>mid>low', sym);
}

// ---------------------------------------------------------------- kdj
const mkBars = (rows) =>
  rows.map(([o, h, l, c], i) => ({
    d: `2026-01-${String(i + 1).padStart(2, '0')}`,
    o,
    h,
    l,
    c,
    v: 1000,
  }));
{
  // 一字板（h == l == c）：rsv 退化取 50 -> K=D=J=50
  const bars = mkBars(Array.from({length: 12}, () => [10, 10, 10, 10]));
  const r = kdj(bars, 9, 3, 3);
  check('kdj 输出长度一致', r.k.length === 12 && r.d.length === 12 && r.j.length === 12);
  check('kdj 前 n-1 个 null', r.k.slice(0, 8).every(isNull) && r.d.slice(0, 8).every(isNull));
  check(
    'kdj 一字序列：K/D/J 恒为 50',
    r.k.slice(8).every((v) => approx(v, 50)) &&
      r.d.slice(8).every((v) => approx(v, 50)) &&
      r.j.slice(8).every((v) => approx(v, 50)),
  );
}
{
  // 窗口不足 -> 全 null
  const r = kdj(mkBars([[10, 11, 9, 10], [10, 11, 9, 10]]), 9, 3, 3);
  check('kdj bars 不足 n 根 -> 全 null', r.k.every(isNull) && r.d.every(isNull) && r.j.every(isNull));
}
{
  // 区间高点收盘（持续上行）：K 应 > 50 且 K、D 落在 [0,100]，j 有限
  const rows = Array.from({length: 40}, (_, i) => {
    const base = 10 + i * 0.4;
    return [base, base + 0.6, base - 0.4, base + 0.5];
  });
  const r = kdj(mkBars(rows), 9, 3, 3);
  const valid = r.k.slice(8);
  check('kdj 上行段：K 全部在 [0,100]', valid.every((v) => v >= 0 && v <= 100), String(valid[valid.length - 1]));
  check(
    'kdj 上行段：D 全部在 [0,100]',
    r.d.slice(8).every((v) => v >= 0 && v <= 100),
  );
  check('kdj 上行段：末值 K > 50', valid[valid.length - 1] > 50, String(valid[valid.length - 1]));
  check(
    'kdj J == 3K - 2D（逐点）',
    r.j.slice(8).every((v, k) => approx(v, 3 * valid[k] - 2 * r.d.slice(8)[k], 1e-9)),
  );
  check('kdj 输出全部为有限数（无 NaN/Infinity）', r.k.slice(8).every(Number.isFinite));
  // 手算首值：i=8 窗口为 rows[0..8]，hh = rows[8].h = 10+8*0.4+0.6 = 13.8，ll = rows[0].l = 9.6
  // c = rows[8].c = 13.7 -> rsv = (13.7-9.6)/(13.8-9.6)*100 = 97.619
  // K = (50*2 + rsv)/3 = 65.873；D = (50*2 + K)/3 = 55.291
  const rsv = ((13.7 - 9.6) / (13.8 - 9.6)) * 100;
  const k0 = (50 * 2 + rsv) / 3;
  const d0 = (50 * 2 + k0) / 3;
  check('kdj 首值 K 与手算一致', approx(r.k[8], k0, 1e-9), `got=${r.k[8]} want=${k0}`);
  check('kdj 首值 D 与手算一致', approx(r.d[8], d0, 1e-9), `got=${r.d[8]} want=${d0}`);
  check('kdj 首值 J == 3K-2D 与手算一致', approx(r.j[8], 3 * k0 - 2 * d0, 1e-9));
}

// ---------------------------------------------------------------- 汇总
console.log(`---- test_indicators: total=${passed + failed} passed=${passed} failed=${failed}`);
// 注：不用 process.exit()（Windows 下原生 TS 加载残留句柄会触发 libuv 断言）；只设 exitCode。
if (failed > 0) {
  for (const f of failures) console.log('  * ' + f);
  process.exitCode = 1;
} else {
  process.exitCode = 0;
}
