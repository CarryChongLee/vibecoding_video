// card_plan + align.json + 台账 → props.json 构建器（P0-3）。
// 内存构建全部校验通过后才一次性写盘；未对齐 exit 2，计划/预算/覆盖不合格 exit 1。绝不写 script.json。
import fs from 'node:fs';
import path from 'node:path';
import {
  normText, sha256Hex, bigramDice, parseArgs, isMain,
} from './lib/common.mjs';
import {validateCardPlan, validateFinalSpec} from './validate_card_plan.mjs';

export class BuildError extends Error {
  constructor(message, exitCode = 1, details = null) {
    super(message);
    this.name = 'BuildError';
    this.exitCode = exitCode;
    this.details = details;
  }
}

function loadProjectJson(epDir) {
  const projRoot = path.dirname(path.dirname(path.resolve(epDir)));
  const p = path.join(projRoot, 'project.json');
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch {
    return {};
  }
}

function validateAlign(align, lines) {
  const fail = (msg) => {
    throw new BuildError(`align.json 强校验未通过: ${msg}`, 2);
  };
  if (!align || typeof align !== 'object') fail('align.json 不是合法对象');
  if (align.status !== 'aligned') fail(`status 必须为 "aligned"，实际 ${JSON.stringify(align.status)}`);
  if (!Number.isInteger(align.fps) || align.fps <= 0) fail(`fps 必须为正整数，实际 ${align.fps}`);
  if (!Number.isInteger(align.durationInFrames) || align.durationInFrames <= 0) {
    fail(`durationInFrames 必须为正整数，实际 ${align.durationInFrames}`);
  }
  if (align.checks?.zeroOverlap === false) fail('align.checks.zeroOverlap === false');
  if (typeof align.checks?.audioSrtDiffSec === 'number' && align.checks.audioSrtDiffSec >= 0.2) {
    fail(`align.checks.audioSrtDiffSec (${align.checks.audioSrtDiffSec}) >= 0.2`);
  }
  if (!Array.isArray(align.sentences) || align.sentences.length !== lines.length) {
    fail(`sentences 数组长度 (${Array.isArray(align.sentences) ? align.sentences.length : typeof align.sentences}) !== script.lines.length (${lines.length})`);
  }

  const maxToFrame = (align.durationInFrames) + (align.fps || 0);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const s = align.sentences[i];
    if (!s || typeof s !== 'object') fail(`sentences[${i}] 缺失或非对象`);
    if (s.id !== line.id) fail(`sentences[${i}].id (${s.id}) !== lines[${i}].id (${line.id})`);
    const indexOk = s.index === i || (s.index === undefined && s.srtCueIndex === i + 1);
    if (!indexOk) fail(`sentences[${i}].index (${s.index}) !== ${i}`);

    if (normText(s.text) !== normText(line.say)) {
      fail(`第 ${i} 句 (${line.id}) align.text 与 line.say 规范化文本不一致`);
    }

    const sayNorm = normText(line.say);
    if (typeof s.spokenText === 'string' && normText(s.spokenText).length > 0) {
      const sim = bigramDice(normText(s.spokenText), sayNorm);
      const fallbackOk =
        align.checks?.allLinesMatched === true &&
        (typeof s.matchRatio !== 'number' || s.matchRatio >= 0.85);
      if (sim < 0.85 && !fallbackOk) {
        fail(`第 ${i} 句 (${line.id}) spokenText 与 say 相似度 ${sim.toFixed(3)} < 0.85`);
      }
    } else if (typeof s.matchRatio === 'number' && s.matchRatio < 0.85) {
      fail(`第 ${i} 句 (${line.id}) matchRatio ${s.matchRatio} < 0.85`);
    }

    if (!Number.isInteger(s.fromFrame) || !Number.isInteger(s.toFrame) || !(0 <= s.fromFrame && s.fromFrame < s.toFrame)) {
      fail(`第 ${i} 句 (${line.id}) 帧区间非法: fromFrame=${s.fromFrame}, toFrame=${s.toFrame}`);
    }
    const withinSrt = Number.isInteger(align.srtDurationInFrames) && s.toFrame <= align.srtDurationInFrames;
    if (!(withinSrt || s.toFrame <= maxToFrame)) {
      fail(`第 ${i} 句 (${line.id}) toFrame (${s.toFrame}) 超出允许上界 (${maxToFrame})`);
    }
    if (i > 0) {
      const prev = align.sentences[i - 1];
      if (s.fromFrame < prev.fromFrame) fail(`第 ${i} 句 fromFrame 未按序递增`);
      if (s.fromFrame < prev.toFrame) fail(`第 ${i} 句 fromFrame (${s.fromFrame}) 与前一 toFrame (${prev.toFrame}) 重叠`);
    }
  }
}

