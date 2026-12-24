// 来源正文快照抓取工具（P0-2）：不可变内容寻址 .txt + manifest.json 合并更新。
// 纯 Node 内置模块，零 npm 依赖。绝不修改 script.json。
import fs from 'node:fs';
import path from 'node:path';
import {sha256Hex, isoWithTz, parseArgs, isMain, normWs} from './lib/common.mjs';

export const MANIFEST_SCHEMA = 'koubo.source-manifest/1';
export const EXTRACTOR_NAME = 'main-article-v1';
const DEFAULT_UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36 KouboCardPlanner/1.0';

const NAMED_ENTITIES = {
  nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'",
  mdash: '—', ndash: '–', hellip: '…', ldquo: '“', rdquo: '”',
  lsquo: '‘', rsquo: '’', middot: '·', deg: '°', copy: '©', reg: '®', times: '×',
};

export function decodeEntities(s) {
  return String(s ?? '')
    .replace(/&#x([0-9a-fA-F]+);?/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);?/g, (_, dec) => {
      const cp = Number(dec);
      return cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&([a-zA-Z]+);/g, (m, name) => (name in NAMED_ENTITIES ? NAMED_ENTITIES[name] : m));
}

function stripTags(inner) {
  const withBreaks = String(inner ?? '').replace(/<br\s*\/?>/gi, ' ');
  return decodeEntities(withBreaks.replace(/<[^>]*>/g, ''));
}

function cleanParagraph(inner) {
  return stripTags(inner)
    .replace(/[​﻿]/g, '') // zero-width space / BOM
    .replace(/\s+/g, ' ')
    .trim();
}

function paragraphsFromHtml(html) {
  const out = [];
  const re = /<p\b[^>]*>([\s\S]*?)<\/p>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const t = cleanParagraph(m[1]);
    if (!t) continue;
    if (out.length > 0 && out[out.length - 1] === t) continue;
    out.push(t);
  }
  return out;
}

/** 从 startIndex 处的开标签位置起，按同名标签配对深度找闭合标签，返回 inner HTML。 */
function extractBalancedBlock(html, startIndex, tagName) {
  const tagRe = new RegExp(`<\\/?${tagName}\\b[^>]*>`, 'gi');
  tagRe.lastIndex = startIndex;
  const first = tagRe.exec(html);
  if (!first || first[0].startsWith('</')) return null;
  const openEnd = first.index + first[0].length;
  let depth = 1;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith('</')) {
      depth--;
      if (depth === 0) return html.slice(openEnd, m.index);
    } else if (!m[0].endsWith('/>')) {
      depth++;
    }
  }
  return html.slice(openEnd);
}

