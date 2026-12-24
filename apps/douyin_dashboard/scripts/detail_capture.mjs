/**
 * 【detail_capture.mjs】抖音创作者中心「作品详情页」数据采集器
 *
 * 原则（不可改）：
 *   1. 必须像人一样：新建/切到前台标签页，真实打开详情页，真实点击页面上的 Tab。
 *   2. 只读「页面自己发出请求、浏览器自己收到」的响应体（Network.responseReceived + getResponseBody）。
 *      绝不自己拼 URL、绝不带签名发请求、绝不脱离页面直接调接口。
 *   3. 每次调用只处理一条作品；由 Python 侧控制节奏（随机 4~10 秒）与条数上限。
 *
 * 用法：
 *   node detail_capture.mjs --url "https://creator.douyin.com/creator-micro/work-management/work-detail/<id>"
 *   node detail_capture.mjs --from-top3 --match "12/09"
 *   node detail_capture.mjs --list-tabs
 *
 * 输出：一行 JSON 到 stdout（便于 Python 解析），日志走 stderr。
 *   { ok, reason, url, work_id, title, duration_sec, page_text, raw:{...}, missing:[...] }
 *
 * 退出码：0 成功；2 需要人工介入（登录失效/验证码/风控）；3 读不到或结构变了；1 其他错误
 */
import { writeFileSync } from 'node:fs';

const PORT = Number(process.env.CDP_PORT || 9222);
const args = process.argv.slice(2);
const argv = {};
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a.startsWith('--')) {
    const k = a.slice(2);
    const v = args[i + 1] && !args[i + 1].startsWith('--') ? args[++i] : true;
    argv[k] = v;
  }
}

const log = (...m) => console.error('[detail]', ...m);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDP {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pend = new Map();
    this.handlers = [];
    this.ready = new Promise((r) => (this.ws.onopen = r));
    this.ws.onmessage = (e) => {
      const m = JSON.parse(e.data);
      if (m.id && this.pend.has(m.id)) {
        const { res, rej } = this.pend.get(m.id);
        this.pend.delete(m.id);
        m.error ? rej(new Error(m.error.message)) : res(m.result);
        return;
      }
      for (const h of this.handlers) h(m);
    };
  }
  send(method, params = {}) {
    return new Promise((res, rej) => {
      const i = ++this.id;
      this.pend.set(i, { res, rej });
      this.ws.send(JSON.stringify({ id: i, method, params }));
      setTimeout(() => {
        if (this.pend.has(i)) {
          this.pend.delete(i);
          rej(new Error('CDP timeout: ' + method));
        }
      }, 30000);
    });
  }
  on(fn) {
    this.handlers.push(fn);
  }
  close() {
    try { this.ws.close(); } catch (_) {}
  }
}