function buildCaptions(align, lines) {
  const fps = align.fps;
  const dur = align.durationInFrames;
  if (Array.isArray(align.cues) && align.cues.length > 0) {
    const raw = align.cues.map((c) => {
      const fromFrame = Number.isInteger(c.fromFrame)
        ? c.fromFrame
        : Math.round((Number(c.startMs) || 0) * fps / 1000);
      const ownTo = Number.isInteger(c.toFrame)
        ? c.toFrame
        : Math.round((Number(c.endMs) || 0) * fps / 1000);
      return {
        text: String(c.text ?? ''),
        startMs: Number.isFinite(c.startMs) ? c.startMs : Math.round(fromFrame * 1000 / fps),
        endMs: Number.isFinite(c.endMs) ? c.endMs : Math.round(ownTo * 1000 / fps),
        fromFrame,
        ownTo,
      };
    });
    const out = [];
    for (let i = 0; i < raw.length; i++) {
      const r = raw[i];
      const nextFrom = i + 1 < raw.length ? raw[i + 1].fromFrame : dur;
      const fromFrame = Math.max(0, Math.min(r.fromFrame, Math.max(0, dur - 1)));
      let toFrame = Math.min(r.ownTo, nextFrom);
      if (toFrame <= fromFrame) toFrame = Math.min(fromFrame + 1, dur);
      out.push({text: r.text, startMs: r.startMs, endMs: r.endMs, fromFrame, toFrame});
    }
    return out;
  }
  return lines.map((l, i) => {
    const s = align.sentences[i];
    return {
      text: l.say,
      startMs: Math.round(s.fromFrame * 1000 / fps),
      endMs: Math.round(s.toFrame * 1000 / fps),
      fromFrame: s.fromFrame,
      toFrame: s.toFrame,
    };
  });
}

