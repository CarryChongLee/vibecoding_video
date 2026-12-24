// 校验 explicator-cards 契约：
//   1) shared/explainer/examples 全部合法且覆盖 6 kind
//   2) shared/explainer/invalid 全部被拒
//   3) projects/*/episodes/*/props.json 的所有 scene.explainer 合法
//   4) explainer.schema.json 的 kind 分支与 validate.mjs 的 EXPLAINER_KINDS 一致
// 纯 Node 内置模块，零依赖。
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {
  EXPLAINER_KINDS,
  validateExplainerSpec,
} from '../../../shared/explainer/validate.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const SHARED = path.join(ROOT, 'shared', 'explainer');
let fails = 0;
let passes = 0;
const ok = (cond, msg) => {
  if (cond) {
    passes += 1;
  } else {
    fails += 1;
    console.error('FAIL ' + msg);
  }
};

// 1) examples
const exDir = path.join(SHARED, 'examples');
const exFiles = fs.readdirSync(exDir).filter((f) => f.endsWith('.json')).sort();
const exKinds = [];
for (const f of exFiles) {
  const spec = JSON.parse(fs.readFileSync(path.join(exDir, f), 'utf8'));
  const r = validateExplainerSpec(spec);
  ok(r.ok, `example ${f} ok${r.ok ? '' : ' -> ' + r.reason}`);
  if (r.ok) exKinds.push(spec.kind);
}
ok(
  JSON.stringify([...exKinds].sort()) === JSON.stringify([...EXPLAINER_KINDS].sort()),
  `examples 覆盖全部 kind（got ${exKinds.sort().join(',')}）`,
);

// 2) invalid
const inDir = path.join(SHARED, 'invalid');
const inFiles = fs.readdirSync(inDir).filter((f) => f.endsWith('.json')).sort();
for (const f of inFiles) {
  const spec = JSON.parse(fs.readFileSync(path.join(inDir, f), 'utf8'));
  const r = validateExplainerSpec(spec);
  ok(!r.ok, `invalid ${f} 必须被拒${r.ok ? '（却通过）' : ' -> ' + r.reason}`);
}

// 3) all project props
const projectsDir = path.join(ROOT, 'projects');
let propFiles = 0;
let explainerCount = 0;
const byKind = {};
for (const proj of fs.readdirSync(projectsDir)) {
  const epsDir = path.join(projectsDir, proj, 'episodes');
  if (!fs.existsSync(epsDir)) continue;
  for (const ep of fs.readdirSync(epsDir)) {
    const pf = path.join(epsDir, ep, 'props.json');
    if (!fs.existsSync(pf)) continue;
    propFiles += 1;
    let props;
    try {
      props = JSON.parse(fs.readFileSync(pf, 'utf8'));
    } catch (e) {
      ok(false, `props JSON 可解析 ${proj}/${ep}: ${e.message}`);
      continue;
    }
    for (const s of props.scenes ?? []) {
      if (s.explainer === undefined) continue;
      explainerCount += 1;
      const r = validateExplainerSpec(s.explainer);
      ok(r.ok, `${proj}/${ep} scene ${s.id} explainer${r.ok ? '' : ' -> ' + r.reason}`);
      if (r.ok) byKind[s.explainer.kind] = (byKind[s.explainer.kind] ?? 0) + 1;
    }
  }
}
console.log(
  `props files=${propFiles} explainers=${explainerCount} ` +
    Object.entries(byKind).map(([k, v]) => `${k}:${v}`).join(' '),
);

// 4) schema kind parity
const schema = JSON.parse(fs.readFileSync(path.join(SHARED, 'explainer.schema.json'), 'utf8'));
const schemaKinds = schema.oneOf.map((b) => b.properties.kind.const).sort();
ok(
  JSON.stringify(schemaKinds) === JSON.stringify([...EXPLAINER_KINDS].sort()),
  `schema oneOf kinds 与 validate.mjs 一致（got ${schemaKinds.join(',')}）`,
);

console.log(`validate_explainer_spec: PASS ${passes} / FAIL ${fails}`);
if (fails > 0) process.exit(1);
