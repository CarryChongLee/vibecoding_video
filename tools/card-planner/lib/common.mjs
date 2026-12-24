// card-planner 公共工具：零 npm 依赖，纯 Node 内置模块。
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** 全链路唯一空白规范化：NFC → NBSP 转普通空格 → \s+ 折叠为单个空格 → trim。幂等。 */
export function normWs(s) {
  return String(s ?? '')
    .normalize('NFC')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 句文本对齐用归一化：去标点、符号与空白并转小写（不改 script.json 原文）。 */
export function normText(s) {
  return String(s ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\p{P}\p{S}\s]/gu, '');
}

export function sha256Hex(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}

export function isCjk(cp) {
  return (
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0x20000 && cp <= 0x2ffff) ||
    (cp >= 0x30000 && cp <= 0x3134f)
  );
}

/** 视觉宽度：中文字符计 1，其它非空白字符（英文/数字等）计 0.55，空白不计。 */
export function visualWidth(s) {
  let w = 0;
  for (const ch of String(s ?? '')) {
    if (/\s/u.test(ch)) continue;
    w += isCjk(ch.codePointAt(0)) ? 1 : 0.55;
  }
  return Math.round(w * 10000) / 10000;
}

export function charLen(s) {
  return Array.from(String(s ?? '')).length;
}

export function toRepoRel(absPath) {
  return path.relative(REPO_ROOT, path.resolve(absPath)).split(path.sep).join('/');
}

export function isoWithTz(d = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  const offMin = -d.getTimezoneOffset();
  const sign = offMin >= 0 ? '+' : '-';
  const abs = Math.abs(offMin);
  return (
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` +
    `T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}` +
    `${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
  );
}

/** bigram Dice 相似度（0..1）。 */
export function bigramDice(a, b) {
  const A = Array.from(String(a ?? ''));
  const B = Array.from(String(b ?? ''));
  if (A.length === 0 && B.length === 0) return 1;
  if (A.length < 2 || B.length < 2) return A.join('') === B.join('') ? 1 : 0;
  const counts = new Map();
  for (let i = 0; i < A.length - 1; i++) {
    const g = A[i] + A[i + 1];
    counts.set(g, (counts.get(g) || 0) + 1);
  }
  let hit = 0;
  for (let i = 0; i < B.length - 1; i++) {
    const g = B[i] + B[i + 1];
    const c = counts.get(g) || 0;
    if (c > 0) {
      hit++;
      counts.set(g, c - 1);
    }
  }
  return (2 * hit) / ((A.length - 1) + (B.length - 1));
}

const DEFAULT_BOOL_FLAGS = new Set(['allow-draft', 'sample-draft', 'help', 'h']);

export function parseArgs(argv, extraBoolFlags = []) {
  const bools = new Set([...DEFAULT_BOOL_FLAGS, ...extraBoolFlags]);
  const out = {_: []};
  for (let i = 0; i < argv.length; i++) {
    const tok = argv[i];
    if (!tok.startsWith('--')) {
      out._.push(tok);
      continue;
    }
    const eq = tok.indexOf('=');
    if (eq > 0) {
      const key = tok.slice(2, eq);
      out[key] = tok.slice(eq + 1);
      continue;
    }
    const key = tok.slice(2);
    if (bools.has(key)) {
      out[key] = true;
    } else if (i + 1 < argv.length && !argv[i + 1].startsWith('--')) {
      out[key] = argv[++i];
    } else {
      out[key] = true;
    }
  }
  return out;
}

export function isMain(importMetaUrl) {
  if (!process.argv[1]) return false;
  return path.resolve(process.argv[1]) === fileURLToPath(importMetaUrl);
}