function collectContainerBlocks(cleanHtml) {
  const blocks = [];
  const artRe = /<article\b[^>]*>/gi;
  let m;
  while ((m = artRe.exec(cleanHtml)) !== null) {
    const inner = extractBalancedBlock(cleanHtml, m.index, 'article');
    if (inner) blocks.push({priority: 2, html: inner});
  }
  const divRe = /<(div|section|main)\b[^>]*>/gi;
  const classRe =
    /(?:class|id)\s*=\s*["'][^"']*(?:article-content|article-body|article_content|TRS_Editor|main-content|main_content|detail-content|rich_media_content|article|content|text)[^"']*["']/i;
  while ((m = divRe.exec(cleanHtml)) !== null) {
    const tag = m[1].toLowerCase();
    if (!classRe.test(m[0])) continue;
    const inner = extractBalancedBlock(cleanHtml, m.index, tag);
    if (inner) blocks.push({priority: 1, html: inner});
  }
  return blocks;
}

/** 正文提取：不改写句子文字本身（只 trim、合并行内多余空白、去空段与连续重复段），段落间 \n 连接。 */
export function extractMainText(rawHtml) {
  const cleaned = String(rawHtml ?? '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '')
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '');

  const candidates = collectContainerBlocks(cleaned).map((b) => {
    const paras = paragraphsFromHtml(b.html);
    return {priority: b.priority, html: b.html, paras, chars: paras.join('').length};
  });
  const bodyParas = paragraphsFromHtml(cleaned);
  const bodyChars = bodyParas.join('').length;

  let best = null;
  for (const c of candidates) {
    if (!best || c.chars > best.chars * 1.02 + 20) best = c;
  }
  let chosen = best && best.chars >= 200 ? best.paras : (best && best.paras.length >= bodyParas.length ? best.paras : bodyParas);
  let text = chosen.join('\n');

  // 兜底：个别站点不用 <p> 而用 div/br 分段
  if (text.replace(/\s+/g, '').length < 200 && best) {
    const alt = stripTags(best.html.replace(/<\/div\s*>|<br\s*\/?>/gi, '\n'))
      .split('\n')
      .map((s) => s.replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    const dedup = [];
    for (const line of alt) {
      if (dedup.length === 0 || dedup[dedup.length - 1] !== line) dedup.push(line);
    }
    if (dedup.join('\n').length > text.length) text = dedup.join('\n');
  }
  return text.replace(/\r\n?/g, '\n').trim();
}

function detectCharset(contentType, rawBuf) {
  const ctMatch = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType || '');
  if (ctMatch) return ctMatch[1].toLowerCase();
  const head = rawBuf.subarray(0, 8192).toString('latin1');
  const metaMatch = /<meta\b[^>]*charset\s*=\s*["']?([\w-]+)/i.exec(head);
  return metaMatch ? metaMatch[1].toLowerCase() : 'utf-8';
}

function decodeHtmlBuffer(buf, charset) {
  let enc = 'utf-8';
  if (/^(gbk|gb2312|gb18030|gb_2312-80|chinese)/.test(charset)) enc = 'gb18030';
  else if (/^utf-?8/.test(charset)) enc = 'utf-8';
  else {
    try {
      new TextDecoder(charset);
      enc = charset;
    } catch {
      enc = 'utf-8';
    }
  }
  return new TextDecoder(enc).decode(buf);
}

function detectLanguage(text) {
  const cjk = (text.match(/[一-鿿]/g) || []).length;
  const latin = (text.match(/[A-Za-z]/g) || []).length;
  if (cjk === 0 && latin > 0) return 'en';
  if (cjk > 0 && latin > cjk * 2) return 'mixed';
  return 'zh';
}

function looksLikeAntiBot(html, text) {
  if (text.replace(/\s+/g, '').length >= 200) return false;
  return (
    /cf-chl-|cf_chl_opt|Just a moment\.\.\.|Attention Required! \| Cloudflare|验证码|安全验证|滑动验证|geetest/i.test(html) ||
    /<title>[^<]*(?:验证|captcha|robot)[^<]*<\/title>/i.test(html)
  );
}

function isoNow() {
  return isoWithTz(new Date());
}

function makeFailedEntry(meta, failReason, extra = {}) {
  return {
    sourceId: meta.id,
    label: meta.label ?? '',
    url: meta.url ?? '',
    finalUrl: extra.finalUrl ?? meta.url ?? '',
    asOf: meta.asOf ?? '',
    note: meta.note ?? '',
    fetchedAt: isoNow(),
    httpStatus: extra.httpStatus ?? null,
    fetchMethod: extra.fetchMethod ?? 'http-html',
    extractor: extra.extractor ?? EXTRACTOR_NAME,
    contentType: extra.contentType ?? null,
    language: extra.language ?? 'zh',
    snapshotFile: null,
    sha256: null,
    charCount: 0,
    rawSha256: null,
    status: 'failed',
    failReason,
    ...extra.rest,
  };
}

function summarizeOld(entry) {
  const {history: _h, ...rest} = entry;
  return rest;
}

async function fetchOneHttpSource(meta, snapDir, rawDir) {
  const url = String(meta.url ?? '').trim();
  if (!url) return makeFailedEntry(meta, 'URL_EMPTY');

  let res;
  try {
    res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(20000),
      headers: {
        'user-agent': DEFAULT_UA,
        accept: 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8',
        'accept-language': 'zh-CN,zh;q=0.9,en;q=0.8',
      },
    });
  } catch (err) {
    const name = err && (err.name || (err.cause && err.cause.code));
    if (name === 'TimeoutError' || name === 'AbortError') return makeFailedEntry(meta, 'TIMEOUT');
    return makeFailedEntry(meta, 'FETCH_ERROR', {rest: {}});
  }

  const contentTypeFull = res.headers.get('content-type') || '';
  const contentType = contentTypeFull.split(';')[0].trim().toLowerCase() || null;
  if (res.status !== 200) {
    return makeFailedEntry(meta, `HTTP_${res.status}`, {
      finalUrl: res.url || url,
      httpStatus: res.status,
      contentType,
    });
  }

  const rawBuf = Buffer.from(await res.arrayBuffer());
  const rawSha256 = sha256Hex(rawBuf);

  if (contentType && contentType.includes('application/pdf')) {
    return makeFailedEntry(meta, 'PDF_UNSUPPORTED', {
      finalUrl: res.url || url, httpStatus: res.status, contentType, rawSha256,
    });
  }

  const html = decodeHtmlBuffer(rawBuf, detectCharset(contentTypeFull, rawBuf));
  const text = extractMainText(html);
  if (looksLikeAntiBot(html, text)) {
    return makeFailedEntry(meta, 'ANTI_BOT_CHALLENGE', {
      finalUrl: res.url || url, httpStatus: res.status, contentType, rawSha256,
    });
  }
  if (text.replace(/\s+/g, '').length < 200) {
    return makeFailedEntry(meta, 'EXTRACT_TOO_SHORT', {
      finalUrl: res.url || url, httpStatus: res.status, contentType, rawSha256,
    });
  }

  const textBuf = Buffer.from(text.replace(/\r\n?/g, '\n'), 'utf8');
  const sha256 = sha256Hex(textBuf);
  const fileName = `${meta.id}__${sha256.slice(0, 12)}.txt`;
  fs.mkdirSync(snapDir, {recursive: true});
  fs.mkdirSync(rawDir, {recursive: true});
  const snapAbs = path.join(snapDir, fileName);
  if (!fs.existsSync(snapAbs)) fs.writeFileSync(snapAbs, textBuf);
  const rawName = `${rawSha256.slice(0, 16)}.html`;
  const rawAbs = path.join(rawDir, rawName);
  if (!fs.existsSync(rawAbs)) fs.writeFileSync(rawAbs, rawBuf);

  return {
    sourceId: meta.id,
    label: meta.label ?? '',
    url,
    finalUrl: res.url || url,
    asOf: meta.asOf ?? '',
    note: meta.note ?? '',
    fetchedAt: isoNow(),
    httpStatus: res.status,
    fetchMethod: 'http-html',
    extractor: EXTRACTOR_NAME,
    contentType,
    language: detectLanguage(text),
    snapshotFile: `data/source_texts/${fileName}`,
    sha256,
    charCount: text.length,
    rawSha256,
    status: 'ok',
    failReason: null,
  };
}

