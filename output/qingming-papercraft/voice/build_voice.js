#!/usr/bin/env node
/* =============================================================
 * build_voice.js —— 把口播脚本叠到原纸艺场景上，生成 voice.html
 *
 * 原则：原文件一个字节都不改。
 *   读原 HTML 文本 → 在 </body> 之前追加 <style>/<div>/<script> → 写新文件
 *   build 前后各算一次原文件 sha256，不一致直接中止
 *
 * 用法：
 *   node build_voice.js --script sample_script.json [--out out/voice.html]
 *                       [--op 0.90] [--top 10vh] [--left 6vw] [--right 14vw]
 * ============================================================= */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, '清明上河图·纸艺.html');
const LIB = path.join(__dirname, 'lib');

/* ---------------- 参数 ---------------- */
const argv = process.argv.slice(2);
const arg = (k, d) => {
  const i = argv.indexOf('--' + k);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : d;
};
const SCRIPT = path.resolve(arg('script', path.join(__dirname, 'sample_script.json')));
const OUT = path.resolve(arg('out', path.join(__dirname, 'out', 'voice.html')));
const OP = arg('op', '0.90');
const TOP = arg('top', '10vh');
const LEFT = arg('left', '6vw');
const RIGHT = arg('right', '14vw');

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const log = (...a) => console.log(...a);

/* ---------------- 0. 原文件哈希（前） ---------------- */
if (!fs.existsSync(SRC)) {
  console.error('找不到原文件：' + SRC);
  process.exit(1);
}
const srcBuf = fs.readFileSync(SRC);
const HASH_BEFORE = sha(srcBuf);
log('原文件：' + path.basename(SRC));
log('sha256（构建前）：' + HASH_BEFORE);

/* ---------------- 1. 读脚本 JSON ---------------- */
const spec = JSON.parse(fs.readFileSync(SCRIPT, 'utf8'));
spec.fps = spec.fps || 30;
spec.direction = spec.direction || 1;
if (!spec.lines || !spec.lines.length) {
  console.error('脚本 JSON 里 lines 为空');
  process.exit(1);
}

/* ---------------- 2. 合规自检 ---------------- */
const BAN = ['必涨', '稳赚', '抄底', '逃顶', '暴跌', '崩盘', '梭哈', '翻倍',
  '买入', '卖出', '加仓', '减仓', '推荐', '目标价', '带你', '跟我'];

const hits = [];
spec.lines.forEach((l, i) => {
  const fields = [['tag', l.tag || ''], ['text', l.text || '']];
  (l.chips || []).forEach((c, j) => fields.push([`chips[${j}].label`, c.label || '']));
  fields.forEach(([f, v]) => {
    BAN.forEach(w => {
      if (v.includes(w)) hits.push({ line: i + 1, field: f, word: w, value: v });
    });
  });
});

if (hits.length) {
  console.error('\n合规扫描未通过，已中止：');
  hits.forEach(h => console.error(`  第${h.line}句 ${h.field} 命中「${h.word}」→ ${h.value}`));
  process.exit(2);
}
log('合规扫描：通过（命中词表 ' + BAN.length + ' 个，无命中）');

/* ---------------- 3. 结构性警告（不拦截） ---------------- */
const warns = [];
const LAST = '以上内容仅为信息整理，不构成投资建议。';
const lastLine = spec.lines[spec.lines.length - 1];
if (!lastLine || (lastLine.text || '').trim() !== LAST) {
  console.error(`\n最后一句必须是免责声明：「${LAST}」`);
  console.error('实际为：' + (lastLine ? lastLine.text : '(空)'));
  process.exit(3);
}
log('免责声明：末句校验通过');

// 个股 / ETF 提示
const STOCK = /(\d{6})|ETF|etf|指数基金/;
spec.lines.forEach((l, i) => {
  const t = (l.text || '') + ' ' + (l.tag || '') + ' ' + (l.chips || []).map(c => c.label).join(' ');
  if (STOCK.test(t)) warns.push(`第${i + 1}句可能出现个股/ETF代码，请人工确认：${l.text}`);
  if ((l.text || '').length > 28) warns.push(`第${i + 1}句主文字 ${l.text.length} 字，超过建议的 28 字（两行内可能挤）`);
  if ((l.chips || []).length > 4) warns.push(`第${i + 1}句 chips ${l.chips.length} 个，超过 4 个`);
});

