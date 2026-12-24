// card_plan.json 离线机械校验器（P0-3）。
// 直接 import shared/explainer/validate.mjs 同源校验器；绝不修改 script.json 或快照文件。
import fs from 'node:fs';
import path from 'node:path';
import {validateExplainerSpec} from '../../shared/explainer/validate.mjs';
import {
  REPO_ROOT, normWs, visualWidth, charLen, sha256Hex, parseArgs, isMain,
} from './lib/common.mjs';

const LICENSE_WHITELIST_EXACT = new Set([
  'CC0-1.0', 'PD', 'PD-USGov-NASA', 'PressKit-Editorial',
  // 真实公开报道/公告页面截图作为事实引用证据（非装饰摄影图），必须 documentary=true 且 file 在 assets/evidence/
  'EditorialQuote-PageCapture',
]);

function isObj(v) {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

function nonEmptyStr(v) {
  return typeof v === 'string' && v.trim().length > 0;
}

function isCcLicense(lic) {
  return /^CC-BY(-SA)?-\d\.\d$/i.test(lic) || lic.toUpperCase() === 'CC0-1.0' || lic.startsWith('CC-');
}

function isAllowedLicense(lic) {
  const s = String(lic ?? '').trim();
  if (!s || /NC|ND/i.test(s)) return false;
  return /^CC-BY(-SA)?-\d\.\d$/.test(s) || LICENSE_WHITELIST_EXACT.has(s);
}

/**
 * photoCard 原生校验兼容层：render-dev 在 shared/explainer/validate.mjs 合入 photoCard 后
 * 自动走原生校验；合入前（reason === 'unknown-kind'）做等价本地结构检查兜底，保证工具可自测。
 */
export function validateFinalSpec(spec) {
  const res = validateExplainerSpec(spec);
  if (res.ok || spec?.kind !== 'photoCard' || res.reason !== 'unknown-kind') {
    return res;
  }
  if (!nonEmptyStr(spec.src) || /^(https?:|data:)/i.test(spec.src) || spec.src.includes('..') || spec.src.includes('\\') || /^[a-zA-Z]:/.test(spec.src) || spec.src.startsWith('/')) {
    return {ok: false, reason: 'bad-src'};
  }
  if (!nonEmptyStr(spec.credit)) return {ok: false, reason: 'bad-credit'};
  for (const k of ['title', 'kicker', 'caption']) {
    if (spec[k] !== undefined && typeof spec[k] !== 'string') return {ok: false, reason: `bad-${k}`};
  }
  if (spec.stat !== undefined && !(isObj(spec.stat) && nonEmptyStr(spec.stat.value))) return {ok: false, reason: 'bad-stat'};
  if (spec.quote !== undefined && !nonEmptyStr(spec.quote)) return {ok: false, reason: 'bad-quote'};
  if (spec.stat !== undefined && spec.quote !== undefined) return {ok: false, reason: 'stat-quote-conflict'};
  return {ok: true, warnings: []};
}

function resolveExistingFile(candidates) {
  for (const p of candidates) {
    if (p && fs.existsSync(p) && fs.statSync(p).isFile()) return p;
  }
  return null;
}

function loadJsonSafe(filePath) {
  try {
    if (!fs.existsSync(filePath)) return null;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return null;
  }
}

function estimateBigNumberPx(spec) {
  let px = 0;
  for (const ch of String(spec.value ?? '')) {
    const cp = ch.codePointAt(0);
    const cjk = (cp >= 0x3400 && cp <= 0x9fff) || (cp >= 0xf900 && cp <= 0xfaff);
    if (cjk) px += 280;
    else if (ch === '.') px += 80;
    else if (/\d/.test(ch)) px += 154;
    else px += 80;
  }
  for (const ch of String(spec.unit ?? '')) {
    const cp = ch.codePointAt(0);
    const cjk = (cp >= 0x3400 && cp <= 0x9fff) || (cp >= 0xf900 && cp <= 0xfaff);
    px += cjk ? 104 : 52;
  }
  for (const ch of String(spec.prefix ?? '')) {
    const cp = ch.codePointAt(0);
    const cjk = (cp >= 0x3400 && cp <= 0x9fff) || (cp >= 0xf900 && cp <= 0xfaff);
    if (cjk) px += 108;
    else if (/\d/.test(ch)) px += 154;
    else px += 80;
  }
  return px;
}

function parseFigure(v) {
  return parseFloat(String(v ?? '').replace(/[,，\s]/g, ''));
}

export async function validateCardPlan({
  epDir,
  scriptPath,
  planPath,
  allowDraft = false,
  checkAlign = false,
}) {
  const errors = [];
  const warnings = [];
  const pushErr = (code, cardId, msg) => errors.push({code, cardId: cardId ?? null, msg});
  const pushWarn = (code, cardId, msg) => warnings.push({code, cardId: cardId ?? null, msg});

  epDir = path.resolve(epDir);
  const resolvedPlanPath = planPath
    ? path.resolve(planPath)
    : path.join(epDir, 'data', 'card_plan.json');

  if (!scriptPath) {
    pushErr('E-CARD-PLAN-SCRIPT', null, '缺少 scriptPath，无法核对 lineIds/fp');
    return {ok: false, errors, warnings};
  }
  let script;
  try {
    script = JSON.parse(fs.readFileSync(path.resolve(scriptPath), 'utf8'));
  } catch (err) {
    pushErr('E-CARD-PLAN-SCRIPT', null, `script.json 读取失败: ${err.message}`);
    return {ok: false, errors, warnings};
  }

  let plan;
  try {
    plan = JSON.parse(fs.readFileSync(resolvedPlanPath, 'utf8'));
  } catch (err) {
    pushErr('E-CARD-PLAN-READ', null, `card_plan 读取失败 (${resolvedPlanPath}): ${err.message}`);
    return {ok: false, errors, warnings};
  }

  if (!isObj(plan) || plan.schema !== 'koubo.card-plan/1') {
    pushErr('E-CARD-PLAN-SCHEMA', null, `顶层 schema 必须为 "koubo.card-plan/1"，实际 ${JSON.stringify(plan?.schema)}`);
  }

  if (typeof plan?.scriptFile === 'string' && plan.scriptFile.trim()) {
    const sf = resolveExistingFile([
      path.resolve(REPO_ROOT, plan.scriptFile),
      path.resolve(epDir, plan.scriptFile),
    ]);
    if (!sf) pushWarn('W-SCRIPT-FILE-MISSING', null, `plan.scriptFile 指向的文件未找到: ${plan.scriptFile}`);
  }

  if (!Array.isArray(plan?.cards) || plan.cards.length === 0) {
    pushErr('E-CARD-PLAN-EMPTY', null, 'cards 必须是非空数组');
    return {ok: errors.length === 0, errors, warnings};
  }

  const lines = Array.isArray(script.lines) ? script.lines : [];
  const lineById = new Map(lines.map((l) => [l.id, l]));
  const declaredSourceIds = new Set((Array.isArray(script.sources) ? script.sources : []).map((s) => s.id));

  const seenCardIds = new Set();
  const lineOwner = new Map();
  const manifest = loadJsonSafe(path.join(epDir, 'data', 'source_texts', 'manifest.json'));
  const photoLedger = loadJsonSafe(path.join(epDir, 'data', 'photo_ledger.json'));

  for (const card of plan.cards) {
    const cid = isObj(card) && typeof card.cardId === 'string' ? card.cardId : null;
    const labelId = cid || '(no-cardId)';
    if (!cid) {
      pushErr('E-CARD-ID-DUP', labelId, 'cardId 缺失或不是字符串');
    } else if (seenCardIds.has(cid)) {
      pushErr('E-CARD-ID-DUP', cid, `cardId 重复: ${cid}`);
    }
    seenCardIds.add(labelId);

    if (!isObj(card) || !Array.isArray(card.lineIds) || card.lineIds.length === 0) {
      pushErr('E-CARD-ORPHAN-LINE', labelId, 'card.lineIds 必须是非空数组');
      continue;
    }

    const lineObjs = [];
    for (const lid of card.lineIds) {
      if (lineOwner.has(lid)) {
        pushErr('E-CARD-OVERLAP-LINE', labelId, `句 ${lid} 同时出现在 ${lineOwner.get(lid)} 与本卡，卡片间 lineIds 不得重叠`);
      } else {
        lineOwner.set(lid, labelId);
      }
      const line = lineById.get(lid);
      if (!line) {
        pushErr('E-CARD-ORPHAN-LINE', labelId, `lineIds 中的 ${lid} 在 script.lines 不存在`);
        continue;
      }
      lineObjs.push(line);
      if (!isObj(card.fps) || card.fps[lid] !== line.fp) {
        pushErr('E-CARD-ID-FP', labelId, `句 ${lid} 的 fp 快照 (${card.fps?.[lid]}) 与当前 line.fp (${line.fp}) 不一致`);
      }
      if (line.stale === true) {
        pushErr('E-CARD-ID-FP', labelId, `句 ${lid} line.stale === true`);
      }
    }

    if (!allowDraft && card.humanChecked !== true) {
      pushErr('E-CARD-ID-FP', labelId, `句 ${card.lineIds.join(',')} 卡片 humanChecked !== true（非 --allow-draft 模式）`);
    }

    const spec = card.explainerSpec;
    if (!isObj(spec)) {
      pushErr('E-CARD-SPEC-INVALID', labelId, 'explainerSpec 必须是非空对象（本链路 P0 不接受 null）');
      continue;
    }

    if (spec.kind === 'mapHighlight') {
      pushErr('E-CARD-KIND-FORBIDDEN', labelId, 'mapHighlight 在本链路禁用');
    }

    // photoCard 台账校验（在 spec 原生校验之前拿到 asset，以便校验最终 src/credit 形态）
    let asset = null;
    if (spec.kind === 'photoCard') {
      const assetId = card.assetId ?? spec.assetId;
      if (!nonEmptyStr(assetId)) {
        pushErr('E-PHOTO-ASSET-ID', labelId, 'photoCard 的 assetId 必填且非空');
      } else if (!photoLedger || !Array.isArray(photoLedger.assets)) {
        pushErr('E-PHOTO-LEDGER-MISSING', labelId, `<ep>/data/photo_ledger.json 不存在或无 assets 数组`);
      } else {
        asset = photoLedger.assets.find((a) => a && a.assetId === assetId) || null;
        if (!asset) {
          pushErr('E-PHOTO-NOT-FOUND', labelId, `台账 assets 中找不到 assetId=${assetId}`);
        } else {
          // 文件存在与 sha256
          if (!nonEmptyStr(asset.file) || path.isAbsolute(asset.file) || asset.file.split(/[\\/]/).includes('..')) {
            pushErr('E-PHOTO-FILE-MISSING', labelId, `asset.file 非法: ${asset.file}`);
          } else {
            const imgAbs = path.resolve(epDir, asset.file);
            if (!fs.existsSync(imgAbs) || !fs.statSync(imgAbs).isFile()) {
              pushErr('E-PHOTO-FILE-MISSING', labelId, `照片本地文件不存在: ${asset.file}`);
            } else {
              const realSha = sha256Hex(fs.readFileSync(imgAbs));
              if (realSha !== asset.sha256) {
                pushErr('E-PHOTO-SHA-MISMATCH', labelId, `照片文件实算 sha256 (${realSha.slice(0, 12)}...) 与台账 (${String(asset.sha256).slice(0, 12)}...) 不一致`);
              }
            }
          }
          if (asset.sourceTier !== 'green' && asset.sourceTier !== 'yellow' && asset.sourceTier !== 'documentary') {
            pushErr('E-PHOTO-TIER', labelId, `sourceTier 必须为 green / yellow / documentary，实际 ${asset.sourceTier}`);
          }
          if (asset.sourceTier === 'documentary') {
            if (asset.license !== 'EditorialQuote-PageCapture' || asset.documentary !== true ||
                !String(asset.file ?? '').startsWith('assets/evidence/')) {
              pushErr('E-PHOTO-TIER', labelId,
                'documentary 档仅限 assets/evidence/ 下真实公开页面截图（license=EditorialQuote-PageCapture, documentary=true），不得用于装饰照片');
            }
          }
          if (asset.aiGenerated !== false || asset.hasWatermark !== false) {
            pushErr('E-PHOTO-AI-WATERMARK', labelId, `aiGenerated/hasWatermark 必须显式为 false（当前 ${asset.aiGenerated}/${asset.hasWatermark}）`);
          }
          if (!isAllowedLicense(asset.license)) {
            pushErr('E-PHOTO-LICENSE', labelId, `license "${asset.license}" 不在白名单内（NC/ND/未授权一律拒）`);
          }
          if (asset.sourceTier === 'yellow' && (!nonEmptyStr(asset.humanApprovedBy) || !nonEmptyStr(asset.humanApprovedAt))) {
            pushErr('E-PHOTO-YELLOW-APPROVAL', labelId, '黄档照片 humanApprovedBy / humanApprovedAt 必填非空');
          }
          const lic = String(asset.license ?? '').trim();
          if (isCcLicense(lic) && !nonEmptyStr(asset.licenseUrl)) {
            pushErr('E-PHOTO-LICENSE', labelId, 'CC 系授权 licenseUrl 必填非空');
          }
          if (!nonEmptyStr(asset.author)) {
            pushErr('E-PHOTO-CREDIT', labelId, 'asset.author 必填非空');
          }
          if (!nonEmptyStr(asset.creditText)) {
            pushErr('E-PHOTO-CREDIT', labelId, 'asset.creditText 必填非空');
          } else if (nonEmptyStr(asset.author)) {
            const mainName = asset.author.split(/[\/／|·\s]+/).filter((s) => s.length >= 2)[0] || asset.author;
            if (!asset.creditText.includes(asset.author) && !asset.creditText.includes(mainName)) {
              pushErr('E-PHOTO-CREDIT', labelId, `creditText 未包含作者署名 "${asset.author}"`);
            }
          }
          let pageUrlOk = false;
          if (nonEmptyStr(asset.pageUrl)) {
            try {
              const u = new URL(asset.pageUrl);
              pageUrlOk = u.protocol === 'http:' || u.protocol === 'https:';
            } catch {
              pageUrlOk = false;
            }
          }
          if (!pageUrlOk) {
            pushErr('E-PHOTO-PAGE-URL', labelId, `pageUrl 必须是非空 http(s) 来源描述页 URL: ${asset.pageUrl}`);
          }
          if (asset.portrait?.identifiable === true && asset.portrait.contextChecked !== true) {
            pushErr('E-PHOTO-PORTRAIT', labelId, 'portrait.identifiable === true 时 portrait.contextChecked 必须为 true');
          }
          // 一张证据图可服务多个镜头；usageLineIds 为完整使用清单，本卡 lineIds 必须全部列在其中。
          const assetLines = new Set(Array.isArray(asset.usageLineIds) ? asset.usageLineIds : []);
          if ([...card.lineIds].some((x) => !assetLines.has(x))) {
            pushErr('E-PHOTO-USAGE-LINES', labelId, `asset.usageLineIds (${JSON.stringify(asset.usageLineIds)}) 未覆盖本卡 lineIds (${JSON.stringify(card.lineIds)})`);
          }
        }
      }
    }

    // spec 结构校验（photoCard 注入预期 public src / 台账 credit 后验最终形态）
    const projectDirName = path.basename(path.dirname(path.dirname(epDir)));
    const epSlug = path.basename(epDir);
    const specToCheck =
      spec.kind === 'photoCard'
        ? {
            ...spec,
            src: nonEmptyStr(spec.src)
              ? spec.src
              : asset?.file
                ? `${projectDirName}/${epSlug}/${String(asset.file).replace(/\\/g, '/')}`
                : 'general-commentary/placeholder/assets/photos/placeholder.jpg',
            credit: nonEmptyStr(spec.credit) ? spec.credit : asset?.creditText || 'placeholder-credit',
          }
        : spec;
    const specRes = validateFinalSpec(specToCheck);
    if (!specRes.ok) {
      pushErr('E-CARD-SPEC-INVALID', labelId, `validateExplainerSpec 未通过: reason=${specRes.reason}`);
    } else if (Array.isArray(specRes.warnings) && specRes.warnings.length > 0) {
      pushWarn('W-SPEC-WARNINGS', labelId, `原生 spec warnings: ${specRes.warnings.join(', ')}`);
    }

    // 通用文本字段建议预算（warning）
    if (typeof spec.title === 'string' && charLen(spec.title) > 16) {
      pushWarn('W-TITLE-LONG', labelId, `title 长度 ${charLen(spec.title)} > 16`);
    }
    if (typeof spec.kicker === 'string' && charLen(spec.kicker) > 12) {
      pushWarn('W-KICKER-LONG', labelId, `kicker 长度 ${charLen(spec.kicker)} > 12`);
    }
    if (typeof spec.note === 'string' && charLen(spec.note) > 40) {
      pushWarn('W-NOTE-LONG', labelId, `note 长度 ${charLen(spec.note)} > 40`);
    }
    if (Array.isArray(spec.chips) && spec.chips.length > 2) {
      pushWarn('W-CHIPS-MANY', labelId, `chips 数量 ${spec.chips.length} > 2`);
    }

    const hasQuote =
      spec.kind === 'docHighlight' ||
      ((spec.kind === 'photoCard' || spec.kind === 'scaleLadder') &&
        typeof spec.quote === 'string' && spec.quote.length > 0);

    if (hasQuote) {
      const quote = spec.quote;
      const sr = card.sourceRef;
      if (!isObj(sr)) {
        pushErr('E-SNAP-SOURCE-UNDECLARED', labelId, '引文卡 sourceRef 必填（object）');
      } else {
        // 句 claim.sourceIds 与来源声明归属
        const linesWithSrc = lineObjs.filter((l) => Array.isArray(l.claim?.sourceIds) && l.claim.sourceIds.length > 0);
        if (linesWithSrc.length === 0) {
          pushErr('E-CARD-SRCLESS-QUOTE', labelId, `句 ${card.lineIds.join(',')} line.claim?.sourceIds 为空，不得硬挂引文`);
        } else if (typeof sr.sourceId !== 'string' || !linesWithSrc.some((l) => l.claim.sourceIds.includes(sr.sourceId))) {
          pushErr('E-SNAP-SOURCE-UNDECLARED', labelId, `sourceRef.sourceId (${sr.sourceId}) 不在关联句 claim.sourceIds 内`);
        }
        if (typeof sr.sourceId !== 'string' || !declaredSourceIds.has(sr.sourceId)) {
          pushErr('E-SNAP-SOURCE-UNDECLARED', labelId, `sourceRef.sourceId (${sr.sourceId}) 不在 script.sources[].id 内`);
        }

        // 快照文件定位与哈希核验
        const snapPath =
          nonEmptyStr(sr.snapshotFile)
            ? resolveExistingFile([
                path.resolve(epDir, sr.snapshotFile),
                path.resolve(REPO_ROOT, sr.snapshotFile),
              ])
            : null;
        if (!snapPath) {
          pushErr('E-SNAP-FILE-MISSING', labelId, `快照文件不存在: ${sr.snapshotFile}`);
        } else {
          const buf = fs.readFileSync(snapPath);
          const actualSha = sha256Hex(buf);
          if (actualSha !== sr.snapshotSha256) {
            pushErr('E-SNAP-HASH-MISMATCH', labelId, `.txt 实算 sha256 (${actualSha.slice(0, 12)}...) ≠ sourceRef.snapshotSha256 (${String(sr.snapshotSha256).slice(0, 12)}...)`);
          }
          const mEntry = manifest?.sources?.[sr.sourceId];
          if (mEntry) {
            const mPath = mEntry.snapshotFile
              ? path.resolve(epDir, mEntry.snapshotFile)
              : null;
            const samePath =
              mPath && path.resolve(snapPath).toLowerCase() === path.resolve(mPath).toLowerCase();
            if (samePath && mEntry.sha256 && mEntry.sha256 !== actualSha) {
              pushErr('E-SNAP-HASH-MISMATCH', labelId, `manifest.sources[${sr.sourceId}] 记录的同路径 sha256 与实际文件不一致`);
            } else if (mEntry.sha256 && mEntry.sha256 !== sr.snapshotSha256) {
              pushWarn('W-SNAP-NOT-ACTIVE', labelId, `引用的是 ${sr.sourceId} 的非 active 快照（manifest 当前 sha 不同，允许引用 history 快照）`);
            }
          }

          const text = buf.toString('utf8').replace(/^﻿/, '');
          const T = normWs(text);

          if (typeof quote !== 'string' || !quote || normWs(quote) !== quote) {
            pushErr('E-QUOTE-NORM', labelId, `quote 为空或未满足 normWs(quote) === quote`);
          } else {
            if (!T.includes(quote)) {
              pushErr('E-QUOTE-NOT-SUBSTRING', labelId, `quote 不是快照规范化全文 T 的连续子串`);
            }
            if (
              !Number.isInteger(sr.charStart) ||
              !Number.isInteger(sr.charEnd) ||
              sr.charStart < 0 ||
              sr.charEnd < sr.charStart ||
              T.slice(sr.charStart, sr.charEnd) !== quote
            ) {
              pushErr('E-QUOTE-OFFSET', labelId, `charStart/charEnd (${sr.charStart}, ${sr.charEnd}) 切片不等于 quote`);
            }
            if ((quote.includes('…') || quote.includes('...')) && sr.ellipsisInOriginal !== true) {
              pushErr('E-QUOTE-ELLIPSIS', labelId, 'quote 含省略号（… 或 ...）且未声明 ellipsisInOriginal:true');
            }
          }

          if (sr.origin !== 'verbatim') {
            pushErr('E-QUOTE-ORIGIN', labelId, `sourceRef.origin 必须为 "verbatim"，实际 ${sr.origin}`);
          }

          // 截断分句未标「节引」提醒（warning）
          if (typeof quote === 'string' && quote && !/[。！？!?]["'”’）)]?$/.test(quote)) {
            if (!String(spec.note ?? '').includes('节引')) {
              pushWarn('W-QUOTE-NOTE-JIEYIN', labelId, 'quote 非句末标点收尾（截断分句），建议 note 标注「节引」');
            }
          }
        }
      }

      if (spec.kind === 'docHighlight') {
        const hls = spec.highlights;
        if (!Array.isArray(hls) || hls.length < 1 || hls.length > 3) {
          pushErr('E-HL-BUDGET', labelId, `highlights 数量必须为 1–3，实际 ${Array.isArray(hls) ? hls.length : typeof hls}`);
        } else {
          let cursor = 0;
          for (const h of hls) {
            if (typeof h !== 'string' || !h) {
              pushErr('E-HL-BUDGET', labelId, 'highlight 必须为非空字符串');
              continue;
            }
            const isLatinPhrase = !/[㐀-鿿]/.test(h);
            const budgetOk = isLatinPhrase ? visualWidth(h) <= 12 : charLen(h) <= 8;
            if (!budgetOk) {
              pushErr('E-HL-BUDGET', labelId, `highlight "${h}" 超出长度预算（汉字 ≤8 字 / 英文短语视觉宽 ≤12）`);
            }
            if (typeof quote === 'string') {
              const pos = quote.indexOf(h, cursor);
              if (pos < 0) {
                pushErr('E-HL-ORDER', labelId, `highlight "${h}" 未按顺序出现在 quote 中`);
              } else {
                cursor = pos + h.length;
              }
            }
          }
        }

        if (typeof quote === 'string' && quote) {
          const W = visualWidth(quote);
          if (W > 38) pushErr('E-QUOTE-WIDTH', labelId, `quote 视觉宽度 W=${W} > 38 硬上限`);
          else if (W > 34) pushWarn('W-QUOTE-WIDE', labelId, `quote 视觉宽度 W=${W} 超出推荐区间 20–34`);
        }
      }
    }

    // 非引文版式容量预算
    if (spec.kind === 'bigNumber') {
      const px = estimateBigNumberPx(spec);
      if (px > 800) {
        pushErr('E-CARD-BUDGET', labelId, `bigNumber value+unit+prefix 估算像素宽 ${px}px > 800px`);
      }
    } else if (spec.kind === 'bigNumberCompare') {
      const lv = parseFigure(spec.left?.value);
      const rv = parseFigure(spec.right?.value);
      if (Number.isFinite(lv) && Number.isFinite(rv) && lv !== rv) {
        const unitText = `${spec.left?.unit ?? ''} ${spec.right?.unit ?? ''} ${spec.deltaUnit ?? ''}`;
        const pctContext = /%|％|百分点/.test(unitText) || /百分点/.test(String(spec.note ?? ''));
        const unitConflict = /(元|美元|天|股|人|次|亿|万)/.test(`${spec.left?.unit ?? ''}${spec.right?.unit ?? ''}`);
        if (!pctContext || unitConflict) {
          pushWarn('W-COMPARE-DELTA', labelId, `强提醒：bigNumberCompare 差值非零 (|${lv}-${rv}|) 但非百分点口径，组件会硬编码显示「个百分点」`);
        }
      }
    } else if (spec.kind === 'timeline') {
      if (!Array.isArray(spec.steps) || spec.steps.length < 2 || spec.steps.length > 6) {
        pushErr('E-CARD-BUDGET', labelId, `timeline steps 数量必须为 2–6，实际 ${Array.isArray(spec.steps) ? spec.steps.length : typeof spec.steps}`);
      }
    } else if (spec.kind === 'nodeDiagram') {
      if (!Array.isArray(spec.nodes) || spec.nodes.length < 2 || spec.nodes.length > 8) {
        pushErr('E-CARD-BUDGET', labelId, `nodeDiagram nodes 数量必须为 2–8，实际 ${Array.isArray(spec.nodes) ? spec.nodes.length : typeof spec.nodes}`);
      } else {
        for (const n of spec.nodes) {
          const L = charLen(n?.label ?? '');
          if (L > 8) pushErr('E-CARD-BUDGET', labelId, `node label "${n?.label}" 长度 ${L} > 8`);
          else if (L > 6) pushWarn('W-NODE-LABEL', labelId, `node label "${n?.label}" 长度 ${L} > 6，注意窄列溢出风险`);
        }
      }
      if (Array.isArray(spec.edges) && spec.edges.length > 12) {
        pushErr('E-CARD-BUDGET', labelId, `nodeDiagram edges 数量 ${spec.edges.length} > 12`);
      }
    }
  }

  if (checkAlign) {
    const align = loadJsonSafe(path.join(epDir, 'data', 'align.json'));
    if (!align || align.status !== 'aligned') {
      pushErr('E-ALIGN-NOT-READY', null, 'data/align.json 缺失或 status 非 aligned');
    }
  }

  return {ok: errors.length === 0, errors, warnings};
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ep || !args.script) {
    console.error('用法: node tools/card-planner/validate_card_plan.mjs --ep <期目录> --script <script.json> [--plan <card_plan路径>] [--allow-draft]');
    process.exit(1);
  }
  const result = await validateCardPlan({
    epDir: args.ep,
    scriptPath: args.script,
    planPath: args.plan || null,
    allowDraft: Boolean(args['allow-draft']),
    checkAlign: false,
  });
  for (const w of result.warnings) {
    console.warn(`[WARN] ${w.code} ${w.cardId || ''}: ${w.msg}`);
  }
  for (const e of result.errors) {
    console.error(`[ERROR] ${e.code} ${e.cardId || ''}: ${e.msg}`);
  }
  console.log(JSON.stringify({ok: result.ok, errorCount: result.errors.length, warningCount: result.warnings.length}, null, 2));
  process.exit(result.ok ? 0 : 1);
}

if (isMain(import.meta.url)) {
  main();
}
