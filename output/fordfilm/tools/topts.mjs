// 【tools/topts.mjs】资产转换命令行：位图 / SVG → 纸雕轮廓 pts.json + 三联校验图
//
//   node tools/topts.mjs assets/src/chassis1913.svg --name chassis1913 --w 2.6 --split
//   node tools/topts.mjs assets/src/ford1913.jpg --name ford1913 --w 6 --mode dark
//
// --split（只对 .svg 有效）：按 SVG 里的 data-piece 分组，一张 SVG 出一叠纸片。
//   单色剪影读不出机械结构 —— 车架、发动机、座椅会糊成一块白板。分层才是纸雕的读法。
//   作者在 SVG 里怎么分组，纸片就怎么分；data-paint 指定这一片用哪种纸（PAINTS 里的名字）。
//
// 为什么是"构建期一次性转换 + 落 JSON"而不是运行时算：
//   一次抠形 → 存成数据 → 每支片子 import 它。转换器坏了不影响已经生成的资产；换风格只改 paint，不动形。
//   这正是"资产要能跨片复用"的落点：形是数据，代码只负责把它立起来。
//
// 参数：
//   --name <n>        资产名（默认取文件名）
//   --w <units>       世界宽度（纸雕单位，1 单位 ≈ 人偶身高的六成）。默认 2.4
//   --out <dir>       输出目录，默认 assets/pts
//   --split           SVG 按 data-piece 分层（推荐；不写就是一个整片）
//   --mode dark|light|alpha   深物浅底 / 浅物深底 / 用透明通道。SVG 分层时强制 alpha
//   --thresh <0-255>  阈值，0 = 自动 Otsu。默认 0
//   --maxSide <px>    解码上限，越大越准越慢。默认 1400
//   --smooth <n>      Chaikin 去锯齿遍数，0 关。默认 2
//   --simplify <px>   抽稀容差（像素），越大点越少。默认 1.1
//   --minPart <frac>  丢掉小于主体这个比例的碎块。默认 0.02
//   --minHole <frac>  丢掉小于画幅这个比例的孔。默认 0.0006
//   --flip            水平镜像（左右朝向）
//   --crop x0,y0,x1,y1   按画幅比例裁切，只看这一块（照片上有干扰物时用）
//   --no-proof        不出三联校验图
import { chromium } from 'file:///D:/今日头条/output/qingming-papercraft/node_modules/playwright-core/index.mjs';
import fs from 'node:fs';
import path from 'node:path';

const CHROME = 'C:/Users/HUAWEI/AppData/Local/ms-playwright/chromium-1234/chrome-win64/chrome.exe';

// ── 参数 ─────────────────────────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const input = argv.find((a) => !a.startsWith('--'));
const flag = (k, d) => {
  const i = argv.indexOf('--' + k);
  if (i < 0) return d;
  const v = argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};
if (!input) {
  console.log('用法: node tools/topts.mjs <图片|svg> --name <名> [--split] [--w 2.4] [--mode dark|light|alpha] ...');
  process.exit(1);
}

const NAME = String(flag('name', path.basename(input, path.extname(input))));
const OUT = String(flag('out', 'assets/pts'));
const SPLIT = !!argv.includes('--split');
const OPT = {
  w: +(flag('w', 2.4)),
  mode: String(flag('mode', 'dark')),
  thresh: +(flag('thresh', 0)),
  maxSide: +(flag('maxSide', 1400)),
  smooth: +(flag('smooth', 2)),
  simplify: +(flag('simplify', 1.1)),
  minPart: +(flag('minPart', 0.02)),
  minHole: +(flag('minHole', 0.0006)),
  flip: !!argv.includes('--flip'),
};

const abs = path.resolve(input);
if (!fs.existsSync(abs)) { console.error('找不到输入文件:', abs); process.exit(1); }
const ext = path.extname(input).toLowerCase();
const buf = fs.readFileSync(abs);
const isSvg = ext === '.svg';
if (SPLIT && !isSvg) { console.error('--split 只对 .svg 有效（位图没有分组信息）'); process.exit(1); }

const mime = isSvg ? 'image/svg+xml' : ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
const dataURL = `data:${mime};base64,${buf.toString('base64')}`;
const CROP = flag('crop', null) ? String(flag('crop')).split(',').map(Number) : null;