async function listTargets() {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/list`);
  return r.json();
}

async function browserWs() {
  const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
  return (await r.json()).webSocketDebuggerUrl;
}

function evExpr(cdp, expr) {
  return cdp
    .send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })
    .then((r) => (r && r.result ? r.result.value : null))
    .catch(() => null);
}

/** 页面是否出现需要人工介入的信号 */
async function checkBlock(cdp) {
  const txt = await evExpr(cdp, '(()=>((document.body.innerText||"")+" "+(document.title||"")))()');
  const t = String(txt || '');
  const signals = [
    ['验证码', /验证码|滑动验证|安全验证|人机验证/],
    ['登录失效', /登录后查看|请登录|登录已过期|扫码登录/],
    ['风控', /操作频繁|访问过于频繁|请稍后再试|系统繁忙|触发了安全策略|账号异常/],
  ];
  for (const [name, re] of signals) if (re.test(t)) return name;
  return null;
}

/** 点页面上的文字按钮（叶子节点，取最近的可点祖先） */
function clickByText(text) {
  return `(()=>{
    const els=[...document.querySelectorAll('*')].filter(x=>x.children.length===0 && (x.textContent||'').trim()===${JSON.stringify(text)});
    if(!els.length) return 'no';
    const el=els[0];
    (el.closest('button,a,[role="tab"],li')||el).click();
    return 'ok';
  })()`;
}

/** 收集 /janus/ 与 /web/api/ 响应体，按业务路径归类 */
function makeCollector() {
  const pending = []; // {reqId, url}
  return {
    onResponse(params) {
      const u = params.response.url || '';
      if (!/\/janus\//.test(u) && !/\/web\/api\//.test(u)) return;
      pending.push({ reqId: params.requestId, url: u });
    },
    get pending() {
      return pending;
    },
  };
}

const KEY_MAP = [
  ['retain', /realtime\/analysis\/data_center/],
  ['bullet', /bullet\/analysis/],
  ['play_source', /item\/play\/source/],
  ['search_keyword', /item_analysis\/search\/keyword/],
  ['chapter', /data\/item\/chapter/],
  ['item_info', /item_analysis\/(info|base|detail)/],
  ['metrics_trend', /item_analysis\/metrics_trend/],
  ['audience', /(audience|fans_portrait|item\/audience|item\/fans)/],
];

async function fetchBodies(cdp, collected) {
  const raw = {};
  const urls = {};
  for (const c of collected) {
    let body = null;
    try {
      const r = await cdp.send('Network.getResponseBody', { requestId: c.reqId });
      body = r.body;
    } catch (e) {
      continue;
    }
    if (!body) continue;
    const path = c.url.split('?')[0].replace('https://creator.douyin.com', '');
    let key = null;
    for (const [k, re] of KEY_MAP) if (re.test(c.url)) { key = k; break; }
    if (!key) key = 'other';
    try {
      const j = JSON.parse(body);
      if (!raw[key]) { raw[key] = j; urls[key] = path; }
    } catch (_) {
      // 非 JSON 响应不存
    }
  }
  return { raw, urls };
}

async function main() {
  if (argv['list-tabs']) {
    const t = await listTargets();
    console.log(JSON.stringify(t.map((x) => ({ id: x.id, url: x.url })), null, 1));
    return 0;
  }

  const bws = await browserWs();
  const b = new CDP(bws);
  await b.ready;

  let targetId = null;
  let ownTab = false;

  if (argv['from-top3']) {
    // 从数据中心 TOP3 卡片点击进入：这是页面自己的入口，URL 里会带出作品ID
    const r = await b.send('Target.createTarget', { url: 'https://creator.douyin.com/creator-micro/data-center/operation' });
    targetId = r.targetId;
    ownTab = true;
    await b.send('Target.activateTarget', { targetId });
    log('打开数据中心，等待加载');
    await sleep(9000);
  } else if (argv.url) {
    const r = await b.send('Target.createTarget', { url: String(argv.url) });
    targetId = r.targetId;
    ownTab = true;
    await b.send('Target.activateTarget', { targetId });
    log('打开详情页，等待加载');
    await sleep(8500);
  } else {
    console.log(JSON.stringify({ ok: false, reason: 'need --url or --from-top3' }));
    return 1;
  }

  const att = await b.send('Target.attachToTarget', { targetId, flatten: true });
  const cdp = new CDP((await listTargets()).find((x) => x.id === targetId).webSocketDebuggerUrl);
  await cdp.ready;
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Network.enable');

  const collector = makeCollector();
  cdp.on((m) => {
    if (m.method === 'Network.responseReceived') collector.onResponse(m.params);
  });

  // ---- 若走 TOP3：点击目标作品卡片 ----
  if (argv['from-top3']) {
    const kw = String(argv.match || '');
    const clicked = await evExpr(
      cdp,
      `(()=>{
        const items=[...document.querySelectorAll('div[class*="item-"]')].filter(x=>{
          const t=(x.innerText||'').replace(/\\s+/g,' ');
          return t.length>10 && t.length<400;
        });
        const hit=items.find(x=>(x.innerText||'').includes(${JSON.stringify(kw)}));
        if(!hit) return 'no-match';
        hit.click(); return 'ok';
      })()`
    );
    if (clicked !== 'ok') {
      console.log(JSON.stringify({ ok: false, reason: 'top3-no-match', match: kw }));
      cdp.close(); b.close();
      return 3;
    }
    await sleep(8500);
  }

  // ---- 需要人工介入？----
  let blocked = await checkBlock(cdp);
  if (blocked) {
    const cur = await evExpr(cdp, 'location.href');
    console.log(JSON.stringify({ ok: false, reason: 'need-human', signal: blocked, url: cur }));
    cdp.close(); b.close();
    return 2;
  }

  const finalUrl = await evExpr(cdp, 'location.href');
  const mWork = /work-detail\/(\d+)/.exec(String(finalUrl || ''));
  const workId = mWork ? mWork[1] : null;
  if (!workId) {
    console.log(JSON.stringify({ ok: false, reason: 'no-work-id', url: finalUrl }));
    cdp.close(); b.close();
    return 3;
  }

  // 详情页基础信息（标题、时长、发布时间）——页面自己的文本
  const pageMeta = await evExpr(
    cdp,
    `(()=>{
      const txt=(document.body.innerText||'').replace(/\\s+/g,' ');
      const dm=/\\d{2}:\\d{2}/.exec(txt);
      const pmt=/(20\\d{2}年\\d{2}月\\d{2}日\\s*\\d{2}:\\d{2})/.exec(txt);
      return JSON.stringify({duration:dm?dm[0]:null,publish:pmt?pmt[1]:null,head:txt.slice(0,320)});
    })()`
  );

  // ---- 流量分析（留存曲线 / 弹幕分布 / 流量来源）----
  log('点「流量分析」');
  await evExpr(cdp, clickByText('流量分析'));
  await sleep(6000);

  // ---- 观众分析（涨粉维度）----
  log('点「观众分析」');
  await evExpr(cdp, clickByText('观众分析'));
  await sleep(5000);

  const audienceText = await evExpr(cdp, '(document.body.innerText||"").replace(/\\s+/g," ")');

  // 再回流量分析，确保留存/来源都已请求过（有些页面切走会清空）
  log('回「流量分析」再取一次');
  await evExpr(cdp, clickByText('流量分析'));
  await sleep(4500);

  const { raw, urls } = await fetchBodies(cdp, collector.pending);

  // ---- 结构校验：缺关键数据就判失败，不写残缺文件 ----
  const missing = [];
  if (!raw.retain || !(raw.retain.analysis_trend && (raw.retain.analysis_trend.current_item || []).length))
    missing.push('留存曲线');
  if (!raw.play_source || !(raw.play_source.play_source || []).length)
    missing.push('流量来源');

  const meta = pageMeta ? JSON.parse(pageMeta) : {};

  const out = {
    ok: missing.length === 0,
    reason: missing.length ? 'structure-missing: ' + missing.join(',') : 'ok',
    url: finalUrl,
    work_id: workId,
    duration_text: meta.duration || null,
    publish_text: meta.publish || null,
    head_text: meta.head || null,
    page_text: {
      audience: String(audienceText || '').slice(0, 1200),
    },
    raw,
    raw_urls: urls,
    missing,
  };

  console.log(JSON.stringify(out));
  cdp.close();
  b.close();

  if (argv['keep-tab'] !== true && ownTab) {
    try {
      const b2 = new CDP(bws);
      await b2.ready;
      await b2.send('Target.closeTarget', { targetId });
      b2.close();
    } catch (_) {}
  }
  return out.ok ? 0 : 3;
}

main()
  .then((code) => process.exit(code || 0))
  .catch((e) => {
    console.log(JSON.stringify({ ok: false, reason: 'exception: ' + String(e && e.message) }));
    process.exit(1);
  });
