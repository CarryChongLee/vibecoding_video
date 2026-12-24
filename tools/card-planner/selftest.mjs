// card-planner 端到端自测：在 os.tmpdir() 建独立 fixture，跑完自动清理，绝不触碰仓库 script.json/projects/output。
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {normWs, sha256Hex} from './lib/common.mjs';
import {validateCardPlan} from './validate_card_plan.mjs';
import {runFetchSourceTexts} from './fetch_source_texts.mjs';
import {validateExplainerSpec} from '../../shared/explainer/validate.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FETCH_CLI = path.join(HERE, 'fetch_source_texts.mjs');
const BUILD_CLI = path.join(HERE, 'build_props.mjs');

let passed = 0;
function assert(cond, msg) {
  if (!cond) throw new Error(`断言失败: ${msg}`);
  passed++;
}

function runCli(scriptPath, args) {
  return spawnSync(process.execPath, [scriptPath, ...args], {
    encoding: 'utf8',
    timeout: 120000,
  });
}

function startFixtureServer(quoteSentence) {
  const filler1 = '记者从现场了解到，公司管理层在当天的内部会议上详细回应了外界关心的业务调整与组织变革问题。';
  const filler2 = '多位受访人士指出，过去一段时间外界传闻并不完全准确，相关事项仍需要结合公开披露的数据进行审慎判断。';
  const filler3 = '公告显示，后续公司将继续推进主营业务迭代，并把具体执行节奏放在下一阶段的重要日程之中，同时管理层承诺将定期向市场披露最新进展。';
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><title>测试报道正文</title>
    <script>console.log("should not appear");</script><style>body{color:red}</style></head>
    <body><nav><p>导航菜单 boilerplate 文字</p></nav>
    <article class="story"><p>${quoteSentence}</p>
      <p>${filler1}</p><p>${filler1}</p>
      <div class="sub"><p>${filler2}</p></div>
      <p>${filler3}</p>
    </article>
    <footer><p>页脚版权 boilerplate 文字</p></footer></body></html>`;

  const botHtml = `<!DOCTYPE html><html><head><title>安全验证</title></head><body><p>请完成滑块验证码以继续访问</p></body></html>`;
  const state = {articleHtml: html};

  const server = http.createServer((req, res) => {
    if (req.url === '/article') {
      res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
      res.end(state.articleHtml);
    } else if (req.url === '/bot') {
      res.writeHead(200, {'content-type': 'text/html; charset=utf-8'});
      res.end(botHtml);
    } else {
      res.writeHead(404, {'content-type': 'text/plain; charset=utf-8'});
      res.end('Not Found');
    }
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      resolve({server, port: server.address().port, state});
    });
  });
}

async function main() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'card-planner-selftest-'));
  let server = null;
  try {
    // normWs 幂等与规范化单测
    const messy = ' \u00A0甲\u00A0\u00A0乙\n\t丙  e\u0301 ';
    const n1 = normWs(messy);
    assert(n1 === '甲 乙 丙 é', `normWs 折叠结果正确: ${JSON.stringify(n1)}`);
    assert(normWs(n1) === n1, 'normWs 幂等');

    const projDir = path.join(tmp, 'projects', 'general-commentary');
    const epSlug = 'ep-test';
    const epDir = path.join(projDir, 'episodes', epSlug);
    fs.mkdirSync(path.join(epDir, 'data'), {recursive: true});
    fs.mkdirSync(path.join(epDir, 'assets', 'photos'), {recursive: true});
    fs.writeFileSync(
      path.join(projDir, 'project.json'),
      JSON.stringify({id: 'general-commentary', name: '商业观察', series: '商业观察', theme: 'paper', template: 'commentary'}, null, 2),
      'utf8'
    );

    const quoteSentence = '过去一段时间，我对自己的经营决策和管理方式进行了深刻反思。';
    const srv = await startFixtureServer(quoteSentence);
    server = srv.server;
    const baseUrl = `http://127.0.0.1:${srv.port}`;

    const script = {
      schema: 'koubo.script/1',
      project: 'general-commentary',
      episode: epSlug,
      alignStatus: 'draft',
      sources: [
        {id: 'S2', label: '测试媒体《反思》报道', asOf: '2026-12-22', note: '测试快照源', url: `${baseUrl}/article`},
        {id: 'S404', label: '失效来源404', asOf: '2026-12-22', note: '404 测试', url: `${baseUrl}/404`},
        {id: 'SBOT', label: '反爬验证页', asOf: '2026-12-22', note: '反爬测试', url: `${baseUrl}/bot`},
        {id: 'SMAN', label: '人工录入源', asOf: '2026-12-22', note: '人工原文测试', url: ''},
      ],
      lines: [
        {id: 's001', beat: 'peak', say: '原话是：“过去一段时间，我对自己的经营决策和管理方式进行了深刻反思”。', screen: '「深刻反思」朋友圈原句', fp: '11111111', stale: false, claim: {sourceIds: ['S2'], text: '反思', caveat: null}},
        {id: 's002', beat: 'timeline', say: '公开资料显示该公司总部外景与园区。', screen: '总部外景', fp: '22222222', stale: false, claim: null},
        {id: 's003', beat: 'peak', say: '下一步聚焦主业完善治理做好产品。', screen: '三项表态', fp: '33333333', stale: false, claim: {sourceIds: ['S2'], text: '表态', caveat: null}},
        {id: 's004', beat: 'question', say: '停更天数累计达到一百三十九天。', screen: '139天', fp: '44444444', stale: false, claim: {sourceIds: ['S2'], text: '天数', caveat: null}},
      ],
    };
    const scriptPath = path.join(epDir, 'data', 'script.json');
    fs.writeFileSync(scriptPath, JSON.stringify(script, null, 2), 'utf8');
    const scriptShaInitial = sha256Hex(fs.readFileSync(scriptPath));

    // ---- 1. fetch_source_texts 本地 HTTP 测试（HTTP server 在同进程，须异步调用避免 spawnSync 阻塞事件循环） ----
    await runFetchSourceTexts({epDir, scriptPath, only: ['S2', 'S404', 'SBOT']});
    // 另跑一次全量 CLI 的前置验证放到 --manual（无需同进程 server）；再验证 URL_EMPTY 分支：
    await runFetchSourceTexts({epDir, scriptPath, only: ['SMAN']});

    const snapDir = path.join(epDir, 'data', 'source_texts');
    const manifestPath = path.join(snapDir, 'manifest.json');
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert(manifest.schema === 'koubo.source-manifest/1', 'manifest schema 固定包装正确');
    const s2 = manifest.sources.S2;
    assert(s2.status === 'ok' && s2.failReason === null, `S2 抓取成功（实际 ${JSON.stringify(s2)}）`);
    assert(typeof s2.snapshotFile === 'string' && s2.snapshotFile.startsWith('data/source_texts/S2__') && !s2.snapshotFile.includes('\\'), 'snapshotFile 为期相对正斜杠路径');
    const s2Abs = path.join(epDir, s2.snapshotFile);
    const s2Sha = sha256Hex(fs.readFileSync(s2Abs));
    assert(s2Sha === s2.sha256, 'S2 .txt 字节 sha256 与 manifest 一致');
    const s2Text = fs.readFileSync(s2Abs, 'utf8');
    assert(!s2Text.startsWith('﻿'), '快照 UTF-8 无 BOM');
    const T = normWs(s2Text);
    assert(T.includes(quoteSentence), '抽取正文包含原话引句');
    assert(!s2Text.includes('导航菜单 boilerplate') && !s2Text.includes('页脚版权 boilerplate'), 'nav/footer 已剔除');
    assert(s2Text.includes('记者从现场了解到') && s2Text.includes('多位受访人士指出'), '嵌套 div 内正文段落完整保留');

    const s404 = manifest.sources.S404;
    assert(s404.status === 'failed' && s404.failReason === 'HTTP_404' && s404.snapshotFile === null && s404.sha256 === null, '404 来源记 failed / HTTP_404 / null 快照字段');
    assert(!fs.readdirSync(snapDir).some((f) => f.startsWith('S404__')), '404 来源不生成 .txt 文件');
    const sBot = manifest.sources.SBOT;
    assert(sBot.status === 'failed' && sBot.failReason === 'ANTI_BOT_CHALLENGE' && sBot.snapshotFile === null, '反爬验证页记 ANTI_BOT_CHALLENGE 且不生成 .txt');
    assert(manifest.sources.SMAN.status === 'failed' && manifest.sources.SMAN.failReason === 'URL_EMPTY' && manifest.sources.SMAN.snapshotFile === null, '空 URL 来源记 URL_EMPTY 且不生成 .txt');

    // --only 过滤测试：只抓 S404，其它条目保持不动
    await runFetchSourceTexts({epDir, scriptPath, only: ['S404']});
    const onlyManifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    assert(onlyManifest.sources.S2.status === 'ok' && onlyManifest.sources.S2.sha256 === s2.sha256, '--only S404 未改动 S2 旧快照条目');

    // 人工原文 --manual 模式
    const manualFile = path.join(tmp, 'manual.txt');
    fs.writeFileSync(manualFile, '人工核对录入的来源原文片段，用于验证 manual-file 通道。\r\n第二行继续保留原文标点。', 'utf8');
    const mRes = runCli(FETCH_CLI, ['--ep', epDir, '--script', scriptPath, '--manual', manualFile, '--source', 'SMAN', '--by', '编辑甲']);
    assert(mRes.status === 0, `--manual 抓取 exit 0（${mRes.stderr}）`);
    const mAfter = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const sman = mAfter.sources.SMAN;
    assert(sman.status === 'ok' && sman.fetchMethod === 'manual-file' && sman.providedBy === '编辑甲' && !!sman.providedAt, 'manual-file 记录 fetchMethod/providedBy/providedAt');
    assert(!!mAfter.sources.S2 && mAfter.sources.S404.status === 'failed', 'manifest 合并更新保留未本次抓取的其它来源旧条目');

    // ---- 2. 构造合法 card_plan、photo_ledger、align ----
    const photoRel = 'assets/photos/A01.jpg';
    const photoBytes = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.from('FAKE_JPEG_BYTES_FOR_SELFTEST'), Buffer.from([0xff, 0xd9])]);
    fs.writeFileSync(path.join(epDir, photoRel), photoBytes);
    const photoSha = sha256Hex(photoBytes);
    const asset = {
      assetId: 'A01',
      file: photoRel,
      pageUrl: 'https://commons.wikimedia.org/wiki/File:Example_Test.jpg',
      directUrl: 'https://upload.wikimedia.org/wikipedia/commons/Example_Test.jpg',
      author: '张三',
      license: 'CC-BY-4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
      creditText: '图片：Wikimedia Commons / 张三 / CC BY 4.0',
      sourceTier: 'green',
      downloadedAt: new Date().toISOString(),
      sha256: photoSha,
      width: 1600,
      height: 900,
      portrait: {hasRealPerson: false, identifiable: false, contextChecked: false},
      usageLineIds: ['s002'],
      aiGenerated: false,
      hasWatermark: false,
    };
    const ledgerPath = path.join(epDir, 'data', 'photo_ledger.json');
    const baseLedger = {schema: 'koubo.photo-ledger/1', assets: [asset]};
    fs.writeFileSync(ledgerPath, JSON.stringify(baseLedger, null, 2), 'utf8');

    const charStart = T.indexOf(quoteSentence);
    assert(charStart >= 0, 'quote 在规范化全文 T 中的起始偏移可定位');
    const basePlan = {
      schema: 'koubo.card-plan/1',
      scriptFile: scriptPath,
      scriptSha256: scriptShaInitial,
      project: 'general-commentary',
      episode: epSlug,
      cards: [
        {
          cardId: 'c_s001',
          lineIds: ['s001'],
          fps: {s001: '11111111'},
          explainerSpec: {
            kind: 'docHighlight',
            kicker: '俞浩朋友圈原文',
            title: '经营决策与管理方式',
            quote: quoteSentence,
            highlights: ['经营决策', '深刻反思'],
            chips: ['反思决策'],
            note: '来源：测试媒体报道',
          },
          sourceRef: {
            sourceId: 'S2',
            snapshotFile: s2.snapshotFile,
            snapshotSha256: s2.sha256,
            url: s2.finalUrl || s2.url,
            fetchedAt: s2.fetchedAt,
            charStart,
            charEnd: charStart + quoteSentence.length,
            origin: 'verbatim',
          },
          assetId: null,
          fallback: null,
          noteSource: 'manual-review',
          humanChecked: true,
        },
        {
          cardId: 'c_s002',
          lineIds: ['s002'],
          fps: {s002: '22222222'},
          explainerSpec: {
            kind: 'photoCard',
            kicker: '公开资料',
            title: '总部园区外景',
            src: 'placeholder/should-be-overwritten.jpg',
            caption: '企业总部园区外景',
            credit: '图片：手改假署名（构建时必须被台账覆盖）',
          },
          sourceRef: null,
          assetId: 'A01',
          fallback: null,
          noteSource: 'manual-review',
          humanChecked: true,
        },
        {
          cardId: 'c_s003',
          lineIds: ['s003'],
          fps: {s003: '33333333'},
          explainerSpec: {
            kind: 'nodeDiagram',
            title: '三项表态',
            layout: 'grid',
            nodes: [
              {id: 'n1', label: '聚焦主业', col: 0, row: 0},
              {id: 'n2', label: '完善治理', col: 1, row: 0},
              {id: 'n3', label: '做好产品', col: 0, row: 1},
              {id: 'n4', label: '踏实经营', col: 1, row: 1},
            ],
            edges: [],
            note: '据公开表态整理，非原话引文',
          },
          sourceRef: null,
          assetId: null,
          fallback: null,
          noteSource: 'manual-review',
          humanChecked: true,
        },
        {
          cardId: 'c_s004',
          lineIds: ['s004'],
          fps: {s004: '44444444'},
          explainerSpec: {
            kind: 'bigNumber',
            kicker: '日历天数差',
            value: '139',
            unit: '天',
            label: '停更天数',
            note: '8月5日至12月22日历天数差',
          },
          sourceRef: null,
          assetId: null,
          fallback: null,
          noteSource: 'manual-review',
          humanChecked: true,
        },
      ],
    };

    const planPath = path.join(epDir, 'data', 'card_plan.json');
    fs.writeFileSync(planPath, JSON.stringify(basePlan, null, 2), 'utf8');

    const makeAlign = () => ({
      status: 'aligned',
      fps: 30,
      durationInFrames: 1200,
      srtDurationInFrames: 1195,
      sentences: script.lines.map((l, i) => ({
        id: l.id,
        index: i,
        text: l.say,
        spokenText: l.say,
        fromFrame: i * 300 + 5,
        toFrame: i * 300 + 250,
        matchRatio: 1,
      })),
      cues: [
        {text: script.lines[0].say, fromFrame: 5, toFrame: 310, startMs: 166, endMs: 10333},
        {text: script.lines[1].say, fromFrame: 305, toFrame: 610, startMs: 10166, endMs: 20333},
        {text: script.lines[2].say, fromFrame: 605, toFrame: 910, startMs: 20166, endMs: 30333},
        {text: script.lines[3].say, fromFrame: 905, toFrame: 1195, startMs: 30166, endMs: 39833},
      ],
      checks: {zeroOverlap: true, allLinesMatched: true, audioSrtDiffSec: 0.05},
    });
    const alignPath = path.join(epDir, 'data', 'align.json');
    const goodAlign = makeAlign();
    fs.writeFileSync(alignPath, JSON.stringify(goodAlign, null, 2), 'utf8');

    // ---- 正例：validateCardPlan + build_props ----
    const goodVal = await validateCardPlan({epDir, scriptPath, planPath, allowDraft: false});
    assert(goodVal.ok, `正例 validateCardPlan ok=true（errors: ${JSON.stringify(goodVal.errors)}）`);

    const outPropsPath = path.join(epDir, 'out', 'props.json');
    const bRes = runCli(BUILD_CLI, ['--ep', epDir, '--script', scriptPath, '--plan', planPath, '--out', outPropsPath]);
    assert(bRes.status === 0, `正例 build_props exit 0（实际 ${bRes.status}: ${bRes.stderr}）`);
    assert(fs.existsSync(outPropsPath), '正例写出 props.json');
    assert(sha256Hex(fs.readFileSync(scriptPath)) === scriptShaInitial, '构建前后 script.json 字节 sha256 不变');

    const props = JSON.parse(fs.readFileSync(outPropsPath, 'utf8'));
    assert(props.template === 'commentary' && props.alignStatus === 'aligned', 'props.template=commentary, alignStatus=aligned（props 层）');
    assert(props.theme === 'paper' && props.brand === '商业观察', 'theme/brand 从 project.json 或默认取值正确');
    assert(props.audioSrc === `general-commentary/${epSlug}/assets/voice.wav`, 'audioSrc public 相对路径正确');
    assert(props.scenes.length === 4, 'scenes 数量等于卡片数');
    assert(props.scenes[0].fromFrame === 0, '第 0 张卡 fromFrame=0');
    assert(props.scenes[props.scenes.length - 1].toFrame === 1200, '最后一张卡 toFrame=durationInFrames');
    for (let i = 0; i < props.scenes.length; i++) {
      const s = props.scenes[i];
      if (i > 0) assert(props.scenes[i - 1].toFrame === s.fromFrame, `scenes[${i - 1}] 与 scenes[${i}] 首尾相接`);
      assert(s.fromFrame < s.toFrame, `scene[${i}] 区间非空`);
      assert(!('subFrames' in s) && !('emphasisSrc' in s) && !('lineworkSrc' in s), `scene[${i}] 不含 subFrames/emphasisSrc/lineworkSrc`);
      const nativeRes = validateExplainerSpec(s.explainer);
      if (s.explainer.kind === 'photoCard') {
        assert(nativeRes.ok || nativeRes.reason === 'unknown-kind', `photoCard 最终 spec 合法（native 或合入前兜底）：${nativeRes.reason || 'ok'}`);
      } else {
        assert(nativeRes.ok, `scene[${i}] explainerSpec 过 shared validateExplainerSpec`);
      }
    }
    const alignCutPoints = new Set(goodAlign.sentences.map((s) => s.fromFrame));
    assert(alignCutPoints.has(props.scenes[1].fromFrame), '后续 scene 切点取自 align 句级 fromFrame');
    const photoScene = props.scenes.find((s) => s.explainer.kind === 'photoCard');
    assert(photoScene.explainer.src === `general-commentary/${epSlug}/${photoRel}`, 'photoCard src 被构建器强制写为 public 台账路径');
    assert(photoScene.explainer.credit === asset.creditText, 'photoCard credit 被台账 creditText 覆盖');
    for (let i = 0; i < props.captions.length; i++) {
      assert(Number.isInteger(props.captions[i].fromFrame) && props.captions[i].toFrame > props.captions[i].fromFrame, `caption[${i}] 帧区间合法`);
      if (i > 0) assert(props.captions[i - 1].toFrame <= props.captions[i].fromFrame, `caption[${i - 1}] 与 caption[${i}] 不重叠`);
    }

    // ---- 不可变快照与 history 保留测试：重抓出新哈希，旧 .txt 不删，卡片引用旧快照仍可过 ----
    srv.state.articleHtml = srv.state.articleHtml.replace('</article>', `<p>补充一句全新的后续回应内容，专门用于触发正文快照内容哈希变化并生成新文件。</p></article>`);
    await runFetchSourceTexts({epDir, scriptPath, only: ['S2']});
    const m2 = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    const s2New = m2.sources.S2;
    assert(s2New.status === 'ok' && s2New.sha256 !== s2.sha256 && s2New.snapshotFile !== s2.snapshotFile, '重抓出新内容生成新哈希文件名并更新 active');
    assert(fs.existsSync(s2Abs) && sha256Hex(fs.readFileSync(s2Abs)) === s2.sha256, '旧哈希 .txt 文件保留且字节未变');
    assert(Array.isArray(s2New.history) && s2New.history.some((h) => h.sha256 === s2.sha256), '旧记录摘要存入 manifest 该条 history 数组');
    const afterRefetchVal = await validateCardPlan({epDir, scriptPath, planPath, allowDraft: false});
    assert(afterRefetchVal.ok, '卡片继续引用旧 history 快照仍可过校验（不硬拦）');
    assert(afterRefetchVal.warnings.some((w) => w.code === 'W-SNAP-NOT-ACTIVE'), '引用非 active 旧快照给出 W-SNAP-NOT-ACTIVE warning');

    // ---- 负例 4+1 组：validateCardPlan 全部 ok:false ----
    let negIdx = 0;
    const runNeg = async (name, mutator, extra = {}) => {
      const p = JSON.parse(JSON.stringify(basePlan));
      const r = await mutator(p);
      const negPlanPath = path.join(tmp, `plan-neg-${++negIdx}.json`);
      fs.writeFileSync(negPlanPath, JSON.stringify(p, null, 2), 'utf8');
      const res = await validateCardPlan({
        epDir,
        scriptPath: extra.scriptPath || scriptPath,
        planPath: negPlanPath,
        allowDraft: false,
      });
      assert(!res.ok, `负例被拦截：${name}（若 ok=true 则泄漏）`);
      return res;
    };

    const rA = await runNeg('a. 手改 quote 一个字', (p) => {
      p.cards[0].explainerSpec.quote = quoteSentence.replace('经营决策', '运营决策');
      const cs = T.indexOf(p.cards[0].explainerSpec.quote);
      p.cards[0].sourceRef.charStart = cs >= 0 ? cs : charStart;
      p.cards[0].sourceRef.charEnd = (cs >= 0 ? cs : charStart) + p.cards[0].explainerSpec.quote.length;
    });
    assert(rA.errors.some((e) => e.code === 'E-QUOTE-NOT-SUBSTRING' || e.code === 'E-QUOTE-OFFSET'), '手改 quote 命中 E-QUOTE-NOT-SUBSTRING / E-QUOTE-OFFSET');

    await runNeg('b1. highlights 乱序', (p) => {
      p.cards[0].explainerSpec.highlights = ['深刻反思', '经营决策'];
    });
    await runNeg('b2. highlights 不在 quote', (p) => {
      p.cards[0].explainerSpec.highlights = ['快照里根本没有的引文词'];
    });

    const rC = await runNeg('c1. fps 不匹配', (p) => {
      p.cards[0].fps.s001 = 'deadbeef';
    });
    assert(rC.errors.some((e) => e.code === 'E-CARD-ID-FP'), 'fps 不匹配报 E-CARD-ID-FP');

    const staleScript = JSON.parse(JSON.stringify(script));
    staleScript.lines[0].stale = true;
    const staleScriptPath = path.join(tmp, 'script-stale.json');
    fs.writeFileSync(staleScriptPath, JSON.stringify(staleScript, null, 2), 'utf8');
    await runNeg('c2. line.stale=true', () => {}, {scriptPath: staleScriptPath});

    // d. 篡改快照 .txt（测完恢复原字节）
    const origSnapBytes = fs.readFileSync(s2Abs);
    try {
      fs.writeFileSync(s2Abs, Buffer.concat([origSnapBytes, Buffer.from('被篡改的句子内容', 'utf8')]));
      const rD = await runNeg('d. 篡改快照 .txt 内容', () => {});
      assert(rD.errors.some((e) => e.code === 'E-SNAP-HASH-MISMATCH'), '篡改快照命中 E-SNAP-HASH-MISMATCH');
    } finally {
      fs.writeFileSync(s2Abs, origSnapBytes);
    }
    assert(sha256Hex(fs.readFileSync(s2Abs)) === s2.sha256, '快照恢复原 sha256');

    // e. NC / ND license 照片被拒（测完恢复台账）
    try {
      const badLedger = JSON.parse(JSON.stringify(baseLedger));
      badLedger.assets[0].license = 'CC BY-NC 4.0';
      fs.writeFileSync(ledgerPath, JSON.stringify(badLedger, null, 2), 'utf8');
      const rNC = await runNeg('e. CC BY-NC 4.0 照片被拒', () => {});
      assert(rNC.errors.some((e) => e.code === 'E-PHOTO-LICENSE'), 'NC license 命中 E-PHOTO-LICENSE');

      badLedger.assets[0].license = 'CC-BY-ND-4.0';
      fs.writeFileSync(ledgerPath, JSON.stringify(badLedger, null, 2), 'utf8');
      await runNeg('e2. CC-BY-ND-4.0 照片被拒', () => {});
    } finally {
      fs.writeFileSync(ledgerPath, JSON.stringify(baseLedger, null, 2), 'utf8');
    }

    // ---- 未对齐 align.json → build_props CLI exit 2 且不写目标文件 ----
    const draftAlign = makeAlign();
    draftAlign.status = 'draft';
    fs.writeFileSync(alignPath, JSON.stringify(draftAlign, null, 2), 'utf8');
    const unalignedOut1 = path.join(epDir, 'out', 'unaligned-draft-props.json');
    const u1 = runCli(BUILD_CLI, ['--ep', epDir, '--script', scriptPath, '--plan', planPath, '--out', unalignedOut1]);
    assert(u1.status === 2, `status=draft 的 align 退出码为 2（实际 ${u1.status}: ${u1.stderr}）`);
    assert(!fs.existsSync(unalignedOut1), 'status=draft 时目标 props 文件不存在');

    const noFrameAlign = makeAlign();
    delete noFrameAlign.sentences[2].fromFrame;
    fs.writeFileSync(alignPath, JSON.stringify(noFrameAlign, null, 2), 'utf8');
    const unalignedOut2 = path.join(epDir, 'out', 'unaligned-missing-frame-props.json');
    const u2 = runCli(BUILD_CLI, ['--ep', epDir, '--script', scriptPath, '--plan', planPath, '--out', unalignedOut2]);
    assert(u2.status === 2, `缺句级 fromFrame 的 align 退出码为 2（实际 ${u2.status}: ${u2.stderr}）`);
    assert(!fs.existsSync(unalignedOut2), '缺句级帧号时目标 props 文件不存在');

    // 已有目标文件也不覆盖写坏
    const preExistingOut = path.join(epDir, 'out', 'pre-existing-props.json');
    fs.writeFileSync(preExistingOut, '{"keep":"me"}\n', 'utf8');
    const u3 = runCli(BUILD_CLI, ['--ep', epDir, '--script', scriptPath, '--plan', planPath, '--out', preExistingOut]);
    assert(u3.status === 2 && fs.readFileSync(preExistingOut, 'utf8') === '{"keep":"me"}\n', 'align 失败时保持已有 props 文件原样不覆盖');

    // 恢复合法 align 后可再次成功构建
    fs.writeFileSync(alignPath, JSON.stringify(goodAlign, null, 2), 'utf8');
    const reOut = path.join(epDir, 'out', 'props-recheck.json');
    const u4 = runCli(BUILD_CLI, ['--ep', epDir, '--script', scriptPath, '--plan', planPath, '--out', reOut]);
    assert(u4.status === 0 && fs.existsSync(reOut), '恢复合法 align 后 build_props 再次 exit 0');
    assert(sha256Hex(fs.readFileSync(scriptPath)) === scriptShaInitial, '全部测试后 script.json 字节 sha256 仍未变');

    console.log(`\nALL SELFTESTS PASSED ✅  (${passed} assertions)`);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    fs.rmSync(tmp, {recursive: true, force: true, maxRetries: 5, retryDelay: 150});
  }
}

main().catch((err) => {
  console.error(`\nSELFTEST FAILED ❌\n${err && err.stack ? err.stack : err}`);
  process.exit(1);
});