// ── 起浏览器，注入转换内核 ───────────────────────────────────────────────────────────
const browser = await chromium.launch({ executablePath: CHROME, args: ['--use-angle=d3d11'] });
const page = await browser.newPage({ viewport: { width: 400, height: 300 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto('about:blank');
await page.addScriptTag({ content: fs.readFileSync('tools/tracer.js', 'utf8') });

const t0 = Date.now();
const res = await page.evaluate(async ({ url, svgText, split, opt, crop }) => {
  const T = window.__TRACE;
  // 裁切：把选中的那一块单独画成一张新图（比在内核里加 crop 短，且不影响内核）
  const cropped = async (im) => {
    if (!crop) return im;
    const [x0, y0, x1, y1] = crop;
    const W = im.naturalWidth, H = im.naturalHeight;
    const c = document.createElement('canvas');
    c.width = Math.round(W * (x1 - x0)); c.height = Math.round(H * (y1 - y0));
    c.getContext('2d').drawImage(im, -W * x0, -H * y0, W, H);
    return await T.loadImage(c.toDataURL('image/png'));
  };

  if (split) {
    const imgs = await T.svgToLayerImages(svgText);
    const r = T.traceLayers(imgs, opt);
    if (r.error) return { error: r.error };
    // 校验图用叠合后的那张（各层都画上），proof 里按层上色
    const merged = await T.loadImage(imgs.length
      ? (() => {
        // 把各层叠回一张：逐层串行画，省得再造一个合成器
        const first = imgs[0].img, W = first.naturalWidth, H = first.naturalHeight;
        const c = document.createElement('canvas'); c.width = W; c.height = H;
        const g = c.getContext('2d');
        for (const it of imgs) g.drawImage(it.img, 0, 0);
        return c.toDataURL('image/png');
      })()
      : null);
    const p = T.proof(merged, r, { ...opt, mode: 'alpha', thresh: r.meta.thresh, maxSide: opt.maxSide });
    return { r, proof: p.dataURL, layers: r.layers.map((l) => l.name) };
  }

  const im = await cropped(await T.loadImage(url));
  const r = T.trace(im, opt);
  if (r.error) return { error: r.error };
  const p = T.proof(im, r, { ...opt, thresh: r.meta.thresh, maxSide: opt.maxSide });
  return { r, proof: p.dataURL };
}, {
  url: dataURL,
  svgText: isSvg ? buf.toString('utf8') : null,
  split: SPLIT,
  opt: OPT,
  crop: CROP,
});
await browser.close();

if (res.error) { console.error('转换失败:', res.error); process.exit(2); }
if (errs.length) console.error('页面告警:', errs.slice(0, 3));

// ── 自动注册表：每次转换后扫一遍 assets/pts，重写 assets/registry.js ─────────────────
// 手维护一个 import 清单，早晚会漏。资产是数据，注册表就该由目录生成。
function writeRegistry() {
  const files = fs.readdirSync(OUT).filter((f) => f.endsWith('.pts.json')).sort();
  const lines = files.map((f) => ({
    name: f.replace(/\.pts\.json$/, ''),
    file: f,
    id: 'a_' + f.replace(/\.pts\.json$/, '').replace(/[^A-Za-z0-9_]/g, '_'),
  }));
  const importBlock = lines.length
    ? lines.map((l) => `import ${l.id} from './pts/${l.file}';`).join('\n')
    : '// （还没有资产）';
  const mapBlock = lines.length
    ? lines.map((l) => `  ${JSON.stringify(l.name)}: ${l.id},`).join('\n')
    : '';
  fs.writeFileSync('assets/registry.js', [
    '// 【assets/registry.js】自动生成 —— 由 tools/topts.mjs 在每次转换后重写，不要手改。',
    '// 新增资产 = 跑一次 topts，这里自己多一行；删掉 json 再跑一次，这里自己少一行。',
    '',
    importBlock,
    '',
    'export const ASSET = {',
    mapBlock,
    '};',
    '',
  ].join('\n'));
  return lines.length;
}

const { r } = res;
const meta = { ...r.meta, src: abs.replace(/\\/g, '/'), w: OPT.w };
const asset = { name: NAME, w: r.w, h: r.h };
if (r.layers) { asset.layers = r.layers; } else { asset.pts = r.pts; asset.holes = r.holes; }
asset.meta = meta;

fs.mkdirSync(OUT, { recursive: true });
const outJson = path.join(OUT, NAME + '.pts.json');
fs.writeFileSync(outJson, JSON.stringify(asset));

if (!argv.includes('--no-proof')) {
  fs.mkdirSync('assets/preview', { recursive: true });
  fs.writeFileSync(path.join('assets/preview', NAME + '.proof.png'), Buffer.from(res.proof.split(',')[1], 'base64'));
}

if (r.layers) {
  console.log(`✓ ${NAME}  w=${r.w} h=${r.h}  ${r.layers.length} 层  pts=${meta.n}  holes=${meta.holes}`);
  for (const L of r.layers) console.log(`   · ${L.name.padEnd(12)} ${String(L.pts.length).padStart(4)} pts  ${L.holes.length} 孔  ${L.paint || '(默认纸)'}`);
} else {
  console.log(`✓ ${NAME}  w=${r.w} h=${r.h}  pts=${r.pts.length}  holes=${r.holes.length}`);
  console.log(`  阈值=${meta.thresh}  连通块=${meta.parts}(留${meta.kept})  丢弃面积=${(meta.dropped * 100).toFixed(1)}%  ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
console.log(`  → ${outJson}`);
if (!argv.includes('--no-proof')) console.log(`  → assets/preview/${NAME}.proof.png`);
if (meta.dropped > 0.01) console.warn(`  ! 只保留了最大的一块，${(meta.dropped * 100).toFixed(1)}% 的像素被丢掉 —— 若那部分是要的，先让笔画彼此搭上，或拆成多张图分别转`);
console.log(`  → assets/registry.js（${writeRegistry()} 个资产）`);