// 推进量边界
const su = spec.start_u == null ? 0.05 : spec.start_u;
const ta = spec.total_advance == null ? 0 : spec.total_advance;
const endU = su + ta * (spec.direction >= 0 ? 1 : -1);
if (su < 0 || su > 1) {
  console.error(`\nstart_u=${su} 超出 [0,1]`);
  process.exit(4);
}
if (endU < 0 || endU > 1) {
  console.error(`\n推进后终点 u=${endU.toFixed(3)} 超出 [0,1]（start_u=${su}, total_advance=${ta}, direction=${spec.direction}）`);
  console.error('请调小 total_advance 或同步调整 start_u，不会替你截断。');
  process.exit(4);
}
log(`路线：start_u=${su} → 终点 u=${endU.toFixed(3)}，总推进 ${ta}，方向 ${spec.direction >= 0 ? '正向' : '反向'}`);

/* ---------------- 4. 时长与帧 ---------------- */
const totalSec = spec.lines.reduce((a, l) => a + (l.seconds || 0), 0);
const totalFrames = Math.round(totalSec * spec.fps);
log(`总时长：${totalSec.toFixed(2)}s = ${totalFrames} 帧 @ ${spec.fps}fps`);

/* ---------------- 5. 拼装注入块 ---------------- */
const css = fs.readFileSync(path.join(LIB, 'bubble.css'), 'utf8');
const inject = fs.readFileSync(path.join(LIB, 'inject.client.js'), 'utf8');

const specJson = JSON.stringify(spec).replace(/<\/script>/gi, '<\\/script>');

const BLOCK = `
<!-- ============================================================
     voice 口播层（由 build_voice.js 追加，原文件未改动）
     ============================================================ -->
<style id="voice-vars" data-op="${OP}">
  :root { --vb-left:${LEFT}; --vb-right:${RIGHT}; --vb-top:${TOP}; }
  #voice-ui{
    position:fixed; left:50%; bottom:2.2vh; transform:translateX(-50%);
    z-index:21; display:flex; align-items:center; gap:1.6vw;
    font:600 2.2vw/1 "SF Mono",Menlo,monospace; color:#f7eeda;
    background:rgba(56,38,20,.55); padding:1.1vw 2vw; border-radius:1vw;
    -webkit-backdrop-filter:blur(4px); backdrop-filter:blur(4px);
  }
  #voice-ui button{
    all:unset; cursor:pointer; font:inherit; color:#f7eeda;
    border:1px solid rgba(247,238,218,.5); padding:.5vw 1.2vw; border-radius:.6vw;
  }
  #voice-ui button:hover{ background:rgba(247,238,218,.16); }
</style>
<style id="voice-css">${css}</style>
<script id="voice-spec" type="application/json">${specJson}</script>
<script>window.__VOICE_SPEC__ = JSON.parse(document.getElementById('voice-spec').textContent);</script>
<script id="voice-inject">${inject}</script>
`;

const html = srcBuf.toString('utf8');
const at = html.lastIndexOf('</body>');
if (at < 0) {
  console.error('原文件里找不到 </body>，无法追加');
  process.exit(5);
}
const outHtml = html.slice(0, at) + BLOCK + '\n' + html.slice(at);

/* ---------------- 6. 原文件哈希（后）+ 校验 ---------------- */
const HASH_AFTER = sha(fs.readFileSync(SRC));
if (HASH_AFTER !== HASH_BEFORE) {
  console.error('\n原文件在构建过程中被改动！已中止，未写出新文件。');
  console.error('  前：' + HASH_BEFORE);
  console.error('  后：' + HASH_AFTER);
  process.exit(6);
}
log('sha256（构建后）：' + HASH_AFTER);
log('原文件校验：一致 ✅（未改动任何字节）');

/* ---------------- 7. 写出 ---------------- */
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, outHtml, 'utf8');
log('已生成：' + OUT + '  (' + (Buffer.byteLength(outHtml) / 1048576).toFixed(2) + ' MB)');
log('新文件 sha256：' + sha(Buffer.from(outHtml)));

if (warns.length) {
  log('\n警告（不拦截，请人工确认）：');
  warns.forEach(w => log('  · ' + w));
}

log('\n本次为' + (spec.lines.some(l => l.audio) ? '待混音版（需提供 audio 文件）' : '无声版') +
    '；音频是否存在由 record.js 判定。');