function writeManualSnapshot({manualPath, sourceId, scriptSources, snapDir, rawDir, providedBy, urlOverride}) {
  if (!sourceId) throw new Error('--manual 必须同时指定 --source <sid>');
  if (!fs.existsSync(manualPath)) throw new Error(`人工原文文件不存在: ${manualPath}`);
  const rawBuf = fs.readFileSync(manualPath);
  const rawSha256 = sha256Hex(rawBuf);
  const text = rawBuf.toString('utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n').trim(); // strip BOM
  if (!normWs(text)) throw new Error(`人工原文文件内容为空: ${manualPath}`);

  const meta = (scriptSources || []).find((s) => s.id === sourceId) || {
    id: sourceId, label: sourceId, asOf: '', note: '', url: '',
  };
  const textBuf = Buffer.from(text, 'utf8');
  const sha256 = sha256Hex(textBuf);
  const fileName = `${sourceId}__${sha256.slice(0, 12)}.txt`;
  fs.mkdirSync(snapDir, {recursive: true});
  fs.mkdirSync(rawDir, {recursive: true});
  const snapAbs = path.join(snapDir, fileName);
  if (!fs.existsSync(snapAbs)) fs.writeFileSync(snapAbs, textBuf);

  const now = isoNow();
  return {
    sourceId,
    label: meta.label ?? sourceId,
    url: urlOverride || meta.url || '',
    finalUrl: urlOverride || meta.url || '',
    asOf: meta.asOf ?? '',
    note: meta.note ?? '',
    fetchedAt: now,
    httpStatus: null,
    fetchMethod: 'manual-file',
    extractor: 'manual',
    contentType: 'text/plain',
    language: detectLanguage(text),
    snapshotFile: `data/source_texts/${fileName}`,
    sha256,
    charCount: text.length,
    rawSha256,
    status: 'ok',
    failReason: null,
    providedBy: providedBy || 'manual-editor',
    providedAt: now,
  };
}