export async function buildProps({
  epDir,
  scriptPath,
  planPath = null,
  outPath = null,
  theme = null,
  brand = null,
  sampleDraft = false,
}) {
  epDir = path.resolve(epDir);
  scriptPath = path.resolve(scriptPath);
  const resolvedPlanPath = planPath ? path.resolve(planPath) : path.join(epDir, 'data', 'card_plan.json');
  const resolvedOutPath = outPath ? path.resolve(outPath) : path.join(epDir, 'props.json');

  // 0. 写前 script.json 字节哈希基线
  const scriptShaBefore = sha256Hex(fs.readFileSync(scriptPath));
  const script = JSON.parse(fs.readFileSync(scriptPath, 'utf8'));
  const lines = script.lines;

  // 1. card_plan 机械校验（未过 exit 1，不写 props）
  const planResult = await validateCardPlan({
    epDir,
    scriptPath,
    planPath: resolvedPlanPath,
    allowDraft: sampleDraft,
    checkAlign: false,
  });
  if (!planResult.ok) {
    throw new BuildError('card_plan 校验未通过，未写 props', 1, planResult);
  }
  const plan = JSON.parse(fs.readFileSync(resolvedPlanPath, 'utf8'));
  const cards = plan.cards;

  // 2. 覆盖性检查：所有卡 lineIds 展开必须覆盖 script.lines 全部 id，且顺序严格升序
  const lineIndexById = new Map(lines.map((l, i) => [l.id, i]));
  const covered = new Set(cards.flatMap((c) => c.lineIds));
  const missing = lines.filter((l) => !covered.has(l.id)).map((l) => l.id);
  if (missing.length > 0) {
    throw new BuildError(`card_plan 未覆盖 script.lines 全部句，缺句: ${missing.join(', ')}`, 1);
  }
  for (let k = 1; k < cards.length; k++) {
    const prevIdx = lineIndexById.get(cards[k - 1].lineIds[0]);
    const curIdx = lineIndexById.get(cards[k].lineIds[0]);
    if (!(curIdx > prevIdx)) {
      throw new BuildError(`cards 顺序未按 lineIds[0] 在 script.lines 的 index 严格升序（card[${k}]）`, 1);
    }
  }

  // 3. align.json 强校验（任何一条不过 exit 2，绝不写 props）
  const alignPath = path.join(epDir, 'data', 'align.json');
  let align;
  try {
    align = JSON.parse(fs.readFileSync(alignPath, 'utf8'));
  } catch (err) {
    throw new BuildError(`align.json 读取失败: ${err.message}`, 2);
  }
  validateAlign(align, lines);
  const alignById = new Map(align.sentences.map((s) => [s.id, s]));

  // 4. 台账与项目元数据
  let ledgerAssets = [];
  try {
    const ledger = JSON.parse(fs.readFileSync(path.join(epDir, 'data', 'photo_ledger.json'), 'utf8'));
    if (Array.isArray(ledger.assets)) ledgerAssets = ledger.assets;
  } catch {
    // 非 photoCard 计划可不依赖台账
  }
  const assetById = new Map(ledgerAssets.map((a) => [a.assetId, a]));
  const projJson = loadProjectJson(epDir);
  const projectDirName = path.basename(path.dirname(path.dirname(epDir)));
  const epSlug = path.basename(epDir);
  const lineById = new Map(lines.map((l) => [l.id, l]));

  // 5. 内存构建 scenes 并逐个复核最终 explainerSpec
  const scenes = [];
  for (let k = 0; k < cards.length; k++) {
    const card = cards[k];
    const firstLid = card.lineIds[0];
    const line = lineById.get(firstLid);
    const fromFrame = k === 0 ? 0 : alignById.get(firstLid).fromFrame;
    const toFrame = k + 1 < cards.length
      ? alignById.get(cards[k + 1].lineIds[0]).fromFrame
      : align.durationInFrames;
    if (!(Number.isInteger(fromFrame) && Number.isInteger(toFrame) && fromFrame < toFrame)) {
      throw new BuildError(`第 ${k} 张卡切点非递增区间 [${fromFrame}, ${toFrame})`, 2);
    }

    const explainer = JSON.parse(JSON.stringify(card.explainerSpec));
    if (explainer.kind === 'photoCard') {
      const asset = assetById.get(card.assetId ?? explainer.assetId);
      if (!asset) throw new BuildError(`photoCard 找不到台账资产（cardId=${card.cardId}）`, 1);
      explainer.src = `${projectDirName}/${epSlug}/${String(asset.file).replace(/\\/g, '/')}`;
      explainer.credit = asset.creditText;
    }

    const specCheck = validateFinalSpec(explainer);
    if (!specCheck.ok) {
      throw new BuildError(
        `最终 explainerSpec 未过 validateExplainerSpec: cardId=${card.cardId}, reason=${specCheck.reason}`,
        1
      );
    }

    scenes.push({
      id: firstLid,
      type: 'explainer.' + explainer.kind,
      fromFrame,
      toFrame,
      startMs: Math.round(fromFrame * 1000 / align.fps),
      endMs: Math.round(toFrame * 1000 / align.fps),
      headline: line.screen || line.say,
      explainer,
    });
  }

  for (let k = 0; k < scenes.length; k++) {
    if (k > 0 && scenes[k - 1].toFrame !== scenes[k].fromFrame) {
      throw new BuildError(`scenes 未首尾相接（k=${k}）`, 2);
    }
    if ('subFrames' in scenes[k] || 'emphasisSrc' in scenes[k] || 'lineworkSrc' in scenes[k]) {
      throw new BuildError('scenes 禁止包含 subFrames/emphasisSrc/lineworkSrc', 1);
    }
  }

  const captions = buildCaptions(align, lines);

  const props = {
    template: 'commentary',
    theme: theme || projJson.theme || 'paper',
    brand: brand || projJson.series || '商业观察',
    date: epSlug,
    projectId: projectDirName || 'general-commentary',
    slug: epSlug,
    alignStatus: 'aligned',
    audioSrc: `${projectDirName}/${epSlug}/assets/voice.wav`,
    durationInFrames: align.durationInFrames,
    fps: align.fps,
    width: 1080,
    height: 1920,
    captions,
    scenes,
    endSources: (Array.isArray(script.sources) ? script.sources : []).map((s) => ({
      label: s.label,
      asOf: s.asOf,
    })),
    endCardFromFrame: align.durationInFrames,
  };

  // 6. 序列化到内存字符串 + 写前复核 script.json 未变
  const jsonText = JSON.stringify(props, null, 2) + '\n';
  if (sha256Hex(fs.readFileSync(scriptPath)) !== scriptShaBefore) {
    throw new BuildError('写 props 前 script.json 字节哈希发生变化，中止写入', 1);
  }

  fs.mkdirSync(path.dirname(resolvedOutPath), {recursive: true});
  fs.writeFileSync(resolvedOutPath, jsonText, 'utf8');

  // 7. 写后复核 script.json 未变
  if (sha256Hex(fs.readFileSync(scriptPath)) !== scriptShaBefore) {
    throw new BuildError('写 props 后 script.json 字节哈希异常变化', 1);
  }

  return {props, planResult, outPath: resolvedOutPath, scriptSha256: scriptShaBefore};
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!args.ep || !args.script) {
    console.error('用法: node tools/card-planner/build_props.mjs --ep <期目录> --script <script.json> [--plan <card_plan路径>] --out <props输出路径> [--theme paper] [--brand 商业观察] [--sample-draft]');
    process.exit(1);
  }
  try {
    const {props, planResult, outPath} = await buildProps({
      epDir: args.ep,
      scriptPath: args.script,
      planPath: args.plan || null,
      outPath: args.out || null,
      theme: args.theme || null,
      brand: args.brand || null,
      sampleDraft: Boolean(args['sample-draft']),
    });
    const kinds = {};
    for (const s of props.scenes) kinds[s.explainer.kind] = (kinds[s.explainer.kind] || 0) + 1;
    for (const w of planResult.warnings) console.warn(`[WARN] ${w.code} ${w.cardId || ''}: ${w.msg}`);
    console.log(JSON.stringify({
      ok: true,
      outPath,
      sceneCount: props.scenes.length,
      firstFromFrame: props.scenes[0]?.fromFrame,
      lastToFrame: props.scenes[props.scenes.length - 1]?.toFrame,
      durationInFrames: props.durationInFrames,
      kinds,
    }, null, 2));
    process.exit(0);
  } catch (err) {
    const code = Number.isInteger(err?.exitCode) ? err.exitCode : 1;
    console.error(`build_props 失败 (exit ${code}): ${err.message}`);
    if (err.details?.errors) {
      for (const e of err.details.errors) console.error(`  [${e.code}] ${e.cardId || ''}: ${e.msg}`);
    }
    process.exit(code);
  }
}

if (isMain(import.meta.url)) {
  main();
}