export function mergeManifest(epDir, entries) {
  const snapDir = path.join(epDir, 'data', 'source_texts');
  fs.mkdirSync(snapDir, {recursive: true});
  const manifestPath = path.join(snapDir, 'manifest.json');
  let manifest = {schema: MANIFEST_SCHEMA, sources: {}};
  if (fs.existsSync(manifestPath)) {
    try {
      const prev = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
      if (prev && typeof prev === 'object' && prev.sources && typeof prev.sources === 'object') {
        manifest.sources = prev.sources;
      }
    } catch {
      // 损坏的旧 manifest 不阻断抓取；下面重写为合法结构
    }
  }
  manifest.schema = MANIFEST_SCHEMA;
  for (const entry of entries) {
    const prev = manifest.sources[entry.sourceId];
    if (prev) {
      const history = Array.isArray(prev.history) ? [...prev.history] : [];
      const sameOk = prev.status === 'ok' && entry.status === 'ok' && prev.sha256 === entry.sha256;
      if (!sameOk && prev.snapshotFile) history.push(summarizeOld(prev));
      if (history.length > 0) entry.history = history;
    }
    manifest.sources[entry.sourceId] = entry;
  }
  const out = JSON.stringify(manifest, null, 2) + '\n';
  const tmpPath = `${manifestPath}.tmp-${process.pid}`;
  fs.writeFileSync(tmpPath, out, 'utf8');
  fs.renameSync(tmpPath, manifestPath);
  return manifestPath;
}

export async function runFetchSourceTexts(opts) {
  const epDir = path.resolve(opts.epDir);
  const snapDir = path.join(epDir, 'data', 'source_texts');
  const rawDir = path.join(snapDir, 'raw');

  let scriptSources = [];
  if (opts.scriptPath) {
    const script = JSON.parse(fs.readFileSync(path.resolve(opts.scriptPath), 'utf8'));
    scriptSources = Array.isArray(script.sources) ? script.sources : [];
  }

  if (opts.manualPath) {
    const entry = writeManualSnapshot({
      manualPath: opts.manualPath,
      sourceId: opts.sourceId,
      scriptSources,
      snapDir,
      rawDir,
      providedBy: opts.providedBy,
      urlOverride: opts.urlOverride,
    });
    mergeManifest(epDir, [entry]);
    return {manifestPath: path.join(snapDir, 'manifest.json'), entries: [entry]};
  }

  if (!opts.scriptPath) throw new Error('缺少 --script 参数');
  let metas = scriptSources;
  if (opts.only && opts.only.length > 0) {
    const onlySet = new Set(opts.only);
    metas = metas.filter((s) => onlySet.has(s.id));
  }
  const entries = [];
  for (const meta of metas) {
    const entry = await fetchOneHttpSource(meta, snapDir, rawDir);
    entries.push(entry);
  }
  mergeManifest(epDir, entries);
  return {manifestPath: path.join(snapDir, 'manifest.json'), entries};
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const only = typeof args.only === 'string' && args.only.trim()
    ? args.only.split(',').map((s) => s.trim()).filter(Boolean)
    : null;
  if (!args.ep || (!args.script && !args.manual) || (args.manual && !args.source)) {
    console.error(
      '用法: node tools/card-planner/fetch_source_texts.mjs --script <script.json> --ep <期目录> [--only S2,S3]\n' +
        '      node tools/card-planner/fetch_source_texts.mjs --ep <期目录> --manual <file.txt> --source <sid> [--script <script.json>] [--by <姓名>]'
    );
    process.exit(1);
  }
  try {
    const {manifestPath, entries} = await runFetchSourceTexts({
      epDir: args.ep,
      scriptPath: args.script || null,
      only,
      manualPath: args.manual || null,
      sourceId: args.source || null,
      providedBy: args.by || args['provided-by'] || 'manual-editor',
      urlOverride: args.url || null,
    });
    for (const e of entries) {
      if (e.status === 'ok') {
        console.log(`[ok] ${e.sourceId} -> ${e.snapshotFile} (${e.sha256.slice(0, 12)}..., ${e.charCount} chars)`);
      } else {
        console.log(`[failed] ${e.sourceId} -> ${e.failReason}`);
      }
    }
    console.log(`manifest: ${manifestPath}`);
    process.exit(0);
  } catch (err) {
    console.error(`fetch_source_texts 错误: ${err && err.message ? err.message : err}`);
    process.exit(1);
  }
}

if (isMain(import.meta.url)) {
  main();
}
